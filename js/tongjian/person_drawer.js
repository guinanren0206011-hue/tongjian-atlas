/**
 * Tongjian Atlas Studio — Wave 2 Person Wiki Drawer, Alias Disambiguation & Upstream Journey Bridge
 *
 * Strictly isolated zero-dependency UMD module:
 *   - Loads canonical person registries from data/tongjian/persons_zhanguo.json, data/tongjian/persons_qinhan.json & data/tongjian/persons_xihan.json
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
  const exported = factory(root);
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const CATALOG_DATA =
    typeof module === 'object' && module.exports
      ? require('./catalog_data.js')
      : (root && root.TongjianCatalogData) || null;

  const DEFAULT_PERSONS_URL = 'data/tongjian/persons_zhanguo.json';
  const DEFAULT_PERSON_SHARDS = Object.freeze(
    CATALOG_DATA && Array.isArray(CATALOG_DATA.PERSON_REGISTRIES) && CATALOG_DATA.PERSON_REGISTRIES.length
      ? CATALOG_DATA.PERSON_REGISTRIES.slice()
      : [
          'data/tongjian/persons_zhanguo.json',
          'data/tongjian/persons_qinhan.json',
          'data/tongjian/persons_xihan.json',
          'data/tongjian/persons_donghan.json',
          'data/tongjian/persons_sanguo.json',
          'data/tongjian/persons_jinchao.json',
        ]
  );

  const DEFAULT_FACTION_TINTS = {
    qin: '#3d3934',
    chu: '#2d6b3f',
    zhao: '#b54434',
    wei: '#7a4988',
    han: '#d46b27',
    qi: '#2b7270',
    yan: '#365880',
    zhou: '#2585a3',
    shu: '#8c6239',
    ba: '#52788a',
    jin: '#6b5344',
    lu: '#5b7052',
    song: '#8a5a36',
    zheng: '#1c7eb2',
    yue: '#4e6da6',
    zhongshan: '#4f8f44',
    yiqu: '#c4942b',
    wei_minor: '#5f7d8c',
    song_dyn: '#3c5a77',
    chu_zhangchu: '#2d6b3f',
    chu_xichu: '#2d6b3f',
    han_empire: '#b5452f',
    xiongnu: '#6e5238',
    nanyue: '#7d5a38',
    minyue: '#3a7a6d',
    sanqin: '#c8923a',
    dai: '#8a5a8c',
    xin: '#9b5b34',
    gengshi: '#a63a50',
    chimei: '#d46b27',
    donghan: '#a4432c',
    chengjia: '#b89830',
    weixiao: '#6b7d47',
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

  const KNOWN_WIKI_FACTIONS = Object.freeze(
    new Set(
      CATALOG_DATA && Array.isArray(CATALOG_DATA.FACTION_IDS) && CATALOG_DATA.FACTION_IDS.length
        ? CATALOG_DATA.FACTION_IDS
        : [
            'qin',
            'chu',
            'zhao',
            'wei',
            'han',
            'qi',
            'yan',
            'zhou',
            'shu',
            'ba',
            'chu_zhangchu',
            'chu_xichu',
            'han_empire',
            'sanqin',
            'dai',
            'nanyue',
            'xiongnu',
            'minyue',
            'xin',
            'gengshi',
            'chimei',
            'donghan',
            'chengjia',
            'weixiao',
            'xianbei',
            'huangjin',
            'dongzhuo',
            'caowei',
            'yuanshao',
            'yuanshu',
            'liubiao',
            'sunwu',
            'shuhan',
            'gongsun_zan',
            'gongsun_liaodong',
            'liuzhang',
            'zhanglu',
            'lvbu',
            'mateng_hansui',
            'shixie',
            'wuhuan',
            'nanzhong',
            'gaogouli',
            'xijin',
            'murong_xianbei',
            'hanzhao',
            'chenghan',
            'qianliang',
            'daiguo',
            'duan_xianbei',
            'qiuchi',
            'dongjin',
            'houzhao',
            'tuyuhun',
            'yuwen_xianbei',
          ]
    )
  );

  // Upstream Warring States, Qin/Chu-Han & Western Han journey keys registered lazily inside js/lore_detail.js (PERSON_PROFILES_LAZY)
  // Note: 'hanwudi' and 'simaqian' live in eager js/lore_core.js (PERSON_PROFILES), so they are resolved directly without lazy overrides.
  const LAZY_UPSTREAM_PERSON_KEYS = Object.freeze(new Set([
    'sunbin',
    'mengzi',
    'quyuan',
    'limu',
    'lisi',
    'lvbuwei',
    'qinzhaoxiangwang',
    'qinxiaogong',
    'mengtian',
    'zhaogao',
    'zhanghan',
    'chensheng',
    'xiaohe',
    'hanxin',
    'zhaotuo',
    'hanwendi',
    'hanjingdi',
    'weiqing',
    'suwu',
    'hanxuandi',
    'gongsunshu',
    'hanmingdi',
    'dongzhuo',
    'yuanshao',
    'lvbu',
    'sunce',
    'caopi',
    'zhaoyun',
    'luxun',
    'liushan',
    'jiangwei',
    'dengai',
    'zhonghui',
    'simayan',
    'wangjun',
    'liuyuan',
    'liuyao',
    'jinhuidi',
    'simarui',
    'shile',
    'wangxizhi',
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
    guest_advisor: '宾师',
    teacher_student: '师承',
    kin: '宗亲',
    ally: '同盟',
    rival: '敌对',
    recommended: '举荐',
    colleague: '同僚',
    successor: '嗣承',
    commentary: '史论',
  });

  function getCatalogData() {
    return CATALOG_DATA || (root && root.TongjianCatalogData) || null;
  }

  function getBeatDirectory() {
    const cd = getCatalogData();
    return cd && cd.BEAT_BY_ID && typeof cd.BEAT_BY_ID === 'object' ? cd.BEAT_BY_ID : null;
  }

  function formatFallbackBeatLabel(beatId) {
    if (typeof beatId !== 'string') return { volume: 1, title: String(beatId || '') };
    const m = beatId.match(/^tj_v0*(\d+)_b0*(\d+)$/i);
    if (m) {
      const vol = Number(m[1]);
      const sec = Number(m[2]);
      if (Number.isInteger(vol) && vol >= 1 && Number.isInteger(sec) && sec >= 1) {
        return { volume: vol, title: `卷${vol} · 第${sec}节` };
      }
    }
    return { volume: 1, title: beatId };
  }

  function resolveVolumeUrlForBeatId(beatId) {
    if (typeof beatId !== 'string' || !beatId) return '';
    const beatDir = getBeatDirectory();
    if (beatDir && Object.prototype.hasOwnProperty.call(beatDir, beatId)) {
      const entry = beatDir[beatId];
      if (entry && typeof entry.volumeUrl === 'string' && entry.volumeUrl) {
        return entry.volumeUrl;
      }
    }
    const m = beatId.match(/^tj_v(\d{3})_b\d+$/);
    if (!m) return '';
    const volNum = Number(m[1]);
    if (!Number.isInteger(volNum) || volNum < 1) return '';
    const cd = getCatalogData();
    const catalog = cd && Array.isArray(cd.VOLUMES_CATALOG) ? cd.VOLUMES_CATALOG : [];
    const volEntry = catalog.find((v) => v && v.volume === volNum && typeof v.url === 'string' && v.url);
    return volEntry ? volEntry.url : '';
  }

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

  function canJumpToFaction(factionId, factionApi) {
    if (typeof factionId !== 'string' || !factionId.trim()) return false;
    const fid = factionId.trim();
    const api = factionApi !== undefined ? factionApi : getFactionApi();
    if (api && typeof api.getState === 'function' && typeof api.getFactions === 'function') {
      const fs = api.getState();
      if (fs && fs.factionsLoaded) {
        const list = api.getFactions();
        if (Array.isArray(list)) {
          return list.some((f) => f && f.factionId === fid);
        }
      }
    }
    return KNOWN_WIKI_FACTIONS.has(fid);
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

    const beatDir = getBeatDirectory();
    const out = [];
    const seen = new Set();
    for (let i = 0; i < person.relatedBeatIds.length; i++) {
      const bid = person.relatedBeatIds[i];
      if (!bid || seen.has(bid)) continue;
      seen.add(bid);
      const live = liveMap.get(bid);
      const dir = beatDir && Object.prototype.hasOwnProperty.call(beatDir, bid) ? beatDir[bid] : null;
      const fb = !live && !dir ? formatFallbackBeatLabel(bid) : null;
      out.push({
        beatId: bid,
        year: (live && live.year) || (dir && dir.year) || null,
        title: (live && live.title) || (dir && dir.title) || (fb ? fb.title : bid),
        volume: (live && live.volume) || (dir && dir.volume) || (fb ? fb.volume : 1),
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
    loadingPromise: null,
    personsUrl: DEFAULT_PERSONS_URL,
    personShards: DEFAULT_PERSON_SHARDS.slice(),
    loadedShardUrls: new Set(),
    shardPromises: new Map(),
    idlePrefetchScheduled: false,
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

    const canJumpFaction = canJumpToFaction(person.factionId);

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
            `    <h3 class="tj-per-sec-title">已收录出场编年（${appearances.length} 节）</h3>`,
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
    if (!state.loaded && state.personsById.size === 0 && state.mounted && typeof fetch === 'function') {
      loadAllPersonShards().then((ok) => {
        if (ok && idOrName) {
          openPerson(idOrName, options);
        }
      });
      return null;
    }
    const person = resolvePersonByIdOrName(idOrName, state.personsById);
    if (!person) {
      if (
        !options._afterShardHydrate &&
        state.mounted &&
        typeof fetch === 'function' &&
        hasUnloadedPersonShards()
      ) {
        loadAllPersonShards().then((ok) => {
          if (ok && idOrName) {
            openPerson(idOrName, Object.assign({}, options, { _afterShardHydrate: true }));
          }
        });
      }
      return null;
    }

    if (
      state.mounted &&
      typeof fetch === 'function' &&
      hasUnloadedPersonShards() &&
      Array.isArray(person.relations) &&
      person.relations.some((r) => r && r.targetId && !state.personsById.has(r.targetId))
    ) {
      loadAllPersonShards();
    }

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

    // Save reader scrollTop when entering Person Wiki from Reader (or inherit from Faction mode)
    const panel = state.els.panel;
    const fac = getFactionApi();
    const wasInFaction = Boolean(
      (panel && panel.classList.contains('tj-faction-mode')) ||
        (fac && typeof fac.getState === 'function' && fac.getState().viewMode === 'faction')
    );
    if (!state.open) {
      if (wasInFaction && fac && typeof fac.getState === 'function') {
        const fs = fac.getState();
        if (Number.isFinite(fs.savedReaderScrollTop)) {
          state.savedReaderScrollTop = fs.savedReaderScrollTop;
        }
      } else {
        const readerScroll = document.getElementById('tj-reader-scroll');
        if (readerScroll) state.savedReaderScrollTop = readerScroll.scrollTop;
      }
    }

    // Hand off cleanly via FactionDrawer API so its internal state.viewMode never drifts from DOM
    if (wasInFaction) {
      if (fac && typeof fac.setMode === 'function') {
        fac.setMode('reader', { restoreScroll: false });
      } else if (panel) {
        panel.classList.remove('tj-faction-mode');
        const facView = document.getElementById('tj-faction-view');
        if (facView) facView.setAttribute('data-open', 'false');
      }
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

    ensureBeatsIndexHydratedForPerson(person.id);

    if (isPersonGraphLazy()) {
      loadPersonGraph();
    }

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
      if (rs.mobileSheet === 'full' || rs.mobileSheet === 'half') {
        reader.setMobileSheet('peek', { syncCamera: false });
      }
    }
    const app = getAtlasApp();
    if (app && typeof app._openPerson === 'function') {
      if (
        LAZY_UPSTREAM_PERSON_KEYS.has(upstreamKey) &&
        typeof app._isLoreDetailLoaded === 'function' &&
        !app._isLoreDetailLoaded() &&
        typeof app._ensureLoreDetail === 'function'
      ) {
        Promise.resolve(app._ensureLoreDetail())
          .catch(() => false)
          .then(() => {
            app._openPerson(upstreamKey, 0);
          });
        return true;
      }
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
    const volUrl = resolveVolumeUrlForBeatId(beatId);
    if (reader && volUrl && typeof reader.loadVolumeByUrl === 'function') {
      reader.loadVolumeByUrl(volUrl, { targetBeatId: beatId, syncMap: true });
      return true;
    }
    return false;
  }

  function ensureBeatsIndexHydratedForPerson(expectedPersonId) {
    if (typeof window === 'undefined' || !state.mounted || !expectedPersonId) return;
    const cd = getCatalogData();
    if (!cd || typeof cd.ensureBeatsIndex !== 'function') return;
    if (typeof cd.isBeatsIndexLoaded === 'function' && cd.isBeatsIndexLoaded()) return;

    let rawPromise;
    try {
      rawPromise = cd.ensureBeatsIndex();
    } catch (_) {
      return;
    }
    Promise.resolve(rawPromise)
      .then(() => {
        if (
          !state.open ||
          !state.activePerson ||
          state.activePerson.id !== expectedPersonId ||
          !state.els.view
        ) {
          return;
        }
        const prevViewScroll = state.els.view.scrollTop;
        const prevBody = state.els.view.querySelector('.tj-per-body');
        const prevBodyScroll = prevBody ? prevBody.scrollTop : 0;

        renderPersonView(state.activePerson, state.activeSurface);

        state.els.view.scrollTop = prevViewScroll;
        const nextBody = state.els.view.querySelector('.tj-per-body');
        if (nextBody) nextBody.scrollTop = prevBodyScroll;

        if (
          window.TongjianPersonGraph &&
          window.TongjianPersonGraph !== personGraphProxy &&
          typeof window.TongjianPersonGraph.renderIntoSlot === 'function'
        ) {
          window.TongjianPersonGraph.renderIntoSlot(state.activePerson.id);
        }
      })
      .catch(() => {});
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
          const openFirstAvailable = () => {
            const firstTag = document.querySelector('#tj-reader-scroll .tj-person-tag');
            const pid = (firstTag && firstTag.getAttribute('data-person-id')) || (state.personsList[0] && state.personsList[0].id);
            if (pid) openPerson(pid);
          };
          if (!state.loaded && state.personsList.length === 0) {
            loadPersons(state.personsUrl).then((ok) => {
              if (ok) openFirstAvailable();
            });
          } else {
            openFirstAvailable();
          }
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
      if (!d) return;
      if (Array.isArray(d.beats)) {
        state.currentBeats = d.beats;
      }
      const volNum = Number.isInteger(d.volume)
        ? d.volume
        : d.beat && Number.isInteger(d.beat.volume)
          ? d.beat.volume
          : null;
      if (volNum !== null) {
        ensurePersonShardsForVolume(volNum);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !state.open) return;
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
      const huPop = document.getElementById('tj-hu-popover');
      if (huPop && !huPop.classList.contains('is-hidden')) return;
      const aboutModal = document.getElementById('tj-about-modal');
      if (aboutModal && !aboutModal.classList.contains('is-hidden')) return;
      if (
        typeof window !== 'undefined' &&
        window.TongjianAboutModal &&
        typeof window.TongjianAboutModal.isOpen === 'function' &&
        window.TongjianAboutModal.isOpen()
      ) {
        return;
      }
      const impDrawer = document.getElementById('tj-import-drawer');
      if (impDrawer && !impDrawer.classList.contains('is-hidden')) return;
      closePerson({ restoreScroll: true });
    });
  }

  const PERSON_GRAPH_SCRIPT = 'js/tongjian/person_graph.js';
  const READER_STORAGE_KEY = 'tongjian_reader_state_v1';
  let personGraphProxy = null;
  let personGraphLoadPromise = null;

  function withAssetVersion(url) {
    if (!url || typeof window === 'undefined' || !window.TONGJIAN_ASSET_VERSIONS) return url;
    const ver = window.TONGJIAN_ASSET_VERSIONS[url];
    if (!ver || String(url).includes('?')) return url;
    return `${url}?v=${ver}`;
  }

  function isPersonGraphLazy() {
    if (typeof window === 'undefined') return false;
    return !window.TongjianPersonGraph || window.TongjianPersonGraph === personGraphProxy;
  }

  function loadPersonGraph() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(false);
    if (!isPersonGraphLazy()) return Promise.resolve(true);
    if (personGraphLoadPromise) return personGraphLoadPromise;

    const reader = getReaderApi();
    let loader;
    if (reader && typeof reader.loadTongjianLazyScript === 'function') {
      loader = reader.loadTongjianLazyScript(PERSON_GRAPH_SCRIPT);
    } else {
      loader = new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[data-tj-lazy-src="${PERSON_GRAPH_SCRIPT}"]`);
        if (existing) {
          if (!isPersonGraphLazy()) {
            resolve(true);
            return;
          }
          existing.addEventListener('load', () => resolve(true), { once: true });
          existing.addEventListener('error', () => reject(new Error(`Failed to load ${PERSON_GRAPH_SCRIPT}`)), {
            once: true,
          });
          return;
        }
        const script = document.createElement('script');
        script.src = withAssetVersion(PERSON_GRAPH_SCRIPT);
        script.async = true;
        script.setAttribute('data-tj-lazy-src', PERSON_GRAPH_SCRIPT);
        script.addEventListener('load', () => resolve(true), { once: true });
        script.addEventListener(
          'error',
          () => {
            if (script.parentNode) script.parentNode.removeChild(script);
            reject(new Error(`Failed to load ${PERSON_GRAPH_SCRIPT}`));
          },
          { once: true }
        );
        (document.head || document.documentElement || document.body).appendChild(script);
      });
    }

    personGraphLoadPromise = Promise.resolve(loader)
      .then(() => !isPersonGraphLazy())
      .catch(() => {
        personGraphLoadPromise = null;
        return false;
      });
    return personGraphLoadPromise;
  }

  function installPersonGraphProxy() {
    if (typeof window === 'undefined' || window.TongjianPersonGraph) return;
    personGraphProxy = {
      getState: () => ({ mounted: true, lazy: true }),
      renderIntoSlot(pid, opts) {
        return loadPersonGraph().then(() => {
          const real = window.TongjianPersonGraph;
          if (real && real !== personGraphProxy && typeof real.renderIntoSlot === 'function') {
            return real.renderIntoSlot(pid, opts);
          }
          return null;
        });
      },
    };
    window.TongjianPersonGraph = personGraphProxy;
  }

  installPersonGraphProxy();

  function hasUnloadedPersonShards() {
    for (let i = 0; i < state.personShards.length; i++) {
      if (!state.loadedShardUrls.has(state.personShards[i])) return true;
    }
    return false;
  }

  function isConstrainedConnection() {
    if (typeof navigator === 'undefined') return false;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return false;
    if (conn.saveData) return true;
    return /(?:^|slow-)2g/i.test(String(conn.effectiveType || ''));
  }

  function publishMergedRegistry() {
    state.personsList = Array.from(state.personsById.values());
    state.loaded = state.personsById.size > 0;
    const reader = getReaderApi();
    if (reader && typeof reader.setPersonRegistry === 'function') {
      reader.setPersonRegistry(state.personsById);
      if (typeof reader.getBeats === 'function') {
        state.currentBeats = reader.getBeats();
      }
    }
    if (state.open && state.activePerson && state.els.view) {
      renderPersonView(state.activePerson, state.activeSurface);
      if (
        typeof window !== 'undefined' &&
        window.TongjianPersonGraph &&
        window.TongjianPersonGraph !== personGraphProxy &&
        typeof window.TongjianPersonGraph.renderIntoSlot === 'function'
      ) {
        window.TongjianPersonGraph.renderIntoSlot(state.activePerson.id);
      }
    }
  }

  function loadPersonShard(url) {
    if (typeof fetch !== 'function') return Promise.resolve(false);
    const resolvedUrl = url || DEFAULT_PERSONS_URL;
    if (state.loadedShardUrls.has(resolvedUrl)) return Promise.resolve(true);
    if (state.shardPromises.has(resolvedUrl)) return state.shardPromises.get(resolvedUrl);

    const versionedUrl = withAssetVersion(resolvedUrl);
    const fetchOpts =
      versionedUrl !== resolvedUrl || /[?&]v=[^&]+/.test(versionedUrl) ? undefined : { cache: 'no-cache' };

    const p = fetch(versionedUrl, fetchOpts)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const list = Array.isArray(data) ? data : data && Array.isArray(data.persons) ? data.persons : [];
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (item && typeof item.id === 'string' && item.id.trim()) {
            state.personsById.set(item.id.trim(), item);
          }
        }
        state.loadedShardUrls.add(resolvedUrl);
        publishMergedRegistry();
        return true;
      })
      .catch(() => false)
      .finally(() => {
        state.shardPromises.delete(resolvedUrl);
      });

    state.shardPromises.set(resolvedUrl, p);
    return p;
  }

  function selectPersonShardsForVolume(volumeNumber, shards = state.personShards) {
    const list = Array.isArray(shards) && shards.length ? shards : [DEFAULT_PERSONS_URL];
    if (list.length === 1) return list.slice();
    if (Number.isInteger(volumeNumber)) {
      if (volumeNumber >= 1 && volumeNumber <= 5) return [list[0]];
      if (volumeNumber === 6 || volumeNumber === 7) return [list[0], list[1]];
      if (volumeNumber >= 8 && volumeNumber <= 10) return [list[1]];
      if (volumeNumber >= 11 && volumeNumber <= 15) return list[2] ? [list[1], list[2]] : [list[1]];
      if (volumeNumber >= 16 && volumeNumber <= 37) return list[2] ? [list[2]] : list.slice(-1);
      if (volumeNumber === 38 || volumeNumber === 39) return list[3] ? [list[2], list[3]] : list[2] ? [list[2]] : list.slice(-1);
      if (volumeNumber >= 40 && volumeNumber <= 58) return list[3] ? [list[3]] : list.slice(-1);
      if (volumeNumber >= 59 && volumeNumber <= 69) return list[4] ? [list[3], list[4]] : list[3] ? [list[3]] : list.slice(-1);
      if (volumeNumber >= 70 && volumeNumber <= 76) return list[4] ? [list[4]] : list.slice(-1);
      if (volumeNumber >= 77 && volumeNumber <= 80) return list[5] ? [list[4], list[5]] : list[4] ? [list[4]] : list.slice(-1);
      if (volumeNumber >= 81) return list[5] ? [list[5]] : list.slice(-1);
    }
    return list.slice();
  }

  function loadAllPersonShards() {
    const urls = state.personShards.length ? state.personShards : [DEFAULT_PERSONS_URL];
    return Promise.all(urls.map((u) => loadPersonShard(u))).then((flags) => flags.some(Boolean));
  }

  function ensurePersonShardsForVolume(volumeNumber) {
    if (typeof fetch !== 'function') return Promise.resolve(false);
    const targets = selectPersonShardsForVolume(volumeNumber, state.personShards);
    return Promise.all(targets.map((u) => loadPersonShard(u))).then((flags) => flags.some(Boolean));
  }

  function loadPersons(urlOrUrls) {
    if (Array.isArray(urlOrUrls) && urlOrUrls.length) {
      state.personShards = urlOrUrls.slice();
      return loadAllPersonShards();
    }
    if (typeof urlOrUrls === 'string' && urlOrUrls.trim()) {
      state.personsUrl = urlOrUrls.trim();
      return loadPersonShard(state.personsUrl);
    }
    return loadAllPersonShards();
  }

  function resolveVolumeNumberFromYear(year, catalog) {
    if (!Number.isInteger(year) || year === 0) return null;
    const list = Array.isArray(catalog)
      ? catalog
      : CATALOG_DATA && Array.isArray(CATALOG_DATA.VOLUMES_CATALOG)
        ? CATALOG_DATA.VOLUMES_CATALOG
        : [];
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      if (
        v &&
        Number.isInteger(v.volume) &&
        Number.isInteger(v.yearStart) &&
        Number.isInteger(v.yearEnd) &&
        year >= v.yearStart &&
        year <= v.yearEnd
      ) {
        return v.volume;
      }
    }
    return null;
  }

  function extractUrlBootHints(raw) {
    const out = { beatVol: null, vol: null, year: null };
    if (typeof raw !== 'string' || !raw) return out;
    const mBeat = raw.match(/(?:^|[?#&])beat=tj_v0*(\d+)_/i);
    if (mBeat) {
      const n = Number(mBeat[1]);
      if (Number.isInteger(n) && n >= 1) out.beatVol = n;
    }
    const mVol = raw.match(/(?:^|[?#&])vol=0*(\d+)(?:&|$)/i);
    if (mVol) {
      const n = Number(mVol[1]);
      if (Number.isInteger(n) && n >= 1) out.vol = n;
    }
    const mYear = raw.match(/(?:^|[?#&])year=([+-]?\d+)(?:&|$)/i);
    if (mYear) {
      const y = Number(mYear[1]);
      if (Number.isInteger(y) && y !== 0) out.year = y;
    }
    return out;
  }

  function detectInitialVolumeNumber(env) {
    const hasEnv = Boolean(env && typeof env === 'object');
    const hash = hasEnv
      ? String(env.hash || '')
      : typeof window !== 'undefined' && window.location
        ? String(window.location.hash || '')
        : '';
    const search = hasEnv
      ? String(env.search || '')
      : typeof window !== 'undefined' && window.location
        ? String(window.location.search || '')
        : '';
    const catalog =
      hasEnv && Array.isArray(env.catalog)
        ? env.catalog
        : CATALOG_DATA && Array.isArray(CATALOG_DATA.VOLUMES_CATALOG)
          ? CATALOG_DATA.VOLUMES_CATALOG
          : [];

    const fromHash = extractUrlBootHints(hash);
    const fromSearch = extractUrlBootHints(search);

    const urlBeatVol = fromHash.beatVol !== null ? fromHash.beatVol : fromSearch.beatVol;
    if (urlBeatVol !== null) return urlBeatVol;

    const urlVol = fromHash.vol !== null ? fromHash.vol : fromSearch.vol;
    if (urlVol !== null) return urlVol;

    const urlYear = fromHash.year !== null ? fromHash.year : fromSearch.year;
    if (urlYear !== null) {
      const resolvedYearVol = resolveVolumeNumberFromYear(urlYear, catalog);
      return resolvedYearVol !== null ? resolvedYearVol : 1;
    }

    let rawStored = null;
    if (hasEnv && env.storedJson !== undefined) {
      rawStored = env.storedJson;
    } else if (typeof window !== 'undefined') {
      try {
        rawStored = window.localStorage ? window.localStorage.getItem(READER_STORAGE_KEY) : null;
      } catch (_) {
        rawStored = null;
      }
    }
    if (typeof rawStored === 'string' && rawStored.trim()) {
      try {
        const parsed = JSON.parse(rawStored);
        if (parsed && typeof parsed === 'object' && parsed.version === 1) {
          if (typeof parsed.beatId === 'string') {
            const mStoredBeat = parsed.beatId.match(/^tj_v0*(\d+)_/i);
            if (mStoredBeat) {
              const n = Number(mStoredBeat[1]);
              if (Number.isInteger(n) && n >= 1) return n;
            }
          }
          if (typeof parsed.volumeUrl === 'string') {
            const mStoredUrl = parsed.volumeUrl.match(/^data\/tongjian\/vol_0*(\d+)\.json$/i);
            if (mStoredUrl) {
              const n = Number(mStoredUrl[1]);
              if (Number.isInteger(n) && n >= 1) return n;
            }
          }
        }
      } catch (_) {}
    }

    const readerState =
      hasEnv && env.readerState !== undefined
        ? env.readerState
        : (() => {
            const reader = getReaderApi();
            return reader && typeof reader.getState === 'function' ? reader.getState() : null;
          })();
    if (readerState && Number.isInteger(readerState.volumeNumber) && readerState.volumeNumber >= 1) {
      return readerState.volumeNumber;
    }
    return 1;
  }

  function scheduleIdleShardPrefetch() {
    if (state.idlePrefetchScheduled || isConstrainedConnection()) return;
    if (!hasUnloadedPersonShards() && !isPersonGraphLazy()) return;
    state.idlePrefetchScheduled = true;
    const run = () => {
      if (isConstrainedConnection()) return;
      if (hasUnloadedPersonShards()) {
        loadAllPersonShards();
      }
      if (isPersonGraphLazy()) {
        loadPersonGraph();
      }
    };
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      window.setTimeout(run, 1800);
    }
  }

  function mount(options = {}) {
    if (state.mounted || typeof document === 'undefined') return;
    if (typeof window !== 'undefined' && window.__ATLAS_GUARD_BLOCKED) return;

    const tryMount = () => {
      if (!buildDom()) return false;
      state.mounted = true;
      bindEvents();
      if (options.personsUrl) {
        loadPersons(options.personsUrl);
      } else {
        const initVol = detectInitialVolumeNumber();
        ensurePersonShardsForVolume(initVol).then(() => {
          scheduleIdleShardPrefetch();
        });
      }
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
    DEFAULT_PERSON_SHARDS,
    FACTION_TINTS,
    KNOWN_WIKI_FACTIONS,
    LAZY_UPSTREAM_PERSON_KEYS,
    ALIAS_KIND_LABELS,
    RELATION_KIND_LABELS,
    getAliasKindLabel,
    getRelationKindLabel,
    getFactionTint,
    canJumpToFaction,
    hasUpstreamPersonProfile,
    resolvePersonByIdOrName,
    formatFallbackBeatLabel,
    buildPersonAppearanceList,
    pushPersonHop,
    popPersonHop,
    selectPersonShardsForVolume,
    detectInitialVolumeNumber,
    mount,
    loadPersons,
    loadPersonShard,
    loadAllPersonShards,
    ensurePersonShardsForVolume,
    loadPersonGraph,
    openPerson,
    closePerson,
    openUpstreamJourney,
    jumpToBeat,
    getPersons: () => state.personsList.slice(),
    getState: () => ({
      mounted: state.mounted,
      loaded: state.loaded,
      loadedShardCount: state.loadedShardUrls.size,
      totalShardCount: state.personShards.length,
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
