/**
 * Tongjian Atlas Studio — JSON Live Import / Export Drawer & Map Coordinate Picker (PR-04)
 * Adds a self-contained "积木 / JSON" button & drawer to the floating reader window:
 *   - Paste TongjianBeat / TongjianBeat[] / Volume JSON -> validate -> live preview on map
 *   - Click-to-correct coordinates for ambiguous/any ancient place directly on #atlas-svg
 *   - One-click export & copy of updated volume JSON
 *
 * Pure zero-dependency UMD module (Browser: window.TongjianImportDrawer; Node: CommonJS exports).
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianImportDrawer = exported;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => exported.mount(), { once: true });
      } else {
        exported.mount();
      }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* --------------------------------------------------------------------------
     Pure Helpers (unit-testable in Node)
     -------------------------------------------------------------------------- */

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  /**
   * Normalize pasted JSON (single TongjianBeat, TongjianBeat[], or { volume, title, beats })
   * into canonical { volume, title, beats } volume structure.
   */
  function normalizeVolumeInput(parsed) {
    if (Array.isArray(parsed)) {
      if (!parsed.length) return null;
      const firstVol = Number.isInteger(parsed[0] && parsed[0].volume) ? parsed[0].volume : 1;
      return {
        volume: firstVol,
        title: `资治通鉴 · 卷${firstVol}（导入预览）`,
        beats: parsed,
      };
    }
    if (isPlainObject(parsed)) {
      if (Array.isArray(parsed.beats)) {
        const vol = Number.isInteger(parsed.volume)
          ? parsed.volume
          : Number.isInteger(parsed.beats[0] && parsed.beats[0].volume)
            ? parsed.beats[0].volume
            : 1;
        return {
          volume: vol,
          title:
            typeof parsed.title === 'string' && parsed.title.trim()
              ? parsed.title.trim()
              : `资治通鉴 · 卷${vol}（导入预览）`,
          beats: parsed.beats,
        };
      }
      // Single TongjianBeat object pasted directly
      if (typeof parsed.id === 'string' && Array.isArray(parsed.segments)) {
        const vol = Number.isInteger(parsed.volume) ? parsed.volume : 1;
        return {
          volume: vol,
          title: `资治通鉴 · 卷${vol}（单节预览）`,
          beats: [parsed],
        };
      }
    }
    return null;
  }

  /**
   * Built-in structural validator (mirrors js/tongjian/schema.js if schema.js is not loaded on page).
   */
  const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  const FUNC_COLOR_RE = /^(?:rgb|rgba|hsl|hsla)\(\s*[0-9.,%\s/]+\)$/i;
  const VALID_PLACE_STATUSES = new Set(['verified', 'auto', 'ambiguous']);

  function isSafeCssColor(val) {
    if (typeof val !== 'string') return false;
    const s = val.trim();
    return HEX_COLOR_RE.test(s) || FUNC_COLOR_RE.test(s);
  }

  function isValidCoordTuple(val) {
    return (
      Array.isArray(val) &&
      val.length === 2 &&
      typeof val[0] === 'number' &&
      typeof val[1] === 'number' &&
      Number.isFinite(val[0]) &&
      Number.isFinite(val[1]) &&
      val[0] >= -180 &&
      val[0] <= 180 &&
      val[1] >= -90 &&
      val[1] <= 90
    );
  }

  function validateVolumePayload(volumeObj) {
    if (typeof window !== 'undefined' && window.TongjianSchema && typeof window.TongjianSchema.validateVolume === 'function') {
      return window.TongjianSchema.validateVolume(volumeObj);
    }

    const errors = [];
    if (!isPlainObject(volumeObj) || !Array.isArray(volumeObj.beats) || volumeObj.beats.length === 0) {
      return { valid: false, errors: ['JSON 必须包含非空的 beats 数组（或单条 TongjianBeat 对象）'], beatCount: 0 };
    }

    const seenIds = new Set();
    for (let i = 0; i < volumeObj.beats.length; i++) {
      const b = volumeObj.beats[i];
      const p = `beats[${i}]`;
      if (!isPlainObject(b)) {
        errors.push(`${p}: 必须是对象`);
        continue;
      }
      if (typeof b.id !== 'string' || !b.id.trim()) errors.push(`${p}.id 缺失`);
      else if (seenIds.has(b.id)) errors.push(`${p}.id 重复 ("${b.id}")`);
      else seenIds.add(b.id);

      if (!Number.isInteger(b.volume) || b.volume < 1 || b.volume > 294) errors.push(`${p}.volume 须为 1..294 整数`);
      if (!Number.isInteger(b.year) || b.year === 0 || b.year < -403 || b.year > 2026) {
        errors.push(`${p}.year 须为 [-403, 2026] 非零整数`);
      }
      if (
        b.baseMapYear !== undefined &&
        (!Number.isInteger(b.baseMapYear) || b.baseMapYear === 0 || b.baseMapYear < -403 || b.baseMapYear > 2026)
      ) {
        errors.push(`${p}.baseMapYear 须为 [-403, 2026] 非零整数`);
      }
      if (typeof b.eraLabel !== 'string' || !b.eraLabel.trim()) errors.push(`${p}.eraLabel 缺失`);
      if (typeof b.title !== 'string' || !b.title.trim()) errors.push(`${p}.title 缺失`);
      if (!Array.isArray(b.segments) || !b.segments.some((s) => s && s.type === 'text' && typeof s.content === 'string' && s.content.trim())) {
        errors.push(`${p}.segments 须包含至少一段 text 正文`);
      }
      if (!Array.isArray(b.places)) {
        errors.push(`${p}.places 必须是数组`);
      } else {
        for (let j = 0; j < b.places.length; j++) {
          const pl = b.places[j];
          if (!isPlainObject(pl) || typeof pl.name !== 'string' || !pl.name.trim()) {
            errors.push(`${p}.places[${j}].name 缺失`);
            continue;
          }
          if (!VALID_PLACE_STATUSES.has(pl.status)) {
            errors.push(`${p}.places[${j}].status 须为 verified | auto | ambiguous`);
          }
          if (pl.resolvedCoord !== undefined && !isValidCoordTuple(pl.resolvedCoord)) {
            errors.push(`${p}.places[${j}].resolvedCoord 须为有效 [lng, lat] 数值坐标`);
          }
        }
      }
      if (Array.isArray(b.territoryPatches)) {
        const seenPatchIds = new Set();
        for (let j = 0; j < b.territoryPatches.length; j++) {
          const tp = b.territoryPatches[j];
          if (!isPlainObject(tp)) {
            errors.push(`${p}.territoryPatches[${j}] 必须是对象`);
            continue;
          }
          if (typeof tp.id !== 'string' || !tp.id.trim()) errors.push(`${p}.territoryPatches[${j}].id 缺失`);
          else if (seenPatchIds.has(tp.id)) errors.push(`${p}.territoryPatches[${j}].id 重复`);
          else seenPatchIds.add(tp.id);
          if (!isSafeCssColor(tp.tint)) errors.push(`${p}.territoryPatches[${j}].tint 须为有效 CSS 颜色`);
          if (tp.mode !== 'polygon' && tp.mode !== 'halo') {
            errors.push(`${p}.territoryPatches[${j}].mode 须为 polygon | halo`);
          }
          if (tp.mode === 'polygon') {
            if (!Array.isArray(tp.polygon) || tp.polygon.length < 3 || tp.centerPlace !== undefined || !tp.polygon.every(isValidCoordTuple)) {
              errors.push(`${p}.territoryPatches[${j}] polygon 模式须含 ≥3 有效顶点且不可与 centerPlace 共存`);
            }
          }
          if (tp.mode === 'halo') {
            if (!tp.centerPlace || tp.polygon !== undefined) {
              errors.push(`${p}.territoryPatches[${j}] halo 模式须含 centerPlace 且不可与 polygon 共存`);
            }
            if (tp.radiusKm !== undefined && (typeof tp.radiusKm !== 'number' || !Number.isFinite(tp.radiusKm) || tp.radiusKm <= 0)) {
              errors.push(`${p}.territoryPatches[${j}].radiusKm 须为正数`);
            }
          }
        }
      }
      if (Array.isArray(b.arrows)) {
        for (let j = 0; j < b.arrows.length; j++) {
          const ar = b.arrows[j];
          if (!isPlainObject(ar) || !isSafeCssColor(ar.tint) || !ar.fromPlace || !ar.toPlace || ar.fromPlace === ar.toPlace) {
            errors.push(`${p}.arrows[${j}] 缺少合法 tint 或起止地名非法`);
          }
        }
      }
    }

    return { valid: errors.length === 0, errors, beatCount: volumeObj.beats.length };
  }

  /**
   * Convert client click (clientX, clientY) on #atlas-svg into exact geographic [lng, lat].
   */
  function clientPointToGeo(clientX, clientY, svgRect, camera, projector) {
    if (!svgRect || !camera || !projector || typeof projector.toGeo !== 'function') return null;
    if (svgRect.width <= 0 || svgRect.height <= 0 || camera.w <= 0 || camera.h <= 0) return null;

    // SVG preserveAspectRatio default: xMidYMid meet
    const scale = Math.min(svgRect.width / camera.w, svgRect.height / camera.h);
    const padX = (svgRect.width - camera.w * scale) * 0.5;
    const padY = (svgRect.height - camera.h * scale) * 0.5;

    const svgX = camera.x + (clientX - svgRect.left - padX) / scale;
    const svgY = camera.y + (clientY - svgRect.top - padY) / scale;

    const geo = projector.toGeo(svgX, svgY);
    if (!Array.isArray(geo) || geo.length !== 2 || !Number.isFinite(geo[0]) || !Number.isFinite(geo[1])) {
      return null;
    }
    return [Number(geo[0].toFixed(3)), Number(geo[1].toFixed(3))];
  }

  /**
   * Update a place's resolvedCoord & status='verified' inside a volume object immutably-friendly.
   */
  function updatePlaceCoordInVolume(volumeObj, beatId, placeName, newCoord) {
    if (!isPlainObject(volumeObj) || !Array.isArray(volumeObj.beats) || !Array.isArray(newCoord)) {
      return false;
    }
    let updated = false;
    for (let i = 0; i < volumeObj.beats.length; i++) {
      const b = volumeObj.beats[i];
      if (!b || (beatId && b.id !== beatId)) continue;
      if (!Array.isArray(b.places)) continue;
      for (let j = 0; j < b.places.length; j++) {
        if (b.places[j] && b.places[j].name === placeName) {
          b.places[j].resolvedCoord = [Number(newCoord[0].toFixed(3)), Number(newCoord[1].toFixed(3))];
          b.places[j].status = 'verified';
          updated = true;
        }
      }
    }
    return updated;
  }

  /* --------------------------------------------------------------------------
     Browser Runtime Controller
     -------------------------------------------------------------------------- */

  const state = {
    mounted: false,
    open: false,
    currentVolume: null,
    currentBeatId: null,
    currentBeatIndex: 0,
    pickingPlace: null,
    lastExportJson: '',
    els: {},
  };

  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById('tj-import-drawer-styles')) return;
    const style = document.createElement('style');
    style.id = 'tj-import-drawer-styles';
    style.textContent = [
      '#tj-import-drawer {',
      '  position: fixed;',
      '  top: 62px;',
      '  right: 16px;',
      '  width: clamp(340px, 38vw, 560px);',
      '  max-height: calc(100vh - 80px);',
      '  z-index: 70;',
      '  display: flex;',
      '  flex-direction: column;',
      '  background: rgba(249, 245, 237, 0.98);',
      '  backdrop-filter: blur(12px);',
      '  -webkit-backdrop-filter: blur(12px);',
      '  border: 1px solid rgba(181, 69, 47, 0.32);',
      '  border-radius: 14px;',
      '  box-shadow: 0 18px 46px rgba(43, 38, 34, 0.28);',
      '  color: #2b2622;',
      '  font-family: var(--sans-stack, "Noto Sans SC", "Microsoft YaHei", sans-serif);',
      '  overflow: hidden;',
      '}',
      '#tj-import-drawer.is-hidden { display: none; }',
      '.tj-imp-head {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  padding: 10px 14px;',
      '  background: linear-gradient(180deg, #efe7d7, #f6f0e4);',
      '  border-bottom: 1px solid rgba(43, 38, 34, 0.12);',
      '}',
      '.tj-imp-title {',
      '  font-family: var(--serif-stack, "Noto Serif SC", serif);',
      '  font-size: 14px;',
      '  font-weight: 700;',
      '  color: #b5452f;',
      '}',
      '.tj-imp-body {',
      '  flex: 1 1 auto;',
      '  overflow-y: auto;',
      '  padding: 12px 14px 16px;',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 12px;',
      '}',
      '.tj-imp-section {',
      '  background: rgba(255, 253, 248, 0.85);',
      '  border: 1px solid rgba(43, 38, 34, 0.12);',
      '  border-radius: 10px;',
      '  padding: 10px 12px;',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 8px;',
      '}',
      '.tj-imp-sec-title {',
      '  font-size: 12.5px;',
      '  font-weight: 700;',
      '  color: #4a433b;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '}',
      '.tj-imp-btn-row {',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  gap: 6px;',
      '}',
      '.tj-imp-btn {',
      '  height: 29px;',
      '  padding: 0 10px;',
      '  font-size: 12px;',
      '  font-weight: 600;',
      '  color: #2b2622;',
      '  background: #fffdf8;',
      '  border: 1px solid rgba(43, 38, 34, 0.2);',
      '  border-radius: 7px;',
      '  cursor: pointer;',
      '  transition: all 0.12s ease;',
      '}',
      '.tj-imp-btn:hover {',
      '  border-color: #b5452f;',
      '  color: #b5452f;',
      '  background: #fff5ee;',
      '}',
      '.tj-imp-btn-primary {',
      '  color: #fffaf3;',
      '  background: #b5452f;',
      '  border-color: #b5452f;',
      '}',
      '.tj-imp-btn-primary:hover {',
      '  color: #fffaf3;',
      '  background: #9a3824;',
      '  border-color: #9a3824;',
      '}',
      '#tj-json-textarea {',
      '  width: 100%;',
      '  min-height: 150px;',
      '  padding: 8px 10px;',
      '  font-family: Consolas, "SFMono-Regular", monospace;',
      '  font-size: 11.5px;',
      '  line-height: 1.48;',
      '  color: #26211c;',
      '  background: #ffffff;',
      '  border: 1px solid rgba(43, 38, 34, 0.18);',
      '  border-radius: 8px;',
      '  resize: vertical;',
      '}',
      '#tj-json-textarea:focus {',
      '  outline: none;',
      '  border-color: #b5452f;',
      '  box-shadow: 0 0 0 3px rgba(181, 69, 47, 0.14);',
      '}',
      '.tj-imp-status {',
      '  font-size: 11.5px;',
      '  line-height: 1.5;',
      '  padding: 6px 8px;',
      '  border-radius: 6px;',
      '  background: rgba(43, 38, 34, 0.05);',
      '  color: #5d554c;',
      '}',
      '.tj-imp-status.is-ok {',
      '  background: rgba(45, 107, 63, 0.12);',
      '  color: #215932;',
      '}',
      '.tj-imp-status.is-err {',
      '  background: rgba(181, 69, 47, 0.12);',
      '  color: #9a2f1c;',
      '}',
      '.tj-coord-list {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 6px;',
      '}',
      '.tj-coord-row {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  padding: 5px 8px;',
      '  background: #ffffff;',
      '  border: 1px solid rgba(43, 38, 34, 0.11);',
      '  border-radius: 7px;',
      '  font-size: 12px;',
      '}',
      '.tj-coord-info { display: flex; align-items: center; gap: 6px; min-width: 0; }',
      '.tj-coord-name { font-weight: 700; }',
      '.tj-coord-badge {',
      '  padding: 1px 5px;',
      '  font-size: 10.5px;',
      '  border-radius: 4px;',
      '  font-weight: 600;',
      '}',
      '.tj-coord-badge.is-verified { background: rgba(45, 107, 63, 0.14); color: #215932; }',
      '.tj-coord-badge.is-auto { background: rgba(43, 114, 112, 0.14); color: #1f5c5a; }',
      '.tj-coord-badge.is-ambiguous { background: rgba(198, 149, 43, 0.22); color: #855e0d; }',
      '.tj-coord-val { font-family: Consolas, monospace; font-size: 11px; color: #5d554c; }',
      '#tj-coord-pick-banner {',
      '  position: fixed;',
      '  top: 62px;',
      '  left: 50%;',
      '  transform: translateX(-50%);',
      '  z-index: 80;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 10px;',
      '  padding: 8px 14px;',
      '  background: #b5452f;',
      '  color: #fffaf3;',
      '  border-radius: 999px;',
      '  box-shadow: 0 10px 26px rgba(43, 38, 34, 0.28);',
      '  font-size: 12.5px;',
      '  font-weight: 600;',
      '}',
      '#tj-coord-pick-banner.is-hidden { display: none; }',
      '.tj-pick-cancel-btn {',
      '  border: 1px solid rgba(255, 250, 243, 0.65);',
      '  background: rgba(255, 250, 243, 0.16);',
      '  color: #fffaf3;',
      '  border-radius: 999px;',
      '  padding: 2px 9px;',
      '  font-size: 11.5px;',
      '  cursor: pointer;',
      '}',
      'body.tj-picking-coord #atlas-svg { cursor: crosshair !important; }',
    ].join('\n');
    document.head.appendChild(style);
  }

  function setStatus(message, kind) {
    const el = state.els.status;
    if (!el) return;
    el.textContent = message;
    el.classList.remove('is-ok', 'is-err');
    if (kind === 'ok') el.classList.add('is-ok');
    if (kind === 'err') el.classList.add('is-err');
  }

  function renderCoordList() {
    const listEl = state.els.coordList;
    if (!listEl) return;
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);

    const beat =
      state.currentVolume && Array.isArray(state.currentVolume.beats)
        ? state.currentVolume.beats.find((b) => b.id === state.currentBeatId) ||
          state.currentVolume.beats[state.currentBeatIndex]
        : null;

    if (!beat || !Array.isArray(beat.places) || !beat.places.length) {
      const empty = document.createElement('div');
      empty.className = 'tj-imp-status';
      empty.textContent = '当前事件暂无可定标地名。';
      listEl.appendChild(empty);
      return;
    }

    for (let i = 0; i < beat.places.length; i++) {
      const p = beat.places[i];
      if (!p || !p.name) continue;
      const row = document.createElement('div');
      row.className = 'tj-coord-row';
      row.setAttribute('data-coord-place', p.name);

      const info = document.createElement('div');
      info.className = 'tj-coord-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'tj-coord-name';
      nameEl.textContent = p.name;

      const badge = document.createElement('span');
      const status = VALID_PLACE_STATUSES.has(p.status) ? p.status : 'auto';
      badge.className = `tj-coord-badge is-${status}`;
      badge.textContent = status === 'verified' ? '已核验' : status === 'ambiguous' ? '歧义待定' : '自动';

      const coordEl = document.createElement('span');
      coordEl.className = 'tj-coord-val';
      coordEl.textContent = Array.isArray(p.resolvedCoord)
        ? `[${p.resolvedCoord[0]}, ${p.resolvedCoord[1]}]`
        : '未定标';

      info.appendChild(nameEl);
      info.appendChild(badge);
      info.appendChild(coordEl);

      const pickBtn = document.createElement('button');
      pickBtn.type = 'button';
      pickBtn.className = 'tj-imp-btn';
      pickBtn.setAttribute('data-pick-place', p.name);
      pickBtn.textContent = '点图定标';

      row.appendChild(info);
      row.appendChild(pickBtn);
      listEl.appendChild(row);
    }
  }

  function syncTextareaFromCurrent() {
    if (!state.currentVolume || !state.els.textarea) return;
    const formatted = JSON.stringify(state.currentVolume, null, 2);
    state.lastExportJson = formatted;
    state.els.textarea.value = formatted;
  }

  function applyVolumeToApp(volumeObj, initialIndex = 0, options = {}) {
    state.currentVolume = volumeObj;
    state.currentBeatIndex = initialIndex;
    state.currentBeatId = volumeObj.beats[initialIndex] ? volumeObj.beats[initialIndex].id : null;

    if (window.TongjianOverlay && typeof window.TongjianOverlay.setVolumeBeats === 'function') {
      window.TongjianOverlay.setVolumeBeats(volumeObj.beats);
    }
    if (window.TongjianReader && typeof window.TongjianReader.loadVolume === 'function') {
      window.TongjianReader.loadVolume(volumeObj, {
        initialIndex,
        syncMap: true,
        custom: Boolean(options.custom),
      });
    }
    renderCoordList();
    syncTextareaFromCurrent();
  }

  function applyPastedJson() {
    const raw = state.els.textarea ? state.els.textarea.value.trim() : '';
    if (!raw) {
      setStatus('请先粘贴单卷或单节 JSON。', 'err');
      return false;
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      setStatus(`JSON 解析失败：${err.message}`, 'err');
      return false;
    }

    const normalized = normalizeVolumeInput(parsed);
    if (!normalized) {
      setStatus('JSON 结构不符合 TongjianBeat 或单卷对象契约。', 'err');
      return false;
    }

    const check = validateVolumePayload(normalized);
    if (!check.valid) {
      setStatus(`校验未通过（${check.errors.length} 项）：${check.errors.slice(0, 3).join('；')}`, 'err');
      return false;
    }

    applyVolumeToApp(normalized, 0, { custom: true });
    setStatus(`已载入并实时渲染 ${check.beatCount} 个节点（已通过契约校验）。`, 'ok');
    if (state.els.drawer) {
      state.els.drawer.setAttribute('data-last-import-count', String(check.beatCount));
    }
    return true;
  }

  function exportCurrentJson() {
    if (!state.currentVolume) {
      setStatus('当前无可导出的卷数据。', 'err');
      return;
    }
    const formatted = JSON.stringify(state.currentVolume, null, 2) + '\n';
    state.lastExportJson = formatted;
    if (state.els.textarea) state.els.textarea.value = formatted;

    const volNum = String(state.currentVolume.volume || 1).padStart(3, '0');
    const filename = `vol_${volNum}_edited.json`;
    try {
      const blob = new Blob([formatted], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(`已导出 ${filename}（${state.currentVolume.beats.length} 节）。`, 'ok');
    } catch (err) {
      setStatus(`浏览器下载受限，已更新下方 JSON 文本框供复制（${err.message}）。`, 'ok');
    }
  }

  function copyCurrentJson() {
    if (!state.els.textarea) return;
    syncTextareaFromCurrent();
    const text = state.els.textarea.value;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard
        .writeText(text)
        .then(() => setStatus('已复制最新 JSON 到剪贴板。', 'ok'))
        .catch(() => setStatus('剪贴板受限，请直接从文本框复制。', 'err'));
    } else {
      state.els.textarea.select();
      setStatus('已选中全部 JSON 文本，请按 Ctrl+C 复制。', 'ok');
    }
  }

  function stopCoordPick(reopenDrawer) {
    state.pickingPlace = null;
    document.body.classList.remove('tj-picking-coord');
    if (state.els.pickBanner) state.els.pickBanner.classList.add('is-hidden');
    if (reopenDrawer) setOpen(true);
  }

  function startCoordPick(placeName) {
    if (!placeName) return;
    state.pickingPlace = placeName;
    document.body.classList.add('tj-picking-coord');
    setOpen(false);
    if (state.els.pickBannerText) {
      state.els.pickBannerText.textContent = `点图定标「${placeName}」：请点击地图上的目标位置`;
    }
    if (state.els.pickBanner) {
      state.els.pickBanner.classList.remove('is-hidden');
    }
  }

  function setOpen(nextOpen) {
    state.open = Boolean(nextOpen);
    if (state.els.drawer) {
      state.els.drawer.classList.toggle('is-hidden', !state.open);
      state.els.drawer.setAttribute('data-open', String(state.open));
    }
    if (state.open) {
      renderCoordList();
    }
  }

  function buildDom() {
    const drawer = document.createElement('section');
    drawer.id = 'tj-import-drawer';
    drawer.className = 'is-hidden';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-label', '积木数据导入、导出与古地名定标');

    drawer.innerHTML = [
      '<div class="tj-imp-head">',
      '  <span class="tj-imp-title">按卷「搭积木」· JSON 导入与地名定标</span>',
      '  <button id="tj-btn-close-import" class="tj-imp-btn" type="button" aria-label="关闭抽屉">关闭</button>',
      '</div>',
      '<div class="tj-imp-body">',
      '  <div class="tj-imp-section">',
      '    <div class="tj-imp-sec-title"><span>当前事件古地名点图定标</span><span style="font-weight:400;color:#8d847a">修正歧义坐标</span></div>',
      '    <div id="tj-coord-place-list" class="tj-coord-list"></div>',
      '  </div>',
      '  <div class="tj-imp-section">',
      '    <div class="tj-imp-sec-title"><span>粘贴 JSON 实时预览 / 导出</span></div>',
      '    <textarea id="tj-json-textarea" spellcheck="false" placeholder="粘贴单条 TongjianBeat 或整卷 JSON（例如 build_volume.py 输出）…"></textarea>',
      '    <div class="tj-imp-btn-row">',
      '      <button id="tj-btn-apply-json" class="tj-imp-btn tj-imp-btn-primary" type="button">实时预览加载</button>',
      '      <button id="tj-btn-fill-current" class="tj-imp-btn" type="button">读取当前卷</button>',
      '      <button id="tj-btn-export-json" class="tj-imp-btn" type="button">导出 JSON</button>',
      '      <button id="tj-btn-copy-json" class="tj-imp-btn" type="button">复制</button>',
      '    </div>',
      '    <div id="tj-json-status" class="tj-imp-status" aria-live="polite">支持粘贴单节或整卷 JSON，自动校验并实时渲染到地图。</div>',
      '  </div>',
      '</div>',
    ].join('\n');

    const pickBanner = document.createElement('div');
    pickBanner.id = 'tj-coord-pick-banner';
    pickBanner.className = 'is-hidden';
    pickBanner.setAttribute('role', 'status');
    pickBanner.innerHTML =
      '<span id="tj-pick-banner-text">请点击地图定标</span>' +
      '<button id="tj-btn-cancel-pick" class="tj-pick-cancel-btn" type="button">取消 (Esc)</button>';

    document.body.appendChild(drawer);
    document.body.appendChild(pickBanner);

    state.els = {
      drawer,
      btnClose: drawer.querySelector('#tj-btn-close-import'),
      coordList: drawer.querySelector('#tj-coord-place-list'),
      textarea: drawer.querySelector('#tj-json-textarea'),
      btnApply: drawer.querySelector('#tj-btn-apply-json'),
      btnFillCurrent: drawer.querySelector('#tj-btn-fill-current'),
      btnExport: drawer.querySelector('#tj-btn-export-json'),
      btnCopy: drawer.querySelector('#tj-btn-copy-json'),
      status: drawer.querySelector('#tj-json-status'),
      pickBanner,
      pickBannerText: pickBanner.querySelector('#tj-pick-banner-text'),
      btnCancelPick: pickBanner.querySelector('#tj-btn-cancel-pick'),
    };
  }

  function attachHeaderButton() {
    const actions = document.querySelector('#tj-reader-panel .tj-header-actions');
    if (!actions || document.getElementById('tj-btn-open-import')) return Boolean(actions);
    const btn = document.createElement('button');
    btn.id = 'tj-btn-open-import';
    btn.className = 'tj-icon-btn';
    btn.type = 'button';
    btn.title = '打开按卷 JSON 实时导入/导出与地名点图定标抽屉';
    btn.innerHTML = '<span class="tj-lbl-desktop">积木/JSON</span><span class="tj-lbl-mobile">JSON</span>';
    btn.addEventListener('click', () => setOpen(!state.open));
    actions.insertBefore(btn, actions.firstChild);
    state.els.btnOpen = btn;
    return true;
  }

  function bindEvents() {
    const {
      btnClose,
      coordList,
      btnApply,
      btnFillCurrent,
      btnExport,
      btnCopy,
      btnCancelPick,
    } = state.els;

    btnClose.addEventListener('click', () => setOpen(false));
    btnApply.addEventListener('click', () => applyPastedJson());
    btnFillCurrent.addEventListener('click', () => {
      syncTextareaFromCurrent();
      setStatus('已将当前卷 JSON 填入编辑器，可直接编辑或导出。', 'ok');
    });
    btnExport.addEventListener('click', () => exportCurrentJson());
    btnCopy.addEventListener('click', () => copyCurrentJson());
    btnCancelPick.addEventListener('click', () => stopCoordPick(true));

    coordList.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest && e.target.closest('[data-pick-place]');
      if (!btn) return;
      const pName = btn.getAttribute('data-pick-place');
      if (pName) startCoordPick(pName);
    });

    // Track active volume & beat whenever reader switches beats
    window.addEventListener('tongjian:beat-change', (ev) => {
      const d = ev && ev.detail;
      if (!d || !d.beat) return;
      state.currentBeatId = d.beat.id;
      state.currentBeatIndex = Number.isInteger(d.index) ? d.index : 0;
      if (Array.isArray(d.beats) && d.beats.length) {
        const rs = window.TongjianReader && window.TongjianReader.getState ? window.TongjianReader.getState() : {};
        state.currentVolume = {
          volume: rs.volumeNumber || d.beat.volume || 1,
          title: rs.volumeTitle || `资治通鉴 · 卷${d.beat.volume || 1}`,
          beats: d.beats,
        };
      }
      if (state.open) renderCoordList();
    });

    // Capture-phase map click for coordinate picking (prevents upstream genealogy card from stealing click)
    document.addEventListener(
      'click',
      (e) => {
        if (!state.pickingPlace) return;
        const svg = document.getElementById('atlas-svg');
        if (!svg || !svg.contains(e.target)) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        const app = window.atlasApp;
        if (!app || !app.camera || !app.projector) {
          stopCoordPick(true);
          setStatus('地图投影尚未就绪，未能读取坐标。', 'err');
          return;
        }

        const geo = clientPointToGeo(e.clientX, e.clientY, svg.getBoundingClientRect(), app.camera, app.projector);
        const pickedName = state.pickingPlace;
        stopCoordPick(true);

        if (!geo) {
          setStatus(`读取「${pickedName}」坐标失败。`, 'err');
          return;
        }

        if (state.currentVolume) {
          updatePlaceCoordInVolume(state.currentVolume, state.currentBeatId, pickedName, geo);
          applyVolumeToApp(state.currentVolume, state.currentBeatIndex);
          if (state.els.drawer) {
            state.els.drawer.setAttribute('data-last-picked-place', pickedName);
            state.els.drawer.setAttribute('data-last-picked-coord', `${geo[0]},${geo[1]}`);
          }
          setStatus(`已更新「${pickedName}」坐标为 [${geo[0]}, ${geo[1]}]（已标记 verified），可点击「导出 JSON」保存。`, 'ok');
        }
      },
      true
    );

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.pickingPlace) {
        e.preventDefault();
        e.stopPropagation();
        stopCoordPick(true);
      }
    });
  }

  function mount() {
    if (state.mounted || typeof document === 'undefined') return;
    if (typeof window !== 'undefined' && window.__ATLAS_GUARD_BLOCKED) return;

    state.mounted = true;
    injectStyles();
    buildDom();
    bindEvents();

    // Reader panel might mount right before or right after this script
    if (!attachHeaderButton()) {
      let tries = 0;
      const timer = window.setInterval(() => {
        tries++;
        if (attachHeaderButton() || tries >= 40) {
          window.clearInterval(timer);
        }
      }, 50);
    }

    // Seed currentVolume if TongjianReader already booted
    if (window.TongjianReader && typeof window.TongjianReader.getState === 'function') {
      const rs = window.TongjianReader.getState();
      if (rs && rs.currentBeat && !state.currentVolume) {
        state.currentBeatId = rs.currentBeat.id;
        state.currentBeatIndex = rs.currentIndex || 0;
        if (typeof window.TongjianReader.getBeats === 'function') {
          const beats = window.TongjianReader.getBeats();
          if (Array.isArray(beats) && beats.length) {
            state.currentVolume = {
              volume: rs.volumeNumber || rs.currentBeat.volume || 1,
              title: rs.volumeTitle || `资治通鉴 · 卷${rs.volumeNumber || 1}`,
              beats,
            };
          }
        }
      }
    }
  }

  return {
    // Pure helpers (unit-testable in Node)
    normalizeVolumeInput,
    validateVolumePayload,
    clientPointToGeo,
    updatePlaceCoordInVolume,

    // Runtime API
    mount,
    setOpen,
    applyPastedJson,
    exportCurrentJson,
    startCoordPick,
    stopCoordPick,
    getState: () => ({
      mounted: state.mounted,
      open: state.open,
      pickingPlace: state.pickingPlace,
      currentBeatId: state.currentBeatId,
      beatCount: state.currentVolume && Array.isArray(state.currentVolume.beats) ? state.currentVolume.beats.length : 0,
      lastExportJson: state.lastExportJson,
    }),
  };
});
