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
const FACTIONS_PATH = path.join(DATA_DIR, 'factions_zhanguo.json');
const PERSONS_PATH = path.join(DATA_DIR, 'persons_zhanguo.json');
const OUTPUT_PATH = path.join(REPO_ROOT, 'js', 'tongjian', 'catalog_data.js');

const DEFAULT_VOLUME_SPECS = [
  {
    id: 'vol_001',
    volume: 1,
    url: 'data/tongjian/vol_001.json',
    labelTemplate: '卷一 · 周纪一（{beatCount}节完整）',
    isDemo: false,
  },
  {
    id: 'vol_002',
    volume: 2,
    url: 'data/tongjian/vol_002.json',
    labelTemplate: '卷二 · 周纪二（{beatCount}节完整）',
    isDemo: false,
  },
  {
    id: 'vol_003',
    volume: 3,
    url: 'data/tongjian/vol_003.json',
    labelTemplate: '卷三 · 周纪三（{beatCount}节完整）',
    isDemo: false,
  },
];

function readJson(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing required data file: ${path.relative(REPO_ROOT, filePath)}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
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

function buildCatalogModel() {
  const meta = readJson(META_PATH);
  const factionsObj = readJson(FACTIONS_PATH);
  const personsObj = readJson(PERSONS_PATH);

  const volumeSpecs = Array.isArray(meta.volumes) && meta.volumes.length > 0 ? meta.volumes : DEFAULT_VOLUME_SPECS;
  const beatMetaMap = meta.beats && typeof meta.beats === 'object' ? meta.beats : {};

  const factionsList = Array.isArray(factionsObj)
    ? factionsObj
    : Array.isArray(factionsObj.factions)
      ? factionsObj.factions
      : [];
  const personsList = Array.isArray(personsObj)
    ? personsObj
    : Array.isArray(personsObj.persons)
      ? personsObj.persons
      : [];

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
    STATS: stats,
  };
}

function indentJson(value, spaces) {
  const pad = ' '.repeat(spaces);
  return JSON.stringify(value, null, 2)
    .split('\n')
    .map((line, idx) => (idx === 0 ? line : pad + line))
    .join('\n');
}

function generateCatalogSource(model) {
  const data = model || buildCatalogModel();
  const lines = [
    '/**',
    ' * AUTO-GENERATED SINGLE-SOURCE CATALOG — DO NOT EDIT BY HAND.',
    ' * Regenerate via: node scripts/tongjian/sync_catalog.js',
    ' * Verify parity via: node scripts/tongjian/sync_catalog.js --check',
    ' *',
    ' * Derived deterministically from data/tongjian/vol_001.json, vol_002.json,',
    ' * vol_003.json, factions_zhanguo.json, persons_zhanguo.json, and catalog_en_meta.json.',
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
    `  const VOLUMES_CATALOG = deepFreeze(${indentJson(data.VOLUMES_CATALOG, 2)});`,
    '',
    `  const BEATS_INDEX = deepFreeze(${indentJson(data.BEATS_INDEX, 2)});`,
    '',
    `  const BEAT_BY_ID = deepFreeze(${indentJson(data.BEAT_BY_ID, 2)});`,
    '',
    `  const STATS = deepFreeze(${indentJson(data.STATS, 2)});`,
    '',
    '  return Object.freeze({',
    '    VOLUMES_CATALOG,',
    '    BEATS_INDEX,',
    '    BEAT_BY_ID,',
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
    buildCatalogModel,
    generateCatalogSource,
  };
}
