#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { performance } = require('perf_hooks');

const schema = require('../../js/tongjian/schema.js');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const DEMO_PATH = path.join(REPO_ROOT, 'data', 'tongjian', 'vol_002_demo.json');
const VALIDATOR_CLI = path.join(REPO_ROOT, 'scripts', 'tongjian', 'validate_volume.js');

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  [FAIL] ${name}: ${err.message}`);
  }
}

function makeValidBeat(overrides = {}) {
  return Object.assign(
    {
      id: 'tj_test_001',
      volume: 2,
      year: -316,
      eraLabel: '周慎靓王五年',
      title: '测试节点',
      segments: [
        { type: 'text', content: '司马错伐蜀，取成都。' },
        { type: 'hu_note', content: '【胡三省注】蜀都成都。' },
      ],
      translation: '司马错攻打蜀国并攻克成都。',
      places: [
        { name: '咸阳', resolvedCoord: [108.701, 34.331], status: 'verified' },
        { name: '成都', resolvedCoord: [104.071, 30.571], status: 'verified' },
      ],
      territoryPatches: [
        {
          id: 'patch_poly',
          label: '蜀地入秦',
          fromFaction: '蜀',
          toFaction: '秦',
          tint: '#3d3934',
          mode: 'polygon',
          polygon: [
            [103.0, 30.0],
            [105.0, 30.0],
            [104.0, 32.0],
          ],
        },
      ],
      arrows: [
        {
          faction: '秦',
          tint: '#3d3934',
          fromPlace: '咸阳',
          toPlace: '成都',
          label: '司马错入蜀',
        },
      ],
    },
    overrides
  );
}

console.log('Running PR-01 Schema Unit & Perf Tests...\n');

// 1. Golden demo file validation
runTest('Golden demo data/tongjian/vol_002_demo.json passes validateVolume with 4 beats', () => {
  const demo = JSON.parse(fs.readFileSync(DEMO_PATH, 'utf8'));
  const res = schema.validateVolume(demo);
  assert.strictEqual(res.valid, true, `Expected valid demo, got errors: ${res.errors.join('; ')}`);
  assert.strictEqual(res.beatCount, 4);
  assert.deepStrictEqual(
    demo.beats.map((b) => b.year),
    [-338, -332, -316, -312]
  );
  for (const beat of demo.beats) {
    assert.ok(beat.segments.some((s) => s.type === 'hu_note'), `${beat.id} should include hu_note`);
    assert.ok(beat.territoryPatches && beat.territoryPatches.length >= 1, `${beat.id} should include territoryPatches`);
    assert.ok(beat.arrows && beat.arrows.length >= 1, `${beat.id} should include arrows`);
  }
});

// 2. Valid single beat (both polygon and halo modes)
runTest('Valid beat with polygon and halo patches passes', () => {
  const beat = makeValidBeat({
    territoryPatches: [
      {
        id: 'p1',
        label: '蜀地入秦',
        fromFaction: '蜀',
        toFaction: '秦',
        tint: '#3d3934',
        mode: 'polygon',
        polygon: [
          [103.0, 30.0],
          [105.0, 30.0],
          [104.0, 32.0],
        ],
      },
      {
        id: 'p2',
        label: '取都鄙七十三',
        fromFaction: '卫',
        toFaction: '赵',
        tint: 'rgba(181, 68, 52, 0.7)',
        mode: 'halo',
        centerPlace: '濮阳',
        radiusKm: 65,
      },
    ],
  });
  const res = schema.validateBeat(beat);
  assert.strictEqual(res.valid, true, res.errors.join('; '));
});

// 3. Missing required fields
runTest('Missing required top-level fields fail explicitly', () => {
  const required = ['id', 'volume', 'year', 'eraLabel', 'title', 'segments', 'places'];
  for (const field of required) {
    const bad = makeValidBeat();
    delete bad[field];
    const res = schema.validateBeat(bad);
    assert.strictEqual(res.valid, false, `Expected failure when missing "${field}"`);
    assert.ok(
      res.errors.some((e) => e.includes(`.${field}`)),
      `Expected error mentioning .${field}, got: ${res.errors.join('; ')}`
    );
  }
});

// 4. Invalid years
runTest('Invalid years (0, out-of-range, float, string) fail', () => {
  for (const badYear of [0, -500, 2500, -316.5, '-316', NaN]) {
    const res = schema.validateBeat(makeValidBeat({ year: badYear }));
    assert.strictEqual(res.valid, false, `Expected year=${String(badYear)} to fail`);
    assert.ok(res.errors.some((e) => e.includes('.year')));
  }
});

// 4b. Optional beat.baseMapYear validation and resolveBeatBaseMapYear helper
runTest('Optional beat.baseMapYear validates and resolveBeatBaseMapYear resolves baseMapYear with fallback to year', () => {
  const validRes = schema.validateBeat(makeValidBeat({ year: -206, baseMapYear: -207 }));
  assert.strictEqual(validRes.valid, true, validRes.errors.join('; '));

  for (const badYear of [0, -500, 2500, -207.5, '-207', NaN, null]) {
    const res = schema.validateBeat(makeValidBeat({ year: -206, baseMapYear: badYear }));
    assert.strictEqual(res.valid, false, `Expected baseMapYear=${String(badYear)} to fail`);
    assert.ok(res.errors.some((e) => e.includes('.baseMapYear')));
  }

  assert.strictEqual(schema.resolveBeatBaseMapYear({ year: -206, baseMapYear: -207 }), -207);
  assert.strictEqual(schema.resolveBeatBaseMapYear({ year: -206 }), -206);
  assert.strictEqual(schema.resolveBeatBaseMapYear({ year: -206, baseMapYear: 0 }), -206);
  assert.strictEqual(schema.resolveBeatBaseMapYear(null), null);
});

// 5. Missing or invalid tint
runTest('Missing or invalid tint on territoryPatch and arrow fails', () => {
  const noPatchTint = makeValidBeat();
  delete noPatchTint.territoryPatches[0].tint;
  const r1 = schema.validateBeat(noPatchTint);
  assert.strictEqual(r1.valid, false);
  assert.ok(r1.errors.some((e) => e.includes('.tint')));

  const badArrowTint = makeValidBeat();
  badArrowTint.arrows[0].tint = 'not-a-color';
  const r2 = schema.validateBeat(badArrowTint);
  assert.strictEqual(r2.valid, false);
  assert.ok(r2.errors.some((e) => e.includes('.tint')));
});

// 6. Invalid patch mode
runTest('Invalid territoryPatch mode fails', () => {
  const bad = makeValidBeat();
  bad.territoryPatches[0].mode = 'circle';
  const res = schema.validateBeat(bad);
  assert.strictEqual(res.valid, false);
  assert.ok(res.errors.some((e) => e.includes('.mode')));
});

// 7. Mutual exclusion: polygon vs centerPlace / radiusKm
runTest('polygon mode requires polygon (>=3 pts) and forbids centerPlace/radiusKm', () => {
  const missingPoly = makeValidBeat();
  delete missingPoly.territoryPatches[0].polygon;
  assert.strictEqual(schema.validateBeat(missingPoly).valid, false);

  const tooFewPts = makeValidBeat();
  tooFewPts.territoryPatches[0].polygon = [
    [104, 30],
    [105, 31],
  ];
  assert.strictEqual(schema.validateBeat(tooFewPts).valid, false);

  const conflictCenter = makeValidBeat();
  conflictCenter.territoryPatches[0].centerPlace = '成都';
  const rConflict = schema.validateBeat(conflictCenter);
  assert.strictEqual(rConflict.valid, false);
  assert.ok(rConflict.errors.some((e) => e.includes('mutually exclusive')));

  const conflictRadius = makeValidBeat();
  conflictRadius.territoryPatches[0].radiusKm = 50;
  assert.strictEqual(schema.validateBeat(conflictRadius).valid, false);
});

runTest('halo mode requires centerPlace and forbids polygon; radiusKm must be > 0', () => {
  const haloMissingCenter = makeValidBeat({
    territoryPatches: [
      {
        id: 'h1',
        label: '卫地蚕食',
        fromFaction: '卫',
        toFaction: '赵',
        tint: '#b54434',
        mode: 'halo',
      },
    ],
  });
  assert.strictEqual(schema.validateBeat(haloMissingCenter).valid, false);

  const haloWithPoly = makeValidBeat({
    territoryPatches: [
      {
        id: 'h2',
        label: '卫地蚕食',
        fromFaction: '卫',
        toFaction: '赵',
        tint: '#b54434',
        mode: 'halo',
        centerPlace: '濮阳',
        polygon: [
          [114, 35],
          [116, 35],
          [115, 36],
        ],
      },
    ],
  });
  const rConflict = schema.validateBeat(haloWithPoly);
  assert.strictEqual(rConflict.valid, false);
  assert.ok(rConflict.errors.some((e) => e.includes('mutually exclusive')));

  const haloBadRadius = makeValidBeat({
    territoryPatches: [
      {
        id: 'h3',
        label: '卫地蚕食',
        fromFaction: '卫',
        toFaction: '赵',
        tint: '#b54434',
        mode: 'halo',
        centerPlace: '濮阳',
        radiusKm: -10,
      },
    ],
  });
  assert.strictEqual(schema.validateBeat(haloBadRadius).valid, false);
});

// 8. Segments, PlaceRef, Arrow, Duplicate IDs
runTest('Invalid segment type, place status, coord range, identical arrow endpoints, duplicate beat IDs fail', () => {
  const onlyHuNote = makeValidBeat({
    segments: [{ type: 'hu_note', content: '只有注没有正文' }],
  });
  assert.strictEqual(schema.validateBeat(onlyHuNote).valid, false);

  const badPlaceStatus = makeValidBeat({
    places: [{ name: '成都', status: 'unknown' }],
  });
  assert.strictEqual(schema.validateBeat(badPlaceStatus).valid, false);

  const badPlaceCoord = makeValidBeat({
    places: [{ name: '成都', resolvedCoord: [200, 30], status: 'verified' }],
  });
  assert.strictEqual(schema.validateBeat(badPlaceCoord).valid, false);

  const sameArrowEndpoints = makeValidBeat({
    arrows: [{ faction: '秦', tint: '#3d3934', fromPlace: '咸阳', toPlace: '咸阳' }],
  });
  assert.strictEqual(schema.validateBeat(sameArrowEndpoints).valid, false);

  const dupVolume = schema.validateVolume([makeValidBeat({ id: 'dup' }), makeValidBeat({ id: 'dup' })]);
  assert.strictEqual(dupVolume.valid, false);
  assert.ok(dupVolume.errors.some((e) => e.includes('duplicate beat id')));
});

// 8b. Optional beat.shortTitle contract
runTest('Optional beat.shortTitle validates Chunqiu length [2..14], no control chars, and no edge punctuation', () => {
  assert.strictEqual(schema.SHORT_TITLE_MIN_LEN, 2);
  assert.strictEqual(schema.SHORT_TITLE_MAX_LEN, 14);

  const validRes = schema.validateBeat(makeValidBeat({ shortTitle: '主父传国·怀王入秦' }));
  assert.strictEqual(validRes.valid, true, validRes.errors.join('; '));

  const maxLenRes = schema.validateBeat(makeValidBeat({ shortTitle: '赵武灵王传国自号主父与楚怀王' }));
  assert.strictEqual(maxLenRes.valid, true, maxLenRes.errors.join('; '));

  for (const emptyVal of ['', '   ', '\t']) {
    const res = schema.validateBeat(makeValidBeat({ shortTitle: emptyVal }));
    assert.strictEqual(res.valid, false, `Expected empty/whitespace shortTitle=${JSON.stringify(emptyVal)} to fail`);
    assert.ok(res.errors.some((e) => e.includes('.shortTitle')));
  }

  const tooShort = schema.validateBeat(makeValidBeat({ shortTitle: '秦' }));
  assert.strictEqual(tooShort.valid, false);
  assert.ok(tooShort.errors.some((e) => e.includes('.shortTitle')));

  const tooLong = schema.validateBeat(makeValidBeat({ shortTitle: '赵武灵王传国自号主父与楚怀王入' }));
  assert.strictEqual(tooLong.valid, false);
  assert.ok(tooLong.errors.some((e) => e.includes('.shortTitle')));

  for (const badPunct of ['三家分晋：', '·三家分晋', '三家分晋，', '三家分晋·']) {
    const res = schema.validateBeat(makeValidBeat({ shortTitle: badPunct }));
    assert.strictEqual(res.valid, false, `Expected edge-punct shortTitle=${JSON.stringify(badPunct)} to fail`);
    assert.ok(res.errors.some((e) => e.includes('.shortTitle')));
  }

  const withCtrl = schema.validateBeat(makeValidBeat({ shortTitle: '三家\n分晋' }));
  assert.strictEqual(withCtrl.valid, false);
  assert.ok(withCtrl.errors.some((e) => e.includes('.shortTitle')));
});

// 9. FactionWiki schema validation
runTest('FactionWiki validator accepts valid wiki and rejects inverted/zero year ranges', () => {
  const validWiki = {
    factionId: 'qin',
    title: '秦',
    genealogyKey: '秦',
    jishibenmo: [
      {
        title: '秦并六国',
        yearStart: -338,
        yearEnd: -221,
        summary: '自商鞅变法克河西、司马错灭巴蜀至嬴政统一天下。',
        relatedBeatIds: ['tj_v002_b01', 'tj_v002_b03', 'tj_v002_b04'],
      },
    ],
  };
  assert.strictEqual(schema.validateFactionWiki(validWiki).valid, true);
  assert.strictEqual(schema.validateFactionWikiCollection([validWiki]).valid, true);

  const invertedWiki = JSON.parse(JSON.stringify(validWiki));
  invertedWiki.jishibenmo[0].yearStart = -221;
  invertedWiki.jishibenmo[0].yearEnd = -338;
  assert.strictEqual(schema.validateFactionWiki(invertedWiki).valid, false);

  const zeroYearWiki = JSON.parse(JSON.stringify(validWiki));
  zeroYearWiki.jishibenmo[0].yearEnd = 0;
  assert.strictEqual(schema.validateFactionWiki(zeroYearWiki).valid, false);
});

runTest('PersonProfile validator accepts valid activeVolumes and rejects invalid/duplicate values', () => {
  const basePerson = {
    id: 'qin_shihuang',
    canonicalName: '嬴政',
    factionId: 'qin',
    factionLabel: '秦 · 皇帝',
    roles: ['秦始皇帝'],
    autoMatchForms: ['秦始皇', '始皇帝'],
    summary: '秦始皇帝，统一六国。',
    relatedBeatIds: [],
  };
  assert.strictEqual(schema.validatePersonProfile(basePerson).valid, true);
  assert.strictEqual(schema.validatePersonProfile({ ...basePerson, activeVolumes: [6, 7, 8] }).valid, true);
  assert.strictEqual(schema.validatePersonProfile({ ...basePerson, activeVolumes: [] }).valid, false);
  assert.strictEqual(schema.validatePersonProfile({ ...basePerson, activeVolumes: [0] }).valid, false);
  assert.strictEqual(schema.validatePersonProfile({ ...basePerson, activeVolumes: [295] }).valid, false);
  assert.strictEqual(schema.validatePersonProfile({ ...basePerson, activeVolumes: [6, 6] }).valid, false);
  assert.strictEqual(schema.validatePersonProfile({ ...basePerson, activeVolumes: '6' }).valid, false);
});

// 10. CLI exit code & output tests
runTest('CLI validate_volume.js outputs "PASS (4 beats)" and exit code 0 on demo', () => {
  const proc = spawnSync(process.execPath, [VALIDATOR_CLI, DEMO_PATH], { encoding: 'utf8' });
  assert.strictEqual(proc.status, 0, `Expected exit 0, stderr=${proc.stderr}`);
  assert.strictEqual(proc.stdout.trim(), 'PASS (4 beats)');
});

runTest('CLI validate_volume.js exits non-zero on invalid year or missing tint', () => {
  const tmpBadYear = path.join(os.tmpdir(), `tj_bad_year_${Date.now()}.json`);
  const tmpBadTint = path.join(os.tmpdir(), `tj_bad_tint_${Date.now()}.json`);
  try {
    fs.writeFileSync(tmpBadYear, JSON.stringify({ beats: [makeValidBeat({ year: 0 })] }), 'utf8');
    const p1 = spawnSync(process.execPath, [VALIDATOR_CLI, tmpBadYear], { encoding: 'utf8' });
    assert.notStrictEqual(p1.status, 0);
    assert.ok(p1.stderr.includes('.year'), `Expected .year error in stderr: ${p1.stderr}`);

    const noTint = makeValidBeat();
    delete noTint.territoryPatches[0].tint;
    fs.writeFileSync(tmpBadTint, JSON.stringify({ beats: [noTint] }), 'utf8');
    const p2 = spawnSync(process.execPath, [VALIDATOR_CLI, tmpBadTint], { encoding: 'utf8' });
    assert.notStrictEqual(p2.status, 0);
    assert.ok(p2.stderr.includes('.tint'), `Expected .tint error in stderr: ${p2.stderr}`);
  } finally {
    if (fs.existsSync(tmpBadYear)) fs.unlinkSync(tmpBadYear);
    if (fs.existsSync(tmpBadTint)) fs.unlinkSync(tmpBadTint);
  }
});

// 11. Performance benchmark: 100 beats < 50 ms
let perfElapsedMs = 0;
runTest('Perf: validating a 100-beat volume completes in under 50 ms', () => {
  const demo = JSON.parse(fs.readFileSync(DEMO_PATH, 'utf8'));
  const hundredBeats = [];
  for (let i = 0; i < 100; i++) {
    const base = demo.beats[i % demo.beats.length];
    const cloned = JSON.parse(JSON.stringify(base));
    cloned.id = `tj_perf_${String(i + 1).padStart(3, '0')}`;
    hundredBeats.push(cloned);
  }
  const volumeObj = { volume: 2, title: 'Perf 100-beat Volume', beats: hundredBeats };

  // Warmup
  schema.validateVolume(volumeObj);

  const t0 = performance.now();
  const res = schema.validateVolume(volumeObj);
  const t1 = performance.now();
  perfElapsedMs = t1 - t0;

  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.beatCount, 100);
  assert.ok(perfElapsedMs < 50, `Expected < 50 ms, actual ${perfElapsedMs.toFixed(3)} ms`);
});

console.log(`\nSummary: ${passed} passed, ${failed} failed. Perf (100 beats): ${perfElapsedMs.toFixed(3)} ms`);
process.exit(failed > 0 ? 1 : 0);
