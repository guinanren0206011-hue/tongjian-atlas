/**
 * Tongjian Atlas Studio — Event-Driven Base Territory & Transient Tactical Overlay (PR-03)
 *
 * Dual-layer SVG architecture (ZERO modifications to data/atlas/ snapshots):
 *   1. Event-Driven Native Base Territory Layer (<g id="tongjian-base-territory">):
 *      - Inserted directly after <g id="grp-polities"> (BELOW rivers, prefectures, polity labels, and cities)
 *      - Uses an even-odd <clipPath id="tj-polity-cutout-clip"> on upstream .polity-shape paths so
 *        overridden territories reveal pristine terrain relief underneath without double-multiply artifacts
 *      - Paints settled past conquests, active flipping territories, and future un-annexed territories
 *        using upstream's exact native `.polity-shape` fill/multiply styling so the BASE MAP ITSELF
 *        evolves per event instead of per coarse upstream multi-year phase
 *   2. Transient Tactical Overlay Layer (<g id="tongjian-overlay">):
 *      - Mounted at top of #camera-rig; appears ONLY for the active event and vanishes completely
 *        once the event passes
 *      - Renders translucent highlight cues for active beat's territoryPatches (pulse-flashing 3x when
 *        clicking a 【疆域变动】 pill in the reader panel), curved Bezier campaign arrows, and
 *        interactive place highlight rings
 *
 * Pure zero-dependency UMD module (Browser: window.TongjianOverlay; Node: CommonJS exports).
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianOverlay = exported;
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

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MAX_MERCATOR_LAT = 85;
  const KM_PER_DEG_LAT = 111.32;
  const DEFAULT_DEMO_URL = 'data/tongjian/vol_001.json';
  const SPOILER_WINDOW_YEARS = 20;
  const SETTLED_WINDOW_YEARS = 40;
  const CUTOUT_WORLD_RECT = 'M-2000 -2000 H4000 V4000 H-2000 Z';

  // Canonical faction palette aligned verbatim with jiangshan-map's atlas_boot.js
  const FACTION_TINTS = Object.freeze({
    秦: '#3d3934',
    魏: '#7a4988',
    赵: '#b54434',
    韩: '#d46b27',
    齐: '#2b7270',
    楚: '#2d6b3f',
    燕: '#365880',
    蜀: '#8c6239',
    巴: '#52788a',
    卫: '#5f7d8c',
    宋: '#8a5a36',
    周: '#2585a3',
    鲁: '#c4516c',
    郑: '#1c7eb2',
    越: '#4e6da6',
    中山: '#4f8f44',
    义渠: '#c4942b',
    汉: '#9e352b',
    西汉: '#9e352b',
    东汉: '#9e352b',
    唐: '#b8762c',
    宋朝: '#3c6e71',
    明: '#a6382e',
    清: '#2e5266',
  });

  function getFactionTint(factionName, fallback = '#6b645c') {
    if (!factionName || typeof factionName !== 'string') return fallback;
    const key = factionName.trim();
    return FACTION_TINTS[key] || fallback;
  }

  function sanitizeColorId(color) {
    return String(color || 'default').replace(/[^a-zA-Z0-9]/g, '');
  }

  function formatYearShort(year) {
    if (!Number.isInteger(year) || year === 0) return '—';
    return year < 0 ? `公元前 ${-year} 年` : `公元 ${year} 年`;
  }

  /* --------------------------------------------------------------------------
     Pure Geometry, Coordinate & Event-Driven Base-Map Helpers (unit-testable)
     -------------------------------------------------------------------------- */

  function isValidCoordTuple(coord) {
    return (
      Array.isArray(coord) &&
      coord.length === 2 &&
      typeof coord[0] === 'number' &&
      typeof coord[1] === 'number' &&
      Number.isFinite(coord[0]) &&
      Number.isFinite(coord[1])
    );
  }

  function projectCoordSafe(projector, coord) {
    if (!projector || typeof projector.toScreen !== 'function' || !isValidCoordTuple(coord)) {
      return null;
    }
    const lng = Math.max(-180, Math.min(180, coord[0]));
    const lat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, coord[1]));
    try {
      const pt = projector.toScreen(lng, lat);
      if (!Array.isArray(pt) || pt.length !== 2 || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
        return null;
      }
      return [pt[0], pt[1]];
    } catch (_) {
      return null;
    }
  }

  function kmToSvgRadius(projector, lng, lat, radiusKm) {
    const km = typeof radiusKm === 'number' && Number.isFinite(radiusKm) && radiusKm > 0 ? radiusKm : 55;
    const center = projectCoordSafe(projector, [lng, lat]);
    if (!center) return 12;
    const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
    const cosLat = Math.max(0.15, Math.cos((clampedLat * Math.PI) / 180));
    const dLng = km / (KM_PER_DEG_LAT * cosLat);
    const east = projectCoordSafe(projector, [lng + dLng, clampedLat]);
    if (!east) return 12;
    const dist = Math.hypot(east[0] - center[0], east[1] - center[1]);
    return Math.max(4, Math.min(180, dist));
  }

  function buildPolygonGeometry(projector, polygon) {
    if (!Array.isArray(polygon) || polygon.length < 3) return null;
    const pts = [];
    for (let i = 0; i < polygon.length; i++) {
      const pt = projectCoordSafe(projector, polygon[i]);
      if (pt) pts.push(pt);
    }
    if (pts.length < 3) return null;

    let d = '';
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      d += (i === 0 ? 'M' : 'L') + x.toFixed(2) + ' ' + y.toFixed(2);
      sumX += x;
      sumY += y;
    }
    d += 'Z';
    return {
      pathD: d,
      centroid: [sumX / pts.length, sumY / pts.length],
      pointCount: pts.length,
    };
  }

  function buildCurvedArrowGeometry(fromPt, toPt, options = {}) {
    if (!isValidCoordTuple(fromPt) || !isValidCoordTuple(toPt)) return null;
    const [x1, y1] = fromPt;
    const [x2, y2] = toPt;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-3) return null;

    const ux = dx / dist;
    const uy = dy / dist;

    const startTrim = Math.min(dist * 0.14, options.startTrim !== undefined ? options.startTrim : 4.2);
    const endTrim = Math.min(dist * 0.18, options.endTrim !== undefined ? options.endTrim : 6.0);

    const sx = x1 + ux * startTrim;
    const sy = y1 + uy * startTrim;
    const ex = x2 - ux * endTrim;
    const ey = y2 - uy * endTrim;

    const bendRatio = options.bendRatio !== undefined ? options.bendRatio : 0.18;
    const bendSign = options.bendSign !== undefined ? options.bendSign : -1;
    const nx = -uy * bendSign;
    const ny = ux * bendSign;
    const offset = Math.min(42, Math.max(6, dist * bendRatio));

    const cx = (sx + ex) * 0.5 + nx * offset;
    const cy = (sy + ey) * 0.5 + ny * offset;

    const tdx = ex - cx;
    const tdy = ey - cy;
    const tLen = Math.hypot(tdx, tdy) || 1;
    const tux = tdx / tLen;
    const tuy = tdy / tLen;
    const pnx = -tuy;
    const pny = tux;

    const headLen = Math.max(4.5, Math.min(8.5, dist * 0.14));
    const headHalfW = headLen * 0.48;

    const lineEndX = ex - tux * (headLen * 0.65);
    const lineEndY = ey - tuy * (headLen * 0.65);

    const start = [sx, sy];
    const ctrl = [cx, cy];
    const end = [lineEndX, lineEndY];

    function samplePoint(t) {
      const u = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0.5));
      const inv = 1 - u;
      return [
        inv * inv * start[0] + 2 * inv * u * ctrl[0] + u * u * end[0],
        inv * inv * start[1] + 2 * inv * u * ctrl[1] + u * u * end[1],
      ];
    }

    function sampleNormal(t) {
      const u = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0.5));
      const dtx = 2 * (1 - u) * (ctrl[0] - start[0]) + 2 * u * (end[0] - ctrl[0]);
      const dty = 2 * (1 - u) * (ctrl[1] - start[1]) + 2 * u * (end[1] - ctrl[1]);
      const len = Math.hypot(dtx, dty);
      if (len < 1e-6) return [nx, ny];
      let onx = (-dty / len) * bendSign;
      let ony = (dtx / len) * bendSign;
      if (onx * nx + ony * ny < 0) {
        onx = -onx;
        ony = -ony;
      }
      return [onx, ony];
    }

    const midPt = samplePoint(0.5);

    const tip = [ex, ey];
    const wingL = [ex - tux * headLen + pnx * headHalfW, ey - tuy * headLen + pny * headHalfW];
    const wingR = [ex - tux * headLen - pnx * headHalfW, ey - tuy * headLen - pny * headHalfW];
    const notch = [ex - tux * (headLen * 0.72), ey - tuy * (headLen * 0.72)];

    const headPoints = [tip, wingL, notch, wingR]
      .map((p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`)
      .join(' ');

    return {
      pathD: `M ${sx.toFixed(2)} ${sy.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${lineEndX.toFixed(2)} ${lineEndY.toFixed(2)}`,
      headPoints,
      tip,
      start,
      ctrl,
      end,
      normal: [nx, ny],
      samplePoint,
      sampleNormal,
      labelPos: midPt,
      length: dist,
    };
  }

  function resolvePlaceCoordSync(placeName, beatPlaces, year, resolverFn) {
    if (!placeName || typeof placeName !== 'string') {
      return { coord: null, source: 'missing', warning: 'Empty place name' };
    }
    const target = placeName.trim();
    if (!target) {
      return { coord: null, source: 'missing', warning: 'Empty place name' };
    }

    if (Array.isArray(beatPlaces)) {
      for (let i = 0; i < beatPlaces.length; i++) {
        const p = beatPlaces[i];
        if (p && p.name === target && isValidCoordTuple(p.resolvedCoord)) {
          return { coord: p.resolvedCoord, source: 'beat', warning: null };
        }
      }
    }

    if (typeof resolverFn === 'function') {
      try {
        const hit = resolverFn(target, year);
        if (hit && Number.isFinite(hit.lng) && Number.isFinite(hit.lat)) {
          return { coord: [hit.lng, hit.lat], source: 'atlas', warning: null };
        }
        if (hit && isValidCoordTuple(hit.coord)) {
          return { coord: hit.coord, source: 'atlas', warning: null };
        }
      } catch (err) {
        return {
          coord: null,
          source: 'error',
          warning: `resolvePlace("${target}") failed: ${err && err.message ? err.message : String(err)}`,
        };
      }
    }

    return {
      coord: null,
      source: 'unresolved',
      warning: `Unresolved place "${target}" (year ${year})`,
    };
  }

  /**
   * Compute settled past conquests (baked natively into base map, no highlight cue).
   */
  function computeSettledPatches(referenceYear, currentBeat, volumeBeats, windowYears = SETTLED_WINDOW_YEARS) {
    if (!Number.isInteger(referenceYear) || !Array.isArray(volumeBeats)) {
      return [];
    }
    const currentPatchIds = new Set(
      (currentBeat && Array.isArray(currentBeat.territoryPatches) ? currentBeat.territoryPatches : [])
        .map((p) => p && p.id)
        .filter(Boolean)
    );
    const currentBeatId = currentBeat && currentBeat.id ? currentBeat.id : null;

    const sorted = volumeBeats
      .filter((b) => b && Number.isInteger(b.year))
      .slice()
      .sort((a, b) => a.year - b.year);

    const byId = new Map();
    for (let i = 0; i < sorted.length; i++) {
      const pastBeat = sorted[i];
      if (currentBeatId && pastBeat.id === currentBeatId) continue;
      const dt = referenceYear - pastBeat.year;
      if (currentBeat ? (dt <= 0 || dt > windowYears) : (dt < 0 || dt > windowYears)) continue;
      if (!Array.isArray(pastBeat.territoryPatches)) continue;

      for (let j = 0; j < pastBeat.territoryPatches.length; j++) {
        const p = pastBeat.territoryPatches[j];
        if (!p || p.mode !== 'polygon' || !Array.isArray(p.polygon) || p.polygon.length < 3) continue;
        if (currentPatchIds.has(p.id)) continue;
        byId.set(p.id, {
          id: `settled_${p.id}`,
          sourcePatchId: p.id,
          conqueredYear: pastBeat.year,
          faction: p.toFaction,
          tint: p.tint || getFactionTint(p.toFaction),
          polygon: p.polygon,
        });
      }
    }
    return Array.from(byId.values());
  }

  /**
   * Compute anti-spoiler pre-conquest native base-map regions (territories not yet conquered
   * at referenceYear, painted cleanly in original owner's base color with ZERO stickers).
   */
  function computePreConquestMasks(currentBeat, volumeBeats, windowYears = SPOILER_WINDOW_YEARS, referenceYearOverride = null) {
    const refYear = Number.isInteger(referenceYearOverride)
      ? referenceYearOverride
      : currentBeat && Number.isInteger(currentBeat.year)
        ? currentBeat.year
        : null;
    if (refYear === null || !Array.isArray(volumeBeats)) {
      return [];
    }
    const currentPatchIds = new Set(
      (currentBeat && Array.isArray(currentBeat.territoryPatches) ? currentBeat.territoryPatches : [])
        .map((p) => p && p.id)
        .filter(Boolean)
    );

    const masks = [];
    const seenIds = new Set();
    for (let i = 0; i < volumeBeats.length; i++) {
      const futureBeat = volumeBeats[i];
      if (!futureBeat || !Number.isInteger(futureBeat.year)) continue;
      const dt = futureBeat.year - refYear;
      if (dt <= 0 || dt > windowYears) continue;
      if (!Array.isArray(futureBeat.territoryPatches)) continue;

      for (let j = 0; j < futureBeat.territoryPatches.length; j++) {
        const p = futureBeat.territoryPatches[j];
        if (!p || p.mode !== 'polygon' || !Array.isArray(p.polygon) || p.polygon.length < 3) continue;
        if (currentPatchIds.has(p.id) || seenIds.has(p.id)) continue;
        seenIds.add(p.id);
        masks.push({
          id: `prespoiler_${p.id}`,
          sourcePatchId: p.id,
          futureYear: futureBeat.year,
          faction: p.fromFaction,
          tint: getFactionTint(p.fromFaction),
          polygon: p.polygon,
        });
      }
    }
    return masks;
  }

  /**
   * Build the combined even-odd SVG cutout path string for <clipPath id="tj-polity-cutout-clip">.
   * Returns empty string when there are no polygon cutouts (so upstream polities stay unclipped).
   */
  function buildPolityCutoutPath(pathDList) {
    if (!Array.isArray(pathDList) || pathDList.length === 0) return '';
    return `${CUTOUT_WORLD_RECT} ${pathDList.join(' ')}`;
  }

  /* --------------------------------------------------------------------------
     SVG DOM Builders (compatible with Browser SVG and minimal Node mock DOM)
     -------------------------------------------------------------------------- */

  function createSvgEl(doc, tag, attrs, parent) {
    const node =
      typeof doc.createElementNS === 'function'
        ? doc.createElementNS(SVG_NS, tag)
        : doc.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v !== undefined && v !== null) {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function clearGroup(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function ensureHatchPattern(doc, defsGroup, tint) {
    if (!defsGroup) return null;
    const patId = `tj-hatch-${sanitizeColorId(tint)}`;
    if (typeof doc.getElementById === 'function' && doc.getElementById(patId)) {
      return patId;
    }
    if (Array.isArray(defsGroup.children)) {
      for (let i = 0; i < defsGroup.children.length; i++) {
        if (defsGroup.children[i].getAttribute('id') === patId) return patId;
      }
    }

    // Subtle translucent shimmer hatch for transient event highlight cue (never obscures terrain)
    const pat = createSvgEl(doc, 'pattern', {
      id: patId,
      width: '6',
      height: '6',
      patternUnits: 'userSpaceOnUse',
      patternTransform: 'rotate(38)',
    }, defsGroup);

    createSvgEl(doc, 'rect', {
      x: '0',
      y: '0',
      width: '6',
      height: '6',
      fill: '#f7d996',
      'fill-opacity': '0.16',
    }, pat);

    createSvgEl(doc, 'line', {
      x1: '0',
      y1: '0',
      x2: '0',
      y2: '6',
      stroke: '#ffe8b3',
      'stroke-opacity': '0.62',
      'stroke-width': '1.2',
    }, pat);

    return patId;
  }

  function estimatePillWidth(label, fontSize) {
    const str = String(label || '');
    let units = 0;
    for (let i = 0; i < str.length; i++) {
      units += str.charCodeAt(i) > 127 ? 1.0 : 0.56;
    }
    return Math.max(fontSize * 2.0, units * fontSize + fontSize * 0.9);
  }

  function appendLabelBadge(doc, parent, x, y, text, opts = {}) {
    const fontSize = opts.fontSize || 3.2;
    const padY = fontSize * 0.36;
    const boxW = estimatePillWidth(text, fontSize);
    const boxH = fontSize + padY * 2;
    const g = createSvgEl(doc, 'g', {
      class: opts.className || 'tj-ov-badge',
      transform: `translate(${x.toFixed(2)}, ${y.toFixed(2)})`,
    }, parent);

    createSvgEl(doc, 'rect', {
      x: (-boxW * 0.5).toFixed(2),
      y: (-boxH * 0.5).toFixed(2),
      width: boxW.toFixed(2),
      height: boxH.toFixed(2),
      rx: (boxH * 0.44).toFixed(2),
      fill: opts.bg || 'rgba(255, 252, 245, 0.92)',
      stroke: opts.stroke || '#3d3934',
      'stroke-width': opts.strokeWidth || 0.75,
      'vector-effect': 'non-scaling-stroke',
    }, g);

    const t = createSvgEl(doc, 'text', {
      x: '0',
      y: (fontSize * 0.34).toFixed(2),
      'text-anchor': 'middle',
      'font-size': fontSize.toFixed(2),
      'font-weight': opts.fontWeight || '700',
      fill: opts.color || '#2b2622',
    }, g);
    t.textContent = String(text);
    return g;
  }

  function makeBox(cx, cy, w, h, pad = 0) {
    const p = Number.isFinite(pad) ? pad : 0;
    const hw = Math.max(0, w) * 0.5 + p;
    const hh = Math.max(0, h) * 0.5 + p;
    return {
      minX: cx - hw,
      minY: cy - hh,
      maxX: cx + hw,
      maxY: cy + hh,
    };
  }

  function boxesOverlap(a, b) {
    if (!a || !b) return false;
    return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
  }

  function boxOverlapArea(a, b) {
    if (!a || !b) return 0;
    const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
    if (ox <= 0) return 0;
    const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
    if (oy <= 0) return 0;
    return ox * oy;
  }

  function computeLeaderTargetOnBoxEdge(anchorX, anchorY, cx, cy, boxW, boxH) {
    const dx = anchorX - cx;
    const dy = anchorY - cy;
    const hw = Math.max(0.5, boxW * 0.5);
    const hh = Math.max(0.5, boxH * 0.5);
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
      return [cx, cy];
    }
    const scaleX = Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity;
    const scaleY = Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity;
    const s = Math.min(1, Math.min(scaleX, scaleY));
    return [cx + dx * s, cy + dy * s];
  }

  function appendLabelLeader(doc, parent, anchorX, anchorY, cx, cy, boxW, boxH, strokeColor) {
    const [tx, ty] = computeLeaderTargetOnBoxEdge(anchorX, anchorY, cx, cy, boxW, boxH);
    return createSvgEl(doc, 'line', {
      class: 'tj-ov-label-leader',
      x1: anchorX.toFixed(2),
      y1: anchorY.toFixed(2),
      x2: tx.toFixed(2),
      y2: ty.toFixed(2),
      stroke: strokeColor || '#6b645c',
      'stroke-width': '0.9',
      'stroke-dasharray': '2 1.6',
      'stroke-opacity': '0.6',
      'stroke-linecap': 'round',
      'vector-effect': 'non-scaling-stroke',
    }, parent);
  }

  function defaultTangentialOffsetsFor(normalDist) {
    if (normalDist <= 0) return [0];
    if (normalDist <= 5) return [0, 6, -6];
    if (normalDist <= 10) return [0, 7, -7, 14, -14];
    if (normalDist <= 15) return [0, 8, -8, 16, -16];
    if (normalDist <= 20) return [0, 10, -10, 20, -20];
    if (normalDist <= 25) return [0, 12, -12, 24, -24];
    return [0, 14, -14, 28, -28];
  }

  /**
   * Pure, deterministic bounding-box collision resolver for map label pills.
   * Evaluates candidate offsets along outward/inward normals (plus slight tangential nudges)
   * across one or more anchor points, selecting the closest zero-overlap placement to the
   * primary anchor or the minimum-overlap fallback when completely surrounded.
   */
  function resolveLabelBoxPosition(anchors, boxW, boxH, occupiedBoxes, options = {}) {
    const rawList = Array.isArray(anchors) ? anchors : anchors ? [anchors] : [];
    const normAnchors = [];
    for (let i = 0; i < rawList.length; i++) {
      const a = rawList[i];
      if (!a) continue;
      let ax;
      let ay;
      let rawNx;
      let rawNy;
      if (Array.isArray(a)) {
        ax = a[0];
        ay = a[1];
        rawNx = a[2];
        rawNy = a[3];
      } else {
        ax = Number.isFinite(a.anchorX) ? a.anchorX : a.x;
        ay = Number.isFinite(a.anchorY) ? a.anchorY : a.y;
        rawNx = a.nx;
        rawNy = a.ny;
      }
      if (!Number.isFinite(ax) || !Number.isFinite(ay)) continue;
      let nx = Number.isFinite(rawNx) ? rawNx : 0;
      let ny = Number.isFinite(rawNy) ? rawNy : -1;
      const nLen = Math.hypot(nx, ny);
      if (nLen < 1e-6) {
        nx = 0;
        ny = -1;
      } else {
        nx /= nLen;
        ny /= nLen;
      }
      normAnchors.push({
        anchorX: ax,
        anchorY: ay,
        nx,
        ny,
        tx: -ny,
        ty: nx,
      });
    }

    if (normAnchors.length === 0) {
      return {
        x: 0,
        y: 0,
        anchorX: 0,
        anchorY: 0,
        distFromAnchor: 0,
        box: makeBox(0, 0, boxW, boxH, 0),
      };
    }

    const obstacles = Array.isArray(occupiedBoxes) ? occupiedBoxes : [];
    const primary = normAnchors[0];
    const normalOffsets = Array.isArray(options.normalOffsets) && options.normalOffsets.length > 0
      ? options.normalOffsets
      : [4.5, 8.5, 13, 18, 23, 29, 36];
    const signs = Array.isArray(options.signs) && options.signs.length > 0 ? options.signs : [1, -1];
    const includeZeroOffset = Boolean(options.includeZeroOffset);
    const pad = Number.isFinite(options.pad) ? options.pad : 0;
    const customTangents = Array.isArray(options.tangentialOffsets) ? options.tangentialOffsets : null;

    const candidates = [];
    let order = 0;

    if (includeZeroOffset) {
      for (let ai = 0; ai < normAnchors.length; ai++) {
        const anc = normAnchors[ai];
        const distFromPrimary = Math.hypot(anc.anchorX - primary.anchorX, anc.anchorY - primary.anchorY);
        candidates.push({
          x: anc.anchorX,
          y: anc.anchorY,
          anchorX: anc.anchorX,
          anchorY: anc.anchorY,
          distFromAnchor: 0,
          score: 0.35 * distFromPrimary + ai * 0.05,
          order: order++,
        });
      }
    }

    for (let di = 0; di < normalOffsets.length; di++) {
      const d = normalOffsets[di];
      const tangs = customTangents || defaultTangentialOffsetsFor(d);
      for (let ai = 0; ai < normAnchors.length; ai++) {
        const anc = normAnchors[ai];
        for (let si = 0; si < signs.length; si++) {
          const sign = signs[si];
          const outwardPenalty = sign > 0 ? 0 : 0.35;
          for (let ti = 0; ti < tangs.length; ti++) {
            const tang = tangs[ti];
            const x = anc.anchorX + anc.nx * sign * d + anc.tx * tang;
            const y = anc.anchorY + anc.ny * sign * d + anc.ty * tang;
            const distFromAnchor = Math.hypot(x - anc.anchorX, y - anc.anchorY);
            const distFromPrimary = Math.hypot(x - primary.anchorX, y - primary.anchorY);
            const tangPenalty = tang === 0 ? 0 : 0.45;
            candidates.push({
              x,
              y,
              anchorX: anc.anchorX,
              anchorY: anc.anchorY,
              distFromAnchor,
              score: distFromAnchor + 0.35 * distFromPrimary + outwardPenalty + tangPenalty + ai * 0.05,
              order: order++,
            });
          }
        }
      }
    }

    candidates.sort((a, b) => (a.score !== b.score ? a.score - b.score : a.order - b.order));

    let bestFallback = null;
    let bestFallbackMetric = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const testBox = makeBox(c.x, c.y, boxW, boxH, pad);
      let hasOverlap = false;
      let totalArea = 0;
      for (let j = 0; j < obstacles.length; j++) {
        const obs = obstacles[j];
        if (boxesOverlap(testBox, obs)) {
          hasOverlap = true;
          totalArea += boxOverlapArea(testBox, obs);
        }
      }
      if (!hasOverlap) {
        return {
          x: c.x,
          y: c.y,
          anchorX: c.anchorX,
          anchorY: c.anchorY,
          distFromAnchor: c.distFromAnchor,
          box: makeBox(c.x, c.y, boxW, boxH, 0),
        };
      }
      const metric = totalArea * 1000 + c.score;
      if (metric < bestFallbackMetric) {
        bestFallbackMetric = metric;
        bestFallback = c;
      }
    }

    const chosen = bestFallback || {
      x: primary.anchorX,
      y: primary.anchorY,
      anchorX: primary.anchorX,
      anchorY: primary.anchorY,
      distFromAnchor: 0,
    };
    return {
      x: chosen.x,
      y: chosen.y,
      anchorX: chosen.anchorX,
      anchorY: chosen.anchorY,
      distFromAnchor: chosen.distFromAnchor,
      box: makeBox(chosen.x, chosen.y, boxW, boxH, 0),
    };
  }

  function resolvePlaceLabelOffset(pt, pillW, pillH, otherRingBoxes, placedLabelBoxes) {
    const hw = pillW * 0.5;
    const candidates = [
      [0, -6.8],
      [0, 6.8],
      [hw + 5.6, 0],
      [-(hw + 5.6), 0],
      [hw + 4.4, -6.4],
      [-(hw + 4.4), -6.4],
      [hw + 4.4, 6.4],
      [-(hw + 4.4), 6.4],
      [0, -12.6],
      [0, 12.6],
      [hw + 9.6, -6.8],
      [-(hw + 9.6), -6.8],
      [hw + 9.6, 6.8],
      [-(hw + 9.6), 6.8],
      [0, -18.5],
      [0, 18.5],
    ];

    let bestCand = candidates[0];
    let bestMetric = Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const [dx, dy] = candidates[i];
      const cx = pt[0] + dx;
      const cy = pt[1] + dy;
      const testBox = makeBox(cx, cy, pillW, pillH, 0);
      let hasOverlap = false;
      let totalArea = 0;

      for (let j = 0; j < otherRingBoxes.length; j++) {
        if (boxesOverlap(testBox, otherRingBoxes[j])) {
          hasOverlap = true;
          totalArea += boxOverlapArea(testBox, otherRingBoxes[j]);
        }
      }
      for (let j = 0; j < placedLabelBoxes.length; j++) {
        if (boxesOverlap(testBox, placedLabelBoxes[j])) {
          hasOverlap = true;
          totalArea += boxOverlapArea(testBox, placedLabelBoxes[j]);
        }
      }

      if (!hasOverlap) {
        return [dx, dy];
      }
      const metric = totalArea * 1000 + Math.hypot(dx, dy) + i * 0.1;
      if (metric < bestMetric) {
        bestMetric = metric;
        bestCand = [dx, dy];
      }
    }

    return bestCand;
  }

  function nudgeAwayFromPoints(pos, avoidPts, minDist = 11) {
    let [x, y] = pos;
    if (!Array.isArray(avoidPts) || !avoidPts.length) return [x, y];
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (let i = 0; i < avoidPts.length; i++) {
        const [ax, ay] = avoidPts[i];
        const dx = x - ax;
        const dy = y - ay;
        const d = Math.hypot(dx, dy);
        if (d < minDist) {
          const push = minDist - d + 2.5;
          if (d < 0.1) {
            y += push;
          } else {
            x += (dx / d) * push * 0.5;
            y += (dy / d) * push;
          }
          moved = true;
        }
      }
      if (!moved) break;
    }
    return [x, y];
  }

  /**
   * Core dual-layer renderer:
   * - baseTerritoryGroup (below rivers & cities): native `.polity-shape` polygons for past settled,
   *   future pre-conquest, and active flipping territories
   * - patchesGroup (transient highlight layer inside #tongjian-overlay): ONLY active beat's
   *   highlight contours/halos (completely absent for past/future events!)
   * - arrowsGroup & placesGroup: active beat's arrows and city circles
   */
  function renderBeatIntoGroups(beat, ctx) {
    const {
      doc,
      overlayRoot,
      baseTerritoryGroup,
      defsGroup,
      patchesGroup,
      arrowsGroup,
      placesGroup,
      projector,
      resolvePlaceFn,
      volumeBeats,
      initialPhase = 'after',
    } = ctx;

    clearGroup(baseTerritoryGroup);
    clearGroup(patchesGroup);
    clearGroup(arrowsGroup);
    clearGroup(placesGroup);

    const summary = {
      beatId: beat && beat.id ? beat.id : null,
      year: beat && beat.year ? beat.year : null,
      settledCount: 0,
      patchCount: 0,
      preSpoilerCount: 0,
      arrowCount: 0,
      placeCount: 0,
      cutoutPaths: [],
      warnings: [],
      placeNodesByName: new Map(),
      asyncPendingPlaces: [],
    };

    if (!beat || !projector) {
      if (overlayRoot) {
        overlayRoot.setAttribute('data-beat-id', '');
        overlayRoot.setAttribute('data-settled-count', '0');
        overlayRoot.setAttribute('data-patch-count', '0');
        overlayRoot.setAttribute('data-prespoiler-count', '0');
        overlayRoot.setAttribute('data-arrow-count', '0');
        overlayRoot.setAttribute('data-place-count', '0');
      }
      return summary;
    }

    const beatPlaces = Array.isArray(beat.places) ? beat.places : [];
    const beatYear = beat.year;
    const baseHost = baseTerritoryGroup || patchesGroup;

    // Pre-resolve beat places and populate bounding-box obstacles (rings + place label pills)
    const occupiedBoxes = [];
    const resolvedPlaceLayout = new Map();
    const validPlaces = [];
    for (let i = 0; i < beatPlaces.length; i++) {
      const p = beatPlaces[i];
      if (!p || !p.name) continue;
      const r = resolvePlaceCoordSync(p.name, beatPlaces, beatYear, resolvePlaceFn);
      if (r.coord) {
        const pt = projectCoordSafe(projector, r.coord);
        if (pt) {
          const pillW = estimatePillWidth(p.name, 3.25);
          const pillH = 3.25 * 1.72;
          validPlaces.push({ index: i, place: p, pt, pillW, pillH });
          occupiedBoxes.push(makeBox(pt[0], pt[1], 11, 11, 1.0));
        }
      }
    }

    const placedPlaceLabelBoxes = [];
    for (let i = 0; i < validPlaces.length; i++) {
      const vp = validPlaces[i];
      const otherRingBoxes = [];
      for (let j = 0; j < validPlaces.length; j++) {
        if (j === i) continue;
        const other = validPlaces[j];
        otherRingBoxes.push(makeBox(other.pt[0], other.pt[1], 8.8, 8.8, 0.5));
      }
      const [relX, relY] = resolvePlaceLabelOffset(
        vp.pt,
        vp.pillW,
        vp.pillH,
        otherRingBoxes,
        placedPlaceLabelBoxes
      );
      const labelX = vp.pt[0] + relX;
      const labelY = vp.pt[1] + relY;
      const paddedLabelBox = makeBox(labelX, labelY, vp.pillW, vp.pillH, 1.2);
      placedPlaceLabelBoxes.push(paddedLabelBox);
      occupiedBoxes.push(paddedLabelBox);
      resolvedPlaceLayout.set(vp.index, {
        relX,
        relY,
        labelX,
        labelY,
        pillW: vp.pillW,
        pillH: vp.pillH,
      });
    }

    // 0A. Event-Driven Base Map: Settled past conquests (pure native base-map fill, ZERO highlight!)
    const settledList = computeSettledPatches(beatYear, beat, volumeBeats);
    for (let i = 0; i < settledList.length; i++) {
      const item = settledList[i];
      const geom = buildPolygonGeometry(projector, item.polygon);
      if (!geom) continue;
      summary.cutoutPaths.push(geom.pathD);
      createSvgEl(doc, 'path', {
        d: geom.pathD,
        class: 'polity-shape rival tj-base-settled',
        'data-settled-id': item.id,
        'data-source-patch-id': item.sourcePatchId,
        'data-faction': item.faction,
        'data-conquered-year': String(item.conqueredYear),
        fill: item.tint,
        stroke: item.tint,
      }, baseHost);
      summary.settledCount++;
    }

    // 0B. Event-Driven Base Map: Future un-annexed territories restored to original owner natively (ZERO stickers!)
    const preMasks = computePreConquestMasks(beat, volumeBeats);
    for (let i = 0; i < preMasks.length; i++) {
      const mask = preMasks[i];
      const geom = buildPolygonGeometry(projector, mask.polygon);
      if (!geom) continue;
      summary.cutoutPaths.push(geom.pathD);
      createSvgEl(doc, 'path', {
        d: geom.pathD,
        class: 'polity-shape rival tj-base-prespoiler',
        'data-prespoiler-id': mask.id,
        'data-source-patch-id': mask.sourcePatchId,
        'data-faction': mask.faction,
        'data-future-year': String(mask.futureYear),
        fill: mask.tint,
        stroke: mask.tint,
      }, baseHost);
      summary.preSpoilerCount++;
    }

    // 1. Active Event Territory Changes:
    //    - Native base-map polygon inside #tongjian-base-territory flips fromFaction -> toFaction
    //    - Transient highlight cue inside #tj-overlay-patches ONLY exists while on this event
    const patches = Array.isArray(beat.territoryPatches) ? beat.territoryPatches : [];
    for (let i = 0; i < patches.length; i++) {
      const patch = patches[i];
      if (!patch || !patch.mode) continue;
      const toTint = patch.tint || getFactionTint(patch.toFaction, '#3d3934');
      const fromTint = getFactionTint(patch.fromFaction, '#7c756d');

      if (patch.mode === 'polygon' && Array.isArray(patch.polygon)) {
        const geom = buildPolygonGeometry(projector, patch.polygon);
        if (!geom) {
          summary.warnings.push(`Patch "${patch.id}" has invalid polygon coordinates`);
          continue;
        }
        summary.cutoutPaths.push(geom.pathD);

        // 1a. Native base-map territory polygon (transitions fill directly from fromTint -> toTint!)
        const activeBaseFill = initialPhase === 'before' ? fromTint : toTint;
        createSvgEl(doc, 'path', {
          d: geom.pathD,
          class: `polity-shape rival tj-base-active is-phase-${initialPhase}`,
          'data-patch-id': patch.id || `patch_${i}`,
          'data-from-tint': fromTint,
          'data-to-tint': toTint,
          'data-from': patch.fromFaction || '',
          'data-to': patch.toFaction || '',
          fill: activeBaseFill,
          stroke: activeBaseFill,
        }, baseHost);

        // 1b. Transient highlight cue on top (subtle luminous shimmer + dashed border + pulse-flash target)
        const patId = ensureHatchPattern(doc, defsGroup, toTint);
        const hiFill = patId ? `url(#${patId})` : 'rgba(247, 217, 150, 0.22)';

        const g = createSvgEl(doc, 'g', {
          class: `tj-ov-patch tj-ov-patch-polygon is-phase-${initialPhase}`,
          'data-patch-id': patch.id || `patch_${i}`,
          'data-mode': 'polygon',
          'data-from': patch.fromFaction || '',
          'data-to': patch.toFaction || '',
          'data-from-tint': fromTint,
          'data-to-tint': toTint,
        }, patchesGroup);

        createSvgEl(doc, 'path', {
          d: geom.pathD,
          class: 'tj-ov-patch-after',
          fill: hiFill,
          'fill-opacity': '0.92',
          stroke: '#fffaf0',
          'stroke-width': '2.4',
          'stroke-linejoin': 'round',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        createSvgEl(doc, 'path', {
          d: geom.pathD,
          class: 'tj-ov-patch-border',
          fill: 'none',
          stroke: '#d89b32',
          'stroke-width': '2.0',
          'stroke-dasharray': '5.5 3',
          'stroke-linejoin': 'round',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        if (patch.label) {
          const fontSize = 3.05;
          const boxW = estimatePillWidth(patch.label, fontSize);
          const boxH = fontSize * 1.72;
          const resolvedLabel = resolveLabelBoxPosition(
            [{ anchorX: geom.centroid[0], anchorY: geom.centroid[1], nx: 0, ny: 1 }],
            boxW,
            boxH,
            occupiedBoxes,
            { includeZeroOffset: true }
          );
          if (resolvedLabel.distFromAnchor > 7.5) {
            appendLabelLeader(
              doc,
              g,
              resolvedLabel.anchorX,
              resolvedLabel.anchorY,
              resolvedLabel.x,
              resolvedLabel.y,
              boxW,
              boxH,
              '#b5452f'
            );
          }
          appendLabelBadge(doc, g, resolvedLabel.x, resolvedLabel.y, patch.label, {
            className: 'tj-ov-patch-label',
            fontSize,
            bg: 'rgba(255, 252, 245, 0.94)',
            stroke: '#b5452f',
            color: '#2b2622',
            strokeWidth: 0.95,
          });
          occupiedBoxes.push(makeBox(resolvedLabel.x, resolvedLabel.y, boxW, boxH, 1.4));
        }
        summary.patchCount++;
      } else if (patch.mode === 'halo' && patch.centerPlace) {
        const resolved = resolvePlaceCoordSync(patch.centerPlace, beatPlaces, beatYear, resolvePlaceFn);
        if (!resolved.coord) {
          summary.warnings.push(resolved.warning || `Unresolved halo center "${patch.centerPlace}"`);
          summary.asyncPendingPlaces.push(patch.centerPlace);
          continue;
        }
        const pt = projectCoordSafe(projector, resolved.coord);
        if (!pt) {
          summary.warnings.push(`Projection failed for halo center "${patch.centerPlace}"`);
          continue;
        }
        const radius = kmToSvgRadius(projector, resolved.coord[0], resolved.coord[1], patch.radiusKm || 65);
        const g = createSvgEl(doc, 'g', {
          class: `tj-ov-patch tj-ov-patch-halo is-phase-${initialPhase}`,
          'data-patch-id': patch.id || `halo_${i}`,
          'data-mode': 'halo',
          'data-center-place': patch.centerPlace,
          'data-from': patch.fromFaction || '',
          'data-to': patch.toFaction || '',
          'data-sx': pt[0].toFixed(2),
          'data-sy': pt[1].toFixed(2),
        }, patchesGroup);

        createSvgEl(doc, 'circle', {
          cx: pt[0].toFixed(2),
          cy: pt[1].toFixed(2),
          r: radius.toFixed(2),
          class: 'tj-ov-patch-after',
          fill: toTint,
          'fill-opacity': '0.20',
          stroke: toTint,
          'stroke-width': '1.9',
          'stroke-dasharray': '4.5 3',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        createSvgEl(doc, 'circle', {
          cx: pt[0].toFixed(2),
          cy: pt[1].toFixed(2),
          r: (radius * 0.56).toFixed(2),
          class: 'tj-ov-patch-after',
          fill: toTint,
          'fill-opacity': '0.16',
          stroke: '#d89b32',
          'stroke-opacity': '0.78',
          'stroke-width': '1.1',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        if (patch.label) {
          const fontSize = 3.3;
          const boxW = estimatePillWidth(patch.label, fontSize);
          const boxH = fontSize * 1.72;
          const haloAnchors = [
            { anchorX: pt[0], anchorY: pt[1] + radius + 4.2, nx: 0, ny: 1 },
            { anchorX: pt[0], anchorY: pt[1] - radius - 4.2, nx: 0, ny: -1 },
            { anchorX: pt[0] + radius + 4.2, anchorY: pt[1], nx: 1, ny: 0 },
            { anchorX: pt[0] - radius - 4.2, anchorY: pt[1], nx: -1, ny: 0 },
          ];
          const resolvedLabel = resolveLabelBoxPosition(
            haloAnchors,
            boxW,
            boxH,
            occupiedBoxes,
            { includeZeroOffset: true }
          );
          if (resolvedLabel.distFromAnchor > 7.5) {
            appendLabelLeader(
              doc,
              g,
              resolvedLabel.anchorX,
              resolvedLabel.anchorY,
              resolvedLabel.x,
              resolvedLabel.y,
              boxW,
              boxH,
              toTint
            );
          }
          appendLabelBadge(doc, g, resolvedLabel.x, resolvedLabel.y, patch.label, {
            className: 'tj-ov-halo-label',
            fontSize,
            stroke: toTint,
            color: toTint,
            strokeWidth: 1.0,
          });
          occupiedBoxes.push(makeBox(resolvedLabel.x, resolvedLabel.y, boxW, boxH, 1.4));
        }
        summary.patchCount++;
      }
    }

    // 2. Render battle arrows (transient per event)
    const arrows = Array.isArray(beat.arrows) ? beat.arrows : [];
    for (let i = 0; i < arrows.length; i++) {
      const arrow = arrows[i];
      if (!arrow || !arrow.fromPlace || !arrow.toPlace) continue;

      const fromRes = resolvePlaceCoordSync(arrow.fromPlace, beatPlaces, beatYear, resolvePlaceFn);
      const toRes = resolvePlaceCoordSync(arrow.toPlace, beatPlaces, beatYear, resolvePlaceFn);

      if (!fromRes.coord || !toRes.coord) {
        if (!fromRes.coord) {
          summary.warnings.push(fromRes.warning || `Unresolved arrow origin "${arrow.fromPlace}"`);
          summary.asyncPendingPlaces.push(arrow.fromPlace);
        }
        if (!toRes.coord) {
          summary.warnings.push(toRes.warning || `Unresolved arrow target "${arrow.toPlace}"`);
          summary.asyncPendingPlaces.push(arrow.toPlace);
        }
        continue;
      }

      const fromPt = projectCoordSafe(projector, fromRes.coord);
      const toPt = projectCoordSafe(projector, toRes.coord);
      if (!fromPt || !toPt) {
        summary.warnings.push(`Projection failed for arrow ${arrow.fromPlace} -> ${arrow.toPlace}`);
        continue;
      }

      const bendSign = i % 2 === 0 ? -1 : 1;
      const geom = buildCurvedArrowGeometry(fromPt, toPt, { bendSign });
      if (!geom) continue;

      const tint = arrow.tint || '#b5452f';
      const g = createSvgEl(doc, 'g', {
        class: `tj-ov-arrow is-phase-${initialPhase}`,
        'data-from': arrow.fromPlace,
        'data-to': arrow.toPlace,
        'data-faction': arrow.faction || '',
        'data-from-sx': fromPt[0].toFixed(2),
        'data-from-sy': fromPt[1].toFixed(2),
        'data-to-sx': toPt[0].toFixed(2),
        'data-to-sy': toPt[1].toFixed(2),
      }, arrowsGroup);

      createSvgEl(doc, 'path', {
        d: geom.pathD,
        class: 'tj-ov-arrow-casing',
        fill: 'none',
        stroke: 'rgba(255, 250, 240, 0.90)',
        'stroke-width': '4.6',
        'stroke-linecap': 'round',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      createSvgEl(doc, 'path', {
        d: geom.pathD,
        class: 'tj-ov-arrow-shaft',
        fill: 'none',
        stroke: tint,
        'stroke-width': '2.4',
        'stroke-linecap': 'round',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      createSvgEl(doc, 'polygon', {
        points: geom.headPoints,
        class: 'tj-ov-arrow-head',
        fill: tint,
        stroke: '#fffaf0',
        'stroke-width': '0.95',
        'stroke-linejoin': 'round',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      if (arrow.label) {
        const fontSize = 3.15;
        const boxW = estimatePillWidth(arrow.label, fontSize);
        const boxH = fontSize * 1.72;
        const sampleTs = [0.5, 0.36, 0.64, 0.28, 0.72];
        const arrowAnchors = [];
        for (let si = 0; si < sampleTs.length; si++) {
          const t = sampleTs[si];
          const [ax, ay] = geom.samplePoint(t);
          const [anx, any] = geom.sampleNormal(t);
          arrowAnchors.push({ anchorX: ax, anchorY: ay, nx: anx, ny: any });
        }
        const resolvedLabel = resolveLabelBoxPosition(arrowAnchors, boxW, boxH, occupiedBoxes);
        if (resolvedLabel.distFromAnchor > 7.5) {
          appendLabelLeader(
            doc,
            g,
            resolvedLabel.anchorX,
            resolvedLabel.anchorY,
            resolvedLabel.x,
            resolvedLabel.y,
            boxW,
            boxH,
            tint
          );
        }
        appendLabelBadge(doc, g, resolvedLabel.x, resolvedLabel.y, arrow.label, {
          className: 'tj-ov-arrow-label',
          fontSize,
          stroke: tint,
          color: '#2b2622',
          strokeWidth: 0.9,
        });
        occupiedBoxes.push(makeBox(resolvedLabel.x, resolvedLabel.y, boxW, boxH, 1.4));
      }
      summary.arrowCount++;
    }

    // 3. Render place highlight circles (interactive for hover/click pulse)
    for (let i = 0; i < beatPlaces.length; i++) {
      const place = beatPlaces[i];
      if (!place || !place.name) continue;
      const res = resolvePlaceCoordSync(place.name, beatPlaces, beatYear, resolvePlaceFn);
      if (!res.coord) {
        summary.warnings.push(res.warning || `Unresolved place "${place.name}"`);
        summary.asyncPendingPlaces.push(place.name);
        continue;
      }
      const pt = projectCoordSafe(projector, res.coord);
      if (!pt) {
        summary.warnings.push(`Projection failed for place "${place.name}"`);
        continue;
      }

      const status = place.status || 'auto';
      const g = createSvgEl(doc, 'g', {
        class: `tj-ov-place tj-ov-place-${status}`,
        'data-place': place.name,
        'data-status': status,
        'data-lng': res.coord[0].toFixed(4),
        'data-lat': res.coord[1].toFixed(4),
        'data-sx': pt[0].toFixed(2),
        'data-sy': pt[1].toFixed(2),
        transform: `translate(${pt[0].toFixed(2)}, ${pt[1].toFixed(2)})`,
      }, placesGroup);

      createSvgEl(doc, 'circle', {
        cx: '0',
        cy: '0',
        r: '6.8',
        class: 'tj-ov-place-pulse',
        fill: 'none',
        stroke: '#b5452f',
        'stroke-width': '1.6',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      createSvgEl(doc, 'circle', {
        cx: '0',
        cy: '0',
        r: '4.4',
        class: 'tj-ov-place-ring',
        fill: 'rgba(181, 69, 47, 0.14)',
        stroke: status === 'ambiguous' ? '#c6952b' : '#b5452f',
        'stroke-width': '1.5',
        'stroke-dasharray': status === 'ambiguous' ? '2.5 2' : 'none',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      createSvgEl(doc, 'circle', {
        cx: '0',
        cy: '0',
        r: '1.6',
        class: 'tj-ov-place-dot',
        fill: '#b5452f',
        stroke: '#fffaf0',
        'stroke-width': '0.9',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      const placeLayout = resolvedPlaceLayout.get(i) || {
        relX: 0,
        relY: -6.8,
        pillW: estimatePillWidth(place.name, 3.25),
        pillH: 3.25 * 1.72,
      };
      const [edgeX, edgeY] = computeLeaderTargetOnBoxEdge(
        0,
        0,
        placeLayout.relX,
        placeLayout.relY,
        placeLayout.pillW,
        placeLayout.pillH
      );
      if (Math.hypot(edgeX, edgeY) > 6.5) {
        appendLabelLeader(
          doc,
          g,
          0,
          0,
          placeLayout.relX,
          placeLayout.relY,
          placeLayout.pillW,
          placeLayout.pillH,
          status === 'ambiguous' ? '#c6952b' : '#2b4c5e'
        );
      }

      appendLabelBadge(doc, g, placeLayout.relX, placeLayout.relY, place.name, {
        className: 'tj-ov-place-label',
        fontSize: 3.25,
        stroke: status === 'ambiguous' ? '#c6952b' : '#2b4c5e',
        color: '#26211c',
        strokeWidth: 0.85,
      });

      summary.placeNodesByName.set(place.name, g);
      summary.placeCount++;
    }

    if (overlayRoot) {
      overlayRoot.setAttribute('data-beat-id', beat.id || '');
      overlayRoot.setAttribute('data-year', String(beat.year || ''));
      overlayRoot.setAttribute('data-settled-count', String(summary.settledCount));
      overlayRoot.setAttribute('data-patch-count', String(summary.patchCount));
      overlayRoot.setAttribute('data-prespoiler-count', String(summary.preSpoilerCount));
      overlayRoot.setAttribute('data-arrow-count', String(summary.arrowCount));
      overlayRoot.setAttribute('data-place-count', String(summary.placeCount));
      overlayRoot.setAttribute('data-warning-count', String(summary.warnings.length));
      overlayRoot.setAttribute('data-flip-phase', initialPhase);
      if (summary.warnings.length > 0) {
        overlayRoot.setAttribute('data-warnings', summary.warnings.join(' | '));
      } else {
        overlayRoot.removeAttribute('data-warnings');
      }
    }

    return summary;
  }

  /* --------------------------------------------------------------------------
     Browser Runtime Controller
     -------------------------------------------------------------------------- */

  const state = {
    mounted: false,
    overlayRoot: null,
    baseTerritoryGroup: null,
    cutoutClipPathEl: null,
    defsGroup: null,
    patchesGroup: null,
    arrowsGroup: null,
    placesGroup: null,
    hudEl: null,
    hudSummaryEl: null,
    hudPhaseEl: null,
    btnReplay: null,
    btnCompare: null,
    volumeBeats: [],
    currentBeat: null,
    currentYear: null,
    activeCutoutD: '',
    flipPhase: 'after',
    flipTimer: null,
    flashTimer: null,
    flashCount: 0,
    flashingPatchId: null,
    placeNodesByName: new Map(),
    hoveredPlace: null,
    selectedPlace: null,
    lastSummary: null,
    asyncResolvedCoords: new Map(),
    warnings: [],
    observersBound: false,
  };

  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById('tj-overlay-styles')) return;
    const style = document.createElement('style');
    style.id = 'tj-overlay-styles';
    style.textContent = [
      '#tongjian-base-territory { pointer-events: none; }',
      '#tongjian-base-territory .tj-base-settled,',
      '#tongjian-base-territory .tj-base-prespoiler { stroke-opacity: 0.25; }',
      '#tongjian-base-territory .tj-base-active {',
      '  transition: fill 0.68s cubic-bezier(0.22, 1, 0.36, 1), stroke 0.68s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#tongjian-overlay { pointer-events: none; }',
      '#tongjian-overlay .tj-ov-place { pointer-events: auto; cursor: pointer; }',
      /* Transient event highlight transitions */
      '#tongjian-overlay .tj-ov-patch-after,',
      '#tongjian-overlay .tj-ov-patch-border,',
      '#tongjian-overlay .tj-ov-patch-label,',
      '#tongjian-overlay .tj-ov-halo-label,',
      '#tongjian-overlay .tj-ov-label-leader,',
      '#tongjian-overlay .tj-ov-arrow {',
      '  transition: opacity 0.68s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#tongjian-overlay .tj-ov-patch.is-phase-before .tj-ov-patch-after,',
      '#tongjian-overlay .tj-ov-patch.is-phase-before .tj-ov-patch-border,',
      '#tongjian-overlay .tj-ov-patch.is-phase-before .tj-ov-patch-label,',
      '#tongjian-overlay .tj-ov-patch.is-phase-before .tj-ov-halo-label,',
      '#tongjian-overlay .tj-ov-patch.is-phase-before .tj-ov-label-leader {',
      '  opacity: 0;',
      '}',
      '#tongjian-overlay .tj-ov-patch.is-phase-after .tj-ov-patch-after,',
      '#tongjian-overlay .tj-ov-patch.is-phase-after .tj-ov-patch-border,',
      '#tongjian-overlay .tj-ov-patch.is-phase-after .tj-ov-patch-label,',
      '#tongjian-overlay .tj-ov-patch.is-phase-after .tj-ov-halo-label,',
      '#tongjian-overlay .tj-ov-patch.is-phase-after .tj-ov-label-leader {',
      '  opacity: 1;',
      '}',
      '#tongjian-overlay .tj-ov-arrow.is-phase-before {',
      '  opacity: 0.22;',
      '}',
      '#tongjian-overlay .tj-ov-arrow.is-phase-after {',
      '  opacity: 1;',
      '}',
      /* Place hover & select pulse */
      '#tongjian-overlay .tj-ov-place-pulse { opacity: 0; transform-box: fill-box; transform-origin: center; }',
      '#tongjian-overlay .tj-ov-place.is-hovered .tj-ov-place-pulse,',
      '#tongjian-overlay .tj-ov-place.is-selected .tj-ov-place-pulse {',
      '  opacity: 0.9;',
      '  animation: tjOvPulse 1.35s ease-out infinite;',
      '}',
      '#tongjian-overlay .tj-ov-place.is-hovered .tj-ov-place-ring,',
      '#tongjian-overlay .tj-ov-place.is-selected .tj-ov-place-ring {',
      '  fill: rgba(181, 69, 47, 0.30);',
      '  stroke: #b5452f;',
      '  stroke-width: 2.3;',
      '}',
      '#tongjian-overlay .tj-ov-place.is-selected .tj-ov-place-label rect {',
      '  fill: #b5452f;',
      '  stroke: #fffaf0;',
      '}',
      '#tongjian-overlay .tj-ov-place.is-selected .tj-ov-place-label text {',
      '  fill: #fffaf3;',
      '}',
      '#tongjian-overlay .tj-ov-place.is-hovered .tj-ov-place-label rect {',
      '  stroke: #b5452f;',
      '  stroke-width: 1.5;',
      '}',
      '@keyframes tjOvPulse {',
      '  0% { transform: scale(0.85); opacity: 0.92; }',
      '  100% { transform: scale(2.15); opacity: 0; }',
      '}',
      /* Patch highlight pulse-flash when clicking 【疆域变动】 tag */
      '#tongjian-overlay .tj-ov-patch.is-flashing .tj-ov-patch-after {',
      '  animation: tjPatchFillFlash 0.55s ease-in-out 3;',
      '}',
      '#tongjian-overlay .tj-ov-patch.is-flashing .tj-ov-patch-border {',
      '  stroke: #ff3b1f;',
      '  stroke-width: 3.8;',
      '  animation: tjPatchBorderFlash 0.55s ease-in-out 3;',
      '}',
      '#tongjian-overlay .tj-ov-patch-halo.is-flashing .tj-ov-patch-after {',
      '  stroke: #ff3b1f;',
      '  stroke-width: 3.4;',
      '  animation: tjPatchFillFlash 0.55s ease-in-out 3;',
      '}',
      '@keyframes tjPatchFillFlash {',
      '  0%, 100% { opacity: 1; }',
      '  50% { opacity: 0.35; }',
      '}',
      '@keyframes tjPatchBorderFlash {',
      '  0%, 100% { stroke: #d89b32; stroke-width: 2.3; }',
      '  50% { stroke: #ff3b1f; stroke-width: 4.5; }',
      '}',
      /* Conquest Replay / Compare Floating HUD */
      '#tj-conquest-hud {',
      '  position: fixed;',
      '  top: 108px;',
      '  left: 16px;',
      '  z-index: 44;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 8px;',
      '  padding: 6px 10px;',
      '  background: rgba(247, 243, 234, 0.94);',
      '  backdrop-filter: blur(8px);',
      '  -webkit-backdrop-filter: blur(8px);',
      '  border: 1px solid rgba(43, 38, 34, 0.16);',
      '  border-radius: 10px;',
      '  box-shadow: 0 8px 22px rgba(43, 38, 34, 0.14);',
      '  font-family: var(--sans-stack, "Noto Sans SC", "Microsoft YaHei", sans-serif);',
      '  font-size: 12px;',
      '  color: var(--text-main, #2b2622);',
      '}',
      '#tj-conquest-hud.is-hidden { display: none; }',
      '.tj-hud-summary { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; }',
      '.tj-hud-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; border: 1px solid rgba(255,255,255,0.8); }',
      '.tj-hud-phase {',
      '  padding: 1px 6px;',
      '  font-size: 11px;',
      '  font-weight: 600;',
      '  border-radius: 999px;',
      '  background: rgba(181, 69, 47, 0.12);',
      '  color: #b5452f;',
      '}',
      '.tj-hud-phase.is-before {',
      '  background: rgba(43, 114, 112, 0.14);',
      '  color: #2b5f5d;',
      '}',
      '.tj-hud-btn {',
      '  height: 25px;',
      '  padding: 0 8px;',
      '  font-size: 11.5px;',
      '  font-weight: 600;',
      '  color: #2b2622;',
      '  background: #fffdf8;',
      '  border: 1px solid rgba(43, 38, 34, 0.18);',
      '  border-radius: 6px;',
      '  cursor: pointer;',
      '  transition: all 0.12s ease;',
      '}',
      '.tj-hud-btn:hover {',
      '  border-color: #b5452f;',
      '  color: #b5452f;',
      '  background: #fff5ee;',
      '}',
      '.tj-hud-btn.is-active {',
      '  background: #b5452f;',
      '  border-color: #b5452f;',
      '  color: #fffaf3;',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  #tongjian-base-territory .tj-base-active,',
      '  #tongjian-overlay .tj-ov-patch-after,',
      '  #tongjian-overlay .tj-ov-patch-border,',
      '  #tongjian-overlay .tj-ov-patch-label,',
      '  #tongjian-overlay .tj-ov-halo-label,',
      '  #tongjian-overlay .tj-ov-label-leader,',
      '  #tongjian-overlay .tj-ov-arrow { transition: none; }',
      '  #tongjian-overlay .tj-ov-place.is-hovered .tj-ov-place-pulse,',
      '  #tongjian-overlay .tj-ov-place.is-selected .tj-ov-place-pulse {',
      '    animation: none;',
      '    opacity: 0.75;',
      '  }',
      '  #tongjian-overlay .tj-ov-patch.is-flashing .tj-ov-patch-after,',
      '  #tongjian-overlay .tj-ov-patch.is-flashing .tj-ov-patch-border {',
      '    animation: none;',
      '  }',
      '}',
    ].join('\n');
    document.head.appendChild(style);
  }

  function getAtlasApp() {
    return typeof window !== 'undefined' && window.atlasApp && !window.atlasApp.__guardBlocked
      ? window.atlasApp
      : null;
  }

  function prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  /**
   * Apply even-odd clipPath cutout directly onto leaf `.polity-shape` paths inside #grp-polities
   * so mix-blend-mode: multiply with #grp-terrain remains 100% intact (no group isolation!).
   */
  function applyPolityCutoutClip(cutoutD) {
    state.activeCutoutD = cutoutD || '';
    if (typeof document === 'undefined') return;

    if (state.cutoutClipPathEl) {
      state.cutoutClipPathEl.setAttribute('d', state.activeCutoutD);
    }

    const grpPolities = document.getElementById('grp-polities');
    if (!grpPolities) return;

    const shapes = grpPolities.querySelectorAll('.polity-shape');
    for (let i = 0; i < shapes.length; i++) {
      if (state.activeCutoutD) {
        shapes[i].setAttribute('clip-path', 'url(#tj-polity-cutout-clip)');
      } else {
        shapes[i].removeAttribute('clip-path');
      }
    }
  }

  /**
   * Sync bottom-left #map-key phase header so it shows the Tongjian event-driven state
   * instead of upstream's coarse multi-year phase range like "(前316—前307)".
   */
  function syncMapKeyEventHeader() {
    if (typeof document === 'undefined') return;
    const mapKey = document.getElementById('map-key');
    if (!mapKey) return;

    const badge = mapKey.querySelector('.key-phase-badge');
    const dots = mapKey.querySelector('.key-phase-dots');
    const heading = mapKey.querySelector('.key-heading');
    const caption = mapKey.querySelector('.key-phase-caption');
    const sub = mapKey.querySelector('.key-phase-sub') || mapKey.querySelector('.key-era-overview');

    if (dots) dots.style.display = 'none';

    if (state.currentBeat) {
      const b = state.currentBeat;
      const badgeText = `通鉴事件底图 · ${formatYearShort(b.year)}（${b.eraLabel}）`;
      const capText = `当前事件：${b.title}`;
      if (badge && badge.textContent !== badgeText) badge.textContent = badgeText;
      if (heading && heading.textContent !== capText) heading.textContent = capText;
      if (caption && caption.textContent !== capText) caption.textContent = capText;
      if (sub && sub.textContent !== capText) sub.textContent = capText;
      mapKey.setAttribute('data-tj-event-key', b.id);
    } else if (Number.isInteger(state.currentYear)) {
      const badgeText = `通鉴事件底图 · ${formatYearShort(state.currentYear)}`;
      const capText = '底图随已发生事件保持累积格局';
      if (badge && badge.textContent !== badgeText) badge.textContent = badgeText;
      if (heading && heading.textContent !== capText) heading.textContent = capText;
      if (caption && caption.textContent !== capText) caption.textContent = capText;
      if (sub && sub.textContent !== capText) sub.textContent = capText;
      mapKey.setAttribute('data-tj-event-key', `year_${state.currentYear}`);
    }
  }

  function bindUpstreamSyncObservers() {
    if (state.observersBound || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    state.observersBound = true;

    // Re-apply leaf cutout clipPath whenever upstream re-renders #grp-polities on snapshot change
    const grpPolities = document.getElementById('grp-polities');
    if (grpPolities) {
      const polObs = new MutationObserver(() => {
        if (state.activeCutoutD) applyPolityCutoutClip(state.activeCutoutD);
      });
      polObs.observe(grpPolities, { childList: true, subtree: true });
    }

    // Re-sync #map-key header whenever upstream _renderLegendBox rebuilds #map-key
    const mapKey = document.getElementById('map-key');
    if (mapKey) {
      let syncing = false;
      const keyObs = new MutationObserver(() => {
        if (syncing) return;
        syncing = true;
        try {
          syncMapKeyEventHeader();
        } finally {
          syncing = false;
        }
      });
      keyObs.observe(mapKey, { childList: true, subtree: true });
    }
  }

  function ensureConquestHudDom() {
    if (typeof document === 'undefined') return false;
    if (state.hudEl && document.body.contains(state.hudEl)) return true;

    const hud = document.createElement('div');
    hud.id = 'tj-conquest-hud';
    hud.className = 'is-hidden';
    hud.setAttribute('role', 'region');
    hud.setAttribute('aria-label', '疆域易手演进控制');

    const summarySpan = document.createElement('span');
    summarySpan.id = 'tj-hud-summary';
    summarySpan.className = 'tj-hud-summary';

    const phaseSpan = document.createElement('span');
    phaseSpan.id = 'tj-hud-phase';
    phaseSpan.className = 'tj-hud-phase';

    const btnReplay = document.createElement('button');
    btnReplay.id = 'tj-btn-replay-flip';
    btnReplay.className = 'tj-hud-btn';
    btnReplay.type = 'button';
    btnReplay.textContent = '↺ 重播易手';
    btnReplay.title = '重播原属国向占领国翻色演进动画';

    const btnCompare = document.createElement('button');
    btnCompare.id = 'tj-btn-compare-before';
    btnCompare.className = 'tj-hud-btn';
    btnCompare.type = 'button';
    btnCompare.textContent = '对照变动前';
    btnCompare.setAttribute('aria-pressed', 'false');
    btnCompare.title = '切换查看本事件发生前的原属国疆域';

    btnReplay.addEventListener('click', () => replayFlip());
    btnCompare.addEventListener('click', () => {
      setFlipPhase(state.flipPhase === 'before' ? 'after' : 'before');
    });

    hud.appendChild(summarySpan);
    hud.appendChild(phaseSpan);
    hud.appendChild(btnReplay);
    hud.appendChild(btnCompare);
    document.body.appendChild(hud);

    state.hudEl = hud;
    state.hudSummaryEl = summarySpan;
    state.hudPhaseEl = phaseSpan;
    state.btnReplay = btnReplay;
    state.btnCompare = btnCompare;
    return true;
  }

  function updateConquestHud(beat) {
    if (!ensureConquestHudDom()) return;
    const patches = beat && Array.isArray(beat.territoryPatches) ? beat.territoryPatches : [];
    if (!patches.length) {
      state.hudEl.classList.add('is-hidden');
      return;
    }

    state.hudEl.classList.remove('is-hidden');
    const fromSet = Array.from(new Set(patches.map((p) => p.fromFaction).filter(Boolean)));
    const toSet = Array.from(new Set(patches.map((p) => p.toFaction).filter(Boolean)));
    const fromTint = getFactionTint(fromSet[0]);
    const toTint = patches[0].tint || getFactionTint(toSet[0]);

    while (state.hudSummaryEl.firstChild) state.hudSummaryEl.removeChild(state.hudSummaryEl.firstChild);
    const dFrom = document.createElement('span');
    dFrom.className = 'tj-hud-dot';
    dFrom.style.background = fromTint;
    const txt = document.createElement('span');
    txt.textContent = `${fromSet.join('·')} → ${toSet.join('·')}`;
    const dTo = document.createElement('span');
    dTo.className = 'tj-hud-dot';
    dTo.style.background = toTint;
    state.hudSummaryEl.appendChild(dFrom);
    state.hudSummaryEl.appendChild(txt);
    state.hudSummaryEl.appendChild(dTo);

    syncHudPhaseUi();
  }

  function syncHudPhaseUi() {
    if (!state.hudPhaseEl || !state.btnCompare) return;
    const isBefore = state.flipPhase === 'before';
    state.hudPhaseEl.textContent = isBefore ? '变动前（原属）' : '变动后（新并）';
    state.hudPhaseEl.classList.toggle('is-before', isBefore);
    state.btnCompare.textContent = isBefore ? '切回变动后' : '对照变动前';
    state.btnCompare.classList.toggle('is-active', isBefore);
    state.btnCompare.setAttribute('aria-pressed', String(isBefore));
  }

  function setFlipPhase(phase) {
    if (state.flipTimer) {
      window.clearTimeout(state.flipTimer);
      state.flipTimer = null;
    }
    state.flipPhase = phase === 'before' ? 'before' : 'after';

    // Flip native base-map active polygons smoothly between fromTint and toTint
    if (state.baseTerritoryGroup) {
      const baseActives = state.baseTerritoryGroup.querySelectorAll('.tj-base-active');
      for (let i = 0; i < baseActives.length; i++) {
        const el = baseActives[i];
        const nextTint =
          state.flipPhase === 'before'
            ? el.getAttribute('data-from-tint')
            : el.getAttribute('data-to-tint');
        if (nextTint) {
          el.setAttribute('fill', nextTint);
          el.setAttribute('stroke', nextTint);
        }
        el.classList.toggle('is-phase-before', state.flipPhase === 'before');
        el.classList.toggle('is-phase-after', state.flipPhase === 'after');
      }
    }

    // Show/hide transient highlight cue & arrows
    if (state.patchesGroup) {
      const patches = state.patchesGroup.querySelectorAll('.tj-ov-patch');
      for (let i = 0; i < patches.length; i++) {
        patches[i].classList.toggle('is-phase-before', state.flipPhase === 'before');
        patches[i].classList.toggle('is-phase-after', state.flipPhase === 'after');
      }
    }
    if (state.arrowsGroup) {
      const arrows = state.arrowsGroup.querySelectorAll('.tj-ov-arrow');
      for (let i = 0; i < arrows.length; i++) {
        arrows[i].classList.toggle('is-phase-before', state.flipPhase === 'before');
        arrows[i].classList.toggle('is-phase-after', state.flipPhase === 'after');
      }
    }
    if (state.overlayRoot) {
      state.overlayRoot.setAttribute('data-flip-phase', state.flipPhase);
    }
    syncHudPhaseUi();
  }

  function animateArrowSweep() {
    if (!state.arrowsGroup || prefersReducedMotion()) return;
    const paths = state.arrowsGroup.querySelectorAll('.tj-ov-arrow-shaft, .tj-ov-arrow-casing');
    for (let i = 0; i < paths.length; i++) {
      const p = paths[i];
      if (typeof p.getTotalLength !== 'function') continue;
      const len = p.getTotalLength();
      if (!Number.isFinite(len) || len <= 0) continue;
      p.style.transition = 'none';
      p.style.strokeDasharray = `${len.toFixed(1)}`;
      p.style.strokeDashoffset = `${len.toFixed(1)}`;
      void p.getBoundingClientRect();
      p.style.transition = 'stroke-dashoffset 0.58s cubic-bezier(0.22, 1, 0.36, 1)';
      p.style.strokeDashoffset = '0';
    }
  }

  function replayFlip() {
    if (!state.currentBeat) return;
    if (prefersReducedMotion()) {
      setFlipPhase('after');
      return;
    }
    setFlipPhase('before');
    animateArrowSweep();
    state.flipTimer = window.setTimeout(() => {
      state.flipTimer = null;
      setFlipPhase('after');
    }, 480);
  }

  function ensureOverlaySvgDom() {
    if (typeof document === 'undefined') return false;

    const svg = document.getElementById('atlas-svg');
    const cameraRig = document.getElementById('camera-rig');
    const host = cameraRig || svg;
    if (!host) return false;

    // 1. Ensure <clipPath id="tj-polity-cutout-clip"> exists in #atlas-svg > defs
    if (svg && !state.cutoutClipPathEl) {
      let svgDefs = svg.querySelector('defs');
      if (!svgDefs) {
        svgDefs = createSvgEl(document, 'defs', {}, null);
        svg.insertBefore(svgDefs, svg.firstChild);
      }
      let clip = document.getElementById('tj-polity-cutout-clip');
      if (!clip) {
        clip = createSvgEl(document, 'clipPath', {
          id: 'tj-polity-cutout-clip',
          clipPathUnits: 'userSpaceOnUse',
        }, svgDefs);
        state.cutoutClipPathEl = createSvgEl(document, 'path', {
          id: 'tj-polity-cutout-path',
          'clip-rule': 'evenodd',
          d: '',
        }, clip);
      } else {
        state.cutoutClipPathEl = clip.querySelector('#tj-polity-cutout-path') || clip.firstChild;
      }
    }

    // 2. Ensure <g id="tongjian-base-territory"> is mounted RIGHT AFTER #grp-polities (below rivers/cities!)
    let baseGrp = document.getElementById('tongjian-base-territory');
    if (!baseGrp) {
      baseGrp = createSvgEl(document, 'g', {
        id: 'tongjian-base-territory',
        'aria-label': '通鉴事件驱动底图疆域层',
      }, null);
      const grpPolities = document.getElementById('grp-polities');
      if (grpPolities && grpPolities.parentNode === host) {
        host.insertBefore(baseGrp, grpPolities.nextSibling);
      } else {
        host.insertBefore(baseGrp, host.firstChild);
      }
    }
    state.baseTerritoryGroup = baseGrp;

    // 3. Ensure <g id="tongjian-overlay"> exists at top of #camera-rig
    const existing = document.getElementById('tongjian-overlay');
    if (existing) {
      state.overlayRoot = existing;
      state.defsGroup = existing.querySelector('#tj-overlay-defs');
      state.patchesGroup = existing.querySelector('#tj-overlay-patches');
      state.arrowsGroup = existing.querySelector('#tj-overlay-arrows');
      state.placesGroup = existing.querySelector('#tj-overlay-places');
      bindUpstreamSyncObservers();
      return Boolean(state.defsGroup && state.patchesGroup && state.arrowsGroup && state.placesGroup);
    }

    const root = createSvgEl(document, 'g', {
      id: 'tongjian-overlay',
      'aria-label': '资治通鉴动态态势图层',
    }, host);

    state.overlayRoot = root;
    state.defsGroup = createSvgEl(document, 'defs', { id: 'tj-overlay-defs' }, root);
    state.patchesGroup = createSvgEl(document, 'g', { id: 'tj-overlay-patches', class: 'tj-layer-patches' }, root);
    state.arrowsGroup = createSvgEl(document, 'g', { id: 'tj-overlay-arrows', class: 'tj-layer-arrows' }, root);
    state.placesGroup = createSvgEl(document, 'g', { id: 'tj-overlay-places', class: 'tj-layer-places' }, root);

    state.placesGroup.addEventListener('click', (e) => {
      const placeEl = e.target && e.target.closest && e.target.closest('.tj-ov-place');
      if (!placeEl) return;
      e.stopPropagation();
      const pName = placeEl.getAttribute('data-place');
      if (!pName) return;
      setSelectedPlace(pName);
      if (typeof CustomEvent === 'function') {
        window.dispatchEvent(
          new CustomEvent('tongjian:map-place-click', {
            detail: { placeName: pName, beatId: state.currentBeat ? state.currentBeat.id : null },
          })
        );
      }
    });

    bindUpstreamSyncObservers();
    return true;
  }

  function syncPlaceHighlightClasses() {
    for (const [name, node] of state.placeNodesByName.entries()) {
      node.classList.toggle('is-hovered', Boolean(state.hoveredPlace && name === state.hoveredPlace));
      node.classList.toggle('is-selected', Boolean(state.selectedPlace && name === state.selectedPlace));
    }
    if (state.overlayRoot) {
      state.overlayRoot.setAttribute('data-hovered-place', state.hoveredPlace || '');
      state.overlayRoot.setAttribute('data-selected-place', state.selectedPlace || '');
    }
  }

  function flashPatch(patchId) {
    if (!patchId || !state.patchesGroup) return false;
    const patches = state.patchesGroup.querySelectorAll('.tj-ov-patch');
    let targetEl = null;
    for (let i = 0; i < patches.length; i++) {
      patches[i].classList.remove('is-flashing');
      if (patches[i].getAttribute('data-patch-id') === patchId) {
        targetEl = patches[i];
      }
    }
    if (!targetEl) return false;

    if (state.flipPhase === 'before') {
      setFlipPhase('after');
    }

    if (state.flashTimer) {
      window.clearTimeout(state.flashTimer);
      state.flashTimer = null;
    }

    void targetEl.getBoundingClientRect();
    targetEl.classList.add('is-flashing');
    state.flashCount++;
    state.flashingPatchId = patchId;

    if (state.overlayRoot) {
      state.overlayRoot.setAttribute('data-flashing-patch', patchId);
      state.overlayRoot.setAttribute('data-patch-flash-count', String(state.flashCount));
    }

    state.flashTimer = window.setTimeout(() => {
      targetEl.classList.remove('is-flashing');
      state.flashingPatchId = null;
      state.flashTimer = null;
    }, 1700);
    return true;
  }

  /**
   * Render a non-beat year: event-driven base map updates cleanly with ZERO leftover highlight blocks!
   */
  function renderYearState(year) {
    if (!Number.isInteger(year) || !ensureOverlaySvgDom()) return null;
    const app = getAtlasApp();
    if (!app || !app.projector) return null;

    state.currentBeat = null;
    state.currentYear = year;
    if (state.flipTimer) {
      window.clearTimeout(state.flipTimer);
      state.flipTimer = null;
    }

    clearGroup(state.baseTerritoryGroup);
    clearGroup(state.patchesGroup);
    clearGroup(state.arrowsGroup);
    clearGroup(state.placesGroup);
    state.placeNodesByName.clear();
    if (state.hudEl) state.hudEl.classList.add('is-hidden');

    const cutoutPaths = [];

    const settledList = computeSettledPatches(year, null, state.volumeBeats);
    let settledCount = 0;
    for (let i = 0; i < settledList.length; i++) {
      const item = settledList[i];
      const geom = buildPolygonGeometry(app.projector, item.polygon);
      if (!geom) continue;
      cutoutPaths.push(geom.pathD);
      createSvgEl(document, 'path', {
        d: geom.pathD,
        class: 'polity-shape rival tj-base-settled',
        'data-settled-id': item.id,
        'data-source-patch-id': item.sourcePatchId,
        'data-faction': item.faction,
        'data-conquered-year': String(item.conqueredYear),
        fill: item.tint,
        stroke: item.tint,
      }, state.baseTerritoryGroup);
      settledCount++;
    }

    const preMasks = computePreConquestMasks(null, state.volumeBeats, SPOILER_WINDOW_YEARS, year);
    let preCount = 0;
    for (let i = 0; i < preMasks.length; i++) {
      const mask = preMasks[i];
      const geom = buildPolygonGeometry(app.projector, mask.polygon);
      if (!geom) continue;
      cutoutPaths.push(geom.pathD);
      createSvgEl(document, 'path', {
        d: geom.pathD,
        class: 'polity-shape rival tj-base-prespoiler',
        'data-prespoiler-id': mask.id,
        'data-source-patch-id': mask.sourcePatchId,
        'data-faction': mask.faction,
        'data-future-year': String(mask.futureYear),
        fill: mask.tint,
        stroke: mask.tint,
      }, state.baseTerritoryGroup);
      preCount++;
    }

    applyPolityCutoutClip(buildPolityCutoutPath(cutoutPaths));
    syncMapKeyEventHeader();

    if (state.overlayRoot) {
      state.overlayRoot.setAttribute('data-beat-id', '');
      state.overlayRoot.setAttribute('data-year', String(year));
      state.overlayRoot.setAttribute('data-settled-count', String(settledCount));
      state.overlayRoot.setAttribute('data-patch-count', '0');
      state.overlayRoot.setAttribute('data-prespoiler-count', String(preCount));
      state.overlayRoot.setAttribute('data-arrow-count', '0');
      state.overlayRoot.setAttribute('data-place-count', '0');
    }
    return { year, settledCount, preSpoilerCount: preCount };
  }

  function setHoveredPlace(placeName, active) {
    state.hoveredPlace = active && placeName ? String(placeName) : null;
    syncPlaceHighlightClasses();
  }

  function setSelectedPlace(placeName) {
    state.selectedPlace = placeName ? String(placeName) : null;
    syncPlaceHighlightClasses();
  }

  function setVolumeBeats(beats) {
    if (!Array.isArray(beats)) return;
    state.volumeBeats = beats;
    if (state.currentBeat) {
      renderBeat(state.currentBeat, { animate: false });
    }
  }

  function resolveViaAtlasSync(placeName, year) {
    const cacheKey = `${placeName}@${year}`;
    if (state.asyncResolvedCoords.has(cacheKey)) {
      return { coord: state.asyncResolvedCoords.get(cacheKey) };
    }
    const app = getAtlasApp();
    if (app && typeof app.resolvePlace === 'function') {
      return app.resolvePlace(placeName, year);
    }
    return null;
  }

  function renderBeat(beat, options = {}) {
    const animate = options.animate !== undefined ? Boolean(options.animate) : true;
    state.currentBeat = beat || null;
    state.currentYear = beat && Number.isInteger(beat.year) ? beat.year : null;
    state.hoveredPlace = null;
    state.selectedPlace = null;

    if (state.flipTimer) {
      window.clearTimeout(state.flipTimer);
      state.flipTimer = null;
    }

    if (!ensureOverlaySvgDom()) return null;

    const app = getAtlasApp();
    if (!app || !app.projector) {
      let tries = 0;
      const timer = window.setInterval(() => {
        tries++;
        const ready = getAtlasApp();
        if (ready && ready.projector) {
          window.clearInterval(timer);
          if (state.currentBeat === beat) renderBeat(beat, options);
        } else if (tries >= 50) {
          window.clearInterval(timer);
        }
      }, 40);
      return null;
    }

    const shouldAnimateFlip =
      animate &&
      !prefersReducedMotion() &&
      beat &&
      Array.isArray(beat.territoryPatches) &&
      beat.territoryPatches.length > 0;

    const initialPhase = shouldAnimateFlip ? 'before' : 'after';

    const summary = renderBeatIntoGroups(beat, {
      doc: document,
      overlayRoot: state.overlayRoot,
      baseTerritoryGroup: state.baseTerritoryGroup,
      defsGroup: state.defsGroup,
      patchesGroup: state.patchesGroup,
      arrowsGroup: state.arrowsGroup,
      placesGroup: state.placesGroup,
      projector: app.projector,
      resolvePlaceFn: resolveViaAtlasSync,
      volumeBeats: state.volumeBeats,
      initialPhase,
    });

    applyPolityCutoutClip(buildPolityCutoutPath(summary.cutoutPaths));
    syncMapKeyEventHeader();

    state.placeNodesByName = summary.placeNodesByName;
    state.warnings = summary.warnings;
    state.lastSummary = summary;
    state.flipPhase = initialPhase;
    syncPlaceHighlightClasses();
    updateConquestHud(beat);

    if (shouldAnimateFlip) {
      animateArrowSweep();
      state.flipTimer = window.setTimeout(() => {
        state.flipTimer = null;
        setFlipPhase('after');
      }, 480);
    }

    if (
      summary.asyncPendingPlaces.length > 0 &&
      typeof window !== 'undefined' &&
      window.atlasAPI &&
      typeof window.atlasAPI.resolvePlace === 'function'
    ) {
      const uniquePending = Array.from(new Set(summary.asyncPendingPlaces));
      const pendingBeatId = beat && beat.id;
      Promise.all(
        uniquePending.map((name) =>
          Promise.resolve(window.atlasAPI.resolvePlace(name, beat.year))
            .then((hit) => {
              if (hit && Number.isFinite(hit.lng) && Number.isFinite(hit.lat)) {
                state.asyncResolvedCoords.set(`${name}@${beat.year}`, [hit.lng, hit.lat]);
                return true;
              }
              return false;
            })
            .catch(() => false)
        )
      ).then((results) => {
        if (results.some(Boolean) && state.currentBeat && state.currentBeat.id === pendingBeatId) {
          renderBeat(state.currentBeat, { animate: false });
        }
      });
    }

    return summary;
  }

  function clear() {
    if (state.flipTimer) {
      window.clearTimeout(state.flipTimer);
      state.flipTimer = null;
    }
    state.currentBeat = null;
    state.hoveredPlace = null;
    state.selectedPlace = null;
    state.placeNodesByName.clear();
    state.warnings = [];
    clearGroup(state.baseTerritoryGroup);
    clearGroup(state.patchesGroup);
    clearGroup(state.arrowsGroup);
    clearGroup(state.placesGroup);
    applyPolityCutoutClip('');
    if (state.hudEl) state.hudEl.classList.add('is-hidden');
    if (state.overlayRoot) {
      state.overlayRoot.setAttribute('data-beat-id', '');
      state.overlayRoot.setAttribute('data-settled-count', '0');
      state.overlayRoot.setAttribute('data-patch-count', '0');
      state.overlayRoot.setAttribute('data-prespoiler-count', '0');
      state.overlayRoot.setAttribute('data-arrow-count', '0');
      state.overlayRoot.setAttribute('data-place-count', '0');
    }
  }

  function mount() {
    if (state.mounted || typeof document === 'undefined') return;
    if (typeof window !== 'undefined' && window.__ATLAS_GUARD_BLOCKED) return;

    state.mounted = true;
    injectStyles();
    ensureOverlaySvgDom();
    ensureConquestHudDom();

    if (typeof fetch === 'function') {
      fetch(DEFAULT_DEMO_URL, { cache: 'no-cache' })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          const beats = Array.isArray(data) ? data : data && Array.isArray(data.beats) ? data.beats : [];
          if (beats.length && state.volumeBeats.length === 0) setVolumeBeats(beats);
        })
        .catch(() => {});
    }

    window.addEventListener('tongjian:beat-change', (ev) => {
      const detail = ev && ev.detail;
      if (!detail) return;
      if (Array.isArray(detail.beats) && detail.beats.length) {
        state.volumeBeats = detail.beats;
      }
      if (detail.beat) renderBeat(detail.beat, { animate: true });
    });

    window.addEventListener('tongjian:place-hover', (ev) => {
      const d = ev && ev.detail;
      if (!d) return;
      const name = d.placeName || (d.place && d.place.name);
      if (d.source === 'click') {
        setSelectedPlace(name);
      } else {
        setHoveredPlace(name, Boolean(d.active));
      }
    });

    window.addEventListener('tongjian:place-select', (ev) => {
      const d = ev && ev.detail;
      if (!d) return;
      const name = d.placeName || (d.place && d.place.name);
      setSelectedPlace(name);
    });

    window.addEventListener('tongjian:patch-select', (ev) => {
      const d = ev && ev.detail;
      if (!d || !d.patchId) return;
      flashPatch(d.patchId);
    });

    window.addEventListener('tongjian:year-change', (ev) => {
      const d = ev && ev.detail;
      if (!d || !Number.isInteger(d.year)) return;
      if (Array.isArray(d.beats) && d.beats.length) {
        state.volumeBeats = d.beats;
      }
      if (!d.matchedBeat) {
        renderYearState(d.year);
      }
    });

    if (window.TongjianReader && typeof window.TongjianReader.getState === 'function') {
      const rs = window.TongjianReader.getState();
      if (rs && rs.currentBeat) {
        renderBeat(rs.currentBeat, { animate: true });
      }
    }
  }

  return {
    // Pure helpers (unit-testable in Node)
    FACTION_TINTS,
    getFactionTint,
    projectCoordSafe,
    kmToSvgRadius,
    buildPolygonGeometry,
    buildCurvedArrowGeometry,
    resolvePlaceCoordSync,
    computeSettledPatches,
    computePreConquestMasks,
    buildPolityCutoutPath,
    estimatePillWidth,
    makeBox,
    boxesOverlap,
    boxOverlapArea,
    resolveLabelBoxPosition,
    nudgeAwayFromPoints,
    renderBeatIntoGroups,

    // Runtime API
    mount,
    renderBeat,
    renderYearState,
    clear,
    setVolumeBeats,
    setFlipPhase,
    replayFlip,
    flashPatch,
    setHoveredPlace,
    setSelectedPlace,
    getState: () => ({
      mounted: state.mounted,
      beatId: state.currentBeat ? state.currentBeat.id : null,
      flipPhase: state.flipPhase,
      settledCount: state.lastSummary ? state.lastSummary.settledCount : 0,
      patchCount: state.lastSummary ? state.lastSummary.patchCount : 0,
      preSpoilerCount: state.lastSummary ? state.lastSummary.preSpoilerCount : 0,
      arrowCount: state.lastSummary ? state.lastSummary.arrowCount : 0,
      placeCount: state.lastSummary ? state.lastSummary.placeCount : 0,
      flashingPatchId: state.flashingPatchId,
      hoveredPlace: state.hoveredPlace,
      selectedPlace: state.selectedPlace,
      warnings: state.warnings.slice(),
    }),
  };
});
