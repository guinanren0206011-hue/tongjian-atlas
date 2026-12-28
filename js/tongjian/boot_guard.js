// Anti-wrapper guard & Simplified Chinese locale lock:
// 1. Forces Simplified Chinese ('zh') before js/app.js boots (ignoring legacy ?lang= params).
// 2. Hard-blocks unauthorized mini-program <web-view> shells and non-embed cross-origin iframes
//    before heavy atlas assets download. Normal social in-app browsers, same-origin iframes,
//    standalone deployments, and ?embed=1 embeds are allowed.
(function () {
  function enforceSimplifiedChineseLocale() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage && typeof localStorage.setItem === 'function') {
        localStorage.setItem('jiangshan_locale', 'zh');
      }
    } catch (_) {}
    try {
      if (
        typeof location !== 'undefined' &&
        location &&
        typeof location.search === 'string' &&
        /[?&]lang=/i.test(location.search) &&
        typeof URLSearchParams === 'function' &&
        typeof history !== 'undefined' &&
        history &&
        typeof history.replaceState === 'function'
      ) {
        var params = new URLSearchParams(location.search);
        var keysToDelete = [];
        params.forEach(function (_, k) {
          if (String(k).toLowerCase() === 'lang') keysToDelete.push(k);
        });
        if (keysToDelete.length > 0) {
          for (var i = 0; i < keysToDelete.length; i++) {
            params.delete(keysToDelete[i]);
          }
          var qs = params.toString().replace(/%2C/gi, ',');
          var nextUrl = (location.pathname || '') + (qs ? '?' + qs : '') + (location.hash || '');
          history.replaceState(history.state || null, '', nextUrl);
        }
      }
    } catch (_) {}
  }

  enforceSimplifiedChineseLocale();

  var OFFICIAL_ORIGIN = 'https://youmutongjian.top/';
  var OFFICIAL_HOSTS = {
    'youmutongjian.top': 1,
    'www.youmutongjian.top': 1,
    localhost: 1,
    '127.0.0.1': 1,
    '[::1]': 1,
    '::1': 1,
    '': 1,
  };
  var MINI_UA_RE = /miniprogram|toutiaomicroapp|bytedancemicroapp|ksmicroapp|swan\/|smartprogram|finclip/i;
  var MINI_REF_RE = /(?:^|\/\/)(?:servicewechat\.com|tmaservice\.developer\.toutiao\.com|appservice\.qq\.com|smartprogram\.baidu\.com|mapp\.alipay\.com|service\.kuaishou\.com)(?:\/|:|$)/i;
  var EMBED_PARAM_RE = /[?&]embed=1(?:&|$)/i;

  function isOfficialHost(hostname, protocol) {
    if (String(protocol || '').toLowerCase() === 'file:') return true;
    var host = String(hostname || '').toLowerCase().replace(/\.$/, '');
    return Boolean(OFFICIAL_HOSTS[host]);
  }

  function buildOfficialUrl(search) {
    var raw = String(search || '');
    if (!raw || raw === '?') return OFFICIAL_ORIGIN;
    try {
      var q = new URLSearchParams(raw);
      ['embed', 'from', 'to', 'lock', 'autoplay', 'lang'].forEach(function (k) { q.delete(k); });
      var qs = q.toString().replace(/%2C/gi, ',');
      return OFFICIAL_ORIGIN + (qs ? '?' + qs : '');
    } catch (_) {
      return OFFICIAL_ORIGIN;
    }
  }

  function detectWrapperContext(env) {
    var e = env || {};
    var ua = String(e.ua || '');
    var ref = String(e.referrer || '');
    var wxEnv = String(e.wxjsEnv || '').toLowerCase();
    var search = String(e.search || '');
    if (
      MINI_UA_RE.test(ua) ||
      wxEnv === 'miniprogram' ||
      MINI_REF_RE.test(ref) ||
      Boolean(e.miniProgramBridge)
    ) {
      return { kind: 'miniprogram', mode: 'block' };
    }
    if (Boolean(e.inIframe) && !e.sameOriginTop && !EMBED_PARAM_RE.test(search)) {
      return { kind: 'iframe', mode: 'block' };
    }
    return null;
  }

  function snapshotEnv() {
    var inIframe = false;
    var sameOriginTop = true;
    try {
      inIframe = window.self !== window.top;
      if (inIframe) {
        sameOriginTop = window.top.location.origin === location.origin;
      }
    } catch (_) {
      inIframe = true;
      sameOriginTop = false;
    }
    var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    var bridge = false;
    try {
      bridge = Boolean(
        (window.tt && window.tt.miniProgram) ||
        (window.swan && window.swan.webView) ||
        (window.qq && window.qq.miniProgram) ||
        (window.ks && window.ks.miniProgram) ||
        (/AlipayClient|AliApp/i.test(ua) && window.my && typeof window.my.navigateTo === 'function')
      );
    } catch (_) {}
    return {
      ua: ua,
      referrer: (typeof document !== 'undefined' && document.referrer) || '',
      hostname: (typeof location !== 'undefined' && location.hostname) || '',
      protocol: (typeof location !== 'undefined' && location.protocol) || '',
      search: (typeof location !== 'undefined' && location.search) || '',
      inIframe: inIframe,
      sameOriginTop: sameOriginTop,
      wxjsEnv: window.__wxjs_environment || '',
      miniProgramBridge: bridge,
    };
  }

  function guardLocale() {
    return 'zh';
  }

  function copyText(text, btn, copiedLabel, origLabel) {
    var done = function () {
      if (!btn) return;
      btn.textContent = copiedLabel;
      btn.classList.add('is-copied');
      setTimeout(function () {
        btn.textContent = origLabel;
        btn.classList.remove('is-copied');
      }, 2200);
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
      return;
    }
    fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (_) {}
  }

  function mountGuardUi(verdict) {
    if (!verdict || typeof document === 'undefined' || !document.body) return;
    var officialUrl = buildOfficialUrl(typeof location !== 'undefined' ? location.search : '');
    var copy = {
      seal: '游目通鉴',
      miniTitle: '当前为非官方小程序搬运',
      miniDesc: '《游目通鉴》目前仅提供免费网页版，未授权任何小程序或第三方收费应用。为保障完整伴读与地图体验，请访问官方网址：',
      iframeTitle: '请直接访问《游目通鉴》官方网址',
      iframeDesc: '完整版《游目通鉴》仅在官方网页提供免费交互体验。请直接访问官方网址浏览：',
      copyBtn: '复制官方网址',
      copied: '已复制',
      openBtn: '前往官方网址打开',
      miniHint: '复制后请粘贴到手机浏览器（Safari / Chrome）打开',
      iframeHint: '博客、Notion 或课程站如需合法嵌入地图，请在链接中添加 ?embed=1 参数',
      mirrorMsg: '非官方镜像站点 · 《游目通鉴》官方网址：youmutongjian.top（免费开源，切勿付费）',
      mirrorOpen: '访问官网',
      mirrorCopy: '复制链接',
    };

    if (verdict.mode === 'block') {
      if (document.getElementById('wrapper-guard-overlay')) return;
      var existingBanner = document.getElementById('official-source-banner');
      if (existingBanner && existingBanner.parentNode) existingBanner.parentNode.removeChild(existingBanner);
      document.documentElement.classList.remove('has-mirror-banner');
      document.documentElement.classList.add('is-wrapper-blocked');
      if (window.atlasApp && typeof window.atlasApp.stopAutoplay === 'function') {
        try { window.atlasApp.stopAutoplay(); } catch (_) {}
      }
      var overlay = document.createElement('div');
      overlay.id = 'wrapper-guard-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      var card = document.createElement('div');
      card.className = 'guard-card';

      var seal = document.createElement('div');
      seal.className = 'guard-seal';
      seal.textContent = copy.seal;
      card.appendChild(seal);

      var h1 = document.createElement('h1');
      h1.className = 'guard-title';
      h1.textContent = verdict.kind === 'miniprogram' ? copy.miniTitle : copy.iframeTitle;
      card.appendChild(h1);

      var p = document.createElement('p');
      p.className = 'guard-desc';
      p.textContent = verdict.kind === 'miniprogram' ? copy.miniDesc : copy.iframeDesc;
      card.appendChild(p);

      var urlBox = document.createElement('div');
      urlBox.className = 'guard-url';
      urlBox.textContent = officialUrl;
      card.appendChild(urlBox);

      var actions = document.createElement('div');
      actions.className = 'guard-actions';
      if (verdict.kind === 'iframe') {
        var openLink = document.createElement('a');
        openLink.className = 'guard-btn guard-btn-primary';
        openLink.href = officialUrl;
        openLink.target = '_top';
        openLink.rel = 'noopener';
        openLink.textContent = copy.openBtn;
        actions.appendChild(openLink);
      }
      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = verdict.kind === 'miniprogram' ? 'guard-btn guard-btn-primary' : 'guard-btn guard-btn-secondary';
      copyBtn.textContent = copy.copyBtn;
      copyBtn.addEventListener('click', function () {
        copyText(officialUrl, copyBtn, copy.copied, copy.copyBtn);
      });
      actions.appendChild(copyBtn);
      card.appendChild(actions);

      var hint = document.createElement('p');
      hint.className = 'guard-hint';
      hint.textContent = verdict.kind === 'miniprogram' ? copy.miniHint : copy.iframeHint;
      card.appendChild(hint);
      overlay.appendChild(card);
      document.body.appendChild(overlay);
      return;
    }

    if (verdict.mode === 'banner') {
      if (document.getElementById('official-source-banner') || document.getElementById('wrapper-guard-overlay')) return;
      document.documentElement.classList.add('has-mirror-banner');
      var bar = document.createElement('div');
      bar.id = 'official-source-banner';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', copy.seal);

      var msg = document.createElement('span');
      msg.className = 'mirror-banner-text';
      msg.textContent = copy.mirrorMsg;
      bar.appendChild(msg);

      var barActions = document.createElement('span');
      barActions.className = 'mirror-banner-actions';

      var go = document.createElement('a');
      go.className = 'mirror-banner-btn mirror-banner-primary';
      go.href = officialUrl;
      go.target = '_blank';
      go.rel = 'noopener';
      go.textContent = copy.mirrorOpen;
      barActions.appendChild(go);

      var cp = document.createElement('button');
      cp.type = 'button';
      cp.className = 'mirror-banner-btn';
      cp.textContent = copy.mirrorCopy;
      cp.addEventListener('click', function () {
        copyText(officialUrl, cp, copy.copied, copy.mirrorCopy);
      });
      barActions.appendChild(cp);

      bar.appendChild(barActions);
      document.body.insertBefore(bar, document.body.firstChild);
    }
  }

  function enforceMirrorSeo(officialUrl) {
    try {
      if (typeof document === 'undefined') return;
      var targetUrl = officialUrl || OFFICIAL_ORIGIN;
      var robotsEls = typeof document.querySelectorAll === 'function'
        ? document.querySelectorAll('meta[name="robots"], meta[name="ROBOTS"]')
        : null;
      if (robotsEls && robotsEls.length > 0) {
        robotsEls[0].setAttribute('content', 'noindex, nofollow');
        for (var i = 1; i < robotsEls.length; i++) {
          if (robotsEls[i] && robotsEls[i].parentNode) {
            robotsEls[i].parentNode.removeChild(robotsEls[i]);
          }
        }
      } else if (document.head && typeof document.createElement === 'function') {
        var meta = document.createElement('meta');
        meta.setAttribute('name', 'robots');
        meta.setAttribute('content', 'noindex, nofollow');
        document.head.appendChild(meta);
      }
      var canonEl = (typeof document.getElementById === 'function' && document.getElementById('lnk-canonical')) ||
        (typeof document.querySelector === 'function' && document.querySelector('link[rel="canonical"]'));
      if (canonEl && typeof canonEl.setAttribute === 'function') {
        canonEl.setAttribute('href', targetUrl);
      }
      var ogUrlEl = (typeof document.getElementById === 'function' && document.getElementById('og-url')) ||
        (typeof document.querySelector === 'function' && document.querySelector('meta[property="og:url"]'));
      if (ogUrlEl && typeof ogUrlEl.setAttribute === 'function') {
        ogUrlEl.setAttribute('content', targetUrl);
      }
    } catch (_) {}
  }

  function applyGuard() {
    var verdict = detectWrapperContext(snapshotEnv());
    if (!verdict) return null;
    var mirrorOfficialUrl = '';
    if (verdict.kind === 'mirror') {
      mirrorOfficialUrl = buildOfficialUrl(typeof location !== 'undefined' ? location.search : '');
      enforceMirrorSeo(mirrorOfficialUrl);
      window.__ATLAS_OFFICIAL_ORIGIN = OFFICIAL_ORIGIN;
      window.__ATLAS_MIXINS = window.__ATLAS_MIXINS || [];
      if (!window.__ATLAS_MIRROR_MIXIN_ADDED) {
        window.__ATLAS_MIRROR_MIXIN_ADDED = true;
        window.__ATLAS_MIXINS.push(function (Controller) {
          if (!Controller || !Controller.prototype || typeof Controller.prototype._embedOpenUrl !== 'function') return;
          var origOpenUrl = Controller.prototype._embedOpenUrl;
          Controller.prototype._embedOpenUrl = function () {
            var url = origOpenUrl.call(this);
            var qIdx = url.indexOf('?');
            return OFFICIAL_ORIGIN + (qIdx >= 0 ? url.slice(qIdx) : '');
          };
        });
      }
    }
    if (verdict.mode === 'block') {
      window.__ATLAS_GUARD_BLOCKED = verdict.kind;
      if (!window.atlasApp) window.atlasApp = { __guardBlocked: true };
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.classList.add('is-wrapper-blocked');
      }
    }
    if (typeof document !== 'undefined') {
      if (document.body) {
        if (verdict.kind === 'mirror') enforceMirrorSeo(mirrorOfficialUrl);
        mountGuardUi(verdict);
      } else {
        document.addEventListener('DOMContentLoaded', function () {
          if (verdict.kind === 'mirror') enforceMirrorSeo(mirrorOfficialUrl);
          mountGuardUi(verdict);
        }, { once: true });
      }
    }
    return verdict;
  }

  window.__ATLAS_WRAPPER_GUARD = {
    OFFICIAL_ORIGIN: OFFICIAL_ORIGIN,
    isOfficialHost: isOfficialHost,
    buildOfficialUrl: buildOfficialUrl,
    detectWrapperContext: detectWrapperContext,
    enforceMirrorSeo: enforceMirrorSeo,
    enforceSimplifiedChineseLocale: enforceSimplifiedChineseLocale,
    applyGuard: applyGuard,
  };

  applyGuard();
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('WeixinJSBridgeReady', applyGuard, false);
  }
})();
