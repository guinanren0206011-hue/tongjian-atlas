#!/usr/bin/env node
'use strict';

/**
 * Tongjian Atlas — Unified Deterministic Repo & Scholarly Integrity Auditor
 * Pure zero-dependency Node CLI. Exits 0 on full pass, 1 on any hard failure.
 *
 * Checks:
 *   1. Single-source catalog sync parity (js/tongjian/catalog_data.js vs data/tongjian/*.json + catalog_en_meta.json)
 *   2. Schema validation on all 6 datasets (vol_001, vol_002, vol_003_demo, vol_002_demo, factions, persons)
 *   3. edgeone.json global /* security headers (6 required headers, printable ASCII, <= 1000 chars)
 *   4. Person registry integrity (zero dangling targetId/relatedBeatIds, no self-loops, Sima Guang commentary-only,
 *      zero forbidden ambiguous short titles / duplicate global autoMatchForms, zero leaked dev jargon)
 *   5. All N persons x 3 SVG graph views (ego, clan, lineage): 0 node overlaps, 0 pill overlaps, 0 out-of-bounds
 *   6. Beat-scoped homonym disambiguation invariants (tj_v001_b14, tj_v002_b07, b23, b29, b40)
 *   7. XSS escaping (reader_panel, person_graph, about_modal), About tri-locale attributions, and Search bridge checks
 *   8. Non-blocking [ADVISORY] martial-verb beats lacking arrows & territoryPatches (--strict-advisory turns fatal)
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
const Schema = require('../../js/tongjian/schema.js');
const CatalogData = require('../../js/tongjian/catalog_data.js');
const Reader = require('../../js/tongjian/reader_panel.js');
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
]);

const DEV_JARGON_RE =
  /[`]|tj_v\d+_b\d+|tian_wen_|懒加载|全局匹配|匹配表|按节匹配|按节消歧|按节严格隔离|JSON|registry/i;

const MARTIAL_VERB_RE = /[伐攻围拔克灭]/g;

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

  const vol1Obj = readJson('data/tongjian/vol_001.json');
  const vol2Obj = readJson('data/tongjian/vol_002.json');
  const vol3Obj = readJson('data/tongjian/vol_003_demo.json');
  const vol2DemoObj = readJson('data/tongjian/vol_002_demo.json');
  const factionsObj = readJson('data/tongjian/factions_zhanguo.json');
  const personsObj = readJson('data/tongjian/persons_zhanguo.json');

  const persons = personsObj.persons;
  const factions = factionsObj.factions;
  const allBeats = vol1Obj.beats.concat(vol2Obj.beats, vol3Obj.beats);
  const personById = new Map(persons.map((p) => [p.id, p]));
  const beatById = new Map(allBeats.map((b) => [b.id, b]));

  // 1. Catalog sync parity
  check('1. Catalog sync parity (js/tongjian/catalog_data.js vs data/tongjian/*.json)', () => {
    const model = SyncCatalog.buildCatalogModel();
    const expected = SyncCatalog.generateCatalogSource(model);
    assert(
      fs.existsSync(SyncCatalog.OUTPUT_PATH),
      'Missing js/tongjian/catalog_data.js. Run: node scripts/tongjian/sync_catalog.js'
    );
    const actual = fs.readFileSync(SyncCatalog.OUTPUT_PATH, 'utf8');
    assert.strictEqual(
      actual,
      expected,
      'js/tongjian/catalog_data.js is stale. Run: node scripts/tongjian/sync_catalog.js'
    );
    assert.strictEqual(CatalogData.VOLUMES_CATALOG.length, model.VOLUMES_CATALOG.length);
    assert.strictEqual(CatalogData.BEATS_INDEX.length, allBeats.length);
    assert.strictEqual(Object.keys(CatalogData.BEAT_BY_ID).length, allBeats.length);
    assert.strictEqual(CatalogData.STATS.personCount, persons.length);
    assert.strictEqual(CatalogData.STATS.factionCount, factions.length);
    return `${CatalogData.VOLUMES_CATALOG.length} vols, ${CatalogData.BEATS_INDEX.length} beats, ${CatalogData.STATS.totalHuNotes} Hu notes`;
  });

  // 2. Schema validation on all 6 datasets
  check('2. Schema validation across all 6 canonical datasets', () => {
    const checks = [
      ['vol_001.json', Schema.validateVolume(vol1Obj)],
      ['vol_002.json', Schema.validateVolume(vol2Obj)],
      ['vol_003_demo.json', Schema.validateVolume(vol3Obj)],
      ['vol_002_demo.json', Schema.validateVolume(vol2DemoObj)],
      ['factions_zhanguo.json', Schema.validateFactionWikiCollection(factionsObj)],
      ['persons_zhanguo.json', Schema.validatePersonWikiCollection(personsObj)],
    ];
    for (const [label, res] of checks) {
      assert.strictEqual(
        res.valid,
        true,
        `${label} failed schema validation: ${(res.errors || []).slice(0, 5).join('; ')}`
      );
    }

    // Verify referential integrity inside complete volumes (arrows/halos reference declared places, monotonic years, aligned paragraphs)
    for (const [label, volObj] of [
      ['vol_001.json', vol1Obj],
      ['vol_002.json', vol2Obj],
      ['vol_003_demo.json', vol3Obj],
    ]) {
      const beats = volObj.beats;
      for (let i = 0; i < beats.length; i++) {
        const b = beats[i];
        if (i > 0) {
          assert(b.year > beats[i - 1].year, `${label}: non-monotonic year at ${b.id} (${b.year} <= ${beats[i - 1].year})`);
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
        if (label !== 'vol_003_demo.json') {
          const built = Reader.buildInterleavedParagraphs(b.segments, b.translation);
          assert.strictEqual(built.aligned, true, `${label}/${b.id}: classical/translation paragraph count mismatch`);
        }
      }
    }
    return `6/6 valid (${allBeats.length} live beats + ${vol2DemoObj.beats.length} golden beats, ${factions.length} factions, ${persons.length} persons)`;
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
    return `${rule.headers.length} headers verified (strict script-src 'self')`;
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

    const ms = (performance.now() - t0).toFixed(1);
    return `${persons.length * 3} layouts in ${ms}ms, ${totalPills} pills, ${clanTrees} clan trees, ${lineageTrees} lineage trees`;
  });

  // 6. Beat-scoped homonym disambiguation invariants
  check('6. Beat-scoped homonym disambiguation invariants (v1b01, v1b14, v2b07, v2b23, v2b29, v2b40)', () => {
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
    return '6 critical homonym beats verified';
  });

  // 7. XSS escaping, About modal tri-locale attributions & Search bridge checks
  check('7. XSS escaping, About tri-locale attributions & Search bridge invariants', () => {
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

    for (const loc of ['zh', 'zh-tw', 'en']) {
      const html = About.renderModalInnerHtml(loc);
      assert(!/<[a-z][^>]*\son[a-z]+\s*=/i.test(html), `Inline handler found in about_modal.js for ${loc}`);
      for (const token of ['GPL', 'CHGIS', 'MITNC-1.0', 'DeanChensj/jiangshan-map']) {
        assert(html.includes(token), `Missing required attribution "${token}" in about_modal.js (${loc})`);
      }
      assert(html.includes(String(CatalogData.STATS.personCount)), `Missing dynamic personCount in about_modal.js (${loc})`);
      assert(html.includes(String(CatalogData.STATS.perVolume[2].beatCount)), `Missing dynamic Vol 2 beatCount in about_modal.js (${loc})`);
      assert(html.includes(String(CatalogData.STATS.perVolume[2].huNoteCount)), `Missing dynamic Vol 2 huNoteCount in about_modal.js (${loc})`);
    }

    const catalog = { persons, beats: allBeats, factions };
    assert.strictEqual(Search.searchTongjianCatalog('子夏', catalog)[0].personId, 'bu_shang');
    assert.strictEqual(Search.searchTongjianCatalog('吳起', catalog)[0].personId, 'wu_qi');
    assert.strictEqual(Search.searchTongjianCatalog('Sun Bin', catalog, { locale: 'en' })[0].personId, 'sun_bin');
    assert.strictEqual(Search.searchTongjianCatalog('Meng Ke', catalog, { locale: 'en' })[0].personId, 'meng_ke');
    assert.strictEqual(Search.searchTongjianCatalog('Su Qin', catalog, { locale: 'en' })[0].personId, 'su_qin');
    assert.strictEqual(Search.searchTongjianCatalog('Gongsun Yan', catalog, { locale: 'en' })[0].personId, 'gongsun_yan');
    assert.strictEqual(
      Search.searchTongjianCatalog('Lord Mengchang', catalog, { locale: 'en' })[0].personId,
      'tian_wen_mengchang'
    );
    const tianWenHits = Search.searchTongjianCatalog('田文', catalog)
      .filter((h) => h.tongjianKind === 'tj_person')
      .map((h) => h.personId);
    assert(
      tianWenHits.includes('tian_wen_wei') && tianWenHits.includes('tian_wen_mengchang'),
      `Search "田文" must return both tian_wen_wei and tian_wen_mengchang, got: ${JSON.stringify(tianWenHits)}`
    );
    assert.strictEqual(Search.searchTongjianCatalog('三家分晋', catalog)[0].beatId, 'tj_v001_b01');
    assert.strictEqual(Search.searchTongjianCatalog('桂陵之战', catalog)[0].beatId, 'tj_v002_b13');
    assert.strictEqual(Search.searchTongjianCatalog('丹阳之战', catalog)[0].beatId, 'tj_v003_b02');
    assert.strictEqual(Search.searchTongjianCatalog('田齐', catalog)[0].factionId, 'qi');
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

    return 'XSS + 3-locale About + 14 Search bridge assertions';
  });

  // 8. Non-blocking advisory: martial verbs without arrows or territoryPatches
  const advisories = [];
  for (const volObj of [vol1Obj, vol2Obj]) {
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
    console.log('  [ADVISORY] 0 martial-verb beats missing arrows/territoryPatches across Vol 1 & Vol 2.');
  } else {
    console.log(
      `  [ADVISORY] ${advisories.length} beat(s) in Vol 1–2 contain martial verbs (伐|攻|围|拔|克|灭) with 0 arrows & 0 territoryPatches:`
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
