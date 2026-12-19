/**
 * Tongjian Atlas Studio — SVG Dynamic Tactical Overlay Layer (PR-03)
 * Mounts an independent <g id="tongjian-overlay"> inside #camera-rig in #atlas-svg
 * using jiangshan-map's exact MercatorProjector coordinate space for zero-drift zoom/pan.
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

  /* --------------------------------------------------------------------------
     Pure Geometry & Coordinate Helpers (unit-testable in Node)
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

  /**
   * Project [lng, lat] via projector.toScreen with strict boundary clamping and no uncaught throws.
   */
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

  /**
   * Convert a ground radius in kilometers at (lng, lat) to SVG coordinate units.
   */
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

  /**
   * Build closed SVG path and centroid [cx, cy] for a polygon of [lng, lat] points.
   */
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

  /**
   * Compute curved quadratic Bezier campaign arrow geometry between two SVG points.
   * Pulls tip back slightly from destination center so city marker remains visible,
   * and builds a tangent-aligned arrowhead polygon.
   */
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

    // Leave subtle breathing room around start/end city anchors
    const startTrim = Math.min(dist * 0.14, options.startTrim !== undefined ? options.startTrim : 4.2);
    const endTrim = Math.min(dist * 0.18, options.endTrim !== undefined ? options.endTrim : 6.0);

    const sx = x1 + ux * startTrim;
    const sy = y1 + uy * startTrim;
    const ex = x2 - ux * endTrim;
    const ey = y2 - uy * endTrim;

    // Perpendicular normal for graceful campaign arc curvature
    const bendRatio = options.bendRatio !== undefined ? options.bendRatio : 0.18;
    const bendSign = options.bendSign !== undefined ? options.bendSign : -1;
    const nx = -uy * bendSign;
    const ny = ux * bendSign;
    const offset = Math.min(42, Math.max(6, dist * bendRatio));

    const cx = (sx + ex) * 0.5 + nx * offset;
    const cy = (sy + ey) * 0.5 + ny * offset;

    // Quadratic Bezier midpoint at t = 0.5
    const midX = 0.25 * sx + 0.5 * cx + 0.25 * ex;
    const midY = 0.25 * sy + 0.5 * cy + 0.25 * ey;

    // Tangent at t = 1 points from control point (cx, cy) -> end (ex, ey)
    const tdx = ex - cx;
    const tdy = ey - cy;
    const tLen = Math.hypot(tdx, tdy) || 1;
    const tux = tdx / tLen;
    const tuy = tdy / tLen;
    const pnx = -tuy;
    const pny = tux;

    const headLen = Math.max(4.5, Math.min(8.5, dist * 0.14));
    const headHalfW = headLen * 0.48;

    // Pull stroke end slightly inside arrowhead base so round stroke cap doesn't poke past tip
    const lineEndX = ex - tux * (headLen * 0.65);
    const lineEndY = ey - tuy * (headLen * 0.65);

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
      labelPos: [midX, midY],
      length: dist,
    };
  }

  /**
   * Synchronously resolve a place name to [lng, lat], preferring beat.places resolvedCoord,
   * then falling back to resolverFn (e.g. atlasApp.resolvePlace). Never throws.
   */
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

  function estimatePillWidth(label, fontSize) {
    const str = String(label || '');
    let units = 0;
    for (let i = 0; i < str.length; i++) {
      units += str.charCodeAt(i) > 127 ? 1.0 : 0.56;
    }
    return Math.max(fontSize * 2.0, units * fontSize + fontSize * 0.9);
  }

  function appendLabelBadge(doc, parent, x, y, text, opts = {}) {
    const fontSize = opts.fontSize || 3.3;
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
      fill: opts.bg || 'rgba(255, 252, 245, 0.90)',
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
   * Core pure-ish renderer that clears previous overlay nodes and renders a TongjianBeat
   * into { patchesGroup, arrowsGroup, placesGroup }. Never throws on missing places.
   */
  function renderBeatIntoGroups(beat, ctx) {
    const { doc, overlayRoot, patchesGroup, arrowsGroup, placesGroup, projector, resolvePlaceFn } = ctx;

    clearGroup(patchesGroup);
    clearGroup(arrowsGroup);
    clearGroup(placesGroup);

    const summary = {
      beatId: beat && beat.id ? beat.id : null,
      year: beat && beat.year ? beat.year : null,
      patchCount: 0,
      arrowCount: 0,
      placeCount: 0,
      warnings: [],
      placeNodesByName: new Map(),
      asyncPendingPlaces: [],
    };

    if (!beat || !projector) {
      if (overlayRoot) {
        overlayRoot.setAttribute('data-beat-id', '');
        overlayRoot.setAttribute('data-patch-count', '0');
        overlayRoot.setAttribute('data-arrow-count', '0');
        overlayRoot.setAttribute('data-place-count', '0');
      }
      return summary;
    }

    const beatPlaces = Array.isArray(beat.places) ? beat.places : [];
    const beatYear = beat.year;

    // Pre-collect resolved place screen points so patch & arrow badges avoid covering city circles
    const occupiedPts = [];
    for (let i = 0; i < beatPlaces.length; i++) {
      const p = beatPlaces[i];
      if (!p || !p.name) continue;
      const r = resolvePlaceCoordSync(p.name, beatPlaces, beatYear, resolvePlaceFn);
      if (r.coord) {
        const pt = projectCoordSafe(projector, r.coord);
        if (pt) occupiedPts.push(pt);
      }
    }

    // 1. Render territoryPatches (polygon & halo modes)
    const patches = Array.isArray(beat.territoryPatches) ? beat.territoryPatches : [];
    for (let i = 0; i < patches.length; i++) {
      const patch = patches[i];
      if (!patch || !patch.mode) continue;
      const tint = patch.tint || '#3d3934';

      if (patch.mode === 'polygon' && Array.isArray(patch.polygon)) {
        const geom = buildPolygonGeometry(projector, patch.polygon);
        if (!geom) {
          summary.warnings.push(`Patch "${patch.id}" has invalid polygon coordinates`);
          continue;
        }
        const g = createSvgEl(doc, 'g', {
          class: 'tj-ov-patch tj-ov-patch-polygon',
          'data-patch-id': patch.id || `patch_${i}`,
          'data-mode': 'polygon',
          'data-from': patch.fromFaction || '',
          'data-to': patch.toFaction || '',
        }, patchesGroup);

        createSvgEl(doc, 'path', {
          d: geom.pathD,
          class: 'tj-ov-patch-fill',
          fill: tint,
          'fill-opacity': '0.38',
          stroke: '#fffaf0',
          'stroke-width': '2.4',
          'stroke-linejoin': 'round',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        createSvgEl(doc, 'path', {
          d: geom.pathD,
          class: 'tj-ov-patch-border',
          fill: 'none',
          stroke: tint,
          'stroke-width': '1.8',
          'stroke-dasharray': '5 3',
          'stroke-linejoin': 'round',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        if (patch.label) {
          const [lx, ly] = nudgeAwayFromPoints([geom.centroid[0], geom.centroid[1] + 4.5], occupiedPts, 13);
          occupiedPts.push([lx, ly]);
          appendLabelBadge(doc, g, lx, ly, patch.label, {
            className: 'tj-ov-patch-label',
            fontSize: 3.1,
            stroke: tint,
            color: tint,
            strokeWidth: 0.9,
          });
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
          class: 'tj-ov-patch tj-ov-patch-halo',
          'data-patch-id': patch.id || `halo_${i}`,
          'data-mode': 'halo',
          'data-center-place': patch.centerPlace,
          'data-sx': pt[0].toFixed(2),
          'data-sy': pt[1].toFixed(2),
        }, patchesGroup);

        // Outer translucent encroachment aura
        createSvgEl(doc, 'circle', {
          cx: pt[0].toFixed(2),
          cy: pt[1].toFixed(2),
          r: radius.toFixed(2),
          fill: tint,
          'fill-opacity': '0.20',
          stroke: tint,
          'stroke-width': '1.6',
          'stroke-dasharray': '4 3',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        // Inner concentrated ring
        createSvgEl(doc, 'circle', {
          cx: pt[0].toFixed(2),
          cy: pt[1].toFixed(2),
          r: (radius * 0.56).toFixed(2),
          fill: tint,
          'fill-opacity': '0.16',
          stroke: tint,
          'stroke-opacity': '0.55',
          'stroke-width': '1.0',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        if (patch.label) {
          appendLabelBadge(doc, g, pt[0], pt[1] + radius + 4.2, patch.label, {
            className: 'tj-ov-halo-label',
            fontSize: 3.3,
            stroke: tint,
            color: tint,
            strokeWidth: 1.0,
          });
        }
        summary.patchCount++;
      }
    }

    // 2. Render battle arrows (curved Bezier arcs + tangent arrowheads + campaign labels)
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

      // Alternate bend direction slightly when multiple arrows exist to prevent overlapping labels
      const bendSign = i % 2 === 0 ? -1 : 1;
      const geom = buildCurvedArrowGeometry(fromPt, toPt, { bendSign });
      if (!geom) continue;

      const tint = arrow.tint || '#b5452f';
      const g = createSvgEl(doc, 'g', {
        class: 'tj-ov-arrow',
        'data-from': arrow.fromPlace,
        'data-to': arrow.toPlace,
        'data-faction': arrow.faction || '',
        'data-from-sx': fromPt[0].toFixed(2),
        'data-from-sy': fromPt[1].toFixed(2),
        'data-to-sx': toPt[0].toFixed(2),
        'data-to-sy': toPt[1].toFixed(2),
      }, arrowsGroup);

      // Contrast halo casing beneath arrow shaft
      createSvgEl(doc, 'path', {
        d: geom.pathD,
        fill: 'none',
        stroke: 'rgba(255, 250, 240, 0.88)',
        'stroke-width': '4.4',
        'stroke-linecap': 'round',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      // Main colored arrow shaft
      createSvgEl(doc, 'path', {
        d: geom.pathD,
        class: 'tj-ov-arrow-shaft',
        fill: 'none',
        stroke: tint,
        'stroke-width': '2.3',
        'stroke-linecap': 'round',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      // Tangent-aligned arrowhead
      createSvgEl(doc, 'polygon', {
        points: geom.headPoints,
        class: 'tj-ov-arrow-head',
        fill: tint,
        stroke: '#fffaf0',
        'stroke-width': '0.9',
        'stroke-linejoin': 'round',
        'vector-effect': 'non-scaling-stroke',
      }, g);

      if (arrow.label) {
        const [lx, ly] = nudgeAwayFromPoints([geom.labelPos[0], geom.labelPos[1] - 3.2], occupiedPts, 10);
        occupiedPts.push([lx, ly]);
        appendLabelBadge(doc, g, lx, ly, arrow.label, {
          className: 'tj-ov-arrow-label',
          fontSize: 3.15,
          stroke: tint,
          color: '#2b2622',
          strokeWidth: 0.9,
        });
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

      // Pulse ring (animated only when hovered or selected)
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

      // Permanent outer circle highlight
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

      // Center anchor dot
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

      // Compact city name pill slightly above the ring
      appendLabelBadge(doc, g, 0, -6.8, place.name, {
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
      overlayRoot.setAttribute('data-patch-count', String(summary.patchCount));
      overlayRoot.setAttribute('data-arrow-count', String(summary.arrowCount));
      overlayRoot.setAttribute('data-place-count', String(summary.placeCount));
      overlayRoot.setAttribute('data-warning-count', String(summary.warnings.length));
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
    patchesGroup: null,
    arrowsGroup: null,
    placesGroup: null,
    currentBeat: null,
    placeNodesByName: new Map(),
    hoveredPlace: null,
    selectedPlace: null,
    lastSummary: null,
    asyncResolvedCoords: new Map(),
    warnings: [],
  };

  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById('tj-overlay-styles')) return;
    const style = document.createElement('style');
    style.id = 'tj-overlay-styles';
    style.textContent = [
      '#tongjian-overlay { pointer-events: none; }',
      '#tongjian-overlay .tj-ov-place { pointer-events: auto; cursor: pointer; }',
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
      '@media (prefers-reduced-motion: reduce) {',
      '  #tongjian-overlay .tj-ov-place.is-hovered .tj-ov-place-pulse,',
      '  #tongjian-overlay .tj-ov-place.is-selected .tj-ov-place-pulse {',
      '    animation: none;',
      '    opacity: 0.75;',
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

  function ensureOverlaySvgDom() {
    if (typeof document === 'undefined') return false;
    const existing = document.getElementById('tongjian-overlay');
    if (existing) {
      state.overlayRoot = existing;
      state.patchesGroup = existing.querySelector('#tj-overlay-patches');
      state.arrowsGroup = existing.querySelector('#tj-overlay-arrows');
      state.placesGroup = existing.querySelector('#tj-overlay-places');
      return Boolean(state.patchesGroup && state.arrowsGroup && state.placesGroup);
    }

    const cameraRig = document.getElementById('camera-rig');
    const svg = document.getElementById('atlas-svg');
    const host = cameraRig || svg;
    if (!host) return false;

    const root = createSvgEl(document, 'g', {
      id: 'tongjian-overlay',
      'aria-label': '资治通鉴动态态势图层',
    }, host);

    state.overlayRoot = root;
    state.patchesGroup = createSvgEl(document, 'g', { id: 'tj-overlay-patches', class: 'tj-layer-patches' }, root);
    state.arrowsGroup = createSvgEl(document, 'g', { id: 'tj-overlay-arrows', class: 'tj-layer-arrows' }, root);
    state.placesGroup = createSvgEl(document, 'g', { id: 'tj-overlay-places', class: 'tj-layer-places' }, root);

    // Click on map place marker -> select & notify reader panel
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

  function setHoveredPlace(placeName, active) {
    state.hoveredPlace = active && placeName ? String(placeName) : null;
    syncPlaceHighlightClasses();
  }

  function setSelectedPlace(placeName) {
    state.selectedPlace = placeName ? String(placeName) : null;
    syncPlaceHighlightClasses();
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

  function renderBeat(beat) {
    state.currentBeat = beat || null;
    state.hoveredPlace = null;
    state.selectedPlace = null;

    if (!ensureOverlaySvgDom()) return null;

    const app = getAtlasApp();
    if (!app || !app.projector) {
      // Wait briefly for atlasApp.projector to boot, then render once ready
      let tries = 0;
      const timer = window.setInterval(() => {
        tries++;
        const ready = getAtlasApp();
        if (ready && ready.projector) {
          window.clearInterval(timer);
          if (state.currentBeat === beat) renderBeat(beat);
        } else if (tries >= 50) {
          window.clearInterval(timer);
        }
      }, 40);
      return null;
    }

    const summary = renderBeatIntoGroups(beat, {
      doc: document,
      overlayRoot: state.overlayRoot,
      patchesGroup: state.patchesGroup,
      arrowsGroup: state.arrowsGroup,
      placesGroup: state.placesGroup,
      projector: app.projector,
      resolvePlaceFn: resolveViaAtlasSync,
    });

    state.placeNodesByName = summary.placeNodesByName;
    state.warnings = summary.warnings;
    state.lastSummary = summary;
    syncPlaceHighlightClasses();

    // If any place lacked resolvedCoord & synchronous resolvePlace wasn't loaded yet, resolve asynchronously via atlasAPI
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
          renderBeat(state.currentBeat);
        }
      });
    }

    return summary;
  }

  function clear() {
    state.currentBeat = null;
    state.hoveredPlace = null;
    state.selectedPlace = null;
    state.placeNodesByName.clear();
    state.warnings = [];
    clearGroup(state.patchesGroup);
    clearGroup(state.arrowsGroup);
    clearGroup(state.placesGroup);
    if (state.overlayRoot) {
      state.overlayRoot.setAttribute('data-beat-id', '');
      state.overlayRoot.setAttribute('data-patch-count', '0');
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

    window.addEventListener('tongjian:beat-change', (ev) => {
      const beat = ev && ev.detail && ev.detail.beat;
      if (beat) renderBeat(beat);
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

    // If TongjianReader already loaded the initial beat before overlay_layer mounted, render it now
    if (window.TongjianReader && typeof window.TongjianReader.getState === 'function') {
      const rs = window.TongjianReader.getState();
      if (rs && rs.currentBeat) {
        renderBeat(rs.currentBeat);
      }
    }
  }

  return {
    // Pure helpers (unit-testable in Node)
    projectCoordSafe,
    kmToSvgRadius,
    buildPolygonGeometry,
    buildCurvedArrowGeometry,
    resolvePlaceCoordSync,
    renderBeatIntoGroups,

    // Runtime API
    mount,
    renderBeat,
    clear,
    setHoveredPlace,
    setSelectedPlace,
    getState: () => ({
      mounted: state.mounted,
      beatId: state.currentBeat ? state.currentBeat.id : null,
      patchCount: state.lastSummary ? state.lastSummary.patchCount : 0,
      arrowCount: state.lastSummary ? state.lastSummary.arrowCount : 0,
      placeCount: state.lastSummary ? state.lastSummary.placeCount : 0,
      hoveredPlace: state.hoveredPlace,
      selectedPlace: state.selectedPlace,
      warnings: state.warnings.slice(),
    }),
  };
});
