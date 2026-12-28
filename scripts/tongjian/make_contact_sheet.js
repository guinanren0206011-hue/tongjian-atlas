#!/usr/bin/env node
'use strict';

/**
 * Tongjian Atlas — Visual Contact-Sheet Spot-Checker
 * Captures the highest-density campaign beats across requested volumes in
 * headless Chrome and stitches them into a single labeled PNG contact sheet.
 *
 * Usage:
 *   node scripts/tongjian/make_contact_sheet.js --vols 13,14,15,16 --out ./sheet.png
 *   node scripts/tongjian/make_contact_sheet.js --vols 13..16 --per-vol 2 --cols 2 --out ./sheet.png
 *   node scripts/tongjian/make_contact_sheet.js --vols 15,16 --port 19410 --out ./sheet.png
 *
 * Environment:
 *   CHROME_PATH  Optional explicit path to Chrome / Chromium / Edge executable.
 */

const fs = require('fs');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

const VIEWPORT_W = 1280;
const VIEWPORT_H = 800;
const SETTLE_MS = 650;

const SHEET_LAYOUT = Object.freeze({
  tileW: 720,
  tileH: 450,
  headerH: 38,
  pad: 16,
  topBannerH: 54,
});

const MIME_TYPES = Object.freeze({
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
});

function printUsage() {
  process.stderr.write(
    [
      'Usage: node scripts/tongjian/make_contact_sheet.js --vols <list|range> --out <output.png> [options]',
      '',
      'Options:',
      '  --vols <spec>      Required. Comma list and/or ranges, e.g. "13,14,15,16" or "13..16"',
      '  --out <path>       Required. Output PNG path (parent directories created automatically)',
      '  --per-vol <num>    Beats per volume (default: 2 if vols <= 4, else 1)',
      '  --cols <num>       Grid columns (default: 2 if total tiles <= 4, else 3)',
      '  --port <num>       Local HTTP static server port (default: 0 for OS-assigned ephemeral port)',
      '  -h, --help         Show this help message',
      '',
    ].join('\n')
  );
}

function parseVolSpec(raw) {
  if (!raw || !raw.trim()) {
    throw new Error('Missing value for --vols');
  }
  const nums = [];
  for (const part of raw.split(',')) {
    const token = part.trim();
    if (!token) {
      throw new Error(`Invalid --vols specification: "${raw}"`);
    }
    const rangeMatch = /^(\d+)\s*\.\.\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start <= 0 || end < start) {
        throw new Error(`Invalid volume range: "${token}"`);
      }
      for (let v = start; v <= end; v++) {
        nums.push(v);
      }
      continue;
    }
    if (/^\d+$/.test(token)) {
      const v = Number(token);
      if (!Number.isInteger(v) || v <= 0) {
        throw new Error(`Invalid volume number: "${token}"`);
      }
      nums.push(v);
      continue;
    }
    throw new Error(`Invalid --vols token: "${token}"`);
  }
  const unique = Array.from(new Set(nums));
  if (unique.length === 0) {
    throw new Error(`No valid volumes parsed from --vols "${raw}"`);
  }
  return unique;
}

function parsePositiveInt(raw, flagName) {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error(`Invalid ${flagName} value: "${raw}"`);
  }
  return num;
}

function parseArgs(argv) {
  const opts = {
    vols: null,
    out: null,
    perVol: null,
    cols: null,
    port: 0,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      printUsage();
      process.exit(0);
    } else if (arg === '--vols' || arg.startsWith('--vols=')) {
      const raw = arg.includes('=') ? arg.slice('--vols='.length) : argv[++i];
      opts.vols = parseVolSpec(raw);
    } else if (arg === '--out' || arg.startsWith('--out=')) {
      const raw = arg.includes('=') ? arg.slice('--out='.length) : argv[++i];
      if (!raw || !raw.trim()) throw new Error('Missing value for --out');
      opts.out = path.resolve(process.cwd(), raw.trim());
    } else if (arg === '--per-vol' || arg.startsWith('--per-vol=')) {
      const raw = arg.includes('=') ? arg.slice('--per-vol='.length) : argv[++i];
      opts.perVol = parsePositiveInt(raw, '--per-vol');
    } else if (arg === '--cols' || arg.startsWith('--cols=')) {
      const raw = arg.includes('=') ? arg.slice('--cols='.length) : argv[++i];
      opts.cols = parsePositiveInt(raw, '--cols');
    } else if (arg === '--port' || arg.startsWith('--port=')) {
      const raw = arg.includes('=') ? arg.slice('--port='.length) : argv[++i];
      const port = Number(raw);
      if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new Error(`Invalid --port value: "${raw}"`);
      }
      opts.port = port;
    } else {
      throw new Error(`Unknown CLI argument: "${arg}"`);
    }
  }

  if (!opts.vols) throw new Error('Required option --vols is missing');
  if (!opts.out) throw new Error('Required option --out is missing');

  if (opts.perVol === null) {
    opts.perVol = opts.vols.length <= 4 ? 2 : 1;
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

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }

  const whichCmd = process.platform === 'win32' ? 'where' : 'which';
  for (const bin of ['google-chrome', 'chromium', 'chromium-browser', 'chrome', 'msedge']) {
    const res = spawnSync(whichCmd, [bin], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout) {
      const first = res.stdout
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find(Boolean);
      if (first && fs.existsSync(first)) return first;
    }
  }

  throw new Error(
    'Could not locate Chrome, Chromium, or Edge. Install a Chromium-based browser or set CHROME_PATH.'
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on('error', reject);
    probe.listen({ port: 0, host: '127.0.0.1' }, () => {
      const addr = probe.address();
      const port = addr && typeof addr === 'object' ? addr.port : 0;
      probe.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      })
      .on('error', reject);
  });
}

function startStaticServer(port) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0];
      let cleanUrl;
      try {
        cleanUrl = decodeURIComponent(rawUrl);
      } catch (_) {
        res.writeHead(400);
        res.end('Bad Request');
        return;
      }

      const rel = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
      const full = path.resolve(REPO_ROOT, rel);
      const relFromRoot = path.relative(REPO_ROOT, full);
      if (
        relFromRoot.startsWith('..') ||
        path.isAbsolute(relFromRoot) ||
        !fs.existsSync(full) ||
        fs.statSync(full).isDirectory()
      ) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }

      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      const stream = fs.createReadStream(full);
      stream.on('error', () => {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
      stream.pipe(res);
    });

    server.on('error', reject);
    server.listen({ port, host: '127.0.0.1', backlog: 511 }, () => {
      const addr = server.address();
      const boundPort = addr && typeof addr === 'object' ? addr.port : port;
      resolve({ server, port: boundPort });
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method && this.handlers.has(msg.method)) {
        for (const fn of this.handlers.get(msg.method)) fn(msg.params);
      }
    });
  }

  on(method, fn) {
    if (!this.handlers.has(method)) this.handlers.set(method, []);
    this.handlers.get(method).push(fn);
  }

  off(method, fn) {
    const arr = this.handlers.get(method);
    if (!arr) return;
    const idx = arr.indexOf(fn);
    if (idx >= 0) arr.splice(idx, 1);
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
      const detail =
        (res.exceptionDetails.exception && res.exceptionDetails.exception.description) ||
        res.exceptionDetails.text ||
        JSON.stringify(res.exceptionDetails);
      throw new Error(`Page evaluation failed: ${detail}`);
    }
    return res.result ? res.result.value : undefined;
  }

  async capturePngBase64() {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    return res.data;
  }

  close() {
    try {
      if (this.ws) this.ws.close();
    } catch (_) {}
  }
}

async function navigateAndWaitLoad(cdp, url) {
  let done = false;
  let resolveLoad;
  const loadPromise = new Promise((resolve) => {
    resolveLoad = resolve;
  });
  const onLoad = () => {
    if (!done) {
      done = true;
      resolveLoad();
    }
  };
  cdp.on('Page.loadEventFired', onLoad);
  try {
    await cdp.send('Page.navigate', { url });
    await Promise.race([loadPromise, sleep(10000)]);
  } finally {
    cdp.off('Page.loadEventFired', onLoad);
  }
}

function selectCampaignBeats(vols, perVol) {
  const selected = [];
  for (const volNum of vols) {
    const volUrl = `data/tongjian/vol_${String(volNum).padStart(3, '0')}.json`;
    const filePath = path.join(REPO_ROOT, volUrl);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Volume JSON not found: ${filePath}`);
    }
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const beats = Array.isArray(raw) ? raw : raw && Array.isArray(raw.beats) ? raw.beats : [];
    if (beats.length === 0) {
      throw new Error(`Volume ${volNum} has no beats: ${filePath}`);
    }

    const ranked = beats.map((beat, beatIndex) => {
      const arrows = Array.isArray(beat.arrows) ? beat.arrows.length : 0;
      const patches = Array.isArray(beat.territoryPatches) ? beat.territoryPatches.length : 0;
      const places = Array.isArray(beat.places) ? beat.places.length : 0;
      const score = arrows * 3 + patches * 2 + places * 0.2;
      const shortTitle =
        (typeof beat.shortTitle === 'string' && beat.shortTitle.trim()) ||
        (typeof beat.title === 'string' && beat.title.trim()) ||
        beat.id;
      return {
        volume: volNum,
        volUrl,
        beatIndex,
        beatId: beat.id,
        year: beat.year,
        shortTitle,
        arrows,
        patches,
        places,
        score: Number(score.toFixed(2)),
      };
    });

    ranked.sort((a, b) => b.score - a.score || a.beatIndex - b.beatIndex);
    const picked = ranked.slice(0, Math.min(perVol, ranked.length));
    picked.sort((a, b) => a.beatIndex - b.beatIndex);
    selected.push(...picked);
  }
  return selected;
}

function formatYearLabel(year) {
  if (!Number.isInteger(year)) return '';
  return year < 0 ? `前${-year}年` : `${year}年`;
}

function formatVolSpan(vols) {
  if (vols.length === 1) return `卷${vols[0]}`;
  const isContiguous = vols.every((v, idx) => idx === 0 || v === vols[idx - 1] + 1);
  if (isContiguous) return `卷${vols[0]}至卷${vols[vols.length - 1]}`;
  if (vols.length <= 5) return `卷${vols.join('、')}`;
  return `卷${Math.min(...vols)}至卷${Math.max(...vols)}`;
}

async function waitForAppBoot(cdp) {
  for (let i = 0; i < 100; i++) {
    const ready = await cdp.evalExpr(`(() => {
      if (!window.atlasApp || !window.TongjianReader || !window.TongjianOverlay) return false;
      const rSt = window.TongjianReader.getState();
      const oSt = window.TongjianOverlay.getState();
      const loading =
        typeof window.TongjianReader.isVolumeLoading === 'function' &&
        window.TongjianReader.isVolumeLoading();
      return Boolean(
        rSt &&
        rSt.mounted &&
        rSt.currentBeat &&
        !loading &&
        oSt &&
        oSt.mounted
      );
    })()`);
    if (ready) return;
    await sleep(120);
  }
  throw new Error('Timed out waiting for TongjianReader and TongjianOverlay to mount');
}

async function switchToBeatAndSettle(cdp, tile) {
  await cdp.evalExpr(`(async () => {
    const reader = window.TongjianReader;
    const st = reader.getState();
    const targetVol = ${tile.volume};
    const targetUrl = ${JSON.stringify(tile.volUrl)};
    const targetId = ${JSON.stringify(tile.beatId)};
    const targetIdx = ${tile.beatIndex};

    if (st.volumeNumber !== targetVol || st.volumeUrl !== targetUrl) {
      await reader.loadVolumeByUrl(targetUrl, {
        initialIndex: targetIdx,
        targetBeatId: targetId,
        syncMap: true,
        persist: false,
        syncUrl: true,
      });
    } else if (!st.currentBeat || st.currentBeat.id !== targetId) {
      reader.selectBeat(targetIdx, {
        syncMap: true,
        persist: false,
        syncUrl: true,
      });
    }
  })()`);

  for (let i = 0; i < 80; i++) {
    const matched = await cdp.evalExpr(`(() => {
      const rSt = window.TongjianReader && window.TongjianReader.getState();
      const oSt = window.TongjianOverlay && window.TongjianOverlay.getState();
      return Boolean(
        rSt &&
        rSt.currentBeat &&
        rSt.currentBeat.id === ${JSON.stringify(tile.beatId)} &&
        oSt &&
        oSt.mounted === true &&
        oSt.beatId === ${JSON.stringify(tile.beatId)}
      );
    })()`);
    if (matched) break;
    if (i === 79) {
      throw new Error(`Timed out waiting for beat ${tile.beatId} overlay to mount`);
    }
    await sleep(80);
  }

  await cdp.evalExpr(`(async () => {
    if (window.TongjianPersonDrawer && typeof window.TongjianPersonDrawer.closePerson === 'function') {
      window.TongjianPersonDrawer.closePerson();
    }
    if (window.TongjianFactionDrawer && typeof window.TongjianFactionDrawer.closeFaction === 'function') {
      window.TongjianFactionDrawer.closeFaction();
    }
    if (window.atlasApp && typeof window.atlasApp.closePersonChronicle === 'function') {
      window.atlasApp.closePersonChronicle();
    }
    if (window.TongjianReader) {
      if (typeof window.TongjianReader.closeHuPopover === 'function') {
        window.TongjianReader.closeHuPopover();
      }
      if (
        window.TongjianReader.getState().collapsed &&
        typeof window.TongjianReader.setCollapsed === 'function'
      ) {
        window.TongjianReader.setCollapsed(false);
      }
    }
    for (const viewId of ['tj-person-view', 'tj-faction-view']) {
      const el = document.getElementById(viewId);
      if (el && !el.classList.contains('is-hidden')) {
        el.classList.add('is-hidden');
      }
    }
    const readerScroll = document.getElementById('tj-reader-scroll');
    if (readerScroll) readerScroll.scrollTop = 0;

    const app = window.atlasApp;
    const waitCameraIdle = async () => {
      const start = performance.now();
      while (performance.now() - start < 1100) {
        const busy = Boolean(app && (app.flyRaf || app._camRaf !== null || app._cameraSettleTimer));
        if (!busy) break;
        await new Promise((r) => setTimeout(r, 40));
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    };
    await waitCameraIdle();
  })()`);

  await sleep(SETTLE_MS);

  await cdp.evalExpr(`(async () => {
    const app = window.atlasApp;
    const start = performance.now();
    while (performance.now() - start < 900) {
      const busy = Boolean(app && (app.flyRaf || app._camRaf !== null || app._cameraSettleTimer));
      if (!busy) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  })()`);
}

async function measureSvgLabelOverlaps(cdp) {
  return cdp.evalExpr(`(() => {
    const items = Array.from(document.querySelectorAll('#tongjian-overlay rect.tj-ov-chip-bg'))
      .filter((el) => {
        const g = el.closest('g');
        return !(g && g.classList.contains('is-lod-hidden'));
      })
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 1 && r.height > 1);
    let overlaps = 0;
    for (let a = 0; a < items.length; a++) {
      for (let b = a + 1; b < items.length; b++) {
        const ra = items[a];
        const rb = items[b];
        const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (ox > 1.5 && oy > 1.5) overlaps++;
      }
    }
    return overlaps;
  })()`);
}

async function stitchContactSheet(cdp, capturedTiles, cols, vols, outPath) {
  const { tileW, tileH, headerH, pad, topBannerH } = SHEET_LAYOUT;
  const effectiveCols = Math.min(cols, Math.max(1, capturedTiles.length));
  const rows = Math.ceil(capturedTiles.length / effectiveCols);
  const canvasW = effectiveCols * tileW + (effectiveCols + 1) * pad;
  const canvasH = topBannerH + rows * (headerH + tileH) + (rows + 1) * pad;
  const totalOverlaps = capturedTiles.reduce((sum, t) => sum + t.overlaps, 0);
  const mainTitle = `游目通鉴 · 战役舆图抽检拼贴 · ${formatVolSpan(vols)}（共${capturedTiles.length}景）`;

  await navigateAndWaitLoad(cdp, 'about:blank');

  await cdp.evalExpr(`(() => {
    const canvas = document.createElement('canvas');
    canvas.width = ${canvasW};
    canvas.height = ${canvasH};
    const ctx = canvas.getContext('2d');
    const fontStack = '"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", sans-serif';

    const drawRoundedRect = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    const truncateText = (text, maxW) => {
      if (ctx.measureText(text).width <= maxW) return text;
      let s = text;
      while (s.length > 1 && ctx.measureText(s + '…').width > maxW) {
        s = s.slice(0, -1);
      }
      return s + '…';
    };

    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(0, 0, ${canvasW}, ${canvasH});

    ctx.fillStyle = '#ebe3d5';
    ctx.fillRect(0, 0, ${canvasW}, ${topBannerH});
    ctx.fillStyle = '#9e352b';
    ctx.fillRect(0, 0, ${canvasW}, 3);
    ctx.fillStyle = 'rgba(43, 38, 34, 0.18)';
    ctx.fillRect(0, ${topBannerH - 1}, ${canvasW}, 1);

    const totalOverlaps = ${totalOverlaps};
    const summaryText = totalOverlaps === 0 ? '全检 0重叠' : '检出 ' + totalOverlaps + '重叠';
    ctx.font = '700 13px ' + fontStack;
    const badgeW = Math.ceil(ctx.measureText(summaryText).width) + 20;
    const badgeH = 26;
    const badgeX = ${canvasW - pad} - badgeW;
    const badgeY = Math.round((${topBannerH} - badgeH) / 2) + 1;
    drawRoundedRect(badgeX, badgeY, badgeW, badgeH, 5);
    ctx.fillStyle = totalOverlaps === 0 ? '#166534' : '#b91c1c';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(summaryText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);

    ctx.textAlign = 'left';
    ctx.font = '700 19px ' + fontStack;
    ctx.fillStyle = '#241e19';
    const maxTitleW = Math.max(200, badgeX - ${pad * 2});
    ctx.fillText(truncateText(${JSON.stringify(mainTitle)}, maxTitleW), ${pad}, Math.round(${topBannerH} / 2) + 2);

    window.__tjSheet = { canvas, ctx, fontStack, drawRoundedRect, truncateText };
  })()`);

  for (let idx = 0; idx < capturedTiles.length; idx++) {
    const tile = capturedTiles[idx];
    const col = idx % effectiveCols;
    const row = Math.floor(idx / effectiveCols);
    const x = pad + col * (tileW + pad);
    const y = topBannerH + pad + row * (headerH + tileH + pad);
    const yearStr = formatYearLabel(tile.year);
    const leftTitle = `卷${tile.volume} · ${yearStr} · ${tile.shortTitle}`;
    const statsLabel = `${tile.arrows}箭头/${tile.patches}光晕`;
    const overlapLabel = `${tile.overlaps}重叠`;

    await cdp.evalExpr(`(async () => {
      const { ctx, fontStack, drawRoundedRect, truncateText } = window.__tjSheet;
      const x = ${x};
      const y = ${y};
      const tileW = ${tileW};
      const tileH = ${tileH};
      const headerH = ${headerH};
      const cardH = headerH + tileH;

      ctx.save();
      ctx.shadowColor = 'rgba(36, 30, 25, 0.16)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, tileW, cardH);
      ctx.restore();

      ctx.fillStyle = '#241f1b';
      ctx.fillRect(x, y, tileW, headerH);

      const hasOverlap = ${tile.overlaps > 0 ? 'true' : 'false'};
      ctx.font = '700 12.5px ' + fontStack;
      const pillText = ${JSON.stringify(overlapLabel)};
      const pillW = Math.ceil(ctx.measureText(pillText).width) + 16;
      const pillH = 22;
      const pillX = x + tileW - 10 - pillW;
      const pillY = y + Math.round((headerH - pillH) / 2);
      drawRoundedRect(pillX, pillY, pillW, pillH, 4);
      ctx.fillStyle = hasOverlap ? '#dc2626' : '#15803d';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2 + 0.5);

      const statsText = ${JSON.stringify(statsLabel)};
      ctx.font = '500 12.5px ' + fontStack;
      ctx.fillStyle = '#d6cbb8';
      ctx.textAlign = 'right';
      const statsRightX = pillX - 8;
      ctx.fillText(statsText, statsRightX, y + headerH / 2 + 0.5);
      const statsW = ctx.measureText(statsText).width;

      ctx.font = '600 13.5px ' + fontStack;
      ctx.fillStyle = '#f6f1e7';
      ctx.textAlign = 'left';
      const maxLeftW = Math.max(120, statsRightX - statsW - (x + 12) - 10);
      ctx.fillText(truncateText(${JSON.stringify(leftTitle)}, maxLeftW), x + 12, y + headerH / 2 + 0.5);

      const img = new Image();
      const loaded = new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Failed to decode tile PNG'));
      });
      img.src = 'data:image/png;base64,' + ${JSON.stringify(tile.pngBase64)};
      await loaded;
      if (typeof img.decode === 'function') {
        try {
          await img.decode();
        } catch (_) {}
      }

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, x, y + headerH, tileW, tileH);
      ctx.restore();

      ctx.strokeStyle = 'rgba(36, 30, 25, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, tileW - 1, cardH - 1);
    })()`);
  }

  const totalLen = await cdp.evalExpr(`(() => {
    const dataUrl = window.__tjSheet.canvas.toDataURL('image/png');
    const prefix = 'data:image/png;base64,';
    window.__tjSheetBase64 = dataUrl.startsWith(prefix) ? dataUrl.slice(prefix.length) : dataUrl;
    return window.__tjSheetBase64.length;
  })()`);

  const chunkSize = 2_000_000;
  const parts = [];
  for (let offset = 0; offset < totalLen; offset += chunkSize) {
    const chunk = await cdp.evalExpr(
      `window.__tjSheetBase64.slice(${offset}, ${offset + chunkSize})`
    );
    parts.push(chunk);
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(parts.join(''), 'base64'));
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

async function main() {
  const startMs = Date.now();
  const opts = parseArgs(process.argv.slice(2));
  const selected = selectCampaignBeats(opts.vols, opts.perVol);
  const cols = opts.cols !== null ? opts.cols : selected.length <= 4 ? 2 : 3;

  const browserBin = detectBrowserExecutable();
  const cdpPort = await findFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tongjian-sheet-'));
  const { server, port: boundHttpPort } = await startStaticServer(opts.port);
  const baseUrl = `http://127.0.0.1:${boundHttpPort}`;

  const chrome = spawn(
    browserBin,
    [
      '--headless=new',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDataDir}`,
      `--window-size=${VIEWPORT_W},${VIEWPORT_H}`,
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
    if (!target) {
      throw new Error(`Failed to attach to headless Chrome CDP on port ${cdpPort}`);
    }

    cdp = new CDPClient(target.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT_W,
      height: VIEWPORT_H,
      deviceScaleFactor: 1,
      mobile: false,
    });

    await navigateAndWaitLoad(cdp, `${baseUrl}/#beat=${encodeURIComponent(selected[0].beatId)}`);
    await waitForAppBoot(cdp);

    const captured = [];
    for (const tile of selected) {
      await switchToBeatAndSettle(cdp, tile);
      const overlaps = await measureSvgLabelOverlaps(cdp);
      const pngBase64 = await cdp.capturePngBase64();
      captured.push({
        ...tile,
        overlaps,
        pngBase64,
      });
    }

    await stitchContactSheet(cdp, captured, cols, opts.vols, opts.out);

    const totalOverlaps = captured.reduce((sum, t) => sum + t.overlaps, 0);
    const summary = {
      out: opts.out,
      tiles: captured.map((t) => ({
        volume: t.volume,
        beatId: t.beatId,
        year: t.year,
        shortTitle: t.shortTitle,
        arrows: t.arrows,
        patches: t.patches,
        places: t.places,
        score: t.score,
        overlaps: t.overlaps,
      })),
      totalOverlaps,
      elapsedMs: Date.now() - startMs,
    };
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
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

main().catch((err) => {
  process.stderr.write(`ERROR: ${err && err.stack ? err.stack : err}\n`);
  process.exit(1);
});
