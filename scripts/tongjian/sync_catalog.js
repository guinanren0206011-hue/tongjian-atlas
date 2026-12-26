#!/usr/bin/env node
'use strict';

/**
 * Generates js/tongjian/catalog_data.js deterministically from canonical data/tongjian/*.json
 * files and data/tongjian/catalog_en_meta.json so all frontend modules (reader_panel,
 * faction_drawer, person_drawer, search_bridge, about_modal) share a single source of truth.
 *
 * Usage:
 *   node scripts/tongjian/sync_catalog.js         # write js/tongjian/catalog_data.js (LF, UTF-8 no BOM)
 *   node scripts/tongjian/sync_catalog.js --check # verify js/tongjian/catalog_data.js is in sync (CI gate)
 */

const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(REPO_ROOT, 'data', 'tongjian');
const META_PATH = path.join(DATA_DIR, 'catalog_en_meta.json');
const DEFAULT_FACTION_REGISTRIES = ['data/tongjian/factions_zhanguo.json'];
const DEFAULT_PERSON_REGISTRIES = [
  'data/tongjian/persons_zhanguo.json',
  'data/tongjian/persons_qinhan.json',
  'data/tongjian/persons_xihan.json',
];
const OUTPUT_PATH = path.join(REPO_ROOT, 'js', 'tongjian', 'catalog_data.js');

const OPTIONAL_VOLUME_ABOUT_FIELDS = Object.freeze([
  'subtitleZh',
  'subtitleTw',
  'subtitleEn',
  'badgeZh',
  'badgeTw',
  'badgeEn',
  'aboutDetailZh',
  'aboutDetailTw',
  'aboutDetailEn',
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
});

function discoverFallbackVolumeSpecs() {
  if (!fs.existsSync(DATA_DIR)) return [];
  return fs
    .readdirSync(DATA_DIR)
    .filter((name) => /^vol_\d{3}\.json$/.test(name))
    .sort()
    .map((name) => {
      const m = /^vol_(\d{3})\.json$/.exec(name);
      const volume = parseInt(m[1], 10);
      return {
        id: `vol_${m[1]}`,
        volume,
        url: `data/tongjian/${name}`,
        labelTemplate: `卷${volume}（{beatCount}节完整）`,
        isDemo: false,
      };
    });
}

function readJson(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required data file: ${path.relative(REPO_ROOT, filePath)}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readRegistryItems(relPaths, wrapperKey, idKey) {
  const out = [];
  const seenIds = new Set();
  for (let i = 0; i < relPaths.length; i++) {
    const rel = relPaths[i];
    if (typeof rel !== 'string' || !rel.trim()) continue;
    const obj = readJson(path.join(REPO_ROOT, rel.trim()));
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
  const meta = options && options.meta && typeof options.meta === 'object' ? options.meta : readJson(META_PATH);
  const registries = meta.registries && typeof meta.registries === 'object' ? meta.registries : null;
  const factionPaths =
    registries && Array.isArray(registries.factions) && registries.factions.length > 0
      ? registries.factions
      : DEFAULT_FACTION_REGISTRIES;
  const personPaths =
    registries && Array.isArray(registries.persons) && registries.persons.length > 0
      ? registries.persons
      : DEFAULT_PERSON_REGISTRIES;

  const factionsList = readRegistryItems(factionPaths, 'factions', 'factionId');
  const personsList = readRegistryItems(personPaths, 'persons', 'id');

  const volumeSpecs =
    Array.isArray(meta.volumes) && meta.volumes.length > 0 ? meta.volumes : discoverFallbackVolumeSpecs();
  const beatMetaMap = meta.beats && typeof meta.beats === 'object' ? meta.beats : {};

  const volumesCatalog = [];
  const beatsIndex = [];
  const beatById = {};
  const perVolume = {};

  let totalBeats = 0;
  let totalHuNotes = 0;

  for (let i = 0; i < volumeSpecs.length; i++) {
    const spec = volumeSpecs[i];
    const volPath = path.join(REPO_ROOT, spec.url);
    const volObj = readJson(volPath);
    const beats = Array.isArray(volObj) ? volObj : Array.isArray(volObj.beats) ? volObj.beats : [];
    if (beats.length === 0) {
      throw new Error(`Volume file contains no beats: ${spec.url}`);
    }

    const volumeNum = Number.isInteger(volObj.volume) ? volObj.volume : spec.volume;
    const beatCount = beats.length;
    const huNoteCount = countHuNotes(beats);
    const yearStart = beats[0].year;
    const yearEnd = beats[beats.length - 1].year;
    const title = typeof volObj.title === 'string' && volObj.title.trim() ? volObj.title.trim() : `资治通鉴 · 卷${volumeNum}`;
    const isDemo = Boolean(spec.isDemo);
    const label = String(spec.labelTemplate || `卷${volumeNum}（{beatCount}节）`).replace(
      /\{beatCount\}/g,
      String(beatCount)
    );

    const volEntry = {
      id: spec.id || `vol_${String(volumeNum).padStart(3, '0')}`,
      url: spec.url,
      volume: volumeNum,
      title,
      label,
      beatCount,
      huNoteCount,
      yearStart,
      yearEnd,
      isDemo,
    };
    for (let k = 0; k < OPTIONAL_VOLUME_ABOUT_FIELDS.length; k++) {
      const field = OPTIONAL_VOLUME_ABOUT_FIELDS[k];
      if (typeof spec[field] === 'string' && spec[field].trim().length > 0) {
        volEntry[field] = spec[field].trim();
      }
    }
    volumesCatalog.push(volEntry);

    perVolume[volumeNum] = {
      id: volEntry.id,
      url: volEntry.url,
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
        throw new Error(`Beat at index ${j} in ${spec.url} is missing id`);
      }
      if (Object.prototype.hasOwnProperty.call(beatById, b.id)) {
        throw new Error(`Duplicate beat id "${b.id}" detected while syncing catalog`);
      }
      const enMeta = beatMetaMap[b.id] || {};
      const enTitle = typeof enMeta.enTitle === 'string' ? enMeta.enTitle : '';
      const enAliases = Array.isArray(enMeta.enAliases)
        ? enMeta.enAliases.filter((a) => typeof a === 'string' && a.trim().length > 0)
        : [];

      const shortTitle = typeof b.shortTitle === 'string' ? b.shortTitle.trim() : '';

      beatsIndex.push({
        id: b.id,
        volume: volumeNum,
        volumeUrl: spec.url,
        year: b.year,
        eraLabel: b.eraLabel || '',
        title: b.title || '',
        shortTitle,
        enTitle,
        enAliases,
        places: extractPlaceNames(b.places),
      });

      beatById[b.id] = {
        id: b.id,
        volume: volumeNum,
        volumeUrl: spec.url,
        year: b.year,
        eraLabel: b.eraLabel || '',
        title: b.title || '',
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

function generateCatalogSource(model) {
  const data = model || buildCatalogModel();
  const factionTints = data.FACTION_TINTS && typeof data.FACTION_TINTS === 'object' ? data.FACTION_TINTS : FACTION_TINTS;
  const lines = [
    '/**',
    ' * AUTO-GENERATED SINGLE-SOURCE CATALOG — DO NOT EDIT BY HAND.',
    ' * Regenerate via: node scripts/tongjian/sync_catalog.js',
    ' * Verify parity via: node scripts/tongjian/sync_catalog.js --check',
    ' *',
    ' * Derived deterministically from data/tongjian/vol_*.json, factions_zhanguo.json,',
    ' * persons_*.json, and catalog_en_meta.json.',
    ' * Pure zero-dependency UMD module (Browser: window.TongjianCatalogData | Node: CommonJS).',
    ' */',
    '(function (root, factory) {',
    '  const exported = factory();',
    "  if (typeof module === 'object' && module.exports) {",
    '    module.exports = exported;',
    '  } else {',
    '    root.TongjianCatalogData = exported;',
    '  }',
    "})(typeof globalThis !== 'undefined' ? globalThis : this, function () {",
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
    `  const VOLUMES_CATALOG = deepFreeze(${compactJson(data.VOLUMES_CATALOG)});`,
    '',
    `  const BEATS_INDEX = deepFreeze(${compactJson(data.BEATS_INDEX)});`,
    '',
    '  const BEAT_BY_ID = {};',
    '  for (let i = 0; i < BEATS_INDEX.length; i++) {',
    '    const b = BEATS_INDEX[i];',
    '    BEAT_BY_ID[b.id] = {',
    '      id: b.id,',
    '      volume: b.volume,',
    '      volumeUrl: b.volumeUrl,',
    '      year: b.year,',
    '      eraLabel: b.eraLabel,',
    '      title: b.title,',
    '    };',
    '  }',
    '  deepFreeze(BEAT_BY_ID);',
    '',
    `  const FACTION_TINTS = deepFreeze(${compactJson(factionTints)});`,
    '',
    `  const FACTION_IDS = deepFreeze(${compactJson(data.FACTION_IDS || [])});`,
    '',
    `  const FACTION_REGISTRIES = deepFreeze(${compactJson(data.FACTION_REGISTRIES || DEFAULT_FACTION_REGISTRIES)});`,
    '',
    `  const PERSON_REGISTRIES = deepFreeze(${compactJson(data.PERSON_REGISTRIES || DEFAULT_PERSON_REGISTRIES)});`,
    '',
    `  const STATS = deepFreeze(${compactJson(data.STATS)});`,
    '',
    '  return Object.freeze({',
    '    VOLUMES_CATALOG,',
    '    BEATS_INDEX,',
    '    BEAT_BY_ID,',
    '    FACTION_TINTS,',
    '    FACTION_IDS,',
    '    FACTION_REGISTRIES,',
    '    PERSON_REGISTRIES,',
    '    STATS,',
    '  });',
    '});',
    '',
  ];
  return lines.join('\n');
}

function main() {
  const checkOnly = process.argv.includes('--check');
  const model = buildCatalogModel();
  const expected = generateCatalogSource(model);

  if (checkOnly) {
    if (!fs.existsSync(OUTPUT_PATH)) {
      console.error(
        'FAIL: Missing js/tongjian/catalog_data.js. Run: node scripts/tongjian/sync_catalog.js'
      );
      process.exit(1);
    }
    const actual = fs.readFileSync(OUTPUT_PATH, 'utf8');
    if (actual !== expected) {
      console.error(
        'STALE CATALOG DATA DETECTED: js/tongjian/catalog_data.js does not match data/tongjian/*.json. Run: node scripts/tongjian/sync_catalog.js'
      );
      process.exit(1);
    }
    console.log('OK: js/tongjian/catalog_data.js is in sync with data/tongjian/*.json.');
    return;
  }

  fs.writeFileSync(OUTPUT_PATH, expected, 'utf8');
  console.log(
    JSON.stringify(
      {
        status: 'SYNCED',
        output: 'js/tongjian/catalog_data.js',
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
    OUTPUT_PATH,
    META_PATH,
    DEFAULT_FACTION_REGISTRIES,
    DEFAULT_PERSON_REGISTRIES,
    FACTION_TINTS,
    OPTIONAL_VOLUME_ABOUT_FIELDS,
    discoverFallbackVolumeSpecs,
    buildCatalogModel,
    generateCatalogSource,
  };
}
