#!/usr/bin/env node
'use strict';

/**
 * Tongjian Atlas — Unified Deterministic Repo & Scholarly Integrity Auditor
 * Pure zero-dependency Node CLI. Exits 0 on full pass, 1 on any hard failure.
 *
 * Checks:
 *   1. Catalog split parity & eager size cap (js/tongjian/catalog_data.js + data/tongjian/beats_index.json vs sync_catalog.js, zero catalog_en_meta.json)
 *   2. Schema validation across all catalog volumes + golden fixture + factions + persons
 *   3. edgeone.json global /* security headers (6 required headers, printable ASCII, <= 1000 chars)
 *   4. Person registry integrity (zero dangling targetId/relatedBeatIds, no self-loops, Sima Guang commentary-only,
 *      zero forbidden ambiguous short titles / duplicate global autoMatchForms, zero leaked dev jargon)
 *   5. All N persons x 3 SVG graph views (ego, clan, lineage): 0 node overlaps, 0 pill overlaps, 0 out-of-bounds
 *   6. Beat-scoped homonym disambiguation invariants (131 critical beats across Vols 1-16)
 *   7. XSS escaping, Pure-Chinese About modal, Chinese Search bridge, 3-shard routing, Genealogy/Graph, Unit 0 Reader API & zero-config stamping
 *   8. Cross-volume place coordinate consistency (<= 0.05 deg tolerance, excluding documented homonymous places)
 *   9. Beat shortTitle Chunqiu completeness & adaptive chip invariants
 *  10. Automated translation alignment, quote balance & classical-text leak hygiene across all live volumes
 *  11. Zero duplicate arrow / territoryPatch labels across all live volumes
 *   Advisory: Non-blocking [ADVISORY] martial-verb beats lacking arrows & territoryPatches (--strict-advisory turns fatal)
 *
 * Usage:
 *   node scripts/tongjian/audit_tongjian.js
 *   node scripts/tongjian/audit_tongjian.js --strict-advisory
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DATA_DIR = path.join(REPO_ROOT, 'data', 'tongjian');

const SyncCatalog = require('./sync_catalog.js');
const StampAssets = require('./stamp_asset_versions.js');
const Schema = require('../../js/tongjian/schema.js');
const CatalogData = require('../../js/tongjian/catalog_data.js');
const Reader = require('../../js/tongjian/reader_panel.js');
const Overlay = require('../../js/tongjian/overlay_layer.js');
const Faction = require('../../js/tongjian/faction_drawer.js');
const Person = require('../../js/tongjian/person_drawer.js');
const Graph = require('../../js/tongjian/person_graph.js');
const About = require('../../js/tongjian/about_modal.js');
const Search = require('../../js/tongjian/search_bridge.js');

const REQUIRED_SECURITY_HEADERS = [
  'Content-Security-Policy',
  'Strict-Transport-Security',
  'X-Content-Type-Options',
  'X-Frame-Options',
  'Referrer-Policy',
  'Permissions-Policy',
];

const FORBIDDEN_GLOBAL_FORMS = new Set([
  '成侯',
  '威王',
  '公叔',
  '昭侯',
  '文公',
  '宣王',
  '肃侯',
  '易王',
  '孙子',
  '申子',
  '献公',
  '孝公',
  '惠王',
  '苏君',
  '武王',
  '昭王',
  '襄王',
  '子之',
  '湣王',
  '赧王',
  '公仲',
  '惠文王',
  '安平君',
  '武安君',
  '厘王',
  '釐王',
  '薛公',
  '孝王',
  '太后',
  '华阳君',
  '昌国君',
  '幽王',
  '代王',
  '武信君',
  '周文',
  '二世',
  '籍',
  '侯生',
  '陈王',
  '子鱼',
  '王建',
  '怀王',
  '楚王',
  '赵王',
  '齐王',
  '魏王',
  '韩王',
  '秦王',
  '赵成',
  '食其',
  '去疾',
  '丞相',
  '先帝',
  '马服',
  '隐王',
  '假王',
  '赵君',
  '张君',
  '陈将军',
  '吕将军',
  '高',
  '斯',
  '梁',
  '乐',
  '燕王',
  '太公',
  '太子',
  '无知',
  '信',
  '平',
  '何',
  '良',
  '余',
  '耳',
  '羽',
  '陵',
  '广',
  '昌',
  '安',
  '布',
  '横',
  '荣',
  '豹',
  '越',
  '哙',
  '伯',
  '庄',
  '欣',
  '翳',
  '卬',
  '芮',
  '荼',
  '巿',
  '章将军',
  '彭将军',
  '陈孺子',
  '苛',
  '贾',
  '咎',
  '婴',
  '敖',
  '尉',
  '汉王',
  '项王',
  '亚父',
  '子房',
  '郦生',
  '成安君',
  '九江王',
  '淮南王',
  '临江王',
  '常山王',
  '塞王',
  '大司马',
  '中尉',
  '御史大夫',
  '守相',
  '相国',
  '卿子冠军',
  '子尉',
  '田光',
]);

const DEV_JARGON_RE =
  /[`]|tj_v\d+_b\d+|tian_wen_|懒加载|全局匹配|匹配表|按节匹配|按节消歧|按节严格隔离|JSON|registry/i;

const SHORT_TITLE_EDGE_PUNCT_RE = /^[：:、，,；;·]|[：:、，,；;·]$/;
const SHORT_TITLE_CTRL_RE = /[\r\n\t]/;

const MARTIAL_VERB_RE = /[伐攻围拔克灭]/g;

const MAX_PLACE_COORD_SPREAD_DEG = 0.05;
const AUDIT_NORM_PREFIX_RE = /^\s*(?:\[\d+\]|[\u2460-\u2473\u3251-\u325f\u32b1-\u32bf])+\s*/g;
const AUDIT_NORM_PUNCT_RE = /[\s\u3000，。、；：？！「」『』“”‘’（）()《》〈〉—…·,.!?;:"'~～\[\]【】]/g;
const SHORT_QUOTED_DECREE_RE = /(?:下诏|诏书|诏令|诏曰|歌谣|民谣|谚语|谣曰|传唱|童谣)/;

function normalizeAuditText(raw) {
  return String(raw || '')
    .replace(AUDIT_NORM_PREFIX_RE, '')
    .replace(AUDIT_NORM_PUNCT_RE, '');
}

function computeCharBagOverlapRatio(classicalNorm, trNorm) {
  if (!classicalNorm || !trNorm) return 0;
  const counts = new Map();
  for (let i = 0; i < classicalNorm.length; i++) {
    const ch = classicalNorm[i];
    counts.set(ch, (counts.get(ch) || 0) + 1);
  }
  let matched = 0;
  for (let i = 0; i < trNorm.length; i++) {
    const ch = trNorm[i];
    const c = counts.get(ch) || 0;
    if (c > 0) {
      matched++;
      counts.set(ch, c - 1);
    }
  }
  return matched / trNorm.length;
}

function computeLcsLength(a, b) {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) return 0;
  let prev = new Uint16Array(m + 1);
  let curr = new Uint16Array(m + 1);
  for (let i = 1; i <= n; i++) {
    const ch = a.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      if (ch === b.charCodeAt(j - 1)) {
        curr[j] = prev[j - 1] + 1;
      } else {
        curr[j] = prev[j] > curr[j - 1] ? prev[j] : curr[j - 1];
      }
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
    curr.fill(0);
  }
  return prev[m];
}

function isShortQuotedDecreeOrSong(tr, normLen) {
  return normLen < 45 && /“[^”]{12,}”/.test(tr) && SHORT_QUOTED_DECREE_RE.test(tr);
}

const HOMONYMOUS_PLACE_ALLOWLIST = Object.freeze({
  桑丘: '楚北桑丘 (tj_v001_b04) vs 燕地桑丘 (tj_v001_b20)',
  浊泽: '魏地浊泽/今长葛 (tj_v001_b13) vs 晋地浊泽/今解州 (tj_v001_b30) vs 顿丘观泽 (tj_v003_b04)',
  曲沃: '河南陕县焦曲沃 (tj_v002_b31/b34, tj_v003_b07) vs 山西河东晋故曲沃 (tj_v002_b39)',
  晋阳: '赵并州晋阳/太原 (tj_v001_b01等) vs 魏河东晋阳/阳晋·蒲州虞乡西 (tj_v003_b18)',
  鄢: '韩颍川鄢陵 (tj_v003_b02) vs 楚别都鄢/今湖北宜城东南 (tj_v004_b19)',
  西河: '魏西河/今陕西韩城合阳 (tj_v001_b01/b14) vs 汉西河郡/赵北鄂尔多斯黄河东缘 (tj_v004_b02)',
  中阳: '西河郡中阳/今山西孝义 (tj_v004_b13) vs 燕属中阳(中人亭)/今河北唐县西北 (tj_v005_b08)',
  南阳: '秦南阳郡/治宛·今河南南阳 (tj_v005_b01) vs 韩河内南阳/脩武野王一带 (tj_v005_b10, tj_v006_b25)',
  武遂: '韩河东武遂/今山西垣曲临汾界 (tj_v003_b12/v4) vs 燕易州武遂/今河北徐水西 (tj_v006_b12)',
  长平: '赵上党长平/今山西高平 (tj_v005_b12) vs 魏汝南长平/今河南西华东北 (tj_v006_b14)',
  平阳: '晋河东平阳/今山西临汾 (tj_v001..v5) vs 赵魏郡平阳/今河北临漳西 (tj_v006_b22/b23)',
  武城: '秦魏河西武城/今陕西华州东 (tj_v001..v5) vs 赵邺县武城/今河北磁县西南 (tj_v006_b23)',
  丹阳: '楚丹阳/今河南淅川 (tj_v003_b09) vs 秦鄣郡丹阳县/今安徽当涂东 (tj_v007_b17)',
  安阳: '魏/赵相州安阳/今河南安阳 (tj_v006_b20) vs 宋州己氏楚丘安阳故城/今山东曹县东南 (tj_v008_b06/b07)',
  城阳: '济阴郡城阳/今山东菏泽东北 (tj_v009_b06) vs 城阳国·春秋莒故墟/今山东莒县 (tj_v009_b08)',
  棘门: '楚寿春棘门 (tj_v006_b18) vs 汉长安北棘门 (tj_v015_b13)',
  襄阳: '战国魏地襄阳/今河南睢县一带 (tj_v001_b12) vs 汉荆州襄阳/今湖北襄阳 (tj_v060_b03等)',
});

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8'));
}

function boxesOverlap(a, b, pad = 0) {
  return !(
    a.x + a.w / 2 + pad <= b.x - b.w / 2 ||
    a.x - a.w / 2 - pad >= b.x + b.w / 2 ||
    a.y + a.h / 2 + pad <= b.y - b.h / 2 ||
    a.y - a.h / 2 - pad >= b.y + b.h / 2
  );
}

function renderBeatTags(beat, personMap) {
  const { matchers, skipForms } = Reader.buildBeatPersonMatchers(beat, personMap);
  const text = (beat.segments || [])
    .filter((s) => s && s.type === 'text')
    .map((s) => s.content)
    .join('\n');
  const html = Reader.highlightEntitiesInText(text, beat.places || [], matchers, skipForms, null);
  const tags = [];
  const re = /data-person-id="([^"]+)"\s+data-surface="([^"]+)"/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    tags.push({ id: m[1], surface: m[2] });
  }
  return { html, tags };
}

function main() {
  const strictAdvisory = process.argv.includes('--strict-advisory');
  const tStart = performance.now();

  let passed = 0;
  let failed = 0;

  function check(name, fn) {
    try {
      const detail = fn();
      passed++;
      console.log(`  [PASS] ${name}${detail ? ` (${detail})` : ''}`);
    } catch (err) {
      failed++;
      console.error(`  [FAIL] ${name}: ${err && err.message ? err.message : err}`);
    }
  }

  console.log('=== Tongjian Atlas Unified Deterministic Integrity Audit ===\n');

  const liveVolumes = CatalogData.VOLUMES_CATALOG.map((spec) => ({
    spec,
    label: path.basename(spec.url),
    data: readJson(spec.url),
  }));
  const vol2DemoObj = readJson('data/tongjian/vol_002_demo.json');
  const factionRegistryPaths =
    Array.isArray(CatalogData.FACTION_REGISTRIES) && CatalogData.FACTION_REGISTRIES.length
      ? CatalogData.FACTION_REGISTRIES
      : ['data/tongjian/factions_zhanguo.json'];
  const personRegistryPaths =
    Array.isArray(CatalogData.PERSON_REGISTRIES) && CatalogData.PERSON_REGISTRIES.length
      ? CatalogData.PERSON_REGISTRIES
      : ['data/tongjian/persons_zhanguo.json'];
  const factionShards = factionRegistryPaths.map((rel) => ({ rel, label: path.basename(rel), data: readJson(rel) }));
  const personShards = personRegistryPaths.map((rel) => ({ rel, label: path.basename(rel), data: readJson(rel) }));

  const persons = [];
  const seenCrossShardPersonIds = new Set();
  for (const shard of personShards) {
    for (const p of shard.data.persons || []) {
      assert(!seenCrossShardPersonIds.has(p.id), `Duplicate person ID "${p.id}" across shards (${shard.label})`);
      seenCrossShardPersonIds.add(p.id);
      persons.push(p);
    }
  }
  const factions = factionShards.flatMap((s) => s.data.factions || []);
  const allBeats = liveVolumes.flatMap((entry) => entry.data.beats);
  const personById = new Map(persons.map((p) => [p.id, p]));
  const beatById = new Map(allBeats.map((b) => [b.id, b]));

  // 1. Catalog split parity & eager size cap
  check('1. Catalog split parity & eager size cap (catalog_data.js + beats_index.json)', () => {
    const obsoleteEnMetaPath = path.join(DATA_DIR, 'catalog_en_meta.json');
    assert(
      !fs.existsSync(obsoleteEnMetaPath),
      'Obsolete data/tongjian/catalog_en_meta.json must not exist (pure-Chinese zero-config architecture)'
    );

    const model = SyncCatalog.buildCatalogModel();
    const expectedCatalog = SyncCatalog.generateCatalogSource(model);
    const expectedBeatsIndex = SyncCatalog.generateBeatsIndexSource(model);

    assert(
      fs.existsSync(SyncCatalog.OUTPUT_PATH),
      'Missing js/tongjian/catalog_data.js. Run: node scripts/tongjian/sync_catalog.js'
    );
    const actualCatalog = fs.readFileSync(SyncCatalog.OUTPUT_PATH, 'utf8');
    assert.strictEqual(
      actualCatalog,
      expectedCatalog,
      'js/tongjian/catalog_data.js is stale. Run: node scripts/tongjian/sync_catalog.js'
    );

    assert(
      fs.existsSync(SyncCatalog.BEATS_INDEX_PATH),
      'Missing data/tongjian/beats_index.json. Run: node scripts/tongjian/sync_catalog.js'
    );
    const actualBeatsIndex = fs.readFileSync(SyncCatalog.BEATS_INDEX_PATH, 'utf8');
    assert.strictEqual(
      actualBeatsIndex,
      expectedBeatsIndex,
      'data/tongjian/beats_index.json is stale. Run: node scripts/tongjian/sync_catalog.js'
    );

    const volCount = CatalogData.VOLUMES_CATALOG.length;
    const duplicatedTitles = CatalogData.VOLUMES_CATALOG
      .filter((v) => /资治通鉴\s*·\s*卷\d+.*资治通鉴\s*·\s*卷\d+/.test(String(v.title || '')))
      .map((v) => `Vol ${v.volume}: ${v.title}`);
    assert.strictEqual(
      duplicatedTitles.length,
      0,
      `Duplicated volume title prefix detected: ${duplicatedTitles.join('; ')}`
    );
    const catalogBytes = Buffer.byteLength(actualCatalog, 'utf8');
    const beatsIndexBytes = Buffer.byteLength(actualBeatsIndex, 'utf8');
    const maxCatalogBytes = Math.min(65 * 1024, Math.floor(1024 * (11.8 + volCount * 0.2)));
    assert(
      catalogBytes < maxCatalogBytes,
      `Eager js/tongjian/catalog_data.js (${catalogBytes} bytes) exceeds cap ${maxCatalogBytes} bytes for ${volCount} vols`
    );

    assert.strictEqual(volCount, model.VOLUMES_CATALOG.length);
    assert.strictEqual(CatalogData.BEATS_INDEX_URL, 'data/tongjian/beats_index.json');
    assert.strictEqual(CatalogData.isBeatsIndexLoaded(), true, 'Node.js catalog_data.js must synchronously hydrate beats_index.json');
    assert.strictEqual(CatalogData.BEATS_INDEX.length, allBeats.length);
    assert.strictEqual(Object.keys(CatalogData.BEAT_BY_ID).length, allBeats.length);
    assert.strictEqual(CatalogData.STATS.personCount, persons.length);
    assert.strictEqual(CatalogData.STATS.factionCount, factions.length);
    return `${volCount} vols, ${CatalogData.BEATS_INDEX.length} beats, ${CatalogData.STATS.totalHuNotes} Hu notes, eager=${(catalogBytes / 1024).toFixed(2)}KB (< ${(maxCatalogBytes / 1024).toFixed(1)}KB), lazy beats_index=${(beatsIndexBytes / 1024).toFixed(1)}KB`;
  });

  const totalDatasets = liveVolumes.length + 1 + factionShards.length + personShards.length;
  check(`2. Schema validation across all ${totalDatasets} canonical datasets`, () => {
    const checks = liveVolumes
      .map((entry) => [entry.label, Schema.validateVolume(entry.data)])
      .concat([['vol_002_demo.json', Schema.validateVolume(vol2DemoObj)]])
      .concat(factionShards.map((s) => [s.label, Schema.validateFactionWikiCollection(s.data)]))
      .concat(personShards.map((s) => [s.label, Schema.validatePersonWikiCollection(s.data)]));
    for (const [label, res] of checks) {
      assert.strictEqual(
        res.valid,
        true,
        `${label} failed schema validation: ${(res.errors || []).slice(0, 5).join('; ')}`
      );
    }

    for (const { spec, label, data: volObj } of liveVolumes) {
      const beats = volObj.beats;
      for (let i = 0; i < beats.length; i++) {
        const b = beats[i];
        if (i > 0) {
          assert(
            b.year >= beats[i - 1].year,
            `${label}: out-of-order year at ${b.id} (${b.year} < ${beats[i - 1].year})`
          );
        }
        const placeNames = new Set((b.places || []).map((p) => p && p.name));
        for (const ar of b.arrows || []) {
          assert(placeNames.has(ar.fromPlace), `${label}/${b.id}: arrow fromPlace "${ar.fromPlace}" missing from places`);
          assert(placeNames.has(ar.toPlace), `${label}/${b.id}: arrow toPlace "${ar.toPlace}" missing from places`);
        }
        for (const pt of b.territoryPatches || []) {
          if (pt.mode === 'halo') {
            assert(placeNames.has(pt.centerPlace), `${label}/${b.id}: halo centerPlace "${pt.centerPlace}" missing from places`);
          }
        }
        if (!spec.isDemo) {
          const built = Reader.buildInterleavedParagraphs(b.segments, b.translation);
          assert.strictEqual(built.aligned, true, `${label}/${b.id}: classical/translation paragraph count mismatch`);
        }
      }
    }
    return `${totalDatasets}/${totalDatasets} valid (${allBeats.length} live beats + ${vol2DemoObj.beats.length} golden beats, ${factions.length} factions, ${persons.length} persons)`;
  });

  // 3. edgeone.json security headers
  check('3. edgeone.json security headers (6 required, ASCII, <= 1000 chars)', () => {
    const cfg = readJson('edgeone.json');
    const rule = cfg.headers && cfg.headers.find((h) => h.source === '/*');
    assert(rule && Array.isArray(rule.headers), 'Missing global /* header rule in edgeone.json');
    const keys = new Set(rule.headers.map((h) => h.key));
    for (const reqKey of REQUIRED_SECURITY_HEADERS) {
      assert(keys.has(reqKey), `Missing required security header: ${reqKey}`);
    }
    for (const h of rule.headers) {
      assert(
        typeof h.value === 'string' && h.value.length > 0 && h.value.length <= 1000 && !/[^\x20-\x7E]/.test(h.value),
        `Header "${h.key}" violates EdgeOne printable ASCII / <= 1000 char constraint`
      );
      if (h.key === 'Content-Security-Policy') {
        assert(!/script-src[^;]*'unsafe-inline'/i.test(h.value), 'CSP script-src must not allow unsafe-inline');
      }
    }
    const indexHtml = fs.readFileSync(path.join(REPO_ROOT, 'index.html'), 'utf8');
    assert(
      !/<script(?![^>]*\bsrc=)(?![^>]*type=["']application\/ld\+json["'])[^>]*>/i.test(indexHtml),
      'index.html must not contain executable inline <script> blocks'
    );
    assert(!/\bon[a-z]+\s*=\s*["']/i.test(indexHtml), 'index.html must not contain inline on*= event attributes');

    const cacheRuleBySource = new Map();
    for (const entry of cfg.headers || []) {
      const cc = (entry.headers || []).find((h) => h.key === 'Cache-Control');
      if (cc) cacheRuleBySource.set(entry.source, cc.value);
    }
    for (const src of ['/', '/index.html', '/manifest.webmanifest']) {
      assert.strictEqual(
        cacheRuleBySource.get(src),
        'public, max-age=0, must-revalidate',
        `edgeone.json must revalidate ${src}`
      );
    }
    for (const src of ['/js/*', '/css/*', '/data/*', '/assets/*']) {
      assert.strictEqual(
        cacheRuleBySource.get(src),
        'public, max-age=31536000, immutable',
        `edgeone.json must set immutable cache on ${src}`
      );
    }
    return `${rule.headers.length} security + ${cacheRuleBySource.size} Cache-Control rules verified (strict script-src 'self')`;
  });

  // 4. Person registry integrity
  check('4. Person registry & faction cross-reference integrity', () => {
    let totalRelations = 0;
    let totalPersonBeatLinks = 0;
    let totalFactionBeatLinks = 0;
    const seenGlobalForms = new Map();

    for (const p of persons) {
      for (const r of p.relations || []) {
        totalRelations++;
        assert(personById.has(r.targetId), `Dangling relation targetId "${r.targetId}" on ${p.id}`);
        assert.notStrictEqual(r.targetId, p.id, `Self-loop relation on ${p.id}`);
        if (p.id === 'sima_guang') {
          assert.strictEqual(
            r.kind,
            'commentary',
            `sima_guang must ONLY emit kind="commentary" edges, got "${r.kind}" -> "${r.targetId}"`
          );
        } else {
          assert.notStrictEqual(
            r.targetId,
            'sima_guang',
            `Warring States person "${p.id}" must not point back to sima_guang`
          );
        }
      }

      for (const bid of p.relatedBeatIds || []) {
        totalPersonBeatLinks++;
        assert(beatById.has(bid), `Dangling relatedBeatId "${bid}" on person "${p.id}"`);
      }

      for (const form of p.autoMatchForms || []) {
        assert(
          !FORBIDDEN_GLOBAL_FORMS.has(form),
          `Forbidden ambiguous short title "${form}" in global autoMatchForms of "${p.id}"`
        );
        assert(
          !seenGlobalForms.has(form),
          `Duplicate global autoMatchForm "${form}" on "${p.id}" and "${seenGlobalForms.get(form)}"`
        );
        seenGlobalForms.set(form, p.id);
      }

      assert(!DEV_JARGON_RE.test(p.summary || ''), `Leaked dev jargon in ${p.id}.summary: ${p.summary}`);
      assert(
        !DEV_JARGON_RE.test(p.scholarlyNotes || ''),
        `Leaked dev jargon in ${p.id}.scholarlyNotes: ${p.scholarlyNotes}`
      );
      for (const a of p.aliases || []) {
        assert(
          !DEV_JARGON_RE.test(a.note || ''),
          `Leaked dev jargon in ${p.id}.aliases[${a.name}].note: ${a.note}`
        );
      }
    }

    for (const f of factions) {
      for (const j of f.jishibenmo || []) {
        for (const bid of j.relatedBeatIds || []) {
          totalFactionBeatLinks++;
          assert(beatById.has(bid), `Dangling relatedBeatId "${bid}" in faction ${f.factionId}/${j.title}`);
          const beatYear = beatById.get(bid).year;
          assert(
            beatYear >= j.yearStart && beatYear <= j.yearEnd,
            `Faction ${f.factionId}/${j.title} span [${j.yearStart}..${j.yearEnd}] excludes ${bid} (${beatYear})`
          );
        }
      }
    }

    return `${persons.length} persons, ${totalRelations} edges, ${totalPersonBeatLinks + totalFactionBeatLinks} beat refs, ${seenGlobalForms.size} unique global match forms`;
  });

  // 5. All N persons x 3 views SVG layout collision & bounds check
  check(`5. All ${persons.length} persons x 3 SVG graph views (${persons.length * 3} layouts: 0 overlaps, 0 OOB)`, () => {
    const t0 = performance.now();
    let clanTrees = 0;
    let lineageTrees = 0;
    let totalPills = 0;

    for (const p of persons) {
      const ego = Graph.buildEgoGraphLayout(p.id, personById);
      for (let i = 0; i < ego.nodes.length; i++) {
        const n = ego.nodes[i];
        assert(
          n.x - n.w / 2 >= -0.5 && n.x + n.w / 2 <= ego.width + 0.5,
          `Ego node X out-of-bounds on ${p.id}/${n.id}`
        );
        assert(
          n.y - n.h / 2 >= -0.5 && n.y + n.h / 2 <= ego.height + 0.5,
          `Ego node Y out-of-bounds on ${p.id}/${n.id}`
        );
        for (let j = i + 1; j < ego.nodes.length; j++) {
          assert(!boxesOverlap(n, ego.nodes[j], 0), `Ego node overlap on ${p.id}: ${n.id} vs ${ego.nodes[j].id}`);
        }
      }

      const pills = ego.spokes.map((s) => s.pill).filter(Boolean);
      totalPills += pills.length;
      for (let i = 0; i < pills.length; i++) {
        const pill = pills[i];
        assert(
          pill.x - pill.w / 2 >= -0.5 &&
            pill.x + pill.w / 2 <= ego.width + 0.5 &&
            pill.y - pill.h / 2 >= -0.5 &&
            pill.y + pill.h / 2 <= ego.height + 0.5,
          `Ego pill out-of-bounds on ${p.id}`
        );
        for (let j = i + 1; j < pills.length; j++) {
          assert(!boxesOverlap(pill, pills[j], 0), `Ego pill overlap on ${p.id}`);
        }
        for (let ni = 0; ni < ego.nodes.length; ni++) {
          assert(!boxesOverlap(pill, ego.nodes[ni], 0), `Ego pill overlaps node ${ego.nodes[ni].id} on ${p.id}`);
        }
      }

      for (const mode of ['clan', 'lineage']) {
        const tree = Graph.buildLineageTreeLayout(p.id, personById, mode);
        const nodes = tree.nodes || [];
        if (nodes.length > 1) {
          if (mode === 'clan') clanTrees++;
          else lineageTrees++;
        }
        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          assert(
            n.x - n.w / 2 >= -0.5 &&
              n.x + n.w / 2 <= tree.width + 0.5 &&
              n.y - n.h / 2 >= -0.5 &&
              n.y + n.h / 2 <= tree.height + 0.5,
            `${mode} tree node out-of-bounds on ${p.id}/${n.key}`
          );
          for (let j = i + 1; j < nodes.length; j++) {
            assert(
              !boxesOverlap(n, nodes[j], 0),
              `${mode} tree node overlap on ${p.id}: ${n.key} vs ${nodes[j].key}`
            );
          }
        }
      }
    }

    const zhaoJiClan = Graph.buildLineageTreeLayout('zhao_ji', personById, 'clan');
    assert(
      !zhaoJiClan.nodes.some((n) => n.personId === 'zhao_zhang_anyang'),
      'zhao_ji Clan Tree must not mislink 赵敬侯（赵章） to zhao_zhang_anyang'
    );
    const zhaoJianziClan = Graph.buildLineageTreeLayout('zhao_jianzi', personById, 'clan');
    assert(
      !zhaoJianziClan.nodes.some((n) => n.personId === 'gongzi_cheng_zhao'),
      'zhao_jianzi Clan Tree must not mislink 赵景子（赵成） to gongzi_cheng_zhao'
    );
    const zhaoWuxuClan = Graph.buildLineageTreeLayout('zhao_wuxu', personById, 'clan');
    assert(
      !zhaoWuxuClan.nodes.some((n) => n.personId === 'gongzi_cheng_zhao'),
      'zhao_wuxu Clan Tree must not inherit anachronistic gongzi_cheng_zhao'
    );
    assert.strictEqual(
      Graph.matchRegistryName('乐间（昌国君）', personById),
      null,
      '乐间（昌国君） must not resolve back to yue_yi'
    );

    const ms = (performance.now() - t0).toFixed(1);
    return `${persons.length * 3} layouts in ${ms}ms, ${totalPills} pills, ${clanTrees} clan trees, ${lineageTrees} lineage trees`;
  });

  // 6. Beat-scoped homonym disambiguation invariants
  check(
    '6. Beat-scoped homonym disambiguation invariants (Vols 1-16)',
    () => {
      const b01 = renderBeatTags(beatById.get('tj_v001_b01'), personById);
      assert.strictEqual(
        b01.tags.filter((t) => t.id === 'wei_huanzi').length,
        9,
        'tj_v001_b01 must link exactly 9 Wei Huanzi occurrences (excluding Zhao Huanzi)'
      );
      assert(
        b01.html.includes('弟桓子逐浣') && b01.html.includes('「桓子立非'),
        'tj_v001_b01 must keep Zhao Huanzi (弟桓子 / 桓子立) unlinked'
      );

      const b14 = renderBeatTags(beatById.get('tj_v001_b14'), personById);
      assert(b14.tags.some((t) => t.id === 'tian_wen_wei' && t.surface === '田文'), 'tj_v001_b14 田文 must map to tian_wen_wei');
      assert(!b14.tags.some((t) => t.id === 'tian_wen_mengchang'), 'tj_v001_b14 must not map to tian_wen_mengchang');

      const b07 = renderBeatTags(beatById.get('tj_v002_b07'), personById);
      assert(!b07.tags.some((t) => t.id === 'yan_wengong'), 'tj_v002_b07 晋文公 must NOT tag yan_wengong');

      const b23 = renderBeatTags(beatById.get('tj_v002_b23'), personById);
      assert(!b23.tags.some((t) => t.id === 'qi_xuanwang'), 'tj_v002_b23 楚宣王 must NOT tag qi_xuanwang');
      assert(b23.tags.some((t) => t.id === 'gongshu_cuo' && t.surface === '公叔'), 'tj_v002_b23 公叔 must map to gongshu_cuo');

      const b29 = renderBeatTags(beatById.get('tj_v002_b29'), personById);
      assert(b29.html.includes('卫成侯薨'), 'tj_v002_b29 卫成侯薨 must remain unsplit plain text');
      assert(b29.tags.some((t) => t.id === 'zou_ji' && t.surface === '成侯'), 'tj_v002_b29 成侯 must map to zou_ji');
      assert(b29.tags.some((t) => t.id === 'su_qin' && t.surface === '苏君'), 'tj_v002_b29 苏君 must map to su_qin');

      const b40 = renderBeatTags(beatById.get('tj_v002_b40'), personById);
      assert(!b40.tags.some((t) => t.id === 'gongshu_cuo'), 'tj_v002_b40 公叔 must NOT tag gongshu_cuo');
      assert(
        b40.tags.some((t) => t.id === 'tian_wen_mengchang' && t.surface === '孟尝君'),
        'tj_v002_b40 孟尝君 must map to tian_wen_mengchang'
      );
      assert(
        b40.tags.some((t) => t.id === 'tian_wen_mengchang' && t.surface === '薛公'),
        'tj_v002_b40 薛公 must map to tian_wen_mengchang (not split by 1-char place 薛)'
      );

      const v3b04 = renderBeatTags(beatById.get('tj_v003_b04'), personById);
      assert(
        v3b04.tags.some((t) => t.id === 'su_qin' && t.surface === '苏秦'),
        'tj_v003_b04 苏秦 must map to su_qin'
      );
      assert(
        !v3b04.tags.some((t) => t.id === 'su_qin' && t.surface === '秦'),
        'tj_v003_b04 bare 秦 must NOT be tagged as su_qin'
      );
      assert(
        v3b04.tags.some((t) => t.id === 'wei_xiangwang' && t.surface === '魏襄王'),
        'tj_v003_b04 魏襄王 must map to wei_xiangwang'
      );

      const v3b05 = renderBeatTags(beatById.get('tj_v003_b05'), personById);
      assert(v3b05.tags.some((t) => t.id === 'zi_zhi' && t.surface === '子之'), 'tj_v003_b05 子之 must map to zi_zhi');
      assert(v3b05.tags.some((t) => t.id === 'su_dai' && t.surface === '苏代'), 'tj_v003_b05 苏代 must map to su_dai');
      assert(v3b05.tags.some((t) => t.id === 'sima_cuo' && t.surface === '司马错'), 'tj_v003_b05 司马错 must map to sima_cuo');

      const v3b07 = renderBeatTags(beatById.get('tj_v003_b07'), personById);
      assert(
        !v3b07.tags.some((t) => t.id === 'qin_wuwang'),
        'tj_v003_b07 武王 (Zhou King Wu in Mencius quote) must NOT tag qin_wuwang'
      );
      assert(v3b07.tags.some((t) => t.id === 'zi_zhi' && t.surface === '子之'), 'tj_v003_b07 子之 must map to zi_zhi');
      assert(
        v3b07.html.includes('父子之位'),
        'tj_v003_b07 父子之位 must remain unsplit plain text (not tagged zi_zhi)'
      );

      const v3b09 = renderBeatTags(beatById.get('tj_v003_b09'), personById);
      assert(v3b09.tags.some((t) => t.id === 'yan_zhaowang' && t.surface === '昭王'), 'tj_v003_b09 昭王 must map to yan_zhaowang');
      assert(
        !v3b09.tags.some((t) => t.id === 'qin_zhaoxiangwang'),
        'tj_v003_b09 昭王 (Yan King Zhao) must NOT mislink to qin_zhaoxiangwang'
      );
      assert(v3b09.tags.some((t) => t.id === 'guo_wei' && t.surface === '郭隗'), 'tj_v003_b09 郭隗 must map to guo_wei');
      assert(v3b09.tags.some((t) => t.id === 'yue_yi' && t.surface === '乐毅'), 'tj_v003_b09 乐毅 must map to yue_yi');

      const v3b10 = renderBeatTags(beatById.get('tj_v003_b10'), personById);
      assert(
        v3b10.html.includes('与秦王有隙'),
        'tj_v003_b10 与秦王有隙 must remain plain text (not mislinked to qin_huiwenwang)'
      );
      assert.strictEqual(
        v3b10.tags.filter((t) => t.id === 'qin_huiwenwang' && t.surface === '秦王').length,
        3,
        'tj_v003_b10 must link exactly 3 秦王 occurrences to qin_huiwenwang'
      );
      assert(v3b10.tags.some((t) => t.id === 'qin_wuwang' && t.surface === '武王'), 'tj_v003_b10 武王 must map to qin_wuwang');
      assert(v3b10.tags.some((t) => t.id === 'jin_shang' && t.surface === '靳尚'), 'tj_v003_b10 靳尚 must map to jin_shang');
      assert(v3b10.tags.some((t) => t.id === 'zheng_xiu' && t.surface === '郑袖'), 'tj_v003_b10 郑袖 must map to zheng_xiu');

      const v3b14 = renderBeatTags(beatById.get('tj_v003_b14'), personById);
      assert(v3b14.tags.some((t) => t.id === 'gan_mao' && t.surface === '甘茂'), 'tj_v003_b14 甘茂 must map to gan_mao');
      assert(v3b14.tags.some((t) => t.id === 'qin_wuwang' && t.surface === '秦武王'), 'tj_v003_b14 秦武王 must map to qin_wuwang');
      assert(
        v3b14.tags.some((t) => t.id === 'qin_zhaoxiangwang' && t.surface === '昭襄王'),
        'tj_v003_b14 昭襄王 must map to qin_zhaoxiangwang'
      );
      assert(v3b14.tags.some((t) => t.id === 'xuan_taihou' && t.surface === '宣太后'), 'tj_v003_b14 宣太后 must map to xuan_taihou');
      assert(
        v3b14.tags.some((t) => t.id === 'gongzi_cheng_zhao' && t.surface === '公子成'),
        'tj_v003_b14 公子成 must map to gongzi_cheng_zhao'
      );
      assert(
        !v3b14.tags.some((t) => t.id === 'gongshu_cuo'),
        'tj_v003_b14 公叔 (Zhao Gongzi Cheng) must NOT tag gongshu_cuo'
      );
      assert(
        v3b14.html.includes('社稷'),
        'tj_v003_b14 社稷 must remain plain text (not mislinked to qin_zhaoxiangwang)'
      );

      const v3b15 = renderBeatTags(beatById.get('tj_v003_b15'), personById);
      assert(
        v3b15.tags.some((t) => t.id === 'qin_zhaoxiangwang' && t.surface === '秦昭王'),
        'tj_v003_b15 秦昭王 must map to qin_zhaoxiangwang'
      );
      assert(
        !v3b15.tags.some((t) => t.id === 'yan_zhaowang'),
        'tj_v003_b15 秦昭王 must NOT mislink to yan_zhaowang'
      );

      const v3b16 = renderBeatTags(beatById.get('tj_v003_b16'), personById);
      assert(
        v3b16.tags.some((t) => t.id === 'qin_zhaoxiangwang' && t.surface === '昭王'),
        'tj_v003_b16 昭王 must map to qin_zhaoxiangwang'
      );
      assert(
        !v3b16.tags.some((t) => t.id === 'yan_zhaowang'),
        'tj_v003_b16 昭王 (Qin King Zhaoxiang) must NOT mislink to yan_zhaowang'
      );
      assert(
        v3b16.html.includes('悼武王后'),
        'tj_v003_b16 悼武王后 must remain unsplit plain text (not tagged qin_wuwang)'
      );

      const v3b22 = renderBeatTags(beatById.get('tj_v003_b22'), personById);
      assert(
        v3b22.html.includes('欲立王子之在国者'),
        'tj_v003_b22 欲立王子之在国者 must remain plain text (NOT tagged zi_zhi)'
      );
      assert(!v3b22.tags.some((t) => t.id === 'zi_zhi'), 'tj_v003_b22 must NOT tag zi_zhi');
      assert(
        v3b22.tags.some((t) => t.id === 'qin_zhaoxiangwang' && t.surface === '秦王'),
        'tj_v003_b22 秦王 must map to qin_zhaoxiangwang'
      );
      assert(
        !v3b22.tags.some((t) => t.id === 'qin_huiwenwang'),
        'tj_v003_b22 秦王 (King Zhaoxiang) must NOT mislink to qin_huiwenwang'
      );
      assert(
        v3b22.tags.some((t) => t.id === 'qi_minwang' && t.surface === '齐王'),
        'tj_v003_b22 齐王 must map to qi_minwang'
      );
      assert(
        !v3b22.tags.some((t) => t.id === 'qi_xuanwang'),
        'tj_v003_b22 齐王 (King Min) must NOT mislink to qi_xuanwang'
      );
      assert(v3b22.tags.some((t) => t.id === 'zhao_sui' && t.surface === '昭睢'), 'tj_v003_b22 昭睢 must map to zhao_sui');

      const v3b23 = renderBeatTags(beatById.get('tj_v003_b23'), personById);
      assert(
        v3b23.tags.some((t) => t.id === 'zhao_sheng_pingyuan' && t.surface === '平原君'),
        'tj_v003_b23 平原君 must map to zhao_sheng_pingyuan'
      );
      assert(
        v3b23.tags.some((t) => t.id === 'gongsun_long' && t.surface === '公孙龙'),
        'tj_v003_b23 公孙龙 must map to gongsun_long'
      );
      assert(v3b23.tags.some((t) => t.id === 'kong_chuan' && t.surface === '孔穿'), 'tj_v003_b23 孔穿 must map to kong_chuan');
      assert(v3b23.tags.some((t) => t.id === 'zou_yan' && t.surface === '邹衍'), 'tj_v003_b23 邹衍 must map to zou_yan');
      assert(
        v3b23.html.includes('赖社稷神灵'),
        'tj_v003_b23 社稷 must remain plain text (not tagged qin_zhaoxiangwang)'
      );
      assert(
        !v3b23.tags.some((t) => t.id === 'qin_zhaoxiangwang' && t.surface === '稷'),
        'tj_v003_b23 社稷 must NOT tag qin_zhaoxiangwang'
      );

      const v4b02 = renderBeatTags(beatById.get('tj_v004_b02'), personById);
      assert(
        v4b02.tags.some((t) => t.id === 'wei_zhaowang' && t.surface === '昭王'),
        'tj_v004_b02 昭王 must map to wei_zhaowang'
      );
      assert(
        v4b02.tags.some((t) => t.id === 'han_liwang' && t.surface === '厘王咎'),
        'tj_v004_b02 厘王咎 must map to han_liwang'
      );
      assert(
        v4b02.tags.some((t) => t.id === 'wei_xiangwang' && t.surface === '魏襄王'),
        'tj_v004_b02 魏襄王 must map to wei_xiangwang'
      );
      assert(
        v4b02.tags.some((t) => t.id === 'han_xiangwang' && t.surface === '韩襄王'),
        'tj_v004_b02 韩襄王 must map to han_xiangwang'
      );

      const v4b03 = renderBeatTags(beatById.get('tj_v004_b03'), personById);
      assert(
        v4b03.tags.some((t) => t.id === 'gongzi_cheng_zhao' && t.surface === '安平君'),
        'tj_v004_b03 安平君 must map to gongzi_cheng_zhao'
      );
      assert(
        !v4b03.tags.some((t) => t.id === 'tian_dan'),
        'tj_v004_b03 安平君 (Zhao Gongzi Cheng) must NOT mislink to tian_dan'
      );
      assert(
        v4b03.tags.some((t) => t.id === 'zhao_huiwenwang' && t.surface === '惠文王'),
        'tj_v004_b03 惠文王 must map to zhao_huiwenwang'
      );
      assert(
        !v4b03.tags.some((t) => t.id === 'qin_huiwenwang'),
        'tj_v004_b03 惠文王 (Zhao King Huiwen) must NOT mislink to qin_huiwenwang'
      );
      assert(
        v4b03.html.includes('子何不称疾'),
        'tj_v004_b03 子何不称疾 must remain plain text (not mislinked to zhao_huiwenwang)'
      );
      assert(
        v4b03.tags.some((t) => t.id === 'zhao_zhang_anyang' && t.surface === '公子章'),
        'tj_v004_b03 公子章 must map to zhao_zhang_anyang'
      );
      assert(
        v4b03.tags.some((t) => t.id === 'li_dui' && t.surface === '李兑'),
        'tj_v004_b03 李兑 must map to li_dui'
      );

      const v4b14 = renderBeatTags(beatById.get('tj_v004_b14'), personById);
      assert(v4b14.tags.some((t) => t.id === 'yue_yi' && t.surface === '乐毅'), 'tj_v004_b14 乐毅 must map to yue_yi');
      assert(v4b14.tags.some((t) => t.id === 'ju_xin' && t.surface === '剧辛'), 'tj_v004_b14 剧辛 must map to ju_xin');
      assert(v4b14.tags.some((t) => t.id === 'nao_chi' && t.surface === '淖齿'), 'tj_v004_b14 淖齿 must map to nao_chi');
      assert(v4b14.tags.some((t) => t.id === 'wang_zhu' && t.surface === '王蠋'), 'tj_v004_b14 王蠋 must map to wang_zhu');
      assert(
        v4b14.tags.some((t) => t.id === 'tian_wen_mengchang' && t.surface === '薛公'),
        'tj_v004_b14 薛公 must map to tian_wen_mengchang'
      );

      const v4b15 = renderBeatTags(beatById.get('tj_v004_b15'), personById);
      assert(!v4b15.tags.some((t) => t.id === 'zou_ji'), 'tj_v004_b15 成侯 (Wey Marquis Cheng) must NOT tag zou_ji');
      assert(v4b15.html.includes('成侯、'), 'tj_v004_b15 成侯 must remain unsplit plain text');
      assert(
        v4b15.tags.some((t) => t.id === 'lin_xiangru' && t.surface === '蔺相如'),
        'tj_v004_b15 蔺相如 must map to lin_xiangru'
      );
      assert(
        v4b15.tags.some((t) => t.id === 'qi_xiangwang' && t.surface === '法章'),
        'tj_v004_b15 法章 must map to qi_xiangwang'
      );
      assert(
        v4b15.tags.some((t) => t.id === 'wangsun_jia' && t.surface === '王孙贾'),
        'tj_v004_b15 王孙贾 must map to wangsun_jia'
      );
      assert(
        v4b15.tags.some((t) => t.id === 'wei_sijun' && t.surface === '卫嗣君'),
        'tj_v004_b15 卫嗣君 must map to wei_sijun'
      );

      const v4b19 = renderBeatTags(beatById.get('tj_v004_b19'), personById);
      assert(
        v4b19.tags.some((t) => t.id === 'tian_dan' && t.surface === '安平君'),
        'tj_v004_b19 安平君 must map to tian_dan'
      );
      assert(
        !v4b19.tags.some((t) => t.id === 'gongzi_cheng_zhao'),
        'tj_v004_b19 安平君 (Tian Dan) must NOT mislink to gongzi_cheng_zhao'
      );
      assert(
        v4b19.html.includes('公子之服') && v4b19.html.includes('人子之礼') && v4b19.html.includes('子之臣礼'),
        'tj_v004_b19 公子之服 / 人子之礼 / 子之臣礼 must remain unsplit plain text (not tagged zi_zhi)'
      );
      assert(!v4b19.tags.some((t) => t.id === 'zi_zhi'), 'tj_v004_b19 must NOT tag zi_zhi');
      assert(
        v4b19.tags.some((t) => t.id === 'wei_zhaowang' && t.surface === '魏昭王'),
        'tj_v004_b19 魏昭王 must map to wei_zhaowang'
      );
      assert(
        v4b19.tags.some((t) => t.id === 'yan_zhaowang' && t.surface === '昭王'),
        'tj_v004_b19 bare 昭王 must map to yan_zhaowang'
      );
      assert(
        v4b19.tags.some((t) => t.id === 'yan_huiwang' && t.surface === '惠王'),
        'tj_v004_b19 惠王 must map to yan_huiwang'
      );
      assert(
        v4b19.tags.some((t) => t.id === 'qi_xiangwang' && t.surface === '襄王'),
        'tj_v004_b19 襄王 must map to qi_xiangwang'
      );
      assert(
        v4b19.html.includes('为齐王') && v4b19.html.includes('齐王已死'),
        'tj_v004_b19 为齐王 / 齐王已死 must remain unlinked plain text (not mislinked to qi_xiangwang)'
      );
      assert(v4b19.tags.some((t) => t.id === 'lian_po' && t.surface === '廉颇'), 'tj_v004_b19 廉颇 must map to lian_po');
      assert(
        v4b19.tags.some((t) => t.id === 'lin_xiangru' && t.surface === '蔺相如'),
        'tj_v004_b19 蔺相如 must map to lin_xiangru'
      );
      assert(
        v4b19.tags.some((t) => t.id === 'lu_zhonglian' && t.surface === '鲁仲连'),
        'tj_v004_b19 鲁仲连 must map to lu_zhonglian'
      );
      assert(
        v4b19.html.includes('社稷已安') && v4b19.html.includes('王之社稷'),
        'tj_v004_b19 社稷 must remain plain text'
      );
      assert(
        !v4b19.tags.some((t) => t.id === 'qin_zhaoxiangwang' && t.surface === '稷'),
        'tj_v004_b19 社稷 must NOT tag qin_zhaoxiangwang'
      );
      assert(
        !v4b19.tags.some((t) => t.id === 'yue_yi' && t.surface === '昌国君') &&
          v4b19.html.includes('子闲为昌国君'),
        'tj_v004_b19 昌国君 (Le Jian) must NOT mislink to yue_yi'
      );
      const v4b14Chk = renderBeatTags(beatById.get('tj_v004_b14'), personById);
      assert(
        v4b14Chk.tags.some((t) => t.id === 'yue_yi' && t.surface === '昌国君'),
        'tj_v004_b14 beat-scoped 昌国君 must map to yue_yi'
      );

      const v4b25 = renderBeatTags(beatById.get('tj_v004_b25'), personById);
      assert(v4b25.tags.some((t) => t.id === 'bai_qi' && t.surface === '武安君'), 'tj_v004_b25 武安君 must map to bai_qi');
      assert(v4b25.tags.some((t) => t.id === 'chen_shi' && t.surface === '陈筮'), 'tj_v004_b25 陈筮 must map to chen_shi');
      assert(
        v4b25.tags.some((t) => t.id === 'huang_xie_chunshen' && t.surface === '黄歇'),
        'tj_v004_b25 黄歇 must map to huang_xie_chunshen'
      );
      assert(
        v4b25.tags.some((t) => t.id === 'han_liwang' && t.surface === '韩厘王'),
        'tj_v004_b25 韩厘王 must map to han_liwang'
      );
      assert(
        v4b25.tags.some((t) => t.id === 'han_huanhuiwang' && t.surface === '桓惠王'),
        'tj_v004_b25 桓惠王 must map to han_huanhuiwang'
      );
      assert(v4b25.html.includes('秦社稷之忧'), 'tj_v004_b25 社稷 must remain plain text');
      assert(
        !v4b25.tags.some((t) => t.id === 'qin_zhaoxiangwang' && t.surface === '稷'),
        'tj_v004_b25 社稷 must NOT tag qin_zhaoxiangwang'
      );

      const v5b03 = renderBeatTags(beatById.get('tj_v005_b03'), personById);
      assert(v5b03.tags.some((t) => t.id === 'zhao_she' && t.surface === '赵奢'), 'tj_v005_b03 赵奢 must map to zhao_she');
      assert(v5b03.tags.some((t) => t.id === 'xu_li' && t.surface === '许历'), 'tj_v005_b03 许历 must map to xu_li');
      assert(v5b03.tags.some((t) => t.id === 'fan_ju' && t.surface === '范睢'), 'tj_v005_b03 范睢 must map to fan_ju');
      assert(v5b03.tags.some((t) => t.id === 'fan_ju' && t.surface === '张禄'), 'tj_v005_b03 张禄 must map to fan_ju');
      assert(v5b03.tags.some((t) => t.id === 'xu_jia' && t.surface === '须贾'), 'tj_v005_b03 须贾 must map to xu_jia');
      assert(v5b03.tags.some((t) => t.id === 'wang_ji' && t.surface === '王稽'), 'tj_v005_b03 王稽 must map to wang_ji');
      assert(v5b03.tags.some((t) => t.id === 'xuan_taihou' && t.surface === '太后'), 'tj_v005_b03 太后 must map to xuan_taihou');

      const v5b08 = renderBeatTags(beatById.get('tj_v005_b08'), personById);
      assert(
        v5b08.tags.some((t) => t.id === 'xuan_taihou' && t.surface === '宣太后'),
        'tj_v005_b08 宣太后 must map to xuan_taihou'
      );
      assert(
        !v5b08.tags.some((t) => t.id === 'xuan_taihou' && t.surface === '太后'),
        'tj_v005_b08 bare 太后 must NOT map to xuan_taihou'
      );
      assert(
        v5b08.tags.some((t) => t.id === 'zhao_taihou' && t.surface === '太后'),
        'tj_v005_b08 bare 太后 must map to zhao_taihou'
      );
      assert(v5b08.tags.some((t) => t.id === 'chu_long' && t.surface === '触龙'), 'tj_v005_b08 触龙 must map to chu_long');
      assert(
        v5b08.tags.some((t) => t.id === 'tian_dan' && t.surface === '安平君'),
        'tj_v005_b08 安平君 must map to tian_dan'
      );
      assert(
        !v5b08.tags.some((t) => t.id === 'gongzi_cheng_zhao'),
        'tj_v005_b08 安平君 (Tian Dan) must NOT mislink to gongzi_cheng_zhao'
      );
      assert(
        v5b08.tags.some((t) => t.id === 'qi_xiangwang' && t.surface === '齐襄王'),
        'tj_v005_b08 齐襄王 must map to qi_xiangwang'
      );
      assert(
        v5b08.tags.some((t) => t.id === 'junwang_hou' && t.surface === '君王后'),
        'tj_v005_b08 君王后 must map to junwang_hou'
      );
      assert(
        v5b08.tags.some((t) => t.id === 'qi_wangjian' && t.surface === '建'),
        'tj_v005_b08 建 must map to qi_wangjian'
      );
      assert(!v5b08.tags.some((t) => t.id === 'zi_zhi'), 'tj_v005_b08 must NOT tag zi_zhi');

      const v5b11 = renderBeatTags(beatById.get('tj_v005_b11'), personById);
      assert(v5b11.tags.some((t) => t.id === 'bai_qi' && t.surface === '武安君'), 'tj_v005_b11 武安君 must map to bai_qi');
      assert(v5b11.tags.some((t) => t.id === 'feng_ting' && t.surface === '冯亭'), 'tj_v005_b11 冯亭 must map to feng_ting');
      assert(
        v5b11.tags.some((t) => t.id === 'feng_ting' && t.surface === '华阳君'),
        'tj_v005_b11 华阳君 (Zhao enfeoffment of Feng Ting) must map to feng_ting'
      );
      assert(
        !v5b11.tags.some((t) => t.id === 'mi_rong'),
        'tj_v005_b11 华阳君 must NOT mislink to mi_rong'
      );
      assert(
        v5b11.tags.some((t) => t.id === 'zhao_sheng_pingyuan' && t.surface === '平原君'),
        'tj_v005_b11 平原君 must map to zhao_sheng_pingyuan'
      );

      const v5b12 = renderBeatTags(beatById.get('tj_v005_b12'), personById);
      assert(v5b12.tags.some((t) => t.id === 'wang_he' && t.surface === '王龁'), 'tj_v005_b12 王龁 must map to wang_he');
      assert(v5b12.tags.some((t) => t.id === 'lian_po' && t.surface === '廉颇'), 'tj_v005_b12 廉颇 must map to lian_po');
      assert(v5b12.tags.some((t) => t.id === 'zhao_kuo' && t.surface === '赵括'), 'tj_v005_b12 赵括 must map to zhao_kuo');
      assert(v5b12.tags.some((t) => t.id === 'yu_qing' && t.surface === '虞卿'), 'tj_v005_b12 虞卿 must map to yu_qing');
      assert(v5b12.tags.some((t) => t.id === 'bai_qi' && t.surface === '武安君'), 'tj_v005_b12 武安君 must map to bai_qi');
      assert(v5b12.tags.some((t) => t.id === 'fan_ju' && t.surface === '应侯'), 'tj_v005_b12 应侯 must map to fan_ju');

      const v5b14 = renderBeatTags(beatById.get('tj_v005_b14'), personById);
      assert(v5b14.tags.some((t) => t.id === 'mao_sui' && t.surface === '毛遂'), 'tj_v005_b14 毛遂 must map to mao_sui');
      assert(
        v5b14.tags.some((t) => t.id === 'xinyuan_yan' && t.surface === '新垣衍'),
        'tj_v005_b14 新垣衍 must map to xinyuan_yan'
      );
      assert(
        v5b14.tags.some((t) => t.id === 'lu_zhonglian' && t.surface === '鲁仲连'),
        'tj_v005_b14 鲁仲连 must map to lu_zhonglian'
      );
      assert(v5b14.tags.some((t) => t.id === 'hou_ying' && t.surface === '侯嬴'), 'tj_v005_b14 侯嬴 must map to hou_ying');
      assert(v5b14.tags.some((t) => t.id === 'zhu_hai' && t.surface === '朱亥'), 'tj_v005_b14 朱亥 must map to zhu_hai');
      assert(v5b14.tags.some((t) => t.id === 'jin_bi' && t.surface === '晋鄙'), 'tj_v005_b14 晋鄙 must map to jin_bi');
      assert(v5b14.tags.some((t) => t.id === 'ru_ji' && t.surface === '如姬'), 'tj_v005_b14 如姬 must map to ru_ji');
      assert(
        v5b14.tags.some((t) => t.id === 'yan_xiaowang' && t.surface === '孝王'),
        'tj_v005_b14 孝王 must map to yan_xiaowang'
      );
      assert(v5b14.html.includes('再战而烧夷陵'), 'tj_v005_b14 夷陵 must remain plain text (not split by 陵)');
      assert(v5b14.html.includes('谨奉社稷以从'), 'tj_v005_b14 社稷 must remain plain text');
      assert(!v5b14.tags.some((t) => t.id === 'zi_zhi'), 'tj_v005_b14 must NOT tag zi_zhi');
      assert(
        !v5b14.tags.some((t) => t.id === 'daiwang_jia'),
        'tj_v005_b14 乃以王龁代王陵 must NOT mislink 代王 to daiwang_jia'
      );

      const v5b15 = renderBeatTags(beatById.get('tj_v005_b15'), personById);
      assert(
        v5b15.tags.some((t) => t.id === 'bai_qi' && t.surface === '武安君') &&
          v5b15.tags.some((t) => t.id === 'bai_qi' && t.surface === '白起'),
        'tj_v005_b15 武安君 & 白起 must map to bai_qi'
      );
      assert(
        v5b15.tags.some((t) => t.id === 'zheng_anping' && t.surface === '郑安平'),
        'tj_v005_b15 郑安平 must map to zheng_anping'
      );
      assert(v5b15.tags.some((t) => t.id === 'lu_buwei' && t.surface === '吕不韦'), 'tj_v005_b15 吕不韦 must map to lu_buwei');
      assert(
        v5b15.tags.some((t) => t.id === 'qin_zhuangxiangwang' && t.surface === '异人'),
        'tj_v005_b15 异人 must map to qin_zhuangxiangwang'
      );
      assert(
        v5b15.tags.some((t) => t.id === 'huayang_furen' && t.surface === '华阳夫人'),
        'tj_v005_b15 华阳夫人 must map to huayang_furen'
      );
      assert(
        v5b15.html.includes('遂以为夫人'),
        'tj_v005_b15 异人遂以为夫人 must remain plain text (not mislinked to huayang_furen)'
      );
      assert(
        !v5b15.tags.some((t) => t.id === 'tian_wen_mengchang'),
        'tj_v005_b15 薛公 (Zhao recluse) must NOT mislink to tian_wen_mengchang'
      );
      assert(v5b15.html.includes('薛公隐于卖浆家'), 'tj_v005_b15 薛公隐于卖浆家 must remain plain text');
      assert(!v5b15.tags.some((t) => t.id === 'zi_zhi'), 'tj_v005_b15 must NOT tag zi_zhi');

      const v6b01 = renderBeatTags(beatById.get('tj_v006_b01'), personById);
      assert(v6b01.tags.some((t) => t.id === 'bai_qi' && t.surface === '武安君'), 'tj_v006_b01 武安君 must map to bai_qi');
      assert(!v6b01.tags.some((t) => t.id === 'li_mu'), 'tj_v006_b01 武安君 must NOT map to li_mu');
      assert(v6b01.tags.some((t) => t.id === 'cai_ze' && t.surface === '蔡泽'), 'tj_v006_b01 蔡泽 must map to cai_ze');
      assert(v6b01.tags.some((t) => t.id === 'qin_xiaogong' && t.surface === '孝公'), 'tj_v006_b01 孝公 must map to qin_xiaogong');
      assert(
        v6b01.tags.filter((t) => t.id === 'chu_kaoliewang' && t.surface === '楚王').length === 1,
        'tj_v006_b01 楚王 must match chu_kaoliewang exactly once (⑤楚王迁鲁于莒)'
      );
      assert(!v6b01.tags.some((t) => t.id === 'chu_long'), 'tj_v006_b01 曹触龙 must NOT mislink to chu_long');
      assert(
        v6b01.html.includes('曹触龙断于军') && v6b01.html.includes('楚王、越王'),
        'tj_v006_b01 曹触龙断于军 and 楚王、越王 must remain plain text'
      );

      const v6b05 = renderBeatTags(beatById.get('tj_v006_b05'), personById);
      assert(v6b05.tags.some((t) => t.id === 'qin_xiaowenwang' && t.surface === '孝文王'), 'tj_v006_b05 孝文王 must map to qin_xiaowenwang');
      assert(v6b05.tags.some((t) => t.id === 'qin_zhuangxiangwang' && t.surface === '子楚'), 'tj_v006_b05 子楚 must map to qin_zhuangxiangwang');
      assert(v6b05.tags.some((t) => t.id === 'yan_wangxi' && t.surface === '燕王喜'), 'tj_v006_b05 燕王喜 must map to yan_wangxi');
      assert(v6b05.tags.some((t) => t.id === 'yue_cheng' && t.surface === '乐乘'), 'tj_v006_b05 乐乘 must map to yue_cheng');
      assert(!v6b05.tags.some((t) => t.id === 'yue_yi'), 'tj_v006_b05 昌国君乐闲 must NOT mislink to yue_yi');
      assert(!v6b05.tags.some((t) => t.id === 'zhao_ji_taihou'), 'tj_v006_b05 唐太后 must NOT mislink to zhao_ji_taihou');
      assert(v6b05.html.includes('昌国君乐闲') && v6b05.html.includes('唐太后'), 'tj_v006_b05 昌国君乐闲 & 唐太后 must remain plain text');

      const v6b06 = renderBeatTags(beatById.get('tj_v006_b06'), personById);
      assert(v6b06.tags.some((t) => t.id === 'huayang_furen' && t.surface === '华阳太后'), 'tj_v006_b06 华阳太后 must map to huayang_furen');
      assert(v6b06.tags.some((t) => t.id === 'qin_zhuangxiangwang' && t.surface === '庄襄王'), 'tj_v006_b06 庄襄王 must map to qin_zhuangxiangwang');
      assert(v6b06.html.includes('夏太后'), 'tj_v006_b06 夏太后 must remain plain text');

      const v6b09 = renderBeatTags(beatById.get('tj_v006_b09'), personById);
      assert(v6b09.tags.some((t) => t.id === 'qin_shihuang' && t.surface === '太子政'), 'tj_v006_b09 太子政 must map to qin_shihuang');
      assert(v6b09.tags.some((t) => t.id === 'lu_buwei' && t.surface === '文信侯'), 'tj_v006_b09 文信侯 must map to lu_buwei');
      assert(v6b09.tags.some((t) => t.id === 'wei_anliwang' && t.surface === '魏王'), 'tj_v006_b09 魏王 must map to wei_anliwang');
      assert(!v6b09.tags.some((t) => t.id === 'tian_wen_mengchang'), 'tj_v006_b09 薛公 must NOT mislink to tian_wen_mengchang');
      assert(
        v6b09.html.includes('毛公、薛公') && v6b09.html.includes('得为魏王未也'),
        'tj_v006_b09 毛公、薛公 & 得为魏王未也 must remain plain text'
      );

      const v6b10 = renderBeatTags(beatById.get('tj_v006_b10'), personById);
      assert(v6b10.tags.some((t) => t.id === 'zheng_guo' && t.surface === '郑国'), 'tj_v006_b10 郑国 must map to zheng_guo');
      assert(v6b10.tags.some((t) => t.id === 'meng_ao' && t.surface === '蒙骜'), 'tj_v006_b10 蒙骜 must map to meng_ao');

      const v6b11 = renderBeatTags(beatById.get('tj_v006_b11'), personById);
      assert(v6b11.tags.some((t) => t.id === 'zhao_daoxiangwang' && t.surface === '悼襄王'), 'tj_v006_b11 悼襄王 must map to zhao_daoxiangwang');
      assert(v6b11.tags.some((t) => t.id === 'yue_cheng' && t.surface === '乐乘'), 'tj_v006_b11 乐乘 must map to yue_cheng');
      assert(v6b11.tags.some((t) => t.id === 'guo_kai' && t.surface === '郭开'), 'tj_v006_b11 郭开 must map to guo_kai');

      const v6b12 = renderBeatTags(beatById.get('tj_v006_b12'), personById);
      assert(v6b12.tags.some((t) => t.id === 'li_mu' && t.surface === '李牧'), 'tj_v006_b12 李牧 must map to li_mu');
      assert(
        v6b12.html.includes('赵王让之') && v6b12.html.includes('大纵畜牧'),
        'tj_v006_b12 赵王让之 & 大纵畜牧 must remain plain text'
      );

      const v6b16 = renderBeatTags(beatById.get('tj_v006_b16'), personById);
      assert(!v6b16.tags.some((t) => t.id === 'zhao_ji_taihou'), 'tj_v006_b16 夏太后 must NOT map to zhao_ji_taihou');
      assert(v6b16.html.includes('夏太后薨'), 'tj_v006_b16 夏太后薨 must remain plain text');

      const v6b18 = renderBeatTags(beatById.get('tj_v006_b18'), personById);
      assert(
        v6b18.tags.filter((t) => t.id === 'zhao_ji_taihou' && t.surface === '太后').length >= 6,
        'tj_v006_b18 太后 must map to zhao_ji_taihou'
      );
      assert(v6b18.tags.some((t) => t.id === 'lao_ai' && t.surface === '嫪毐'), 'tj_v006_b18 嫪毐 must map to lao_ai');
      assert(v6b18.tags.some((t) => t.id === 'lao_ai' && t.surface === '长信侯'), 'tj_v006_b18 长信侯 must map to lao_ai');
      assert(v6b18.tags.some((t) => t.id === 'mao_jiao' && t.surface === '茅焦'), 'tj_v006_b18 茅焦 must map to mao_jiao');
      assert(v6b18.tags.some((t) => t.id === 'yang_duanhe' && t.surface === '杨端和'), 'tj_v006_b18 杨端和 must map to yang_duanhe');
      assert(v6b18.tags.some((t) => t.id === 'li_yuan' && t.surface === '李园'), 'tj_v006_b18 李园 must map to li_yuan');
      assert(v6b18.tags.some((t) => t.id === 'chu_youwang' && t.surface === '幽王'), 'tj_v006_b18 幽王 must map to chu_youwang');

      const v6b19 = renderBeatTags(beatById.get('tj_v006_b19'), personById);
      assert(v6b19.tags.some((t) => t.id === 'li_si' && t.surface === '李斯'), 'tj_v006_b19 李斯 must map to li_si');
      assert(v6b19.tags.some((t) => t.id === 'lu_buwei' && t.surface === '文信侯'), 'tj_v006_b19 文信侯 must map to lu_buwei');

      const v6b22 = renderBeatTags(beatById.get('tj_v006_b22'), personById);
      assert(
        v6b22.tags.some((t) => t.id === 'li_mu' && t.surface === '武安君') &&
          v6b22.tags.some((t) => t.id === 'li_mu' && t.surface === '李牧'),
        'tj_v006_b22 武安君 & 李牧 must map to li_mu'
      );
      assert(!v6b22.tags.some((t) => t.id === 'bai_qi'), 'tj_v006_b22 武安君 must NOT map to bai_qi');
      assert(v6b22.tags.some((t) => t.id === 'huan_yi' && t.surface === '桓齮'), 'tj_v006_b22 桓齮 must map to huan_yi');

      const v6b23 = renderBeatTags(beatById.get('tj_v006_b23'), personById);
      assert(v6b23.tags.some((t) => t.id === 'han_fei' && t.surface === '韩非'), 'tj_v006_b23 韩非 must map to han_fei');
      assert(v6b23.tags.some((t) => t.id === 'li_si' && t.surface === '李斯'), 'tj_v006_b23 李斯 must map to li_si');
      assert(v6b23.html.includes('所养非所用'), 'tj_v006_b23 bare 非 must remain plain text');

      const v6b26 = renderBeatTags(beatById.get('tj_v006_b26'), personById);
      assert(v6b26.tags.some((t) => t.id === 'neishi_teng' && t.surface === '内史胜'), 'tj_v006_b26 内史胜 must map to neishi_teng');
      assert(v6b26.tags.some((t) => t.id === 'han_wang_an' && t.surface === '韩王安'), 'tj_v006_b26 韩王安 must map to han_wang_an');
      assert(v6b26.tags.some((t) => t.id === 'huayang_furen' && t.surface === '华阳太后'), 'tj_v006_b26 华阳太后 must map to huayang_furen');

      const v6b27 = renderBeatTags(beatById.get('tj_v006_b27'), personById);
      assert(v6b27.tags.some((t) => t.id === 'wang_jian' && t.surface === '王翦'), 'tj_v006_b27 王翦 must map to wang_jian');
      assert(v6b27.tags.some((t) => t.id === 'yang_duanhe' && t.surface === '端和'), 'tj_v006_b27 端和 must map to yang_duanhe');
      assert(v6b27.tags.some((t) => t.id === 'li_mu' && t.surface === '李牧'), 'tj_v006_b27 李牧 must map to li_mu');
      assert(v6b27.tags.some((t) => t.id === 'sima_shang' && t.surface === '司马尚'), 'tj_v006_b27 司马尚 must map to sima_shang');
      assert(v6b27.tags.some((t) => t.id === 'guo_kai' && t.surface === '郭开'), 'tj_v006_b27 郭开 must map to guo_kai');

      const v6b28 = renderBeatTags(beatById.get('tj_v006_b28'), personById);
      assert(v6b28.tags.some((t) => t.id === 'zhao_ji_taihou' && t.surface === '太后'), 'tj_v006_b28 太后薨 must map to zhao_ji_taihou');
      assert(
        v6b28.tags.some((t) => t.id === 'daiwang_jia' && t.surface === '公子嘉') &&
          v6b28.tags.some((t) => t.id === 'daiwang_jia' && t.surface === '代王'),
        'tj_v006_b28 公子嘉 & 代王 must map to daiwang_jia'
      );
      assert(
        v6b28.tags.filter((t) => t.id === 'qin_shihuang' && t.surface === '秦王').length >= 6,
        'tj_v006_b28 秦王 must map to qin_shihuang'
      );
      assert(v6b28.tags.some((t) => t.id === 'taizi_dan' && t.surface === '燕太子丹'), 'tj_v006_b28 燕太子丹 must map to taizi_dan');
      assert(v6b28.tags.some((t) => t.id === 'jing_ke' && t.surface === '荆轲'), 'tj_v006_b28 荆轲 must map to jing_ke');
      assert(v6b28.tags.some((t) => t.id === 'fan_wuji' && t.surface === '樊于期'), 'tj_v006_b28 樊于期 must map to fan_wuji');
      assert(v6b28.tags.some((t) => t.id === 'ju_wu' && t.surface === '鞠武'), 'tj_v006_b28 鞠武 must map to ju_wu');
      assert(v6b28.tags.some((t) => t.id === 'chu_wangfuchu' && t.surface === '负刍'), 'tj_v006_b28 负刍 must map to chu_wangfuchu');

      // Cross-volume activeVolumes isolation checks (Vols 3-5 must NOT mislink Vol 7 persons)
      const v3b11 = renderBeatTags(beatById.get('tj_v003_b11'), personById);
      assert(!v3b11.tags.some((t) => t.id === 'wu_guang'), 'tj_v003_b11 (-310) 吴广 must NOT mislink to Vol 7 wu_guang');
      const v3b15Iso = renderBeatTags(beatById.get('tj_v003_b15'), personById);
      assert(!v3b15Iso.tags.some((t) => t.id === 'wang_ben'), 'tj_v003_b15 (-306) 赵使王贲 must NOT mislink to Vol 7 wang_ben');
      const v3b19 = renderBeatTags(beatById.get('tj_v003_b19'), personById);
      assert(!v3b19.tags.some((t) => t.id === 'zi_ying'), 'tj_v003_b19 (-302) 韩太子婴 must NOT mislink to Vol 7 zi_ying');
      const v4b13 = renderBeatTags(beatById.get('tj_v004_b13'), personById);
      assert(!v4b13.tags.some((t) => t.id === 'meng_wu'), 'tj_v004_b13 (-285) 秦蒙武 must NOT mislink to Vol 7 meng_wu');
      const v4b19Iso = renderBeatTags(beatById.get('tj_v004_b19'), personById);
      assert(!v4b19Iso.tags.some((t) => t.id === 'zhou_wen'), 'tj_v004_b19 (-279) 周文王 must NOT mislink to Vol 7 zhou_wen');

      // Vol 7 beat-scoped homonym & entity disambiguation invariants
      const v7b01 = renderBeatTags(beatById.get('tj_v007_b01'), personById);
      assert(v7b01.tags.some((t) => t.id === 'taizi_dan' && t.surface === '太子'), 'tj_v007_b01 太子 must map to taizi_dan');
      assert(v7b01.tags.filter((t) => t.id === 'jing_ke').length === 6, 'tj_v007_b01 荆轲 must match 6x');

      const v7b02 = renderBeatTags(beatById.get('tj_v007_b02'), personById);
      assert(v7b02.tags.filter((t) => t.id === 'yan_wangxi' && t.surface === '燕王').length === 3, 'tj_v007_b02 燕王 must map 3x to yan_wangxi');
      assert(v7b02.tags.some((t) => t.id === 'taizi_dan' && t.surface === '丹'), 'tj_v007_b02 丹 must map to taizi_dan');
      assert(v7b02.tags.some((t) => t.id === 'wang_jian' && t.surface === '王将军'), 'tj_v007_b02 王将军 must map to wang_jian');
      assert(v7b02.tags.some((t) => t.id === 'li_xin' && t.surface === '李信'), 'tj_v007_b02 李信 must map to li_xin');

      const v7b03 = renderBeatTags(beatById.get('tj_v007_b03'), personById);
      assert(v7b03.tags.some((t) => t.id === 'wei_wangjia' && t.surface === '魏王假'), 'tj_v007_b03 魏王假 must map to wei_wangjia');
      assert(v7b03.tags.some((t) => t.id === 'li_xin' && t.surface === '信'), 'tj_v007_b03 信又攻鄢郢 must map to li_xin');
      assert(v7b03.html.includes('不信人'), 'tj_v007_b03 不信人 must remain plain text');

      const v7b06 = renderBeatTags(beatById.get('tj_v007_b06'), personById);
      assert(v7b06.tags.some((t) => t.id === 'qi_wangjian' && t.surface === '王建'), 'tj_v007_b06 王建 must map to qi_wangjian');
      assert(v7b06.tags.some((t) => t.id === 'hou_sheng' && t.surface === '后胜'), 'tj_v007_b06 后胜 must map to hou_sheng');

      const v7b07 = renderBeatTags(beatById.get('tj_v007_b07'), personById);
      assert(!v7b07.tags.some((t) => t.id === 'zhou_wen'), 'tj_v007_b07 周文武 must NOT mislink to zhou_wen');
      assert(!v7b07.tags.some((t) => t.id === 'qin_ershi'), 'tj_v007_b07 二世、三世 must NOT mislink to qin_ershi');
      assert(
        v7b07.html.includes('周文武所封') && v7b07.html.includes('二世、三世') && v7b07.html.includes('昔先王建万国'),
        'tj_v007_b07 周文武, 二世、三世, and 昔先王建万国 must stay plain text'
      );
      assert(v7b07.tags.some((t) => t.id === 'li_si' && t.surface === '廷尉斯'), 'tj_v007_b07 廷尉斯 must map to li_si');
      assert(v7b07.tags.filter((t) => t.id === 'qin_shihuang').length >= 5, 'tj_v007_b07 始皇/始皇帝 must map to qin_shihuang');
      assert(
        v7b07.html.includes('天下共苦') && !/data-place="共"[^>]*>共<\/button>苦/.test(v7b07.html),
        'tj_v007_b07 共苦 must remain plain text and NOT emit data-place="共"'
      );

      const v7b09 = renderBeatTags(beatById.get('tj_v007_b09'), personById);
      assert(v7b09.tags.filter((t) => t.id === 'xu_fu' && t.surface === '徐巿').length === 2, 'tj_v007_b09 徐巿 must map 2x to xu_fu');
      assert(v7b09.tags.some((t) => t.id === 'zhang_liang' && t.surface === '张良'), 'tj_v007_b09 张良 must map to zhang_liang');
      assert(v7b09.tags.some((t) => t.id === 'qi_xuanwang' && t.surface === '宣王'), 'tj_v007_b09 宣王 must map to qi_xuanwang');

      const v7b14 = renderBeatTags(beatById.get('tj_v007_b14'), personById);
      assert(!v7b14.tags.some((t) => t.id === 'xiang_yu'), 'tj_v007_b14 先王之籍/书籍 must NOT mislink to xiang_yu');
      assert(v7b14.html.includes('先王之籍') && v7b14.html.includes('书籍之主'), 'tj_v007_b14 先王之籍 & 书籍之主 must stay plain text');
      assert(
        v7b14.tags.some((t) => t.id === 'kong_fu' && t.surface === '孔鲋') &&
          v7b14.tags.some((t) => t.id === 'kong_fu' && t.surface === '子鱼'),
        'tj_v007_b14 孔鲋 & 子鱼 must map to kong_fu'
      );
      assert(v7b14.tags.some((t) => t.id === 'chen_yu' && t.surface === '陈余'), 'tj_v007_b14 陈余 must map to chen_yu');

      const v7b15 = renderBeatTags(beatById.get('tj_v007_b15'), personById);
      assert(!v7b15.tags.some((t) => t.id === 'hou_ying'), 'tj_v007_b15 侯生 must NOT mislink to Vol 5 hou_ying');
      assert(v7b15.html.includes('侯生'), 'tj_v007_b15 侯生 must remain plain text');
      assert(v7b15.tags.filter((t) => t.id === 'li_si' && t.surface === '丞相').length === 3, 'tj_v007_b15 丞相 must map 3x to li_si');
      assert(v7b15.tags.some((t) => t.id === 'fu_su' && t.surface === '扶苏'), 'tj_v007_b15 扶苏 must map to fu_su');

      const v7b17 = renderBeatTags(beatById.get('tj_v007_b17'), personById);
      assert(
        v7b17.tags.some((t) => t.id === 'li_si' && t.surface === '左丞相斯') &&
          v7b17.tags.filter((t) => t.id === 'li_si' && t.surface === '丞相斯').length === 3,
        'tj_v007_b17 左丞相斯 & 丞相斯 must map to li_si'
      );
      assert(
        v7b17.tags.some((t) => t.id === 'feng_quji' && t.surface === '去疾') &&
          /右丞相<button[^>]*data-person-id="feng_quji"/.test(v7b17.html) &&
          v7b17.html.includes('斯亦足称也') &&
          v7b17.html.includes('功高'),
        'tj_v007_b17 右丞相去疾 must link 去疾 to feng_quji (not li_si), and 斯亦足称也 & 功高 must stay plain text'
      );
      assert(v7b17.tags.filter((t) => t.id === 'qin_ershi' && t.surface === '二世').length === 3, 'tj_v007_b17 二世 must map 3x to qin_ershi');
      assert(v7b17.tags.some((t) => t.id === 'meng_tian' && t.surface === '内史恬'), 'tj_v007_b17 内史恬 must map to meng_tian');
      assert(v7b17.tags.some((t) => t.id === 'zi_ying' && t.surface === '子婴'), 'tj_v007_b17 子婴 must map to zi_ying');
      assert(!v7b17.tags.some((t) => t.id === 'taizi_dan'), 'tj_v007_b17 丹阳 must NOT mislink to taizi_dan');

      const v7b18 = renderBeatTags(beatById.get('tj_v007_b18'), personById);
      assert(v7b18.tags.filter((t) => t.id === 'qin_ershi' && t.surface === '二世').length === 11, 'tj_v007_b18 二世 must map 11x to qin_ershi');
      assert(v7b18.tags.filter((t) => t.id === 'chen_sheng' && t.surface === '陈王').length === 15, 'tj_v007_b18 陈王 must map 15x to chen_sheng');
      assert(v7b18.tags.filter((t) => t.id === 'wu_chen' && t.surface === '武信君').length === 9, 'tj_v007_b18 武信君 must map 9x to wu_chen');
      assert(v7b18.tags.filter((t) => t.id === 'wu_chen' && t.surface === '赵王').length === 9, 'tj_v007_b18 赵王 must map 9x to wu_chen');
      assert(v7b18.tags.filter((t) => t.id === 'zhou_wen' && t.surface === '周文').length === 3, 'tj_v007_b18 周文 must map 3x to zhou_wen');
      assert(v7b18.tags.filter((t) => t.id === 'xiang_yu' && t.surface === '籍').length === 15, 'tj_v007_b18 籍 must map 15x to xiang_yu');
      assert(v7b18.tags.filter((t) => t.id === 'zhou_fu' && t.surface === '周巿').length === 6, 'tj_v007_b18 周巿 must map 6x to zhou_fu');
      assert(v7b18.tags.some((t) => t.id === 'liu_bang' && t.surface === '沛公'), 'tj_v007_b18 沛公 must map to liu_bang');
      assert(v7b18.tags.some((t) => t.id === 'xiao_he' && t.surface === '萧何'), 'tj_v007_b18 萧何 must map to xiao_he');
      assert(v7b18.tags.some((t) => t.id === 'zhang_han' && t.surface === '章邯'), 'tj_v007_b18 章邯 must map to zhang_han');
      assert(v7b18.tags.some((t) => t.id === 'tian_dan_qi_rebel' && t.surface === '田儋'), 'tj_v007_b18 田儋 must map to tian_dan_qi_rebel');
      assert(v7b18.html.includes('高枕') && v7b18.html.includes('公子高'), 'tj_v007_b18 高枕 & 公子高 must remain plain text');
      assert(
        v7b18.html.includes('为陈利害') && !/为<button[^>]*data-place="陈"[^>]*>陈<\/button>利害/.test(v7b18.html),
        'tj_v007_b18 为陈利害 must remain plain text and NOT emit data-place="陈"'
      );
      assert(v7b18.tags.some((t) => t.id === 'fan_kuai' && t.surface === '樊哙'), 'tj_v007_b18 樊哙 must map to fan_kuai');
      assert(
        v7b18.tags.some((t) => t.id === 'cao_can' && t.surface === '曹参') &&
          v7b18.tags.filter((t) => t.id === 'cao_can' && t.surface === '曹').length >= 3,
        'tj_v007_b18 曹参 & 曹 must map to cao_can'
      );

      // Vol 8 beat-scoped homonym & entity disambiguation invariants (all 10 same-year multi-beats)
      const v8b01 = renderBeatTags(beatById.get('tj_v008_b01'), personById);
      assert(v8b01.tags.some((t) => t.id === 'zhou_wen' && t.surface === '周章'), 'tj_v008_b01 周章 must map to zhou_wen');
      assert(v8b01.tags.some((t) => t.id === 'wu_guang' && t.surface === '吴叔'), 'tj_v008_b01 吴叔 must map to wu_guang');
      assert(v8b01.tags.some((t) => t.id === 'li_liang' && t.surface === '李良'), 'tj_v008_b01 李良 must map to li_liang');
      assert(v8b01.tags.some((t) => t.id === 'wu_chen' && t.surface === '赵王'), 'tj_v008_b01 赵王 must map to wu_chen');
      assert(v8b01.tags.some((t) => t.id === 'chen_yu' && t.surface === '陈余'), 'tj_v008_b01 陈余 (OCR-fixed) must map to chen_yu');

      const v8b02 = renderBeatTags(beatById.get('tj_v008_b02'), personById);
      assert(v8b02.tags.some((t) => t.id === 'zhuang_jia' && t.surface === '庄贾'), 'tj_v008_b02 庄贾 must map to zhuang_jia');
      assert(v8b02.tags.some((t) => t.id === 'lv_chen' && t.surface === '吕臣'), 'tj_v008_b02 吕臣 must map to lv_chen');
      assert(v8b02.tags.some((t) => t.id === 'zhao_xie' && t.surface === '赵歇'), 'tj_v008_b02 赵歇 must map to zhao_xie');
      assert(v8b02.tags.some((t) => t.id === 'yong_chi' && t.surface === '雍齿'), 'tj_v008_b02 雍齿 must map to yong_chi');

      const v8b03 = renderBeatTags(beatById.get('tj_v008_b03'), personById);
      assert(v8b03.tags.some((t) => t.id === 'chu_huaiwang_xin' && t.surface === '楚怀王'), 'tj_v008_b03 楚怀王 must map to chu_huaiwang_xin');
      assert(!v8b03.tags.some((t) => t.id === 'chu_huaiwang'), 'tj_v008_b03 must NOT mislink Warring States chu_huaiwang');
      assert(v8b03.html.includes('自怀王入秦不反') && v8b03.html.includes('梁地'), 'tj_v008_b03 自怀王入秦不反 & 梁地 must remain plain text');
      assert(v8b03.tags.some((t) => t.id === 'xiang_liang' && t.surface === '武信君'), 'tj_v008_b03 武信君 must map to xiang_liang');
      assert(v8b03.tags.some((t) => t.id === 'fan_zeng' && t.surface === '范增'), 'tj_v008_b03 范增 must map to fan_zeng');
      assert(v8b03.tags.some((t) => t.id === 'ying_bu' && t.surface === '黥布'), 'tj_v008_b03 黥布 must map to ying_bu');

      const v8b04 = renderBeatTags(beatById.get('tj_v008_b04'), personById);
      assert(v8b04.tags.some((t) => t.id === 'xiang_liang' && t.surface === '武信君'), 'tj_v008_b04 武信君 must map to xiang_liang');
      assert(v8b04.tags.some((t) => t.id === 'tian_rong' && t.surface === '田荣'), 'tj_v008_b04 田荣 must map to tian_rong');
      assert(v8b04.tags.some((t) => t.id === 'feng_quji' && t.surface === '冯去疾'), 'tj_v008_b04 冯去疾 must map to feng_quji');
      assert(v8b04.tags.filter((t) => t.id === 'li_si' && t.surface === '丞相').length >= 1, 'tj_v008_b04 丞相 must map to li_si');
      assert(v8b04.html.includes('右丞相') && v8b04.html.includes('齐王假'), 'tj_v008_b04 右丞相 & 齐王假 must remain intact');

      const v8b05 = renderBeatTags(beatById.get('tj_v008_b05'), personById);
      assert(v8b05.tags.some((t) => t.id === 'li_you' && t.surface === '李由'), 'tj_v008_b05 李由 must map to li_you');
      assert(v8b05.tags.some((t) => t.id === 'song_yi' && t.surface === '宋义'), 'tj_v008_b05 宋义 must map to song_yi');
      assert(v8b05.tags.some((t) => t.id === 'wang_li' && t.surface === '王离'), 'tj_v008_b05 王离 must map to wang_li');
      assert(v8b05.tags.some((t) => t.id === 'wei_bao' && t.surface === '魏豹'), 'tj_v008_b05 魏豹 must map to wei_bao');

      const v8b06 = renderBeatTags(beatById.get('tj_v008_b06'), personById);
      assert(v8b06.tags.some((t) => t.id === 'xiang_yu' && t.surface === '籍'), 'tj_v008_b06 籍 must map to xiang_yu');
      assert(v8b06.tags.some((t) => t.id === 'song_yi' && t.surface === '宋义'), 'tj_v008_b06 宋义 must map to song_yi');
      assert(v8b06.tags.some((t) => t.id === 'qi_wangjian' && t.surface === '齐王建'), 'tj_v008_b06 齐王建 must map to qi_wangjian');

      const v8b07 = renderBeatTags(beatById.get('tj_v008_b07'), personById);
      assert(v8b07.tags.some((t) => t.id === 'song_yi' && t.surface === '卿子冠军'), 'tj_v008_b07 卿子冠军 must map to song_yi');
      assert(v8b07.tags.some((t) => t.id === 'ying_bu' && t.surface === '当阳君'), 'tj_v008_b07 当阳君 must map to ying_bu');
      assert(v8b07.tags.some((t) => t.id === 'peng_yue' && t.surface === '彭越'), 'tj_v008_b07 彭越 must map to peng_yue');
      assert(v8b07.tags.filter((t) => t.id === 'li_yiji' && t.surface === '郦生').length === 15, 'tj_v008_b07 郦生 must map 15x to li_yiji');

      const v8b08 = renderBeatTags(beatById.get('tj_v008_b08'), personById);
      assert(!v8b08.tags.some((t) => t.id === 'wang_ling_qin'), 'tj_v008_b08 襄侯王陵 must NOT mislink to Warring States wang_ling_qin');
      assert(v8b08.tags.some((t) => t.id === 'wu_rui' && t.surface === '番君'), 'tj_v008_b08 番君 must map to wu_rui');

      const v8b09 = renderBeatTags(beatById.get('tj_v008_b09'), personById);
      assert(v8b09.tags.some((t) => t.id === 'sima_xin' && t.surface === '长史欣'), 'tj_v008_b09 长史欣 must map to sima_xin');
      assert(v8b09.tags.some((t) => t.id === 'bai_qi' && t.surface === '白起'), 'tj_v008_b09 白起 citation must map to bai_qi');

      const v8b10 = renderBeatTags(beatById.get('tj_v008_b10'), personById);
      assert(!v8b10.tags.some((t) => t.id === 'gongzi_cheng_zhao'), 'tj_v008_b10 郎中令赵成 must NOT mislink to Warring States gongzi_cheng_zhao');
      assert(v8b10.html.includes('不乐') && v8b10.html.includes('乐母'), 'tj_v008_b10 不乐 & 乐母 must remain plain text');
      assert(v8b10.tags.some((t) => t.id === 'yan_le' && t.surface === '阎乐'), 'tj_v008_b10 阎乐 must map to yan_le');
      assert(v8b10.tags.some((t) => t.id === 'lu_jia' && t.surface === '陆贾'), 'tj_v008_b10 陆贾 must map to lu_jia');
      assert(v8b10.tags.filter((t) => t.id === 'zi_ying' && t.surface === '子婴').length === 8, 'tj_v008_b10 子婴 must map 8x to zi_ying');

      // Vol 9 beat-scoped homonym & entity disambiguation invariants (all 10 Chu-Han beats)
      const v9b01 = renderBeatTags(beatById.get('tj_v009_b01'), personById);
      assert(v9b01.tags.some((t) => t.id === 'jia_yi' && t.surface === '贾谊'), 'tj_v009_b01 贾谊 must map to jia_yi');
      assert(v9b01.tags.some((t) => t.id === 'xiao_he' && t.surface === '萧何'), 'tj_v009_b01 萧何 must map to xiao_he');
      assert(v9b01.html.includes('不为秦王'), 'tj_v009_b01 不为秦王 must stay plain text');

      const v9b02 = renderBeatTags(beatById.get('tj_v009_b02'), personById);
      assert(v9b02.tags.some((t) => t.id === 'xiang_bo' && t.surface === '项伯'), 'tj_v009_b02 项伯 must map to xiang_bo');
      assert(v9b02.tags.some((t) => t.id === 'xiang_zhuang' && t.surface === '项庄'), 'tj_v009_b02 项庄 must map to xiang_zhuang');
      assert(v9b02.tags.some((t) => t.id === 'fan_kuai' && t.surface === '樊哙'), 'tj_v009_b02 樊哙 must map to fan_kuai');
      assert(v9b02.tags.some((t) => t.id === 'cao_wushang' && t.surface === '曹无伤'), 'tj_v009_b02 曹无伤 must map to cao_wushang');
      assert(v9b02.html.includes('籍吏民'), 'tj_v009_b02 籍吏民 must not mislink to xiang_yu');

      const v9b03 = renderBeatTags(beatById.get('tj_v009_b03'), personById);
      assert(v9b03.tags.some((t) => t.id === 'han_sheng' && t.surface === '韩生'), 'tj_v009_b03 韩生 must map to han_sheng');
      assert(v9b03.tags.some((t) => t.id === 'xiang_yu' && t.surface === '西楚霸王'), 'tj_v009_b03 西楚霸王 must map to xiang_yu');
      assert(v9b03.html.includes('沐猴而冠耳'), 'tj_v009_b03 沐猴而冠耳 must not mislink to zhang_er');

      const v9b04 = renderBeatTags(beatById.get('tj_v009_b04'), personById);
      assert(!v9b04.tags.some((t) => t.id === 'wei_ran'), 'tj_v009_b04 废以为穰侯 must NOT mislink to Warring States wei_ran');
      assert(v9b04.tags.some((t) => t.id === 'han_cheng' && t.surface === '穰侯'), 'tj_v009_b04 穰侯 must map to han_cheng');
      assert(v9b04.tags.filter((t) => t.id === 'han_xin').length >= 30, 'tj_v009_b04 韩信/信 must map >=30x to han_xin');
      assert(!v9b04.tags.some((t) => t.id === 'han_wang_xin'), 'tj_v009_b04 must NOT tag han_wang_xin');

      const v9b05 = renderBeatTags(beatById.get('tj_v009_b05'), personById);
      assert(!v9b05.tags.some((t) => t.id === 'wang_ling_qin'), 'tj_v009_b05 王陵 must NOT mislink to Warring States wang_ling_qin');
      assert(v9b05.tags.some((t) => t.id === 'wang_ling_han' && t.surface === '王陵'), 'tj_v009_b05 王陵 must map to wang_ling_han');
      assert(v9b05.html.includes('陵母'), 'tj_v009_b05 陵母 must stay unsplit plain text');
      assert(v9b05.tags.some((t) => t.id === 'zang_tu' && t.surface === '臧荼'), 'tj_v009_b05 臧荼 must map to zang_tu');

      const v9b06 = renderBeatTags(beatById.get('tj_v009_b06'), personById);
      assert(!v9b06.tags.some((t) => t.id === 'han_xin'), 'tj_v009_b06 韩襄王孙信 must NOT mislink to han_xin');
      assert(v9b06.tags.filter((t) => t.id === 'han_wang_xin').length >= 3, 'tj_v009_b06 信/韩王 must map to han_wang_xin');
      assert(v9b06.tags.some((t) => t.id === 'zhang_liang' && t.surface === '成信侯'), 'tj_v009_b06 成信侯 must map to zhang_liang');

      const v9b07 = renderBeatTags(beatById.get('tj_v009_b07'), personById);
      assert(v9b07.tags.some((t) => t.id === 'chen_ping' && t.surface === '陈平'), 'tj_v009_b07 陈平 must map to chen_ping');
      assert(v9b07.tags.some((t) => t.id === 'dong_gong' && t.surface === '三老董公'), 'tj_v009_b07 三老董公 must map to dong_gong');
      assert(v9b07.html.includes('弟平'), 'tj_v009_b07 雍王弟平 must stay unsplit from chen_ping');

      const v9b08 = renderBeatTags(beatById.get('tj_v009_b08'), personById);
      assert(v9b08.tags.some((t) => t.id === 'xiahou_ying' && t.surface === '滕公'), 'tj_v009_b08 滕公 must map to xiahou_ying');
      assert(v9b08.tags.some((t) => t.id === 'liu_ying_hui' && t.surface === '孝惠'), 'tj_v009_b08 孝惠 must map to liu_ying_hui');
      assert(v9b08.tags.some((t) => t.id === 'lv_zhi' && t.surface === '吕后'), 'tj_v009_b08 吕后 must map to lv_zhi');
      assert(v9b08.tags.some((t) => t.id === 'sui_he' && t.surface === '随何'), 'tj_v009_b08 随何 must map to sui_he');

      const v9b09 = renderBeatTags(beatById.get('tj_v009_b09'), personById);
      assert(v9b09.tags.some((t) => t.id === 'guan_ying' && t.surface === '灌婴'), 'tj_v009_b09 灌婴 must map to guan_ying');
      assert(v9b09.tags.some((t) => t.id === 'zhou_bo' && t.surface === '周勃'), 'tj_v009_b09 周勃 must map to zhou_bo');
      assert(v9b09.tags.some((t) => t.id === 'wei_wuzhi' && t.surface === '魏无知'), 'tj_v009_b09 魏无知 must map to wei_wuzhi');
      assert(v9b09.html.includes('不信臣'), 'tj_v009_b09 不信臣 must remain plain text');

      const v9b10 = renderBeatTags(beatById.get('tj_v009_b10'), personById);
      assert(v9b10.tags.filter((t) => t.id === 'han_xin').length >= 10, 'tj_v009_b10 韩信/信 must map >=10x to han_xin');
      assert(v9b10.tags.some((t) => t.id === 'xia_yue' && t.surface === '夏说'), 'tj_v009_b10 夏说 must map to xia_yue');

      // Vol 10 beat-scoped homonym & entity disambiguation invariants (all 10 Chu-Han beats)
      const v10b01 = renderBeatTags(beatById.get('tj_v010_b01'), personById);
      assert.strictEqual(v10b01.tags.filter((t) => t.id === 'han_xin' && t.surface === '韩信').length, 7, 'tj_v010_b01 韩信 must map 7x to han_xin');
      assert.strictEqual(v10b01.tags.filter((t) => t.id === 'han_xin' && t.surface === '信').length, 15, 'tj_v010_b01 信 must map 15x to han_xin');
      assert.strictEqual(v10b01.tags.filter((t) => t.id === 'li_zuoche' && t.surface === '李左车').length, 1, 'tj_v010_b01 李左车 must map 1x to li_zuoche');
      assert.strictEqual(v10b01.tags.filter((t) => t.id === 'li_zuoche' && t.surface === '广武君').length, 6, 'tj_v010_b01 广武君 must map 6x to li_zuoche');
      assert.strictEqual(v10b01.tags.filter((t) => t.id === 'chen_yu' && t.surface === '陈余').length, 1, 'tj_v010_b01 陈余 must map 1x to chen_yu');
      assert.strictEqual(v10b01.tags.filter((t) => t.id === 'chen_yu' && t.surface === '成安君').length, 6, 'tj_v010_b01 成安君 must map 6x to chen_yu');
      assert.strictEqual(v10b01.tags.filter((t) => t.id === 'zhao_xie' && t.surface === '赵王').length, 2, 'tj_v010_b01 赵王 must map 2x to zhao_xie');
      assert.strictEqual(v10b01.tags.filter((t) => t.id === 'zhao_xie' && t.surface === '赵王歇').length, 1, 'tj_v010_b01 赵王歇 must map 1x to zhao_xie');
      assert(!v10b01.tags.some((t) => ['tian_wen_mengchang', 'han_wang_xin', 'ji_xin'].includes(t.id)), 'tj_v010_b01 must not mislink Mengchang/HanWangXin/JiXin');
      assert(
        v10b01.html.includes('诸将皆莫信') &&
          v10b01.html.includes('顾诸君不察耳') &&
          v10b01.html.includes('得侍耳') &&
          v10b01.html.includes('倾耳以待命者'),
        'tj_v010_b01 莫信 / 不察耳 / 得侍耳 / 倾耳 must remain plain text'
      );

      const v10b02 = renderBeatTags(beatById.get('tj_v010_b02'), personById);
      assert.strictEqual(v10b02.tags.filter((t) => t.id === 'sui_he' && t.surface === '随何').length, 5, 'tj_v010_b02 随何 must map 5x to sui_he');
      assert.strictEqual(v10b02.tags.filter((t) => t.id === 'sui_he' && t.surface === '何').length, 5, 'tj_v010_b02 何 must map 5x to sui_he');
      assert.strictEqual(v10b02.tags.filter((t) => t.id === 'ying_bu' && t.surface === '九江王').length, 5, 'tj_v010_b02 九江王 must map 5x to ying_bu');
      assert.strictEqual(v10b02.tags.filter((t) => t.id === 'ying_bu' && t.surface === '布').length, 10, 'tj_v010_b02 布 must map 10x to ying_bu');
      assert(!v10b02.tags.some((t) => t.id === 'xiao_he'), 'tj_v010_b02 must NOT mislink xiao_he');
      assert(v10b02.html.includes('何亲也') && v10b02.html.includes('何以得发兵'), 'tj_v010_b02 何亲 / 何以 must remain plain text');

      const v10b03 = renderBeatTags(beatById.get('tj_v010_b03'), personById);
      assert.strictEqual(v10b03.tags.filter((t) => t.id === 'xun_yue' && t.surface === '荀悦').length, 1, 'tj_v010_b03 荀悦 must map 1x to xun_yue');
      assert.strictEqual(v10b03.tags.filter((t) => t.id === 'bian_zhuangzi' && t.surface === '卞庄').length, 1, 'tj_v010_b03 卞庄 must map 1x to bian_zhuangzi');
      assert.strictEqual(v10b03.tags.filter((t) => t.id === 'zhang_liang' && t.surface === '张良').length, 1, 'tj_v010_b03 张良 must map 1x to zhang_liang');
      assert.strictEqual(v10b03.tags.filter((t) => t.id === 'zhang_liang' && t.surface === '良').length, 2, 'tj_v010_b03 良 must map 2x to zhang_liang');
      assert.strictEqual(v10b03.tags.filter((t) => t.id === 'chen_sheng' && t.surface === '陈涉').length, 4, 'tj_v010_b03 陈涉 must map 4x to chen_sheng');
      assert(!v10b03.tags.some((t) => t.id === 'qin_wuwang' || t.id === 'zi_zhi'), 'tj_v010_b03 must NOT mislink qin_wuwang or zi_zhi');
      assert(
        v10b03.html.includes('武王伐纣') && v10b03.html.includes('释箕子之囚') && v10b03.html.includes('何如'),
        'tj_v010_b03 武王伐纣 / 释箕子之囚 / 何如 must remain plain text'
      );

      const v10b04 = renderBeatTags(beatById.get('tj_v010_b04'), personById);
      assert.strictEqual(v10b04.tags.filter((t) => t.id === 'han_wang_xin' && t.surface === '韩王信').length, 1, 'tj_v010_b04 韩王信 must map 1x to han_wang_xin');
      assert.strictEqual(v10b04.tags.filter((t) => t.id === 'han_xin' && t.surface === '韩信').length, 1, 'tj_v010_b04 韩信 must map 1x to han_xin');
      assert.strictEqual(v10b04.tags.filter((t) => t.id === 'han_xin' && t.surface === '信').length, 0, 'tj_v010_b04 bare 信 must NOT map to han_xin');
      assert.strictEqual(v10b04.tags.filter((t) => t.id === 'han_wang_xin' && t.surface === '信').length, 0, 'tj_v010_b04 bare 信 must NOT map to han_wang_xin');
      assert.strictEqual(v10b04.tags.filter((t) => t.id === 'ji_xin' && t.surface === '纪信').length, 3, 'tj_v010_b04 纪信 must map 3x to ji_xin');
      assert.strictEqual(v10b04.tags.filter((t) => t.id === 'ji_xin' && t.surface === '信').length, 1, 'tj_v010_b04 bare 信 (羽烧杀信) must map 1x to ji_xin');
      assert(
        /data-person-id="xiang_yu"\s+data-surface="羽"[^>]*>羽<\/button>烧杀<button[^>]*data-person-id="ji_xin"\s+data-surface="信"[^>]*>信<\/button>/.test(
          v10b04.html
        ),
        'tj_v010_b04 羽烧杀信 must link bare 信 specifically to ji_xin'
      );
      assert.strictEqual(v10b04.tags.filter((t) => t.id === 'zhongli_mo' && t.surface === '钟离昩').length, 3, 'tj_v010_b04 钟离昩 must map 3x to zhongli_mo');
      assert.strictEqual(v10b04.tags.filter((t) => t.id === 'fan_zeng' && t.surface === '亚父').length, 6, 'tj_v010_b04 亚父 must map 6x to fan_zeng');
      assert(
        v10b04.html.includes('意忌信谗') && v10b04.html.includes('不信，不肯听') && v10b04.html.includes('果意不信'),
        'tj_v010_b04 信谗 / 不信 must remain plain text'
      );

      const v10b05 = renderBeatTags(beatById.get('tj_v010_b05'), personById);
      assert.strictEqual(v10b05.tags.filter((t) => t.id === 'xue_gong_chu' && t.surface === '薛公').length, 2, 'tj_v010_b05 薛公 must map 2x to xue_gong_chu');
      assert(!v10b05.tags.some((t) => t.id === 'tian_wen_mengchang' || t.id === 'tian_ying'), 'tj_v010_b05 薛公 must NOT mislink to tian_wen_mengchang or tian_ying');
      assert.strictEqual(v10b05.tags.filter((t) => t.id === 'zhou_ke' && t.surface === '周苛').length, 3, 'tj_v010_b05 周苛 must map 3x to zhou_ke');
      assert.strictEqual(v10b05.tags.filter((t) => t.id === 'zhou_ke' && t.surface === '苛').length, 1, 'tj_v010_b05 苛 must map 1x to zhou_ke');
      assert.strictEqual(v10b05.tags.filter((t) => t.id === 'cong_gong' && t.surface === '枞公').length, 1, 'tj_v010_b05 枞公 must map 1x to cong_gong');
      assert.strictEqual(v10b05.tags.filter((t) => t.id === 'gong_ao' && t.surface === '临江王敖').length, 1, 'tj_v010_b05 临江王敖 must map 1x to gong_ao');
      assert.strictEqual(v10b05.tags.filter((t) => t.id === 'gong_wei' && t.surface === '子尉').length, 1, 'tj_v010_b05 子尉 must map 1x to gong_wei');

      const v10b06 = renderBeatTags(beatById.get('tj_v010_b06'), personById);
      assert.strictEqual(v10b06.tags.filter((t) => t.id === 'peng_yue' && t.surface === '彭越').length, 3, 'tj_v010_b06 彭越 must map 3x to peng_yue');
      assert.strictEqual(v10b06.tags.filter((t) => t.id === 'liu_jia' && t.surface === '刘贾').length, 2, 'tj_v010_b06 刘贾 must map 2x to liu_jia');
      assert.strictEqual(v10b06.tags.filter((t) => t.id === 'liu_jia' && t.surface === '贾').length, 1, 'tj_v010_b06 贾 must map 1x to liu_jia');
      assert.strictEqual(v10b06.tags.filter((t) => t.id === 'lu_wan' && t.surface === '卢绾').length, 1, 'tj_v010_b06 卢绾 must map 1x to lu_wan');
      assert.strictEqual(v10b06.tags.filter((t) => t.id === 'zheng_zhong' && t.surface === '郑忠').length, 1, 'tj_v010_b06 郑忠 must map 1x to zheng_zhong');
      assert.strictEqual(v10b06.tags.filter((t) => t.id === 'li_yiji' && t.surface === '郦生').length, 6, 'tj_v010_b06 郦生 must map 6x to li_yiji');
      assert.strictEqual(v10b06.tags.filter((t) => t.id === 'tian_guang' && t.surface === '齐王').length, 2, 'tj_v010_b06 齐王 must map 2x to tian_guang');
      assert.strictEqual(v10b06.tags.filter((t) => t.id === 'kuai_tong' && t.surface === '蒯彻').length, 1, 'tj_v010_b06 蒯彻 must map 1x to kuai_tong');
      assert(!v10b06.tags.some((t) => ['gong_ao', 'qi_minwang', 'qi_wangjian', 'tian_dan_qi_rebel'].includes(t.id)), 'tj_v010_b06 must not mislink Ao/earlier Qi kings');
      assert(v10b06.html.includes('何所归') && v10b06.html.includes('何以言之'), 'tj_v010_b06 何所归 / 何以言之 must remain plain text');

      const v10b07 = renderBeatTags(beatById.get('tj_v010_b07'), personById);
      assert.strictEqual(v10b07.tags.filter((t) => t.id === 'tian_guang_qi' && t.surface === '田光').length, 1, 'tj_v010_b07 田光 must map 1x to tian_guang_qi');
      assert.strictEqual(v10b07.tags.filter((t) => t.id === 'cao_jiu' && t.surface === '咎').length, 3, 'tj_v010_b07 咎 must map 3x to cao_jiu');
      assert.strictEqual(v10b07.tags.filter((t) => t.id === 'tian_ji_qi' && t.surface === '田既').length, 1, 'tj_v010_b07 田既 must map 1x to tian_ji_qi');
      assert.strictEqual(v10b07.tags.filter((t) => t.id === 'zhongli_mo' && t.surface === '钟离昩').length, 1, 'tj_v010_b07 钟离昩 must map 1x to zhongli_mo');
      assert.strictEqual(v10b07.tags.filter((t) => t.id === 'qin_shihuang' && t.surface === '始皇帝').length, 1, 'tj_v010_b07 始皇帝 must map 1x to qin_shihuang');
      assert(!v10b07.tags.some((t) => ['chu_huaiwang', 'han_wang_xin', 'gong_ao', 'tian_ji'].includes(t.id)), 'tj_v010_b07 must not mislink Warring States Huaiwang/TianJi/Ao');
      assert(v10b07.html.includes('主约不信') && v10b07.html.includes('楼烦'), 'tj_v010_b07 主约不信 / 楼烦 must remain plain text');

      const v10b08 = renderBeatTags(beatById.get('tj_v010_b08'), personById);
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'long_ju' && t.surface === '龙且').length, 7, 'tj_v010_b08 龙且 must map 7x to long_ju');
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'tian_guang' && t.surface === '齐王广').length, 2, 'tj_v010_b08 齐王广 must map 2x to tian_guang');
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'tian_guang' && t.surface === '齐王').length, 4, 'tj_v010_b08 齐王 must map 4x to tian_guang');
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'guan_ying' && t.surface === '灌婴').length, 1, 'tj_v010_b08 灌婴 must map 1x to guan_ying');
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'guan_ying' && t.surface === '婴').length, 3, 'tj_v010_b08 婴 must map 3x to guan_ying');
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'tian_guang_qi' && t.surface === '田光').length, 1, 'tj_v010_b08 田光 must map 1x to tian_guang_qi');
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'tian_xi' && t.surface === '田吸').length, 1, 'tj_v010_b08 田吸 must map 1x to tian_xi');
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'zhang_er' && t.surface === '赵王').length, 1, 'tj_v010_b08 立张耳为赵王 must map 赵王 to zhang_er');
      assert(!v10b08.tags.some((t) => t.id === 'zhao_xie'), 'tj_v010_b08 must NOT mislink 赵王 to zhao_xie');
      assert.strictEqual(v10b08.tags.filter((t) => t.id === 'sima_xin' && t.surface === '塞王欣').length, 1, 'tj_v010_b08 塞王欣 must map 1x to sima_xin');
      assert(v10b08.html.includes('自立为齐王') && v10b08.html.includes('使其信臣招所亡城'), 'tj_v010_b08 为齐王 / 信臣 must remain plain text');

      const v10b09 = renderBeatTags(beatById.get('tj_v010_b09'), personById);
      assert.strictEqual(v10b09.tags.filter((t) => t.id === 'han_xin' && t.surface === '齐王信').length, 1, 'tj_v010_b09 齐王信 must map 1x to han_xin');
      assert.strictEqual(v10b09.tags.filter((t) => t.id === 'han_xin' && t.surface === '齐王').length, 1, 'tj_v010_b09 齐王 must map 1x to han_xin');
      assert.strictEqual(v10b09.tags.filter((t) => t.id === 'han_xin' && t.surface === '信').length, 4, 'tj_v010_b09 信 must map 4x to han_xin');
      assert.strictEqual(v10b09.tags.filter((t) => t.id === 'wu_she' && t.surface === '武涉').length, 2, 'tj_v010_b09 武涉 must map 2x to wu_she');
      assert.strictEqual(v10b09.tags.filter((t) => t.id === 'kuai_tong' && t.surface === '蒯彻').length, 4, 'tj_v010_b09 蒯彻 must map 4x to kuai_tong');
      assert.strictEqual(v10b09.tags.filter((t) => t.id === 'kuai_tong' && t.surface === '蒯生').length, 1, 'tj_v010_b09 蒯生 must map 1x to kuai_tong');
      assert(!v10b09.tags.some((t) => ['tian_guang', 'cao_jiu', 'ying_bu', 'wu_guang'].includes(t.id)), 'tj_v010_b09 must not mislink TianGuang/CaoJiu/YingBu/WuGuang');
      assert(
        v10b09.html.includes('不可亲信如此') &&
          v10b09.html.includes('欲行忠信') &&
          v10b09.html.includes('楚人不信') &&
          v10b09.html.includes('反受其咎'),
        'tj_v010_b09 亲信 / 忠信 / 不信 / 反受其咎 must remain plain text'
      );

      const v10b10 = renderBeatTags(beatById.get('tj_v010_b10'), personById);
      assert.strictEqual(v10b10.tags.filter((t) => t.id === 'ying_bu' && t.surface === '淮南王').length, 1, 'tj_v010_b10 淮南王 must map 1x to ying_bu');
      assert.strictEqual(v10b10.tags.filter((t) => t.id === 'zhou_chang' && t.surface === '周昌').length, 1, 'tj_v010_b10 周昌 must map 1x to zhou_chang');
      assert.strictEqual(v10b10.tags.filter((t) => t.id === 'zhou_chang' && t.surface === '昌').length, 1, 'tj_v010_b10 昌 must map 1x to zhou_chang');
      assert.strictEqual(v10b10.tags.filter((t) => t.id === 'zhou_ke' && t.surface === '苛').length, 1, 'tj_v010_b10 苛 must map 1x to zhou_ke');
      assert.strictEqual(v10b10.tags.filter((t) => t.id === 'hou_gong' && t.surface === '侯公').length, 1, 'tj_v010_b10 侯公 must map 1x to hou_gong');
      assert.strictEqual(v10b10.tags.filter((t) => t.id === 'liu_taigong' && t.surface === '太公').length, 2, 'tj_v010_b10 太公 must map 2x to liu_taigong');
      assert.strictEqual(v10b10.tags.filter((t) => t.id === 'lv_zhi' && t.surface === '吕后').length, 1, 'tj_v010_b10 吕后 must map 1x to lv_zhi');
      assert(!v10b10.tags.some((t) => t.id === 'gong_wei' || t.id === 'zheng_chang'), 'tj_v010_b10 must not mislink gong_wei or zheng_chang');
      assert(v10b10.html.includes('以中尉'), 'tj_v010_b10 以中尉 must remain plain text');

      // Vol 11 & Vol 12 beat-scoped homonym & entity disambiguation invariants (12 critical beats)
      const v11b01Beat = beatById.get('tj_v011_b01');
      assert.strictEqual(v11b01Beat.baseMapYear, -203, 'tj_v011_b01 must carry baseMapYear === -203');
      const v11b01 = renderBeatTags(v11b01Beat, personById);
      assert(
        /从陈以东傅海与<button[^>]*data-person-id="han_xin"\s+data-surface="韩王信"[^>]*>韩王信<\/button>/.test(v11b01.html),
        'tj_v011_b01 从陈以东傅海与韩王信 must tag han_xin (NOT han_wang_xin)'
      );
      assert(!v11b01.tags.some((t) => t.id === 'han_wang_xin'), 'tj_v011_b01 must NOT tag han_wang_xin');
      assert(v11b01.tags.some((t) => t.id === 'sima_qian' && t.surface === '太史公'), 'tj_v011_b01 太史公 must map to sima_qian');
      assert(v11b01.tags.some((t) => t.id === 'yang_xiong' && t.surface === '扬子'), 'tj_v011_b01 扬子 must map to yang_xiong');
      assert(v11b01.tags.some((t) => t.id === 'zhou_yin' && t.surface === '周殷'), 'tj_v011_b01 周殷 must map to zhou_yin');

      const v11b03 = renderBeatTags(beatById.get('tj_v011_b03'), personById);
      assert(
        v11b03.tags.some((t) => t.id === 'ji_bu' && t.surface === '季布') &&
          v11b03.tags.some((t) => t.id === 'ji_bu' && t.surface === '布'),
        'tj_v011_b03 季布/布 must map to ji_bu'
      );
      assert(!v11b03.tags.some((t) => t.id === 'ying_bu'), 'tj_v011_b03 must NOT mislink 布 to ying_bu');
      assert(v11b03.html.includes('起自布衣'), 'tj_v011_b03 布衣 must stay plain text (0 person tags inside 布衣)');
      assert(v11b03.tags.some((t) => t.id === 'ding_gong' && t.surface === '丁公'), 'tj_v011_b03 丁公 must map to ding_gong');
      assert(v11b03.tags.some((t) => t.id === 'zhu_jia' && t.surface === '朱家'), 'tj_v011_b03 朱家 must map to zhu_jia');
      assert(
        v11b03.tags.some((t) => t.id === 'tian_heng' && t.surface === '田横') &&
          v11b03.tags.some((t) => t.id === 'tian_heng' && t.surface === '横'),
        'tj_v011_b03 田横/横 must map to tian_heng'
      );

      const v11b05 = renderBeatTags(beatById.get('tj_v011_b05'), personById);
      assert(v11b05.tags.some((t) => t.id === 'chen_ping' && t.surface === '陈平'), 'tj_v011_b05 陈平 must map to chen_ping');
      assert(
        v11b05.tags.some((t) => t.id === 'han_xin' && t.surface === '楚王信') &&
          v11b05.tags.some((t) => t.id === 'han_xin' && t.surface === '韩信') &&
          v11b05.tags.some((t) => t.id === 'han_xin' && t.surface === '信'),
        'tj_v011_b05 楚王信/韩信/信 must map to han_xin'
      );
      assert(!v11b05.tags.some((t) => t.id === 'han_wang_xin'), 'tj_v011_b05 must NOT tag han_wang_xin');
      assert(v11b05.tags.some((t) => t.id === 'zhongli_mo' && t.surface === '钟离昩'), 'tj_v011_b05 钟离昩 must map to zhongli_mo');
      assert(v11b05.tags.some((t) => t.id === 'tian_ken' && t.surface === '田肯'), 'tj_v011_b05 田肯 must map to tian_ken');

      const v11b07 = renderBeatTags(beatById.get('tj_v011_b07'), personById);
      assert(v11b07.tags.some((t) => t.id === 'touman_chanyu' && t.surface === '头曼'), 'tj_v011_b07 头曼 must map to touman_chanyu');
      assert(
        v11b07.tags.some((t) => t.id === 'modu_chanyu' && t.surface === '冒顿') &&
          v11b07.tags.some((t) => t.id === 'modu_chanyu' && t.surface === '单于'),
        'tj_v011_b07 冒顿/单于 must map to modu_chanyu'
      );
      assert(v11b07.tags.some((t) => t.id === 'han_wang_xin' && t.surface === '韩王信'), 'tj_v011_b07 韩王信 must map to han_wang_xin');
      assert(!v11b07.tags.some((t) => t.id === 'han_xin'), 'tj_v011_b07 must NOT tag han_xin');

      const v11b09 = renderBeatTags(beatById.get('tj_v011_b09'), personById);
      assert(
        v11b09.tags.some((t) => t.id === 'lou_jing' && t.surface === '刘敬') &&
          v11b09.tags.some((t) => t.id === 'lou_jing' && t.surface === '建信侯'),
        'tj_v011_b09 刘敬/建信侯 must map to lou_jing'
      );
      assert(
        v11b09.tags.some((t) => t.id === 'modu_chanyu' && t.surface === '冒顿') &&
          v11b09.tags.some((t) => t.id === 'modu_chanyu' && t.surface === '单于'),
        'tj_v011_b09 冒顿/单于 must map to modu_chanyu'
      );
      assert(v11b09.tags.some((t) => t.id === 'chen_ping' && t.surface === '陈平'), 'tj_v011_b09 陈平 must map to chen_ping');
      assert(v11b09.tags.some((t) => t.id === 'manqiu_chen' && t.surface === '曼丘臣'), 'tj_v011_b09 曼丘臣 must map to manqiu_chen');
      assert(v11b09.tags.some((t) => t.id === 'wang_huang' && t.surface === '王黄'), 'tj_v011_b09 王黄 must map to wang_huang');
      assert(v11b09.tags.some((t) => t.id === 'zhao_li' && t.surface === '赵利'), 'tj_v011_b09 赵利 must map to zhao_li');

      const v12b03 = renderBeatTags(beatById.get('tj_v012_b03'), personById);
      assert(v12b03.tags.some((t) => t.id === 'guan_gao' && t.surface === '贯高'), 'tj_v012_b03 贯高 must map to guan_gao');
      assert(v12b03.tags.some((t) => t.id === 'zhao_wu' && t.surface === '赵午'), 'tj_v012_b03 赵午 must map to zhao_wu');
      assert(v12b03.tags.some((t) => t.id === 'xie_gong' && t.surface === '泄公'), 'tj_v012_b03 泄公 must map to xie_gong');
      assert(v12b03.tags.some((t) => t.id === 'tian_shu' && t.surface === '田叔'), 'tj_v012_b03 田叔 must map to tian_shu');
      assert(v12b03.tags.some((t) => t.id === 'meng_shu' && t.surface === '孟舒'), 'tj_v012_b03 孟舒 must map to meng_shu');
      assert(v12b03.tags.some((t) => t.id === 'zhang_ao' && t.surface === '张王'), 'tj_v012_b03 张王 must map to zhang_ao');

      const v12b06 = renderBeatTags(beatById.get('tj_v012_b06'), personById);
      assert(
        v12b06.tags.some((t) => t.id === 'han_xin' && t.surface === '淮阴侯信') &&
          v12b06.tags.some((t) => t.id === 'han_xin' && t.surface === '信'),
        'tj_v012_b06 淮阴侯信/信 must map to han_xin'
      );
      assert(
        v12b06.tags.some((t) => t.id === 'han_wang_xin' && t.surface === '韩王信'),
        'tj_v012_b06 韩王信 must map to han_wang_xin'
      );
      assert(
        !v12b06.tags.some((t) => t.id === 'han_xin' && t.surface === '韩王信') &&
          !v12b06.tags.some((t) => t.id === 'han_wang_xin' && (t.surface === '淮阴侯信' || t.surface === '信' || t.surface === '韩信')),
        'tj_v012_b06 dual Han Xin isolation must have zero cross-contamination'
      );
      assert(v12b06.tags.some((t) => t.id === 'kuai_tong' && t.surface === '蒯彻'), 'tj_v012_b06 蒯彻 must map to kuai_tong');
      assert(v12b06.tags.some((t) => t.id === 'chai_wu' && t.surface.includes('柴武')), 'tj_v012_b06 柴武 must map to chai_wu');
      assert(v12b06.tags.some((t) => t.id === 'liu_heng_wen' && t.surface === '子恒'), 'tj_v012_b06 子恒 must map to liu_heng_wen');
      assert(v12b06.tags.some((t) => t.id === 'sima_qian' && t.surface === '太史公'), 'tj_v012_b06 太史公 must map to sima_qian');

      const v12b07 = renderBeatTags(beatById.get('tj_v012_b07'), personById);
      assert(v12b07.tags.some((t) => t.id === 'peng_yue' && t.surface === '彭越'), 'tj_v012_b07 彭越 must map to peng_yue');
      assert(
        v12b07.tags.some((t) => t.id === 'luan_bu' && t.surface.includes('栾布')) &&
          v12b07.tags.some((t) => t.id === 'luan_bu' && t.surface === '布'),
        'tj_v012_b07 栾布/布 must map to luan_bu'
      );
      assert(!v12b07.tags.some((t) => t.id === 'ying_bu' || t.id === 'ji_bu'), 'tj_v012_b07 must NOT mislink 布 to ying_bu or ji_bu');
      assert(v12b07.tags.some((t) => t.id === 'hu_zhe' && t.surface === '扈辄'), 'tj_v012_b07 扈辄 must map to hu_zhe');

      const v12b08 = renderBeatTags(beatById.get('tj_v012_b08'), personById);
      assert(
        v12b08.tags.some((t) => t.id === 'lu_jia' && t.surface === '陆贾') &&
          v12b08.tags.some((t) => t.id === 'lu_jia' && t.surface === '陆生'),
        'tj_v012_b08 陆贾/陆生 must map to lu_jia'
      );
      assert(
        v12b08.tags.some((t) => t.id === 'zhao_tuo' && t.surface === '赵佗') &&
          v12b08.tags.some((t) => t.id === 'zhao_tuo' && t.surface === '尉佗') &&
          v12b08.tags.some((t) => t.id === 'zhao_tuo' && t.surface === '佗'),
        'tj_v012_b08 赵佗/尉佗/佗 must map to zhao_tuo'
      );
      assert(v12b08.tags.some((t) => t.id === 'ren_xiao' && t.surface.includes('任嚣')), 'tj_v012_b08 任嚣 must map to ren_xiao');

      const v12b09 = renderBeatTags(beatById.get('tj_v012_b09'), personById);
      assert(
        v12b09.tags.some((t) => t.id === 'ying_bu' && t.surface === '淮南王布') &&
          v12b09.tags.some((t) => t.id === 'ying_bu' && t.surface === '黥布') &&
          v12b09.tags.some((t) => t.id === 'ying_bu' && t.surface === '布'),
        'tj_v012_b09 淮南王布/黥布/布 must map to ying_bu'
      );
      assert(!v12b09.tags.some((t) => t.id === 'ji_bu' || t.id === 'luan_bu'), 'tj_v012_b09 must NOT mislink 布 to ji_bu or luan_bu');
      assert(v12b09.tags.some((t) => t.id === 'bi_he' && t.surface === '贲赫'), 'tj_v012_b09 贲赫 must map to bi_he');
      assert(!v12b09.tags.some((t) => t.id === 'xue_gong_chu'), 'tj_v012_b09 薛公 must NOT mislink to xue_gong_chu');
      assert(
        v12b09.tags.some((t) => t.id === 'dongyuan_gong') &&
          v12b09.tags.some((t) => t.id === 'qili_ji') &&
          v12b09.tags.some((t) => t.id === 'xiahuang_gong') &&
          v12b09.tags.some((t) => t.id === 'jueli_xiansheng') &&
          v12b09.tags.some((t) => t.id === 'lv_shizhi'),
        'tj_v012_b09 Four Whiteheads + lv_shizhi must be tagged cleanly'
      );

      const v12b14 = renderBeatTags(beatById.get('tj_v012_b14'), personById);
      assert(v12b14.tags.some((t) => t.id === 'xiao_he' && t.surface === '萧何'), 'tj_v012_b14 萧何 must map to xiao_he');
      assert(v12b14.tags.some((t) => t.id === 'cao_can' && t.surface === '曹参'), 'tj_v012_b14 曹参 must map to cao_can');
      assert(
        v12b14.tags.some((t) => t.id === 'cao_zhu' && t.surface.includes('窋')),
        'tj_v012_b14 曹窋/窋 must map to cao_zhu'
      );
      assert(
        v12b14.tags.some((t) => t.id === 'liu_fei' && t.surface === '齐悼惠王') &&
          v12b14.tags.some((t) => t.id === 'liu_fei' && t.surface === '齐王'),
        'tj_v012_b14 齐悼惠王/齐王 must map to liu_fei'
      );
      assert(
        v12b14.tags.some((t) => t.id === 'luyuan_gongzhu' && t.surface === '鲁元公主'),
        'tj_v012_b14 鲁元公主 must map to luyuan_gongzhu'
      );
      assert(
        v12b14.html.includes('何如') && v12b14.html.includes('居无何'),
        'tj_v012_b14 何如 / 居无何 must stay plain text'
      );

      const v12b15 = renderBeatTags(beatById.get('tj_v012_b15'), personById);
      assert(
        v12b15.tags.some((t) => t.id === 'modu_chanyu' && t.surface === '冒顿单于') &&
          v12b15.tags.some((t) => t.id === 'modu_chanyu' && t.surface === '冒顿'),
        'tj_v012_b15 冒顿单于/冒顿 must map to modu_chanyu'
      );
      assert(
        v12b15.tags.some((t) => t.id === 'ji_bu' && (t.surface.includes('季布') || t.surface === '布')),
        'tj_v012_b15 季布/布 must map to ji_bu'
      );
      assert(!v12b15.tags.some((t) => t.id === 'ying_bu'), 'tj_v012_b15 must NOT tag ying_bu');
      assert(v12b15.tags.some((t) => t.id === 'fan_kuai' && t.surface === '樊哙'), 'tj_v012_b15 樊哙 must map to fan_kuai');
      assert(v12b15.tags.some((t) => t.id === 'wu_zhu' && t.surface === '无诸'), 'tj_v012_b15 无诸 must map to wu_zhu');
      assert(
        v12b15.tags.some((t) => t.id === 'zou_yao' && t.surface === '闽越君摇') &&
          v12b15.tags.some((t) => t.id === 'zou_yao' && t.surface === '东海王'),
        'tj_v012_b15 闽越君摇/东海王 must map to zou_yao'
      );

      const v13b01 = renderBeatTags(beatById.get('tj_v013_b01'), personById);
      assert(
        v13b01.tags.some((t) => t.id === 'wang_ling_han' && t.surface === '王陵') &&
          v13b01.tags.some((t) => t.id === 'wang_ling_han' && t.surface === '右丞相陵'),
        'tj_v013_b01 王陵/右丞相陵 must map to wang_ling_han'
      );
      assert(!v13b01.tags.some((t) => t.id === 'wang_ling_qin'), 'tj_v013_b01 must NOT tag wang_ling_qin');
      assert(v13b01.tags.some((t) => t.id === 'chen_ping' && t.surface === '陈平'), 'tj_v013_b01 陈平 must map to chen_ping');
      assert(
        v13b01.tags.some((t) => t.id === 'zhou_bo' && (t.surface === '太尉勃' || t.surface === '绛侯')),
        'tj_v013_b01 太尉勃/绛侯 must map to zhou_bo'
      );
      assert(
        v13b01.tags.some((t) => t.id === 'shen_yiji' && (t.surface.includes('审食其') || t.surface === '食其')),
        'tj_v013_b01 审食其/食其 must map to shen_yiji'
      );
      assert(v13b01.tags.some((t) => t.id === 'ren_ao' && t.surface === '任敖'), 'tj_v013_b01 任敖 must map to ren_ao');
      assert(
        v13b01.tags.some((t) => t.id === 'zhang_shi_yezhe' && t.surface === '大谒者张释'),
        'tj_v013_b01 大谒者张释 must map to zhang_shi_yezhe'
      );
      assert(v13b01.tags.some((t) => t.id === 'lv_tai'), 'tj_v013_b01 must tag lv_tai');
      assert(!v13b01.tags.some((t) => t.id === 'bo_zhao'), 'tj_v013_b01 轵侯 (Liu Chao) must NOT mislink to bo_zhao');
      assert(!v13b01.tags.some((t) => t.surface.includes('轵侯')), 'tj_v013_b01 must NOT person-tag 轵侯');

      const v13b07 = renderBeatTags(beatById.get('tj_v013_b07'), personById);
      assert(v13b07.tags.some((t) => t.id === 'liu_you_zhao'), 'tj_v013_b07 must tag liu_you_zhao');
      assert(v13b07.tags.some((t) => t.id === 'liu_hui_liang'), 'tj_v013_b07 must tag liu_hui_liang');
      assert(v13b07.tags.some((t) => t.id === 'lv_chan'), 'tj_v013_b07 must tag lv_chan');
      assert(v13b07.tags.some((t) => t.id === 'liu_ze'), 'tj_v013_b07 must tag liu_ze');
      assert(v13b07.tags.some((t) => t.id === 'liu_zhang_zhuxu'), 'tj_v013_b07 must tag liu_zhang_zhuxu');
      assert(v13b07.tags.some((t) => t.id === 'lu_jia'), 'tj_v013_b07 must tag lu_jia');
      assert(v13b07.tags.some((t) => t.id === 'zhou_zao'), 'tj_v013_b07 must tag zhou_zao');

      const v13b08 = renderBeatTags(beatById.get('tj_v013_b08'), personById);
      assert(v13b08.tags.some((t) => t.id === 'lv_lu'), 'tj_v013_b08 must tag lv_lu');
      assert(v13b08.tags.some((t) => t.id === 'lv_chan'), 'tj_v013_b08 must tag lv_chan');
      assert(v13b08.tags.some((t) => t.id === 'liu_zhang_zhuxu'), 'tj_v013_b08 must tag liu_zhang_zhuxu');
      assert(v13b08.tags.some((t) => t.id === 'liu_xingju'), 'tj_v013_b08 must tag liu_xingju');
      assert(v13b08.tags.some((t) => t.id === 'liu_xiang_qi'), 'tj_v013_b08 must tag liu_xiang_qi');
      assert(v13b08.tags.some((t) => t.id === 'guan_ying'), 'tj_v013_b08 must tag guan_ying');
      assert(v13b08.tags.some((t) => t.id === 'zhang_shi_yezhe'), 'tj_v013_b08 must tag zhang_shi_yezhe');

      const v13b09 = renderBeatTags(beatById.get('tj_v013_b09'), personById);
      assert(v13b09.tags.some((t) => t.id === 'li_shang'), 'tj_v013_b09 must tag li_shang');
      assert(v13b09.tags.some((t) => t.id === 'li_ji_quzhou'), 'tj_v013_b09 must tag li_ji_quzhou');
      assert(v13b09.tags.some((t) => t.id === 'lv_xu'), 'tj_v013_b09 must tag lv_xu');
      assert(v13b09.tags.some((t) => t.id === 'cao_zhu'), 'tj_v013_b09 must tag cao_zhu');
      assert(v13b09.tags.some((t) => t.id === 'ji_tong'), 'tj_v013_b09 must tag ji_tong');
      assert(v13b09.tags.some((t) => t.id === 'zhou_bo'), 'tj_v013_b09 must tag zhou_bo');
      assert(v13b09.tags.some((t) => t.id === 'wei_bo'), 'tj_v013_b09 must tag wei_bo');
      assert(v13b09.tags.some((t) => t.id === 'ban_gu'), 'tj_v013_b09 must tag ban_gu');

      const v13b10 = renderBeatTags(beatById.get('tj_v013_b10'), personById);
      assert(v13b10.tags.some((t) => t.id === 'liu_heng_wen'), 'tj_v013_b10 must tag liu_heng_wen');
      assert(v13b10.tags.some((t) => t.id === 'song_chang'), 'tj_v013_b10 must tag song_chang');
      assert(v13b10.tags.some((t) => t.id === 'zhang_wu'), 'tj_v013_b10 must tag zhang_wu');
      assert(v13b10.tags.some((t) => t.id === 'liu_xingju'), 'tj_v013_b10 must tag liu_xingju');
      assert(v13b10.tags.some((t) => t.id === 'xiahou_ying'), 'tj_v013_b10 must tag xiahou_ying');

      const v13b12 = renderBeatTags(beatById.get('tj_v013_b12'), personById);
      assert(
        v13b12.tags.some((t) => t.id === 'wu_gong' && t.surface === '吴公'),
        'tj_v013_b12 吴公 must map to wu_gong'
      );
      assert(!v13b12.tags.some((t) => t.id === 'wu_qi'), 'tj_v013_b12 吴公 must NOT mislink to wu_qi');
      assert(v13b12.tags.some((t) => t.id === 'jia_yi'), 'tj_v013_b12 must tag jia_yi');
      assert(v13b12.tags.some((t) => t.id === 'lu_jia'), 'tj_v013_b12 must tag lu_jia');
      assert(v13b12.tags.some((t) => t.id === 'zhao_tuo'), 'tj_v013_b12 must tag zhao_tuo');
      assert(v13b12.tags.some((t) => t.id === 'zhou_zao'), 'tj_v013_b12 must tag zhou_zao');

      const v13b13 = renderBeatTags(beatById.get('tj_v013_b13'), personById);
      assert(v13b13.tags.some((t) => t.id === 'chen_ping'), 'tj_v013_b13 must tag chen_ping');
      assert(v13b13.tags.some((t) => t.id === 'zhou_bo'), 'tj_v013_b13 must tag zhou_bo');
      assert(v13b13.tags.some((t) => t.id === 'jia_shan'), 'tj_v013_b13 must tag jia_shan');
      assert(v13b13.tags.some((t) => t.id === 'yuan_ang'), 'tj_v013_b13 must tag yuan_ang');
      assert(v13b13.tags.some((t) => t.id === 'shen_furen'), 'tj_v013_b13 must tag shen_furen');

      const v14b01 = renderBeatTags(beatById.get('tj_v014_b01'), personById);
      assert(v14b01.tags.some((t) => t.id === 'guan_ying'), 'tj_v014_b01 must tag guan_ying');
      assert(v14b01.tags.some((t) => t.id === 'liu_zhang_zhuxu'), 'tj_v014_b01 must tag liu_zhang_zhuxu');
      assert(v14b01.tags.some((t) => t.id === 'liu_xingju'), 'tj_v014_b01 must tag liu_xingju');
      assert(v14b01.tags.some((t) => t.id === 'liu_chang_huainan'), 'tj_v014_b01 must tag liu_chang_huainan');
      assert(v14b01.tags.some((t) => t.id === 'shen_yiji'), 'tj_v014_b01 must tag shen_yiji');

      const v14b02 = renderBeatTags(beatById.get('tj_v014_b02'), personById);
      assert(v14b02.tags.some((t) => t.id === 'yuan_ang'), 'tj_v014_b02 must tag yuan_ang');
      assert(
        v14b02.tags.some((t) => t.id === 'zhang_shizhi' && t.surface === '张释之') &&
          v14b02.tags.some((t) => t.id === 'zhang_shizhi' && t.surface === '释之'),
        'tj_v014_b02 张释之/释之 must map to zhang_shizhi'
      );
      assert(v14b02.tags.some((t) => t.id === 'bo_taihou'), 'tj_v014_b02 must tag bo_taihou');

      const v14b03 = renderBeatTags(beatById.get('tj_v014_b03'), personById);
      assert(v14b03.tags.some((t) => t.id === 'zhang_cang'), 'tj_v014_b03 must tag zhang_cang');
      assert(v14b03.tags.some((t) => t.id === 'ji_bu'), 'tj_v014_b03 must tag ji_bu');
      assert(v14b03.tags.some((t) => t.id === 'jia_yi'), 'tj_v014_b03 must tag jia_yi');
      assert(v14b03.tags.some((t) => t.id === 'zhou_bo'), 'tj_v014_b03 must tag zhou_bo');

      const v14b06 = renderBeatTags(beatById.get('tj_v014_b06'), personById);
      assert(v14b06.tags.some((t) => t.id === 'modu_chanyu'), 'tj_v014_b06 must tag modu_chanyu');
      assert(
        v14b06.tags.some((t) => t.id === 'laoshang_chanyu' && t.surface === '老上单于') &&
          v14b06.tags.some((t) => t.id === 'laoshang_chanyu' && t.surface === '稽粥'),
        'tj_v014_b06 老上单于/稽粥 must map to laoshang_chanyu'
      );
      assert(
        v14b06.tags.some((t) => t.id === 'zhonghang_yue' && t.surface === '中行说'),
        'tj_v014_b06 中行说 must map to zhonghang_yue'
      );

      const v14b07 = renderBeatTags(beatById.get('tj_v014_b07'), personById);
      assert(v14b07.tags.some((t) => t.id === 'jia_yi'), 'tj_v014_b07 must tag jia_yi');
      assert(v14b07.html.includes('性异人'), 'tj_v014_b07 性异人 must stay plain text');
      assert(
        !v14b07.tags.some((t) => t.id === 'qin_zhuangxiangwang'),
        'tj_v014_b07 性异人 must NOT mislink to qin_zhuangxiangwang'
      );

      const v14b10 = renderBeatTags(beatById.get('tj_v014_b10'), personById);
      assert(v14b10.tags.some((t) => t.id === 'liu_an_huainan'), 'tj_v014_b10 must tag liu_an_huainan');
      assert(v14b10.tags.some((t) => t.id === 'jia_yi'), 'tj_v014_b10 must tag jia_yi');
      assert(v14b10.tags.some((t) => t.id === 'liu_chang_huainan'), 'tj_v014_b10 must tag liu_chang_huainan');

      const v14b12 = renderBeatTags(beatById.get('tj_v014_b12'), personById);
      assert(v14b12.tags.some((t) => t.id === 'bo_zhao' && t.surface === '薄昭'), 'tj_v014_b12 薄昭 must map to bo_zhao');
      assert(v14b12.tags.some((t) => t.id === 'sima_guang' && t.surface === '臣光'), 'tj_v014_b12 臣光 must map to sima_guang');

      const v15b01 = renderBeatTags(beatById.get('tj_v015_b01'), personById);
      assert(v15b01.tags.some((t) => t.id === 'jia_yi' && t.surface === '贾谊'), 'tj_v015_b01 贾谊 must map to jia_yi');
      assert(v15b01.html.includes('梁怀王揖'), 'tj_v015_b01 梁怀王揖 must stay plain text');
      assert(
        !v15b01.tags.some((t) => t.id === 'liu_wu_liang' && t.surface.includes('梁怀王')),
        'tj_v015_b01 梁怀王揖 must NOT mislink to liu_wu_liang'
      );

      const v15b02 = renderBeatTags(beatById.get('tj_v015_b02'), personById);
      assert(v15b02.tags.some((t) => t.id === 'chao_cuo' && t.surface === '鼌错'), 'tj_v015_b02 鼌错 must map to chao_cuo');

      const v15b04 = renderBeatTags(beatById.get('tj_v015_b04'), personById);
      assert(v15b04.tags.some((t) => t.id === 'chunyu_tiying' && t.surface === '缇萦'), 'tj_v015_b04 缇萦 must map to chunyu_tiying');
      assert(v15b04.tags.some((t) => t.id === 'chunyu_yi' && t.surface === '淳于意'), 'tj_v015_b04 淳于意 must map to chunyu_yi');
      assert(v15b04.tags.some((t) => t.id === 'zhang_cang' && t.surface.includes('张苍')), 'tj_v015_b04 张苍 must map to zhang_cang');
      assert(!v15b04.tags.some((t) => t.id === 'feng_tang'), 'tj_v015_b04 冯敬 must NOT mislink to feng_tang');
      assert(v15b04.html.includes('冯敬'), 'tj_v015_b04 冯敬 must remain plain text');

      const v15b05 = renderBeatTags(beatById.get('tj_v015_b05'), personById);
      assert(v15b05.tags.some((t) => t.id === 'laoshang_chanyu' && t.surface === '老上单于'), 'tj_v015_b05 老上单于 must map to laoshang_chanyu');
      assert(v15b05.tags.some((t) => t.id === 'feng_tang' && t.surface === '冯唐'), 'tj_v015_b05 冯唐 must map to feng_tang');
      assert(v15b05.tags.some((t) => t.id === 'wei_shang' && t.surface === '魏尚'), 'tj_v015_b05 魏尚 must map to wei_shang');
      assert(!v15b05.tags.some((t) => t.id === 'wei_zhaowang'), 'tj_v015_b05 宁侯魏遫 must NOT mislink to wei_zhaowang');
      assert(v15b05.html.includes('魏遫'), 'tj_v015_b05 魏遫 must remain plain text');

      const v15b07 = renderBeatTags(beatById.get('tj_v015_b07'), personById);
      assert(v15b07.tags.some((t) => t.id === 'xinyuan_ping' && t.surface === '新垣平'), 'tj_v015_b07 新垣平 must map to xinyuan_ping');
      assert(v15b07.tags.some((t) => t.id === 'liu_jianglv'), 'tj_v015_b07 must tag liu_jianglv');
      assert(v15b07.tags.some((t) => t.id === 'liu_ang_jiaoxi'), 'tj_v015_b07 must tag liu_ang_jiaoxi');
      assert(!v15b07.tags.some((t) => t.id === 'chen_ping'), 'tj_v015_b07 平 must NOT mislink to chen_ping');

      const v15b10 = renderBeatTags(beatById.get('tj_v015_b10'), personById);
      assert(v15b10.tags.some((t) => t.id === 'laoshang_chanyu' && t.surface === '老上单于'), 'tj_v015_b10 老上单于 must map to laoshang_chanyu');
      assert(v15b10.tags.some((t) => t.id === 'junchen_chanyu' && t.surface === '军臣单于'), 'tj_v015_b10 军臣单于 must map to junchen_chanyu');

      const v15b13 = renderBeatTags(beatById.get('tj_v015_b13'), personById);
      assert(v15b13.tags.some((t) => t.id === 'zhou_yafu' && t.surface === '周亚夫'), 'tj_v015_b13 周亚夫 must map to zhou_yafu');
      assert(v15b13.tags.some((t) => t.id === 'zhang_wu' && t.surface.includes('张武')), 'tj_v015_b13 张武 must map to zhang_wu');

      const v15b16 = renderBeatTags(beatById.get('tj_v015_b16'), personById);
      assert(v15b16.tags.some((t) => t.id === 'shentu_jia' && t.surface === '申屠嘉'), 'tj_v015_b16 申屠嘉 must map to shentu_jia');
      assert(v15b16.tags.some((t) => t.id === 'chao_cuo' && t.surface === '鼌错'), 'tj_v015_b16 鼌错 must map to chao_cuo');
      assert(v15b16.tags.some((t) => t.id === 'tao_qing' && t.surface === '陶青'), 'tj_v015_b16 陶青 must map to tao_qing');
      assert(v15b16.tags.some((t) => t.id === 'liu_wu_liang'), 'tj_v015_b16 must tag liu_wu_liang');
      assert(v15b16.tags.some((t) => t.id === 'dou_huanghou'), 'tj_v015_b16 must tag dou_huanghou');

      const v16b01 = renderBeatTags(beatById.get('tj_v016_b01'), personById);
      assert(v16b01.tags.some((t) => t.id === 'dou_ying' && t.surface === '窦婴'), 'tj_v016_b01 窦婴 must map to dou_ying');
      assert(v16b01.tags.some((t) => t.id === 'liu_pi'), 'tj_v016_b01 must tag liu_pi');
      assert(v16b01.tags.some((t) => t.id === 'chao_cuo' && t.surface === '鼌错'), 'tj_v016_b01 鼌错 must map to chao_cuo');
      assert(v16b01.tags.some((t) => t.id === 'liu_ang_jiaoxi'), 'tj_v016_b01 must tag liu_ang_jiaoxi');
      assert(v16b01.tags.some((t) => t.id === 'shen_gong'), 'tj_v016_b01 must tag shen_gong');
      assert(v16b01.tags.some((t) => t.id === 'mu_sheng' && t.surface === '穆生'), 'tj_v016_b01 穆生 must map to mu_sheng');
      assert(!v16b01.tags.some((t) => t.id === 'bai_qi'), 'tj_v016_b01 白生 must NOT mislink to bai_qi');
      assert(v16b01.html.includes('白生'), 'tj_v016_b01 白生 must remain plain text');

      const v16b02 = renderBeatTags(beatById.get('tj_v016_b02'), personById);
      assert(v16b02.tags.some((t) => t.id === 'zhou_yafu'), 'tj_v016_b02 must tag zhou_yafu');
      assert(v16b02.tags.some((t) => t.id === 'chao_cuo' && t.surface === '鼌错'), 'tj_v016_b02 鼌错 must map to chao_cuo');
      assert(v16b02.tags.some((t) => t.id === 'yuan_ang'), 'tj_v016_b02 must tag yuan_ang');
      assert(v16b02.tags.some((t) => t.id === 'deng_gong' && t.surface === '邓公'), 'tj_v016_b02 邓公 must map to deng_gong');
      assert(v16b02.tags.some((t) => t.id === 'luan_bu'), 'tj_v016_b02 must tag luan_bu');
      assert(v16b02.tags.some((t) => t.id === 'li_ji_quzhou'), 'tj_v016_b02 must tag li_ji_quzhou');

      const beat16b03 = beatById.get('tj_v016_b03');
      const v16b03 = renderBeatTags(beat16b03, personById);
      assert(v16b03.tags.some((t) => t.id === 'zhou_yafu'), 'tj_v016_b03 must tag zhou_yafu');
      assert(v16b03.tags.some((t) => t.id === 'zhao_she_han' && t.surface === '赵涉'), 'tj_v016_b03 赵涉 must map to zhao_she_han');
      assert(v16b03.tags.some((t) => t.id === 'zhou_qiu' && t.surface === '周丘'), 'tj_v016_b03 周丘 must map to zhou_qiu');
      const v16b03HuText = (beat16b03.segments || [])
        .filter((s) => s && s.type === 'hu_note')
        .map((s) => s.content || '')
        .join('');
      const juMengRec = personById.get('ju_meng');
      assert(
        juMengRec &&
          Array.isArray(juMengRec.relatedBeatIds) &&
          juMengRec.relatedBeatIds.includes('tj_v016_b03') &&
          v16b03HuText.includes('剧孟'),
        'tj_v016_b03 must link ju_meng via relatedBeatIds and Hu-note Kaoyi commentary'
      );
      assert(!v16b03.tags.some((t) => t.id === 'tian_dan'), 'tj_v016_b03 田禄伯 must NOT mislink to tian_dan');
      assert(v16b03.html.includes('田禄伯'), 'tj_v016_b03 田禄伯 must remain plain text');
      assert(!v16b03.tags.some((t) => t.id === 'qi_huangong'), 'tj_v016_b03 桓将军 must NOT mislink to qi_huangong');
      assert(v16b03.html.includes('桓将军'), 'tj_v016_b03 桓将军 must remain plain text');

      const v16b04 = renderBeatTags(beatById.get('tj_v016_b04'), personById);
      assert(v16b04.tags.some((t) => t.id === 'liu_pi'), 'tj_v016_b04 must tag liu_pi');
      assert(v16b04.tags.some((t) => t.id === 'lu_zhongdafu' && t.surface === '路中大夫'), 'tj_v016_b04 路中大夫 must map to lu_zhongdafu');
      assert(v16b04.tags.some((t) => t.id === 'liu_jianglv'), 'tj_v016_b04 must tag liu_jianglv');
      assert(v16b04.tags.some((t) => t.id === 'liu_sui_zhao'), 'tj_v016_b04 must tag liu_sui_zhao');
      assert(v16b04.tags.some((t) => t.id === 'wei_wan' && t.surface === '卫绾'), 'tj_v016_b04 卫绾 must map to wei_wan');
      const jiaoxiClauseMatch = v16b04.html.match(/立皇子端为[^，。；\n]{0,200}王/);
      assert(
        jiaoxiClauseMatch && !jiaoxiClauseMatch[0].includes('data-person-id="liu_ang_jiaoxi"'),
        'tj_v016_b04 立皇子端为胶西王 must NOT mislink to liu_ang_jiaoxi'
      );

      const v16b08 = renderBeatTags(beatById.get('tj_v016_b08'), personById);
      assert(v16b08.tags.some((t) => t.id === 'liu_rong_linjiang'), 'tj_v016_b08 must tag liu_rong_linjiang');
      assert(v16b08.tags.some((t) => t.id === 'dou_ying' && t.surface === '窦婴'), 'tj_v016_b08 窦婴 must map to dou_ying');
      assert(v16b08.tags.some((t) => t.id === 'li_ji_jing' && t.surface === '栗姬'), 'tj_v016_b08 栗姬 must map to li_ji_jing');
      assert(v16b08.tags.some((t) => t.id === 'zhou_yafu' && t.surface === '周亚夫'), 'tj_v016_b08 周亚夫 must map to zhou_yafu');
      assert(v16b08.tags.some((t) => t.id === 'wang_huanghou_jing'), 'tj_v016_b08 must tag wang_huanghou_jing');
      assert(v16b08.tags.some((t) => t.id === 'liu_che_wu'), 'tj_v016_b08 must tag liu_che_wu');
      assert(v16b08.tags.some((t) => t.id === 'zhi_du' && t.surface === '郅都'), 'tj_v016_b08 郅都 must map to zhi_du');

      const v16b10 = renderBeatTags(beatById.get('tj_v016_b10'), personById);
      assert(v16b10.tags.some((t) => t.id === 'liu_rong_linjiang'), 'tj_v016_b10 must tag liu_rong_linjiang');
      assert(v16b10.tags.some((t) => t.id === 'zhi_du' && t.surface === '郅都'), 'tj_v016_b10 郅都 must map to zhi_du');
      assert(v16b10.tags.some((t) => t.id === 'liu_wu_liang'), 'tj_v016_b10 must tag liu_wu_liang');
      assert(v16b10.tags.some((t) => t.id === 'yang_sheng' && t.surface === '羊胜'), 'tj_v016_b10 羊胜 must map to yang_sheng');
      assert(v16b10.tags.some((t) => t.id === 'yuan_ang'), 'tj_v016_b10 must tag yuan_ang');
      assert(v16b10.tags.some((t) => t.id === 'tian_shu'), 'tj_v016_b10 must tag tian_shu');
      assert(v16b10.tags.some((t) => t.id === 'zou_yang' && t.surface === '邹阳'), 'tj_v016_b10 邹阳 must map to zou_yang');

      const v16b14 = renderBeatTags(beatById.get('tj_v016_b14'), personById);
      assert(v16b14.tags.some((t) => t.id === 'liu_wu_liang'), 'tj_v016_b14 must tag liu_wu_liang');
      assert(v16b14.tags.some((t) => t.id === 'dou_huanghou'), 'tj_v016_b14 must tag dou_huanghou');
      assert(v16b14.tags.some((t) => t.id === 'li_guang' && t.surface === '李广'), 'tj_v016_b14 李广 must map to li_guang');
      assert(v16b14.tags.some((t) => t.id === 'zhi_du' && t.surface === '郅都'), 'tj_v016_b14 郅都 must map to zhi_du');
      assert(v16b14.tags.some((t) => t.id === 'ning_cheng' && t.surface === '宁成'), 'tj_v016_b14 宁成 must map to ning_cheng');

      const v16b17 = renderBeatTags(beatById.get('tj_v016_b17'), personById);
      assert(v16b17.tags.some((t) => t.id === 'liu_che_wu'), 'tj_v016_b17 must tag liu_che_wu');
      assert(v16b17.tags.some((t) => t.id === 'dou_huanghou'), 'tj_v016_b17 must tag dou_huanghou');
      assert(v16b17.tags.some((t) => t.id === 'wang_huanghou_jing'), 'tj_v016_b17 must tag wang_huanghou_jing');
      assert(v16b17.tags.some((t) => t.id === 'tian_fen'), 'tj_v016_b17 must tag tian_fen');
      assert(v16b17.tags.some((t) => t.id === 'ban_gu' && t.surface === '班固'), 'tj_v016_b17 班固 must map to ban_gu');
      assert(
        !v16b17.tags.some((t) => t.id === 'bai_qi' || t.id === 'li_mu'),
        'tj_v016_b17 武安侯 must NOT mislink to bai_qi or li_mu'
      );

      return '131 critical homonym beats verified (Vols 1-16)';
    }
  );

  check('7. XSS escaping, Pure-Chinese About, Search bridge, Zero-Config Stamping & Unit 0 Reader API', () => {
    const ImportDrawer = require('../../js/tongjian/json_import_drawer.js');
    const badImport = {
      volume: 1,
      title: 'xss-probe',
      beats: [
        {
          id: 'probe_b1',
          volume: 1,
          year: -400,
          eraLabel: 'test',
          title: 'test',
          segments: [{ type: 'text', content: 'abc' }],
          places: [{ name: 'A', status: 'bogus', resolvedCoord: ['bad', 'coord'] }],
          territoryPatches: [
            {
              id: 'p1',
              label: 'x',
              fromFaction: 'A',
              toFaction: 'B',
              tint: 'red;position:fixed;inset:0;z-index:99999',
              mode: 'halo',
              centerPlace: 'A',
              radiusKm: -10,
            },
          ],
        },
      ],
    };
    assert.strictEqual(Schema.validateVolume(badImport).valid, false, 'Schema must reject CSS-injection tint & bogus fields');
    assert.strictEqual(ImportDrawer.validateVolumePayload(badImport).valid, false, 'ImportDrawer fallback must reject CSS-injection tint & bogus fields');
    assert.strictEqual(Search.parseYearQuery('1年'), 1, 'parseYearQuery must support 1-digit CE year');
    assert.strictEqual(Search.parseYearQuery('前1年'), -1, 'parseYearQuery must support 1-digit BCE year');

    const segXss = Reader.renderSegmentsHtml([{ type: 'text', content: '<script>alert(1)</script>' }], []);
    assert(
      typeof segXss.html === 'string' && !segXss.html.includes('<script>') && segXss.html.includes('&lt;script&gt;'),
      'XSS leaked in reader_panel.js'
    );

    const xssMap = new Map([
      [
        'a',
        {
          id: 'a',
          canonicalName: '<img src=x onerror=alert(1)>',
          factionId: 'wei',
          relations: [{ targetId: 'b', kind: 'rival', label: '"><svg onload=alert(1)>' }],
        },
      ],
      ['b', { id: 'b', canonicalName: '敌<script>', factionId: 'qin', relations: [] }],
    ]);
    const svgXss = Graph.renderEgoSvg(Graph.buildEgoGraphLayout('a', xssMap));
    assert(!svgXss.includes('<script') && !svgXss.includes('<img') && !svgXss.includes('<svg onload'), 'XSS leaked in person_graph.js');

    const aboutXss = About.renderModalInnerHtml('zh', {
      title: '<script>alert(1)</script>',
      subtitle: '<img src=x onerror=alert(1)>',
    });
    assert(
      !aboutXss.includes('<script>') && !aboutXss.includes('<img ') && !/<[a-z][^>]*\son[a-z]+\s*=/i.test(aboutXss),
      'XSS or inline handler leaked in about_modal.js'
    );

    assert.strictEqual(About.resolveLocale('zh'), 'zh', 'About.resolveLocale("zh") must return "zh"');
    assert.strictEqual(About.resolveLocale('en'), 'zh', 'About.resolveLocale("en") must lock to "zh"');
    assert.strictEqual(About.resolveLocale('zh-tw'), 'zh', 'About.resolveLocale("zh-tw") must lock to "zh"');

    const aboutZhHtml = About.renderModalInnerHtml('zh');
    assert.strictEqual(
      About.renderModalInnerHtml('en'),
      aboutZhHtml,
      'About.renderModalInnerHtml("en") must render identical pure Simplified Chinese HTML'
    );
    assert(!/<[a-z][^>]*\son[a-z]+\s*=/i.test(aboutZhHtml), 'Inline handler found in about_modal.js');
    assert(aboutZhHtml.includes('关于游目通鉴'), 'Missing Simplified Chinese title in about_modal.js');
    assert(
      !aboutZhHtml.includes('About Youmu Tongjian') && !aboutZhHtml.includes('關於遊目通鑑'),
      'Obsolete English or Traditional Chinese About copy leaked into about_modal.js'
    );
    for (const token of ['GPL', 'CHGIS', 'MITNC-1.0', 'DeanChensj/jiangshan-map']) {
      assert(aboutZhHtml.includes(token), `Missing required attribution "${token}" in about_modal.js`);
    }
    assert(aboutZhHtml.includes(String(CatalogData.STATS.personCount)), 'Missing dynamic personCount in about_modal.js');
    for (const volStats of Object.values(CatalogData.STATS.perVolume)) {
      assert(aboutZhHtml.includes(String(volStats.beatCount)), `Missing dynamic Vol ${volStats.volume} beatCount in about_modal.js`);
      assert(aboutZhHtml.includes(String(volStats.huNoteCount)), `Missing dynamic Vol ${volStats.volume} huNoteCount in about_modal.js`);
    }

    const catalog = { persons, beats: allBeats, factions };
    assert.strictEqual(Search.searchTongjianCatalog('子夏', catalog)[0].personId, 'bu_shang');
    assert.strictEqual(Search.searchTongjianCatalog('吳起', catalog)[0].personId, 'wu_qi');
    assert.strictEqual(Search.searchTongjianCatalog('孙膑', catalog)[0].personId, 'sun_bin');
    assert.strictEqual(Search.searchTongjianCatalog('孟轲', catalog)[0].personId, 'meng_ke');
    assert.strictEqual(Search.searchTongjianCatalog('苏秦', catalog)[0].personId, 'su_qin');
    assert.strictEqual(Search.searchTongjianCatalog('公孙衍', catalog)[0].personId, 'gongsun_yan');
    assert.strictEqual(Search.searchTongjianCatalog('孟尝君', catalog)[0].personId, 'tian_wen_mengchang');
    const tianWenHits = Search.searchTongjianCatalog('田文', catalog)
      .filter((h) => h.tongjianKind === 'tj_person')
      .map((h) => h.personId);
    assert(
      tianWenHits.includes('tian_wen_wei') && tianWenHits.includes('tian_wen_mengchang'),
      `Search "田文" must return both tian_wen_wei and tian_wen_mengchang, got: ${JSON.stringify(tianWenHits)}`
    );
    assert.strictEqual(Search.searchTongjianCatalog('三家分晋', catalog)[0].beatId, 'tj_v001_b01');
    assert.strictEqual(Search.searchTongjianCatalog('桂陵之战', catalog)[0].beatId, 'tj_v002_b13');
    assert.strictEqual(Search.searchTongjianCatalog('丹阳之战', catalog)[0].beatId, 'tj_v003_b09');
    assert.strictEqual(Search.searchTongjianCatalog('胡服骑射', catalog)[0].beatId, 'tj_v003_b14');
    assert.strictEqual(Search.searchTongjianCatalog('伊阙', catalog)[0].beatId, 'tj_v004_b05');
    assert.strictEqual(Search.searchTongjianCatalog('乐毅五国破齐', catalog)[0].beatId, 'tj_v004_b14');
    assert.strictEqual(Search.searchTongjianCatalog('完璧归赵', catalog)[0].beatId, 'tj_v004_b15');
    assert.strictEqual(Search.searchTongjianCatalog('田单复齐', catalog)[0].beatId, 'tj_v004_b19');
    assert.strictEqual(Search.searchTongjianCatalog('白起拔郢', catalog)[0].beatId, 'tj_v004_b20');
    assert.strictEqual(Search.searchTongjianCatalog('华阳之战', catalog)[0].beatId, 'tj_v004_b25');
    assert.strictEqual(Search.searchTongjianCatalog('阏与之战', catalog)[0].beatId, 'tj_v005_b03');
    assert.strictEqual(Search.searchTongjianCatalog('触龙说赵太后', catalog)[0].beatId, 'tj_v005_b08');
    assert.strictEqual(Search.searchTongjianCatalog('长平之战', catalog)[0].beatId, 'tj_v005_b12');
    assert.strictEqual(Search.searchTongjianCatalog('窃符救赵', catalog)[0].beatId, 'tj_v005_b14');
    assert.strictEqual(Search.searchTongjianCatalog('奇货可居', catalog)[0].beatId, 'tj_v005_b15');
    assert.strictEqual(Search.searchTongjianCatalog('秦灭西周', catalog)[0].beatId, 'tj_v005_b16');
    assert.strictEqual(Search.searchTongjianCatalog('郑国渠', catalog)[0].beatId, 'tj_v006_b10');
    assert.strictEqual(Search.searchTongjianCatalog('谏逐客书', catalog)[0].beatId, 'tj_v006_b19');
    assert.strictEqual(Search.searchTongjianCatalog('内史腾灭韩', catalog)[0].beatId, 'tj_v006_b26');
    assert.strictEqual(Search.searchTongjianCatalog('王翦灭赵', catalog)[0].beatId, 'tj_v006_b28');
    assert.strictEqual(Search.searchTongjianCatalog('荆轲刺秦', catalog)[0].beatId, 'tj_v007_b01');
    assert.strictEqual(Search.searchTongjianCatalog('灭齐一统', catalog)[0].beatId, 'tj_v007_b07');
    assert.strictEqual(Search.searchTongjianCatalog('博浪沙', catalog)[0].beatId, 'tj_v007_b10');
    assert.strictEqual(Search.searchTongjianCatalog('沙丘之谋', catalog)[0].beatId, 'tj_v007_b17');
    assert.strictEqual(Search.searchTongjianCatalog('大泽乡起义', catalog)[0].beatId, 'tj_v007_b18');
    assert.strictEqual(Search.searchTongjianCatalog('张楚', catalog)[0].factionId, 'chu_zhangchu');
    assert.strictEqual(Search.searchTongjianCatalog('司马错', catalog)[0].personId, 'sima_cuo');
    assert.strictEqual(Search.searchTongjianCatalog('平原君', catalog)[0].personId, 'zhao_sheng_pingyuan');
    assert.strictEqual(Search.searchTongjianCatalog('宣太后', catalog)[0].personId, 'xuan_taihou');
    assert.strictEqual(Search.searchTongjianCatalog('乐毅', catalog)[0].personId, 'yue_yi');
    assert.strictEqual(Search.searchTongjianCatalog('甘茂', catalog)[0].personId, 'gan_mao');
    assert.strictEqual(Search.searchTongjianCatalog('白起', catalog)[0].personId, 'bai_qi');
    assert.strictEqual(Search.searchTongjianCatalog('廉颇', catalog)[0].personId, 'lian_po');
    assert.strictEqual(Search.searchTongjianCatalog('蔺相如', catalog)[0].personId, 'lin_xiangru');
    assert.strictEqual(Search.searchTongjianCatalog('田单', catalog)[0].personId, 'tian_dan');
    assert.strictEqual(Search.searchTongjianCatalog('信陵君', catalog)[0].personId, 'wei_wuji_xinling');
    assert.strictEqual(Search.searchTongjianCatalog('春申君', catalog)[0].personId, 'huang_xie_chunshen');
    assert.strictEqual(Search.searchTongjianCatalog('范雎', catalog)[0].personId, 'fan_ju');
    assert.strictEqual(Search.searchTongjianCatalog('赵奢', catalog)[0].personId, 'zhao_she');
    assert.strictEqual(Search.searchTongjianCatalog('赵括', catalog)[0].personId, 'zhao_kuo');
    assert.strictEqual(Search.searchTongjianCatalog('触龙', catalog)[0].personId, 'chu_long');
    assert.strictEqual(Search.searchTongjianCatalog('毛遂', catalog)[0].personId, 'mao_sui');
    assert.strictEqual(Search.searchTongjianCatalog('吕不韦', catalog)[0].personId, 'lu_buwei');
    assert.strictEqual(Search.searchTongjianCatalog('秦始皇', catalog)[0].personId, 'qin_shihuang');
    assert.strictEqual(Search.searchTongjianCatalog('李牧', catalog)[0].personId, 'li_mu');
    assert.strictEqual(Search.searchTongjianCatalog('李斯', catalog)[0].personId, 'li_si');
    assert.strictEqual(Search.searchTongjianCatalog('王翦', catalog)[0].personId, 'wang_jian');
    assert.strictEqual(Search.searchTongjianCatalog('韩非', catalog)[0].personId, 'han_fei');
    assert.strictEqual(Search.searchTongjianCatalog('荆轲', catalog)[0].personId, 'jing_ke');
    assert.strictEqual(Search.searchTongjianCatalog('内史腾', catalog)[0].personId, 'neishi_teng');
    assert.strictEqual(Search.searchTongjianCatalog('郑国', catalog)[0].personId, 'zheng_guo');
    assert.strictEqual(Search.searchTongjianCatalog('王贲', catalog)[0].personId, 'wang_ben');
    assert.strictEqual(Search.searchTongjianCatalog('蒙恬', catalog)[0].personId, 'meng_tian');
    assert.strictEqual(Search.searchTongjianCatalog('赵高', catalog)[0].personId, 'zhao_gao');
    assert.strictEqual(Search.searchTongjianCatalog('张良', catalog)[0].personId, 'zhang_liang');
    assert.strictEqual(Search.searchTongjianCatalog('徐巿', catalog)[0].personId, 'xu_fu');
    assert.strictEqual(Search.searchTongjianCatalog('徐福', catalog)[0].personId, 'xu_fu');
    assert.strictEqual(Search.searchTongjianCatalog('陈胜', catalog)[0].personId, 'chen_sheng');
    assert.strictEqual(Search.searchTongjianCatalog('陈涉', catalog)[0].personId, 'chen_sheng');
    assert.strictEqual(Search.searchTongjianCatalog('章邯', catalog)[0].personId, 'zhang_han');
    assert.strictEqual(Search.searchTongjianCatalog('项羽', catalog)[0].personId, 'xiang_yu');
    assert.strictEqual(Search.searchTongjianCatalog('刘邦', catalog)[0].personId, 'liu_bang');
    assert.strictEqual(Search.searchTongjianCatalog('沛公', catalog)[0].personId, 'liu_bang');
    assert.strictEqual(Search.searchTongjianCatalog('萧何', catalog)[0].personId, 'xiao_he');
    assert.strictEqual(Search.searchTongjianCatalog('周巿', catalog)[0].personId, 'zhou_fu');
    assert.strictEqual(Search.searchTongjianCatalog('田儋', catalog)[0].personId, 'tian_dan_qi_rebel');
    assert.strictEqual(Search.searchTongjianCatalog('田齐', catalog)[0].factionId, 'qi');
    assert.strictEqual(Search.searchTongjianCatalog('井陉', catalog)[0].beatId, 'tj_v010_b01');
    assert.strictEqual(Search.searchTongjianCatalog('李左车', catalog)[0].personId, 'li_zuoche');
    assert.strictEqual(Search.searchTongjianCatalog('蒯通', catalog)[0].personId, 'kuai_tong');
    assert.strictEqual(Search.searchTongjianCatalog('蒯彻', catalog)[0].personId, 'kuai_tong');
    assert.strictEqual(Search.searchTongjianCatalog('纪信', catalog)[0].personId, 'ji_xin');
    assert.strictEqual(Search.searchTongjianCatalog('周苛', catalog)[0].personId, 'zhou_ke');
    assert.strictEqual(Search.searchTongjianCatalog('龙且', catalog)[0].personId, 'long_ju');
    assert.strictEqual(Search.searchTongjianCatalog('鸿沟', catalog)[0].beatId, 'tj_v010_b10');
    assert.strictEqual(Search.searchTongjianCatalog('三秦', catalog)[0].factionId, 'sanqin');
    assert.strictEqual(Search.searchTongjianCatalog('赵代', catalog)[0].factionId, 'dai');
    const xiongnuHits = Search.searchTongjianCatalog('匈奴', catalog);
    assert(
      xiongnuHits[0] &&
        xiongnuHits[0].tongjianKind === 'tj_faction' &&
        xiongnuHits[0].factionId === 'xiongnu' &&
        xiongnuHits[0].score >= 160,
      `Search "匈奴" must rank tj_faction xiongnu at rank 0 (score >= 160), got: ${JSON.stringify(
        xiongnuHits.slice(0, 4).map((h) => ({ kind: h.tongjianKind, id: h.factionId || h.beatId || h.personId, score: h.score }))
      )}`
    );
    assert.strictEqual(Search.searchTongjianCatalog('汉', catalog)[0].factionId, 'han_empire');
    assert.strictEqual(Search.searchTongjianCatalog('秦', catalog)[0].factionId, 'qin');
    assert.strictEqual(Search.searchTongjianCatalog('西楚', catalog)[0].factionId, 'chu_xichu');
    assert.strictEqual(Search.searchTongjianCatalog('南越', catalog)[0].factionId, 'nanyue');
    assert.strictEqual(Search.searchTongjianCatalog('韩信', catalog)[0].personId, 'han_xin');
    const wangLingHits = Search.searchTongjianCatalog('王陵', catalog)
      .filter((h) => h.tongjianKind === 'tj_person')
      .map((h) => h.personId);
    assert(
      wangLingHits.includes('wang_ling_qin') && wangLingHits.includes('wang_ling_han'),
      `Search "王陵" must return both wang_ling_qin and wang_ling_han, got: ${JSON.stringify(wangLingHits)}`
    );
    assert.strictEqual(Search.searchTongjianCatalog('冒顿', catalog)[0].personId, 'modu_chanyu');
    assert.strictEqual(Search.searchTongjianCatalog('闽越', catalog)[0].factionId, 'minyue');
    assert.strictEqual(Search.searchTongjianCatalog('东瓯', catalog)[0].factionId, 'minyue');
    assert.strictEqual(Search.searchTongjianCatalog('垓下', catalog)[0].beatId, 'tj_v011_b01');
    assert(
      Search.searchTongjianCatalog('白登', catalog).some((h) => h.beatId === 'tj_v011_b09'),
      'Search "白登" must include tj_v011_b09'
    );
    assert.strictEqual(Search.searchTongjianCatalog('白登之围', catalog)[0].beatId, 'tj_v011_b09');
    assert.strictEqual(Search.searchTongjianCatalog('陆贾', catalog)[0].personId, 'lu_jia');
    assert.strictEqual(Search.searchTongjianCatalog('赵佗', catalog)[0].personId, 'zhao_tuo');
    assert.strictEqual(Search.searchTongjianCatalog('萧规曹随', catalog)[0].beatId, 'tj_v012_b14');
    assert.strictEqual(Search.searchTongjianCatalog('曹参', catalog)[0].personId, 'cao_can');
    assert(
      Search.searchTongjianCatalog('曹参', catalog).some((h) => h.beatId === 'tj_v012_b14'),
      'Search "曹参" must include tj_v012_b14'
    );
    const zhulvHits = Search.searchTongjianCatalog('诸吕', catalog);
    assert(
      zhulvHits[0] && (zhulvHits[0].beatId === 'tj_v013_b09' || zhulvHits[0].beatId === 'tj_v013_b08'),
      `Search "诸吕" top hit must be tj_v013_b09 or tj_v013_b08, got: ${JSON.stringify(zhulvHits.slice(0, 2).map((h) => h.beatId || h.factionId || h.personId))}`
    );
    assert.strictEqual(Search.searchTongjianCatalog('张释之', catalog)[0].personId, 'zhang_shizhi');
    assert(
      Search.searchTongjianCatalog('治安策', catalog).slice(0, 2).some((h) => h.beatId === 'tj_v014_b07'),
      'Search "治安策" must include tj_v014_b07 in top-2 hits'
    );
    assert.strictEqual(Search.searchTongjianCatalog('中行说', catalog)[0].personId, 'zhonghang_yue');
    assert.strictEqual(Search.searchTongjianCatalog('薄昭', catalog)[0].personId, 'bo_zhao');
    assert.strictEqual(Search.searchTongjianCatalog('老上单于', catalog)[0].personId, 'laoshang_chanyu');
    assert.strictEqual(Search.searchTongjianCatalog('晁错', catalog)[0].personId, 'chao_cuo');
    assert.strictEqual(Search.searchTongjianCatalog('缇萦', catalog)[0].personId, 'chunyu_tiying');
    assert.strictEqual(Search.searchTongjianCatalog('细柳', catalog)[0].beatId, 'tj_v015_b13');
    const qiguoHits = Search.searchTongjianCatalog('七国', catalog);
    assert(
      qiguoHits[0] && (qiguoHits[0].beatId === 'tj_v016_b02' || qiguoHits[0].beatId === 'tj_v016_b04'),
      `Search "七国" top hit must be tj_v016_b02 or tj_v016_b04, got: ${JSON.stringify(qiguoHits.slice(0, 3).map((h) => h.beatId || h.factionId || h.personId))}`
    );
    assert.strictEqual(Search.searchTongjianCatalog('周亚夫', catalog)[0].personId, 'zhou_yafu');
    assert.strictEqual(Search.searchTongjianCatalog('李广', catalog)[0].personId, 'li_guang');
    assert.strictEqual(Search.searchTongjianCatalog('汉武帝', catalog)[0].personId, 'liu_che_wu');
    assert.strictEqual(Search.searchTongjianCatalog('军臣单于', catalog)[0].personId, 'junchen_chanyu');
    assert.strictEqual(
      Search.searchTongjianCatalog('子夏', catalog, { excludedPeople: new Set(['libai']) }).length,
      0,
      'excludedPeople must yield 0 Tongjian search results'
    );
    const merged = Search.mergeSearchResults(
      [{ tongjianKind: 'tj_person', kind: 'person', titleZh: '卜商', score: 150 }],
      [{ kind: 'quiz', titleZh: 'Quiz', score: 200 }],
      12
    );
    assert(merged.every((item) => item.kind !== 'quiz'), 'quiz item leaked in mergeSearchResults');

    assert.strictEqual(Reader.STORAGE_KEY, 'tongjian_reader_state_v1', 'Unexpected Reader.STORAGE_KEY');
    assert.strictEqual(Reader.stepYear(-1, 1), 1, 'stepYear(-1, 1) must skip year 0 to 1');
    assert.strictEqual(Reader.stepYear(1, -1), -1, 'stepYear(1, -1) must skip year 0 to -1');
    assert.strictEqual(Reader.stepYear(-403, 10), -393, 'stepYear(-403, 10) must step +10 years');
    assert.strictEqual(Reader.stepYear(-393, -10), -403, 'stepYear(-393, -10) must step -10 years');
    assert.strictEqual(Reader.stepYear(-5, 10), 6, 'stepYear(-5, 10) must skip year 0 across BCE->CE');
    assert.strictEqual(Reader.stepYear(5, -10), -6, 'stepYear(5, -10) must skip year 0 across CE->BCE');
    assert.strictEqual(Reader.stepYear(-403, -10, -403, 2026), -403, 'stepYear must clamp at minYear');
    assert.strictEqual(Reader.stepYear(2020, 10, -403, 2026), 2026, 'stepYear must clamp at maxYear');
    assert.deepStrictEqual(Reader.parseBeatDeepLink('#beat=tj_v002_b14'), {
      beatId: 'tj_v002_b14',
      volume: null,
      year: null,
    });
    assert.deepStrictEqual(Reader.parseBeatDeepLink('?vol=2'), { beatId: null, volume: 2, year: null });
    assert.deepStrictEqual(Reader.parseBeatDeepLink('?year=-368'), { beatId: null, volume: null, year: -368 });
    assert.deepStrictEqual(Reader.parseBeatDeepLink('#year=-316'), { beatId: null, volume: null, year: -316 });
    assert.deepStrictEqual(Reader.parseBeatDeepLink('#beat=<script>alert(1)</script>'), {
      beatId: null,
      volume: null,
      year: null,
    });
    assert.deepStrictEqual(Reader.parseBeatDeepLink('#beat=%E0%A4%A'), { beatId: null, volume: null, year: null });
    assert.strictEqual(Reader.formatBeatDeepLinkHash('tj_v002_b14'), '#beat=tj_v002_b14');
    assert.strictEqual(Reader.formatBeatDeepLinkHash('bad<script>'), '');

    const bootFromYearBeat = Reader.resolveBootTarget({
      hash: '',
      search: '?year=-368',
      storedState: null,
      catalog: CatalogData.VOLUMES_CATALOG,
      beatById: CatalogData.BEAT_BY_ID,
      beatsIndex: CatalogData.BEATS_INDEX,
      defaultUrl: Reader.DEFAULT_DEMO_URL,
    });
    assert.strictEqual(bootFromYearBeat.source, 'url');
    assert.strictEqual(bootFromYearBeat.volumeUrl, 'data/tongjian/vol_002.json');
    assert.strictEqual(bootFromYearBeat.targetBeatId, 'tj_v002_b01');

    const bootFromNonBeatYear = Reader.resolveBootTarget({
      hash: '',
      search: '?year=1000',
      storedState: null,
      catalog: CatalogData.VOLUMES_CATALOG,
      beatById: CatalogData.BEAT_BY_ID,
      beatsIndex: CatalogData.BEATS_INDEX,
      defaultUrl: Reader.DEFAULT_DEMO_URL,
    });
    assert.strictEqual(bootFromNonBeatYear.source, 'url');
    assert.strictEqual(bootFromNonBeatYear.syncMapOnBoot, false, 'Non-Tongjian ?year= must not clobber upstream map');

    const sampleBeat = beatById.get('tj_v001_b01');
    const sampleMatchers = Reader.buildBeatPersonMatchers(sampleBeat, personById);
    const compiledSample = Reader.compileEntityMatcher(sampleBeat.places, sampleMatchers.matchers, sampleMatchers.skipForms);
    const sampleSegText = sampleBeat.segments.find((s) => s.type === 'text' && s.content.length > 20).content;
    assert.strictEqual(
      Reader.highlightEntitiesInText(sampleSegText, sampleBeat.places, sampleMatchers.matchers, sampleMatchers.skipForms, null, compiledSample),
      Reader.highlightEntitiesInText(sampleSegText, sampleBeat.places, sampleMatchers.matchers, sampleMatchers.skipForms),
      'Hoisted compileEntityMatcher output must match direct highlightEntitiesInText'
    );

    const v1b04 = beatById.get('tj_v001_b04');
    assert(
      (v1b04.arrows || []).some((a) => a.faction === '赵' && a.fromPlace === '中牟'),
      'tj_v001_b04 (-400) Zhao arrow must originate from 中牟 (not anachronistic 邯郸)'
    );
    const v1b22 = beatById.get('tj_v001_b22');
    assert(
      (v1b22.arrows || []).some((a) => a.faction === '韩' && a.fromPlace === '阳翟'),
      'tj_v001_b22 (-378) Han arrow must originate from 阳翟 (not anachronistic 新郑)'
    );
    const v5b12Text = (beatById.get('tj_v005_b12').segments || []).map((s) => s.content || '').join('');
    assert(v5b12Text.includes('亡一裨将、四尉') && !v5b12Text.includes('止一裨将'), 'tj_v005_b12 must read 亡一裨将、四尉');
    for (const { data: volObj } of liveVolumes) {
      if (volObj.volume < 4) continue;
      for (const b of volObj.beats) {
        const segText = (b.segments || []).map((s) => s.content || '').join('');
        assert(!segText.includes('□') && !segText.includes('\ufffd'), `Unresolved OCR box/replacement glyph in ${b.id} segments`);
        const tr = b.translation || '';
        assert(!/[\u4e00-\u9fff][ \t]+[\u4e00-\u9fff]/.test(tr), `Stray CJK space in ${b.id} translation`);
        assert(!/[a-zA-Z\u00C0-\u024F]/.test(tr), `Stray Latin/pinyin character in ${b.id} translation`);
        assert(!tr.includes('、、'), `Dropped-char double comma in ${b.id} translation`);
      }
    }
    const v6b01 = renderBeatTags(beatById.get('tj_v006_b01'), personById);
    assert(!v6b01.tags.some((t) => t.id === 'chu_long'), 'tj_v006_b01 曹触龙 must NOT mislink to chu_long');
    assert(v6b01.html.includes('曹触龙断于军'), 'tj_v006_b01 曹触龙断于军 must remain unsplit plain text');
    assert(!(beatById.get('tj_v004_b14').translation || '').includes('封乐为昌国君'), 'tj_v004_b14 must read 乐毅');
    assert(!(beatById.get('tj_v004_b15').translation || '').includes('杀王之乱'), 'tj_v004_b15 must read 杀湣王之乱');
    assert(!(beatById.get('tj_v004_b21').translation || '').includes('魏安王'), 'tj_v004_b21 must read 魏安厘王');

    const parsedStored = Reader.parseStoredReaderState(
      '{"version":1,"beatId":"tj_v002_b14","volumeUrl":"data/tongjian/vol_002.json","translationExpanded":true}'
    );
    assert.deepStrictEqual(parsedStored, {
      version: 1,
      beatId: 'tj_v002_b14',
      volumeUrl: 'data/tongjian/vol_002.json',
      translationExpanded: true,
    });
    assert.strictEqual(Reader.parseStoredReaderState('{invalid-json'), null, 'Malformed JSON must return null');
    assert.strictEqual(
      Reader.parseStoredReaderState(
        '{"version":2,"beatId":"tj_v002_b14","volumeUrl":"data/tongjian/vol_002.json","translationExpanded":true}'
      ),
      null,
      'Unsupported storage schema version must return null'
    );
    assert.strictEqual(
      Reader.parseStoredReaderState(
        '{"version":1,"beatId":"tj_v002_b14","volumeUrl":"https://evil.example/vol.json","translationExpanded":false}'
      ),
      null,
      'External/invalid volumeUrl must return null'
    );

    const storedV2 = {
      version: 1,
      beatId: 'tj_v002_b06',
      volumeUrl: 'data/tongjian/vol_002.json',
      translationExpanded: true,
    };
    const bootFromUrl = Reader.resolveBootTarget({
      hash: '#beat=tj_v002_b14',
      search: '',
      storedState: storedV2,
      catalog: CatalogData.VOLUMES_CATALOG,
      beatById: CatalogData.BEAT_BY_ID,
      defaultUrl: Reader.DEFAULT_DEMO_URL,
    });
    assert.strictEqual(bootFromUrl.source, 'url');
    assert.strictEqual(bootFromUrl.volumeUrl, 'data/tongjian/vol_002.json');
    assert.strictEqual(bootFromUrl.targetBeatId, 'tj_v002_b14');
    assert.strictEqual(bootFromUrl.translationExpanded, true, 'URL deep-link boot must preserve stored translationExpanded');

    const bootFromStorage = Reader.resolveBootTarget({
      hash: '',
      search: '',
      storedState: storedV2,
      catalog: CatalogData.VOLUMES_CATALOG,
      beatById: CatalogData.BEAT_BY_ID,
      defaultUrl: Reader.DEFAULT_DEMO_URL,
    });
    assert.strictEqual(bootFromStorage.source, 'storage');
    assert.strictEqual(bootFromStorage.volumeUrl, 'data/tongjian/vol_002.json');
    assert.strictEqual(bootFromStorage.targetBeatId, 'tj_v002_b06');
    assert.strictEqual(bootFromStorage.translationExpanded, true);

    const bootDefault = Reader.resolveBootTarget({
      hash: '',
      search: '',
      storedState: null,
      catalog: CatalogData.VOLUMES_CATALOG,
      beatById: CatalogData.BEAT_BY_ID,
      defaultUrl: Reader.DEFAULT_DEMO_URL,
    });
    assert.strictEqual(bootDefault.source, 'default');
    assert.strictEqual(bootDefault.volumeUrl, Reader.DEFAULT_DEMO_URL);
    assert.strictEqual(bootDefault.targetBeatId, '');
    assert.strictEqual(bootDefault.translationExpanded, false);

    const vol1Spec = CatalogData.VOLUMES_CATALOG[0];
    const vol2Spec = CatalogData.VOLUMES_CATALOG[1];
    const lastSpec = CatalogData.VOLUMES_CATALOG[CatalogData.VOLUMES_CATALOG.length - 1];
    assert.deepStrictEqual(
      Reader.resolveCrossVolumeStep({
        direction: 1,
        currentIndex: 0,
        beatCount: vol1Spec.beatCount,
        volumeUrl: vol1Spec.url,
        catalog: CatalogData.VOLUMES_CATALOG,
      }),
      { kind: 'beat', index: 1 }
    );
    assert.deepStrictEqual(
      Reader.resolveCrossVolumeStep({
        direction: 1,
        currentIndex: vol1Spec.beatCount - 1,
        beatCount: vol1Spec.beatCount,
        volumeUrl: vol1Spec.url,
        catalog: CatalogData.VOLUMES_CATALOG,
      }),
      { kind: 'volume', volumeUrl: vol2Spec.url, volumeNumber: vol2Spec.volume, targetPosition: 'first' }
    );
    assert.deepStrictEqual(
      Reader.resolveCrossVolumeStep({
        direction: -1,
        currentIndex: 0,
        beatCount: vol2Spec.beatCount,
        volumeUrl: vol2Spec.url,
        catalog: CatalogData.VOLUMES_CATALOG,
      }),
      { kind: 'volume', volumeUrl: vol1Spec.url, volumeNumber: vol1Spec.volume, targetPosition: 'last' }
    );
    assert.deepStrictEqual(
      Reader.resolveCrossVolumeStep({
        direction: -1,
        currentIndex: 0,
        beatCount: vol1Spec.beatCount,
        volumeUrl: vol1Spec.url,
        catalog: CatalogData.VOLUMES_CATALOG,
      }),
      { kind: 'none' }
    );
    assert.deepStrictEqual(
      Reader.resolveCrossVolumeStep({
        direction: 1,
        currentIndex: lastSpec.beatCount - 1,
        beatCount: lastSpec.beatCount,
        volumeUrl: lastSpec.url,
        catalog: CatalogData.VOLUMES_CATALOG,
      }),
      { kind: 'none' }
    );
    assert.deepStrictEqual(
      Reader.resolveCrossVolumeStep({
        direction: -1,
        currentIndex: 0,
        beatCount: 5,
        volumeUrl: vol2Spec.url,
        isCustomVolume: true,
        catalog: CatalogData.VOLUMES_CATALOG,
      }),
      { kind: 'none' }
    );
    assert.deepStrictEqual(
      Reader.resolveCrossVolumeStep({
        direction: 1,
        currentIndex: 4,
        beatCount: 5,
        volumeUrl: vol1Spec.url,
        isCustomVolume: true,
        catalog: CatalogData.VOLUMES_CATALOG,
      }),
      { kind: 'none' }
    );

    assert(
      CatalogData.FACTION_TINTS &&
        CatalogData.FACTION_TINTS.chu_zhangchu &&
        CatalogData.FACTION_TINTS.chu_xichu &&
        CatalogData.FACTION_TINTS.han_empire &&
        CatalogData.FACTION_TINTS.xiongnu &&
        CatalogData.FACTION_TINTS.minyue,
      'CatalogData.FACTION_TINTS must expose unified Qin/Chu-Han/Western Han palette'
    );
    assert.strictEqual(
      Object.keys(CatalogData.BEAT_BY_ID).length,
      CatalogData.BEATS_INDEX.length,
      'Derived BEAT_BY_ID length must match BEATS_INDEX'
    );

    const scopedPersons = new Map([
      [
        'chen_sheng_mock',
        {
          id: 'chen_sheng_mock',
          canonicalName: '陈胜',
          factionId: 'chu_zhangchu',
          autoMatchForms: ['陈胜'],
          activeVolumes: [8],
        },
      ],
    ]);
    const v1Matchers = Reader.buildBeatPersonMatchers({ volume: 1, persons: [] }, scopedPersons);
    assert.strictEqual(v1Matchers.matchers.length, 0, 'activeVolumes:[8] person must not auto-match in Vol 1');
    const v8Matchers = Reader.buildBeatPersonMatchers({ volume: 8, persons: [] }, scopedPersons);
    assert.strictEqual(v8Matchers.matchers.length, 1, 'activeVolumes:[8] person must auto-match in Vol 8');
    const v1Override = Reader.buildBeatPersonMatchers(
      { volume: 1, persons: [{ personId: 'chen_sheng_mock', surfaceForms: ['陈胜'] }] },
      scopedPersons
    );
    assert.strictEqual(v1Override.matchers.length, 1, 'Explicit beat.persons override must work across activeVolumes');

    const poly = [
      [114, 34],
      [115, 34],
      [115, 35],
    ];
    const mockVol8 = [
      { id: 'v8_1', year: -209, territoryPatches: [{ id: 'p_daze', mode: 'polygon', fromFaction: '秦', toFaction: '张楚', polygon: poly }] },
      { id: 'v8_2', year: -209, territoryPatches: [{ id: 'p_zhao', mode: 'polygon', fromFaction: '秦', toFaction: '赵', polygon: poly }] },
      { id: 'v8_3', year: -209, territoryPatches: [{ id: 'p_qi', mode: 'polygon', fromFaction: '秦', toFaction: '齐', polygon: poly }] },
    ];
    assert.deepStrictEqual(
      Overlay.computeSettledPatches(-209, mockVol8[1], mockVol8).map((p) => p.sourcePatchId),
      ['p_daze'],
      'Same-year earlier beat patch must be settled for later same-year beat'
    );
    assert.deepStrictEqual(
      Overlay.computePreConquestMasks(mockVol8[0], mockVol8).map((p) => p.sourcePatchId),
      ['p_qi', 'p_zhao'],
      'Same-year later beat patches must be anti-spoiler masked farthest-first so nearer event owner wins'
    );
    assert.deepStrictEqual(
      Overlay.buildPolityCutoutPaths(['M0 0L1 1Z', '', 'M0 0L1 1Z', 'M2 2L3 3Z']),
      ['M0 0L1 1Z', 'M2 2L3 3Z'],
      'buildPolityCutoutPaths must deduplicate and drop empty cutout paths'
    );
    const v7Beats = liveVolumes.find((v) => v.spec.volume === 7).data.beats;
    const v7b07 = v7Beats.find((b) => b.id === 'tj_v007_b07');
    const v7b18 = v7Beats.find((b) => b.id === 'tj_v007_b18');
    assert.strictEqual(
      Overlay.computeSettledPatches(-209, v7b18, v7Beats).length,
      0,
      'Vol 7 -209 (Six-State Restoration) must not carry forward pre-209 Qin unification polygons'
    );
    assert.strictEqual(
      Overlay.computeSettledPatches(-221, v7b07, v7Beats).length,
      0,
      'Vol 7 -221 (s_qin_a imperial tint) must not carry forward Warring-States #3d3934 polygons'
    );
    assert.strictEqual(
      Overlay.computePreConquestMasks(v7b07, v7Beats).length,
      0,
      'Vol 7 -221 must not paste prespoiler Hetao/Nanyue/Zhangchu stickers over s_qin_a'
    );

    const v9Beats = liveVolumes.find((v) => v.spec.volume === 9).data.beats;
    const v9b01 = v9Beats.find((b) => b.id === 'tj_v009_b01');
    const v9b02 = v9Beats.find((b) => b.id === 'tj_v009_b02');
    const v9b03 = v9Beats.find((b) => b.id === 'tj_v009_b03');
    assert.strictEqual(v9b01.year, -206, 'tj_v009_b01 chronicle year must stay -206');
    assert.strictEqual(v9b01.baseMapYear, -207, 'tj_v009_b01 must carry baseMapYear === -207');
    assert.strictEqual(v9b02.year, -206, 'tj_v009_b02 chronicle year must stay -206');
    assert.strictEqual(v9b02.baseMapYear, -207, 'tj_v009_b02 must carry baseMapYear === -207');
    assert.strictEqual(Schema.resolveBeatBaseMapYear(v9b01), -207);
    assert.strictEqual(Schema.resolveBeatBaseMapYear(v9b02), -207);
    assert.strictEqual(Schema.resolveBeatBaseMapYear(v9b03), -206);
    assert.strictEqual(Reader.resolveBeatBaseMapYear(v9b01), -207);
    assert.strictEqual(Reader.resolveBeatBaseMapYear(v9b03), -206);
    assert.strictEqual(
      Overlay.computePreConquestMasks(v9b01, v9Beats).filter(
        (m) => m.faction === '三秦' || m.faction === '西楚'
      ).length,
      0,
      'Vol 9 b01 (-207 base map) must emit 0 prespoiler masks from 三秦/西楚'
    );
    assert.deepStrictEqual(
      Overlay.computeSettledPatches(-206, v9b02, v9Beats).map((p) => p.sourcePatchId),
      ['patch_guanzhong_han_206'],
      'Vol 9 b02 (-207 base map) must settle b01 patch_guanzhong_han_206'
    );
    assert.strictEqual(
      Overlay.computeSettledPatches(-206, v9b03, v9Beats).filter(
        (p) =>
          p.sourcePatchId === 'patch_guanzhong_han_206' ||
          p.sourcePatchId === 'patch_xianyang_sack_chu_206'
      ).length,
      0,
      'Vol 9 b03 (-206 base map) must emit 0 stale -207 patches from b01/b02'
    );

    const v8Beats = liveVolumes.find((v) => v.spec.volume === 8).data.beats;
    const v8b07 = v8Beats.find((b) => b.id === 'tj_v008_b07');
    assert.strictEqual(
      Overlay.computeSettledPatches(-207, v8b07, v8Beats).filter((p) => p.conqueredYear === -208).length,
      0,
      'Vol 8 b07 (-207) must not carry forward expired -208 settled patches'
    );

    const v19Beats = liveVolumes.find((v) => v.spec.volume === 19).data.beats;
    const v19b05 = v19Beats.find((b) => b.id === 'tj_v019_b05');
    const v19b08 = v19Beats.find((b) => b.id === 'tj_v019_b08');
    assert.strictEqual(
      Overlay.computePreConquestMasks(v19b05, v19Beats).length,
      0,
      'Vol 19 -121 (tj_v019_b05) must emit 0 prespoiler masks over Han northern border'
    );
    assert.strictEqual(
      (v19b08.territoryPatches || []).filter((p) => p.mode === 'polygon').length,
      0,
      'Vol 19 -119 (tj_v019_b08 Mobei campaign) must not draw permanent north-of-Great-Wall annexation polygons'
    );
    for (const volNum of [17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64]) {
      const vb = liveVolumes.find((v) => v.spec.volume === volNum).data.beats;
      for (const beat of vb) {
        assert.strictEqual(
          Overlay.computePreConquestMasks(beat, vb).length,
          0,
          `Vol ${volNum} ${beat.id} (${beat.year}) must emit 0 redundant prespoiler masks (upstream s_xihan snapshots already cover borders)`
        );
        assert.strictEqual(
          Overlay.computeSettledPatches(beat.year, beat, vb).length,
          0,
          `Vol ${volNum} ${beat.id} (${beat.year}) must emit 0 stale settled polygons (raids/floods/canals must not linger)`
        );
        if (beat.year >= -119) {
          const staleCourt = (beat.places || []).find((pl) => pl && pl.name === '单于庭');
          assert.strictEqual(
            Boolean(staleCourt),
            false,
            `Vol ${volNum} ${beat.id} (${beat.year}) must use 漠北单于庭 (north of Gobi) after -119 Mobei withdrawal, not 40.9N 单于庭`
          );
          const mobeiCourt = (beat.places || []).find((pl) => pl && pl.name === '漠北单于庭');
          if (mobeiCourt) {
            const c = mobeiCourt.coord || mobeiCourt.resolvedCoord;
            assert(
              Array.isArray(c) && c[1] >= 45.0,
              `Vol ${volNum} ${beat.id} 漠北单于庭 latitude must be >= 45.0N (north of Gobi), got ${JSON.stringify(c)}`
            );
          }
        }
      }
    }
    const v10Beats = liveVolumes.find((v) => v.spec.volume === 10).data.beats;
    const v10b08 = v10Beats.find((b) => b.id === 'tj_v010_b08');
    assert.strictEqual(
      Overlay.computeSettledPatches(-203, v10b08, v10Beats).some(
        (p) => p.id === 'settled_patch_jingxing_zhao_han_204' || p.sourcePatchId === 'patch_jingxing_zhao_han_204'
      ),
      false,
      'Vol 10 b08 (-203) must not carry forward expired settled_patch_jingxing_zhao_han_204'
    );

    assert.deepStrictEqual(Overlay.splitParentheticalCaption('楚(怀王·项羽)'), {
      main: '楚',
      sub: '(怀王·项羽)',
    });
    assert.deepStrictEqual(Overlay.splitParentheticalCaption('楚(张楚·怀王)'), {
      main: '楚',
      sub: '(张楚·怀王)',
    });
    assert.deepStrictEqual(Overlay.splitParentheticalCaption('楚（怀王 · 项羽）'), {
      main: '楚',
      sub: '（怀王 · 项羽）',
    });
    assert.strictEqual(Overlay.splitParentheticalCaption('周(东)'), null);
    assert.strictEqual(Overlay.splitParentheticalCaption('秦'), null);

    const holeSquare = {
      type: 'Polygon',
      coordinates: [
        [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
          [0, 0],
        ],
        [
          [3, 3],
          [7, 3],
          [7, 7],
          [3, 7],
          [3, 3],
        ],
      ],
    };
    assert.strictEqual(Overlay.pointInGeoShape(1.5, 1.5, holeSquare), true);
    assert.strictEqual(Overlay.pointInGeoShape(5, 5, holeSquare), false);
    assert.strictEqual(Overlay.pointInGeoShape(-1, 5, holeSquare), false);

    const makeAtlasProjector = () => {
      const RAD_TO_DEG = 180 / Math.PI;
      const DEG_TO_RAD = Math.PI / 180;
      const bounds = { west: 66, east: 142, south: 14, north: 55 };
      const latToMerc = (lat) => Math.log(Math.tan(Math.PI * 0.25 + (Math.max(-85, Math.min(85, lat)) * DEG_TO_RAD) * 0.5));
      const northMerc = latToMerc(bounds.north);
      const spanLng = bounds.east - bounds.west;
      const spanLat = (northMerc - latToMerc(bounds.south)) * RAD_TO_DEG;
      const scale = Math.min(1000 / spanLng, 700 / spanLat);
      const padX = (1000 - spanLng * scale) * 0.5;
      const padY = (700 - spanLat * scale) * 0.5;
      return {
        toScreen(lng, lat) {
          return [(lng - bounds.west) * scale + padX, (northMerc - latToMerc(lat)) * RAD_TO_DEG * scale + padY];
        },
        toGeo(x, y) {
          const lng = (x - padX) / scale + bounds.west;
          const merc = northMerc - (y - padY) / (scale * RAD_TO_DEG);
          return [lng, (2 * Math.atan(Math.exp(merc)) - Math.PI * 0.5) * RAD_TO_DEG];
        },
      };
    };
    const atlasProj = makeAtlasProjector();
    for (const [snapFile, expectedChuTitle] of [
      ['data/atlas/qin/s_qin_c.geojson', '楚（张楚 · 怀王）'],
      ['data/atlas/qin/s_qin_d.geojson', '楚（怀王 · 项羽）'],
    ]) {
      const snapGeo = readJson(snapFile);
      const domFeats = snapGeo.features.filter(
        (f) => f && f.properties && ['main', 'rival', 'protectorate'].includes(f.properties.role)
      );
      const chuFeat = domFeats.find((f) => f.properties.title === expectedChuTitle);
      const qinFeat = domFeats.find((f) => f.properties.title === '秦');
      assert(chuFeat && qinFeat, `${snapFile}: missing Chu or Qin feature`);
      const chuAnchor = chuFeat.properties.anchor;
      const qinAnchor = qinFeat.properties.anchor;
      assert.strictEqual(Overlay.pointInGeoShape(chuAnchor[0], chuAnchor[1], chuFeat.geometry), true);
      assert.strictEqual(Overlay.pointInGeoShape(qinAnchor[0], qinAnchor[1], chuFeat.geometry), false);
      assert.strictEqual(Overlay.pointInGeoShape(qinAnchor[0], qinAnchor[1], qinFeat.geometry), true);

      const rivalShapes = domFeats.filter((f) => f !== chuFeat).map((f) => f.geometry);
      const [cx, cy] = atlasProj.toScreen(chuAnchor[0], chuAnchor[1]);

      // Unstacked wide box bleeds west into Qin at anchor and must relocate cleanly with 0 Qin hits
      const unstackedRes = Overlay.findContainedPolityLabelPos({
        shape: chuFeat.geometry,
        rivalShapes,
        projector: atlasProj,
        cx,
        cy,
        halfW: 48,
        halfH: 9,
      });
      assert.strictEqual(unstackedRes.moved, true, `${snapFile}: unstacked Chu caption must move out of Qin`);
      assert.strictEqual(unstackedRes.rivalHits, 0, `${snapFile}: unstacked Chu caption still touches rival`);
      assert.strictEqual(unstackedRes.outsideHits, 0, `${snapFile}: unstacked Chu caption still leaves Chu`);

      // Wrapped 2-line overview box must also relocate to 0 Qin hits and 0 outside hits
      const wrappedRes = Overlay.findContainedPolityLabelPos({
        shape: chuFeat.geometry,
        rivalShapes,
        projector: atlasProj,
        cx,
        cy,
        halfW: 35,
        halfH: 18,
      });
      assert.strictEqual(wrappedRes.moved, true, `${snapFile}: wrapped overview Chu caption must shift east of Qin border`);
      assert.strictEqual(wrappedRes.rivalHits, 0, `${snapFile}: wrapped Chu caption touches Qin`);
      assert.strictEqual(wrappedRes.outsideHits, 0, `${snapFile}: wrapped Chu caption leaves Chu`);
      for (const dx of [-35 * 0.92, 0, 35 * 0.92]) {
        for (const dy of [-18 * 0.75, 0, 18 * 0.75]) {
          const [lng, lat] = atlasProj.toGeo(wrappedRes.x + dx, wrappedRes.y + dy);
          assert.strictEqual(
            Overlay.pointInGeoShape(lng, lat, qinFeat.geometry),
            false,
            `${snapFile}: sample point (${dx.toFixed(1)}, ${dy.toFixed(1)}) touched Qin`
          );
          assert.strictEqual(
            Overlay.pointInGeoShape(lng, lat, chuFeat.geometry),
            true,
            `${snapFile}: sample point (${dx.toFixed(1)}, ${dy.toFixed(1)}) left Chu`
          );
        }
      }
    }

    // Tiny enclave whose box always hits surrounding rival must not drift aimlessly
    const tinyEnclave = {
      type: 'Polygon',
      coordinates: [[[112.4, 34.6], [112.6, 34.6], [112.6, 34.8], [112.4, 34.8], [112.4, 34.6]]],
    };
    const bigSurround = {
      type: 'Polygon',
      coordinates: [
        [[110, 33], [115, 33], [115, 36], [110, 36], [110, 33]],
        [[112.4, 34.6], [112.6, 34.6], [112.6, 34.8], [112.4, 34.8], [112.4, 34.6]],
      ],
    };
    const [ex, ey] = atlasProj.toScreen(112.5, 34.7);
    const enclaveRes = Overlay.findContainedPolityLabelPos({
      shape: tinyEnclave,
      rivalShapes: [bigSurround],
      projector: atlasProj,
      cx: ex,
      cy: ey,
      halfW: 16,
      halfH: 10,
    });
    assert.strictEqual(enclaveRes.moved, false, 'Tiny enclave caption must not drift when containment cannot improve');

    // Wrapped polity obstacle must be narrower and taller than unwrapped single-line obstacle in Node fallback
    const makeMockCap = (wrapped) => ({
      textContent: '楚(怀王·项羽)',
      getAttribute(k) {
        if (k === 'class') return 'polity-caption rival';
        if (k === 'data-x') return '665.0';
        if (k === 'data-y') return '461.0';
        if (k === 'data-tj-wrapped') return wrapped ? '1' : null;
        return null;
      },
    });
    const makeMockDoc = (cap) => ({
      getElementById(id) {
        if (id === 'grp-polity-labels') {
          return {
            getAttribute: () => '',
            querySelectorAll: () => [cap],
          };
        }
        return null;
      },
    });
    const rawObs = Overlay.collectBaseMapObstacles(makeMockDoc(makeMockCap(false)), { w: 500 }, 1440, 0.26)[0];
    const wrapObs = Overlay.collectBaseMapObstacles(makeMockDoc(makeMockCap(true)), { w: 500 }, 1440, 0.26)[0];
    assert(
      wrapObs.maxX - wrapObs.minX < rawObs.maxX - rawObs.minX &&
        wrapObs.maxY - wrapObs.minY > rawObs.maxY - rawObs.minY,
      'Wrapped polity obstacle must have smaller width and larger height than single-line obstacle'
    );

    assert.strictEqual(Faction.normalizeFactionId('楚（张楚 · 怀王）'), 'chu_zhangchu');
    assert.strictEqual(Faction.normalizeFactionId('楚（怀王 · 项羽）'), 'chu_xichu');
    assert.strictEqual(Faction.normalizeFactionId('西楚'), 'chu_xichu');
    assert.strictEqual(Faction.normalizeFactionId('汉'), 'han_empire');
    assert.strictEqual(Faction.normalizeFactionId('匈奴'), 'xiongnu');
    assert.strictEqual(Faction.normalizeFactionId('南越'), 'nanyue');
    assert.strictEqual(Faction.normalizeFactionId('闽越'), 'minyue');
    assert.strictEqual(Faction.normalizeFactionId('东瓯'), 'minyue');
    assert.strictEqual(Faction.normalizeFactionId('三秦'), 'sanqin');
    assert.strictEqual(Faction.normalizeFactionId('赵、代'), 'dai');
    assert.strictEqual(Faction.normalizeFactionId('诸侯'), 'chu_xichu');
    assert.strictEqual(Faction.normalizeFactionId('楚'), 'chu');
    assert.strictEqual(Faction.normalizeFactionId('新朝'), 'xin');
    assert.strictEqual(Faction.normalizeFactionId('绿林军'), 'gengshi');
    assert.strictEqual(Faction.normalizeFactionId('更始'), 'gengshi');
    assert.strictEqual(Faction.normalizeFactionId('赤眉军'), 'chimei');
    assert.strictEqual(Faction.normalizeFactionId('东汉'), 'donghan');
    assert.strictEqual(Faction.normalizeFactionId('刘秀'), 'donghan');
    assert.strictEqual(Faction.normalizeFactionId('公孙述（蜀）'), 'chengjia');
    assert.strictEqual(Faction.normalizeFactionId('成家'), 'chengjia');
    assert.strictEqual(Faction.normalizeFactionId('隗嚣'), 'weixiao');
    assert.strictEqual(Faction.normalizeFactionId('鲜卑'), 'xianbei');
    assert.strictEqual(Faction.normalizeFactionId('鲜卑（檀石槐）'), 'xianbei');
    assert.strictEqual(Faction.normalizeFactionId('黄巾军'), 'huangjin');
    assert.strictEqual(Faction.normalizeFactionId('太平道'), 'huangjin');
    assert.strictEqual(Faction.normalizeFactionId('董卓'), 'dongzhuo');
    assert.strictEqual(Faction.normalizeFactionId('曹操'), 'caowei');
    assert.strictEqual(Faction.normalizeFactionId('袁绍'), 'yuanshao');
    assert.strictEqual(Faction.normalizeFactionId('袁术'), 'yuanshu');
    assert.strictEqual(Faction.normalizeFactionId('刘表'), 'liubiao');
    assert.strictEqual(Faction.normalizeFactionId('孙策'), 'sunwu');
    assert.strictEqual(Faction.normalizeFactionId('刘繇 · 孙氏'), 'sunwu');
    assert.strictEqual(Faction.normalizeFactionId('陶谦 · 刘备'), 'shuhan');
    assert.strictEqual(Faction.normalizeFactionId('公孙瓒'), 'gongsun_zan');
    assert.strictEqual(Faction.normalizeFactionId('公孙氏（辽东）'), 'gongsun_liaodong');
    assert.strictEqual(Faction.normalizeFactionId('刘璋'), 'liuzhang');
    assert.strictEqual(Faction.normalizeFactionId('张鲁'), 'zhanglu');
    assert.strictEqual(Faction.normalizeFactionId('吕布'), 'lvbu');
    const v58b09 = renderBeatTags(beatById.get('tj_v058_b09'), personById);
    assert(
      v58b09.tags.some((t) => t.id === 'zhang_chun_yuyang' && t.surface === '张纯'),
      'tj_v058_b09 张纯 must map to zhang_chun_yuyang (not early Eastern Han zhang_chun)'
    );
    assert(
      !v58b09.tags.some((t) => t.id === 'zhang_chun'),
      'tj_v058_b09 must NOT mislink 张纯 to early Eastern Han zhang_chun'
    );
    assert(
      !v58b09.tags.some((t) => t.id === 'ren_shang'),
      'tj_v058_b09 任尚书 must NOT mislink to ren_shang'
    );
    const qin220 = Faction.buildGenealogyTimeline({ genealogyKey: 'qin_state', currentYear: -220 });
    assert(qin220.some((m) => m.isCurrent && m.name.includes('始皇帝')), 'Qin -220 must highlight 秦始皇帝');
    const qin208 = Faction.buildGenealogyTimeline({ genealogyKey: 'qin_state', currentYear: -208 });
    assert(qin208.some((m) => m.isCurrent && m.name.includes('二世')), 'Qin -208 must highlight 秦二世');
    const qin207 = Faction.buildGenealogyTimeline({ genealogyKey: 'qin_state', currentYear: -207 });
    assert(qin207.some((m) => m.isCurrent && m.name.includes('子婴')), 'Qin -207 must highlight 子婴');
    const xichu207 = Faction.buildGenealogyTimeline({
      genealogyKey: 'xichu',
      rulersString: '西楚霸王项羽（项籍）',
      currentYear: -207,
    });
    assert(
      xichu207.length >= 2 &&
        xichu207.some((m) => m.name.includes('楚怀王') && m.name.includes('熊心') && m.isCurrent),
      `P0-2 xichu genealogy with upstream rulersString must retain 楚怀王 / 义帝（熊心） as current in -207, got: ${JSON.stringify(xichu207.map((m) => ({ name: m.name, isCurrent: m.isCurrent })))}`
    );
    const qinWithUpstream = Faction.buildGenealogyTimeline({
      genealogyKey: 'qin_state',
      rulersString: '秦简公 → 孝公 → 惠文王 → 武王 → 昭襄王 → 孝文王 → 庄襄王 → 秦王政',
      currentYear: -390,
    });
    assert(
      qinWithUpstream.length >= 13 &&
        qinWithUpstream.some((m) => m.name.includes('秦惠公') && m.isCurrent) &&
        qinWithUpstream.some((m) => m.name.includes('秦献公')),
      `P0-2 qin_state genealogy with upstream rulersString must retain 秦惠公/秦献公 (>=13 rulers), got length=${qinWithUpstream.length}`
    );

    const xiongnu200 = Faction.buildGenealogyTimeline({ genealogyKey: 'xiongnu', currentYear: -200 });
    assert.strictEqual(xiongnu200.length, 5, 'xiongnu genealogy must have 5 rulers');
    assert(
      xiongnu200.some((m) => m.isCurrent && m.name === '冒顿单于'),
      'xiongnu -200 must highlight 冒顿单于'
    );
    const minyue202 = Faction.buildGenealogyTimeline({ genealogyKey: 'minyue', currentYear: -202 });
    assert.strictEqual(minyue202.length, 4, 'minyue genealogy must have 4 rulers');
    assert(
      minyue202.some((m) => m.isCurrent && m.name === '闽越王无诸'),
      'minyue -202 must highlight 闽越王无诸'
    );
    const minyue190 = Faction.buildGenealogyTimeline({ genealogyKey: 'minyue', currentYear: -190 });
    assert.strictEqual(minyue190.length, 4, 'minyue -190 genealogy must have 4 rulers');
    assert(
      minyue190.some((m) => m.isCurrent && m.name === '东海王摇（东瓯王）'),
      'minyue -190 must highlight 东海王摇（东瓯王）'
    );

    const facMapCheck7 = new Map(
      (readJson('data/tongjian/factions_zhanguo.json').factions || []).map((f) => [f.factionId, f])
    );
    const qi203 = Faction.buildGenealogyTimeline({ genealogyKey: 'qi_state', currentYear: -203 });
    assert(
      qi203.some((m) => m.isCurrent && m.name.includes('田广')) &&
        qi203.some((m) => m.isCurrent && m.name.includes('韩信')),
      'qi_state -203 must highlight post-Qin restored Qi (田广/田横) & 齐王韩信'
    );
    const qiRec203 = Faction.resolveFactionRecord('齐', facMapCheck7, null, -203);
    assert(
      qiRec203.displayTitle.includes('秦末复齐'),
      `qi @ -203 must use post-Qin contextual title, got ${qiRec203.displayTitle}`
    );
    const qiRec353 = Faction.resolveFactionRecord('齐', facMapCheck7, null, -353);
    assert.strictEqual(qiRec353.displayTitle, '齐国（田齐）', 'qi @ -353 must retain Warring States title 齐国（田齐）');
    const yan203 = Faction.buildGenealogyTimeline({ genealogyKey: 'yan_state', currentYear: -203 });
    assert(
      yan203.some((m) => m.isCurrent && m.name.includes('臧荼')),
      'yan_state -203 must highlight 燕王臧荼'
    );
    const yanRec203 = Faction.resolveFactionRecord('燕', facMapCheck7, null, -203);
    assert(
      yanRec203.displayTitle.includes('秦末复燕'),
      `yan @ -203 must use post-Qin contextual title, got ${yanRec203.displayTitle}`
    );

    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(1),
      ['data/tongjian/persons_zhanguo.json'],
      'Vol 1 must route to [zhanguo]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(6),
      ['data/tongjian/persons_zhanguo.json', 'data/tongjian/persons_qinhan.json'],
      'Vol 6 must route to [zhanguo, qinhan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(7),
      ['data/tongjian/persons_zhanguo.json', 'data/tongjian/persons_qinhan.json'],
      'Vol 7 must route to [zhanguo, qinhan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(10),
      ['data/tongjian/persons_qinhan.json'],
      'Vol 10 must route to [qinhan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(11),
      ['data/tongjian/persons_qinhan.json', 'data/tongjian/persons_xihan.json'],
      'Vol 11 must route to [qinhan, xihan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(12),
      ['data/tongjian/persons_qinhan.json', 'data/tongjian/persons_xihan.json'],
      'Vol 12 must route to [qinhan, xihan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(13),
      ['data/tongjian/persons_qinhan.json', 'data/tongjian/persons_xihan.json'],
      'Vol 13 must route to [qinhan, xihan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(14),
      ['data/tongjian/persons_qinhan.json', 'data/tongjian/persons_xihan.json'],
      'Vol 14 must route to [qinhan, xihan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(15),
      ['data/tongjian/persons_qinhan.json', 'data/tongjian/persons_xihan.json'],
      'Vol 15 must route to [qinhan, xihan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(16),
      ['data/tongjian/persons_xihan.json'],
      'Vol 16 must route to [xihan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(37),
      ['data/tongjian/persons_xihan.json'],
      'Vol 37 must route to [xihan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(38),
      ['data/tongjian/persons_xihan.json', 'data/tongjian/persons_donghan.json'],
      'Vol 38 must route to [xihan, donghan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(39),
      ['data/tongjian/persons_xihan.json', 'data/tongjian/persons_donghan.json'],
      'Vol 39 must route to [xihan, donghan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(40),
      ['data/tongjian/persons_donghan.json'],
      'Vol 40 must route to [donghan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(58),
      ['data/tongjian/persons_donghan.json'],
      'Vol 58 must route to [donghan]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(59),
      ['data/tongjian/persons_donghan.json', 'data/tongjian/persons_sanguo.json'],
      'Vol 59 must route to [donghan, sanguo]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(64),
      ['data/tongjian/persons_donghan.json', 'data/tongjian/persons_sanguo.json'],
      'Vol 64 must route to [donghan, sanguo]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(69),
      ['data/tongjian/persons_donghan.json', 'data/tongjian/persons_sanguo.json'],
      'Vol 69 must route to [donghan, sanguo]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(70),
      ['data/tongjian/persons_sanguo.json'],
      'Vol 70 must route to [sanguo]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(76),
      ['data/tongjian/persons_sanguo.json'],
      'Vol 76 must route to [sanguo]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(77),
      ['data/tongjian/persons_sanguo.json', 'data/tongjian/persons_jinchao.json'],
      'Vol 77 must route to [sanguo, jinchao]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(80),
      ['data/tongjian/persons_sanguo.json', 'data/tongjian/persons_jinchao.json'],
      'Vol 80 must route to [sanguo, jinchao]'
    );
    assert.deepStrictEqual(
      Person.selectPersonShardsForVolume(81),
      ['data/tongjian/persons_jinchao.json'],
      'Vol 81 must route to [jinchao]'
    );
    assert.strictEqual(Faction.normalizeFactionId('魏', 220), 'caowei', 'AD 220 魏 must resolve to caowei');
    assert.strictEqual(Faction.normalizeFactionId('魏', -353), 'wei', '353 BC 魏 must stay Warring States wei');
    assert.strictEqual(Faction.normalizeFactionId('西域长史府', 222), 'caowei', 'AD 222 西域长史府 must resolve to caowei');
    assert.strictEqual(Faction.normalizeFactionId('西域长史府', 124), 'donghan', 'AD 124 西域长史府 must stay donghan');
    assert.strictEqual(Faction.normalizeFactionId('西域长史府', 265), 'xijin', 'AD 265 西域长史府 must resolve to xijin');
    assert.strictEqual(Faction.normalizeFactionId('晋', 265), 'xijin', 'AD 265 晋 must resolve to xijin');
    assert.strictEqual(Faction.normalizeFactionId('西晋', 280), 'xijin', '西晋 must resolve to xijin');
    assert.strictEqual(Faction.normalizeFactionId('慕容鲜卑', 285), 'murong_xianbei', '慕容鲜卑 must resolve to murong_xianbei');
    assert.strictEqual(Faction.normalizeFactionId('秃发鲜卑', 279), 'xianbei', '秃发鲜卑 must resolve to xianbei');
    assert.strictEqual(Faction.normalizeFactionId('汉', 304), 'hanzhao', 'AD 304 汉 must resolve to hanzhao');
    assert.strictEqual(Faction.normalizeFactionId('汉', -202), 'han_empire', '202 BC 汉 must stay han_empire');
    assert.strictEqual(Faction.normalizeFactionId('汉赵', 311), 'hanzhao', '汉赵 must resolve to hanzhao');
    assert.strictEqual(Faction.normalizeFactionId('成汉', 306), 'chenghan', '成汉 must resolve to chenghan');
    assert.strictEqual(Faction.normalizeFactionId('成', 306), 'chenghan', 'AD 306 成 must resolve to chenghan');
    assert.strictEqual(Faction.normalizeFactionId('代', 315), 'daiguo', 'AD 315 代 must resolve to daiguo');
    assert.strictEqual(Faction.normalizeFactionId('代', -205), 'dai', '205 BC 代 must stay Qin-Han dai');
    assert.strictEqual(Faction.normalizeFactionId('拓跋鲜卑', 312), 'daiguo', 'AD 312 拓跋鲜卑 must resolve to daiguo');
    assert.strictEqual(Faction.normalizeFactionId('拓跋鲜卑', 295), 'xianbei', 'AD 295 拓跋鲜卑 must stay xianbei');
    assert.strictEqual(Faction.normalizeFactionId('前凉', 305), 'qianliang', '前凉 must resolve to qianliang');
    assert.strictEqual(Faction.normalizeFactionId('段部鲜卑', 312), 'duan_xianbei', '段部鲜卑 must resolve to duan_xianbei');
    assert.strictEqual(Faction.normalizeFactionId('仇池', 313), 'qiuchi', '仇池 must resolve to qiuchi');
    assert.strictEqual(Faction.normalizeFactionId('晋', 316), 'xijin', 'AD 316 晋 must stay xijin');
    assert.strictEqual(Faction.normalizeFactionId('晋', 317), 'dongjin', 'AD 317 晋 must resolve to dongjin');
    assert.strictEqual(Faction.normalizeFactionId('东晋', 322), 'dongjin', '东晋 must resolve to dongjin');
    assert.strictEqual(Faction.normalizeFactionId('西域长史府', 316), 'xijin', 'AD 316 西域长史府 must stay xijin');
    assert.strictEqual(Faction.normalizeFactionId('西域长史府', 317), 'qianliang', 'AD 317 西域长史府 must resolve to qianliang');
    assert.strictEqual(Faction.normalizeFactionId('后赵', 320), 'houzhao', '后赵 must resolve to houzhao');
    assert.strictEqual(Faction.normalizeFactionId('赵', 325), 'hanzhao', 'AD 325 赵 must resolve to hanzhao (Former Zhao)');
    assert.strictEqual(Faction.normalizeFactionId('赵', 330), 'houzhao', 'AD 330 赵 must resolve to houzhao (Later Zhao)');
    assert.strictEqual(Faction.normalizeFactionId('赵', -260), 'zhao', '260 BC 赵 must stay Warring States zhao');
    assert.strictEqual(Faction.normalizeFactionId('前燕', 317), 'murong_xianbei', '前燕 must resolve to murong_xianbei');
    assert.strictEqual(Faction.normalizeFactionId('吐谷浑', 317), 'tuyuhun', '吐谷浑 must resolve to tuyuhun');
    assert.strictEqual(Faction.normalizeFactionId('宇文鲜卑', 319), 'yuwen_xianbei', '宇文鲜卑 must resolve to yuwen_xianbei');
    assert.strictEqual(Faction.normalizeFactionId('马腾、韩遂', 208), 'mateng_hansui', '马腾、韩遂 must resolve to mateng_hansui');
    assert.strictEqual(Faction.normalizeFactionId('士燮', 208), 'shixie', '士燮 must resolve to shixie');
    assert.strictEqual(Faction.normalizeFactionId('吴', 229), 'sunwu', 'AD 229 吴 must resolve to sunwu');
    assert.strictEqual(Faction.normalizeFactionId('高句丽', 246), 'gaogouli', '高句丽 must resolve to gaogouli');
    assert.strictEqual(Faction.normalizeFactionId('公孙渊', 238), 'gongsun_liaodong', '公孙渊 must resolve to gongsun_liaodong');
    assert.strictEqual(Faction.normalizeFactionId('燕', 237), 'gongsun_liaodong', 'AD 237 燕 must resolve to gongsun_liaodong');
    assert.strictEqual(Faction.normalizeFactionId('燕', -284), 'yan', '284 BC 燕 must stay Warring States yan');
    const xijin280 = Faction.buildGenealogyTimeline({ genealogyKey: 'xijin', currentYear: 280 });
    assert.strictEqual(xijin280.length, 4, 'xijin genealogy must include all 4 Western Jin emperors');
    assert(xijin280.some((m) => m.isCurrent && m.name.includes('晋武帝')), 'xijin 280 must highlight 晋武帝');
    const xijin291 = Faction.buildGenealogyTimeline({ genealogyKey: 'xijin', currentYear: 291 });
    assert(xijin291.some((m) => m.isCurrent && m.name.includes('晋惠帝')), 'xijin 291 must highlight 晋惠帝');

    const xunKuangClan = Graph.buildLineageTreeLayout('xun_kuang', personById, 'clan');
    const xunYueNode = xunKuangClan.nodes.find((n) => n.personId === 'xun_yue');
    assert(
      xunYueNode && xunYueNode.level === 2,
      `xun_kuang Clan Tree must place xun_yue on level === 2 (NOT 1), got: ${JSON.stringify(xunYueNode)}`
    );
    const xunKuangLin = Graph.buildLineageTreeLayout('xun_kuang', personById, 'lineage');
    const zhangCangNode = xunKuangLin.nodes.find((n) => n.personId === 'zhang_cang');
    assert(
      zhangCangNode && zhangCangNode.level === 1,
      `xun_kuang Lineage Tree must place zhang_cang at level === 1, got: ${JSON.stringify(zhangCangNode)}`
    );
    assert(
      xunKuangLin.nodes.some((n) => n.personId === 'han_fei' && n.level === 1) &&
        xunKuangLin.nodes.some((n) => n.personId === 'li_si' && n.level === 1) &&
        xunKuangLin.nodes.some((n) => n.personId === 'liu_jiao'),
      'xun_kuang Lineage Tree must include han_fei, li_si (level === 1) and liu_jiao'
    );
    const moduClan = Graph.buildLineageTreeLayout('modu_chanyu', personById, 'clan');
    const toumanNode = moduClan.nodes.find((n) => n.personId === 'touman_chanyu');
    assert(
      toumanNode && toumanNode.level === -1,
      `modu_chanyu Clan Tree must place touman_chanyu at level === -1, got: ${JSON.stringify(toumanNode)}`
    );
    const wuGongLin = Graph.buildLineageTreeLayout('wu_gong', personById, 'lineage');
    const wgLiSi = wuGongLin.nodes.find((n) => n.personId === 'li_si');
    const wgXunKuang = wuGongLin.nodes.find((n) => n.personId === 'xun_kuang');
    const wgJiaYi = wuGongLin.nodes.find((n) => n.personId === 'jia_yi');
    assert(
      wgLiSi && wgLiSi.level === -1 && wgXunKuang && wgXunKuang.level === -2 && wgJiaYi && wgJiaYi.level === 1,
      `wu_gong Lineage Tree must place xun_kuang (-2), li_si (-1), and jia_yi (+1), got: ${JSON.stringify(
        wuGongLin.nodes.map((n) => ({ id: n.personId, level: n.level }))
      )}`
    );
    const laoshangClan = Graph.buildLineageTreeLayout('laoshang_chanyu', personById, 'clan');
    const lsTouman = laoshangClan.nodes.find((n) => n.personId === 'touman_chanyu');
    const lsModu = laoshangClan.nodes.find((n) => n.personId === 'modu_chanyu');
    const lsFocal = laoshangClan.nodes.find((n) => n.personId === 'laoshang_chanyu');
    const lsJunchen = laoshangClan.nodes.find((n) => n.personId === 'junchen_chanyu');
    assert(
      lsTouman &&
        lsTouman.level === -2 &&
        lsTouman.clickable === true &&
        lsModu &&
        lsModu.level === -1 &&
        lsModu.clickable === true &&
        lsFocal &&
        lsFocal.level === 0 &&
        lsFocal.isFocal === true &&
        lsJunchen &&
        lsJunchen.level === 1 &&
        lsJunchen.clickable === true &&
        laoshangClan.nodes.every((n) => Boolean(n.personId) && (n.isFocal || n.clickable)),
      `laoshang_chanyu Clan Tree must place all 4 solid generations touman (-2), modu (-1), laoshang (0), junchen (+1), got: ${JSON.stringify(
        laoshangClan.nodes.map((n) => ({ id: n.personId, level: n.level, clickable: n.clickable, isFocal: n.isFocal }))
      )}`
    );
    const liuCheClan = Graph.buildLineageTreeLayout('liu_che_wu', personById, 'clan');
    const lcJing = liuCheClan.nodes.find((n) => n.personId === 'liu_qi_jing');
    const lcWen = liuCheClan.nodes.find((n) => n.personId === 'liu_heng_wen');
    assert(
      lcJing && lcJing.level === -1 && lcJing.clickable === true && lcWen && lcWen.level === -2 && lcWen.clickable === true,
      `liu_che_wu Clan Tree must place liu_qi_jing (-1) and liu_heng_wen (-2), got: ${JSON.stringify(
        liuCheClan.nodes.map((n) => ({ id: n.personId, level: n.level, clickable: n.clickable }))
      )}`
    );
    const zhouYafuClan = Graph.buildLineageTreeLayout('zhou_yafu', personById, 'clan');
    const zyBo = zhouYafuClan.nodes.find((n) => n.personId === 'zhou_bo');
    assert(
      zyBo && zyBo.level === -1 && zyBo.clickable === true,
      `zhou_yafu Clan Tree must place zhou_bo (-1), got: ${JSON.stringify(
        zhouYafuClan.nodes.map((n) => ({ id: n.personId, level: n.level, clickable: n.clickable }))
      )}`
    );
    const douHuanghouClan = Graph.buildLineageTreeLayout('dou_huanghou', personById, 'clan');
    const dhDouYing = douHuanghouClan.nodes.find((n) => n.personId === 'dou_ying');
    const dhDouYingSpouseEdge = (douHuanghouClan.edges || []).find(
      (e) => (e.fromKey === 'p:dou_ying' || e.toKey === 'p:dou_ying') && e.label === '夫妇'
    );
    const dhLiuHengSpouseEdge = (douHuanghouClan.edges || []).find(
      (e) => (e.fromKey === 'p:liu_heng_wen' || e.toKey === 'p:liu_heng_wen') && e.label === '夫妇'
    );
    assert(
      dhDouYing && !dhDouYingSpouseEdge && dhLiuHengSpouseEdge,
      `dou_huanghou Clan Tree must NOT misclassify dou_ying as spouse (夫妇), got edges: ${JSON.stringify(
        (douHuanghouClan.edges || []).map((e) => ({ from: e.fromKey, to: e.toKey, label: e.label }))
      )}`
    );

    assert.strictEqual(Search.formatChineseNumeral(6), '六');
    assert.strictEqual(Search.formatChineseNumeral(11), '十一');
    assert.strictEqual(Search.formatChineseNumeral(105), '一百零五');
    assert.strictEqual(Search.formatChineseNumeral(294), '二百九十四');
    assert.strictEqual(Search.resolveVolumeUrl(6), 'data/tongjian/vol_006.json');
    const stampedDataAssets = StampAssets.getDataAssets();
    assert(
      stampedDataAssets.includes('data/tongjian/vol_006.json') &&
        stampedDataAssets.includes('data/tongjian/vol_016.json') &&
        stampedDataAssets.includes('data/tongjian/beats_index.json'),
      'stamp_asset_versions.js must auto-discover vol_006.json, vol_016.json, and beats_index.json'
    );
    assert(
      !stampedDataAssets.includes('data/tongjian/catalog_en_meta.json'),
      'stamp_asset_versions.js must have zero catalog_en_meta.json dependency'
    );
    const stampSource = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'tongjian', 'stamp_asset_versions.js'), 'utf8');
    assert(
      !stampSource.includes('catalog_en_meta.json'),
      'stamp_asset_versions.js source must not reference catalog_en_meta.json'
    );

    // Scheme A: Off-Map Border Portal geometry, great-circle distance, camera clamping & full-corpus invariant
    assert(
      Overlay.MAP_SAFE_BOUNDS &&
        Overlay.MAP_TERRAIN_BOUNDS &&
        Overlay.MAP_SAFE_BOUNDS.minX > Overlay.MAP_TERRAIN_BOUNDS.minX &&
        Overlay.MAP_SAFE_BOUNDS.maxX < Overlay.MAP_TERRAIN_BOUNDS.maxX &&
        Overlay.MAP_SAFE_BOUNDS.minY > Overlay.MAP_TERRAIN_BOUNDS.minY &&
        Overlay.MAP_SAFE_BOUNDS.maxY < Overlay.MAP_TERRAIN_BOUNDS.maxY,
      'MAP_SAFE_BOUNDS must sit strictly inside MAP_TERRAIN_BOUNDS'
    );
    assert.strictEqual(Overlay.isPointInMapSafeBounds([500, 350]), true);
    assert.strictEqual(Overlay.isPointInMapSafeBounds([-48, 350]), true);
    assert.strictEqual(Overlay.isPointInMapSafeBounds([-48.1, 350]), false);
    assert.strictEqual(Overlay.isPointInMapSafeBounds([1048.1, 350]), false);
    assert.strictEqual(Overlay.isPointInMapSafeBounds([500, -12.1]), false);
    assert.strictEqual(Overlay.isPointInMapSafeBounds([500, 712.1]), false);

    assert.deepStrictEqual(Overlay.clampPointToMapSafeBounds([-120, 300]), {
      x: Overlay.MAP_SAFE_BOUNDS.minX,
      y: 300,
      clamped: true,
      side: 'west',
    });
    assert.deepStrictEqual(Overlay.clampPointToMapSafeBounds([1120, 300]), {
      x: Overlay.MAP_SAFE_BOUNDS.maxX,
      y: 300,
      clamped: true,
      side: 'east',
    });
    assert.deepStrictEqual(Overlay.clampPointToMapSafeBounds([500, -60]), {
      x: 500,
      y: Overlay.MAP_SAFE_BOUNDS.minY,
      clamped: true,
      side: 'north',
    });
    assert.deepStrictEqual(Overlay.clampPointToMapSafeBounds([500, 760]), {
      x: 500,
      y: Overlay.MAP_SAFE_BOUNDS.maxY,
      clamped: true,
      side: 'south',
    });
    assert.strictEqual(Overlay.clampPointToMapSafeBounds([500, 350]).clamped, false);

    const clipIn = Overlay.clipSegmentToMapSafeBounds([200, 300], [400, 350]);
    assert.strictEqual(clipIn.clipped, false);
    assert.strictEqual(clipIn.bothOutside, false);

    const clipWest = Overlay.clipSegmentToMapSafeBounds([200, 300], [-200, 300]);
    assert.strictEqual(clipWest.clipped, true);
    assert.strictEqual(clipWest.toOutside, true);
    assert.strictEqual(clipWest.fromOutside, false);
    assert.strictEqual(clipWest.side, 'west');
    assert(Math.abs(clipWest.x - Overlay.MAP_SAFE_BOUNDS.minX) < 1e-6);
    assert(Math.abs(clipWest.y - 300) < 1e-6);

    const clipOutIn = Overlay.clipSegmentToMapSafeBounds([1150, 300], [800, 300]);
    assert.strictEqual(clipOutIn.clipped, true);
    assert.strictEqual(clipOutIn.fromOutside, true);
    assert.strictEqual(clipOutIn.toOutside, false);
    assert.strictEqual(clipOutIn.side, 'east');
    assert(Math.abs(clipOutIn.x - Overlay.MAP_SAFE_BOUNDS.maxX) < 1e-6);

    const clipBothOut = Overlay.clipSegmentToMapSafeBounds([-100, 300], [-280, 400]);
    assert.strictEqual(clipBothOut.bothOutside, true);
    assert.strictEqual(clipBothOut.side, 'west');

    const kmQiuciToGulf = Overlay.haversineKm([82.96, 41.72], [47.82, 30.5]);
    assert(kmQiuciToGulf > 3000 && kmQiuciToGulf < 3800, `Unexpected haversineKm: ${kmQiuciToGulf}`);

    const exitGeom = Overlay.buildClippedExitArrowGeometry([220, 290], [-48, 350], { bendSign: -1 });
    assert(
      exitGeom &&
        exitGeom.isBorderClipped === true &&
        exitGeom.solidPathD.startsWith('M') &&
        exitGeom.dashPathD.startsWith('M') &&
        Number.isFinite(exitGeom.tipAngleDeg),
      'buildClippedExitArrowGeometry must return solid + dashed border exit path'
    );

    const clampedWestCam = Reader.clampCameraToMapTerrain({ x: -240, y: 120, w: 400, h: 250 });
    assert.strictEqual(clampedWestCam.x, Overlay.MAP_TERRAIN_BOUNDS.minX, 'clampCameraToMapTerrain must clamp west edge');
    const clampedEastCam = Reader.clampCameraToMapTerrain({ x: 900, y: 120, w: 400, h: 250 });
    assert.strictEqual(
      clampedEastCam.x,
      Overlay.MAP_TERRAIN_BOUNDS.maxX - 400,
      'clampCameraToMapTerrain must clamp east edge'
    );
    const clampedNorthCam = Reader.clampCameraToMapTerrain({ x: 200, y: -120, w: 400, h: 250 });
    assert.strictEqual(clampedNorthCam.y, Overlay.MAP_TERRAIN_BOUNDS.minY, 'clampCameraToMapTerrain must clamp north edge');
    const clampedWideCam = Reader.clampCameraToMapTerrain({ x: -500, y: -200, w: 1400, h: 900 });
    assert(
      Math.abs(clampedWideCam.x - -200) < 1e-6 && Math.abs(clampedWideCam.y - -100) < 1e-6,
      'clampCameraToMapTerrain must center overwide/overtall cameras'
    );

    // Mock SVG DOM integration test on real tj_v048_b10 (AD 97 Gan Ying) + all off-map beats across Vols 1-52
    const makeMockSvgDoc = () => {
      const makeNode = (tag) => {
        const attrs = new Map();
        const node = {
          tagName: tag,
          children: [],
          textContent: '',
          get firstChild() {
            return this.children[0] || null;
          },
          setAttribute(k, v) {
            attrs.set(k, String(v));
          },
          getAttribute(k) {
            return attrs.has(k) ? attrs.get(k) : null;
          },
          removeAttribute(k) {
            attrs.delete(k);
          },
          appendChild(child) {
            this.children.push(child);
            return child;
          },
          removeChild(child) {
            const idx = this.children.indexOf(child);
            if (idx >= 0) this.children.splice(idx, 1);
            return child;
          },
          querySelectorAll(sel) {
            const cls = sel.startsWith('.') ? sel.slice(1) : null;
            const out = [];
            const walk = (el) => {
              for (const ch of el.children) {
                const cAttr = ch.getAttribute('class') || '';
                if (cls ? cAttr.split(/\s+/).includes(cls) : ch.tagName === sel) {
                  out.push(ch);
                }
                walk(ch);
              }
            };
            walk(this);
            return out;
          },
        };
        return node;
      };
      return {
        createElementNS(_ns, tag) {
          return makeNode(tag);
        },
        createElement(tag) {
          return makeNode(tag);
        },
        getElementById() {
          return null;
        },
      };
    };

    const renderBeatMock = (beatObj, volBeats) => {
      const doc = makeMockSvgDoc();
      const overlayRoot = doc.createElement('g');
      const baseTerritoryGroup = doc.createElement('g');
      const defsGroup = doc.createElement('defs');
      const patchesGroup = doc.createElement('g');
      const arrowsGroup = doc.createElement('g');
      const placesGroup = doc.createElement('g');
      const summary = Overlay.renderBeatIntoGroups(beatObj, {
        doc,
        overlayRoot,
        baseTerritoryGroup,
        defsGroup,
        patchesGroup,
        arrowsGroup,
        placesGroup,
        projector: atlasProj,
        volumeBeats: volBeats,
        camera: { w: 720 },
        viewportWidth: 1440,
        baseMapObstacles: [],
      });
      return { summary, overlayRoot, patchesGroup, arrowsGroup, placesGroup };
    };

    const v48Beats = liveVolumes.find((v) => v.spec.volume === 48).data.beats;
    const v48b10 = v48Beats.find((b) => b.id === 'tj_v048_b10');
    const ganyingRender = renderBeatMock(v48b10, v48Beats);
    assert.strictEqual(ganyingRender.summary.portalCount, 1, 'tj_v048_b10 must emit exactly 1 West Border Portal');
    assert.strictEqual(ganyingRender.summary.arrowCount, 1, 'tj_v048_b10 must emit 1 clipped exit arrow');
    const gyPortals = ganyingRender.placesGroup.querySelectorAll('.tj-ov-portal');
    assert.strictEqual(gyPortals.length, 1);
    assert.strictEqual(gyPortals[0].getAttribute('data-side'), 'west');
    const gyKm = Number(gyPortals[0].getAttribute('data-rem-km'));
    assert(gyKm >= 1100 && gyKm <= 1900, `tj_v048_b10 portal remaining distance expected ~1400km, got ${gyKm}`);
    for (const offName of ['安息', '安息西界', '条支', '西海（波斯湾）', '大秦']) {
      assert.strictEqual(
        ganyingRender.summary.placeNodesByName.get(offName),
        gyPortals[0],
        `tj_v048_b10 placeNodesByName["${offName}"] must map to West Border Portal`
      );
    }
    const gyClippedArrows = ganyingRender.arrowsGroup.querySelectorAll('.tj-ov-arrow-clipped');
    assert.strictEqual(gyClippedArrows.length, 1, 'tj_v048_b10 must render 1 .tj-ov-arrow-clipped');
    assert.strictEqual(gyClippedArrows[0].getAttribute('data-clipped-side'), 'west');

    let offMapBeatsVerified = 0;
    for (const { data: volObj } of liveVolumes) {
      for (const b of volObj.beats || []) {
        const hasOff = (b.places || []).some((p) => {
          const c = p && p.resolvedCoord;
          if (!Array.isArray(c) || c.length !== 2) return false;
          const pt = atlasProj.toScreen(c[0], c[1]);
          return !Overlay.isPointInMapSafeBounds(pt);
        });
        if (!hasOff) continue;
        offMapBeatsVerified++;
        const r = renderBeatMock(b, volObj.beats);
        assert(r.summary.portalCount >= 1, `${b.id} has off-map place(s) but emitted portalCount=0`);
        for (const placeEl of r.placesGroup.querySelectorAll('.tj-ov-place')) {
          const sx = Number(placeEl.getAttribute('data-sx'));
          const sy = Number(placeEl.getAttribute('data-sy'));
          assert(
            Overlay.isPointInMapSafeBounds([sx, sy]),
            `${b.id} rendered floating .tj-ov-place "${placeEl.getAttribute('data-place')}" outside MAP_SAFE_BOUNDS at (${sx}, ${sy})`
          );
        }
      }
    }
    assert(offMapBeatsVerified >= 6, `Expected >= 6 off-map beats verified across Vols 1-52, got ${offMapBeatsVerified}`);

    return `XSS + Pure-Chinese About + Chinese Search + Zero-Config Stamping + 6-Shard Routing + Off-Map Portals (${offMapBeatsVerified} beats) & 94-Vol regressions`;
  });

  check(`8. Cross-volume place coordinate consistency (<= ${MAX_PLACE_COORD_SPREAD_DEG} deg tolerance)`, () => {
    const coordsByName = new Map();
    for (const { data: volObj } of liveVolumes) {
      for (const b of volObj.beats) {
        for (const p of b.places || []) {
          if (
            !p ||
            typeof p.name !== 'string' ||
            !Array.isArray(p.resolvedCoord) ||
            p.resolvedCoord.length !== 2 ||
            !Number.isFinite(p.resolvedCoord[0]) ||
            !Number.isFinite(p.resolvedCoord[1])
          ) {
            continue;
          }
          if (!coordsByName.has(p.name)) coordsByName.set(p.name, []);
          coordsByName.get(p.name).push({ beatId: b.id, coord: p.resolvedCoord });
        }
      }
    }

    let checkedPlaces = 0;
    let allowlistedSeen = 0;
    let maxObservedSpread = 0;

    for (const [placeName, entries] of coordsByName) {
      if (Object.prototype.hasOwnProperty.call(HOMONYMOUS_PLACE_ALLOWLIST, placeName)) {
        allowlistedSeen++;
        continue;
      }
      checkedPlaces++;
      let maxSpread = 0;
      for (let i = 0; i < entries.length; i++) {
        for (let j = i + 1; j < entries.length; j++) {
          const a = entries[i].coord;
          const b = entries[j].coord;
          const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (dist > maxSpread) maxSpread = dist;
        }
      }
      if (maxSpread > maxObservedSpread) maxObservedSpread = maxSpread;
      if (maxSpread > MAX_PLACE_COORD_SPREAD_DEG) {
        const byCoord = new Map();
        for (const item of entries) {
          const key = `${item.coord[0]},${item.coord[1]}`;
          if (!byCoord.has(key)) byCoord.set(key, []);
          byCoord.get(key).push(item);
        }
        const differing = Array.from(byCoord.values()).map((group) => {
          const ids =
            group.length <= 4
              ? group.map((x) => x.beatId).join(', ')
              : `${group[0].beatId} (+${group.length - 1})`;
          return `${ids}: [${group[0].coord[0]}, ${group[0].coord[1]}]`;
        });
        assert.fail(
          `Place "${placeName}" coordinate spread ${maxSpread.toFixed(4)} deg exceeds ${MAX_PLACE_COORD_SPREAD_DEG} deg (${differing.join(' vs ')})`
        );
      }
    }

    return `${checkedPlaces} unique places verified (max spread ${maxObservedSpread.toFixed(4)} deg; ${allowlistedSeen} homonyms allowlisted)`;
  });

  check('9. Beat shortTitle Chunqiu completeness & adaptive chip invariants', () => {
    const nonDemoVolumes = liveVolumes.filter((entry) => !entry.spec.isDemo);
    let checkedBeats = 0;
    let maxObservedLen = 0;

    for (const { label, data: volObj } of nonDemoVolumes) {
      for (const b of volObj.beats) {
        checkedBeats++;
        assert(
          typeof b.shortTitle === 'string' && b.shortTitle.trim().length > 0,
          `${label}/${b.id}: missing non-empty shortTitle`
        );
        const st = b.shortTitle.trim();
        assert.strictEqual(
          b.shortTitle,
          st,
          `${label}/${b.id}: shortTitle must not contain leading/trailing whitespace ("${b.shortTitle}")`
        );
        assert(
          !SHORT_TITLE_CTRL_RE.test(st),
          `${label}/${b.id}: shortTitle contains control characters ("${st}")`
        );
        assert(
          st.length >= Schema.SHORT_TITLE_MIN_LEN && st.length <= 10,
          `${label}/${b.id}: shortTitle "${st}" length ${st.length} must be within [2, 10]`
        );
        assert(
          !SHORT_TITLE_EDGE_PUNCT_RE.test(st),
          `${label}/${b.id}: shortTitle "${st}" has leading/trailing broken punctuation`
        );
        assert(
          !DEV_JARGON_RE.test(st),
          `${label}/${b.id}: leaked dev jargon in shortTitle "${st}"`
        );
        if (st.length > maxObservedLen) maxObservedLen = st.length;
      }
    }

    assert.strictEqual(
      typeof Reader.formatBeatChipLabel,
      'function',
      'Reader.formatBeatChipLabel must be exported'
    );
    assert.strictEqual(
      Reader.formatBeatChipLabel({
        title: '赵武灵王传国自号主父与楚怀王入秦被扣',
        shortTitle: '主父传国·怀王入秦',
      }),
      '主父传国·怀王入秦',
      'formatBeatChipLabel must prefer shortTitle verbatim'
    );
    assert.strictEqual(
      Reader.formatBeatChipLabel({ title: '三家分晋：初命韩赵魏为诸侯' }),
      '三家分晋',
      'formatBeatChipLabel must split cleanly on colon'
    );
    assert.strictEqual(
      Reader.formatBeatChipLabel({ title: '司马错伐灭巴蜀与燕王哙让国子之' }),
      '司马错伐灭巴蜀',
      'formatBeatChipLabel must split cleanly on conjunction 与'
    );
    assert.strictEqual(
      Reader.formatBeatChipLabel({ title: '魏伐宋' }),
      '魏伐宋',
      'formatBeatChipLabel must preserve short full titles'
    );
    assert.strictEqual(
      Reader.formatBeatChipLabel({ title: '三家分晋：' }),
      '三家分晋',
      'formatBeatChipLabel must strip trailing punctuation'
    );
    const indivisible = Reader.formatBeatChipLabel({ title: '秦初置丞相以樗里疾为右丞相' });
    assert.strictEqual(
      indivisible,
      '秦初置丞相以樗里疾为右丞相',
      'formatBeatChipLabel must not chop indivisible clauses mid-word'
    );
    assert(
      !SHORT_TITLE_EDGE_PUNCT_RE.test(indivisible),
      'formatBeatChipLabel must never return leading/trailing punctuation'
    );

    const shortSearchHits = Search.searchTongjianCatalog('主父传国', {
      persons: [],
      factions: [],
      beats: [
        {
          id: 'probe_short_1',
          volume: 3,
          year: -299,
          eraLabel: '周赧王十六年',
          title: '赵武灵王传国自号主父与楚怀王入秦被扣',
          shortTitle: '主父传国·怀王入秦',
        },
      ],
    });
    assert(
      shortSearchHits.some((h) => h.beatId === 'probe_short_1' && h.score >= 150),
      'Search bridge must match beat.shortTitle aliases (e.g. 主父传国)'
    );

    return `${checkedBeats} live beats verified (max len ${maxObservedLen}), formatBeatChipLabel & shortTitle search OK`;
  });

  // 10. Automated translation alignment, quote balance & classical-text leak hygiene across all live volumes
  check('10. Automated translation alignment, quote balance & classical-text leak hygiene (all live volumes)', () => {
    let checkedBeats = 0;
    let checkedParas = 0;
    let maxObservedVerbatimRatio = 0;
    const issues = [];

    for (const { label: volFile, data: volObj } of liveVolumes) {
      const beats = volObj.beats || [];
      let quoteDepth = 0;

      for (let bi = 0; bi < beats.length; bi++) {
        const b = beats[bi];
        checkedBeats++;
        const built = Reader.buildInterleavedParagraphs(b.segments, b.translation);
        if (!built.aligned) {
          issues.push(`${volFile}/${b.id}: paragraph alignment mismatch (aligned=false)`);
        }

        const paras = built.paragraphs || [];
        for (let pi = 0; pi < paras.length; pi++) {
          checkedParas++;
          const p = paras[pi];
          const tr = typeof p.translation === 'string' ? p.translation.trim() : '';
          if (!tr) {
            issues.push(`${volFile}/${b.id}#p${pi}: empty translation paragraph`);
            continue;
          }

          // Track Chinese double quotes (“ / ”) supporting GB/T 15834 multi-paragraph speech continuation
          // and level-3 nested quotations (“...‘...“...”...’...”).
          let startIdx = 0;
          if (quoteDepth > 0) {
            if (tr.startsWith('“')) {
              startIdx = 1;
            } else {
              issues.push(
                `${volFile}/${b.id}#p${pi}: previous paragraph left “ unclosed (depth=${quoteDepth}) and next paragraph does not continue with “`
              );
              quoteDepth = 0;
            }
          }
          for (let ci = startIdx; ci < tr.length; ci++) {
            const ch = tr[ci];
            if (ch === '“') {
              quoteDepth++;
            } else if (ch === '”') {
              quoteDepth--;
              if (quoteDepth < 0) {
                issues.push(`${volFile}/${b.id}#p${pi}: unmatched closing ”`);
                quoteDepth = 0;
              }
            }
          }

          // Classical-text leak detection (>= 25 normalized chars)
          const clsText = (p.segments || [])
            .filter((s) => s && s.type === 'text')
            .map((s) => s.content || '')
            .join('');
          const nCls = normalizeAuditText(clsText);
          const nTr = normalizeAuditText(tr);
          if (nTr.length >= 25 && nCls.length > 0) {
            if (nTr === nCls) {
              issues.push(`${volFile}/${b.id}#p${pi}: untranslated classical-text leak (exact match, ${nTr.length} chars)`);
            } else if (computeCharBagOverlapRatio(nCls, nTr) >= 0.8) {
              const lcs = computeLcsLength(nCls, nTr);
              const verbatimRatio = lcs / nTr.length;
              if (verbatimRatio > maxObservedVerbatimRatio) maxObservedVerbatimRatio = verbatimRatio;
              if (verbatimRatio >= 0.8 && !isShortQuotedDecreeOrSong(tr, nTr.length)) {
                issues.push(
                  `${volFile}/${b.id}#p${pi}: untranslated classical-text leak (${(verbatimRatio * 100).toFixed(1)}% verbatim ordered overlap over ${nTr.length} chars)`
                );
              }
            }
          }
        }

        if (quoteDepth !== 0) {
          const nextBeat = beats[bi + 1];
          const nextBuilt = nextBeat ? Reader.buildInterleavedParagraphs(nextBeat.segments, nextBeat.translation) : null;
          const nextFirstTr =
            nextBuilt && nextBuilt.paragraphs && nextBuilt.paragraphs[0]
              ? String(nextBuilt.paragraphs[0].translation || '').trim()
              : '';
          const isSplitBeatContinuation = Boolean(
            quoteDepth === 1 && nextBeat && nextBeat.year === b.year && nextFirstTr.startsWith('“')
          );
          if (!isSplitBeatContinuation) {
            issues.push(`${volFile}/${b.id}: unclosed Chinese double quote at beat end (depth=${quoteDepth})`);
            quoteDepth = 0;
          }
        }
      }

      if (quoteDepth !== 0) {
        issues.push(`${volFile}: unclosed Chinese double quote at volume end (depth=${quoteDepth})`);
      }
    }

    assert.strictEqual(
      issues.length,
      0,
      `${issues.length} translation hygiene violation(s): ${issues.join('; ')}`
    );
    return `${liveVolumes.length} vols, ${checkedBeats} beats, ${checkedParas} aligned paras verified (0 empty, 0 unbalanced quotes, 0 classical leaks; max checked ratio ${(maxObservedVerbatimRatio * 100).toFixed(1)}%)`;
  });

  // 11. Zero duplicate arrow / territoryPatch labels across all live volumes
  check('11. Zero duplicate arrow / territoryPatch labels across all live volumes', () => {
    let checkedBeats = 0;
    let checkedLabels = 0;
    const duplicates = [];

    for (const { label: volFile, data: volObj } of liveVolumes) {
      for (const b of volObj.beats || []) {
        checkedBeats++;
        const seen = new Map();
        const inspect = (kind, item, idx) => {
          const lbl = item && typeof item.label === 'string' ? item.label.trim() : '';
          if (!lbl) return;
          checkedLabels++;
          const loc = `${kind}[${idx}]`;
          if (seen.has(lbl)) {
            duplicates.push(`${volFile}/${b.id}: "${lbl}" (${seen.get(lbl)} vs ${loc})`);
          } else {
            seen.set(lbl, loc);
          }
        };
        (b.arrows || []).forEach((ar, idx) => inspect('arrows', ar, idx));
        (b.territoryPatches || []).forEach((pt, idx) => inspect('territoryPatches', pt, idx));
      }
    }

    assert.strictEqual(
      duplicates.length,
      0,
      `${duplicates.length} duplicate arrow/territoryPatch label(s): ${duplicates.join('; ')}`
    );
    return `${checkedBeats} live beats, ${checkedLabels} arrow/patch labels verified (0 duplicates)`;
  });

  const completeVolumes = liveVolumes.filter((entry) => !entry.spec.isDemo);
  const completeVolLabel = completeVolumes.map((entry) => `Vol ${entry.spec.volume}`).join(', ');
  const advisories = [];
  for (const { data: volObj } of completeVolumes) {
    for (const b of volObj.beats) {
      const hasArrows = Array.isArray(b.arrows) && b.arrows.length > 0;
      const hasPatches = Array.isArray(b.territoryPatches) && b.territoryPatches.length > 0;
      if (hasArrows || hasPatches) continue;
      const classicalText = (b.segments || [])
        .filter((s) => s && s.type === 'text')
        .map((s) => s.content)
        .join('');
      const matched = classicalText.match(MARTIAL_VERB_RE);
      if (matched && matched.length > 0) {
        const uniqueVerbs = Array.from(new Set(matched)).join('/');
        advisories.push({ id: b.id, volume: b.volume, year: b.year, title: b.title, verbs: uniqueVerbs });
      }
    }
  }

  console.log('');
  if (advisories.length === 0) {
    console.log(`  [ADVISORY] 0 martial-verb beats missing arrows/territoryPatches across ${completeVolLabel}.`);
  } else {
    console.log(
      `  [ADVISORY] ${advisories.length} beat(s) across ${completeVolLabel} contain martial verbs (伐|攻|围|拔|克|灭) with 0 arrows & 0 territoryPatches:`
    );
    for (const a of advisories) {
      console.log(`    - ${a.id} (Vol ${a.volume}, ${a.year}, verbs=${a.verbs}): ${a.title}`);
    }
    if (strictAdvisory) {
      failed++;
      console.error('  [FAIL] --strict-advisory enabled: failing due to advisory items above.');
    }
  }

  const totalMs = (performance.now() - tStart).toFixed(1);
  console.log(`\nSummary: ${passed} passed, ${failed} failed, ${advisories.length} advisory (${totalMs} ms).`);
  process.exit(failed > 0 ? 1 : 0);
}

main();
