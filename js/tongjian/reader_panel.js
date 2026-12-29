/**
 * Tongjian Atlas Studio — Floating Reader Window, Hu-Note Popover & Exact Year Controls (PR-02)
 * Pure zero-dependency UMD module:
 *   - Browser: mounts floating reader window, binds keyboard/year controls, exports window.TongjianReader
 *   - Node.js: exports pure helper functions for unit testing (parseYearInput, stepYear, clampBeatIndex, escapeHtml, renderSegmentsHtml, etc.)
 */
(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianReader = exported;
    if (root.HistoricalAtlasController && root.HistoricalAtlasController.prototype) {
      exported.hookAtlasAppBrand(root.HistoricalAtlasController.prototype);
    }
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => exported.mount(), { once: true });
      } else {
        exported.mount();
      }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const CATALOG_DATA =
    typeof module === 'object' && module.exports
      ? require('./catalog_data.js')
      : (root && root.TongjianCatalogData) || null;
  const SCHEMA =
    typeof module === 'object' && module.exports
      ? require('./schema.js')
      : (root && root.TongjianSchema) || null;

  function getCatalogData() {
    return CATALOG_DATA || (root && root.TongjianCatalogData) || null;
  }

  const DEFAULT_MIN_YEAR = -403;
  const DEFAULT_MAX_YEAR = 2026;
  const MOBILE_BREAKPOINT_PX = 768;
  const STORAGE_KEY = 'tongjian_reader_state_v1';
  const SAFE_BEAT_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
  const BEAT_ID_VOL_RE = /^tj_v(\d{3})_b\d+$/;
  const SAFE_VOLUME_URL_RE = /^data\/tongjian\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/;
  const MAX_STORED_STATE_LEN = 2048;
  const SHARE_BTN_DEFAULT_LABEL = '复制本节链接';
  const SHARE_BTN_COPIED_LABEL = '已复制链接';
  const SHARE_BTN_MANUAL_LABEL = '请复制地址栏';
  const SHARE_BTN_FEEDBACK_MS = 1800;
  const SHORT_TITLE_MAX_DEFAULT = 10;
  const SHORT_TITLE_EDGE_PUNCT_RE = /^[：:、，,；;·\s]+|[：:、，,；;·\s]+$/g;
  const SHORT_TITLE_COLON_RE = /[：:]/;
  const SHORT_TITLE_CLAUSE_RE = /[：:，,、；;与及]/;
  const SHORT_TITLE_BING_RE = /并/;
  const SHORT_TITLE_YEAR_PAREN_RE = /[（(](?:公元)?前?\s*\d{1,4}\s*年?[）)]$/;
  const VOLUMES_CATALOG = (CATALOG_DATA && CATALOG_DATA.VOLUMES_CATALOG) || Object.freeze([]);
  const DEFAULT_DEMO_URL = (VOLUMES_CATALOG[0] && VOLUMES_CATALOG[0].url) || 'data/tongjian/vol_001.json';
  const TONGJIAN_BRAND = Object.freeze({
    siteUrl: 'https://youmutongjian.top/',
    aboutUrl: 'https://github.com/guinanren0206011-hue/tongjian-atlas#readme',
    issuesUrl: 'https://github.com/guinanren0206011-hue/tongjian-atlas/issues',
    seal: { zh: '游目通鉴' },
    subtitle: {
      zh: '资治通鉴编年动态舆图 · 基于江山时序',
    },
    title: {
      zh: '游目通鉴 · 《资治通鉴》编年动态历史地图（基于江山时序）',
    },
    description: {
      zh: '游目通鉴（Tongjian Atlas）：《资治通鉴》卷一至卷十六（公元前403年至前141年，涵盖战国、秦、楚汉至汉初文景之治与吴楚七国之乱，按年收录通鉴原文、胡三省注、逐段白话对照、战国秦汉人物志与政权本末）与动态历史舆图深度联动的开源交互读史工具，基于江山时序（DeanChensj/jiangshan-map）构建。',
    },
    aboutTitle: { zh: '关于游目通鉴' },
    aboutSub: { zh: '站内使用说明 · 卷目数据与开源致谢' },
    feedbackTitle: { zh: '纠错与建议反馈' },
    feedbackSub: { zh: '前往游目通鉴 GitHub Issues 反馈' },
    projectRepoTitle: { zh: '游目通鉴 · 本项目仓库' },
    projectRepoSub: { zh: 'guinanren0206011-hue/tongjian-atlas · 编年伴读与卷次数据' },
    disclaimerLink: { zh: '数据源与声明' },
    projectRepoUrl: 'https://github.com/guinanren0206011-hue/tongjian-atlas',
    upstreamRepoUrl: 'https://github.com/DeanChensj/jiangshan-map',
  });
  const GITHUB_MENU_TITLES = Object.freeze({
    zh: '开源仓库与上游底图致谢',
  });

  /* --------------------------------------------------------------------------
     Pure Helper Functions (strictly deterministic & unit-testable in Node)
     -------------------------------------------------------------------------- */

  function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Parse user year input into an integer year in [minYear, maxYear] (never 0).
   * Supports: "-312", "前312", "公元前312年", "312 BCE", "312 BC", "1084", "公元1084年".
   * Returns integer year or null if invalid.
   */
  function parseYearInput(rawInput, minYear = DEFAULT_MIN_YEAR, maxYear = DEFAULT_MAX_YEAR) {
    if (rawInput === null || rawInput === undefined) return null;
    const trimmed = String(rawInput).trim();
    if (!trimmed) return null;

    let isBce = false;
    let body = trimmed;

    if (/^(?:公元前|前)\s*/.test(body)) {
      isBce = true;
      body = body.replace(/^(?:公元前|前)\s*/, '');
    } else if (/^公元\s*/.test(body)) {
      body = body.replace(/^公元\s*/, '');
    }

    if (/\s*(?:BCE|BC)$/i.test(body)) {
      isBce = true;
      body = body.replace(/\s*(?:BCE|BC)$/i, '');
    } else if (/\s*(?:CE|AD)$/i.test(body)) {
      body = body.replace(/\s*(?:CE|AD)$/i, '');
    }

    body = body.replace(/\s*年$/, '').trim();

    if (!/^[+-]?\d+$/.test(body)) return null;
    let num = Number(body);
    if (!Number.isSafeInteger(num) || num === 0) return null;

    if (isBce && num > 0) {
      num = -num;
    }

    if (num < minYear) return minYear;
    if (num > maxYear) return maxYear;
    return num;
  }

  /**
   * Step year by an arbitrary non-zero integer delta (e.g. ±1, ±10),
   * skipping non-existent year 0 and clamping to [minYear, maxYear].
   */
  function stepYear(currentYear, delta, minYear = DEFAULT_MIN_YEAR, maxYear = DEFAULT_MAX_YEAR) {
    const base = Number.isInteger(currentYear) && currentYear !== 0 ? currentYear : minYear;
    const step = Number.isFinite(delta) && Math.trunc(delta) !== 0 ? Math.trunc(delta) : (delta >= 0 ? 1 : -1);
    let next = base + step;
    if (base < 0 && next >= 0) next += 1;
    else if (base > 0 && next <= 0) next -= 1;
    if (next < minYear) return minYear;
    if (next > maxYear) return maxYear;
    return next;
  }

  /**
   * Find beat index matching an exact historical year (returns -1 if none in current volume).
   */
  function findBeatIndexByYear(beats, year) {
    if (!Array.isArray(beats) || !Number.isInteger(year) || year === 0) return -1;
    for (let i = 0; i < beats.length; i++) {
      if (beats[i] && beats[i].year === year) return i;
    }
    return -1;
  }

  /**
   * Find exact year match in beats, or fall back to the nearest beat by absolute year distance
   * (breaking ties toward the latest beat on or before year).
   */
  function findNearestBeatIndexByYear(beats, year) {
    if (!Array.isArray(beats) || !beats.length || !Number.isInteger(year) || year === 0) return -1;
    const exactIdx = findBeatIndexByYear(beats, year);
    if (exactIdx !== -1) return exactIdx;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      if (!b || !Number.isInteger(b.year)) continue;
      const dist = Math.abs(b.year - year);
      if (
        dist < bestDist ||
        (dist === bestDist && b.year <= year && beats[bestIdx] && beats[bestIdx].year > year)
      ) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  /**
   * Format integer year for display (e.g. -316 -> "公元前 316 年", 1084 -> "公元 1084 年").
   */
  function formatYearLabel(year) {
    if (!Number.isInteger(year) || year === 0) return '—';
    return year < 0 ? `公元前 ${-year} 年` : `公元 ${year} 年`;
  }

  function resolveBeatBaseMapYear(beat) {
    const schemaMod = SCHEMA || (root && root.TongjianSchema);
    if (schemaMod && typeof schemaMod.resolveBeatBaseMapYear === 'function') {
      return schemaMod.resolveBeatBaseMapYear(beat);
    }
    if (!beat || typeof beat !== 'object' || Array.isArray(beat)) return null;
    const isValidYear = (val) =>
      typeof val === 'number' &&
      Number.isInteger(val) &&
      val !== 0 &&
      val >= DEFAULT_MIN_YEAR &&
      val <= DEFAULT_MAX_YEAR;
    if (isValidYear(beat.baseMapYear)) return beat.baseMapYear;
    if (isValidYear(beat.year)) return beat.year;
    return null;
  }

  function stripShortTitleEdgePunct(raw) {
    return String(raw || '').replace(SHORT_TITLE_EDGE_PUNCT_RE, '');
  }

  function formatBeatChipLabel(beat) {
    if (beat && typeof beat.shortTitle === 'string' && beat.shortTitle.trim()) {
      return beat.shortTitle.trim();
    }
    const rawTitle = beat && typeof beat.title === 'string' ? beat.title.trim() : '';
    let cleaned = stripShortTitleEdgePunct(rawTitle);
    if (!cleaned || cleaned.length <= SHORT_TITLE_MAX_DEFAULT) {
      return cleaned;
    }

    const noYearParen = stripShortTitleEdgePunct(cleaned.replace(SHORT_TITLE_YEAR_PAREN_RE, ''));
    if (noYearParen && noYearParen.length <= SHORT_TITLE_MAX_DEFAULT) {
      return noYearParen;
    }
    if (noYearParen) {
      cleaned = noYearParen;
    }

    if (SHORT_TITLE_COLON_RE.test(cleaned)) {
      const colonParts = cleaned
        .split(SHORT_TITLE_COLON_RE)
        .map(stripShortTitleEdgePunct)
        .filter(Boolean);
      if (colonParts.length > 0 && colonParts[0].length >= 2 && colonParts[0].length <= SHORT_TITLE_MAX_DEFAULT) {
        return colonParts[0];
      }
    }

    let parts = cleaned
      .split(SHORT_TITLE_CLAUSE_RE)
      .map(stripShortTitleEdgePunct)
      .filter(Boolean);

    // Split on 并 only as a last resort so verb uses like "田氏尽并齐" stay intact when higher-order breaks exist.
    if (parts.length <= 1 && cleaned.includes('并')) {
      const bingParts = cleaned
        .split(SHORT_TITLE_BING_RE)
        .map(stripShortTitleEdgePunct)
        .filter(Boolean);
      if (bingParts.length > 1 && bingParts[0].length >= 2) {
        parts = bingParts;
      }
    }

    if (!parts.length) return cleaned;

    const first = parts[0];
    if (parts.length >= 2) {
      const second = parts[1];
      const combined = `${first}·${second}`;
      if (combined.length <= SHORT_TITLE_MAX_DEFAULT && (second.length >= 2 || first.length < 2)) {
        return combined;
      }
    }
    return first;
  }

  /**
   * Clamp discrete beat index strictly inside [0, total - 1].
   */
  function clampBeatIndex(index, total) {
    if (!Number.isInteger(total) || total <= 0) return -1;
    const raw = Number.isFinite(index) ? Math.trunc(index) : 0;
    if (raw < 0) return 0;
    if (raw >= total) return total - 1;
    return raw;
  }

  /**
   * Compute next beat index from keyboard ArrowLeft / ArrowRight with strict clamping.
   */
  function resolveKeyboardBeatStep(key, currentIndex, total) {
    if (!Number.isInteger(total) || total <= 0) return -1;
    if (key === 'ArrowLeft') return clampBeatIndex(currentIndex - 1, total);
    if (key === 'ArrowRight') return clampBeatIndex(currentIndex + 1, total);
    return clampBeatIndex(currentIndex, total);
  }

  function safeDecodeUriComponent(raw) {
    if (typeof raw !== 'string') return null;
    try {
      return decodeURIComponent(raw);
    } catch (_) {
      return null;
    }
  }

  function parseDeepLinkChunk(chunk, target) {
    if (typeof chunk !== 'string' || !chunk) return;
    const trimmed = chunk.replace(/^[?#]+/, '');
    if (!trimmed) return;
    const pairs = trimmed.split('&');
    for (let i = 0; i < pairs.length; i++) {
      const pair = pairs[i];
      if (!pair) continue;
      const eqIdx = pair.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = safeDecodeUriComponent(pair.slice(0, eqIdx));
      const val = safeDecodeUriComponent(pair.slice(eqIdx + 1));
      if (key === null || val === null) continue;
      if (key === 'beat' && target.beatId === null) {
        if (SAFE_BEAT_ID_RE.test(val)) {
          target.beatId = val;
        }
      } else if (key === 'vol' && target.volume === null) {
        if (/^\d+$/.test(val)) {
          const num = Number(val);
          if (Number.isSafeInteger(num) && num >= 1) {
            target.volume = num;
          }
        }
      } else if (key === 'year' && target.year === null) {
        if (/^[+-]?\d+$/.test(val)) {
          const num = Number(val);
          if (
            Number.isSafeInteger(num) &&
            num !== 0 &&
            num >= DEFAULT_MIN_YEAR &&
            num <= DEFAULT_MAX_YEAR
          ) {
            target.year = num;
          }
        }
      }
    }
  }

  function parseBeatDeepLink(hashOrSearch) {
    const result = { beatId: null, volume: null, year: null };
    if (typeof hashOrSearch !== 'string') return result;
    const raw = hashOrSearch.trim();
    if (!raw) return result;

    const hashIdx = raw.indexOf('#');
    if (hashIdx >= 0) {
      parseDeepLinkChunk(raw.slice(hashIdx + 1), result);
      const beforeHash = raw.slice(0, hashIdx);
      const qIdx = beforeHash.indexOf('?');
      if (qIdx >= 0) {
        parseDeepLinkChunk(beforeHash.slice(qIdx + 1), result);
      }
      return result;
    }

    const qIdx = raw.indexOf('?');
    parseDeepLinkChunk(qIdx >= 0 ? raw.slice(qIdx + 1) : raw, result);
    return result;
  }

  function formatBeatDeepLinkHash(beatId) {
    if (typeof beatId !== 'string' || !SAFE_BEAT_ID_RE.test(beatId)) return '';
    return `#beat=${encodeURIComponent(beatId)}`;
  }

  function parseStoredReaderState(rawJson) {
    if (typeof rawJson !== 'string' || rawJson.length === 0 || rawJson.length > MAX_STORED_STATE_LEN) {
      return null;
    }
    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch (_) {
      return null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (parsed.version !== 1) return null;
    if (typeof parsed.beatId !== 'string') return null;
    if (parsed.beatId !== '' && !SAFE_BEAT_ID_RE.test(parsed.beatId)) return null;
    if (typeof parsed.volumeUrl !== 'string') return null;
    if (parsed.volumeUrl !== '' && !SAFE_VOLUME_URL_RE.test(parsed.volumeUrl)) return null;
    if (typeof parsed.translationExpanded !== 'boolean') return null;

    return {
      version: 1,
      beatId: parsed.beatId,
      volumeUrl: parsed.volumeUrl,
      translationExpanded: parsed.translationExpanded,
    };
  }

  function lookupBeatEntry(beatById, beatId) {
    if (!beatId || typeof beatId !== 'string' || !beatById || typeof beatById !== 'object') return null;
    // Guard against prototype keys such as "constructor" or "toString" which match SAFE_BEAT_ID_RE.
    if (!Object.prototype.hasOwnProperty.call(beatById, beatId)) return null;
    const entry = beatById[beatId];
    return entry && typeof entry === 'object' && typeof entry.volumeUrl === 'string' && entry.volumeUrl
      ? entry
      : null;
  }

  function resolveVolumeUrlForBeatId(beatId, catalog = VOLUMES_CATALOG, beatById = null) {
    if (!beatId || typeof beatId !== 'string') return '';
    const liveBeatById =
      beatById && typeof beatById === 'object'
        ? beatById
        : (getCatalogData() && getCatalogData().BEAT_BY_ID) || null;
    const entry = lookupBeatEntry(liveBeatById, beatId);
    if (entry) return entry.volumeUrl;

    const match = beatId.match(BEAT_ID_VOL_RE);
    if (!match) return '';
    const volNum = Number(match[1]);
    if (!Number.isInteger(volNum) || volNum < 1) return '';
    const list = Array.isArray(catalog) ? catalog : VOLUMES_CATALOG;
    const volEntry = list.find((v) => v && v.volume === volNum && typeof v.url === 'string' && v.url);
    return volEntry ? volEntry.url : '';
  }

  function resolveVolumeEntryForYear(year, catalog = VOLUMES_CATALOG) {
    if (!Number.isInteger(year) || year === 0) return null;
    const list = Array.isArray(catalog) ? catalog : VOLUMES_CATALOG;
    let minStart = Infinity;
    let maxEnd = -Infinity;
    const valid = [];

    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      if (
        !v ||
        typeof v.url !== 'string' ||
        !v.url ||
        !Number.isInteger(v.yearStart) ||
        !Number.isInteger(v.yearEnd)
      ) {
        continue;
      }
      if (year >= v.yearStart && year <= v.yearEnd) {
        return v;
      }
      if (v.yearStart < minStart) minStart = v.yearStart;
      if (v.yearEnd > maxEnd) maxEnd = v.yearEnd;
      valid.push(v);
    }

    // If year falls in a gap between two catalog volumes, pick the nearest volume boundary;
    // years outside the catalog range return null so upstream map eras remain untouched.
    if (valid.length && year >= minStart && year <= maxEnd) {
      let best = null;
      let bestDist = Infinity;
      for (let i = 0; i < valid.length; i++) {
        const v = valid[i];
        const dist = Math.min(Math.abs(year - v.yearStart), Math.abs(year - v.yearEnd));
        if (dist < bestDist) {
          bestDist = dist;
          best = v;
        }
      }
      return best;
    }

    return null;
  }

  function resolveBootTarget({
    hash = '',
    search = '',
    storedState = null,
    catalog = VOLUMES_CATALOG,
    beatById = null,
    beatsIndex = null,
    defaultUrl = DEFAULT_DEMO_URL,
  } = {}) {
    const cd = getCatalogData();
    const resolvedBeatById =
      beatById && typeof beatById === 'object' ? beatById : (cd && cd.BEAT_BY_ID) || {};
    const resolvedBeatsIndex = Array.isArray(beatsIndex)
      ? beatsIndex
      : (cd && Array.isArray(cd.BEATS_INDEX) ? cd.BEATS_INDEX : []);

    const fromHash = parseBeatDeepLink(hash);
    const fromSearch = parseBeatDeepLink(search);
    const urlBeatId = fromHash.beatId || fromSearch.beatId;
    const urlVolume = fromHash.volume !== null ? fromHash.volume : fromSearch.volume;
    const urlYear = fromHash.year !== null ? fromHash.year : fromSearch.year;
    const translationExpanded = Boolean(storedState && storedState.translationExpanded);
    const catalogList = Array.isArray(catalog) ? catalog : [];

    const urlBeatVolUrl = resolveVolumeUrlForBeatId(urlBeatId, catalogList, resolvedBeatById);
    if (urlBeatVolUrl) {
      return {
        source: 'url',
        volumeUrl: urlBeatVolUrl,
        targetBeatId: urlBeatId,
        initialIndex: 0,
        translationExpanded,
      };
    }

    if (urlVolume !== null) {
      const volEntry = catalogList.find((v) => v && v.volume === urlVolume && typeof v.url === 'string' && v.url);
      if (volEntry) {
        return {
          source: 'url',
          volumeUrl: volEntry.url,
          targetBeatId: '',
          initialIndex: 0,
          translationExpanded,
        };
      }
    }

    if (urlYear !== null) {
      const yearBeat = resolvedBeatsIndex.find(
        (b) => b && b.year === urlYear && typeof b.volumeUrl === 'string' && b.volumeUrl && typeof b.id === 'string' && b.id
      );
      if (yearBeat) {
        return {
          source: 'url',
          volumeUrl: yearBeat.volumeUrl,
          targetBeatId: yearBeat.id,
          initialIndex: 0,
          targetYear: urlYear,
          translationExpanded,
        };
      }
      const yearVolEntry = resolveVolumeEntryForYear(urlYear, catalogList);
      if (yearVolEntry) {
        return {
          source: 'url',
          volumeUrl: yearVolEntry.url,
          targetBeatId: '',
          initialIndex: 0,
          targetYear: urlYear,
          translationExpanded,
        };
      }
      return {
        source: 'url',
        volumeUrl: defaultUrl,
        targetBeatId: '',
        initialIndex: 0,
        targetYear: urlYear,
        syncMapOnBoot: false,
        translationExpanded,
      };
    }

    const storedBeatId = storedState && typeof storedState.beatId === 'string' ? storedState.beatId : '';
    const storedBeatVolUrl = resolveVolumeUrlForBeatId(storedBeatId, catalogList, resolvedBeatById);
    if (storedBeatVolUrl) {
      return {
        source: 'storage',
        volumeUrl: storedBeatVolUrl,
        targetBeatId: storedBeatId,
        initialIndex: 0,
        translationExpanded,
      };
    }

    const storedVolumeUrl = storedState && typeof storedState.volumeUrl === 'string' ? storedState.volumeUrl : '';
    if (storedVolumeUrl) {
      const storedVolEntry = catalogList.find((v) => v && v.url === storedVolumeUrl);
      if (storedVolEntry) {
        return {
          source: 'storage',
          volumeUrl: storedVolumeUrl,
          targetBeatId: '',
          initialIndex: 0,
          translationExpanded,
        };
      }
    }

    return {
      source: 'default',
      volumeUrl: defaultUrl,
      targetBeatId: '',
      initialIndex: 0,
      translationExpanded,
    };
  }

  function resolveCrossVolumeStep({
    direction,
    currentIndex,
    beatCount,
    volumeUrl,
    isCustomVolume = false,
    catalog = VOLUMES_CATALOG,
  } = {}) {
    const dir = direction >= 0 ? 1 : -1;
    if (!Number.isInteger(beatCount) || beatCount <= 0) return { kind: 'none' };
    const next = (Number.isInteger(currentIndex) ? currentIndex : 0) + dir;
    if (next >= 0 && next < beatCount) {
      return { kind: 'beat', index: next };
    }
    if (isCustomVolume || !Array.isArray(catalog) || catalog.length === 0) {
      return { kind: 'none' };
    }
    const volIdx = catalog.findIndex((v) => v && v.url === volumeUrl);
    const targetVolIdx = volIdx + dir;
    if (volIdx < 0 || targetVolIdx < 0 || targetVolIdx >= catalog.length) {
      return { kind: 'none' };
    }
    return {
      kind: 'volume',
      volumeUrl: catalog[targetVolIdx].url,
      volumeNumber: catalog[targetVolIdx].volume,
      targetPosition: dir > 0 ? 'first' : 'last',
    };
  }

  function isMobileViewportWidth(width) {
    return Number.isFinite(width) && width > 0 && width <= MOBILE_BREAKPOINT_PX;
  }

  function normalizeMobileSheetState(mode) {
    if (mode === 'peek' || mode === 'half' || mode === 'full') return mode;
    return 'half';
  }

  function resolveViewportFocusFracs({ mobile = false, sheetState = 'half', collapsed = false, dockSide = 'right' } = {}) {
    if (mobile) {
      const normalized = normalizeMobileSheetState(sheetState);
      if (normalized === 'peek') {
        return { xFrac: 0.5, yFrac: 0.45, visibleHFrac: 0.78 };
      }
      return { xFrac: 0.5, yFrac: 0.255, visibleHFrac: 0.43 };
    }
    return {
      xFrac: collapsed ? 0.5 : dockSide === 'left' ? 0.66 : 0.34,
      yFrac: 0.48,
      visibleHFrac: 1.0,
    };
  }

  function resolveMobileSheetSnap(currentHeightPx, viewportHeightPx, deltaY = 0) {
    const vh = Number.isFinite(viewportHeightPx) && viewportHeightPx > 0 ? viewportHeightPx : 844;
    const h = Number.isFinite(currentHeightPx) ? currentHeightPx : vh * 0.5;
    const dy = Number.isFinite(deltaY) ? deltaY : 0;
    const ratio = h / vh;

    if (dy <= -45) {
      return ratio > 0.52 ? 'full' : 'half';
    }
    if (dy >= 45) {
      return ratio < 0.48 ? 'peek' : 'half';
    }
    if (ratio < 0.27) return 'peek';
    if (ratio > 0.68) return 'full';
    return 'half';
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Build beat-scoped person surface matchers and exclusion guards from a canonical person registry.
   * Ambiguous short titles (e.g. "文侯", "武侯", "襄子") only activate when explicitly listed in beat.persons[].
   */
  function buildBeatPersonMatchers(beat, personRegistry) {
    const matchersBySurface = new Map();
    const skipSet = new Set();

    let byId = null;
    if (personRegistry instanceof Map) {
      byId = personRegistry;
    } else if (Array.isArray(personRegistry)) {
      byId = new Map();
      for (let i = 0; i < personRegistry.length; i++) {
        const p = personRegistry[i];
        if (p && typeof p.id === 'string' && p.id.trim()) {
          byId.set(p.id.trim(), p);
        }
      }
    }

    if (!byId || byId.size === 0) {
      return { matchers: [], skipForms: [] };
    }

    const beatVolume = beat && Number.isInteger(beat.volume) ? beat.volume : null;

    // 1. Unambiguous global autoMatchForms
    byId.forEach((person) => {
      if (
        beatVolume !== null &&
        Array.isArray(person.activeVolumes) &&
        person.activeVolumes.length > 0 &&
        !person.activeVolumes.includes(beatVolume)
      ) {
        return;
      }
      const forms = Array.isArray(person.autoMatchForms) ? person.autoMatchForms : [];
      for (let i = 0; i < forms.length; i++) {
        const surface = typeof forms[i] === 'string' ? forms[i].trim() : '';
        if (!surface || matchersBySurface.has(surface)) continue;
        matchersBySurface.set(surface, {
          surface,
          personId: person.id,
          canonicalName: person.canonicalName || surface,
          isAlias: surface !== person.canonicalName,
          factionId: person.factionId || '',
        });
      }
    });

    // 2. Context-scoped beat overrides (take precedence for short/ambiguous titles in this beat)
    const beatPersons = beat && Array.isArray(beat.persons) ? beat.persons : [];
    for (let i = 0; i < beatPersons.length; i++) {
      const bp = beatPersons[i];
      if (!bp || typeof bp.personId !== 'string') continue;
      const person = byId.get(bp.personId.trim());
      if (!person) continue;
      if (Array.isArray(bp.excludeForms)) {
        for (let k = 0; k < bp.excludeForms.length; k++) {
          const ex = typeof bp.excludeForms[k] === 'string' ? bp.excludeForms[k].trim() : '';
          if (ex) skipSet.add(ex);
        }
      }
      const surfaces = Array.isArray(bp.surfaceForms) ? bp.surfaceForms : [];
      for (let k = 0; k < surfaces.length; k++) {
        const surface = typeof surfaces[k] === 'string' ? surfaces[k].trim() : '';
        if (!surface) continue;
        matchersBySurface.set(surface, {
          surface,
          personId: person.id,
          canonicalName: person.canonicalName || surface,
          isAlias: surface !== person.canonicalName,
          factionId: person.factionId || '',
        });
      }
    }

    return {
      matchers: Array.from(matchersBySurface.values()),
      skipForms: Array.from(skipSet),
    };
  }

  /**
   * Compile the longest-match-first entity matcher once per beat/render call so multi-segment beats
   * avoid recompiling the alternation RegExp on every text segment.
   */
  function compileEntityMatcher(places, personMatchers, skipForms) {
    const tokenMap = new Map();
    const surfaces = [];

    if (Array.isArray(skipForms)) {
      for (let i = 0; i < skipForms.length; i++) {
        const s = typeof skipForms[i] === 'string' ? skipForms[i].trim() : '';
        if (!s || tokenMap.has(s)) continue;
        tokenMap.set(s, { kind: 'skip' });
        surfaces.push(s);
      }
    }

    if (Array.isArray(places)) {
      for (let i = 0; i < places.length; i++) {
        const p = places[i];
        if (!p || typeof p.name !== 'string') continue;
        const trimmed = p.name.trim();
        if (!trimmed || tokenMap.has(trimmed)) continue;
        tokenMap.set(trimmed, { kind: 'place', data: p });
        surfaces.push(trimmed);
      }
    }

    if (Array.isArray(personMatchers)) {
      for (let i = 0; i < personMatchers.length; i++) {
        const pm = personMatchers[i];
        if (!pm || typeof pm.surface !== 'string') continue;
        const trimmed = pm.surface.trim();
        if (!trimmed || tokenMap.has(trimmed)) continue;
        tokenMap.set(trimmed, { kind: 'person', data: pm });
        surfaces.push(trimmed);
      }
    }

    if (surfaces.length === 0) return null;

    surfaces.sort((a, b) => b.length - a.length);
    return {
      tokenMap,
      regex: new RegExp(surfaces.map(escapeRegex).join('|'), 'g'),
    };
  }

  /**
   * Single-pass, longest-match-first, XSS-safe highlighter for both places and historical persons.
   * Guarantees zero nested or overlapping HTML tags; skipForms shield longer non-target names (e.g. 赵武侯).
   */
  function highlightEntitiesInText(plainText, places, personMatchers, skipForms, matchCollector, compiledMatcher) {
    const text = String(plainText === null || plainText === undefined ? '' : plainText);
    if (!text) return '';

    const compiled =
      compiledMatcher === undefined
        ? compileEntityMatcher(places, personMatchers, skipForms)
        : compiledMatcher;
    if (!compiled || !compiled.regex || !compiled.tokenMap) return escapeHtml(text);

    const { tokenMap, regex: re } = compiled;
    re.lastIndex = 0;

    let out = '';
    let lastIndex = 0;
    let match;
    while ((match = re.exec(text)) !== null) {
      if (match.index > lastIndex) {
        out += escapeHtml(text.slice(lastIndex, match.index));
      }
      const matchedName = match[0];
      const entry = tokenMap.get(matchedName);

      if (!entry || entry.kind === 'skip') {
        out += escapeHtml(matchedName);
      } else if (entry.kind === 'place') {
        const p = entry.data;
        const status = p && (p.status === 'verified' || p.status === 'auto' || p.status === 'ambiguous')
          ? p.status
          : 'auto';
        const coordAttr =
          p && Array.isArray(p.resolvedCoord) && p.resolvedCoord.length === 2
            ? ` data-lng="${escapeHtml(p.resolvedCoord[0])}" data-lat="${escapeHtml(p.resolvedCoord[1])}"`
            : '';
        out += `<button type="button" class="tj-place-tag tj-place-${status}" data-place="${escapeHtml(matchedName)}" data-status="${status}"${coordAttr}>${escapeHtml(matchedName)}</button>`;
      } else if (entry.kind === 'person') {
        const pm = entry.data;
        const isAlias = Boolean(pm.isAlias);
        const tip = isAlias
          ? `查看人物志：${pm.canonicalName}（正文称「${matchedName}」）`
          : `查看人物志：${pm.canonicalName}`;
        if (matchCollector && typeof matchCollector.set === 'function') {
          if (!matchCollector.has(pm.personId)) {
            matchCollector.set(pm.personId, {
              personId: pm.personId,
              canonicalName: pm.canonicalName,
              surfaces: new Set([matchedName]),
              factionId: pm.factionId || '',
            });
          } else {
            matchCollector.get(pm.personId).surfaces.add(matchedName);
          }
        }
        out += `<button type="button" class="tj-person-tag${isAlias ? ' is-alias' : ''}" data-person-id="${escapeHtml(pm.personId)}" data-surface="${escapeHtml(matchedName)}" title="${escapeHtml(tip)}">${escapeHtml(matchedName)}</button>`;
      }
      lastIndex = match.index + matchedName.length;
    }
    if (lastIndex < text.length) {
      out += escapeHtml(text.slice(lastIndex));
    }
    return out;
  }

  /**
   * Highlight known places inside plain text safely (all output HTML-escaped).
   * Longest place names match first so shorter substrings do not split longer names.
   */
  function highlightPlacesInText(plainText, places) {
    return highlightEntitiesInText(plainText, places, [], [], null);
  }

  /**
   * Render TongjianBeat segments into safe HTML + extracted escaped-safe note table.
   * All text and hu_note content is strictly escaped to prevent XSS.
   */
  function renderSegmentsHtml(segments, places) {
    const segs = Array.isArray(segments) ? segments : [];
    const compiledMatcher = compileEntityMatcher(places, [], []);
    const notes = [];
    let html = '';

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (!seg || typeof seg.content !== 'string') continue;
      if (seg.type === 'text') {
        html += highlightEntitiesInText(seg.content, places, [], [], null, compiledMatcher);
      } else if (seg.type === 'hu_note') {
        const noteIdx = notes.length;
        notes.push(seg.content);
        html += `<button type="button" class="tj-hu-badge" data-note-idx="${noteIdx}" aria-expanded="false" aria-label="展开胡三省注">[胡注]</button>`;
      }
    }

    return { html, notes };
  }

  /**
   * Split TongjianBeat segments into classical paragraphs at `\n\n` boundaries
   * (preserving every hu_note in its exact paragraph, including leading/trailing notes)
   * and pair 1-to-1 with `\n\n`-delimited translation paragraphs when aligned.
   * When paragraph counts differ, falls back cleanly without losing any translation text.
   */
  function buildInterleavedParagraphs(segments, translation) {
    const segs = Array.isArray(segments) ? segments : [];
    const paraSegs = [];
    let curSegs = [];

    function flushParagraph() {
      if (!curSegs.length) return;
      const hasContent = curSegs.some(
        (s) => s.type === 'hu_note' || (typeof s.content === 'string' && s.content.trim().length > 0)
      );
      if (hasContent) {
        paraSegs.push(curSegs);
      }
      curSegs = [];
    }

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (!seg || typeof seg.content !== 'string') continue;
      if (seg.type === 'text') {
        const parts = seg.content.split(/\r?\n[ \t]*\r?\n+/);
        for (let k = 0; k < parts.length; k++) {
          if (k > 0) {
            flushParagraph();
          }
          const chunk = parts[k];
          if (chunk.length > 0) {
            curSegs.push({ type: 'text', content: chunk });
          }
        }
      } else if (seg.type === 'hu_note') {
        curSegs.push({ type: 'hu_note', content: seg.content });
      }
    }
    flushParagraph();

    const rawTrans = typeof translation === 'string' ? translation.trim() : '';
    const transParas = rawTrans
      ? rawTrans
          .split(/\r?\n[ \t]*\r?\n+/)
          .map((p) => p.trim())
          .filter(Boolean)
      : [];

    const hasTranslation = transParas.length > 0;
    const aligned = hasTranslation && paraSegs.length > 0 && transParas.length === paraSegs.length;
    const fallbackTranslation = hasTranslation && !aligned ? transParas.join('\n\n') : '';

    const paragraphs = paraSegs.map((pSegs, idx) => ({
      index: idx,
      segments: pSegs,
      translation: aligned
        ? transParas[idx]
        : hasTranslation && idx === paraSegs.length - 1
          ? fallbackTranslation
          : '',
    }));

    return {
      paragraphs,
      aligned,
      hasTranslation,
      fallbackTranslation,
    };
  }

  /**
   * Render interleaved classical paragraphs + inline [译] pills + per-paragraph translation blocks.
   * All classical text, place names, person names, Hu notes, and translations are strictly HTML-escaped (XSS-safe).
   */
  function renderInterleavedBodyHtml(segments, places, translation, options = {}) {
    const expandAll = Boolean(options && options.expandAll);
    const personMatchers = Array.isArray(options && options.personMatchers) ? options.personMatchers : [];
    const skipForms = Array.isArray(options && options.skipForms) ? options.skipForms : [];
    const compiledMatcher = compileEntityMatcher(places, personMatchers, skipForms);
    const matchedPersonsMap = new Map();
    const built = buildInterleavedParagraphs(segments, translation);
    const notes = [];
    const blocks = [];

    for (let i = 0; i < built.paragraphs.length; i++) {
      const para = built.paragraphs[i];
      let classicalHtml = '';

      for (let j = 0; j < para.segments.length; j++) {
        const seg = para.segments[j];
        if (!seg || typeof seg.content !== 'string') continue;
        if (seg.type === 'text') {
          classicalHtml += highlightEntitiesInText(
            seg.content,
            places,
            personMatchers,
            skipForms,
            matchedPersonsMap,
            compiledMatcher
          );
        } else if (seg.type === 'hu_note') {
          const noteIdx = notes.length;
          notes.push(seg.content);
          classicalHtml += `<button type="button" class="tj-hu-badge" data-note-idx="${noteIdx}" aria-expanded="false" aria-label="展开胡三省注">[胡注]</button>`;
        }
      }

      const hasParaTrans = typeof para.translation === 'string' && para.translation.trim().length > 0;
      const isFallback = hasParaTrans && !built.aligned;
      const btnCls = expandAll ? 'tj-para-trans-btn is-open' : 'tj-para-trans-btn';
      const transCls = expandAll
        ? `tj-para-trans is-open${isFallback ? ' tj-para-trans-fallback' : ''}`
        : `tj-para-trans is-hidden${isFallback ? ' tj-para-trans-fallback' : ''}`;
      const ariaExp = expandAll ? 'true' : 'false';
      const btnAriaLabel = expandAll
        ? isFallback
          ? '收起本节白话今译'
          : '收起本段白话今译'
        : isFallback
          ? '展开本节白话今译'
          : '展开本段白话今译';
      const tagLabel = isFallback ? '全译' : '译';

      const transBtnHtml = hasParaTrans
        ? `<button type="button" class="${btnCls}" data-para-idx="${i}" aria-expanded="${ariaExp}" aria-label="${btnAriaLabel}">[译]</button>`
        : '';
      const transDivHtml = hasParaTrans
        ? `<div class="${transCls}" data-para-idx="${i}"><span class="tj-trans-tag">${tagLabel}</span><span class="tj-para-trans-body">${escapeHtml(para.translation)}</span></div>`
        : '';

      blocks.push(
        `<section class="tj-para-block${expandAll && hasParaTrans ? ' is-open' : ''}" data-para-idx="${i}">` +
          `<p class="tj-para-classical">${classicalHtml}${transBtnHtml}</p>` +
          `${transDivHtml}` +
          '</section>'
      );
    }

    if (built.paragraphs.length === 0 && built.fallbackTranslation) {
      const transCls = expandAll
        ? 'tj-para-trans is-open tj-para-trans-fallback'
        : 'tj-para-trans is-hidden tj-para-trans-fallback';
      blocks.push(
        `<div class="${transCls}" data-para-idx="0"><span class="tj-trans-tag">全译</span><span class="tj-para-trans-body">${escapeHtml(built.fallbackTranslation)}</span></div>`
      );
    }

    return {
      html: blocks.join('\n'),
      notes,
      matchedPersons: Array.from(matchedPersonsMap.values()).map((entry) => ({
        personId: entry.personId,
        canonicalName: entry.canonicalName,
        surfaces: Array.from(entry.surfaces),
        factionId: entry.factionId,
      })),
      paraCount: built.paragraphs.length,
      hasTranslation: built.hasTranslation,
      aligned: built.aligned,
    };
  }

  /* --------------------------------------------------------------------------
     Browser Runtime Controller
     -------------------------------------------------------------------------- */

  const state = {
    mounted: false,
    volumeTitle: '资治通鉴 · 卷1 · 周纪一',
    volumeNumber: 1,
    volumeUrl: DEFAULT_DEMO_URL,
    isCustomVolume: false,
    volumeFetchSeq: 0,
    activeVolumeAbortController: null,
    mapSyncedToBeat: true,
    beats: [],
    currentIndex: 0,
    currentYear: -403,
    currentNotes: [],
    activeNoteIdx: -1,
    activeNoteAnchor: null,
    translationExpanded: false,
    collapsed: false,
    dockSide: 'right',
    mobileSheet: 'half',
    wasMobile: false,
    atlasRetryTimer: null,
    shareFeedbackTimer: null,
    personRegistry: new Map(),
    lastRenderMs: 0,
    els: {},
  };

  function isMobileViewport() {
    if (typeof window === 'undefined') return false;
    return isMobileViewportWidth(window.innerWidth);
  }

  function getAtlasApp() {
    return typeof window !== 'undefined' && window.atlasApp && !window.atlasApp.__guardBlocked
      ? window.atlasApp
      : null;
  }

  function resolveBrandLocale() {
    return 'zh';
  }

  function syncBrandHeader() {
    const loc = 'zh';
    if (typeof document === 'undefined') return loc;

    const sealEl = document.getElementById('txt-seal');
    if (sealEl) sealEl.textContent = TONGJIAN_BRAND.seal[loc];

    const subEl = document.getElementById('txt-subtitle');
    if (subEl) subEl.textContent = TONGJIAN_BRAND.subtitle[loc];

    const titleText = TONGJIAN_BRAND.title[loc];
    const descText = TONGJIAN_BRAND.description[loc];
    const canonicalUrl = TONGJIAN_BRAND.siteUrl;
    document.title = titleText;

    const setMetaAttr = (id, attr, val) => {
      const el = document.getElementById(id);
      if (el && val && typeof el.setAttribute === 'function') el.setAttribute(attr, val);
    };
    setMetaAttr('meta-description', 'content', descText);
    setMetaAttr('og-title', 'content', titleText);
    setMetaAttr('og-description', 'content', descText);
    setMetaAttr('og-url', 'content', canonicalUrl);
    setMetaAttr('tw-title', 'content', titleText);
    setMetaAttr('tw-description', 'content', descText);
    setMetaAttr('lnk-canonical', 'href', canonicalUrl);

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el && text) el.textContent = text;
    };
    setText('lbl-tj-about', TONGJIAN_BRAND.aboutTitle[loc]);
    setText('sub-tj-about', TONGJIAN_BRAND.aboutSub[loc]);
    setText('lbl-tj-feedback', TONGJIAN_BRAND.feedbackTitle[loc]);
    setText('sub-tj-feedback', TONGJIAN_BRAND.feedbackSub[loc]);
    setText('lbl-more-tongjian-repo', TONGJIAN_BRAND.projectRepoTitle[loc]);
    setText('sub-more-tongjian-repo', TONGJIAN_BRAND.projectRepoSub[loc]);
    setText('lnk-tj-disclaimer-about', TONGJIAN_BRAND.disclaimerLink[loc]);

    const ghBtn = document.getElementById('act-github-star');
    if (ghBtn) {
      const ghTitle = GITHUB_MENU_TITLES[loc];
      ghBtn.title = ghTitle;
      if (typeof ghBtn.setAttribute === 'function') {
        ghBtn.setAttribute('aria-label', ghTitle);
      }
    }
    if (
      typeof window !== 'undefined' &&
      window.TongjianAboutModal &&
      typeof window.TongjianAboutModal.setLocale === 'function'
    ) {
      window.TongjianAboutModal.setLocale(loc);
    }
    return loc;
  }

  function closeGithubPopover() {
    if (typeof document === 'undefined') return false;
    const popover = document.getElementById('tj-github-popover');
    const btn = document.getElementById('act-github-star');
    const wasOpen = Boolean(popover && !popover.classList.contains('is-hidden'));
    if (popover) popover.classList.add('is-hidden');
    if (btn) {
      btn.classList.remove('is-active');
      if (typeof btn.setAttribute === 'function') {
        btn.setAttribute('aria-expanded', 'false');
      }
    }
    return wasOpen;
  }

  function closeUpstreamHeaderPopovers() {
    const app = getAtlasApp();
    if (app && typeof app._closeHeaderPopovers === 'function') {
      app._closeHeaderPopovers('github');
      return;
    }
    if (typeof document === 'undefined') return;
    const pairs = [
      ['more-popover', 'act-more-menu', 'is-active'],
      ['layers-popover', 'act-layers-menu', 'is-active'],
    ];
    for (let i = 0; i < pairs.length; i++) {
      const [popId, btnId, activeCls] = pairs[i];
      const pop = document.getElementById(popId);
      const btn = document.getElementById(btnId);
      if (pop) pop.classList.add('is-hidden');
      if (btn) {
        btn.classList.remove(activeCls);
        if (typeof btn.setAttribute === 'function') {
          btn.setAttribute('aria-expanded', 'false');
        }
      }
    }
  }

  function hookAtlasAppBrand(target) {
    if (!target || typeof target !== 'object') return false;
    let hooked = false;
    const localeMethods = ['applyLocale', '_applyLocaleUi', '_syncDocumentSeoMeta'];
    for (let i = 0; i < localeMethods.length; i++) {
      const name = localeMethods[i];
      const orig = target[name];
      if (typeof orig === 'function' && !orig.__tjBrandWrapped) {
        const wrapped = function (...args) {
          const res = orig.apply(this, args);
          syncBrandHeader(this && this.locale);
          return res;
        };
        wrapped.__tjBrandWrapped = true;
        target[name] = wrapped;
        hooked = true;
      }
    }

    const origClosePopovers = target._closeHeaderPopovers;
    if (typeof origClosePopovers === 'function' && !origClosePopovers.__tjBrandWrapped) {
      const wrappedClose = function (...args) {
        if (args[0] !== 'github') closeGithubPopover();
        return origClosePopovers.apply(this, args);
      };
      wrappedClose.__tjBrandWrapped = true;
      target._closeHeaderPopovers = wrappedClose;
      hooked = true;
    }

    // Disable upstream quiz mode & upstream feedback modal so visitors never hit upstream services
    const disabledAsyncMethods = ['_openChallenge', '_ensureQuiz', '_ensureEraQuiz', '_ensureFeedback'];
    for (let i = 0; i < disabledAsyncMethods.length; i++) {
      const name = disabledAsyncMethods[i];
      if (!target[name] || !target[name].__tjDisabled) {
        const stub = function () {
          return Promise.resolve(false);
        };
        stub.__tjDisabled = true;
        target[name] = stub;
        hooked = true;
      }
    }
    if (!target.startChallenge || !target.startChallenge.__tjDisabled) {
      const stubStart = function () {
        return false;
      };
      stubStart.__tjDisabled = true;
      target.startChallenge = stubStart;
      hooked = true;
    }
    if (!target._openFeedback || !target._openFeedback.__tjRedirected) {
      const redirectFeedback = function () {
        if (typeof window !== 'undefined' && typeof window.open === 'function') {
          window.open(TONGJIAN_BRAND.issuesUrl, '_blank', 'noopener,noreferrer');
        }
        return Promise.resolve(false);
      };
      redirectFeedback.__tjRedirected = true;
      target._openFeedback = redirectFeedback;
      hooked = true;
    }
    if (!target._syncSeoDirectoryLocale || !target._syncSeoDirectoryLocale.__tjDisabled) {
      const noopSeoDir = function () {};
      noopSeoDir.__tjDisabled = true;
      target._syncSeoDirectoryLocale = noopSeoDir;
      hooked = true;
    }

    // Strip upstream quiz entries from quick search index
    const origEnsureSearchIndex = target._ensureSearchIndex;
    if (typeof origEnsureSearchIndex === 'function' && !origEnsureSearchIndex.__tjQuizStripped) {
      const wrappedSearchIndex = function (...args) {
        const list = origEnsureSearchIndex.apply(this, args);
        if (Array.isArray(list)) {
          const filtered = list.filter((item) => item && item.kind !== 'quiz');
          this.searchIndex = filtered;
          return filtered;
        }
        return list;
      };
      wrappedSearchIndex.__tjQuizStripped = true;
      target._ensureSearchIndex = wrappedSearchIndex;
      hooked = true;
    }
    if (Array.isArray(target.searchIndex)) {
      target.searchIndex = target.searchIndex.filter((item) => item && item.kind !== 'quiz');
    }

    return hooked;
  }

  function ensureBrandLocaleHooks() {
    syncBrandHeader();
    if (typeof window === 'undefined') return;

    if (window.HistoricalAtlasController && window.HistoricalAtlasController.prototype) {
      hookAtlasAppBrand(window.HistoricalAtlasController.prototype);
    }

    const app = getAtlasApp();
    if (app) {
      hookAtlasAppBrand(app);
      syncBrandHeader(app.locale);
      return;
    }

    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts++;
      const readyApp = getAtlasApp();
      if (readyApp) {
        window.clearInterval(timer);
        hookAtlasAppBrand(readyApp);
        syncBrandHeader(readyApp.locale);
      } else if (attempts >= 60) {
        window.clearInterval(timer);
      }
    }, 50);
  }

  function bindHeaderGithubMenu() {
    if (typeof document === 'undefined') return;
    const btn = document.getElementById('act-github-star');
    const popover = document.getElementById('tj-github-popover');
    if (!btn || !popover || btn.__tjGithubMenuBound) return;
    btn.__tjGithubMenuBound = true;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = popover.classList.contains('is-hidden');
      closeUpstreamHeaderPopovers();
      if (willOpen) {
        const navEl = document.getElementById('nav-bar');
        if (
          typeof btn.getBoundingClientRect === 'function' &&
          navEl &&
          typeof navEl.getBoundingClientRect === 'function'
        ) {
          const btnRect = btn.getBoundingClientRect();
          const navRect = navEl.getBoundingClientRect();
          if (navRect.width > 0 && btnRect.width > 0) {
            popover.style.right = `${Math.max(8, Math.round(navRect.right - btnRect.right))}px`;
          }
        }
        popover.classList.remove('is-hidden');
        btn.classList.add('is-active');
        btn.setAttribute('aria-expanded', 'true');
      } else {
        closeGithubPopover();
      }
    });

    popover.addEventListener('click', () => {
      closeGithubPopover();
    });

    document.addEventListener('click', (e) => {
      if (popover.classList.contains('is-hidden')) return;
      if (popover.contains(e.target) || btn.contains(e.target)) return;
      closeGithubPopover();
    });
  }

  function getYearBounds() {
    const app = getAtlasApp();
    return {
      minYear: app && Number.isInteger(app.minYear) ? app.minYear : DEFAULT_MIN_YEAR,
      maxYear: app && Number.isInteger(app.maxYear) ? app.maxYear : DEFAULT_MAX_YEAR,
    };
  }

  function getOpenMapFocusFracs() {
    return resolveViewportFocusFracs({
      mobile: isMobileViewport(),
      sheetState: state.mobileSheet,
      collapsed: state.collapsed,
      dockSide: state.dockSide,
    });
  }

  const MAP_SAFE_FALLBACK = Object.freeze({ minX: -48, maxX: 1048, minY: -12, maxY: 712 });
  const MAP_TERRAIN_FALLBACK = Object.freeze({ minX: -80, maxX: 1080, minY: -40, maxY: 740 });

  function getMapSafeBounds() {
    if (
      typeof window !== 'undefined' &&
      window.TongjianOverlay &&
      window.TongjianOverlay.MAP_SAFE_BOUNDS
    ) {
      return window.TongjianOverlay.MAP_SAFE_BOUNDS;
    }
    return MAP_SAFE_FALLBACK;
  }

  function getMapTerrainBounds() {
    if (
      typeof window !== 'undefined' &&
      window.TongjianOverlay &&
      window.TongjianOverlay.MAP_TERRAIN_BOUNDS
    ) {
      return window.TongjianOverlay.MAP_TERRAIN_BOUNDS;
    }
    return MAP_TERRAIN_FALLBACK;
  }

  function clampCameraToMapTerrain(cam, bounds) {
    if (!cam || !Number.isFinite(cam.x) || !Number.isFinite(cam.y) || !Number.isFinite(cam.w) || !Number.isFinite(cam.h)) {
      return cam;
    }
    const b = bounds || getMapTerrainBounds();
    const maxSpanW = b.maxX - b.minX;
    const maxSpanH = b.maxY - b.minY;
    const x =
      cam.w >= maxSpanW
        ? (b.minX + b.maxX - cam.w) * 0.5
        : Math.max(b.minX, Math.min(b.maxX - cam.w, cam.x));
    const y =
      cam.h >= maxSpanH
        ? (b.minY + b.maxY - cam.h) * 0.5
        : Math.max(b.minY, Math.min(b.maxY - cam.h, cam.y));
    return { x, y, w: cam.w, h: cam.h };
  }

  function focusScreenPointOnMap(sx, sy, targetWidth = 260) {
    const app = getAtlasApp();
    if (!app || typeof app._animateCameraTo !== 'function' || !Number.isFinite(sx) || !Number.isFinite(sy)) {
      return false;
    }
    const safe = getMapSafeBounds();
    const tx = Math.max(safe.minX, Math.min(safe.maxX, sx));
    const ty = Math.max(safe.minY, Math.min(safe.maxY, sy));
    const aspect = typeof app._getViewportAspect === 'function' ? app._getViewportAspect() : 0.68;
    const w = Math.max(160, Math.min(540, targetWidth));
    const h = w * aspect;
    const { xFrac, yFrac } = getOpenMapFocusFracs();
    const clampedCam = clampCameraToMapTerrain({ x: tx - w * xFrac, y: ty - h * yFrac, w, h });
    app._animateCameraTo(clampedCam, { duration: 480 });
    return true;
  }

  function focusCoordOnMap(coord, targetWidth = 260) {
    const app = getAtlasApp();
    if (
      !app ||
      !app.projector ||
      typeof app.projector.toScreen !== 'function' ||
      typeof app._animateCameraTo !== 'function' ||
      !Array.isArray(coord) ||
      coord.length !== 2
    ) {
      return false;
    }
    const raw = app.projector.toScreen(coord[0], coord[1]);
    if (!Array.isArray(raw) || !Number.isFinite(raw[0]) || !Number.isFinite(raw[1])) return false;
    return focusScreenPointOnMap(raw[0], raw[1], targetWidth);
  }

  function focusPlaceOnMap(placeObj) {
    if (!placeObj) return false;
    if (
      placeObj.name &&
      typeof window !== 'undefined' &&
      window.TongjianOverlay &&
      typeof window.TongjianOverlay.getPlaceFocusTarget === 'function'
    ) {
      const portalTarget = window.TongjianOverlay.getPlaceFocusTarget(placeObj.name);
      if (portalTarget && portalTarget.isPortal) {
        return focusScreenPointOnMap(portalTarget.x, portalTarget.y, 360);
      }
    }
    if (Array.isArray(placeObj.resolvedCoord) && placeObj.resolvedCoord.length === 2) {
      return focusCoordOnMap(placeObj.resolvedCoord, 250);
    }
    const app = getAtlasApp();
    if (app && typeof app.resolvePlace === 'function') {
      const hit = app.resolvePlace(placeObj.name, state.currentYear);
      if (hit && Number.isFinite(hit.lng) && Number.isFinite(hit.lat)) {
        return focusCoordOnMap([hit.lng, hit.lat], 250);
      }
    }
    if (typeof window !== 'undefined' && window.atlasAPI && typeof window.atlasAPI.resolvePlace === 'function') {
      Promise.resolve(window.atlasAPI.resolvePlace(placeObj.name, state.currentYear))
        .then((hit) => {
          if (hit && Number.isFinite(hit.lng) && Number.isFinite(hit.lat)) {
            focusCoordOnMap([hit.lng, hit.lat], 250);
          }
        })
        .catch(() => {});
      return true;
    }
    return false;
  }

  function focusBeatOnMap(beat) {
    const app = getAtlasApp();
    if (!beat || !app || !app.projector || typeof app.projector.toScreen !== 'function') return false;
    const safe = getMapSafeBounds();
    const pts = [];
    let hasOffMap = false;
    if (Array.isArray(beat.places)) {
      for (let i = 0; i < beat.places.length; i++) {
        const c = beat.places[i] && beat.places[i].resolvedCoord;
        if (Array.isArray(c) && c.length === 2) {
          const raw = app.projector.toScreen(c[0], c[1]);
          if (Array.isArray(raw) && Number.isFinite(raw[0]) && Number.isFinite(raw[1])) {
            const cxSafe = Math.max(safe.minX, Math.min(safe.maxX, raw[0]));
            const cySafe = Math.max(safe.minY, Math.min(safe.maxY, raw[1]));
            if (cxSafe !== raw[0] || cySafe !== raw[1]) hasOffMap = true;
            pts.push([cxSafe, cySafe]);
          }
        }
      }
    }
    if (!pts.length) return false;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const [px, py] = pts[i];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const aspect = typeof app._getViewportAspect === 'function' ? app._getViewportAspect() : 0.68;
    const spanX = Math.max(80, maxX - minX);
    const spanY = Math.max(60, maxY - minY);
    const mobile = isMobileViewport();
    const { xFrac, yFrac, visibleHFrac } = getOpenMapFocusFracs();
    let w;
    if (mobile) {
      const maxW = hasOffMap ? 560 : 430;
      const neededW = Math.max(spanX * 1.7, (spanY * 2.3) / Math.max(0.5, aspect * visibleHFrac));
      w = Math.max(225, Math.min(maxW, neededW));
    } else {
      const maxW = hasOffMap ? 760 : 440;
      const neededW = Math.max(spanX * 2.5, (spanY * 2.3) / Math.max(0.5, aspect));
      w = Math.max(250, Math.min(maxW, neededW));
    }
    const h = w * aspect;

    // When a beat has an off-map border portal alongside far-eastern places, keep the border portal inside view
    let targetCam = { x: cx - w * xFrac, y: cy - h * yFrac, w, h };
    if (hasOffMap) {
      if (minX <= safe.minX + 1 && targetCam.x > safe.minX - 28) {
        targetCam.x = safe.minX - 28;
      } else if (maxX >= safe.maxX - 1 && targetCam.x + w * 0.68 < safe.maxX + 24) {
        targetCam.x = safe.maxX + 24 - w * 0.68;
      }
    }
    targetCam = clampCameraToMapTerrain(targetCam);

    if (typeof app._animateCameraTo === 'function') {
      app._animateCameraTo(targetCam, { duration: 480 });
      return true;
    }
    return false;
  }

  function syncAtlasToYear(year, beatForCamera = null) {
    const app = getAtlasApp();
    if (app && typeof app.jumpToYear === 'function') {
      if (typeof app.stopAutoplay === 'function') app.stopAutoplay();
      app.jumpToYear(year, { revealScrubber: false });
      if (typeof app.closeMilestoneBalloon === 'function') app.closeMilestoneBalloon();
      if (beatForCamera) focusBeatOnMap(beatForCamera);
      if (state.els.panel) {
        state.els.panel.setAttribute('data-atlas-year', String(app.year));
      }
      return true;
    }
    // Retry briefly if atlasApp is still booting (singleton timer prevents duplicate intervals)
    if (typeof window !== 'undefined') {
      if (state.atlasRetryTimer) {
        window.clearInterval(state.atlasRetryTimer);
        state.atlasRetryTimer = null;
      }
      let attempts = 0;
      state.atlasRetryTimer = window.setInterval(() => {
        attempts++;
        const readyApp = getAtlasApp();
        if (readyApp && typeof readyApp.jumpToYear === 'function') {
          window.clearInterval(state.atlasRetryTimer);
          state.atlasRetryTimer = null;
          if (typeof readyApp.stopAutoplay === 'function') readyApp.stopAutoplay();
          const curBeat = state.beats[state.currentIndex];
          readyApp.jumpToYear(resolveBeatBaseMapYear(curBeat) || year || state.currentYear, { revealScrubber: false });
          if (typeof readyApp.closeMilestoneBalloon === 'function') readyApp.closeMilestoneBalloon();
          if (curBeat) focusBeatOnMap(curBeat);
          if (state.els.panel) {
            state.els.panel.setAttribute('data-atlas-year', String(readyApp.year));
          }
        } else if (attempts >= 40) {
          window.clearInterval(state.atlasRetryTimer);
          state.atlasRetryTimer = null;
        }
      }, 50);
    }
    return false;
  }

  function dispatchCustom(name, detail) {
    if (typeof window === 'undefined' || typeof CustomEvent !== 'function') return;
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }

  function closeHuPopover() {
    const pop = state.els.huPopover;
    if (pop) pop.classList.add('is-hidden');
    if (state.activeNoteAnchor) {
      state.activeNoteAnchor.setAttribute('aria-expanded', 'false');
      state.activeNoteAnchor = null;
    }
    state.activeNoteIdx = -1;
  }

  function openHuPopover(noteIdx, anchorEl) {
    const pop = state.els.huPopover;
    const popBody = state.els.huPopoverBody;
    if (!pop || !popBody) return;
    const content = state.currentNotes[noteIdx];
    if (typeof content !== 'string') return;

    if (state.activeNoteIdx === noteIdx && !pop.classList.contains('is-hidden')) {
      closeHuPopover();
      return;
    }

    if (state.activeNoteAnchor && state.activeNoteAnchor !== anchorEl) {
      state.activeNoteAnchor.setAttribute('aria-expanded', 'false');
    }

    // textContent guarantees zero XSS injection
    popBody.textContent = content;
    pop.classList.remove('is-hidden');

    // Position relative to viewport using fixed coordinates (never shifts scrollable text)
    const rect = anchorEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = isMobileViewport();
    const popW = mobile ? vw - 24 : Math.min(360, vw - 32);
    const estH = Math.min(mobile ? Math.round(vh * 0.36) : 260, pop.offsetHeight || 160);

    let left = mobile ? 12 : rect.left - popW / 2 + rect.width / 2;
    left = Math.max(12, Math.min(vw - popW - 12, left));

    let top = rect.bottom + 8;
    if (top + estH > vh - 16) {
      top = Math.max(40, rect.top - estH - 8);
    }

    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;

    anchorEl.setAttribute('aria-expanded', 'true');
    state.activeNoteIdx = noteIdx;
    state.activeNoteAnchor = anchorEl;
  }

  function updateYearDisplay(year, eraLabelOverride) {
    state.currentYear = year;
    if (state.els.yearInput && document.activeElement !== state.els.yearInput) {
      state.els.yearInput.value = String(year);
    }
    if (state.els.eraReadout) {
      const yrText = formatYearLabel(year);
      state.els.eraReadout.textContent = eraLabelOverride ? `${yrText} · ${eraLabelOverride}` : yrText;
    }
    if (state.els.yearFeedback) {
      state.els.yearFeedback.textContent = '';
    }
  }

  function setYear(targetYear, { eraLabel = '', syncMap = true, syncBeat = true } = {}) {
    const { minYear, maxYear } = getYearBounds();
    let parsed = typeof targetYear === 'number'
      ? (Number.isInteger(targetYear) && targetYear !== 0
          ? Math.max(minYear, Math.min(maxYear, targetYear))
          : null)
      : parseYearInput(targetYear, minYear, maxYear);

    if (parsed === null) {
      if (state.els.yearFeedback) {
        state.els.yearFeedback.textContent = `请输入 ${minYear} 至 ${maxYear} 间的非零整数年份`;
      }
      if (state.els.yearInput) {
        state.els.yearInput.value = String(state.currentYear);
      }
      return null;
    }

    // If an exact beat exists for this year in the current volume, switch directly to that beat!
    if (syncBeat && state.beats.length > 0) {
      const matchedIdx = findBeatIndexByYear(state.beats, parsed);
      if (matchedIdx !== -1) {
        selectBeat(matchedIdx, { syncMap, emitEvent: true });
        return parsed;
      }
    }

    if (syncBeat && !state.isCustomVolume) {
      const cd = getCatalogData();
      const beatsIndex = cd && Array.isArray(cd.BEATS_INDEX) ? cd.BEATS_INDEX : [];
      if (beatsIndex.length > 0) {
        const catalogHit = beatsIndex.find((b) => b && b.year === parsed && b.volumeUrl && b.id);
        if (catalogHit) {
          state.currentYear = parsed;
          loadVolumeByUrl(catalogHit.volumeUrl, { targetBeatId: catalogHit.id, syncMap });
          return parsed;
        }
      } else {
        const volHit = resolveVolumeEntryForYear(parsed, VOLUMES_CATALOG);
        if (volHit && volHit.url && volHit.url !== state.volumeUrl) {
          state.currentYear = parsed;
          loadVolumeByUrl(volHit.url, { targetYear: parsed, exactYearOnly: true, syncMap });
          return parsed;
        }
      }
    }

    cancelPendingVolumeFetch();
    updateYearDisplay(parsed, eraLabel);
    if (state.els.panel) {
      state.els.panel.setAttribute('data-current-year', String(parsed));
    }
    if (state.els.yearInput) {
      state.els.yearInput.value = String(parsed);
    }
    if (state.els.yearFeedback && state.beats.length > 0) {
      state.els.yearFeedback.textContent = `本卷${formatYearLabel(parsed)}无独立事件节`;
    }
    if (syncMap) syncAtlasToYear(parsed);
    dispatchCustom('tongjian:year-change', {
      year: parsed,
      matchedBeat: null,
      beats: state.beats,
    });
    return parsed;
  }

  function renderBeatChips() {
    const strip = state.els.beatStrip;
    if (!strip) return;
    let html = '';
    for (let i = 0; i < state.beats.length; i++) {
      const b = state.beats[i];
      const yrTag = b.year < 0 ? `前${-b.year}` : `${b.year}`;
      const chipLabel = formatBeatChipLabel(b);
      const activeCls = i === state.currentIndex ? ' is-active' : '';
      html += `<button type="button" class="tj-beat-chip${activeCls}" data-beat-idx="${i}" title="${escapeHtml(b.title)}">${escapeHtml(yrTag)} · ${escapeHtml(chipLabel)}</button>`;
    }
    strip.innerHTML = html;
  }

  function renderMetaHtml(beat, matchedPersons = []) {
    const rows = [];

    if (Array.isArray(matchedPersons) && matchedPersons.length > 0) {
      const pills = matchedPersons
        .map((mp) => {
          const aliasForms = (mp.surfaces || []).filter((s) => s !== mp.canonicalName);
          const label = aliasForms.length > 0 && !(mp.surfaces || []).includes(mp.canonicalName)
            ? `${mp.canonicalName}（${aliasForms[0]}）`
            : mp.canonicalName;
          const surfaceAttr = (mp.surfaces && mp.surfaces[0]) || mp.canonicalName;
          return `<button type="button" class="tj-person-tag tj-meta-person" data-person-id="${escapeHtml(mp.personId)}" data-surface="${escapeHtml(surfaceAttr)}" title="查看人物志：${escapeHtml(mp.canonicalName)}">${escapeHtml(label)}</button>`;
        })
        .join('');
      rows.push(`<div class="tj-meta-row"><span class="tj-meta-label">涉事人物</span>${pills}</div>`);
    }

    const safeColor = (raw, fallback = '#6b645c') => {
      if (typeof raw !== 'string') return fallback;
      const s = raw.trim();
      if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s)) return s;
      if (/^(?:rgb|rgba|hsl|hsla)\(\s*[0-9.,%\s/]+\)$/i.test(s)) return s;
      return fallback;
    };
    const safeStatus = (raw) => (raw === 'verified' || raw === 'ambiguous' || raw === 'auto' ? raw : 'auto');
    if (Array.isArray(beat.places) && beat.places.length > 0) {
      const pills = beat.places
        .map((p) => {
          const st = safeStatus(p.status);
          const coordAttr = Array.isArray(p.resolvedCoord)
            ? ` data-lng="${escapeHtml(p.resolvedCoord[0])}" data-lat="${escapeHtml(p.resolvedCoord[1])}"`
            : '';
          return `<button type="button" class="tj-place-tag tj-place-${st}" data-place="${escapeHtml(p.name)}" data-status="${st}"${coordAttr}>${escapeHtml(p.name)}</button>`;
        })
        .join('');
      rows.push(`<div class="tj-meta-row"><span class="tj-meta-label">涉事地名</span>${pills}</div>`);
    }

    if (Array.isArray(beat.territoryPatches) && beat.territoryPatches.length > 0) {
      const pills = beat.territoryPatches
        .map(
          (p) =>
            `<button type="button" class="tj-meta-pill tj-patch-tag" data-patch-id="${escapeHtml(p.id)}" data-patch-mode="${escapeHtml(p.mode)}" title="点击在地图上脉冲高亮该疆域变动区"><span class="tj-swatch" style="background:${safeColor(p.tint)}"></span>${escapeHtml(p.label)}（${escapeHtml(p.fromFaction)}→${escapeHtml(p.toFaction)}）</button>`
        )
        .join('');
      rows.push(`<div class="tj-meta-row"><span class="tj-meta-label">疆域变动</span>${pills}</div>`);
    }

    if (Array.isArray(beat.arrows) && beat.arrows.length > 0) {
      const pills = beat.arrows
        .map(
          (a) =>
            `<span class="tj-meta-pill"><span class="tj-swatch" style="background:${safeColor(a.tint)}"></span>${escapeHtml(a.fromPlace)} → ${escapeHtml(a.toPlace)}${a.label ? ` · ${escapeHtml(a.label)}` : ''}</span>`
        )
        .join('');
      rows.push(`<div class="tj-meta-row"><span class="tj-meta-label">进军态势</span>${pills}</div>`);
    }

    return rows.join('');
  }

  function syncTranslationToolbarUi(expandedVisual) {
    const toggle = state.els.translationToggle;
    const caret = state.els.translationCaret;
    if (!toggle || !caret) return;
    const open = Boolean(expandedVisual);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.classList.toggle('is-open', open);
    caret.textContent = open ? '收起全部 ▴' : '展开全部 ▾';
  }

  function applyAllParagraphTranslations(expanded) {
    const body = state.els.classicalBody;
    if (body) {
      const blocks = body.querySelectorAll('.tj-para-block');
      for (let i = 0; i < blocks.length; i++) {
        const hasTrans = Boolean(blocks[i].querySelector('.tj-para-trans'));
        blocks[i].classList.toggle('is-open', Boolean(expanded && hasTrans));
      }
      const transEls = body.querySelectorAll('.tj-para-trans');
      for (let i = 0; i < transEls.length; i++) {
        transEls[i].classList.toggle('is-hidden', !expanded);
        transEls[i].classList.toggle('is-open', Boolean(expanded));
      }
      const btns = body.querySelectorAll('.tj-para-trans-btn');
      for (let i = 0; i < btns.length; i++) {
        const isFallback = Boolean(
          body.querySelector(`.tj-para-trans-fallback[data-para-idx="${btns[i].getAttribute('data-para-idx')}"]`)
        );
        btns[i].setAttribute('aria-expanded', String(Boolean(expanded)));
        btns[i].classList.toggle('is-open', Boolean(expanded));
        btns[i].setAttribute(
          'aria-label',
          expanded
            ? isFallback
              ? '收起本节白话今译'
              : '收起本段白话今译'
            : isFallback
              ? '展开本节白话今译'
              : '展开本段白话今译'
        );
      }
    }
    syncTranslationToolbarUi(expanded);
  }

  function toggleSingleParagraphTranslation(transBtn) {
    const body = state.els.classicalBody;
    if (!body || !transBtn) return;
    const paraIdx = transBtn.getAttribute('data-para-idx');
    const block = transBtn.closest('.tj-para-block');
    const transEl =
      (block && block.querySelector('.tj-para-trans')) ||
      (paraIdx !== null ? body.querySelector(`.tj-para-trans[data-para-idx="${paraIdx}"]`) : null);
    if (!transEl) return;

    const nextOpen = transEl.classList.contains('is-hidden');
    const isFallback = transEl.classList.contains('tj-para-trans-fallback');
    transEl.classList.toggle('is-hidden', !nextOpen);
    transEl.classList.toggle('is-open', nextOpen);
    transBtn.setAttribute('aria-expanded', String(nextOpen));
    transBtn.classList.toggle('is-open', nextOpen);
    transBtn.setAttribute(
      'aria-label',
      nextOpen
        ? isFallback
          ? '收起本节白话今译'
          : '收起本段白话今译'
        : isFallback
          ? '展开本节白话今译'
          : '展开本段白话今译'
    );
    if (block) block.classList.toggle('is-open', nextOpen);

    // Reflect aggregate state on toolbar toggle without clobbering persisted cross-beat preference
    const allTrans = body.querySelectorAll('.tj-para-trans');
    const allOpen =
      allTrans.length > 0 && Array.prototype.every.call(allTrans, (el) => !el.classList.contains('is-hidden'));
    syncTranslationToolbarUi(allOpen);
  }

  function syncVolumeSelectUi() {
    const select = state.els.volumeSelect;
    if (!select) return;

    const existingCustom = select.querySelector('option[value="__custom__"]');
    const matched = !state.isCustomVolume
      ? VOLUMES_CATALOG.find((item) => item.url === state.volumeUrl || item.volume === state.volumeNumber)
      : null;

    if (matched) {
      if (existingCustom) existingCustom.remove();
      select.value = matched.url;
      select.title = matched.label;
    } else {
      let customOpt = existingCustom;
      if (!customOpt) {
        customOpt = document.createElement('option');
        customOpt.value = '__custom__';
        select.appendChild(customOpt);
      }
      customOpt.textContent = state.volumeTitle || `资治通鉴 · 卷${state.volumeNumber}`;
      select.value = '__custom__';
      select.title = customOpt.textContent;
    }
  }

  function readStoredReaderState() {
    if (typeof window === 'undefined') return null;
    try {
      if (!window.localStorage) return null;
      return parseStoredReaderState(window.localStorage.getItem(STORAGE_KEY));
    } catch (_) {
      return null;
    }
  }

  function writeStoredReaderState(overrides = {}) {
    if (typeof window === 'undefined') return false;
    const beat = state.beats[state.currentIndex] || null;
    const rawBeatId =
      typeof overrides.beatId === 'string'
        ? overrides.beatId
        : !state.isCustomVolume && beat && typeof beat.id === 'string'
          ? beat.id
          : '';
    const rawVolumeUrl =
      typeof overrides.volumeUrl === 'string'
        ? overrides.volumeUrl
        : !state.isCustomVolume && typeof state.volumeUrl === 'string'
          ? state.volumeUrl
          : '';
    const payload = {
      version: 1,
      beatId: SAFE_BEAT_ID_RE.test(rawBeatId) ? rawBeatId : '',
      volumeUrl: SAFE_VOLUME_URL_RE.test(rawVolumeUrl) ? rawVolumeUrl : '',
      translationExpanded:
        typeof overrides.translationExpanded === 'boolean'
          ? overrides.translationExpanded
          : Boolean(state.translationExpanded),
    };
    try {
      if (!window.localStorage) return false;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch (_) {
      return false;
    }
  }

  function syncBeatUrlHash(beat) {
    if (
      typeof window === 'undefined' ||
      !window.location ||
      !window.history ||
      typeof window.history.replaceState !== 'function'
    ) {
      return;
    }
    const nextHash = formatBeatDeepLinkHash(beat && beat.id);
    if (!nextHash) return;
    const pathname = window.location.pathname || '';
    let search = window.location.search || '';
    if (search && /(?:^|[?&])(?:beat|vol)=/.test(search) && typeof URLSearchParams === 'function') {
      const params = new URLSearchParams(search);
      params.delete('beat');
      params.delete('vol');
      const cleaned = params.toString();
      search = cleaned ? `?${cleaned}` : '';
    }
    const nextUrl = `${pathname}${search}${nextHash}`;
    const curUrl = `${pathname}${window.location.search || ''}${window.location.hash || ''}`;
    if (nextUrl === curUrl) return;
    try {
      // replaceState avoids firing hashchange loops and flooding Back-button history.
      window.history.replaceState(window.history.state || null, '', nextUrl);
    } catch (_) {}
  }

  function getCurrentBeatShareUrl() {
    const beat = state.beats[state.currentIndex] || null;
    const hash = !state.isCustomVolume && beat ? formatBeatDeepLinkHash(beat.id) : '';
    if (typeof window === 'undefined' || !window.location || typeof window.location.href !== 'string') {
      return hash;
    }
    const href = window.location.href;
    if (state.isCustomVolume || !hash) {
      return href;
    }
    try {
      const parsedUrl = new URL(href);
      parsedUrl.searchParams.delete('beat');
      parsedUrl.searchParams.delete('vol');
      parsedUrl.searchParams.delete('year');
      parsedUrl.hash = hash;
      return parsedUrl.toString();
    } catch (_) {
      return `${href.split('#')[0]}${hash}`;
    }
  }

  function resetShareButtonFeedback() {
    if (state.shareFeedbackTimer && typeof window !== 'undefined') {
      window.clearTimeout(state.shareFeedbackTimer);
      state.shareFeedbackTimer = null;
    }
    const btn = state.els.btnShareBeat;
    if (btn) {
      btn.classList.remove('is-copied');
      btn.textContent = SHARE_BTN_DEFAULT_LABEL;
    }
  }

  function showShareButtonFeedback(url, copied) {
    const btn = state.els.btnShareBeat;
    if (!btn) return;
    if (url) {
      btn.setAttribute('data-last-share-url', url);
    }
    if (state.shareFeedbackTimer && typeof window !== 'undefined') {
      window.clearTimeout(state.shareFeedbackTimer);
      state.shareFeedbackTimer = null;
    }
    if (copied) {
      btn.classList.add('is-copied');
      btn.textContent = SHARE_BTN_COPIED_LABEL;
    } else {
      btn.classList.remove('is-copied');
      btn.textContent = SHARE_BTN_MANUAL_LABEL;
    }
    if (typeof window !== 'undefined') {
      state.shareFeedbackTimer = window.setTimeout(() => {
        state.shareFeedbackTimer = null;
        if (state.els.btnShareBeat) {
          state.els.btnShareBeat.classList.remove('is-copied');
          state.els.btnShareBeat.textContent = SHARE_BTN_DEFAULT_LABEL;
        }
      }, SHARE_BTN_FEEDBACK_MS);
    }
  }

  function copyTextWithTextareaFallback(text) {
    if (typeof document === 'undefined' || !document.body) return false;
    let ta = null;
    try {
      ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      try {
        ta.focus({ preventScroll: true });
      } catch (_) {
        ta.focus();
      }
      ta.select();
      if (typeof ta.setSelectionRange === 'function') {
        ta.setSelectionRange(0, text.length);
      }
      return typeof document.execCommand === 'function' ? Boolean(document.execCommand('copy')) : false;
    } catch (_) {
      return false;
    } finally {
      if (ta && ta.parentNode) {
        ta.parentNode.removeChild(ta);
      }
    }
  }

  function copyCurrentBeatLink() {
    const url = getCurrentBeatShareUrl();
    if (!url) return Promise.resolve({ ok: false, url: '' });

    const finish = (ok) => {
      showShareButtonFeedback(url, ok);
      return { ok: Boolean(ok), url };
    };

    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      return Promise.resolve()
        .then(() => navigator.clipboard.writeText(url))
        .then(() => finish(true))
        .catch(() => finish(copyTextWithTextareaFallback(url)));
    }
    return Promise.resolve(finish(copyTextWithTextareaFallback(url)));
  }

  function stepBeat(direction) {
    const step = resolveCrossVolumeStep({
      direction,
      currentIndex: state.currentIndex,
      beatCount: state.beats.length,
      volumeUrl: state.volumeUrl,
      isCustomVolume: state.isCustomVolume,
      catalog: VOLUMES_CATALOG,
    });
    if (step.kind === 'beat') {
      return selectBeat(step.index);
    }
    if (step.kind === 'volume') {
      return loadVolumeByUrl(step.volumeUrl, {
        targetPosition: step.targetPosition,
        syncMap: true,
      });
    }
    return null;
  }

  function handleHashChange() {
    if (typeof window === 'undefined' || !window.location) return;
    const parsed = parseBeatDeepLink(window.location.hash || '');
    const cd = getCatalogData();
    const beatById = (cd && cd.BEAT_BY_ID) || {};

    if (parsed.beatId) {
      const curBeat = state.beats[state.currentIndex];
      if (!state.isCustomVolume && curBeat && curBeat.id === parsed.beatId) {
        return;
      }
      const inLoadedIdx = !state.isCustomVolume
        ? state.beats.findIndex((b) => b && b.id === parsed.beatId)
        : -1;
      if (inLoadedIdx >= 0) {
        selectBeat(inLoadedIdx, { syncMap: true, emitEvent: true, syncUrl: false });
        return;
      }
      const targetVolUrl = resolveVolumeUrlForBeatId(parsed.beatId, VOLUMES_CATALOG, beatById);
      if (targetVolUrl) {
        loadVolumeByUrl(targetVolUrl, { targetBeatId: parsed.beatId, syncMap: true });
      }
      return;
    }

    if (parsed.volume !== null) {
      const volEntry = VOLUMES_CATALOG.find((v) => v && v.volume === parsed.volume && v.url);
      if (!volEntry) return;
      if (!state.isCustomVolume && state.volumeUrl === volEntry.url && state.beats.length > 0) {
        if (state.currentIndex !== 0) {
          selectBeat(0, { syncMap: true, emitEvent: true });
        }
        return;
      }
      loadVolumeByUrl(volEntry.url, { initialIndex: 0, syncMap: true });
      return;
    }

    if (parsed.year !== null) {
      setYear(parsed.year, { syncMap: true });
    }
  }

  function selectBeat(
    index,
    { syncMap = true, emitEvent = true, persist = true, syncUrl = true, _fromLoadVolume = false } = {}
  ) {
    if (!state.beats.length) return null;
    if (!_fromLoadVolume) cancelPendingVolumeFetch();
    const clamped = clampBeatIndex(index, state.beats.length);
    const beat = state.beats[clamped];
    if (!beat) return null;

    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    closeHuPopover();
    if (
      typeof document !== 'undefined' &&
      state.els.yearInput &&
      document.activeElement === state.els.yearInput
    ) {
      state.els.yearInput.blur();
    }
    state.currentIndex = clamped;

    const personConfig = buildBeatPersonMatchers(beat, state.personRegistry);
    const rendered = renderInterleavedBodyHtml(beat.segments, beat.places, beat.translation, {
      expandAll: state.translationExpanded,
      personMatchers: personConfig.matchers,
      skipForms: personConfig.skipForms,
    });
    state.currentNotes = rendered.notes;

    // Targeted DOM updates (no layout reads before writes -> avoids forced reflow)
    if (state.els.beatTitle) state.els.beatTitle.textContent = beat.title;
    if (state.els.peekTitle) {
      const yrTag = beat.year < 0 ? `前${-beat.year}` : `${beat.year}`;
      state.els.peekTitle.textContent = `${yrTag} · ${formatBeatChipLabel(beat)}`;
      state.els.peekTitle.title = `${yrTag} · ${beat.title}`;
    }
    if (state.els.readingToolbar) {
      state.els.readingToolbar.style.display = '';
      state.els.readingToolbar.classList.toggle('is-no-translation', !rendered.hasTranslation);
    }
    if (state.els.translationToggle) {
      state.els.translationToggle.style.display = rendered.hasTranslation ? '' : 'none';
    }
    if (state.els.readingHint) {
      state.els.readingHint.style.display = rendered.hasTranslation ? '' : 'none';
    }
    if (rendered.hasTranslation) {
      syncTranslationToolbarUi(state.translationExpanded);
    }
    resetShareButtonFeedback();
    if (state.els.classicalBody) state.els.classicalBody.innerHTML = rendered.html;
    if (state.els.metaSection) state.els.metaSection.innerHTML = renderMetaHtml(beat, rendered.matchedPersons);
    if (state.els.beatCounter) {
      state.els.beatCounter.textContent = `第 ${clamped + 1} / ${state.beats.length} 节 · 卷${beat.volume}`;
    }
    const prevStep = resolveCrossVolumeStep({
      direction: -1,
      currentIndex: clamped,
      beatCount: state.beats.length,
      volumeUrl: state.volumeUrl,
      isCustomVolume: state.isCustomVolume,
      catalog: VOLUMES_CATALOG,
    });
    const nextStep = resolveCrossVolumeStep({
      direction: 1,
      currentIndex: clamped,
      beatCount: state.beats.length,
      volumeUrl: state.volumeUrl,
      isCustomVolume: state.isCustomVolume,
      catalog: VOLUMES_CATALOG,
    });
    if (state.els.btnPrevBeat) {
      state.els.btnPrevBeat.disabled = prevStep.kind === 'none';
      if (prevStep.kind === 'volume') {
        state.els.btnPrevBeat.textContent = '‹ 上一卷';
        state.els.btnPrevBeat.title = `前往卷${prevStep.volumeNumber}末节（←）`;
      } else {
        state.els.btnPrevBeat.textContent = '‹ 上一事件';
        state.els.btnPrevBeat.title = '上一事件（←）';
      }
    }
    if (state.els.btnNextBeat) {
      state.els.btnNextBeat.disabled = nextStep.kind === 'none';
      if (nextStep.kind === 'volume') {
        state.els.btnNextBeat.textContent = '下一卷 ›';
        state.els.btnNextBeat.title = `前往卷${nextStep.volumeNumber}首节（→）`;
      } else {
        state.els.btnNextBeat.textContent = '下一事件 ›';
        state.els.btnNextBeat.title = '下一事件（→）';
      }
    }
    if (state.els.readerScroll) state.els.readerScroll.scrollTop = 0;

    if (state.els.beatStrip) {
      const chips = state.els.beatStrip.children;
      for (let i = 0; i < chips.length; i++) {
        chips[i].classList.toggle('is-active', i === clamped);
      }
      const activeChip = chips[clamped];
      if (activeChip && typeof activeChip.scrollIntoView === 'function') {
        const scrollChip = () => {
          try {
            activeChip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          } catch (_) {}
        };
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(scrollChip);
        } else {
          scrollChip();
        }
      }
    }

    updateYearDisplay(beat.year, beat.eraLabel);

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    state.lastRenderMs = t1 - t0;

    if (state.els.panel) {
      state.els.panel.setAttribute('data-current-index', String(clamped));
      state.els.panel.setAttribute('data-current-year', String(beat.year));
      state.els.panel.setAttribute('data-last-render-ms', state.lastRenderMs.toFixed(3));
    }

    if (!state.isCustomVolume) {
      if (persist !== false) {
        writeStoredReaderState({
          beatId: beat.id,
          volumeUrl: state.volumeUrl,
          translationExpanded: state.translationExpanded,
        });
      }
      if (syncUrl !== false) {
        syncBeatUrlHash(beat);
      }
    }

    state.mapSyncedToBeat = Boolean(syncMap);
    if (syncMap) {
      syncAtlasToYear(resolveBeatBaseMapYear(beat) || beat.year, beat);
    }

    if (emitEvent) {
      dispatchCustom('tongjian:beat-change', {
        beat,
        beats: state.beats,
        index: clamped,
        total: state.beats.length,
        volume: beat.volume,
        renderMs: state.lastRenderMs,
        syncMap: Boolean(syncMap),
      });
    }

    return beat;
  }

  function loadVolume(
    volumeData,
    { initialIndex = 0, syncMap = true, sourceUrl = '', custom = false, persist = true, syncUrl = true, _fromFetch = false } = {}
  ) {
    const beats = Array.isArray(volumeData)
      ? volumeData
      : volumeData && Array.isArray(volumeData.beats)
        ? volumeData.beats
        : [];
    if (!beats.length) return false;
    if (!_fromFetch) cancelPendingVolumeFetch();

    state.beats = beats;
    state.volumeTitle =
      volumeData && typeof volumeData.title === 'string' && volumeData.title.trim()
        ? volumeData.title.trim()
        : `资治通鉴 · 卷${beats[0].volume}`;
    state.volumeNumber = (volumeData && volumeData.volume) || beats[0].volume || 1;

    const matchedCatalog = !custom
      ? VOLUMES_CATALOG.find((item) => (sourceUrl && item.url === sourceUrl) || item.volume === state.volumeNumber)
      : null;
    state.isCustomVolume = Boolean(custom || !matchedCatalog);
    state.volumeUrl = matchedCatalog ? matchedCatalog.url : sourceUrl || '';

    syncVolumeSelectUi();

    if (
      typeof window !== 'undefined' &&
      window.TongjianOverlay &&
      typeof window.TongjianOverlay.setVolumeBeats === 'function'
    ) {
      window.TongjianOverlay.setVolumeBeats(beats);
    }

    renderBeatChips();
    selectBeat(initialIndex, { syncMap, emitEvent: true, persist, syncUrl, _fromLoadVolume: true });
    return true;
  }

  const LAZY_SCRIPT_PATH_RE = /^js\/tongjian\/[a-zA-Z0-9_-]+\.js$/;
  const lazyScriptPromises = new Map();
  let pendingAboutLocale = null;
  let aboutModalProxy = null;
  let schemaProxy = null;

  function withAssetVersion(url) {
    if (!url || typeof window === 'undefined' || !window.TONGJIAN_ASSET_VERSIONS) return url;
    const ver = window.TONGJIAN_ASSET_VERSIONS[url];
    if (!ver || String(url).includes('?')) return url;
    return `${url}?v=${ver}`;
  }

  function loadTongjianLazyScript(relPath) {
    if (typeof document === 'undefined' || typeof relPath !== 'string' || !LAZY_SCRIPT_PATH_RE.test(relPath)) {
      return Promise.reject(new Error(`Invalid lazy script path: ${relPath}`));
    }
    if (lazyScriptPromises.has(relPath)) {
      return lazyScriptPromises.get(relPath);
    }
    const existing = document.querySelector(`script[data-tj-lazy-src="${relPath}"]`);
    if (existing && existing.getAttribute('data-tj-lazy-loaded') === '1') {
      return Promise.resolve(true);
    }
    const p = new Promise((resolve, reject) => {
      if (existing) {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener(
          'error',
          () => {
            lazyScriptPromises.delete(relPath);
            reject(new Error(`Failed to load ${relPath}`));
          },
          { once: true }
        );
        return;
      }
      const script = document.createElement('script');
      script.src = withAssetVersion(relPath);
      script.async = true;
      script.setAttribute('data-tj-lazy-src', relPath);
      script.addEventListener(
        'load',
        () => {
          script.setAttribute('data-tj-lazy-loaded', '1');
          resolve(true);
        },
        { once: true }
      );
      script.addEventListener(
        'error',
        () => {
          lazyScriptPromises.delete(relPath);
          if (script.parentNode) script.parentNode.removeChild(script);
          reject(new Error(`Failed to load ${relPath}`));
        },
        { once: true }
      );
      (document.head || document.documentElement || document.body).appendChild(script);
    });
    lazyScriptPromises.set(relPath, p);
    return p;
  }

  function ensureImportDrawerLoaded() {
    if (typeof window === 'undefined') return Promise.resolve(null);
    const hasRealSchema = Boolean(
      window.TongjianSchema &&
        window.TongjianSchema !== schemaProxy &&
        typeof window.TongjianSchema.validateVolume === 'function'
    );
    const hasRealDrawer = Boolean(
      window.TongjianImportDrawer && typeof window.TongjianImportDrawer.setOpen === 'function'
    );
    if (hasRealSchema && hasRealDrawer) {
      return Promise.resolve(window.TongjianImportDrawer);
    }
    const schemaPromise = hasRealSchema
      ? Promise.resolve(true)
      : loadTongjianLazyScript('js/tongjian/schema.js').catch(() => {
          if (window.TongjianSchema === schemaProxy) {
            delete window.TongjianSchema;
          }
          return false;
        });
    const drawerPromise = hasRealDrawer
      ? Promise.resolve(true)
      : loadTongjianLazyScript('js/tongjian/json_import_drawer.js');

    return Promise.all([schemaPromise, drawerPromise]).then(() => {
      const drawer = window.TongjianImportDrawer || null;
      if (drawer && typeof drawer.mount === 'function' && (!drawer.getState || !drawer.getState().mounted)) {
        drawer.mount();
      }
      return drawer;
    });
  }

  function ensureAboutModalLoaded() {
    if (typeof window === 'undefined') return Promise.resolve(null);
    const cur = window.TongjianAboutModal;
    if (cur && cur !== aboutModalProxy && typeof cur.open === 'function') {
      return Promise.resolve(cur);
    }
    return loadTongjianLazyScript('js/tongjian/about_modal.js').then(() => {
      const real = window.TongjianAboutModal;
      if (real && real !== aboutModalProxy) {
        if (typeof real.mount === 'function' && (!real.getState || !real.getState().mounted)) {
          real.mount();
        }
        if (pendingAboutLocale && typeof real.setLocale === 'function') {
          real.setLocale(pendingAboutLocale);
        }
        return real;
      }
      return null;
    });
  }

  function installLazyProxies() {
    if (typeof window === 'undefined' || window.__ATLAS_GUARD_BLOCKED) return;
    if (!window.TongjianAboutModal) {
      aboutModalProxy = {
        getState: () => ({
          mounted: true,
          lazy: true,
          open: false,
          locale: pendingAboutLocale || resolveBrandLocale(),
        }),
        isOpen: () => false,
        setLocale(loc) {
          pendingAboutLocale = resolveBrandLocale(loc);
          return pendingAboutLocale;
        },
        open(opts) {
          return ensureAboutModalLoaded().then((real) => {
            if (real && typeof real.open === 'function') {
              const merged = opts && typeof opts === 'object' ? Object.assign({}, opts) : {};
              if (!merged.locale && pendingAboutLocale) {
                merged.locale = pendingAboutLocale;
              }
              return real.open(merged);
            }
            return false;
          });
        },
        close() {
          return false;
        },
      };
      window.TongjianAboutModal = aboutModalProxy;
    }

    if (!window.TongjianSchema) {
      schemaProxy = {
        lazy: true,
        load: () => loadTongjianLazyScript('js/tongjian/schema.js'),
        validateVolume(volumeObj) {
          loadTongjianLazyScript('js/tongjian/schema.js').catch(() => {});
          const beats = Array.isArray(volumeObj)
            ? volumeObj
            : volumeObj && Array.isArray(volumeObj.beats)
              ? volumeObj.beats
              : null;
          if (!beats || beats.length === 0) {
            return { valid: false, errors: ['volume.beats must be a non-empty array'], beatCount: 0 };
          }
          return { valid: true, errors: [], beatCount: beats.length, lazy: true };
        },
      };
      window.TongjianSchema = schemaProxy;
    }
  }

  installLazyProxies();

  function bindLazyAboutControls() {
    if (typeof document === 'undefined') return;
    const warmAbout = () => {
      ensureAboutModalLoaded().catch(() => {});
    };

    const moreBtn = document.getElementById('act-more-menu');
    if (moreBtn && !moreBtn.__tjAboutWarmBound) {
      moreBtn.__tjAboutWarmBound = true;
      moreBtn.addEventListener('pointerenter', warmAbout, { once: true });
      moreBtn.addEventListener('focus', warmAbout, { once: true });
      moreBtn.addEventListener('click', warmAbout);
    }

    const triggerIds = ['lnk-tj-about', 'lnk-tj-disclaimer-about'];
    for (let i = 0; i < triggerIds.length; i++) {
      const el = document.getElementById(triggerIds[i]);
      if (!el || el.__tjAboutBound) continue;
      el.__tjAboutBound = true;
      el.addEventListener('pointerenter', warmAbout, { once: true });
      el.addEventListener('focus', warmAbout, { once: true });
      el.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === 'number' && e.button !== 0)) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (
          typeof window !== 'undefined' &&
          window.TongjianAboutModal &&
          typeof window.TongjianAboutModal.open === 'function'
        ) {
          window.TongjianAboutModal.open({ trigger: el });
        }
      });
    }
  }

  function fetchOptionsForUrl(versionedUrl, rawUrl) {
    const isVersioned =
      typeof versionedUrl === 'string' &&
      (versionedUrl !== rawUrl || /[?&]v=[^&]+/.test(versionedUrl));
    return isVersioned ? {} : { cache: 'no-cache' };
  }

  function cancelPendingVolumeFetch() {
    const controller = state.activeVolumeAbortController;
    state.activeVolumeAbortController = null;
    state.volumeFetchSeq += 1;
    if (controller && typeof controller.abort === 'function') {
      try {
        controller.abort();
      } catch (_) {}
    }
    if (state.els.volumeSelect) {
      state.els.volumeSelect.disabled = false;
    }
  }

  function resolveVolumeLabelForUrl(url) {
    const entry = VOLUMES_CATALOG.find((item) => item && item.url === url);
    if (entry && entry.title) return entry.title;
    if (entry && entry.label) return `《资治通鉴》${entry.label}`;
    return '《资治通鉴》卷次数据';
  }

  function loadVolumeByUrl(url, options = {}) {
    if (!url || url === '__custom__' || typeof fetch !== 'function') {
      return Promise.resolve(false);
    }
    cancelPendingVolumeFetch();
    const initialIndex = Number.isInteger(options.initialIndex) ? options.initialIndex : 0;
    const targetBeatId = typeof options.targetBeatId === 'string' ? options.targetBeatId : '';
    const targetYear =
      Number.isInteger(options.targetYear) && options.targetYear !== 0 ? options.targetYear : null;
    const exactYearOnly = Boolean(options.exactYearOnly);
    const targetPosition =
      options.targetPosition === 'last' ? 'last' : options.targetPosition === 'first' ? 'first' : '';
    const syncMap = options.syncMap !== undefined ? Boolean(options.syncMap) : true;
    const persist = options.persist !== undefined ? Boolean(options.persist) : true;
    const syncUrl = options.syncUrl !== undefined ? Boolean(options.syncUrl) : true;
    const seq = ++state.volumeFetchSeq;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    state.activeVolumeAbortController = controller;
    const selectEl = state.els.volumeSelect;
    if (selectEl) selectEl.disabled = true;

    const versionedUrl = withAssetVersion(url);
    const fetchOpts = fetchOptionsForUrl(versionedUrl, url);
    if (controller) fetchOpts.signal = controller.signal;

    return fetch(versionedUrl, fetchOpts)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (seq !== state.volumeFetchSeq) return false;
        if (state.activeVolumeAbortController === controller) {
          state.activeVolumeAbortController = null;
        }
        const beats = Array.isArray(data) ? data : data && Array.isArray(data.beats) ? data.beats : [];
        let resolvedIndex = initialIndex;
        if (targetBeatId) {
          const foundIdx = beats.findIndex((b) => b && b.id === targetBeatId);
          if (foundIdx >= 0) resolvedIndex = foundIdx;
        } else if (targetYear !== null) {
          if (exactYearOnly) {
            const exactIdx = findBeatIndexByYear(beats, targetYear);
            if (exactIdx === -1) {
              updateYearDisplay(targetYear, '');
              if (state.els.panel) {
                state.els.panel.setAttribute('data-current-year', String(targetYear));
              }
              if (state.els.yearInput) {
                state.els.yearInput.value = String(targetYear);
              }
              if (state.els.yearFeedback && state.beats.length > 0) {
                state.els.yearFeedback.textContent = `本卷${formatYearLabel(targetYear)}无独立事件节`;
              }
              if (syncMap) syncAtlasToYear(targetYear);
              dispatchCustom('tongjian:year-change', {
                year: targetYear,
                matchedBeat: null,
                beats: state.beats,
              });
              return false;
            }
            resolvedIndex = exactIdx;
          } else {
            const foundYearIdx = findNearestBeatIndexByYear(beats, targetYear);
            if (foundYearIdx >= 0) resolvedIndex = foundYearIdx;
          }
        } else if (targetPosition === 'last' && beats.length > 0) {
          resolvedIndex = beats.length - 1;
        } else if (targetPosition === 'first') {
          resolvedIndex = 0;
        }
        return loadVolume(data, {
          initialIndex: resolvedIndex,
          syncMap,
          sourceUrl: url,
          custom: false,
          persist,
          syncUrl,
          _fromFetch: true,
        });
      })
      .catch((err) => {
        if ((err && err.name === 'AbortError') || seq !== state.volumeFetchSeq) return false;
        if (typeof options.onError === 'function') {
          options.onError(err);
        } else if (state.els.yearFeedback) {
          state.els.yearFeedback.textContent = `切换卷次失败（${err.message}）`;
        }
        syncVolumeSelectUi();
        return false;
      })
      .finally(() => {
        if (state.activeVolumeAbortController === controller) {
          state.activeVolumeAbortController = null;
        }
        if (selectEl && seq === state.volumeFetchSeq) {
          selectEl.disabled = false;
        }
      });
  }

  function syncMobileViewportState({ clearInline = false } = {}) {
    if (typeof document === 'undefined') return;
    const mobile = isMobileViewport();
    const panel = state.els.panel;
    const sheet = normalizeMobileSheetState(state.mobileSheet);

    document.body.classList.toggle('tj-mobile-mode', mobile);
    document.body.classList.toggle('tj-mobile-sheet-peek', mobile && sheet === 'peek');
    document.body.classList.toggle('tj-mobile-sheet-half', mobile && sheet === 'half');
    document.body.classList.toggle('tj-mobile-sheet-full', mobile && sheet === 'full');

    if (panel) {
      panel.setAttribute('data-mobile-sheet', mobile ? sheet : 'desktop');
      if (mobile) {
        panel.classList.remove('is-collapsed');
        panel.style.left = '';
        panel.style.right = '';
        panel.style.top = '';
        panel.style.width = '';
        if (clearInline) panel.style.height = '';
      } else if (state.wasMobile || clearInline) {
        panel.style.height = '';
        panel.classList.toggle('is-collapsed', state.collapsed);
      }
    }

    if (state.els.bookmark) {
      if (mobile) {
        state.els.bookmark.classList.add('is-hidden');
      } else {
        state.els.bookmark.classList.toggle('is-hidden', !state.collapsed);
        state.els.bookmark.classList.toggle('is-left', state.dockSide === 'left');
      }
    }

    if (state.els.btnSheetExpand) {
      if (sheet === 'full') {
        state.els.btnSheetExpand.textContent = '分屏';
        state.els.btnSheetExpand.title = '切换为地图与正文分屏';
      } else if (sheet === 'peek') {
        state.els.btnSheetExpand.textContent = '展开';
        state.els.btnSheetExpand.title = '展开伴读正文抽屉';
      } else {
        state.els.btnSheetExpand.textContent = '全屏';
        state.els.btnSheetExpand.title = '展开为长文阅读视图';
      }
    }

    if (state.els.btnCollapse) {
      state.els.btnCollapse.textContent = mobile ? '看图' : '收起';
      state.els.btnCollapse.title = mobile ? '收起正文查看全屏地图' : '折叠为书签条';
    }

    state.wasMobile = mobile;
  }

  function setMobileSheet(mode, { syncCamera = true } = {}) {
    const next = normalizeMobileSheetState(mode);
    const prev = state.mobileSheet;
    state.mobileSheet = next;
    state.collapsed = next === 'peek';
    closeHuPopover();
    if (state.els.panel) {
      state.els.panel.style.height = '';
    }
    syncMobileViewportState({ clearInline: true });
    dispatchCustom('tongjian:sheet-change', {
      mode: next,
      previous: prev,
      mobile: isMobileViewport(),
    });
    if (syncCamera && isMobileViewport() && next !== 'full') {
      const curBeat = state.beats[state.currentIndex];
      if (curBeat) focusBeatOnMap(curBeat);
    }
    return next;
  }

  function setCollapsed(collapsed) {
    if (isMobileViewport()) {
      setMobileSheet(collapsed ? 'peek' : 'half');
      return;
    }
    state.collapsed = Boolean(collapsed);
    closeHuPopover();
    if (state.els.panel) {
      state.els.panel.classList.toggle('is-collapsed', state.collapsed);
    }
    if (state.els.bookmark) {
      state.els.bookmark.classList.toggle('is-hidden', !state.collapsed);
      state.els.bookmark.classList.toggle('is-left', state.dockSide === 'left');
    }
  }

  function dockPanel(side) {
    const panel = state.els.panel;
    if (!panel || isMobileViewport()) return;
    state.dockSide = side === 'left' ? 'left' : 'right';
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('tj-dock-left', state.dockSide === 'left');
    }
    const vw = window.innerWidth;
    const width = panel.offsetWidth || Math.round(Math.max(320, Math.min(600, vw * 0.34)));
    panel.style.right = 'auto';
    panel.style.top = '62px';
    panel.style.left = state.dockSide === 'left' ? '16px' : `${Math.max(16, vw - width - 16)}px`;
    if (state.els.btnDockToggle) {
      state.els.btnDockToggle.textContent = state.dockSide === 'left' ? '靠右' : '靠左';
    }
    if (state.els.bookmark) {
      state.els.bookmark.classList.toggle('is-left', state.dockSide === 'left');
    }
  }

  function bindDragAndResize() {
    const panel = state.els.panel;
    const header = state.els.header;
    const grabber = state.els.sheetGrabber;
    const resizeLeft = state.els.resizeLeft;
    const resizeRight = state.els.resizeRight;
    if (!panel || !header) return;

    function startMobileSheetDrag(e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target && e.target.closest('button, input, select, a')) return;

      const startY = e.clientY;
      const startH = panel.getBoundingClientRect().height;
      const vh = window.innerHeight || 844;
      const minH = 96;
      const maxH = Math.max(320, vh - 40);
      let moved = false;
      let latestH = startH;

      panel.classList.add('is-sheet-dragging');
      closeHuPopover();

      const onMove = (mv) => {
        const dy = mv.clientY - startY;
        if (!moved && Math.abs(dy) < 6) return;
        moved = true;
        latestH = Math.max(minH, Math.min(maxH, startH - dy));
        panel.style.height = `${Math.round(latestH)}px`;
      };

      const onUp = (up) => {
        panel.classList.remove('is-sheet-dragging');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        panel.style.height = '';

        if (!moved) {
          if (grabber && grabber.contains(e.target)) {
            const nextTap = state.mobileSheet === 'peek' ? 'half' : state.mobileSheet === 'half' ? 'full' : 'half';
            setMobileSheet(nextTap);
          }
          return;
        }
        const dy = (up ? up.clientY : startY) - startY;
        setMobileSheet(resolveMobileSheetSnap(latestH, vh, dy));
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }

    if (grabber) {
      grabber.addEventListener('pointerdown', (e) => {
        if (!isMobileViewport()) return;
        startMobileSheetDrag(e);
      });
      grabber.addEventListener('keydown', (e) => {
        if (!isMobileViewport()) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const nextTap = state.mobileSheet === 'peek' ? 'half' : state.mobileSheet === 'half' ? 'full' : 'half';
          setMobileSheet(nextTap);
        }
      });
    }

    // Dragging floating panel across viewport on desktop, or bottom-sheet height on mobile
    header.addEventListener('pointerdown', (e) => {
      if (isMobileViewport()) {
        startMobileSheetDrag(e);
        return;
      }
      if (e.button !== 0) return;
      if (e.target && e.target.closest('button, input, select, a')) return;

      const rect = panel.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;

      panel.style.right = 'auto';
      panel.style.left = `${Math.round(rect.left)}px`;
      panel.style.top = `${Math.round(rect.top)}px`;
      panel.style.width = `${Math.round(rect.width)}px`;
      panel.classList.add('is-dragging');
      closeHuPopover();

      const onMove = (mv) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const w = panel.offsetWidth;
        const h = panel.offsetHeight;
        const nextLeft = Math.max(8, Math.min(vw - w - 8, mv.clientX - offsetX));
        const nextTop = Math.max(48, Math.min(vh - Math.min(h, 120) - 8, mv.clientY - offsetY));
        panel.style.left = `${Math.round(nextLeft)}px`;
        panel.style.top = `${Math.round(nextTop)}px`;
      };

      const onUp = () => {
        panel.classList.remove('is-dragging');
        const finalRect = panel.getBoundingClientRect();
        state.dockSide = finalRect.left + finalRect.width / 2 < window.innerWidth / 2 ? 'left' : 'right';
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.toggle('tj-dock-left', state.dockSide === 'left');
        }
        if (state.els.btnDockToggle) {
          state.els.btnDockToggle.textContent = state.dockSide === 'left' ? '靠右' : '靠左';
        }
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    // Edge resizing (left & right handles, desktop only)
    function attachResize(handle, edge) {
      if (!handle) return;
      handle.addEventListener('pointerdown', (e) => {
        if (isMobileViewport() || e.button !== 0) return;
        e.preventDefault();
        const startX = e.clientX;
        const rect = panel.getBoundingClientRect();
        panel.style.right = 'auto';
        panel.style.left = `${Math.round(rect.left)}px`;
        panel.style.width = `${Math.round(rect.width)}px`;
        panel.classList.add('is-resizing');
        closeHuPopover();

        const onMove = (mv) => {
          const vw = window.innerWidth;
          const minW = 300;
          const maxW = Math.max(380, Math.round(vw * 0.65));
          const dx = mv.clientX - startX;

          if (edge === 'left') {
            let newW = rect.width - dx;
            newW = Math.max(minW, Math.min(maxW, newW));
            const newLeft = Math.max(8, rect.right - newW);
            panel.style.left = `${Math.round(newLeft)}px`;
            panel.style.width = `${Math.round(rect.right - newLeft)}px`;
          } else {
            let newW = rect.width + dx;
            newW = Math.max(minW, Math.min(maxW, Math.min(vw - rect.left - 8, newW)));
            panel.style.width = `${Math.round(newW)}px`;
          }
        };

        const onUp = () => {
          panel.classList.remove('is-resizing');
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
    }

    attachResize(resizeLeft, 'left');
    attachResize(resizeRight, 'right');
  }

  function findPlaceByName(name) {
    const beat = state.beats[state.currentIndex];
    if (!beat || !Array.isArray(beat.places)) return { name, status: 'auto' };
    const found = beat.places.find((p) => p.name === name);
    return found || { name, status: 'auto' };
  }

  function markSelectedPersonTags(personId) {
    if (!state.els.readerScroll) return;
    const tags = state.els.readerScroll.querySelectorAll('.tj-person-tag');
    for (let i = 0; i < tags.length; i++) {
      const isMatch = Boolean(personId) && tags[i].getAttribute('data-person-id') === personId;
      tags[i].classList.toggle('is-selected', isMatch);
    }
  }

  function selectPerson(personId, surface) {
    if (!personId) return null;
    const beat = state.beats[state.currentIndex];
    closeHuPopover();
    markSelectedPersonTags(personId);
    dispatchCustom('tongjian:person-select', {
      personId,
      surface: surface || '',
      beatId: beat ? beat.id : null,
      year: state.currentYear,
    });
    return { personId, surface: surface || '' };
  }

  function setPersonRegistry(persons) {
    const nextMap = new Map();
    if (persons instanceof Map) {
      persons.forEach((p, k) => {
        if (p && typeof k === 'string') nextMap.set(k, p);
      });
    } else if (Array.isArray(persons)) {
      for (let i = 0; i < persons.length; i++) {
        const p = persons[i];
        if (p && typeof p.id === 'string' && p.id.trim()) {
          nextMap.set(p.id.trim(), p);
        }
      }
    }
    state.personRegistry = nextMap;

    // Re-highlight current beat cleanly without resetting scrollTop, open paragraph translations, or moving map camera
    const beat = state.beats[state.currentIndex];
    if (beat && state.els.classicalBody) {
      const prevScroll = state.els.readerScroll ? state.els.readerScroll.scrollTop : 0;
      const openParaIndices = [];
      if (!state.translationExpanded && typeof state.els.classicalBody.querySelectorAll === 'function') {
        const openBtns = state.els.classicalBody.querySelectorAll('.tj-para-trans-btn.is-open[data-para-idx]');
        for (let i = 0; i < openBtns.length; i++) {
          const idx = openBtns[i].getAttribute('data-para-idx');
          if (idx !== null) openParaIndices.push(idx);
        }
      }
      const personConfig = buildBeatPersonMatchers(beat, state.personRegistry);
      const rendered = renderInterleavedBodyHtml(beat.segments, beat.places, beat.translation, {
        expandAll: state.translationExpanded,
        personMatchers: personConfig.matchers,
        skipForms: personConfig.skipForms,
      });
      state.currentNotes = rendered.notes;
      state.els.classicalBody.innerHTML = rendered.html;
      if (openParaIndices.length > 0 && typeof state.els.classicalBody.querySelector === 'function') {
        for (let i = 0; i < openParaIndices.length; i++) {
          const btn = state.els.classicalBody.querySelector(
            `.tj-para-trans-btn[data-para-idx="${openParaIndices[i]}"]`
          );
          if (btn && btn.getAttribute('aria-expanded') !== 'true') {
            toggleSingleParagraphTranslation(btn);
          }
        }
      }
      if (state.els.metaSection) state.els.metaSection.innerHTML = renderMetaHtml(beat, rendered.matchedPersons);
      if (state.els.readerScroll) state.els.readerScroll.scrollTop = prevScroll;
    }
    return nextMap.size;
  }

  function markSelectedPlaceTags(placeName) {
    if (!state.els.readerScroll) return;
    const tags = state.els.readerScroll.querySelectorAll('.tj-place-tag');
    for (let i = 0; i < tags.length; i++) {
      const isMatch = Boolean(placeName) && tags[i].getAttribute('data-place') === placeName;
      tags[i].classList.toggle('is-selected', isMatch);
    }
  }

  function markSelectedPatchTags(patchId) {
    if (!state.els.readerScroll) return;
    const tags = state.els.readerScroll.querySelectorAll('.tj-patch-tag');
    for (let i = 0; i < tags.length; i++) {
      const isMatch = Boolean(patchId) && tags[i].getAttribute('data-patch-id') === patchId;
      tags[i].classList.toggle('is-selected', isMatch);
    }
  }

  function focusPatchOnMap(patch) {
    if (!patch) return false;
    if (patch.mode === 'polygon' && Array.isArray(patch.polygon) && patch.polygon.length >= 3) {
      let sumLng = 0;
      let sumLat = 0;
      let count = 0;
      for (let i = 0; i < patch.polygon.length; i++) {
        const pt = patch.polygon[i];
        if (Array.isArray(pt) && pt.length === 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
          sumLng += pt[0];
          sumLat += pt[1];
          count++;
        }
      }
      if (count > 0) {
        return focusCoordOnMap([sumLng / count, sumLat / count], 280);
      }
    } else if (patch.mode === 'halo' && patch.centerPlace) {
      return focusPlaceOnMap(findPlaceByName(patch.centerPlace));
    }
    return false;
  }

  function selectPatch(patchId) {
    const beat = state.beats[state.currentIndex];
    if (!beat || !Array.isArray(beat.territoryPatches)) return null;
    const patch = beat.territoryPatches.find((p) => p && p.id === patchId);
    if (!patch) return null;
    if (isMobileViewport() && state.mobileSheet === 'full') {
      setMobileSheet('half', { syncCamera: false });
    }
    markSelectedPatchTags(patch.id);
    focusPatchOnMap(patch);
    dispatchCustom('tongjian:patch-select', {
      patchId: patch.id,
      patch,
      beatId: beat.id,
      year: state.currentYear,
    });
    return patch;
  }

  function selectPlace(placeName) {
    const beat = state.beats[state.currentIndex];
    const placeObj = findPlaceByName(placeName);
    if (isMobileViewport() && state.mobileSheet === 'full') {
      setMobileSheet('half', { syncCamera: false });
    }
    markSelectedPlaceTags(placeObj.name);
    focusPlaceOnMap(placeObj);
    dispatchCustom('tongjian:place-select', {
      place: placeObj,
      placeName: placeObj.name,
      beatId: beat ? beat.id : null,
      year: state.currentYear,
    });
    emitPlaceHover(placeObj.name, true, 'click');
    return placeObj;
  }

  function emitPlaceHover(placeName, active, source) {
    const beat = state.beats[state.currentIndex];
    const placeObj = findPlaceByName(placeName);
    dispatchCustom('tongjian:place-hover', {
      place: placeObj,
      placeName: placeObj.name,
      active: Boolean(active),
      source: source || 'hover',
      beatId: beat ? beat.id : null,
      year: state.currentYear,
    });
  }

  function buildDom() {
    const panel = document.createElement('aside');
    panel.id = 'tj-reader-panel';
    panel.className = 'tj-reader-panel';
    panel.setAttribute('role', 'complementary');
    panel.setAttribute('aria-label', '资治通鉴伴读浮窗');

    const volumeOptionsHtml = VOLUMES_CATALOG.map(
      (item, idx) =>
        `<option value="${escapeHtml(item.url)}"${idx === 0 ? ' selected' : ''}>${escapeHtml(item.label)}</option>`
    ).join('');

    panel.innerHTML = [
      '<div id="tj-resize-left" class="tj-resize-handle tj-resize-left" title="拖拽调整宽度"></div>',
      '<div id="tj-resize-right" class="tj-resize-handle tj-resize-right" title="拖拽调整宽度"></div>',
      '<div id="tj-sheet-grabber" class="tj-sheet-grabber" role="button" tabindex="0" aria-label="拖动或点击切换抽屉高度"><span class="tj-grabber-bar"></span></div>',
      '<header id="tj-drag-handle" class="tj-panel-header" title="按住拖动浮窗位置">',
      '  <div class="tj-header-title-wrap">',
      '    <span class="tj-seal-badge">通鉴伴读</span>',
      `    <select id="tj-volume-select" class="tj-volume-select" aria-label="选择《资治通鉴》卷次">${volumeOptionsHtml}</select>`,
      '    <span id="tj-peek-title" class="tj-peek-title"></span>',
      '  </div>',
      '  <div class="tj-header-actions">',
      '    <button id="tj-btn-open-import" class="tj-icon-btn" type="button" title="打开按卷 JSON 实时导入/导出与地名点图定标抽屉"><span class="tj-lbl-desktop">积木/JSON</span><span class="tj-lbl-mobile">JSON</span></button>',
      '    <button id="tj-btn-dock-toggle" class="tj-icon-btn" type="button" title="切换停靠左右侧">靠左</button>',
      '    <button id="tj-btn-sheet-expand" class="tj-icon-btn tj-sheet-expand-btn" type="button" title="展开为长文阅读视图">全屏</button>',
      '    <button id="tj-btn-collapse" class="tj-icon-btn" type="button" title="折叠为书签条">收起</button>',
      '  </div>',
      '</header>',
      '<section class="tj-controls-bar" aria-label="精确年份与事件步进控件">',
      '  <div class="tj-year-row">',
      '    <button id="tj-year-dec" class="tj-step-btn" type="button" title="年份减一年（Shift+点击或 Shift+← 退十年）">-1 年</button>',
      '    <div class="tj-year-input-wrap">',
      '      <input id="tj-year-input" class="tj-year-input" type="text" inputmode="text" autocomplete="off" value="-403" aria-label="精确年份输入（负数为公元前）" title="输入精确年份后回车，如 -403 或 前403" />',
      '      <span class="tj-year-hint">↵</span>',
      '    </div>',
      '    <button id="tj-year-inc" class="tj-step-btn" type="button" title="年份加一年（Shift+点击或 Shift+→ 进十年）">+1 年</button>',
      '  </div>',
      '  <div class="tj-year-status">',
      '    <span id="tj-era-readout" class="tj-era-readout">公元前 403 年</span>',
      '    <span id="tj-year-feedback" class="tj-year-feedback" aria-live="polite"></span>',
      '  </div>',
      '  <div class="tj-beat-nav-row">',
      '    <button id="tj-beat-prev" class="tj-beat-nav-btn" type="button" title="上一事件（←）">‹ 上一事件</button>',
      '    <span id="tj-beat-counter" class="tj-beat-counter">第 1 / 30 节</span>',
      '    <button id="tj-beat-next" class="tj-beat-nav-btn" type="button" title="下一事件（→）">下一事件 ›</button>',
      '  </div>',
      '</section>',
      '<nav id="tj-beat-strip" class="tj-beat-strip" aria-label="本卷编年节点目录"></nav>',
      '<div id="tj-reader-scroll" class="tj-reader-scroll">',
      '  <h2 id="tj-beat-title" class="tj-beat-heading">正在载入《资治通鉴》卷一…</h2>',
      '  <div id="tj-reading-toolbar" class="tj-reading-toolbar">',
      '    <button id="tj-translation-toggle" class="tj-translation-toggle-pill" type="button" aria-expanded="false">',
      '      <span>逐段白话对照</span>',
      '      <span id="tj-translation-caret">展开全部 ▾</span>',
      '    </button>',
      '    <span class="tj-reading-hint">点击段末 [译] 可单段展开</span>',
      '    <button id="tj-btn-share-beat" class="tj-share-beat-btn" type="button" title="复制本节直链分享给朋友">复制本节链接</button>',
      '  </div>',
      '  <article id="tj-classical-body" class="tj-classical-body"></article>',
      '  <div id="tj-meta-section" class="tj-meta-section"></div>',
      '</div>',
      '<footer class="tj-panel-footer">',
      '  <span>快捷键：<span class="tj-kbd">←</span> / <span class="tj-kbd">→</span> 切换事件</span>',
      '  <span>点击 <strong style="color:#b5452f">[胡注]</strong> 展注 · <strong style="color:#2b7270">[译]</strong> 逐段译文</span>',
      '</footer>',
    ].join('\n');

    const huPopover = document.createElement('div');
    huPopover.id = 'tj-hu-popover';
    huPopover.className = 'tj-hu-popover is-hidden';
    huPopover.setAttribute('role', 'dialog');
    huPopover.setAttribute('aria-label', '胡三省注浮层');
    huPopover.innerHTML = [
      '<div class="tj-hu-popover-head">',
      '  <span class="tj-hu-popover-title">胡三省注</span>',
      '  <button id="tj-hu-popover-close" class="tj-hu-popover-close" type="button" aria-label="关闭注释">×</button>',
      '</div>',
      '<div id="tj-hu-popover-body" class="tj-hu-popover-body"></div>',
    ].join('\n');

    const bookmark = document.createElement('button');
    bookmark.id = 'tj-collapsed-bookmark';
    bookmark.className = 'tj-collapsed-bookmark is-hidden';
    bookmark.type = 'button';
    bookmark.setAttribute('aria-label', '展开通鉴伴读浮窗');
    bookmark.textContent = '通鉴伴读';

    document.body.appendChild(panel);
    document.body.appendChild(huPopover);
    document.body.appendChild(bookmark);

    state.els = {
      panel,
      sheetGrabber: panel.querySelector('#tj-sheet-grabber'),
      header: panel.querySelector('#tj-drag-handle'),
      resizeLeft: panel.querySelector('#tj-resize-left'),
      resizeRight: panel.querySelector('#tj-resize-right'),
      volumeSelect: panel.querySelector('#tj-volume-select'),
      peekTitle: panel.querySelector('#tj-peek-title'),
      btnOpenImport: panel.querySelector('#tj-btn-open-import'),
      btnDockToggle: panel.querySelector('#tj-btn-dock-toggle'),
      btnSheetExpand: panel.querySelector('#tj-btn-sheet-expand'),
      btnCollapse: panel.querySelector('#tj-btn-collapse'),
      btnYearDec: panel.querySelector('#tj-year-dec'),
      btnYearInc: panel.querySelector('#tj-year-inc'),
      yearInput: panel.querySelector('#tj-year-input'),
      eraReadout: panel.querySelector('#tj-era-readout'),
      yearFeedback: panel.querySelector('#tj-year-feedback'),
      btnPrevBeat: panel.querySelector('#tj-beat-prev'),
      btnNextBeat: panel.querySelector('#tj-beat-next'),
      beatCounter: panel.querySelector('#tj-beat-counter'),
      beatStrip: panel.querySelector('#tj-beat-strip'),
      readerScroll: panel.querySelector('#tj-reader-scroll'),
      beatTitle: panel.querySelector('#tj-beat-title'),
      readingToolbar: panel.querySelector('#tj-reading-toolbar'),
      translationToggle: panel.querySelector('#tj-translation-toggle'),
      translationCaret: panel.querySelector('#tj-translation-caret'),
      readingHint: panel.querySelector('.tj-reading-hint'),
      btnShareBeat: panel.querySelector('#tj-btn-share-beat'),
      classicalBody: panel.querySelector('#tj-classical-body'),
      metaSection: panel.querySelector('#tj-meta-section'),
      huPopover,
      huPopoverBody: huPopover.querySelector('#tj-hu-popover-body'),
      huPopoverClose: huPopover.querySelector('#tj-hu-popover-close'),
      bookmark,
    };
  }

  function bindEvents() {
    const {
      panel,
      volumeSelect,
      btnOpenImport,
      btnDockToggle,
      btnSheetExpand,
      btnCollapse,
      btnYearDec,
      btnYearInc,
      yearInput,
      btnPrevBeat,
      btnNextBeat,
      beatStrip,
      readerScroll,
      translationToggle,
      btnShareBeat,
      huPopover,
      huPopoverClose,
      bookmark,
    } = state.els;

    bindDragAndResize();
    bindHeaderGithubMenu();
    bindLazyAboutControls();

    if (btnOpenImport) {
      const warmImport = () => {
        ensureImportDrawerLoaded().catch(() => {});
      };
      btnOpenImport.addEventListener('pointerenter', warmImport, { once: true });
      btnOpenImport.addEventListener('focus', warmImport, { once: true });
      btnOpenImport.addEventListener('click', () => {
        ensureImportDrawerLoaded()
          .then((drawer) => {
            if (drawer && typeof drawer.setOpen === 'function') {
              const isOpen = Boolean(drawer.getState && drawer.getState().open);
              drawer.setOpen(!isOpen);
            }
          })
          .catch(() => {});
      });
    }

    if (volumeSelect) {
      volumeSelect.addEventListener('change', () => {
        const nextUrl = volumeSelect.value;
        volumeSelect.blur();
        if (!nextUrl || nextUrl === '__custom__') return;
        loadVolumeByUrl(nextUrl, { initialIndex: 0, syncMap: true });
      });
    }

    btnDockToggle.addEventListener('click', () => {
      dockPanel(state.dockSide === 'right' ? 'left' : 'right');
    });

    if (btnSheetExpand) {
      btnSheetExpand.addEventListener('click', () => {
        if (!isMobileViewport()) return;
        const nextMode = state.mobileSheet === 'full' ? 'half' : state.mobileSheet === 'peek' ? 'half' : 'full';
        setMobileSheet(nextMode);
      });
    }

    btnCollapse.addEventListener('click', () => setCollapsed(true));
    bookmark.addEventListener('click', () => setCollapsed(false));

    btnYearDec.addEventListener('click', (e) => {
      const { minYear, maxYear } = getYearBounds();
      const delta = e && e.shiftKey ? -10 : -1;
      setYear(stepYear(state.currentYear, delta, minYear, maxYear), { syncMap: true });
    });

    btnYearInc.addEventListener('click', (e) => {
      const { minYear, maxYear } = getYearBounds();
      const delta = e && e.shiftKey ? 10 : 1;
      setYear(stepYear(state.currentYear, delta, minYear, maxYear), { syncMap: true });
    });

    yearInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        setYear(yearInput.value, { syncMap: true });
        yearInput.blur();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        yearInput.value = String(state.currentYear);
        if (state.els.yearFeedback) state.els.yearFeedback.textContent = '';
        yearInput.blur();
      }
    });

    yearInput.addEventListener('focus', () => {
      yearInput.select();
    });

    btnPrevBeat.addEventListener('click', () => {
      stepBeat(-1);
    });

    btnNextBeat.addEventListener('click', () => {
      stepBeat(1);
    });

    beatStrip.addEventListener('click', (e) => {
      const chip = e.target && e.target.closest('.tj-beat-chip');
      if (!chip) return;
      const idx = Number(chip.getAttribute('data-beat-idx'));
      if (Number.isInteger(idx)) selectBeat(idx);
    });

    beatStrip.addEventListener(
      'wheel',
      (e) => {
        if (beatStrip.scrollWidth > beatStrip.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          beatStrip.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );

    translationToggle.addEventListener('click', () => {
      const body = state.els.classicalBody;
      const transEls = body ? body.querySelectorAll('.tj-para-trans') : [];
      const allOpenNow =
        transEls.length > 0 && Array.prototype.every.call(transEls, (el) => !el.classList.contains('is-hidden'));
      const nextExpanded = transEls.length > 0 ? !allOpenNow : !state.translationExpanded;
      state.translationExpanded = nextExpanded;
      applyAllParagraphTranslations(nextExpanded);
      if (state.isCustomVolume) {
        const prev = readStoredReaderState();
        writeStoredReaderState({
          beatId: prev ? prev.beatId : '',
          volumeUrl: prev ? prev.volumeUrl : '',
          translationExpanded: nextExpanded,
        });
      } else {
        writeStoredReaderState({ translationExpanded: nextExpanded });
      }
    });

    if (btnShareBeat) {
      btnShareBeat.addEventListener('click', () => {
        copyCurrentBeatLink();
      });
    }

    // Delegate click & hover inside readerScroll (Hu-note badges, [译] pills, place tags & patch tags)
    readerScroll.addEventListener('click', (e) => {
      const transBtn = e.target && e.target.closest('.tj-para-trans-btn');
      if (transBtn) {
        e.preventDefault();
        e.stopPropagation();
        toggleSingleParagraphTranslation(transBtn);
        return;
      }

      const huBtn = e.target && e.target.closest('.tj-hu-badge');
      if (huBtn) {
        e.preventDefault();
        e.stopPropagation();
        const noteIdx = Number(huBtn.getAttribute('data-note-idx'));
        if (Number.isInteger(noteIdx)) openHuPopover(noteIdx, huBtn);
        return;
      }

      const personBtn = e.target && e.target.closest('.tj-person-tag');
      if (personBtn) {
        e.preventDefault();
        e.stopPropagation();
        const pid = personBtn.getAttribute('data-person-id');
        const surface = personBtn.getAttribute('data-surface') || (personBtn.textContent || '').trim();
        if (pid) selectPerson(pid, surface);
        return;
      }

      const placeBtn = e.target && e.target.closest('.tj-place-tag');
      if (placeBtn) {
        e.preventDefault();
        const pName = placeBtn.getAttribute('data-place');
        if (pName) selectPlace(pName);
        return;
      }

      const patchBtn = e.target && e.target.closest('.tj-patch-tag');
      if (patchBtn) {
        e.preventDefault();
        const pId = patchBtn.getAttribute('data-patch-id');
        if (pId) selectPatch(pId);
      }
    });

    readerScroll.addEventListener('mouseover', (e) => {
      const placeBtn = e.target && e.target.closest('.tj-place-tag');
      if (!placeBtn) return;
      if (e.relatedTarget && placeBtn.contains(e.relatedTarget)) return;
      placeBtn.classList.add('is-active');
      const pName = placeBtn.getAttribute('data-place');
      if (pName) emitPlaceHover(pName, true, 'hover');
    });

    readerScroll.addEventListener('mouseout', (e) => {
      const placeBtn = e.target && e.target.closest('.tj-place-tag');
      if (!placeBtn) return;
      if (e.relatedTarget && placeBtn.contains(e.relatedTarget)) return;
      placeBtn.classList.remove('is-active');
      const pName = placeBtn.getAttribute('data-place');
      if (pName) emitPlaceHover(pName, false, 'hover');
    });

    huPopoverClose.addEventListener('click', () => closeHuPopover());

    document.addEventListener('click', (e) => {
      if (huPopover.classList.contains('is-hidden')) return;
      if (huPopover.contains(e.target)) return;
      if (e.target && e.target.closest && e.target.closest('.tj-hu-badge')) return;
      closeHuPopover();
    });

    // Observe our own window custom events to reflect live telemetry on panel data-* attributes
    let beatEventCount = 0;
    let hoverEventCount = 0;
    window.addEventListener('tongjian:beat-change', (ev) => {
      beatEventCount++;
      if (state.els.panel) {
        state.els.panel.setAttribute('data-beat-events', String(beatEventCount));
        if (ev && ev.detail && ev.detail.beat) {
          state.els.panel.setAttribute('data-last-beat-id', String(ev.detail.beat.id));
        }
      }
    });
    window.addEventListener('tongjian:place-hover', (ev) => {
      hoverEventCount++;
      if (state.els.panel && ev && ev.detail) {
        state.els.panel.setAttribute('data-hover-events', String(hoverEventCount));
        state.els.panel.setAttribute(
          'data-last-hover-place',
          ev.detail.active ? String(ev.detail.placeName || '') : ''
        );
      }
    });

    window.addEventListener('tongjian:map-place-click', (ev) => {
      const pName = ev && ev.detail && ev.detail.placeName;
      if (pName) markSelectedPlaceTags(pName);
    });

    // Global ArrowLeft / ArrowRight capture-phase handler so Tongjian beat & ±10-year stepping stay synchronized
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === 'Escape') {
          if (closeGithubPopover()) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          if (!huPopover.classList.contains('is-hidden')) {
            e.preventDefault();
            e.stopPropagation();
            closeHuPopover();
            return;
          }
        }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        if (
          typeof window !== 'undefined' &&
          window.TongjianAboutModal &&
          typeof window.TongjianAboutModal.isOpen === 'function' &&
          window.TongjianAboutModal.isOpen()
        ) {
          return;
        }

        const target = e.target;
        if (
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
        ) {
          return;
        }

        const app = getAtlasApp();
        if (app && app.challenge) return;

        if (e.shiftKey) {
          if (app && (app.activePerson || app.activeCustomRoute)) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          const { minYear, maxYear } = getYearBounds();
          const nextYear = stepYear(state.currentYear, e.key === 'ArrowRight' ? 10 : -10, minYear, maxYear);
          setYear(nextYear, { syncMap: true });
          return;
        }

        if (state.collapsed || !state.beats.length) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        stepBeat(e.key === 'ArrowRight' ? 1 : -1);
      },
      true
    );

    window.addEventListener('hashchange', handleHashChange);

    // Keep panel inside viewport on window resize & sync mobile bottom-sheet layout
    window.addEventListener('resize', () => {
      const mobileNow = isMobileViewport();
      const crossed = mobileNow !== state.wasMobile;
      syncMobileViewportState({ clearInline: crossed });
      if (mobileNow || state.collapsed) return;
      const rect = panel.getBoundingClientRect();
      if (rect.right > window.innerWidth - 8) {
        panel.style.right = 'auto';
        panel.style.left = `${Math.max(8, window.innerWidth - rect.width - 16)}px`;
      }
    });
  }

  function mount(options = {}) {
    if (state.mounted || typeof document === 'undefined') return;
    if (typeof window !== 'undefined' && window.__ATLAS_GUARD_BLOCKED) return;

    state.mounted = true;
    document.body.classList.add('tj-studio-active');

    buildDom();
    bindEvents();
    syncMobileViewportState({ clearInline: true });
    ensureBrandLocaleHooks();

    // Notify map canvas that #viewport-frame now spans full width
    window.dispatchEvent(new Event('resize'));

    if (typeof fetch === 'function') {
      const hasExplicitDemoUrl = Boolean(options && typeof options.demoUrl === 'string' && options.demoUrl.trim());
      let bootUrl;
      let bootTargetBeatId = '';
      let bootTargetYear = null;
      let bootInitialIndex = 0;
      let bootSyncMap = true;

      if (hasExplicitDemoUrl) {
        bootUrl = options.demoUrl;
      } else {
        const cd = getCatalogData();
        const target = resolveBootTarget({
          hash: typeof window !== 'undefined' && window.location ? window.location.hash : '',
          search: typeof window !== 'undefined' && window.location ? window.location.search : '',
          storedState: readStoredReaderState(),
          catalog: VOLUMES_CATALOG,
          beatById: cd ? cd.BEAT_BY_ID : {},
          beatsIndex: cd ? cd.BEATS_INDEX : [],
          defaultUrl: DEFAULT_DEMO_URL,
        });
        state.translationExpanded = Boolean(target.translationExpanded);
        bootUrl = target.volumeUrl || DEFAULT_DEMO_URL;
        bootTargetBeatId = target.targetBeatId || '';
        bootTargetYear = Number.isInteger(target.targetYear) && target.targetYear !== 0 ? target.targetYear : null;
        bootInitialIndex = Number.isInteger(target.initialIndex) ? target.initialIndex : 0;
        bootSyncMap = target.syncMapOnBoot !== false;
      }

      const bootLabel = resolveVolumeLabelForUrl(bootUrl);
      const runBootLoad = () => {
        if (state.els.beatTitle) {
          state.els.beatTitle.textContent = `正在载入 ${bootLabel}…`;
        }
        loadVolumeByUrl(bootUrl, {
          initialIndex: bootInitialIndex,
          targetBeatId: bootTargetBeatId,
          targetYear: bootSyncMap ? bootTargetYear : null,
          syncMap: bootSyncMap,
          syncUrl: bootSyncMap,
          persist: bootSyncMap,
          onError: (err) => {
            if (state.els.beatTitle) {
              state.els.beatTitle.textContent = `未能载入 ${bootLabel}`;
            }
            if (state.els.classicalBody) {
              const body = state.els.classicalBody;
              body.textContent = '';
              const msg = document.createElement('p');
              msg.className = 'tj-load-error-msg';
              const detail = err && err.message ? err.message : '网络异常';
              msg.textContent = `加载 ${bootLabel} 失败（${detail}）。请检查网络连接后重试。`;
              const retryBtn = document.createElement('button');
              retryBtn.type = 'button';
              retryBtn.className = 'tj-retry-load-btn tj-step-btn';
              retryBtn.textContent = '重试加载';
              retryBtn.addEventListener('click', () => {
                retryBtn.disabled = true;
                retryBtn.textContent = '正在重试…';
                runBootLoad();
              });
              body.appendChild(msg);
              body.appendChild(retryBtn);
            }
          },
        });
      };
      runBootLoad();
    }
  }

  return {
    // Pure helpers (unit-testable in Node)
    DEFAULT_MIN_YEAR,
    DEFAULT_MAX_YEAR,
    MOBILE_BREAKPOINT_PX,
    STORAGE_KEY,
    VOLUMES_CATALOG,
    DEFAULT_DEMO_URL,
    TONGJIAN_BRAND,
    escapeHtml,
    parseYearInput,
    stepYear,
    findBeatIndexByYear,
    findNearestBeatIndexByYear,
    formatYearLabel,
    resolveBeatBaseMapYear,
    formatBeatChipLabel,
    clampBeatIndex,
    resolveKeyboardBeatStep,
    parseBeatDeepLink,
    formatBeatDeepLinkHash,
    parseStoredReaderState,
    resolveVolumeUrlForBeatId,
    resolveVolumeEntryForYear,
    resolveBootTarget,
    resolveCrossVolumeStep,
    isMobileViewportWidth,
    normalizeMobileSheetState,
    resolveViewportFocusFracs,
    resolveMobileSheetSnap,
    buildBeatPersonMatchers,
    compileEntityMatcher,
    highlightEntitiesInText,
    highlightPlacesInText,
    renderSegmentsHtml,
    buildInterleavedParagraphs,
    renderInterleavedBodyHtml,

    // Runtime API
    mount,
    loadVolume,
    loadVolumeByUrl,
    loadTongjianLazyScript,
    ensureImportDrawerLoaded,
    ensureAboutModalLoaded,
    isVolumeLoading: () => Boolean(state.activeVolumeAbortController),
    setPersonRegistry,
    selectBeat,
    stepBeat,
    getCurrentBeatShareUrl,
    copyCurrentBeatLink,
    selectPerson,
    selectPlace,
    selectPatch,
    focusPlaceOnMap,
    focusBeatOnMap,
    focusPatchOnMap,
    clampCameraToMapTerrain,
    setYear,
    setCollapsed,
    setMobileSheet,
    dockPanel,
    closeHuPopover,
    syncBrandHeader,
    closeGithubPopover,
    hookAtlasAppBrand,
    getBeats: () => state.beats.slice(),
    getState: () => ({
      mounted: state.mounted,
      volumeTitle: state.volumeTitle,
      volumeNumber: state.volumeNumber,
      volumeUrl: state.volumeUrl,
      currentIndex: state.currentIndex,
      beatCount: state.beats.length,
      currentBeat: state.beats[state.currentIndex] || null,
      currentYear: state.currentYear,
      translationExpanded: state.translationExpanded,
      collapsed: state.collapsed,
      dockSide: state.dockSide,
      mobileSheet: state.mobileSheet,
      mapSyncedToBeat: state.mapSyncedToBeat,
      lastRenderMs: state.lastRenderMs,
      shareUrl: getCurrentBeatShareUrl(),
    }),
  };
});
