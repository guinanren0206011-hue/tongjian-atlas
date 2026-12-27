#!/usr/bin/env node
'use strict';

/**
 * Stamps 8-char SHA-256 content hashes (?v=<hash>) onto Tongjian CSS, JS, favicon,
 * PWA icons, manifest, and JSON data registry in index.html & manifest.webmanifest.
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
const INDEX_PATH = path.join(ROOT, 'index.html');
const MANIFEST_PATH = path.join(ROOT, 'manifest.webmanifest');
const META_PATH = path.join(ROOT, 'data', 'tongjian', 'catalog_en_meta.json');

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

const DEFAULT_REGISTRIES = Object.freeze({
  fixtures: ['data/tongjian/vol_002_demo.json'],
  factions: ['data/tongjian/factions_zhanguo.json'],
  persons: [
    'data/tongjian/persons_zhanguo.json',
    'data/tongjian/persons_qinhan.json',
    'data/tongjian/persons_xihan.json',
  ],
});

const FALLBACK_DATA_ASSETS = Object.freeze([
  'data/tongjian/vol_001.json',
  'data/tongjian/vol_002.json',
  'data/tongjian/vol_003.json',
  'data/tongjian/vol_004.json',
  'data/tongjian/vol_005.json',
  'data/tongjian/vol_006.json',
  'data/tongjian/vol_007.json',
  'data/tongjian/vol_008.json',
  'data/tongjian/vol_009.json',
  'data/tongjian/vol_010.json',
  'data/tongjian/vol_011.json',
  'data/tongjian/vol_012.json',
  'data/tongjian/vol_013.json',
  'data/tongjian/vol_014.json',
  'data/tongjian/vol_015.json',
  'data/tongjian/vol_016.json',
  ...DEFAULT_REGISTRIES.fixtures,
  ...DEFAULT_REGISTRIES.factions,
  ...DEFAULT_REGISTRIES.persons,
]);

function getDataAssets(metaSource = META_PATH) {
  let meta = null;
  if (metaSource && typeof metaSource === 'object') {
    meta = metaSource;
  } else {
    const filePath = typeof metaSource === 'string' && metaSource ? metaSource : META_PATH;
    if (!fs.existsSync(filePath)) {
      return FALLBACK_DATA_ASSETS.slice();
    }
    meta = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }

  if (!meta || typeof meta !== 'object') {
    return FALLBACK_DATA_ASSETS.slice();
  }

  const out = [];
  const seen = new Set();
  const pushUnique = (rel) => {
    if (typeof rel !== 'string') return;
    const trimmed = rel.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(trimmed);
  };

  const volumes = Array.isArray(meta.volumes) ? meta.volumes : [];
  if (volumes.length === 0) {
    return FALLBACK_DATA_ASSETS.slice();
  }
  for (let i = 0; i < volumes.length; i++) {
    const v = volumes[i];
    if (v && typeof v.url === 'string') {
      pushUnique(v.url);
    }
  }

  const registries = meta.registries && typeof meta.registries === 'object' ? meta.registries : null;
  const groups = ['fixtures', 'factions', 'persons'];
  for (let g = 0; g < groups.length; g++) {
    const key = groups[g];
    const items = registries && Array.isArray(registries[key]) ? registries[key] : DEFAULT_REGISTRIES[key];
    for (let j = 0; j < items.length; j++) {
      pushUnique(items[j]);
    }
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
    META_PATH,
    DIRECT_INDEX_ASSETS,
    LAZY_SCRIPT_ASSETS,
    MANIFEST_ICON_ASSETS,
    DEFAULT_REGISTRIES,
    FALLBACK_DATA_ASSETS,
    getDataAssets,
    shortHash,
    stampUrlInText,
  };
}
