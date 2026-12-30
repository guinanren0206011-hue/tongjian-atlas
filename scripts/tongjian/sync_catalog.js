#!/usr/bin/env node
'use strict';

/**
 * Generates lightweight js/tongjian/catalog_data.js (eager boot manifest) and
 * data/tongjian/beats_index.json (lazy-loaded full beat index) deterministically
 * by zero-config auto-discovery over canonical data/tongjian/*.json files.
 *
 * Scales cleanly from 16 volumes to all 294 volumes of Zizhi Tongjian without
 * any manual metadata manifest.
 *
 * Usage:
 *   node scripts/tongjian/sync_catalog.js         # write catalog_data.js + beats_index.json (LF, UTF-8 no BOM)
 *   node scripts/tongjian/sync_catalog.js --check # verify both generated files are byte-for-byte in sync (CI gate)
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(REPO_ROOT, 'data', 'tongjian');
const OUTPUT_PATH = path.join(REPO_ROOT, 'js', 'tongjian', 'catalog_data.js');
const BEATS_INDEX_URL = 'data/tongjian/beats_index.json';
const BEATS_INDEX_PATH = path.join(DATA_DIR, 'beats_index.json');

const CANONICAL_FACTION_ORDER = Object.freeze([
  'data/tongjian/factions_zhanguo.json',
]);

const CANONICAL_PERSON_ORDER = Object.freeze([
  'data/tongjian/persons_zhanguo.json',
  'data/tongjian/persons_qinhan.json',
  'data/tongjian/persons_xihan.json',
  'data/tongjian/persons_donghan.json',
  'data/tongjian/persons_sanguo.json',
  'data/tongjian/persons_jinchao.json',
]);

const FACTION_TINTS = Object.freeze({
  qin: '#3d3934',
  chu: '#2d6b3f',
  chu_zhangchu: '#2d6b3f',
  chu_xichu: '#2d6b3f',
  han_empire: '#b5452f',
  zhao: '#b54434',
  wei: '#7a4988',
  han: '#d46b27',
  qi: '#2b7270',
  yan: '#365880',
  zhou: '#2585a3',
  shu: '#8c6239',
  ba: '#52788a',
  zheng: '#1c7eb2',
  lu: '#c4516c',
  song: '#8a5a36',
  song_state: '#8a5a36',
  yue: '#4e6da6',
  zhongshan: '#4f8f44',
  yiqu: '#c4942b',
  wei_minor: '#5f7d8c',
  jin: '#6b5344',
  song_dyn: '#3c5a77',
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
});

const CN_DIGITS = Object.freeze(['零', '一', '二', '三', '四', '五', '六', '七', '八', '九']);

function compareAscii(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function formatChineseNumeral(n) {
  if (!Number.isInteger(n) || n <= 0) {
    return String(n === null || n === undefined ? '' : n);
  }
  if (n < 10) return CN_DIGITS[n];
  if (n < 20) return n === 10 ? '十' : `十${CN_DIGITS[n % 10]}`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${CN_DIGITS[tens]}十${ones ? CN_DIGITS[ones] : ''}`;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    if (rem === 0) return `${CN_DIGITS[hundreds]}百`;
    if (rem < 10) return `${CN_DIGITS[hundreds]}百零${CN_DIGITS[rem]}`;
    const tens = Math.floor(rem / 10);
    const ones = rem % 10;
    return `${CN_DIGITS[hundreds]}百${CN_DIGITS[tens]}十${ones ? CN_DIGITS[ones] : ''}`;
  }
  return String(n);
}

function extractSubtitleZh(title) {
  if (typeof title !== 'string' || !title.trim()) return '';
  const parts = title
    .split(/[·・]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 3) return parts[parts.length - 1];
  if (parts.length === 2 && !/^卷\s*[\d一二三四五六七八九十百零]+$/.test(parts[1])) {
    return parts[1];
  }
  return '';
}

function sortByCanonicalOrder(paths, canonicalOrder) {
  const rank = new Map(canonicalOrder.map((rel, idx) => [rel, idx]));
  return paths.slice().sort((a, b) => {
    const ra = rank.has(a) ? rank.get(a) : Number.MAX_SAFE_INTEGER;
    const rb = rank.has(b) ? rank.get(b) : Number.MAX_SAFE_INTEGER;
    if (ra !== rb) return ra - rb;
    return compareAscii(a, b);
  });
}

function discoverVolumeSpecs(dataDir = DATA_DIR) {
  if (!fs.existsSync(dataDir)) return [];
  return fs
    .readdirSync(dataDir)
    .map((name) => {
      const m = /^vol_(\d{3})\.json$/.exec(name);
      if (!m) return null;
      const volume = parseInt(m[1], 10);
      return {
        id: `vol_${m[1]}`,
        volume,
        url: `data/tongjian/${name}`,
        isDemo: false,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.volume - b.volume);
}

function discoverFactionRegistries(dataDir = DATA_DIR) {
  if (!fs.existsSync(dataDir)) return [];
  const discovered = fs
    .readdirSync(dataDir)
    .filter((name) => /^factions_[^/\\]+\.json$/.test(name))
    .map((name) => `data/tongjian/${name}`);
  return sortByCanonicalOrder(discovered, CANONICAL_FACTION_ORDER);
}

function discoverPersonRegistries(dataDir = DATA_DIR) {
  if (!fs.existsSync(dataDir)) return [];
  const discovered = fs
    .readdirSync(dataDir)
    .filter((name) => /^persons_[^/\\]+\.json$/.test(name))
    .map((name) => `data/tongjian/${name}`);
  return sortByCanonicalOrder(discovered, CANONICAL_PERSON_ORDER);
}

function resolveDataFile(relPath, dataDir) {
  if (dataDir && dataDir !== DATA_DIR && relPath.startsWith('data/tongjian/')) {
    return path.join(dataDir, relPath.slice('data/tongjian/'.length));
  }
  return path.join(REPO_ROOT, relPath);
}

function readJson(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required data file: ${path.relative(REPO_ROOT, filePath)}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readRegistryItems(relPaths, wrapperKey, idKey, dataDir = DATA_DIR) {
  const out = [];
  const seenIds = new Set();
  for (let i = 0; i < relPaths.length; i++) {
    const rel = relPaths[i];
    if (typeof rel !== 'string' || !rel.trim()) continue;
    const obj = readJson(resolveDataFile(rel.trim(), dataDir));
    const list = Array.isArray(obj) ? obj : Array.isArray(obj[wrapperKey]) ? obj[wrapperKey] : [];
    for (let j = 0; j < list.length; j++) {
      const item = list[j];
      const itemId = item && typeof item[idKey] === 'string' ? item[idKey].trim() : '';
      if (itemId) {
        if (seenIds.has(itemId)) continue;
        seenIds.add(itemId);
      }
      out.push(item);
    }
  }
  return out;
}

function countHuNotes(beats) {
  let total = 0;
  for (let i = 0; i < beats.length; i++) {
    const segs = Array.isArray(beats[i] && beats[i].segments) ? beats[i].segments : [];
    for (let j = 0; j < segs.length; j++) {
      if (segs[j] && segs[j].type === 'hu_note') total++;
    }
  }
  return total;
}

function extractPlaceNames(places) {
  const out = [];
  const seen = new Set();
  if (!Array.isArray(places)) return out;
  for (let i = 0; i < places.length; i++) {
    const p = places[i];
    const name = typeof p === 'string' ? p.trim() : p && typeof p.name === 'string' ? p.name.trim() : '';
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

function buildCatalogModel(options = null) {
  const dataDir = options && typeof options.dataDir === 'string' && options.dataDir ? options.dataDir : DATA_DIR;
  const factionPaths =
    options && Array.isArray(options.factionPaths) && options.factionPaths.length > 0
      ? options.factionPaths.slice()
      : discoverFactionRegistries(dataDir);
  const personPaths =
    options && Array.isArray(options.personPaths) && options.personPaths.length > 0
      ? options.personPaths.slice()
      : discoverPersonRegistries(dataDir);
  const volumeSpecs =
    options && Array.isArray(options.volumeSpecs) && options.volumeSpecs.length > 0
      ? options.volumeSpecs.slice()
      : discoverVolumeSpecs(dataDir);

  if (volumeSpecs.length === 0) {
    throw new Error(`No canonical volume files (vol_XXX.json) found in ${path.relative(REPO_ROOT, dataDir) || dataDir}`);
  }

  const factionsList = readRegistryItems(factionPaths, 'factions', 'factionId', dataDir);
  const personsList = readRegistryItems(personPaths, 'persons', 'id', dataDir);

  const volumesCatalog = [];
  const beatsIndex = [];
  const beatById = {};
  const perVolume = {};

  let totalBeats = 0;
  let totalHuNotes = 0;

  for (let i = 0; i < volumeSpecs.length; i++) {
    const spec = volumeSpecs[i];
    const volPath = resolveDataFile(spec.url, dataDir);
    const volObj = readJson(volPath);
    const beats = Array.isArray(volObj) ? volObj : Array.isArray(volObj.beats) ? volObj.beats : [];
    if (beats.length === 0) {
      throw new Error(`Volume file contains no beats: ${spec.url}`);
    }

    const volumeNum = Number.isInteger(volObj.volume) ? volObj.volume : spec.volume;
    const paddedVol = String(volumeNum).padStart(3, '0');
    const id = `vol_${paddedVol}`;
    const url = spec.url || `data/tongjian/vol_${paddedVol}.json`;
    const beatCount = beats.length;
    const huNoteCount = countHuNotes(beats);
    const yearStart = beats[0].year;
    const yearEnd = beats[beats.length - 1].year;
    const title =
      typeof volObj.title === 'string' && volObj.title.trim()
        ? volObj.title.trim()
        : `资治通鉴 · 卷${volumeNum}`;
    const subtitleZh = extractSubtitleZh(title);
    const volCn = formatChineseNumeral(volumeNum);
    const label = subtitleZh
      ? `卷${volCn} · ${subtitleZh}（${beatCount}节完整）`
      : `卷${volCn}（${beatCount}节完整）`;
    const isDemo = false;

    const volEntry = {
      volume: volumeNum,
      id,
      url,
      title,
      subtitleZh,
      label,
      beatCount,
      huNoteCount,
      yearStart,
      yearEnd,
      isDemo,
    };
    volumesCatalog.push(volEntry);

    perVolume[volumeNum] = {
      id,
      url,
      volume: volumeNum,
      title,
      beatCount,
      huNoteCount,
      yearStart,
      yearEnd,
      isDemo,
    };

    totalBeats += beatCount;
    totalHuNotes += huNoteCount;

    for (let j = 0; j < beats.length; j++) {
      const b = beats[j];
      if (!b || !b.id) {
        throw new Error(`Beat at index ${j} in ${url} is missing id`);
      }
      if (Object.prototype.hasOwnProperty.call(beatById, b.id)) {
        throw new Error(`Duplicate beat id "${b.id}" detected while syncing catalog`);
      }

      const shortTitle = typeof b.shortTitle === 'string' ? b.shortTitle.trim() : '';

      beatsIndex.push({
        id: b.id,
        volume: volumeNum,
        volumeUrl: url,
        year: b.year,
        eraLabel: b.eraLabel || '',
        title: b.title || '',
        shortTitle,
        places: extractPlaceNames(b.places),
      });

      beatById[b.id] = {
        id: b.id,
        volume: volumeNum,
        volumeUrl: url,
        year: b.year,
        eraLabel: b.eraLabel || '',
        title: b.title || '',
        shortTitle,
      };
    }
  }

  const stats = {
    volumeCount: volumesCatalog.length,
    totalBeats,
    totalHuNotes,
    personCount: personsList.length,
    factionCount: factionsList.length,
    perVolume,
  };

  return {
    VOLUMES_CATALOG: volumesCatalog,
    BEATS_INDEX: beatsIndex,
    BEAT_BY_ID: beatById,
    BEATS_INDEX_URL,
    FACTION_TINTS: Object.assign({}, FACTION_TINTS),
    FACTION_IDS: factionsList.map((f) => f.factionId),
    FACTION_REGISTRIES: factionPaths.slice(),
    PERSON_REGISTRIES: personPaths.slice(),
    STATS: stats,
  };
}

function compactJson(value) {
  return JSON.stringify(value);
}

function generateBeatsIndexSource(model) {
  const data = model || buildCatalogModel();
  return `${compactJson(data.BEATS_INDEX)}\n`;
}

function generateCatalogSource(model) {
  const data = model || buildCatalogModel();
  const factionTints = data.FACTION_TINTS && typeof data.FACTION_TINTS === 'object' ? data.FACTION_TINTS : FACTION_TINTS;
  const volumeRows = (data.VOLUMES_CATALOG || []).map((v) => [
    v.volume,
    v.title,
    v.subtitleZh || '',
    v.label,
    v.beatCount,
    v.huNoteCount,
    v.yearStart,
    v.yearEnd,
  ]);
  const summaryCounts = {
    volumeCount: data.STATS.volumeCount,
    totalBeats: data.STATS.totalBeats,
    totalHuNotes: data.STATS.totalHuNotes,
    personCount: data.STATS.personCount,
    factionCount: data.STATS.factionCount,
  };

  const lines = [
    '/**',
    ' * AUTO-GENERATED SINGLE-SOURCE CATALOG MANIFEST — DO NOT EDIT BY HAND.',
    ' * Regenerate via: node scripts/tongjian/sync_catalog.js',
    ' * Verify parity via: node scripts/tongjian/sync_catalog.js --check',
    ' *',
    ' * Derived deterministically from data/tongjian/vol_*.json, factions_*.json,',
    ' * and persons_*.json. Full beat search index lives in data/tongjian/beats_index.json',
    ' * (loaded lazily in browser via ensureBeatsIndex(), synchronously in Node.js).',
    ' * Pure zero-dependency UMD module (Browser: window.TongjianCatalogData | Node: CommonJS).',
    ' */',
    '(function (root, factory) {',
    '  const exported = factory(root);',
    "  if (typeof module === 'object' && module.exports) {",
    '    module.exports = exported;',
    '  } else {',
    '    root.TongjianCatalogData = exported;',
    '  }',
    "})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {",
    "  'use strict';",
    '',
    '  function deepFreeze(obj) {',
    "    if (obj === null || typeof obj !== 'object') return obj;",
    '    Object.freeze(obj);',
    '    const keys = Object.keys(obj);',
    '    for (let i = 0; i < keys.length; i++) {',
    '      deepFreeze(obj[keys[i]]);',
    '    }',
    '    return obj;',
    '  }',
    '',
    `  const BEATS_INDEX_URL = ${compactJson(BEATS_INDEX_URL)};`,
    '',
    `  const VOLUME_ROWS = ${compactJson(volumeRows)};`,
    '  const VOLUMES_CATALOG = [];',
    '  const perVolume = {};',
    '  for (let i = 0; i < VOLUME_ROWS.length; i++) {',
    '    const r = VOLUME_ROWS[i];',
    "    const pad3 = String(r[0]).padStart(3, '0');",
    '    const id = `vol_${pad3}`;',
    '    const url = `data/tongjian/vol_${pad3}.json`;',
    '    VOLUMES_CATALOG.push({',
    '      volume: r[0],',
    '      id,',
    '      url,',
    '      title: r[1],',
    '      subtitleZh: r[2],',
    '      label: r[3],',
    '      beatCount: r[4],',
    '      huNoteCount: r[5],',
    '      yearStart: r[6],',
    '      yearEnd: r[7],',
    '      isDemo: false,',
    '    });',
    '    perVolume[r[0]] = {',
    '      id,',
    '      url,',
    '      volume: r[0],',
    '      title: r[1],',
    '      beatCount: r[4],',
    '      huNoteCount: r[5],',
    '      yearStart: r[6],',
    '      yearEnd: r[7],',
    '      isDemo: false,',
    '    };',
    '  }',
    '  deepFreeze(VOLUMES_CATALOG);',
    '',
    '  // Live mutable containers: populated synchronously in Node.js, lazily via ensureBeatsIndex() in browser.',
    '  const BEATS_INDEX = [];',
    '  const BEAT_BY_ID = {};',
    '  let beatsIndexLoaded = false;',
    '  let beatsIndexPromise = null;',
    '',
    '  function populateBeatsIndex(records) {',
    '    if (!Array.isArray(records)) {',
    "      throw new Error('Invalid beats_index.json payload: expected array');",
    '    }',
    '    BEATS_INDEX.length = 0;',
    '    const existingKeys = Object.keys(BEAT_BY_ID);',
    '    for (let i = 0; i < existingKeys.length; i++) {',
    '      delete BEAT_BY_ID[existingKeys[i]];',
    '    }',
    '    for (let i = 0; i < records.length; i++) {',
    '      const b = records[i];',
    '      if (!b || !b.id) continue;',
    '      BEATS_INDEX.push(b);',
    '      BEAT_BY_ID[b.id] = {',
    '        id: b.id,',
    '        volume: b.volume,',
    '        volumeUrl: b.volumeUrl,',
    '        year: b.year,',
    "        eraLabel: b.eraLabel || '',",
    "        title: b.title || '',",
    "        shortTitle: b.shortTitle || '',",
    '      };',
    '    }',
    '    beatsIndexLoaded = true;',
    '  }',
    '',
    "  if (typeof module === 'object' && module.exports && typeof require === 'function' && typeof __dirname === 'string') {",
    "    const fs = require('fs');",
    "    const path = require('path');",
    "    const beatsPath = path.resolve(__dirname, '..', '..', BEATS_INDEX_URL);",
    '    if (fs.existsSync(beatsPath)) {',
    "      populateBeatsIndex(JSON.parse(fs.readFileSync(beatsPath, 'utf8')));",
    '    }',
    '  }',
    '',
    '  function isBeatsIndexLoaded() {',
    '    return beatsIndexLoaded;',
    '  }',
    '',
    '  function ensureBeatsIndex() {',
    '    if (beatsIndexLoaded) {',
    '      return Promise.resolve({ BEATS_INDEX, BEAT_BY_ID });',
    '    }',
    '    if (beatsIndexPromise) {',
    '      return beatsIndexPromise;',
    '    }',
    '    beatsIndexPromise = Promise.resolve()',
    '      .then(() => {',
    "        const url = root && typeof root.__TONGJIAN_ASSET_URL__ === 'function'",
    '          ? root.__TONGJIAN_ASSET_URL__(BEATS_INDEX_URL)',
    '          : BEATS_INDEX_URL;',
    "        if (root && typeof root.fetch === 'function') return root.fetch(url);",
    "        if (typeof fetch === 'function') return fetch(url);",
    "        throw new Error('fetch is unavailable for loading beats_index.json');",
    '      })',
    '      .then((res) => {',
    '        if (!res || !res.ok) {',
    "          throw new Error(`Failed to load ${BEATS_INDEX_URL}: HTTP ${res ? res.status : 'unknown'}`);",
    '        }',
    '        return res.json();',
    '      })',
    '      .then((records) => {',
    '        populateBeatsIndex(records);',
    "        const win = typeof window !== 'undefined' ? window : root;",
    "        const EventCtor = (win && typeof win.CustomEvent === 'function' && win.CustomEvent) || (typeof CustomEvent === 'function' ? CustomEvent : null);",
    "        if (win && typeof win.dispatchEvent === 'function' && EventCtor) {",
    "          win.dispatchEvent(new EventCtor('tongjian:beats-index-ready', { detail: { count: BEATS_INDEX.length } }));",
    '        }',
    '        return { BEATS_INDEX, BEAT_BY_ID };',
    '      })',
    '      .catch((err) => {',
    '        beatsIndexPromise = null;',
    '        throw err;',
    '      });',
    '    return beatsIndexPromise;',
    '  }',
    '',
    `  const FACTION_TINTS = deepFreeze(${compactJson(factionTints)});`,
    '',
    `  const FACTION_IDS = deepFreeze(${compactJson(data.FACTION_IDS || [])});`,
    '',
    `  const FACTION_REGISTRIES = deepFreeze(${compactJson(data.FACTION_REGISTRIES || CANONICAL_FACTION_ORDER)});`,
    '',
    `  const PERSON_REGISTRIES = deepFreeze(${compactJson(data.PERSON_REGISTRIES || CANONICAL_PERSON_ORDER)});`,
    '',
    `  const STATS = deepFreeze(Object.assign(${compactJson(summaryCounts)}, { perVolume }));`,
    '',
    '  return Object.freeze({',
    '    VOLUMES_CATALOG,',
    '    BEATS_INDEX,',
    '    BEAT_BY_ID,',
    '    BEATS_INDEX_URL,',
    '    FACTION_TINTS,',
    '    FACTION_IDS,',
    '    FACTION_REGISTRIES,',
    '    PERSON_REGISTRIES,',
    '    STATS,',
    '    isBeatsIndexLoaded,',
    '    ensureBeatsIndex,',
    '  });',
    '});',
    '',
  ];
  return lines.join('\n');
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const model = buildCatalogModel();
  const expectedCatalog = generateCatalogSource(model);
  const expectedBeatsIndex = generateBeatsIndexSource(model);

  if (checkOnly) {
    const errors = [];
    if (!fs.existsSync(OUTPUT_PATH)) {
      errors.push('Missing js/tongjian/catalog_data.js.');
    } else if (fs.readFileSync(OUTPUT_PATH, 'utf8') !== expectedCatalog) {
      errors.push('js/tongjian/catalog_data.js is stale.');
    }

    if (!fs.existsSync(BEATS_INDEX_PATH)) {
      errors.push('Missing data/tongjian/beats_index.json.');
    } else if (fs.readFileSync(BEATS_INDEX_PATH, 'utf8') !== expectedBeatsIndex) {
      errors.push('data/tongjian/beats_index.json is stale.');
    }

    if (errors.length > 0) {
      console.error(`STALE CATALOG DATA DETECTED: ${errors.join(' ')} Run: node scripts/tongjian/sync_catalog.js`);
      process.exit(1);
    }
    console.log(
      'OK: js/tongjian/catalog_data.js and data/tongjian/beats_index.json are byte-for-byte in sync with data/tongjian/*.json.'
    );
    return;
  }

  fs.writeFileSync(BEATS_INDEX_PATH, expectedBeatsIndex, 'utf8');
  fs.writeFileSync(OUTPUT_PATH, expectedCatalog, 'utf8');
  console.log(
    JSON.stringify(
      {
        status: 'SYNCED',
        outputs: {
          catalogManifest: {
            path: 'js/tongjian/catalog_data.js',
            bytes: Buffer.byteLength(expectedCatalog, 'utf8'),
          },
          beatsIndex: {
            path: BEATS_INDEX_URL,
            bytes: Buffer.byteLength(expectedBeatsIndex, 'utf8'),
            beats: model.BEATS_INDEX.length,
          },
        },
        stats: model.STATS,
      },
      null,
      2
    )
  );
}

if (require.main === module) {
  main();
} else {
  module.exports = {
    REPO_ROOT,
    DATA_DIR,
    OUTPUT_PATH,
    BEATS_INDEX_PATH,
    BEATS_INDEX_URL,
    CANONICAL_FACTION_ORDER,
    CANONICAL_PERSON_ORDER,
    DEFAULT_FACTION_REGISTRIES: CANONICAL_FACTION_ORDER,
    DEFAULT_PERSON_REGISTRIES: CANONICAL_PERSON_ORDER,
    FACTION_TINTS,
    formatChineseNumeral,
    extractSubtitleZh,
    discoverVolumeSpecs,
    discoverFactionRegistries,
    discoverPersonRegistries,
    buildCatalogModel,
    generateCatalogSource,
    generateBeatsIndexSource,
  };
}
