/**
 * AUTO-GENERATED SINGLE-SOURCE CATALOG MANIFEST — DO NOT EDIT BY HAND.
 * Regenerate via: node scripts/tongjian/sync_catalog.js
 * Verify parity via: node scripts/tongjian/sync_catalog.js --check
 *
 * Derived deterministically from data/tongjian/vol_*.json, factions_*.json,
 * and persons_*.json. Full beat search index lives in data/tongjian/beats_index.json
 * (loaded lazily in browser via ensureBeatsIndex(), synchronously in Node.js).
 * Pure zero-dependency UMD module (Browser: window.TongjianCatalogData | Node: CommonJS).
 */
(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianCatalogData = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  function deepFreeze(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    Object.freeze(obj);
    const keys = Object.keys(obj);
    for (let i = 0; i < keys.length; i++) {
      deepFreeze(obj[keys[i]]);
    }
    return obj;
  }

  const BEATS_INDEX_URL = "data/tongjian/beats_index.json";

  const VOLUME_ROWS = [[1,"资治通鉴 · 卷1 · 周纪一","周纪一","卷一 · 周纪一（30节完整）",30,262,-403,-369],[2,"资治通鉴 · 卷2 · 周纪二","周纪二","卷二 · 周纪二（40节完整）",40,321,-368,-321],[3,"资治通鉴 · 卷3 · 周纪三","周纪三","卷三 · 周纪三（23节完整）",23,355,-320,-298],[4,"资治通鉴 · 卷4 · 周纪四","周纪四","卷四 · 周纪四（25节完整）",25,366,-297,-273],[5,"资治通鉴 · 卷5 · 周纪五","周纪五","卷五 · 周纪五（16节完整）",16,331,-272,-256],[6,"资治通鉴 · 卷6 · 秦纪一","秦纪一","卷六 · 秦纪一（28节完整）",28,371,-255,-228],[7,"资治通鉴 · 卷7 · 秦纪二","秦纪二","卷七 · 秦纪二（18节完整）",18,285,-227,-209],[8,"资治通鉴 · 卷8 · 秦纪三","秦纪三","卷八 · 秦纪三（10节完整）",10,265,-208,-207],[9,"资治通鉴 · 卷9 · 汉纪一","汉纪一","卷九 · 汉纪一（10节完整）",10,206,-206,-205],[10,"资治通鉴 · 卷10 · 汉纪二","汉纪二","卷十 · 汉纪二（10节完整）",10,187,-204,-203],[11,"资治通鉴 · 卷11 · 汉纪三","汉纪三","卷十一 · 汉纪三（10节完整）",10,262,-202,-200],[12,"资治通鉴 · 卷12 · 汉纪四","汉纪四","卷十二 · 汉纪四（19节完整）",19,298,-199,-188],[13,"资治通鉴 · 卷13 · 汉纪五","汉纪五","卷十三 · 汉纪五（14节完整）",14,311,-187,-178],[14,"资治通鉴 · 卷14 · 汉纪六","汉纪六","卷十四 · 汉纪六（12节完整）",12,292,-177,-170],[15,"资治通鉴 · 卷15 · 汉纪七","汉纪七","卷十五 · 汉纪七（16节完整）",16,315,-169,-155],[16,"资治通鉴 · 卷16 · 汉纪八","汉纪八","卷十六 · 汉纪八（17节完整）",17,348,-154,-141],[17,"资治通鉴 · 卷17 · 汉纪九","汉纪九","卷十七 · 汉纪九（10节完整）",10,326,-140,-134],[18,"资治通鉴 · 卷18 · 汉纪十","汉纪十","卷十八 · 汉纪十（14节完整）",14,316,-133,-125],[19,"资治通鉴 · 卷19 · 汉纪十一","汉纪十一","卷十九 · 汉纪十一（9节完整）",9,378,-124,-119],[20,"资治通鉴 · 卷20 · 汉纪十二","汉纪十二","卷二十 · 汉纪十二（10节完整）",10,364,-118,-110],[21,"资治通鉴 · 卷21 · 汉纪十三","汉纪十三","卷二十一 · 汉纪十三（12节完整）",12,381,-109,-99],[22,"资治通鉴 · 卷22 · 汉纪十四","汉纪十四","卷二十二 · 汉纪十四（14节完整）",14,291,-98,-87],[23,"资治通鉴 · 卷23 · 汉纪十五","汉纪十五","卷二十三 · 汉纪十五（12节完整）",12,265,-86,-75],[24,"资治通鉴 · 卷24 · 汉纪十六","汉纪十六","卷二十四 · 汉纪十六（8节完整）",8,376,-74,-68],[25,"资治通鉴 · 卷25 · 汉纪十七","汉纪十七","卷二十五 · 汉纪十七（6节完整）",6,335,-67,-62],[26,"资治通鉴 · 卷26 · 汉纪十八","汉纪十八","卷二十六 · 汉纪十八（4节完整）",4,303,-61,-59],[27,"资治通鉴 · 卷27 · 汉纪十九","汉纪十九","卷二十七 · 汉纪十九（10节完整）",10,313,-58,-49],[28,"资治通鉴 · 卷28 · 汉纪二十","汉纪二十","卷二十八 · 汉纪二十（8节完整）",8,328,-48,-42],[29,"资治通鉴 · 卷29 · 汉纪二十一","汉纪二十一","卷二十九 · 汉纪二十一（12节完整）",12,374,-41,-33],[30,"资治通鉴 · 卷30 · 汉纪二十二","汉纪二十二","卷三十 · 汉纪二十二（10节完整）",10,387,-32,-23],[31,"资治通鉴 · 卷31 · 汉纪二十三","汉纪二十三","卷三十一 · 汉纪二十三（10节完整）",10,405,-22,-14],[32,"资治通鉴 · 卷32 · 汉纪二十四","汉纪二十四","卷三十二 · 汉纪二十四（7节完整）",7,316,-13,-8],[33,"资治通鉴 · 卷33 · 汉纪二十五","汉纪二十五","卷三十三 · 汉纪二十五（4节完整）",4,363,-7,-6],[34,"资治通鉴 · 卷34 · 汉纪二十六","汉纪二十六","卷三十四 · 汉纪二十六（6节完整）",6,333,-5,-3],[35,"资治通鉴 · 卷35 · 汉纪二十七","汉纪二十七","卷三十五 · 汉纪二十七（5节完整）",5,361,-2,2],[36,"资治通鉴 · 卷36 · 汉纪二十八","汉纪二十八","卷三十六 · 汉纪二十八（7节完整）",7,343,3,8],[37,"资治通鉴 · 卷37 · 汉纪二十九","汉纪二十九","卷三十七 · 汉纪二十九（8节完整）",8,372,9,14],[38,"资治通鉴 · 卷38 · 汉纪三十","汉纪三十","卷三十八 · 汉纪三十（9节完整）",9,368,15,22],[39,"资治通鉴 · 卷39 · 汉纪三十一","汉纪三十一","卷三十九 · 汉纪三十一（8节完整）",8,379,23,24],[40,"资治通鉴 · 卷40 · 汉纪三十二","汉纪三十二","卷四十 · 汉纪三十二（8节完整）",8,353,25,26],[41,"资治通鉴 · 卷41 · 汉纪三十三","汉纪三十三","卷四十一 · 汉纪三十三（9节完整）",9,366,27,29],[42,"资治通鉴 · 卷42 · 汉纪三十四","汉纪三十四","卷四十二 · 汉纪三十四（10节完整）",10,340,30,35],[43,"资治通鉴 · 卷43 · 汉纪三十五","汉纪三十五","卷四十三 · 汉纪三十五（12节完整）",12,332,36,46],[44,"资治通鉴 · 卷44 · 汉纪三十六","汉纪三十六","卷四十四 · 汉纪三十六（17节完整）",17,364,47,60],[45,"资治通鉴 · 卷45 · 汉纪三十七","汉纪三十七","卷四十五 · 汉纪三十七（16节完整）",16,277,61,75],[46,"资治通鉴 · 卷46 · 汉纪三十八","汉纪三十八","卷四十六 · 汉纪三十八（11节完整）",11,337,76,84],[47,"资治通鉴 · 卷47 · 汉纪三十九","汉纪三十九","卷四十七 · 汉纪三十九（9节完整）",9,328,85,91],[48,"资治通鉴 · 卷48 · 汉纪四十","汉纪四十","卷四十八 · 汉纪四十（18节完整）",18,323,92,105],[49,"资治通鉴 · 卷49 · 汉纪四十一","汉纪四十一","卷四十九 · 汉纪四十一（17节完整）",17,324,106,115],[50,"资治通鉴 · 卷50 · 汉纪四十二","汉纪四十二","卷五十 · 汉纪四十二（16节完整）",16,407,116,124],[51,"资治通鉴 · 卷51 · 汉纪四十三","汉纪四十三","卷五十一 · 汉纪四十三（15节完整）",15,361,125,133],[52,"资治通鉴 · 卷52 · 汉纪四十四","汉纪四十四","卷五十二 · 汉纪四十四（15节完整）",15,284,134,145],[53,"资治通鉴 · 卷53 · 汉纪四十五","汉纪四十五","卷五十三 · 汉纪四十五（11节完整）",11,303,146,156],[54,"资治通鉴 · 卷54 · 汉纪四十六","汉纪四十六","卷五十四 · 汉纪四十六（8节完整）",8,348,157,163],[55,"资治通鉴 · 卷55 · 汉纪四十七","汉纪四十七","卷五十五 · 汉纪四十七（6节完整）",6,336,164,166],[56,"资治通鉴 · 卷56 · 汉纪四十八","汉纪四十八","卷五十六 · 汉纪四十八（7节完整）",7,336,167,171],[57,"资治通鉴 · 卷57 · 汉纪四十九","汉纪四十九","卷五十七 · 汉纪四十九（9节完整）",9,296,172,180],[58,"资治通鉴 · 卷58 · 汉纪五十","汉纪五十","卷五十八 · 汉纪五十（9节完整）",9,277,181,187],[59,"资治通鉴 · 卷59 · 汉纪五十一","汉纪五十一","卷五十九 · 汉纪五十一（9节完整）",9,292,188,190],[60,"资治通鉴 · 卷60 · 汉纪五十二","汉纪五十二","卷六十 · 汉纪五十二（10节完整）",10,310,191,193],[61,"资治通鉴 · 卷61 · 汉纪五十三","汉纪五十三","卷六十一 · 汉纪五十三（9节完整）",9,334,194,195],[62,"资治通鉴 · 卷62 · 汉纪五十四","汉纪五十四","卷六十二 · 汉纪五十四（10节完整）",10,318,196,198],[63,"资治通鉴 · 卷63 · 汉纪五十五","汉纪五十五","卷六十三 · 汉纪五十五（9节完整）",9,276,199,200],[64,"资治通鉴 · 卷64 · 汉纪五十六","汉纪五十六","卷六十四 · 汉纪五十六（7节完整）",7,273,201,205],[65,"资治通鉴 · 卷65 · 汉纪五十七","汉纪五十七","卷六十五 · 汉纪五十七（9节完整）",9,332,206,208],[66,"资治通鉴 · 卷66 · 汉纪五十八","汉纪五十八","卷六十六 · 汉纪五十八（8节完整）",8,266,209,213],[67,"资治通鉴 · 卷67 · 汉纪五十九","汉纪五十九","卷六十七 · 汉纪五十九（6节完整）",6,249,214,216],[68,"资治通鉴 · 卷68 · 汉纪六十","汉纪六十","卷六十八 · 汉纪六十（7节完整）",7,293,217,219],[69,"资治通鉴 · 卷69 · 魏纪一","魏纪一","卷六十九 · 魏纪一（10节完整）",10,352,220,222],[70,"资治通鉴 · 卷70 · 魏纪二","魏纪二","卷七十 · 魏纪二（9节完整）",9,306,223,227],[71,"资治通鉴 · 卷71 · 魏纪三","魏纪三","卷七十一 · 魏纪三（7节完整）",7,284,228,230],[72,"资治通鉴 · 卷72 · 魏纪四","魏纪四","卷七十二 · 魏纪四（9节完整）",9,408,231,234],[73,"资治通鉴 · 卷73 · 魏纪五","魏纪五","卷七十三 · 魏纪五（6节完整）",6,301,235,237],[74,"资治通鉴 · 卷74 · 魏纪六","魏纪六","卷七十四 · 魏纪六（12节完整）",12,348,238,245],[75,"资治通鉴 · 卷75 · 魏纪七","魏纪七","卷七十五 · 魏纪七（9节完整）",9,397,246,252],[76,"资治通鉴 · 卷76 · 魏纪八","魏纪八","卷七十六 · 魏纪八（6节完整）",6,348,253,255],[77,"资治通鉴 · 卷77 · 魏纪九","魏纪九","卷七十七 · 魏纪九（9节完整）",9,327,256,261],[78,"资治通鉴 · 卷78 · 魏纪十","魏纪十","卷七十八 · 魏纪十（7节完整）",7,311,262,264],[79,"资治通鉴 · 卷79 · 晋纪一","晋纪一","卷七十九 · 晋纪一（11节完整）",11,351,265,272],[80,"资治通鉴 · 卷80 · 晋纪二","晋纪二","卷八十 · 晋纪二（10节完整）",10,343,273,279],[81,"资治通鉴 · 卷81 · 晋纪三","晋纪三","卷八十一 · 晋纪三（11节完整）",11,300,280,288],[82,"资治通鉴 · 卷82 · 晋纪四","晋纪四","卷八十二 · 晋纪四（12节完整）",12,283,289,298],[83,"资治通鉴 · 卷83 · 晋纪五","晋纪五","卷八十三 · 晋纪五（8节完整）",8,302,299,300],[84,"资治通鉴 · 卷84 · 晋纪六","晋纪六","卷八十四 · 晋纪六（9节完整）",9,282,301,302],[85,"资治通鉴 · 卷85 · 晋纪七","晋纪七","卷八十五 · 晋纪七（9节完整）",9,317,303,304],[86,"资治通鉴 · 卷86 · 晋纪八","晋纪八","卷八十六 · 晋纪八（12节完整）",12,328,305,308],[87,"资治通鉴 · 卷87 · 晋纪九","晋纪九","卷八十七 · 晋纪九（12节完整）",12,352,309,311],[88,"资治通鉴 · 卷88 · 晋纪十","晋纪十","卷八十八 · 晋纪十（10节完整）",10,305,312,313],[89,"资治通鉴 · 卷89 · 晋纪十一","晋纪十一","卷八十九 · 晋纪十一（11节完整）",11,329,314,316],[90,"资治通鉴 · 卷90 · 晋纪十二","晋纪十二","卷九十 · 晋纪十二（9节完整）",9,272,317,318],[91,"资治通鉴 · 卷91 · 晋纪十三","晋纪十三","卷九十一 · 晋纪十三（9节完整）",9,276,319,321],[92,"资治通鉴 · 卷92 · 晋纪十四","晋纪十四","卷九十二 · 晋纪十四（9节完整）",9,283,322,323],[93,"资治通鉴 · 卷93 · 晋纪十五","晋纪十五","卷九十三 · 晋纪十五（10节完整）",10,290,324,327],[94,"资治通鉴 · 卷94 · 晋纪十六","晋纪十六","卷九十四 · 晋纪十六（11节完整）",11,333,328,331]];
  const VOLUMES_CATALOG = [];
  const perVolume = {};
  for (let i = 0; i < VOLUME_ROWS.length; i++) {
    const r = VOLUME_ROWS[i];
    const pad3 = String(r[0]).padStart(3, '0');
    const id = `vol_${pad3}`;
    const url = `data/tongjian/vol_${pad3}.json`;
    VOLUMES_CATALOG.push({
      volume: r[0],
      id,
      url,
      title: r[1],
      subtitleZh: r[2],
      label: r[3],
      beatCount: r[4],
      huNoteCount: r[5],
      yearStart: r[6],
      yearEnd: r[7],
      isDemo: false,
    });
    perVolume[r[0]] = {
      id,
      url,
      volume: r[0],
      title: r[1],
      beatCount: r[4],
      huNoteCount: r[5],
      yearStart: r[6],
      yearEnd: r[7],
      isDemo: false,
    };
  }
  deepFreeze(VOLUMES_CATALOG);

  // Live mutable containers: populated synchronously in Node.js, lazily via ensureBeatsIndex() in browser.
  const BEATS_INDEX = [];
  const BEAT_BY_ID = {};
  let beatsIndexLoaded = false;
  let beatsIndexPromise = null;

  function populateBeatsIndex(records) {
    if (!Array.isArray(records)) {
      throw new Error('Invalid beats_index.json payload: expected array');
    }
    BEATS_INDEX.length = 0;
    const existingKeys = Object.keys(BEAT_BY_ID);
    for (let i = 0; i < existingKeys.length; i++) {
      delete BEAT_BY_ID[existingKeys[i]];
    }
    for (let i = 0; i < records.length; i++) {
      const b = records[i];
      if (!b || !b.id) continue;
      BEATS_INDEX.push(b);
      BEAT_BY_ID[b.id] = {
        id: b.id,
        volume: b.volume,
        volumeUrl: b.volumeUrl,
        year: b.year,
        eraLabel: b.eraLabel || '',
        title: b.title || '',
        shortTitle: b.shortTitle || '',
      };
    }
    beatsIndexLoaded = true;
  }

  if (typeof module === 'object' && module.exports && typeof require === 'function' && typeof __dirname === 'string') {
    const fs = require('fs');
    const path = require('path');
    const beatsPath = path.resolve(__dirname, '..', '..', BEATS_INDEX_URL);
    if (fs.existsSync(beatsPath)) {
      populateBeatsIndex(JSON.parse(fs.readFileSync(beatsPath, 'utf8')));
    }
  }

  function isBeatsIndexLoaded() {
    return beatsIndexLoaded;
  }

  function ensureBeatsIndex() {
    if (beatsIndexLoaded) {
      return Promise.resolve({ BEATS_INDEX, BEAT_BY_ID });
    }
    if (beatsIndexPromise) {
      return beatsIndexPromise;
    }
    beatsIndexPromise = Promise.resolve()
      .then(() => {
        const url = root && typeof root.__TONGJIAN_ASSET_URL__ === 'function'
          ? root.__TONGJIAN_ASSET_URL__(BEATS_INDEX_URL)
          : BEATS_INDEX_URL;
        if (root && typeof root.fetch === 'function') return root.fetch(url);
        if (typeof fetch === 'function') return fetch(url);
        throw new Error('fetch is unavailable for loading beats_index.json');
      })
      .then((res) => {
        if (!res || !res.ok) {
          throw new Error(`Failed to load ${BEATS_INDEX_URL}: HTTP ${res ? res.status : 'unknown'}`);
        }
        return res.json();
      })
      .then((records) => {
        populateBeatsIndex(records);
        const win = typeof window !== 'undefined' ? window : root;
        const EventCtor = (win && typeof win.CustomEvent === 'function' && win.CustomEvent) || (typeof CustomEvent === 'function' ? CustomEvent : null);
        if (win && typeof win.dispatchEvent === 'function' && EventCtor) {
          win.dispatchEvent(new EventCtor('tongjian:beats-index-ready', { detail: { count: BEATS_INDEX.length } }));
        }
        return { BEATS_INDEX, BEAT_BY_ID };
      })
      .catch((err) => {
        beatsIndexPromise = null;
        throw err;
      });
    return beatsIndexPromise;
  }

  const FACTION_TINTS = deepFreeze({"qin":"#3d3934","chu":"#2d6b3f","chu_zhangchu":"#2d6b3f","chu_xichu":"#2d6b3f","han_empire":"#b5452f","zhao":"#b54434","wei":"#7a4988","han":"#d46b27","qi":"#2b7270","yan":"#365880","zhou":"#2585a3","shu":"#8c6239","ba":"#52788a","zheng":"#1c7eb2","lu":"#c4516c","song":"#8a5a36","song_state":"#8a5a36","yue":"#4e6da6","zhongshan":"#4f8f44","yiqu":"#c4942b","wei_minor":"#5f7d8c","jin":"#6b5344","song_dyn":"#3c5a77","xiongnu":"#6e5238","nanyue":"#7d5a38","minyue":"#3a7a6d","sanqin":"#c8923a","dai":"#8a5a8c","xin":"#9b5b34","gengshi":"#a63a50","chimei":"#d46b27","donghan":"#a4432c","chengjia":"#b89830","weixiao":"#6b7d47","xianbei":"#7c6345","huangjin":"#c49a2a","dongzhuo":"#a63a50","caowei":"#4a6fa5","yuanshao":"#b58938","yuanshu":"#c06c84","liubiao":"#765898","sunwu":"#3f8f6a","shuhan":"#7c8f3f","gongsun_zan":"#2f7d8c","gongsun_liaodong":"#7a528a","liuzhang":"#9c5d42","zhanglu":"#a63a50","lvbu":"#8a5a44","mateng_hansui":"#6b7d47","shixie":"#4d7c99","wuhuan":"#7d6b52","nanzhong":"#5b7a5e","gaogouli":"#5b6e82","xijin":"#a0683f","murong_xianbei":"#6d7d5e","hanzhao":"#9a3b3b","chenghan":"#4d7a64","qianliang":"#8a6f42","daiguo":"#5e7180","duan_xianbei":"#736858","qiuchi":"#806a52","dongjin":"#4c7491","houzhao":"#8c4743","tuyuhun":"#6a7d8a","yuwen_xianbei":"#7a705a"});

  const FACTION_IDS = deepFreeze(["qin","chu","zhao","wei","han","qi","yan","zhou","shu","ba","chu_zhangchu","chu_xichu","han_empire","sanqin","dai","nanyue","xiongnu","minyue","xin","gengshi","chimei","donghan","chengjia","weixiao","xianbei","huangjin","dongzhuo","caowei","yuanshao","yuanshu","liubiao","sunwu","shuhan","gongsun_zan","gongsun_liaodong","liuzhang","zhanglu","lvbu","mateng_hansui","shixie","wuhuan","nanzhong","gaogouli","xijin","murong_xianbei","hanzhao","chenghan","qianliang","daiguo","duan_xianbei","qiuchi","dongjin","houzhao","tuyuhun","yuwen_xianbei"]);

  const FACTION_REGISTRIES = deepFreeze(["data/tongjian/factions_zhanguo.json"]);

  const PERSON_REGISTRIES = deepFreeze(["data/tongjian/persons_zhanguo.json","data/tongjian/persons_qinhan.json","data/tongjian/persons_xihan.json","data/tongjian/persons_donghan.json","data/tongjian/persons_sanguo.json","data/tongjian/persons_jinchao.json"]);

  const STATS = deepFreeze(Object.assign({"volumeCount":94,"totalBeats":1055,"totalHuNotes":30315,"personCount":1699,"factionCount":55}, { perVolume }));

  return Object.freeze({
    VOLUMES_CATALOG,
    BEATS_INDEX,
    BEAT_BY_ID,
    BEATS_INDEX_URL,
    FACTION_TINTS,
    FACTION_IDS,
    FACTION_REGISTRIES,
    PERSON_REGISTRIES,
    STATS,
    isBeatsIndexLoaded,
    ensureBeatsIndex,
  });
});
