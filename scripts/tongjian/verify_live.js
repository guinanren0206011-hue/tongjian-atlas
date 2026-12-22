#!/usr/bin/env node
'use strict';

/**
 * Tongjian Atlas — Unified Headless Chrome CDP Live Verifier (Desktop 1440x900 + Mobile 390x844)
 * Pure zero-dependency Node script using native WebSocket + Chrome DevTools Protocol.
 *
 * Usage:
 *   node scripts/tongjian/verify_live.js
 *   node scripts/tongjian/verify_live.js --vols 1,2
 *   node scripts/tongjian/verify_live.js --vols 1,2 --screenshots ./tmp_shots
 *   node scripts/tongjian/verify_live.js --vols 2 --skip-mobile --port 18810
 *
 * Environment:
 *   CHROME_PATH  Optional explicit path to Chrome / Chromium / Edge executable.
 */

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const EDGEONE_PATH = path.join(REPO_ROOT, 'edgeone.json');
const CatalogData = require('../../js/tongjian/catalog_data.js');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};

const FORBIDDEN_HOST_RE = /(?:deanchen\.me|busuanzi|atlas_track|feedback\.deanchen\.me)/i;

function printUsage() {
  console.log(
    [
      'Usage: node scripts/tongjian/verify_live.js [options]',
      '',
      'Options:',
      '  --vols <list>          Comma-separated volume numbers to sweep (default: 1,2)',
      '  --screenshots <dir>    Optional output directory for PNG snapshots (disabled by default)',
      '  --skip-mobile          Skip 390x844 mobile viewport verification (default: false)',
      '  --port <num>           Local HTTP server port (default: 18799)',
      '  -h, --help             Show this help message',
    ].join('\n')
  );
}

function parseArgs(argv) {
  const opts = {
    vols: [1, 2],
    screenshotsDir: null,
    skipMobile: false,
    port: 18799,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      printUsage();
      process.exit(0);
    } else if (arg === '--skip-mobile') {
      opts.skipMobile = true;
    } else if (arg === '--vols' || arg.startsWith('--vols=')) {
      const raw = arg.includes('=') ? arg.slice('--vols='.length) : argv[++i];
      if (!raw) throw new Error('Missing value for --vols');
      const nums = raw
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      if (nums.length === 0) throw new Error(`Invalid --vols value: "${raw}"`);
      opts.vols = Array.from(new Set(nums));
    } else if (arg === '--screenshots' || arg.startsWith('--screenshots=')) {
      const raw = arg.includes('=') ? arg.slice('--screenshots='.length) : argv[++i];
      if (!raw) throw new Error('Missing value for --screenshots');
      opts.screenshotsDir = path.resolve(process.cwd(), raw);
    } else if (arg === '--port' || arg.startsWith('--port=')) {
      const raw = arg.includes('=') ? arg.slice('--port='.length) : argv[++i];
      const port = Number(raw);
      if (!Number.isInteger(port) || port < 1024 || port > 65000) {
        throw new Error(`Invalid --port value: "${raw}"`);
      }
      opts.port = port;
    } else {
      throw new Error(`Unknown CLI argument: "${arg}"`);
    }
  }
  return opts;
}

function detectBrowserExecutable() {
  if (process.env.CHROME_PATH) {
    const envPath = process.env.CHROME_PATH.trim();
    if (fs.existsSync(envPath)) return envPath;
    throw new Error(`CHROME_PATH does not exist: ${envPath}`);
  }

  const candidates = [];
  if (process.platform === 'win32') {
    const localApp = process.env.LOCALAPPDATA || '';
    candidates.push(
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(localApp, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      path.join(localApp, 'Chromium', 'Application', 'chrome.exe')
    );
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
    );
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge'
    );
  }

  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }

  const whichCmd = process.platform === 'win32' ? 'where' : 'which';
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser', 'chrome', 'msedge']) {
    const res = spawnSync(whichCmd, [bin], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout) {
      const first = res.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
      if (first && fs.existsSync(first)) return first;
    }
  }

  throw new Error(
    'Could not locate Chrome, Chromium, or Edge. Install a Chromium-based browser or set CHROME_PATH.'
  );
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject);
  });
}

function startCspServer(port) {
  const edgeoneCfg = JSON.parse(fs.readFileSync(EDGEONE_PATH, 'utf8'));
  const globalRule = edgeoneCfg.headers && edgeoneCfg.headers.find((h) => h.source === '/*');
  assert(globalRule && Array.isArray(globalRule.headers), 'Missing global /* header rule in edgeone.json');

  const secHeaders = {};
  for (const h of globalRule.headers) {
    secHeaders[h.key] =
      h.key === 'Content-Security-Policy'
        ? h.value.replace(/;\s*upgrade-insecure-requests\b/i, '')
        : h.value;
  }

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0];
      let cleanUrl;
      try {
        cleanUrl = decodeURIComponent(rawUrl);
      } catch {
        res.writeHead(400, secHeaders);
        res.end('Bad Request');
        return;
      }
      const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const full = path.resolve(REPO_ROOT, rel);
      const relFromRoot = path.relative(REPO_ROOT, full);
      if (relFromRoot.startsWith('..') || path.isAbsolute(relFromRoot) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404, secHeaders);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, {
        ...secHeaders,
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      fs.createReadStream(full).pipe(res);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, secHeaders }));
  });
}

class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => {
      this.ws.addEventListener('open', res, { once: true });
      this.ws.addEventListener('error', rej, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message || JSON.stringify(m.error)));
        else resolve(m.result);
      } else if (m.method && this.handlers.has(m.method)) {
        for (const fn of this.handlers.get(m.method)) fn(m.params);
      }
    });
  }
  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalExpr(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error('Eval exception: ' + JSON.stringify(res.exceptionDetails));
    }
    return res.result ? res.result.value : undefined;
  }
  async screenshot(outFile) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outFile, Buffer.from(res.data, 'base64'));
  }
  close() {
    try {
      this.ws.close();
    } catch (_) {}
  }
}

async function waitForReady(cdp) {
  const expectedPersons = CatalogData.STATS.personCount;
  const expectedVol1Beats = CatalogData.STATS.perVolume[1].beatCount;
  for (let i = 0; i < 80; i++) {
    const ready = await cdp.evalExpr(`Boolean(
      window.atlasApp &&
      window.TongjianCatalogData &&
      window.TongjianReader && window.TongjianReader.getState().beatCount >= ${expectedVol1Beats} &&
      window.TongjianPersonDrawer && window.TongjianPersonDrawer.getState().personCount >= ${expectedPersons} &&
      window.TongjianFactionDrawer && window.TongjianFactionDrawer.getState().factionsLoaded &&
      window.TongjianPersonGraph &&
      window.TongjianAboutModal && window.TongjianAboutModal.getState().mounted &&
      window.TongjianSearchBridge && window.TongjianSearchBridge.getState().hooked
    )`);
    if (ready) return;
    await sleep(150);
  }
  throw new Error('Timed out waiting for Tongjian Atlas modules to initialize');
}

async function cleanupDirWithRetry(dirPath) {
  for (let i = 0; i < 6; i++) {
    if (!fs.existsSync(dirPath)) return;
    try {
      fs.rmSync(dirPath, { recursive: true, force: true });
      return;
    } catch (_) {
      await sleep(180);
    }
  }
}

async function runSuite() {
  const opts = parseArgs(process.argv.slice(2));
  const browserBin = detectBrowserExecutable();
  const httpPort = opts.port;
  const cdpPort = httpPort + 500;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tongjian-cdp-'));

  if (opts.screenshotsDir) {
    fs.mkdirSync(opts.screenshotsDir, { recursive: true });
  }

  const maybeShot = async (cdp, filename) => {
    if (!opts.screenshotsDir) return;
    await cdp.screenshot(path.join(opts.screenshotsDir, filename));
  };

  console.log(`=== Tongjian Atlas Unified Live Verifier ===`);
  console.log(`Browser: ${browserBin}`);
  console.log(`Volumes: ${opts.vols.join(', ')} | Mobile: ${opts.skipMobile ? 'skipped' : '390x844'} | Port: ${httpPort}\n`);

  const { server } = await startCspServer(httpPort);
  const chrome = spawn(
    browserBin,
    [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDataDir}`,
      '--window-size=1440,900',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  let cdp = null;
  try {
    let target = null;
    for (let i = 0; i < 60; i++) {
      try {
        const list = await getJson(`http://127.0.0.1:${cdpPort}/json/list`);
        target = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (target) break;
      } catch (_) {}
      await sleep(150);
    }
    assert(target, `Failed to attach to headless browser CDP on port ${cdpPort}`);

    cdp = new CDP(target.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    const cspViolations = [];
    const pageErrors = [];
    const forbiddenReqs = [];

    cdp.on('Runtime.exceptionThrown', (p) => {
      pageErrors.push(p.exceptionDetails && (p.exceptionDetails.text || p.exceptionDetails.exception?.description));
    });
    cdp.on('Runtime.consoleAPICalled', (p) => {
      const txt = (p.args || []).map((a) => a.value || a.description || '').join(' ');
      if (/Content Security Policy|Refused to/i.test(txt)) cspViolations.push(txt);
    });
    cdp.on('Network.requestWillBeSent', (p) => {
      const url = p.request && p.request.url ? p.request.url : '';
      if (FORBIDDEN_HOST_RE.test(url)) forbiddenReqs.push(url);
    });

    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source:
        'window.__tjCspEvents = []; window.addEventListener("securitypolicyviolation", (e) => { window.__tjCspEvents.push({ directive: e.violatedDirective, blocked: e.blockedURI }); });',
    });

    // ---------------- DESKTOP 1440x900 ----------------
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/` });
    await waitForReady(cdp);
    await sleep(250);

    // 1. Verify catalog selector matches TongjianCatalogData
    const catalogUi = await cdp.evalExpr(`(() => {
      const sel = document.getElementById('tj-volume-select');
      return {
        optCount: sel ? sel.options.length : 0,
        optLabels: sel ? Array.from(sel.options).map((o) => o.textContent) : [],
        expectedLabels: window.TongjianCatalogData.VOLUMES_CATALOG.map((v) => v.label),
      };
    })()`);
    assert.deepStrictEqual(
      catalogUi.optLabels,
      catalogUi.expectedLabels,
      'Volume selector labels do not match TongjianCatalogData.VOLUMES_CATALOG'
    );
    console.log(`[PASS] Desktop 1440x900 boot & single-source volume selector (${catalogUi.optCount} vols)`);

    // 2. Sweep every beat in requested --vols
    let grandTotalPairs = 0;
    for (const volNum of opts.vols) {
      const volMeta = CatalogData.VOLUMES_CATALOG.find((v) => v.volume === volNum);
      assert(volMeta, `Requested volume ${volNum} not found in VOLUMES_CATALOG`);

      const sweep = await cdp.evalExpr(`(async () => {
        const sel = document.getElementById('tj-volume-select');
        const targetUrl = ${JSON.stringify(volMeta.url)};
        if (window.TongjianReader.getState().volumeNumber !== ${volNum}) {
          sel.value = targetUrl;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          for (let i = 0; i < 50; i++) {
            const st = window.TongjianReader.getState();
            if (st.volumeNumber === ${volNum} && st.beatCount === ${volMeta.beatCount}) break;
            await new Promise((r) => setTimeout(r, 80));
          }
        }
        const reader = window.TongjianReader;
        const beats = reader.getBeats();
        let maxRenderMs = 0;
        let totalRenderMs = 0;
        let totalHuBadges = 0;
        let totalTransBtns = 0;
        let totalLabelPairsChecked = 0;
        const overlapBeats = [];

        const measureVisibleOverlaps = () => {
          const items = Array.from(document.querySelectorAll('#tongjian-overlay rect.tj-ov-chip-bg'))
            .filter((el) => {
              const g = el.closest('g');
              return !(g && g.classList.contains('is-lod-hidden'));
            })
            .map((el) => {
              const g = el.closest('g');
              const txt = g ? (g.textContent || '').trim() : '';
              return { rect: el.getBoundingClientRect(), txt };
            })
            .filter((it) => it.rect.width > 1 && it.rect.height > 1);
          let pairsChecked = 0;
          const overlapPairs = [];
          for (let a = 0; a < items.length; a++) {
            for (let b = a + 1; b < items.length; b++) {
              pairsChecked++;
              const ra = items[a].rect;
              const rb = items[b].rect;
              const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
              const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
              if (ox > 1.5 && oy > 1.5) {
                overlapPairs.push({ a: items[a].txt, b: items[b].txt, ox: Number(ox.toFixed(1)), oy: Number(oy.toFixed(1)) });
              }
            }
          }
          return { pairsChecked, overlapPairs };
        };

        const waitForCameraFlightDone = async (maxWaitMs = 950) => {
          const app = window.atlasApp;
          const start = performance.now();
          while (performance.now() - start < maxWaitMs) {
            const busy = Boolean(app && (app.flyRaf || app._camRaf !== null || app._cameraSettleTimer));
            if (!busy) {
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              break;
            }
            await new Promise((r) => setTimeout(r, 40));
          }
        };

        for (let i = 0; i < beats.length; i++) {
          reader.selectBeat(i);
          await new Promise((r) => setTimeout(r, 45));
          const st = reader.getState();
          totalRenderMs += st.lastRenderMs;
          if (st.lastRenderMs > maxRenderMs) maxRenderMs = st.lastRenderMs;
          totalHuBadges += document.querySelectorAll('#tj-reader-scroll .tj-hu-badge').length;
          totalTransBtns += document.querySelectorAll('#tj-reader-scroll .tj-para-trans-btn').length;

          let diag = measureVisibleOverlaps();
          if (diag.overlapPairs.length > 0) {
            await waitForCameraFlightDone();
            diag = measureVisibleOverlaps();
          }
          totalLabelPairsChecked += diag.pairsChecked;
          if (diag.overlapPairs.length > 0) {
            const zoom = window.atlasApp && window.atlasApp.camera ? Number((window.atlasApp.camera.k || window.atlasApp.camera.scale || 0).toFixed(3)) : null;
            overlapBeats.push({ idx: i, id: beats[i].id, year: beats[i].year, zoom, beatOverlaps: diag.overlapPairs.length, overlapPairs: diag.overlapPairs });
          }
        }

        // Interactive Hu-note popover & [译] toggle smoke check on a beat that has both
        let huPopoverOpened = false;
        let transToggled = false;
        for (let i = 0; i < beats.length; i++) {
          reader.selectBeat(i);
          await new Promise((r) => setTimeout(r, 40));
          const huBtn = document.querySelector('#tj-reader-scroll .tj-hu-badge');
          const trBtn = document.querySelector('#tj-reader-scroll .tj-para-trans-btn');
          if (huBtn && trBtn) {
            huBtn.click();
            await new Promise((r) => setTimeout(r, 50));
            huPopoverOpened = !document.getElementById('tj-hu-popover').classList.contains('is-hidden');
            reader.closeHuPopover();
            trBtn.click();
            await new Promise((r) => setTimeout(r, 50));
            transToggled = trBtn.getAttribute('aria-expanded') === 'true';
            trBtn.click();
            break;
          }
        }

        return {
          volNumber: reader.getState().volumeNumber,
          count: beats.length,
          avgRenderMs: totalRenderMs / beats.length,
          maxRenderMs,
          totalHuBadges,
          totalTransBtns,
          totalLabelPairsChecked,
          overlapBeats,
          huPopoverOpened,
          transToggled,
        };
      })()`);

      assert.strictEqual(sweep.volNumber, volNum, `Failed to load Volume ${volNum}`);
      assert.strictEqual(sweep.count, volMeta.beatCount, `Vol ${volNum} beat count mismatch`);
      assert.strictEqual(
        sweep.totalHuBadges,
        volMeta.huNoteCount,
        `Vol ${volNum} rendered Hu-note badges mismatch: expected ${volMeta.huNoteCount}, got ${sweep.totalHuBadges}`
      );
      assert(sweep.totalTransBtns >= volMeta.beatCount, `Vol ${volNum} missing [译] buttons: ${sweep.totalTransBtns}`);
      assert.strictEqual(sweep.huPopoverOpened, true, `Vol ${volNum} Hu-note popover failed to open`);
      assert.strictEqual(sweep.transToggled, true, `Vol ${volNum} [译] toggle failed to expand`);
      assert(
        sweep.totalLabelPairsChecked > 0,
        `Vol ${volNum} non-vacuous overlay label check failed (0 pairs checked)`
      );
      assert.strictEqual(
        sweep.overlapBeats.length,
        0,
        `Vol ${volNum} SVG overlay label overlaps detected: ${JSON.stringify(sweep.overlapBeats)}`
      );
      grandTotalPairs += sweep.totalLabelPairsChecked;
      console.log(
        `[PASS] Vol ${volNum} sweep (${sweep.count} beats, ${sweep.totalHuBadges} Hu badges, ${sweep.totalTransBtns} [译] btns, 0 overlaps across ${sweep.totalLabelPairsChecked} label pairs, avg=${sweep.avgRenderMs.toFixed(2)}ms max=${sweep.maxRenderMs.toFixed(2)}ms)`
      );
    }
    assert(grandTotalPairs > 0, 'Non-vacuous check failed: 0 overlay label pairs checked overall');

    // 3. Vol 2 -353 inline person tags, Sun Bin lazy journey, Mencius lineage, Mengchang clan, Guigu lineage, -333 DOM
    const guilingPersonCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_002.json', { initialIndex: 12, syncMap: true });
      await new Promise((r) => setTimeout(r, 220));
      const tags = Array.from(document.querySelectorAll('#tj-reader-scroll .tj-person-tag')).map((el) => ({
        id: el.getAttribute('data-person-id'),
        surface: el.getAttribute('data-surface'),
      }));
      const sunBtn =
        document.querySelector('#tj-reader-scroll .tj-person-tag[data-person-id="sun_bin"][data-surface="孙子"]') ||
        document.querySelector('#tj-reader-scroll .tj-person-tag[data-person-id="sun_bin"]');
      sunBtn.click();
      await new Promise((r) => setTimeout(r, 140));
      const hasSvg = Boolean(document.querySelector('#tj-person-graph-slot svg'));
      const journeyBtn = document.querySelector('#tj-person-view [data-upstream-person="sunbin"]');
      return {
        tags,
        activeId: window.TongjianPersonDrawer.getState().activePersonId,
        hasSvg,
        hasJourneyBtn: Boolean(journeyBtn),
      };
    })()`);
    assert(guilingPersonCheck.tags.some((t) => t.id === 'sun_bin' && t.surface === '孙膑'));
    assert(guilingPersonCheck.tags.some((t) => t.id === 'sun_bin' && t.surface === '孙子'));
    assert(guilingPersonCheck.tags.some((t) => t.id === 'pang_juan' && t.surface === '庞涓'));
    assert(guilingPersonCheck.tags.some((t) => t.id === 'tian_ji' && t.surface === '田忌'));
    assert.strictEqual(guilingPersonCheck.activeId, 'sun_bin');
    assert.strictEqual(guilingPersonCheck.hasSvg, true);
    assert.strictEqual(guilingPersonCheck.hasJourneyBtn, true, 'Missing Sun Bin lazy journey button');
    await maybeShot(cdp, 'desktop_vol2_guiling_sunbin.png');

    const sunJourney = await cdp.evalExpr(`(async () => {
      const btn = document.querySelector('#tj-person-view [data-upstream-person="sunbin"]');
      btn.click();
      for (let i = 0; i < 40; i++) {
        const ap = window.atlasApp && window.atlasApp.activePerson;
        if (ap && ap.profiles && ap.profiles.some((p) => p.key === 'sunbin')) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      const ap = window.atlasApp && window.atlasApp.activePerson;
      const keys = ap && ap.profiles ? ap.profiles.map((p) => p.key) : [];
      const evCount = ap && ap.events ? ap.events.length : 0;
      if (window.atlasApp && typeof window.atlasApp.closePersonChronicle === 'function') {
        window.atlasApp.closePersonChronicle();
      }
      return { keys, evCount };
    })()`);
    assert(
      sunJourney.keys.includes('sunbin') && sunJourney.evCount >= 2,
      'Sun Bin lazy upstream journey failed: ' + JSON.stringify(sunJourney)
    );
    console.log(`[PASS] Vol 2 -353 inline person tags & Sun Bin lazy upstream journey (${sunJourney.evCount} stops)`);

    const mengCheck = await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('meng_ke');
      await new Promise((r) => setTimeout(r, 120));
      const linBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="lineage"]');
      if (!linBtn) throw new Error('Missing Mencius lineage button');
      linBtn.click();
      await new Promise((r) => setTimeout(r, 120));
      const svg = document.querySelector('#tj-person-graph-slot svg');
      return {
        viewMode: svg ? svg.getAttribute('data-view') : '',
        svgText: svg ? svg.textContent : '',
        luPillStatic: Boolean(document.querySelector('#tj-person-view .tj-per-faction-pill.is-static')),
      };
    })()`);
    assert.strictEqual(mengCheck.viewMode, 'lineage');
    assert(mengCheck.svgText.includes('孔伋') && mengCheck.svgText.includes('孟轲'), 'Mencius lineage missing 孔伋/孟轲');
    assert.strictEqual(mengCheck.luPillStatic, true, 'Mencius lu pill must be static');
    await maybeShot(cdp, 'desktop_mencius_lineage.png');

    const mengchangCheck = await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('tian_wen_mengchang');
      await new Promise((r) => setTimeout(r, 120));
      const clanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (!clanBtn) throw new Error('Missing Lord Mengchang clan button');
      clanBtn.click();
      await new Promise((r) => setTimeout(r, 120));
      const svg = document.querySelector('#tj-person-graph-slot svg');
      return {
        viewMode: svg ? svg.getAttribute('data-view') : '',
        svgText: svg ? svg.textContent : '',
      };
    })()`);
    assert.strictEqual(mengchangCheck.viewMode, 'clan');
    assert(
      mengchangCheck.svgText.includes('田因齐') &&
        mengchangCheck.svgText.includes('田婴') &&
        mengchangCheck.svgText.includes('田文'),
      'Lord Mengchang clan tree missing 田因齐/田婴/田文: ' + mengchangCheck.svgText
    );
    await maybeShot(cdp, 'desktop_mengchang_clan.png');

    const guiguCheck = await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('sun_bin');
      await new Promise((r) => setTimeout(r, 120));
      const linBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="lineage"]');
      if (!linBtn) throw new Error('Missing Sun Bin lineage button');
      linBtn.click();
      await new Promise((r) => setTimeout(r, 120));
      const svg = document.querySelector('#tj-person-graph-slot svg');
      return {
        viewMode: svg ? svg.getAttribute('data-view') : '',
        svgText: svg ? svg.textContent : '',
      };
    })()`);
    assert.strictEqual(guiguCheck.viewMode, 'lineage');
    assert(
      guiguCheck.svgText.includes('鬼谷子') &&
        guiguCheck.svgText.includes('孙膑') &&
        guiguCheck.svgText.includes('庞涓'),
      'Guigu lineage tree missing 鬼谷子/孙膑/庞涓: ' + guiguCheck.svgText
    );

    const b29Dom = await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });
      window.TongjianReader.selectBeat(28);
      await new Promise((r) => setTimeout(r, 150));
      const html = document.getElementById('tj-reader-scroll').innerHTML;
      const zouTags = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zou_ji"]')
      ).map((e) => e.getAttribute('data-surface'));
      const suTags = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="su_qin"]')
      ).map((e) => e.getAttribute('data-surface'));
      return { hasPlainWeiChenghou: html.includes('卫成侯薨'), zouTags, suTags };
    })()`);
    assert.strictEqual(b29Dom.hasPlainWeiChenghou, true, 'Vol 2 -333 卫成侯薨 was split in DOM');
    assert(b29Dom.zouTags.includes('成侯') && b29Dom.suTags.includes('苏君'));
    console.log('[PASS] Mencius lineage, Mengchang Tian Qi clan, Guigu 4-disciple lineage & -333 DOM disambiguation');

    // 4. 3-hop cross-volume search + Obsidian backlink chain + dual 田文 + About modal tri-locale & ESC
    const chainCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_001.json', { initialIndex: 0, syncMap: true });
      await new Promise((r) => setTimeout(r, 140));
      window.TongjianFactionDrawer.clearJumpHistory();

      const pickSearch = async (q) => {
        const inp = document.getElementById('inp-map-search');
        inp.focus();
        inp.value = q;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        window.atlasApp._renderQuickSearchDropdown();
        await new Promise((r) => setTimeout(r, 80));
        const topText = (document.querySelector('#map-search-results li .sr-main') || {}).textContent || '';
        document.querySelector('#map-search-results li').click();
        return topText;
      };

      const top1 = await pickSearch('桂陵之战');
      for (let i = 0; i < 40; i++) {
        if (window.TongjianReader.getState().currentYear === -353) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      const afterV2 = window.TongjianReader.getState().currentYear;

      const top2 = await pickSearch('丹阳之战');
      for (let i = 0; i < 40; i++) {
        if (window.TongjianReader.getState().currentYear === -312) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      const afterV3 = window.TongjianReader.getState().currentYear;
      const depthAtV3 = window.TongjianFactionDrawer.getState().jumpHistoryDepth;

      window.TongjianFactionDrawer.returnToPreviousOrigin();
      await new Promise((r) => setTimeout(r, 140));
      const backToV2 = window.TongjianReader.getState().currentYear;

      window.TongjianFactionDrawer.returnToPreviousOrigin();
      await new Promise((r) => setTimeout(r, 140));
      const backToV1 = window.TongjianReader.getState().currentYear;

      const inp = document.getElementById('inp-map-search');
      inp.focus();
      inp.value = '田文';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      window.atlasApp._renderQuickSearchDropdown();
      await new Promise((r) => setTimeout(r, 80));
      const tianWenItems = Array.from(document.querySelectorAll('#map-search-results li .sr-main')).map((el) =>
        el.textContent.trim()
      );
      if (typeof window.atlasApp._clearQuickSearchInput === 'function') {
        window.atlasApp._clearQuickSearchInput();
      }

      return { top1, afterV2, top2, afterV3, depthAtV3, backToV2, backToV1, tianWenItems };
    })()`);
    assert(chainCheck.top1.includes('桂陵'), 'Top hit for 桂陵之战 mismatch: ' + chainCheck.top1);
    assert.strictEqual(chainCheck.afterV2, -353, 'Did not jump to Vol 2 -353');
    assert(chainCheck.top2.includes('丹阳'), 'Top hit for 丹阳之战 mismatch: ' + chainCheck.top2);
    assert.strictEqual(chainCheck.afterV3, -312, 'Did not jump to Vol 3 -312');
    assert(chainCheck.depthAtV3 >= 2, 'Expected backlink depth >= 2, got ' + chainCheck.depthAtV3);
    assert.strictEqual(chainCheck.backToV2, -353, 'Backlink 1 did not return to -353');
    assert.strictEqual(chainCheck.backToV1, -403, 'Backlink 2 did not return to -403');
    assert(
      chainCheck.tianWenItems.some((t) => t.includes('魏相')) &&
        chainCheck.tianWenItems.some((t) => t.includes('孟尝君')),
      'Dual 田文 search did not list both Wei & Qi figures: ' + JSON.stringify(chainCheck.tianWenItems)
    );
    console.log('[PASS] 3-hop cross-volume search (-403 -> -353 -> -312 -> -353 -> -403) & dual 田文 search');

    const aboutCheck = await cdp.evalExpr(`(async () => {
      const urlBefore = location.href;
      document.getElementById('act-more-menu').click();
      await new Promise((r) => setTimeout(r, 40));
      document.getElementById('lnk-tj-about').click();
      await new Promise((r) => setTimeout(r, 80));
      const zhTitle = (document.getElementById('tj-about-title') || {}).textContent || '';
      const waitTitle = async (substr) => {
        for (let i = 0; i < 40; i++) {
          const t = (document.getElementById('tj-about-title') || {}).textContent || '';
          if (t.includes(substr)) return t;
          await new Promise((r) => setTimeout(r, 60));
        }
        return (document.getElementById('tj-about-title') || {}).textContent || '';
      };
      document.querySelector('#locale-popover .locale-pop-item[data-locale="zh-tw"]').click();
      const twTitle = await waitTitle('關於遊目通鑑');
      document.querySelector('#locale-popover .locale-pop-item[data-locale="en"]').click();
      const enTitle = await waitTitle('About Youmu Tongjian');
      document.querySelector('#locale-popover .locale-pop-item[data-locale="zh"]').click();
      const backZh = await waitTitle('关于游目通鉴');
      return { navigated: location.href !== urlBefore, open: window.TongjianAboutModal.isOpen(), zhTitle, twTitle, enTitle, backZh };
    })()`);
    assert.strictEqual(aboutCheck.navigated, false, '#lnk-tj-about navigated away');
    assert.strictEqual(aboutCheck.open, true, 'About modal did not open');
    assert(aboutCheck.zhTitle.includes('关于游目通鉴'));
    assert(aboutCheck.twTitle.includes('關於遊目通鑑'));
    assert(aboutCheck.enTitle.includes('About Youmu Tongjian'));
    assert(aboutCheck.backZh.includes('关于游目通鉴'));
    await maybeShot(cdp, 'desktop_about_modal.png');

    const aboutEsc = await cdp.evalExpr(`(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 60));
      return {
        closedByEsc: !window.TongjianAboutModal.isOpen(),
        readerStillOpen: !window.TongjianReader.getState().collapsed,
      };
    })()`);
    assert.strictEqual(aboutEsc.closedByEsc, true, 'Escape did not close About modal');
    assert.strictEqual(aboutEsc.readerStillOpen, true, 'Escape collapsed reader panel');
    console.log('[PASS] About modal tri-locale (zh / zh-tw / en) & Escape close verified');

    // ---------------- MOBILE 390x844 ----------------
    if (!opts.skipMobile) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 390,
        height: 844,
        deviceScaleFactor: 2,
        mobile: true,
      });
      await cdp.evalExpr(`window.dispatchEvent(new Event('resize'))`);
      await sleep(260);

      const mobHu = await cdp.evalExpr(`(async () => {
        window.TongjianReader.setMobileSheet('half');
        await new Promise((r) => setTimeout(r, 100));
        const huBtn = document.querySelector('#tj-reader-scroll .tj-hu-badge');
        huBtn.click();
        await new Promise((r) => setTimeout(r, 80));
        const pop = document.getElementById('tj-hu-popover').getBoundingClientRect().toJSON();
        const yearInp = document.getElementById('tj-year-input');
        const yearRect = yearInp ? yearInp.getBoundingClientRect().toJSON() : null;
        window.TongjianReader.closeHuPopover();
        return {
          hasSchema: Boolean(window.TongjianSchema && typeof window.TongjianSchema.validateVolume === 'function'),
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          scrubberHidden: getComputedStyle(document.getElementById('scrubber-dock')).display === 'none',
          yearFontSize: yearInp ? getComputedStyle(yearInp).fontSize : null,
          yearRect,
          pop,
        };
      })()`);
      assert.strictEqual(mobHu.hasSchema, true, 'Production page must load window.TongjianSchema');
      assert.strictEqual(mobHu.yearFontSize, '16px', 'Mobile year input must be 16px to prevent iOS zoom');
      assert(mobHu.overflowX <= 1, 'Mobile horizontal overflow: ' + mobHu.overflowX);
      assert.strictEqual(mobHu.scrubberHidden, true, 'Mobile scrubber should be hidden');
      assert(mobHu.yearRect && mobHu.yearRect.width > 0 && mobHu.yearRect.height > 0, 'Mobile exact year input not visible');
      assert(
        mobHu.pop.left >= 0 && mobHu.pop.right <= 390.5,
        'Mobile Hu popover out of bounds: ' + JSON.stringify(mobHu.pop)
      );

      const mobPerson = await cdp.evalExpr(`(async () => {
        window.TongjianPersonDrawer.openPerson('su_qin');
        await new Promise((r) => setTimeout(r, 160));
        const svg = document.querySelector('#tj-person-graph-slot svg');
        const svgRect = svg ? svg.getBoundingClientRect().toJSON() : null;
        return {
          activeId: window.TongjianPersonDrawer.getState().activePersonId,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          svgRect,
        };
      })()`);
      assert.strictEqual(mobPerson.activeId, 'su_qin');
      assert(mobPerson.overflowX <= 1, 'Mobile Person Wiki horizontal overflow: ' + mobPerson.overflowX);
      assert(
        mobPerson.svgRect && mobPerson.svgRect.width > 100 && mobPerson.svgRect.height > 100,
        'Mobile Su Qin SVG graph did not render cleanly: ' + JSON.stringify(mobPerson.svgRect)
      );
      await maybeShot(cdp, 'mobile_suqin_wiki.png');
      console.log('[PASS] Mobile 390x844 (0 overflow, scrubber hidden, year input visible, Hu popover in bounds, su_qin SVG graph)');
    }

    const domCspEvents = await cdp.evalExpr(`window.__tjCspEvents || []`);
    assert.strictEqual(cspViolations.length, 0, 'CSP console violations: ' + JSON.stringify(cspViolations));
    assert.strictEqual(domCspEvents.length, 0, 'DOM CSP violations: ' + JSON.stringify(domCspEvents));
    assert.strictEqual(pageErrors.length, 0, 'JS page exceptions: ' + JSON.stringify(pageErrors));
    assert.strictEqual(forbiddenReqs.length, 0, 'Forbidden upstream requests: ' + JSON.stringify(forbiddenReqs));
    console.log('[PASS] 0 CSP violations, 0 JS exceptions, 0 forbidden upstream host requests');
    console.log('\nALL LIVE VERIFICATION CHECKS PASSED.');
  } finally {
    if (cdp) cdp.close();
    try {
      chrome.kill();
    } catch (_) {}
    await new Promise((resolve) => {
      if (chrome.exitCode !== null || chrome.killed) return resolve();
      const timer = setTimeout(resolve, 1500);
      chrome.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
    await new Promise((resolve) => server.close(() => resolve()));
    await cleanupDirWithRetry(userDataDir);
  }
}

runSuite().catch((err) => {
  console.error('FAIL:', err && err.stack ? err.stack : err);
  process.exit(1);
});
