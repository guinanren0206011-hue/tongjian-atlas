#!/usr/bin/env node
'use strict';

/**
 * Tongjian Atlas — Unified Headless Chrome CDP Live Verifier (Desktop 1440x900 + Mobile 390x844)
 * Pure zero-dependency Node script using native WebSocket + Chrome DevTools Protocol.
 *
 * Usage:
 *   node scripts/tongjian/verify_live.js
 *   node scripts/tongjian/verify_live.js --vols 1,2
 *   node scripts/tongjian/verify_live.js --vols all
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

function getDefaultVols() {
  const complete = (CatalogData.VOLUMES_CATALOG || [])
    .filter((v) => !v.isDemo)
    .map((v) => v.volume);
  return complete.length > 0 ? complete : [1, 2];
}

function getAllCatalogVols() {
  return (CatalogData.VOLUMES_CATALOG || []).map((v) => v.volume);
}

function printUsage() {
  const defaultVolsStr = getDefaultVols().join(',');
  console.log(
    [
      'Usage: node scripts/tongjian/verify_live.js [options]',
      '',
      'Options:',
      `  --vols <list|all>      Comma-separated volume numbers or "all" (default: ${defaultVolsStr}, all non-demo catalog volumes)`,
      '  --screenshots <dir>    Optional output directory for PNG snapshots (disabled by default)',
      '  --skip-mobile          Skip 390x844 mobile viewport verification (default: false)',
      '  --port <num>           Local HTTP server port (default: 18799)',
      '  -h, --help             Show this help message',
    ].join('\n')
  );
}

function parseArgs(argv) {
  const opts = {
    vols: getDefaultVols(),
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
      if (raw.trim().toLowerCase() === 'all') {
        opts.vols = getAllCatalogVols();
      } else {
        const nums = raw
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isInteger(n) && n > 0);
        if (nums.length === 0) throw new Error(`Invalid --vols value: "${raw}"`);
        opts.vols = Array.from(new Set(nums));
      }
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
      const body = fs.readFileSync(full);
      res.writeHead(200, {
        ...secHeaders,
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': body.length,
        'Cache-Control': 'no-store',
      });
      res.end(body);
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

async function waitForReady(cdp, minBeats = 1, options = {}) {
  const expectedPersons = CatalogData.STATS.personCount;
  const requiredBeats = Number.isInteger(minBeats) && minBeats > 0 ? minBeats : 1;
  const requireAllPersons = Boolean(options && options.requireAllPersons);
  const pollIntervalMs = Number.isFinite(options && options.pollIntervalMs) ? options.pollIntervalMs : 150;
  const maxTries = Number.isFinite(options && options.maxTries) ? options.maxTries : 80;
  for (let i = 0; i < maxTries; i++) {
    const ready = await cdp.evalExpr(`(() => {
      if (!window.atlasApp || !window.TongjianCatalogData || !window.TongjianReader) return false;
      const st = window.TongjianReader.getState();
      const perSt =
        window.TongjianPersonDrawer && typeof window.TongjianPersonDrawer.getState === 'function'
          ? window.TongjianPersonDrawer.getState()
          : null;
      const personsReady = Boolean(
        perSt &&
        perSt.mounted &&
        perSt.loaded &&
        (${requireAllPersons ? `perSt.personCount >= ${expectedPersons}` : 'perSt.personCount > 0 && perSt.loadedShardCount >= 1'})
      );
      return Boolean(
        st &&
        st.beatCount >= ${requiredBeats} &&
        st.currentBeat !== null &&
        personsReady &&
        window.TongjianFactionDrawer && window.TongjianFactionDrawer.getState().factionsLoaded &&
        window.TongjianSearchBridge && window.TongjianSearchBridge.getState().hooked
      );
    })()`);
    if (ready) return;
    await sleep(pollIntervalMs);
  }
  throw new Error('Timed out waiting for Tongjian Atlas modules to initialize');
}

async function waitForLoadEvent(cdp, triggerFn) {
  let resolved = false;
  let resolveLoad;
  const loadPromise = new Promise((res) => {
    resolveLoad = res;
  });
  const handler = () => {
    if (!resolved) {
      resolved = true;
      resolveLoad();
    }
  };
  cdp.on('Page.loadEventFired', handler);
  try {
    await triggerFn();
    await Promise.race([loadPromise, sleep(8000)]);
  } finally {
    const arr = cdp.handlers.get('Page.loadEventFired');
    if (arr) {
      const idx = arr.indexOf(handler);
      if (idx >= 0) arr.splice(idx, 1);
    }
  }
}

async function navigateFresh(cdp, url, minBeats = 1) {
  // Bounce through about:blank so hash-only targets still execute a full cold boot instead of hashchange.
  await waitForLoadEvent(cdp, () => cdp.send('Page.navigate', { url: 'about:blank' }));
  await waitForLoadEvent(cdp, () => cdp.send('Page.navigate', { url }));
  await waitForReady(cdp, minBeats);
  await sleep(200);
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
    // Keep local headless verification deterministic and immune to third-party webfont CDN
    // stalls: rapidly sweeping 6+ classical Chinese volumes with an empty browser cache
    // triggers 200+ Noto Serif SC unicode-range subset fetches to gstatic.loli.net, which
    // can saturate Chromium's resource scheduler and starve low-priority local async scripts.
    await cdp.send('Network.setBlockedURLs', {
      urls: [
        '*://fonts.googleapis.com/*',
        '*://fonts.gstatic.com/*',
        '*://fonts.loli.net/*',
        '*://gstatic.loli.net/*',
      ],
    });

    const cspViolations = [];
    const domCspViolations = [];
    const pageErrors = [];
    const forbiddenReqs = [];
    let captureBootReqs = null;
    let captureBootSizes = null;
    const reqUrlById = new Map();
    const collectDomCsp = async () => {
      try {
        const evs = await cdp.evalExpr(`window.__tjCspEvents || []`);
        if (Array.isArray(evs) && evs.length) domCspViolations.push(...evs);
      } catch (_) {}
    };

    cdp.on('Runtime.exceptionThrown', (p) => {
      pageErrors.push(p.exceptionDetails && (p.exceptionDetails.text || p.exceptionDetails.exception?.description));
    });
    cdp.on('Runtime.consoleAPICalled', (p) => {
      const txt = (p.args || []).map((a) => a.value || a.description || '').join(' ');
      if (/Content Security Policy|Refused to/i.test(txt)) cspViolations.push(txt);
    });
    cdp.on('Network.requestWillBeSent', (p) => {
      const url = p.request && p.request.url ? p.request.url : '';
      if (p.requestId && url) reqUrlById.set(p.requestId, url);
      if (FORBIDDEN_HOST_RE.test(url)) forbiddenReqs.push(url);
      if (captureBootReqs && url) captureBootReqs.push(url);
    });
    cdp.on('Network.loadingFinished', (p) => {
      const url = p.requestId ? reqUrlById.get(p.requestId) : '';
      if (p.requestId) reqUrlById.delete(p.requestId);
      if (captureBootSizes && url) {
        captureBootSizes.set(url, Number(p.encodedDataLength) || 0);
      }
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
        const chipEls = Array.from(document.querySelectorAll('#tj-beat-strip .tj-beat-chip'));
        const chipMismatches = [];
        const chipClipped = [];
        const chipTooWide = [];
        let maxChipWidth = 0;

        for (let ci = 0; ci < chipEls.length; ci++) {
          const el = chipEls[ci];
          const beat = beats[ci];
          if (!beat) continue;
          const yrTag = beat.year < 0 ? '前' + (-beat.year) : String(beat.year);
          const expectedLabel =
            (typeof beat.shortTitle === 'string' && beat.shortTitle.trim()) ||
            (typeof reader.formatBeatChipLabel === 'function' ? reader.formatBeatChipLabel(beat) : '');
          const expectedText = yrTag + ' · ' + expectedLabel;
          const actualText = (el.textContent || '').trim();
          if (actualText !== expectedText) {
            chipMismatches.push({ idx: ci, id: beat.id, expectedText, actualText });
          }
          const sw = el.scrollWidth;
          const cw = el.clientWidth;
          if (sw > cw + 1.5) {
            chipClipped.push({ idx: ci, id: beat.id, text: actualText, scrollWidth: sw, clientWidth: cw });
          }
          const rectW = el.getBoundingClientRect().width;
          if (rectW > maxChipWidth) maxChipWidth = rectW;
          if (rectW > 215) {
            chipTooWide.push({ idx: ci, id: beat.id, text: actualText, width: Number(rectW.toFixed(1)) });
          }
        }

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

        const waitForCameraFlightDone = async (maxWaitMs = 1800) => {
          const app = window.atlasApp;
          const start = performance.now();
          let idleTicks = 0;
          while (performance.now() - start < maxWaitMs) {
            const busy = Boolean(app && (app.flyRaf || app._camRaf !== null || app._cameraSettleTimer));
            if (!busy) {
              idleTicks++;
              if (idleTicks >= 3) {
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                break;
              }
            } else {
              idleTicks = 0;
            }
            await new Promise((r) => setTimeout(r, 45));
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
            const zoom = window.atlasApp && window.atlasApp.camera ? Number((window.atlasApp.camera.zoom || window.atlasApp.camera.k || window.atlasApp.camera.scale || 0).toFixed(3)) : null;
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
          const trBtnInitial = document.querySelector('#tj-reader-scroll .tj-para-trans-btn');
          if (huBtn && trBtnInitial) {
            huBtn.click();
            await new Promise((r) => setTimeout(r, 50));
            huPopoverOpened = !document.getElementById('tj-hu-popover').classList.contains('is-hidden');
            reader.closeHuPopover();
            const trBtn = document.querySelector('#tj-reader-scroll .tj-para-trans-btn');
            const pIdx = trBtn ? trBtn.getAttribute('data-para-idx') : null;
            if (trBtn && pIdx !== null) {
              trBtn.click();
              await new Promise((r) => setTimeout(r, 50));
              const trBtnAfter = document.querySelector(
                '#tj-reader-scroll .tj-para-trans-btn[data-para-idx="' + pIdx + '"]'
              );
              transToggled = Boolean(trBtnAfter && trBtnAfter.getAttribute('aria-expanded') === 'true');
              if (trBtnAfter) trBtnAfter.click();
            }
            break;
          }
        }

        return {
          volNumber: reader.getState().volumeNumber,
          count: beats.length,
          chipCount: chipEls.length,
          maxChipWidth: Number(maxChipWidth.toFixed(1)),
          chipMismatches,
          chipClipped,
          chipTooWide,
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
        sweep.chipCount,
        volMeta.beatCount,
        `Vol ${volNum} rendered .tj-beat-chip count mismatch: expected ${volMeta.beatCount}, got ${sweep.chipCount}`
      );
      assert.strictEqual(
        sweep.chipMismatches.length,
        0,
        `Vol ${volNum} beat chip label mismatches: ${JSON.stringify(sweep.chipMismatches.slice(0, 5))}`
      );
      assert.strictEqual(
        sweep.chipClipped.length,
        0,
        `Vol ${volNum} beat chip internal clipping detected: ${JSON.stringify(sweep.chipClipped.slice(0, 5))}`
      );
      assert.strictEqual(
        sweep.chipTooWide.length,
        0,
        `Vol ${volNum} beat chips exceed 215px width cap: ${JSON.stringify(sweep.chipTooWide.slice(0, 5))}`
      );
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
        `[PASS] Vol ${volNum} sweep (${sweep.count} beats, ${sweep.chipCount} chips maxW=${sweep.maxChipWidth}px, ${sweep.totalHuBadges} Hu badges, ${sweep.totalTransBtns} [译] btns, 0 overlaps across ${sweep.totalLabelPairsChecked} label pairs, avg=${sweep.avgRenderMs.toFixed(2)}ms max=${sweep.maxRenderMs.toFixed(2)}ms)`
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
      for (let i = 0; i < 20; i++) {
        if (document.querySelector('#tj-person-graph-slot svg')) break;
        await new Promise((r) => setTimeout(r, 40));
      }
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
      if (btn) btn.click();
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

    const vol3PersonCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_003.json', { initialIndex: 13, syncMap: true });
      await new Promise((r) => setTimeout(r, 200));
      const b14Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b14GongshuIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-surface="公叔"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const xuanBtn = document.querySelector('#tj-reader-scroll .tj-person-tag[data-person-id="xuan_taihou"]');
      if (!xuanBtn) throw new Error('Missing xuan_taihou tag in tj_v003_b14');
      xuanBtn.click();
      await new Promise((r) => setTimeout(r, 140));
      const xuanClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (!xuanClanBtn) throw new Error('Missing xuan_taihou clan button');
      xuanClanBtn.click();
      await new Promise((r) => setTimeout(r, 120));
      const xuanSvgText = (document.querySelector('#tj-person-graph-slot svg') || {}).textContent || '';

      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });
      window.TongjianReader.selectBeat(21);
      await new Promise((r) => setTimeout(r, 150));
      const b22Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b22ZizhiCount = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zi_zhi"]').length;
      const b22ZhaoSui = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zhao_sui"]').length;

      window.TongjianReader.selectBeat(22);
      await new Promise((r) => setTimeout(r, 150));
      const b23Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b23Pingyuan = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zhao_sheng_pingyuan"]').length;
      const b23Gongsun = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="gongsun_long"]').length;
      const b23Zouyan = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zou_yan"]').length;
      const b23ShejiMislink = document.querySelectorAll(
        '#tj-reader-scroll .tj-person-tag[data-person-id="qin_zhaoxiangwang"][data-surface="稷"]'
      ).length;

      return {
        b14HasPlainSheji: b14Html.includes('社稷'),
        b14GongshuIds,
        xuanSvgText,
        b22HasPlainWangzizhi: b22Html.includes('欲立王子之在国者'),
        b22ZizhiCount,
        b22ZhaoSui,
        b23HasPlainSheji: b23Html.includes('赖社稷神灵'),
        b23Pingyuan,
        b23Gongsun,
        b23Zouyan,
        b23ShejiMislink,
      };
    })()`);
    assert.strictEqual(vol3PersonCheck.b14HasPlainSheji, true, 'Vol 3 -307 社稷 was split in DOM');
    assert(
      vol3PersonCheck.b14GongshuIds.length === 2 &&
        vol3PersonCheck.b14GongshuIds.every((id) => id === 'gongzi_cheng_zhao'),
      'Vol 3 -307 公叔 must map to gongzi_cheng_zhao: ' + JSON.stringify(vol3PersonCheck.b14GongshuIds)
    );
    assert(
      vol3PersonCheck.xuanSvgText.includes('宣太后') && vol3PersonCheck.xuanSvgText.includes('嬴稷'),
      'xuan_taihou clan tree missing 宣太后/嬴稷: ' + vol3PersonCheck.xuanSvgText
    );
    assert.strictEqual(vol3PersonCheck.b22HasPlainWangzizhi, true, 'Vol 3 -299 欲立王子之在国者 was split in DOM');
    assert.strictEqual(vol3PersonCheck.b22ZizhiCount, 0, 'Vol 3 -299 must not tag zi_zhi');
    assert(vol3PersonCheck.b22ZhaoSui >= 1, 'Vol 3 -299 missing zhao_sui tag');
    assert.strictEqual(vol3PersonCheck.b23HasPlainSheji, true, 'Vol 3 -298 赖社稷神灵 was split in DOM');
    assert(vol3PersonCheck.b23Pingyuan >= 1 && vol3PersonCheck.b23Gongsun >= 1 && vol3PersonCheck.b23Zouyan >= 1);
    assert.strictEqual(vol3PersonCheck.b23ShejiMislink, 0, 'Vol 3 -298 社稷 mislinked to qin_zhaoxiangwang');

    await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('xuan_taihou');
      await new Promise((r) => setTimeout(r, 120));
      const btn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 120));
    })()`);
    await maybeShot(cdp, 'desktop_vol3_xuan_taihou_clan.png');

    await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('zhao_sheng_pingyuan');
      await new Promise((r) => setTimeout(r, 140));
    })()`);
    await maybeShot(cdp, 'desktop_vol3_pingyuan_ego.png');

    await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('yan_zhaowang');
      await new Promise((r) => setTimeout(r, 120));
      const btn = document.querySelector('#tj-person-graph-slot [data-pg-mode="lineage"]');
      if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 120));
    })()`);
    await maybeShot(cdp, 'desktop_vol3_yan_zhaowang_lineage.png');
    await cdp.evalExpr(`window.TongjianPersonDrawer.closePerson({ restoreScroll: false })`);
    console.log('[PASS] Vol 3 Person Wiki DOM disambiguation (-307 公叔/宣太后, -299 欲立王子之在国者, -298 平原君/公孙龙/邹衍)');

    const vol4PersonCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_004.json', { initialIndex: 2, syncMap: true });
      await new Promise((r) => setTimeout(r, 200));
      const b03Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b03AnpingIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-surface="安平君"]')
      ).map((e) => e.getAttribute('data-person-id'));

      window.TongjianReader.selectBeat(18);
      await new Promise((r) => setTimeout(r, 180));
      const b19Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b19AnpingIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-surface="安平君"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b19ZizhiCount = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zi_zhi"]').length;
      const b19LianPo = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="lian_po"]').length;
      const b19LinXiangru = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="lin_xiangru"]').length;

      window.TongjianReader.selectBeat(24);
      await new Promise((r) => setTimeout(r, 180));
      const b25Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b25WuanIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-surface="武安君"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b25HuangXie = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="huang_xie_chunshen"]').length;

      const baiBtn = document.querySelector('#tj-reader-scroll .tj-person-tag[data-person-id="bai_qi"]');
      if (!baiBtn) throw new Error('Missing bai_qi tag in tj_v004_b25');
      baiBtn.click();
      await new Promise((r) => setTimeout(r, 140));
      const baiSvg = document.querySelector('#tj-person-graph-slot svg');

      return {
        b03AnpingIds,
        b03HasPlainZihebu: b03Html.includes('子何不称疾'),
        b19AnpingIds,
        b19ZizhiCount,
        b19HasPlainGongzizhi: b19Html.includes('公子之服') && b19Html.includes('人子之礼'),
        b19LianPo,
        b19LinXiangru,
        b25WuanIds,
        b25HuangXie,
        b25HasPlainSheji: b25Html.includes('社稷'),
        baiActiveId: window.TongjianPersonDrawer.getState().activePersonId,
        baiHasSvg: Boolean(baiSvg),
      };
    })()`);
    assert(
      vol4PersonCheck.b03AnpingIds.length >= 1 &&
        vol4PersonCheck.b03AnpingIds.every((id) => id === 'gongzi_cheng_zhao'),
      'Vol 4 -295 安平君 must map to gongzi_cheng_zhao: ' + JSON.stringify(vol4PersonCheck.b03AnpingIds)
    );
    assert.strictEqual(vol4PersonCheck.b03HasPlainZihebu, true, 'Vol 4 -295 子何不称疾 was split in DOM');
    assert(
      vol4PersonCheck.b19AnpingIds.length >= 5 &&
        vol4PersonCheck.b19AnpingIds.every((id) => id === 'tian_dan'),
      'Vol 4 -279 安平君 must map to tian_dan: ' + JSON.stringify(vol4PersonCheck.b19AnpingIds)
    );
    assert.strictEqual(vol4PersonCheck.b19ZizhiCount, 0, 'Vol 4 -279 must not tag zi_zhi');
    assert.strictEqual(vol4PersonCheck.b19HasPlainGongzizhi, true, 'Vol 4 -279 公子之服/人子之礼 split in DOM');
    assert(vol4PersonCheck.b19LianPo >= 1 && vol4PersonCheck.b19LinXiangru >= 1);
    assert(
      vol4PersonCheck.b25WuanIds.length >= 1 && vol4PersonCheck.b25WuanIds.every((id) => id === 'bai_qi'),
      'Vol 4 -273 武安君 must map to bai_qi: ' + JSON.stringify(vol4PersonCheck.b25WuanIds)
    );
    assert(vol4PersonCheck.b25HuangXie >= 1, 'Vol 4 -273 missing huang_xie_chunshen tag');
    assert.strictEqual(vol4PersonCheck.b25HasPlainSheji, true, 'Vol 4 -273 社稷 was split in DOM');
    assert.strictEqual(vol4PersonCheck.baiActiveId, 'bai_qi');
    assert.strictEqual(vol4PersonCheck.baiHasSvg, true);
    await maybeShot(cdp, 'desktop_vol4_baiqi_ego.png');

    await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('tian_dan');
      await new Promise((r) => setTimeout(r, 140));
    })()`);
    await maybeShot(cdp, 'desktop_vol4_tiandan_ego.png');

    await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('xun_kuang');
      await new Promise((r) => setTimeout(r, 120));
      const btn = document.querySelector('#tj-person-graph-slot [data-pg-mode="lineage"]');
      if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 120));
    })()`);
    await maybeShot(cdp, 'desktop_vol4_xunzi_lineage.png');
    await cdp.evalExpr(`window.TongjianPersonDrawer.closePerson({ restoreScroll: false })`);
    console.log('[PASS] Vol 4 Person Wiki DOM disambiguation (-295 安平君=赵成, -279 安平君=田单/子之隔离, -273 武安君=白起/黄歇)');

    const vol5PersonCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_005.json', { initialIndex: 7, syncMap: true });
      await new Promise((r) => setTimeout(r, 200));
      const b08Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b08XuanTaihouIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-surface="宣太后"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b08TaihouIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-surface="太后"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b08AnpingIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-surface="安平君"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b08ChuLong = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="chu_long"]').length;

      window.TongjianReader.selectBeat(10);
      await new Promise((r) => setTimeout(r, 180));
      const b11HuayangIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-surface="华阳君"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b11MiRongCount = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="mi_rong"]').length;
      const b11FengTing = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="feng_ting"]').length;

      window.TongjianReader.selectBeat(13);
      await new Promise((r) => setTimeout(r, 180));
      const b14Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b14MaoSui = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="mao_sui"]').length;
      const b14HouYing = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="hou_ying"]').length;
      const b14ZhuHai = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zhu_hai"]').length;
      const b14ZizhiCount = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zi_zhi"]').length;

      window.TongjianReader.selectBeat(14);
      await new Promise((r) => setTimeout(r, 180));
      const b15Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b15LuBuwei = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="lu_buwei"]').length;
      const b15Yiren = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="qin_zhuangxiangwang"]').length;
      const b15HuayangFuren = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="huayang_furen"]').length;
      const b15ZizhiCount = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="zi_zhi"]').length;
      const b15MengchangCount = document.querySelectorAll('#tj-reader-scroll .tj-person-tag[data-person-id="tian_wen_mengchang"]').length;

      const fanBtn = document.querySelector('#tj-reader-scroll .tj-person-tag[data-person-id="fan_ju"]');
      if (!fanBtn) throw new Error('Missing fan_ju tag in tj_v005_b15');
      fanBtn.click();
      await new Promise((r) => setTimeout(r, 140));
      const fanSvg = document.querySelector('#tj-person-graph-slot svg');

      return {
        b08XuanTaihouIds,
        b08TaihouIds,
        b08AnpingIds,
        b08ChuLong,
        b08HasPlainZhaowangZisun: b08Html.includes('至于赵王之子孙'),
        b11HuayangIds,
        b11MiRongCount,
        b11FengTing,
        b14MaoSui,
        b14HouYing,
        b14ZhuHai,
        b14ZizhiCount,
        b14HasPlainYiling: b14Html.includes('再战而烧夷陵'),
        b15LuBuwei,
        b15Yiren,
        b15HuayangFuren,
        b15ZizhiCount,
        b15MengchangCount,
        b15HasPlainYiweiFuren: b15Html.includes('遂以为夫人'),
        b15HasPlainXuegong: b15Html.includes('薛公隐于卖浆家'),
        fanActiveId: window.TongjianPersonDrawer.getState().activePersonId,
        fanHasSvg: Boolean(fanSvg),
      };
    })()`);
    assert(
      vol5PersonCheck.b08XuanTaihouIds.length >= 1 &&
        vol5PersonCheck.b08XuanTaihouIds.every((id) => id === 'xuan_taihou'),
      'Vol 5 -265 宣太后 must map to xuan_taihou: ' + JSON.stringify(vol5PersonCheck.b08XuanTaihouIds)
    );
    assert(
      vol5PersonCheck.b08TaihouIds.length >= 10 &&
        vol5PersonCheck.b08TaihouIds.every((id) => id === 'zhao_taihou'),
      'Vol 5 -265 bare 太后 must map to zhao_taihou: ' + JSON.stringify(vol5PersonCheck.b08TaihouIds)
    );
    assert(
      vol5PersonCheck.b08AnpingIds.length >= 1 &&
        vol5PersonCheck.b08AnpingIds.every((id) => id === 'tian_dan'),
      'Vol 5 -265 安平君 must map to tian_dan: ' + JSON.stringify(vol5PersonCheck.b08AnpingIds)
    );
    assert(vol5PersonCheck.b08ChuLong >= 1, 'Vol 5 -265 missing chu_long tag');
    assert.strictEqual(vol5PersonCheck.b08HasPlainZhaowangZisun, true, 'Vol 5 -265 至于赵王之子孙 split in DOM');
    assert(
      vol5PersonCheck.b11HuayangIds.length >= 1 &&
        vol5PersonCheck.b11HuayangIds.every((id) => id === 'feng_ting'),
      'Vol 5 -262 华阳君 must map to feng_ting: ' + JSON.stringify(vol5PersonCheck.b11HuayangIds)
    );
    assert.strictEqual(vol5PersonCheck.b11MiRongCount, 0, 'Vol 5 -262 must not tag mi_rong');
    assert(vol5PersonCheck.b11FengTing >= 1, 'Vol 5 -262 missing feng_ting tag');
    assert(
      vol5PersonCheck.b14MaoSui >= 1 && vol5PersonCheck.b14HouYing >= 1 && vol5PersonCheck.b14ZhuHai >= 1,
      'Vol 5 -258 missing 毛遂/侯嬴/朱亥 tags'
    );
    assert.strictEqual(vol5PersonCheck.b14ZizhiCount, 0, 'Vol 5 -258 must not tag zi_zhi');
    assert.strictEqual(vol5PersonCheck.b14HasPlainYiling, true, 'Vol 5 -258 再战而烧夷陵 split in DOM');
    assert(
      vol5PersonCheck.b15LuBuwei >= 1 && vol5PersonCheck.b15Yiren >= 1 && vol5PersonCheck.b15HuayangFuren >= 1,
      'Vol 5 -257 missing 吕不韦/异人/华阳夫人 tags'
    );
    assert.strictEqual(vol5PersonCheck.b15ZizhiCount, 0, 'Vol 5 -257 must not tag zi_zhi');
    assert.strictEqual(vol5PersonCheck.b15MengchangCount, 0, 'Vol 5 -257 must not tag tian_wen_mengchang');
    assert.strictEqual(vol5PersonCheck.b15HasPlainYiweiFuren, true, 'Vol 5 -257 遂以为夫人 split in DOM');
    assert.strictEqual(vol5PersonCheck.b15HasPlainXuegong, true, 'Vol 5 -257 薛公隐于卖浆家 split in DOM');
    assert.strictEqual(vol5PersonCheck.fanActiveId, 'fan_ju');
    assert.strictEqual(vol5PersonCheck.fanHasSvg, true);
    await maybeShot(cdp, 'desktop_vol5_fanju_ego.png');

    await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('zhao_she');
      await new Promise((r) => setTimeout(r, 120));
      const btn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 120));
    })()`);
    await maybeShot(cdp, 'desktop_vol5_zhaoshe_clan.png');

    await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('qin_zhuangxiangwang');
      await new Promise((r) => setTimeout(r, 120));
      const btn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 120));
    })()`);
    await maybeShot(cdp, 'desktop_vol5_yiren_clan.png');
    await cdp.evalExpr(`window.TongjianPersonDrawer.closePerson({ restoreScroll: false })`);
    console.log('[PASS] Vol 5 Person Wiki DOM disambiguation (-265 宣太后/赵太后/触龙, -262 华阳君=冯亭, -258 毛遂/侯嬴/夷陵, -257 吕不韦/华阳夫人/薛公隔离)');

    const vol6PersonCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_006.json', { initialIndex: 0, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v006_b01') break;
        await new Promise((r) => setTimeout(r, 80));
      }
      await new Promise((r) => setTimeout(r, 120));
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));
      const b01WuAn = readTags('#tj-reader-scroll .tj-person-tag[data-surface="武安君"]').map((el) => el.getAttribute('data-person-id'));
      const b01ChuLong = readTags('#tj-reader-scroll .tj-person-tag[data-person-id="chu_long"]').length;
      const b01Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';

      window.TongjianReader.selectBeat(4);
      await new Promise((r) => setTimeout(r, 80));
      const b05YueYi = readTags('#tj-reader-scroll .tj-person-tag[data-person-id="yue_yi"]').length;
      const b05Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';

      window.TongjianReader.selectBeat(8);
      await new Promise((r) => setTimeout(r, 80));
      const b09TaiziZheng = readTags('#tj-reader-scroll .tj-person-tag[data-surface="太子政"]').map((el) => el.getAttribute('data-person-id'));
      const b09Mengchang = readTags('#tj-reader-scroll .tj-person-tag[data-person-id="tian_wen_mengchang"]').length;
      const b09Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';

      window.TongjianReader.selectBeat(17);
      await new Promise((r) => setTimeout(r, 80));
      const b18Taihou = readTags('#tj-reader-scroll .tj-person-tag[data-surface="太后"]').map((el) => el.getAttribute('data-person-id'));
      const b18Youwang = readTags('#tj-reader-scroll .tj-person-tag[data-surface="幽王"]').map((el) => el.getAttribute('data-person-id'));
      const b18LaoAi = readTags('#tj-reader-scroll .tj-person-tag[data-person-id="lao_ai"]').length;
      const b18LiYuan = readTags('#tj-reader-scroll .tj-person-tag[data-person-id="li_yuan"]').length;

      window.TongjianReader.selectBeat(21);
      await new Promise((r) => setTimeout(r, 80));
      const b22WuAn = readTags('#tj-reader-scroll .tj-person-tag[data-surface="武安君"]').map((el) => el.getAttribute('data-person-id'));
      const b22BaiQi = readTags('#tj-reader-scroll .tj-person-tag[data-person-id="bai_qi"]').length;
      const b22PlaceWuAn = readTags('#tj-reader-scroll .tj-classical-body .tj-place-tag[data-place="武安"]').length;

      window.TongjianReader.selectBeat(27);
      await new Promise((r) => setTimeout(r, 80));
      const b28Taihou = readTags('#tj-reader-scroll .tj-person-tag[data-surface="太后"]').map((el) => el.getAttribute('data-person-id'));
      const b28Daiwang = readTags('#tj-reader-scroll .tj-person-tag[data-surface="代王"]').map((el) => el.getAttribute('data-person-id'));
      const b28PlaceDai = readTags('#tj-reader-scroll .tj-classical-body .tj-place-tag[data-place="代"]').length;
      const b28Qinwang = readTags('#tj-reader-scroll .tj-person-tag[data-surface="秦王"]').map((el) => el.getAttribute('data-person-id'));
      const b28JingKe = readTags('#tj-reader-scroll .tj-person-tag[data-person-id="jing_ke"]').length;

      window.TongjianPersonDrawer.openPerson('qin_shihuang');
      await new Promise((r) => setTimeout(r, 120));
      const qshClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (qshClanBtn) qshClanBtn.click();
      await new Promise((r) => setTimeout(r, 100));
      const qshClanHasSvg = Boolean(document.querySelector('#tj-person-graph-slot svg'));
      const qshClanHasFather = Boolean(document.querySelector('#tj-person-graph-slot [data-node-id="qin_zhuangxiangwang"]'));

      window.TongjianPersonDrawer.openPerson('li_mu');
      await new Promise((r) => setTimeout(r, 120));
      const liMuJourneyBtn = document.querySelector('#tj-person-view [data-upstream-person="limu"]');
      const liMuHasJourneyBtn = Boolean(liMuJourneyBtn && !liMuJourneyBtn.disabled);
      const liMuSvg = Boolean(document.querySelector('#tj-person-graph-slot svg'));

      window.TongjianPersonDrawer.openPerson('li_si');
      await new Promise((r) => setTimeout(r, 120));
      const liSiHasJourneyBtn = Boolean(document.querySelector('#tj-person-view [data-upstream-person="lisi"]'));
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b01WuAn,
        b01ChuLong,
        b01PlainCaocl: b01Html.includes('曹触龙断于军'),
        b01PlainChuyue: b01Html.includes('楚王、越王'),
        b05YueYi,
        b05PlainChangguo: b05Html.includes('昌国君乐闲'),
        b05PlainTangTaihou: b05Html.includes('唐太后'),
        b09TaiziZheng,
        b09Mengchang,
        b09PlainXuegong: b09Html.includes('毛公、薛公'),
        b18Taihou,
        b18Youwang,
        b18LaoAi,
        b18LiYuan,
        b22WuAn,
        b22BaiQi,
        b22PlaceWuAn,
        b28Taihou,
        b28Daiwang,
        b28PlaceDai,
        b28Qinwang,
        b28JingKe,
        qshClanHasSvg,
        qshClanHasFather,
        liMuHasJourneyBtn,
        liMuSvg,
        liSiHasJourneyBtn,
      };
    })()`);
    assert(vol6PersonCheck.b01WuAn.length >= 1 && vol6PersonCheck.b01WuAn.every((id) => id === 'bai_qi'), 'Vol 6 -255 武安君 must map to bai_qi');
    assert.strictEqual(vol6PersonCheck.b01ChuLong, 0, 'Vol 6 -255 must not tag chu_long');
    assert.strictEqual(vol6PersonCheck.b01PlainCaocl, true, 'Vol 6 -255 曹触龙断于军 must stay plain text');
    assert.strictEqual(vol6PersonCheck.b01PlainChuyue, true, 'Vol 6 -255 楚王、越王 must stay plain text');
    assert.strictEqual(vol6PersonCheck.b05YueYi, 0, 'Vol 6 -251 昌国君乐闲 must not tag yue_yi');
    assert.strictEqual(vol6PersonCheck.b05PlainChangguo, true, 'Vol 6 -251 昌国君乐闲 must stay plain text');
    assert.strictEqual(vol6PersonCheck.b05PlainTangTaihou, true, 'Vol 6 -251 唐太后 must stay plain text');
    assert(vol6PersonCheck.b09TaiziZheng.length >= 1 && vol6PersonCheck.b09TaiziZheng.every((id) => id === 'qin_shihuang'), 'Vol 6 -247 太子政 must map to qin_shihuang');
    assert.strictEqual(vol6PersonCheck.b09Mengchang, 0, 'Vol 6 -247 薛公 must not tag tian_wen_mengchang');
    assert.strictEqual(vol6PersonCheck.b09PlainXuegong, true, 'Vol 6 -247 毛公、薛公 must stay plain text');
    assert(vol6PersonCheck.b18Taihou.length >= 6 && vol6PersonCheck.b18Taihou.every((id) => id === 'zhao_ji_taihou'), 'Vol 6 -238 太后 must map to zhao_ji_taihou');
    assert(vol6PersonCheck.b18Youwang.length >= 1 && vol6PersonCheck.b18Youwang.every((id) => id === 'chu_youwang'), 'Vol 6 -238 幽王 must map to chu_youwang');
    assert(vol6PersonCheck.b18LaoAi >= 1 && vol6PersonCheck.b18LiYuan >= 1, 'Vol 6 -238 missing 嫪毐/李园 tags');
    assert(vol6PersonCheck.b22WuAn.length >= 1 && vol6PersonCheck.b22WuAn.every((id) => id === 'li_mu'), 'Vol 6 -234 武安君 must map to li_mu');
    assert.strictEqual(vol6PersonCheck.b22BaiQi, 0, 'Vol 6 -234 must not tag bai_qi');
    assert.strictEqual(vol6PersonCheck.b22PlaceWuAn, 0, 'Vol 6 -234 武安君 must not split into place 武安');
    assert(vol6PersonCheck.b28Taihou.length >= 1 && vol6PersonCheck.b28Taihou.every((id) => id === 'zhao_ji_taihou'), 'Vol 6 -228 太后 must map to zhao_ji_taihou');
    assert(vol6PersonCheck.b28Daiwang.length >= 1 && vol6PersonCheck.b28Daiwang.every((id) => id === 'daiwang_jia'), 'Vol 6 -228 代王 must map to daiwang_jia');
    assert.strictEqual(vol6PersonCheck.b28PlaceDai, 1, 'Vol 6 -228 奔代 must keep 1 place link for 代');
    assert(vol6PersonCheck.b28Qinwang.length >= 6 && vol6PersonCheck.b28Qinwang.every((id) => id === 'qin_shihuang'), 'Vol 6 -228 秦王 must map to qin_shihuang');
    assert(vol6PersonCheck.b28JingKe >= 1, 'Vol 6 -228 missing 荆轲 tags');
    assert.strictEqual(vol6PersonCheck.qshClanHasSvg, true, 'qin_shihuang Clan Tree SVG missing');
    assert.strictEqual(vol6PersonCheck.qshClanHasFather, true, 'qin_shihuang Clan Tree missing qin_zhuangxiangwang link');
    assert.strictEqual(vol6PersonCheck.liMuHasJourneyBtn, true, 'li_mu missing upstream journey button');
    assert.strictEqual(vol6PersonCheck.liMuSvg, true, 'li_mu SVG graph missing');
    assert.strictEqual(vol6PersonCheck.liSiHasJourneyBtn, true, 'li_si missing lazy upstream journey button');
    console.log('[PASS] Vol 6 Person Wiki DOM disambiguation (-255 武安君=白起/曹触龙隔离, -251 昌国君隔离, -247 太子政/薛公, -238 太后/嫪毐/幽王, -234 武安君=李牧, -228 秦王/代王/荆轲 + qin_shihuang Clan & li_mu journey)');

    const vol7PersonCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_007.json', { initialIndex: 6, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v007_b07') break;
        await new Promise((r) => setTimeout(r, 80));
      }
      await new Promise((r) => setTimeout(r, 120));
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));
      const b07Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b07ZhouWen = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhou_wen"]').length;
      const b07Ershi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="qin_ershi"]').length;
      const b07Shihuang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="qin_shihuang"]').length;
      const b07TingweiSi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="廷尉斯"]').map((el) => el.getAttribute('data-person-id'));

      window.TongjianReader.selectBeat(13);
      await new Promise((r) => setTimeout(r, 80));
      const b14Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b14XiangYu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="xiang_yu"]').length;
      const b14KongFu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="kong_fu"]').length;

      window.TongjianReader.selectBeat(16);
      await new Promise((r) => setTimeout(r, 80));
      const b17Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b17Ershi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="二世"]').map((el) => el.getAttribute('data-person-id'));
      const b17ZiYing = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zi_ying"]').length;
      const b17MengTian = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="meng_tian"]').length;

      window.TongjianReader.selectBeat(17);
      await new Promise((r) => setTimeout(r, 100));
      const b18Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b18WuXin = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="武信君"]').map((el) => el.getAttribute('data-person-id'));
      const b18ZhouWen = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="周文"]').map((el) => el.getAttribute('data-person-id'));
      const b18XiangYuJi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="籍"]').map((el) => el.getAttribute('data-person-id'));
      const b18ChenWang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="陈王"]').map((el) => el.getAttribute('data-person-id'));
      const b18LiuBang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="liu_bang"]').length;
      const b18PlaceDaliang = readTags('#tj-reader-scroll .tj-classical-body .tj-place-tag[data-place="大梁"]').length;

      window.TongjianPersonDrawer.openPerson('xiang_yu');
      await new Promise((r) => setTimeout(r, 120));
      const xyClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (xyClanBtn) xyClanBtn.click();
      await new Promise((r) => setTimeout(r, 100));
      const xyClanHasGrandfather = Boolean(document.querySelector('#tj-person-graph-slot [data-node-id="xiang_yan"]'));
      const xyClanHasUncle = Boolean(document.querySelector('#tj-person-graph-slot [data-node-id="xiang_liang"]'));
      const xyHasJourneyBtn = Boolean(document.querySelector('#tj-person-view [data-upstream-person="xiangyu"]'));

      window.TongjianPersonDrawer.openPerson('meng_tian');
      await new Promise((r) => setTimeout(r, 120));
      const mtClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (mtClanBtn) mtClanBtn.click();
      await new Promise((r) => setTimeout(r, 100));
      const mtClanHasFather = Boolean(document.querySelector('#tj-person-graph-slot [data-node-id="meng_wu"]'));
      const mtHasLazyJourneyBtn = Boolean(document.querySelector('#tj-person-view [data-upstream-person="mengtian"]'));

      window.TongjianPersonDrawer.openPerson('chen_sheng');
      await new Promise((r) => setTimeout(r, 120));
      const csHasLazyJourneyBtn = Boolean(document.querySelector('#tj-person-view [data-upstream-person="chensheng"]'));
      const csFactionPill = Boolean(document.querySelector('#tj-person-view [data-open-faction="chu_zhangchu"]'));
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b07PlainZhouWenWu: b07Html.includes('周文武所封'),
        b07PlainErshiSanshi: b07Html.includes('二世、三世'),
        b07PlainXianwangJian: b07Html.includes('昔先王建万国'),
        b07ZhouWen,
        b07Ershi,
        b07Shihuang,
        b07TingweiSi,
        b14PlainBookJi: b14Html.includes('先王之籍') && b14Html.includes('书籍之主'),
        b14XiangYu,
        b14KongFu,
        b17PlainSiyi: b17Html.includes('斯亦足称也') && b17Html.includes('功高'),
        b17Ershi,
        b17ZiYing,
        b17MengTian,
        b18PlainGaoZhen: b18Html.includes('高枕') && b18Html.includes('公子高'),
        b18WuXin,
        b18ZhouWen,
        b18XiangYuJi,
        b18ChenWang,
        b18LiuBang,
        b18PlaceDaliang,
        xyClanHasGrandfather,
        xyClanHasUncle,
        xyHasJourneyBtn,
        mtClanHasFather,
        mtHasLazyJourneyBtn,
        csHasLazyJourneyBtn,
        csFactionPill,
      };
    })()`);
    assert.strictEqual(vol7PersonCheck.b07PlainZhouWenWu, true, 'Vol 7 -221 周文武 must stay plain text');
    assert.strictEqual(vol7PersonCheck.b07PlainErshiSanshi, true, 'Vol 7 -221 二世、三世 must stay plain text');
    assert.strictEqual(vol7PersonCheck.b07PlainXianwangJian, true, 'Vol 7 -221 昔先王建万国 must stay plain text');
    assert.strictEqual(vol7PersonCheck.b07ZhouWen, 0, 'Vol 7 -221 must not tag zhou_wen');
    assert.strictEqual(vol7PersonCheck.b07Ershi, 0, 'Vol 7 -221 must not tag qin_ershi');
    assert(vol7PersonCheck.b07Shihuang >= 5, 'Vol 7 -221 始皇/始皇帝 tags missing');
    assert(vol7PersonCheck.b07TingweiSi.length === 1 && vol7PersonCheck.b07TingweiSi[0] === 'li_si', 'Vol 7 -221 廷尉斯 must map to li_si');
    assert.strictEqual(vol7PersonCheck.b14PlainBookJi, true, 'Vol 7 -213 先王之籍/书籍之主 must stay plain text');
    assert.strictEqual(vol7PersonCheck.b14XiangYu, 0, 'Vol 7 -213 must not tag xiang_yu');
    assert(vol7PersonCheck.b14KongFu >= 2, 'Vol 7 -213 missing 孔鲋/子鱼 tags');
    assert.strictEqual(vol7PersonCheck.b17PlainSiyi, true, 'Vol 7 -210 斯亦足称也/功高 must stay plain text');
    assert(vol7PersonCheck.b17Ershi.length === 3 && vol7PersonCheck.b17Ershi.every((id) => id === 'qin_ershi'), 'Vol 7 -210 二世 must map 3x to qin_ershi');
    assert(vol7PersonCheck.b17ZiYing >= 1 && vol7PersonCheck.b17MengTian >= 14, 'Vol 7 -210 missing 子婴/蒙恬 tags');
    assert.strictEqual(vol7PersonCheck.b18PlainGaoZhen, true, 'Vol 7 -209 高枕/公子高 must stay plain text');
    assert(vol7PersonCheck.b18WuXin.length === 9 && vol7PersonCheck.b18WuXin.every((id) => id === 'wu_chen'), 'Vol 7 -209 武信君 must map 9x to wu_chen');
    assert(vol7PersonCheck.b18ZhouWen.length === 3 && vol7PersonCheck.b18ZhouWen.every((id) => id === 'zhou_wen'), 'Vol 7 -209 周文 must map 3x to zhou_wen');
    assert(vol7PersonCheck.b18XiangYuJi.length === 15 && vol7PersonCheck.b18XiangYuJi.every((id) => id === 'xiang_yu'), 'Vol 7 -209 籍 must map 15x to xiang_yu');
    assert(vol7PersonCheck.b18ChenWang.length === 15 && vol7PersonCheck.b18ChenWang.every((id) => id === 'chen_sheng'), 'Vol 7 -209 陈王 must map 15x to chen_sheng');
    assert(vol7PersonCheck.b18LiuBang >= 10, 'Vol 7 -209 missing 刘邦/刘季/沛公/季 tags');
    assert(vol7PersonCheck.b18PlaceDaliang >= 1, 'Vol 7 -209 place 大梁 must stay intact');
    assert.strictEqual(vol7PersonCheck.xyClanHasGrandfather, true, 'xiang_yu Clan Tree missing xiang_yan');
    assert.strictEqual(vol7PersonCheck.xyClanHasUncle, true, 'xiang_yu Clan Tree missing xiang_liang');
    assert.strictEqual(vol7PersonCheck.xyHasJourneyBtn, true, 'xiang_yu missing upstream journey button');
    assert.strictEqual(vol7PersonCheck.mtClanHasFather, true, 'meng_tian Clan Tree missing meng_wu');
    assert.strictEqual(vol7PersonCheck.mtHasLazyJourneyBtn, true, 'meng_tian missing lazy upstream journey button');
    assert.strictEqual(vol7PersonCheck.csHasLazyJourneyBtn, true, 'chen_sheng missing lazy upstream journey button');
    assert.strictEqual(vol7PersonCheck.csFactionPill, true, 'chen_sheng missing interactive chu_zhangchu faction pill');
    console.log('[PASS] Vol 7 Person Wiki DOM disambiguation (-221 周文武/二世隔离, -213 籍隔离/孔鲋, -210 沙丘二世/蒙恬, -209 武信君/周文/籍/陈王 + Xiang/Meng Clans & lazy journeys)');

    const vol8PersonCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_008.json', { initialIndex: 2, syncMap: true });
      await new Promise((r) => setTimeout(r, 220));
      const b03Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b03HuaiwangIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="楚怀王"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b03WuxinIds = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="武信君"]')
      ).map((e) => e.getAttribute('data-person-id'));

      window.TongjianReader.selectBeat(6);
      await new Promise((r) => setTimeout(r, 180));
      const b07LiSheng = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="郦生"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b07Qingzi = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="卿子冠军"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b07Dangyang = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="当阳君"]')
      ).map((e) => e.getAttribute('data-person-id'));

      window.TongjianReader.selectBeat(7);
      await new Promise((r) => setTimeout(r, 160));
      const b08OldWangLing = document.querySelectorAll(
        '#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wang_ling_qin"]'
      ).length;

      window.TongjianReader.selectBeat(9);
      await new Promise((r) => setTimeout(r, 160));
      const b10Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b10OldZhaoCheng = document.querySelectorAll(
        '#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="gongzi_cheng_zhao"]'
      ).length;
      const b10ZiYing = document.querySelectorAll(
        '#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zi_ying"]'
      ).length;

      window.TongjianPersonDrawer.openPerson('wang_li');
      await new Promise((r) => setTimeout(r, 120));
      const wlClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (wlClanBtn) wlClanBtn.click();
      await new Promise((r) => setTimeout(r, 100));
      const wlClanNodes = Array.from(document.querySelectorAll('#tj-person-graph-slot [data-node-id]')).map((el) =>
        el.getAttribute('data-node-id')
      );

      window.TongjianPersonDrawer.openPerson('chu_huaiwang_xin');
      await new Promise((r) => setTimeout(r, 120));
      const xichuPill = Boolean(
        document.querySelector('#tj-person-view .tj-per-faction-pill[data-open-faction="chu_xichu"]:not(.is-static)')
      );
      const xwClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (xwClanBtn) xwClanBtn.click();
      await new Promise((r) => setTimeout(r, 100));
      const xwClanNodes = Array.from(document.querySelectorAll('#tj-person-graph-slot [data-node-id]')).map((el) =>
        el.getAttribute('data-node-id')
      );
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b03PlainOldHuai: b03Html.includes('自怀王入秦不反') && b03Html.includes('梁地'),
        b03HuaiwangIds,
        b03WuxinIds,
        b07LiSheng,
        b07Qingzi,
        b07Dangyang,
        b08OldWangLing,
        b10PlainBule: b10Html.includes('不乐') && b10Html.includes('乐母'),
        b10OldZhaoCheng,
        b10ZiYing,
        wlClanHasGrandfather: wlClanNodes.includes('wang_jian'),
        wlClanHasFather: wlClanNodes.includes('wang_ben'),
        xichuPill,
        xwClanHasGrandfather: xwClanNodes.includes('chu_huaiwang'),
      };
    })()`);
    assert.strictEqual(vol8PersonCheck.b03PlainOldHuai, true, 'Vol 8 -208 b03 自怀王入秦不反/梁地 must stay plain text');
    assert(vol8PersonCheck.b03HuaiwangIds.length >= 1 && vol8PersonCheck.b03HuaiwangIds.every((id) => id === 'chu_huaiwang_xin'), 'Vol 8 b03 楚怀王 must map to chu_huaiwang_xin');
    assert(vol8PersonCheck.b03WuxinIds.length >= 1 && vol8PersonCheck.b03WuxinIds.every((id) => id === 'xiang_liang'), 'Vol 8 b03 武信君 must map to xiang_liang');
    assert(vol8PersonCheck.b07LiSheng.length === 15 && vol8PersonCheck.b07LiSheng.every((id) => id === 'li_yiji'), 'Vol 8 b07 郦生 must map 15x to li_yiji');
    assert(vol8PersonCheck.b07Qingzi.length >= 1 && vol8PersonCheck.b07Qingzi.every((id) => id === 'song_yi'), 'Vol 8 b07 卿子冠军 must map to song_yi');
    assert(vol8PersonCheck.b07Dangyang.length >= 1 && vol8PersonCheck.b07Dangyang.every((id) => id === 'ying_bu'), 'Vol 8 b07 当阳君 must map to ying_bu');
    assert.strictEqual(vol8PersonCheck.b08OldWangLing, 0, 'Vol 8 b08 must not mislink Warring States wang_ling_qin');
    assert.strictEqual(vol8PersonCheck.b10PlainBule, true, 'Vol 8 b10 不乐/乐母 must stay plain text');
    assert.strictEqual(vol8PersonCheck.b10OldZhaoCheng, 0, 'Vol 8 b10 must not mislink Warring States gongzi_cheng_zhao');
    assert.strictEqual(vol8PersonCheck.b10ZiYing, 8, 'Vol 8 b10 子婴 must map 8x to zi_ying');
    assert.strictEqual(vol8PersonCheck.wlClanHasGrandfather && vol8PersonCheck.wlClanHasFather, true, 'wang_li 3-gen Clan Tree missing wang_jian/wang_ben');
    assert.strictEqual(vol8PersonCheck.xichuPill, true, 'chu_huaiwang_xin missing interactive chu_xichu faction pill');
    assert.strictEqual(vol8PersonCheck.xwClanHasGrandfather, true, 'chu_huaiwang_xin Clan Tree missing chu_huaiwang');
    console.log('[PASS] Vol 8 Person Wiki DOM disambiguation (-208 楚怀王熊心/武信君项梁, -207 郦生/卿子冠军/当阳君/王陵赵成隔离 + Wang/Chu 3-gen Clans & chu_xichu pill)');

    const expectedTotalShards =
      Array.isArray(CatalogData.PERSON_REGISTRIES) && CatalogData.PERSON_REGISTRIES.length
        ? CatalogData.PERSON_REGISTRIES.length
        : 3;
    const vol9PersonCheck = await cdp.evalExpr(`(async () => {
      const readLivePolities = () =>
        Array.from(document.querySelectorAll('#grp-polities .polity-shape:not(.neighbor)'))
          .map((el) => (el.getAttribute('data-polity-title') || '').trim())
          .filter(Boolean);
      const waitForPolities = async (predicate, maxMs = 2500) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const list = readLivePolities();
          if (predicate(list)) return list;
          await new Promise((r) => setTimeout(r, 60));
        }
        return readLivePolities();
      };

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_009.json', { initialIndex: 0, syncMap: true });
      const b01Polities = await waitForPolities((list) => list.includes('秦') && !list.includes('汉'));
      const panel = document.getElementById('tj-reader-panel');
      const overlay = document.getElementById('tongjian-overlay');
      const b01CurrentYear = panel ? panel.getAttribute('data-current-year') : '';
      const b01AtlasYear = panel ? panel.getAttribute('data-atlas-year') : '';
      const b01OverlayBaseMapYear = overlay ? overlay.getAttribute('data-base-map-year') : '';

      window.TongjianReader.selectBeat(1);
      await new Promise((r) => setTimeout(r, 120));
      const b02CurrentYear = panel ? panel.getAttribute('data-current-year') : '';
      const b02AtlasYear = panel ? panel.getAttribute('data-atlas-year') : '';

      window.TongjianReader.selectBeat(2);
      const b03Polities = await waitForPolities((list) => list.includes('汉') && list.includes('三秦'));
      const b03CurrentYear = panel ? panel.getAttribute('data-current-year') : '';
      const b03AtlasYear = panel ? panel.getAttribute('data-atlas-year') : '';
      const b03OverlayBaseMapYear = overlay ? overlay.getAttribute('data-base-map-year') : '';

      window.TongjianReader.selectBeat(3);
      for (let i = 0; i < 40; i++) {
        const ps = window.TongjianPersonDrawer.getState();
        if (ps.loadedShardCount >= ${expectedTotalShards} && ps.personCount >= ${CatalogData.STATS.personCount}) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      await new Promise((r) => setTimeout(r, 120));
      const shardState = window.TongjianPersonDrawer.getState();
      const b04WeiRan = document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wei_ran"]').length;
      const b04RangHou = Array.from(
        document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="穰侯"]')
      ).map((e) => e.getAttribute('data-person-id'));
      const b04HanXin = document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_xin"]').length;

      window.TongjianReader.selectBeat(4);
      await new Promise((r) => setTimeout(r, 160));
      const b05Html = document.getElementById('tj-reader-scroll').innerHTML;
      const b05OldWangLing = document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wang_ling_qin"]').length;
      const b05NewWangLing = document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wang_ling_han"]').length;

      window.TongjianReader.selectBeat(5);
      await new Promise((r) => setTimeout(r, 160));
      const b06HanXin = document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_xin"]').length;
      const b06HanWangXin = document.querySelectorAll('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_wang_xin"]').length;

      window.TongjianPersonDrawer.openPerson('han_xin');
      await new Promise((r) => setTimeout(r, 120));
      const hxHasJourneyBtn = Boolean(document.querySelector('#tj-person-view [data-upstream-person="hanxin"]'));
      const hxHanPill = Boolean(
        document.querySelector('#tj-person-view .tj-per-faction-pill[data-open-faction="han_empire"]:not(.is-static)')
      );

      window.TongjianPersonDrawer.openPerson('liu_ying_hui');
      await new Promise((r) => setTimeout(r, 120));
      const lyClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (lyClanBtn) lyClanBtn.click();
      await new Promise((r) => setTimeout(r, 100));
      const lyClanNodes = Array.from(document.querySelectorAll('#tj-person-graph-slot [data-node-id]')).map((el) =>
        el.getAttribute('data-node-id')
      );
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b01CurrentYear,
        b01AtlasYear,
        b01OverlayBaseMapYear,
        b01Polities,
        b02CurrentYear,
        b02AtlasYear,
        b03CurrentYear,
        b03AtlasYear,
        b03OverlayBaseMapYear,
        b03Polities,
        loadedShardCount: shardState.loadedShardCount,
        totalShardCount: shardState.totalShardCount,
        personCount: shardState.personCount,
        b04WeiRan,
        b04RangHou,
        b04HanXin,
        b05PlainLingMu: b05Html.includes('陵母'),
        b05OldWangLing,
        b05NewWangLing,
        b06HanXin,
        b06HanWangXin,
        hxHasJourneyBtn,
        hxHanPill,
        lyClanHasFather: lyClanNodes.includes('liu_bang'),
        lyClanHasMother: lyClanNodes.includes('lv_zhi'),
      };
    })()`);
    assert.strictEqual(vol9PersonCheck.b01CurrentYear, '-206', 'Vol 9 b01 data-current-year must remain -206');
    assert.strictEqual(vol9PersonCheck.b01AtlasYear, '-207', 'Vol 9 b01 data-atlas-year must use baseMapYear -207');
    assert.strictEqual(vol9PersonCheck.b01OverlayBaseMapYear, '-207', 'Vol 9 b01 overlay data-base-map-year must be -207');
    assert(
      vol9PersonCheck.b01Polities.includes('秦') &&
        !vol9PersonCheck.b01Polities.includes('汉') &&
        !vol9PersonCheck.b01Polities.includes('三秦'),
      'Vol 9 b01 live snapshot polities must contain 秦 without 汉/三秦: ' + JSON.stringify(vol9PersonCheck.b01Polities)
    );
    assert.strictEqual(vol9PersonCheck.b02CurrentYear, '-206', 'Vol 9 b02 data-current-year must remain -206');
    assert.strictEqual(vol9PersonCheck.b02AtlasYear, '-207', 'Vol 9 b02 data-atlas-year must stay on -207');
    assert.strictEqual(vol9PersonCheck.b03CurrentYear, '-206', 'Vol 9 b03 data-current-year must be -206');
    assert.strictEqual(vol9PersonCheck.b03AtlasYear, '-206', 'Vol 9 b03 data-atlas-year must switch to -206');
    assert.strictEqual(vol9PersonCheck.b03OverlayBaseMapYear, '-206', 'Vol 9 b03 overlay data-base-map-year must be -206');
    assert(
      vol9PersonCheck.b03Polities.includes('汉') && vol9PersonCheck.b03Polities.includes('三秦'),
      'Vol 9 b03 live snapshot polities must contain 汉 and 三秦: ' + JSON.stringify(vol9PersonCheck.b03Polities)
    );
    assert.strictEqual(
      vol9PersonCheck.totalShardCount,
      expectedTotalShards,
      `Expected ${expectedTotalShards} era person shards (zhanguo + qinhan + xihan)`
    );
    assert.strictEqual(
      vol9PersonCheck.loadedShardCount,
      expectedTotalShards,
      `Expected all ${expectedTotalShards} person shards hydrated by Vol 9 check`
    );
    assert.strictEqual(
      vol9PersonCheck.personCount,
      CatalogData.STATS.personCount,
      `Expected ${CatalogData.STATS.personCount} total merged persons across ${expectedTotalShards} shards, got ${vol9PersonCheck.personCount}`
    );
    assert.strictEqual(vol9PersonCheck.b04WeiRan, 0, 'Vol 9 b04 废以为穰侯 must not mislink wei_ran');
    assert(vol9PersonCheck.b04RangHou.length >= 1 && vol9PersonCheck.b04RangHou.every((id) => id === 'han_cheng'), 'Vol 9 b04 穰侯 must map to han_cheng');
    assert(vol9PersonCheck.b04HanXin >= 30, 'Vol 9 b04 韩信/信 must map >=30x to han_xin');
    assert.strictEqual(vol9PersonCheck.b05PlainLingMu, true, 'Vol 9 b05 陵母 must stay unsplit');
    assert.strictEqual(vol9PersonCheck.b05OldWangLing, 0, 'Vol 9 b05 must not mislink wang_ling_qin');
    assert(vol9PersonCheck.b05NewWangLing >= 5, 'Vol 9 b05 王陵/陵 must map to wang_ling_han');
    assert.strictEqual(vol9PersonCheck.b06HanXin, 0, 'Vol 9 b06 韩襄王孙信 must not mislink han_xin');
    assert(vol9PersonCheck.b06HanWangXin >= 3, 'Vol 9 b06 must map to han_wang_xin');
    assert.strictEqual(vol9PersonCheck.hxHasJourneyBtn, true, 'han_xin missing upstream journey button');
    assert.strictEqual(vol9PersonCheck.hxHanPill, true, 'han_xin missing interactive han_empire faction pill');
    assert.strictEqual(vol9PersonCheck.lyClanHasFather && vol9PersonCheck.lyClanHasMother, true, 'liu_ying_hui Clan Tree missing liu_bang/lv_zhi');
    console.log(
      `[PASS] Vol 9 Person Wiki & ${expectedTotalShards}-shard hydration (${CatalogData.STATS.personCount} persons, 穰侯/双韩信/双王陵 disambiguation, Han Xin journey & Han imperial Clan)`
    );

    const vol10PersonCheck = await cdp.evalExpr(`(async () => {
      const waitForGraphSvg = async (expectedView, maxMs = 800) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const svg = document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
          if (svg && (!expectedView || svg.getAttribute('data-view') === expectedView)) return svg;
          await new Promise((r) => setTimeout(r, 30));
        }
        return document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
      };

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_010.json', { initialIndex: 0, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v010_b01') break;
        await new Promise((r) => setTimeout(r, 60));
      }
      await new Promise((r) => setTimeout(r, 120));
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));

      const b01Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b01HanXin = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_xin"]').length;
      const b01LiZuoche = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="li_zuoche"]').length;

      window.TongjianReader.selectBeat(3);
      await new Promise((r) => setTimeout(r, 120));
      const b04Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b04JiXinBare = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ji_xin"][data-surface="信"]').length;
      const b04JiXinTotal = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ji_xin"]').length;
      const b04HanXin = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_xin"]').map((el) => el.getAttribute('data-surface'));
      const b04HanWangXin = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_wang_xin"]').map((el) => el.getAttribute('data-surface'));
      const b04BurnedJiXin = /data-person-id="xiang_yu"[^>]*data-surface="羽"[^>]*>羽<\\/button>烧杀<button[^>]*data-person-id="ji_xin"[^>]*data-surface="信"[^>]*>信<\\/button>/.test(b04Html);

      window.TongjianReader.selectBeat(4);
      await new Promise((r) => setTimeout(r, 120));
      const b05XueGong = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="薛公"]').map((el) => el.getAttribute('data-person-id'));
      const b05Mengchang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="tian_wen_mengchang"]').length;

      window.TongjianReader.selectBeat(6);
      await new Promise((r) => setTimeout(r, 120));
      const b07TianGuang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="田光"]').map((el) => el.getAttribute('data-person-id'));
      const b07CaoJiu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="cao_jiu"]').length;
      const b07ZhongliMo = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhongli_mo"]').length;

      window.TongjianReader.selectBeat(8);
      await new Promise((r) => setTimeout(r, 120));
      const b09KuaiChe = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="蒯彻"]').map((el) => el.getAttribute('data-person-id'));
      const b09QiwangXin = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="齐王信"]').map((el) => el.getAttribute('data-person-id'));

      window.TongjianReader.selectBeat(9);
      await new Promise((r) => setTimeout(r, 120));
      const b10Huainan = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-surface="淮南王"]').map((el) => el.getAttribute('data-person-id'));
      const b10HouGong = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="hou_gong"]').length;
      const b10ZhouChang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhou_chang"]').length;
      const b10ZhouKe = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhou_ke"]').length;

      window.TongjianPersonDrawer.openPerson('li_zuoche');
      const lzEgoSvg = await waitForGraphSvg(null, 800);
      const lzClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (lzClanBtn) lzClanBtn.click();
      const lzClanSvg = await waitForGraphSvg('clan', 500);
      const lzClanNodes = lzClanSvg
        ? Array.from(lzClanSvg.querySelectorAll('[data-node-id]')).map((el) => el.getAttribute('data-node-id'))
        : [];
      const lzLinBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="lineage"]');
      if (lzLinBtn) lzLinBtn.click();
      const lzLinSvg = await waitForGraphSvg('lineage', 500);
      const lzLinNodes = lzLinSvg
        ? Array.from(lzLinSvg.querySelectorAll('[data-node-id]')).map((el) => el.getAttribute('data-node-id'))
        : [];

      window.TongjianPersonDrawer.openPerson('liu_bang');
      const lbSvg = await waitForGraphSvg('ego', 800);
      const allPersonsForLb = window.TongjianPersonDrawer.getPersons();
      const lbPerson = allPersonsForLb.find((p) => p && p.id === 'liu_bang');
      const lbNeighborIds = new Set();
      if (lbPerson && Array.isArray(lbPerson.relations)) {
        for (const r of lbPerson.relations) if (r && r.targetId && r.targetId !== 'liu_bang') lbNeighborIds.add(r.targetId);
      }
      for (const p of allPersonsForLb) {
        if (!p || p.id === 'liu_bang' || !Array.isArray(p.relations)) continue;
        if (p.relations.some((r) => r && r.targetId === 'liu_bang' && r.kind !== 'commentary')) lbNeighborIds.add(p.id);
      }
      const lbExpectedSpokes = lbNeighborIds.size;
      const lbIsDenseHub = Boolean(lbSvg && lbSvg.classList.contains('is-dense-hub'));
      const lbNodesAttr = lbSvg ? Number(lbSvg.getAttribute('data-nodes')) : 0;
      const lbSpokesAttr = lbSvg ? Number(lbSvg.getAttribute('data-spokes')) : 0;
      const lbNodeRects = lbSvg
        ? Array.from(lbSvg.querySelectorAll('.tj-pg-node > rect')).map((r) => ({
            id: r.parentElement.getAttribute('data-node-id') || '',
            x: parseFloat(r.getAttribute('x')),
            y: parseFloat(r.getAttribute('y')),
            w: parseFloat(r.getAttribute('width')),
            h: parseFloat(r.getAttribute('height')),
          }))
        : [];
      const lbPillRects = lbSvg
        ? Array.from(lbSvg.querySelectorAll('.tj-pg-edge-pill > rect')).map((r) => ({
            x: parseFloat(r.getAttribute('x')),
            y: parseFloat(r.getAttribute('y')),
            w: parseFloat(r.getAttribute('width')),
            h: parseFloat(r.getAttribute('height')),
          }))
        : [];
      const boxesHit = (a, b) =>
        Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 &&
        Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;
      let lbNodeOverlaps = 0;
      for (let i = 0; i < lbNodeRects.length; i++) {
        for (let j = i + 1; j < lbNodeRects.length; j++) {
          if (boxesHit(lbNodeRects[i], lbNodeRects[j])) lbNodeOverlaps++;
        }
      }
      let lbPillOverlaps = 0;
      for (let i = 0; i < lbPillRects.length; i++) {
        for (let j = i + 1; j < lbPillRects.length; j++) {
          if (boxesHit(lbPillRects[i], lbPillRects[j])) lbPillOverlaps++;
        }
        for (let ni = 0; ni < lbNodeRects.length; ni++) {
          if (boxesHit(lbPillRects[i], lbNodeRects[ni])) lbPillOverlaps++;
        }
      }

      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b01PlainMoxin: b01Html.includes('诸将皆莫信'),
        b01HanXin,
        b01LiZuoche,
        b04JiXinBare,
        b04JiXinTotal,
        b04HanXin,
        b04HanWangXin,
        b04BurnedJiXin,
        b05XueGong,
        b05Mengchang,
        b07TianGuang,
        b07CaoJiu,
        b07ZhongliMo,
        b09KuaiChe,
        b09QiwangXin,
        b10Huainan,
        b10HouGong,
        b10ZhouChang,
        b10ZhouKe,
        lzHasSvg: Boolean(lzEgoSvg && lzClanSvg && lzLinSvg),
        lzClanHasLiMu: lzClanNodes.includes('li_mu'),
        lzLinHasHanXin: lzLinNodes.includes('han_xin'),
        lbIsDenseHub,
        lbExpectedSpokes,
        lbNodesAttr,
        lbSpokesAttr,
        lbRenderedNodeCount: lbNodeRects.length,
        lbNodeOverlaps,
        lbPillOverlaps,
      };
    })()`);
    assert.strictEqual(vol10PersonCheck.b01PlainMoxin, true, 'Vol 10 b01 诸将皆莫信 must stay plain text');
    assert(vol10PersonCheck.b01HanXin >= 22, 'Vol 10 b01 韩信/信 tags missing: ' + vol10PersonCheck.b01HanXin);
    assert(vol10PersonCheck.b01LiZuoche >= 7, 'Vol 10 b01 李左车/广武君 tags missing: ' + vol10PersonCheck.b01LiZuoche);
    assert.strictEqual(vol10PersonCheck.b04JiXinBare, 1, 'Vol 10 b04 bare 信 (羽烧杀信) must map 1x to ji_xin');
    assert.strictEqual(vol10PersonCheck.b04JiXinTotal, 4, 'Vol 10 b04 纪信/信 must map 4x to ji_xin');
    assert.strictEqual(vol10PersonCheck.b04BurnedJiXin, true, 'Vol 10 b04 羽烧杀信 must link to ji_xin in DOM');
    assert.deepStrictEqual(vol10PersonCheck.b04HanXin, ['韩信'], 'Vol 10 b04 han_xin must match only 韩信');
    assert.deepStrictEqual(vol10PersonCheck.b04HanWangXin, ['韩王信'], 'Vol 10 b04 han_wang_xin must match only 韩王信');
    assert(
      vol10PersonCheck.b05XueGong.length === 2 && vol10PersonCheck.b05XueGong.every((id) => id === 'xue_gong_chu'),
      'Vol 10 b05 薛公 must map 2x to xue_gong_chu: ' + JSON.stringify(vol10PersonCheck.b05XueGong)
    );
    assert.strictEqual(vol10PersonCheck.b05Mengchang, 0, 'Vol 10 b05 must NOT mislink tian_wen_mengchang');
    assert.deepStrictEqual(vol10PersonCheck.b07TianGuang, ['tian_guang_qi'], 'Vol 10 b07 田光 must map to tian_guang_qi');
    assert.strictEqual(vol10PersonCheck.b07CaoJiu, 3, 'Vol 10 b07 咎 must map 3x to cao_jiu');
    assert.strictEqual(vol10PersonCheck.b07ZhongliMo, 1, 'Vol 10 b07 钟离昩 must map 1x to zhongli_mo');
    assert(
      vol10PersonCheck.b09KuaiChe.length === 4 && vol10PersonCheck.b09KuaiChe.every((id) => id === 'kuai_tong'),
      'Vol 10 b09 蒯彻 must map 4x to kuai_tong'
    );
    assert.deepStrictEqual(vol10PersonCheck.b09QiwangXin, ['han_xin'], 'Vol 10 b09 齐王信 must map to han_xin');
    assert.deepStrictEqual(vol10PersonCheck.b10Huainan, ['ying_bu'], 'Vol 10 b10 淮南王 must map to ying_bu');
    assert(
      vol10PersonCheck.b10HouGong === 1 && vol10PersonCheck.b10ZhouChang === 2 && vol10PersonCheck.b10ZhouKe === 1,
      'Vol 10 b10 侯公/周昌/周苛 tags mismatch: ' + JSON.stringify(vol10PersonCheck)
    );
    assert.strictEqual(vol10PersonCheck.lzHasSvg, true, 'li_zuoche lazy-loaded SVG graphs did not render cleanly');
    assert.strictEqual(vol10PersonCheck.lzClanHasLiMu, true, 'li_zuoche Clan Tree missing li_mu');
    assert.strictEqual(vol10PersonCheck.lzLinHasHanXin, true, 'li_zuoche Teacher/Lineage Tree missing han_xin');
    assert.strictEqual(vol10PersonCheck.lbIsDenseHub, true, 'liu_bang Ego graph must carry svg.tj-pg-svg.is-dense-hub');
    assert(
      vol10PersonCheck.lbExpectedSpokes >= 49,
      `liu_bang live relation count must be >= 49, got ${vol10PersonCheck.lbExpectedSpokes}`
    );
    assert.strictEqual(
      vol10PersonCheck.lbSpokesAttr,
      vol10PersonCheck.lbExpectedSpokes,
      `liu_bang Ego graph must have ${vol10PersonCheck.lbExpectedSpokes} neighbors, got ${vol10PersonCheck.lbSpokesAttr}`
    );
    assert.strictEqual(
      vol10PersonCheck.lbNodesAttr,
      vol10PersonCheck.lbExpectedSpokes + 1,
      `liu_bang Ego graph must have ${vol10PersonCheck.lbExpectedSpokes + 1} nodes, got ${vol10PersonCheck.lbNodesAttr}`
    );
    assert.strictEqual(
      vol10PersonCheck.lbRenderedNodeCount,
      vol10PersonCheck.lbExpectedSpokes + 1,
      'liu_bang Ego graph rendered rect count mismatch'
    );
    assert.strictEqual(vol10PersonCheck.lbNodeOverlaps, 0, 'liu_bang dense-hub Ego graph has node overlaps');
    assert.strictEqual(vol10PersonCheck.lbPillOverlaps, 0, 'liu_bang dense-hub Ego graph has pill overlaps');
    console.log(
      `[PASS] Vol 10 Person Wiki DOM disambiguation (井陉/三信隔离/薛公/田光/蒯彻/鸿沟 + li_zuoche Clan/Lineage & liu_bang ${vol10PersonCheck.lbExpectedSpokes}-neighbor dense-hub 0-overlap SVG)`
    );

    const vol11PersonCheck = await cdp.evalExpr(`(async () => {
      const readLivePolities = () =>
        Array.from(document.querySelectorAll('#grp-polities .polity-shape:not(.neighbor)'))
          .map((el) => (el.getAttribute('data-polity-title') || '').trim())
          .filter(Boolean);
      const waitForPolities = async (predicate, maxMs = 2500) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const list = readLivePolities();
          if (predicate(list)) return list;
          await new Promise((r) => setTimeout(r, 60));
        }
        return readLivePolities();
      };
      const waitForGraphSvg = async (expectedView, maxMs = 800) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const svg = document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
          if (svg && (!expectedView || svg.getAttribute('data-view') === expectedView)) return svg;
          await new Promise((r) => setTimeout(r, 30));
        }
        return document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
      };
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_011.json', { initialIndex: 0, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v011_b01') break;
        await new Promise((r) => setTimeout(r, 60));
      }
      const b01Polities = await waitForPolities((list) => list.includes('西楚') && list.includes('汉'));
      await new Promise((r) => setTimeout(r, 120));
      const panel = document.getElementById('tj-reader-panel');
      const overlay = document.getElementById('tongjian-overlay');
      const b01CurrentYear = panel ? panel.getAttribute('data-current-year') : '';
      const b01AtlasYear = panel ? panel.getAttribute('data-atlas-year') : '';
      const b01OverlayBaseMapYear = overlay ? overlay.getAttribute('data-base-map-year') : '';
      const b01Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b01HanWangXinTags = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_wang_xin"]').length;
      const b01HanXinSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_xin"]').map((el) => el.getAttribute('data-surface'));
      const b01SimaQian = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="sima_qian"]').length;
      const b01YangXiong = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="yang_xiong"]').length;
      const b01ZhouYin = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhou_yin"]').length;

      window.TongjianReader.selectBeat(1);
      const b02Polities = await waitForPolities((list) => list.includes('汉') && !list.includes('西楚'));
      const b02CurrentYear = panel ? panel.getAttribute('data-current-year') : '';
      const b02AtlasYear = panel ? panel.getAttribute('data-atlas-year') : '';
      const b02OverlayBaseMapYear = overlay ? overlay.getAttribute('data-base-map-year') : '';

      window.TongjianReader.selectBeat(2);
      await new Promise((r) => setTimeout(r, 120));
      const b03Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b03JiBuSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ji_bu"]').map((el) => el.getAttribute('data-surface'));
      const b03YingBu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ying_bu"]').length;
      const b03DingGong = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ding_gong"]').length;
      const b03ZhuJia = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhu_jia"]').length;
      const b03TianHeng = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="tian_heng"]').length;

      window.TongjianReader.selectBeat(6);
      await new Promise((r) => setTimeout(r, 120));
      const b07Touman = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="touman_chanyu"]').length;
      const b07ModuSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="modu_chanyu"]').map((el) => el.getAttribute('data-surface'));
      const b07HanWangXin = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_wang_xin"]').length;
      const b07HanXin = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_xin"]').length;

      window.TongjianReader.selectBeat(8);
      await new Promise((r) => setTimeout(r, 140));
      const b09LouJingSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="lou_jing"]').map((el) => el.getAttribute('data-surface'));
      const b09ModuSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="modu_chanyu"]').map((el) => el.getAttribute('data-surface'));
      const b09ChenPing = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="chen_ping"]').length;
      const b09Manqiu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="manqiu_chen"]').length;
      const b09WangHuang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wang_huang"]').length;
      const b09ZhaoLi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhao_li"]').length;

      // Open xiongnu Faction Drawer (genealogy subtab at year -200 on tj_v011_b09)
      window.TongjianFactionDrawer.openFaction('xiongnu', { subtab: 'genealogy' });
      await new Promise((r) => setTimeout(r, 160));
      const facView = document.getElementById('tj-faction-view');
      const xiongnuFactionId = facView ? facView.getAttribute('data-active-faction') : '';
      const xiongnuSubtab = facView ? facView.getAttribute('data-subtab') : '';
      const xiongnuCurrentMonarch = facView ? facView.getAttribute('data-current-monarch') : '';
      const xiongnuGenItems = Array.from(document.querySelectorAll('#tj-faction-view .tj-gen-item')).map((li) => ({
        name: li.getAttribute('data-ruler-name') || '',
        isCurrent: li.classList.contains('is-current'),
        text: (li.textContent || '').trim(),
      }));
      window.TongjianFactionDrawer.closeFaction();
      await new Promise((r) => setTimeout(r, 100));

      // Open modu_chanyu Person Drawer -> verify Clan Tree contains touman_chanyu
      window.TongjianPersonDrawer.openPerson('modu_chanyu');
      await waitForGraphSvg(null, 800);
      const mcClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (mcClanBtn) mcClanBtn.click();
      const mcClanSvg = await waitForGraphSvg('clan', 600);
      const mcClanNodes = mcClanSvg
        ? Array.from(mcClanSvg.querySelectorAll('[data-node-id]')).map((el) => el.getAttribute('data-node-id'))
        : [];
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b01CurrentYear,
        b01AtlasYear,
        b01OverlayBaseMapYear,
        b01Polities,
        b01HanWangXinTags,
        b01HanXinSurfaces,
        b01FuHaiTag: /从陈以东傅海与<button[^>]*data-person-id="han_xin"[^>]*data-surface="韩王信"/.test(b01Html),
        b01SimaQian,
        b01YangXiong,
        b01ZhouYin,
        b02CurrentYear,
        b02AtlasYear,
        b02OverlayBaseMapYear,
        b02Polities,
        b03PlainBuyi: b03Html.includes('起自布衣'),
        b03JiBuSurfaces,
        b03YingBu,
        b03DingGong,
        b03ZhuJia,
        b03TianHeng,
        b07Touman,
        b07ModuSurfaces,
        b07HanWangXin,
        b07HanXin,
        b09LouJingSurfaces,
        b09ModuSurfaces,
        b09ChenPing,
        b09Manqiu,
        b09WangHuang,
        b09ZhaoLi,
        xiongnuFactionId,
        xiongnuSubtab,
        xiongnuCurrentMonarch,
        xiongnuGenItems,
        mcClanHasSvg: Boolean(mcClanSvg),
        mcClanHasTouman: mcClanNodes.includes('touman_chanyu'),
      };
    })()`);
    assert.strictEqual(vol11PersonCheck.b01CurrentYear, '-202', 'Vol 11 b01 data-current-year must remain -202');
    assert.strictEqual(vol11PersonCheck.b01AtlasYear, '-203', 'Vol 11 b01 data-atlas-year must use baseMapYear -203');
    assert.strictEqual(vol11PersonCheck.b01OverlayBaseMapYear, '-203', 'Vol 11 b01 overlay data-base-map-year must be -203');
    assert(
      vol11PersonCheck.b01Polities.includes('西楚') && vol11PersonCheck.b01Polities.includes('汉'),
      'Vol 11 b01 (-203 s_qin_chuhan) must show 西楚 and 汉 on map: ' + JSON.stringify(vol11PersonCheck.b01Polities)
    );
    assert.strictEqual(vol11PersonCheck.b01FuHaiTag, true, 'Vol 11 b01 从陈以东傅海与韩王信 must link to han_xin');
    assert.strictEqual(vol11PersonCheck.b01HanWangXinTags, 0, 'Vol 11 b01 must NOT tag han_wang_xin');
    assert(vol11PersonCheck.b01HanXinSurfaces.includes('韩王信'), 'Vol 11 b01 han_xin must include 韩王信 surface');
    assert(
      vol11PersonCheck.b01SimaQian >= 1 && vol11PersonCheck.b01YangXiong >= 1 && vol11PersonCheck.b01ZhouYin >= 1,
      'Vol 11 b01 missing sima_qian/yang_xiong/zhou_yin tags'
    );
    assert.strictEqual(vol11PersonCheck.b02CurrentYear, '-202', 'Vol 11 b02 data-current-year must be -202');
    assert.strictEqual(vol11PersonCheck.b02AtlasYear, '-202', 'Vol 11 b02 data-atlas-year must switch cleanly to -202');
    assert.strictEqual(vol11PersonCheck.b02OverlayBaseMapYear, '-202', 'Vol 11 b02 overlay data-base-map-year must be -202');
    assert(
      vol11PersonCheck.b02Polities.includes('汉') && !vol11PersonCheck.b02Polities.includes('西楚'),
      'Vol 11 b02 (-202 s_xihan_a) must show unified 汉 with 0 西楚 shape: ' + JSON.stringify(vol11PersonCheck.b02Polities)
    );
    assert.strictEqual(vol11PersonCheck.b03PlainBuyi, true, 'Vol 11 b03 起自布衣 must stay plain text');
    assert(
      vol11PersonCheck.b03JiBuSurfaces.includes('季布') && vol11PersonCheck.b03JiBuSurfaces.includes('布'),
      'Vol 11 b03 季布/布 must map to ji_bu: ' + JSON.stringify(vol11PersonCheck.b03JiBuSurfaces)
    );
    assert.strictEqual(vol11PersonCheck.b03YingBu, 0, 'Vol 11 b03 must NOT mislink 布 to ying_bu');
    assert(
      vol11PersonCheck.b03DingGong >= 1 && vol11PersonCheck.b03ZhuJia >= 1 && vol11PersonCheck.b03TianHeng >= 1,
      'Vol 11 b03 missing ding_gong/zhu_jia/tian_heng tags'
    );
    assert(vol11PersonCheck.b07Touman >= 1, 'Vol 11 b07 missing touman_chanyu tag');
    assert(
      vol11PersonCheck.b07ModuSurfaces.includes('冒顿') && vol11PersonCheck.b07ModuSurfaces.includes('单于'),
      'Vol 11 b07 冒顿/单于 must map to modu_chanyu: ' + JSON.stringify(vol11PersonCheck.b07ModuSurfaces)
    );
    assert(vol11PersonCheck.b07HanWangXin >= 1 && vol11PersonCheck.b07HanXin === 0, 'Vol 11 b07 must tag han_wang_xin with 0 han_xin');
    assert(
      vol11PersonCheck.b09LouJingSurfaces.includes('刘敬') && vol11PersonCheck.b09LouJingSurfaces.includes('建信侯'),
      'Vol 11 b09 刘敬/建信侯 must map to lou_jing: ' + JSON.stringify(vol11PersonCheck.b09LouJingSurfaces)
    );
    assert(
      vol11PersonCheck.b09ModuSurfaces.includes('冒顿') && vol11PersonCheck.b09ModuSurfaces.includes('单于'),
      'Vol 11 b09 冒顿/单于 must map to modu_chanyu: ' + JSON.stringify(vol11PersonCheck.b09ModuSurfaces)
    );
    assert(
      vol11PersonCheck.b09ChenPing >= 1 &&
        vol11PersonCheck.b09Manqiu >= 1 &&
        vol11PersonCheck.b09WangHuang >= 1 &&
        vol11PersonCheck.b09ZhaoLi >= 1,
      'Vol 11 b09 missing chen_ping/manqiu_chen/wang_huang/zhao_li tags'
    );
    assert.strictEqual(vol11PersonCheck.xiongnuFactionId, 'xiongnu', 'xiongnu Faction Drawer did not open');
    assert.strictEqual(vol11PersonCheck.xiongnuSubtab, 'genealogy', 'xiongnu Faction Drawer did not activate genealogy subtab');
    assert.strictEqual(vol11PersonCheck.xiongnuCurrentMonarch, '冒顿单于', 'xiongnu -200 current monarch must be 冒顿单于');
    assert(
      vol11PersonCheck.xiongnuGenItems.some((r) => r.name === '头曼单于') &&
        vol11PersonCheck.xiongnuGenItems.some((r) => r.name === '冒顿单于' && r.isCurrent && r.text.includes('当世在位')),
      'xiongnu genealogy drawer missing 头曼单于 or current 冒顿单于 (当世在位): ' + JSON.stringify(vol11PersonCheck.xiongnuGenItems)
    );
    assert.strictEqual(vol11PersonCheck.mcClanHasSvg, true, 'modu_chanyu Clan Tree SVG missing');
    assert.strictEqual(vol11PersonCheck.mcClanHasTouman, true, 'modu_chanyu Clan Tree missing touman_chanyu');
    console.log(
      '[PASS] Vol 11 Person Wiki & Map Check (-203 s_qin_chuhan -> -202 s_xihan_a, 垓下/季布/冒顿/白登 DOM, xiongnu genealogy & modu_chanyu Clan Tree)'
    );

    const vol12PersonCheck = await cdp.evalExpr(`(async () => {
      const waitForGraphSvg = async (expectedView, maxMs = 800) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const svg = document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
          if (svg && (!expectedView || svg.getAttribute('data-view') === expectedView)) return svg;
          await new Promise((r) => setTimeout(r, 30));
        }
        return document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
      };
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_012.json', { initialIndex: 5, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v012_b06') break;
        await new Promise((r) => setTimeout(r, 60));
      }
      await new Promise((r) => setTimeout(r, 120));
      const b06HanXinSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_xin"]').map((el) => el.getAttribute('data-surface'));
      const b06HanWangXinSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="han_wang_xin"]').map((el) => el.getAttribute('data-surface'));
      const b06KuaiTong = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="kuai_tong"]').length;
      const b06ChaiWu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="chai_wu"]').length;
      const b06LiuHeng = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="liu_heng_wen"]').map((el) => el.getAttribute('data-surface'));
      const b06SimaQian = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="sima_qian"]').length;

      window.TongjianReader.selectBeat(7);
      await new Promise((r) => setTimeout(r, 120));
      const b08LuJiaSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="lu_jia"]').map((el) => el.getAttribute('data-surface'));
      const b08ZhaoTuoSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhao_tuo"]').map((el) => el.getAttribute('data-surface'));
      const b08RenXiao = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ren_xiao"]').length;

      window.TongjianReader.selectBeat(8);
      await new Promise((r) => setTimeout(r, 120));
      const b09YingBuSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ying_bu"]').map((el) => el.getAttribute('data-surface'));
      const b09JiBu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ji_bu"]').length;
      const b09LuanBu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="luan_bu"]').length;
      const b09XueGongChu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="xue_gong_chu"]').length;
      const b09BiHe = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="bi_he"]').length;
      const b09FourWhiteheads = ['dongyuan_gong', 'qili_ji', 'xiahuang_gong', 'jueli_xiansheng', 'lv_shizhi'].every(
        (pid) => readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="' + pid + '"]').length >= 1
      );

      window.TongjianReader.selectBeat(13);
      await new Promise((r) => setTimeout(r, 120));
      const b14Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b14XiaoHe = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="xiao_he"]').length;
      const b14CaoCan = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="cao_can"]').length;
      const b14CaoZhu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="cao_zhu"]').length;
      const b14LiuFeiSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="liu_fei"]').map((el) => el.getAttribute('data-surface'));
      const b14Luyuan = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="luyuan_gongzhu"]').length;

      window.TongjianReader.selectBeat(14);
      await new Promise((r) => setTimeout(r, 120));
      const b15ModuSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="modu_chanyu"]').map((el) => el.getAttribute('data-surface'));
      const b15JiBu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ji_bu"]').length;
      const b15YingBu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ying_bu"]').length;
      const b15FanKuai = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="fan_kuai"]').length;
      const b15WuZhu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wu_zhu"]').length;
      const b15ZouYaoSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zou_yao"]').map((el) => el.getAttribute('data-surface'));

      // Open zhao_tuo Person Drawer -> verify upstream journey button renders
      window.TongjianPersonDrawer.openPerson('zhao_tuo');
      await waitForGraphSvg(null, 800);
      const ztJourneyBtn = document.querySelector('#tj-person-view [data-upstream-person="zhaotuo"]');
      const ztHasJourneyBtn = Boolean(ztJourneyBtn && !ztJourneyBtn.disabled);

      // Open liu_bang Person Drawer -> verify 5-ring dense-hub SVG with live relation count & 0 overlaps
      window.TongjianPersonDrawer.openPerson('liu_bang');
      const lbSvg = await waitForGraphSvg('ego', 800);
      const allPersonsForLb = window.TongjianPersonDrawer.getPersons();
      const lbPerson = allPersonsForLb.find((p) => p && p.id === 'liu_bang');
      const lbNeighborIds = new Set();
      if (lbPerson && Array.isArray(lbPerson.relations)) {
        for (const r of lbPerson.relations) if (r && r.targetId && r.targetId !== 'liu_bang') lbNeighborIds.add(r.targetId);
      }
      for (const p of allPersonsForLb) {
        if (!p || p.id === 'liu_bang' || !Array.isArray(p.relations)) continue;
        if (p.relations.some((r) => r && r.targetId === 'liu_bang' && r.kind !== 'commentary')) lbNeighborIds.add(p.id);
      }
      const lbExpectedSpokes = lbNeighborIds.size;
      const lbIsDenseHub = Boolean(lbSvg && lbSvg.classList.contains('is-dense-hub'));
      const lbNodesAttr = lbSvg ? Number(lbSvg.getAttribute('data-nodes')) : 0;
      const lbSpokesAttr = lbSvg ? Number(lbSvg.getAttribute('data-spokes')) : 0;
      const lbNodeRects = lbSvg
        ? Array.from(lbSvg.querySelectorAll('.tj-pg-node > rect')).map((r) => ({
            id: r.parentElement.getAttribute('data-node-id') || '',
            x: parseFloat(r.getAttribute('x')),
            y: parseFloat(r.getAttribute('y')),
            w: parseFloat(r.getAttribute('width')),
            h: parseFloat(r.getAttribute('height')),
          }))
        : [];
      const lbPillRects = lbSvg
        ? Array.from(lbSvg.querySelectorAll('.tj-pg-edge-pill > rect')).map((r) => ({
            x: parseFloat(r.getAttribute('x')),
            y: parseFloat(r.getAttribute('y')),
            w: parseFloat(r.getAttribute('width')),
            h: parseFloat(r.getAttribute('height')),
          }))
        : [];
      const boxesHit = (a, b) =>
        Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 &&
        Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;
      let lbNodeOverlaps = 0;
      for (let i = 0; i < lbNodeRects.length; i++) {
        for (let j = i + 1; j < lbNodeRects.length; j++) {
          if (boxesHit(lbNodeRects[i], lbNodeRects[j])) lbNodeOverlaps++;
        }
      }
      let lbPillOverlaps = 0;
      for (let i = 0; i < lbPillRects.length; i++) {
        for (let j = i + 1; j < lbPillRects.length; j++) {
          if (boxesHit(lbPillRects[i], lbPillRects[j])) lbPillOverlaps++;
        }
        for (let ni = 0; ni < lbNodeRects.length; ni++) {
          if (boxesHit(lbPillRects[i], lbNodeRects[ni])) lbPillOverlaps++;
        }
      }

      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b06HanXinSurfaces,
        b06HanWangXinSurfaces,
        b06KuaiTong,
        b06ChaiWu,
        b06LiuHeng,
        b06SimaQian,
        b08LuJiaSurfaces,
        b08ZhaoTuoSurfaces,
        b08RenXiao,
        b09YingBuSurfaces,
        b09JiBu,
        b09LuanBu,
        b09XueGongChu,
        b09BiHe,
        b09FourWhiteheads,
        b14PlainHeru: b14Html.includes('何如') && b14Html.includes('居无何'),
        b14XiaoHe,
        b14CaoCan,
        b14CaoZhu,
        b14LiuFeiSurfaces,
        b14Luyuan,
        b15ModuSurfaces,
        b15JiBu,
        b15YingBu,
        b15FanKuai,
        b15WuZhu,
        b15ZouYaoSurfaces,
        ztHasJourneyBtn,
        lbIsDenseHub,
        lbExpectedSpokes,
        lbNodesAttr,
        lbSpokesAttr,
        lbRenderedNodeCount: lbNodeRects.length,
        lbNodeOverlaps,
        lbPillOverlaps,
      };
    })()`);
    assert(
      vol12PersonCheck.b06HanXinSurfaces.includes('淮阴侯信') &&
        vol12PersonCheck.b06HanXinSurfaces.includes('信') &&
        !vol12PersonCheck.b06HanXinSurfaces.includes('韩王信'),
      'Vol 12 b06 han_xin tagging mismatch: ' + JSON.stringify(vol12PersonCheck.b06HanXinSurfaces)
    );
    assert(
      vol12PersonCheck.b06HanWangXinSurfaces.includes('韩王信') &&
        !vol12PersonCheck.b06HanWangXinSurfaces.includes('淮阴侯信') &&
        !vol12PersonCheck.b06HanWangXinSurfaces.includes('信'),
      'Vol 12 b06 han_wang_xin tagging mismatch: ' + JSON.stringify(vol12PersonCheck.b06HanWangXinSurfaces)
    );
    assert(
      vol12PersonCheck.b06KuaiTong >= 1 &&
        vol12PersonCheck.b06ChaiWu >= 1 &&
        vol12PersonCheck.b06LiuHeng.includes('子恒') &&
        vol12PersonCheck.b06SimaQian >= 1,
      'Vol 12 b06 missing kuai_tong/chai_wu/liu_heng_wen/sima_qian tags'
    );
    assert(
      vol12PersonCheck.b08LuJiaSurfaces.includes('陆贾') && vol12PersonCheck.b08LuJiaSurfaces.includes('陆生'),
      'Vol 12 b08 陆贾/陆生 must map to lu_jia'
    );
    assert(
      vol12PersonCheck.b08ZhaoTuoSurfaces.includes('赵佗') &&
        vol12PersonCheck.b08ZhaoTuoSurfaces.includes('尉佗') &&
        vol12PersonCheck.b08ZhaoTuoSurfaces.includes('佗'),
      'Vol 12 b08 赵佗/尉佗/佗 must map to zhao_tuo'
    );
    assert(vol12PersonCheck.b08RenXiao >= 1, 'Vol 12 b08 missing ren_xiao tag');
    assert(
      vol12PersonCheck.b09YingBuSurfaces.includes('淮南王布') &&
        vol12PersonCheck.b09YingBuSurfaces.includes('黥布') &&
        vol12PersonCheck.b09YingBuSurfaces.includes('布'),
      'Vol 12 b09 淮南王布/黥布/布 must map to ying_bu'
    );
    assert.strictEqual(vol12PersonCheck.b09JiBu, 0, 'Vol 12 b09 must NOT tag ji_bu');
    assert.strictEqual(vol12PersonCheck.b09LuanBu, 0, 'Vol 12 b09 must NOT tag luan_bu');
    assert.strictEqual(vol12PersonCheck.b09XueGongChu, 0, 'Vol 12 b09 薛公 must NOT tag xue_gong_chu');
    assert(vol12PersonCheck.b09BiHe >= 1 && vol12PersonCheck.b09FourWhiteheads, 'Vol 12 b09 missing bi_he or Four Whiteheads/lv_shizhi');
    assert.strictEqual(vol12PersonCheck.b14PlainHeru, true, 'Vol 12 b14 何如/居无何 must stay plain text');
    assert(
      vol12PersonCheck.b14XiaoHe >= 1 &&
        vol12PersonCheck.b14CaoCan >= 1 &&
        vol12PersonCheck.b14CaoZhu >= 1 &&
        vol12PersonCheck.b14LiuFeiSurfaces.includes('齐悼惠王') &&
        vol12PersonCheck.b14LiuFeiSurfaces.includes('齐王') &&
        vol12PersonCheck.b14Luyuan >= 1,
      'Vol 12 b14 missing xiao_he/cao_can/cao_zhu/liu_fei/luyuan_gongzhu tags'
    );
    assert(
      vol12PersonCheck.b15ModuSurfaces.includes('冒顿单于') && vol12PersonCheck.b15ModuSurfaces.includes('冒顿'),
      'Vol 12 b15 冒顿单于/冒顿 must map to modu_chanyu'
    );
    assert(vol12PersonCheck.b15JiBu >= 1 && vol12PersonCheck.b15YingBu === 0, 'Vol 12 b15 must tag ji_bu with 0 ying_bu');
    assert(
      vol12PersonCheck.b15FanKuai >= 1 &&
        vol12PersonCheck.b15WuZhu >= 1 &&
        vol12PersonCheck.b15ZouYaoSurfaces.includes('闽越君摇') &&
        vol12PersonCheck.b15ZouYaoSurfaces.includes('东海王'),
      'Vol 12 b15 missing fan_kuai/wu_zhu/zou_yao tags'
    );
    assert.strictEqual(vol12PersonCheck.ztHasJourneyBtn, true, 'zhao_tuo missing upstream journey button (data-upstream-person="zhaotuo")');
    assert.strictEqual(vol12PersonCheck.lbIsDenseHub, true, 'Vol 12 liu_bang Ego graph must carry svg.tj-pg-svg.is-dense-hub');
    assert(vol12PersonCheck.lbExpectedSpokes >= 49, `Expected liu_bang live relation count >= 49, got ${vol12PersonCheck.lbExpectedSpokes}`);
    assert.strictEqual(vol12PersonCheck.lbSpokesAttr, vol12PersonCheck.lbExpectedSpokes, 'Vol 12 liu_bang Ego graph spokes mismatch');
    assert.strictEqual(vol12PersonCheck.lbNodesAttr, vol12PersonCheck.lbExpectedSpokes + 1, 'Vol 12 liu_bang Ego graph nodes mismatch');
    assert.strictEqual(vol12PersonCheck.lbRenderedNodeCount, vol12PersonCheck.lbExpectedSpokes + 1, 'Vol 12 liu_bang rendered rect count mismatch');
    assert.strictEqual(vol12PersonCheck.lbNodeOverlaps, 0, 'Vol 12 liu_bang dense-hub Ego graph has node overlaps');
    assert.strictEqual(vol12PersonCheck.lbPillOverlaps, 0, 'Vol 12 liu_bang dense-hub Ego graph has pill overlaps');
    console.log(
      `[PASS] Vol 12 Person Wiki DOM disambiguation (双韩信/陆贾赵佗/英布薛公隔离/萧规曹随/冒顿季布东海王 + zhao_tuo journey & liu_bang ${vol12PersonCheck.lbExpectedSpokes}-neighbor 5-ring 0-overlap SVG)`
    );

    const vol13PersonCheck = await cdp.evalExpr(`(async () => {
      const waitForGraphSvg = async (expectedView, maxMs = 800) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const svg = document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
          if (svg && (!expectedView || svg.getAttribute('data-view') === expectedView)) return svg;
          await new Promise((r) => setTimeout(r, 30));
        }
        return document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
      };
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_013.json', { initialIndex: 8, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v013_b09') break;
        await new Promise((r) => setTimeout(r, 60));
      }
      await new Promise((r) => setTimeout(r, 120));
      const b09LiShang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="li_shang"]').length;
      const b09LiJi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="li_ji_quzhou"]').length;
      const b09LvXu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="lv_xu"]').length;
      const b09CaoZhu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="cao_zhu"]').length;
      const b09JiTong = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ji_tong"]').length;
      const b09BanGu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ban_gu"]').length;

      window.TongjianReader.selectBeat(11);
      await new Promise((r) => setTimeout(r, 120));
      const b12WuGongSurfaces = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wu_gong"]').map((el) => el.getAttribute('data-surface'));
      const b12WuQi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wu_qi"]').length;

      window.TongjianReader.selectBeat(12);
      await new Promise((r) => setTimeout(r, 120));
      const b13JiaShan = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="jia_shan"]').length;
      const b13YuanAng = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="yuan_ang"]').length;
      const b13ShenFuren = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="shen_furen"]').length;

      window.TongjianPersonDrawer.openPerson('wu_gong');
      await waitForGraphSvg(null, 800);
      const wgLinBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="lineage"]');
      if (wgLinBtn) wgLinBtn.click();
      const wgLinSvg = await waitForGraphSvg('lineage', 600);
      const wgLinNodes = wgLinSvg
        ? Array.from(wgLinSvg.querySelectorAll('[data-node-id]')).map((el) => el.getAttribute('data-node-id'))
        : [];
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b09LiShang,
        b09LiJi,
        b09LvXu,
        b09CaoZhu,
        b09JiTong,
        b09BanGu,
        b12WuGongSurfaces,
        b12WuQi,
        b13JiaShan,
        b13YuanAng,
        b13ShenFuren,
        wgLinHasSvg: Boolean(wgLinSvg),
        wgLinNodes,
      };
    })()`);
    assert(
      vol13PersonCheck.b09LiShang >= 1 &&
        vol13PersonCheck.b09LiJi >= 1 &&
        vol13PersonCheck.b09LvXu >= 1 &&
        vol13PersonCheck.b09CaoZhu >= 1 &&
        vol13PersonCheck.b09JiTong >= 1 &&
        vol13PersonCheck.b09BanGu >= 1,
      'Vol 13 b09 missing li_shang/li_ji_quzhou/lv_xu/cao_zhu/ji_tong/ban_gu tags: ' + JSON.stringify(vol13PersonCheck)
    );
    assert(
      vol13PersonCheck.b12WuGongSurfaces.includes('吴公'),
      'Vol 13 b12 吴公 must map to wu_gong: ' + JSON.stringify(vol13PersonCheck.b12WuGongSurfaces)
    );
    assert.strictEqual(vol13PersonCheck.b12WuQi, 0, 'Vol 13 b12 吴公 must NOT mislink to wu_qi');
    assert(
      vol13PersonCheck.b13JiaShan >= 1 && vol13PersonCheck.b13YuanAng >= 1 && vol13PersonCheck.b13ShenFuren >= 1,
      'Vol 13 b13 missing jia_shan/yuan_ang/shen_furen tags'
    );
    assert.strictEqual(vol13PersonCheck.wgLinHasSvg, true, 'wu_gong Lineage Tree SVG missing');
    assert(
      vol13PersonCheck.wgLinNodes.includes('xun_kuang') &&
        vol13PersonCheck.wgLinNodes.includes('li_si') &&
        vol13PersonCheck.wgLinNodes.includes('jia_yi'),
      'wu_gong Lineage Tree missing xun_kuang/li_si/jia_yi: ' + JSON.stringify(vol13PersonCheck.wgLinNodes)
    );
    console.log(
      '[PASS] Vol 13 Person Wiki DOM disambiguation (诛诸吕/吴公隔离吴起/贾山袁盎慎夫人 + wu_gong Lineage Tree xun_kuang->li_si->wu_gong->jia_yi)'
    );

    const vol14PersonCheck = await cdp.evalExpr(`(async () => {
      const waitForGraphSvg = async (expectedView, maxMs = 800) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const svg = document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
          if (svg && (!expectedView || svg.getAttribute('data-view') === expectedView)) return svg;
          await new Promise((r) => setTimeout(r, 30));
        }
        return document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
      };
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_014.json', { initialIndex: 1, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v014_b02') break;
        await new Promise((r) => setTimeout(r, 60));
      }
      await new Promise((r) => setTimeout(r, 120));
      const b02ZhangShizhi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhang_shizhi"]').length;
      const b02YuanAng = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="yuan_ang"]').length;
      const b02BoTaihou = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="bo_taihou"]').length;

      window.TongjianReader.selectBeat(5);
      await new Promise((r) => setTimeout(r, 120));
      const b06Laoshang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="laoshang_chanyu"]').length;
      const b06Zhonghang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhonghang_yue"]').length;

      window.TongjianReader.selectBeat(6);
      await new Promise((r) => setTimeout(r, 120));
      const b07Html = (document.getElementById('tj-reader-scroll') || {}).innerHTML || '';
      const b07JiaYi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="jia_yi"]').length;
      const b07QinZhuangxiang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="qin_zhuangxiangwang"]').length;

      window.TongjianPersonDrawer.openPerson('laoshang_chanyu');
      await waitForGraphSvg(null, 800);
      const lsClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (lsClanBtn) lsClanBtn.click();
      const lsClanSvg = await waitForGraphSvg('clan', 600);
      const lsClanNodes = lsClanSvg
        ? Array.from(lsClanSvg.querySelectorAll('[data-node-id]')).map((el) => el.getAttribute('data-node-id'))
        : [];

      window.TongjianPersonDrawer.openPerson('liu_qi_jing');
      await waitForGraphSvg(null, 800);
      const lqjJourneyBtn = document.querySelector('#tj-person-view [data-upstream-person="hanjingdi"]');
      const lqjHasJourneyBtn = Boolean(lqjJourneyBtn && !lqjJourneyBtn.disabled);
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b02ZhangShizhi,
        b02YuanAng,
        b02BoTaihou,
        b06Laoshang,
        b06Zhonghang,
        b07PlainXingyiren: b07Html.includes('性异人'),
        b07JiaYi,
        b07QinZhuangxiang,
        lsClanHasSvg: Boolean(lsClanSvg),
        lsClanNodes,
        lqjHasJourneyBtn,
      };
    })()`);
    assert(
      vol14PersonCheck.b02ZhangShizhi >= 1 && vol14PersonCheck.b02YuanAng >= 1 && vol14PersonCheck.b02BoTaihou >= 1,
      'Vol 14 b02 missing zhang_shizhi/yuan_ang/bo_taihou tags'
    );
    assert(
      vol14PersonCheck.b06Laoshang >= 1 && vol14PersonCheck.b06Zhonghang >= 1,
      'Vol 14 b06 missing laoshang_chanyu/zhonghang_yue tags'
    );
    assert(vol14PersonCheck.b07JiaYi >= 1, 'Vol 14 b07 missing jia_yi tag');
    assert.strictEqual(vol14PersonCheck.b07PlainXingyiren, true, 'Vol 14 b07 性异人 must stay plain text');
    assert.strictEqual(vol14PersonCheck.b07QinZhuangxiang, 0, 'Vol 14 b07 性异人 must NOT mislink to qin_zhuangxiangwang');
    assert.strictEqual(vol14PersonCheck.lsClanHasSvg, true, 'laoshang_chanyu Clan Tree SVG missing');
    assert(
      vol14PersonCheck.lsClanNodes.includes('modu_chanyu') && vol14PersonCheck.lsClanNodes.includes('touman_chanyu'),
      'laoshang_chanyu Clan Tree missing modu_chanyu/touman_chanyu: ' + JSON.stringify(vol14PersonCheck.lsClanNodes)
    );
    assert.strictEqual(
      vol14PersonCheck.lqjHasJourneyBtn,
      true,
      'liu_qi_jing missing upstream journey CTA (data-upstream-person="hanjingdi")'
    );
    console.log(
      '[PASS] Vol 14 Person Wiki DOM disambiguation (张释之/老上单于中行说/贾谊《治安策》性异人隔离 + laoshang_chanyu Clan Tree & liu_qi_jing hanjingdi journey CTA)'
    );

    const vol15PersonCheck = await cdp.evalExpr(`(async () => {
      const waitForGraphSvg = async (expectedView, maxMs = 800) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const svg = document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
          if (svg && (!expectedView || svg.getAttribute('data-view') === expectedView)) return svg;
          await new Promise((r) => setTimeout(r, 30));
        }
        return document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
      };
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_015.json', { initialIndex: 3, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v015_b04') break;
        await new Promise((r) => setTimeout(r, 60));
      }
      await new Promise((r) => setTimeout(r, 120));
      const b04Tiying = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="chunyu_tiying"]').length;
      const b04ChunyuYi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="chunyu_yi"]').length;
      const b04ZhangCang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhang_cang"]').length;

      window.TongjianReader.selectBeat(9);
      await new Promise((r) => setTimeout(r, 120));
      const b10Laoshang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="laoshang_chanyu"]').length;
      const b10Junchen = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="junchen_chanyu"]').length;

      window.TongjianReader.selectBeat(12);
      await new Promise((r) => setTimeout(r, 120));
      const b13ZhouYafu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhou_yafu"]').length;

      window.TongjianPersonDrawer.openPerson('laoshang_chanyu');
      await waitForGraphSvg(null, 800);
      const lsClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (lsClanBtn) lsClanBtn.click();
      const lsClanSvg = await waitForGraphSvg('clan', 600);
      const lsClanNodes = lsClanSvg
        ? Array.from(lsClanSvg.querySelectorAll('.tj-pg-node[data-node-id]')).map((el) => ({
            id: el.getAttribute('data-node-id'),
            isCenter: el.classList.contains('is-center'),
            isClickable: el.classList.contains('is-clickable') && el.getAttribute('data-clickable') === 'true',
          }))
        : [];
      const lsClanExternalCount = lsClanSvg ? lsClanSvg.querySelectorAll('.tj-pg-node.is-external').length : -1;
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b04Tiying,
        b04ChunyuYi,
        b04ZhangCang,
        b10Laoshang,
        b10Junchen,
        b13ZhouYafu,
        lsClanHasSvg: Boolean(lsClanSvg),
        lsClanNodes,
        lsClanExternalCount,
      };
    })()`);
    assert(
      vol15PersonCheck.b04Tiying >= 1 && vol15PersonCheck.b04ChunyuYi >= 1 && vol15PersonCheck.b04ZhangCang >= 1,
      'Vol 15 b04 missing chunyu_tiying/chunyu_yi/zhang_cang tags: ' + JSON.stringify(vol15PersonCheck)
    );
    assert(
      vol15PersonCheck.b10Laoshang >= 1 && vol15PersonCheck.b10Junchen >= 1,
      'Vol 15 b10 missing laoshang_chanyu/junchen_chanyu tags: ' + JSON.stringify(vol15PersonCheck)
    );
    assert(vol15PersonCheck.b13ZhouYafu >= 1, 'Vol 15 b13 missing zhou_yafu tag');
    assert.strictEqual(vol15PersonCheck.lsClanHasSvg, true, 'Vol 15 laoshang_chanyu Clan Tree SVG missing');
    assert.strictEqual(vol15PersonCheck.lsClanExternalCount, 0, 'Vol 15 laoshang_chanyu Clan Tree must have 0 dashed external nodes');
    assert(
      vol15PersonCheck.lsClanNodes.some((n) => n.id === 'touman_chanyu' && n.isClickable) &&
        vol15PersonCheck.lsClanNodes.some((n) => n.id === 'modu_chanyu' && n.isClickable) &&
        vol15PersonCheck.lsClanNodes.some((n) => n.id === 'laoshang_chanyu' && n.isCenter) &&
        vol15PersonCheck.lsClanNodes.some((n) => n.id === 'junchen_chanyu' && n.isClickable),
      'Vol 15 laoshang_chanyu Clan Tree missing 4 solid generations (touman/modu/laoshang/junchen): ' +
        JSON.stringify(vol15PersonCheck.lsClanNodes)
    );
    console.log(
      '[PASS] Vol 15 Person Wiki DOM disambiguation (缇萦救父/军臣单于嗣立/周亚夫细柳营 + laoshang_chanyu 4-gen solid Clan Tree)'
    );

    const vol16PersonCheck = await cdp.evalExpr(`(async () => {
      const waitForGraphSvg = async (expectedView, maxMs = 800) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const svg = document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
          if (svg && (!expectedView || svg.getAttribute('data-view') === expectedView)) return svg;
          await new Promise((r) => setTimeout(r, 30));
        }
        return document.querySelector('#tj-person-graph-slot svg.tj-pg-svg');
      };
      const readTags = (sel) => Array.from(document.querySelectorAll(sel));

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_016.json', { initialIndex: 1, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v016_b02') break;
        await new Promise((r) => setTimeout(r, 60));
      }
      await new Promise((r) => setTimeout(r, 120));
      const b02ZhouYafu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhou_yafu"]').length;
      const b02ChaoCuo = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="chao_cuo"]').length;
      const b02YuanAng = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="yuan_ang"]').length;
      const b02DengGong = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="deng_gong"]').length;

      window.TongjianReader.selectBeat(3);
      await new Promise((r) => setTimeout(r, 120));
      const b04LiuPi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="liu_pi"]').length;
      const b04LuZhongdafu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="lu_zhongdafu"]').length;
      const b04WeiWan = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="wei_wan"]').length;

      window.TongjianReader.selectBeat(13);
      await new Promise((r) => setTimeout(r, 120));
      const b14LiGuang = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="li_guang"]').length;
      const b14ZhiDu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="zhi_du"]').length;
      const b14NingCheng = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ning_cheng"]').length;

      window.TongjianReader.selectBeat(16);
      await new Promise((r) => setTimeout(r, 120));
      const b17LiuChe = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="liu_che_wu"]').length;
      const b17TianFen = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="tian_fen"]').length;
      const b17BanGu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="ban_gu"]').length;
      const b17BaiQi = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="bai_qi"]').length;
      const b17LiMu = readTags('#tj-reader-scroll .tj-classical-body .tj-person-tag[data-person-id="li_mu"]').length;

      window.TongjianPersonDrawer.openPerson('liu_che_wu');
      await waitForGraphSvg(null, 800);
      const lcwJourneyBtn = document.querySelector('#tj-person-view [data-upstream-person="hanwudi"]');
      const lcwHasJourneyBtn = Boolean(lcwJourneyBtn && !lcwJourneyBtn.disabled);
      const lcwClanBtn = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (lcwClanBtn) lcwClanBtn.click();
      const lcwClanSvg = await waitForGraphSvg('clan', 600);
      const lcwClanNodes = lcwClanSvg
        ? Array.from(lcwClanSvg.querySelectorAll('[data-node-id]')).map((el) => el.getAttribute('data-node-id'))
        : [];
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      return {
        b02ZhouYafu,
        b02ChaoCuo,
        b02YuanAng,
        b02DengGong,
        b04LiuPi,
        b04LuZhongdafu,
        b04WeiWan,
        b14LiGuang,
        b14ZhiDu,
        b14NingCheng,
        b17LiuChe,
        b17TianFen,
        b17BanGu,
        b17BaiQi,
        b17LiMu,
        lcwHasJourneyBtn,
        lcwClanHasSvg: Boolean(lcwClanSvg),
        lcwClanNodes,
      };
    })()`);
    assert(
      vol16PersonCheck.b02ZhouYafu >= 1 &&
        vol16PersonCheck.b02ChaoCuo >= 1 &&
        vol16PersonCheck.b02YuanAng >= 1 &&
        vol16PersonCheck.b02DengGong >= 1,
      'Vol 16 b02 missing zhou_yafu/chao_cuo/yuan_ang/deng_gong tags: ' + JSON.stringify(vol16PersonCheck)
    );
    assert(
      vol16PersonCheck.b04LiuPi >= 1 && vol16PersonCheck.b04LuZhongdafu >= 1 && vol16PersonCheck.b04WeiWan >= 1,
      'Vol 16 b04 missing liu_pi/lu_zhongdafu/wei_wan tags: ' + JSON.stringify(vol16PersonCheck)
    );
    assert(
      vol16PersonCheck.b14LiGuang >= 1 && vol16PersonCheck.b14ZhiDu >= 1 && vol16PersonCheck.b14NingCheng >= 1,
      'Vol 16 b14 missing li_guang/zhi_du/ning_cheng tags: ' + JSON.stringify(vol16PersonCheck)
    );
    assert(
      vol16PersonCheck.b17LiuChe >= 1 && vol16PersonCheck.b17TianFen >= 1 && vol16PersonCheck.b17BanGu >= 1,
      'Vol 16 b17 missing liu_che_wu/tian_fen/ban_gu tags: ' + JSON.stringify(vol16PersonCheck)
    );
    assert.strictEqual(vol16PersonCheck.b17BaiQi, 0, 'Vol 16 b17 武安侯 must NOT mislink to bai_qi');
    assert.strictEqual(vol16PersonCheck.b17LiMu, 0, 'Vol 16 b17 武安侯 must NOT mislink to li_mu');
    assert.strictEqual(
      vol16PersonCheck.lcwHasJourneyBtn,
      true,
      'liu_che_wu missing eager upstream journey CTA (data-upstream-person="hanwudi")'
    );
    assert.strictEqual(vol16PersonCheck.lcwClanHasSvg, true, 'liu_che_wu Clan Tree SVG missing');
    assert(
      vol16PersonCheck.lcwClanNodes.includes('liu_qi_jing') && vol16PersonCheck.lcwClanNodes.includes('liu_heng_wen'),
      'liu_che_wu Clan Tree missing liu_qi_jing/liu_heng_wen: ' + JSON.stringify(vol16PersonCheck.lcwClanNodes)
    );
    console.log(
      '[PASS] Vol 16 Person Wiki DOM disambiguation (东市斩错/平定七国/李广退胡/汉武即位武安侯隔离 + liu_che_wu hanwudi journey CTA & Han Imperial Clan Tree)'
    );

    const polityContainCheck = await cdp.evalExpr(`(async () => {
      const waitForCameraIdle = async (maxWaitMs = 1100) => {
        const app = window.atlasApp;
        const start = performance.now();
        while (performance.now() - start < maxWaitMs) {
          const busy = Boolean(app && (app.flyRaf || app._camRaf !== null || app._cameraSettleTimer));
          if (!busy) break;
          await new Promise((r) => setTimeout(r, 40));
        }
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      };

      const waitForChuSnap = async (expectedChuTitle, maxMs = 2500) => {
        const start = performance.now();
        while (performance.now() - start < maxMs) {
          const snap = window.atlasApp && window.atlasApp.lastRenderedSnap;
          const pols = snap && Array.isArray(snap.polities) ? snap.polities : [];
          const hasChu = pols.some((p) => p && p.title === expectedChuTitle);
          const hasQin = pols.some((p) => p && p.title === '秦');
          const cap = Array.from(document.querySelectorAll('#grp-polity-labels .polity-caption')).find(
            (el) => el.dataset && el.dataset.polityTitle === expectedChuTitle
          );
          if (hasChu && hasQin && cap) return cap;
          await new Promise((r) => setTimeout(r, 60));
        }
        return null;
      };

      const sampleCaption = (expectedChuTitle, viewTag) => {
        const app = window.atlasApp;
        const cap = Array.from(document.querySelectorAll('#grp-polity-labels .polity-caption')).find(
          (el) => el.dataset && el.dataset.polityTitle === expectedChuTitle
        );
        if (!cap) return { viewTag, found: false };
        const pols = (app && app.lastRenderedSnap && app.lastRenderedSnap.polities) || [];
        const qinPol = pols.find((p) => p && p.title === '秦');
        const chuShape = cap._polShape;
        const x = parseFloat(cap.getAttribute('data-x'));
        const y = parseFloat(cap.getAttribute('data-y'));
        const baseX = parseFloat(cap.getAttribute('data-base-x'));
        const baseY = parseFloat(cap.getAttribute('data-base-y'));
        const tf = cap.getAttribute('transform') || '';
        const sm = tf.match(/scale\\(\\s*([0-9.+-eE]+)\\s*\\)/);
        const s = sm ? parseFloat(sm[1]) : 1;
        const bbox = cap.getBBox();
        const halfW = bbox.width * 0.5 * s;
        const halfH = bbox.height * 0.5 * s;
        const minX = x + bbox.x * s;
        const maxX = x + (bbox.x + bbox.width) * s;
        const midX = (minX + maxX) * 0.5;
        const minY = y + bbox.y * s;
        const maxY = y + (bbox.y + bbox.height) * s;
        const midY = (minY + maxY) * 0.5;

        const pointInShape = window.TongjianOverlay.pointInGeoShape;
        let qinHits = 0;
        let chuMisses = 0;
        const xs = [x - halfW, x, x + halfW, minX, midX, maxX];
        const ys = [y - halfH, y, y + halfH, minY, midY, maxY];
        for (const px of xs) {
          for (const py of ys) {
            const [lng, lat] = app.projector.toGeo(px, py);
            if (qinPol && pointInShape(lng, lat, qinPol.shape)) qinHits++;
            if (chuShape && !pointInShape(lng, lat, chuShape)) chuMisses++;
          }
        }
        return {
          viewTag,
          found: true,
          wrapped: cap.getAttribute('data-tj-wrapped'),
          contained: cap.getAttribute('data-tj-contained'),
          textContent: cap.textContent,
          tspanCount: cap.querySelectorAll('tspan').length,
          baseX: Number(baseX.toFixed(1)),
          baseY: Number(baseY.toFixed(1)),
          x: Number(x.toFixed(1)),
          y: Number(y.toFixed(1)),
          s: Number(s.toFixed(3)),
          halfW: Number(halfW.toFixed(2)),
          halfH: Number(halfH.toFixed(2)),
          qinHits,
          chuMisses,
        };
      };

      const cases = [
        {
          volUrl: 'data/tongjian/vol_008.json',
          beatIdx: 1,
          beatId: 'tj_v008_b02',
          polityTitle: '楚（张楚 · 怀王）',
          expectedText: '楚(张楚·怀王)',
        },
        {
          volUrl: 'data/tongjian/vol_009.json',
          beatIdx: 0,
          beatId: 'tj_v009_b01',
          polityTitle: '楚（怀王 · 项羽）',
          expectedText: '楚(怀王·项羽)',
        },
      ];

      const results = [];
      for (const c of cases) {
        await window.TongjianReader.loadVolumeByUrl(c.volUrl, { initialIndex: c.beatIdx, syncMap: true });
        for (let i = 0; i < 60; i++) {
          const st = window.TongjianReader.getState();
          if (st.currentBeat && st.currentBeat.id === c.beatId) break;
          await new Promise((r) => setTimeout(r, 60));
        }
        await waitForChuSnap(c.polityTitle);
        await waitForCameraIdle();
        const beatView = sampleCaption(c.polityTitle, 'beat');

        window.atlasApp.resetCamera();
        await waitForCameraIdle();
        const overviewDefault = sampleCaption(c.polityTitle, 'overview-default');

        window.atlasApp.camera = { x: 0, y: 0, w: 1000, h: 700, zoom: 1 };
        window.atlasApp._applyCamera(true);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const overviewFull = sampleCaption(c.polityTitle, 'overview-full');

        results.push({ beatId: c.beatId, expectedText: c.expectedText, views: [beatView, overviewDefault, overviewFull] });
      }
      window.atlasApp.resetCamera();
      await waitForCameraIdle();
      return results;
    })()`);
    for (const item of polityContainCheck) {
      for (const v of item.views) {
        const tag = `${item.beatId} [${v.viewTag}]`;
        assert.strictEqual(v.found, true, `${tag}: missing Chu .polity-caption`);
        assert.strictEqual(v.wrapped, '1', `${tag}: Chu caption missing data-tj-wrapped="1"`);
        assert.strictEqual(v.tspanCount, 2, `${tag}: Chu caption must render 2 <tspan> lines`);
        assert.strictEqual(v.textContent, item.expectedText, `${tag}: textContent drifted (${v.textContent})`);
        assert.strictEqual(
          v.qinHits,
          0,
          `${tag}: Chu caption intruded into Qin polygon (${JSON.stringify(v)})`
        );
        assert.strictEqual(
          v.chuMisses,
          0,
          `${tag}: Chu caption overflowed outside Chu polygon (${JSON.stringify(v)})`
        );
      }
    }
    const containSummary = polityContainCheck
      .map((item) => {
        const ov = item.views.find((v) => v.viewTag === 'overview-default');
        const full = item.views.find((v) => v.viewTag === 'overview-full');
        return `${item.beatId} (${ov.x},${ov.y}@s=${ov.s} / ${full.x},${full.y}@s=${full.s}, qinHits=0)`;
      })
      .join('; ');
    console.log(`[PASS] Domestic polity caption border containment (${containSummary})`);

    const p0LiveRegCheck = await cdp.evalExpr(`(async () => {
      window.TongjianPersonDrawer.openPerson('zhao_ji');
      await new Promise((r) => setTimeout(r, 100));
      const clanBtn1 = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (clanBtn1) clanBtn1.click();
      await new Promise((r) => setTimeout(r, 100));
      const zhaoJiBadLink = document.querySelectorAll('#tj-person-graph-slot [data-node-id="zhao_zhang_anyang"]').length;

      window.TongjianPersonDrawer.openPerson('zhao_jianzi');
      await new Promise((r) => setTimeout(r, 100));
      const clanBtn2 = document.querySelector('#tj-person-graph-slot [data-pg-mode="clan"]');
      if (clanBtn2) clanBtn2.click();
      await new Promise((r) => setTimeout(r, 100));
      const zhaoJianziBadLink = document.querySelectorAll('#tj-person-graph-slot [data-node-id="gongzi_cheng_zhao"]').length;
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });

      window.TongjianFactionDrawer.openFaction('qin');
      await new Promise((r) => setTimeout(r, 120));
      const modeInFaction = window.TongjianFactionDrawer.getState().viewMode;
      window.TongjianPersonDrawer.openPerson('shang_yang');
      await new Promise((r) => setTimeout(r, 100));
      const modeAfterPersonOpen = window.TongjianFactionDrawer.getState().viewMode;
      const personOpenBeforeEsc = window.TongjianPersonDrawer.getState().open;

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 80));
      const personOpenAfterEsc = window.TongjianPersonDrawer.getState().open;
      const modeAfterEsc = window.TongjianFactionDrawer.getState().viewMode;

      const facTab = document.getElementById('tj-tab-faction');
      if (facTab) facTab.click();
      await new Promise((r) => setTimeout(r, 100));
      const modeAfterReclick = window.TongjianFactionDrawer.getState().viewMode;
      window.TongjianFactionDrawer.setMode('reader', { restoreScroll: false });

      return {
        zhaoJiBadLink,
        zhaoJianziBadLink,
        modeInFaction,
        modeAfterPersonOpen,
        personOpenBeforeEsc,
        personOpenAfterEsc,
        modeAfterEsc,
        modeAfterReclick,
      };
    })()`);
    assert.strictEqual(p0LiveRegCheck.zhaoJiBadLink, 0, 'zhao_ji Clan Tree mislinked zhao_zhang_anyang in DOM');
    assert.strictEqual(p0LiveRegCheck.zhaoJianziBadLink, 0, 'zhao_jianzi Clan Tree mislinked gongzi_cheng_zhao in DOM');
    assert.strictEqual(p0LiveRegCheck.modeInFaction, 'faction', 'Faction drawer did not enter faction mode');
    assert.strictEqual(p0LiveRegCheck.modeAfterPersonOpen, 'reader', 'Opening person left faction_drawer stuck in faction mode');
    assert.strictEqual(p0LiveRegCheck.personOpenBeforeEsc, true, 'Person drawer did not open from faction mode');
    assert.strictEqual(p0LiveRegCheck.personOpenAfterEsc, false, 'Escape key did not close Person drawer');
    assert.strictEqual(p0LiveRegCheck.modeAfterEsc, 'reader', 'Faction drawer viewMode drifted after Escape');
    assert.strictEqual(p0LiveRegCheck.modeAfterReclick, 'faction', 'Clicking #tj-tab-faction became a dead no-op after person handoff');
    console.log('[PASS] P0 live regressions (Clan Tree isolation, Faction->Person->Escape->Faction handoff)');

    // 3b. Base-territory boolean-union <mask> & single-pass group compositing (no double-multiply overlaps)
    const compCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_006.json', { initialIndex: 0, syncMap: true });
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.currentBeat && st.currentBeat.id === 'tj_v006_b01') break;
        await new Promise((r) => setTimeout(r, 80));
      }
      await new Promise((r) => setTimeout(r, 650));

      const inspect = () => {
        const baseGrp = document.getElementById('tongjian-base-territory');
        const grpStyle = baseGrp ? getComputedStyle(baseGrp) : null;
        const ghostEl = document.getElementById('grp-ghost-diff');
        const ghostDisplay = ghostEl ? getComputedStyle(ghostEl).display : 'none';
        const paths = baseGrp ? Array.from(baseGrp.querySelectorAll('path')) : [];
        const stages = paths.map((p) =>
          p.classList.contains('tj-base-prespoiler') ? 0 : p.classList.contains('tj-base-settled') ? 1 : 2
        );
        let stageMonotonic = true;
        for (let i = 1; i < stages.length; i++) {
          if (stages[i] < stages[i - 1]) stageMonotonic = false;
        }
        const badChildStyle = paths.some((p) => {
          const cs = getComputedStyle(p);
          return cs.fillOpacity !== '1' || cs.mixBlendMode !== 'normal' || cs.stroke !== 'none';
        });
        const holes = document.querySelectorAll('#tj-polity-cutout-holes path').length;
        const pols = Array.from(document.querySelectorAll('#grp-polities .polity-shape'));
        const maskedPols = pols.filter((p) => p.getAttribute('mask') === 'url(#tj-polity-cutout-mask)').length;
        const clippedPols = pols.filter((p) => p.hasAttribute('clip-path')).length;

        const norm = window.TongjianFactionDrawer && window.TongjianFactionDrawer.normalizeFactionId;
        const upByTitle = {};
        const upByFid = {};
        for (const p of pols) {
          if (p.classList.contains('neighbor')) continue;
          const t = (p.getAttribute('data-polity-title') || '').trim();
          const fill = (p.getAttribute('fill') || '').toLowerCase();
          if (!t || !fill) continue;
          const info = { title: t, fill, fillOp: parseFloat(getComputedStyle(p).fillOpacity) };
          upByTitle[t] = info;
          const fid = norm ? norm(t) : '';
          if (fid) upByFid[fid] = info;
        }
        const grpOpacity = grpStyle ? parseFloat(grpStyle.opacity) : null;
        const hasBaseMask = Boolean(baseGrp && baseGrp.getAttribute('mask') === 'url(#tj-base-focus-mask)');
        const maskShapes = hasBaseMask
          ? Array.from(document.querySelectorAll('#tj-base-focus-shapes path')).map((m) => m.getAttribute('fill'))
          : [];
        const hexLuma = (hex) => (hex && hex[0] === '#' && hex.length === 7 ? parseInt(hex.slice(1, 3), 16) / 255 : 1);
        const parityErrors = [];
        for (let i = 0; i < paths.length; i++) {
          const bp = paths[i];
          const owner = (
            bp.getAttribute('data-faction') ||
            (bp.classList.contains('is-phase-before') ? bp.getAttribute('data-from') : bp.getAttribute('data-to')) ||
            bp.getAttribute('data-to') ||
            ''
          ).trim();
          const fid = norm ? norm(owner) : '';
          const upInfo = upByTitle[owner] || (fid && upByFid[fid]) || null;
          if (!upInfo) continue;
          const bFill = (bp.getAttribute('fill') || '').toLowerCase();
          const shade = hasBaseMask && maskShapes[i] ? maskShapes[i] : '#ffffff';
          const effOp = grpOpacity !== null ? grpOpacity * hexLuma(shade) : null;
          if (bFill !== upInfo.fill) {
            parityErrors.push('fill ' + owner + ': ' + bFill + ' != ' + upInfo.fill);
          }
          if (effOp !== null && Math.abs(effOp - upInfo.fillOp) > 0.008) {
            parityErrors.push('op ' + owner + ': ' + effOp.toFixed(4) + ' != ' + upInfo.fillOp);
          }
        }
        return {
          ghostDisplay,
          grpOpacity,
          grpBlend: grpStyle ? grpStyle.mixBlendMode : null,
          pathCount: paths.length,
          stageMonotonic,
          badChildStyle,
          holes,
          polTotal: pols.length,
          maskedPols,
          clippedPols,
          parityErrors,
        };
      };

      const b01 = inspect();
      const svgEl = document.getElementById('atlas-svg');
      const hadTerrain = Boolean(svgEl && svgEl.classList.contains('terrain-active'));
      let plainMode = null;
      if (svgEl && hadTerrain) {
        svgEl.classList.remove('terrain-active');
        void document.body.offsetHeight;
        for (let w = 0; w < 10; w++) {
          await new Promise((r) => setTimeout(r, 45));
          const riv = document.querySelector('#grp-polities .polity-shape.rival');
          if (!riv || Math.abs(parseFloat(getComputedStyle(riv).fillOpacity) - 0.35) < 0.005) break;
        }
        plainMode = inspect();
        svgEl.classList.add('terrain-active');
        void document.body.offsetHeight;
        for (let w = 0; w < 10; w++) {
          await new Promise((r) => setTimeout(r, 45));
          const riv = document.querySelector('#grp-polities .polity-shape.rival');
          if (!riv || Math.abs(parseFloat(getComputedStyle(riv).fillOpacity) - 0.30) < 0.005) break;
        }
      }
      window.TongjianOverlay.setFlipPhase('before');
      await new Promise((r) => setTimeout(r, 60));
      const activeBeforeFill = (document.querySelector('#tongjian-base-territory .tj-base-active') || {}).getAttribute
        ? document.querySelector('#tongjian-base-territory .tj-base-active').getAttribute('fill')
        : null;
      window.TongjianOverlay.setFlipPhase('after');
      await new Promise((r) => setTimeout(r, 60));
      const activeAfterFill = (document.querySelector('#tongjian-base-territory .tj-base-active') || {}).getAttribute
        ? document.querySelector('#tongjian-base-territory .tj-base-active').getAttribute('fill')
        : null;

      window.TongjianReader.selectBeat(14);
      await new Promise((r) => setTimeout(r, 650));
      const b15 = inspect();
      return { b01, b15, plainMode, activeBeforeFill, activeAfterFill };
    })()`);
    for (const [tag, res] of [
      ['Vol 6 -255', compCheck.b01],
      ['Vol 6 -241', compCheck.b15],
    ]) {
      assert.strictEqual(res.ghostDisplay, 'none', `${tag}: #grp-ghost-diff must stay hidden in Tongjian mode`);
      assert(Math.abs(res.grpOpacity - 0.32) < 0.01, `${tag}: expected group opacity 0.32, got ${res.grpOpacity}`);
      assert.strictEqual(res.grpBlend, 'multiply', `${tag}: expected group mix-blend-mode multiply, got ${res.grpBlend}`);
      assert.strictEqual(res.badChildStyle, false, `${tag}: child .polity-shape must render opaque/normal/no-stroke`);
      assert.strictEqual(res.stageMonotonic, true, `${tag}: base territory paint order must be prespoiler -> settled -> active`);
      assert(res.holes >= 9, `${tag}: expected >= 9 boolean-union mask holes, got ${res.holes}`);
      assert(res.polTotal > 0 && res.maskedPols === res.polTotal, `${tag}: all upstream polities must bind #tj-polity-cutout-mask`);
      assert.strictEqual(res.clippedPols, 0, `${tag}: legacy even-odd clip-path must not be attached`);
      assert.strictEqual(
        res.parityErrors.length,
        0,
        `${tag}: base-to-upstream tint/opacity parity errors: ${JSON.stringify(res.parityErrors)}`
      );
    }
    if (compCheck.plainMode) {
      assert(
        Math.abs(compCheck.plainMode.grpOpacity - 0.38) < 0.01,
        `Plain non-terrain mode expected grpOpacity 0.38, got ${compCheck.plainMode.grpOpacity}`
      );
      assert.strictEqual(
        compCheck.plainMode.parityErrors.length,
        0,
        `Plain non-terrain mode parity errors: ${JSON.stringify(compCheck.plainMode.parityErrors)}`
      );
    }
    assert(
      compCheck.activeBeforeFill && compCheck.activeAfterFill && compCheck.activeBeforeFill !== compCheck.activeAfterFill,
      `setFlipPhase before/after must switch active polygon fill (${compCheck.activeBeforeFill} -> ${compCheck.activeAfterFill})`
    );
    console.log('[PASS] Base-territory boolean-union <mask>, zero ghost-diff, & exact main/rival opacity parity');

    // 3c. Polity-focus opacity, cross-snapshot beat switching, cross-faction focus mask, and live-era tint parity
    const focusCheck = await cdp.evalExpr(`(async () => {
      const readFocusSnapshot = async () => {
        void document.body.offsetHeight;
        for (let w = 0; w < 14; w++) {
          await new Promise((r) => setTimeout(r, 60));
          const upFoc = document.querySelector('#grp-polities .polity-shape.is-focused');
          if (!upFoc || Math.abs(parseFloat(getComputedStyle(upFoc).fillOpacity) - 0.56) < 0.005) break;
        }
        const grp = document.getElementById('tongjian-base-territory');
        const grpPol = document.getElementById('grp-polities');
        const grpLab = document.getElementById('grp-polity-labels');
        const grpCs = grp ? getComputedStyle(grp) : null;
        const maskShapes = Array.from(document.querySelectorAll('#tj-base-focus-shapes path')).map((p) => p.getAttribute('fill'));
        const upFocused = Array.from(document.querySelectorAll('#grp-polities .polity-shape.is-focused')).map((p) => ({
          title: p.getAttribute('data-polity-title'),
          fill: p.getAttribute('fill'),
          fillOpacity: parseFloat(getComputedStyle(p).fillOpacity),
        }));
        const basePaths = grp
          ? Array.from(grp.querySelectorAll('path')).map((p, i) => ({
              id: p.getAttribute('data-settled-id') || p.getAttribute('data-prespoiler-id') || p.getAttribute('data-patch-id'),
              fill: p.getAttribute('fill'),
              focused: p.classList.contains('is-focused'),
              childOpacity: parseFloat(getComputedStyle(p).opacity),
              maskFill: maskShapes[i] || null,
            }))
          : [];
        return {
          grpPolHasFocus: Boolean(grpPol && grpPol.classList.contains('has-polity-focus')),
          grpLabHasFocus: Boolean(grpLab && grpLab.classList.contains('has-polity-focus')),
          hasFocus: grp ? grp.classList.contains('has-polity-focus') : false,
          grpOpacity: grpCs ? parseFloat(grpCs.opacity) : null,
          grpMask: grp ? grp.getAttribute('mask') : null,
          maskCount: maskShapes.length,
          maskShapes,
          upFocused,
          basePaths,
        };
      };

      const inspectFocus = async (volUrl, idx, factionId) => {
        await window.TongjianReader.loadVolumeByUrl(volUrl, { initialIndex: idx, syncMap: true });
        await new Promise((r) => setTimeout(r, 750));
        window.TongjianFactionDrawer.openFaction(factionId);
        return readFocusSnapshot();
      };

      const v6Qin = await inspectFocus('data/tongjian/vol_006.json', 25, 'qin');
      window.TongjianReader.selectBeat(27);
      await new Promise((r) => setTimeout(r, 750));
      const v6SwitchedB28 = await readFocusSnapshot();
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_007.json', { initialIndex: 3, syncMap: true });
      await new Promise((r) => setTimeout(r, 750));
      const v7SwitchedB04 = await readFocusSnapshot();

      const v7Zhangchu = await inspectFocus('data/tongjian/vol_007.json', 17, 'chu_zhangchu');
      const v4Yan = await inspectFocus('data/tongjian/vol_004.json', 18, 'yan');
      window.TongjianFactionDrawer.closeFaction();
      await new Promise((r) => setTimeout(r, 150));
      const closed = await readFocusSnapshot();

      document.getElementById('tj-tab-faction').click();
      await new Promise((r) => setTimeout(r, 200));
      const reopenedViaTab = await readFocusSnapshot();
      window.TongjianFactionDrawer.closeFaction();
      await new Promise((r) => setTimeout(r, 120));

      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_007.json', { initialIndex: 17, syncMap: true });
      await new Promise((r) => setTimeout(r, 750));
      window.TongjianOverlay.setFlipPhase('before');
      await new Promise((r) => setTimeout(r, 60));
      const b18BeforePatch = document.querySelector('#tongjian-base-territory [data-patch-id="patch_zhangchu_chen_209"]');
      const b18UpQin = document.querySelector('#grp-polities .polity-shape[data-polity-title="秦"]');
      const b18BeforeMask = document.getElementById('tongjian-base-territory').getAttribute('mask');
      const b18Before = {
        patchFill: b18BeforePatch ? b18BeforePatch.getAttribute('fill') : null,
        upQinFill: b18UpQin ? b18UpQin.getAttribute('fill') : null,
        baseMask: b18BeforeMask,
      };
      window.TongjianOverlay.setFlipPhase('after');
      await new Promise((r) => setTimeout(r, 60));
      const b18AfterPatch = document.querySelector('#tongjian-base-territory [data-patch-id="patch_zhangchu_chen_209"]');
      const b18After = {
        patchFill: b18AfterPatch ? b18AfterPatch.getAttribute('fill') : null,
        maskShade: (document.querySelector('#tj-base-focus-shapes path') || {}).getAttribute
          ? document.querySelector('#tj-base-focus-shapes path').getAttribute('fill')
          : null,
      };

      return { v6Qin, v6SwitchedB28, v7SwitchedB04, v7Zhangchu, v4Yan, closed, reopenedViaTab, b18Before, b18After };
    })()`);
    for (const [tag, res] of [
      ['Vol 6 -230 qin focus', focusCheck.v6Qin],
      ['Vol 6 -228 qin focus after beat switch', focusCheck.v6SwitchedB28],
      ['Vol 7 -224 qin focus after cross-volume switch', focusCheck.v7SwitchedB04],
      ['Vol 7 -209 chu_zhangchu focus', focusCheck.v7Zhangchu],
      ['Vol 4 -279 yan focus', focusCheck.v4Yan],
      ['Vol 4 -279 yan focus reopened via tab', focusCheck.reopenedViaTab],
    ]) {
      assert.strictEqual(res.grpPolHasFocus, true, `${tag}: #grp-polities lost has-polity-focus`);
      assert.strictEqual(res.grpLabHasFocus, true, `${tag}: #grp-polity-labels lost has-polity-focus`);
      assert.strictEqual(res.hasFocus, true, `${tag}: missing has-polity-focus`);
      assert(Math.abs(res.grpOpacity - 0.56) < 0.01, `${tag}: expected grpOpacity 0.56, got ${res.grpOpacity}`);
      assert.strictEqual(res.grpMask, 'url(#tj-base-focus-mask)', `${tag}: missing #tj-base-focus-mask`);
      assert.strictEqual(res.maskCount, res.basePaths.length, `${tag}: focus mask shape count mismatch`);
      assert(res.upFocused.length > 0 && Math.abs(res.upFocused[0].fillOpacity - 0.56) < 0.01, `${tag}: upstream focused opacity mismatch`);
      for (const bp of res.basePaths) {
        assert.strictEqual(bp.childOpacity, 1, `${tag} ${bp.id}: child opacity must remain 1`);
        assert.strictEqual(bp.maskFill, bp.focused ? '#ffffff' : '#242424', `${tag} ${bp.id}: unexpected mask fill ${bp.maskFill}`);
      }
    }
    const v6QinIds = ['settled_patch_taiyuan_jun_qin_247', 'settled_patch_dongjun_qin_242', 'settled_patch_sanchuan_jun_qin_249'];
    for (const pid of v6QinIds) {
      const hit = focusCheck.v6Qin.basePaths.find((bp) => bp.id === pid);
      assert(hit && hit.focused && hit.maskFill === '#ffffff', `Vol 6 -230 qin focus missing focused patch ${pid}`);
    }
    const zcPatch = focusCheck.v7Zhangchu.basePaths.find((bp) => bp.id === 'patch_zhangchu_chen_209');
    assert(zcPatch && zcPatch.focused && zcPatch.fill === '#2d6b3f' && focusCheck.v7Zhangchu.upFocused[0].fill === '#2d6b3f', 'Vol 7 -209 Zhangchu focus/tint mismatch');
    const v4YanIdx = focusCheck.v4Yan.basePaths.findIndex((bp) => bp.id === 'settled_patch_qi_70cities_to_yan');
    const v4QiIdx = focusCheck.v4Yan.basePaths.findIndex((bp) => bp.id === 'patch_qi_recovery_tiandan');
    assert(v4YanIdx >= 0 && v4QiIdx > v4YanIdx && focusCheck.v4Yan.basePaths[v4YanIdx].focused && !focusCheck.v4Yan.basePaths[v4QiIdx].focused, 'Vol 4 -279 cross-faction focus mask order invalid');
    assert.strictEqual(focusCheck.closed.grpPolHasFocus, false, 'closeFaction must clear #grp-polities focus');
    assert.strictEqual(focusCheck.closed.hasFocus, false, 'closeFaction must clear has-polity-focus');
    assert(Math.abs(focusCheck.closed.grpOpacity - 0.32) < 0.01, 'closeFaction must restore grpOpacity 0.32');
    assert(
      focusCheck.closed.maskShapes.every((s) => s !== '#242424'),
      `closeFaction left stale focus-dimmed mask shades: ${JSON.stringify(focusCheck.closed.maskShapes)}`
    );
    assert.strictEqual(
      focusCheck.b18Before.patchFill,
      focusCheck.b18Before.upQinFill,
      `Vol 7 -209 before-phase fill (${focusCheck.b18Before.patchFill}) drifted from live upstream Qin (${focusCheck.b18Before.upQinFill})`
    );
    assert.strictEqual(focusCheck.b18Before.baseMask, null, 'Vol 7 -209 before-phase single main polity needs no mask');
    assert.strictEqual(focusCheck.b18After.patchFill, '#2d6b3f', 'Vol 7 -209 after-phase fill must flip to Zhangchu #2d6b3f');
    assert.strictEqual(focusCheck.b18After.maskShade, '#efefef', 'Vol 7 -209 after-phase rival mask must be #efefef');
    console.log('[PASS] Polity-focus persistence across beat/volume switches, tab reopen, and -209 live-era tint parity');

    // 4. 3-hop cross-volume search (hydrating lazy beats_index) + Obsidian backlink chain + dual 田文 + Pure-Chinese UI & About modal
    const chainCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_001.json', { initialIndex: 0, syncMap: true });
      await new Promise((r) => setTimeout(r, 140));
      window.TongjianFactionDrawer.clearJumpHistory();

      const pickSearch = async (q, expectSub) => {
        const inp = document.getElementById('inp-map-search');
        inp.focus();
        inp.value = q;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        window.atlasApp._renderQuickSearchDropdown();
        const deadline = performance.now() + 2500;
        let topText = '';
        while (performance.now() < deadline) {
          const el = document.querySelector('#map-search-results li .sr-main');
          topText = el ? (el.textContent || '').trim() : '';
          if (
            window.TongjianCatalogData &&
            window.TongjianCatalogData.isBeatsIndexLoaded() &&
            topText &&
            (!expectSub || topText.includes(expectSub))
          ) {
            break;
          }
          await new Promise((r) => setTimeout(r, 40));
        }
        const firstLi = document.querySelector('#map-search-results li');
        if (!firstLi) throw new Error('No search result rendered for query: ' + q);
        firstLi.click();
        return topText;
      };

      const top1 = await pickSearch('桂陵之战', '桂陵');
      for (let i = 0; i < 40; i++) {
        if (window.TongjianReader.getState().currentYear === -353) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      const afterV2 = window.TongjianReader.getState().currentYear;

      const top2 = await pickSearch('丹阳之战', '丹阳');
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
      const twDeadline = performance.now() + 2500;
      let tianWenItems = [];
      while (performance.now() < twDeadline) {
        tianWenItems = Array.from(document.querySelectorAll('#map-search-results li .sr-main')).map((el) =>
          (el.textContent || '').trim()
        );
        if (tianWenItems.some((t) => t.includes('魏相')) && tianWenItems.some((t) => t.includes('孟尝君'))) {
          break;
        }
        await new Promise((r) => setTimeout(r, 40));
      }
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

    const pureChineseAboutCheck = await cdp.evalExpr(`(async () => {
      const hasLocaleMenu = Boolean(document.getElementById('act-locale-menu'));
      const hasLocalePopover = Boolean(document.getElementById('locale-popover'));
      const docLang = document.documentElement.lang || '';
      const urlBefore = location.href;
      const originPathBefore = location.origin + location.pathname;
      const hashBefore = location.hash;
      document.getElementById('act-more-menu').click();
      await new Promise((r) => setTimeout(r, 40));
      document.getElementById('lnk-tj-about').click();
      const openDeadline = performance.now() + 800;
      while (performance.now() < openDeadline) {
        const titleEl = document.getElementById('tj-about-title');
        if (
          window.TongjianAboutModal &&
          typeof window.TongjianAboutModal.isOpen === 'function' &&
          window.TongjianAboutModal.isOpen() &&
          titleEl &&
          (titleEl.textContent || '').trim().length > 0
        ) {
          break;
        }
        await new Promise((r) => setTimeout(r, 25));
      }
      const navigatedOnClick =
        (location.origin + location.pathname) !== originPathBefore || location.hash !== hashBefore;
      const zhTitle = (document.getElementById('tj-about-title') || {}).textContent || '';
      const modalText = (document.getElementById('tj-about-modal') || {}).textContent || '';
      return {
        hasLocaleMenu,
        hasLocalePopover,
        docLang,
        navigated: navigatedOnClick || (location.origin + location.pathname) !== originPathBefore,
        urlBefore,
        urlAfter: location.href,
        open: Boolean(
          window.TongjianAboutModal &&
            typeof window.TongjianAboutModal.isOpen === 'function' &&
            window.TongjianAboutModal.isOpen()
        ),
        zhTitle,
        modalText,
      };
    })()`);
    assert.strictEqual(pureChineseAboutCheck.hasLocaleMenu, false, '#act-locale-menu must be removed in Pure-Chinese UI');
    assert.strictEqual(pureChineseAboutCheck.hasLocalePopover, false, '#locale-popover must be removed in Pure-Chinese UI');
    assert.strictEqual(pureChineseAboutCheck.docLang, 'zh-CN', `Expected documentElement.lang === "zh-CN", got "${pureChineseAboutCheck.docLang}"`);
    assert.strictEqual(
      pureChineseAboutCheck.navigated,
      false,
      `#lnk-tj-about navigated away: before=${pureChineseAboutCheck.urlBefore} after=${pureChineseAboutCheck.urlAfter}`
    );
    assert.strictEqual(pureChineseAboutCheck.open, true, 'About modal did not open');
    assert(pureChineseAboutCheck.zhTitle.includes('关于游目通鉴'), 'About modal missing Simplified Chinese title');
    assert(
      !pureChineseAboutCheck.modalText.includes('About Youmu Tongjian') &&
        !pureChineseAboutCheck.modalText.includes('關於遊目通鑑'),
      'About modal leaked English or Traditional Chinese copy'
    );
    for (const token of ['卷一', '卷十六', String(CatalogData.STATS.personCount), 'GPL', 'CHGIS', 'MITNC-1.0', 'DeanChensj/jiangshan-map']) {
      assert(
        pureChineseAboutCheck.modalText.includes(token),
        `About modal missing expected Simplified Chinese summary/attribution token "${token}"`
      );
    }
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

    await collectDomCsp();
    await navigateFresh(cdp, `http://127.0.0.1:${httpPort}/?lang=en#beat=tj_v001_b01`);
    const langStripCheck = await cdp.evalExpr(`(() => {
      const st = window.TongjianReader.getState();
      return {
        search: location.search || '',
        hash: location.hash || '',
        docLang: document.documentElement.lang || '',
        hasLocaleMenu: Boolean(document.getElementById('act-locale-menu')),
        hasLocalePopover: Boolean(document.getElementById('locale-popover')),
        storedLocale: localStorage.getItem('jiangshan_locale') || '',
        sealText: ((document.getElementById('txt-seal') || {}).textContent || '').trim(),
        subtitleText: ((document.getElementById('txt-subtitle') || {}).textContent || '').trim(),
        beatId: st.currentBeat ? st.currentBeat.id : null,
      };
    })()`);
    assert.strictEqual(langStripCheck.search, '', `boot_guard.js did not strip ?lang=en: search="${langStripCheck.search}"`);
    assert.strictEqual(langStripCheck.hash, '#beat=tj_v001_b01', `Hash drifted after ?lang=en strip: "${langStripCheck.hash}"`);
    assert.strictEqual(langStripCheck.docLang, 'zh-CN', `Expected zh-CN after ?lang=en strip, got "${langStripCheck.docLang}"`);
    assert.strictEqual(langStripCheck.hasLocaleMenu, false, '#act-locale-menu present after ?lang=en navigation');
    assert.strictEqual(langStripCheck.hasLocalePopover, false, '#locale-popover present after ?lang=en navigation');
    assert.strictEqual(langStripCheck.storedLocale, 'zh', `Expected jiangshan_locale="zh", got "${langStripCheck.storedLocale}"`);
    assert.strictEqual(langStripCheck.sealText, '游目通鉴', `Expected Simplified Chinese seal, got "${langStripCheck.sealText}"`);
    assert(langStripCheck.subtitleText.includes('资治通鉴'), `Expected Simplified Chinese subtitle, got "${langStripCheck.subtitleText}"`);
    assert.strictEqual(langStripCheck.beatId, 'tj_v001_b01', `Expected tj_v001_b01 after ?lang=en strip, got "${langStripCheck.beatId}"`);
    assert.strictEqual(pageErrors.length, 0, 'JS errors after ?lang=en strip: ' + JSON.stringify(pageErrors));
    console.log('[PASS] Pure-Chinese UI, zero language switcher, ?lang=en strip & About modal (zh-CN + Escape close)');

    const vol1Meta = CatalogData.VOLUMES_CATALOG.find((v) => v.volume === 1);
    const vol2Meta = CatalogData.VOLUMES_CATALOG.find((v) => v.volume === 2);
    assert(vol1Meta && vol2Meta, 'VOLUMES_CATALOG must include Vol 1 and Vol 2');

    const crossVolCheck = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl(${JSON.stringify(vol1Meta.url)}, {
        initialIndex: ${vol1Meta.beatCount - 1},
        syncMap: true,
      });
      await new Promise((r) => setTimeout(r, 150));
      const nextBtn = document.getElementById('tj-beat-next');
      const prevBtn = document.getElementById('tj-beat-prev');
      const startState = window.TongjianReader.getState();
      const nextDisabledAtVol1End = Boolean(nextBtn && nextBtn.disabled);
      const nextTextAtVol1End = nextBtn ? nextBtn.textContent.trim() : '';

      nextBtn.click();
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.volumeNumber === 2 && st.currentIndex === 0 && st.currentYear === -368) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      await new Promise((r) => setTimeout(r, 80));
      const afterNext = window.TongjianReader.getState();
      const prevDisabledAtVol2Start = Boolean(prevBtn && prevBtn.disabled);
      const prevTextAtVol2Start = prevBtn ? prevBtn.textContent.trim() : '';

      prevBtn.click();
      for (let i = 0; i < 60; i++) {
        const st = window.TongjianReader.getState();
        if (st.volumeNumber === 1 && st.currentIndex === ${vol1Meta.beatCount - 1} && st.currentYear === -369) break;
        await new Promise((r) => setTimeout(r, 80));
      }
      await new Promise((r) => setTimeout(r, 80));
      const afterPrev = window.TongjianReader.getState();

      return {
        startVol: startState.volumeNumber,
        startYear: startState.currentYear,
        nextDisabledAtVol1End,
        nextTextAtVol1End,
        afterNextVol: afterNext.volumeNumber,
        afterNextIdx: afterNext.currentIndex,
        afterNextYear: afterNext.currentYear,
        prevDisabledAtVol2Start,
        prevTextAtVol2Start,
        afterPrevVol: afterPrev.volumeNumber,
        afterPrevIdx: afterPrev.currentIndex,
        afterPrevYear: afterPrev.currentYear,
        afterPrevBeatId: afterPrev.currentBeat ? afterPrev.currentBeat.id : null,
      };
    })()`);
    assert.strictEqual(crossVolCheck.startVol, 1);
    assert.strictEqual(crossVolCheck.startYear, -369);
    assert.strictEqual(crossVolCheck.nextDisabledAtVol1End, false, '#tj-beat-next must be enabled at Vol 1 last beat');
    assert(
      crossVolCheck.nextTextAtVol1End.includes('下一卷'),
      `#tj-beat-next at Vol 1 end must read 下一卷, got "${crossVolCheck.nextTextAtVol1End}"`
    );
    assert.strictEqual(crossVolCheck.afterNextVol, 2, 'Clicking 下一卷 did not advance to Vol 2');
    assert.strictEqual(crossVolCheck.afterNextIdx, 0, 'Clicking 下一卷 did not land on Vol 2 beat 0');
    assert.strictEqual(crossVolCheck.afterNextYear, -368, 'Vol 2 beat 0 year mismatch');
    assert.strictEqual(crossVolCheck.prevDisabledAtVol2Start, false, '#tj-beat-prev must be enabled at Vol 2 beat 0');
    assert(
      crossVolCheck.prevTextAtVol2Start.includes('上一卷'),
      `#tj-beat-prev at Vol 2 start must read 上一卷, got "${crossVolCheck.prevTextAtVol2Start}"`
    );
    assert.strictEqual(crossVolCheck.afterPrevVol, 1, 'Clicking 上一卷 did not step back to Vol 1');
    assert.strictEqual(crossVolCheck.afterPrevIdx, vol1Meta.beatCount - 1, 'Clicking 上一卷 did not land on Vol 1 last beat');
    assert.strictEqual(crossVolCheck.afterPrevYear, -369, 'Vol 1 last beat year mismatch');
    assert.strictEqual(crossVolCheck.afterPrevBeatId, 'tj_v001_b30');

    try {
      await cdp.send('Browser.grantPermissions', {
        origin: `http://127.0.0.1:${httpPort}`,
        permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
      });
    } catch (_) {}

    const shareMeta = await cdp.evalExpr(`(() => {
      const btn = document.getElementById('tj-btn-share-beat');
      if (!btn) return { found: false };
      btn.scrollIntoView({ block: 'center', inline: 'nearest' });
      const rect = btn.getBoundingClientRect();
      const cs = getComputedStyle(btn);
      const visible = rect.width > 0 && rect.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
      const shareUrl =
        typeof window.TongjianReader.getCurrentBeatShareUrl === 'function'
          ? window.TongjianReader.getCurrentBeatShareUrl()
          : '';
      return {
        found: true,
        visible,
        shareUrl,
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
      };
    })()`);
    assert.strictEqual(shareMeta.found, true, 'Missing #tj-btn-share-beat button');
    assert.strictEqual(shareMeta.visible, true, '#tj-btn-share-beat must be visible on desktop');
    await cdp.send('Page.bringToFront');
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: shareMeta.cx, y: shareMeta.cy, button: 'none' });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: shareMeta.cx, y: shareMeta.cy, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: shareMeta.cx, y: shareMeta.cy, button: 'left', clickCount: 1 });
    const shareCheck = await cdp.evalExpr(`(async () => {
      const btn = document.getElementById('tj-btn-share-beat');
      for (let i = 0; i < 20; i++) {
        if (btn.classList.contains('is-copied') && btn.getAttribute('data-last-share-url')) break;
        await new Promise((r) => setTimeout(r, 40));
      }
      let clipboardText = '';
      try {
        if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
          clipboardText = await navigator.clipboard.readText();
        }
      } catch (_) {}
      return {
        lastShareUrl: btn.getAttribute('data-last-share-url') || '',
        isCopied: btn.classList.contains('is-copied'),
        btnText: (btn.textContent || '').trim(),
        clipboardText,
      };
    })()`);
    assert(
      shareMeta.shareUrl.endsWith('#beat=tj_v001_b30'),
      `getCurrentBeatShareUrl() must end with #beat=tj_v001_b30, got "${shareMeta.shareUrl}"`
    );
    assert(
      shareCheck.lastShareUrl.includes('#beat=tj_v001_b30'),
      `data-last-share-url must contain #beat=tj_v001_b30, got "${shareCheck.lastShareUrl}"`
    );
    assert.strictEqual(
      shareCheck.isCopied,
      true,
      `#tj-btn-share-beat did not enter .is-copied feedback state (text="${shareCheck.btnText}")`
    );
    if (shareCheck.clipboardText) {
      assert(
        shareCheck.clipboardText.endsWith('#beat=tj_v001_b30'),
        `Clipboard content mismatch: "${shareCheck.clipboardText}"`
      );
    }

    const storagePrep = await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl(${JSON.stringify(vol2Meta.url)}, {
        initialIndex: 5,
        syncMap: true,
      });
      await new Promise((r) => setTimeout(r, 150));
      if (!window.TongjianReader.getState().translationExpanded) {
        document.getElementById('tj-translation-toggle').click();
        await new Promise((r) => setTimeout(r, 80));
      }
      const st = window.TongjianReader.getState();
      return {
        beatId: st.currentBeat ? st.currentBeat.id : null,
        translationExpanded: st.translationExpanded,
        rawStored: localStorage.getItem('tongjian_reader_state_v1') || '',
      };
    })()`);
    assert.strictEqual(storagePrep.beatId, 'tj_v002_b06', 'Failed to select Vol 2 beat index 5 (tj_v002_b06)');
    assert.strictEqual(storagePrep.translationExpanded, true, 'Failed to expand translation toggle');
    assert(
      storagePrep.rawStored.includes('tj_v002_b06'),
      `localStorage state missing tj_v002_b06: "${storagePrep.rawStored}"`
    );

    await collectDomCsp();
    await navigateFresh(cdp, `http://127.0.0.1:${httpPort}/`);
    const restoredState = await cdp.evalExpr(`(() => {
      const st = window.TongjianReader.getState();
      return {
        volumeNumber: st.volumeNumber,
        beatId: st.currentBeat ? st.currentBeat.id : null,
        translationExpanded: st.translationExpanded,
      };
    })()`);
    assert.strictEqual(restoredState.volumeNumber, 2, 'Reload did not restore Vol 2 from localStorage');
    assert.strictEqual(restoredState.beatId, 'tj_v002_b06', 'Reload did not restore tj_v002_b06 from localStorage');
    assert.strictEqual(restoredState.translationExpanded, true, 'Reload did not restore translationExpanded === true');

    const deepLinkBeatId = 'tj_v002_b22';
    const deepLinkMeta = CatalogData.BEAT_BY_ID[deepLinkBeatId];
    assert(
      deepLinkMeta && deepLinkMeta.year === -341 && deepLinkMeta.title.includes('马陵之战'),
      `Expected ${deepLinkBeatId} to be -341 马陵之战`
    );
    await collectDomCsp();
    await navigateFresh(cdp, `http://127.0.0.1:${httpPort}/#beat=${deepLinkBeatId}`);
    const deepLinkState = await cdp.evalExpr(`(() => {
      const st = window.TongjianReader.getState();
      return {
        volumeNumber: st.volumeNumber,
        beatId: st.currentBeat ? st.currentBeat.id : null,
        currentYear: st.currentYear,
        beatTitle: st.currentBeat ? st.currentBeat.title : '',
        translationExpanded: st.translationExpanded,
      };
    })()`);
    assert.strictEqual(deepLinkState.volumeNumber, 2, 'Deep-link did not boot into Vol 2');
    assert.strictEqual(deepLinkState.beatId, deepLinkBeatId, `Deep-link did not override localStorage to ${deepLinkBeatId}`);
    assert.strictEqual(deepLinkState.currentYear, -341, 'Deep-link year mismatch (expected -341)');
    assert(deepLinkState.beatTitle.includes('马陵之战'), 'Deep-link beat title mismatch: ' + deepLinkState.beatTitle);
    assert.strictEqual(
      deepLinkState.translationExpanded,
      true,
      'Deep-link boot must preserve stored translationExpanded === true'
    );
    console.log(
      '[PASS] Cross-volume stepping (Vol 1 <-> Vol 2), share link copy, localStorage restore & #beat= deep-link override'
    );

    await collectDomCsp();
    await navigateFresh(cdp, `http://127.0.0.1:${httpPort}/?year=-368`);
    const yearLinkState = await cdp.evalExpr(`(() => {
      const st = window.TongjianReader.getState();
      return {
        volumeNumber: st.volumeNumber,
        beatId: st.currentBeat ? st.currentBeat.id : null,
        currentYear: st.currentYear,
      };
    })()`);
    assert.strictEqual(yearLinkState.volumeNumber, 2, '?year=-368 did not boot into Vol 2');
    assert.strictEqual(yearLinkState.beatId, 'tj_v002_b01', '?year=-368 did not select tj_v002_b01');
    assert.strictEqual(yearLinkState.currentYear, -368, '?year=-368 was clobbered back to -403');
    console.log('[PASS] ?year=-368 deep-link boots directly into Vol 2 (-368, tj_v002_b01)');

    // ---------------- WAVE 2-A ERA-TARGETED BOOT SHARD CHECK (3-SHARD) ----------------
    const expectedQinhanCount = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'data', 'tongjian', 'persons_qinhan.json'), 'utf8')
    ).persons.length;
    const expectedXihanCount = JSON.parse(
      fs.readFileSync(path.join(REPO_ROOT, 'data', 'tongjian', 'persons_xihan.json'), 'utf8')
    ).persons.length;
    await collectDomCsp();
    await waitForLoadEvent(cdp, () => cdp.send('Page.navigate', { url: 'about:blank' }));
    captureBootReqs = [];
    let bootShardBeforeReqs = [];
    let bootShardAfterReqs = [];
    let bootShardCheck = null;
    try {
      await waitForLoadEvent(cdp, () =>
        cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/#beat=tj_v010_b01` })
      );
      for (let i = 0; i < 60; i++) {
        const ready = await cdp.evalExpr(`(() => {
          if (!window.TongjianReader || !window.TongjianPersonDrawer) return false;
          const st = window.TongjianReader.getState();
          const ps = window.TongjianPersonDrawer.getState();
          return Boolean(st && st.currentBeat && st.currentBeat.id === 'tj_v010_b01' && ps && ps.loaded && ps.loadedShardCount >= 1);
        })()`);
        if (ready) break;
        await sleep(30);
      }
      bootShardBeforeReqs = captureBootReqs.slice();
      const beforeState = await cdp.evalExpr(`(() => {
        const st = window.TongjianReader.getState();
        const ps = window.TongjianPersonDrawer.getState();
        const ids = window.TongjianPersonDrawer.getPersons().map((p) => p.id);
        return {
          volumeNumber: st.volumeNumber,
          beatId: st.currentBeat ? st.currentBeat.id : null,
          loadedShardCount: ps.loadedShardCount,
          totalShardCount: ps.totalShardCount,
          personCount: ps.personCount,
          hasLiZuoche: ids.includes('li_zuoche'),
          hasSunBinBefore: ids.includes('sun_bin'),
          hasModuBefore: ids.includes('modu_chanyu'),
        };
      })()`);

      const afterHydrate = await cdp.evalExpr(`(async () => {
        window.TongjianPersonDrawer.openPerson('sun_bin');
        const deadline = performance.now() + 2500;
        while (performance.now() < deadline) {
          const ps = window.TongjianPersonDrawer.getState();
          const hasSvg = Boolean(document.querySelector('#tj-person-graph-slot svg'));
          if (ps.loadedShardCount >= ${expectedTotalShards} && ps.personCount >= ${CatalogData.STATS.personCount} && ps.activePersonId === 'sun_bin' && hasSvg) {
            break;
          }
          await new Promise((r) => setTimeout(r, 40));
        }
        const ps = window.TongjianPersonDrawer.getState();
        const hasSvg = Boolean(document.querySelector('#tj-person-graph-slot svg'));
        window.TongjianPersonDrawer.closePerson({ restoreScroll: false });
        return {
          loadedShardCount: ps.loadedShardCount,
          personCount: ps.personCount,
          activePersonId: ps.activePersonId,
          hasSvg,
        };
      })()`);
      bootShardAfterReqs = captureBootReqs.slice();
      bootShardCheck = { beforeState, afterHydrate };
    } finally {
      captureBootReqs = null;
    }

    assert.strictEqual(bootShardCheck.beforeState.volumeNumber, 10, 'Wave 2-A #beat=tj_v010_b01 did not boot Vol 10');
    assert.strictEqual(bootShardCheck.beforeState.beatId, 'tj_v010_b01', 'Wave 2-A did not land on tj_v010_b01');
    assert.strictEqual(
      bootShardCheck.beforeState.loadedShardCount,
      1,
      `Wave 2-A expected loadedShardCount === 1 before idle prefetch, got ${bootShardCheck.beforeState.loadedShardCount}`
    );
    assert.strictEqual(
      bootShardCheck.beforeState.totalShardCount,
      expectedTotalShards,
      `Wave 2-A expected totalShardCount === ${expectedTotalShards}`
    );
    assert.strictEqual(
      bootShardCheck.beforeState.personCount,
      expectedQinhanCount,
      `Wave 2-A expected ${expectedQinhanCount} persons from persons_qinhan.json, got ${bootShardCheck.beforeState.personCount}`
    );
    assert.strictEqual(bootShardCheck.beforeState.hasLiZuoche, true, 'Wave 2-A boot shard missing li_zuoche');
    assert.strictEqual(bootShardCheck.beforeState.hasSunBinBefore, false, 'Wave 2-A boot must not eagerly load sun_bin from persons_zhanguo.json');
    assert.strictEqual(bootShardCheck.beforeState.hasModuBefore, false, 'Wave 2-A Vol 10 boot must not eagerly load modu_chanyu from persons_xihan.json');
    assert(
      bootShardBeforeReqs.some((u) => u.includes('persons_qinhan.json')),
      'Wave 2-A boot did not request persons_qinhan.json'
    );
    assert(
      !bootShardBeforeReqs.some((u) => u.includes('persons_zhanguo.json')),
      'Wave 2-A Vol 10 boot eagerly requested persons_zhanguo.json before idle prefetch'
    );
    assert(
      !bootShardBeforeReqs.some((u) => u.includes('persons_xihan.json')),
      'Wave 2-A Vol 10 boot eagerly requested persons_xihan.json before idle prefetch'
    );
    assert.strictEqual(
      bootShardCheck.afterHydrate.loadedShardCount,
      expectedTotalShards,
      `Wave 2-A on-demand hydration did not reach loadedShardCount === ${expectedTotalShards}`
    );
    assert.strictEqual(
      bootShardCheck.afterHydrate.personCount,
      CatalogData.STATS.personCount,
      `Wave 2-A on-demand hydration expected ${CatalogData.STATS.personCount} persons, got ${bootShardCheck.afterHydrate.personCount}`
    );
    assert.strictEqual(bootShardCheck.afterHydrate.activePersonId, 'sun_bin', 'Wave 2-A on-demand openPerson(sun_bin) failed');
    assert.strictEqual(bootShardCheck.afterHydrate.hasSvg, true, 'Wave 2-A on-demand sun_bin SVG graph failed to render');
    assert(
      bootShardAfterReqs.some((u) => u.includes('persons_zhanguo.json')),
      'Wave 2-A on-demand hydration did not request persons_zhanguo.json'
    );
    console.log(
      `[PASS] Wave 2-A Era-Targeted Boot Shard (/#beat=tj_v010_b01 boots 1/${expectedTotalShards} shard = ${expectedQinhanCount} persons_qinhan, 0 zhanguo/xihan, then on-demand hydrates to ${CatalogData.STATS.personCount})`
    );

    // ---------------- VOL 11 3-SHARD BOOT CHECK ----------------
    await collectDomCsp();
    await waitForLoadEvent(cdp, () => cdp.send('Page.navigate', { url: 'about:blank' }));
    captureBootReqs = [];
    let v11BootBeforeReqs = [];
    let v11BootAfterReqs = [];
    let v11BootCheck = null;
    try {
      await waitForLoadEvent(cdp, () =>
        cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/#beat=tj_v011_b01` })
      );
      for (let i = 0; i < 60; i++) {
        const ready = await cdp.evalExpr(`(() => {
          if (!window.TongjianReader || !window.TongjianPersonDrawer) return false;
          const st = window.TongjianReader.getState();
          const ps = window.TongjianPersonDrawer.getState();
          return Boolean(st && st.currentBeat && st.currentBeat.id === 'tj_v011_b01' && ps && ps.loaded && ps.loadedShardCount >= 2);
        })()`);
        if (ready) break;
        await sleep(30);
      }
      v11BootBeforeReqs = captureBootReqs.slice();
      const beforeState = await cdp.evalExpr(`(() => {
        const st = window.TongjianReader.getState();
        const ps = window.TongjianPersonDrawer.getState();
        const ids = window.TongjianPersonDrawer.getPersons().map((p) => p.id);
        return {
          volumeNumber: st.volumeNumber,
          beatId: st.currentBeat ? st.currentBeat.id : null,
          loadedShardCount: ps.loadedShardCount,
          totalShardCount: ps.totalShardCount,
          personCount: ps.personCount,
          hasModu: ids.includes('modu_chanyu'),
          hasLiuBang: ids.includes('liu_bang'),
          hasSunBinBefore: ids.includes('sun_bin'),
        };
      })()`);

      const afterHydrate = await cdp.evalExpr(`(async () => {
        window.TongjianPersonDrawer.openPerson('sun_bin');
        const deadline = performance.now() + 2500;
        while (performance.now() < deadline) {
          const ps = window.TongjianPersonDrawer.getState();
          const hasSvg = Boolean(document.querySelector('#tj-person-graph-slot svg'));
          if (ps.loadedShardCount >= ${expectedTotalShards} && ps.personCount >= ${CatalogData.STATS.personCount} && ps.activePersonId === 'sun_bin' && hasSvg) {
            break;
          }
          await new Promise((r) => setTimeout(r, 40));
        }
        const ps = window.TongjianPersonDrawer.getState();
        const hasSvg = Boolean(document.querySelector('#tj-person-graph-slot svg'));
        window.TongjianPersonDrawer.closePerson({ restoreScroll: false });
        return {
          loadedShardCount: ps.loadedShardCount,
          personCount: ps.personCount,
          activePersonId: ps.activePersonId,
          hasSvg,
        };
      })()`);
      v11BootAfterReqs = captureBootReqs.slice();
      v11BootCheck = { beforeState, afterHydrate };
    } finally {
      captureBootReqs = null;
    }

    const expectedVol11BootCount = expectedQinhanCount + expectedXihanCount;
    assert.strictEqual(v11BootCheck.beforeState.volumeNumber, 11, 'Vol 11 3-Shard Boot #beat=tj_v011_b01 did not boot Vol 11');
    assert.strictEqual(v11BootCheck.beforeState.beatId, 'tj_v011_b01', 'Vol 11 3-Shard Boot did not land on tj_v011_b01');
    assert.strictEqual(
      v11BootCheck.beforeState.loadedShardCount,
      2,
      `Vol 11 3-Shard Boot expected loadedShardCount === 2, got ${v11BootCheck.beforeState.loadedShardCount}`
    );
    assert.strictEqual(
      v11BootCheck.beforeState.totalShardCount,
      expectedTotalShards,
      `Vol 11 3-Shard Boot expected totalShardCount === ${expectedTotalShards}`
    );
    assert.strictEqual(
      v11BootCheck.beforeState.personCount,
      expectedVol11BootCount,
      `Vol 11 3-Shard Boot expected ${expectedVol11BootCount} persons (qinhan + xihan), got ${v11BootCheck.beforeState.personCount}`
    );
    assert.strictEqual(v11BootCheck.beforeState.hasModu, true, 'Vol 11 3-Shard Boot missing modu_chanyu');
    assert.strictEqual(v11BootCheck.beforeState.hasLiuBang, true, 'Vol 11 3-Shard Boot missing liu_bang');
    assert.strictEqual(v11BootCheck.beforeState.hasSunBinBefore, false, 'Vol 11 3-Shard Boot must not eagerly load sun_bin');
    assert(
      v11BootBeforeReqs.some((u) => u.includes('persons_qinhan.json')) &&
        v11BootBeforeReqs.some((u) => u.includes('persons_xihan.json')),
      'Vol 11 3-Shard Boot must fetch both persons_qinhan.json and persons_xihan.json at boot'
    );
    assert(
      !v11BootBeforeReqs.some((u) => u.includes('persons_zhanguo.json')),
      'Vol 11 3-Shard Boot eagerly fetched persons_zhanguo.json before on-demand hydration'
    );
    assert.strictEqual(
      v11BootCheck.afterHydrate.loadedShardCount,
      expectedTotalShards,
      `Vol 11 3-Shard on-demand hydration did not reach loadedShardCount === ${expectedTotalShards}`
    );
    assert.strictEqual(
      v11BootCheck.afterHydrate.personCount,
      CatalogData.STATS.personCount,
      `Vol 11 3-Shard on-demand hydration expected ${CatalogData.STATS.personCount} persons, got ${v11BootCheck.afterHydrate.personCount}`
    );
    assert.strictEqual(v11BootCheck.afterHydrate.activePersonId, 'sun_bin', 'Vol 11 3-Shard on-demand openPerson(sun_bin) failed');
    assert.strictEqual(v11BootCheck.afterHydrate.hasSvg, true, 'Vol 11 3-Shard on-demand sun_bin SVG graph failed to render');
    assert(
      v11BootAfterReqs.some((u) => u.includes('persons_zhanguo.json')),
      'Vol 11 3-Shard on-demand hydration did not fetch persons_zhanguo.json'
    );
    console.log(
      `[PASS] Vol 11 3-Shard Boot Check (/#beat=tj_v011_b01 boots 2/${expectedTotalShards} shards = ${expectedVol11BootCount} qinhan+xihan, 0 zhanguo, then on-demand hydrates to ${CatalogData.STATS.personCount})`
    );

    // ---------------- VOL 13 3-SHARD BOOT CHECK ----------------
    await collectDomCsp();
    await waitForLoadEvent(cdp, () => cdp.send('Page.navigate', { url: 'about:blank' }));
    captureBootReqs = [];
    let v13BootBeforeReqs = [];
    let v13BootState = null;
    try {
      await waitForLoadEvent(cdp, () =>
        cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/#beat=tj_v013_b09` })
      );
      for (let i = 0; i < 60; i++) {
        const ready = await cdp.evalExpr(`(() => {
          if (!window.TongjianReader || !window.TongjianPersonDrawer) return false;
          const st = window.TongjianReader.getState();
          const ps = window.TongjianPersonDrawer.getState();
          return Boolean(st && st.currentBeat && st.currentBeat.id === 'tj_v013_b09' && ps && ps.loaded && ps.loadedShardCount >= 2);
        })()`);
        if (ready) break;
        await sleep(30);
      }
      v13BootBeforeReqs = captureBootReqs.slice();
      v13BootState = await cdp.evalExpr(`(() => {
        const st = window.TongjianReader.getState();
        const ps = window.TongjianPersonDrawer.getState();
        const ids = window.TongjianPersonDrawer.getPersons().map((p) => p.id);
        return {
          volumeNumber: st.volumeNumber,
          beatId: st.currentBeat ? st.currentBeat.id : null,
          loadedShardCount: ps.loadedShardCount,
          totalShardCount: ps.totalShardCount,
          personCount: ps.personCount,
          hasLiShang: ids.includes('li_shang'),
          hasZhouBo: ids.includes('zhou_bo'),
          hasSunBinBefore: ids.includes('sun_bin'),
        };
      })()`);
    } finally {
      captureBootReqs = null;
    }

    assert.strictEqual(v13BootState.volumeNumber, 13, 'Vol 13 3-Shard Boot #beat=tj_v013_b09 did not boot Vol 13');
    assert.strictEqual(v13BootState.beatId, 'tj_v013_b09', 'Vol 13 3-Shard Boot did not land on tj_v013_b09');
    assert.strictEqual(
      v13BootState.loadedShardCount,
      2,
      `Vol 13 3-Shard Boot expected loadedShardCount === 2, got ${v13BootState.loadedShardCount}`
    );
    assert.strictEqual(
      v13BootState.totalShardCount,
      expectedTotalShards,
      `Vol 13 3-Shard Boot expected totalShardCount === ${expectedTotalShards}`
    );
    assert.strictEqual(
      v13BootState.personCount,
      expectedVol11BootCount,
      `Vol 13 3-Shard Boot expected ${expectedVol11BootCount} persons (qinhan + xihan), got ${v13BootState.personCount}`
    );
    assert.strictEqual(v13BootState.hasLiShang, true, 'Vol 13 3-Shard Boot missing li_shang');
    assert.strictEqual(v13BootState.hasZhouBo, true, 'Vol 13 3-Shard Boot missing zhou_bo');
    assert.strictEqual(v13BootState.hasSunBinBefore, false, 'Vol 13 3-Shard Boot must not eagerly load sun_bin');
    assert(
      v13BootBeforeReqs.some((u) => u.includes('persons_qinhan.json')) &&
        v13BootBeforeReqs.some((u) => u.includes('persons_xihan.json')),
      'Vol 13 3-Shard Boot must fetch both persons_qinhan.json and persons_xihan.json at boot'
    );
    assert(
      !v13BootBeforeReqs.some((u) => u.includes('persons_zhanguo.json')),
      'Vol 13 3-Shard Boot eagerly fetched persons_zhanguo.json at boot'
    );
    console.log(
      `[PASS] Vol 13 3-Shard Boot Check (/#beat=tj_v013_b09 boots 2/${expectedTotalShards} shards = ${expectedVol11BootCount} qinhan+xihan, 0 zhanguo)`
    );

    // ---------------- COLD-BOOT ZERO-EAGER BEATS_INDEX + ON-DEMAND HYDRATION CHECK ----------------
    await collectDomCsp();
    await waitForLoadEvent(cdp, () => cdp.send('Page.navigate', { url: 'about:blank' }));
    captureBootReqs = [];
    captureBootSizes = new Map();
    let lazyBeforeReqs = [];
    let lazyAfterReqs = [];
    let catalogTransferredBytes = 0;
    let lazyCheck = null;
    try {
      await waitForLoadEvent(cdp, () =>
        cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/#beat=tj_v016_b01` })
      );
      for (let i = 0; i < 60; i++) {
        const ready = await cdp.evalExpr(`(() => {
          if (!window.TongjianReader || !window.TongjianCatalogData || !window.TongjianSearchBridge) return false;
          const st = window.TongjianReader.getState();
          return Boolean(
            st &&
            st.currentBeat &&
            st.currentBeat.id === 'tj_v016_b01' &&
            window.TongjianSearchBridge.getState().hooked
          );
        })()`);
        if (ready) break;
        await sleep(30);
      }
      await sleep(120);
      lazyBeforeReqs = captureBootReqs.slice();
      for (const [reqUrl, bytes] of captureBootSizes.entries()) {
        if (reqUrl.includes('js/tongjian/catalog_data.js')) {
          catalogTransferredBytes = bytes;
          break;
        }
      }
      const beforeState = await cdp.evalExpr(`(() => {
        const st = window.TongjianReader.getState();
        const cd = window.TongjianCatalogData;
        return {
          volumeNumber: st.volumeNumber,
          beatId: st.currentBeat ? st.currentBeat.id : null,
          isBeatsIndexLoaded: cd.isBeatsIndexLoaded(),
          beatsIndexLen: cd.BEATS_INDEX.length,
        };
      })()`);

      const afterHydrate = await cdp.evalExpr(`(async () => {
        const inp = document.getElementById('inp-map-search');
        inp.focus();
        inp.value = '七国';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        window.atlasApp._renderQuickSearchDropdown();
        const deadline = performance.now() + 2500;
        let renderedItems = [];
        while (performance.now() < deadline) {
          const cd = window.TongjianCatalogData;
          renderedItems = Array.from(document.querySelectorAll('#map-search-results li')).map((li) => ({
            main: ((li.querySelector('.sr-main') || {}).textContent || '').trim(),
            meta: (li.textContent || '').trim(),
          }));
          if (
            cd.isBeatsIndexLoaded() &&
            cd.BEATS_INDEX.length === ${CatalogData.STATS.totalBeats} &&
            renderedItems.some((it) => it.meta.includes('七国') && it.meta.includes('卷十六'))
          ) {
            break;
          }
          await new Promise((r) => setTimeout(r, 40));
        }
        await new Promise((r) => setTimeout(r, 120));
        const cd = window.TongjianCatalogData;
        if (typeof window.atlasApp._clearQuickSearchInput === 'function') {
          window.atlasApp._clearQuickSearchInput();
        }
        return {
          isBeatsIndexLoaded: cd.isBeatsIndexLoaded(),
          beatsIndexLen: cd.BEATS_INDEX.length,
          beatByIdLen: Object.keys(cd.BEAT_BY_ID).length,
          renderedItems,
        };
      })()`);
      lazyAfterReqs = captureBootReqs.slice();
      lazyCheck = { beforeState, afterHydrate };
    } finally {
      captureBootReqs = null;
      captureBootSizes = null;
    }

    const beatsIndexReqsBefore = lazyBeforeReqs.filter((u) => u.includes('data/tongjian/beats_index.json'));
    const beatsIndexReqsAfter = lazyAfterReqs.filter((u) => u.includes('data/tongjian/beats_index.json'));
    const maxCatalogTransferBytes = Math.min(66560, 12800 + (CatalogData.VOLUMES_CATALOG || []).length * 240);
    assert(
      catalogTransferredBytes > 0 && catalogTransferredBytes < maxCatalogTransferBytes,
      `Expected catalog_data.js transfer in (0, ${maxCatalogTransferBytes}) bytes on cold boot, got ${catalogTransferredBytes} bytes`
    );
    assert.strictEqual(
      beatsIndexReqsBefore.length,
      0,
      `Cold boot /#beat=tj_v016_b01 must issue 0 beats_index.json requests, got ${beatsIndexReqsBefore.length}`
    );
    assert.strictEqual(
      lazyCheck.beforeState.isBeatsIndexLoaded,
      false,
      'Cold boot /#beat=tj_v016_b01 must keep isBeatsIndexLoaded() === false'
    );
    assert.strictEqual(
      lazyCheck.beforeState.beatsIndexLen,
      0,
      `Cold boot must keep BEATS_INDEX empty before search interaction, got ${lazyCheck.beforeState.beatsIndexLen}`
    );
    assert.strictEqual(lazyCheck.beforeState.volumeNumber, 16, 'Cold boot /#beat=tj_v016_b01 did not boot Vol 16 without beats_index.json');
    assert.strictEqual(lazyCheck.beforeState.beatId, 'tj_v016_b01', 'Cold boot /#beat=tj_v016_b01 did not land on Beat 1 without beats_index.json');
    assert.strictEqual(
      beatsIndexReqsAfter.length,
      1,
      `Search hydration for "七国" must fetch data/tongjian/beats_index.json exactly 1 time, got ${beatsIndexReqsAfter.length}`
    );
    assert.strictEqual(lazyCheck.afterHydrate.isBeatsIndexLoaded, true, 'isBeatsIndexLoaded() must be true after search hydration');
    assert.strictEqual(
      lazyCheck.afterHydrate.beatsIndexLen,
      CatalogData.STATS.totalBeats,
      `Expected BEATS_INDEX.length === ${CatalogData.STATS.totalBeats}, got ${lazyCheck.afterHydrate.beatsIndexLen}`
    );
    assert.strictEqual(
      lazyCheck.afterHydrate.beatByIdLen,
      CatalogData.STATS.totalBeats,
      `Expected BEAT_BY_ID count === ${CatalogData.STATS.totalBeats}, got ${lazyCheck.afterHydrate.beatByIdLen}`
    );
    assert(
      lazyCheck.afterHydrate.renderedItems.some((it) => it.meta.includes('七国') && it.meta.includes('卷十六')),
      'Search "七国" after beats_index hydration did not render Vol 16 hits: ' + JSON.stringify(lazyCheck.afterHydrate.renderedItems)
    );
    console.log(
      `[PASS] Cold-Boot Zero-Eager beats_index.json + On-Demand Hydration (catalog_data.js=${catalogTransferredBytes}B < ${(maxCatalogTransferBytes / 1024).toFixed(1)}KB, 0 eager reqs -> "七国" fetched beats_index.json 1x = ${CatalogData.STATS.totalBeats} beats & Vol 16 hits)`
    );

    // ---------------- VOL 16 PURE SINGLE-SHARD BOOT CHECK ----------------
    await collectDomCsp();
    await waitForLoadEvent(cdp, () => cdp.send('Page.navigate', { url: 'about:blank' }));
    captureBootReqs = [];
    let v16BootBeforeReqs = [];
    let v16BootAfterReqs = [];
    let v16BootCheck = null;
    try {
      await waitForLoadEvent(cdp, () =>
        cdp.send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/#beat=tj_v016_b01` })
      );
      for (let i = 0; i < 60; i++) {
        const ready = await cdp.evalExpr(`(() => {
          if (!window.TongjianReader || !window.TongjianPersonDrawer) return false;
          const st = window.TongjianReader.getState();
          const ps = window.TongjianPersonDrawer.getState();
          return Boolean(st && st.currentBeat && st.currentBeat.id === 'tj_v016_b01' && ps && ps.loaded && ps.loadedShardCount >= 1);
        })()`);
        if (ready) break;
        await sleep(30);
      }
      v16BootBeforeReqs = captureBootReqs.slice();
      const beforeState = await cdp.evalExpr(`(() => {
        const st = window.TongjianReader.getState();
        const ps = window.TongjianPersonDrawer.getState();
        const ids = window.TongjianPersonDrawer.getPersons().map((p) => p.id);
        return {
          volumeNumber: st.volumeNumber,
          beatId: st.currentBeat ? st.currentBeat.id : null,
          loadedShardCount: ps.loadedShardCount,
          totalShardCount: ps.totalShardCount,
          personCount: ps.personCount,
          hasChaoCuo: ids.includes('chao_cuo'),
          hasLiuCheWu: ids.includes('liu_che_wu'),
          hasHanXinBefore: ids.includes('han_xin'),
          hasSunBinBefore: ids.includes('sun_bin'),
        };
      })()`);

      const afterHydrate = await cdp.evalExpr(`(async () => {
        const inp = document.getElementById('inp-map-search');
        inp.focus();
        inp.value = '孙膑';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        window.atlasApp._renderQuickSearchDropdown();
        const deadline = performance.now() + 2500;
        while (performance.now() < deadline) {
          const ps = window.TongjianPersonDrawer.getState();
          const hitText = Array.from(document.querySelectorAll('#map-search-results li .sr-main'))
            .map((el) => (el.textContent || '').trim())
            .join('|');
          if (
            ps.loadedShardCount >= ${expectedTotalShards} &&
            ps.personCount >= ${CatalogData.STATS.personCount} &&
            hitText.includes('孙膑')
          ) {
            break;
          }
          await new Promise((r) => setTimeout(r, 40));
        }
        const ps = window.TongjianPersonDrawer.getState();
        const searchHits = Array.from(document.querySelectorAll('#map-search-results li .sr-main')).map((el) =>
          (el.textContent || '').trim()
        );
        if (typeof window.atlasApp._clearQuickSearchInput === 'function') {
          window.atlasApp._clearQuickSearchInput();
        }
        return {
          loadedShardCount: ps.loadedShardCount,
          personCount: ps.personCount,
          searchHits,
        };
      })()`);
      v16BootAfterReqs = captureBootReqs.slice();
      v16BootCheck = { beforeState, afterHydrate };
    } finally {
      captureBootReqs = null;
    }

    assert.strictEqual(v16BootCheck.beforeState.volumeNumber, 16, 'Vol 16 Single-Shard Boot #beat=tj_v016_b01 did not boot Vol 16');
    assert.strictEqual(v16BootCheck.beforeState.beatId, 'tj_v016_b01', 'Vol 16 Single-Shard Boot did not land on tj_v016_b01');
    assert.strictEqual(
      v16BootCheck.beforeState.loadedShardCount,
      1,
      `Vol 16 Single-Shard Boot expected loadedShardCount === 1, got ${v16BootCheck.beforeState.loadedShardCount}`
    );
    assert.strictEqual(
      v16BootCheck.beforeState.totalShardCount,
      expectedTotalShards,
      `Vol 16 Single-Shard Boot expected totalShardCount === ${expectedTotalShards}`
    );
    assert.strictEqual(
      v16BootCheck.beforeState.personCount,
      expectedXihanCount,
      `Vol 16 Single-Shard Boot expected ${expectedXihanCount} persons from persons_xihan.json, got ${v16BootCheck.beforeState.personCount}`
    );
    assert.strictEqual(v16BootCheck.beforeState.hasChaoCuo, true, 'Vol 16 Single-Shard Boot missing chao_cuo');
    assert.strictEqual(v16BootCheck.beforeState.hasLiuCheWu, true, 'Vol 16 Single-Shard Boot missing liu_che_wu');
    assert.strictEqual(v16BootCheck.beforeState.hasHanXinBefore, false, 'Vol 16 Single-Shard Boot must not eagerly load han_xin from persons_qinhan.json');
    assert.strictEqual(v16BootCheck.beforeState.hasSunBinBefore, false, 'Vol 16 Single-Shard Boot must not eagerly load sun_bin from persons_zhanguo.json');
    assert(
      v16BootBeforeReqs.some((u) => u.includes('persons_xihan.json')),
      'Vol 16 Single-Shard Boot did not fetch persons_xihan.json at boot'
    );
    assert(
      !v16BootBeforeReqs.some((u) => u.includes('persons_zhanguo.json')),
      'Vol 16 Single-Shard Boot eagerly fetched persons_zhanguo.json at boot'
    );
    assert(
      !v16BootBeforeReqs.some((u) => u.includes('persons_qinhan.json')),
      'Vol 16 Single-Shard Boot eagerly fetched persons_qinhan.json at boot'
    );
    assert(
      !v16BootBeforeReqs.some((u) => u.includes('persons_donghan.json')),
      'Vol 16 Single-Shard Boot eagerly fetched persons_donghan.json at boot'
    );
    assert(
      !v16BootBeforeReqs.some((u) => u.includes('persons_sanguo.json')),
      'Vol 16 Single-Shard Boot eagerly fetched persons_sanguo.json at boot'
    );
    assert(
      !v16BootBeforeReqs.some((u) => u.includes('persons_jinchao.json')),
      'Vol 16 Single-Shard Boot eagerly fetched persons_jinchao.json at boot'
    );
    assert.strictEqual(
      v16BootCheck.afterHydrate.loadedShardCount,
      expectedTotalShards,
      `Vol 16 on-demand search hydration did not reach loadedShardCount === ${expectedTotalShards}`
    );
    assert.strictEqual(
      v16BootCheck.afterHydrate.personCount,
      CatalogData.STATS.personCount,
      `Vol 16 on-demand search hydration expected ${CatalogData.STATS.personCount} persons, got ${v16BootCheck.afterHydrate.personCount}`
    );
    assert(
      v16BootCheck.afterHydrate.searchHits.some((t) => t.includes('孙膑')),
      'Vol 16 on-demand search hydration did not render 孙膑 result: ' + JSON.stringify(v16BootCheck.afterHydrate.searchHits)
    );
    assert(
      v16BootAfterReqs.some((u) => u.includes('persons_zhanguo.json')) &&
        v16BootAfterReqs.some((u) => u.includes('persons_qinhan.json')) &&
        v16BootAfterReqs.some((u) => u.includes('persons_donghan.json')) &&
        v16BootAfterReqs.some((u) => u.includes('persons_sanguo.json')) &&
        v16BootAfterReqs.some((u) => u.includes('persons_jinchao.json')),
      'Vol 16 on-demand search hydration did not fetch remaining zhanguo + qinhan + donghan + sanguo + jinchao shards'
    );
    console.log(
      `[PASS] Vol 16 Pure Single-Shard Boot Check (/#beat=tj_v016_b01 boots 1/${expectedTotalShards} shard = ${expectedXihanCount} persons_xihan, 0 zhanguo/qinhan, then on-demand search hydrates to ${CatalogData.STATS.personCount})`
    );

    await collectDomCsp();
    await cdp.evalExpr(`(() => {
      localStorage.removeItem('tongjian_reader_state_v1');
    })()`);
    await navigateFresh(cdp, `http://127.0.0.1:${httpPort}/`);
    const cleanReset = await cdp.evalExpr(`(() => {
      const st = window.TongjianReader.getState();
      return {
        volumeNumber: st.volumeNumber,
        currentIndex: st.currentIndex,
        translationExpanded: st.translationExpanded,
      };
    })()`);
    assert.strictEqual(cleanReset.volumeNumber, 1, 'Clean reset did not restore Vol 1');
    assert.strictEqual(cleanReset.currentIndex, 0, 'Clean reset did not restore beat 0');
    assert.strictEqual(cleanReset.translationExpanded, false, 'Clean reset did not collapse translation');

    // ---------------- SHIFT + ARROW (±10 YEARS) SYNC REGRESSION ----------------
    await cdp.send('Page.bringToFront');
    await cdp.evalExpr(`(() => {
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    })()`);

    const dispatchShiftArrow = async (key) => {
      const vk = key === 'ArrowRight' ? 39 : 37;
      await cdp.send('Input.dispatchKeyEvent', {
        type: 'rawKeyDown',
        key,
        code: key,
        windowsVirtualKeyCode: vk,
        modifiers: 8,
      });
      await cdp.send('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key,
        code: key,
        windowsVirtualKeyCode: vk,
        modifiers: 8,
      });
    };

    const readShiftState = () =>
      cdp.evalExpr(`(() => {
        const st = window.TongjianReader.getState();
        const ov = window.TongjianOverlay && typeof window.TongjianOverlay.getState === 'function'
          ? window.TongjianOverlay.getState()
          : null;
        const ovRoot = document.getElementById('tongjian-overlay');
        return {
          volumeNumber: st.volumeNumber,
          readerYear: st.currentYear,
          atlasYear: window.atlasApp ? window.atlasApp.year : null,
          yearInput: (document.getElementById('tj-year-input') || {}).value || '',
          eraReadout: (document.getElementById('tj-era-readout') || {}).textContent || '',
          yearFeedback: (document.getElementById('tj-year-feedback') || {}).textContent || '',
          beatId: st.currentBeat ? st.currentBeat.id : null,
          overlayBeatId: ov ? ov.beatId : null,
          overlayYear: ovRoot ? ovRoot.getAttribute('data-year') : null,
        };
      })()`);

    const shiftInit = await readShiftState();
    assert.strictEqual(shiftInit.readerYear, -403, 'Shift+Arrow test must start at -403');
    assert.strictEqual(shiftInit.beatId, 'tj_v001_b01', 'Shift+Arrow test must start at tj_v001_b01');

    await dispatchShiftArrow('ArrowRight');
    await sleep(200);
    const shiftRight1 = await readShiftState();
    assert.strictEqual(shiftRight1.readerYear, -393, 'Shift+ArrowRight did not advance readerYear to -393');
    assert.strictEqual(shiftRight1.atlasYear, -393, 'Shift+ArrowRight did not sync atlasApp.year to -393');
    assert.strictEqual(shiftRight1.yearInput, '-393', 'Shift+ArrowRight did not sync #tj-year-input to -393');
    assert.strictEqual(shiftRight1.beatId, 'tj_v001_b10', 'Shift+ArrowRight did not select tj_v001_b10');
    assert.strictEqual(shiftRight1.overlayBeatId, 'tj_v001_b10', 'Shift+ArrowRight did not sync TongjianOverlay to tj_v001_b10');

    await dispatchShiftArrow('ArrowLeft');
    await sleep(200);
    const shiftLeft1 = await readShiftState();
    assert.strictEqual(shiftLeft1.readerYear, -403, 'Shift+ArrowLeft did not step readerYear back to -403');
    assert.strictEqual(shiftLeft1.atlasYear, -403, 'Shift+ArrowLeft did not sync atlasApp.year back to -403');
    assert.strictEqual(shiftLeft1.yearInput, '-403', 'Shift+ArrowLeft did not sync #tj-year-input back to -403');
    assert.strictEqual(shiftLeft1.beatId, 'tj_v001_b01', 'Shift+ArrowLeft did not re-select tj_v001_b01');
    assert.strictEqual(shiftLeft1.overlayBeatId, 'tj_v001_b01', 'Shift+ArrowLeft did not sync TongjianOverlay back to tj_v001_b01');

    // Jump to Vol 1 -373 (tj_v001_b26), then Shift+ArrowRight -> -363 (non-beat year) -> Shift+ArrowRight -> -353 (Vol 2 tj_v002_b13)
    await cdp.evalExpr(`window.TongjianReader.setYear(-373, { syncMap: true })`);
    await sleep(160);
    const shiftAt373 = await readShiftState();
    assert.strictEqual(shiftAt373.readerYear, -373, 'Failed to position at -373');
    assert.strictEqual(shiftAt373.beatId, 'tj_v001_b26', 'Expected tj_v001_b26 at -373');

    await dispatchShiftArrow('ArrowRight');
    await sleep(200);
    const shiftNonBeat = await readShiftState();
    assert.strictEqual(shiftNonBeat.readerYear, -363, 'Shift+ArrowRight from -373 did not land on non-beat year -363');
    assert.strictEqual(shiftNonBeat.atlasYear, -363, 'Non-beat year -363 did not sync atlasApp.year');
    assert.strictEqual(shiftNonBeat.yearInput, '-363', 'Non-beat year -363 did not sync #tj-year-input');
    assert(shiftNonBeat.eraReadout.includes('公元前 363 年'), `Unexpected eraReadout at -363: "${shiftNonBeat.eraReadout}"`);
    assert(shiftNonBeat.yearFeedback.includes('无独立事件节'), `Expected non-beat feedback at -363, got "${shiftNonBeat.yearFeedback}"`);
    assert.strictEqual(shiftNonBeat.overlayYear, '-363', 'Non-beat year -363 did not sync TongjianOverlay data-year');

    await dispatchShiftArrow('ArrowRight');
    for (let i = 0; i < 50; i++) {
      const cur = await readShiftState();
      if (cur.volumeNumber === 2 && cur.beatId === 'tj_v002_b13' && cur.atlasYear === -353) break;
      await sleep(80);
    }
    await sleep(120);
    const shiftCrossVol = await readShiftState();
    assert.strictEqual(shiftCrossVol.volumeNumber, 2, 'Shift+ArrowRight from -363 did not cross into Vol 2');
    assert.strictEqual(shiftCrossVol.readerYear, -353, 'Cross-volume Shift+ArrowRight did not reach -353');
    assert.strictEqual(shiftCrossVol.atlasYear, -353, 'Cross-volume Shift+ArrowRight did not sync atlasApp.year to -353');
    assert.strictEqual(shiftCrossVol.yearInput, '-353', 'Cross-volume Shift+ArrowRight did not sync #tj-year-input to -353');
    assert.strictEqual(shiftCrossVol.beatId, 'tj_v002_b13', 'Cross-volume Shift+ArrowRight did not select tj_v002_b13');
    assert.strictEqual(shiftCrossVol.overlayBeatId, 'tj_v002_b13', 'Cross-volume Shift+ArrowRight did not sync TongjianOverlay to tj_v002_b13');

    // Restore clean Vol 1 beat 0 state so subsequent viewport checks are unaffected
    await cdp.evalExpr(`(async () => {
      await window.TongjianReader.loadVolumeByUrl(${JSON.stringify(vol1Meta.url)}, { initialIndex: 0, syncMap: true });
      localStorage.removeItem('tongjian_reader_state_v1');
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    })()`);
    await sleep(160);
    console.log('[PASS] Shift+ArrowLeft/Right (±10 years: -403 <-> -393, non-beat -363, cross-volume -> Vol 2 -353)');

    // ---------------- SCHEME A: OFF-MAP BORDER PORTAL & CAMERA CLAMPING REGRESSION ----------------
    const schemeACheck = await cdp.evalExpr(`(async () => {
      const waitFlight = async (maxWaitMs = 2000) => {
        const app = window.atlasApp;
        const start = performance.now();
        let idle = 0;
        while (performance.now() - start < maxWaitMs) {
          const busy = Boolean(app && (app.flyRaf || app._camRaf !== null || app._cameraSettleTimer));
          if (!busy) {
            idle++;
            if (idle >= 3) {
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              break;
            }
          } else {
            idle = 0;
          }
          await new Promise((r) => setTimeout(r, 45));
        }
      };

      const measureOverlaps = () => {
        const items = Array.from(document.querySelectorAll('#tongjian-overlay rect.tj-ov-chip-bg'))
          .filter((el) => {
            const g = el.closest('g');
            return !(g && g.classList.contains('is-lod-hidden'));
          })
          .map((el) => ({ rect: el.getBoundingClientRect(), txt: (el.closest('g')?.textContent || '').trim() }))
          .filter((it) => it.rect.width > 1 && it.rect.height > 1);
        const overlaps = [];
        for (let a = 0; a < items.length; a++) {
          for (let b = a + 1; b < items.length; b++) {
            const ox = Math.min(items[a].rect.right, items[b].rect.right) - Math.max(items[a].rect.left, items[b].rect.left);
            const oy = Math.min(items[a].rect.bottom, items[b].rect.bottom) - Math.max(items[a].rect.top, items[b].rect.top);
            if (ox > 1.5 && oy > 1.5) overlaps.push({ a: items[a].txt, b: items[b].txt, ox, oy });
          }
        }
        return { chipCount: items.length, overlaps };
      };

      // 1. Vol 48 Beat 10 (AD 97 Gan Ying to Daqin / Persian Gulf)
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_048.json', { targetBeatId: 'tj_v048_b10', syncMap: true });
      await waitFlight();
      const gyCam = Object.assign({}, window.atlasApp.camera);
      const gyOvState = window.TongjianOverlay.getState();
      const gyPortal = document.querySelector('#tongjian-overlay .tj-ov-portal[data-side="west"]');
      const gyPortalRect = gyPortal && gyPortal.querySelector('rect.tj-ov-chip-bg')
        ? gyPortal.querySelector('rect.tj-ov-chip-bg').getBoundingClientRect().toJSON()
        : null;
      const gyClippedArrows = document.querySelectorAll('#tongjian-overlay .tj-ov-arrow-clipped[data-clipped-side="west"]').length;
      const gyOutOfSafePlaces = Array.from(document.querySelectorAll('#tongjian-overlay .tj-ov-place')).filter((el) => {
        const sx = Number(el.getAttribute('data-sx'));
        const sy = Number(el.getAttribute('data-sy'));
        return !window.TongjianOverlay.isPointInMapSafeBounds([sx, sy]);
      }).length;
      const gyDiag = measureOverlaps();

      // Click first off-map place chip (安息) AND last off-map place chip (大秦): both must select portal & clamp camera
      const anxiBtn = document.querySelector('#tj-reader-scroll .tj-place-tag[data-place="安息"]');
      if (anxiBtn) anxiBtn.click();
      await waitFlight();
      const anxiPortal = document.querySelector('#tongjian-overlay .tj-ov-portal[data-side="west"]');
      const anxiPortalSelected = Boolean(anxiPortal && anxiPortal.classList.contains('is-selected'));
      const anxiCam = Object.assign({}, window.atlasApp.camera);

      const daqinBtn = document.querySelector('#tj-reader-scroll .tj-place-tag[data-place="大秦"]');
      if (daqinBtn) daqinBtn.click();
      await waitFlight();
      const daqinPortal = document.querySelector('#tongjian-overlay .tj-ov-portal[data-side="west"]');
      const daqinPortalSelected = Boolean(daqinPortal && daqinPortal.classList.contains('is-selected'));
      const daqinPortalRect = daqinPortal && daqinPortal.querySelector('rect.tj-ov-chip-bg')
        ? daqinPortal.querySelector('rect.tj-ov-chip-bg').getBoundingClientRect().toJSON()
        : null;
      const daqinCam = Object.assign({}, window.atlasApp.camera);

      // 2. Vol 19 Beat 4 (Zhang Qian western regions — standalone off-map 安息 without clipped arrow)
      await window.TongjianReader.loadVolumeByUrl('data/tongjian/vol_019.json', { targetBeatId: 'tj_v019_b04', syncMap: true });
      await waitFlight();
      const v19Cam = Object.assign({}, window.atlasApp.camera);
      const v19PortalCount = document.querySelectorAll('#tongjian-overlay .tj-ov-portal[data-side="west"]').length;
      const v19OutOfSafePlaces = Array.from(document.querySelectorAll('#tongjian-overlay .tj-ov-place')).filter((el) => {
        const sx = Number(el.getAttribute('data-sx'));
        const sy = Number(el.getAttribute('data-sy'));
        return !window.TongjianOverlay.isPointInMapSafeBounds([sx, sy]);
      }).length;
      const v19Diag = measureOverlaps();

      // Restore Vol 1 beat 0 cleanly
      await window.TongjianReader.loadVolumeByUrl(${JSON.stringify(vol1Meta.url)}, { initialIndex: 0, syncMap: true });
      localStorage.removeItem('tongjian_reader_state_v1');
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      return {
        gyCam,
        gyOvState,
        gyPortalText: gyPortal ? (gyPortal.textContent || '').trim() : '',
        gyPortalRect,
        gyClippedArrows,
        gyOutOfSafePlaces,
        gyDiag,
        anxiPortalSelected,
        anxiCam,
        daqinPortalSelected,
        daqinPortalRect,
        daqinCam,
        v19Cam,
        v19PortalCount,
        v19OutOfSafePlaces,
        v19Diag,
      };
    })()`);

    assert.strictEqual(schemeACheck.gyOvState.portalCount, 1, 'tj_v048_b10 live portalCount must be 1');
    assert.strictEqual(schemeACheck.gyClippedArrows, 1, 'tj_v048_b10 must render 1 west-clipped arrow');
    assert.strictEqual(schemeACheck.gyOutOfSafePlaces, 0, 'tj_v048_b10 must render 0 floating off-map place markers');
    assert(
      schemeACheck.gyPortalRect && schemeACheck.gyPortalRect.left >= -2 && schemeACheck.gyPortalRect.width >= 100,
      `tj_v048_b10 West Border Portal cartouche must be visible on screen: ${JSON.stringify(schemeACheck.gyPortalRect)}`
    );
    assert.strictEqual(
      schemeACheck.gyDiag.overlaps.length,
      0,
      `tj_v048_b10 live overlaps detected: ${JSON.stringify(schemeACheck.gyDiag.overlaps)}`
    );
    assert(
      schemeACheck.gyCam.x >= -80.5 && schemeACheck.gyCam.x + schemeACheck.gyCam.w <= 1080.5,
      `tj_v048_b10 camera leaked outside terrain bounds: ${JSON.stringify(schemeACheck.gyCam)}`
    );
    assert.strictEqual(
      schemeACheck.anxiPortalSelected,
      true,
      'Clicking 安息 in tj_v048_b10 must select shared West Border Portal'
    );
    assert(
      schemeACheck.anxiCam.x >= -80.5,
      `Clicking 安息 dragged camera past terrain west edge: ${JSON.stringify(schemeACheck.anxiCam)}`
    );
    assert.strictEqual(
      schemeACheck.daqinPortalSelected,
      true,
      'Clicking 大秦 in tj_v048_b10 must select shared West Border Portal'
    );
    assert(
      schemeACheck.daqinCam.x >= -80.5,
      `Clicking 大秦 dragged camera past terrain west edge: ${JSON.stringify(schemeACheck.daqinCam)}`
    );
    assert(
      schemeACheck.daqinPortalRect &&
        schemeACheck.daqinPortalRect.top >= 40 &&
        schemeACheck.daqinPortalRect.bottom <= 860 &&
        schemeACheck.daqinPortalRect.left >= 0 &&
        schemeACheck.daqinPortalRect.right <= 960,
      `Clicking 大秦 did not keep highlighted West Border Portal card visible on screen: ${JSON.stringify(schemeACheck.daqinPortalRect)}`
    );
    assert.strictEqual(schemeACheck.v19PortalCount, 1, 'tj_v019_b04 must render 1 standalone West Border Portal for 安息');
    assert.strictEqual(schemeACheck.v19OutOfSafePlaces, 0, 'tj_v019_b04 must render 0 floating off-map place markers');
    assert(
      schemeACheck.v19Cam.x >= -80.5,
      `tj_v019_b04 camera leaked past terrain west edge: ${JSON.stringify(schemeACheck.v19Cam)}`
    );
    assert.strictEqual(
      schemeACheck.v19Diag.overlaps.length,
      0,
      `tj_v019_b04 live overlaps detected: ${JSON.stringify(schemeACheck.v19Diag.overlaps)}`
    );
    console.log(
      `[PASS] Scheme A Off-Map Border Portals & Camera Clamping (tj_v048_b10 cam.x=${schemeACheck.gyCam.x.toFixed(1)}, 1 west portal "${schemeACheck.gyPortalText}", 安息/大秦 click clamp=${schemeACheck.daqinCam.x.toFixed(1)}; tj_v019_b04 1 standalone portal, 0 overlaps)`
    );

    // ---------------- DESKTOP NARROW-VIEWPORT TEXT-FIT REGRESSION ----------------
    for (const vp of [
      { width: 1280, height: 720 },
      { width: 1024, height: 768 },
    ]) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await cdp.evalExpr(`window.dispatchEvent(new Event('resize'))`);
      await sleep(160);

      const textFit = await cdp.evalExpr(`(async () => {
        const measureFit = (checkToolbarRow) => {
          const panel = document.getElementById('tj-reader-panel');
          const pRect = panel.getBoundingClientRect();
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          const measureText = (el, txt) => {
            const cs = getComputedStyle(el);
            ctx.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
            return ctx.measureText(txt).width;
          };

          const sel = panel.querySelector('#tj-volume-select');
          const selCs = getComputedStyle(sel);
          const selRect = sel.getBoundingClientRect();
          const avail = sel.clientWidth - (parseFloat(selCs.paddingLeft) || 0) - (parseFloat(selCs.paddingRight) || 0);
          let maxOptWidth = 0;
          let longestOpt = '';
          for (const opt of sel.options) {
            const txt = opt.textContent.trim();
            const w = measureText(sel, txt);
            if (w > maxOptWidth) {
              maxOptWidth = w;
              longestOpt = txt;
            }
          }

          const tabs = panel.querySelector('#tj-mode-tabs');
          const hint = panel.querySelector('#tj-mode-hint');
          let toolbarRowDelta = null;
          if (checkToolbarRow) {
            const btn1 = panel.querySelector('#tj-translation-toggle');
            const btn2 = panel.querySelector('#tj-btn-share-beat');
            const r1 = btn1 ? btn1.getBoundingClientRect() : null;
            const r2 = btn2 ? btn2.getBoundingClientRect() : null;
            if (r1 && r2 && r1.width > 0 && r2.width > 0) {
              toolbarRowDelta = Math.abs(r1.top - r2.top);
            }
          }

          return {
            panelRight: pRect.right,
            optCount: sel.options.length,
            selAvail: avail,
            selRight: selRect.right,
            maxOptWidth,
            longestOpt,
            tabsScrollW: tabs.scrollWidth,
            tabsClientW: tabs.clientWidth,
            hintText: (hint.textContent || '').trim(),
            hintScrollW: hint.scrollWidth,
            hintClientW: hint.clientWidth,
            toolbarRowDelta,
          };
        };

        window.TongjianFactionDrawer.openFaction('wei');
        await new Promise((r) => setTimeout(r, 80));
        const factionState = measureFit(false);

        window.TongjianPersonDrawer.openPerson('wei_si');
        await new Promise((r) => setTimeout(r, 60));
        document.getElementById('tj-tab-reader').click();
        await new Promise((r) => setTimeout(r, 80));
        const readerState = measureFit(true);

        return { factionState, readerState };
      })()`);

      for (const [label, res, expectedHintSub] of [
        ['faction tab', textFit.factionState, '恢复阅读位置'],
        ['reader tab', textFit.readerState, '点地图色块可切势力'],
      ]) {
        const tag = `${vp.width}x${vp.height} (${label})`;
        assert(res.optCount > 0 && res.maxOptWidth > 0, `${tag}: volume selector non-vacuous check failed`);
        assert(
          res.selAvail >= res.maxOptWidth - 1.5,
          `${tag}: #tj-volume-select truncated "${res.longestOpt}" (avail=${res.selAvail.toFixed(1)}px < need=${res.maxOptWidth.toFixed(1)}px)`
        );
        assert(
          res.selRight <= res.panelRight + 1.5,
          `${tag}: #tj-volume-select overflows panel right edge (${res.selRight.toFixed(1)} > ${res.panelRight.toFixed(1)})`
        );
        assert(
          res.hintClientW > 0 && res.hintText.includes(expectedHintSub),
          `${tag}: unexpected #tj-mode-hint "${res.hintText}" (clientW=${res.hintClientW})`
        );
        assert(
          res.hintScrollW <= res.hintClientW + 1.5,
          `${tag}: #tj-mode-hint truncated "${res.hintText}" (scrollW=${res.hintScrollW} > clientW=${res.hintClientW})`
        );
        assert(
          res.tabsScrollW <= res.tabsClientW + 1.5,
          `${tag}: #tj-mode-tabs horizontal overflow (scrollW=${res.tabsScrollW} > clientW=${res.tabsClientW})`
        );
      }
      assert(
        textFit.readerState.toolbarRowDelta !== null && textFit.readerState.toolbarRowDelta <= 6,
        `${vp.width}x${vp.height}: #tj-reading-toolbar buttons wrapped across rows (delta=${textFit.readerState.toolbarRowDelta})`
      );
    }

    await cdp.evalExpr(`(() => {
      window.TongjianPersonDrawer.closePerson({ restoreScroll: false });
      window.TongjianFactionDrawer.closeFaction({ restoreScroll: false });
    })()`);
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.evalExpr(`window.dispatchEvent(new Event('resize'))`);
    await sleep(100);
    console.log('[PASS] Desktop narrow-viewport text-fit (1280x720 & 1024x768: 0 volume/hint/tab truncation, 1-row toolbar)');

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
        const shareBtn = document.getElementById('tj-btn-share-beat');
        const shareRect = shareBtn ? shareBtn.getBoundingClientRect().toJSON() : null;
        window.TongjianReader.closeHuPopover();
        return {
          hasSchema: Boolean(window.TongjianSchema && typeof window.TongjianSchema.validateVolume === 'function'),
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          scrubberHidden: getComputedStyle(document.getElementById('scrubber-dock')).display === 'none',
          yearFontSize: yearInp ? getComputedStyle(yearInp).fontSize : null,
          yearRect,
          shareRect,
          pop,
        };
      })()`);
      assert.strictEqual(mobHu.hasSchema, true, 'Production page must load window.TongjianSchema');
      assert.strictEqual(mobHu.yearFontSize, '16px', 'Mobile year input must be 16px to prevent iOS zoom');
      assert(mobHu.overflowX <= 1, 'Mobile horizontal overflow: ' + mobHu.overflowX);
      assert.strictEqual(mobHu.scrubberHidden, true, 'Mobile scrubber should be hidden');
      assert(mobHu.yearRect && mobHu.yearRect.width > 0 && mobHu.yearRect.height > 0, 'Mobile exact year input not visible');
      assert(
        mobHu.shareRect && mobHu.shareRect.width > 0 && mobHu.shareRect.height > 0 && mobHu.shareRect.right <= 390.5,
        'Mobile #tj-btn-share-beat missing or overflows viewport: ' + JSON.stringify(mobHu.shareRect)
      );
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

    await collectDomCsp();
    assert.strictEqual(cspViolations.length, 0, 'CSP console violations: ' + JSON.stringify(cspViolations));
    assert.strictEqual(domCspViolations.length, 0, 'DOM CSP violations: ' + JSON.stringify(domCspViolations));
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
