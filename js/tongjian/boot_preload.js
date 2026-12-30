// Deep links (?year=, ?place=, …) hide the Warring States placeholder text until js/app.js
// jumps and loads the target dynasty's snapshot chunk. The relief image waits too (see the
// script after #atlas-svg), so the borders arrive first.
// Also preloads the active Tongjian volume JSON + era-primary person shard as early as <head>
// (never preloads beats_index.json eagerly on cold boot — it hydrates lazily on demand).
(function () {
  if (window.__ATLAS_GUARD_BLOCKED) return;

  function isConstrainedNet() {
    var conn = navigator && (navigator.connection || navigator.mozConnection || navigator.webkitConnection);
    if (!conn) return false;
    if (conn.saveData) return true;
    return /(?:^|slow-)2g/i.test(String(conn.effectiveType || ''));
  }

  var VOLUME_YEAR_RANGES = [
    [1, -403, -369],
    [2, -368, -321],
    [3, -320, -298],
    [4, -297, -273],
    [5, -272, -256],
    [6, -255, -228],
    [7, -227, -209],
    [8, -208, -207],
    [9, -206, -205],
    [10, -204, -203],
    [11, -202, -200],
    [12, -199, -188],
    [13, -187, -178],
    [14, -177, -170],
    [15, -169, -155],
    [16, -154, -141],
    [17, -140, -134],
    [18, -133, -125],
    [19, -124, -119],
    [20, -118, -110],
    [21, -109, -99],
    [22, -98, -87],
    [23, -86, -75],
    [24, -74, -68],
    [25, -67, -62],
    [26, -61, -59],
    [27, -58, -49],
    [28, -48, -42],
    [29, -41, -33],
    [30, -32, -23],
    [31, -22, -14],
    [32, -13, -8],
    [33, -7, -6],
    [34, -5, -3],
    [35, -2, 2],
    [36, 3, 8],
    [37, 9, 14],
    [38, 15, 22],
    [39, 23, 24],
    [40, 25, 26],
    [41, 27, 29],
    [42, 30, 35],
    [43, 36, 46],
    [44, 47, 60],
    [45, 61, 75],
    [46, 76, 84],
    [47, 85, 91],
    [48, 92, 105],
    [49, 106, 115],
    [50, 116, 124],
    [51, 125, 133],
    [52, 134, 145],
    [53, 146, 156],
    [54, 157, 163],
    [55, 164, 166],
    [56, 167, 171],
    [57, 172, 180],
    [58, 181, 187],
    [59, 188, 190],
    [60, 191, 193],
    [61, 194, 195],
    [62, 196, 198],
    [63, 199, 200],
    [64, 201, 205],
    [65, 206, 208],
    [66, 209, 213],
    [67, 214, 216],
    [68, 217, 219],
    [69, 220, 222],
    [70, 223, 227],
    [71, 228, 230],
    [72, 231, 234],
    [73, 235, 237],
    [74, 238, 245],
    [75, 246, 252],
    [76, 253, 255],
    [77, 256, 261],
    [78, 262, 264],
    [79, 265, 272],
    [80, 273, 279],
    [81, 280, 288],
    [82, 289, 298],
    [83, 299, 300],
    [84, 301, 302],
    [85, 303, 304],
    [86, 305, 308],
    [87, 309, 311],
    [88, 312, 313],
    [89, 314, 316],
    [90, 317, 318],
    [91, 319, 321],
    [92, 322, 323],
    [93, 324, 327],
    [94, 328, 331],
  ];

  function resolveVolFromYear(y) {
    if (typeof y !== 'number' || !isFinite(y) || y === 0) return null;
    for (var i = 0; i < VOLUME_YEAR_RANGES.length; i++) {
      var r = VOLUME_YEAR_RANGES[i];
      if (y >= r[1] && y <= r[2]) return r[0];
    }
    return null;
  }

  function extractUrlHints(raw) {
    var s = String(raw || '');
    var out = { beatVol: null, vol: null, year: null };
    var mb = s.match(/(?:^|[?#&])beat=tj_v0*(\d+)_/i);
    if (mb) out.beatVol = parseInt(mb[1], 10);
    var mv = s.match(/(?:^|[?#&])vol=0*(\d+)(?:&|$)/i);
    if (mv) out.vol = parseInt(mv[1], 10);
    var my = s.match(/(?:^|[?#&])year=([+-]?\d+)(?:&|$)/i);
    if (my) {
      var yv = parseInt(my[1], 10);
      if (yv !== 0 && !isNaN(yv)) out.year = yv;
    }
    return out;
  }

  function detectBootVolume() {
    var fromHash = extractUrlHints(location.hash);
    var fromSearch = extractUrlHints(location.search);
    if (fromHash.beatVol >= 1 && fromHash.beatVol <= 294) return fromHash.beatVol;
    if (fromSearch.beatVol >= 1 && fromSearch.beatVol <= 294) return fromSearch.beatVol;
    if (fromHash.vol >= 1 && fromHash.vol <= 294) return fromHash.vol;
    if (fromSearch.vol >= 1 && fromSearch.vol <= 294) return fromSearch.vol;
    var urlYear = fromHash.year !== null ? fromHash.year : fromSearch.year;
    if (urlYear !== null) {
      var yrVol = resolveVolFromYear(urlYear);
      return yrVol !== null ? yrVol : 1;
    }
    try {
      var raw = window.localStorage && window.localStorage.getItem('tongjian_reader_state_v1');
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1) {
          if (typeof parsed.beatId === 'string') {
            var msb = parsed.beatId.match(/^tj_v0*(\d+)_/i);
            if (msb) {
              var bv = parseInt(msb[1], 10);
              if (bv >= 1 && bv <= 294) return bv;
            }
          }
          if (typeof parsed.volumeUrl === 'string') {
            var msu = parsed.volumeUrl.match(/^data\/tongjian\/vol_0*(\d+)\.json$/i);
            if (msu) {
              var uv = parseInt(msu[1], 10);
              if (uv >= 1 && uv <= 294) return uv;
            }
          }
        }
      }
    } catch (_) {}
    return 1;
  }

  function appendJsonPreload(relPath, versions) {
    var ver = versions && versions[relPath];
    if (!ver) return;
    var lnk = document.createElement('link');
    lnk.rel = 'preload';
    lnk.as = 'fetch';
    lnk.crossOrigin = 'anonymous';
    lnk.href = relPath + '?v=' + ver;
    document.head.appendChild(lnk);
  }

  var assetVersions = window.TONGJIAN_ASSET_VERSIONS;
  if (!isConstrainedNet() && assetVersions && typeof assetVersions === 'object') {
    var initVol = detectBootVolume();
    var pad3 = String(initVol);
    while (pad3.length < 3) pad3 = '0' + pad3;
    var volPath = 'data/tongjian/vol_' + pad3 + '.json';
    if (!assetVersions[volPath]) {
      initVol = 1;
      volPath = 'data/tongjian/vol_001.json';
    }
    appendJsonPreload(volPath, assetVersions);
    if (initVol >= 1 && initVol <= 5) {
      appendJsonPreload('data/tongjian/persons_zhanguo.json', assetVersions);
    } else if (initVol === 6 || initVol === 7) {
      appendJsonPreload('data/tongjian/persons_zhanguo.json', assetVersions);
      appendJsonPreload('data/tongjian/persons_qinhan.json', assetVersions);
    } else if (initVol >= 8 && initVol <= 10) {
      appendJsonPreload('data/tongjian/persons_qinhan.json', assetVersions);
    } else if (initVol >= 11 && initVol <= 15) {
      appendJsonPreload('data/tongjian/persons_qinhan.json', assetVersions);
      appendJsonPreload('data/tongjian/persons_xihan.json', assetVersions);
    } else if (initVol >= 16 && initVol <= 37) {
      if (assetVersions['data/tongjian/persons_xihan.json']) {
        appendJsonPreload('data/tongjian/persons_xihan.json', assetVersions);
      } else {
        appendJsonPreload('data/tongjian/persons_qinhan.json', assetVersions);
      }
    } else if (initVol === 38 || initVol === 39) {
      if (assetVersions['data/tongjian/persons_xihan.json']) {
        appendJsonPreload('data/tongjian/persons_xihan.json', assetVersions);
      }
      if (assetVersions['data/tongjian/persons_donghan.json']) {
        appendJsonPreload('data/tongjian/persons_donghan.json', assetVersions);
      }
    } else if (initVol >= 40 && initVol <= 58) {
      if (assetVersions['data/tongjian/persons_donghan.json']) {
        appendJsonPreload('data/tongjian/persons_donghan.json', assetVersions);
      } else if (assetVersions['data/tongjian/persons_xihan.json']) {
        appendJsonPreload('data/tongjian/persons_xihan.json', assetVersions);
      }
    } else if (initVol >= 59 && initVol <= 69) {
      if (assetVersions['data/tongjian/persons_donghan.json']) {
        appendJsonPreload('data/tongjian/persons_donghan.json', assetVersions);
      }
      if (assetVersions['data/tongjian/persons_sanguo.json']) {
        appendJsonPreload('data/tongjian/persons_sanguo.json', assetVersions);
      }
    } else if (initVol >= 70 && initVol <= 76) {
      if (assetVersions['data/tongjian/persons_sanguo.json']) {
        appendJsonPreload('data/tongjian/persons_sanguo.json', assetVersions);
      } else if (assetVersions['data/tongjian/persons_donghan.json']) {
        appendJsonPreload('data/tongjian/persons_donghan.json', assetVersions);
      }
    } else if (initVol >= 77 && initVol <= 80) {
      if (assetVersions['data/tongjian/persons_sanguo.json']) {
        appendJsonPreload('data/tongjian/persons_sanguo.json', assetVersions);
      }
      if (assetVersions['data/tongjian/persons_jinchao.json']) {
        appendJsonPreload('data/tongjian/persons_jinchao.json', assetVersions);
      }
    } else if (initVol >= 81) {
      if (assetVersions['data/tongjian/persons_jinchao.json']) {
        appendJsonPreload('data/tongjian/persons_jinchao.json', assetVersions);
      } else if (assetVersions['data/tongjian/persons_sanguo.json']) {
        appendJsonPreload('data/tongjian/persons_sanguo.json', assetVersions);
      }
    }
  }

  if (/[?&](?:person|event|journey)=/.test(location.search)) {
    var ps = document.createElement('link');
    ps.rel = 'preload';
    ps.as = 'script';
    ps.href = 'js/atlas_person.js?v=1d7b9c26';
    document.head.appendChild(ps);
  }
  if (/[?&](?:place|lng|trace|polity)=/.test(location.search)) {
    var gs = document.createElement('link');
    gs.rel = 'preload';
    gs.as = 'script';
    gs.href = 'js/atlas_genealogy.js?v=ae969788';
    document.head.appendChild(gs);
  }
  if (/[?&](?:place|lng|hover|route)=/.test(location.search)) {
    var api = document.createElement('link');
    api.rel = 'preload';
    api.as = 'script';
    api.href = 'js/atlas_api.js?v=76b75cfa';
    document.head.appendChild(api);
  }
  if (!/[?&](year|place|lng|person|event|journey|trace|q)=/.test(location.search)) {
    // Not a deep link: start the relief image now, as early as a plain <image href> would.
    var relief = document.createElement('link');
    relief.rel = 'preload';
    relief.as = 'image';
    relief.href = 'assets/terrain_relief.webp';
    if (window.innerWidth > 0 && window.innerWidth <= 900) {
      relief.href = 'assets/terrain_relief_mobile.webp';
    }
    document.head.appendChild(relief);
    return;
  }
  var root = document.documentElement;
  root.classList.add('deeplink-boot');
  setTimeout(function () { root.classList.remove('deeplink-boot'); }, 8000);
})();
