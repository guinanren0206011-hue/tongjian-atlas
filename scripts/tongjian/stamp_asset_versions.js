#!/usr/bin/env node
'use strict';

/**
 * Stamps 8-char SHA-256 content hashes (?v=<hash>) onto Tongjian CSS, JS, favicon,
 * PWA icons, manifest, and auto-discovered JSON data registry in index.html & manifest.webmanifest.
 *
 * Why: EdgeOne Pages / static CDNs serve .js/.css/.json/.png with max-age=31536000 (1 year).
 * Without content-hashed query parameters, returning visitors stay stuck on cached Wave N assets.
 *
 * Usage:
 *   node scripts/tongjian/stamp_asset_versions.js         # update in-place
 *   node scripts/tongjian/stamp_asset_versions.js --check # verify hashes are fresh (CI gate)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(ROOT, 'data', 'tongjian');
const INDEX_PATH = path.join(ROOT, 'index.html');
const MANIFEST_PATH = path.join(ROOT, 'manifest.webmanifest');

const DIRECT_INDEX_ASSETS = [
  'css/tongjian_studio.css',
  'js/tongjian/boot_guard.js',
  'js/tongjian/boot_preload.js',
  'js/tongjian/boot_relief.js',
  'js/tongjian/asset_versions.js',
  'js/tongjian/catalog_data.js',
  'js/tongjian/reader_panel.js',
  'js/tongjian/overlay_layer.js',
  'js/tongjian/faction_drawer.js',
  'js/tongjian/person_drawer.js',
  'js/tongjian/search_bridge.js',
  'assets/tongjian_favicon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/apple-touch-icon.png',
];

const LAZY_SCRIPT_ASSETS = [
  'js/tongjian/schema.js',
  'js/tongjian/json_import_drawer.js',
  'js/tongjian/person_graph.js',
  'js/tongjian/about_modal.js',
];

const MANIFEST_ICON_ASSETS = [
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-512-maskable.png',
];

const CANONICAL_FACTION_ORDER = Object.freeze([
  'data/tongjian/factions_zhanguo.json',
]);

const CANONICAL_PERSON_ORDER = Object.freeze([
  'data/tongjian/persons_zhanguo.json',
  'data/tongjian/persons_qinhan.json',
  'data/tongjian/persons_xihan.json',
]);

function compareAscii(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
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

function getDataAssets(dataDir = DATA_DIR) {
  const dir = typeof dataDir === 'string' && dataDir ? dataDir : DATA_DIR;
  if (!fs.existsSync(dir)) {
    return [];
  }

  const entries = fs.readdirSync(dir);
  const volumes = [];
  const demoFixtures = [];
  const beatsIndex = [];
  const factions = [];
  const persons = [];

  for (let i = 0; i < entries.length; i++) {
    const name = entries[i];
    const volMatch = /^vol_(\d{3})\.json$/.exec(name);
    if (volMatch) {
      volumes.push({ volume: parseInt(volMatch[1], 10), rel: `data/tongjian/${name}` });
      continue;
    }
    if (name === 'vol_002_demo.json' || /^vol_\d{3}_demo\.json$/.test(name)) {
      demoFixtures.push(`data/tongjian/${name}`);
      continue;
    }
    if (name === 'beats_index.json') {
      beatsIndex.push('data/tongjian/beats_index.json');
      continue;
    }
    if (/^factions_[^/\\]+\.json$/.test(name)) {
      factions.push(`data/tongjian/${name}`);
      continue;
    }
    if (/^persons_[^/\\]+\.json$/.test(name)) {
      persons.push(`data/tongjian/${name}`);
      continue;
    }
  }

  volumes.sort((a, b) => a.volume - b.volume);
  demoFixtures.sort(compareAscii);

  const ordered = [
    ...volumes.map((v) => v.rel),
    ...demoFixtures,
    ...beatsIndex,
    ...sortByCanonicalOrder(factions, CANONICAL_FACTION_ORDER),
    ...sortByCanonicalOrder(persons, CANONICAL_PERSON_ORDER),
  ];

  const out = [];
  const seen = new Set();
  for (let i = 0; i < ordered.length; i++) {
    const rel = ordered[i];
    if (!rel || seen.has(rel)) continue;
    seen.add(rel);
    out.push(rel);
  }
  return out;
}

const TEXT_EXTS = new Set(['.js', '.css', '.json', '.svg', '.webmanifest', '.html', '.txt', '.md']);

function shortHash(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing asset file: ${relPath}`);
  }
  const buf = fs.readFileSync(full);
  const ext = path.extname(relPath).toLowerCase();
  const payload = TEXT_EXTS.has(ext)
    ? Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n'), 'utf8')
    : buf;
  return crypto.createHash('sha256').update(payload).digest('hex').slice(0, 8);
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stampUrlInText(text, relPath, hash) {
  const re = new RegExp(`(["'])${escapeRegExp(relPath)}(?:\\?v=[a-f0-9]+)?\\1`, 'g');
  let hits = 0;
  const updated = text.replace(re, (_, quote) => {
    hits++;
    return `${quote}${relPath}?v=${hash}${quote}`;
  });
  if (hits === 0) {
    throw new Error(`Expected reference to "${relPath}" not found`);
  }
  return updated;
}

function main() {
  const checkOnly = process.argv.includes('--check');

  // 1. Update manifest.webmanifest icon URLs first so manifest hash reflects them
  const origManifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  let nextManifest = origManifest;
  const manifestHashes = {};
  for (const rel of MANIFEST_ICON_ASSETS) {
    const h = shortHash(rel);
    manifestHashes[rel] = h;
    nextManifest = stampUrlInText(nextManifest, rel, h);
  }
  if (!checkOnly && nextManifest !== origManifest) {
    fs.writeFileSync(MANIFEST_PATH, nextManifest, 'utf8');
  }

  // Compute manifest hash from nextManifest content (works identically in --check mode)
  const manifestHash = crypto
    .createHash('sha256')
    .update(Buffer.from(nextManifest.replace(/\r\n/g, '\n'), 'utf8'))
    .digest('hex')
    .slice(0, 8);

  // 2. Build/check js/tongjian/asset_versions.js (DATA_ASSETS + LAZY_SCRIPT_ASSETS) before stamping index.html
  const dataAssets = getDataAssets();
  const dataVersions = {};
  const assetVersions = {};
  for (const rel of dataAssets) {
    const h = shortHash(rel);
    dataVersions[rel] = h;
    assetVersions[rel] = h;
  }
  const lazyScriptVersions = {};
  for (const rel of LAZY_SCRIPT_ASSETS) {
    const h = shortHash(rel);
    lazyScriptVersions[rel] = h;
    assetVersions[rel] = h;
  }
  const assetVersionsPath = path.join(ROOT, 'js/tongjian/asset_versions.js');
  const origAssetVersions = fs.existsSync(assetVersionsPath) ? fs.readFileSync(assetVersionsPath, 'utf8') : '';
  const nextAssetVersions = `window.TONGJIAN_ASSET_VERSIONS = ${JSON.stringify(assetVersions)};\n`;
  const assetVersionsChanged = origAssetVersions.replace(/\r\n/g, '\n') !== nextAssetVersions;
  if (!checkOnly && assetVersionsChanged) {
    fs.writeFileSync(assetVersionsPath, nextAssetVersions, 'utf8');
  }

  // 3. Update index.html direct CSS/JS/icon/manifest links
  const origIndex = fs.readFileSync(INDEX_PATH, 'utf8');
  let nextIndex = origIndex;
  const summary = {};

  for (const rel of DIRECT_INDEX_ASSETS) {
    const h =
      rel === 'js/tongjian/asset_versions.js'
        ? crypto.createHash('sha256').update(Buffer.from(nextAssetVersions, 'utf8')).digest('hex').slice(0, 8)
        : shortHash(rel);
    summary[rel] = h;
    nextIndex = stampUrlInText(nextIndex, rel, h);
  }
  summary['manifest.webmanifest'] = manifestHash;
  nextIndex = stampUrlInText(nextIndex, 'manifest.webmanifest', manifestHash);

  for (const rel of LAZY_SCRIPT_ASSETS) {
    const directScriptRe = new RegExp(`<script\\b[^>]*\\bsrc=["']${escapeRegExp(rel)}(?:\\?v=[a-f0-9]+)?["']`, 'i');
    if (directScriptRe.test(nextIndex)) {
      throw new Error(`Lazy script "${rel}" must not be loaded directly via <script> in index.html`);
    }
  }

  const manifestChanged = nextManifest !== origManifest;
  const indexChanged = nextIndex !== origIndex;

  if (checkOnly) {
    if (manifestChanged || indexChanged || assetVersionsChanged) {
      console.error('STALE ASSET VERSIONS DETECTED. Run: node scripts/tongjian/stamp_asset_versions.js');
      process.exit(1);
    }
    console.log('OK: All Tongjian asset version hashes in index.html, asset_versions.js, and manifest.webmanifest are up to date.');
    return;
  }

  if (indexChanged) {
    fs.writeFileSync(INDEX_PATH, nextIndex, 'utf8');
  }

  console.log(
    JSON.stringify(
      {
        status: 'STAMPED',
        manifestUpdated: manifestChanged,
        indexUpdated: indexChanged,
        assetVersionsUpdated: assetVersionsChanged,
        directAssets: summary,
        lazyScriptAssets: lazyScriptVersions,
        dataAssets: dataVersions,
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
    ROOT,
    DATA_DIR,
    DIRECT_INDEX_ASSETS,
    LAZY_SCRIPT_ASSETS,
    MANIFEST_ICON_ASSETS,
    CANONICAL_FACTION_ORDER,
    CANONICAL_PERSON_ORDER,
    getDataAssets,
    shortHash,
    stampUrlInText,
  };
}
