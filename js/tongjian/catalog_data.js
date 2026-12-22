/**
 * AUTO-GENERATED SINGLE-SOURCE CATALOG — DO NOT EDIT BY HAND.
 * Regenerate via: node scripts/tongjian/sync_catalog.js
 * Verify parity via: node scripts/tongjian/sync_catalog.js --check
 *
 * Derived deterministically from data/tongjian/vol_001.json, vol_002.json,
 * vol_003_demo.json, factions_zhanguo.json, persons_zhanguo.json, and catalog_en_meta.json.
 * Pure zero-dependency UMD module (Browser: window.TongjianCatalogData | Node: CommonJS).
 */
(function (root, factory) {
  const exported = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianCatalogData = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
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

  const VOLUMES_CATALOG = deepFreeze([
    {
      "id": "vol_001",
      "url": "data/tongjian/vol_001.json",
      "volume": 1,
      "title": "资治通鉴 · 卷1 · 周纪一",
      "label": "卷一 · 周纪一（30节完整）",
      "beatCount": 30,
      "huNoteCount": 262,
      "yearStart": -403,
      "yearEnd": -369,
      "isDemo": false
    },
    {
      "id": "vol_002",
      "url": "data/tongjian/vol_002.json",
      "volume": 2,
      "title": "资治通鉴 · 卷2 · 周纪二",
      "label": "卷二 · 周纪二（40节完整）",
      "beatCount": 40,
      "huNoteCount": 321,
      "yearStart": -368,
      "yearEnd": -321,
      "isDemo": false
    },
    {
      "id": "vol_003",
      "url": "data/tongjian/vol_003_demo.json",
      "volume": 3,
      "title": "资治通鉴 · 卷三 · 周纪三（灭巴蜀与丹阳样本）",
      "label": "卷三 · 巴蜀与丹阳样本（2节）",
      "beatCount": 2,
      "huNoteCount": 4,
      "yearStart": -316,
      "yearEnd": -312,
      "isDemo": true
    }
  ]);

  const BEATS_INDEX = deepFreeze([
    {
      "id": "tj_v001_b01",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -403,
      "eraLabel": "周威烈王二十三年",
      "title": "三家分晋：初命韩赵魏为诸侯",
      "enTitle": "Partition of Jin (Three Jin)",
      "enAliases": [
        "three jin",
        "partition of jin",
        "wei si"
      ],
      "places": [
        "洛阳",
        "安邑",
        "晋阳",
        "阳翟",
        "邯郸",
        "平阳",
        "长子",
        "中山",
        "西河"
      ]
    },
    {
      "id": "tj_v001_b02",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -402,
      "eraLabel": "周威烈王二十四年",
      "title": "周威烈王崩与盗杀楚声王",
      "enTitle": "Death of King Weilie of Zhou & King Sheng of Chu",
      "enAliases": [],
      "places": [
        "洛阳",
        "郢都"
      ]
    },
    {
      "id": "tj_v001_b03",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -401,
      "eraLabel": "周安王元年",
      "title": "秦伐魏至阳孤",
      "enTitle": "Qin Attacks Wei to Yanggu",
      "enAliases": [],
      "places": [
        "雍城",
        "安邑",
        "阳孤"
      ]
    },
    {
      "id": "tj_v001_b04",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -400,
      "eraLabel": "周安王二年",
      "title": "三晋伐楚、郑围阳翟与三君易位",
      "enTitle": "Three Jin Invade Chu & Siege of Yangdi",
      "enAliases": [],
      "places": [
        "阳翟",
        "新郑",
        "安邑",
        "桑丘",
        "邯郸"
      ]
    },
    {
      "id": "tj_v001_b05",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -399,
      "eraLabel": "周安王三年",
      "title": "王子定奔晋与虢山崩壅河",
      "enTitle": "Prince Ding Flees to Jin",
      "enAliases": [],
      "places": [
        "洛阳",
        "虢山"
      ]
    },
    {
      "id": "tj_v001_b06",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -398,
      "eraLabel": "周安王四年",
      "title": "楚围郑与郑人杀相驷子阳",
      "enTitle": "Chu Besieges Zheng",
      "enAliases": [],
      "places": [
        "郢都",
        "新郑"
      ]
    },
    {
      "id": "tj_v001_b07",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -397,
      "eraLabel": "周安王五年",
      "title": "聂政刺杀韩相侠累",
      "enTitle": "Nie Zheng Assassinates Xia Lei",
      "enAliases": [],
      "places": [
        "濮阳",
        "阳翟",
        "轵"
      ]
    },
    {
      "id": "tj_v001_b08",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -396,
      "eraLabel": "周安王六年",
      "title": "郑弑繻公与宋悼公薨",
      "enTitle": "Regicide in Zheng",
      "enAliases": [],
      "places": [
        "新郑",
        "商丘"
      ]
    },
    {
      "id": "tj_v001_b09",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -394,
      "eraLabel": "周安王八年",
      "title": "齐伐鲁取最与郑负黍归韩",
      "enTitle": "Qi Captures Zui from Lu",
      "enAliases": [],
      "places": [
        "临淄",
        "曲阜",
        "负黍",
        "阳翟"
      ]
    },
    {
      "id": "tj_v001_b10",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -393,
      "eraLabel": "周安王九年",
      "title": "魏伐郑与晋烈公薨",
      "enTitle": "Wei Attacks Zheng",
      "enAliases": [],
      "places": [
        "安邑",
        "新郑"
      ]
    },
    {
      "id": "tj_v001_b11",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -391,
      "eraLabel": "周安王十一年",
      "title": "秦取韩宜阳六邑与田和迁齐康公",
      "enTitle": "Qin Takes Yiyang & Tian He Exiles Duke Kang",
      "enAliases": [],
      "places": [
        "雍城",
        "宜阳",
        "临淄"
      ]
    },
    {
      "id": "tj_v001_b12",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -390,
      "eraLabel": "周安王十二年",
      "title": "秦晋武城之战与鲁败齐于平陆",
      "enTitle": "Battle of Wucheng & Pinglu",
      "enAliases": [],
      "places": [
        "武城",
        "襄阳",
        "平陆",
        "雍城",
        "安邑",
        "临淄",
        "曲阜"
      ]
    },
    {
      "id": "tj_v001_b13",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -389,
      "eraLabel": "周安王十三年",
      "title": "田和浊泽之会请为诸侯",
      "enTitle": "Tian He Meets Marquis Wen at Zhuoze",
      "enAliases": [],
      "places": [
        "浊泽",
        "安邑",
        "临淄"
      ]
    },
    {
      "id": "tj_v001_b14",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -387,
      "eraLabel": "周安王十五年",
      "title": "秦取南郑、魏文侯薨与吴起奔楚",
      "enTitle": "Marquis Wen Dies & Wu Qi Flees to Chu",
      "enAliases": [],
      "places": [
        "雍城",
        "南郑",
        "安邑",
        "西河",
        "郢都"
      ]
    },
    {
      "id": "tj_v001_b15",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -386,
      "eraLabel": "周安王十六年",
      "title": "田氏代齐：初命田和为诸侯",
      "enTitle": "Tian Clan Replaces Qi",
      "enAliases": [
        "tian replaces qi",
        "tian he"
      ],
      "places": [
        "洛阳",
        "临淄",
        "邯郸",
        "安邑"
      ]
    },
    {
      "id": "tj_v001_b16",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -385,
      "eraLabel": "周安王十七年",
      "title": "秦献公归立与韩取郑阳城",
      "enTitle": "Duke Xian of Qin Ascends",
      "enAliases": [],
      "places": [
        "河西",
        "雍城",
        "阳城",
        "阳翟"
      ]
    },
    {
      "id": "tj_v001_b17",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -383,
      "eraLabel": "周安王十九年",
      "title": "魏败赵师于兔台",
      "enTitle": "Wei Defeats Zhao at Tutai",
      "enAliases": [],
      "places": [
        "安邑",
        "邯郸",
        "兔台"
      ]
    },
    {
      "id": "tj_v001_b18",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -382,
      "eraLabel": "周安王二十年",
      "title": "日全食",
      "enTitle": "Total Solar Eclipse",
      "enAliases": [],
      "places": []
    },
    {
      "id": "tj_v001_b19",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -381,
      "eraLabel": "周安王二十一年",
      "title": "楚悼王薨与吴起变法遇害",
      "enTitle": "Death of King Dao & Wu Qi Killed in Chu",
      "enAliases": [
        "wu qi reform"
      ],
      "places": [
        "郢都"
      ]
    },
    {
      "id": "tj_v001_b20",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -380,
      "eraLabel": "周安王二十二年",
      "title": "齐伐燕取桑丘与三晋伐齐",
      "enTitle": "Qi Takes Sangqiu & Three Jin Attack Qi",
      "enAliases": [],
      "places": [
        "临淄",
        "蓟城",
        "桑丘"
      ]
    },
    {
      "id": "tj_v001_b21",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -379,
      "eraLabel": "周安王二十三年",
      "title": "姜齐绝祀、田氏尽并齐与齐威王立",
      "enTitle": "End of Jiang Qi & King Wei of Qi Ascends",
      "enAliases": [],
      "places": [
        "临淄",
        "邯郸",
        "濮阳"
      ]
    },
    {
      "id": "tj_v001_b22",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -378,
      "eraLabel": "周安王二十四年",
      "title": "狄败魏于浍与三晋伐齐至灵丘",
      "enTitle": "Three Jin Advance to Lingqiu",
      "enAliases": [],
      "places": [
        "安邑",
        "灵丘",
        "浍",
        "新郑",
        "邯郸"
      ]
    },
    {
      "id": "tj_v001_b23",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -377,
      "eraLabel": "周安王二十五年",
      "title": "蜀取楚兹方与子思论卫政",
      "enTitle": "Shu Takes Zifang & Zisi Advises Wey",
      "enAliases": [],
      "places": [
        "成都",
        "兹方",
        "濮阳"
      ]
    },
    {
      "id": "tj_v001_b24",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -376,
      "eraLabel": "周安王二十六年",
      "title": "周安王崩与三晋废晋靖公分其地",
      "enTitle": "Three Jin Depose Duke Jing of Jin",
      "enAliases": [],
      "places": [
        "洛阳",
        "安邑",
        "晋阳",
        "阳翟"
      ]
    },
    {
      "id": "tj_v001_b25",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -375,
      "eraLabel": "周烈王元年",
      "title": "韩哀侯灭郑徙都新郑",
      "enTitle": "Han Conquers Zheng & Moves to Xinzheng",
      "enAliases": [],
      "places": [
        "阳翟",
        "新郑"
      ]
    },
    {
      "id": "tj_v001_b26",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -373,
      "eraLabel": "周烈王三年",
      "title": "燕鲁魏三路伐齐与三国君薨",
      "enTitle": "Yan, Lu & Wei Attack Qi",
      "enAliases": [],
      "places": [
        "蓟城",
        "曲阜",
        "临淄",
        "阳关",
        "博陵",
        "安邑"
      ]
    },
    {
      "id": "tj_v001_b27",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -372,
      "eraLabel": "周烈王四年",
      "title": "赵伐卫取都鄙七十三与魏败赵于北蔺",
      "enTitle": "Zhao Campaigns Against Wey & Battle of Beilin",
      "enAliases": [],
      "places": [
        "邯郸",
        "濮阳",
        "北蔺"
      ]
    },
    {
      "id": "tj_v001_b28",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -371,
      "eraLabel": "周烈王五年",
      "title": "魏取楚鲁阳、严遂弑韩哀侯与魏国争立",
      "enTitle": "Wei Takes Luyang & Succession Crisis",
      "enAliases": [],
      "places": [
        "安邑",
        "鲁阳",
        "新郑"
      ]
    },
    {
      "id": "tj_v001_b29",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -370,
      "eraLabel": "周烈王六年",
      "title": "齐威王来朝与烹阿封即墨",
      "enTitle": "King Wei of Qi: Boils A & Enfeoffs Jimo",
      "enAliases": [
        "peng a",
        "jimo"
      ],
      "places": [
        "临淄",
        "洛阳",
        "即墨",
        "东阿",
        "鄄",
        "怀",
        "邯郸",
        "安邑"
      ]
    },
    {
      "id": "tj_v001_b30",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -369,
      "eraLabel": "周烈王七年",
      "title": "周烈王崩与韩赵伐魏浊泽之战",
      "enTitle": "Battle of Zhuoze: Han & Zhao Besiege Wei",
      "enAliases": [],
      "places": [
        "安邑",
        "浊泽",
        "新郑",
        "邯郸",
        "洛阳"
      ]
    },
    {
      "id": "tj_v002_b01",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -368,
      "eraLabel": "周显王元年",
      "title": "齐伐魏取观津与赵侵齐取长城",
      "enTitle": "Qi Takes Guanjin & Zhao Raids Qi Wall",
      "enAliases": [],
      "places": [
        "临淄",
        "观津",
        "邯郸",
        "长城"
      ]
    },
    {
      "id": "tj_v002_b02",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -366,
      "eraLabel": "周显王三年",
      "title": "魏韩宅阳之会与秦败魏韩于洛阳",
      "enTitle": "Meeting at Zhaiyang & Battle of Luoyang",
      "enAliases": [],
      "places": [
        "宅阳",
        "洛阳",
        "栎阳"
      ]
    },
    {
      "id": "tj_v002_b03",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -365,
      "eraLabel": "周显王四年",
      "title": "魏伐宋",
      "enTitle": "Wei Attacks Song",
      "enAliases": [],
      "places": [
        "安邑",
        "商丘"
      ]
    },
    {
      "id": "tj_v002_b04",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -364,
      "eraLabel": "周显王五年",
      "title": "石门之战：秦献公大败三晋",
      "enTitle": "Battle of Shimen: Qin Defeats Three Jin",
      "enAliases": [
        "shimen"
      ],
      "places": [
        "栎阳",
        "石门",
        "安邑",
        "洛阳"
      ]
    },
    {
      "id": "tj_v002_b05",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -362,
      "eraLabel": "周显王七年",
      "title": "浍水与少梁之战、秦孝公即位",
      "enTitle": "Battles of Kuai & Shaoliang; Duke Xiao Ascends",
      "enAliases": [],
      "places": [
        "安邑",
        "浍",
        "栎阳",
        "少梁",
        "蓟"
      ]
    },
    {
      "id": "tj_v002_b06",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -361,
      "eraLabel": "周显王八年",
      "title": "秦孝公下求贤令与卫鞅西入秦",
      "enTitle": "Duke Xiao Edict & Wei Yang Enters Qin",
      "enAliases": [
        "shang yang",
        "wei yang"
      ],
      "places": [
        "栎阳",
        "雍",
        "安邑",
        "河西"
      ]
    },
    {
      "id": "tj_v002_b07",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -359,
      "eraLabel": "周显王十年",
      "title": "商鞅变法与徙木立信",
      "enTitle": "Shang Yang Reforms & Moving the Pole",
      "enAliases": [
        "shang yang",
        "shang yang reform"
      ],
      "places": [
        "栎阳",
        "新郑"
      ]
    },
    {
      "id": "tj_v002_b08",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -358,
      "eraLabel": "周显王十一年",
      "title": "秦败韩师于西山",
      "enTitle": "Qin Defeats Han at Xishan",
      "enAliases": [],
      "places": [
        "栎阳",
        "西山",
        "宜阳",
        "新郑"
      ]
    },
    {
      "id": "tj_v002_b09",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -357,
      "eraLabel": "周显王十二年",
      "title": "魏韩会于鄗",
      "enTitle": "Wei and Han Meet at Hao",
      "enAliases": [],
      "places": [
        "安邑",
        "新郑",
        "鄗"
      ]
    },
    {
      "id": "tj_v002_b10",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -356,
      "eraLabel": "周显王十三年",
      "title": "赵燕会于阿与赵齐宋会于平陆",
      "enTitle": "Conferences at E and Pinglu",
      "enAliases": [],
      "places": [
        "邯郸",
        "阿",
        "平陆"
      ]
    },
    {
      "id": "tj_v002_b11",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -355,
      "eraLabel": "周显王十四年",
      "title": "齐威王与魏惠王会田论宝",
      "enTitle": "King Wei of Qi & King Hui Discuss Treasures",
      "enAliases": [],
      "places": [
        "临淄",
        "南城",
        "高唐",
        "徐州",
        "杜平",
        "曲阜"
      ]
    },
    {
      "id": "tj_v002_b12",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -354,
      "eraLabel": "周显王十五年",
      "title": "秦取魏少梁与魏伐赵围邯郸",
      "enTitle": "Qin Takes Shaoliang & Wei Besieges Handan",
      "enAliases": [],
      "places": [
        "栎阳",
        "元里",
        "少梁",
        "安邑",
        "邯郸",
        "郢"
      ]
    },
    {
      "id": "tj_v002_b13",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -353,
      "eraLabel": "周显王十六年",
      "title": "桂陵之战：孙膑田忌围魏救赵",
      "enTitle": "Battle of Guiling: Besiege Wei to Rescue Zhao",
      "enAliases": [
        "guiling",
        "sun bin",
        "tian ji"
      ],
      "places": [
        "临淄",
        "大梁",
        "桂陵",
        "邯郸",
        "新郑",
        "陵观",
        "廪丘",
        "洛阳"
      ]
    },
    {
      "id": "tj_v002_b14",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -352,
      "eraLabel": "周显王十七年",
      "title": "秦大良造伐魏与诸侯围襄陵",
      "enTitle": "Qin Attacks Wei & Siege of Xiangling",
      "enAliases": [],
      "places": [
        "栎阳",
        "安邑",
        "襄陵",
        "新郑"
      ]
    },
    {
      "id": "tj_v002_b15",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -351,
      "eraLabel": "周显王十八年",
      "title": "卫鞅降固阳、魏归邯郸与申不害相韩",
      "enTitle": "Wei Yang Takes Guyang & Shen Buhai Serves Han",
      "enAliases": [
        "shen buhai"
      ],
      "places": [
        "栎阳",
        "固阳",
        "邯郸",
        "漳水",
        "新郑"
      ]
    },
    {
      "id": "tj_v002_b16",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -350,
      "eraLabel": "周显王十九年",
      "title": "秦徙都咸阳、废井田开阡陌与置三十一县",
      "enTitle": "Qin Moves Capital to Xianyang & County System",
      "enAliases": [
        "shang yang",
        "xianyang"
      ],
      "places": [
        "栎阳",
        "咸阳",
        "彤",
        "邯郸",
        "新郑"
      ]
    },
    {
      "id": "tj_v002_b17",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -348,
      "eraLabel": "周显王二十一年",
      "title": "商鞅更为赋税法",
      "enTitle": "Shang Yang Tax Reform",
      "enAliases": [
        "shang yang"
      ],
      "places": [
        "咸阳"
      ]
    },
    {
      "id": "tj_v002_b18",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -347,
      "eraLabel": "周显王二十二年",
      "title": "赵公子范袭邯郸败死",
      "enTitle": "Prince Fan of Zhao Fails Raid on Handan",
      "enAliases": [],
      "places": [
        "邯郸"
      ]
    },
    {
      "id": "tj_v002_b19",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -346,
      "eraLabel": "周显王二十三年",
      "title": "卫贬号曰侯服属三晋与鲁景公立",
      "enTitle": "Wey Demoted to Marquis Under Three Jin",
      "enAliases": [],
      "places": [
        "濮阳",
        "临淄",
        "曲阜"
      ]
    },
    {
      "id": "tj_v002_b20",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -344,
      "eraLabel": "周显王二十五年",
      "title": "诸侯会于京师",
      "enTitle": "Lords Assemble at Royal Capital",
      "enAliases": [],
      "places": [
        "京师"
      ]
    },
    {
      "id": "tj_v002_b21",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -343,
      "eraLabel": "周显王二十六年",
      "title": "周显王致伯于秦与秦会诸侯于逢泽",
      "enTitle": "Zhou Grants Hegemony to Qin at Fengze",
      "enAliases": [],
      "places": [
        "咸阳",
        "逢泽",
        "洛阳"
      ]
    },
    {
      "id": "tj_v002_b22",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -341,
      "eraLabel": "周显王二十八年",
      "title": "马陵之战：孙膑减灶破庞涓",
      "enTitle": "Battle of Maling: Sun Bin Defeats Pang Juan",
      "enAliases": [
        "maling",
        "sun bin",
        "pang juan"
      ],
      "places": [
        "临淄",
        "大梁",
        "新郑",
        "马陵",
        "郢"
      ]
    },
    {
      "id": "tj_v002_b23",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -340,
      "eraLabel": "周显王二十九年",
      "title": "商鞅河西之战与魏徙大梁",
      "enTitle": "Shang Yang Hexi Campaign & Wei Moves to Daliang",
      "enAliases": [
        "shang yang",
        "hexi"
      ],
      "places": [
        "咸阳",
        "河西",
        "安邑",
        "大梁",
        "商于",
        "临淄",
        "邯郸"
      ]
    },
    {
      "id": "tj_v002_b24",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -338,
      "eraLabel": "周显王三十一年",
      "title": "秦孝公薨与商鞅车裂",
      "enTitle": "Death of Duke Xiao & Execution of Shang Yang",
      "enAliases": [
        "shang yang"
      ],
      "places": [
        "咸阳",
        "大梁",
        "商于",
        "郑"
      ]
    },
    {
      "id": "tj_v002_b25",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -337,
      "eraLabel": "周显王三十二年",
      "title": "韩相申不害卒",
      "enTitle": "Death of Chancellor Shen Buhai",
      "enAliases": [],
      "places": [
        "新郑"
      ]
    },
    {
      "id": "tj_v002_b26",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -336,
      "eraLabel": "周显王三十三年",
      "title": "孟子见梁惠王论仁义与利",
      "enTitle": "Mencius Meets King Hui of Liang",
      "enAliases": [
        "mencius",
        "mengzi"
      ],
      "places": [
        "邹",
        "大梁",
        "太丘"
      ]
    },
    {
      "id": "tj_v002_b27",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -335,
      "eraLabel": "周显王三十四年",
      "title": "秦伐韩拔宜阳",
      "enTitle": "Qin Captures Yiyang from Han",
      "enAliases": [],
      "places": [
        "咸阳",
        "宜阳",
        "新郑"
      ]
    },
    {
      "id": "tj_v002_b28",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -334,
      "eraLabel": "周显王三十五年",
      "title": "齐魏徐州相王与楚大败越尽取吴故地",
      "enTitle": "Xuzhou Mutual Kingship & Chu Conquers Yue",
      "enAliases": [
        "xuzhou"
      ],
      "places": [
        "徐州",
        "临淄",
        "大梁",
        "郢",
        "浙江",
        "会稽",
        "新郑"
      ]
    },
    {
      "id": "tj_v002_b29",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -333,
      "eraLabel": "周显王三十六年",
      "title": "楚围徐州与苏秦合纵六国",
      "enTitle": "Chu Besieges Xuzhou & Su Qin Vertical Alliance",
      "enAliases": [
        "su qin",
        "xuzhou",
        "vertical alliance",
        "diaoyin"
      ],
      "places": [
        "咸阳",
        "雕阴",
        "郢",
        "徐州",
        "洛阳",
        "蓟",
        "邯郸",
        "新郑",
        "大梁",
        "临淄",
        "洹水",
        "函谷关"
      ]
    },
    {
      "id": "tj_v002_b30",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -332,
      "eraLabel": "周显王三十七年",
      "title": "犀首破合纵与魏献阴晋于秦",
      "enTitle": "Gongsun Yan Breaks Alliance & Wei Cedes Yinjin",
      "enAliases": [],
      "places": [
        "咸阳",
        "阴晋",
        "大梁",
        "邯郸",
        "临淄",
        "蓟"
      ]
    },
    {
      "id": "tj_v002_b31",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -330,
      "eraLabel": "周显王三十九年",
      "title": "秦围焦曲沃与魏尽入河西地于秦",
      "enTitle": "Wei Cedes All Hexi Territory to Qin",
      "enAliases": [
        "hexi"
      ],
      "places": [
        "咸阳",
        "少梁",
        "河西",
        "焦",
        "曲沃"
      ]
    },
    {
      "id": "tj_v002_b32",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -329,
      "eraLabel": "周显王四十年",
      "title": "秦渡河取汾阴皮氏拔焦与楚怀王立",
      "enTitle": "Qin Crosses Yellow River & King Huai Ascends",
      "enAliases": [],
      "places": [
        "咸阳",
        "汾阴",
        "皮氏",
        "焦",
        "郢",
        "商丘",
        "临淄"
      ]
    },
    {
      "id": "tj_v002_b33",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -328,
      "eraLabel": "周显王四十一年",
      "title": "张仪取蒲阳、魏尽入上郡十五县于秦",
      "enTitle": "Zhang Yi Takes Puyang & Wei Cedes Shangjun",
      "enAliases": [
        "zhang yi",
        "shangjun"
      ],
      "places": [
        "咸阳",
        "蒲阳",
        "上郡",
        "大梁"
      ]
    },
    {
      "id": "tj_v002_b34",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -327,
      "eraLabel": "周显王四十二年",
      "title": "秦县义渠与归焦曲沃于魏",
      "enTitle": "Qin Makes Yiqu a County",
      "enAliases": [],
      "places": [
        "咸阳",
        "义渠",
        "焦",
        "曲沃"
      ]
    },
    {
      "id": "tj_v002_b35",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -326,
      "eraLabel": "周显王四十三年",
      "title": "赵武灵王即位尊礼肥义",
      "enTitle": "King Wuling of Zhao Ascends",
      "enAliases": [],
      "places": [
        "邯郸"
      ]
    },
    {
      "id": "tj_v002_b36",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -325,
      "eraLabel": "周显王四十四年",
      "title": "秦惠文王初称王与卫嗣君严法",
      "enTitle": "King Huiwen of Qin Assumes Royal Title",
      "enAliases": [],
      "places": [
        "咸阳",
        "濮阳",
        "大梁"
      ]
    },
    {
      "id": "tj_v002_b37",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -324,
      "eraLabel": "周显王四十五年",
      "title": "张仪伐魏取陕与苏秦奔齐反间",
      "enTitle": "Zhang Yi Takes Shan & Su Qin Flees to Qi",
      "enAliases": [
        "zhang yi",
        "su qin"
      ],
      "places": [
        "咸阳",
        "陕",
        "蓟",
        "临淄"
      ]
    },
    {
      "id": "tj_v002_b38",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -323,
      "eraLabel": "周显王四十六年",
      "title": "张仪会齐楚于啮桑与韩燕称王",
      "enTitle": "Meeting at Niesang & Han/Yan Assume Kingship",
      "enAliases": [
        "zhang yi"
      ],
      "places": [
        "咸阳",
        "啮桑",
        "新郑",
        "蓟",
        "邯郸"
      ]
    },
    {
      "id": "tj_v002_b39",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -322,
      "eraLabel": "周显王四十七年",
      "title": "张仪相魏与秦伐魏取曲沃平周",
      "enTitle": "Zhang Yi Serves Wei & Qin Takes Quwo",
      "enAliases": [
        "zhang yi"
      ],
      "places": [
        "咸阳",
        "大梁",
        "曲沃",
        "平周"
      ]
    },
    {
      "id": "tj_v002_b40",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -321,
      "eraLabel": "周显王四十八年",
      "title": "周显王崩、田婴封薛与孟尝君养士",
      "enTitle": "Death of King Xian & Lord Mengchang Retainers",
      "enAliases": [
        "mengchang"
      ],
      "places": [
        "洛阳",
        "蓟",
        "临淄",
        "薛",
        "郢",
        "新郑"
      ]
    },
    {
      "id": "tj_v003_b01",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003_demo.json",
      "year": -316,
      "eraLabel": "周慎靓王五年",
      "title": "秦司马错伐灭巴蜀",
      "enTitle": "Sima Cuo Conquers Ba and Shu",
      "enAliases": [
        "ba shu",
        "sima cuo"
      ],
      "places": [
        "咸阳",
        "成都",
        "江州"
      ]
    },
    {
      "id": "tj_v003_b02",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003_demo.json",
      "year": -312,
      "eraLabel": "周赧王三年",
      "title": "丹阳之战破楚取汉中",
      "enTitle": "Battle of Danyang & Qin Takes Hanzhong",
      "enAliases": [
        "danyang",
        "hanzhong"
      ],
      "places": [
        "丹阳",
        "汉中",
        "蓝田",
        "咸阳"
      ]
    }
  ]);

  const BEAT_BY_ID = deepFreeze({
    "tj_v001_b01": {
      "id": "tj_v001_b01",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -403,
      "eraLabel": "周威烈王二十三年",
      "title": "三家分晋：初命韩赵魏为诸侯"
    },
    "tj_v001_b02": {
      "id": "tj_v001_b02",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -402,
      "eraLabel": "周威烈王二十四年",
      "title": "周威烈王崩与盗杀楚声王"
    },
    "tj_v001_b03": {
      "id": "tj_v001_b03",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -401,
      "eraLabel": "周安王元年",
      "title": "秦伐魏至阳孤"
    },
    "tj_v001_b04": {
      "id": "tj_v001_b04",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -400,
      "eraLabel": "周安王二年",
      "title": "三晋伐楚、郑围阳翟与三君易位"
    },
    "tj_v001_b05": {
      "id": "tj_v001_b05",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -399,
      "eraLabel": "周安王三年",
      "title": "王子定奔晋与虢山崩壅河"
    },
    "tj_v001_b06": {
      "id": "tj_v001_b06",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -398,
      "eraLabel": "周安王四年",
      "title": "楚围郑与郑人杀相驷子阳"
    },
    "tj_v001_b07": {
      "id": "tj_v001_b07",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -397,
      "eraLabel": "周安王五年",
      "title": "聂政刺杀韩相侠累"
    },
    "tj_v001_b08": {
      "id": "tj_v001_b08",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -396,
      "eraLabel": "周安王六年",
      "title": "郑弑繻公与宋悼公薨"
    },
    "tj_v001_b09": {
      "id": "tj_v001_b09",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -394,
      "eraLabel": "周安王八年",
      "title": "齐伐鲁取最与郑负黍归韩"
    },
    "tj_v001_b10": {
      "id": "tj_v001_b10",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -393,
      "eraLabel": "周安王九年",
      "title": "魏伐郑与晋烈公薨"
    },
    "tj_v001_b11": {
      "id": "tj_v001_b11",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -391,
      "eraLabel": "周安王十一年",
      "title": "秦取韩宜阳六邑与田和迁齐康公"
    },
    "tj_v001_b12": {
      "id": "tj_v001_b12",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -390,
      "eraLabel": "周安王十二年",
      "title": "秦晋武城之战与鲁败齐于平陆"
    },
    "tj_v001_b13": {
      "id": "tj_v001_b13",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -389,
      "eraLabel": "周安王十三年",
      "title": "田和浊泽之会请为诸侯"
    },
    "tj_v001_b14": {
      "id": "tj_v001_b14",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -387,
      "eraLabel": "周安王十五年",
      "title": "秦取南郑、魏文侯薨与吴起奔楚"
    },
    "tj_v001_b15": {
      "id": "tj_v001_b15",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -386,
      "eraLabel": "周安王十六年",
      "title": "田氏代齐：初命田和为诸侯"
    },
    "tj_v001_b16": {
      "id": "tj_v001_b16",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -385,
      "eraLabel": "周安王十七年",
      "title": "秦献公归立与韩取郑阳城"
    },
    "tj_v001_b17": {
      "id": "tj_v001_b17",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -383,
      "eraLabel": "周安王十九年",
      "title": "魏败赵师于兔台"
    },
    "tj_v001_b18": {
      "id": "tj_v001_b18",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -382,
      "eraLabel": "周安王二十年",
      "title": "日全食"
    },
    "tj_v001_b19": {
      "id": "tj_v001_b19",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -381,
      "eraLabel": "周安王二十一年",
      "title": "楚悼王薨与吴起变法遇害"
    },
    "tj_v001_b20": {
      "id": "tj_v001_b20",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -380,
      "eraLabel": "周安王二十二年",
      "title": "齐伐燕取桑丘与三晋伐齐"
    },
    "tj_v001_b21": {
      "id": "tj_v001_b21",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -379,
      "eraLabel": "周安王二十三年",
      "title": "姜齐绝祀、田氏尽并齐与齐威王立"
    },
    "tj_v001_b22": {
      "id": "tj_v001_b22",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -378,
      "eraLabel": "周安王二十四年",
      "title": "狄败魏于浍与三晋伐齐至灵丘"
    },
    "tj_v001_b23": {
      "id": "tj_v001_b23",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -377,
      "eraLabel": "周安王二十五年",
      "title": "蜀取楚兹方与子思论卫政"
    },
    "tj_v001_b24": {
      "id": "tj_v001_b24",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -376,
      "eraLabel": "周安王二十六年",
      "title": "周安王崩与三晋废晋靖公分其地"
    },
    "tj_v001_b25": {
      "id": "tj_v001_b25",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -375,
      "eraLabel": "周烈王元年",
      "title": "韩哀侯灭郑徙都新郑"
    },
    "tj_v001_b26": {
      "id": "tj_v001_b26",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -373,
      "eraLabel": "周烈王三年",
      "title": "燕鲁魏三路伐齐与三国君薨"
    },
    "tj_v001_b27": {
      "id": "tj_v001_b27",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -372,
      "eraLabel": "周烈王四年",
      "title": "赵伐卫取都鄙七十三与魏败赵于北蔺"
    },
    "tj_v001_b28": {
      "id": "tj_v001_b28",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -371,
      "eraLabel": "周烈王五年",
      "title": "魏取楚鲁阳、严遂弑韩哀侯与魏国争立"
    },
    "tj_v001_b29": {
      "id": "tj_v001_b29",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -370,
      "eraLabel": "周烈王六年",
      "title": "齐威王来朝与烹阿封即墨"
    },
    "tj_v001_b30": {
      "id": "tj_v001_b30",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -369,
      "eraLabel": "周烈王七年",
      "title": "周烈王崩与韩赵伐魏浊泽之战"
    },
    "tj_v002_b01": {
      "id": "tj_v002_b01",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -368,
      "eraLabel": "周显王元年",
      "title": "齐伐魏取观津与赵侵齐取长城"
    },
    "tj_v002_b02": {
      "id": "tj_v002_b02",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -366,
      "eraLabel": "周显王三年",
      "title": "魏韩宅阳之会与秦败魏韩于洛阳"
    },
    "tj_v002_b03": {
      "id": "tj_v002_b03",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -365,
      "eraLabel": "周显王四年",
      "title": "魏伐宋"
    },
    "tj_v002_b04": {
      "id": "tj_v002_b04",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -364,
      "eraLabel": "周显王五年",
      "title": "石门之战：秦献公大败三晋"
    },
    "tj_v002_b05": {
      "id": "tj_v002_b05",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -362,
      "eraLabel": "周显王七年",
      "title": "浍水与少梁之战、秦孝公即位"
    },
    "tj_v002_b06": {
      "id": "tj_v002_b06",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -361,
      "eraLabel": "周显王八年",
      "title": "秦孝公下求贤令与卫鞅西入秦"
    },
    "tj_v002_b07": {
      "id": "tj_v002_b07",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -359,
      "eraLabel": "周显王十年",
      "title": "商鞅变法与徙木立信"
    },
    "tj_v002_b08": {
      "id": "tj_v002_b08",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -358,
      "eraLabel": "周显王十一年",
      "title": "秦败韩师于西山"
    },
    "tj_v002_b09": {
      "id": "tj_v002_b09",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -357,
      "eraLabel": "周显王十二年",
      "title": "魏韩会于鄗"
    },
    "tj_v002_b10": {
      "id": "tj_v002_b10",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -356,
      "eraLabel": "周显王十三年",
      "title": "赵燕会于阿与赵齐宋会于平陆"
    },
    "tj_v002_b11": {
      "id": "tj_v002_b11",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -355,
      "eraLabel": "周显王十四年",
      "title": "齐威王与魏惠王会田论宝"
    },
    "tj_v002_b12": {
      "id": "tj_v002_b12",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -354,
      "eraLabel": "周显王十五年",
      "title": "秦取魏少梁与魏伐赵围邯郸"
    },
    "tj_v002_b13": {
      "id": "tj_v002_b13",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -353,
      "eraLabel": "周显王十六年",
      "title": "桂陵之战：孙膑田忌围魏救赵"
    },
    "tj_v002_b14": {
      "id": "tj_v002_b14",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -352,
      "eraLabel": "周显王十七年",
      "title": "秦大良造伐魏与诸侯围襄陵"
    },
    "tj_v002_b15": {
      "id": "tj_v002_b15",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -351,
      "eraLabel": "周显王十八年",
      "title": "卫鞅降固阳、魏归邯郸与申不害相韩"
    },
    "tj_v002_b16": {
      "id": "tj_v002_b16",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -350,
      "eraLabel": "周显王十九年",
      "title": "秦徙都咸阳、废井田开阡陌与置三十一县"
    },
    "tj_v002_b17": {
      "id": "tj_v002_b17",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -348,
      "eraLabel": "周显王二十一年",
      "title": "商鞅更为赋税法"
    },
    "tj_v002_b18": {
      "id": "tj_v002_b18",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -347,
      "eraLabel": "周显王二十二年",
      "title": "赵公子范袭邯郸败死"
    },
    "tj_v002_b19": {
      "id": "tj_v002_b19",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -346,
      "eraLabel": "周显王二十三年",
      "title": "卫贬号曰侯服属三晋与鲁景公立"
    },
    "tj_v002_b20": {
      "id": "tj_v002_b20",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -344,
      "eraLabel": "周显王二十五年",
      "title": "诸侯会于京师"
    },
    "tj_v002_b21": {
      "id": "tj_v002_b21",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -343,
      "eraLabel": "周显王二十六年",
      "title": "周显王致伯于秦与秦会诸侯于逢泽"
    },
    "tj_v002_b22": {
      "id": "tj_v002_b22",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -341,
      "eraLabel": "周显王二十八年",
      "title": "马陵之战：孙膑减灶破庞涓"
    },
    "tj_v002_b23": {
      "id": "tj_v002_b23",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -340,
      "eraLabel": "周显王二十九年",
      "title": "商鞅河西之战与魏徙大梁"
    },
    "tj_v002_b24": {
      "id": "tj_v002_b24",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -338,
      "eraLabel": "周显王三十一年",
      "title": "秦孝公薨与商鞅车裂"
    },
    "tj_v002_b25": {
      "id": "tj_v002_b25",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -337,
      "eraLabel": "周显王三十二年",
      "title": "韩相申不害卒"
    },
    "tj_v002_b26": {
      "id": "tj_v002_b26",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -336,
      "eraLabel": "周显王三十三年",
      "title": "孟子见梁惠王论仁义与利"
    },
    "tj_v002_b27": {
      "id": "tj_v002_b27",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -335,
      "eraLabel": "周显王三十四年",
      "title": "秦伐韩拔宜阳"
    },
    "tj_v002_b28": {
      "id": "tj_v002_b28",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -334,
      "eraLabel": "周显王三十五年",
      "title": "齐魏徐州相王与楚大败越尽取吴故地"
    },
    "tj_v002_b29": {
      "id": "tj_v002_b29",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -333,
      "eraLabel": "周显王三十六年",
      "title": "楚围徐州与苏秦合纵六国"
    },
    "tj_v002_b30": {
      "id": "tj_v002_b30",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -332,
      "eraLabel": "周显王三十七年",
      "title": "犀首破合纵与魏献阴晋于秦"
    },
    "tj_v002_b31": {
      "id": "tj_v002_b31",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -330,
      "eraLabel": "周显王三十九年",
      "title": "秦围焦曲沃与魏尽入河西地于秦"
    },
    "tj_v002_b32": {
      "id": "tj_v002_b32",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -329,
      "eraLabel": "周显王四十年",
      "title": "秦渡河取汾阴皮氏拔焦与楚怀王立"
    },
    "tj_v002_b33": {
      "id": "tj_v002_b33",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -328,
      "eraLabel": "周显王四十一年",
      "title": "张仪取蒲阳、魏尽入上郡十五县于秦"
    },
    "tj_v002_b34": {
      "id": "tj_v002_b34",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -327,
      "eraLabel": "周显王四十二年",
      "title": "秦县义渠与归焦曲沃于魏"
    },
    "tj_v002_b35": {
      "id": "tj_v002_b35",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -326,
      "eraLabel": "周显王四十三年",
      "title": "赵武灵王即位尊礼肥义"
    },
    "tj_v002_b36": {
      "id": "tj_v002_b36",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -325,
      "eraLabel": "周显王四十四年",
      "title": "秦惠文王初称王与卫嗣君严法"
    },
    "tj_v002_b37": {
      "id": "tj_v002_b37",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -324,
      "eraLabel": "周显王四十五年",
      "title": "张仪伐魏取陕与苏秦奔齐反间"
    },
    "tj_v002_b38": {
      "id": "tj_v002_b38",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -323,
      "eraLabel": "周显王四十六年",
      "title": "张仪会齐楚于啮桑与韩燕称王"
    },
    "tj_v002_b39": {
      "id": "tj_v002_b39",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -322,
      "eraLabel": "周显王四十七年",
      "title": "张仪相魏与秦伐魏取曲沃平周"
    },
    "tj_v002_b40": {
      "id": "tj_v002_b40",
      "volume": 2,
      "volumeUrl": "data/tongjian/vol_002.json",
      "year": -321,
      "eraLabel": "周显王四十八年",
      "title": "周显王崩、田婴封薛与孟尝君养士"
    },
    "tj_v003_b01": {
      "id": "tj_v003_b01",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003_demo.json",
      "year": -316,
      "eraLabel": "周慎靓王五年",
      "title": "秦司马错伐灭巴蜀"
    },
    "tj_v003_b02": {
      "id": "tj_v003_b02",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003_demo.json",
      "year": -312,
      "eraLabel": "周赧王三年",
      "title": "丹阳之战破楚取汉中"
    }
  });

  const STATS = deepFreeze({
    "volumeCount": 3,
    "totalBeats": 72,
    "totalHuNotes": 587,
    "personCount": 70,
    "factionCount": 10,
    "perVolume": {
      "1": {
        "id": "vol_001",
        "url": "data/tongjian/vol_001.json",
        "volume": 1,
        "title": "资治通鉴 · 卷1 · 周纪一",
        "beatCount": 30,
        "huNoteCount": 262,
        "yearStart": -403,
        "yearEnd": -369,
        "isDemo": false
      },
      "2": {
        "id": "vol_002",
        "url": "data/tongjian/vol_002.json",
        "volume": 2,
        "title": "资治通鉴 · 卷2 · 周纪二",
        "beatCount": 40,
        "huNoteCount": 321,
        "yearStart": -368,
        "yearEnd": -321,
        "isDemo": false
      },
      "3": {
        "id": "vol_003",
        "url": "data/tongjian/vol_003_demo.json",
        "volume": 3,
        "title": "资治通鉴 · 卷三 · 周纪三（灭巴蜀与丹阳样本）",
        "beatCount": 2,
        "huNoteCount": 4,
        "yearStart": -316,
        "yearEnd": -312,
        "isDemo": true
      }
    }
  });

  return Object.freeze({
    VOLUMES_CATALOG,
    BEATS_INDEX,
    BEAT_BY_ID,
    STATS,
  });
});
