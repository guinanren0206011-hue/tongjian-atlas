/**
 * Tongjian Atlas Studio — Interactive SVG Person Relation Graph & Clan/Lineage Tree (Wave 3)
 * Pure zero-dependency UMD module:
 *   - Browser: mounts into #tj-person-graph-slot inside Person Wiki drawer, exports window.TongjianPersonGraph
 *   - Node.js: exports deterministic pure layout & tree-builder helpers for unit/perf testing
 */
(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianPersonGraph = exported;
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

  const KIND_META = Object.freeze({
    kin: { label: '宗亲', color: '#8a5a18', dash: '', order: 0 },
    teacher_student: { label: '师承', color: '#246867', dash: '', order: 1 },
    monarch_minister: { label: '君臣', color: '#6b4c8a', dash: '', order: 2 },
    guest_advisor: { label: '宾师', color: '#9c5a2b', dash: '4 2.5', order: 3 },
    successor: { label: '嗣承', color: '#5c6b3a', dash: '3 2.5', order: 4 },
    recommended: { label: '举荐', color: '#2e6b3e', dash: '', order: 5 },
    ally: { label: '同盟', color: '#35678a', dash: '5 3', order: 6 },
    colleague: { label: '同僚', color: '#70675c', dash: '2.2 2.6', order: 7 },
    rival: { label: '敌对', color: '#b5382a', dash: '6 2.8', order: 8 },
    commentary: { label: '史论', color: '#4b5d73', dash: '4 2.5', order: 9 },
  });

  const KIND_ORDER = Object.freeze([
    'kin',
    'teacher_student',
    'monarch_minister',
    'guest_advisor',
    'successor',
    'recommended',
    'ally',
    'colleague',
    'rival',
    'commentary',
  ]);

  const DEFAULT_FACTION_TINTS = {
    qin: '#c84b31',
    chu: '#2e7d6f',
    qi: '#3b6ea5',
    wei: '#7a5195',
    zhao: '#b87e2e',
    han: '#4d7c4f',
    yan: '#546e7a',
    zhou: '#8b6f47',
    jin: '#7a5195',
    shu: '#a65c37',
    ba: '#8d5b4c',
    song_dyn: '#3c5a77',
    song_state: '#7d6b4e',
    lu: '#5b7052',
    zheng: '#8a6b48',
    wei_minor: '#7d7468',
    chu_zhangchu: '#2d6b3f',
    chu_xichu: '#2d6b3f',
    han_empire: '#b5452f',
    xiongnu: '#8f6b32',
    nanyue: '#7d5a38',
    minyue: '#9b7653',
    sanqin: '#c8923a',
    dai: '#8a5a8c',
  };

  const FACTION_TINTS = Object.freeze(
    Object.assign(
      {},
      DEFAULT_FACTION_TINTS,
      CATALOG_DATA && CATALOG_DATA.FACTION_TINTS && typeof CATALOG_DATA.FACTION_TINTS === 'object'
        ? CATALOG_DATA.FACTION_TINTS
        : null
    )
  );

  /* --------------------------------------------------------------------------
     Pure Helpers (deterministic & unit-testable in Node)
     -------------------------------------------------------------------------- */

  function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getFactionTint(factionId) {
    return FACTION_TINTS[factionId] || '#7c5c36';
  }

  function getKindMeta(kind) {
    return KIND_META[kind] || { label: kind || '关联', color: '#6b6156', dash: '', order: 9 };
  }

  function toPersonMap(personsInput) {
    if (personsInput instanceof Map) return personsInput;
    const map = new Map();
    if (Array.isArray(personsInput)) {
      for (let i = 0; i < personsInput.length; i++) {
        const p = personsInput[i];
        if (p && typeof p.id === 'string' && p.id.trim()) {
          map.set(p.id.trim(), p);
        }
      }
    }
    return map;
  }

  function boxesOverlap(a, b, pad = 0) {
    return !(
      a.x + a.w / 2 + pad <= b.x - b.w / 2 ||
      a.x - a.w / 2 - pad >= b.x + b.w / 2 ||
      a.y + a.h / 2 + pad <= b.y - b.h / 2 ||
      a.y - a.h / 2 - pad >= b.y + b.h / 2
    );
  }

  function isSpouseKinLabel(label) {
    const raw = String(label || '');
    return !/翁婿|姻亲|翁媳/.test(raw) && /夫妇|夫妻|皇后|配偶|妻/.test(raw);
  }

  function shortenSpokeTag(kind, label) {
    const raw = String(label || '');
    if (kind === 'kin') {
      if (isSpouseKinLabel(raw)) return '夫妇';
      if (/父子/.test(raw)) return '父子';
      if (/祖孙/.test(raw)) return '祖孙';
      if (/兄弟/.test(raw)) return '兄弟';
      if (/族亲|族孙/.test(raw)) return '族亲';
    }
    if (kind === 'teacher_student') {
      if (/国师/.test(raw)) return '国师';
      if (/同门/.test(raw)) return '同门';
      if (/弟子/.test(raw)) return '弟子';
    }
    if (kind === 'recommended') {
      if (/荐/.test(raw)) return '举荐';
    }
    if (/史论|开篇|评述|编纂/.test(raw)) return '史论';
    return getKindMeta(kind).label;
  }

  function estimateNodeWidth(text, isCenter) {
    const str = String(text || '');
    const chars = Math.min(8, str.length);
    if (isCenter) return Math.max(70, Math.round(chars * 14.5 + 26));
    return Math.max(54, Math.round(chars * 12.2 + 22));
  }

  function truncateDisplayName(text, maxChars = 7) {
    const str = String(text || '').trim();
    if (str.length <= maxChars) return str;
    return `${str.slice(0, maxChars - 1)}…`;
  }

  const GENERIC_CLAN_BASE_RE =
    /^(?:父|母|祖|祖父|先祖|子|长子|次子|少子|太子|世子|嫡子|庶子|孙|曾孙|兄|弟|师|先师|国师|弟子|门人|传人|后裔)$/;

  function personMatchesToken(p, q) {
    if (!p || !q || q.length < 2) return false;
    if (p.id === q || p.canonicalName === q) return true;
    if (p.posthumousTitle && p.posthumousTitle === q) return true;
    if (Array.isArray(p.autoMatchForms) && p.autoMatchForms.includes(q)) return true;
    if (Array.isArray(p.aliases)) {
      for (let a = 0; a < p.aliases.length; a++) {
        if (p.aliases[a] && p.aliases[a].name === q) return true;
      }
    }
    if (p.surname && p.givenName && `${p.surname}${p.givenName}` === q) return true;
    return false;
  }

  /**
   * Match a free-text clan/teacher entry like "魏击（魏武侯）" or "卜子夏" back to canonical registry person.
   */
  function matchRegistryName(rawText, personsById) {
    const map = toPersonMap(personsById);
    const cleaned = String(rawText || '').trim();
    if (!cleaned) return null;

    if (map.has(cleaned)) return map.get(cleaned);
    for (const p of map.values()) {
      if (personMatchesToken(p, cleaned)) return p;
    }

    const base = cleaned.replace(/[（(][^）)]*[）)]/g, '').trim();
    const innerTokens = [];
    const parens = cleaned.match(/[（(]([^）)]+)[）)]/g) || [];
    for (let i = 0; i < parens.length; i++) {
      const inner = parens[i].slice(1, -1).trim();
      const parts = inner.split(/[、，,·\s/]+/);
      for (let k = 0; k < parts.length; k++) {
        const token = parts[k].trim();
        if (token.length >= 2 && !/^(?:祖父|一说|孙|子|传|协修|举主|太子傅|后裔|未立|还位)/.test(token)) {
          innerTokens.push(token);
        }
      }
    }

    if (base && base !== cleaned && base.length >= 2) {
      if (map.has(base)) return map.get(base);
      const baseMatches = [];
      for (const p of map.values()) {
        if (personMatchesToken(p, base)) baseMatches.push(p);
      }
      if (baseMatches.length === 1) return baseMatches[0];
      if (baseMatches.length > 1) {
        for (let i = 0; i < innerTokens.length; i++) {
          const hit = baseMatches.find((p) => personMatchesToken(p, innerTokens[i]));
          if (hit) return hit;
        }
        return baseMatches[0];
      }
    }

    // Only accept inner parenthetical tokens when base is empty/generic or corroborated by the candidate,
    // preventing anachronistic homonym links (e.g. "赵敬侯（赵章）" -> 安阳君赵章, "赵景子（赵成）" -> 安平君赵成).
    const allowParenFallback = !base || GENERIC_CLAN_BASE_RE.test(base);
    for (let i = 0; i < innerTokens.length; i++) {
      const q = innerTokens[i];
      if (map.has(q)) {
        const direct = map.get(q);
        if (allowParenFallback || personMatchesToken(direct, base)) return direct;
      }
      for (const p of map.values()) {
        if (personMatchesToken(p, q) && (allowParenFallback || personMatchesToken(p, base))) {
          return p;
        }
      }
    }
    return null;
  }

  function stripParenAnnotation(raw) {
    const str = String(raw || '').trim();
    const base = str.replace(/[（(][^）)]*[）)]/g, '').trim();
    return base || str;
  }

  /**
   * Build deterministic Ego-Network SVG layout with:
   * - Semantic sector clustering by relation kind
   * - Adaptive dual-ring layout for high-degree hubs (N > 8, e.g. wei_si = 16)
   * - Neighbor-to-neighbor cross-edges (triadic visibility)
   * - Collision-free node boxes and spoke edge-label pills
   */
  function buildEgoGraphLayout(personId, personsInput, options = {}) {
    const personsById = toPersonMap(personsInput);
    const focal = personsById.get(personId);
    if (!focal) {
      return {
        personId,
        width: 430,
        height: 240,
        nodes: [],
        spokes: [],
        crossEdges: [],
        kindCounts: {},
        totalNeighbors: 0,
        visibleNeighbors: 0,
        dualRing: false,
      };
    }

    const kindFilter = options.kindFilter || 'all';

    // 1. Gather unique 1-hop neighbors (outgoing + incoming fallback)
    const neighborMap = new Map();
    const outgoing = Array.isArray(focal.relations) ? focal.relations : [];
    for (let i = 0; i < outgoing.length; i++) {
      const r = outgoing[i];
      if (!r || !r.targetId || r.targetId === focal.id) continue;
      const target = personsById.get(r.targetId);
      const existing = neighborMap.get(r.targetId);
      if (!existing) {
        neighborMap.set(r.targetId, {
          id: r.targetId,
          canonicalName: target ? target.canonicalName : r.targetId,
          factionId: target ? target.factionId : '',
          factionLabel: target ? target.factionLabel : '',
          clickable: Boolean(target),
          kind: r.kind || 'colleague',
          label: r.label || getKindMeta(r.kind).label,
          shortTag: shortenSpokeTag(r.kind, r.label),
          extraKinds: [],
        });
      } else if (r.kind && r.kind !== existing.kind && !existing.extraKinds.includes(r.kind)) {
        existing.extraKinds.push(r.kind);
      }
    }

    // Add incoming contemporary interpersonal edges if not already represented.
    // Skip one-way historiographical 'commentary' edges (e.g. Northern Song Sima Guang commenting on Warring States figures).
    for (const other of personsById.values()) {
      if (!other || other.id === focal.id || !Array.isArray(other.relations)) continue;
      for (let i = 0; i < other.relations.length; i++) {
        const r = other.relations[i];
        if (!r || r.targetId !== focal.id) continue;
        if (r.kind === 'commentary') continue;
        if (!neighborMap.has(other.id)) {
          neighborMap.set(other.id, {
            id: other.id,
            canonicalName: other.canonicalName,
            factionId: other.factionId || '',
            factionLabel: other.factionLabel || '',
            clickable: true,
            kind: r.kind || 'colleague',
            label: r.label || getKindMeta(r.kind).label,
            shortTag: shortenSpokeTag(r.kind, r.label),
            extraKinds: [],
          });
        }
      }
    }

    const allNeighbors = Array.from(neighborMap.values());
    allNeighbors.sort((a, b) => {
      const oa = getKindMeta(a.kind).order;
      const ob = getKindMeta(b.kind).order;
      if (oa !== ob) return oa - ob;
      return a.id.localeCompare(b.id);
    });

    const kindCounts = {};
    for (let i = 0; i < allNeighbors.length; i++) {
      const k = allNeighbors[i].kind;
      kindCounts[k] = (kindCounts[k] || 0) + 1;
    }

    const visible =
      kindFilter && kindFilter !== 'all'
        ? allNeighbors.filter((n) => n.kind === kindFilter || n.extraKinds.includes(kindFilter))
        : allNeighbors;

    const N = visible.length;
    const ringCount = N <= 8 ? 1 : N <= 18 ? 2 : N <= 40 ? 3 : N <= 56 ? 4 : 5;
    const dualRing = ringCount > 1;
    const defaultWidth =
      ringCount <= 2
        ? 430
        : ringCount === 3
          ? N > 28
            ? 560
            : 500
          : ringCount === 4
            ? 640
            : 720;
    const defaultHeight =
      ringCount === 1
        ? N <= 2
          ? 210
          : N <= 4
            ? 264
            : 312
        : ringCount === 2
          ? 368
          : ringCount === 3
            ? N > 28
              ? 500
              : 440
            : ringCount === 4
              ? 580
              : 650;
    const width = Number.isFinite(options.width) ? options.width : defaultWidth;
    const height = Number.isFinite(options.height) ? options.height : defaultHeight;
    const cx = width / 2;
    const cy = height / 2;

    const centerNode = {
      id: focal.id,
      canonicalName: focal.canonicalName,
      displayName: truncateDisplayName(focal.canonicalName, 6),
      factionId: focal.factionId || '',
      factionLabel: focal.factionLabel || '',
      tint: getFactionTint(focal.factionId),
      isCenter: true,
      clickable: false,
      ring: 0,
      x: cx,
      y: cy,
      w: estimateNodeWidth(truncateDisplayName(focal.canonicalName, 6), true),
      h: 30,
    };

    const nodes = [centerNode];
    const nodeById = new Map([[centerNode.id, centerNode]]);

    // 2. Position neighbor nodes in semantic radial order (single ring or concentric multi-ring)
    if (N > 0) {
      const placeRing = (list, rx, ry, ringIdx, angleOffset) => {
        const count = list.length;
        for (let i = 0; i < count; i++) {
          const nb = list[i];
          let angle;
          if (!dualRing && count === 1) {
            angle = 0;
          } else if (!dualRing && count === 2) {
            angle = i === 0 ? Math.PI : 0;
          } else {
            angle = -Math.PI / 2 + angleOffset + (2 * Math.PI * i) / count;
          }
          const displayName = truncateDisplayName(nb.canonicalName, 6);
          const w = estimateNodeWidth(displayName, false);
          const h = 24;
          const rawX = cx + Math.cos(angle) * rx;
          const rawY = cy + Math.sin(angle) * ry;
          const x = Math.max(w / 2 + 8, Math.min(width - w / 2 - 8, rawX));
          const y = Math.max(h / 2 + 8, Math.min(height - h / 2 - 8, rawY));
          const node = {
            id: nb.id,
            canonicalName: nb.canonicalName,
            displayName,
            factionId: nb.factionId,
            factionLabel: nb.factionLabel,
            tint: getFactionTint(nb.factionId),
            isCenter: false,
            clickable: nb.clickable,
            ring: ringIdx,
            kind: nb.kind,
            relLabel: nb.label,
            shortTag: nb.shortTag,
            angle,
            x: Number(x.toFixed(1)),
            y: Number(y.toFixed(1)),
            w,
            h,
          };
          nodes.push(node);
          nodeById.set(node.id, node);
        }
      };

      if (ringCount === 1) {
        const rx = N <= 2 ? 136 : N <= 4 ? 148 : 162;
        const ry = N <= 2 ? 48 : N <= 4 ? 92 : 118;
        placeRing(visible, rx, ry, 1, 0);
      } else if (ringCount === 2) {
        const innerTarget = Math.min(6, Math.max(4, Math.floor(N * 0.38)));
        const innerList = visible.slice(0, innerTarget);
        const outerList = visible.slice(innerTarget);
        placeRing(innerList, 102, 78, 1, 0);
        const stagger = outerList.length > 0 ? Math.PI / outerList.length : 0;
        placeRing(outerList, 174, 152, 2, stagger);
      } else if (ringCount === 3) {
        const r1Count = 6;
        const r2Count = Math.min(13, Math.max(8, Math.ceil((N - r1Count) * 0.44)));
        const ring1 = visible.slice(0, r1Count);
        const ring2 = visible.slice(r1Count, r1Count + r2Count);
        const ring3 = visible.slice(r1Count + r2Count);
        placeRing(ring1, 96, 76, 1, 0);
        placeRing(ring2, Math.round(width * 0.315), Math.round(height * 0.305), 2, Math.PI / ring2.length);
        placeRing(
          ring3,
          Math.round(width / 2 - 42),
          Math.round(height / 2 - 22),
          3,
          ring3.length > 0 ? Math.PI / ring3.length : 0
        );
      } else if (ringCount === 4) {
        const r1Count = 6;
        const r2Count = 12;
        const r3Count = 18;
        const ring1 = visible.slice(0, r1Count);
        const ring2 = visible.slice(r1Count, r1Count + r2Count);
        const ring3 = visible.slice(r1Count + r2Count, r1Count + r2Count + r3Count);
        const ring4 = visible.slice(r1Count + r2Count + r3Count);
        placeRing(ring1, 92, 74, 1, 0);
        placeRing(ring2, 158, 134, 2, Math.PI / ring2.length);
        placeRing(ring3, 222, 198, 3, Math.PI / ring3.length);
        placeRing(
          ring4,
          Math.round(width / 2 - 42),
          Math.round(height / 2 - 22),
          4,
          ring4.length > 0 ? Math.PI / ring4.length : 0
        );
      } else {
        const r1Count = 6;
        const r2Count = 12;
        const r3Count = 18;
        const r4Count = 22;
        const ring1 = visible.slice(0, r1Count);
        const ring2 = visible.slice(r1Count, r1Count + r2Count);
        const ring3 = visible.slice(r1Count + r2Count, r1Count + r2Count + r3Count);
        const ring4 = visible.slice(r1Count + r2Count + r3Count, r1Count + r2Count + r3Count + r4Count);
        const ring5 = visible.slice(r1Count + r2Count + r3Count + r4Count);
        placeRing(ring1, 90, 72, 1, 0);
        placeRing(ring2, 152, 128, 2, Math.PI / ring2.length);
        placeRing(ring3, 212, 184, 3, Math.PI / ring3.length);
        placeRing(ring4, 268, 240, 4, ring4.length > 0 ? Math.PI / ring4.length : 0);
        if (ring5.length > 0) {
          placeRing(ring5, Math.round(width / 2 - 42), Math.round(height / 2 - 22), 5, Math.PI / ring5.length);
        }
      }

      // Deterministic gentle AABB separation pass (guarantees 0 node-node overlap even for 40+ hub emperors)
      for (let iter = 0; iter < 24; iter++) {
        let moved = false;
        for (let i = 1; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i];
            const b = nodes[j];
            if (!boxesOverlap(a, b, 4)) continue;
            moved = true;
            const dx = b.x - a.x || (j - i) * 0.5;
            const dy = b.y - a.y || 1;
            const overlapX = (a.w + b.w) / 2 + 5 - Math.abs(b.x - a.x);
            const overlapY = (a.h + b.h) / 2 + 5 - Math.abs(b.y - a.y);
            if (overlapY <= overlapX) {
              const push = overlapY * 0.52 * (dy >= 0 ? 1 : -1);
              a.y -= push;
              b.y += push;
            } else {
              const push = overlapX * 0.52 * (dx >= 0 ? 1 : -1);
              a.x -= push;
              b.x += push;
            }
            for (const n of [a, b]) {
              n.x = Number(Math.max(n.w / 2 + 6, Math.min(width - n.w / 2 - 6, n.x)).toFixed(1));
              n.y = Number(Math.max(n.h / 2 + 6, Math.min(height - n.h / 2 - 6, n.y)).toFixed(1));
            }
          }
        }
        // Keep neighbor nodes clear of centerNode
        for (let i = 1; i < nodes.length; i++) {
          const n = nodes[i];
          if (boxesOverlap(centerNode, n, 6)) {
            moved = true;
            const dx = n.x - centerNode.x || 1;
            const dy = n.y - centerNode.y || 1;
            const len = Math.hypot(dx, dy) || 1;
            n.x = Number(Math.max(n.w / 2 + 6, Math.min(width - n.w / 2 - 6, n.x + (dx / len) * 14)).toFixed(1));
            n.y = Number(Math.max(n.h / 2 + 6, Math.min(height - n.h / 2 - 6, n.y + (dy / len) * 14)).toFixed(1));
          }
        }
        if (!moved) break;
      }
    }

    // 3. Build spokes + collision-free spoke edge labels
    const spokes = [];
    const placedPills = [];
    const tCandidates = [0.54, 0.45, 0.63, 0.38, 0.7, 0.31];
    const perpCandidates = [0, 9, -9, 16, -16];

    for (let i = 1; i < nodes.length; i++) {
      const target = nodes[i];
      const meta = getKindMeta(target.kind);
      const dx = target.x - centerNode.x;
      const dy = target.y - centerNode.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;

      // Subtle curve on outer-ring spokes in multi-ring mode so they gracefully avoid inner nodes
      let pathD;
      let samplePt;
      if (dualRing && target.ring >= 2) {
        const bend = (i % 2 === 0 ? 1 : -1) * (target.ring === 2 ? 14 : 20);
        const cpx = (centerNode.x + target.x) / 2 + nx * bend;
        const cpy = (centerNode.y + target.y) / 2 + ny * bend;
        pathD = `M ${centerNode.x} ${centerNode.y} Q ${cpx.toFixed(1)} ${cpy.toFixed(1)} ${target.x} ${target.y}`;
        samplePt = (t) => {
          const mt = 1 - t;
          return {
            x: mt * mt * centerNode.x + 2 * mt * t * cpx + t * t * target.x,
            y: mt * mt * centerNode.y + 2 * mt * t * cpy + t * t * target.y,
          };
        };
      } else {
        pathD = `M ${centerNode.x} ${centerNode.y} L ${target.x} ${target.y}`;
        samplePt = (t) => ({
          x: centerNode.x + dx * t,
          y: centerNode.y + dy * t,
        });
      }

      const tag = target.shortTag || meta.label;
      const pw = Math.max(28, tag.length * 10 + 10);
      const ph = 15;
      let pillBox = null;

      for (let ti = 0; ti < tCandidates.length && !pillBox; ti++) {
        const base = samplePt(tCandidates[ti]);
        for (let pi = 0; pi < perpCandidates.length && !pillBox; pi++) {
          const px = base.x + nx * perpCandidates[pi];
          const py = base.y + ny * perpCandidates[pi];
          const cand = { x: Number(px.toFixed(1)), y: Number(py.toFixed(1)), w: pw, h: ph };
          if (cand.x - pw / 2 < 4 || cand.x + pw / 2 > width - 4 || cand.y - ph / 2 < 4 || cand.y + ph / 2 > height - 4) {
            continue;
          }
          let collides = false;
          for (let ni = 0; ni < nodes.length; ni++) {
            if (boxesOverlap(cand, nodes[ni], 2.5)) {
              collides = true;
              break;
            }
          }
          if (!collides) {
            for (let oi = 0; oi < placedPills.length; oi++) {
              if (boxesOverlap(cand, placedPills[oi], 2.5)) {
                collides = true;
                break;
              }
            }
          }
          if (!collides) {
            pillBox = cand;
            placedPills.push(cand);
          }
        }
      }

      spokes.push({
        id: `${centerNode.id}__${target.id}`,
        fromId: centerNode.id,
        toId: target.id,
        toName: target.canonicalName,
        kind: target.kind,
        kindLabel: meta.label,
        color: meta.color,
        dash: meta.dash,
        label: target.relLabel,
        shortTag: tag,
        pathD,
        pill: pillBox,
      });
    }

    // 4. Discover neighbor-to-neighbor cross-edges (triadic insights impossible in a flat list!)
    const crossEdges = [];
    const seenPairs = new Set();
    for (let i = 1; i < nodes.length; i++) {
      const u = nodes[i];
      const uObj = personsById.get(u.id);
      if (!uObj || !Array.isArray(uObj.relations)) continue;
      for (let rIdx = 0; rIdx < uObj.relations.length; rIdx++) {
        const r = uObj.relations[rIdx];
        if (!r || !r.targetId || r.targetId === focal.id || !nodeById.has(r.targetId)) continue;
        const pairKey = u.id < r.targetId ? `${u.id}|${r.targetId}` : `${r.targetId}|${u.id}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);

        const v = nodeById.get(r.targetId);
        const mx = (u.x + v.x) / 2;
        const my = (u.y + v.y) / 2;
        const outDx = mx - cx;
        const outDy = my - cy;
        const outLen = Math.hypot(outDx, outDy) || 1;
        const bow = dualRing ? 22 : 28;
        const cpx = Math.max(12, Math.min(width - 12, mx + (outDx / outLen) * bow));
        const cpy = Math.max(12, Math.min(height - 12, my + (outDy / outLen) * bow));
        const meta = getKindMeta(r.kind);

        crossEdges.push({
          id: `cross_${u.id}__${v.id}`,
          fromId: u.id,
          fromName: u.canonicalName,
          toId: v.id,
          toName: v.canonicalName,
          kind: r.kind || 'colleague',
          kindLabel: meta.label,
          color: meta.color,
          label: r.label || meta.label,
          pathD: `M ${u.x} ${u.y} Q ${cpx.toFixed(1)} ${cpy.toFixed(1)} ${v.x} ${v.y}`,
        });
      }
    }

    return {
      personId: focal.id,
      width,
      height,
      nodes,
      spokes,
      crossEdges,
      kindCounts,
      totalNeighbors: allNeighbors.length,
      visibleNeighbors: N,
      dualRing,
    };
  }

  /* --------------------------------------------------------------------------
     Vertical Multi-Generation Lineage Trees (Clan Tree & Master-Disciple Tree)
     -------------------------------------------------------------------------- */

  function parseEarliestYear(spanStr) {
    const s = String(spanStr || '');
    const mCent = s.match(/前\s*(\d+)\s*世纪/);
    if (mCent) return -(Number(mCent[1]) * 100 - 50);
    const m = s.match(/前\s*(\d+)/);
    if (m) return -Number(m[1]);
    const m2 = s.match(/(\d{3,4})/);
    return m2 ? Number(m2[1]) : 0;
  }

  const DISTANT_KIN_RE = /后裔|远祖|世孙|先祖|玄孙/;

  function isDistantKinRelation(focal, target, label) {
    const raw = String(label || '');
    const fy = parseEarliestYear(focal && focal.activeSpan);
    const ty = parseEarliestYear(target && target.activeSpan);
    const yearGap = fy && ty ? Math.abs(ty - fy) : 0;
    if (/祖孙/.test(raw) && !/族祖孙|后裔|远祖|先祖|玄孙/.test(raw)) {
      return yearGap >= 100;
    }
    if (DISTANT_KIN_RE.test(raw)) return true;
    return yearGap >= 100;
  }

  /**
   * Classify a kin relation as grand-elder (-2), elder (-1), peer (0), younger (+1), or grand-younger (+2) relative to focal.
   */
  function classifyKinDirection(focal, target, label) {
    const fClan = focal.clan || {};
    const tClan = target.clan || {};
    const fFather = String(fClan.father || '');
    const tFather = String(tClan.father || '');
    const fChildrenArr = Array.isArray(fClan.children) ? fClan.children : [];
    const tChildrenArr = Array.isArray(tClan.children) ? tClan.children : [];
    const raw = String(label || '');

    if (
      (/兄弟|族亲|同宗|姻亲/.test(raw) || isSpouseKinLabel(raw)) &&
      !/族孙|族祖孙|从曾孙|从曾祖|后裔|远祖|世孙|先祖/.test(raw)
    ) {
      return 0;
    }

    const matchesPerson = (text, p) =>
      Boolean(text && p && (text.includes(p.canonicalName) || (p.posthumousTitle && text.includes(p.posthumousTitle))));

    // Explicit direct match in father/children text (respecting grandfather/distant annotations)
    if (matchesPerson(fFather, target)) {
      return /祖父|曾祖|先祖/.test(fFather) ? -2 : -1;
    }
    const fChildMatch = fChildrenArr.find((c) => matchesPerson(String(c || ''), target));
    if (fChildMatch) {
      return /后裔|世孙|曾孙|孙/.test(String(fChildMatch)) ? 2 : 1;
    }
    if (matchesPerson(tFather, focal)) {
      return /祖父|曾祖|先祖/.test(tFather) ? 2 : 1;
    }
    const tChildMatch = tChildrenArr.find((c) => matchesPerson(String(c || ''), focal));
    if (tChildMatch) {
      return /后裔|世孙|曾孙|孙/.test(String(tChildMatch)) ? -2 : -1;
    }

    const isGrandJump = /祖孙|族祖孙|族孙|从曾祖|从曾孙/.test(raw);
    const hasDistinctFather = Boolean(fFather);
    const fy = parseEarliestYear(focal.activeSpan);
    const ty = parseEarliestYear(target.activeSpan);
    const yearGap = fy && ty ? Math.abs(ty - fy) : 0;
    const isDistant = DISTANT_KIN_RE.test(raw) || yearGap >= 100;

    // Special directional hints
    if (/从曾祖|族祖孙/.test(raw)) return 2;
    if (/从曾孙|族孙/.test(raw)) return isDistant || hasDistinctFather ? -2 : -1;

    // Fallback: compare activeSpan start years
    if (fy && ty && yearGap >= 12) {
      if (ty < fy) return isDistant || (isGrandJump && hasDistinctFather) ? -2 : -1;
      return isDistant || isGrandJump ? 2 : 1;
    }
    return 0;
  }

  /**
   * Classify a teacher_student relation as teacher (-1), peer (0), or disciple (+1) relative to focal.
   */
  function classifyLineageDirection(focal, target, label) {
    const fClan = focal.clan || {};
    const tClan = target.clan || {};
    const fTeachers = Array.isArray(fClan.teachers) ? fClan.teachers.join(' ') : '';
    const fDisciples = Array.isArray(fClan.disciples) ? fClan.disciples.join(' ') : '';
    const tTeachers = Array.isArray(tClan.teachers) ? tClan.teachers.join(' ') : '';
    const tDisciples = Array.isArray(tClan.disciples) ? tClan.disciples.join(' ') : '';
    const raw = String(label || '');

    if (/同门/.test(raw)) return 0;

    const matchName = (haystack, p) => {
      if (!haystack || !p) return false;
      if (haystack.includes(p.canonicalName)) return true;
      if (p.courtesyName && haystack.includes(p.courtesyName)) return true;
      if (Array.isArray(p.autoMatchForms)) {
        for (let i = 0; i < p.autoMatchForms.length; i++) {
          if (haystack.includes(p.autoMatchForms[i])) return true;
        }
      }
      return false;
    };

    if (matchName(fTeachers, target) || matchName(tDisciples, focal)) return -1;
    if (matchName(fDisciples, target) || matchName(tTeachers, focal)) return 1;

    if (/受尊为国师|弟子|道遇子击/.test(raw)) return 1;
    if (/尊为国师|受教|过庐必式/.test(raw)) return -1;
    return 0;
  }

  /**
   * Build vertical multi-generation Clan Tree ('clan') or Master-Disciple Lineage Tree ('lineage').
   * Returns deterministic node boxes, orthogonal elbow connectors, and generation row labels.
   */
  function buildLineageTreeLayout(personId, personsInput, mode = 'clan', options = {}) {
    const personsById = toPersonMap(personsInput);
    const focal = personsById.get(personId);
    const width = Number.isFinite(options.width) ? options.width : 430;
    if (!focal) {
      return { personId, mode, width, height: 120, levels: [], nodes: [], edges: [], hasData: false };
    }

    const levelsMap = new Map(); // levelInt (-2..+2) -> Map(nodeKey -> nodeSpec)
    const nodeLevelByKey = new Map(); // global dedup: each person appears at most once in a tree
    const rawEdges = []; // { fromKey, toKey, style, label }
    const edgeSeen = new Set();

    const addNode = (level, spec) => {
      if (nodeLevelByKey.has(spec.key)) {
        const existingLv = nodeLevelByKey.get(spec.key);
        return levelsMap.get(existingLv).get(spec.key);
      }
      if (!levelsMap.has(level)) levelsMap.set(level, new Map());
      const bucket = levelsMap.get(level);
      const entry = { ...spec, level };
      bucket.set(spec.key, entry);
      nodeLevelByKey.set(spec.key, level);
      return entry;
    };

    const addEdge = (fromKey, toKey, style, label) => {
      if (!fromKey || !toKey || fromKey === toKey) return;
      const eid = `${fromKey}->${toKey}`;
      if (edgeSeen.has(eid)) return;
      edgeSeen.add(eid);
      rawEdges.push({ fromKey, toKey, style: style || 'vertical', label: label || '' });
    };

    const makeRegistrySpec = (p, roleNote, isFocal = false) => ({
      key: `p:${p.id}`,
      personId: p.id,
      canonicalName: p.canonicalName,
      displayName: truncateDisplayName(p.canonicalName, 6),
      subLabel: roleNote || '',
      factionId: p.factionId || '',
      tint: getFactionTint(p.factionId),
      clickable: !isFocal,
      isFocal,
    });

    const makeExternalSpec = (rawText, roleNote) => {
      const shortName = truncateDisplayName(stripParenAnnotation(rawText), 6);
      return {
        key: `ext:${stripParenAnnotation(rawText)}`,
        personId: null,
        canonicalName: String(rawText || '').trim(),
        displayName: shortName,
        subLabel: roleNote || '',
        factionId: '',
        tint: '#8d847a',
        clickable: false,
        isFocal: false,
      };
    };

    const focalKey = `p:${focal.id}`;
    addNode(0, makeRegistrySpec(focal, '本人', true));
    const clan = focal.clan && typeof focal.clan === 'object' ? focal.clan : {};

    if (mode === 'clan') {
      // 1. Elder / Parent from clan.father
      const elderNodes = [];
      if (clan.father) {
        const matched = matchRegistryName(clan.father, personsById);
        const node = matched && matched.id !== focal.id
          ? addNode(-1, makeRegistrySpec(matched, /祖/.test(clan.father) ? '祖父' : '父'))
          : addNode(-1, makeExternalSpec(clan.father, /祖/.test(clan.father) ? '祖辈' : '父'));
        elderNodes.push(node);
        addEdge(node.key, focalKey, 'vertical', /祖/.test(clan.father) ? '祖孙' : '父子');
      }

      // 2. Children & distant descendants from clan.children
      const childNodes = [];
      let hasDistantDescendant = false;
      let hasDirectGrandchild = false;
      if (Array.isArray(clan.children)) {
        for (let i = 0; i < clan.children.length; i++) {
          const raw = clan.children[i];
          if (!raw) continue;
          const isDistant = /后裔|世孙/.test(raw);
          const targetLevel = isDistant ? 2 : 1;
          const matched = matchRegistryName(raw, personsById);
          const node = matched && matched.id !== focal.id
            ? addNode(targetLevel, makeRegistrySpec(matched, isDistant ? '后裔' : '子'))
            : addNode(targetLevel, makeExternalSpec(raw, isDistant ? '后裔' : '子'));
          if (!isDistant) childNodes.push(node);
          else hasDistantDescendant = true;
          addEdge(focalKey, node.key, isDistant ? 'distant' : 'vertical', isDistant ? '后裔' : '父子');
        }
      }

      // 3. Structured kin relations (registry-verified, supporting 2-generation & distant jumps cleanly)
      const rels = Array.isArray(focal.relations) ? focal.relations : [];
      for (let i = 0; i < rels.length; i++) {
        const r = rels[i];
        if (!r || r.kind !== 'kin') continue;
        const target = personsById.get(r.targetId);
        if (!target || target.id === focal.id) continue;
        const dir = classifyKinDirection(focal, target, r.label);
        const distantJump = isDistantKinRelation(focal, target, r.label);
        if (dir === -2) {
          const n = addNode(-2, makeRegistrySpec(target, '先祖'));
          const midParent = elderNodes[0];
          if (distantJump || !midParent) {
            addEdge(
              n.key,
              focalKey,
              distantJump ? 'distant' : 'vertical',
              distantJump ? '先祖' : shortenSpokeTag('kin', r.label)
            );
          } else {
            addEdge(n.key, midParent.key, 'vertical', shortenSpokeTag('kin', r.label));
          }
        } else if (dir === -1) {
          const n = addNode(-1, makeRegistrySpec(target, /祖/.test(r.label) ? '祖辈' : '父辈'));
          elderNodes.push(n);
          addEdge(n.key, focalKey, 'vertical', shortenSpokeTag('kin', r.label));
        } else if (dir === 2) {
          const rawLbl = String(r.label || '');
          const isExplicitGrandson = /祖孙/.test(rawLbl) && !/族祖孙|后裔|远祖|先祖|玄孙/.test(rawLbl);
          const isDistantDesc = distantJump && !isExplicitGrandson;
          const n = addNode(2, makeRegistrySpec(target, isDistantDesc ? '后裔' : '孙辈'));
          if (isDistantDesc) hasDistantDescendant = true;
          else hasDirectGrandchild = true;
          const midChild = !distantJump
            ? childNodes.find((cn) => {
                const tf = target.clan && target.clan.father ? String(target.clan.father) : '';
                if (!tf) return false;
                const stripped = stripParenAnnotation(cn.canonicalName);
                return stripped && tf.includes(stripped);
              }) ||
              (childNodes.length === 1 && !(target.clan && /祖父/.test(String(target.clan.father || '')))
                ? childNodes[0]
                : null)
            : null;
          if (midChild) {
            addEdge(midChild.key, n.key, 'vertical', shortenSpokeTag('kin', r.label));
          } else {
            addEdge(
              focalKey,
              n.key,
              distantJump ? 'distant' : 'vertical',
              isDistantDesc ? '后裔' : shortenSpokeTag('kin', r.label)
            );
          }
        } else if (dir === 1) {
          const n = addNode(1, makeRegistrySpec(target, /孙/.test(r.label) ? '孙辈' : '子辈'));
          childNodes.push(n);
          addEdge(focalKey, n.key, 'vertical', shortenSpokeTag('kin', r.label));
        } else {
          const peerRole = isSpouseKinLabel(r.label) ? '夫妇' : /兄弟/.test(r.label) ? '兄弟' : '族亲';
          const n = addNode(0, makeRegistrySpec(target, peerRole));
          addEdge(focalKey, n.key, 'peer', shortenSpokeTag('kin', r.label));
        }
      }

      // 4. Multi-generation enrichment: 1 step above elders (-2) & 1 step below children (+2) for registry nodes
      for (let i = 0; i < elderNodes.length; i++) {
        const eNode = elderNodes[i];
        if (!eNode.personId) continue;
        const eObj = personsById.get(eNode.personId);
        if (eObj && eObj.clan && eObj.clan.father) {
          const gm = matchRegistryName(eObj.clan.father, personsById);
          if (gm && gm.id !== focal.id && gm.id !== eObj.id) {
            const gNode = addNode(-2, makeRegistrySpec(gm, '先祖'));
            addEdge(gNode.key, eNode.key, 'vertical', '世系');
          }
        }
      }
      for (let i = 0; i < childNodes.length; i++) {
        const cNode = childNodes[i];
        if (!cNode.personId) continue;
        const cObj = personsById.get(cNode.personId);
        if (cObj && Array.isArray(cObj.relations)) {
          for (let k = 0; k < cObj.relations.length; k++) {
            const cr = cObj.relations[k];
            if (!cr || cr.kind !== 'kin' || cr.targetId === focal.id) continue;
            const gc = personsById.get(cr.targetId);
            if (!gc) continue;
            if (classifyKinDirection(cObj, gc, cr.label) === 1) {
              const gNode = addNode(2, makeRegistrySpec(gc, '孙辈'));
              hasDirectGrandchild = true;
              addEdge(cNode.key, gNode.key, 'vertical', shortenSpokeTag('kin', cr.label));
            }
          }
        }
      }
      if (hasDistantDescendant && !hasDirectGrandchild) {
        levelsMap.__tjDistantDescendant = true;
      }
    } else {
      // mode === 'lineage' (Master-Disciple Tree)
      const teacherNodes = [];
      if (Array.isArray(clan.teachers)) {
        for (let i = 0; i < clan.teachers.length; i++) {
          const raw = clan.teachers[i];
          if (!raw) continue;
          const matched = matchRegistryName(raw, personsById);
          const node = matched && matched.id !== focal.id
            ? addNode(-1, makeRegistrySpec(matched, '师长'))
            : addNode(-1, makeExternalSpec(raw, /举主/.test(raw) ? '举主' : '师长'));
          teacherNodes.push(node);
          addEdge(node.key, focalKey, 'vertical', '师承');
        }
      }

      if (Array.isArray(clan.disciples)) {
        for (let i = 0; i < clan.disciples.length; i++) {
          const raw = clan.disciples[i];
          if (!raw) continue;
          const matched = matchRegistryName(raw, personsById);
          const node = matched && matched.id !== focal.id
            ? addNode(1, makeRegistrySpec(matched, '门人'))
            : addNode(1, makeExternalSpec(raw, /协修/.test(raw) ? '协修' : '门人'));
          addEdge(focalKey, node.key, 'vertical', /协修/.test(raw) ? '协修' : '传授');
        }
      }

      const rels = Array.isArray(focal.relations) ? focal.relations : [];
      for (let i = 0; i < rels.length; i++) {
        const r = rels[i];
        if (!r || r.kind !== 'teacher_student') continue;
        const target = personsById.get(r.targetId);
        if (!target || target.id === focal.id) continue;
        const dir = classifyLineageDirection(focal, target, r.label);
        if (dir === -1) {
          const n = addNode(-1, makeRegistrySpec(target, /国师/.test(r.label) ? '国师' : '师长'));
          teacherNodes.push(n);
          addEdge(n.key, focalKey, 'vertical', shortenSpokeTag('teacher_student', r.label));
        } else if (dir === 1) {
          const n = addNode(1, makeRegistrySpec(target, '门人'));
          addEdge(focalKey, n.key, 'vertical', shortenSpokeTag('teacher_student', r.label));
        } else {
          const n = addNode(0, makeRegistrySpec(target, '同门'));
          addEdge(focalKey, n.key, 'peer', '同门');
        }
      }

      // Discover grand-teachers (e.g. 孔子 -> 卜商 -> 段干木) & co-disciples under clickable or shared masters
      for (let i = 0; i < teacherNodes.length; i++) {
        const tNode = teacherNodes[i];
        if (!tNode.personId) {
          const extBase = stripParenAnnotation(tNode.canonicalName);
          const row0 = levelsMap.get(0);
          if (extBase && extBase !== '孔子') {
            for (const other of personsById.values()) {
              if (row0.size >= 4) break;
              if (!other || other.id === focal.id || nodeLevelByKey.has(`p:${other.id}`)) continue;
              const oTeachers = other.clan && Array.isArray(other.clan.teachers) ? other.clan.teachers : [];
              if (oTeachers.some((ot) => stripParenAnnotation(ot) === extBase)) {
                const cNode = addNode(0, makeRegistrySpec(other, '同门'));
                addEdge(tNode.key, cNode.key, 'vertical', '同门');
              }
            }
          }
          continue;
        }
        const tObj = personsById.get(tNode.personId);
        if (!tObj) continue;
        if (tObj.clan && Array.isArray(tObj.clan.teachers)) {
          for (let k = 0; k < tObj.clan.teachers.length; k++) {
            const gtRaw = tObj.clan.teachers[k];
            if (!gtRaw) continue;
            const gm = matchRegistryName(gtRaw, personsById);
            if (gm && (gm.id === focal.id || gm.id === tObj.id || nodeLevelByKey.has(`p:${gm.id}`))) {
              if (gm && gm.id !== focal.id && gm.id !== tObj.id) {
                addEdge(`p:${gm.id}`, tNode.key, 'vertical', '渊源');
              }
              continue;
            }
            const gNode = gm
              ? addNode(-2, makeRegistrySpec(gm, '先师'))
              : addNode(-2, makeExternalSpec(gtRaw, '先师'));
            addEdge(gNode.key, tNode.key, 'vertical', '渊源');
          }
        }
        // Co-disciples (cap at 3 peers on row 0; skip anyone already placed or serving as focal's minister)
        const focalSubordinates = new Set(
          (Array.isArray(focal.relations) ? focal.relations : [])
            .filter((r) => r && r.kind === 'monarch_minister')
            .map((r) => r.targetId)
        );
        const row0 = levelsMap.get(0);
        if (tObj.clan && Array.isArray(tObj.clan.disciples)) {
          for (let k = 0; k < tObj.clan.disciples.length && row0.size < 4; k++) {
            const cd = matchRegistryName(tObj.clan.disciples[k], personsById);
            if (
              !cd ||
              cd.id === focal.id ||
              cd.id === tObj.id ||
              nodeLevelByKey.has(`p:${cd.id}`) ||
              focalSubordinates.has(cd.id)
            ) {
              continue;
            }
            const peerNode = addNode(0, makeRegistrySpec(cd, '同门'));
            addEdge(tNode.key, peerNode.key, 'vertical', '门人');
          }
        }
      }
    }

    // Count non-focal nodes to tell if this tree has meaningful lineage data
    let totalNodes = 0;
    levelsMap.forEach((bucket) => {
      totalNodes += bucket.size;
    });
    if (totalNodes <= 1) {
      return { personId: focal.id, mode, width, height: 110, levels: [], nodes: [], edges: [], hasData: false };
    }

    // Layout rows top-to-bottom
    const levelKeys = Array.from(levelsMap.keys()).sort((a, b) => a - b);
    const levelLabelMap =
      mode === 'clan'
        ? { '-2': '先祖', '-1': '父祖', '0': '同辈', '1': '子嗣', '2': levelsMap.__tjDistantDescendant ? '后裔' : '孙辈' }
        : { '-2': '先师', '-1': '师长', '0': '同门', '1': '门人', '2': '再传' };

    const leftGutter = 42;
    const usableW = width - leftGutter - 12;
    const rowStep = 68;
    const topPad = 32;

    const positionedNodes = [];
    const posByKey = new Map();
    const levelsMeta = [];

    // Compute node positions per level (splitting >4 nodes into 2 clean sub-rows if needed)
    let cursorY = topPad;
    for (let li = 0; li < levelKeys.length; li++) {
      const lv = levelKeys[li];
      const list = Array.from(levelsMap.get(lv).values());
      // Keep focal person centered in row 0
      if (lv === 0 && list.length > 1) {
        const focalIdx = list.findIndex((n) => n.isFocal);
        if (focalIdx >= 0) {
          const [fItem] = list.splice(focalIdx, 1);
          const mid = Math.floor(list.length / 2);
          list.splice(mid, 0, fItem);
        }
      }

      const maxPerRow = 4;
      const chunks = [];
      for (let i = 0; i < list.length; i += maxPerRow) {
        chunks.push(list.slice(i, i + maxPerRow));
      }

      const rowLabel =
        lv === 0 && list.length === 1 ? '本人' : levelLabelMap[String(lv)] || '';
      levelsMeta.push({ level: lv, label: rowLabel, y: cursorY });

      for (let ci = 0; ci < chunks.length; ci++) {
        const chunk = chunks[ci];
        const slotW = usableW / chunk.length;
        for (let i = 0; i < chunk.length; i++) {
          const item = chunk[i];
          const w = Math.min(Math.max(58, estimateNodeWidth(item.displayName, item.isFocal)), Math.floor(slotW - 10));
          const h = item.isFocal ? 30 : 26;
          const x = leftGutter + slotW * (i + 0.5);
          const node = {
            ...item,
            x: Number(x.toFixed(1)),
            y: Number(cursorY.toFixed(1)),
            w,
            h,
          };
          positionedNodes.push(node);
          posByKey.set(node.key, node);
        }
        if (ci + 1 < chunks.length) cursorY += 42;
      }

      cursorY += rowStep;
    }

    const height = Math.max(150, cursorY - rowStep + 34);

    // Build crisp orthogonal elbow connectors
    const positionedEdges = [];
    for (let i = 0; i < rawEdges.length; i++) {
      const e = rawEdges[i];
      const u = posByKey.get(e.fromKey);
      const v = posByKey.get(e.toKey);
      if (!u || !v) continue;
      let pathD;
      if (e.style === 'peer' || Math.abs(u.y - v.y) < 4) {
        const x1 = u.x < v.x ? u.x + u.w / 2 : u.x - u.w / 2;
        const x2 = u.x < v.x ? v.x - v.w / 2 : v.x + v.w / 2;
        pathD = `M ${x1.toFixed(1)} ${u.y} L ${x2.toFixed(1)} ${v.y}`;
      } else {
        const topN = u.y < v.y ? u : v;
        const botN = u.y < v.y ? v : u;
        const hasMiddleRow =
          e.style === 'distant' &&
          positionedNodes.some(
            (m) => m.key !== topN.key && m.key !== botN.key && m.y > topN.y + 4 && m.y < botN.y - 4
          );
        if (hasMiddleRow) {
          const x1 = topN.x - topN.w / 2;
          const x2 = botN.x - botN.w / 2;
          let minMidLeft = Math.min(x1, x2);
          for (let mi = 0; mi < positionedNodes.length; mi++) {
            const m = positionedNodes[mi];
            if (m.y > topN.y + 4 && m.y < botN.y - 4) {
              minMidLeft = Math.min(minMidLeft, m.x - m.w / 2);
            }
          }
          const sideX = Math.max(leftGutter + 4, minMidLeft - 16);
          pathD = `M ${x1.toFixed(1)} ${topN.y} H ${sideX.toFixed(1)} V ${botN.y} H ${x2.toFixed(1)}`;
        } else {
          const y1 = topN.y + topN.h / 2;
          const y2 = botN.y - botN.h / 2;
          const midY = (y1 + y2) / 2;
          pathD = `M ${topN.x} ${y1.toFixed(1)} V ${midY.toFixed(1)} H ${botN.x} V ${y2.toFixed(1)}`;
        }
      }
      positionedEdges.push({
        id: `tree_${i}`,
        fromKey: e.fromKey,
        toKey: e.toKey,
        fromName: u.canonicalName,
        toName: v.canonicalName,
        style: e.style,
        label: e.label,
        pathD,
      });
    }

    return {
      personId: focal.id,
      mode,
      width,
      height,
      levels: levelsMeta,
      nodes: positionedNodes,
      edges: positionedEdges,
      hasData: true,
    };
  }

  /* --------------------------------------------------------------------------
     SVG Renderers (Pure String Builders, XSS-safe)
     -------------------------------------------------------------------------- */

  function renderEgoSvg(layout) {
    const { width, height, nodes, spokes, crossEdges } = layout;
    const svgClasses = ['tj-pg-svg'];
    if (nodes.length > 25 || crossEdges.length > 40) svgClasses.push('is-dense-hub');
    if (width > 500) svgClasses.push('is-wide-vb');
    const parts = [
      `<svg class="${svgClasses.join(' ')}" viewBox="0 0 ${width} ${height}" role="img" aria-label="人物关系图谱" data-view="ego" data-nodes="${nodes.length}" data-spokes="${spokes.length}" data-cross="${crossEdges.length}">`,
      '  <defs>',
      '    <filter id="tj-pg-shadow" x="-15%" y="-15%" width="130%" height="130%">',
      '      <feDropShadow dx="0" dy="1.5" stdDeviation="1.8" flood-color="#2b2622" flood-opacity="0.14"/>',
      '    </filter>',
      '  </defs>',
    ];

    // Layer 1: Neighbor-to-neighbor cross-edges
    parts.push('  <g class="tj-pg-cross-layer">');
    for (let i = 0; i < crossEdges.length; i++) {
      const ce = crossEdges[i];
      const info = `${ce.fromName} — ${ce.kindLabel} → ${ce.toName}：${ce.label}`;
      parts.push(
        `    <path class="tj-pg-cross-edge" d="${ce.pathD}" stroke="${escapeHtml(ce.color)}" data-edge-from="${escapeHtml(ce.fromId)}" data-edge-to="${escapeHtml(ce.toId)}" data-edge-info="${escapeHtml(info)}"><title>${escapeHtml(info)}</title></path>`
      );
    }
    parts.push('  </g>');

    // Layer 2: Primary spokes from focal person
    parts.push('  <g class="tj-pg-spoke-layer">');
    for (let i = 0; i < spokes.length; i++) {
      const sp = spokes[i];
      const dashAttr = sp.dash ? ` stroke-dasharray="${escapeHtml(sp.dash)}"` : '';
      const info = `${sp.kindLabel} · ${sp.toName}：${sp.label}`;
      parts.push(
        `    <path class="tj-pg-spoke" d="${sp.pathD}" stroke="${escapeHtml(sp.color)}"${dashAttr} data-edge-from="${escapeHtml(sp.fromId)}" data-edge-to="${escapeHtml(sp.toId)}" data-edge-kind="${escapeHtml(sp.kind)}" data-edge-info="${escapeHtml(info)}"><title>${escapeHtml(info)}</title></path>`
      );
    }
    parts.push('  </g>');

    // Layer 3: Collision-free spoke relation pills
    parts.push('  <g class="tj-pg-pill-layer">');
    for (let i = 0; i < spokes.length; i++) {
      const sp = spokes[i];
      if (!sp.pill) continue;
      const p = sp.pill;
      const rx = (p.x - p.w / 2).toFixed(1);
      const ry = (p.y - p.h / 2).toFixed(1);
      const info = `${sp.kindLabel} · ${sp.toName}：${sp.label}`;
      parts.push(
        `    <g class="tj-pg-edge-pill" data-edge-to="${escapeHtml(sp.toId)}" data-edge-info="${escapeHtml(info)}">` +
          `<rect x="${rx}" y="${ry}" width="${p.w}" height="${p.h}" rx="7.5" fill="#fffdf8" stroke="${escapeHtml(sp.color)}" stroke-width="1"/>` +
          `<text x="${p.x}" y="${(p.y + 3.4).toFixed(1)}" text-anchor="middle" fill="${escapeHtml(sp.color)}" class="tj-pg-pill-txt">${escapeHtml(sp.shortTag)}</text>` +
        '</g>'
      );
    }
    parts.push('  </g>');

    // Layer 4: Nodes (neighbors first, focal center on top)
    parts.push('  <g class="tj-pg-node-layer">');
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      const rx = (n.x - n.w / 2).toFixed(1);
      const ry = (n.y - n.h / 2).toFixed(1);
      const radius = (n.h / 2).toFixed(1);
      if (n.isCenter) {
        const info = `${n.canonicalName}（${n.factionLabel || '核心人物'}）· 中心人物`;
        parts.push(
          `    <g class="tj-pg-node is-center" data-node-id="${escapeHtml(n.id)}" data-node-info="${escapeHtml(info)}" filter="url(#tj-pg-shadow)">` +
            `<rect x="${rx}" y="${ry}" width="${n.w}" height="${n.h}" rx="${radius}" fill="${escapeHtml(n.tint)}" stroke="#fffdf8" stroke-width="2.2"/>` +
            `<text x="${n.x}" y="${(n.y + 4.5).toFixed(1)}" text-anchor="middle" fill="#fffaf3" class="tj-pg-center-txt">${escapeHtml(n.displayName)}</text>` +
          '</g>'
        );
      } else {
        const meta = getKindMeta(n.kind);
        const info = `${n.canonicalName}（${n.factionLabel || '史载人物'}）· ${meta.label}：${n.relLabel}${n.clickable ? '（点击跳转）' : ''}`;
        const cls = n.clickable ? 'tj-pg-node is-clickable' : 'tj-pg-node is-static';
        const dotX = (n.x - n.w / 2 + 10).toFixed(1);
        const txtX = (n.x + 4.5).toFixed(1);
        parts.push(
          `    <g class="${cls}" tabindex="${n.clickable ? '0' : '-1'}" role="${n.clickable ? 'button' : 'img'}" aria-label="${escapeHtml(info)}" data-node-id="${escapeHtml(n.id)}" data-clickable="${n.clickable ? 'true' : 'false'}" data-node-info="${escapeHtml(info)}" filter="url(#tj-pg-shadow)">` +
            `<rect x="${rx}" y="${ry}" width="${n.w}" height="${n.h}" rx="${radius}" fill="#fffdf8" stroke="${escapeHtml(meta.color)}" stroke-width="1.45"/>` +
            `<circle cx="${dotX}" cy="${n.y}" r="3.4" fill="${escapeHtml(n.tint)}"/>` +
            `<text x="${txtX}" y="${(n.y + 4).toFixed(1)}" text-anchor="middle" fill="#2b2622" class="tj-pg-node-txt">${escapeHtml(n.displayName)}</text>` +
            `<title>${escapeHtml(info)}</title>` +
          '</g>'
        );
      }
    }
    parts.push('  </g>');
    parts.push('</svg>');
    return parts.join('\n');
  }

  function renderTreeSvg(layout) {
    const { width, height, mode, levels, nodes, edges } = layout;
    const accentColor = mode === 'clan' ? '#8a5a18' : '#246867';
    const parts = [
      `<svg class="tj-pg-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${mode === 'clan' ? '宗族谱系树' : '师承脉络树'}" data-view="${escapeHtml(mode)}" data-nodes="${nodes.length}" data-edges="${edges.length}">`,
      '  <defs>',
      '    <filter id="tj-pg-tree-shadow" x="-15%" y="-15%" width="130%" height="130%">',
      '      <feDropShadow dx="0" dy="1.2" stdDeviation="1.4" flood-color="#2b2622" flood-opacity="0.12"/>',
      '    </filter>',
      '  </defs>',
    ];

    // Left generation ruler labels & subtle horizontal guide hairlines
    parts.push('  <g class="tj-pg-level-guides">');
    for (let i = 0; i < levels.length; i++) {
      const lv = levels[i];
      parts.push(
        `    <line x1="36" y1="${lv.y}" x2="${width - 10}" y2="${lv.y}" stroke="rgba(43,38,34,0.06)" stroke-dasharray="3 3"/>` +
          `<text x="19" y="${(lv.y + 3.5).toFixed(1)}" text-anchor="middle" class="tj-pg-level-lbl">${escapeHtml(lv.label)}</text>`
      );
    }
    parts.push('  </g>');

    // Orthogonal connectors
    parts.push('  <g class="tj-pg-tree-edges">');
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const dashAttr = e.style === 'peer' || e.style === 'distant' ? ' stroke-dasharray="4 3"' : '';
      const info = `${e.fromName} → ${e.toName}${e.label ? `（${e.label}）` : ''}`;
      parts.push(
        `    <path class="tj-pg-tree-edge" d="${e.pathD}" stroke="${accentColor}"${dashAttr} data-edge-info="${escapeHtml(info)}"><title>${escapeHtml(info)}</title></path>`
      );
    }
    parts.push('  </g>');

    // Tree nodes
    parts.push('  <g class="tj-pg-tree-nodes">');
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const rx = (n.x - n.w / 2).toFixed(1);
      const ry = (n.y - n.h / 2).toFixed(1);
      const info = `${n.canonicalName}${n.subLabel ? ` · ${n.subLabel}` : ''}${n.clickable ? '（点击查看人物志）' : n.isFocal ? '（当前人物）' : '（史载关联人物）'}`;

      if (n.isFocal) {
        parts.push(
          `    <g class="tj-pg-node is-center" data-node-id="${escapeHtml(n.personId || '')}" data-node-info="${escapeHtml(info)}" filter="url(#tj-pg-tree-shadow)">` +
            `<rect x="${rx}" y="${ry}" width="${n.w}" height="${n.h}" rx="8" fill="${escapeHtml(n.tint)}" stroke="#fffdf8" stroke-width="2"/>` +
            `<text x="${n.x}" y="${(n.y + 4.3).toFixed(1)}" text-anchor="middle" fill="#fffaf3" class="tj-pg-center-txt">${escapeHtml(n.displayName)}</text>` +
          '</g>'
        );
      } else if (n.clickable) {
        const dotX = (n.x - n.w / 2 + 10).toFixed(1);
        const txtX = (n.x + 4).toFixed(1);
        parts.push(
          `    <g class="tj-pg-node is-clickable" tabindex="0" role="button" aria-label="${escapeHtml(info)}" data-node-id="${escapeHtml(n.personId)}" data-clickable="true" data-node-info="${escapeHtml(info)}" filter="url(#tj-pg-tree-shadow)">` +
            `<rect x="${rx}" y="${ry}" width="${n.w}" height="${n.h}" rx="7" fill="#fffdf8" stroke="${accentColor}" stroke-width="1.45"/>` +
            `<circle cx="${dotX}" cy="${n.y}" r="3.2" fill="${escapeHtml(n.tint)}"/>` +
            `<text x="${txtX}" y="${(n.y + 4).toFixed(1)}" text-anchor="middle" fill="#2b2622" class="tj-pg-node-txt">${escapeHtml(n.displayName)}</text>` +
            `<title>${escapeHtml(info)}</title>` +
          '</g>'
        );
      } else {
        parts.push(
          `    <g class="tj-pg-node is-external" data-node-info="${escapeHtml(info)}">` +
            `<rect x="${rx}" y="${ry}" width="${n.w}" height="${n.h}" rx="7" fill="rgba(246,241,232,0.88)" stroke="rgba(93,85,76,0.42)" stroke-width="1.2" stroke-dasharray="3.5 2.5"/>` +
            `<text x="${n.x}" y="${(n.y + 4).toFixed(1)}" text-anchor="middle" fill="#5d554c" class="tj-pg-ext-txt">${escapeHtml(n.displayName)}</text>` +
            `<title>${escapeHtml(info)}</title>` +
          '</g>'
        );
      }
    }
    parts.push('  </g>');
    parts.push('</svg>');
    return parts.join('\n');
  }

  /* --------------------------------------------------------------------------
     Runtime Controller (Browser DOM)
     -------------------------------------------------------------------------- */

  const state = {
    mounted: false,
    personId: null,
    viewMode: 'ego', // 'ego' | 'clan' | 'lineage'
    kindFilter: 'all',
    lastRenderMs: 0,
    lastLayoutSummary: null,
  };

  function getPersonDrawer() {
    return typeof window !== 'undefined' && window.TongjianPersonDrawer ? window.TongjianPersonDrawer : null;
  }

  function getPersonsMapFromDrawer() {
    const drawer = getPersonDrawer();
    if (!drawer || typeof drawer.getPersons !== 'function') return new Map();
    return toPersonMap(drawer.getPersons());
  }

  function syncRelListFilter(slotEl, kindFilter) {
    if (!slotEl || !slotEl.parentNode) return;
    const card = slotEl.parentNode;
    const chips = card.querySelectorAll('.tj-per-rel-list .tj-per-rel-chip');
    for (let i = 0; i < chips.length; i++) {
      const chip = chips[i];
      if (!kindFilter || kindFilter === 'all') {
        chip.classList.remove('is-filtered-out');
      } else {
        const keep = chip.classList.contains(`is-kind-${kindFilter}`);
        chip.classList.toggle('is-filtered-out', !keep);
      }
    }
  }

  function highlightConnections(svgEl, nodeId) {
    if (!svgEl) return;
    const hasFocus = Boolean(nodeId);
    svgEl.classList.toggle('has-focus', hasFocus);
    const connected = new Set();
    if (hasFocus) connected.add(nodeId);

    const edges = svgEl.querySelectorAll('.tj-pg-spoke, .tj-pg-cross-edge');
    for (let i = 0; i < edges.length; i++) {
      const el = edges[i];
      const f = el.getAttribute('data-edge-from');
      const t = el.getAttribute('data-edge-to');
      const match = hasFocus && (f === nodeId || t === nodeId);
      el.classList.toggle('is-lit', match);
      if (match) {
        if (f) connected.add(f);
        if (t) connected.add(t);
      }
    }

    const pills = svgEl.querySelectorAll('.tj-pg-edge-pill');
    for (let i = 0; i < pills.length; i++) {
      const t = pills[i].getAttribute('data-edge-to');
      pills[i].classList.toggle('is-lit', hasFocus && (t === nodeId || connected.has(t)));
    }

    const nodes = svgEl.querySelectorAll('.tj-pg-node');
    for (let i = 0; i < nodes.length; i++) {
      const nid = nodes[i].getAttribute('data-node-id');
      nodes[i].classList.toggle('is-lit', hasFocus && connected.has(nid));
    }
  }

  function renderIntoSlot(personId, options = {}) {
    if (typeof document === 'undefined') return null;
    const slot = options.slot || document.getElementById('tj-person-graph-slot');
    if (!slot || !personId) return null;

    const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    const personsById = options.personsById ? toPersonMap(options.personsById) : getPersonsMapFromDrawer();
    if (!personsById.has(personId)) {
      slot.innerHTML = '';
      return null;
    }

    const isNewPerson = state.personId !== personId;
    state.personId = personId;
    if (isNewPerson) {
      state.viewMode = options.viewMode || 'ego';
      state.kindFilter = 'all';
    } else {
      if (options.viewMode) state.viewMode = options.viewMode;
      if (options.kindFilter !== undefined) state.kindFilter = options.kindFilter;
    }

    // Precompute availability of Clan Tree & Master-Disciple Tree (fast < 0.3 ms)
    const egoFull = buildEgoGraphLayout(personId, personsById, { kindFilter: 'all' });
    const clanTree = buildLineageTreeLayout(personId, personsById, 'clan');
    const lineageTree = buildLineageTreeLayout(personId, personsById, 'lineage');

    // Auto-fallback to an available mode if current mode has no data
    if (state.viewMode === 'ego' && egoFull.totalNeighbors === 0) {
      if (clanTree.hasData) state.viewMode = 'clan';
      else if (lineageTree.hasData) state.viewMode = 'lineage';
    } else if (state.viewMode === 'clan' && !clanTree.hasData) {
      state.viewMode = egoFull.totalNeighbors > 0 ? 'ego' : lineageTree.hasData ? 'lineage' : 'ego';
    } else if (state.viewMode === 'lineage' && !lineageTree.hasData) {
      state.viewMode = egoFull.totalNeighbors > 0 ? 'ego' : clanTree.hasData ? 'clan' : 'ego';
    }

    if (egoFull.totalNeighbors === 0 && !clanTree.hasData && !lineageTree.hasData) {
      slot.innerHTML = '';
      return null;
    }

    const activeEgo =
      state.viewMode === 'ego'
        ? state.kindFilter === 'all'
          ? egoFull
          : buildEgoGraphLayout(personId, personsById, { kindFilter: state.kindFilter })
        : null;

    const svgHtml =
      state.viewMode === 'ego'
        ? renderEgoSvg(activeEgo)
        : state.viewMode === 'clan'
          ? renderTreeSvg(clanTree)
          : renderTreeSvg(lineageTree);

    // Filter pills for Ego mode when multiple kinds exist
    const presentKinds = KIND_ORDER.filter((k) => egoFull.kindCounts[k] > 0);
    let filterRowHtml = '';
    if (state.viewMode === 'ego' && presentKinds.length >= 2) {
      const pills = [
        `<button type="button" class="tj-pg-filter-pill${state.kindFilter === 'all' ? ' is-active' : ''}" data-pg-kind="all">全部 (${egoFull.totalNeighbors})</button>`,
      ];
      for (let i = 0; i < presentKinds.length; i++) {
        const k = presentKinds[i];
        const m = getKindMeta(k);
        pills.push(
          `<button type="button" class="tj-pg-filter-pill${state.kindFilter === k ? ' is-active' : ''}" data-pg-kind="${escapeHtml(k)}" style="--pg-kind-color:${escapeHtml(m.color)}"><span class="tj-pg-kind-dot" style="background:${escapeHtml(m.color)}"></span>${escapeHtml(m.label)} (${egoFull.kindCounts[k]})</button>`
        );
      }
      filterRowHtml = `<div class="tj-pg-filter-row" role="group" aria-label="按关系类型筛选">${pills.join('')}</div>`;
    }

    // Default inspector prompt
    let defaultHint = '悬停连线或节点查看关系明细 · 点击人物节点立即跳转';
    if (state.viewMode === 'ego' && activeEgo && activeEgo.crossEdges.length > 0) {
      defaultHint = `含 ${activeEgo.crossEdges.length} 条邻点三角连边（虚线）· 点击节点跳转`;
    } else if (state.viewMode === 'clan') {
      defaultHint = '实线框可点击跳转人物志 · 虚线框为史载亲属';
    } else if (state.viewMode === 'lineage') {
      defaultHint = '展示师长、同门与门人脉络 · 实线框可点击跳转';
    }

    slot.innerHTML = [
      '<div class="tj-pg-shell">',
      '  <div class="tj-pg-toolbar">',
      '    <div class="tj-pg-mode-switch" role="tablist" aria-label="人物图谱视图切换">',
      `      <button type="button" class="tj-pg-mode-btn${state.viewMode === 'ego' ? ' is-active' : ''}" role="tab" aria-selected="${state.viewMode === 'ego'}" data-pg-mode="ego"${egoFull.totalNeighbors === 0 ? ' disabled' : ''}>关系图谱${egoFull.totalNeighbors ? ` (${egoFull.totalNeighbors})` : ''}</button>`,
      `      <button type="button" class="tj-pg-mode-btn${state.viewMode === 'clan' ? ' is-active' : ''}" role="tab" aria-selected="${state.viewMode === 'clan'}" data-pg-mode="clan"${!clanTree.hasData ? ' disabled' : ''}>宗族谱系</button>`,
      `      <button type="button" class="tj-pg-mode-btn${state.viewMode === 'lineage' ? ' is-active' : ''}" role="tab" aria-selected="${state.viewMode === 'lineage'}" data-pg-mode="lineage"${!lineageTree.hasData ? ' disabled' : ''}>师承脉络</button>`,
      '    </div>',
      '  </div>',
      filterRowHtml,
      `  <div class="tj-pg-canvas">${svgHtml}</div>`,
      `  <div id="tj-pg-inspector" class="tj-pg-inspector" data-default="${escapeHtml(defaultHint)}">${escapeHtml(defaultHint)}</div>`,
      '</div>',
    ].join('\n');

    syncRelListFilter(slot, state.viewMode === 'ego' ? state.kindFilter : 'all');
    bindSlotInteractions(slot);

    const t1 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    state.lastRenderMs = Number((t1 - t0).toFixed(3));
    slot.setAttribute('data-graph-mode', state.viewMode);
    slot.setAttribute('data-render-ms', String(state.lastRenderMs));

    state.lastLayoutSummary = {
      personId,
      viewMode: state.viewMode,
      kindFilter: state.kindFilter,
      egoNeighbors: egoFull.totalNeighbors,
      crossEdges: activeEgo ? activeEgo.crossEdges.length : 0,
      hasClanTree: clanTree.hasData,
      hasLineageTree: lineageTree.hasData,
      renderMs: state.lastRenderMs,
    };

    return state.lastLayoutSummary;
  }

  function bindSlotInteractions(slot) {
    if (!slot || slot.__tjPgBound) return;
    slot.__tjPgBound = true;

    const setInspector = (text) => {
      const box = slot.querySelector('#tj-pg-inspector');
      if (!box) return;
      box.textContent = text || box.getAttribute('data-default') || '';
      box.classList.toggle('is-active', Boolean(text));
    };

    slot.addEventListener('click', (e) => {
      const modeBtn = e.target && e.target.closest && e.target.closest('.tj-pg-mode-btn');
      if (modeBtn && !modeBtn.disabled) {
        const nextMode = modeBtn.getAttribute('data-pg-mode');
        if (nextMode && nextMode !== state.viewMode) {
          renderIntoSlot(state.personId, { slot, viewMode: nextMode });
        }
        return;
      }

      const filterBtn = e.target && e.target.closest && e.target.closest('.tj-pg-filter-pill');
      if (filterBtn) {
        const nextKind = filterBtn.getAttribute('data-pg-kind') || 'all';
        renderIntoSlot(state.personId, { slot, kindFilter: nextKind });
        return;
      }

      const nodeEl = e.target && e.target.closest && e.target.closest('.tj-pg-node');
      if (nodeEl) {
        const clickable = nodeEl.getAttribute('data-clickable') === 'true';
        const targetId = nodeEl.getAttribute('data-node-id');
        if (clickable && targetId) {
          const drawer = getPersonDrawer();
          if (drawer && typeof drawer.openPerson === 'function') {
            drawer.openPerson(targetId, { pushHop: true });
          }
          return;
        }
        const info = nodeEl.getAttribute('data-node-info');
        if (info) setInspector(info);
        return;
      }

      const edgeEl =
        e.target && e.target.closest && e.target.closest('.tj-pg-spoke, .tj-pg-cross-edge, .tj-pg-edge-pill, .tj-pg-tree-edge');
      if (edgeEl) {
        const info = edgeEl.getAttribute('data-edge-info');
        if (info) setInspector(info);
      }
    });

    slot.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const nodeEl = e.target && e.target.closest && e.target.closest('.tj-pg-node[data-clickable="true"]');
      if (!nodeEl) return;
      e.preventDefault();
      const targetId = nodeEl.getAttribute('data-node-id');
      const drawer = getPersonDrawer();
      if (targetId && drawer && typeof drawer.openPerson === 'function') {
        drawer.openPerson(targetId, { pushHop: true });
      }
    });

    slot.addEventListener('mouseover', (e) => {
      const svg = slot.querySelector('.tj-pg-svg');
      const nodeEl = e.target && e.target.closest && e.target.closest('.tj-pg-node');
      if (nodeEl) {
        const info = nodeEl.getAttribute('data-node-info');
        if (info) setInspector(info);
        const nid = nodeEl.getAttribute('data-node-id');
        if (svg && svg.getAttribute('data-view') === 'ego' && nid) {
          highlightConnections(svg, nid);
        }
        return;
      }
      const edgeEl =
        e.target && e.target.closest && e.target.closest('.tj-pg-spoke, .tj-pg-cross-edge, .tj-pg-edge-pill, .tj-pg-tree-edge');
      if (edgeEl) {
        const info = edgeEl.getAttribute('data-edge-info');
        if (info) setInspector(info);
      }
    });

    slot.addEventListener('mouseleave', () => {
      const svg = slot.querySelector('.tj-pg-svg');
      if (svg) highlightConnections(svg, null);
      setInspector('');
    });
  }

  function mount() {
    if (state.mounted || typeof window === 'undefined') return;
    state.mounted = true;

    window.addEventListener('tongjian:person-open', (ev) => {
      const pid = ev && ev.detail && ev.detail.personId;
      if (pid) renderIntoSlot(pid);
    });

    // If a person is already open when this module finishes loading, render immediately
    const drawer = getPersonDrawer();
    if (drawer && typeof drawer.getState === 'function') {
      const st = drawer.getState();
      if (st && st.open && st.activePersonId) {
        renderIntoSlot(st.activePersonId);
      }
    }
  }

  return {
    KIND_META,
    KIND_ORDER,
    FACTION_TINTS,
    getFactionTint,
    getKindMeta,
    boxesOverlap,
    matchRegistryName,
    classifyKinDirection,
    classifyLineageDirection,
    buildEgoGraphLayout,
    buildLineageTreeLayout,
    renderEgoSvg,
    renderTreeSvg,
    renderIntoSlot,
    mount,
    getState: () => ({
      mounted: state.mounted,
      personId: state.personId,
      viewMode: state.viewMode,
      kindFilter: state.kindFilter,
      lastRenderMs: state.lastRenderMs,
      lastLayoutSummary: state.lastLayoutSummary,
    }),
  };
});
