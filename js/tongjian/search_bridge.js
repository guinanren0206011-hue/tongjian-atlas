/**
 * Tongjian Atlas Studio — Global Quick Search Bridge (Pure Chinese + Lazy beats_index Hydration)
 * Pure zero-dependency UMD module integrating Tongjian persons, volume beats/Hu-notes,
 * and Warring States / Qin-Han factions into upstream #inp-map-search without editing js/app.js or js/atlas_search.js.
 *
 * Browser: window.TongjianSearchBridge | Node: CommonJS exports for unit testing.
 */
(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianSearchBridge = exported;
    if (root.HistoricalAtlasController && root.HistoricalAtlasController.prototype) {
      exported.hookAtlasSearch(root.HistoricalAtlasController.prototype);
    }
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => exported.mount(), { once: true });
      } else {
        exported.mount();
      }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const CATALOG_DATA =
    typeof module === 'object' && module.exports
      ? require('./catalog_data.js')
      : (root && root.TongjianCatalogData) || null;

  function getCatalogData() {
    return CATALOG_DATA || (root && root.TongjianCatalogData) || null;
  }

  function getLiveBeatsIndex() {
    const cd = getCatalogData();
    return cd && Array.isArray(cd.BEATS_INDEX) ? cd.BEATS_INDEX : [];
  }

  // Fallback Traditional -> Simplified table for queries arriving before js/zh_hant.js loads or in bare Node tests
  const FALLBACK_T =
    '吳齊趙韓晉衛馬張儀孫臏龐鄒軻嘗嬰漢東國傳紀鑑鑒變滅戰遷亂擊敗師諸萬與義樂嚴聶俠澤濁圍殺弒奪歸舉薦讓稱號諡懷肅獻靈廢絕盡並開縣將軍帥從縱橫連遠進還過達邊鄴鄰鄲錯長門關陽陰陳陸陝險隨隱雙離難雲靜順顧領頭題類顯風飛餘驅騎鳴鴻黃點黨龍龜歷書學說論語經禮圖廣勢遊為無舊時會來極權湯濟溫獨現畫異當發眾確種簡約結統絲維綱編練總續羅聯聲聽勝臨興藝節蘇華葉蓋處虛雖見規視觀計認討議記講許設證評識譯試詩誠誅話詳請諾讀調談謀諫謂謹護譽賢責貴資賞賜賴贈趨躍踐蹤跡車軌輕載輩輪輸轉辭辯遺邁後復徵禦據敵數斷條楊傑樹樣橋歡殲殘毀氣匯滿漁濱潛燈災煙燒熱爭愛環璽電監盤禍祿禪積稅穩窮竊競筆糧緊紅納紙級紛細終組綜綠網綿緩締縮績織繞繪罰罷習聰職脅脈腳脫臉艦艱蔣蕭藍藥虜補裝裡製襲觸訂訓訊諱訟訪詐訴詞詔誕詭詢詣該誤誘課誼諜謊諧謁諭讒諮謙譜讚貞負貢財貨貧貪販購貫貳貸貿費賀賊賈賄賦賠賽贊贏趕軒軟較輔輝輯遼違選遜鄧鐵鎮錢銀銅錦鏡鐘閒閩閣闊隊階際隴頁頂項須頓頒頗顏額顛飢飲飯飾飽養館馭駁駐駿驚驟驥魚鳥鳳鵝鶴鷹齒單甌';
  const FALLBACK_S =
    '吴齐赵韩晋卫马张仪孙膑庞邹轲尝婴汉东国传纪鉴鉴变灭战迁乱击败师诸万与义乐严聂侠泽浊围杀弑夺归举荐让称号谥怀肃献灵废绝尽并开县将军帅从纵横连远进还过达边邺邻郸错长门关阳阴陈陆陕险随隐双离难云静顺顾领头题类显风飞余驱骑鸣鸿黄点党龙龟历书学说论语经礼图广势游为无旧时会来极权汤济温独现画异当发众确种简约结统丝维纲编练总续罗联声听胜临兴艺节苏华叶盖处虚虽见规视观计认讨议记讲许设证评识译试诗诚诛话详请诺读调谈谋谏谓谨护誉贤责贵资赏赐赖赠趋跃践踪迹车轨轻载辈轮输转辞辩遗迈后复征御据敌数断条杨杰树样桥欢歼残毁气汇满渔滨潜灯灾烟烧热争爱环玺电监盘祸禄禅积税稳穷窃竞笔粮紧红纳纸级纷细终组综绿网绵缓缔缩绩织绕绘罚罢习聪职胁脉脚脱脸舰艰蒋萧蓝药虏补装里制袭触订训讯讳讼访诈诉词诏诞诡询诣该误诱课谊谍谎谐谒谕谗咨谦谱赞贞负贡财货贫贪贩购贯贰贷贸费贺贼贾贿赋赔赛赞赢赶轩软较辅辉辑辽违选逊邓铁镇钱银铜锦镜钟闲闽阁阔队阶际陇页顶项须顿颁颇颜额颠饥饮饭饰饱养馆驭驳驻骏惊骤骥鱼鸟凤鹅鹤鹰齿单瓯';

  const FALLBACK_T2S_MAP = Object.create(null);
  for (let i = 0; i < FALLBACK_T.length && i < FALLBACK_S.length; i++) {
    if (!FALLBACK_T2S_MAP[FALLBACK_T[i]]) {
      FALLBACK_T2S_MAP[FALLBACK_T[i]] = FALLBACK_S[i];
    }
  }

  const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  function formatChineseNumeral(n) {
    if (!Number.isInteger(n) || n <= 0) return String(n === null || n === undefined ? '' : n);
    if (n < 10) return CN_DIGITS[n];
    if (n < 20) return n === 10 ? '十' : `十${CN_DIGITS[n % 10]}`;
    if (n < 100) {
      const tens = Math.floor(n / 10);
      const ones = n % 10;
      return `${CN_DIGITS[tens]}十${ones ? CN_DIGITS[ones] : ''}`;
    }
    if (n < 1000) {
      const hundreds = Math.floor(n / 100);
      const rem = n % 100;
      if (rem === 0) return `${CN_DIGITS[hundreds]}百`;
      if (rem < 10) return `${CN_DIGITS[hundreds]}百零${CN_DIGITS[rem]}`;
      const tens = Math.floor(rem / 10);
      const ones = rem % 10;
      return `${CN_DIGITS[hundreds]}百${CN_DIGITS[tens]}十${ones ? CN_DIGITS[ones] : ''}`;
    }
    return String(n);
  }

  const FACTION_SEARCH_META = Object.freeze({
    qin: {
      title: '秦国',
      aliases: ['秦', '秦国', '嬴秦', '强秦'],
      capitals: ['咸阳', '栎阳', '雍'],
    },
    chu: {
      title: '楚国',
      aliases: ['楚', '楚国', '荆楚'],
      capitals: ['郢', '陈', '寿春'],
    },
    zhao: {
      title: '赵国',
      aliases: ['赵', '赵国', '三晋'],
      capitals: ['邯郸', '中牟'],
    },
    wei: {
      title: '魏国',
      aliases: ['魏', '魏国', '梁', '梁国', '三晋'],
      capitals: ['安邑', '大梁'],
    },
    han: {
      title: '韩国',
      aliases: ['韩', '韩国', '三晋'],
      capitals: ['阳翟', '新郑'],
    },
    qi: {
      title: '齐国（田齐）',
      aliases: ['齐', '齐国', '田齐', '姜齐'],
      capitals: ['临淄'],
    },
    yan: {
      title: '燕国',
      aliases: ['燕', '燕国'],
      capitals: ['蓟'],
    },
    zhou: {
      title: '东周（周王室）',
      aliases: ['周', '东周', '周王室', '西周公', '东周公'],
      capitals: ['洛邑', '王城'],
    },
    shu: {
      title: '古蜀国',
      aliases: ['蜀', '蜀国', '古蜀', '古蜀国', '开明蜀'],
      capitals: ['成都'],
    },
    ba: {
      title: '巴国',
      aliases: ['巴', '巴国', '巴子国'],
      capitals: ['江州', '阆中'],
    },
    chu_zhangchu: {
      title: '楚（张楚 · 怀王）',
      aliases: ['张楚', '楚（张楚 · 怀王）', '楚怀王熊心', '后楚'],
      capitals: ['陈县', '盱眙', '彭城'],
    },
    chu_xichu: {
      title: '西楚',
      aliases: ['西楚', '西楚霸王', '楚（怀王 · 项羽）'],
      capitals: ['彭城'],
    },
    han_empire: {
      title: '汉（西汉）',
      aliases: ['汉', '汉国', '西汉', '汉朝'],
      capitals: ['南郑', '栎阳', '长安'],
    },
    xiongnu: {
      title: '匈奴',
      aliases: ['匈奴', '冒顿', '单于', '头曼', '白登'],
      capitals: ['龙城', '头曼城'],
      tint: '#6e5238',
    },
    nanyue: {
      title: '南越',
      aliases: ['南越', '南粤', '南越国'],
      capitals: ['番禺'],
    },
    minyue: {
      title: '闽越 / 东瓯',
      aliases: ['闽越', '东瓯', '东越', '无诸', '东海王摇'],
      capitals: ['东冶', '东瓯'],
      tint: '#3a7a6d',
    },
    sanqin: {
      title: '三秦（雍·塞·翟）',
      aliases: ['三秦', '雍王', '塞王', '翟王'],
      capitals: ['废丘', '栎阳', '高奴'],
    },
    dai: {
      title: '赵、代（常山与代）',
      aliases: ['赵代', '赵、代', '代', '代国', '常山', '常山代', '常山、代'],
      capitals: ['代', '襄国', '信都'],
    },
  });

  /* --------------------------------------------------------------------------
     Pure Helpers (deterministic & unit-testable in Node)
     -------------------------------------------------------------------------- */

  function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function applyFallbackT2S(str) {
    if (!str || !/[\u3400-\u9fff]/.test(str)) return str;
    let out = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      out += FALLBACK_T2S_MAP[ch] || ch;
    }
    return out;
  }

  function normalizeQuery(rawQuery, toHans) {
    if (rawQuery === null || rawQuery === undefined) return '';
    let text = String(rawQuery).trim();
    if (!text) return '';
    if (typeof toHans === 'function') {
      try {
        text = String(toHans(text) || text);
      } catch (_) {}
    } else if (
      typeof window !== 'undefined' &&
      window.ZH_HANT_CONV &&
      typeof window.ZH_HANT_CONV.toHans === 'function'
    ) {
      text = window.ZH_HANT_CONV.toHans(text);
    }
    return applyFallbackT2S(text).toLowerCase();
  }

  function foldLatin(str) {
    return String(str || '')
      .toLowerCase()
      .replace(/['’‘`\-_.\s]+/g, '');
  }

  function parseYearQuery(normQuery) {
    if (!normQuery) return null;
    let body = normQuery.trim();
    let isBce = false;
    if (/^(?:公元前|前)\s*/.test(body)) {
      isBce = true;
      body = body.replace(/^(?:公元前|前)\s*/, '');
    } else if (/^公元\s*/.test(body)) {
      body = body.replace(/^公元\s*/, '');
    }
    if (/\s*(?:bce|bc)$/i.test(body)) {
      isBce = true;
      body = body.replace(/\s*(?:bce|bc)$/i, '');
    }
    body = body.replace(/\s*年$/, '').trim();
    if (!/^[+-]?\d{1,4}$/.test(body)) return null;
    let num = Number(body);
    if (!Number.isSafeInteger(num) || num === 0) return null;
    if (isBce && num > 0) num = -num;
    return num;
  }

  function formatYearZh(year) {
    if (!Number.isInteger(year) || year === 0) return '';
    return year < 0 ? `前${-year}` : `${year}`;
  }

  function extractSnippet(rawText, normQ) {
    if (!rawText || !normQ) return '';
    const cleaned = String(rawText)
      .replace(/^【胡三省注】\s*/, '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!cleaned) return '';
    const normClean = applyFallbackT2S(cleaned).toLowerCase();
    const idx = normClean.indexOf(normQ);
    if (idx < 0) return '';
    const start = Math.max(0, idx - 8);
    const end = Math.min(cleaned.length, idx + normQ.length + 18);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < cleaned.length ? '…' : '';
    return `${prefix}${cleaned.slice(start, end)}${suffix}`;
  }

  function buildPersonSearchForms(person) {
    const aliasForms = [];
    const seen = new Set();
    const canonical = typeof person.canonicalName === 'string' ? person.canonicalName.trim() : '';
    const addAlias = (raw, label) => {
      const s = typeof raw === 'string' ? raw.trim() : '';
      if (!s || s === canonical || seen.has(s)) return;
      seen.add(s);
      aliasForms.push({ raw: s, norm: applyFallbackT2S(s).toLowerCase(), label: label || s });
    };

    if (Array.isArray(person.aliases)) {
      for (let i = 0; i < person.aliases.length; i++) {
        const a = person.aliases[i];
        if (typeof a === 'string') addAlias(a, a);
        else if (a && typeof a.name === 'string') addAlias(a.name, a.name);
      }
    }
    if (Array.isArray(person.autoMatchForms)) {
      for (let i = 0; i < person.autoMatchForms.length; i++) {
        addAlias(person.autoMatchForms[i], person.autoMatchForms[i]);
      }
    }
    addAlias(person.courtesyName || person.courtesy, person.courtesyName || person.courtesy);
    addAlias(person.posthumousTitle || person.title, person.posthumousTitle || person.title);

    const idSpaced = person.id ? String(person.id).replace(/_/g, ' ').toLowerCase() : '';

    return {
      canonical,
      canonicalNorm: applyFallbackT2S(canonical).toLowerCase(),
      surnameNorm: applyFallbackT2S(String(person.surname || '').replace(/[（(][^）)]*[）)]/g, '').trim()).toLowerCase(),
      aliasForms,
      idSpaced,
    };
  }

  function searchPersons(normQ, qFold, isAscii, persons) {
    if (!Array.isArray(persons) || !persons.length) return [];
    const hits = [];

    for (let i = 0; i < persons.length; i++) {
      const person = persons[i];
      if (!person || !person.id || !person.canonicalName) continue;
      const forms = buildPersonSearchForms(person);
      let score = 0;
      let matchedSurface = forms.canonical;
      let matchedViaAlias = false;

      if (forms.canonicalNorm === normQ) {
        score = 154;
        matchedSurface = forms.canonical;
      } else {
        const exactAlias = forms.aliasForms.find((a) => a.norm === normQ);
        if (exactAlias) {
          score = 150;
          matchedSurface = exactAlias.raw;
          matchedViaAlias = true;
        }
      }

      if (!score && isAscii && qFold.length >= 3 && forms.idSpaced) {
        if (forms.idSpaced === normQ || foldLatin(forms.idSpaced) === qFold) {
          score = 150;
          matchedSurface = forms.canonical;
        } else if (forms.idSpaced.startsWith(normQ) || foldLatin(forms.idSpaced).startsWith(qFold)) {
          score = 118;
          matchedSurface = forms.canonical;
        }
      }

      if (!score && !isAscii) {
        if (normQ.length >= 2) {
          if (forms.canonicalNorm.startsWith(normQ)) {
            score = 120;
            matchedSurface = forms.canonical;
          } else {
            const prefAlias = forms.aliasForms.find((a) => a.norm.startsWith(normQ));
            if (prefAlias) {
              score = 116;
              matchedSurface = prefAlias.raw;
              matchedViaAlias = true;
            } else if (forms.canonicalNorm.includes(normQ)) {
              score = 108;
              matchedSurface = forms.canonical;
            } else {
              const subAlias = forms.aliasForms.find((a) => a.norm.includes(normQ));
              if (subAlias) {
                score = 106;
                matchedSurface = subAlias.raw;
                matchedViaAlias = true;
              } else if (forms.surnameNorm && forms.surnameNorm === normQ) {
                score = 102;
                matchedSurface = forms.canonical;
              } else {
                const rolesText = Array.isArray(person.roles) ? person.roles.join(' ') : '';
                const summaryText = `${rolesText} ${person.summary || ''} ${person.scholarlyNotes || ''}`;
                if (applyFallbackT2S(summaryText).toLowerCase().includes(normQ)) {
                  score = 64;
                  matchedSurface = forms.canonical;
                }
              }
            }
          }
        } else if (normQ.length === 1 && forms.canonicalNorm.startsWith(normQ)) {
          score = 74;
          matchedSurface = forms.canonical;
        }
      }

      if (score <= 0) continue;

      const factionLbl = person.factionLabel || '';
      const firstRole = Array.isArray(person.roles) && person.roles.length ? person.roles[0] : '';
      const subParts = [];
      if (matchedViaAlias && matchedSurface !== forms.canonical) {
        subParts.push(`别名「${matchedSurface}」`);
      } else if (person.posthumousTitle && person.posthumousTitle !== forms.canonical) {
        subParts.push(person.posthumousTitle);
      } else if (person.courtesyName) {
        subParts.push(`字${person.courtesyName}`);
      }
      if (factionLbl) subParts.push(factionLbl);
      if (firstRole && !factionLbl.includes(firstRole)) subParts.push(firstRole);

      const subZh = subParts.slice(0, 3).join(' · ');

      hits.push({
        tongjianKind: 'tj_person',
        kind: 'person',
        bucket: 'person_era',
        dynasty: { badge: '通鉴', title: '通鉴' },
        titleZh: forms.canonical,
        titleEn: forms.canonical,
        subZh,
        subEn: subZh,
        score,
        personId: person.id,
        canonicalName: forms.canonical,
        matchedSurface,
      });
    }

    return hits;
  }

  function mergeBeatsWithFallback(liveBeats) {
    const beatsIndex = getLiveBeatsIndex();
    const byId = new Map();
    const out = [];
    if (Array.isArray(liveBeats)) {
      for (let i = 0; i < liveBeats.length; i++) {
        const b = liveBeats[i];
        if (!b || !b.id) continue;
        byId.set(b.id, b);
        out.push(b);
      }
    }
    for (let i = 0; i < beatsIndex.length; i++) {
      const fb = beatsIndex[i];
      if (fb && fb.id && !byId.has(fb.id)) {
        out.push(fb);
      }
    }
    return out;
  }

  function searchBeats(normQ, isAscii, queryYear, liveBeats) {
    const beatsIndex = getLiveBeatsIndex();
    const beats = mergeBeatsWithFallback(liveBeats);
    const fbById = new Map();
    for (let i = 0; i < beatsIndex.length; i++) {
      const b = beatsIndex[i];
      if (b && b.id) fbById.set(b.id, b);
    }
    const hits = [];

    for (let i = 0; i < beats.length; i++) {
      const beat = beats[i];
      if (!beat || !beat.id || !beat.title) continue;
      const fb = fbById.get(beat.id) || null;
      const vol = Number.isInteger(beat.volume) ? beat.volume : (fb && fb.volume) || 1;
      const volCn = formatChineseNumeral(vol);
      const yrZh = formatYearZh(beat.year);
      const titleNorm = applyFallbackT2S(beat.title).toLowerCase();
      const titleLead = titleNorm.split(/[：:]/)[0];
      const rawShortTitle =
        (typeof beat.shortTitle === 'string' && beat.shortTitle.trim()) ||
        (fb && typeof fb.shortTitle === 'string' && fb.shortTitle.trim()) ||
        '';
      const shortNorm = rawShortTitle ? applyFallbackT2S(rawShortTitle).toLowerCase() : '';
      const shortParts = shortNorm
        ? shortNorm
            .split(/[·：:]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      const eraNorm = applyFallbackT2S(beat.eraLabel || '').toLowerCase();

      let score = 0;
      let matchContext = '';

      if (queryYear !== null && beat.year === queryYear) {
        score = 140;
      }

      if (!isAscii) {
        if (
          titleNorm === normQ ||
          (titleLead && titleLead === normQ) ||
          (shortNorm && (shortNorm === normQ || shortParts.includes(normQ)))
        ) {
          score = Math.max(score, 154);
        } else if (
          normQ.length >= 2 &&
          (titleNorm.startsWith(normQ) ||
            (shortNorm && (shortNorm.startsWith(normQ) || shortParts.some((p) => p.startsWith(normQ)))))
        ) {
          score = Math.max(score, 144);
        } else if (normQ.length >= 2 && (titleNorm.includes(normQ) || (shortNorm && shortNorm.includes(normQ)))) {
          score = Math.max(score, 134);
        } else if (normQ.length >= 2 && eraNorm && eraNorm.includes(normQ)) {
          score = Math.max(score, 112);
        }

        if (score < 96 && normQ.length >= 2) {
          const placeNames = Array.isArray(beat.places)
            ? beat.places.map((p) => (typeof p === 'string' ? p : p && p.name)).filter(Boolean)
            : [];
          const hitPlace = placeNames.find((pn) => {
            const pNorm = applyFallbackT2S(pn).toLowerCase();
            return pNorm === normQ || (normQ.length >= 2 && pNorm.includes(normQ));
          });
          if (hitPlace) {
            score = Math.max(score, 96);
            matchContext = `涉及「${hitPlace}」`;
          }
        }

        if (score < 78 && normQ.length >= 2 && Array.isArray(beat.segments)) {
          let textHit = '';
          let huHit = '';
          for (let s = 0; s < beat.segments.length; s++) {
            const seg = beat.segments[s];
            if (!seg || typeof seg.content !== 'string') continue;
            if (seg.type === 'text' && !textHit) {
              const sn = extractSnippet(seg.content, normQ);
              if (sn) textHit = sn;
            } else if (seg.type === 'hu_note' && !huHit) {
              const sn = extractSnippet(seg.content, normQ);
              if (sn) huHit = sn;
            }
            if (textHit) break;
          }
          if (textHit) {
            score = Math.max(score, 78);
            matchContext = `原文：${textHit}`;
          } else if (huHit) {
            score = Math.max(score, 76);
            matchContext = `胡注：${huHit}`;
          }
        }

        if (score < 68 && normQ.length >= 2 && typeof beat.translation === 'string') {
          const trSn = extractSnippet(beat.translation, normQ);
          if (trSn) {
            score = Math.max(score, 68);
            matchContext = `译文：${trSn}`;
          }
        }
      }

      if (score <= 0) continue;

      const baseMeta = [yrZh ? `${yrZh}年` : '', beat.eraLabel || `卷${volCn}`].filter(Boolean).join(' · ');
      const subZh = matchContext ? `${yrZh ? `${yrZh}年 · ` : ''}${matchContext}` : baseMeta;

      hits.push({
        tongjianKind: 'tj_beat',
        kind: 'event',
        bucket: 'event',
        dynasty: { badge: `卷${volCn}·${yrZh}`, title: `卷${volCn}` },
        titleZh: beat.title,
        titleEn: beat.title,
        subZh,
        subEn: subZh,
        score,
        beatId: beat.id,
        year: beat.year,
        volumeNumber: vol,
        volumeUrl: beat.volumeUrl || (fb && fb.volumeUrl) || '',
      });
    }

    return hits;
  }

  function searchFactions(normQ, isAscii, factions) {
    if (!Array.isArray(factions) || !factions.length || isAscii) return [];
    const hits = [];

    for (let i = 0; i < factions.length; i++) {
      const fac = factions[i];
      if (!fac) continue;
      const fid = fac.factionId || fac.id;
      if (!fid) continue;
      const meta = FACTION_SEARCH_META[fid] || null;
      const displayTitle = fac.title || fac.name || (meta && meta.title) || fid;
      const titleNorm = applyFallbackT2S(displayTitle).toLowerCase();
      const bareNorm = titleNorm.replace(/[（(][^）)]*[）)]/g, '').trim();

      const primaryTitles = new Set();
      if (titleNorm) primaryTitles.add(titleNorm);
      if (bareNorm) primaryTitles.add(bareNorm);
      const slashParts = bareNorm
        .split(/\s*[/／]\s*/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (let pi = 0; pi < slashParts.length; pi++) {
        primaryTitles.add(slashParts[pi]);
      }
      if (meta && meta.title) {
        const metaTitleNorm = applyFallbackT2S(meta.title).toLowerCase();
        const metaBareNorm = metaTitleNorm.replace(/[（(][^）)]*[）)]/g, '').trim();
        if (metaTitleNorm) primaryTitles.add(metaTitleNorm);
        if (metaBareNorm) primaryTitles.add(metaBareNorm);
      }

      const aliasSet = new Set();
      if (meta && Array.isArray(meta.aliases)) meta.aliases.forEach((a) => aliasSet.add(a));
      if (Array.isArray(fac.aliases)) fac.aliases.forEach((a) => a && aliasSet.add(String(a)));
      if (fac.name) aliasSet.add(String(fac.name));
      const aliases = Array.from(aliasSet);

      const capitalSet = new Set();
      if (meta && Array.isArray(meta.capitals)) meta.capitals.forEach((c) => capitalSet.add(c));
      if (fac.capital) capitalSet.add(String(fac.capital));
      const capitals = Array.from(capitalSet);

      const jsbmList = Array.isArray(fac.jishibenmo) ? fac.jishibenmo : [];

      let score = 0;
      let matchDetail = '';

      if (primaryTitles.has(normQ)) {
        score = normQ.length === 1 ? 106 : 160;
      } else {
        const exactAlias = aliases.find((a) => applyFallbackT2S(a).toLowerCase() === normQ);
        if (exactAlias) {
          if (exactAlias === '三晋') {
            score = 126;
            matchDetail = '三晋之一 · 战国本末与君主世系';
          } else {
            score = normQ.length === 1 ? 106 : 148;
            if (exactAlias !== displayTitle) matchDetail = `又称「${exactAlias}」`;
          }
        } else if (normQ.length >= 2) {
          const matchedChron = jsbmList.find(
            (j) => j && typeof j.title === 'string' && applyFallbackT2S(j.title).toLowerCase().includes(normQ)
          );
          if (matchedChron) {
            score = 130;
            matchDetail = `纪事本末：${matchedChron.title}`;
          } else if (titleNorm.includes(normQ)) {
            score = 114;
          } else {
            const hitCap = capitals.find((c) => applyFallbackT2S(c).toLowerCase() === normQ);
            if (hitCap) {
              score = 84;
              matchDetail = `都城「${hitCap}」`;
            }
          }
        }
      }

      if (score <= 0) continue;

      const chronCount = jsbmList.length;
      const defaultSubZh = chronCount ? `通鉴纪事本末（${chronCount} 篇）与君主世系` : '战国政权本末与君主世系';
      const subZh = matchDetail || defaultSubZh;

      hits.push({
        tongjianKind: 'tj_faction',
        kind: 'polity',
        bucket: 'regime',
        dynasty: { badge: '通鉴', title: '通鉴' },
        titleZh: displayTitle,
        titleEn: displayTitle,
        subZh,
        subEn: subZh,
        score,
        factionId: fid,
      });
    }

    return hits;
  }

  /**
   * Pure search across Tongjian persons, volume beats (+ live BEATS_INDEX), and factions.
   * Returns TongjianSearchEntry[] sorted deterministically by score descending.
   */
  function searchTongjianCatalog(rawQuery, catalog = {}, options = {}) {
    if (options && options.excludedPeople) return [];
    const normQ = normalizeQuery(rawQuery, options && options.toHans);
    if (!normQ) return [];

    const isAscii = /[a-z]/i.test(normQ) && !/[\u3400-\u9fff]/.test(normQ);
    const qFold = isAscii ? foldLatin(normQ) : '';
    const queryYear = parseYearQuery(normQ);

    const persons = Array.isArray(catalog && catalog.persons) ? catalog.persons : [];
    const beats = Array.isArray(catalog && catalog.beats) ? catalog.beats : [];
    const factions = Array.isArray(catalog && catalog.factions) ? catalog.factions : [];

    const personHits = searchPersons(normQ, qFold, isAscii, persons);
    const beatHits = searchBeats(normQ, isAscii, queryYear, beats);
    const factionHits = searchFactions(normQ, isAscii, factions);

    const combined = personHits.concat(beatHits, factionHits);
    const kindOrder = { tj_person: 0, tj_beat: 1, tj_faction: 2 };
    combined.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const ka = kindOrder[a.tongjianKind] ?? 9;
      const kb = kindOrder[b.tongjianKind] ?? 9;
      if (ka !== kb) return ka - kb;
      return String(a.titleZh || '').localeCompare(String(b.titleZh || ''), 'zh-CN');
    });

    return combined;
  }

  /**
   * Deterministically merge Tongjian hits with upstream quick search results.
   * Strips any quiz items, caps Tongjian items when upstream has strong exact matches
   * so queries like "长安" / "李白" stay uncrowded, while keeping Tongjian top hits on top.
   */
  function mergeSearchResults(tongjianItems, upstreamItems, maxResults = 12) {
    const limit = Number.isInteger(maxResults) && maxResults > 0 ? maxResults : 12;
    const rawTj = Array.isArray(tongjianItems) ? tongjianItems : [];
    const rawUp = Array.isArray(upstreamItems) ? upstreamItems : [];

    const tj = [];
    const seenTj = new Set();
    for (let i = 0; i < rawTj.length; i++) {
      const it = rawTj[i];
      if (!it || it.kind === 'quiz') continue;
      const key = `${it.tongjianKind || it.kind}:${it.personId || it.beatId || it.factionId || it.titleZh}`;
      if (seenTj.has(key)) continue;
      seenTj.add(key);
      tj.push(it);
    }

    const up = rawUp.filter((it) => it && it.kind !== 'quiz');

    if (!tj.length) return up.slice(0, limit);
    if (!up.length) return tj.slice(0, limit);

    const upTopScore = Number(up[0] && up[0].score) || 0;
    const tjTopScore = Number(tj[0] && tj[0].score) || 0;

    let tjQuota;
    if (upTopScore >= 96) {
      if (tjTopScore >= 140) tjQuota = 5;
      else if (tjTopScore >= 96) tjQuota = 4;
      else tjQuota = 2;
    } else {
      tjQuota = Math.max(6, limit - Math.min(up.length, 4));
    }

    const pickedTj = tj.slice(0, tjQuota);
    const upBudget = Math.max(0, limit - pickedTj.length);
    const pickedUp = up.slice(0, upBudget);

    // Backfill unused slots only when Tongjian has strong matches or upstream has no strong exact match
    if (
      (upTopScore < 96 || tjTopScore >= 96) &&
      pickedTj.length + pickedUp.length < limit &&
      tj.length > pickedTj.length
    ) {
      const extraNeed = limit - (pickedTj.length + pickedUp.length);
      pickedTj.push(...tj.slice(pickedTj.length, pickedTj.length + extraNeed));
    }

    const tagged = [
      ...pickedTj.map((item, idx) => ({ item, isTj: true, origIdx: idx, score: Number(item.score) || 0 })),
      ...pickedUp.map((item, idx) => ({ item, isTj: false, origIdx: idx, score: Number(item.score) || 0 })),
    ];

    tagged.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.isTj !== b.isTj) return a.isTj && a.score >= 140 ? -1 : b.isTj && b.score >= 140 ? 1 : a.isTj ? 1 : -1;
      return a.origIdx - b.origIdx;
    });

    return tagged.slice(0, limit).map((t) => t.item);
  }

  /* --------------------------------------------------------------------------
     Browser Runtime Bridge (prototype & instance hooks, zero upstream edits)
     -------------------------------------------------------------------------- */

  const SEARCH_INPUT_SELECTOR = '#inp-map-search, #search-input, #quick-search-input';

  const state = {
    mounted: false,
    hooked: false,
    hydratingShards: false,
    hydratingBeatsIndex: false,
    beatsIndexPromise: null,
  };

  function getAtlasApp() {
    return typeof window !== 'undefined' && window.atlasApp && !window.atlasApp.__guardBlocked
      ? window.atlasApp
      : null;
  }

  function getReaderApi() {
    return typeof window !== 'undefined' && window.TongjianReader ? window.TongjianReader : null;
  }

  function getPersonDrawerApi() {
    return typeof window !== 'undefined' && window.TongjianPersonDrawer ? window.TongjianPersonDrawer : null;
  }

  function getFactionDrawerApi() {
    return typeof window !== 'undefined' && window.TongjianFactionDrawer ? window.TongjianFactionDrawer : null;
  }

  function findActiveSearchInput() {
    if (typeof document === 'undefined') return null;
    return (
      document.getElementById('inp-map-search') ||
      document.getElementById('search-input') ||
      document.getElementById('quick-search-input') ||
      null
    );
  }

  function rerenderActiveSearch(appOverride) {
    const inp = findActiveSearchInput();
    if (!inp || !inp.value || !inp.value.trim()) return;
    const app = appOverride || getAtlasApp();
    if (app && typeof app._renderQuickSearchDropdown === 'function') {
      app._renderQuickSearchDropdown();
    } else if (typeof Event === 'function') {
      try {
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      } catch (_) {}
    }
  }

  function ensureBeatsIndexForSearch(appOverride) {
    const cd = getCatalogData();
    if (!cd || typeof cd.ensureBeatsIndex !== 'function') return null;
    if (typeof cd.isBeatsIndexLoaded === 'function' && cd.isBeatsIndexLoaded()) return null;
    if (state.hydratingBeatsIndex && state.beatsIndexPromise) return state.beatsIndexPromise;

    state.hydratingBeatsIndex = true;
    let rawPromise;
    try {
      rawPromise = cd.ensureBeatsIndex();
    } catch (_) {
      state.hydratingBeatsIndex = false;
      return null;
    }
    state.beatsIndexPromise = Promise.resolve(rawPromise)
      .then(() => {
        rerenderActiveSearch(appOverride);
      })
      .catch(() => {})
      .finally(() => {
        state.hydratingBeatsIndex = false;
        state.beatsIndexPromise = null;
      });
    return state.beatsIndexPromise;
  }

  function getLiveCatalog() {
    const pd = getPersonDrawerApi();
    const reader = getReaderApi();
    const fd = getFactionDrawerApi();
    return {
      persons: pd && typeof pd.getPersons === 'function' ? pd.getPersons() : [],
      beats: reader && typeof reader.getBeats === 'function' ? reader.getBeats() : [],
      factions: fd && typeof fd.getFactions === 'function' ? fd.getFactions() : [],
    };
  }

  function ensureReaderVisible() {
    const reader = getReaderApi();
    if (!reader) return;
    const rs = typeof reader.getState === 'function' ? reader.getState() : null;
    if (rs && rs.collapsed && typeof reader.setCollapsed === 'function') {
      reader.setCollapsed(false);
    }
    const after = typeof reader.getState === 'function' ? reader.getState() : rs;
    if (after && after.mobileSheet === 'peek' && typeof reader.setMobileSheet === 'function') {
      reader.setMobileSheet('half');
    }
  }

  function resolveVolumeUrl(volumeNumber, reader) {
    const cd = getCatalogData();
    const catalogs = [];
    if (cd && Array.isArray(cd.VOLUMES_CATALOG)) {
      catalogs.push(cd.VOLUMES_CATALOG);
    }
    if (reader && Array.isArray(reader.VOLUMES_CATALOG)) {
      catalogs.push(reader.VOLUMES_CATALOG);
    }
    for (let i = 0; i < catalogs.length; i++) {
      const hit = catalogs[i].find((v) => v && v.volume === volumeNumber);
      if (hit && hit.url) return hit.url;
    }
    if (Number.isInteger(volumeNumber) && volumeNumber >= 1) {
      return `data/tongjian/vol_${String(volumeNumber).padStart(3, '0')}.json`;
    }
    return 'data/tongjian/vol_001.json';
  }

  const DISPATCH_TABLE = Object.freeze({
    tj_person(item) {
      const pd = getPersonDrawerApi();
      if (pd && typeof pd.openPerson === 'function') {
        pd.openPerson(item.personId, {
          surface: item.matchedSurface || item.canonicalName || item.titleZh || '',
        });
        return true;
      }
      return false;
    },
    tj_beat(item) {
      const pd = getPersonDrawerApi();
      if (pd && typeof pd.closePerson === 'function') {
        pd.closePerson({ restoreScroll: false });
      }
      const fd = getFactionDrawerApi();
      if (fd && typeof fd.jumpToBeatById === 'function' && fd.jumpToBeatById(item.beatId)) {
        return true;
      }
      const reader = getReaderApi();
      if (reader) {
        if (typeof reader.getBeats === 'function') {
          const beats = reader.getBeats();
          const idx = Array.isArray(beats) ? beats.findIndex((b) => b && b.id === item.beatId) : -1;
          if (idx >= 0 && typeof reader.selectBeat === 'function') {
            reader.selectBeat(idx);
            return true;
          }
        }
        const volUrl = item.volumeUrl || resolveVolumeUrl(item.volumeNumber, reader);
        if (volUrl && typeof reader.loadVolumeByUrl === 'function') {
          reader
            .loadVolumeByUrl(volUrl, { targetBeatId: item.beatId, syncMap: true })
            .then((ok) => {
              if (!ok || typeof reader.getBeats !== 'function') return;
              const loaded = reader.getBeats();
              const cur = typeof reader.getState === 'function' ? reader.getState().currentBeat : null;
              if (cur && cur.id === item.beatId) return;
              const idx = Array.isArray(loaded) ? loaded.findIndex((b) => b && b.id === item.beatId) : -1;
              if (idx >= 0 && typeof reader.selectBeat === 'function') {
                reader.selectBeat(idx);
              }
            })
            .catch(() => {});
          return true;
        }
        if (Number.isInteger(item.year) && item.year !== 0 && typeof reader.setYear === 'function') {
          reader.setYear(item.year, { syncMap: true });
          return true;
        }
      }
      return false;
    },
    tj_faction(item) {
      const pd = getPersonDrawerApi();
      if (pd && typeof pd.closePerson === 'function') {
        pd.closePerson({ restoreScroll: false });
      }
      const fd = getFactionDrawerApi();
      if (fd && typeof fd.openFaction === 'function') {
        fd.openFaction(item.factionId);
        return true;
      }
      return false;
    },
  });

  function hookAtlasSearch(target, deps = null) {
    if (!target || typeof target !== 'object') return false;
    let hooked = false;
    const catalogFn = deps && typeof deps.getCatalog === 'function' ? deps.getCatalog : getLiveCatalog;
    const dispatchMap = (deps && deps.dispatchTable) || DISPATCH_TABLE;
    const ensureVisibleFn =
      deps && typeof deps.ensureReaderVisible === 'function' ? deps.ensureReaderVisible : ensureReaderVisible;

    const origQuery = target._queryQuickSearch;
    if (typeof origQuery === 'function' && !origQuery.__tjSearchWrapped) {
      const wrappedQuery = function (rawQuery, excludedPeople = null) {
        ensureBeatsIndexForSearch(this);

        const pd = getPersonDrawerApi();
        if (pd && typeof pd.getState === 'function' && typeof pd.loadAllPersonShards === 'function') {
          const ps = pd.getState();
          if (ps && ps.totalShardCount > ps.loadedShardCount && !state.hydratingShards) {
            state.hydratingShards = true;
            const selfApp = this;
            pd.loadAllPersonShards()
              .then(() => {
                rerenderActiveSearch(selfApp);
              })
              .finally(() => {
                state.hydratingShards = false;
              });
          }
        }
        const upstream = origQuery.call(this, rawQuery, excludedPeople);
        if (excludedPeople) return upstream;
        const toHansFn = typeof this._toHans === 'function' ? this._toHans.bind(this) : null;
        const tjHits = searchTongjianCatalog(rawQuery, catalogFn(), {
          toHans: toHansFn,
          excludedPeople,
        });
        return mergeSearchResults(tjHits, upstream, 12);
      };
      wrappedQuery.__tjSearchWrapped = true;
      target._queryQuickSearch = wrappedQuery;
      hooked = true;
    }

    const origSelect = target._selectSearchResult;
    if (typeof origSelect === 'function' && !origSelect.__tjSearchWrapped) {
      const wrappedSelect = function (item) {
        if (item && item.tongjianKind && Object.prototype.hasOwnProperty.call(dispatchMap, item.tongjianKind)) {
          if (typeof this.stopAutoplay === 'function') this.stopAutoplay();
          if (typeof this._clearQuickSearchInput === 'function') this._clearQuickSearchInput();
          ensureVisibleFn();
          dispatchMap[item.tongjianKind](item);
          return;
        }
        return origSelect.call(this, item);
      };
      wrappedSelect.__tjSearchWrapped = true;
      target._selectSearchResult = wrappedSelect;
      hooked = true;
    }

    const origSamples = target._getSearchSampleQueries;
    if (typeof origSamples === 'function' && !origSamples.__tjSearchWrapped) {
      const wrappedSamples = function () {
        return ['三家分晋', '魏文侯', '子夏', '长安'];
      };
      wrappedSamples.__tjSearchWrapped = true;
      target._getSearchSampleQueries = wrappedSamples;
      hooked = true;
    }

    if (hooked) state.hooked = true;
    return hooked;
  }

  function bindLazyBeatsIndexTriggers() {
    if (typeof document === 'undefined' || document.__tjSearchHydrateBound) return;
    document.__tjSearchHydrateBound = true;

    const handleSearchInteraction = (e) => {
      const t = e && e.target;
      if (!t || typeof t.matches !== 'function') return;
      if (!t.matches(SEARCH_INPUT_SELECTOR)) return;
      ensureBeatsIndexForSearch();
    };

    document.addEventListener('focusin', handleSearchInteraction, true);
    document.addEventListener('input', handleSearchInteraction, true);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('tongjian:beats-index-ready', () => {
        rerenderActiveSearch();
      });
    }
  }

  function mount() {
    if (state.mounted || typeof window === 'undefined') return false;
    if (window.__ATLAS_GUARD_BLOCKED) return false;
    state.mounted = true;

    bindLazyBeatsIndexTriggers();

    const tryHook = () => {
      let ok = false;
      if (window.HistoricalAtlasController && window.HistoricalAtlasController.prototype) {
        if (hookAtlasSearch(window.HistoricalAtlasController.prototype)) ok = true;
      }
      const app = getAtlasApp();
      if (app) {
        if (hookAtlasSearch(app)) ok = true;
        if (app._queryQuickSearch && app._queryQuickSearch.__tjSearchWrapped) ok = true;
      }
      return ok;
    };

    if (tryHook()) return true;

    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts++;
      if (tryHook() || attempts >= 60) {
        window.clearInterval(timer);
      }
    }, 50);
    return true;
  }

  return {
    get VOL_BEAT_INDEX() {
      return getLiveBeatsIndex();
    },
    get BUILTIN_BEAT_FALLBACK() {
      return getLiveBeatsIndex();
    },
    FACTION_SEARCH_META,
    escapeHtml,
    formatChineseNumeral,
    resolveVolumeUrl,
    normalizeQuery,
    parseYearQuery,
    extractSnippet,
    searchTongjianCatalog,
    mergeSearchResults,
    ensureBeatsIndexForSearch,
    hookAtlasSearch,
    mount,
    getState: () => ({
      mounted: state.mounted,
      hooked: state.hooked,
    }),
  };
});
