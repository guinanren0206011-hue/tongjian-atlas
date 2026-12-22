/**
 * Tongjian Atlas Studio — Wave 2 Person Wiki Drawer, Alias Disambiguation & Upstream Journey Bridge
 *
 * Strictly isolated zero-dependency UMD module:
 *   - Loads canonical person registry from data/tongjian/persons_zhanguo.json
 *   - Feeds registry to window.TongjianReader.setPersonRegistry() for unified entity highlighting
 *   - Mounts a 3rd mode tab ("人物志") & sibling drawer (#tj-person-view) inside #tj-reader-panel
 *   - Preserves #tj-reader-scroll.scrollTop with zero drift across single or multi-hop person lookups
 *   - Supports alias/posthumous/taboo disambiguation, scholarly notes, clan/lineage display,
 *     clickable person-to-person relation hopping with back stack, faction jumps, cross-volume beat
 *     jumps (reusing Obsidian backlink stack), upstream atlas_person.js journey bridge, and a clean
 *     #tj-person-graph-slot mounting point for Wave 3 SVG relation graph & lineage tree.
 *
 * Browser: window.TongjianPersonDrawer | Node: CommonJS exports for unit testing.
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianPersonDrawer = exported;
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

  const DEFAULT_PERSONS_URL = 'data/tongjian/persons_zhanguo.json';

  const FACTION_TINTS = Object.freeze({
    qin: '#3d3934',
    chu: '#2d6b3f',
    zhao: '#b54434',
    wei: '#7a4988',
    han: '#d46b27',
    qi: '#2b7270',
    yan: '#365880',
    zhou: '#2585a3',
    jin: '#6b5344',
    lu: '#5b7052',
    wei_minor: '#5f7d8c',
    song_dyn: '#3c5a77',
  });

  // Upstream Warring States journey keys registered lazily inside js/lore_detail.js (PERSON_PROFILES_LAZY)
  const LAZY_UPSTREAM_PERSON_KEYS = Object.freeze(new Set([
    'sunbin',
    'mengzi',
    'quyuan',
    'limu',
  ]));

  const ALIAS_KIND_LABELS = Object.freeze({
    posthumous: '谥号',
    clan_name: '氏称',
    alternate_record: '史籍异名',
    taboo_or_variant: '通假/异写',
    courtesy: '字号',
    title_name: '尊称/爵称',
    short_name: '正文省称',
  });

  const RELATION_KIND_LABELS = Object.freeze({
    monarch_minister: '君臣',
    teacher_student: '师承',
    kin: '宗亲',
    ally: '同盟',
    rival: '敌对',
    recommended: '举荐',
    colleague: '同僚',
    successor: '嗣承',
    commentary: '史论',
  });

  const BEAT_DIRECTORY = Object.freeze({
    tj_v001_b01: { year: -403, title: '三家分晋：初命韩赵魏为诸侯', volume: 1 },
    tj_v001_b02: { year: -402, title: '周威烈王崩与盗杀楚声王', volume: 1 },
    tj_v001_b04: { year: -400, title: '三晋伐楚、郑围阳翟与三君易位', volume: 1 },
    tj_v001_b07: { year: -397, title: '聂政刺杀韩相侠累', volume: 1 },
    tj_v001_b11: { year: -391, title: '秦取韩宜阳六邑与田和迁齐康公', volume: 1 },
    tj_v001_b13: { year: -389, title: '田和浊泽之会请为诸侯', volume: 1 },
    tj_v001_b14: { year: -387, title: '秦取南郑、魏文侯薨与吴起奔楚', volume: 1 },
    tj_v001_b15: { year: -386, title: '田氏代齐：初命田和为诸侯', volume: 1 },
    tj_v001_b16: { year: -385, title: '秦献公归立与韩取郑阳城', volume: 1 },
    tj_v001_b19: { year: -381, title: '楚悼王薨与吴起变法遇害', volume: 1 },
    tj_v001_b21: { year: -379, title: '姜齐绝祀、田氏尽并齐与齐威王立', volume: 1 },
    tj_v001_b23: { year: -377, title: '蜀取楚兹方与子思论卫政', volume: 1 },
    tj_v001_b28: { year: -371, title: '魏取楚鲁阳、严遂弑韩哀侯与魏国争立', volume: 1 },
    tj_v001_b29: { year: -370, title: '齐威王来朝与烹阿封即墨', volume: 1 },
    tj_v001_b30: { year: -369, title: '周烈王崩与韩赵伐魏浊泽之战', volume: 1 },
    tj_v002_b01: { year: -368, title: '齐伐魏取观津与赵侵齐取长城', volume: 2 },
    tj_v002_b02: { year: -366, title: '魏韩宅阳之会与秦败魏韩于洛阳', volume: 2 },
    tj_v002_b03: { year: -365, title: '魏伐宋', volume: 2 },
    tj_v002_b04: { year: -364, title: '石门之战：秦献公大败三晋', volume: 2 },
    tj_v002_b05: { year: -362, title: '浍水与少梁之战、秦孝公即位', volume: 2 },
    tj_v002_b06: { year: -361, title: '秦孝公下求贤令与卫鞅西入秦', volume: 2 },
    tj_v002_b07: { year: -359, title: '商鞅变法与徙木立信', volume: 2 },
    tj_v002_b08: { year: -358, title: '秦败韩师于西山', volume: 2 },
    tj_v002_b09: { year: -357, title: '魏韩会于鄗', volume: 2 },
    tj_v002_b10: { year: -356, title: '赵燕会于阿与赵齐宋会于平陆', volume: 2 },
    tj_v002_b11: { year: -355, title: '齐威王与魏惠王会田论宝', volume: 2 },
    tj_v002_b12: { year: -354, title: '秦取魏少梁与魏伐赵围邯郸', volume: 2 },
    tj_v002_b13: { year: -353, title: '桂陵之战：孙膑田忌围魏救赵', volume: 2 },
    tj_v002_b14: { year: -352, title: '秦大良造伐魏与诸侯围襄陵', volume: 2 },
    tj_v002_b15: { year: -351, title: '卫鞅降固阳、魏归邯郸与申不害相韩', volume: 2 },
    tj_v002_b16: { year: -350, title: '秦徙都咸阳、废井田开阡陌与置三十一县', volume: 2 },
    tj_v002_b17: { year: -348, title: '商鞅更为赋税法', volume: 2 },
    tj_v002_b18: { year: -347, title: '赵公子范袭邯郸败死', volume: 2 },
    tj_v002_b19: { year: -346, title: '卫贬号曰侯服属三晋与鲁景公立', volume: 2 },
    tj_v002_b20: { year: -344, title: '诸侯会于京师', volume: 2 },
    tj_v002_b21: { year: -343, title: '周显王致伯于秦与秦会诸侯于逢泽', volume: 2 },
    tj_v002_b22: { year: -341, title: '马陵之战：孙膑减灶破庞涓', volume: 2 },
    tj_v002_b23: { year: -340, title: '商鞅河西之战与魏徙大梁', volume: 2 },
    tj_v002_b24: { year: -338, title: '秦孝公薨与商鞅车裂', volume: 2 },
    tj_v002_b25: { year: -337, title: '韩相申不害卒', volume: 2 },
    tj_v002_b26: { year: -336, title: '孟子见梁惠王论仁义与利', volume: 2 },
    tj_v002_b27: { year: -335, title: '秦伐韩拔宜阳', volume: 2 },
    tj_v002_b28: { year: -334, title: '齐魏徐州相王与楚大败越尽取吴故地', volume: 2 },
    tj_v002_b29: { year: -333, title: '楚围徐州与苏秦合纵六国', volume: 2 },
    tj_v002_b30: { year: -332, title: '犀首破合纵与魏献阴晋于秦', volume: 2 },
    tj_v002_b31: { year: -330, title: '秦围焦曲沃与魏尽入河西地于秦', volume: 2 },
    tj_v002_b32: { year: -329, title: '秦渡河取汾阴皮氏拔焦与楚怀王立', volume: 2 },
    tj_v002_b33: { year: -328, title: '张仪取蒲阳、魏尽入上郡十五县于秦', volume: 2 },
    tj_v002_b34: { year: -327, title: '秦县义渠与归焦曲沃于魏', volume: 2 },
    tj_v002_b35: { year: -326, title: '赵武灵王即位尊礼肥义', volume: 2 },
    tj_v002_b36: { year: -325, title: '秦惠文王初称王与卫嗣君严法', volume: 2 },
    tj_v002_b37: { year: -324, title: '张仪伐魏取陕与苏秦奔齐反间', volume: 2 },
    tj_v002_b38: { year: -323, title: '张仪会齐楚于啮桑与韩燕称王', volume: 2 },
    tj_v002_b39: { year: -322, title: '张仪相魏与秦伐魏取曲沃平周', volume: 2 },
    tj_v002_b40: { year: -321, title: '周显王崩、田婴封薛与孟尝君养士', volume: 2 },
    tj_v003_b01: { year: -316, title: '秦司马错伐灭巴蜀', volume: 3 },
    tj_v003_b02: { year: -312, title: '丹阳之战破楚取汉中', volume: 3 },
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

  function formatYearShort(year) {
    if (!Number.isInteger(year) || year === 0) return '—';
    return year < 0 ? `前${-year}年` : `公元${year}年`;
  }

  function getAliasKindLabel(kind) {
    return ALIAS_KIND_LABELS[kind] || '异称';
  }

  function getRelationKindLabel(kind) {
    return RELATION_KIND_LABELS[kind] || '关联';
  }

  function getFactionTint(factionId) {
    return FACTION_TINTS[factionId] || '#7d4e1d';
  }

  function resolvePersonByIdOrName(query, personsById) {
    if (!query || typeof query !== 'string' || !personsById) return null;
    const q = query.trim();
    if (!q) return null;

    if (personsById instanceof Map) {
      if (personsById.has(q)) return personsById.get(q);
      for (const p of personsById.values()) {
        if (p.canonicalName === q) return p;
        if (Array.isArray(p.autoMatchForms) && p.autoMatchForms.includes(q)) return p;
        if (Array.isArray(p.aliases) && p.aliases.some((a) => a && a.name === q)) return p;
      }
      return null;
    }

    if (Array.isArray(personsById)) {
      for (let i = 0; i < personsById.length; i++) {
        const p = personsById[i];
        if (!p) continue;
        if (p.id === q || p.canonicalName === q) return p;
        if (Array.isArray(p.autoMatchForms) && p.autoMatchForms.includes(q)) return p;
        if (Array.isArray(p.aliases) && p.aliases.some((a) => a && a.name === q)) return p;
      }
    }
    return null;
  }

  function buildPersonAppearanceList(person, currentBeats = []) {
    if (!person || !Array.isArray(person.relatedBeatIds)) return [];
    const liveMap = new Map();
    if (Array.isArray(currentBeats)) {
      for (let i = 0; i < currentBeats.length; i++) {
        const b = currentBeats[i];
        if (b && b.id) liveMap.set(b.id, b);
      }
    }

    const out = [];
    const seen = new Set();
    for (let i = 0; i < person.relatedBeatIds.length; i++) {
      const bid = person.relatedBeatIds[i];
      if (!bid || seen.has(bid)) continue;
      seen.add(bid);
      const live = liveMap.get(bid);
      const dir = BEAT_DIRECTORY[bid];
      out.push({
        beatId: bid,
        year: (live && live.year) || (dir && dir.year) || null,
        title: (live && live.title) || (dir && dir.title) || bid,
        volume: (live && live.volume) || (dir && dir.volume) || 1,
        inCurrentVolume: Boolean(live),
      });
    }
    return out;
  }

  function pushPersonHop(stack, entry, maxDepth = 12) {
    if (!Array.isArray(stack) || !entry || !entry.personId) return stack;
    const prev = stack.length ? stack[stack.length - 1] : null;
    if (prev && prev.personId === entry.personId) return stack;
    stack.push({
      personId: entry.personId,
      canonicalName: entry.canonicalName || entry.personId,
      surface: entry.surface || '',
    });
    if (stack.length > maxDepth) {
      stack.splice(0, stack.length - maxDepth);
    }
    return stack;
  }

  function popPersonHop(stack) {
    if (!Array.isArray(stack) || !stack.length) return null;
    return stack.pop();
  }

  /* --------------------------------------------------------------------------
     Browser Runtime Controller
     -------------------------------------------------------------------------- */

  const state = {
    mounted: false,
    loaded: false,
    open: false,
    personsList: [],
    personsById: new Map(),
    activePerson: null,
    activeSurface: '',
    hopHistory: [],
    savedReaderScrollTop: 0,
    currentBeats: [],
    lastOpenMs: 0,
    els: {},
  };

  function getReaderApi() {
    return typeof window !== 'undefined' && window.TongjianReader ? window.TongjianReader : null;
  }

  function getFactionApi() {
    return typeof window !== 'undefined' && window.TongjianFactionDrawer ? window.TongjianFactionDrawer : null;
  }

  function getAtlasApp() {
    return typeof window !== 'undefined' && window.atlasApp && !window.atlasApp.__guardBlocked
      ? window.atlasApp
      : null;
  }

  function hasUpstreamPersonProfile(upstreamKey) {
    if (!upstreamKey) return false;
    if (LAZY_UPSTREAM_PERSON_KEYS.has(upstreamKey)) return true;
    if (
      typeof window !== 'undefined' &&
      window.HistoricalAtlasController &&
      Array.isArray(window.HistoricalAtlasController.PERSON_PROFILES)
    ) {
      return window.HistoricalAtlasController.PERSON_PROFILES.some((p) => p && p.key === upstreamKey);
    }
    return true;
  }

  function restoreScrollPosition(targetScroll) {
    const readerScroll = document.getElementById('tj-reader-scroll');
    if (!readerScroll) return;
    const safeScroll = Number.isFinite(targetScroll) && targetScroll >= 0 ? targetScroll : 0;
    readerScroll.scrollTop = safeScroll;
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (!state.open) {
          readerScroll.scrollTop = safeScroll;
        }
      });
    }
  }

  function syncTabsUi() {
    const {
      panel,
      tabPersonGroup,
      tabPerson,
      tabPersonSwatch,
      tabPersonLabel,
      tabPersonClose,
      view,
    } = state.els;
    if (!panel) return;

    panel.classList.toggle('tj-person-mode', state.open);
    if (view) view.setAttribute('data-open', String(state.open));

    const tabReader = document.getElementById('tj-tab-reader');
    const tabFaction = document.getElementById('tj-tab-faction');
    const tabFactionGroup = document.getElementById('tj-tab-faction-group');

    if (state.open) {
      if (tabReader) {
        tabReader.classList.remove('is-active');
        tabReader.setAttribute('aria-selected', 'false');
      }
      if (tabFaction) {
        tabFaction.classList.remove('is-active');
        tabFaction.setAttribute('aria-selected', 'false');
      }
      if (tabFactionGroup) {
        tabFactionGroup.classList.remove('is-active');
      }
    } else if (!panel.classList.contains('tj-faction-mode')) {
      if (tabReader) {
        tabReader.classList.add('is-active');
        tabReader.setAttribute('aria-selected', 'true');
      }
    }

    if (tabPersonGroup) {
      tabPersonGroup.classList.toggle('is-active', state.open);
      tabPersonGroup.classList.toggle('has-person', Boolean(state.activePerson));
    }
    if (tabPerson) {
      tabPerson.classList.toggle('is-active', state.open);
      tabPerson.setAttribute('aria-selected', String(state.open));
    }
    if (state.activePerson) {
      const tint = getFactionTint(state.activePerson.factionId);
      if (tabPersonLabel) tabPersonLabel.textContent = state.activePerson.canonicalName;
      if (tabPersonSwatch) {
        tabPersonSwatch.style.setProperty('--tj-tab-tint', tint);
        tabPersonSwatch.style.display = 'inline-block';
      }
      if (tabPersonClose) tabPersonClose.style.display = state.open ? 'inline-flex' : 'none';
    } else {
      if (tabPersonLabel) tabPersonLabel.textContent = '人物志';
      if (tabPersonSwatch) tabPersonSwatch.style.display = 'none';
      if (tabPersonClose) tabPersonClose.style.display = 'none';
    }
  }

  function renderPersonView(person, activeSurface) {
    const { view } = state.els;
    if (!view || !person) return;

    const tint = getFactionTint(person.factionId);
    const prevHop = state.hopHistory.length ? state.hopHistory[state.hopHistory.length - 1] : null;
    const appearances = buildPersonAppearanceList(person, state.currentBeats);
    const canBridgeJourney = Boolean(person.upstreamPersonKey && hasUpstreamPersonProfile(person.upstreamPersonKey));

    // Name subtitle (courtesy / posthumous)
    const subParts = [];
    if (person.posthumousTitle) subParts.push(`谥 ${person.posthumousTitle}`);
    if (person.courtesyName) subParts.push(`字 ${person.courtesyName}`);
    if (person.activeSpan) subParts.push(person.activeSpan);

    // Aliases list (canonical + all structured aliases)
    const aliasRows = [];
    const canonicalMatched = !activeSurface || activeSurface === person.canonicalName;
    aliasRows.push(
      `<div class="tj-per-alias-item${canonicalMatched ? ' is-matched' : ''}">` +
        `<span class="tj-per-alias-name">${escapeHtml(person.canonicalName)}</span>` +
        `<span class="tj-per-alias-kind">本名</span>` +
        (canonicalMatched && activeSurface ? '<span class="tj-per-alias-hit">当前正文称谓</span>' : '') +
        `<span class="tj-per-alias-note">姓氏 ${escapeHtml(person.surname || '未详')}${person.givenName ? ` · 名 ${escapeHtml(person.givenName)}` : ''}</span>` +
      '</div>'
    );
    const aliases = Array.isArray(person.aliases) ? person.aliases : [];
    for (let i = 0; i < aliases.length; i++) {
      const a = aliases[i];
      if (!a || !a.name) continue;
      const isHit = Boolean(activeSurface && activeSurface === a.name);
      aliasRows.push(
        `<div class="tj-per-alias-item${isHit ? ' is-matched' : ''}">` +
          `<span class="tj-per-alias-name">${escapeHtml(a.name)}</span>` +
          `<span class="tj-per-alias-kind">${escapeHtml(getAliasKindLabel(a.kind))}</span>` +
          (isHit ? '<span class="tj-per-alias-hit">当前正文称谓</span>' : '') +
          (a.note ? `<span class="tj-per-alias-note">${escapeHtml(a.note)}</span>` : '') +
        '</div>'
      );
    }

    // Clan & Lineage rows
    const clan = person.clan && typeof person.clan === 'object' ? person.clan : null;
    const clanItems = [];
    if (clan) {
      if (clan.surname) clanItems.push(`<div class="tj-per-clan-row"><span class="tj-per-clan-k">氏族</span><span class="tj-per-clan-v">${escapeHtml(clan.surname)}</span></div>`);
      if (clan.lineage) clanItems.push(`<div class="tj-per-clan-row"><span class="tj-per-clan-k">源流</span><span class="tj-per-clan-v">${escapeHtml(clan.lineage)}</span></div>`);
      if (clan.father) clanItems.push(`<div class="tj-per-clan-row"><span class="tj-per-clan-k">父祖</span><span class="tj-per-clan-v">${escapeHtml(clan.father)}</span></div>`);
      if (Array.isArray(clan.children) && clan.children.length) {
        clanItems.push(`<div class="tj-per-clan-row"><span class="tj-per-clan-k">后嗣</span><span class="tj-per-clan-v">${escapeHtml(clan.children.join('、'))}</span></div>`);
      }
      if (Array.isArray(clan.teachers) && clan.teachers.length) {
        clanItems.push(`<div class="tj-per-clan-row"><span class="tj-per-clan-k">师承</span><span class="tj-per-clan-v">${escapeHtml(clan.teachers.join('、'))}</span></div>`);
      }
      if (Array.isArray(clan.disciples) && clan.disciples.length) {
        clanItems.push(`<div class="tj-per-clan-row"><span class="tj-per-clan-k">门人</span><span class="tj-per-clan-v">${escapeHtml(clan.disciples.join('、'))}</span></div>`);
      }
    }

    // Clickable Relations chips
    const relations = Array.isArray(person.relations) ? person.relations : [];
    const relHtml = relations
      .map((rel) => {
        const target = state.personsById.get(rel.targetId);
        const targetName = target ? target.canonicalName : rel.targetId;
        const kindLbl = getRelationKindLabel(rel.kind);
        if (target) {
          return (
            `<button type="button" class="tj-per-rel-chip is-kind-${escapeHtml(rel.kind)}" data-rel-person="${escapeHtml(rel.targetId)}" title="${escapeHtml(rel.label)}">` +
              `<span class="tj-per-rel-kind">${escapeHtml(kindLbl)}</span>` +
              `<span class="tj-per-rel-name">${escapeHtml(targetName)}</span>` +
              `<span class="tj-per-rel-desc">${escapeHtml(rel.label)}</span>` +
            '</button>'
          );
        }
        return (
          `<span class="tj-per-rel-chip is-static">` +
            `<span class="tj-per-rel-kind">${escapeHtml(kindLbl)}</span>` +
            `<span class="tj-per-rel-name">${escapeHtml(targetName)}</span>` +
            `<span class="tj-per-rel-desc">${escapeHtml(rel.label)}</span>` +
          '</span>'
        );
      })
      .join('');

    // Beat Appearances
    const appHtml = appearances
      .map((ap) => {
        const yrText = ap.year ? formatYearShort(ap.year) : '';
        return (
          '<div class="tj-per-beat-item">' +
            `<div class="tj-per-beat-meta"><span class="tj-per-beat-yr">${escapeHtml(yrText)}</span><span class="tj-per-beat-vol">卷${escapeHtml(ap.volume)}</span></div>` +
            `<div class="tj-per-beat-title">${escapeHtml(ap.title)}</div>` +
            `<button type="button" class="tj-per-jump-btn" data-jump-beat="${escapeHtml(ap.beatId)}">跳至正文 ↗</button>` +
          '</div>'
        );
      })
      .join('');

    const canJumpFaction =
      person.factionId &&
      person.factionId !== 'jin' &&
      person.factionId !== 'wei_minor' &&
      person.factionId !== 'lu' &&
      person.factionId !== 'song_dyn';

    view.innerHTML = [
      `<div class="tj-per-hero" style="border-left: 4px solid ${escapeHtml(tint)}">`,
      '  <div class="tj-per-hero-top">',
      '    <div class="tj-per-title-group">',
      `      <h2 class="tj-per-name">${escapeHtml(person.canonicalName)}</h2>`,
      canJumpFaction
        ? `      <button type="button" class="tj-per-faction-pill" data-open-faction="${escapeHtml(person.factionId)}" style="background:${escapeHtml(tint)}" title="查看政权本末与君主世系">${escapeHtml(person.factionLabel)} ↗</button>`
        : `      <span class="tj-per-faction-pill is-static" style="background:${escapeHtml(tint)}">${escapeHtml(person.factionLabel)}</span>`,
      '    </div>',
      '    <div class="tj-per-nav-btns">',
      prevHop
        ? `      <button id="tj-per-hop-back" class="tj-per-hop-btn" type="button" title="返回上一位人物">← ${escapeHtml(prevHop.canonicalName)}</button>`
        : '',
      '      <button id="tj-per-back-btn" class="tj-per-back-btn" type="button">← 返回正文</button>',
      '    </div>',
      '  </div>',
      subParts.length ? `  <div class="tj-per-sub">${escapeHtml(subParts.join(' · '))}</div>` : '',
      '  <div class="tj-per-roles">',
      (person.roles || []).map((r) => `<span class="tj-per-role-pill">${escapeHtml(r)}</span>`).join(''),
      '  </div>',
      canBridgeJourney
        ? `  <div class="tj-per-journey-row"><button id="tj-per-open-journey" class="tj-per-journey-btn" type="button" data-upstream-person="${escapeHtml(person.upstreamPersonKey)}">在地图展开生平行迹（点人溯事）↗</button></div>`
        : '',
      '</div>',
      '<div class="tj-per-body">',
      '  <section class="tj-per-card">',
      '    <h3 class="tj-per-sec-title">生平简述</h3>',
      `    <p class="tj-per-summary">${escapeHtml(person.summary)}</p>`,
      '  </section>',
      person.scholarlyNotes
        ? [
            '  <section class="tj-per-card tj-per-scholarly">',
            '    <h3 class="tj-per-sec-title">名号考辨与史源提示</h3>',
            `    <p class="tj-per-notes">${escapeHtml(person.scholarlyNotes)}</p>`,
            '  </section>',
          ].join('\n')
        : '',
      '  <section class="tj-per-card">',
      `    <h3 class="tj-per-sec-title">异名、谥号与称谓对照（${aliases.length + 1}）</h3>`,
      `    <div class="tj-per-alias-list">${aliasRows.join('')}</div>`,
      '  </section>',
      clanItems.length || relHtml
        ? [
            '  <section class="tj-per-card">',
            '    <h3 class="tj-per-sec-title">氏族师承与人物关系图谱</h3>',
            clanItems.length ? `    <div class="tj-per-clan-grid">${clanItems.join('')}</div>` : '',
            `    <div id="tj-person-graph-slot" class="tj-person-graph-slot" data-person-id="${escapeHtml(person.id)}"></div>`,
            relHtml ? `    <div class="tj-per-rel-list">${relHtml}</div>` : '',
            '  </section>',
          ].join('\n')
        : '',
      appearances.length
        ? [
            '  <section class="tj-per-card">',
            `    <h3 class="tj-per-sec-title">本卷出场编年（${appearances.length} 节）</h3>`,
            `    <div class="tj-per-beat-list">${appHtml}</div>`,
            '  </section>',
          ].join('\n')
        : '',
      '</div>',
    ].join('\n');

    view.setAttribute('data-active-person', person.id);
    view.setAttribute('data-active-surface', activeSurface || person.canonicalName);
    view.setAttribute('data-alias-count', String(aliases.length));
    view.setAttribute('data-relation-count', String(relations.length));
  }

  function openPerson(idOrName, options = {}) {
    const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    const person = resolvePersonByIdOrName(idOrName, state.personsById);
    if (!person) return null;

    const reader = getReaderApi();
    if (reader && typeof reader.getState === 'function') {
      const rs = reader.getState();
      if (rs.collapsed && typeof reader.setCollapsed === 'function') {
        reader.setCollapsed(false);
      }
      if (typeof reader.closeHuPopover === 'function') {
        reader.closeHuPopover();
      }
    }

    // Save reader scrollTop when entering Person Wiki from Reader mode
    const panel = state.els.panel;
    const wasInFaction = Boolean(panel && panel.classList.contains('tj-faction-mode'));
    if (!state.open && !wasInFaction) {
      const readerScroll = document.getElementById('tj-reader-scroll');
      if (readerScroll) state.savedReaderScrollTop = readerScroll.scrollTop;
    }

    // Quietly exit faction mode if it was active so modes stay mutually exclusive
    if (wasInFaction && panel) {
      panel.classList.remove('tj-faction-mode');
      const facView = document.getElementById('tj-faction-view');
      if (facView) facView.setAttribute('data-open', 'false');
    }

    if (options.pushHop && state.open && state.activePerson && state.activePerson.id !== person.id) {
      pushPersonHop(state.hopHistory, {
        personId: state.activePerson.id,
        canonicalName: state.activePerson.canonicalName,
        surface: state.activeSurface,
      });
    } else if (!options.keepHistory) {
      state.hopHistory.length = 0;
    }

    state.activePerson = person;
    state.activeSurface = typeof options.surface === 'string' ? options.surface : person.canonicalName;
    state.open = true;

    renderPersonView(person, state.activeSurface);
    syncTabsUi();

    const t1 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    state.lastOpenMs = Number((t1 - t0).toFixed(3));
    if (state.els.view) {
      state.els.view.setAttribute('data-open-ms', String(state.lastOpenMs));
    }

    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent('tongjian:person-open', {
          detail: {
            personId: person.id,
            canonicalName: person.canonicalName,
            surface: state.activeSurface,
            openMs: state.lastOpenMs,
          },
        })
      );
    }

    return { person, openMs: state.lastOpenMs };
  }

  function closePerson({ restoreScroll = true } = {}) {
    if (!state.open) return false;
    state.open = false;
    syncTabsUi();
    if (restoreScroll) {
      restoreScrollPosition(state.savedReaderScrollTop);
    }
    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(
        new CustomEvent('tongjian:person-close', {
          detail: { restoredScrollTop: state.savedReaderScrollTop },
        })
      );
    }
    return true;
  }

  function openUpstreamJourney(upstreamKey) {
    if (!upstreamKey) return false;
    const reader = getReaderApi();
    if (reader && typeof reader.getState === 'function' && typeof reader.setMobileSheet === 'function') {
      const rs = reader.getState();
      if (rs.mobileSheet === 'full') {
        reader.setMobileSheet('half', { syncCamera: false });
      }
    }
    const app = getAtlasApp();
    if (app && typeof app._openPerson === 'function') {
      app._openPerson(upstreamKey, 0);
      return true;
    }
    if (app && typeof app.openPersonChronicle === 'function') {
      app.openPersonChronicle(upstreamKey, 0);
      return true;
    }
    if (typeof window !== 'undefined' && window.atlasAPI && typeof window.atlasAPI.openPerson === 'function') {
      window.atlasAPI.openPerson(upstreamKey, 0);
      return true;
    }
    return false;
  }

  function jumpToBeat(beatId) {
    if (!beatId) return false;
    closePerson({ restoreScroll: false });
    const fac = getFactionApi();
    if (fac && typeof fac.jumpToBeatById === 'function') {
      return fac.jumpToBeatById(beatId);
    }
    const reader = getReaderApi();
    if (reader && Array.isArray(state.currentBeats)) {
      const idx = state.currentBeats.findIndex((b) => b && b.id === beatId);
      if (idx >= 0) {
        reader.selectBeat(idx);
        return true;
      }
    }
    return false;
  }

  function buildDom() {
    const panel = document.getElementById('tj-reader-panel');
    const modeTabs = document.getElementById('tj-mode-tabs');
    if (!panel || !modeTabs) return false;
    if (document.getElementById('tj-person-view')) return true;

    // 1. Insert 3rd tab group ("人物志") into #tj-mode-tabs right before #tj-mode-hint
    const tabGroup = document.createElement('div');
    tabGroup.id = 'tj-tab-person-group';
    tabGroup.className = 'tj-mode-tab-group';
    tabGroup.innerHTML = [
      '<button id="tj-tab-person" class="tj-mode-tab" type="button" role="tab" aria-selected="false">',
      '  <span id="tj-tab-person-swatch" class="tj-tab-swatch" style="display:none"></span>',
      '  <span id="tj-tab-person-label">人物志</span>',
      '</button>',
      '<button id="tj-tab-person-close" class="tj-tab-close" type="button" title="关闭人物志并返回原阅读位置" aria-label="关闭人物志" style="display:none">×</button>',
    ].join('\n');

    const modeHint = document.getElementById('tj-mode-hint');
    if (modeHint && modeHint.parentNode === modeTabs) {
      modeTabs.insertBefore(tabGroup, modeHint);
    } else {
      modeTabs.appendChild(tabGroup);
    }

    // 2. Mount sibling Person Wiki view inside #tj-reader-panel
    const view = document.createElement('section');
    view.id = 'tj-person-view';
    view.className = 'tj-person-view';
    view.setAttribute('aria-label', '历史人物志与异名考辨抽屉');
    view.setAttribute('data-open', 'false');

    const footer = panel.querySelector('.tj-panel-footer');
    if (footer) {
      panel.insertBefore(view, footer);
    } else {
      panel.appendChild(view);
    }

    state.els = {
      panel,
      modeTabs,
      tabPersonGroup: tabGroup,
      tabPerson: tabGroup.querySelector('#tj-tab-person'),
      tabPersonSwatch: tabGroup.querySelector('#tj-tab-person-swatch'),
      tabPersonLabel: tabGroup.querySelector('#tj-tab-person-label'),
      tabPersonClose: tabGroup.querySelector('#tj-tab-person-close'),
      view,
    };

    syncTabsUi();
    return true;
  }

  function bindEvents() {
    const { tabPerson, tabPersonClose, view } = state.els;

    if (tabPerson) {
      tabPerson.addEventListener('click', (e) => {
        if (e.target && e.target.closest && e.target.closest('#tj-tab-person-close')) return;
        if (state.activePerson) {
          if (!state.open) openPerson(state.activePerson.id, { surface: state.activeSurface, keepHistory: true });
        } else {
          // Pick first matched person in current beat, or fallback to Wei Si
          const firstTag = document.querySelector('#tj-reader-scroll .tj-person-tag');
          const pid = (firstTag && firstTag.getAttribute('data-person-id')) || (state.personsList[0] && state.personsList[0].id);
          if (pid) openPerson(pid);
        }
      });
    }

    if (tabPersonClose) {
      tabPersonClose.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closePerson({ restoreScroll: true });
      });
    }

    // Exit person mode when clicking Reader or Faction tabs
    const tabReader = document.getElementById('tj-tab-reader');
    if (tabReader) {
      tabReader.addEventListener('click', () => {
        if (state.open) closePerson({ restoreScroll: true });
      });
    }
    const tabFaction = document.getElementById('tj-tab-faction');
    if (tabFaction) {
      tabFaction.addEventListener('click', () => {
        if (state.open) closePerson({ restoreScroll: false });
      });
    }

    // Delegated clicks inside #tj-person-view
    if (view) {
      view.addEventListener('click', (e) => {
        const backBtn = e.target && e.target.closest && e.target.closest('#tj-per-back-btn');
        if (backBtn) {
          closePerson({ restoreScroll: true });
          return;
        }

        const hopBack = e.target && e.target.closest && e.target.closest('#tj-per-hop-back');
        if (hopBack) {
          const prev = popPersonHop(state.hopHistory);
          if (prev) openPerson(prev.personId, { surface: prev.surface, keepHistory: true });
          return;
        }

        const relBtn = e.target && e.target.closest && e.target.closest('[data-rel-person]');
        if (relBtn) {
          const targetId = relBtn.getAttribute('data-rel-person');
          if (targetId) openPerson(targetId, { pushHop: true, keepHistory: true });
          return;
        }

        const facBtn = e.target && e.target.closest && e.target.closest('[data-open-faction]');
        if (facBtn) {
          const fid = facBtn.getAttribute('data-open-faction');
          const fac = getFactionApi();
          if (fid && fac && typeof fac.openFaction === 'function') {
            closePerson({ restoreScroll: false });
            fac.openFaction(fid);
          }
          return;
        }

        const jumpBtn = e.target && e.target.closest && e.target.closest('[data-jump-beat]');
        if (jumpBtn) {
          const bid = jumpBtn.getAttribute('data-jump-beat');
          if (bid) jumpToBeat(bid);
          return;
        }

        const journeyBtn = e.target && e.target.closest && e.target.closest('[data-upstream-person]');
        if (journeyBtn) {
          const uKey = journeyBtn.getAttribute('data-upstream-person');
          if (uKey) openUpstreamJourney(uKey);
        }
      });
    }

    window.addEventListener('tongjian:person-select', (ev) => {
      const d = ev && ev.detail;
      if (!d || !d.personId) return;
      openPerson(d.personId, { surface: d.surface || '' });
    });

    window.addEventListener('tongjian:faction-open', () => {
      if (state.open) closePerson({ restoreScroll: false });
    });

    window.addEventListener('tongjian:beat-change', (ev) => {
      const d = ev && ev.detail;
      if (d && Array.isArray(d.beats)) {
        state.currentBeats = d.beats;
      }
    });
  }

  function withAssetVersion(url) {
    if (!url || typeof window === 'undefined' || !window.TONGJIAN_ASSET_VERSIONS) return url;
    const ver = window.TONGJIAN_ASSET_VERSIONS[url];
    if (!ver || String(url).includes('?')) return url;
    return `${url}?v=${ver}`;
  }

  function loadPersons(url = DEFAULT_PERSONS_URL) {
    if (typeof fetch !== 'function') return Promise.resolve(false);
    return fetch(withAssetVersion(url), { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const list = Array.isArray(data) ? data : data && Array.isArray(data.persons) ? data.persons : [];
        state.personsList = list;
        state.personsById = new Map();
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          if (p && typeof p.id === 'string' && p.id.trim()) {
            state.personsById.set(p.id.trim(), p);
          }
        }
        state.loaded = true;

        const reader = getReaderApi();
        if (reader && typeof reader.setPersonRegistry === 'function') {
          reader.setPersonRegistry(state.personsById);
          if (typeof reader.getBeats === 'function') {
            state.currentBeats = reader.getBeats();
          }
        }
        return true;
      })
      .catch(() => false);
  }

  function mount(options = {}) {
    if (state.mounted || typeof document === 'undefined') return;
    if (typeof window !== 'undefined' && window.__ATLAS_GUARD_BLOCKED) return;

    const tryMount = () => {
      if (!buildDom()) return false;
      state.mounted = true;
      bindEvents();
      loadPersons(options.personsUrl || DEFAULT_PERSONS_URL);
      return true;
    };

    if (tryMount()) return;

    let tries = 0;
    const timer = window.setInterval(() => {
      tries++;
      if (tryMount() || tries >= 40) {
        window.clearInterval(timer);
      }
    }, 50);
  }

  return {
    DEFAULT_PERSONS_URL,
    FACTION_TINTS,
    LAZY_UPSTREAM_PERSON_KEYS,
    ALIAS_KIND_LABELS,
    RELATION_KIND_LABELS,
    getAliasKindLabel,
    getRelationKindLabel,
    hasUpstreamPersonProfile,
    resolvePersonByIdOrName,
    buildPersonAppearanceList,
    pushPersonHop,
    popPersonHop,
    mount,
    loadPersons,
    openPerson,
    closePerson,
    openUpstreamJourney,
    jumpToBeat,
    getPersons: () => state.personsList.slice(),
    getState: () => ({
      mounted: state.mounted,
      loaded: state.loaded,
      open: state.open,
      personCount: state.personsList.length,
      activePersonId: state.activePerson ? state.activePerson.id : null,
      activeSurface: state.activeSurface,
      hopDepth: state.hopHistory.length,
      savedReaderScrollTop: state.savedReaderScrollTop,
      lastOpenMs: state.lastOpenMs,
    }),
  };
});
