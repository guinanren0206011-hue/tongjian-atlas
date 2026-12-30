/**
 * Tongjian Atlas Studio — Event-Driven Base Territory & Transient Tactical Overlay (PR-03)
 *
 * Dual-layer SVG architecture (ZERO modifications to data/atlas/ snapshots):
 *   1. Event-Driven Native Base Territory Layer (<g id="tongjian-base-territory">):
 *      - Inserted directly after <g id="grp-polities"> (BELOW rivers, prefectures, polity labels, and cities)
 *      - Uses a boolean-union SVG <mask id="tj-polity-cutout-mask"> on upstream .polity-shape paths so
 *        overlapping polygon cutouts never suffer even-odd parity inversion
 *      - Paints opaque child polygons in strict ownership order (prespoiler farthest->nearest, settled
 *        oldest->newest, active topmost) and applies group-level opacity + multiply ONCE on
 *        #tongjian-base-territory so overlapping territory patches never double-multiply or bleed through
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
  const exported = factory(root);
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const CATALOG_DATA =
    typeof module === 'object' && module.exports
      ? require('./catalog_data.js')
      : (root && root.TongjianCatalogData) || null;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const YEAR_MIN = -403;
  const YEAR_MAX = 2026;
  const MAX_MERCATOR_LAT = 85;
  const KM_PER_DEG_LAT = 111.32;
  const DEFAULT_DEMO_URL = 'data/tongjian/vol_001.json';
  const SPOILER_WINDOW_YEARS = 20;
  const SETTLED_WINDOW_YEARS = 40;
  const CUTOUT_WORLD_RECT = 'M-2000 -2000 H4000 V4000 H-2000 Z';
  // Safe inner canvas inside upstream terrain_relief.webp (x in [-80, 1080], y in [-40, 740], 4.5% edge fade).
  const MAP_SAFE_BOUNDS = Object.freeze({
    minX: -48,
    maxX: 1048,
    minY: -12,
    maxY: 712,
  });
  const MAP_TERRAIN_BOUNDS = Object.freeze({
    minX: -80,
    maxX: 1080,
    minY: -40,
    maxY: 740,
  });

  const CATALOG_TINTS =
    CATALOG_DATA && CATALOG_DATA.FACTION_TINTS && typeof CATALOG_DATA.FACTION_TINTS === 'object'
      ? CATALOG_DATA.FACTION_TINTS
      : null;

  const LOCAL_FACTION_TINTS = Object.assign(
    {
      qin: '#3d3934',
      wei: '#7a4988',
      zhao: '#b54434',
      han: '#d46b27',
      qi: '#2b7270',
      chu: '#2d6b3f',
      yan: '#365880',
      shu: '#8c6239',
      ba: '#52788a',
      wei_minor: '#5f7d8c',
      song: '#8a5a36',
      zhou: '#2585a3',
      lu: '#c4516c',
      zheng: '#1c7eb2',
      yue: '#4e6da6',
      zhongshan: '#4f8f44',
      yiqu: '#c4942b',
      chu_zhangchu: '#2d6b3f',
      chu_xichu: '#205b46',
      han_empire: '#a8362a',
      xiongnu: '#8f6b32',
      nanyue: '#2f7f67',
      minyue: '#3d7c82',
      sanqin: '#5d534a',
      dai: '#9c5244',
      xianbei: '#7c6345',
      huangjin: '#c49a2a',
      dongzhuo: '#a63a50',
      caowei: '#4a6fa5',
      yuanshao: '#b58938',
      yuanshu: '#c06c84',
      liubiao: '#765898',
      sunwu: '#3f8f6a',
      shuhan: '#7c8f3f',
      gongsun_zan: '#2f7d8c',
      gongsun_liaodong: '#7a528a',
      liuzhang: '#9c5d42',
      zhanglu: '#a63a50',
      lvbu: '#8a5a44',
      mateng_hansui: '#6b7d47',
      shixie: '#4d7c99',
      wuhuan: '#7d6b52',
      nanzhong: '#5b7a5e',
      gaogouli: '#5b6e82',
      xijin: '#a0683f',
      murong_xianbei: '#6d7d5e',
      hanzhao: '#9a3b3b',
      chenghan: '#4d7a64',
      qianliang: '#8a6f42',
      daiguo: '#5e7180',
      duan_xianbei: '#736858',
      qiuchi: '#806a52',
      dongjin: '#4c7491',
      houzhao: '#8c4743',
      tuyuhun: '#6a7d8a',
      yuwen_xianbei: '#7a705a',
    },
    CATALOG_TINTS
  );

  // Canonical faction palette aligned verbatim with jiangshan-map snapshots and CATALOG_DATA.FACTION_TINTS
  const FACTION_TINTS = Object.freeze(
    Object.assign({}, LOCAL_FACTION_TINTS, {
      秦: LOCAL_FACTION_TINTS.qin,
      魏: LOCAL_FACTION_TINTS.wei,
      赵: LOCAL_FACTION_TINTS.zhao,
      韩: LOCAL_FACTION_TINTS.han,
      齐: LOCAL_FACTION_TINTS.qi,
      三齐: LOCAL_FACTION_TINTS.qi,
      楚: LOCAL_FACTION_TINTS.chu,
      燕: LOCAL_FACTION_TINTS.yan,
      蜀: LOCAL_FACTION_TINTS.shu,
      巴: LOCAL_FACTION_TINTS.ba,
      卫: LOCAL_FACTION_TINTS.wei_minor,
      宋: LOCAL_FACTION_TINTS.song,
      周: LOCAL_FACTION_TINTS.zhou,
      鲁: LOCAL_FACTION_TINTS.lu,
      郑: LOCAL_FACTION_TINTS.zheng,
      越: LOCAL_FACTION_TINTS.yue,
      中山: LOCAL_FACTION_TINTS.zhongshan,
      义渠: LOCAL_FACTION_TINTS.yiqu,
      张楚: LOCAL_FACTION_TINTS.chu_zhangchu,
      '楚（张楚 · 怀王）': LOCAL_FACTION_TINTS.chu_zhangchu,
      西楚: LOCAL_FACTION_TINTS.chu_xichu,
      '楚（怀王 · 项羽）': LOCAL_FACTION_TINTS.chu_xichu,
      汉: LOCAL_FACTION_TINTS.han_empire,
      西汉: LOCAL_FACTION_TINTS.han_empire,
      东汉: '#9e352b',
      鲜卑: LOCAL_FACTION_TINTS.xianbei,
      '鲜卑（檀石槐）': LOCAL_FACTION_TINTS.xianbei,
      黄巾: LOCAL_FACTION_TINTS.huangjin,
      黄巾军: LOCAL_FACTION_TINTS.huangjin,
      董卓: LOCAL_FACTION_TINTS.dongzhuo,
      曹操: LOCAL_FACTION_TINTS.caowei,
      曹魏: LOCAL_FACTION_TINTS.caowei,
      袁绍: LOCAL_FACTION_TINTS.yuanshao,
      袁术: LOCAL_FACTION_TINTS.yuanshu,
      刘表: LOCAL_FACTION_TINTS.liubiao,
      孙策: LOCAL_FACTION_TINTS.sunwu,
      孙权: LOCAL_FACTION_TINTS.sunwu,
      孙吴: LOCAL_FACTION_TINTS.sunwu,
      东吴: LOCAL_FACTION_TINTS.sunwu,
      吴: LOCAL_FACTION_TINTS.sunwu,
      刘备: LOCAL_FACTION_TINTS.shuhan,
      蜀汉: LOCAL_FACTION_TINTS.shuhan,
      公孙瓒: LOCAL_FACTION_TINTS.gongsun_zan,
      辽东公孙氏: LOCAL_FACTION_TINTS.gongsun_liaodong,
      '公孙氏（辽东）': LOCAL_FACTION_TINTS.gongsun_liaodong,
      公孙渊: LOCAL_FACTION_TINTS.gongsun_liaodong,
      西域长史府: LOCAL_FACTION_TINTS.caowei,
      高句丽: LOCAL_FACTION_TINTS.gaogouli,
      高句骊: LOCAL_FACTION_TINTS.gaogouli,
      西晋: LOCAL_FACTION_TINTS.xijin,
      晋: LOCAL_FACTION_TINTS.xijin,
      慕容鲜卑: LOCAL_FACTION_TINTS.murong_xianbei,
      慕容廆: LOCAL_FACTION_TINTS.murong_xianbei,
      汉赵: LOCAL_FACTION_TINTS.hanzhao,
      前赵: LOCAL_FACTION_TINTS.hanzhao,
      成汉: LOCAL_FACTION_TINTS.chenghan,
      大成: LOCAL_FACTION_TINTS.chenghan,
      前凉: LOCAL_FACTION_TINTS.qianliang,
      代国: LOCAL_FACTION_TINTS.daiguo,
      拓跋鲜卑: LOCAL_FACTION_TINTS.daiguo,
      段部鲜卑: LOCAL_FACTION_TINTS.duan_xianbei,
      仇池: LOCAL_FACTION_TINTS.qiuchi,
      东晋: LOCAL_FACTION_TINTS.dongjin,
      后赵: LOCAL_FACTION_TINTS.houzhao,
      前燕: LOCAL_FACTION_TINTS.murong_xianbei,
      吐谷浑: LOCAL_FACTION_TINTS.tuyuhun,
      宇文鲜卑: LOCAL_FACTION_TINTS.yuwen_xianbei,
      宇文部: LOCAL_FACTION_TINTS.yuwen_xianbei,
      山越: '#5a7856',
      刘焉: LOCAL_FACTION_TINTS.liuzhang,
      刘璋: LOCAL_FACTION_TINTS.liuzhang,
      张鲁: LOCAL_FACTION_TINTS.zhanglu,
      吕布: LOCAL_FACTION_TINTS.lvbu,
      '马腾、韩遂': LOCAL_FACTION_TINTS.mateng_hansui,
      马腾: LOCAL_FACTION_TINTS.mateng_hansui,
      韩遂: LOCAL_FACTION_TINTS.mateng_hansui,
      士燮: LOCAL_FACTION_TINTS.shixie,
      乌桓: LOCAL_FACTION_TINTS.wuhuan,
      南中: LOCAL_FACTION_TINTS.nanzhong,
      孟获: LOCAL_FACTION_TINTS.nanzhong,
      匈奴: LOCAL_FACTION_TINTS.xiongnu,
      南匈奴: LOCAL_FACTION_TINTS.xiongnu,
      南越: LOCAL_FACTION_TINTS.nanyue,
      闽越: LOCAL_FACTION_TINTS.minyue,
      三秦: LOCAL_FACTION_TINTS.sanqin,
      代: LOCAL_FACTION_TINTS.dai,
      '赵、代': LOCAL_FACTION_TINTS.dai,
      '常山、代': LOCAL_FACTION_TINTS.dai,
      唐: '#b8762c',
      宋朝: '#3c6e71',
      明: '#a6382e',
      清: '#2e5266',
    })
  );

  function getFactionTint(factionName, fallback = '#6b645c') {
    if (!factionName || typeof factionName !== 'string') return fallback;
    const key = factionName.trim();
    return FACTION_TINTS[key] || fallback;
  }

  function sanitizeColorId(color) {
    return String(color || 'default').replace(/[^a-zA-Z0-9]/g, '');
  }

  function withAssetVersion(url) {
    if (!url || typeof window === 'undefined' || !window.TONGJIAN_ASSET_VERSIONS) return url;
    const ver = window.TONGJIAN_ASSET_VERSIONS[url];
    if (!ver || String(url).includes('?')) return url;
    return `${url}?v=${ver}`;
  }

  function formatYearShort(year) {
    if (!Number.isInteger(year) || year === 0) return '—';
    return year < 0 ? `公元前 ${-year} 年` : `公元 ${year} 年`;
  }

  function isValidHistoricalYear(val) {
    return (
      typeof val === 'number' &&
      Number.isInteger(val) &&
      val !== 0 &&
      val >= YEAR_MIN &&
      val <= YEAR_MAX
    );
  }

  function resolveBeatBaseMapYear(beat) {
    if (!beat || typeof beat !== 'object' || Array.isArray(beat)) return null;
    if (isValidHistoricalYear(beat.baseMapYear)) return beat.baseMapYear;
    if (isValidHistoricalYear(beat.year)) return beat.year;
    return null;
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

  const GEO_RING_BBOX_CACHE = new WeakMap();
  const GEO_SHAPE_BBOX_CACHE = new WeakMap();

  function getRingGeoBBox(ring) {
    let bbox = GEO_RING_BBOX_CACHE.get(ring);
    if (bbox) return bbox;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < ring.length; i++) {
      const x = ring[i][0];
      const y = ring[i][1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    bbox = [minX, minY, maxX, maxY];
    GEO_RING_BBOX_CACHE.set(ring, bbox);
    return bbox;
  }

  function pointInGeoRing(lng, lat, ring) {
    if (!Array.isArray(ring) || ring.length < 3) return false;
    const bbox = getRingGeoBBox(ring);
    if (lng < bbox[0] || lng > bbox[2] || lat < bbox[1] || lat > bbox[3]) {
      return false;
    }
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0];
      const yi = ring[i][1];
      const xj = ring[j][0];
      const yj = ring[j][1];
      if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }

  function pointInGeoPolygonRings(lng, lat, rings) {
    if (!Array.isArray(rings) || rings.length === 0 || !pointInGeoRing(lng, lat, rings[0])) {
      return false;
    }
    for (let k = 1; k < rings.length; k++) {
      if (pointInGeoRing(lng, lat, rings[k])) return false;
    }
    return true;
  }

  function pointInGeoShape(lng, lat, shape) {
    if (!Number.isFinite(lng) || !Number.isFinite(lat) || !shape || typeof shape !== 'object') {
      return false;
    }
    if (shape.type === 'Polygon') {
      return pointInGeoPolygonRings(lng, lat, shape.coordinates);
    }
    if (shape.type === 'MultiPolygon') {
      const polys = shape.coordinates;
      if (!Array.isArray(polys) || polys.length === 0) return false;
      if (polys.length === 1) {
        return pointInGeoPolygonRings(lng, lat, polys[0]);
      }
      let bbox = GEO_SHAPE_BBOX_CACHE.get(shape);
      if (!bbox) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let p = 0; p < polys.length; p++) {
          const ring = polys[p] && polys[p][0];
          if (!Array.isArray(ring) || ring.length < 3) continue;
          const rb = getRingGeoBBox(ring);
          if (rb[0] < minX) minX = rb[0];
          if (rb[1] < minY) minY = rb[1];
          if (rb[2] > maxX) maxX = rb[2];
          if (rb[3] > maxY) maxY = rb[3];
        }
        bbox = [minX, minY, maxX, maxY];
        GEO_SHAPE_BBOX_CACHE.set(shape, bbox);
      }
      if (lng < bbox[0] || lng > bbox[2] || lat < bbox[1] || lat > bbox[3]) {
        return false;
      }
      for (let p = 0; p < polys.length; p++) {
        if (pointInGeoPolygonRings(lng, lat, polys[p])) return true;
      }
    }
    return false;
  }

  function splitParentheticalCaption(text) {
    if (typeof text !== 'string') return null;
    const trimmed = text.trim();
    if (!trimmed) return null;
    const m = trimmed.match(/^([^（(]+?)\s*([（(][^）)]+[）)])$/);
    if (!m) return null;
    const main = m[1].trim();
    const sub = m[2].trim();
    if (main.length >= 1 && sub.length >= 4) {
      return { main, sub };
    }
    return null;
  }

  function projectGeoToSvg(projector, lng, lat) {
    if (!projector) return null;
    if (typeof projector.toScreen === 'function') {
      return projectCoordSafe(projector, [lng, lat]);
    }
    if (typeof projector.project === 'function') {
      try {
        const pt = projector.project(lng, lat);
        if (Array.isArray(pt) && pt.length === 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) {
          return [pt[0], pt[1]];
        }
      } catch (_) {}
    }
    return null;
  }

  function computeShapeSvgBBox(shape, projector) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const visitRing = (ring) => {
      if (!Array.isArray(ring)) return;
      for (let i = 0; i < ring.length; i++) {
        const c = ring[i];
        if (!isValidCoordTuple(c)) continue;
        const pt = projectGeoToSvg(projector, c[0], c[1]);
        if (!pt) continue;
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[1] > maxY) maxY = pt[1];
      }
    };
    if (shape.type === 'Polygon' && Array.isArray(shape.coordinates)) {
      visitRing(shape.coordinates[0]);
    } else if (shape.type === 'MultiPolygon' && Array.isArray(shape.coordinates)) {
      for (let i = 0; i < shape.coordinates.length; i++) {
        if (Array.isArray(shape.coordinates[i])) visitRing(shape.coordinates[i][0]);
      }
    }
    if (!Number.isFinite(minX) || !Number.isFinite(maxX) || maxX <= minX || maxY <= minY) {
      return null;
    }
    return { minX, maxX, minY, maxY };
  }

  function findContainedPolityLabelPos(opts) {
    const { shape, rivalShapes, projector, cx, cy, halfW, halfH } = opts || {};
    if (
      !shape ||
      !projector ||
      typeof projector.toGeo !== 'function' ||
      !Number.isFinite(cx) ||
      !Number.isFinite(cy)
    ) {
      return { x: cx, y: cy, moved: false, rivalHits: 0, outsideHits: 0 };
    }
    const hw = Number.isFinite(halfW) && halfW > 0 ? halfW : 0;
    const hh = Number.isFinite(halfH) && halfH > 0 ? halfH : 0;
    const rivals = Array.isArray(rivalShapes) ? rivalShapes.filter((rs) => rs && rs !== shape) : [];

    const inAnyRival = (lng, lat) => {
      for (let i = 0; i < rivals.length; i++) {
        if (pointInGeoShape(lng, lat, rivals[i])) return true;
      }
      return false;
    };

    const dxSamples = [-hw * 0.92, 0, hw * 0.92];
    const dySamples = [-hh * 0.75, 0, hh * 0.75];
    const evalBox = (px, py) => {
      let rivalHits = 0;
      let outsideHits = 0;
      for (let ix = 0; ix < 3; ix++) {
        for (let iy = 0; iy < 3; iy++) {
          const geo = projector.toGeo(px + dxSamples[ix], py + dySamples[iy]);
          if (!Array.isArray(geo) || !Number.isFinite(geo[0]) || !Number.isFinite(geo[1])) {
            outsideHits++;
            continue;
          }
          if (!pointInGeoShape(geo[0], geo[1], shape)) outsideHits++;
          if (inAnyRival(geo[0], geo[1])) rivalHits++;
        }
      }
      return { rivalHits, outsideHits };
    };

    const baseScore = evalBox(cx, cy);
    if (baseScore.rivalHits === 0 && baseScore.outsideHits === 0) {
      return { x: cx, y: cy, moved: false, rivalHits: 0, outsideHits: 0 };
    }

    const bbox = computeShapeSvgBBox(shape, projector);
    if (!bbox) {
      return {
        x: cx,
        y: cy,
        moved: false,
        rivalHits: baseScore.rivalHits,
        outsideHits: baseScore.outsideHits,
      };
    }

    const yLo = bbox.minY + hh;
    const yHi = bbox.maxY - hh;
    const probeDeltas = [0, 8, -8, 16, -16, 24, -24];
    const probeRows = [];
    const seenY = new Set();
    for (let i = 0; i < probeDeltas.length; i++) {
      let candY = cy + probeDeltas[i];
      if (yLo <= yHi) {
        candY = Math.max(yLo, Math.min(yHi, candY));
      } else {
        candY = (bbox.minY + bbox.maxY) * 0.5;
      }
      const key = candY.toFixed(2);
      if (!seenY.has(key)) {
        seenY.add(key);
        probeRows.push(candY);
      }
    }

    const spanX = bbox.maxX - bbox.minX;
    const stepX = spanX < 15 ? Math.max(1, spanX / 8) : 3;
    let best = {
      x: cx,
      y: cy,
      rivalHits: baseScore.rivalHits,
      outsideHits: baseScore.outsideHits,
      metric: baseScore.rivalHits * 1000 + baseScore.outsideHits * 100,
    };

    for (let r = 0; r < probeRows.length; r++) {
      const candY = probeRows[r];
      let inSeg = false;
      let segStart = bbox.minX;
      let prevX = bbox.minX;
      const chords = [];
      for (let x = bbox.minX; x <= bbox.maxX + 1e-6; x += stepX) {
        const sx = Math.min(x, bbox.maxX);
        const geo = projector.toGeo(sx, candY);
        const ok =
          Array.isArray(geo) &&
          Number.isFinite(geo[0]) &&
          Number.isFinite(geo[1]) &&
          pointInGeoShape(geo[0], geo[1], shape) &&
          !inAnyRival(geo[0], geo[1]);
        if (ok && !inSeg) {
          inSeg = true;
          segStart = sx;
        } else if (!ok && inSeg) {
          inSeg = false;
          chords.push([segStart, prevX]);
        }
        prevX = sx;
      }
      if (inSeg) chords.push([segStart, bbox.maxX]);

      for (let c = 0; c < chords.length; c++) {
        const seg0 = chords[c][0];
        const seg1 = chords[c][1];
        const candXs = [(seg0 + seg1) * 0.5];
        if (seg1 - seg0 >= 2 * hw) {
          candXs.push(Math.max(seg0 + hw, Math.min(seg1 - hw, cx)));
        }
        for (let k = 0; k < candXs.length; k++) {
          const candX = candXs[k];
          const sc = evalBox(candX, candY);
          const metric =
            sc.rivalHits * 1000 + sc.outsideHits * 100 + Math.hypot(candX - cx, candY - cy) * 0.25;
          if (metric < best.metric) {
            best = {
              x: candX,
              y: candY,
              rivalHits: sc.rivalHits,
              outsideHits: sc.outsideHits,
              metric,
            };
          }
        }
      }
    }

    const improved =
      best.rivalHits < baseScore.rivalHits ||
      (best.rivalHits === baseScore.rivalHits && best.outsideHits < baseScore.outsideHits);
    if (!improved) {
      return {
        x: cx,
        y: cy,
        moved: false,
        rivalHits: baseScore.rivalHits,
        outsideHits: baseScore.outsideHits,
      };
    }
    return {
      x: best.x,
      y: best.y,
      moved: true,
      rivalHits: best.rivalHits,
      outsideHits: best.outsideHits,
    };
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

  function isPointInMapSafeBounds(pt, bounds = MAP_SAFE_BOUNDS) {
    if (!isValidCoordTuple(pt) || !bounds) return false;
    return pt[0] >= bounds.minX && pt[0] <= bounds.maxX && pt[1] >= bounds.minY && pt[1] <= bounds.maxY;
  }

  function clampPointToMapSafeBounds(pt, bounds = MAP_SAFE_BOUNDS) {
    if (!isValidCoordTuple(pt)) return null;
    const b = bounds || MAP_SAFE_BOUNDS;
    const x = Math.max(b.minX, Math.min(b.maxX, pt[0]));
    const y = Math.max(b.minY, Math.min(b.maxY, pt[1]));
    const clamped = x !== pt[0] || y !== pt[1];
    let side = null;
    if (clamped) {
      const dxW = pt[0] < b.minX ? b.minX - pt[0] : 0;
      const dxE = pt[0] > b.maxX ? pt[0] - b.maxX : 0;
      const dyN = pt[1] < b.minY ? b.minY - pt[1] : 0;
      const dyS = pt[1] > b.maxY ? pt[1] - b.maxY : 0;
      const maxD = Math.max(dxW, dxE, dyN, dyS);
      if (maxD === dxW) side = 'west';
      else if (maxD === dxE) side = 'east';
      else if (maxD === dyN) side = 'north';
      else side = 'south';
    }
    return { x, y, side, clamped };
  }

  function clipSegmentToMapSafeBounds(fromPt, toPt, bounds = MAP_SAFE_BOUNDS) {
    if (!isValidCoordTuple(fromPt) || !isValidCoordTuple(toPt)) return null;
    const b = bounds || MAP_SAFE_BOUNDS;
    const fromIn = isPointInMapSafeBounds(fromPt, b);
    const toIn = isPointInMapSafeBounds(toPt, b);
    if (fromIn && toIn) {
      return {
        clipped: false,
        bothOutside: false,
        fromOutside: false,
        toOutside: false,
        x: toPt[0],
        y: toPt[1],
        side: null,
        t: 1,
      };
    }
    if (!fromIn && !toIn) {
      const cl = clampPointToMapSafeBounds(toPt, b);
      return {
        clipped: true,
        bothOutside: true,
        fromOutside: true,
        toOutside: true,
        x: cl.x,
        y: cl.y,
        side: cl.side || 'west',
        t: 0,
      };
    }
    const pIn = fromIn ? fromPt : toPt;
    const pOut = fromIn ? toPt : fromPt;
    const dx = pOut[0] - pIn[0];
    const dy = pOut[1] - pIn[1];
    let tMin = 1;
    let side = 'west';
    if (dx < -1e-6) {
      const t = (b.minX - pIn[0]) / dx;
      if (t >= 0 && t < tMin) { tMin = t; side = 'west'; }
    } else if (dx > 1e-6) {
      const t = (b.maxX - pIn[0]) / dx;
      if (t >= 0 && t < tMin) { tMin = t; side = 'east'; }
    }
    if (dy < -1e-6) {
      const t = (b.minY - pIn[1]) / dy;
      if (t >= 0 && t < tMin) { tMin = t; side = 'north'; }
    } else if (dy > 1e-6) {
      const t = (b.maxY - pIn[1]) / dy;
      if (t >= 0 && t < tMin) { tMin = t; side = 'south'; }
    }
    return {
      clipped: true,
      bothOutside: false,
      fromOutside: !fromIn,
      toOutside: !toIn,
      x: pIn[0] + dx * tMin,
      y: pIn[1] + dy * tMin,
      side,
      t: tMin,
    };
  }

  function haversineKm(coordA, coordB) {
    if (!isValidCoordTuple(coordA) || !isValidCoordTuple(coordB)) return 0;
    const toRad = Math.PI / 180;
    const dLat = (coordB[1] - coordA[1]) * toRad;
    const dLng = (coordB[0] - coordA[0]) * toRad;
    const a =
      Math.sin(dLat * 0.5) * Math.sin(dLat * 0.5) +
      Math.cos(coordA[1] * toRad) *
        Math.cos(coordB[1] * toRad) *
        Math.sin(dLng * 0.5) *
        Math.sin(dLng * 0.5);
    return 12742 * Math.asin(Math.min(1, Math.sqrt(Math.max(0, a))));
  }

  function computeOffMapGreatCircleKm(projector, borderPt, targetCoord) {
    if (!projector || !isValidCoordTuple(borderPt) || !isValidCoordTuple(targetCoord)) return 0;
    let borderGeo = null;
    if (typeof projector.toGeo === 'function') {
      borderGeo = projector.toGeo(borderPt[0], borderPt[1]);
    }
    if (!isValidCoordTuple(borderGeo)) return 0;
    const rawKm =
      typeof projector.greatCircleKm === 'function'
        ? projector.greatCircleKm(borderGeo, targetCoord)
        : haversineKm(borderGeo, targetCoord);
    if (!Number.isFinite(rawKm) || rawKm <= 0) return 0;
    if (rawKm >= 200) return Math.round(rawKm / 100) * 100;
    return Math.max(50, Math.round(rawKm / 10) * 10);
  }

  function buildClippedExitArrowGeometry(fromPt, exitPt, options = {}) {
    if (!isValidCoordTuple(fromPt) || !isValidCoordTuple(exitPt)) return null;
    const [x1, y1] = fromPt;
    const [x2, y2] = exitPt;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-3) return null;

    const ux = dx / dist;
    const uy = dy / dist;
    const startTrim = Math.min(dist * 0.14, options.startTrim !== undefined ? options.startTrim : 4.2);
    const sx = x1 + ux * startTrim;
    const sy = y1 + uy * startTrim;
    const ex = x2;
    const ey = y2;

    const bendSign = options.bendSign !== undefined ? options.bendSign : -1;
    const nx = -uy * bendSign;
    const ny = ux * bendSign;
    const offset = Math.min(28, Math.max(6, dist * 0.10));
    const cx = (sx + ex) * 0.5 + nx * offset;
    const cy = (sy + ey) * 0.5 + ny * offset;

    const start = [sx, sy];
    const ctrl = [cx, cy];
    const end = [ex, ey];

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

    const splitT = 0.78;
    let solidPathD = '';
    for (let k = 0; k <= 20; k++) {
      const p = samplePoint((k / 20) * splitT);
      solidPathD += (k === 0 ? 'M' : 'L') + p[0].toFixed(2) + ' ' + p[1].toFixed(2);
    }
    let dashPathD = '';
    for (let k = 0; k <= 10; k++) {
      const p = samplePoint(splitT + (k / 10) * (0.985 - splitT));
      dashPathD += (k === 0 ? 'M' : 'L') + p[0].toFixed(2) + ' ' + p[1].toFixed(2);
    }

    const pTail = samplePoint(0.95);
    const pTip = samplePoint(0.995);
    const tipAngleDeg = (Math.atan2(pTip[1] - pTail[1], pTip[0] - pTail[0]) * 180) / Math.PI;

    return {
      isBorderClipped: true,
      solidPathD,
      dashPathD,
      tip: pTip,
      tipAngleDeg,
      start,
      ctrl,
      end,
      normal: [nx, ny],
      samplePoint,
      sampleNormal,
      labelPos: samplePoint(0.46),
      length: dist,
    };
  }

  function formatOffMapPortalCopy(side, offMapEntries, headlineKm) {
    const metaBySide = {
      west: { glyph: '←', dir: '西出图廓', verb: '续西行约' },
      east: { glyph: '→', dir: '东出图廓', verb: '续东行约' },
      north: { glyph: '↑', dir: '北出图廓', verb: '续北行约' },
      south: { glyph: '↓', dir: '南出图廓', verb: '续南行约' },
    };
    const m = metaBySide[side] || metaBySide.west;
    const sorted = (Array.isArray(offMapEntries) ? offMapEntries.slice() : []).sort(
      (a, b) => (a.remKm || 0) - (b.remKm || 0)
    );
    const uniqueNames = [];
    for (let i = 0; i < sorted.length; i++) {
      const nm = sorted[i] && sorted[i].name ? String(sorted[i].name).trim() : '';
      if (nm && !uniqueNames.includes(nm)) uniqueNames.push(nm);
    }
    // If both a polity name and its specific frontier appear (e.g. 安息 & 安息西界) in a 4+ chain, drop redundant shorter prefix
    const displayNames =
      uniqueNames.length >= 4
        ? uniqueNames.filter(
            (nm) => !uniqueNames.some((other) => other !== nm && other.startsWith(nm))
          )
        : uniqueNames;
    const capped = displayNames.slice(0, 4);

    const kmVal = Number.isFinite(headlineKm) && headlineKm > 0
      ? headlineKm
      : sorted.length > 0 && Number.isFinite(sorted[sorted.length - 1].remKm)
        ? sorted[sorted.length - 1].remKm
        : 0;
    const kmStr = kmVal > 0 ? kmVal.toLocaleString('en-US') + ' km' : '';
    const line1 =
      side === 'east'
        ? `${m.dir}${kmStr ? ` · ${m.verb} ${kmStr}` : ''} ${m.glyph}`
        : `${m.glyph} ${m.dir}${kmStr ? ` · ${m.verb} ${kmStr}` : ''}`;

    let line2 = '';
    if (capped.length === 1) {
      line2 = capped[0];
    } else if (capped.length === 2) {
      line2 = `${capped[0]} → ${capped[1]}`;
    } else if (capped.length >= 3) {
      line2 = `${capped.slice(0, -1).join(' · ')} → ${capped[capped.length - 1]}`;
    }
    return { line1, line2, km: kmVal, names: uniqueNames };
  }

  function computePortalCardMetricsPx(line1, line2) {
    const measurePortalLine = (str, fontPx) => {
      let w = 0;
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        const code = str.charCodeAt(i);
        const isFull =
          code > 127 &&
          !(code >= 0x00b7 && code <= 0x00b7) // middle dot is medium width
            ? true
            : false;
        if (ch === '·') {
          w += fontPx * 0.65;
        } else if (isFull) {
          w += fontPx * 1.04;
        } else {
          w += fontPx * 0.60;
        }
      }
      return w;
    };
    const w1 = measurePortalLine(String(line1 || ''), 10.8);
    const w2 = line2 ? measurePortalLine(String(line2 || ''), 10.4) : 0;
    const width = Math.max(144, Math.min(310, Math.ceil(Math.max(w1, w2) + 34)));
    const height = line2 ? 44 : 26;
    return { width, height, rx: 6 };
  }

  function appendPortalCartouche(doc, parent, x, y, portalMeta, svgPerPx) {
    const s = Number.isFinite(svgPerPx) && svgPerPx > 0 ? svgPerPx : 0.26;
    const m = portalMeta.metricsPx || computePortalCardMetricsPx(portalMeta.line1, portalMeta.line2);
    const hw = m.width * 0.5;
    const hh = m.height * 0.5;
    const tint = portalMeta.strokeColor || '#a4432c';

    const g = createSvgEl(doc, 'g', {
      class: 'tj-ov-portal-label',
      transform: `translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${s.toFixed(4)})`,
      'data-base-x': x.toFixed(2),
      'data-base-y': y.toFixed(2),
      'data-w-px': m.width.toFixed(2),
      'data-h-px': m.height.toFixed(2),
    }, parent);

    // Outer card rect carries .tj-ov-chip-bg so live overlap verification audits Border Portals identically to chips
    createSvgEl(doc, 'rect', {
      class: 'tj-ov-chip-bg',
      x: (-hw).toFixed(2),
      y: (-hh).toFixed(2),
      width: m.width.toFixed(2),
      height: m.height.toFixed(2),
      rx: m.rx.toFixed(2),
      fill: 'rgba(255, 251, 242, 0.96)',
      stroke: tint,
      'stroke-width': '1.35',
      'vector-effect': 'non-scaling-stroke',
    }, g);

    createSvgEl(doc, 'rect', {
      class: 'tj-ov-chip-accent',
      x: (-hw).toFixed(2),
      y: (-hh).toFixed(2),
      width: '5',
      height: m.height.toFixed(2),
      rx: '2',
      fill: tint,
    }, g);

    const t1 = createSvgEl(doc, 'text', {
      x: (-hw + 12).toFixed(2),
      y: (portalMeta.line2 ? -hh + 15.5 : 3.8).toFixed(2),
      'text-anchor': 'start',
      'font-size': '10.8',
      'font-weight': '700',
      fill: tint,
    }, g);
    t1.textContent = portalMeta.line1;

    if (portalMeta.line2) {
      const t2 = createSvgEl(doc, 'text', {
        x: (-hw + 12).toFixed(2),
        y: (-hh + 33).toFixed(2),
        'text-anchor': 'start',
        'font-size': '10.4',
        'font-weight': '600',
        fill: '#2b2622',
      }, g);
      t2.textContent = portalMeta.line2;
    }

    return g;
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
   * Supports multiple beats sharing the same year via original array order (_idx).
   */
  function computeSettledPatches(referenceYear, currentBeat, volumeBeats, windowYears = SETTLED_WINDOW_YEARS) {
    const resolvedCurrent = currentBeat ? resolveBeatBaseMapYear(currentBeat) : null;
    const effectiveRefYear = Number.isInteger(resolvedCurrent) ? resolvedCurrent : referenceYear;
    if (!Number.isInteger(effectiveRefYear) || !Array.isArray(volumeBeats)) {
      return [];
    }
    const currentPatchIds = new Set(
      (currentBeat && Array.isArray(currentBeat.territoryPatches) ? currentBeat.territoryPatches : [])
        .map((p) => p && p.id)
        .filter(Boolean)
    );
    const currentBeatId = currentBeat && currentBeat.id ? currentBeat.id : null;

    const sorted = [];
    for (let idx = 0; idx < volumeBeats.length; idx++) {
      const b = volumeBeats[idx];
      const mapYear = resolveBeatBaseMapYear(b);
      if (b && mapYear !== null) {
        sorted.push({ beat: b, mapYear, _idx: idx });
      }
    }
    sorted.sort(
      (a, b) =>
        (a.mapYear - b.mapYear) ||
        ((Number.isInteger(a.beat.year) ? a.beat.year : 0) - (Number.isInteger(b.beat.year) ? b.beat.year : 0)) ||
        (a._idx - b._idx)
    );

    const currentIdx = currentBeat
      ? sorted.findIndex((entry) =>
          currentBeatId ? entry.beat.id === currentBeatId : entry.beat === currentBeat
        )
      : -1;

    const byId = new Map();
    for (let i = 0; i < sorted.length; i++) {
      const pastBeat = sorted[i].beat;
      const pastMapYear = sorted[i].mapYear;
      if (currentBeatId && pastBeat.id === currentBeatId) continue;
      if (currentBeat && pastBeat === currentBeat) continue;
      const dt = effectiveRefYear - pastMapYear;
      if (dt < 0 || dt > windowYears) continue;
      if (currentBeat && dt === 0 && !(currentIdx >= 0 && i < currentIdx)) continue;
      if (!Array.isArray(pastBeat.territoryPatches)) continue;

      for (let j = 0; j < pastBeat.territoryPatches.length; j++) {
        const p = pastBeat.territoryPatches[j];
        if (!p || p.mode !== 'polygon' || !Array.isArray(p.polygon) || p.polygon.length < 3) continue;
        if (p.fromFaction && p.toFaction && p.fromFaction === p.toFaction) continue;
        if (currentPatchIds.has(p.id)) continue;
        if (Number.isInteger(p.settledUntilYear) && effectiveRefYear > p.settledUntilYear) continue;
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
   * Supports same-year later beats when rendering a beat directly (referenceYearOverride === null).
   */
  function computePreConquestMasks(currentBeat, volumeBeats, windowYears = SPOILER_WINDOW_YEARS, referenceYearOverride = null) {
    const refYear = Number.isInteger(referenceYearOverride)
      ? referenceYearOverride
      : resolveBeatBaseMapYear(currentBeat);
    if (refYear === null || !Array.isArray(volumeBeats)) {
      return [];
    }
    const currentPatchIds = new Set(
      (currentBeat && Array.isArray(currentBeat.territoryPatches) ? currentBeat.territoryPatches : [])
        .map((p) => p && p.id)
        .filter(Boolean)
    );
    const currentBeatId = currentBeat && currentBeat.id ? currentBeat.id : null;
    const currentIdx = currentBeat
      ? volumeBeats.findIndex((b) => b && (currentBeatId ? b.id === currentBeatId : b === currentBeat))
      : -1;

    const masks = [];
    const seenIds = new Set();
    for (let i = 0; i < volumeBeats.length; i++) {
      const futureBeat = volumeBeats[i];
      const futureMapYear = resolveBeatBaseMapYear(futureBeat);
      if (!futureBeat || futureMapYear === null) continue;
      if (currentBeatId && futureBeat.id === currentBeatId) continue;
      if (currentBeat && futureBeat === currentBeat) continue;
      const dt = futureMapYear - refYear;
      if (dt < 0 || dt > windowYears) continue;
      if (dt === 0 && !(referenceYearOverride === null && currentIdx >= 0 && i > currentIdx)) continue;
      if (!Array.isArray(futureBeat.territoryPatches)) continue;

      for (let j = 0; j < futureBeat.territoryPatches.length; j++) {
        const p = futureBeat.territoryPatches[j];
        if (!p || p.mode !== 'polygon' || !Array.isArray(p.polygon) || p.polygon.length < 3) continue;
        if (p.fromFaction && p.toFaction && p.fromFaction === p.toFaction) continue;
        if (currentPatchIds.has(p.id) || seenIds.has(p.id)) continue;
        if (Number.isInteger(p.prespoilerFromYear) && refYear < p.prespoilerFromYear) continue;
        seenIds.add(p.id);
        masks.push({
          id: `prespoiler_${p.id}`,
          sourcePatchId: p.id,
          futureYear: futureMapYear,
          _beatIdx: i,
          _patchIdx: j,
          faction: p.fromFaction,
          tint: getFactionTint(p.fromFaction),
          polygon: p.polygon,
        });
      }
    }
    // Paint farthest-future prespoilers first so the nearest future beat's pre-conquest owner wins
    masks.sort((a, b) => (b.futureYear - a.futureYear) || (b._beatIdx - a._beatIdx) || (a._patchIdx - b._patchIdx));
    return masks.map(({ _beatIdx, _patchIdx, ...entry }) => entry);
  }

  /**
   * Deduplicate non-empty SVG path strings for the boolean-union <mask id="tj-polity-cutout-mask">.
   */
  function buildPolityCutoutPaths(pathDList) {
    if (!Array.isArray(pathDList) || pathDList.length === 0) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < pathDList.length; i++) {
      const d = typeof pathDList[i] === 'string' ? pathDList[i].trim() : '';
      if (!d || seen.has(d)) continue;
      seen.add(d);
      out.push(d);
    }
    return out;
  }

  function buildPolityCutoutPath(pathDList) {
    const unique = buildPolityCutoutPaths(pathDList);
    if (unique.length === 0) return '';
    return `${CUTOUT_WORLD_RECT} ${unique.join(' ')}`;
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

  function hasElClass(el, cls) {
    if (!el || !cls) return false;
    if (el.classList && typeof el.classList.contains === 'function') {
      return el.classList.contains(cls);
    }
    const raw = typeof el.getAttribute === 'function' ? el.getAttribute('class') || '' : '';
    return raw.split(/\s+/).includes(cls);
  }

  function addElClass(el, cls) {
    if (!el || !cls) return;
    if (el.classList && typeof el.classList.add === 'function') {
      el.classList.add(cls);
      return;
    }
    if (typeof el.getAttribute === 'function' && typeof el.setAttribute === 'function') {
      const parts = (el.getAttribute('class') || '').split(/\s+/).filter(Boolean);
      if (!parts.includes(cls)) {
        parts.push(cls);
        el.setAttribute('class', parts.join(' '));
      }
    }
  }

  function removeElClass(el, cls) {
    if (!el || !cls) return;
    if (el.classList && typeof el.classList.remove === 'function') {
      el.classList.remove(cls);
      return;
    }
    if (typeof el.getAttribute === 'function' && typeof el.setAttribute === 'function') {
      const parts = (el.getAttribute('class') || '').split(/\s+/).filter((c) => c && c !== cls);
      el.setAttribute('class', parts.join(' '));
    }
  }

  function estWide(str, fontPx, letterSpacing = 0) {
    if (!str) return 0;
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      const isWide =
        (code >= 0x2e80 && code <= 0x9fff) ||
        (code >= 0xf900 && code <= 0xfaff) ||
        (code >= 0xff00 && code <= 0xffef);
      w += (isWide ? fontPx : fontPx * 0.56) + letterSpacing;
    }
    return w;
  }

  function computeOverlayPixelScale(camera, viewportWidth) {
    if (!camera || !Number.isFinite(camera.w) || camera.w <= 0) {
      return 0.26;
    }
    const vw =
      Number.isFinite(viewportWidth) && viewportWidth > 0
        ? viewportWidth
        : typeof window !== 'undefined' && Number.isFinite(window.innerWidth) && window.innerWidth > 0
          ? window.innerWidth
          : 1280;
    const raw = camera.w / Math.max(320, vw);
    return Math.max(0.12, Math.min(0.55, raw));
  }

  function computeUpstreamTypographyScale(camera, viewportWidth) {
    const camW = camera && Number.isFinite(camera.w) && camera.w > 0 ? camera.w : 1000;
    const z = 1000 / camW;
    const vw =
      Number.isFinite(viewportWidth) && viewportWidth > 0
        ? viewportWidth
        : typeof window !== 'undefined' && Number.isFinite(window.innerWidth) && window.innerWidth > 0
          ? window.innerWidth
          : 1280;
    const mobileTypoBoost = vw <= 640 ? 1.46 : vw <= 900 ? 1.22 : 1.0;
    return (1 / Math.sqrt(z)) * mobileTypoBoost;
  }

  function computeChipMetricsPx(label, kind) {
    const isPlace = kind === 'place';
    const isArrow = kind === 'arrow';
    const fontSize = isArrow ? 11.2 : 11.0;
    const height = 17.5;
    const padX = isPlace ? 5.0 : 5.5;
    const accentW = isPlace ? 0 : 2.6;
    const str = String(label || '');
    let units = 0;
    for (let i = 0; i < str.length; i++) {
      units += str.charCodeAt(i) > 127 ? 1.0 : 0.58;
    }
    const textW = units * fontSize;
    const leftPad = isPlace ? padX : 2.5 + accentW + 3.8;
    const rightPad = padX;
    const width = Math.max(isPlace ? 26 : 30, textW + leftPad + rightPad);
    return {
      fontSize,
      width,
      height,
      padX,
      leftPad,
      rightPad,
      accentW,
      rx: isPlace ? 8.5 : 4.0,
      textCenterX: isPlace ? 0 : (leftPad - rightPad) * 0.5,
    };
  }

  function appendScaledChip(doc, parent, x, y, text, opts = {}) {
    const kind = opts.kind || 'arrow';
    const svgPerPx = Number.isFinite(opts.svgPerPx) && opts.svgPerPx > 0 ? opts.svgPerPx : 0.26;
    const m = opts.metrics || computeChipMetricsPx(text, kind);
    const stroke = opts.stroke || '#3d3934';
    const isPlace = kind === 'place';
    const fill = opts.bg || (isPlace ? 'rgba(255, 252, 245, 0.92)' : 'rgba(255, 252, 245, 0.90)');
    const strokeOpacity = opts.strokeOpacity !== undefined ? opts.strokeOpacity : isPlace ? 1 : 0.72;

    const g = createSvgEl(doc, 'g', {
      class: opts.className || 'tj-ov-badge',
      transform: `translate(${x.toFixed(2)}, ${y.toFixed(2)}) scale(${svgPerPx.toFixed(4)})`,
      'data-base-x': x.toFixed(2),
      'data-base-y': y.toFixed(2),
      'data-w-px': m.width.toFixed(2),
      'data-h-px': m.height.toFixed(2),
    }, parent);

    // Outer pill rect is inserted before any accent bar so DOM queries for the first <rect> read full chip bounds
    createSvgEl(doc, 'rect', {
      class: 'tj-ov-chip-bg',
      x: (-m.width * 0.5).toFixed(2),
      y: (-m.height * 0.5).toFixed(2),
      width: m.width.toFixed(2),
      height: m.height.toFixed(2),
      rx: m.rx.toFixed(2),
      fill,
      stroke,
      'stroke-opacity': String(strokeOpacity),
      'stroke-width': String(opts.strokeWidth !== undefined ? opts.strokeWidth : 1),
      'vector-effect': 'non-scaling-stroke',
    }, g);

    if (m.accentW > 0) {
      createSvgEl(doc, 'rect', {
        class: 'tj-ov-chip-accent',
        x: (-m.width * 0.5 + 2.5).toFixed(2),
        y: (-m.height * 0.5 + 3.0).toFixed(2),
        width: m.accentW.toFixed(2),
        height: (m.height - 6.0).toFixed(2),
        rx: (m.accentW * 0.5).toFixed(2),
        fill: stroke,
      }, g);
    }

    const t = createSvgEl(doc, 'text', {
      x: m.textCenterX.toFixed(2),
      y: (m.fontSize * 0.34).toFixed(2),
      'text-anchor': 'middle',
      'font-size': m.fontSize.toFixed(2),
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

  function suppressDuplicateBaseCities(doc, activePlaces) {
    const result = { suppressedCount: 0, suppressedNames: [] };
    if (!doc || typeof doc.querySelectorAll !== 'function') return result;

    const prevSuppressed = doc.querySelectorAll('#grp-settlements .settlement-node.tj-base-suppressed');
    for (let i = 0; i < prevSuppressed.length; i++) {
      removeElClass(prevSuppressed[i], 'tj-base-suppressed');
    }

    const places = Array.isArray(activePlaces) ? activePlaces : [];
    if (places.length === 0) return result;

    const activeNameSet = new Set();
    const activePts = [];
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      if (!p) continue;
      if (typeof p.name === 'string' && p.name.trim()) {
        activeNameSet.add(p.name.trim());
      }
      if (isValidCoordTuple(p.pt)) {
        activePts.push(p.pt);
      }
    }

    const nodes = doc.querySelectorAll('#grp-settlements .settlement-node');
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      if (!node) continue;
      const ds = node.dataset || {};
      const nameEl = typeof node.querySelector === 'function' ? node.querySelector('.name') : null;
      const domName = nameEl && typeof nameEl.textContent === 'string' ? nameEl.textContent.trim() : '';
      const dsName =
        (typeof ds.name === 'string' && ds.name.trim()) ||
        (typeof node.getAttribute === 'function' && (node.getAttribute('data-name') || '').trim()) ||
        '';
      const dsAncient =
        (typeof ds.ancient === 'string' && ds.ancient.trim()) ||
        (typeof node.getAttribute === 'function' && (node.getAttribute('data-ancient') || '').trim()) ||
        '';
      const resolvedName = dsName || domName || dsAncient;

      let matched =
        (dsName && activeNameSet.has(dsName)) ||
        (domName && activeNameSet.has(domName)) ||
        (dsAncient && activeNameSet.has(dsAncient));

      if (!matched && activePts.length > 0 && typeof node.getAttribute === 'function') {
        const sx = parseFloat(node.getAttribute('data-x'));
        const sy = parseFloat(node.getAttribute('data-y'));
        if (Number.isFinite(sx) && Number.isFinite(sy)) {
          for (let j = 0; j < activePts.length; j++) {
            if (Math.hypot(sx - activePts[j][0], sy - activePts[j][1]) <= 4.5) {
              matched = true;
              break;
            }
          }
        }
      }

      if (matched) {
        addElClass(node, 'tj-base-suppressed');
        result.suppressedCount++;
        if (resolvedName) result.suppressedNames.push(resolvedName);
      }
    }

    return result;
  }

  function collectBaseMapObstacles(doc, camera, viewportWidth, svgPerPx) {
    const obstacles = [];
    if (!doc) return obstacles;
    const byId = (id) =>
      typeof doc.getElementById === 'function'
        ? doc.getElementById(id)
        : typeof doc.querySelector === 'function'
          ? doc.querySelector(`#${id}`)
          : null;

    const s = computeUpstreamTypographyScale(camera, viewportWidth);
    const svg = byId('atlas-svg');

    const grpPolities = byId('grp-polity-labels');
    if (grpPolities && !hasElClass(grpPolities, 'is-hidden') && typeof grpPolities.querySelectorAll === 'function') {
      const caps = grpPolities.querySelectorAll('.polity-caption');
      for (let i = 0; i < caps.length; i++) {
        const node = caps[i];
        if (!node || hasElClass(node, 'is-crowded-hidden')) continue;
        const cx = parseFloat(node.getAttribute('data-x'));
        const cy = parseFloat(node.getAttribute('data-y'));
        if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
        const text = (node.textContent || '').trim();
        if (!text) continue;
        const isNeighbor = hasElClass(node, 'neighbor');
        const isProtectorate = hasElClass(node, 'protectorate');
        const isRival = hasElClass(node, 'rival');
        const cssFontPx = isNeighbor ? 14 : isProtectorate ? 12 : isRival ? 15 : 19;
        const ls = isNeighbor ? 2.0 : isProtectorate ? 1.4 : isRival ? 2.4 : 3.2;
        let hw;
        let hh;
        if (node.getAttribute('data-tj-wrapped') === '1') {
          let bbox = null;
          if (typeof node.getBBox === 'function') {
            try {
              const b = node.getBBox();
              if (b && Number.isFinite(b.width) && b.width > 0 && Number.isFinite(b.height) && b.height > 0) {
                bbox = b;
              }
            } catch (_) {}
          }
          if (bbox) {
            hw = (bbox.width * 0.5 + 3.5) * s;
            hh = (bbox.height * 0.5 + 2.5) * s;
          } else {
            const parts = splitParentheticalCaption(text);
            if (parts) {
              const w1 = estWide(parts.main, cssFontPx, parts.main.length > 1 ? ls : 0);
              const subPx = cssFontPx * 0.68;
              const w2 = estWide(parts.sub, subPx, subPx * 0.06);
              hw = (Math.max(w1, w2) * 0.5 + 3.5) * s;
              hh = (cssFontPx * 1.15 + 2.5) * s;
            } else {
              hw = (estWide(text, cssFontPx, ls) * 0.5 + 3.5) * s;
              hh = (cssFontPx * 0.56 + 2.5) * s;
            }
          }
        } else {
          hw = (estWide(text, cssFontPx, ls) * 0.5 + 3.5) * s;
          hh = (cssFontPx * 0.56 + 2.5) * s;
        }
        obstacles.push({
          kind: 'polity',
          minX: cx - hw,
          minY: cy - hh,
          maxX: cx + hw,
          maxY: cy + hh,
          text,
        });
      }
    }

    const grpSettlements = byId('grp-settlements');
    if (grpSettlements && !hasElClass(grpSettlements, 'is-hidden') && typeof grpSettlements.querySelectorAll === 'function') {
      const showTier2 = Boolean(svg && hasElClass(svg, 'is-zoomed-cities'));
      const showPasses = Boolean(svg && hasElClass(svg, 'is-zoomed-passes'));
      const showCorridors = !(svg && hasElClass(svg, 'is-corridors-hidden'));
      const nodes = grpSettlements.querySelectorAll('.settlement-node');
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (
          !node ||
          hasElClass(node, 'is-label-crowded') ||
          hasElClass(node, 'tj-base-suppressed') ||
          hasElClass(node, 'is-polity-covered')
        ) {
          continue;
        }
        const isPass = hasElClass(node, 'is-pass');
        const isT2 = hasElClass(node, 'is-tier2');
        if (isT2 && !showTier2 && !hasElClass(node, 'is-trace-city')) continue;
        if (isPass && (!showCorridors || (!showPasses && !hasElClass(node, 'is-pass-trace')))) continue;

        const cx = parseFloat(node.getAttribute('data-x'));
        const cy = parseFloat(node.getAttribute('data-y'));
        if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;

        const ds = node.dataset || {};
        const dir =
          ds.appliedDir ||
          ds.chosenDir ||
          ds.prefAlign ||
          node.getAttribute('data-applied-dir') ||
          node.getAttribute('data-chosen-dir') ||
          node.getAttribute('data-pref-align') ||
          'r';
        const tier =
          ds.tier ||
          node.getAttribute('data-tier') ||
          (hasElClass(node, 'is-capital') ? '0' : isT2 ? '2' : isPass ? 'pass' : '1');
        const nameEl = typeof node.querySelector === 'function' ? node.querySelector('.name') : null;
        const text =
          (nameEl && typeof nameEl.textContent === 'string' && nameEl.textContent.trim()) ||
          (ds.name && ds.name.trim()) ||
          (ds.ancient && ds.ancient.trim()) ||
          '';

        const dotR = 4.2 * s;
        obstacles.push({
          kind: 'settlement',
          minX: cx - dotR,
          minY: cy - dotR,
          maxX: cx + dotR,
          maxY: cy + dotR,
          text,
        });

        if (text) {
          const f1 = tier === '0' ? 9.6 : tier === '2' ? 7.6 : tier === 'pass' ? 7.4 : 8.2;
          const wLocal = estWide(text, f1, 0.45) + 7;
          let minX;
          let minY;
          let maxX;
          let maxY;
          if (dir === 'l') {
            minX = cx - (5.5 + wLocal) * s;
            minY = cy - 5.5 * s;
            maxX = cx - 3.5 * s;
            maxY = cy + 5.5 * s;
          } else if (dir === 'b') {
            minX = cx - wLocal * 0.52 * s;
            minY = cy + 2.2 * s;
            maxX = cx + wLocal * 0.52 * s;
            maxY = cy + 12.5 * s;
          } else if (dir === 't') {
            minX = cx - wLocal * 0.52 * s;
            minY = cy - 13.5 * s;
            maxX = cx + wLocal * 0.52 * s;
            maxY = cy - 2.2 * s;
          } else {
            minX = cx + 3.5 * s;
            minY = cy - 5.5 * s;
            maxX = cx + (5.5 + wLocal) * s;
            maxY = cy + 5.5 * s;
          }
          obstacles.push({ kind: 'settlement', minX, minY, maxX, maxY, text });
        }
      }
    }

    const grpRegions = byId('grp-region-labels');
    if (grpRegions && !hasElClass(grpRegions, 'is-hidden') && typeof grpRegions.querySelectorAll === 'function') {
      const regs = grpRegions.querySelectorAll('.region-caption');
      for (let i = 0; i < regs.length; i++) {
        const node = regs[i];
        if (!node || hasElClass(node, 'is-crowded-hidden')) continue;
        const cx = parseFloat(node.getAttribute('data-x'));
        const cy = parseFloat(node.getAttribute('data-y'));
        if (!Number.isFinite(cx) || !Number.isFinite(cy)) continue;
        const text = (node.textContent || '').trim();
        if (!text) continue;
        const hw = (estWide(text, 9, 0.8) * 0.5 + 3) * s;
        const hh = (9 * 0.56 + 2.5) * s;
        obstacles.push({
          kind: 'region',
          minX: cx - hw,
          minY: cy - hh,
          maxX: cx + hw,
          maxY: cy + hh,
          text,
        });
      }
    }

    void svgPerPx;
    return obstacles;
  }

  function sampleArrowShaftObstacles(arrowGeoms, svgPerPx) {
    const obstacles = [];
    if (!Array.isArray(arrowGeoms) || arrowGeoms.length === 0) return obstacles;
    const scale = Number.isFinite(svgPerPx) && svgPerPx > 0 ? svgPerPx : 0.26;
    const half = 4.5 * scale;
    for (let i = 0; i < arrowGeoms.length; i++) {
      const geom = arrowGeoms[i];
      if (!geom || typeof geom.samplePoint !== 'function') continue;
      for (let k = 1; k <= 14; k++) {
        const pt = geom.samplePoint(k / 15);
        if (!isValidCoordTuple(pt)) continue;
        const pPrev = geom.samplePoint((k - 0.5) / 15);
        const pNext = geom.samplePoint((k + 0.5) / 15);
        obstacles.push({
          kind: 'shaft',
          arrowIdx: i,
          minX: pt[0] - half,
          minY: pt[1] - half,
          maxX: pt[0] + half,
          maxY: pt[1] + half,
          segX1: isValidCoordTuple(pPrev) ? pPrev[0] : pt[0],
          segY1: isValidCoordTuple(pPrev) ? pPrev[1] : pt[1],
          segX2: isValidCoordTuple(pNext) ? pNext[0] : pt[0],
          segY2: isValidCoordTuple(pNext) ? pNext[1] : pt[1],
          segPad: half,
        });
      }
    }
    return obstacles;
  }

  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
    const d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);

    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
      return true;
    }

    const eps = 1e-9;
    const onSeg = (px, py, qx, qy, rx, ry) =>
      rx >= Math.min(px, qx) - eps &&
      rx <= Math.max(px, qx) + eps &&
      ry >= Math.min(py, qy) - eps &&
      ry <= Math.max(py, qy) + eps;

    if (Math.abs(d1) <= eps && onSeg(ax, ay, bx, by, cx, cy)) return true;
    if (Math.abs(d2) <= eps && onSeg(ax, ay, bx, by, dx, dy)) return true;
    if (Math.abs(d3) <= eps && onSeg(cx, cy, dx, dy, ax, ay)) return true;
    if (Math.abs(d4) <= eps && onSeg(cx, cy, dx, dy, bx, by)) return true;
    return false;
  }

  function segmentIntersectsBoxFast(x1, y1, x2, y2, minX, minY, maxX, maxY, pad) {
    const bx0 = minX - pad;
    const bx1 = maxX + pad;
    const by0 = minY - pad;
    const by1 = maxY + pad;
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;

    if (Math.abs(dx) < 1e-12) {
      if (x1 < bx0 || x1 > bx1) return false;
    } else {
      let r = (bx0 - x1) / dx;
      let r2 = (bx1 - x1) / dx;
      if (r > r2) {
        const tmp = r;
        r = r2;
        r2 = tmp;
      }
      if (r > t0) t0 = r;
      if (r2 < t1) t1 = r2;
      if (t0 > t1) return false;
    }

    if (Math.abs(dy) < 1e-12) {
      if (y1 < by0 || y1 > by1) return false;
    } else {
      let r = (by0 - y1) / dy;
      let r2 = (by1 - y1) / dy;
      if (r > r2) {
        const tmp = r;
        r = r2;
        r2 = tmp;
      }
      if (r > t0) t0 = r;
      if (r2 < t1) t1 = r2;
      if (t0 > t1) return false;
    }

    return t0 <= t1;
  }

  function createMulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function staticObstacleWeight(kind) {
    if (kind === 'ring') return 3500;
    if (kind === 'shaft') return 2000;
    return 2400;
  }

  function computeCandidateStaticPenalty(item, box, obstacles, invScaleSq, svgPerPx) {
    let cost = 0;
    let rawOvPx2 = 0;
    const padBase = 1.0 * svgPerPx;
    const baseBox = {
      minX: box.minX - padBase,
      minY: box.minY - padBase,
      maxX: box.maxX + padBase,
      maxY: box.maxY + padBase,
    };
    const minDimPx = Math.min(item.boxW, item.boxH) / svgPerPx;

    for (let k = 0; k < obstacles.length; k++) {
      const obs = obstacles[k];
      if (!obs) continue;
      if (obs.ownerId && obs.ownerId === item.id) continue;

      const isBase = obs.kind === 'polity' || obs.kind === 'settlement' || obs.kind === 'region';
      const queryBox = isBase ? baseBox : box;
      const areaSvg = boxOverlapArea(queryBox, obs);
      let ovPx2 = areaSvg * invScaleSq;

      if (ovPx2 === 0 && obs.kind === 'shaft' && Number.isFinite(obs.segX1)) {
        if (
          segmentIntersectsBoxFast(
            obs.segX1,
            obs.segY1,
            obs.segX2,
            obs.segY2,
            box.minX,
            box.minY,
            box.maxX,
            box.maxY,
            obs.segPad || 4.5 * svgPerPx
          )
        ) {
          // Guard against narrow chips slipping between adjacent 1/15 sample squares on long shafts at tight zoom
          ovPx2 = minDimPx * 9.0;
        }
      }

      if (ovPx2 > 0) {
        cost += staticObstacleWeight(obs.kind) * ovPx2;
        const rawArea = isBase ? boxOverlapArea(box, obs) * invScaleSq : ovPx2;
        rawOvPx2 += rawArea;
      }
    }

    return { cost, rawOvPx2 };
  }

  function solveLabelsSA(items, staticObstacles, options = {}) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const svgPerPx =
      Number.isFinite(options.svgPerPx) && options.svgPerPx > 0 ? options.svgPerPx : 0.26;
    const invScaleSq = 1 / (svgPerPx * svgPerPx);
    const halfPairPad = 1.0 * svgPerPx;
    const obstacles = Array.isArray(staticObstacles) ? staticObstacles : [];
    const n = items.length;

    const prepared = new Array(n);
    for (let i = 0; i < n; i++) {
      const item = items[i];
      const rawCands =
        Array.isArray(item.candidates) && item.candidates.length > 0
          ? item.candidates
          : [
              {
                x: item.primaryX || 0,
                y: item.primaryY || 0,
                anchorX: item.primaryX || 0,
                anchorY: item.primaryY || 0,
                distPx: 0,
                preferPenalty: 0,
              },
            ];
      const cands = new Array(rawCands.length);
      for (let c = 0; c < rawCands.length; c++) {
        const rc = rawCands[c];
        const box = makeBox(rc.x, rc.y, item.boxW, item.boxH, 0);
        const paddedBox = makeBox(rc.x, rc.y, item.boxW, item.boxH, halfPairPad);
        const stat = computeCandidateStaticPenalty(item, box, obstacles, invScaleSq, svgPerPx);
        const distPx = Number.isFinite(rc.distPx)
          ? rc.distPx
          : Math.hypot(rc.x - rc.anchorX, rc.y - rc.anchorY) / svgPerPx;
        const preferPenalty = Number.isFinite(rc.preferPenalty) ? rc.preferPenalty : 0;
        const [tx, ty] = computeLeaderTargetOnBoxEdge(rc.anchorX, rc.anchorY, rc.x, rc.y, item.boxW, item.boxH);
        const edgeDistPx = Math.hypot(tx - rc.anchorX, ty - rc.anchorY) / svgPerPx;
        const leaderActive = item.kind === 'place' ? edgeDistPx > 11 : distPx > 22;

        cands[c] = {
          x: rc.x,
          y: rc.y,
          anchorX: rc.anchorX,
          anchorY: rc.anchorY,
          distPx,
          edgeDistPx,
          box,
          paddedBox,
          unaryCost: stat.cost + 1.15 * distPx + preferPenalty,
          staticOvPx2: stat.rawOvPx2,
          hasStaticHit: stat.cost > 0,
          leaderActive,
          lx1: rc.anchorX,
          ly1: rc.anchorY,
          lx2: tx,
          ly2: ty,
        };
      }
      prepared[i] = { item, cands };
    }

    const pairCost = (ci, cj) => {
      let cost = 0;
      const ov = boxOverlapArea(ci.paddedBox, cj.paddedBox);
      if (ov > 0) {
        cost += 5000 * ov * invScaleSq;
      }
      if (ci.leaderActive && cj.leaderActive) {
        const sameAnchor =
          Math.abs(ci.lx1 - cj.lx1) < 1e-4 && Math.abs(ci.ly1 - cj.ly1) < 1e-4;
        if (!sameAnchor && segmentsIntersect(ci.lx1, ci.ly1, ci.lx2, ci.ly2, cj.lx1, cj.ly1, cj.lx2, cj.ly2)) {
          cost += 650;
        }
      }
      return cost;
    };

    // Greedy initialization: place arrows/patches and larger chips first
    const initOrder = Array.from({ length: n }, (_, i) => i).sort((a, b) => {
      const ka = items[a].kind === 'place' ? 1 : 0;
      const kb = items[b].kind === 'place' ? 1 : 0;
      if (ka !== kb) return ka - kb;
      const areaA = items[a].boxW * items[a].boxH;
      const areaB = items[b].boxW * items[b].boxH;
      if (Math.abs(areaB - areaA) > 1e-6) return areaB - areaA;
      return a - b;
    });

    const cur = new Int32Array(n);
    const placedMask = new Uint8Array(n);
    for (let oi = 0; oi < n; oi++) {
      const i = initOrder[oi];
      const cands = prepared[i].cands;
      let bestC = 0;
      let bestE = Infinity;
      for (let c = 0; c < cands.length; c++) {
        const ci = cands[c];
        let e = ci.unaryCost;
        for (let j = 0; j < n; j++) {
          if (!placedMask[j]) continue;
          e += pairCost(ci, prepared[j].cands[cur[j]]);
        }
        if (e < bestE) {
          bestE = e;
          bestC = c;
        }
      }
      cur[i] = bestC;
      placedMask[i] = 1;
    }

    let curEnergy = 0;
    for (let i = 0; i < n; i++) {
      const ci = prepared[i].cands[cur[i]];
      curEnergy += ci.unaryCost;
      for (let j = i + 1; j < n; j++) {
        curEnergy += pairCost(ci, prepared[j].cands[cur[j]]);
      }
    }

    const best = new Int32Array(cur);
    let bestEnergy = curEnergy;

    const deltaSingle = (i, newC) => {
      const oldC = cur[i];
      if (newC === oldC) return 0;
      const cOld = prepared[i].cands[oldC];
      const cNew = prepared[i].cands[newC];
      let d = cNew.unaryCost - cOld.unaryCost;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const cj = prepared[j].cands[cur[j]];
        d += pairCost(cNew, cj) - pairCost(cOld, cj);
      }
      return d;
    };

    const seed = Number.isInteger(options.seed) ? options.seed : 0x51a7f319;
    const rng = createMulberry32(seed);
    const iters = Number.isInteger(options.maxIterations)
      ? Math.max(0, options.maxIterations)
      : Math.min(480, Math.max(120, n * 48));
    const tStart = 120;
    const tEnd = 0.5;
    const cool = iters > 1 ? Math.pow(tEnd / tStart, 1 / (iters - 1)) : 1;
    let temp = tStart;

    for (let step = 0; step < iters; step++) {
      const doPairMove = n >= 2 && rng() < 0.2;
      if (!doPairMove) {
        const i = Math.floor(rng() * n);
        const cLen = prepared[i].cands.length;
        if (cLen > 1) {
          let newC = Math.floor(rng() * (cLen - 1));
          if (newC >= cur[i]) newC++;
          const dE = deltaSingle(i, newC);
          if (dE <= 0 || rng() < Math.exp(-dE / temp)) {
            cur[i] = newC;
            curEnergy += dE;
            if (curEnergy < bestEnergy) {
              bestEnergy = curEnergy;
              best.set(cur);
            }
          }
        }
      } else {
        const evalPairDelta = (a, newA, b, newB) => {
          const oldA = prepared[a].cands[cur[a]];
          const oldB = prepared[b].cands[cur[b]];
          const candA = prepared[a].cands[newA];
          const candB = prepared[b].cands[newB];
          let dE =
            candA.unaryCost -
            oldA.unaryCost +
            (candB.unaryCost - oldB.unaryCost) +
            (pairCost(candA, candB) - pairCost(oldA, oldB));
          for (let k = 0; k < n; k++) {
            if (k === a || k === b) continue;
            const ck = prepared[k].cands[cur[k]];
            dE += pairCost(candA, ck) - pairCost(oldA, ck) + pairCost(candB, ck) - pairCost(oldB, ck);
          }
          return dE;
        };

        const bestCandForB = (a, candA, b) => {
          const candsB = prepared[b].cands;
          let bestB = cur[b];
          let bestVal = Infinity;
          for (let cb = 0; cb < candsB.length; cb++) {
            const c = candsB[cb];
            let v = c.unaryCost + pairCost(candA, c);
            for (let k = 0; k < n; k++) {
              if (k === a || k === b) continue;
              v += pairCost(c, prepared[k].cands[cur[k]]);
            }
            if (v < bestVal) {
              bestVal = v;
              bestB = cb;
            }
          }
          return bestB;
        };

        let idxA = -1;
        let idxB = -1;
        let pairCount = 0;
        for (let a = 0; a < n; a++) {
          const ca = prepared[a].cands[cur[a]];
          for (let b = a + 1; b < n; b++) {
            if (pairCost(ca, prepared[b].cands[cur[b]]) > 0) {
              pairCount++;
              if (rng() * pairCount < 1) {
                idxA = a;
                idxB = b;
              }
            }
          }
        }

        let newA = -1;
        let newB = -1;

        if (idxA >= 0) {
          newA = Math.floor(rng() * prepared[idxA].cands.length);
          newB =
            rng() < 0.5
              ? bestCandForB(idxA, prepared[idxA].cands[newA], idxB)
              : Math.floor(rng() * prepared[idxB].cands.length);
        } else {
          // Conflict-directed swap: if a label hits a static obstacle because a neighbor occupies its clean slot, move both together
          let staticHitCount = 0;
          for (let a = 0; a < n; a++) {
            if (prepared[a].cands[cur[a]].hasStaticHit) {
              staticHitCount++;
              if (rng() * staticHitCount < 1) idxA = a;
            }
          }
          if (idxA >= 0) {
            const candsA = prepared[idxA].cands;
            const curStatic = candsA[cur[idxA]].staticOvPx2;
            const betterA = [];
            for (let c = 0; c < candsA.length; c++) {
              if (c !== cur[idxA] && candsA[c].staticOvPx2 < curStatic) betterA.push(c);
            }
            if (betterA.length > 0) {
              newA = betterA[Math.floor(rng() * betterA.length)];
              const candA = candsA[newA];
              let blockerCount = 0;
              for (let b = 0; b < n; b++) {
                if (b === idxA) continue;
                if (pairCost(candA, prepared[b].cands[cur[b]]) > 0) {
                  blockerCount++;
                  if (rng() * blockerCount < 1) idxB = b;
                }
              }
              if (idxB >= 0) {
                newB = bestCandForB(idxA, candA, idxB);
              }
            }
          }
          if (idxA < 0 || idxB < 0) {
            idxA = Math.floor(rng() * n);
            idxB = Math.floor(rng() * (n - 1));
            if (idxB >= idxA) idxB++;
            newA = Math.floor(rng() * prepared[idxA].cands.length);
            newB = Math.floor(rng() * prepared[idxB].cands.length);
          }
        }

        if (newA >= 0 && newB >= 0 && (newA !== cur[idxA] || newB !== cur[idxB])) {
          const dE = evalPairDelta(idxA, newA, idxB, newB);
          if (dE <= 0 || rng() < Math.exp(-dE / temp)) {
            cur[idxA] = newA;
            cur[idxB] = newB;
            curEnergy += dE;
            if (curEnergy < bestEnergy) {
              bestEnergy = curEnergy;
              best.set(cur);
            }
          }
        }
      }
      temp *= cool;
    }

    // Final deterministic greedy coordinate-descent + single-blocker swap polish from global best
    cur.set(best);
    curEnergy = bestEnergy;
    for (let pass = 0; pass < 2; pass++) {
      let improved = false;
      for (let i = 0; i < n; i++) {
        const cands = prepared[i].cands;
        let bestLocalC = cur[i];
        let bestLocalDelta = 0;
        for (let c = 0; c < cands.length; c++) {
          if (c === cur[i]) continue;
          const d = deltaSingle(i, c);
          if (d < bestLocalDelta - 1e-9) {
            bestLocalDelta = d;
            bestLocalC = c;
          }
        }
        if (bestLocalC !== cur[i]) {
          cur[i] = bestLocalC;
          curEnergy += bestLocalDelta;
          improved = true;
        }
      }
      if (!improved) break;
    }

    for (let i = 0; i < n; i++) {
      const ci = prepared[i].cands[cur[i]];
      let hasConflict = ci.hasStaticHit;
      if (!hasConflict) {
        for (let j = 0; j < n; j++) {
          if (j !== i && pairCost(ci, prepared[j].cands[cur[j]]) > 0) {
            hasConflict = true;
            break;
          }
        }
      }
      if (!hasConflict) continue;

      const candsI = prepared[i].cands;
      let bestSwapDelta = -1e-6;
      let bestSwap = null;
      for (let c = 0; c < candsI.length; c++) {
        if (c === cur[i] || candsI[c].staticOvPx2 >= ci.staticOvPx2 && ci.hasStaticHit) continue;
        const candI = candsI[c];
        let blocker = -1;
        let blockerCount = 0;
        for (let j = 0; j < n; j++) {
          if (j === i) continue;
          if (pairCost(candI, prepared[j].cands[cur[j]]) > 0) {
            blocker = j;
            blockerCount++;
            if (blockerCount > 1) break;
          }
        }
        if (blockerCount !== 1) continue;
        const candsJ = prepared[blocker].cands;
        const oldI = prepared[i].cands[cur[i]];
        const oldJ = candsJ[cur[blocker]];
        for (let cj = 0; cj < candsJ.length; cj++) {
          const candJ = candsJ[cj];
          let dE =
            candI.unaryCost -
            oldI.unaryCost +
            (candJ.unaryCost - oldJ.unaryCost) +
            (pairCost(candI, candJ) - pairCost(oldI, oldJ));
          for (let k = 0; k < n; k++) {
            if (k === i || k === blocker) continue;
            const ck = prepared[k].cands[cur[k]];
            dE += pairCost(candI, ck) - pairCost(oldI, ck) + pairCost(candJ, ck) - pairCost(oldJ, ck);
          }
          if (dE < bestSwapDelta) {
            bestSwapDelta = dE;
            bestSwap = [c, blocker, cj];
          }
        }
      }
      if (bestSwap) {
        cur[i] = bestSwap[0];
        cur[bestSwap[1]] = bestSwap[2];
        curEnergy += bestSwapDelta;
      }
    }
    best.set(cur);

    const lodHidden = new Uint8Array(n);
    const computeOverlapPx2 = (i) => {
      const ci = prepared[i].cands[best[i]];
      let ov = ci.staticOvPx2;
      for (let j = 0; j < n; j++) {
        if (j === i || lodHidden[j]) continue;
        ov += boxOverlapArea(ci.box, prepared[j].cands[best[j]].box) * invScaleSq;
      }
      return ov;
    };

    if (n >= 8) {
      for (let guard = 0; guard < n; guard++) {
        let worstIdx = -1;
        let worstRatio = 0.35;
        for (let i = 0; i < n; i++) {
          if (lodHidden[i]) continue;
          const item = items[i];
          if (item.kind !== 'place' || item.isEndpoint) continue;
          const areaPx2 = Math.max(1e-6, item.boxW * item.boxH * invScaleSq);
          const ratio = computeOverlapPx2(i) / areaPx2;
          if (ratio > worstRatio) {
            worstRatio = ratio;
            worstIdx = i;
          }
        }
        if (worstIdx < 0) break;
        lodHidden[worstIdx] = 1;
      }
    }

    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const cIdx = best[i];
      const chosen = prepared[i].cands[cIdx];
      out[i] = {
        id: items[i].id,
        x: chosen.x,
        y: chosen.y,
        anchorX: chosen.anchorX,
        anchorY: chosen.anchorY,
        distPx: chosen.distPx,
        box: chosen.box,
        overlapPx2: computeOverlapPx2(i),
        lodHidden: Boolean(lodHidden[i]),
        candidateIdx: cIdx,
      };
    }
    return out;
  }

  function buildPlaceCandidates(pt, metricsPx, svgPerPx) {
    const hwPx = metricsPx.width * 0.5;
    const hhPx = metricsPx.height * 0.5;
    const rings = [
      { straightY: 7.5, straightX: 8.5, diag: 5.5, basePen: 0 },
      { straightY: 17.5, straightX: 18.5, diag: 13.5, basePen: 6.0 },
      { straightY: 31.0, straightX: 32.0, diag: 28.0, basePen: 14.0 },
    ];
    const cands = [];
    for (let ri = 0; ri < rings.length; ri++) {
      const r = rings[ri];
      const offsetsPx = [
        [0, -(hhPx + r.straightY), 0.0],
        [0, hhPx + r.straightY, 0.2],
        [hwPx + r.straightX, 0, 0.4],
        [-(hwPx + r.straightX), 0, 0.45],
        [hwPx + r.diag, -(hhPx + r.diag), 0.75],
        [-(hwPx + r.diag), -(hhPx + r.diag), 0.8],
        [hwPx + r.diag, hhPx + r.diag, 0.85],
        [-(hwPx + r.diag), hhPx + r.diag, 0.9],
      ];
      for (let oi = 0; oi < offsetsPx.length; oi++) {
        const [dxPx, dyPx, dirPen] = offsetsPx[oi];
        const x = pt[0] + dxPx * svgPerPx;
        const y = pt[1] + dyPx * svgPerPx;
        cands.push({
          x,
          y,
          anchorX: pt[0],
          anchorY: pt[1],
          distPx: Math.hypot(dxPx, dyPx),
          preferPenalty: r.basePen + dirPen,
        });
      }
    }
    return cands;
  }

  function buildArrowCandidates(geom, itemStub, staticObstacles, svgPerPx) {
    const invScaleSq = 1 / (svgPerPx * svgPerPx);
    const sampleTs = [0.5, 0.36, 0.64, 0.26, 0.74];
    const sides = [1, -1];
    const normalDistsPx = [15, 24, 35, 48, 64];
    const tangShiftsPx = [0, 18, -18];
    const primary = geom.samplePoint(0.5);
    const posSide = [];
    const negSide = [];
    let seq = 0;

    for (let ti = 0; ti < sampleTs.length; ti++) {
      const t = sampleTs[ti];
      const [ax, ay] = geom.samplePoint(t);
      const [nx, ny] = geom.sampleNormal(t);
      const tx = -ny;
      const ty = nx;
      for (let si = 0; si < sides.length; si++) {
        const side = sides[si];
        for (let di = 0; di < normalDistsPx.length; di++) {
          const dPx = normalDistsPx[di];
          for (let ki = 0; ki < tangShiftsPx.length; ki++) {
            const tangPx = tangShiftsPx[ki];
            const x = ax + (nx * side * dPx + tx * tangPx) * svgPerPx;
            const y = ay + (ny * side * dPx + ty * tangPx) * svgPerPx;
            const distPx = Math.hypot(dPx, tangPx);
            const primDistPx = Math.hypot(x - primary[0], y - primary[1]) / svgPerPx;
            const preferPenalty =
              ti * 1.4 + (side > 0 ? 0 : 1.0) + (tangPx === 0 ? 0 : 1.6) + primDistPx * 0.18;
            const box = makeBox(x, y, itemStub.boxW, itemStub.boxH, 0);
            const stat = computeCandidateStaticPenalty(itemStub, box, staticObstacles, invScaleSq, svgPerPx);
            const entry = {
              x,
              y,
              anchorX: ax,
              anchorY: ay,
              distPx,
              preferPenalty,
              dPx,
              sortScore: stat.cost + 1.15 * distPx + preferPenalty,
              seq: seq++,
            };
            if (side > 0) posSide.push(entry);
            else negSide.push(entry);
          }
        }
      }
    }

    const cmp = (a, b) => (a.sortScore !== b.sortScore ? a.sortScore - b.sortScore : a.seq - b.seq);
    posSide.sort(cmp);
    negSide.sort(cmp);

    // Preserve candidates on both sides and far radii so SA always retains escape routes when another label occupies one side
    const pickSide = (arr, limit) => {
      const chosen = arr.slice(0, Math.min(limit, arr.length));
      const hasFar = chosen.some((c) => c.dPx >= 48);
      if (!hasFar && chosen.length === limit) {
        const farCand = arr.find((c) => c.dPx >= 48);
        if (farCand) chosen[chosen.length - 1] = farCand;
      }
      return chosen;
    };

    const selected = [...pickSide(posSide, 14), ...pickSide(negSide, 14)];
    selected.sort(cmp);
    return selected.slice(0, 28).map((c) => ({
      x: c.x,
      y: c.y,
      anchorX: c.anchorX,
      anchorY: c.anchorY,
      distPx: c.distPx,
      preferPenalty: c.preferPenalty,
    }));
  }

  function buildPatchCandidates(anchors, itemStub, staticObstacles, svgPerPx, includeZeroCenter) {
    const invScaleSq = 1 / (svgPerPx * svgPerPx);
    const offsetsPx = [0, 15, 26, 40, 56];
    const raw = [];
    let seq = 0;

    if (includeZeroCenter && anchors.length > 0) {
      const c0 = anchors[0];
      const box = makeBox(c0.anchorX, c0.anchorY, itemStub.boxW, itemStub.boxH, 0);
      const stat = computeCandidateStaticPenalty(itemStub, box, staticObstacles, invScaleSq, svgPerPx);
      raw.push({
        x: c0.anchorX,
        y: c0.anchorY,
        anchorX: c0.anchorX,
        anchorY: c0.anchorY,
        distPx: 0,
        preferPenalty: 0,
        sortScore: stat.cost,
        seq: seq++,
      });
    }

    for (let ai = 0; ai < anchors.length; ai++) {
      const anc = anchors[ai];
      for (let di = 0; di < offsetsPx.length; di++) {
        const dPx = offsetsPx[di];
        if (dPx === 0 && includeZeroCenter) continue;
        const x = anc.anchorX + anc.nx * dPx * svgPerPx;
        const y = anc.anchorY + anc.ny * dPx * svgPerPx;
        const distPx = dPx;
        const preferPenalty = ai * 0.5 + (dPx === 0 ? 0 : 0.4);
        const box = makeBox(x, y, itemStub.boxW, itemStub.boxH, 0);
        const stat = computeCandidateStaticPenalty(itemStub, box, staticObstacles, invScaleSq, svgPerPx);
        raw.push({
          x,
          y,
          anchorX: anc.anchorX,
          anchorY: anc.anchorY,
          distPx,
          preferPenalty,
          sortScore: stat.cost + 1.15 * distPx + preferPenalty,
          seq: seq++,
        });
      }
    }

    raw.sort((a, b) => (a.sortScore !== b.sortScore ? a.sortScore - b.sortScore : a.seq - b.seq));
    return raw.slice(0, 24).map((c) => ({
      x: c.x,
      y: c.y,
      anchorX: c.anchorX,
      anchorY: c.anchorY,
      distPx: c.distPx,
      preferPenalty: c.preferPenalty,
    }));
  }

  function nowMs() {
    return typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now();
  }

  function renderBeatIntoGroups(beat, ctx) {
    const t0 = nowMs();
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
      camera = null,
      viewportWidth,
      baseMapObstacles = null,
      preserveBaseTerritory = false,
    } = ctx;

    const svgPerPx = Number.isFinite(ctx.svgPerPx)
      ? ctx.svgPerPx
      : computeOverlayPixelScale(camera, viewportWidth);

    if (!preserveBaseTerritory) {
      clearGroup(baseTerritoryGroup);
    }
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
      portalCount: 0,
      cutoutPaths: [],
      warnings: [],
      placeNodesByName: new Map(),
      asyncPendingPlaces: [],
      activePlaces: [],
      svgPerPx,
      layoutMs: 0,
      labelPlacements: [],
    };

    if (!beat || !projector) {
      suppressDuplicateBaseCities(doc, []);
      if (overlayRoot) {
        overlayRoot.setAttribute('data-beat-id', '');
        overlayRoot.setAttribute('data-settled-count', '0');
        overlayRoot.setAttribute('data-patch-count', '0');
        overlayRoot.setAttribute('data-prespoiler-count', '0');
        overlayRoot.setAttribute('data-arrow-count', '0');
        overlayRoot.setAttribute('data-place-count', '0');
        overlayRoot.setAttribute('data-portal-count', '0');
      }
      return summary;
    }

    const beatPlaces = Array.isArray(beat.places) ? beat.places : [];
    const beatYear = beat.year;
    const effectiveMapYear = resolveBeatBaseMapYear(beat) || beatYear;
    const baseHost = baseTerritoryGroup || patchesGroup;

    const validPlaces = [];
    const inBoundsPlaces = [];
    const validPlaceByIndex = new Map();
    const offMapPortalsBySide = new Map();

    function ensureOffMapPortal(side) {
      const key = side || 'west';
      if (!offMapPortalsBySide.has(key)) {
        offMapPortalsBySide.set(key, {
          side: key,
          entries: [],
          exitPts: [],
          headlineKm: 0,
          tint: '#a4432c',
        });
      }
      return offMapPortalsBySide.get(key);
    }

    for (let i = 0; i < beatPlaces.length; i++) {
      const p = beatPlaces[i];
      if (!p || !p.name) continue;
      const r = resolvePlaceCoordSync(p.name, beatPlaces, beatYear, resolvePlaceFn);
      if (r.coord) {
        const pt = projectCoordSafe(projector, r.coord);
        if (pt) {
          const inBounds = isPointInMapSafeBounds(pt, MAP_SAFE_BOUNDS);
          const entry = { index: i, id: `place_${i}`, place: p, coord: r.coord, pt, inBounds };
          validPlaces.push(entry);
          validPlaceByIndex.set(i, entry);
          if (inBounds) {
            inBoundsPlaces.push(entry);
            summary.activePlaces.push({ name: p.name, pt });
          } else {
            const cl = clampPointToMapSafeBounds(pt, MAP_SAFE_BOUNDS);
            const portal = ensureOffMapPortal(cl.side);
            const remKm = computeOffMapGreatCircleKm(projector, [cl.x, cl.y], r.coord);
            portal.entries.push({
              name: p.name,
              coord: r.coord,
              pt,
              borderPt: [cl.x, cl.y],
              remKm,
              modern: p.modern || '',
            });
          }
        }
      }
    }

    // Suppress overlapping base-map settlements BEFORE harvesting base-map obstacles
    suppressDuplicateBaseCities(doc, summary.activePlaces);

    if (!preserveBaseTerritory) {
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
          'data-static-fill': mask.tint,
          fill: mask.tint,
          stroke: 'none',
        }, baseHost);
        summary.preSpoilerCount++;
      }

      const settledList = computeSettledPatches(effectiveMapYear, beat, volumeBeats);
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
          'data-static-fill': item.tint,
          fill: item.tint,
          stroke: 'none',
        }, baseHost);
        summary.settledCount++;
      }
    }

    const endpointNames = new Set();
    const pendingLabels = [];
    const arrowGeoms = [];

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

        if (!preserveBaseTerritory) {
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
        }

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
          const metricsPx = computeChipMetricsPx(patch.label, 'patch');
          const [cx, cy] = geom.centroid;
          const diag = Math.SQRT1_2;
          pendingLabels.push({
            id: `patch_${i}`,
            kind: 'patch',
            isEndpoint: true,
            label: patch.label,
            metricsPx,
            boxW: metricsPx.width * svgPerPx,
            boxH: metricsPx.height * svgPerPx,
            primaryX: cx,
            primaryY: cy,
            groupEl: g,
            className: 'tj-ov-patch-label',
            strokeColor: '#b5452f',
            textColor: '#2b2622',
            bgColor: 'rgba(255, 252, 245, 0.92)',
            patchAnchors: [
              { anchorX: cx, anchorY: cy, nx: 0, ny: 1 },
              { anchorX: cx, anchorY: cy, nx: 0, ny: -1 },
              { anchorX: cx, anchorY: cy, nx: 1, ny: 0 },
              { anchorX: cx, anchorY: cy, nx: -1, ny: 0 },
              { anchorX: cx, anchorY: cy, nx: diag, ny: diag },
              { anchorX: cx, anchorY: cy, nx: -diag, ny: diag },
              { anchorX: cx, anchorY: cy, nx: diag, ny: -diag },
              { anchorX: cx, anchorY: cy, nx: -diag, ny: -diag },
            ],
            includeZeroCenter: true,
          });
        }
        summary.patchCount++;
      } else if (patch.mode === 'halo' && patch.centerPlace) {
        endpointNames.add(patch.centerPlace.trim());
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
        if (!isPointInMapSafeBounds(pt, MAP_SAFE_BOUNDS)) {
          const cl = clampPointToMapSafeBounds(pt, MAP_SAFE_BOUNDS);
          const portal = ensureOffMapPortal(cl.side);
          const remKm = computeOffMapGreatCircleKm(projector, [cl.x, cl.y], resolved.coord);
          if (!portal.entries.some((e) => e.name === patch.centerPlace)) {
            portal.entries.push({
              name: patch.centerPlace,
              coord: resolved.coord,
              pt,
              borderPt: [cl.x, cl.y],
              remKm,
            });
          }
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
          const metricsPx = computeChipMetricsPx(patch.label, 'halo');
          const gapY = (metricsPx.height * 0.5 + 4) * svgPerPx;
          const gapX = (metricsPx.width * 0.5 + 4) * svgPerPx;
          const diag = Math.SQRT1_2;
          const gapD = Math.max(gapY, (metricsPx.height * 0.5 + 5) * svgPerPx);
          pendingLabels.push({
            id: `halo_${i}`,
            kind: 'halo',
            isEndpoint: true,
            label: patch.label,
            metricsPx,
            boxW: metricsPx.width * svgPerPx,
            boxH: metricsPx.height * svgPerPx,
            primaryX: pt[0],
            primaryY: pt[1] + radius + gapY,
            groupEl: g,
            className: 'tj-ov-halo-label',
            strokeColor: toTint,
            textColor: toTint,
            bgColor: 'rgba(255, 252, 245, 0.92)',
            patchAnchors: [
              { anchorX: pt[0], anchorY: pt[1] + radius + gapY, nx: 0, ny: 1 },
              { anchorX: pt[0], anchorY: pt[1] - radius - gapY, nx: 0, ny: -1 },
              { anchorX: pt[0] + radius + gapX, anchorY: pt[1], nx: 1, ny: 0 },
              { anchorX: pt[0] - radius - gapX, anchorY: pt[1], nx: -1, ny: 0 },
              { anchorX: pt[0] + (radius + gapD) * diag, anchorY: pt[1] + (radius + gapD) * diag, nx: diag, ny: diag },
              { anchorX: pt[0] - (radius + gapD) * diag, anchorY: pt[1] + (radius + gapD) * diag, nx: -diag, ny: diag },
              { anchorX: pt[0] + (radius + gapD) * diag, anchorY: pt[1] - (radius + gapD) * diag, nx: diag, ny: -diag },
              { anchorX: pt[0] - (radius + gapD) * diag, anchorY: pt[1] - (radius + gapD) * diag, nx: -diag, ny: -diag },
            ],
            includeZeroCenter: false,
          });
        }
        summary.patchCount++;
      }
    }

    const arrows = Array.isArray(beat.arrows) ? beat.arrows : [];
    for (let i = 0; i < arrows.length; i++) {
      const arrow = arrows[i];
      if (!arrow || !arrow.fromPlace || !arrow.toPlace) continue;
      endpointNames.add(arrow.fromPlace.trim());
      endpointNames.add(arrow.toPlace.trim());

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

      const clipInfo = clipSegmentToMapSafeBounds(fromPt, toPt, MAP_SAFE_BOUNDS);
      if (clipInfo && clipInfo.bothOutside) {
        const portal = ensureOffMapPortal(clipInfo.side);
        const targetCoord = toRes.coord;
        const remKm = computeOffMapGreatCircleKm(projector, [clipInfo.x, clipInfo.y], targetCoord);
        if (!portal.entries.some((e) => e.name === arrow.toPlace)) {
          portal.entries.push({
            name: arrow.toPlace,
            coord: targetCoord,
            pt: toPt,
            borderPt: [clipInfo.x, clipInfo.y],
            remKm,
          });
        }
        continue;
      }

      const tint = arrow.tint || '#b5452f';
      const bendSign = i % 2 === 0 ? -1 : 1;

      if (clipInfo && clipInfo.clipped) {
        const clippedFrom = clipInfo.fromOutside ? [clipInfo.x, clipInfo.y] : fromPt;
        const clippedTo = clipInfo.toOutside ? [clipInfo.x, clipInfo.y] : toPt;
        const geom = buildClippedExitArrowGeometry(clippedFrom, clippedTo, { bendSign });
        if (!geom) continue;
        arrowGeoms.push(geom);

        const portal = ensureOffMapPortal(clipInfo.side);
        portal.tint = tint;
        portal.exitPts.push([clipInfo.x, clipInfo.y]);
        const offCoord = clipInfo.toOutside ? toRes.coord : fromRes.coord;
        const offName = clipInfo.toOutside ? arrow.toPlace : arrow.fromPlace;
        const offRemKm = computeOffMapGreatCircleKm(projector, [clipInfo.x, clipInfo.y], offCoord);
        if (offRemKm > portal.headlineKm) portal.headlineKm = offRemKm;
        if (!portal.entries.some((e) => e.name === offName)) {
          portal.entries.push({
            name: offName,
            coord: offCoord,
            pt: clipInfo.toOutside ? toPt : fromPt,
            borderPt: [clipInfo.x, clipInfo.y],
            remKm: offRemKm,
          });
        } else {
          for (let k = 0; k < portal.entries.length; k++) {
            if (portal.entries[k].name === offName) {
              portal.entries[k].remKm = offRemKm;
              portal.entries[k].borderPt = [clipInfo.x, clipInfo.y];
            }
          }
        }

        const g = createSvgEl(doc, 'g', {
          class: `tj-ov-arrow tj-ov-arrow-clipped is-phase-${initialPhase}`,
          'data-from': arrow.fromPlace,
          'data-to': arrow.toPlace,
          'data-faction': arrow.faction || '',
          'data-clipped-side': clipInfo.side,
          'data-from-sx': clippedFrom[0].toFixed(2),
          'data-from-sy': clippedFrom[1].toFixed(2),
          'data-to-sx': clippedTo[0].toFixed(2),
          'data-to-sy': clippedTo[1].toFixed(2),
        }, arrowsGroup);

        const tickSpan = 42 * svgPerPx;
        const isVertEdge = clipInfo.side === 'west' || clipInfo.side === 'east';
        createSvgEl(doc, 'line', {
          class: 'tj-ov-portal-tick',
          x1: (isVertEdge ? clipInfo.x : clipInfo.x - tickSpan).toFixed(2),
          y1: (isVertEdge ? clipInfo.y - tickSpan : clipInfo.y).toFixed(2),
          x2: (isVertEdge ? clipInfo.x : clipInfo.x + tickSpan).toFixed(2),
          y2: (isVertEdge ? clipInfo.y + tickSpan : clipInfo.y).toFixed(2),
          stroke: tint,
          'stroke-opacity': '0.46',
          'stroke-width': '1.35',
          'stroke-dasharray': '4 3',
          'vector-effect': 'non-scaling-stroke',
        }, g);

        const segPairs = [
          [geom.solidPathD, false],
          [geom.dashPathD, true],
        ];
        for (let si = 0; si < segPairs.length; si++) {
          const [dPath, isDash] = segPairs[si];
          const casingAttrs = {
            d: dPath,
            class: 'tj-ov-arrow-casing',
            fill: 'none',
            stroke: 'rgba(255, 250, 240, 0.92)',
            'stroke-width': '4.8',
            'stroke-linecap': 'round',
            'vector-effect': 'non-scaling-stroke',
          };
          const shaftAttrs = {
            d: dPath,
            class: 'tj-ov-arrow-shaft',
            fill: 'none',
            stroke: tint,
            'stroke-width': '2.4',
            'stroke-linecap': 'round',
            'vector-effect': 'non-scaling-stroke',
          };
          if (isDash) {
            casingAttrs['stroke-dasharray'] = '7 5';
            shaftAttrs['stroke-dasharray'] = '7 5';
          }
          createSvgEl(doc, 'path', casingAttrs, g);
          createSvgEl(doc, 'path', shaftAttrs, g);
        }

        const headG = createSvgEl(doc, 'g', {
          class: 'tj-ov-portal-head',
          transform: `translate(${geom.tip[0].toFixed(2)}, ${geom.tip[1].toFixed(2)}) rotate(${geom.tipAngleDeg.toFixed(2)}) scale(${svgPerPx.toFixed(4)})`,
          'data-base-x': geom.tip[0].toFixed(2),
          'data-base-y': geom.tip[1].toFixed(2),
          'data-rot-deg': geom.tipAngleDeg.toFixed(2),
        }, g);

        createSvgEl(doc, 'polygon', {
          points: '2,0 -9,-5.2 -6.5,0 -9,5.2',
          class: 'tj-ov-arrow-head',
          fill: tint,
          stroke: '#fffaf0',
          'stroke-width': '1',
          'stroke-linejoin': 'round',
        }, headG);

        createSvgEl(doc, 'polyline', {
          points: '-11.5,-4.8 -6.5,0 -11.5,4.8',
          fill: 'none',
          stroke: tint,
          'stroke-width': '1.8',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }, headG);

        if (arrow.label) {
          const metricsPx = computeChipMetricsPx(arrow.label, 'arrow');
          const mid = geom.samplePoint(0.46);
          pendingLabels.push({
            id: `arrow_${i}`,
            kind: 'arrow',
            isEndpoint: true,
            label: arrow.label,
            metricsPx,
            boxW: metricsPx.width * svgPerPx,
            boxH: metricsPx.height * svgPerPx,
            primaryX: mid[0],
            primaryY: mid[1],
            groupEl: g,
            className: 'tj-ov-arrow-label',
            strokeColor: tint,
            textColor: '#2b2622',
            bgColor: 'rgba(255, 252, 245, 0.90)',
            geom,
          });
        }
        summary.arrowCount++;
        continue;
      }

      const geom = buildCurvedArrowGeometry(fromPt, toPt, { bendSign });
      if (!geom) continue;
      arrowGeoms.push(geom);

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
        const metricsPx = computeChipMetricsPx(arrow.label, 'arrow');
        const mid = geom.samplePoint(0.5);
        pendingLabels.push({
          id: `arrow_${i}`,
          kind: 'arrow',
          isEndpoint: true,
          label: arrow.label,
          metricsPx,
          boxW: metricsPx.width * svgPerPx,
          boxH: metricsPx.height * svgPerPx,
          primaryX: mid[0],
          primaryY: mid[1],
          groupEl: g,
          className: 'tj-ov-arrow-label',
          strokeColor: tint,
          textColor: '#2b2622',
          bgColor: 'rgba(255, 252, 245, 0.90)',
          geom,
        });
      }
      summary.arrowCount++;
    }

    const markerScaleStr = svgPerPx.toFixed(4);
    for (let i = 0; i < beatPlaces.length; i++) {
      const place = beatPlaces[i];
      if (!place || !place.name) continue;
      const vp = validPlaceByIndex.get(i);
      if (!vp) {
        const res = resolvePlaceCoordSync(place.name, beatPlaces, beatYear, resolvePlaceFn);
        if (!res.coord) {
          summary.warnings.push(res.warning || `Unresolved place "${place.name}"`);
          summary.asyncPendingPlaces.push(place.name);
        } else {
          summary.warnings.push(`Projection failed for place "${place.name}"`);
        }
        continue;
      }
      if (!vp.inBounds) {
        continue;
      }

      const pt = vp.pt;
      const status = place.status || 'auto';
      const g = createSvgEl(doc, 'g', {
        class: `tj-ov-place tj-ov-place-${status}`,
        'data-place': place.name,
        'data-status': status,
        'data-lng': vp.coord[0].toFixed(4),
        'data-lat': vp.coord[1].toFixed(4),
        'data-sx': pt[0].toFixed(2),
        'data-sy': pt[1].toFixed(2),
        transform: `translate(${pt[0].toFixed(2)}, ${pt[1].toFixed(2)})`,
      }, placesGroup);

      const markerG = createSvgEl(doc, 'g', {
        class: 'tj-ov-place-marker',
        transform: `scale(${markerScaleStr})`,
      }, g);

      createSvgEl(doc, 'circle', {
        cx: '0',
        cy: '0',
        r: '10',
        class: 'tj-ov-place-pulse',
        fill: 'none',
        stroke: '#b5452f',
        'stroke-width': '1.6',
        'vector-effect': 'non-scaling-stroke',
      }, markerG);

      createSvgEl(doc, 'circle', {
        cx: '0',
        cy: '0',
        r: '6.2',
        class: 'tj-ov-place-ring',
        fill: 'rgba(181, 69, 47, 0.14)',
        stroke: status === 'ambiguous' ? '#c6952b' : '#b5452f',
        'stroke-width': '1.5',
        'stroke-dasharray': status === 'ambiguous' ? '2.5 2' : 'none',
        'vector-effect': 'non-scaling-stroke',
      }, markerG);

      createSvgEl(doc, 'circle', {
        cx: '0',
        cy: '0',
        r: '2.4',
        class: 'tj-ov-place-dot',
        fill: '#b5452f',
        stroke: '#fffaf0',
        'stroke-width': '0.9',
        'vector-effect': 'non-scaling-stroke',
      }, markerG);

      const metricsPx = computeChipMetricsPx(place.name, 'place');
      pendingLabels.push({
        id: vp.id,
        kind: 'place',
        isEndpoint: endpointNames.has(place.name.trim()),
        label: place.name,
        metricsPx,
        boxW: metricsPx.width * svgPerPx,
        boxH: metricsPx.height * svgPerPx,
        primaryX: pt[0],
        primaryY: pt[1],
        pt,
        groupEl: g,
        className: 'tj-ov-place-label',
        strokeColor: status === 'ambiguous' ? '#c6952b' : '#2b4c5e',
        textColor: '#26211c',
        bgColor: 'rgba(255, 252, 245, 0.92)',
      });

      summary.placeNodesByName.set(place.name, g);
      summary.placeCount++;
    }

    // Render Off-Map Border Portals inside safe terrain margins
    for (const [side, portal] of offMapPortalsBySide.entries()) {
      if (!portal.entries.length) continue;
      let anchorX = 0;
      let anchorY = 0;
      if (portal.exitPts.length > 0) {
        for (let k = 0; k < portal.exitPts.length; k++) {
          anchorX += portal.exitPts[k][0];
          anchorY += portal.exitPts[k][1];
        }
        anchorX /= portal.exitPts.length;
        anchorY /= portal.exitPts.length;
      } else {
        for (let k = 0; k < portal.entries.length; k++) {
          anchorX += portal.entries[k].borderPt[0];
          anchorY += portal.entries[k].borderPt[1];
        }
        anchorX /= portal.entries.length;
        anchorY /= portal.entries.length;
      }
      const copy = formatOffMapPortalCopy(side, portal.entries, portal.headlineKm);
      const metricsPx = computePortalCardMetricsPx(copy.line1, copy.line2);
      const boxW = metricsPx.width * svgPerPx;
      const boxH = metricsPx.height * svgPerPx;
      const padIn = 10 * svgPerPx;

      let cardCenterX = anchorX;
      let cardCenterY = anchorY;
      const portalAnchors = [];
      if (side === 'west') {
        const inX = MAP_SAFE_BOUNDS.minX + boxW * 0.5 + padIn;
        const clampedY = Math.max(MAP_SAFE_BOUNDS.minY + boxH * 0.6, Math.min(MAP_SAFE_BOUNDS.maxY - boxH * 0.6, anchorY));
        cardCenterX = inX;
        cardCenterY = clampedY + boxH * 0.5 + 14 * svgPerPx;
        portalAnchors.push(
          { anchorX: inX, anchorY: clampedY + boxH * 0.5 + 14 * svgPerPx, nx: 0, ny: 1 },
          { anchorX: inX, anchorY: clampedY - boxH * 0.5 - 14 * svgPerPx, nx: 0, ny: -1 },
          { anchorX: inX + 22 * svgPerPx, anchorY: clampedY + boxH * 0.5 + 14 * svgPerPx, nx: 1, ny: 0 },
          { anchorX: inX + 22 * svgPerPx, anchorY: clampedY - boxH * 0.5 - 14 * svgPerPx, nx: 1, ny: 0 }
        );
      } else if (side === 'east') {
        const inX = MAP_SAFE_BOUNDS.maxX - boxW * 0.5 - padIn;
        const clampedY = Math.max(MAP_SAFE_BOUNDS.minY + boxH * 0.6, Math.min(MAP_SAFE_BOUNDS.maxY - boxH * 0.6, anchorY));
        cardCenterX = inX;
        cardCenterY = clampedY + boxH * 0.5 + 14 * svgPerPx;
        portalAnchors.push(
          { anchorX: inX, anchorY: clampedY + boxH * 0.5 + 14 * svgPerPx, nx: 0, ny: 1 },
          { anchorX: inX, anchorY: clampedY - boxH * 0.5 - 14 * svgPerPx, nx: 0, ny: -1 },
          { anchorX: inX - 22 * svgPerPx, anchorY: clampedY + boxH * 0.5 + 14 * svgPerPx, nx: -1, ny: 0 }
        );
      } else if (side === 'north') {
        const clampedX = Math.max(MAP_SAFE_BOUNDS.minX + boxW * 0.6, Math.min(MAP_SAFE_BOUNDS.maxX - boxW * 0.6, anchorX));
        const inY = MAP_SAFE_BOUNDS.minY + boxH * 0.5 + padIn;
        cardCenterX = clampedX;
        cardCenterY = inY;
        portalAnchors.push(
          { anchorX: clampedX, anchorY: inY, nx: 0, ny: 1 },
          { anchorX: clampedX + 28 * svgPerPx, anchorY: inY, nx: 1, ny: 0 },
          { anchorX: clampedX - 28 * svgPerPx, anchorY: inY, nx: -1, ny: 0 }
        );
      } else {
        const clampedX = Math.max(MAP_SAFE_BOUNDS.minX + boxW * 0.6, Math.min(MAP_SAFE_BOUNDS.maxX - boxW * 0.6, anchorX));
        const inY = MAP_SAFE_BOUNDS.maxY - boxH * 0.5 - padIn;
        cardCenterX = clampedX;
        cardCenterY = inY;
        portalAnchors.push(
          { anchorX: clampedX, anchorY: inY, nx: 0, ny: -1 },
          { anchorX: clampedX + 28 * svgPerPx, anchorY: inY, nx: 1, ny: 0 },
          { anchorX: clampedX - 28 * svgPerPx, anchorY: inY, nx: -1, ny: 0 }
        );
      }

      const portalG = createSvgEl(doc, 'g', {
        class: `tj-ov-portal tj-ov-portal-${side}`,
        'data-side': side,
        'data-places': copy.names.join(','),
        'data-rem-km': String(copy.km),
        'data-sx': anchorX.toFixed(2),
        'data-sy': anchorY.toFixed(2),
      }, placesGroup);

      if (portal.exitPts.length === 0) {
        const tickSpan = 28 * svgPerPx;
        const isVertEdge = side === 'west' || side === 'east';
        createSvgEl(doc, 'line', {
          class: 'tj-ov-portal-tick',
          x1: (isVertEdge ? anchorX : anchorX - tickSpan).toFixed(2),
          y1: (isVertEdge ? anchorY - tickSpan : anchorY).toFixed(2),
          x2: (isVertEdge ? anchorX : anchorX + tickSpan).toFixed(2),
          y2: (isVertEdge ? anchorY + tickSpan : anchorY).toFixed(2),
          stroke: portal.tint,
          'stroke-opacity': '0.46',
          'stroke-width': '1.35',
          'stroke-dasharray': '4 3',
          'vector-effect': 'non-scaling-stroke',
        }, portalG);
      }

      pendingLabels.push({
        id: `portal_${side}`,
        kind: 'portal',
        isEndpoint: true,
        label: copy.line1,
        line1: copy.line1,
        line2: copy.line2,
        metricsPx,
        boxW,
        boxH,
        primaryX: cardCenterX,
        primaryY: cardCenterY,
        groupEl: portalG,
        className: 'tj-ov-portal-label',
        strokeColor: portal.tint,
        patchAnchors: portalAnchors,
        includeZeroCenter: true,
      });

      for (let k = 0; k < copy.names.length; k++) {
        summary.placeNodesByName.set(copy.names[k], portalG);
      }
      summary.portalCount++;
    }

    if (pendingLabels.length > 0) {
      const baseObs = Array.isArray(baseMapObstacles)
        ? baseMapObstacles
        : collectBaseMapObstacles(doc, camera, viewportWidth, svgPerPx);
      const shaftObs = sampleArrowShaftObstacles(arrowGeoms, svgPerPx);
      const ringObs = [];
      const ownRingR = 6.5 * svgPerPx;
      const clearRingHalf = Math.max(4.5, 9.0 * svgPerPx);
      for (let i = 0; i < inBoundsPlaces.length; i++) {
        const vp = inBoundsPlaces[i];
        ringObs.push({
          kind: 'ring',
          minX: vp.pt[0] - ownRingR,
          minY: vp.pt[1] - ownRingR,
          maxX: vp.pt[0] + ownRingR,
          maxY: vp.pt[1] + ownRingR,
        });
        // Wider clearance box applies to arrows, patches, and other cities while letting this city's chip sit snug at ~15px
        ringObs.push({
          kind: 'ring',
          ownerId: vp.id,
          minX: vp.pt[0] - clearRingHalf,
          minY: vp.pt[1] - clearRingHalf,
          maxX: vp.pt[0] + clearRingHalf,
          maxY: vp.pt[1] + clearRingHalf,
        });
      }
      const staticObstacles = [...baseObs, ...shaftObs, ...ringObs];

      const saItems = pendingLabels.map((meta) => {
        let candidates;
        if (meta.kind === 'place') {
          candidates = buildPlaceCandidates(meta.pt, meta.metricsPx, svgPerPx);
        } else if (meta.kind === 'arrow') {
          candidates = buildArrowCandidates(meta.geom, meta, staticObstacles, svgPerPx);
        } else {
          candidates = buildPatchCandidates(
            meta.patchAnchors,
            meta,
            staticObstacles,
            svgPerPx,
            meta.includeZeroCenter
          );
        }
        return {
          id: meta.id,
          kind: meta.kind,
          isEndpoint: meta.isEndpoint,
          boxW: meta.boxW,
          boxH: meta.boxH,
          primaryX: meta.primaryX,
          primaryY: meta.primaryY,
          candidates,
        };
      });

      const placements = solveLabelsSA(saItems, staticObstacles, { svgPerPx });
      summary.labelPlacements = placements;

      for (let i = 0; i < pendingLabels.length; i++) {
        const meta = pendingLabels[i];
        const p = placements[i];
        if (!p) continue;

        if (meta.kind === 'place') {
          const relX = p.x - meta.pt[0];
          const relY = p.y - meta.pt[1];
          const [edgeX, edgeY] = computeLeaderTargetOnBoxEdge(0, 0, relX, relY, meta.boxW, meta.boxH);
          const edgeDistPx = Math.hypot(edgeX, edgeY) / svgPerPx;
          if (edgeDistPx > 11) {
            const leader = appendLabelLeader(
              doc,
              meta.groupEl,
              0,
              0,
              relX,
              relY,
              meta.boxW,
              meta.boxH,
              meta.strokeColor
            );
            if (p.lodHidden) addElClass(leader, 'is-lod-hidden');
          }
          appendScaledChip(doc, meta.groupEl, relX, relY, meta.label, {
            kind: 'place',
            svgPerPx,
            metrics: meta.metricsPx,
            className: p.lodHidden ? `${meta.className} is-lod-hidden` : meta.className,
            stroke: meta.strokeColor,
            color: meta.textColor,
            bg: meta.bgColor,
            strokeWidth: 1,
          });
        } else if (meta.kind === 'portal') {
          appendPortalCartouche(doc, meta.groupEl, p.x, p.y, meta, svgPerPx);
        } else {
          if (p.distPx > 22) {
            appendLabelLeader(
              doc,
              meta.groupEl,
              p.anchorX,
              p.anchorY,
              p.x,
              p.y,
              meta.boxW,
              meta.boxH,
              meta.strokeColor
            );
          }
          appendScaledChip(doc, meta.groupEl, p.x, p.y, meta.label, {
            kind: meta.kind,
            svgPerPx,
            metrics: meta.metricsPx,
            className: meta.className,
            stroke: meta.strokeColor,
            color: meta.textColor,
            bg: meta.bgColor,
            strokeWidth: 1,
            strokeOpacity: meta.kind === 'arrow' ? 0.72 : 0.78,
          });
        }
      }
    }

    summary.layoutMs = Math.max(0, nowMs() - t0);

    if (overlayRoot) {
      overlayRoot.setAttribute('data-beat-id', beat.id || '');
      overlayRoot.setAttribute('data-year', String(beat.year || ''));
      overlayRoot.setAttribute('data-base-map-year', String(effectiveMapYear || ''));
      if (!preserveBaseTerritory) {
        overlayRoot.setAttribute('data-settled-count', String(summary.settledCount));
        overlayRoot.setAttribute('data-prespoiler-count', String(summary.preSpoilerCount));
      }
      overlayRoot.setAttribute('data-patch-count', String(summary.patchCount));
      overlayRoot.setAttribute('data-arrow-count', String(summary.arrowCount));
      overlayRoot.setAttribute('data-place-count', String(summary.placeCount));
      overlayRoot.setAttribute('data-portal-count', String(summary.portalCount));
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
    cutoutMaskEl: null,
    cutoutHolesGroup: null,
    focusMaskEl: null,
    focusMaskShapesGroup: null,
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
    activeCutoutPaths: [],
    flipPhase: 'after',
    flipTimer: null,
    bootRetryTimer: null,
    flashTimer: null,
    flashCount: 0,
    flashingPatchId: null,
    placeNodesByName: new Map(),
    hoveredPlace: null,
    selectedPlace: null,
    lastSummary: null,
    activePlaces: [],
    lastLayoutScale: 0.26,
    lastLayoutMs: 0,
    inRelayout: false,
    _didRelayoutThisTick: false,
    asyncResolvedCoords: new Map(),
    warnings: [],
    observersBound: false,
  };

  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById('tj-overlay-styles')) return;
    const style = document.createElement('style');
    style.id = 'tj-overlay-styles';
    style.textContent = [
      '#grp-settlements .settlement-node.tj-base-suppressed { pointer-events: none; }',
      '#grp-settlements .settlement-node.tj-base-suppressed .name,',
      '#grp-settlements .settlement-node.tj-base-suppressed .dot,',
      '#grp-settlements .settlement-node.tj-base-suppressed .ring,',
      '#grp-settlements .settlement-node.tj-base-suppressed .cap-ring,',
      '#grp-settlements .settlement-node.tj-base-suppressed .cap-breath-ring,',
      '#grp-settlements .settlement-node.tj-base-suppressed .pass-mark,',
      '#grp-settlements .settlement-node.tj-base-suppressed .pass-gate-icon {',
      '  display: none !important;',
      '}',
      'body.tj-studio-active #grp-ghost-diff {',
      '  display: none !important;',
      '}',
      '#tongjian-base-territory {',
      '  pointer-events: none;',
      '  opacity: 0.38;',
      '  mix-blend-mode: normal;',
      '}',
      '#atlas-svg.terrain-active #tongjian-base-territory {',
      '  opacity: 0.32;',
      '  mix-blend-mode: multiply;',
      '}',
      '#atlas-svg.has-corridor-focus #tongjian-base-territory {',
      '  opacity: 0.20;',
      '}',
      '#atlas-svg #tongjian-base-territory.has-polity-focus,',
      '#atlas-svg.terrain-active #tongjian-base-territory.has-polity-focus,',
      '#atlas-svg.has-corridor-focus #tongjian-base-territory.has-polity-focus {',
      '  opacity: 0.56 !important;',
      '}',
      '#tongjian-base-territory .polity-shape {',
      '  opacity: 1 !important;',
      '  fill-opacity: 1 !important;',
      '  mix-blend-mode: normal !important;',
      '  stroke: none !important;',
      '  stroke-opacity: 0 !important;',
      '}',
      '#tongjian-base-territory .tj-base-active {',
      '  transition: fill 0.68s cubic-bezier(0.22, 1, 0.36, 1);',
      '}',
      '#tongjian-overlay { pointer-events: none; }',
      '#tongjian-overlay .tj-ov-place { pointer-events: auto; cursor: pointer; }',
      '#tongjian-overlay .tj-ov-portal { pointer-events: auto; cursor: pointer; }',
      '#tongjian-overlay .tj-ov-portal.is-hovered .tj-ov-portal-label .tj-ov-chip-bg,',
      '#tongjian-overlay .tj-ov-portal.is-selected .tj-ov-portal-label .tj-ov-chip-bg {',
      '  stroke-width: 2.1;',
      '  fill: #fff8eb;',
      '}',
      '#tongjian-overlay .tj-ov-place .tj-ov-place-label.is-lod-hidden,',
      '#tongjian-overlay .tj-ov-place .tj-ov-label-leader.is-lod-hidden {',
      '  opacity: 0;',
      '  pointer-events: none;',
      '  transition: opacity 0.16s ease;',
      '}',
      '#tongjian-overlay .tj-ov-place:hover .tj-ov-place-label.is-lod-hidden,',
      '#tongjian-overlay .tj-ov-place.is-hovered .tj-ov-place-label.is-lod-hidden,',
      '#tongjian-overlay .tj-ov-place.is-selected .tj-ov-place-label.is-lod-hidden,',
      '#tongjian-overlay .tj-ov-place:hover .tj-ov-label-leader.is-lod-hidden,',
      '#tongjian-overlay .tj-ov-place.is-hovered .tj-ov-label-leader.is-lod-hidden,',
      '#tongjian-overlay .tj-ov-place.is-selected .tj-ov-label-leader.is-lod-hidden {',
      '  opacity: 1;',
      '}',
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

  function syncPolityMaskAttributes() {
    if (typeof document === 'undefined') return;
    const grpPolities = document.getElementById('grp-polities');
    if (!grpPolities) return;

    const hasMask = state.activeCutoutPaths.length > 0;
    const shapes = grpPolities.querySelectorAll('.polity-shape');
    for (let i = 0; i < shapes.length; i++) {
      shapes[i].removeAttribute('clip-path');
      if (hasMask) {
        shapes[i].setAttribute('mask', 'url(#tj-polity-cutout-mask)');
      } else {
        shapes[i].removeAttribute('mask');
      }
    }
  }

  /**
   * Apply a boolean-union SVG <mask> cutout onto leaf `.polity-shape` paths inside #grp-polities.
   * Painting each polygon black inside a white mask produces an exact geometric union regardless of
   * winding order or overlap count, eliminating even-odd parity inversions.
   */
  function applyPolityCutoutMask(cutoutPaths) {
    state.activeCutoutPaths = buildPolityCutoutPaths(cutoutPaths);
    if (typeof document === 'undefined') return;

    if (state.cutoutHolesGroup) {
      clearGroup(state.cutoutHolesGroup);
      for (let i = 0; i < state.activeCutoutPaths.length; i++) {
        createSvgEl(document, 'path', {
          d: state.activeCutoutPaths[i],
          fill: '#000000',
          stroke: 'none',
        }, state.cutoutHolesGroup);
      }
    }

    syncPolityMaskAttributes();
  }

  const NORMAL_ROLE_MASK_SHADE = {
    terrain: {
      main: '#ffffff',
      rival: '#efefef',
      protectorate: '#afafaf',
    },
    plain: {
      main: '#ffffff',
      rival: '#ebebeb',
      protectorate: '#a1a1a1',
    },
  };

  function collectLiveSnapshotPolityInfo(doc, normFn) {
    const byTitle = new Map();
    const byFid = new Map();
    if (!doc) return { byTitle, byFid };
    const grpPolities = doc.getElementById('grp-polities');
    if (!grpPolities) return { byTitle, byFid };
    const shapes = grpPolities.querySelectorAll('.polity-shape:not(.neighbor)');
    for (let i = 0; i < shapes.length; i++) {
      const el = shapes[i];
      const title = (el.getAttribute('data-polity-title') || '').trim();
      if (!title) continue;
      const fill = (el.getAttribute('fill') || '').trim();
      if (!fill || fill === 'none') continue;
      const role = el.classList.contains('main')
        ? 'main'
        : el.classList.contains('protectorate')
          ? 'protectorate'
          : 'rival';
      const info = { title, fill, role };
      if (!byTitle.has(title)) byTitle.set(title, info);
      const fid = normFn ? normFn(title) : '';
      if (fid && !byFid.has(fid)) byFid.set(fid, info);
    }
    return { byTitle, byFid };
  }

  /**
   * Synchronize each base-territory polygon's fill tint and per-pixel luminance mask against
   * the live upstream #grp-polities snapshot in both normal reading mode (matching main/rival/
   * protectorate fill-opacity) and polity-focus mode (#ffffff focused -> 0.56, #242424 -> ~0.08).
   */
  function syncFocusMask() {
    if (typeof document === 'undefined' || !state.baseTerritoryGroup) return;
    const baseGrp = state.baseTerritoryGroup;
    const svg = document.getElementById('atlas-svg');
    const isFocusedMode = baseGrp.classList.contains('has-polity-focus');
    const isCorridorFocus = Boolean(svg && svg.classList.contains('has-corridor-focus'));
    const isTerrainActive = Boolean(svg && svg.classList.contains('terrain-active'));
    const roleTable = isTerrainActive ? NORMAL_ROLE_MASK_SHADE.terrain : NORMAL_ROLE_MASK_SHADE.plain;

    const focusPolity = isFocusedMode ? (baseGrp.getAttribute('data-focus-polity') || '').trim() : '';
    const focusFid = isFocusedMode ? (baseGrp.getAttribute('data-focus-faction-id') || '').trim() : '';
    const normFn =
      typeof window !== 'undefined' &&
      window.TongjianFactionDrawer &&
      typeof window.TongjianFactionDrawer.normalizeFactionId === 'function'
        ? window.TongjianFactionDrawer.normalizeFactionId
        : null;

    const liveInfo = collectLiveSnapshotPolityInfo(document, normFn);
    const shapes = baseGrp.querySelectorAll('.polity-shape');
    if (state.focusMaskShapesGroup) clearGroup(state.focusMaskShapesGroup);

    const maskEntries = [];
    let needsMask = isFocusedMode;

    for (let i = 0; i < shapes.length; i++) {
      const el = shapes[i];
      const isBefore = el.classList.contains('is-phase-before');
      const owner = (
        el.getAttribute('data-faction') ||
        (isBefore ? el.getAttribute('data-from') : el.getAttribute('data-to')) ||
        el.getAttribute('data-to') ||
        ''
      ).trim();
      const ownerFid = normFn ? normFn(owner) : '';
      const liveMatch =
        (owner && liveInfo.byTitle.get(owner)) ||
        (ownerFid && liveInfo.byFid.get(ownerFid)) ||
        null;

      const fallbackFill = el.classList.contains('tj-base-active')
        ? (isBefore ? el.getAttribute('data-from-tint') : el.getAttribute('data-to-tint'))
        : (el.getAttribute('data-static-fill') || el.getAttribute('fill'));
      const resolvedFill = (liveMatch && liveMatch.fill) || fallbackFill || '';
      if (resolvedFill && el.getAttribute('fill') !== resolvedFill) {
        el.setAttribute('fill', resolvedFill);
        if (el.classList.contains('tj-base-active')) {
          el.setAttribute('stroke', resolvedFill);
        }
      }

      let shade = '#ffffff';
      if (isFocusedMode) {
        if (focusPolity || focusFid) {
          const matched = Boolean(
            (focusFid && ownerFid && ownerFid === focusFid) ||
            (focusPolity && owner === focusPolity)
          );
          el.classList.toggle('is-focused', matched);
        }
        shade = el.classList.contains('is-focused') ? '#ffffff' : '#242424';
      } else if (!isCorridorFocus) {
        const role = liveMatch ? liveMatch.role : 'rival';
        shade = roleTable[role] || roleTable.rival;
        if (shade !== '#ffffff') needsMask = true;
      }

      const d = el.getAttribute('d');
      if (d) maskEntries.push({ d, shade });
    }

    if (needsMask && state.focusMaskEl && state.focusMaskShapesGroup && maskEntries.length > 0) {
      for (let i = 0; i < maskEntries.length; i++) {
        createSvgEl(document, 'path', {
          d: maskEntries[i].d,
          fill: maskEntries[i].shade,
          stroke: 'none',
        }, state.focusMaskShapesGroup);
      }
      baseGrp.setAttribute('mask', 'url(#tj-base-focus-mask)');
    } else {
      baseGrp.removeAttribute('mask');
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

    const grpPolities = document.getElementById('grp-polities');
    if (grpPolities) {
      let syncingPolities = false;
      const polObs = new MutationObserver(() => {
        if (syncingPolities) return;
        syncingPolities = true;
        try {
          if (state.activeCutoutPaths.length > 0) syncPolityMaskAttributes();
          if (
            typeof window !== 'undefined' &&
            window.TongjianFactionDrawer &&
            typeof window.TongjianFactionDrawer.resyncMapPolityFocus === 'function'
          ) {
            window.TongjianFactionDrawer.resyncMapPolityFocus();
          }
          syncFocusMask();
        } finally {
          syncingPolities = false;
        }
      });
      polObs.observe(grpPolities, { childList: true, subtree: true });
    }

    const atlasSvg = document.getElementById('atlas-svg');
    if (atlasSvg) {
      const svgObs = new MutationObserver(() => {
        syncFocusMask();
      });
      svgObs.observe(atlasSvg, { attributes: true, attributeFilter: ['class'] });
    }

    const grpSettlements = document.getElementById('grp-settlements');
    if (grpSettlements) {
      let pendingSettleFrame = null;
      const setObs = new MutationObserver(() => {
        if (state.inRelayout) return;
        suppressDuplicateBaseCities(document, state.activePlaces);
        if (!state.currentBeat || pendingSettleFrame !== null) return;
        const schedule =
          typeof requestAnimationFrame === 'function'
            ? requestAnimationFrame
            : (fn) => setTimeout(fn, 0);
        pendingSettleFrame = schedule(() => {
          pendingSettleFrame = null;
          if (!state.inRelayout && state.currentBeat) {
            relayoutActiveBeat();
          }
        });
      });
      setObs.observe(grpSettlements, { childList: true });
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
          if (typeof keyObs.takeRecords === 'function') keyObs.takeRecords();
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
      syncFocusMask();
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

    // 1. Ensure boolean-union <mask id="tj-polity-cutout-mask"> exists in #atlas-svg > defs
    if (svg && !state.cutoutHolesGroup) {
      let svgDefs = svg.querySelector('defs');
      if (!svgDefs) {
        svgDefs = createSvgEl(document, 'defs', {}, null);
        svg.insertBefore(svgDefs, svg.firstChild);
      }
      let mask = document.getElementById('tj-polity-cutout-mask');
      if (!mask) {
        mask = createSvgEl(document, 'mask', {
          id: 'tj-polity-cutout-mask',
          maskUnits: 'userSpaceOnUse',
          maskContentUnits: 'userSpaceOnUse',
          x: '-2000',
          y: '-2000',
          width: '6000',
          height: '6000',
        }, svgDefs);
        createSvgEl(document, 'rect', {
          x: '-2000',
          y: '-2000',
          width: '6000',
          height: '6000',
          fill: '#ffffff',
        }, mask);
        state.cutoutHolesGroup = createSvgEl(document, 'g', {
          id: 'tj-polity-cutout-holes',
        }, mask);
      } else {
        state.cutoutHolesGroup = mask.querySelector('#tj-polity-cutout-holes') || createSvgEl(document, 'g', {
          id: 'tj-polity-cutout-holes',
        }, mask);
      }
      state.cutoutMaskEl = mask;
    }

    if (svg && !state.focusMaskShapesGroup) {
      let svgDefs = svg.querySelector('defs');
      if (!svgDefs) {
        svgDefs = createSvgEl(document, 'defs', {}, null);
        svg.insertBefore(svgDefs, svg.firstChild);
      }
      let fMask = document.getElementById('tj-base-focus-mask');
      if (!fMask) {
        fMask = createSvgEl(document, 'mask', {
          id: 'tj-base-focus-mask',
          maskUnits: 'userSpaceOnUse',
          maskContentUnits: 'userSpaceOnUse',
          x: '-2000',
          y: '-2000',
          width: '6000',
          height: '6000',
        }, svgDefs);
        state.focusMaskShapesGroup = createSvgEl(document, 'g', {
          id: 'tj-base-focus-shapes',
        }, fMask);
      } else {
        state.focusMaskShapesGroup =
          fMask.querySelector('#tj-base-focus-shapes') ||
          createSvgEl(document, 'g', { id: 'tj-base-focus-shapes' }, fMask);
      }
      state.focusMaskEl = fMask;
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

    const existing = document.getElementById('tongjian-overlay');
    if (existing) {
      state.overlayRoot = existing;
      state.defsGroup = existing.querySelector('#tj-overlay-defs');
      state.patchesGroup = existing.querySelector('#tj-overlay-patches');
      state.arrowsGroup = existing.querySelector('#tj-overlay-arrows');
      state.placesGroup = existing.querySelector('#tj-overlay-places');
      bindUpstreamSyncObservers();
      hookAtlasTypographySync(getAtlasApp());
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
      if (placeEl) {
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
        return;
      }
      const portalEl = e.target && e.target.closest && e.target.closest('.tj-ov-portal');
      if (!portalEl) return;
      e.stopPropagation();
      const rawPlaces = (portalEl.getAttribute('data-places') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const primaryName = rawPlaces.length > 0 ? rawPlaces[rawPlaces.length - 1] : '';
      if (!primaryName) return;
      setSelectedPlace(primaryName);
      if (typeof CustomEvent === 'function') {
        window.dispatchEvent(
          new CustomEvent('tongjian:map-place-click', {
            detail: { placeName: primaryName, beatId: state.currentBeat ? state.currentBeat.id : null },
          })
        );
      }
    });

    bindUpstreamSyncObservers();
    hookAtlasTypographySync(getAtlasApp());
    return true;
  }

  function applyFastZoomScale(svgPerPx) {
    if (!state.overlayRoot) return;
    const scaleStr = svgPerPx.toFixed(4);
    const badges = state.overlayRoot.querySelectorAll(
      '.tj-ov-arrow-label, .tj-ov-patch-label, .tj-ov-halo-label, .tj-ov-place-label, .tj-ov-portal-label'
    );
    for (let i = 0; i < badges.length; i++) {
      const el = badges[i];
      const bx = el.getAttribute('data-base-x');
      const by = el.getAttribute('data-base-y');
      if (bx !== null && by !== null) {
        el.setAttribute('transform', `translate(${bx}, ${by}) scale(${scaleStr})`);
      }
    }
    const portalHeads = state.overlayRoot.querySelectorAll('.tj-ov-portal-head');
    for (let i = 0; i < portalHeads.length; i++) {
      const el = portalHeads[i];
      const bx = el.getAttribute('data-base-x');
      const by = el.getAttribute('data-base-y');
      const rot = el.getAttribute('data-rot-deg') || '0';
      if (bx !== null && by !== null) {
        el.setAttribute('transform', `translate(${bx}, ${by}) rotate(${rot}) scale(${scaleStr})`);
      }
    }
    const markers = state.overlayRoot.querySelectorAll('.tj-ov-place-marker');
    for (let i = 0; i < markers.length; i++) {
      markers[i].setAttribute('transform', `scale(${scaleStr})`);
    }
  }

  function relayoutActiveBeat() {
    if (state.inRelayout || !state.currentBeat || typeof document === 'undefined') return null;
    if (!ensureOverlaySvgDom()) return null;
    const app = getAtlasApp();
    if (!app || !app.projector) return null;

    state.inRelayout = true;
    state._didRelayoutThisTick = true;
    try {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const summary = renderBeatIntoGroups(state.currentBeat, {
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
        initialPhase: state.flipPhase,
        camera: app.camera,
        viewportWidth: vw,
        preserveBaseTerritory: true,
      });

      state.placeNodesByName = summary.placeNodesByName;
      state.activePlaces = summary.activePlaces;
      state.lastLayoutScale = summary.svgPerPx;
      state.lastLayoutMs = summary.layoutMs;
      state.warnings = summary.warnings;
      state.lastSummary = state.lastSummary
        ? Object.assign({}, state.lastSummary, {
            patchCount: summary.patchCount,
            arrowCount: summary.arrowCount,
            placeCount: summary.placeCount,
            portalCount: summary.portalCount,
            warnings: summary.warnings,
            placeNodesByName: summary.placeNodesByName,
            activePlaces: summary.activePlaces,
            svgPerPx: summary.svgPerPx,
            layoutMs: summary.layoutMs,
            labelPlacements: summary.labelPlacements,
          })
        : summary;
      syncPlaceHighlightClasses();
      return summary;
    } finally {
      state.inRelayout = false;
    }
  }

  function estimatePolityLocalHalfSize(node, text, wrappedParts, locale) {
    const isProtectorate = hasElClass(node, 'protectorate');
    const isRival = hasElClass(node, 'rival');
    let fontPx;
    let ls;
    if (locale === 'en') {
      fontPx = isProtectorate ? 9.5 : isRival ? 11 : 13;
      ls = fontPx * (isProtectorate ? 0.02 : 0.04);
    } else {
      fontPx = isProtectorate ? 12 : isRival ? 15 : 19;
      ls = isProtectorate ? 1.2 : isRival ? 2.7 : 3.4;
    }
    if (wrappedParts) {
      const w1 = estWide(wrappedParts.main, fontPx, wrappedParts.main.length > 1 ? ls : 0);
      const subPx = fontPx * 0.68;
      const w2 = estWide(wrappedParts.sub, subPx, subPx * 0.06);
      return {
        halfW: Math.max(w1, w2) * 0.5 + 2.5,
        halfH: fontPx * 1.15 + 2.0,
      };
    }
    return {
      halfW: estWide(text, fontPx, text.length > 1 ? ls : 0) * 0.5 + 2.5,
      halfH: fontPx * 0.58 + 2.0,
    };
  }

  function measurePolityLocalHalfSize(node, fallback) {
    if (node && typeof node.getBBox === 'function') {
      try {
        const b = node.getBBox();
        if (b && Number.isFinite(b.width) && b.width > 0 && Number.isFinite(b.height) && b.height > 0) {
          const reachX = Math.max(b.width * 0.5, Math.abs(b.x), Math.abs(b.x + b.width));
          const reachY = Math.max(b.height * 0.5, Math.abs(b.y), Math.abs(b.y + b.height));
          return {
            halfW: reachX + 2.0,
            halfH: reachY + 1.5,
          };
        }
      } catch (_) {}
    }
    return fallback;
  }

  function updatePolityCaptionTransform(app, node, x, y, s) {
    const xStr = x.toFixed(1);
    const yStr = y.toFixed(1);
    const scaleStr = s.toFixed(3);
    const prefix = `translate(${xStr},${yStr}) scale(`;
    node.setAttribute('data-x', xStr);
    node.setAttribute('data-y', yStr);
    node.setAttribute('transform', `${prefix}${scaleStr})`);
    // Keep upstream's zoomOnly fast-path prefix cache aligned so zooming never snaps back
    if (app && Array.isArray(app._zoomScaleNodes)) {
      for (let k = 0; k < app._zoomScaleNodes.length; k++) {
        if (app._zoomScaleNodes[k] && app._zoomScaleNodes[k].node === node) {
          app._zoomScaleNodes[k].prefix = prefix;
          break;
        }
      }
    }
  }

  function constrainDomesticPolityCaptions(app, opts) {
    if (
      typeof document === 'undefined' ||
      !app ||
      !app.projector ||
      !app.lastRenderedSnap ||
      !Array.isArray(app.lastRenderedSnap.polities)
    ) {
      return 0;
    }
    const grp = document.getElementById('grp-polity-labels');
    if (!grp || typeof grp.querySelectorAll !== 'function') return 0;

    const polities = app.lastRenderedSnap.polities;
    const snapId =
      (app.lastRenderedSnap && (app.lastRenderedSnap.id || app.lastRenderedSnap.year)) ||
      app.currentYear ||
      '';
    const locale = app.locale || 'zh';
    const zoomOnly = Boolean(opts && opts.zoomOnly);
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const fallbackScale = computeUpstreamTypographyScale(app.camera, vw);
    const caps = grp.querySelectorAll('.polity-caption');
    let adjustedCount = 0;

    for (let i = 0; i < caps.length; i++) {
      const node = caps[i];
      if (!node || hasElClass(node, 'neighbor') || !node._polShape) continue;

      const curText = (node.textContent || '').trim();
      if (!curText) continue;

      const hasTspan = Boolean(typeof node.querySelector === 'function' && node.querySelector('tspan'));
      if (node.getAttribute('data-tj-wrapped') === '1' && !hasTspan) {
        node.removeAttribute('data-tj-wrapped');
        node.removeAttribute('data-tj-raw-text');
        delete node.__tjContainKey;
      }
      let isWrapped =
        node.getAttribute('data-tj-wrapped') === '1' &&
        hasTspan &&
        node.getAttribute('data-tj-raw-text') === curText;
      const rawText = isWrapped ? node.getAttribute('data-tj-raw-text') : curText;

      const tf = node.getAttribute('transform') || '';
      const scaleMatch = tf.match(/scale\(\s*([0-9.+-eE]+)\s*\)/);
      const parsedScale = scaleMatch ? parseFloat(scaleMatch[1]) : NaN;
      const s = Number.isFinite(parsedScale) && parsedScale > 0 ? parsedScale : fallbackScale;

      const curX = parseFloat(node.getAttribute('data-x'));
      const curY = parseFloat(node.getAttribute('data-y'));
      const rawBaseX = parseFloat(node.getAttribute('data-base-x'));
      const rawBaseY = parseFloat(node.getAttribute('data-base-y'));
      const baseX = Number.isFinite(rawBaseX) ? rawBaseX : curX;
      const baseY = Number.isFinite(rawBaseY) ? rawBaseY : curY;
      if (!Number.isFinite(baseX) || !Number.isFinite(baseY)) continue;

      const evalScale = Math.max(s, 0.78);
      const containKey = `${snapId}|${locale}|${evalScale.toFixed(2)}`;
      if (zoomOnly && node.__tjContainKey === containKey) {
        const targetX = Number.isFinite(curX) ? curX : baseX;
        const targetY = Number.isFinite(curY) ? curY : baseY;
        const expectedTf = `translate(${targetX.toFixed(1)},${targetY.toFixed(1)}) scale(${s.toFixed(3)})`;
        if (tf !== expectedTf) {
          updatePolityCaptionTransform(app, node, targetX, targetY, s);
        }
        continue;
      }

      const nodeTitle = (
        (node.dataset && node.dataset.polityTitle) ||
        node.getAttribute('data-polity-title') ||
        ''
      ).trim();

      const rivalShapes = [];
      for (let j = 0; j < polities.length; j++) {
        const pol = polities[j];
        if (!pol || pol.role === 'neighbor' || !pol.shape) continue;
        if (pol.shape === node._polShape) continue;
        // _splitPolityLabelParts wraps MultiPolygon primary parts into a new Polygon object
        if (nodeTitle && pol.title === nodeTitle) continue;
        if (
          pol.shape.type === 'MultiPolygon' &&
          Array.isArray(pol.shape.coordinates) &&
          node._polShape.coordinates &&
          pol.shape.coordinates.includes(node._polShape.coordinates)
        ) {
          continue;
        }
        rivalShapes.push(pol.shape);
      }

      const parts = rawText.length >= 5 ? splitParentheticalCaption(rawText) : null;
      if (parts && !isWrapped) {
        const estUnstacked = estimatePolityLocalHalfSize(node, rawText, null, app.locale);
        const unstackedLocal = measurePolityLocalHalfSize(node, estUnstacked);
        const unstackedRes = findContainedPolityLabelPos({
          shape: node._polShape,
          rivalShapes,
          projector: app.projector,
          cx: baseX,
          cy: baseY,
          halfW: (unstackedLocal.halfW * evalScale) / 0.92,
          halfH: unstackedLocal.halfH * evalScale,
        });
        if (unstackedRes.moved || unstackedRes.rivalHits > 0 || unstackedRes.outsideHits > 0) {
          clearGroup(node);
          const t1 = document.createElementNS(SVG_NS, 'tspan');
          t1.setAttribute('x', '0');
          t1.setAttribute('dy', '-0.28em');
          t1.textContent = parts.main;
          const t2 = document.createElementNS(SVG_NS, 'tspan');
          t2.setAttribute('x', '0');
          t2.setAttribute('dy', '1.22em');
          t2.setAttribute('font-size', '0.68em');
          t2.setAttribute('letter-spacing', '0.06em');
          t2.textContent = parts.sub;
          node.appendChild(t1);
          node.appendChild(t2);
          node.setAttribute('data-tj-wrapped', '1');
          node.setAttribute('data-tj-raw-text', rawText);
          isWrapped = true;
        }
      }

      const estFinal = estimatePolityLocalHalfSize(node, rawText, isWrapped ? parts : null, app.locale);
      const finalLocal = measurePolityLocalHalfSize(node, estFinal);
      // Dividing by 0.92 maps the 9-point probe to 100% of the visual box + stroke halo
      const halfW = (finalLocal.halfW * evalScale) / 0.92;
      const halfH = finalLocal.halfH * evalScale;

      const res = findContainedPolityLabelPos({
        shape: node._polShape,
        rivalShapes,
        projector: app.projector,
        cx: baseX,
        cy: baseY,
        halfW,
        halfH,
      });

      if (res.moved) {
        updatePolityCaptionTransform(app, node, res.x, res.y, s);
        node.setAttribute('data-tj-contained', '1');
        adjustedCount++;
      } else if (Number.isFinite(curX) && Number.isFinite(curY)) {
        const drifted = Math.abs(curX - baseX) > 0.2 || Math.abs(curY - baseY) > 0.2;
        if (drifted && node.getAttribute('data-tj-contained') === '1') {
          updatePolityCaptionTransform(app, node, baseX, baseY, s);
          node.removeAttribute('data-tj-contained');
        } else if (drifted && res.rivalHits === 0 && res.outsideHits === 0) {
          const curCheck = findContainedPolityLabelPos({
            shape: node._polShape,
            rivalShapes,
            projector: app.projector,
            cx: curX,
            cy: curY,
            halfW,
            halfH,
          });
          if (curCheck.moved || curCheck.rivalHits > 0 || curCheck.outsideHits > 0) {
            updatePolityCaptionTransform(app, node, baseX, baseY, s);
            node.setAttribute('data-tj-contained', '1');
            adjustedCount++;
          }
        }
      }
      node.__tjContainKey = containKey;
    }

    return adjustedCount;
  }

  function hookAtlasTypographySync(app) {
    if (!app || app.__tjOverlayTypographyHooked) return false;
    app.__tjOverlayTypographyHooked = true;

    if (typeof app._rescaleSvgTypography === 'function') {
      const origRescale = app._rescaleSvgTypography;
      app._rescaleSvgTypography = function (opts) {
        const ret = origRescale.apply(this, arguments);
        constrainDomesticPolityCaptions(this, opts);
        if (state.inRelayout) return ret;
        if (typeof document !== 'undefined') {
          suppressDuplicateBaseCities(document, state.activePlaces);
        }
        if (state.currentBeat) {
          const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
          const svgPerPx = computeOverlayPixelScale(this.camera, vw);
          const prevScale = state.lastLayoutScale || svgPerPx;
          const scaleDrift = Math.abs(svgPerPx - prevScale) / Math.max(0.01, prevScale);
          const settledFlightDrift = !this.flyRaf && !this._cameraSettleTimer && scaleDrift > 0.015;
          if (!opts || !opts.zoomOnly || scaleDrift > 0.12 || settledFlightDrift) {
            relayoutActiveBeat();
          } else {
            applyFastZoomScale(svgPerPx);
          }
        }
        return ret;
      };
    }

    if (typeof app._finishCameraMotion === 'function') {
      const origFinish = app._finishCameraMotion;
      app._finishCameraMotion = function () {
        state._didRelayoutThisTick = false;
        const ret = origFinish.apply(this, arguments);
        if (!state.inRelayout && state.currentBeat && !state._didRelayoutThisTick) {
          relayoutActiveBeat();
        }
        return ret;
      };
    }

    constrainDomesticPolityCaptions(app);
    return true;
  }

  function syncPlaceHighlightClasses() {
    const hoveredNode = state.hoveredPlace ? state.placeNodesByName.get(state.hoveredPlace) || null : null;
    const selectedNode = state.selectedPlace ? state.placeNodesByName.get(state.selectedPlace) || null : null;
    const seen = new Set();
    for (const node of state.placeNodesByName.values()) {
      if (!node || seen.has(node)) continue;
      seen.add(node);
      node.classList.toggle('is-hovered', node === hoveredNode);
      node.classList.toggle('is-selected', node === selectedNode);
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
    state.activePlaces = [];
    suppressDuplicateBaseCities(document, []);
    if (state.hudEl) state.hudEl.classList.add('is-hidden');

    const cutoutPaths = [];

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
        'data-static-fill': mask.tint,
        fill: mask.tint,
        stroke: 'none',
      }, state.baseTerritoryGroup);
      preCount++;
    }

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
        'data-static-fill': item.tint,
        fill: item.tint,
        stroke: 'none',
      }, state.baseTerritoryGroup);
      settledCount++;
    }

    applyPolityCutoutMask(cutoutPaths);
    syncFocusMask();
    syncMapKeyEventHeader();
    constrainDomesticPolityCaptions(app);

    if (state.overlayRoot) {
      state.overlayRoot.setAttribute('data-beat-id', '');
      state.overlayRoot.setAttribute('data-year', String(year));
      state.overlayRoot.setAttribute('data-base-map-year', String(year));
      state.overlayRoot.setAttribute('data-settled-count', String(settledCount));
      state.overlayRoot.setAttribute('data-patch-count', '0');
      state.overlayRoot.setAttribute('data-prespoiler-count', String(preCount));
      state.overlayRoot.setAttribute('data-arrow-count', '0');
      state.overlayRoot.setAttribute('data-place-count', '0');
      state.overlayRoot.setAttribute('data-portal-count', '0');
    }
    return { year, settledCount, preSpoilerCount: preCount };
  }

  function getPlaceFocusTarget(placeName) {
    if (!placeName) return null;
    const node = state.placeNodesByName.get(String(placeName));
    if (!node || !hasElClass(node, 'tj-ov-portal')) return null;
    const sx = parseFloat(node.getAttribute('data-sx'));
    const sy = parseFloat(node.getAttribute('data-sy'));
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return null;
    return {
      isPortal: true,
      x: sx,
      y: sy,
      side: node.getAttribute('data-side') || 'west',
    };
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
      if (state.bootRetryTimer) {
        window.clearInterval(state.bootRetryTimer);
        state.bootRetryTimer = null;
      }
      let tries = 0;
      state.bootRetryTimer = window.setInterval(() => {
        tries++;
        const ready = getAtlasApp();
        if (ready && ready.projector) {
          window.clearInterval(state.bootRetryTimer);
          state.bootRetryTimer = null;
          if (state.currentBeat === beat) renderBeat(beat, options);
        } else if (tries >= 50) {
          window.clearInterval(state.bootRetryTimer);
          state.bootRetryTimer = null;
        }
      }, 40);
      return null;
    }

    hookAtlasTypographySync(app);
    constrainDomesticPolityCaptions(app);

    const shouldAnimateFlip =
      animate &&
      !prefersReducedMotion() &&
      beat &&
      Array.isArray(beat.territoryPatches) &&
      beat.territoryPatches.length > 0;

    const initialPhase = shouldAnimateFlip ? 'before' : 'after';
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;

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
      camera: app.camera,
      viewportWidth: vw,
    });

    applyPolityCutoutMask(summary.cutoutPaths);
    syncFocusMask();
    syncMapKeyEventHeader();

    state.placeNodesByName = summary.placeNodesByName;
    state.activePlaces = summary.activePlaces;
    state.lastLayoutScale = summary.svgPerPx;
    state.lastLayoutMs = summary.layoutMs;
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
    if (state.flashTimer) {
      window.clearTimeout(state.flashTimer);
      state.flashTimer = null;
    }
    state.flashingPatchId = null;
    state.currentBeat = null;
    state.hoveredPlace = null;
    state.selectedPlace = null;
    state.placeNodesByName.clear();
    state.activePlaces = [];
    state.warnings = [];
    clearGroup(state.baseTerritoryGroup);
    clearGroup(state.patchesGroup);
    clearGroup(state.arrowsGroup);
    clearGroup(state.placesGroup);
    if (typeof document !== 'undefined') {
      suppressDuplicateBaseCities(document, []);
    }
    applyPolityCutoutMask([]);
    syncFocusMask();
    if (state.hudEl) state.hudEl.classList.add('is-hidden');
    if (state.overlayRoot) {
      state.overlayRoot.setAttribute('data-beat-id', '');
      state.overlayRoot.removeAttribute('data-base-map-year');
      state.overlayRoot.setAttribute('data-settled-count', '0');
      state.overlayRoot.setAttribute('data-patch-count', '0');
      state.overlayRoot.setAttribute('data-prespoiler-count', '0');
      state.overlayRoot.setAttribute('data-arrow-count', '0');
      state.overlayRoot.setAttribute('data-place-count', '0');
      state.overlayRoot.setAttribute('data-portal-count', '0');
    }
  }

  function mount() {
    if (state.mounted || typeof document === 'undefined') return;
    if (typeof window !== 'undefined' && window.__ATLAS_GUARD_BLOCKED) return;

    state.mounted = true;
    injectStyles();
    ensureOverlaySvgDom();
    hookAtlasTypographySync(getAtlasApp());
    ensureConquestHudDom();

    // Standalone overlay mode only: when TongjianReader is present, it owns initial volume loading
    // and delivers beats via setVolumeBeats() + tongjian:beat-change, avoiding duplicate Slow-4G fetches.
    if (typeof fetch === 'function' && !(typeof window !== 'undefined' && window.TongjianReader)) {
      const versionedUrl = withAssetVersion(DEFAULT_DEMO_URL);
      const fetchOpts =
        versionedUrl !== DEFAULT_DEMO_URL || /[?&]v=[^&]+/.test(versionedUrl) ? undefined : { cache: 'no-cache' };
      fetch(versionedUrl, fetchOpts)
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
      if (detail.syncMap === false) return;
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

    let resizeRelayoutTimer = null;
    window.addEventListener('resize', () => {
      if (!state.currentBeat) return;
      if (resizeRelayoutTimer) window.clearTimeout(resizeRelayoutTimer);
      resizeRelayoutTimer = window.setTimeout(() => {
        resizeRelayoutTimer = null;
        relayoutActiveBeat();
      }, 140);
    });

    if (window.TongjianReader && typeof window.TongjianReader.getState === 'function') {
      if (state.volumeBeats.length === 0 && typeof window.TongjianReader.getBeats === 'function') {
        const existingBeats = window.TongjianReader.getBeats();
        if (Array.isArray(existingBeats) && existingBeats.length) {
          state.volumeBeats = existingBeats;
        }
      }
      const rs = window.TongjianReader.getState();
      if (rs && rs.currentBeat && rs.mapSyncedToBeat !== false) {
        renderBeat(rs.currentBeat, { animate: true });
      }
    }
  }

  return {
    // Pure helpers (unit-testable in Node)
    FACTION_TINTS,
    MAP_SAFE_BOUNDS,
    MAP_TERRAIN_BOUNDS,
    NORMAL_ROLE_MASK_SHADE,
    getFactionTint,
    collectLiveSnapshotPolityInfo,
    projectCoordSafe,
    isPointInMapSafeBounds,
    clampPointToMapSafeBounds,
    clipSegmentToMapSafeBounds,
    haversineKm,
    computeOffMapGreatCircleKm,
    buildClippedExitArrowGeometry,
    formatOffMapPortalCopy,
    computePortalCardMetricsPx,
    pointInGeoShape,
    splitParentheticalCaption,
    findContainedPolityLabelPos,
    kmToSvgRadius,
    buildPolygonGeometry,
    buildCurvedArrowGeometry,
    resolvePlaceCoordSync,
    resolveBeatBaseMapYear,
    computeSettledPatches,
    computePreConquestMasks,
    buildPolityCutoutPaths,
    buildPolityCutoutPath,
    estimatePillWidth,
    makeBox,
    boxesOverlap,
    boxOverlapArea,
    resolveLabelBoxPosition,
    nudgeAwayFromPoints,
    computeOverlayPixelScale,
    collectBaseMapObstacles,
    sampleArrowShaftObstacles,
    segmentsIntersect,
    solveLabelsSA,
    suppressDuplicateBaseCities,
    renderBeatIntoGroups,

    // Runtime API
    mount,
    renderBeat,
    relayoutActiveBeat,
    renderYearState,
    clear,
    setVolumeBeats,
    setFlipPhase,
    replayFlip,
    flashPatch,
    syncFocusMask,
    constrainDomesticPolityCaptions,
    setHoveredPlace,
    setSelectedPlace,
    getPlaceFocusTarget,
    getState: () => ({
      mounted: state.mounted,
      beatId: state.currentBeat ? state.currentBeat.id : null,
      flipPhase: state.flipPhase,
      settledCount: state.lastSummary ? state.lastSummary.settledCount : 0,
      patchCount: state.lastSummary ? state.lastSummary.patchCount : 0,
      preSpoilerCount: state.lastSummary ? state.lastSummary.preSpoilerCount : 0,
      arrowCount: state.lastSummary ? state.lastSummary.arrowCount : 0,
      placeCount: state.lastSummary ? state.lastSummary.placeCount : 0,
      portalCount: state.lastSummary ? state.lastSummary.portalCount : 0,
      flashingPatchId: state.flashingPatchId,
      hoveredPlace: state.hoveredPlace,
      selectedPlace: state.selectedPlace,
      lastLayoutMs: state.lastLayoutMs,
      warnings: state.warnings.slice(),
    }),
  };
});
