/**
 * AUTO-GENERATED SINGLE-SOURCE CATALOG — DO NOT EDIT BY HAND.
 * Regenerate via: node scripts/tongjian/sync_catalog.js
 * Verify parity via: node scripts/tongjian/sync_catalog.js --check
 *
 * Derived deterministically from data/tongjian/vol_*.json, factions_zhanguo.json,
 * persons_zhanguo.json, and catalog_en_meta.json.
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
      "isDemo": false,
      "subtitleZh": "周纪一",
      "subtitleTw": "周紀一",
      "subtitleEn": "Zhou Chronicle I",
      "badgeZh": "卷一 · 完整版",
      "badgeTw": "卷一 · 完整版",
      "badgeEn": "Vol. 1 · Complete",
      "aboutDetailZh": "涵盖三家分晋、魏文侯变法、田氏代齐与吴起变法。",
      "aboutDetailTw": "涵蓋三家分晉、魏文侯變法、田氏代齊與吳起變法。",
      "aboutDetailEn": "covering the Partition of Jin, Marquis Wen of Wei, Tian replacing Qi, and Wu Qi’s reforms."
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
      "isDemo": false,
      "subtitleZh": "周纪二",
      "subtitleTw": "周紀二",
      "subtitleEn": "Zhou Chronicle II",
      "badgeZh": "卷二 · 完整版",
      "badgeTw": "卷二 · 完整版",
      "badgeEn": "Vol. 2 · Complete",
      "aboutDetailZh": "涵盖商鞅变法、桂陵与马陵之战、河西之争、徐州相王、苏秦合纵与张仪取上郡。",
      "aboutDetailTw": "涵蓋商鞅變法、桂陵與馬陵之戰、河西之爭、徐州相王、蘇秦合縱與張儀取上郡。",
      "aboutDetailEn": "covering Shang Yang’s reforms, Guiling & Maling, Hexi, Xuzhou, Su Qin’s Vertical Alliance, and Zhang Yi’s Shangjun campaign."
    },
    {
      "id": "vol_003",
      "url": "data/tongjian/vol_003.json",
      "volume": 3,
      "title": "资治通鉴 · 卷3 · 周纪三",
      "label": "卷三 · 周纪三（23节完整）",
      "beatCount": 23,
      "huNoteCount": 355,
      "yearStart": -320,
      "yearEnd": -298,
      "isDemo": false,
      "subtitleZh": "周纪三",
      "subtitleTw": "周紀三",
      "subtitleEn": "Zhou Chronicle III",
      "badgeZh": "卷三 · 完整版",
      "badgeTw": "卷三 · 完整版",
      "badgeEn": "Vol. 3 · Complete",
      "aboutDetailZh": "涵盖五国攻秦、司马错灭巴蜀、丹阳蓝田取汉中、甘茂拔宜阳、赵武灵王胡服骑射、楚怀王入秦与孟尝君脱函谷关。",
      "aboutDetailTw": "涵蓋五國攻秦、司馬錯滅巴蜀、丹陽藍田取漢中、甘茂拔宜陽、趙武靈王胡服騎射、楚懷王入秦與孟嘗君脫函谷關。",
      "aboutDetailEn": "covering the Five-State attack on Hangu Pass, Sima Cuo’s conquest of Ba-Shu, Danyang & Lantian (Hanzhong), Gan Mao taking Yiyang, King Wuling’s nomad cavalry reforms, King Huai of Chu detained in Qin, and Lord Mengchang’s escape from Hangu Pass."
    },
    {
      "id": "vol_004",
      "url": "data/tongjian/vol_004.json",
      "volume": 4,
      "title": "资治通鉴 · 卷4 · 周纪四",
      "label": "卷四 · 周纪四（25节完整）",
      "beatCount": 25,
      "huNoteCount": 366,
      "yearStart": -297,
      "yearEnd": -273,
      "isDemo": false,
      "subtitleZh": "周纪四",
      "subtitleTw": "周紀四",
      "subtitleEn": "Zhou Chronicle IV",
      "badgeZh": "卷四 · 完整版",
      "badgeTw": "卷四 · 完整版",
      "badgeEn": "Vol. 4 · Complete",
      "aboutDetailZh": "涵盖赵灭中山与沙丘之乱、白起伊阙大破韩魏、秦齐东西称帝、乐毅五国破齐、蔺相如完璧归赵、渑池将相和与田单火牛复齐、白起拔郢、封信陵君及华阳之战。",
      "aboutDetailTw": "涵蓋趙滅中山與沙丘之亂、白起伊闕大破韓魏、秦齊東西稱帝、樂毅五國破齊、藺相如完璧歸趙、澠池將相和與田單火牛復齊、白起拔郢、封信陵君及華陽之戰。",
      "aboutDetailEn": "covering the Shaqiu Coup, Bai Qi’s Battle of Yique, Qin-Qi Western & Eastern Emperors, Yue Yi’s Five-State coalition against Qi, Lin Xiangru’s intact jade & Mianchi reconciliation, Tian Dan’s fire oxen, Bai Qi’s capture of Ying, Lord Xinling, and the Battle of Huayang."
    },
    {
      "id": "vol_005",
      "url": "data/tongjian/vol_005.json",
      "volume": 5,
      "title": "资治通鉴 · 卷5 · 周纪五",
      "label": "卷五 · 周纪五（16节完整）",
      "beatCount": 16,
      "huNoteCount": 331,
      "yearStart": -272,
      "yearEnd": -256,
      "isDemo": false,
      "subtitleZh": "周纪五",
      "subtitleTw": "周紀五",
      "subtitleEn": "Zhou Chronicle V",
      "badgeZh": "卷五 · 完整版",
      "badgeTw": "卷五 · 完整版",
      "badgeEn": "Vol. 5 · Complete",
      "aboutDetailZh": "涵盖阏与之战与范雎远交近攻、触龙说太后、上党之变与长平之战、毛遂自荐、鲁仲连义不帝秦、信陵君窃符救赵解邯郸围、吕不韦奇货可居及秦灭西周（《周纪》全五卷完结）。",
      "aboutDetailTw": "涵蓋閼與之戰與范雎遠交近攻、觸龍說太后、上黨之變與長平之戰、毛遂自薦、魯仲連義不帝秦、信陵君竊符救趙解邯鄲圍、呂不韋奇貨可居及秦滅西周（《周紀》全五卷完結）。",
      "aboutDetailEn": "covering the Battle of Eyu, Fan Ju’s distant-allies strategy, Chu Long advising Queen Dowager Zhao, Shangdang & the Battle of Changping, Mao Sui, Lu Zhonglian, Lord Xinling’s relief of Handan, Lu Buwei backing Yiren, and Qin’s conquest of Western Zhou (completing all five Zhou Chronicles)."
    },
    {
      "id": "vol_006",
      "url": "data/tongjian/vol_006.json",
      "volume": 6,
      "title": "资治通鉴 · 卷6 · 秦纪一",
      "label": "卷六 · 秦纪一（28节完整）",
      "beatCount": 28,
      "huNoteCount": 371,
      "yearStart": -255,
      "yearEnd": -228,
      "isDemo": false,
      "subtitleZh": "秦纪一",
      "subtitleTw": "秦紀一",
      "subtitleEn": "Qin Chronicles I",
      "badgeZh": "卷六 · 完整版",
      "badgeTw": "卷六 · 完整版",
      "badgeEn": "Vol. 6 · Full",
      "aboutDetailZh": "涵盖蔡泽代范雎、荀卿论兵、吕不韦灭东周置三川郡、信陵君河外破秦、郑国渠、李牧破匈奴与宜安败秦、秦王政亲政平嫪毐、李斯《谏逐客书》、韩非使秦遇害、内史腾灭韩、王翦克邯郸灭赵及荆轲入秦。",
      "aboutDetailTw": "涵蓋蔡澤代范雎、荀卿論兵、呂不韋滅東周置三川郡、信陵君河外破秦、鄭國渠、李牧破匈奴與宜安敗秦、秦王政親政平嫪毐、李斯《諫逐客書》、韓非使秦遇害、內史騰滅韓、王翦克邯鄲滅趙及荊軻入秦。",
      "aboutDetailEn": "Covers Cai Ze succeeding Fan Ju, Xunzi on warfare, Lu Buwei ending Eastern Zhou, Xinling's victory outside Hangu, the Zhengguo Canal, Li Mu routing the Xiongnu and Qin at Yi'an, Ying Zheng suppressing Lao Ai, Li Si's Memorial Against Expelling Guests, Han Fei's death, Qin's conquests of Han and Zhao, and Jing Ke's mission to Qin."
    },
    {
      "id": "vol_007",
      "url": "data/tongjian/vol_007.json",
      "volume": 7,
      "title": "资治通鉴 · 卷7 · 秦纪二",
      "label": "卷七 · 秦纪二（18节完整）",
      "beatCount": 18,
      "huNoteCount": 286,
      "yearStart": -227,
      "yearEnd": -209,
      "isDemo": false,
      "subtitleZh": "秦纪二",
      "subtitleTw": "秦紀二",
      "subtitleEn": "Qin Chronicles II",
      "badgeZh": "卷七 · 完整版",
      "badgeTw": "卷七 · 完整版",
      "badgeEn": "Vol. 7 · Full",
      "aboutDetailZh": "涵盖荆轲刺秦、王贲灌大梁灭魏、王翦破楚、灭燕代齐与秦王政统一称始皇帝、废分封置郡县、泰山封禅与博浪沙狙击、北击匈奴筑长城与南平百越、焚书坑儒、沙丘之变、大泽乡陈胜吴广起义建张楚及刘邦项梁起兵。",
      "aboutDetailTw": "涵蓋荊軻刺秦、王賁灌大梁滅魏、王翦破楚、滅燕代齊與秦王政統一稱始皇帝、廢分封置郡縣、泰山封禪與博浪沙狙擊、北擊匈奴築長城與南平百越、焚書坑儒、沙丘之變、大澤鄉陳勝吳廣起義建張楚及劉邦項梁起兵。",
      "aboutDetailEn": "Covers Jing Ke's assassination attempt, Wang Ben flooding Daliang to end Wei, Wang Jian conquering Chu, the falls of Yan, Dai, and Qi, Qin Shi Huang's unification and commandery-county reforms, Mount Tai Fengshan and Zhang Liang's Bolangsha strike, the Great Wall against the Xiongnu and conquest of Baiyue, Burning of Books and Burying of Scholars, the Shaqiu Coup, Chen Sheng and Wu Guang's Daze Village Uprising founding Zhangchu, and Liu Bang and Xiang Liang rising in arms."
    },
    {
      "id": "vol_008",
      "url": "data/tongjian/vol_008.json",
      "volume": 8,
      "title": "资治通鉴 · 卷8 · 秦纪三",
      "label": "卷八 · 秦纪三（10节完整）",
      "beatCount": 10,
      "huNoteCount": 265,
      "yearStart": -208,
      "yearEnd": -207,
      "isDemo": false,
      "subtitleZh": "秦纪三",
      "subtitleTw": "秦紀三",
      "subtitleEn": "Qin Chronicles III",
      "badgeZh": "卷八 · 完整版",
      "badgeTw": "卷八 · 完整版",
      "badgeEn": "Vol. 8 · Full",
      "aboutDetailZh": "涵盖章邯破周文与陈胜败亡、项梁渡江立楚怀王与韩王成、李斯上《督责书》及遭赵高构陷腰斩、定陶之战项梁阵亡、楚怀王约先入关中者王之、项羽斩宋义并破釜沉舟大胜巨鹿、章邯殷墟降楚、赵高指鹿为马与望夷宫弑二世、子婴诛赵高及刘邦破武关蓝田逼近咸阳（《秦纪》全三卷完结）。",
      "aboutDetailTw": "涵蓋章邯破周文與陳勝敗亡、項梁渡江立楚懷王與韓王成、李斯上《督責書》及遭趙高構陷腰斬、定陶之戰項梁陣亡、楚懷王約先入關中者王之、項羽斬宋義並破釜沉舟大勝巨鹿、章邯殷墟降楚、趙高指鹿為馬與望夷宮弒二世、子嬰誅趙高及劉邦破武關藍田逼近咸陽（《秦紀》全三卷完結）。",
      "aboutDetailEn": "Covers Zhang Han routing Zhou Wen and the fall of Chen Sheng, Xiang Liang crossing the Yangtze to enthrone King Huai of Chu and King Cheng of Han, Li Si's Supervision-and-Accountability memorial and execution under Zhao Gao, Xiang Liang's defeat at Dingtao, King Huai's compact for Guanzhong, Xiang Yu slaying Song Yi and shattering Qin at the Battle of Julu, Zhang Han's surrender at Yinxu, Zhao Gao's Deer-as-Horse test and the Wangyi Palace coup against Qin Er Shi, Ziying slaying Zhao Gao, and Liu Bang breaching Wuguan and Lantian toward Xianyang (completing all three Qin Chronicles)."
    },
    {
      "id": "vol_009",
      "url": "data/tongjian/vol_009.json",
      "volume": 9,
      "title": "资治通鉴 · 卷9 · 汉纪一",
      "label": "卷九 · 汉纪一（10节完整）",
      "beatCount": 10,
      "huNoteCount": 206,
      "yearStart": -206,
      "yearEnd": -205,
      "isDemo": false,
      "subtitleZh": "汉纪一",
      "subtitleTw": "漢紀一",
      "subtitleEn": "Han Chronicle I",
      "badgeZh": "卷九 · 完整版",
      "badgeTw": "卷九 · 完整版",
      "badgeEn": "Vol. 9 · Full",
      "aboutDetailZh": "涵盖子婴轵道降汉与秦亡、萧何收秦图籍与约法三章、新安坑秦降卒、鸿门宴与项羽屠烧咸阳、尊义帝并分封十八诸侯王、烧绝栈道、萧何追韩信与汉中登坛拜将、出故道袭雍还定三秦、义帝遇弑与董公发丧讨楚、彭城之战与下邑画策、荥阳京索相持、灌废丘平雍及韩信木罂渡河灭魏禽夏说。",
      "aboutDetailTw": "涵蓋子嬰軹道降漢與秦亡、蕭何收秦圖籍與約法三章、新安坑秦降卒、鴻門宴與項羽屠燒咸陽、尊義帝並分封十八諸侯王、燒絕棧道、蕭何追韓信與漢中登壇拜將、出故道襲雍還定三秦、義帝遇弒與董公發喪討楚、彭城之戰與下邑畫策、滎陽京索相持、灌廢丘平雍及韓信木罌渡河滅魏禽夏說。",
      "aboutDetailEn": "Covers Ziying's surrender at Zhidao and the fall of Qin, Xiao He seizing Qin archives and Liu Bang's Three-Article Compact, the Xin'an massacre, the Feast at Hong Gate and Xiang Yu's sack of Xianyang, the enfeoffment of the Eighteen Kingdoms and burning of the plank roads, Xiao He pursuing Han Xin and the Hanzhong altar appointment, reconquest of the Three Qin, the assassination of Emperor Yi and coalition against Chu, the Battle of Pengcheng and Xiayi strategy, the Xingyang-Jingsuo standoff, the fall of Feiqiu, and Han Xin's wooden-tub crossing to conquer Wei and capture Xia Yue of Dai."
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
      "shortTitle": "三家分晋",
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
      "shortTitle": "威烈王崩·杀楚声王",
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
      "shortTitle": "秦伐魏至阳孤",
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
      "shortTitle": "三晋伐楚·郑围阳翟",
      "enTitle": "Three Jin Invade Chu & Siege of Yangdi",
      "enAliases": [],
      "places": [
        "阳翟",
        "新郑",
        "安邑",
        "桑丘",
        "中牟"
      ]
    },
    {
      "id": "tj_v001_b05",
      "volume": 1,
      "volumeUrl": "data/tongjian/vol_001.json",
      "year": -399,
      "eraLabel": "周安王三年",
      "title": "王子定奔晋与虢山崩壅河",
      "shortTitle": "王子定奔晋·虢山崩",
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
      "shortTitle": "楚围郑·郑杀驷子阳",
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
      "shortTitle": "聂政刺韩相侠累",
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
      "shortTitle": "郑弑繻公·宋悼公薨",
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
      "shortTitle": "齐伐鲁·负黍归韩",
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
      "shortTitle": "魏伐郑·晋烈公薨",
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
      "shortTitle": "秦伐韩·田和迁康公",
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
      "shortTitle": "秦晋战武城·鲁败齐",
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
      "shortTitle": "田和浊泽之会",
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
      "shortTitle": "魏文侯薨·吴起奔楚",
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
      "shortTitle": "田氏代齐",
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
      "shortTitle": "秦献公立·韩取阳城",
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
      "shortTitle": "魏败赵师于兔台",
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
      "shortTitle": "日食既",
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
      "shortTitle": "吴起遇害",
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
      "shortTitle": "齐取桑丘·三晋伐齐",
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
      "shortTitle": "姜齐绝祀·齐威王立",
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
      "shortTitle": "狄败魏·三晋伐齐",
      "enTitle": "Three Jin Advance to Lingqiu",
      "enAliases": [],
      "places": [
        "安邑",
        "灵丘",
        "浍",
        "阳翟",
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
      "shortTitle": "蜀取兹方·子思论政",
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
      "shortTitle": "周安王崩·废晋靖公",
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
      "shortTitle": "韩灭郑徙新郑",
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
      "shortTitle": "燕鲁魏伐齐·三君薨",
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
      "shortTitle": "赵伐卫·魏败赵师",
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
      "shortTitle": "弑韩哀侯·魏国争立",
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
      "shortTitle": "齐朝周·烹阿封即墨",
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
      "shortTitle": "周烈王崩·浊泽之战",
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
      "shortTitle": "齐取观津·赵取长城",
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
      "shortTitle": "宅阳之会·秦败魏韩",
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
      "shortTitle": "魏伐宋",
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
      "shortTitle": "秦石门败三晋",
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
      "shortTitle": "少梁之战·秦孝公立",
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
      "shortTitle": "孝公求贤·卫鞅入秦",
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
      "shortTitle": "商鞅变法",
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
      "shortTitle": "秦败韩师于西山",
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
      "shortTitle": "魏韩会于鄗",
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
      "shortTitle": "赵燕会阿·平陆之会",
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
      "shortTitle": "齐魏会田论宝",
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
      "shortTitle": "秦取少梁·魏围邯郸",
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
      "shortTitle": "桂陵围魏救赵",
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
      "shortTitle": "秦伐魏·诸侯围襄陵",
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
      "shortTitle": "魏归邯郸·申不害相韩",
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
      "shortTitle": "秦徙都咸阳",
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
      "shortTitle": "商鞅更为赋税法",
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
      "shortTitle": "赵公子范袭邯郸",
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
      "shortTitle": "卫贬为侯·鲁景公立",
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
      "shortTitle": "诸侯会于京师",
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
      "shortTitle": "周致伯于秦·会逢泽",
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
      "shortTitle": "马陵破魏",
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
      "shortTitle": "河西之战·魏徙大梁",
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
      "shortTitle": "商鞅车裂",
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
      "shortTitle": "韩相申不害卒",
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
      "shortTitle": "孟子见梁惠王",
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
      "shortTitle": "秦伐韩拔宜阳",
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
      "shortTitle": "徐州相王·楚大败越",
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
      "shortTitle": "苏秦合纵六国",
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
      "shortTitle": "犀首破纵·魏献阴晋",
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
      "shortTitle": "魏尽入河西于秦",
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
      "shortTitle": "秦取汾阴·楚怀王立",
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
      "shortTitle": "秦取蒲阳·魏入上郡",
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
      "shortTitle": "秦县义渠·归焦曲沃",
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
      "shortTitle": "赵武灵王即位",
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
      "shortTitle": "秦称王·卫嗣君严法",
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
      "shortTitle": "张仪取陕·苏秦奔齐",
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
      "shortTitle": "啮桑之会·韩燕称王",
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
      "shortTitle": "张仪相魏·秦取曲沃",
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
      "shortTitle": "显王崩·孟尝君养士",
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
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -320,
      "eraLabel": "周慎靓王元年",
      "title": "卫更贬号曰君",
      "shortTitle": "卫更贬号曰君",
      "enTitle": "State of Wey Further Demotes Title to Lord",
      "enAliases": [
        "wey demoted",
        "wei jun"
      ],
      "places": [
        "濮阳",
        "大梁"
      ]
    },
    {
      "id": "tj_v003_b02",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -319,
      "eraLabel": "周慎靓王二年",
      "title": "秦伐韩取鄢与孟子论天下定于一",
      "shortTitle": "秦取鄢·孟子论定于一",
      "enTitle": "Qin Takes Yan from Han & Mencius on Unification",
      "enAliases": [
        "mencius",
        "ding yu yi",
        "wei xiangwang"
      ],
      "places": [
        "咸阳",
        "鄢",
        "新郑",
        "大梁"
      ]
    },
    {
      "id": "tj_v003_b03",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -318,
      "eraLabel": "周慎靓王三年",
      "title": "五国合纵攻秦函谷关与宋初称王",
      "shortTitle": "五国攻秦·宋称王",
      "enTitle": "Five-State Coalition Attacks Hangu Pass & Song Claims Kingship",
      "enAliases": [
        "hangu pass",
        "five state alliance",
        "song king"
      ],
      "places": [
        "函谷关",
        "咸阳",
        "郢",
        "邯郸",
        "大梁",
        "新郑",
        "蓟",
        "商丘"
      ]
    },
    {
      "id": "tj_v003_b04",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -317,
      "eraLabel": "周慎靓王四年",
      "title": "脩鱼之战秦破韩师、苏秦遇刺与魏背纵和秦",
      "shortTitle": "脩鱼破韩·苏秦遇刺",
      "enTitle": "Battle of Xiuyu, Assassination of Su Qin & Wei Leaves Alliance",
      "enAliases": [
        "xiuyu",
        "su qin",
        "zhang yi"
      ],
      "places": [
        "咸阳",
        "脩鱼",
        "浊泽",
        "新郑",
        "大梁",
        "临淄",
        "曲阜"
      ]
    },
    {
      "id": "tj_v003_b05",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -316,
      "eraLabel": "周慎靓王五年",
      "title": "司马错伐灭巴蜀与燕王哙让国子之",
      "shortTitle": "秦灭巴蜀·燕让国",
      "enTitle": "Sima Cuo Conquers Ba and Shu & King Kuai of Yan Abdicates to Zizhi",
      "enAliases": [
        "ba shu",
        "sima cuo",
        "yan kuai",
        "zizhi"
      ],
      "places": [
        "咸阳",
        "成都",
        "江州",
        "蓟"
      ]
    },
    {
      "id": "tj_v003_b06",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -315,
      "eraLabel": "周慎靓王六年",
      "title": "周慎靓王崩、周赧王即位",
      "shortTitle": "周慎靓王崩·赧王立",
      "enTitle": "Death of King Shenjing of Zhou & King Nan Ascends",
      "enAliases": [
        "king nan of zhou",
        "zhou nanwang"
      ],
      "places": [
        "洛阳"
      ]
    },
    {
      "id": "tj_v003_b07",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -314,
      "eraLabel": "周赧王元年",
      "title": "秦侵义渠取曲沃岸门与齐宣王伐燕",
      "shortTitle": "秦侵义渠·齐破燕",
      "enTitle": "Qin Raids Yiqu, Quwo & Anmen; King Xuan of Qi Conquers Yan",
      "enAliases": [
        "anmen",
        "qi invades yan",
        "mencius",
        "zizhi"
      ],
      "places": [
        "咸阳",
        "义渠",
        "曲沃",
        "岸门",
        "新郑",
        "临淄",
        "蓟"
      ]
    },
    {
      "id": "tj_v003_b08",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -313,
      "eraLabel": "周赧王二年",
      "title": "秦拔赵蔺与张仪商于六百里欺楚",
      "shortTitle": "秦拔赵蔺·商于欺楚",
      "enTitle": "Qin Captures Lin from Zhao & Zhang Yi Deceives Chu Over Shangyu",
      "enAliases": [
        "shangyu",
        "zhang yi",
        "chu huaiwang",
        "lin"
      ],
      "places": [
        "咸阳",
        "蔺",
        "郢",
        "商于",
        "临淄"
      ]
    },
    {
      "id": "tj_v003_b09",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -312,
      "eraLabel": "周赧王三年",
      "title": "丹阳之战破楚取汉中、蓝田再捷与燕昭王筑台招贤",
      "shortTitle": "丹阳取汉中·燕筑台",
      "enTitle": "Battles of Danyang & Lantian, Qin Takes Hanzhong & King Zhao of Yan Recruits Worthies",
      "enAliases": [
        "danyang",
        "lantian",
        "hanzhong",
        "yan zhaowang",
        "guo wei",
        "yue yi"
      ],
      "places": [
        "咸阳",
        "丹阳",
        "汉中",
        "蓝田",
        "邓",
        "新郑",
        "大梁",
        "蓟"
      ]
    },
    {
      "id": "tj_v003_b10",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -311,
      "eraLabel": "周赧王四年",
      "title": "张仪游说六国连横与秦惠王薨纵约复兴",
      "shortTitle": "张仪连横·秦惠王薨",
      "enTitle": "Zhang Yi Horizontal Alliance Tour & Death of King Huiwen of Qin",
      "enAliases": [
        "zhang yi",
        "horizontal alliance",
        "lianheng",
        "zheng xiu"
      ],
      "places": [
        "成都",
        "咸阳",
        "郢",
        "新郑",
        "临淄",
        "邯郸",
        "蓟"
      ]
    },
    {
      "id": "tj_v003_b11",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -310,
      "eraLabel": "周赧王五年",
      "title": "张仪去秦相魏卒、孟子论大丈夫与甘茂平蜀",
      "shortTitle": "张仪卒·甘茂平蜀",
      "enTitle": "Zhang Yi Serves Wei & Dies, Mencius on Great Men & Gan Mao Executes Chen Zhuang",
      "enAliases": [
        "zhang yi",
        "mencius",
        "da zhangfu",
        "gan mao",
        "gongsun yan"
      ],
      "places": [
        "咸阳",
        "大梁",
        "临淄",
        "郢",
        "成都",
        "临晋",
        "邯郸"
      ]
    },
    {
      "id": "tj_v003_b12",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -309,
      "eraLabel": "周赧王六年",
      "title": "秦初置丞相以樗里疾为右丞相",
      "shortTitle": "秦初置丞相",
      "enTitle": "Qin Institutes the Office of Chancellor (Chuli Ji Appointed Right Chancellor)",
      "enAliases": [
        "chancellor",
        "chengxiang",
        "chuli ji"
      ],
      "places": [
        "咸阳"
      ]
    },
    {
      "id": "tj_v003_b13",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -308,
      "eraLabel": "周赧王七年",
      "title": "秦魏会应与甘茂息壤之盟",
      "shortTitle": "秦魏会应·息壤之盟",
      "enTitle": "Qin-Wei Meeting at Ying & Gan Mao's Oath at Xirang",
      "enAliases": [
        "xirang",
        "gan mao",
        "yiyang"
      ],
      "places": [
        "应",
        "咸阳",
        "息壤",
        "宜阳",
        "大梁",
        "新郑"
      ]
    },
    {
      "id": "tj_v003_b14",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -307,
      "eraLabel": "周赧王八年",
      "title": "甘茂拔宜阳、秦武王举鼎绝脉与赵武灵王胡服骑射",
      "shortTitle": "秦拔宜阳·胡服骑射",
      "enTitle": "Gan Mao Takes Yiyang, Death of King Wu & Zhao's Nomad Cavalry Reforms",
      "enAliases": [
        "yiyang",
        "hufu qishe",
        "king wuling of zhao",
        "gan mao"
      ],
      "places": [
        "咸阳",
        "宜阳",
        "洛阳",
        "蓟",
        "邯郸",
        "房子",
        "中山",
        "代"
      ]
    },
    {
      "id": "tj_v003_b15",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -306,
      "eraLabel": "周赧王九年",
      "title": "秦归韩武遂甘茂奔齐与赵西略榆中",
      "shortTitle": "甘茂奔齐·赵略榆中",
      "enTitle": "Qin Returns Wusui, Gan Mao Flees to Qi & Zhao Campaigns to Yuzhong",
      "enAliases": [
        "gan mao",
        "wusui",
        "yuzhong"
      ],
      "places": [
        "咸阳",
        "宜阳",
        "武遂",
        "蒲阪",
        "临淄",
        "邯郸",
        "中山",
        "榆中"
      ]
    },
    {
      "id": "tj_v003_b16",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -305,
      "eraLabel": "周赧王十年",
      "title": "赵伐中山取四邑与秦宣太后魏冉执政",
      "shortTitle": "赵伐中山·魏冉执政",
      "enTitle": "Zhao Attacks Zhongshan & Queen Dowager Xuan and Wei Ran Take Power",
      "enAliases": [
        "zhongshan",
        "wei ran",
        "queen dowager xuan"
      ],
      "places": [
        "邯郸",
        "鄗",
        "封龙",
        "东垣",
        "中山",
        "咸阳"
      ]
    },
    {
      "id": "tj_v003_b17",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -304,
      "eraLabel": "周赧王十一年",
      "title": "秦楚黄棘之盟与复归上庸",
      "shortTitle": "秦楚黄棘之盟",
      "enTitle": "Qin-Chu Alliance at Huangji & Return of Shangyong",
      "enAliases": [
        "huangji",
        "shangyong"
      ],
      "places": [
        "黄棘",
        "上庸",
        "咸阳",
        "郢都"
      ]
    },
    {
      "id": "tj_v003_b18",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -303,
      "eraLabel": "周赧王十二年",
      "title": "秦取蒲阪武遂与齐韩魏合兵伐楚",
      "shortTitle": "秦取蒲阪·三国伐楚",
      "enTitle": "Qin Seizes Puban and Wusui; Qi, Han & Wei Invade Chu",
      "enAliases": [
        "puban",
        "wusui"
      ],
      "places": [
        "咸阳",
        "蒲阪",
        "晋阳",
        "封陵",
        "武遂",
        "临淄",
        "大梁",
        "新郑",
        "郢都"
      ]
    },
    {
      "id": "tj_v003_b19",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -302,
      "eraLabel": "周赧王十三年",
      "title": "临晋之会秦归蒲阪与楚太子亡归",
      "shortTitle": "临晋会·楚太子亡归",
      "enTitle": "Meeting at Linjin, Return of Puban & Chu Crown Prince Flees Qin",
      "enAliases": [
        "linjin",
        "puban"
      ],
      "places": [
        "咸阳",
        "临晋",
        "蒲阪",
        "郢都"
      ]
    },
    {
      "id": "tj_v003_b20",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -301,
      "eraLabel": "周赧王十四年",
      "title": "垂沙重丘之战杀唐昩、司马错定蜀与赵破中山",
      "shortTitle": "垂沙破楚·赵破中山",
      "enTitle": "Battle of Chongqiu (Chuisha), Sima Cuo Pacifies Shu & Zhao Routs Zhongshan",
      "enAliases": [
        "chongqiu",
        "chuisha",
        "tang mo",
        "sima cuo",
        "zhongshan"
      ],
      "places": [
        "咸阳",
        "穰",
        "成都",
        "重丘",
        "大梁",
        "临淄",
        "邯郸",
        "中山"
      ]
    },
    {
      "id": "tj_v003_b21",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -300,
      "eraLabel": "周赧王十五年",
      "title": "华阳君破楚取襄城、楼缓相秦与武灵王欲立赵何",
      "shortTitle": "秦取襄城·楼缓相秦",
      "enTitle": "Lord Huayang Takes Xiangcheng from Chu & Lou Huan Becomes Qin Chancellor",
      "enAliases": [
        "xiangcheng",
        "huayang",
        "lou huan"
      ],
      "places": [
        "咸阳",
        "襄城",
        "郢都",
        "临淄",
        "邯郸"
      ]
    },
    {
      "id": "tj_v003_b22",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -299,
      "eraLabel": "周赧王十六年",
      "title": "赵武灵王传国自号主父与楚怀王入秦被扣",
      "shortTitle": "主父传国·怀王入秦",
      "enTitle": "King Wuling Becomes Zhufu & King Huai of Chu Detained in Qin",
      "enAliases": [
        "zhufu",
        "wuguan",
        "king huai of chu",
        "king wuling"
      ],
      "places": [
        "邯郸",
        "云中",
        "九原",
        "咸阳",
        "武关",
        "郢",
        "临淄"
      ]
    },
    {
      "id": "tj_v003_b23",
      "volume": 3,
      "volumeUrl": "data/tongjian/vol_003.json",
      "year": -298,
      "eraLabel": "周赧王十七年",
      "title": "孟尝君鸡鸣狗盗脱秦、秦出武关破楚与平原君养士",
      "shortTitle": "鸡鸣狗盗·秦破楚",
      "enTitle": "Lord Mengchang's Escape from Qin, Qin Strikes Chu & Lord Pingyuan's Debaters",
      "enAliases": [
        "lord mengchang",
        "hangu pass",
        "lord pingyuan",
        "gongsun long",
        "white horse"
      ],
      "places": [
        "咸阳",
        "函谷关",
        "临淄",
        "武关",
        "郢",
        "邯郸",
        "曲阜"
      ]
    },
    {
      "id": "tj_v004_b01",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -297,
      "eraLabel": "周赧王十八年",
      "title": "楚怀王逃秦走赵未遂复被执归",
      "shortTitle": "楚怀王逃秦未遂",
      "enTitle": "King Huai of Chu's Failed Escape from Qin",
      "enAliases": [],
      "places": [
        "咸阳",
        "邯郸",
        "代",
        "大梁",
        "曲阜"
      ]
    },
    {
      "id": "tj_v004_b02",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -296,
      "eraLabel": "周赧王十九年",
      "title": "楚怀王卒于秦、五国攻秦至盐氏与魏韩易君",
      "shortTitle": "怀王卒秦·五国击秦",
      "enTitle": "Death of King Huai & Five-State Coalition Strikes Qin at Yanshi",
      "enAliases": [],
      "places": [
        "咸阳",
        "盐氏",
        "武遂",
        "封陵",
        "临淄",
        "代",
        "西河"
      ]
    },
    {
      "id": "tj_v004_b03",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -295,
      "eraLabel": "周赧王二十年",
      "title": "赵灭中山与沙丘宫之乱主父饿死",
      "shortTitle": "赵灭中山·沙丘之乱",
      "enTitle": "Zhao Conquers Zhongshan & Shaqiu Palace Coup",
      "enAliases": [
        "shaqiu coup",
        "zhongshan",
        "king wuling"
      ],
      "places": [
        "邯郸",
        "中山",
        "肤施",
        "沙丘",
        "代",
        "咸阳",
        "襄城"
      ]
    },
    {
      "id": "tj_v004_b04",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -294,
      "eraLabel": "周赧王二十一年",
      "title": "秦败魏师于解",
      "shortTitle": "秦败魏师于解",
      "enTitle": "Qin Defeats Wei at Xie",
      "enAliases": [],
      "places": [
        "咸阳",
        "解",
        "大梁"
      ]
    },
    {
      "id": "tj_v004_b05",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -293,
      "eraLabel": "周赧王二十二年",
      "title": "白起伊阙大破韩魏斩首二十四万与秦胁楚和",
      "shortTitle": "白起伊阙破韩魏",
      "enTitle": "Bai Qi Crushes Han & Wei at Battle of Yique",
      "enAliases": [
        "battle of yique",
        "yique",
        "bai qi"
      ],
      "places": [
        "咸阳",
        "伊阙",
        "新郑",
        "大梁",
        "郢"
      ]
    },
    {
      "id": "tj_v004_b06",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -292,
      "eraLabel": "周赧王二十三年",
      "title": "楚顷襄王迎妇于秦与司马光引荀卿论道",
      "shortTitle": "楚婚仇秦·司马论道",
      "enTitle": "Chu Marries into Qin & Sima Guang Cites Xunzi",
      "enAliases": [],
      "places": [
        "咸阳",
        "郢"
      ]
    },
    {
      "id": "tj_v004_b07",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -291,
      "eraLabel": "周赧王二十四年",
      "title": "秦拔韩宛与魏冉复相封穰陶",
      "shortTitle": "秦拔宛·魏冉复相",
      "enTitle": "Qin Takes Wan & Wei Ran Reappointed as Chancellor",
      "enAliases": [],
      "places": [
        "咸阳",
        "宛",
        "新郑",
        "穰",
        "陶",
        "邓"
      ]
    },
    {
      "id": "tj_v004_b08",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -290,
      "eraLabel": "周赧王二十五年",
      "title": "魏献河东韩献武遂于秦与芒卯见重",
      "shortTitle": "魏韩割地·芒卯见重",
      "enTitle": "Wei Cedes Hedong, Han Cedes Wusui & Mang Mao Rises",
      "enAliases": [],
      "places": [
        "咸阳",
        "河东",
        "武遂",
        "大梁",
        "新郑"
      ]
    },
    {
      "id": "tj_v004_b09",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -289,
      "eraLabel": "周赧王二十六年",
      "title": "白起司马错伐魏至轵取六十一城",
      "shortTitle": "白起伐魏取六十一城",
      "enTitle": "Bai Qi & Sima Cuo Take 61 Cities in Wei to Zhi",
      "enAliases": [],
      "places": [
        "咸阳",
        "轵",
        "大梁"
      ]
    },
    {
      "id": "tj_v004_b10",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -288,
      "eraLabel": "周赧王二十七年",
      "title": "秦齐称东西帝旋去帝号与秦拔赵杜阳",
      "shortTitle": "秦齐称东西帝",
      "enTitle": "Qin & Qi Claim Western and Eastern Emperor Titles",
      "enAliases": [
        "western emperor",
        "eastern emperor",
        "dongdi",
        "xidi"
      ],
      "places": [
        "咸阳",
        "临淄",
        "蓟",
        "邯郸",
        "商丘",
        "杜阳"
      ]
    },
    {
      "id": "tj_v004_b11",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -287,
      "eraLabel": "周赧王二十八年",
      "title": "秦攻赵拔新垣曲阳",
      "shortTitle": "秦拔赵新垣曲阳",
      "enTitle": "Qin Captures Xinyuan & Quyang from Zhao",
      "enAliases": [],
      "places": [
        "咸阳",
        "新垣",
        "曲阳",
        "邯郸"
      ]
    },
    {
      "id": "tj_v004_b12",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -286,
      "eraLabel": "周赧王二十九年",
      "title": "魏献安邑与齐湣王伐灭宋康王",
      "shortTitle": "魏献安邑·齐灭宋",
      "enTitle": "Wei Cedes Anyi & King Min of Qi Destroys Song",
      "enAliases": [
        "qi destroys song",
        "king kang of song"
      ],
      "places": [
        "咸阳",
        "安邑",
        "温",
        "夏山",
        "商丘",
        "滕",
        "临淄"
      ]
    },
    {
      "id": "tj_v004_b13",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -285,
      "eraLabel": "周赧王三十年",
      "title": "秦拔齐九城与燕昭王乐毅谋联军伐齐",
      "shortTitle": "燕昭王乐毅谋伐齐",
      "enTitle": "Qin Takes Nine Qi Cities & Yan Plots Coalition Against Qi",
      "enAliases": [],
      "places": [
        "咸阳",
        "宛",
        "中阳",
        "临淄",
        "蓟",
        "邯郸",
        "大梁"
      ]
    },
    {
      "id": "tj_v004_b14",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -284,
      "eraLabel": "周赧王三十一年",
      "title": "乐毅统五国济西破齐下七十余城与淖齿弑湣王",
      "shortTitle": "乐毅五国破齐",
      "enTitle": "Yue Yi Leads Five-State Coalition to Crush Qi at Jixi",
      "enAliases": [
        "yue yi",
        "jixi",
        "five states attack qi"
      ],
      "places": [
        "蓟",
        "邯郸",
        "济西",
        "临淄",
        "莒",
        "大梁",
        "京师",
        "郢"
      ]
    },
    {
      "id": "tj_v004_b15",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -283,
      "eraLabel": "周赧王三十二年",
      "title": "王孙贾诛淖齿立齐襄王与蔺相如完璧归赵",
      "shortTitle": "诛淖齿·完璧归赵",
      "enTitle": "Wangsun Jia Slays Nao Chi & Lin Xiangru Returns the Jade Intact",
      "enAliases": [
        "lin xiangru",
        "hesheng bi",
        "jade disc",
        "wanbi guizhao"
      ],
      "places": [
        "咸阳",
        "邯郸",
        "穰",
        "安城",
        "大梁",
        "莒",
        "濮阳"
      ]
    },
    {
      "id": "tj_v004_b16",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -282,
      "eraLabel": "周赧王三十三年",
      "title": "秦伐赵拔两城",
      "shortTitle": "秦伐赵拔两城",
      "enTitle": "Qin Captures Two Cities from Zhao",
      "enAliases": [],
      "places": [
        "咸阳",
        "邯郸"
      ]
    },
    {
      "id": "tj_v004_b17",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -281,
      "eraLabel": "周赧王三十四年",
      "title": "秦拔赵石城与东周武公说楚止图周",
      "shortTitle": "秦拔石城·楚止图周",
      "enTitle": "Qin Takes Shicheng & Eastern Zhou Dissuades Chu",
      "enAliases": [],
      "places": [
        "咸阳",
        "石城",
        "邯郸",
        "洛阳",
        "郢"
      ]
    },
    {
      "id": "tj_v004_b18",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -280,
      "eraLabel": "周赧王三十五年",
      "title": "白起取赵光狼城与司马错拔黔中取汉北上庸",
      "shortTitle": "白起取光狼·错拔黔中",
      "enTitle": "Bai Qi Takes Guanglang & Sima Cuo Captures Qianzhong",
      "enAliases": [],
      "places": [
        "咸阳",
        "光狼城",
        "陇西",
        "成都",
        "黔中",
        "上庸",
        "汉北",
        "郢"
      ]
    },
    {
      "id": "tj_v004_b19",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -279,
      "eraLabel": "周赧王三十六年",
      "title": "渑池之会廉蔺将相和、乐毅去燕与田单火牛阵复齐",
      "shortTitle": "渑池之会·田单复齐",
      "enTitle": "Meeting at Mianchi, Lian Po & Lin Xiangru Reconcile, & Tian Dan's Fire Oxen Restore Qi",
      "enAliases": [
        "mianchi",
        "tian dan",
        "fire oxen",
        "lian po",
        "lin xiangru"
      ],
      "places": [
        "咸阳",
        "渑池",
        "邯郸",
        "鄢",
        "西陵",
        "即墨",
        "临淄",
        "莒"
      ]
    },
    {
      "id": "tj_v004_b20",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -278,
      "eraLabel": "周赧王三十七年",
      "title": "白起拔郢烧夷陵、楚徙陈都与封武安君",
      "shortTitle": "白起拔郢·封武安君",
      "enTitle": "Bai Qi Captures Ying, Burns Yiling & Chu Moves Capital to Chen",
      "enAliases": [
        "battle of yan and ying",
        "bai qi",
        "ying",
        "lord wu'an"
      ],
      "places": [
        "咸阳",
        "郢",
        "夷陵",
        "陈"
      ]
    },
    {
      "id": "tj_v004_b21",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -277,
      "eraLabel": "周赧王三十八年",
      "title": "白起定巫黔中置郡与魏安厘王立",
      "shortTitle": "秦置黔中郡·魏易君",
      "enTitle": "Bai Qi Pacifies Wu & Qianzhong Commandery; King Anli of Wei Ascends",
      "enAliases": [],
      "places": [
        "咸阳",
        "郢",
        "巫",
        "黔中",
        "大梁"
      ]
    },
    {
      "id": "tj_v004_b22",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -276,
      "eraLabel": "周赧王三十九年",
      "title": "白起伐魏拔两城、楚复江南十五邑与魏封信陵君",
      "shortTitle": "楚复江南·封信陵君",
      "enTitle": "Chu Recovers Jiangnan & Wei Enfeoffs Lord Xinling",
      "enAliases": [
        "lord xinling",
        "wei wuji"
      ],
      "places": [
        "咸阳",
        "大梁",
        "陈",
        "江南"
      ]
    },
    {
      "id": "tj_v004_b23",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -275,
      "eraLabel": "周赧王四十年",
      "title": "魏冉破韩暴鸢走芒卯入北宅魏割温",
      "shortTitle": "魏冉破暴鸢·魏割温",
      "enTitle": "Wei Ran Crushes Bao Yuan & Forces Wei to Cede Wen",
      "enAliases": [],
      "places": [
        "咸阳",
        "新郑",
        "开封",
        "北宅",
        "温"
      ]
    },
    {
      "id": "tj_v004_b24",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -274,
      "eraLabel": "周赧王四十一年",
      "title": "魏齐合纵与魏冉再伐魏拔四城",
      "shortTitle": "魏冉再伐魏拔四城",
      "enTitle": "Wei-Qi Alliance & Wei Ran Takes Four Wei Cities",
      "enAliases": [],
      "places": [
        "咸阳",
        "大梁",
        "临淄",
        "曲阜"
      ]
    },
    {
      "id": "tj_v004_b25",
      "volume": 4,
      "volumeUrl": "data/tongjian/vol_004.json",
      "year": -273,
      "eraLabel": "周赧王四十二年",
      "title": "白起华阳大破赵魏与黄歇上书止秦伐楚",
      "shortTitle": "华阳之战·黄歇止秦",
      "enTitle": "Bai Qi Crushes Zhao & Wei at Huayang & Huang Xie Dissuades Qin",
      "enAliases": [
        "battle of huayang",
        "huayang",
        "huang xie",
        "lord chunshen"
      ],
      "places": [
        "咸阳",
        "华阳",
        "脩武",
        "大梁",
        "邯郸",
        "陈"
      ]
    },
    {
      "id": "tj_v005_b01",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -272,
      "eraLabel": "周赧王四十三年",
      "title": "楚太子完黄歇质秦、秦置南阳郡与燕易君",
      "shortTitle": "黄歇质秦·秦置南阳",
      "enTitle": "Huang Xie Escorts Prince Wan to Qin & Qin Establishes Nanyang Commandery",
      "enAliases": [],
      "places": [
        "陈",
        "咸阳",
        "南阳",
        "大梁",
        "蓟"
      ]
    },
    {
      "id": "tj_v005_b02",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -271,
      "eraLabel": "周赧王四十四年",
      "title": "蔺相如伐齐至平邑与赵奢依法收平原君租",
      "shortTitle": "相如伐齐·赵奢执法",
      "enTitle": "Lin Xiangru Strikes Qi at Pingyi & Zhao She Enforces Tax Law",
      "enAliases": [],
      "places": [
        "邯郸",
        "平邑",
        "临淄"
      ]
    },
    {
      "id": "tj_v005_b03",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -270,
      "eraLabel": "周赧王四十五年",
      "title": "赵奢阏与大破秦师、穰侯伐齐取刚寿与范睢入秦献远交近攻",
      "shortTitle": "阏与之战·范睢入秦",
      "enTitle": "Battle of Eyu (Zhao She Defeats Qin) & Fan Ju Enters Qin",
      "enAliases": [
        "battle of eyu",
        "zhao she",
        "fan ju",
        "yuanjiao jingong"
      ],
      "places": [
        "咸阳",
        "邯郸",
        "武安",
        "阏与",
        "陶",
        "寿",
        "刚"
      ]
    },
    {
      "id": "tj_v005_b04",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -269,
      "eraLabel": "周赧王四十六年",
      "title": "秦中更胡伤再攻赵阏与不拔",
      "shortTitle": "胡伤再攻阏与不拔",
      "enTitle": "Hu Shang Fails to Take Eyu from Zhao",
      "enAliases": [],
      "places": [
        "咸阳",
        "阏与",
        "邯郸"
      ]
    },
    {
      "id": "tj_v005_b05",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -268,
      "eraLabel": "周赧王四十七年",
      "title": "秦用范睢策伐魏拔怀",
      "shortTitle": "秦用范睢伐魏拔怀",
      "enTitle": "Qin Follows Fan Ju's Strategy to Capture Huai from Wei",
      "enAliases": [],
      "places": [
        "咸阳",
        "怀",
        "大梁"
      ]
    },
    {
      "id": "tj_v005_b06",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -267,
      "eraLabel": "周赧王四十八年",
      "title": "秦悼太子质魏而卒",
      "shortTitle": "秦悼太子卒于魏",
      "enTitle": "Crown Prince Dao of Qin Dies as Hostage in Wei",
      "enAliases": [],
      "places": [
        "咸阳",
        "大梁"
      ]
    },
    {
      "id": "tj_v005_b07",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -266,
      "eraLabel": "周赧王四十九年",
      "title": "秦拔邢丘、范睢相秦封应侯折须贾与赵孝成王立",
      "shortTitle": "范睢相秦·绨袍恋恋",
      "enTitle": "Fan Ju Named Chancellor (Lord Ying), Humiliates Xu Jia & King Xiaocheng Ascends",
      "enAliases": [
        "fan ju",
        "xu jia",
        "lord ying"
      ],
      "places": [
        "咸阳",
        "邢丘",
        "应",
        "大梁",
        "陶",
        "邯郸"
      ]
    },
    {
      "id": "tj_v005_b08",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -265,
      "eraLabel": "周赧王五十年",
      "title": "宣太后卒穰侯出陶、触龙说赵太后与齐王建立",
      "shortTitle": "穰侯出陶·触龙说太后",
      "enTitle": "Queen Dowager Xuan Dies, Wei Ran Exiled to Tao & Chu Long Advises Queen Dowager Zhao",
      "enAliases": [
        "chu long",
        "queen dowager zhao",
        "wei ran"
      ],
      "places": [
        "咸阳",
        "陶",
        "邯郸",
        "临淄",
        "中阳",
        "注人"
      ]
    },
    {
      "id": "tj_v005_b09",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -264,
      "eraLabel": "周赧王五十一年",
      "title": "白起伐韩拔九城斩首五万与田单相赵",
      "shortTitle": "白起破韩·田单相赵",
      "enTitle": "Bai Qi Captures Nine Han Cities & Tian Dan Becomes Zhao Chancellor",
      "enAliases": [],
      "places": [
        "咸阳",
        "新郑",
        "临淄",
        "邯郸"
      ]
    },
    {
      "id": "tj_v005_b10",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -263,
      "eraLabel": "周赧王五十二年",
      "title": "白起取南阳绝太行道与黄歇奇谋归楚太子完立考烈王",
      "shortTitle": "绝太行道·黄歇归楚储",
      "enTitle": "Bai Qi Cuts Taihang Road & Huang Xie Smuggles Prince Wan Back to Chu",
      "enAliases": [
        "king kaolie",
        "huang xie",
        "lord chunshen"
      ],
      "places": [
        "咸阳",
        "南阳",
        "太行道",
        "陈",
        "淮北"
      ]
    },
    {
      "id": "tj_v005_b11",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -262,
      "eraLabel": "周赧王五十三年",
      "title": "楚纳州求和、白起拔野王与冯亭献上党于赵",
      "shortTitle": "秦拔野王·冯亭献上党",
      "enTitle": "Bai Qi Captures Yewang & Feng Ting Cedes Shangdang to Zhao",
      "enAliases": [
        "shangdang",
        "feng ting",
        "yewang"
      ],
      "places": [
        "咸阳",
        "野王",
        "新郑",
        "上党",
        "邯郸",
        "州"
      ]
    },
    {
      "id": "tj_v005_b12",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -260,
      "eraLabel": "周赧王五十五年",
      "title": "长平之战赵括代廉颇、白起大破赵军坑降卒四十万",
      "shortTitle": "长平之战·白起坑赵卒",
      "enTitle": "Battle of Changping: Bai Qi Destroys Zhao Kuo and Buries 400,000 Captives",
      "enAliases": [
        "battle of changping",
        "changping",
        "zhao kuo",
        "bai qi"
      ],
      "places": [
        "咸阳",
        "上党",
        "长平",
        "河内",
        "邯郸",
        "临淄"
      ]
    },
    {
      "id": "tj_v005_b13",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -259,
      "eraLabel": "周赧王五十六年",
      "title": "秦取太原上党、苏代止白起、孔斌论魏唇齿与魏齐自杀",
      "shortTitle": "苏代止白起·魏齐自杀",
      "enTitle": "Qin Takes Taiyuan & Shangdang, Su Dai Halts Bai Qi & Wei Qi Commits Suicide",
      "enAliases": [
        "kong bin",
        "yu qing",
        "wei qi"
      ],
      "places": [
        "咸阳",
        "皮牢",
        "上党",
        "太原",
        "武安",
        "邯郸",
        "大梁"
      ]
    },
    {
      "id": "tj_v005_b14",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -258,
      "eraLabel": "周赧王五十七年",
      "title": "秦围邯郸、毛遂自荐、鲁仲连义不帝秦与信陵君窃符救赵",
      "shortTitle": "毛遂自荐·窃符救赵",
      "enTitle": "Siege of Handan: Mao Sui Volunteers, Lu Zhonglian Rejects Qin Emperor & Lord Xinling Steals Tally",
      "enAliases": [
        "siege of handan",
        "mao sui",
        "lord xinling",
        "hou ying",
        "zhu hai",
        "lu zhonglian"
      ],
      "places": [
        "咸阳",
        "邯郸",
        "邺",
        "大梁",
        "陈"
      ]
    },
    {
      "id": "tj_v005_b15",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -257,
      "eraLabel": "周赧王五十八年",
      "title": "白起赐死杜邮、信陵君破秦解邯郸围与吕不韦奇货可居",
      "shortTitle": "白起死杜邮·奇货可居",
      "enTitle": "Bai Qi Ordered to Die at Duyou, Handan Siege Broken & Lu Buwei Backs Yiren",
      "enAliases": [
        "duyou",
        "lu buwei",
        "yiren",
        "king zhuangxiang"
      ],
      "places": [
        "咸阳",
        "杜邮",
        "阴密",
        "汾城",
        "邯郸",
        "大梁",
        "阳翟"
      ]
    },
    {
      "id": "tj_v005_b16",
      "volume": 5,
      "volumeUrl": "data/tongjian/vol_005.json",
      "year": -256,
      "eraLabel": "周赧王五十九年",
      "title": "秦将摎攻西周、周赧王献邑归卒西周亡",
      "shortTitle": "秦灭西周·赧王归卒",
      "enTitle": "Qin Conquers Western Zhou & King Nan Dies (End of Zhou Dynasty)",
      "enAliases": [
        "fall of zhou",
        "king nan",
        "western zhou"
      ],
      "places": [
        "咸阳",
        "西周",
        "伊阙",
        "负黍",
        "阳城",
        "邯郸"
      ]
    },
    {
      "id": "tj_v006_b01",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -255,
      "eraLabel": "秦昭襄王五十二年",
      "title": "蔡泽代范睢相秦、荀卿议兵任兰陵令、秦迁西周公与楚迁鲁于莒",
      "shortTitle": "蔡泽相秦·楚迁鲁于莒",
      "enTitle": "Cai Ze Succeeds Fan Ju, Xunzi on Warfare & Qin Takes Zhou Treasures",
      "enAliases": [
        "cai ze",
        "fan ju",
        "xunzi",
        "xun kuang",
        "chunshen",
        "lanling"
      ],
      "places": [
        "咸阳",
        "河东",
        "邯郸",
        "兰陵",
        "蓟",
        "西周",
        "𢠸狐",
        "曲阜",
        "莒"
      ]
    },
    {
      "id": "tj_v006_b02",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -254,
      "eraLabel": "秦昭襄王五十三年",
      "title": "秦将摎伐魏取吴城与韩魏朝服听令",
      "shortTitle": "摎伐魏取吴城",
      "enTitle": "Qin Takes Wucheng from Wei & Han Pays Court to Qin",
      "enAliases": [],
      "places": [
        "咸阳",
        "吴城",
        "大梁",
        "新郑"
      ]
    },
    {
      "id": "tj_v006_b03",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -253,
      "eraLabel": "秦昭襄王五十四年",
      "title": "秦昭襄王郊见上帝于雍与楚迁都巨阳",
      "shortTitle": "秦郊雍·楚迁巨阳",
      "enTitle": "King Zhaoxiang Sacrifices at Yong & Chu Moves to Juyang",
      "enAliases": [],
      "places": [
        "咸阳",
        "雍",
        "陈",
        "巨阳"
      ]
    },
    {
      "id": "tj_v006_b04",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -252,
      "eraLabel": "秦昭襄王五十五年",
      "title": "魏执杀卫怀君并立魏婿卫元君",
      "shortTitle": "魏杀卫怀君立元君",
      "enTitle": "Wei Kills Lord Huai of Wey & Installs Lord Yuan",
      "enAliases": [],
      "places": [
        "大梁",
        "濮阳"
      ]
    },
    {
      "id": "tj_v006_b05",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -251,
      "eraLabel": "秦昭襄王五十六年",
      "title": "秦昭襄王薨孝文王立、廉颇大破燕栗腹围蓟与平原君卒",
      "shortTitle": "昭王薨·廉颇破燕围蓟",
      "enTitle": "Death of King Zhaoxiang, Lian Po Crushes Yan Invasion & Death of Lord Pingyuan",
      "enAliases": [
        "lian po",
        "li fu",
        "jiang qu",
        "lord pingyuan",
        "king xiaowen"
      ],
      "places": [
        "咸阳",
        "蓟",
        "鄗",
        "代",
        "宋子",
        "邯郸",
        "新郑"
      ]
    },
    {
      "id": "tj_v006_b06",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -250,
      "eraLabel": "秦孝文王元年",
      "title": "秦孝文王三日薨庄襄王立与鲁仲连射书助田单克聊城",
      "shortTitle": "鲁仲连射书克聊城",
      "enTitle": "King Zhuangxiang Ascends & Lu Zhonglian's Arrow Letter at Liaocheng",
      "enAliases": [
        "king zhuangxiang",
        "lu zhonglian",
        "liaocheng",
        "tian dan",
        "zishun"
      ],
      "places": [
        "咸阳",
        "临淄",
        "聊城",
        "蓟",
        "大梁"
      ]
    },
    {
      "id": "tj_v006_b07",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -249,
      "eraLabel": "秦庄襄王元年",
      "title": "吕不韦灭东周、蒙骜取成皋荥阳置三川郡与楚灭鲁",
      "shortTitle": "灭东周置三川·楚灭鲁",
      "enTitle": "Lu Buwei Ends Eastern Zhou, Qin Creates Sanchuan Commandery & Chu Conquers Lu",
      "enAliases": [
        "eastern zhou",
        "lu buwei",
        "marquis wenxin",
        "sanchuan",
        "end of zhou",
        "chu conquers lu"
      ],
      "places": [
        "咸阳",
        "洛阳",
        "巩",
        "阳人聚",
        "成皋",
        "荥阳",
        "新郑",
        "陈",
        "曲阜",
        "卞"
      ]
    },
    {
      "id": "tj_v006_b08",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -248,
      "eraLabel": "秦庄襄王二年",
      "title": "蒙骜伐赵取榆次狼孟三十七城与春申君改封江东城吴",
      "shortTitle": "蒙骜取榆次·春申城吴",
      "enTitle": "Meng Ao Takes 37 Zhao Cities & Lord Chunshen Moves Fief to Wu",
      "enAliases": [
        "meng ao",
        "chunshen",
        "lord chunshen",
        "jiangdong"
      ],
      "places": [
        "咸阳",
        "晋阳",
        "榆次",
        "狼孟",
        "邯郸",
        "淮北",
        "吴"
      ]
    },
    {
      "id": "tj_v006_b09",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -247,
      "eraLabel": "秦庄襄王三年",
      "title": "王龁置太原郡、信陵君五国河外破秦与秦王政即位",
      "shortTitle": "信陵破秦·秦王政立",
      "enTitle": "Lord Xinling Routs Qin Outside Hangu Pass & Ying Zheng Ascends Qin Throne",
      "enAliases": [
        "lord xinling",
        "hewai",
        "hangu pass",
        "ying zheng",
        "qin shi huang",
        "taiyuan",
        "suo gao"
      ],
      "places": [
        "咸阳",
        "上党",
        "太原",
        "晋阳",
        "高都",
        "汲",
        "大梁",
        "河外",
        "函谷关",
        "管",
        "安陵",
        "邯郸"
      ]
    },
    {
      "id": "tj_v006_b10",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -246,
      "eraLabel": "秦始皇帝元年",
      "title": "蒙骜击定晋阳与水工郑国凿泾洛修郑国渠",
      "shortTitle": "定晋阳·凿郑国渠",
      "enTitle": "Jinyang Pacified & Construction of the Zhengguo Canal",
      "enAliases": [
        "zhengguo canal",
        "zheng guo",
        "guanzhong"
      ],
      "places": [
        "咸阳",
        "晋阳",
        "新郑",
        "仲山",
        "泾水",
        "洛水"
      ]
    },
    {
      "id": "tj_v006_b11",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -245,
      "eraLabel": "秦始皇帝二年",
      "title": "秦麃公攻卷、廉颇取繁阳奔魏与郭开毁颇老死寿春",
      "shortTitle": "麃公攻卷·廉颇奔魏",
      "enTitle": "Lian Po Flees to Wei, Guo Kai Slanders Him & Death at Shouchun",
      "enAliases": [
        "lian po",
        "guo kai",
        "king daoxiang"
      ],
      "places": [
        "咸阳",
        "卷",
        "邯郸",
        "繁阳",
        "大梁",
        "寿春"
      ]
    },
    {
      "id": "tj_v006_b12",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -244,
      "eraLabel": "秦始皇帝三年",
      "title": "蒙骜伐韩十二城、李牧取燕武遂方城与雁门大破匈奴",
      "shortTitle": "李牧破匈奴·取燕二城",
      "enTitle": "Li Mu Crushes the Xiongnu & Northern Great Walls of Qin, Zhao and Yan",
      "enAliases": [
        "li mu",
        "xiongnu",
        "great wall",
        "yanmen",
        "yiqu",
        "qin kai"
      ],
      "places": [
        "咸阳",
        "新郑",
        "邯郸",
        "武遂",
        "方城",
        "蓟",
        "鴈门",
        "代郡",
        "云中",
        "阴山",
        "高阙",
        "陇西",
        "上郡",
        "上谷",
        "襄平"
      ]
    },
    {
      "id": "tj_v006_b13",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -243,
      "eraLabel": "秦始皇帝四年",
      "title": "蒙骜伐魏取畼有诡、秦蝗疫纳粟拜爵与魏景湣王立",
      "shortTitle": "蒙骜取畼·纳粟拜爵",
      "enTitle": "Meng Ao Strikes Wei, Qin Grain-for-Rank Edict & King Jingmin of Wei Ascends",
      "enAliases": [],
      "places": [
        "咸阳",
        "畼",
        "有诡",
        "大梁",
        "邯郸"
      ]
    },
    {
      "id": "tj_v006_b14",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -242,
      "eraLabel": "秦始皇帝五年",
      "title": "蒙骜取魏三十城置东郡与赵庞煖破杀燕将剧辛",
      "shortTitle": "秦置东郡·庞煖杀剧辛",
      "enTitle": "Qin Creates Eastern Commandery from Wei & Zhao's Pang Nuan Slays Ju Xin",
      "enAliases": [
        "dongjun",
        "eastern commandery",
        "pang nuan",
        "ju xin"
      ],
      "places": [
        "咸阳",
        "酸枣",
        "南燕",
        "雍丘",
        "长平",
        "山阳",
        "东郡",
        "濮阳",
        "大梁",
        "邯郸",
        "鄗",
        "蓟"
      ]
    },
    {
      "id": "tj_v006_b15",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -241,
      "eraLabel": "秦始皇帝六年",
      "title": "五国最后合纵攻函谷败归、楚徙都寿春与秦拔朝歌濮阳",
      "shortTitle": "五国攻秦·楚徙寿春",
      "enTitle": "Five-State Coalition Fails at Hangu Pass & Chu Moves Capital to Shouchun",
      "enAliases": [
        "chunshen",
        "shouchun",
        "hangu pass",
        "zhu ying",
        "vertical alliance"
      ],
      "places": [
        "陈",
        "寿春",
        "吴",
        "寿陵",
        "函谷关",
        "咸阳",
        "朝歌",
        "濮阳",
        "野王",
        "河内",
        "邯郸",
        "大梁",
        "新郑"
      ]
    },
    {
      "id": "tj_v006_b16",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -240,
      "eraLabel": "秦始皇帝七年",
      "title": "秦伐魏取汲、夏太后薨与蒙骜卒",
      "shortTitle": "秦伐魏取汲·蒙骜卒",
      "enTitle": "Qin Takes Ji from Wei & Deaths of Queen Dowager Xia and Meng Ao",
      "enAliases": [],
      "places": [
        "咸阳",
        "汲",
        "大梁"
      ]
    },
    {
      "id": "tj_v006_b17",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -239,
      "eraLabel": "秦始皇帝八年",
      "title": "魏与赵邺及韩桓惠王薨子安立",
      "shortTitle": "魏与赵邺·韩王安立",
      "enTitle": "Wei Cedes Ye to Zhao & King An of Han Ascends",
      "enAliases": [],
      "places": [
        "大梁",
        "邺",
        "邯郸",
        "新郑"
      ]
    },
    {
      "id": "tj_v006_b18",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -238,
      "eraLabel": "秦始皇帝九年",
      "title": "秦王政加冠平嫪毐之乱、杨端和取衍氏与楚李园刺春申君",
      "shortTitle": "平嫪毐之乱·棘门之变",
      "enTitle": "Ying Zheng Crushes Lao Ai, Mao Jiao Remonstrates & Li Yuan Slays Lord Chunshen",
      "enAliases": [
        "lao ai",
        "mao jiao",
        "chunshen",
        "lord chunshen",
        "li yuan",
        "ying zheng"
      ],
      "places": [
        "咸阳",
        "雍",
        "蕲年宫",
        "萯阳宫",
        "太原",
        "垣",
        "蒲",
        "衍氏",
        "寿春",
        "棘门"
      ]
    },
    {
      "id": "tj_v006_b19",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -237,
      "eraLabel": "秦始皇帝十年",
      "title": "吕不韦免相就国与李斯上《谏逐客书》定离间兼并之策",
      "shortTitle": "不韦免相·谏逐客书",
      "enTitle": "Lu Buwei Dismissed & Li Si's Memorial Against Expelling Guests",
      "enAliases": [
        "li si",
        "jian zhuke shu",
        "expelling guests",
        "lu buwei"
      ],
      "places": [
        "咸阳",
        "骊邑",
        "洛阳"
      ]
    },
    {
      "id": "tj_v006_b20",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -236,
      "eraLabel": "秦始皇帝十一年",
      "title": "赵伐燕取貍阳、王翦桓齮破赵取邺九城与赵幽缪王迁立",
      "shortTitle": "王翦桓齮取邺九城",
      "enTitle": "Wang Jian & Huan Yi Take Ye from Zhao; Lu Buwei Banished to Shu",
      "enAliases": [
        "wang jian",
        "huan yi",
        "ye",
        "lu buwei",
        "king youmiu"
      ],
      "places": [
        "邯郸",
        "貍阳",
        "蓟",
        "咸阳",
        "邺",
        "安阳",
        "阏与",
        "轑阳",
        "洛阳"
      ]
    },
    {
      "id": "tj_v006_b21",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -235,
      "eraLabel": "秦始皇帝十二年",
      "title": "吕不韦饮酖自杀、秦旱与发四郡兵助魏伐楚",
      "shortTitle": "不韦饮酖·秦助魏伐楚",
      "enTitle": "Lu Buwei Commits Suicide & Qin Aids Wei Against Chu",
      "enAliases": [
        "lu buwei"
      ],
      "places": [
        "咸阳",
        "洛阳",
        "大梁",
        "陈",
        "寿春"
      ]
    },
    {
      "id": "tj_v006_b22",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -234,
      "eraLabel": "秦始皇帝十三年",
      "title": "桓齮平阳斩首十万杀扈辄与李牧宜安肥下大破秦军",
      "shortTitle": "平阳之败·李牧破秦",
      "enTitle": "Huan Yi Slays Hu Zhe at Pingyang & Li Mu Routs Qin at Yi'an",
      "enAliases": [
        "li mu",
        "yi'an",
        "feixia",
        "huan yi",
        "hu zhe",
        "pingyang"
      ],
      "places": [
        "咸阳",
        "平阳",
        "邯郸",
        "宜安",
        "肥下",
        "武安"
      ]
    },
    {
      "id": "tj_v006_b23",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -233,
      "eraLabel": "秦始皇帝十四年",
      "title": "桓齮再伐赵取宜安平阳武城、韩非使秦见杀与司马光论忠",
      "shortTitle": "桓齮取宜安·韩非死秦",
      "enTitle": "Huan Yi Strikes Zhao & Envoy Han Fei Poisoned in Qin",
      "enAliases": [
        "han fei",
        "han feizi",
        "li si",
        "legalism",
        "shuinan"
      ],
      "places": [
        "咸阳",
        "平阳",
        "武城",
        "宜安",
        "邯郸",
        "新郑"
      ]
    },
    {
      "id": "tj_v006_b24",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -232,
      "eraLabel": "秦始皇帝十五年",
      "title": "秦两路伐赵取狼孟番吾遇李牧而还与燕太子丹亡归",
      "shortTitle": "番吾遇李牧·燕丹亡归",
      "enTitle": "Li Mu Halts Qin at Fanwu & Crown Prince Dan Flees Qin",
      "enAliases": [
        "li mu",
        "fanwu",
        "prince dan",
        "crown prince dan"
      ],
      "places": [
        "咸阳",
        "邺",
        "太原",
        "狼孟",
        "番吾",
        "邯郸",
        "蓟"
      ]
    },
    {
      "id": "tj_v006_b25",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -231,
      "eraLabel": "秦始皇帝十六年",
      "title": "韩献南阳地、魏人献地与代郡大地震",
      "shortTitle": "韩献南阳·代地大震",
      "enTitle": "Han Cedes Nanyang, Wei Cedes Land & Earthquake in Dai",
      "enAliases": [],
      "places": [
        "咸阳",
        "新郑",
        "南阳",
        "大梁",
        "代",
        "乐徐",
        "平阴"
      ]
    },
    {
      "id": "tj_v006_b26",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -230,
      "eraLabel": "秦始皇帝十七年",
      "title": "内史腾灭韩虏韩王安置颍川郡、赵大饥与卫元君薨",
      "shortTitle": "内史腾灭韩置颍川",
      "enTitle": "Neishi Teng Conquers Han & Qin Creates Yingchuan Commandery",
      "enAliases": [
        "conquest of han",
        "fall of han",
        "neishi teng",
        "neishi sheng",
        "yingchuan",
        "king an of han"
      ],
      "places": [
        "咸阳",
        "新郑",
        "阳翟",
        "颍川",
        "邯郸",
        "野王"
      ]
    },
    {
      "id": "tj_v006_b27",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -229,
      "eraLabel": "秦始皇帝十八年",
      "title": "王翦下井陉、杨端和出河内共伐赵与赵王中反间杀李牧",
      "shortTitle": "王翦伐赵·赵杀李牧",
      "enTitle": "Wang Jian Invades Zhao & Guo Kai's Slander Leads to Li Mu's Execution",
      "enAliases": [
        "li mu",
        "wang jian",
        "guo kai",
        "jingxing",
        "sima shang"
      ],
      "places": [
        "上地",
        "井陉",
        "河内",
        "邯郸",
        "咸阳"
      ]
    },
    {
      "id": "tj_v006_b28",
      "volume": 6,
      "volumeUrl": "data/tongjian/vol_006.json",
      "year": -228,
      "eraLabel": "秦始皇帝十九年",
      "title": "王翦克邯郸虏赵王迁、公子嘉奔代自立与燕丹遣荆轲入秦",
      "shortTitle": "王翦灭赵·荆轲入秦",
      "enTitle": "Wang Jian Captures Handan (Conquest of Zhao) & Prince Dan Sends Jing Ke to Qin",
      "enAliases": [
        "conquest of zhao",
        "fall of zhao",
        "handan",
        "wang jian",
        "jing ke",
        "prince dan",
        "fan yuqi",
        "king of dai"
      ],
      "places": [
        "井陉",
        "邯郸",
        "中山",
        "代",
        "上谷",
        "太原",
        "上郡",
        "蓟",
        "督亢",
        "咸阳",
        "寿春",
        "大梁"
      ]
    },
    {
      "id": "tj_v007_b01",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -227,
      "eraLabel": "秦始皇帝二十年",
      "title": "荆轲刺秦王不中、王翦破燕代联军于易水之西",
      "shortTitle": "荆轲刺秦·破燕易水",
      "enTitle": "Jing Ke's Assassination Attempt on King Zheng of Qin",
      "enAliases": [
        "jing ke assassination",
        "jing ke",
        "tuqiong bishou jian",
        "meng jia",
        "xianyang"
      ],
      "places": [
        "咸阳",
        "易水",
        "蓟",
        "代"
      ]
    },
    {
      "id": "tj_v007_b02",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -226,
      "eraLabel": "秦始皇帝二十一年",
      "title": "王翦拔蓟、燕王东保辽东斩太子丹与李信将二十万伐楚",
      "shortTitle": "王翦拔蓟·李信伐楚",
      "enTitle": "Wang Jian Takes Ji, Yan Executes Prince Dan & Li Xin Mobilizes Against Chu",
      "enAliases": [
        "prince dan",
        "ji",
        "liaodong",
        "li xin",
        "wang jian",
        "wang ben"
      ],
      "places": [
        "易水",
        "蓟",
        "辽东",
        "代",
        "咸阳",
        "频阳",
        "陈"
      ]
    },
    {
      "id": "tj_v007_b03",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -225,
      "eraLabel": "秦始皇帝二十二年",
      "title": "王贲灌大梁灭魏、李信城父大败与王翦将六十万伐楚",
      "shortTitle": "灌大梁灭魏·李信败楚",
      "enTitle": "Wang Ben Floods Daliang (Fall of Wei) & Chu Defeats Li Xin",
      "enAliases": [
        "fall of wei",
        "conquest of wei",
        "daliang",
        "wang ben",
        "anling",
        "li xin",
        "xiang yan",
        "wang jian"
      ],
      "places": [
        "咸阳",
        "频阳",
        "武关",
        "大梁",
        "安陵",
        "平舆",
        "寝",
        "城父",
        "寿春"
      ]
    },
    {
      "id": "tj_v007_b04",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -224,
      "eraLabel": "秦始皇帝二十三年",
      "title": "王翦坚壁休士、追破楚军于蕲南杀项燕",
      "shortTitle": "王翦破楚·蕲南杀项燕",
      "enTitle": "Wang Jian Crushes Chu Army & Slays General Xiang Yan",
      "enAliases": [
        "wang jian",
        "xiang yan",
        "qinan",
        "chu campaign"
      ],
      "places": [
        "咸阳",
        "陈",
        "平舆",
        "蕲",
        "寿春"
      ]
    },
    {
      "id": "tj_v007_b05",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -223,
      "eraLabel": "秦始皇帝二十四年",
      "title": "王翦蒙武破寿春虏楚王负刍灭楚置楚郡",
      "shortTitle": "王翦灭楚·虏楚王负刍",
      "enTitle": "Wang Jian & Meng Wu Capture King Fuchu (Fall of Chu)",
      "enAliases": [
        "fall of chu",
        "conquest of chu",
        "king fuchu",
        "wang jian",
        "meng wu"
      ],
      "places": [
        "蕲",
        "寿春",
        "陈",
        "吴"
      ]
    },
    {
      "id": "tj_v007_b06",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -222,
      "eraLabel": "秦始皇帝二十五年",
      "title": "王贲灭燕代、王翦定江南置会稽郡与齐王建拒即墨大夫之谏",
      "shortTitle": "灭燕代·定江南置会稽",
      "enTitle": "Falls of Yan & Dai; Wang Jian Pacifies Jiangnan & Kuaiji Commandery",
      "enAliases": [
        "fall of yan",
        "conquest of yan",
        "fall of dai",
        "king xi of yan",
        "king jia of dai",
        "baiyue",
        "kuaiji"
      ],
      "places": [
        "蓟",
        "辽东",
        "上谷",
        "代",
        "寿春",
        "吴",
        "会稽",
        "临淄",
        "即墨"
      ]
    },
    {
      "id": "tj_v007_b07",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -221,
      "eraLabel": "秦始皇帝二十六年",
      "title": "王贲猝入临淄灭齐、初并天下称始皇帝与分置三十六郡",
      "shortTitle": "灭齐一统·称帝置郡县",
      "enTitle": "Fall of Qi, Qin Unification & First Emperor Institutes Commandery-County System",
      "enAliases": [
        "qin unification",
        "first emperor",
        "qin shi huang",
        "fall of qi",
        "conquest of qi",
        "king jian of qi",
        "36 commanderies",
        "junxian",
        "li si",
        "standardization"
      ],
      "places": [
        "蓟",
        "临淄",
        "共",
        "咸阳"
      ]
    },
    {
      "id": "tj_v007_b08",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -220,
      "eraLabel": "秦始皇帝二十七年",
      "title": "始皇西巡陇西北地鸡头山回中、作极庙甘泉与治天下驰道",
      "shortTitle": "西巡陇西北地·治驰道",
      "enTitle": "Western Inspection to Longxi & Construction of Imperial Highways",
      "enAliases": [
        "chidao",
        "imperial highway",
        "longxi",
        "xianyang",
        "xingong"
      ],
      "places": [
        "咸阳",
        "陇西",
        "北地",
        "鸡头山",
        "回中",
        "甘泉",
        "骊山"
      ]
    },
    {
      "id": "tj_v007_b09",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -219,
      "eraLabel": "秦始皇帝二十八年",
      "title": "始皇东巡封禅泰山、登琅邪遣徐巿入海、彭城求鼎与伐湘山树",
      "shortTitle": "封禅泰山·徐巿入海",
      "enTitle": "Mount Tai Fengshan, Langya Stele, Xu Fu's Sea Expedition & Zhang Liang's Vow",
      "enAliases": [
        "mount tai",
        "fengshan",
        "langya",
        "xu fu",
        "xu shi",
        "penglai",
        "zhang liang",
        "xiangshan"
      ],
      "places": [
        "咸阳",
        "邹峄山",
        "泰山",
        "琅邪",
        "彭城",
        "湘山",
        "南郡",
        "武关"
      ]
    },
    {
      "id": "tj_v007_b10",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -218,
      "eraLabel": "秦始皇帝二十九年",
      "title": "张良博浪沙狙击始皇误中副车与始皇登之罘刻石道上党归",
      "shortTitle": "博浪沙狙击·登之罘",
      "enTitle": "Zhang Liang's Iron-Hammer Ambush at Bolangsha & Zhifu Stele",
      "enAliases": [
        "bolangsha",
        "zhang liang",
        "yangwu",
        "zhifu"
      ],
      "places": [
        "咸阳",
        "博浪沙",
        "之罘",
        "琅邪",
        "上党"
      ]
    },
    {
      "id": "tj_v007_b11",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -216,
      "eraLabel": "秦始皇帝三十一年",
      "title": "始皇令黔首自实田以定赋籍",
      "shortTitle": "令黔首自实田",
      "enTitle": "Edict Requiring Commoners to Self-Report Landholdings",
      "enAliases": [
        "qianshou zishitian",
        "land registration",
        "land tax"
      ],
      "places": [
        "咸阳"
      ]
    },
    {
      "id": "tj_v007_b12",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -215,
      "eraLabel": "秦始皇帝三十二年",
      "title": "始皇巡碣石北边与遣蒙恬三十万北伐匈奴",
      "shortTitle": "巡碣石·蒙恬伐匈奴",
      "enTitle": "Jieshi Inspection, Lu Sheng's Prophecy & Meng Tian Marches North Against Xiongnu",
      "enAliases": [
        "meng tian",
        "xiongnu",
        "lu sheng",
        "jieshi",
        "wang qin zhe hu"
      ],
      "places": [
        "咸阳",
        "碣石",
        "上郡",
        "九原"
      ]
    },
    {
      "id": "tj_v007_b13",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -214,
      "eraLabel": "秦始皇帝三十三年",
      "title": "南平百越置岭南三郡与蒙恬收河南筑万里长城",
      "shortTitle": "平百越·收河南筑长城",
      "enTitle": "Conquest of Nanyue & Meng Tian Recovers Henan and Builds the Great Wall",
      "enAliases": [
        "great wall",
        "nanyue",
        "baiyue",
        "lingnan",
        "wuling",
        "meng tian",
        "xiongnu",
        "guilin",
        "nanhai",
        "xiangjun"
      ],
      "places": [
        "咸阳",
        "南海",
        "桂林",
        "象郡",
        "上郡",
        "九原",
        "临洮",
        "辽东"
      ]
    },
    {
      "id": "tj_v007_b14",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -213,
      "eraLabel": "秦始皇帝三十四年",
      "title": "谪狱吏戍边与李斯上书请行焚书令",
      "shortTitle": "李斯上书焚书",
      "enTitle": "Li Si's Memorial & the Burning of Books",
      "enAliases": [
        "burning of books",
        "fenshu",
        "li si",
        "chunyu yue",
        "kong fu"
      ],
      "places": [
        "咸阳"
      ]
    },
    {
      "id": "tj_v007_b15",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -212,
      "eraLabel": "秦始皇帝三十五年",
      "title": "蒙恬除直道、营阿房宫与咸阳坑儒贬扶苏",
      "shortTitle": "除直道·作阿房坑儒",
      "enTitle": "Direct Road, Epang Palace, Burying of Scholars & Fusu Sent to Northern Frontier",
      "enAliases": [
        "burying of scholars",
        "kengru",
        "epang palace",
        "afang palace",
        "zhidao",
        "direct road",
        "fusu",
        "lu sheng",
        "hou sheng"
      ],
      "places": [
        "咸阳",
        "云阳",
        "上郡",
        "九原",
        "朐"
      ]
    },
    {
      "id": "tj_v007_b16",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -211,
      "eraLabel": "秦始皇帝三十六年",
      "title": "东郡陨石刻字案与迁三万家实河北榆中",
      "shortTitle": "东郡陨石·迁民榆中",
      "enTitle": "Eastern Commandery Meteorite Inscription & Resettlement of Yuzhong",
      "enAliases": [
        "meteorite",
        "dongjun",
        "yuzhong",
        "shi huang si er di fen"
      ],
      "places": [
        "咸阳",
        "东郡",
        "榆中"
      ]
    },
    {
      "id": "tj_v007_b17",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -210,
      "eraLabel": "秦始皇帝三十七年",
      "title": "始皇末巡崩沙丘、赵高李斯篡诏立胡亥与蒙恬遇害",
      "shortTitle": "始皇崩沙丘·沙丘之谋",
      "enTitle": "Qin Shi Huang's Death, Shaqiu Coup, Qin Er Shi's Accession & Deaths of Fusu and Meng Tian",
      "enAliases": [
        "shaqiu coup",
        "death of qin shi huang",
        "zhao gao",
        "hu hai",
        "qin er shi",
        "fusu",
        "meng tian",
        "meng yi",
        "li si",
        "lishan",
        "ziying"
      ],
      "places": [
        "咸阳",
        "云梦",
        "九疑",
        "丹阳",
        "会稽",
        "吴",
        "琅邪",
        "之罘",
        "沙丘",
        "九原",
        "代",
        "上郡"
      ]
    },
    {
      "id": "tj_v007_b18",
      "volume": 7,
      "volumeUrl": "data/tongjian/vol_007.json",
      "year": -209,
      "eraLabel": "秦二世皇帝元年",
      "title": "大泽乡起义建张楚、章邯破周文与六国豪杰蜂起",
      "shortTitle": "大泽乡起义·六国蜂起",
      "enTitle": "Qin Er Shi's Purges, Daze Village Uprising (Zhangchu) & Risings of Liu Bang and Xiang Liang",
      "enAliases": [
        "daze village uprising",
        "chen sheng wu guang",
        "chen sheng",
        "wu guang",
        "zhangchu",
        "zhou wen",
        "zhang han",
        "wu chen",
        "liu bang",
        "xiang liang",
        "xiang yu",
        "tian dan",
        "han guang",
        "wei jiu",
        "end of wey"
      ],
      "places": [
        "大泽乡",
        "陈",
        "戏",
        "咸阳",
        "邯郸",
        "范阳",
        "蓟",
        "沛",
        "吴",
        "狄",
        "大梁"
      ]
    },
    {
      "id": "tj_v008_b01",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -208,
      "eraLabel": "秦二世皇帝二年 · 冬",
      "title": "章邯破周文解荥阳、李斯阿上行督责与李良袭邯郸杀赵王",
      "shortTitle": "章邯解荥阳·李良叛赵",
      "enTitle": "Zhang Han Routs Zhou Wen & Tian Zang, Li Si's Accountability Memorial & Li Liang Slays King Wu Chen of Zhao",
      "enAliases": [
        "zhou wen",
        "zhou zhang",
        "wu guang",
        "tian zang",
        "zhang han",
        "li si",
        "duze",
        "supervision and accountability",
        "li liang",
        "wu chen",
        "zhang er",
        "chen yu",
        "liu bang",
        "yong chi",
        "xingyang",
        "handan"
      ],
      "places": [
        "渑池",
        "荥阳",
        "许",
        "陈",
        "丰",
        "薛",
        "井陉",
        "邯郸"
      ]
    },
    {
      "id": "tj_v008_b02",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -208,
      "eraLabel": "秦二世皇帝二年 · 腊月—春正月",
      "title": "陈胜遇弑下城父、吕臣复陈、雍齿以丰降魏与张耳陈余立赵歇",
      "shortTitle": "陈胜遇弑·张耳立赵歇",
      "enTitle": "Death of Chen Sheng (End of Zhangchu), Lu Chen's Cangtou Army, Yong Chi Betrays Feng & Zhao Xie Enthroned",
      "enAliases": [
        "chen sheng",
        "death of chen sheng",
        "zhuang jia",
        "zhangchu",
        "qin jia",
        "lu chen",
        "cangtou",
        "song liu",
        "sima xin",
        "dong yi",
        "yong chi",
        "zhou shi",
        "zhao xie",
        "zhang er",
        "chen yu",
        "xindu"
      ],
      "places": [
        "陈",
        "新阳",
        "下城父",
        "砀",
        "南阳",
        "郯",
        "丰",
        "信都"
      ]
    },
    {
      "id": "tj_v008_b03",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -208,
      "eraLabel": "秦二世皇帝二年 · 春",
      "title": "张良从沛公、项梁渡江并秦嘉、立楚怀王都盱眙与张良立韩成",
      "shortTitle": "项梁渡江·立楚怀王",
      "enTitle": "Jing Ju Proclaimed King, Zhang Liang Joins Liu Bang, Xiang Liang Crosses Yangtze & Enthrones King Huai of Chu and King Cheng of Han",
      "enAliases": [
        "jing ju",
        "qin jia",
        "ying bu",
        "qing bu",
        "wu rui",
        "zhang liang",
        "liu bang",
        "xiang liang",
        "xiang yu",
        "chen ying",
        "zhao ping",
        "fan zeng",
        "chu sui sanhu",
        "king huai of chu",
        "xiong xin",
        "king cheng of han",
        "han cheng",
        "xuyi",
        "xiangcheng"
      ],
      "places": [
        "广陵",
        "盱眙",
        "下邳",
        "彭城",
        "薛",
        "砀",
        "陈",
        "颍川"
      ]
    },
    {
      "id": "tj_v008_b04",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -208,
      "eraLabel": "秦二世皇帝二年 · 夏—秋八月",
      "title": "章邯破临济杀田儋、项梁救东阿追击濮阳与赵高诬杀李斯为相",
      "shortTitle": "东阿破秦·赵高杀李斯",
      "enTitle": "Battle of Linji (Deaths of Tian Dan & Wei Jiu), Tian Rong Restores Qi, Zhao Gao Traps Li Si & Execution of Li Si",
      "enAliases": [
        "linji",
        "tian dan",
        "wei jiu",
        "wei bao",
        "tian rong",
        "tian jia",
        "tian shi",
        "tian heng",
        "dong'e",
        "puyang",
        "zhao gao",
        "li si",
        "execution of li si",
        "li you",
        "feng quji",
        "feng jie",
        "yellow dog of shangcai",
        "xianyang"
      ],
      "places": [
        "临济",
        "东阿",
        "亢父",
        "濮阳",
        "定陶",
        "咸阳",
        "上蔡"
      ]
    },
    {
      "id": "tj_v008_b05",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -208,
      "eraLabel": "秦二世皇帝二年 · 九月—后九月",
      "title": "章邯破定陶杀项梁、北夷邯郸围巨鹿与怀王约先入关中者王之",
      "shortTitle": "项梁死定陶·秦围巨鹿",
      "enTitle": "Battle of Dingtao (Death of Xiang Liang), Court Moves to Pengcheng, Siege of Julu & King Huai's Guanzhong Compact",
      "enAliases": [
        "dingtao",
        "death of xiang liang",
        "xiang liang",
        "song yi",
        "li you",
        "pengcheng",
        "wei bao",
        "siege of julu",
        "julu",
        "wang li",
        "zhang han",
        "guanzhong compact",
        "xian ru guanzhong",
        "king huai of chu",
        "liu bang",
        "xiang yu"
      ],
      "places": [
        "定陶",
        "雍丘",
        "盱眙",
        "彭城",
        "砀",
        "邯郸",
        "巨鹿"
      ]
    },
    {
      "id": "tj_v008_b06",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -207,
      "eraLabel": "秦二世皇帝三年 · 冬",
      "title": "项羽安阳斩宋义统楚军、刘邦破秦成武栗县与田安下济北",
      "shortTitle": "项羽斩宋义·成武破秦",
      "enTitle": "Song Yi Halts at Anyang, Xiang Yu Slays Song Yi to Take Command & Liu Bang Advances via Chengwu",
      "enAliases": [
        "song yi",
        "xiang yu",
        "anyang",
        "slaying of song yi",
        "qingzi guanjun",
        "tian du",
        "tian an",
        "liu bang",
        "chengwu",
        "gangwu hou"
      ],
      "places": [
        "安阳",
        "无盐",
        "成武",
        "栗",
        "东郡",
        "济北"
      ]
    },
    {
      "id": "tj_v008_b07",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -207,
      "eraLabel": "秦二世皇帝三年 · 十二月—春二月",
      "title": "项羽破釜沉舟大破秦军巨鹿、张耳陈余决裂与刘邦纳郦食其下陈留",
      "shortTitle": "巨鹿之战·高阳纳郦生",
      "enTitle": "Battle of Julu (Burning Boats & Smashing Cauldrons), Zhang Er–Chen Yu Rift, Peng Yue & Li Yiji Takes Chenliu",
      "enAliases": [
        "battle of julu",
        "julu",
        "pofu chenzhou",
        "smash the cauldrons and sink the boats",
        "xiang yu",
        "wang li",
        "su jiao",
        "she jian",
        "ying bu",
        "zhang er",
        "chen yu",
        "peng yue",
        "li yiji",
        "li shiqi",
        "chenliu",
        "gaoyang"
      ],
      "places": [
        "巨鹿",
        "安阳",
        "信都",
        "代",
        "昌邑",
        "巨野",
        "高阳",
        "陈留"
      ]
    },
    {
      "id": "tj_v008_b08",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -207,
      "eraLabel": "秦二世皇帝三年 · 春三月—夏六月",
      "title": "刘邦破杨熊于曲遇、略韩地出轘辕与围宛降南阳守齮",
      "shortTitle": "曲遇破秦·围宛降南阳",
      "enTitle": "Liu Bang Defeats Yang Xiong, Pacifies Yingchuan & Nanyang, Surrender of Wan & March to Dan River",
      "enAliases": [
        "liu bang",
        "yang xiong",
        "quyu",
        "yingchuan",
        "zhang liang",
        "sima ang",
        "huanyuan",
        "nanyang",
        "wan",
        "chen hui",
        "wang ling",
        "mei xuan",
        "danshui",
        "xi and li"
      ],
      "places": [
        "开封",
        "曲遇",
        "荥阳",
        "阳翟",
        "洛阳",
        "轘辕",
        "宛",
        "丹水"
      ]
    },
    {
      "id": "tj_v008_b09",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -207,
      "eraLabel": "秦二世皇帝三年 · 夏—秋七月",
      "title": "司马欣逃归、项羽破秦汙水与章邯盟于洹水殷墟降楚",
      "shortTitle": "破秦汙水·章邯降殷墟",
      "enTitle": "Sima Xin Flees Zhao Gao, Chen Yu's Letter to Zhang Han & Zhang Han's Surrender to Xiang Yu at Yinxu",
      "enAliases": [
        "zhang han",
        "zhang han surrender",
        "sima xin",
        "chen yu letter",
        "yinxu",
        "huanshui",
        "king of yong",
        "yongwang",
        "xiang yu",
        "sanhu",
        "wushui",
        "shen yang"
      ],
      "places": [
        "棘原",
        "漳南",
        "三户",
        "汙水",
        "洹水",
        "殷虚",
        "咸阳",
        "河南"
      ]
    },
    {
      "id": "tj_v008_b10",
      "volume": 8,
      "volumeUrl": "data/tongjian/vol_008.json",
      "year": -207,
      "eraLabel": "秦二世皇帝三年 · 秋八月—九月",
      "title": "赵高指鹿为马与望夷宫弑二世、子婴诛赵高及刘邦破武关蓝田",
      "shortTitle": "望夷宫变·破武关蓝田",
      "enTitle": "Zhao Gao's Deer-as-Horse Test, Wangyi Palace Coup (Death of Qin Er Shi), Ziying Slays Zhao Gao & Battles of Wuguan and Lantian",
      "enAliases": [
        "calling a deer a horse",
        "zhilu weima",
        "zhao gao",
        "wangyi palace",
        "death of qin er shi",
        "hu hai",
        "yan le",
        "ziying",
        "king ziying",
        "death of zhao gao",
        "wuguan",
        "yaoguan",
        "lantian",
        "liu bang",
        "zhang liang",
        "lu jia",
        "li yiji"
      ],
      "places": [
        "咸阳",
        "望夷宫",
        "泾水",
        "宜春苑",
        "武关",
        "峣关",
        "蓝田"
      ]
    },
    {
      "id": "tj_v009_b01",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -206,
      "eraLabel": "汉高帝元年 · 冬十月—十一月",
      "title": "子婴降轵道、刘邦入咸阳还霸上约法三章与项羽新安坑秦卒",
      "shortTitle": "约法三章·新安坑卒",
      "enTitle": "Fall of Qin (Ziying Surrenders at Zhidao), Xiao He Seizes Archives, Three-Article Compact & Xin'an Massacre",
      "enAliases": [
        "ziying",
        "fall of qin",
        "end of qin",
        "zhidao",
        "bashang",
        "jia yi",
        "guo qin lun",
        "xiao he",
        "fan kuai",
        "zhang liang",
        "three-article compact",
        "yuefa sanzhang",
        "three laws",
        "xin'an massacre",
        "xin'an",
        "xiang yu",
        "zhang han",
        "sima xin",
        "dong yi",
        "qing bu",
        "ying bu"
      ],
      "places": [
        "咸阳",
        "轵道",
        "霸上",
        "新安",
        "河北"
      ]
    },
    {
      "id": "tj_v009_b02",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -206,
      "eraLabel": "汉高帝元年 · 十二月",
      "title": "项羽破函谷关、鸿门宴刘邦脱险与屠烧咸阳杀子婴",
      "shortTitle": "鸿门宴·项羽屠咸阳",
      "enTitle": "Feast at Hong Gate (Hongmen Banquet), Liu Bang's Escape & Xiang Yu Sacks Xianyang and Kills Ziying",
      "enAliases": [
        "hongmen banquet",
        "feast at hong gate",
        "hongmen",
        "hangu pass",
        "cao wushang",
        "fan zeng",
        "xiang bo",
        "xiang zhuang",
        "sword dance",
        "xiang zhuang wujian",
        "fan kuai",
        "zhang liang",
        "xiahou ying",
        "ji xin",
        "jin qiang",
        "liu bang",
        "xiang yu",
        "sack of xianyang",
        "burning of xianyang",
        "death of ziying",
        "ziying"
      ],
      "places": [
        "函谷关",
        "戏",
        "鸿门",
        "霸上",
        "咸阳"
      ]
    },
    {
      "id": "tj_v009_b03",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -206,
      "eraLabel": "汉高帝元年 · 春正月—夏四月",
      "title": "项羽尊徙义帝都郴、戏下分封十八诸侯与刘邦就国汉中焚栈道",
      "shortTitle": "戏下分封·烧绝栈道",
      "enTitle": "Xiang Yu Enfeoffs the Eighteen Kingdoms, Moves Emperor Yi, Liu Bang Named King of Han & Burns the Plank Roads",
      "enAliases": [
        "eighteen kingdoms",
        "eighteen kings",
        "shiba zhuhou",
        "western chu",
        "xichu bawang",
        "hegemon-king of western chu",
        "emperor yi",
        "yidi",
        "chen",
        "han sheng",
        "monkey in a crown",
        "muhou erguan",
        "king of han",
        "hanzhong",
        "nanzheng",
        "three qin",
        "sanqin",
        "zhang han",
        "sima xin",
        "dong yi",
        "xiao he",
        "zhang liang",
        "burning the plank roads",
        "shaojue zhandao",
        "baozhong",
        "pengcheng",
        "wei bao",
        "zang tu",
        "han guang",
        "tian du",
        "tian shi",
        "tian an",
        "zhang er",
        "zhao xie",
        "chen yu",
        "ying bu",
        "wu rui",
        "gong ao",
        "shen yang",
        "sima ang"
      ],
      "places": [
        "咸阳",
        "高奴",
        "南郑",
        "彭城",
        "郴",
        "襄国",
        "即墨"
      ]
    },
    {
      "id": "tj_v009_b04",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -206,
      "eraLabel": "汉高帝元年 · 夏五月—秋七月",
      "title": "田荣并三齐、彭越破楚军、项羽杀韩王成与萧何追韩信登坛拜将",
      "shortTitle": "田荣并三齐·登坛拜将",
      "enTitle": "Tian Rong Unites Three Qi, Xiang Yu Kills King Cheng of Han, Xiao He Pursues Han Xin & Han Xin's Hanzhong Strategy",
      "enAliases": [
        "tian rong",
        "three qi",
        "sanqi",
        "tian du",
        "tian shi",
        "tian an",
        "peng yue",
        "chen yu",
        "xia yue",
        "han cheng",
        "king cheng of han",
        "han xin",
        "huaiyin",
        "washerwoman",
        "piaomu",
        "crawl between legs",
        "kuaxia zhiru",
        "xiahou ying",
        "xiao he pursues han xin",
        "xiao he zhui han xin",
        "guoshi wushuang",
        "peerless talent",
        "hanzhong dialogue",
        "hanzhong dui",
        "altar appointment",
        "dengtan baijiang",
        "three qin"
      ],
      "places": [
        "胶东",
        "济北",
        "巨野",
        "彭城",
        "淮阴",
        "常山",
        "南郑"
      ]
    },
    {
      "id": "tj_v009_b05",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -206,
      "eraLabel": "汉高帝元年 · 秋八月—岁末",
      "title": "刘邦出故道定三秦、阳夏阻汉迎亲、陵母伏剑与臧荼并辽东",
      "shortTitle": "还定三秦·臧荼并辽东",
      "enTitle": "Han Reconquers Three Qin (Chencang & Haozhi), Wang Ling's Mother's Sacrifice, Zhang Liang Diverts Xiang Yu & Zang Tu Kills Han Guang",
      "enAliases": [
        "reconquest of three qin",
        "huanding sanqin",
        "chencang",
        "andao chencang",
        "gudao",
        "haozhi",
        "feiqiu",
        "zhang han",
        "sima xin",
        "dong yi",
        "wang ling",
        "wang ling's mother",
        "lingmu",
        "zheng chang",
        "zhang liang",
        "zang tu",
        "han guang",
        "liaodong",
        "zhou ke",
        "emperor yi"
      ],
      "places": [
        "故道",
        "陈仓",
        "好畤",
        "废丘",
        "咸阳",
        "阳夏",
        "辽东"
      ]
    },
    {
      "id": "tj_v009_b06",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -205,
      "eraLabel": "汉高帝二年 · 冬十月—春正月",
      "title": "项羽弑义帝、陈余袭常山复赵王、刘邦定河南立韩王信与楚破田荣于城阳",
      "shortTitle": "陈余复赵·项羽破田荣",
      "enTitle": "Assassination of Emperor Yi, Chen Yu Restores Zhao, Han Xin Enfeoffed as King of Han & Xiang Yu Devastates Qi",
      "enAliases": [
        "assassination of emperor yi",
        "death of emperor yi",
        "emperor yi",
        "ying bu",
        "qing bu",
        "wu rui",
        "gong ao",
        "chen yu",
        "zhang er",
        "zhao xie",
        "king of dai",
        "xia yue",
        "zhang liang",
        "shen yang",
        "henan commandery",
        "king xin of han",
        "han wang xin",
        "zheng chang",
        "yueyang",
        "longxi",
        "chengyang",
        "tian rong",
        "tian jia",
        "xiang yu in qi"
      ],
      "places": [
        "常山",
        "代",
        "栎阳",
        "河南",
        "阳城",
        "城阳",
        "平原"
      ]
    },
    {
      "id": "tj_v009_b07",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -205,
      "eraLabel": "汉高帝二年 · 春三月",
      "title": "汉王临晋渡河收魏定河内、陈平亡楚归脩武与洛阳新城为义帝发丧",
      "shortTitle": "临晋渡河·洛阳发丧",
      "enTitle": "Han Crosses at Linjin (Wei Bao Surrenders & Yin Captured), Chen Ping Joins Liu Bang & Mourning for Emperor Yi",
      "enAliases": [
        "linjin",
        "beidi",
        "zhang ping",
        "wei bao",
        "sima ang",
        "henei commandery",
        "chen ping",
        "fenrou",
        "dividing sacrificial meat",
        "wei wuzhi",
        "xiuwu",
        "dong gong",
        "elder dong",
        "mourning for emperor yi",
        "luoyang",
        "xincheng",
        "chen yu",
        "zhang er",
        "coalition against chu"
      ],
      "places": [
        "北地",
        "临晋",
        "河内",
        "脩武",
        "平阴津",
        "洛阳"
      ]
    },
    {
      "id": "tj_v009_b08",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -205,
      "eraLabel": "汉高帝二年 · 夏四月",
      "title": "刘邦率五十六万入彭城、项羽三万精骑奔袭大破汉军、田横复三齐与下邑之谋",
      "shortTitle": "彭城之战·田横复齐",
      "enTitle": "Battle of Pengcheng (Xiang Yu Routs 560,000 Coalition Troops), Tian Heng Restores Qi & Zhang Liang's Xiayi Strategy",
      "enAliases": [
        "battle of pengcheng",
        "pengcheng",
        "suishui",
        "sui river",
        "lingbi",
        "tian heng",
        "tian guang",
        "tian jia",
        "peng yue",
        "xiahou ying",
        "liu ying",
        "princess luyuan",
        "shen yiji",
        "empress lu",
        "lu zhi",
        "lu ze",
        "sima xin",
        "dong yi",
        "xiayi strategy",
        "xiayi huace",
        "zhang liang",
        "ying bu",
        "qing bu",
        "han xin",
        "sui he",
        "jiujiang"
      ],
      "places": [
        "城阳",
        "外黄",
        "彭城",
        "胡陵",
        "萧",
        "灵璧",
        "下邑"
      ]
    },
    {
      "id": "tj_v009_b09",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -205,
      "eraLabel": "汉高帝二年 · 夏五月—秋八月",
      "title": "荥阳京索破楚骑筑甬道取敖仓、水灌废丘灭章邯定雍地与萧何守关中",
      "shortTitle": "京索拒楚·水灌废丘",
      "enTitle": "Standoff at Xingyang (Jing & Suo), Wei Wuzhi Defends Chen Ping, Fall of Feiqiu (Zhang Han's Suicide) & Xiao He Holds Guanzhong",
      "enAliases": [
        "xingyang",
        "jing and suo",
        "jingsuo",
        "aocang",
        "yongdao",
        "guan ying",
        "li bi",
        "luo jia",
        "chen ping",
        "wei wuzhi",
        "zhou bo",
        "wei bao",
        "liu ying",
        "crown prince liu ying",
        "feiqiu",
        "death of zhang han",
        "zhang han",
        "guanzhong famine",
        "ren family of xuanqu",
        "xiao he",
        "yueyang"
      ],
      "places": [
        "荥阳",
        "彭城",
        "京",
        "敖仓",
        "栎阳",
        "废丘",
        "北地"
      ]
    },
    {
      "id": "tj_v009_b10",
      "volume": 9,
      "volumeUrl": "data/tongjian/vol_009.json",
      "year": -205,
      "eraLabel": "汉高帝二年 · 秋八月—九月",
      "title": "韩信陈船临晋木罂渡夏阳袭安邑虏魏王豹与后九月破代禽夏说于阏与",
      "shortTitle": "木罂渡河·韩信灭魏",
      "enTitle": "Han Xin's Wooden-Tub Crossing at Xiayang (Conquest of Wei) & Capture of Xia Yue at Eyu (Fall of Dai)",
      "enAliases": [
        "wooden-tub crossing",
        "muying dujun",
        "xiayang",
        "anyi",
        "puban",
        "linjin",
        "conquest of wei",
        "wei bao",
        "bai zhi",
        "li yiji",
        "han xin",
        "guan ying",
        "cao can",
        "hedong",
        "shangdang",
        "taiyuan",
        "chen yu",
        "zhang er",
        "xia yue",
        "eyu",
        "fall of dai",
        "conquest of dai"
      ],
      "places": [
        "临晋",
        "蒲坂",
        "夏阳",
        "安邑",
        "太原",
        "阏与",
        "荥阳"
      ]
    }
  ]);

  const BEAT_BY_ID = {};
  for (let i = 0; i < BEATS_INDEX.length; i++) {
    const b = BEATS_INDEX[i];
    BEAT_BY_ID[b.id] = {
      id: b.id,
      volume: b.volume,
      volumeUrl: b.volumeUrl,
      year: b.year,
      eraLabel: b.eraLabel,
      title: b.title,
    };
  }
  deepFreeze(BEAT_BY_ID);

  const FACTION_TINTS = deepFreeze({
    "qin": "#3d3934",
    "chu": "#2d6b3f",
    "chu_zhangchu": "#2d6b3f",
    "chu_xichu": "#2d6b3f",
    "han_empire": "#b5452f",
    "zhao": "#b54434",
    "wei": "#7a4988",
    "han": "#d46b27",
    "qi": "#2b7270",
    "yan": "#365880",
    "zhou": "#2585a3",
    "shu": "#8c6239",
    "ba": "#52788a",
    "zheng": "#1c7eb2",
    "lu": "#c4516c",
    "song": "#8a5a36",
    "song_state": "#8a5a36",
    "yue": "#4e6da6",
    "zhongshan": "#4f8f44",
    "yiqu": "#c4942b",
    "wei_minor": "#5f7d8c",
    "jin": "#6b5344",
    "song_dyn": "#3c5a77",
    "xiongnu": "#8f6b32",
    "nanyue": "#7d5a38",
    "minyue": "#9b7653",
    "sanqin": "#c8923a",
    "dai": "#8a5a8c"
  });

  const FACTION_IDS = deepFreeze([
    "qin",
    "chu",
    "zhao",
    "wei",
    "han",
    "qi",
    "yan",
    "zhou",
    "shu",
    "ba",
    "chu_zhangchu",
    "chu_xichu",
    "han_empire",
    "sanqin",
    "dai",
    "nanyue"
  ]);

  const FACTION_REGISTRIES = deepFreeze([
    "data/tongjian/factions_zhanguo.json"
  ]);

  const PERSON_REGISTRIES = deepFreeze([
    "data/tongjian/persons_zhanguo.json",
    "data/tongjian/persons_qinhan.json"
  ]);

  const STATS = deepFreeze({
    "volumeCount": 9,
    "totalBeats": 200,
    "totalHuNotes": 2763,
    "personCount": 280,
    "factionCount": 16,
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
        "url": "data/tongjian/vol_003.json",
        "volume": 3,
        "title": "资治通鉴 · 卷3 · 周纪三",
        "beatCount": 23,
        "huNoteCount": 355,
        "yearStart": -320,
        "yearEnd": -298,
        "isDemo": false
      },
      "4": {
        "id": "vol_004",
        "url": "data/tongjian/vol_004.json",
        "volume": 4,
        "title": "资治通鉴 · 卷4 · 周纪四",
        "beatCount": 25,
        "huNoteCount": 366,
        "yearStart": -297,
        "yearEnd": -273,
        "isDemo": false
      },
      "5": {
        "id": "vol_005",
        "url": "data/tongjian/vol_005.json",
        "volume": 5,
        "title": "资治通鉴 · 卷5 · 周纪五",
        "beatCount": 16,
        "huNoteCount": 331,
        "yearStart": -272,
        "yearEnd": -256,
        "isDemo": false
      },
      "6": {
        "id": "vol_006",
        "url": "data/tongjian/vol_006.json",
        "volume": 6,
        "title": "资治通鉴 · 卷6 · 秦纪一",
        "beatCount": 28,
        "huNoteCount": 371,
        "yearStart": -255,
        "yearEnd": -228,
        "isDemo": false
      },
      "7": {
        "id": "vol_007",
        "url": "data/tongjian/vol_007.json",
        "volume": 7,
        "title": "资治通鉴 · 卷7 · 秦纪二",
        "beatCount": 18,
        "huNoteCount": 286,
        "yearStart": -227,
        "yearEnd": -209,
        "isDemo": false
      },
      "8": {
        "id": "vol_008",
        "url": "data/tongjian/vol_008.json",
        "volume": 8,
        "title": "资治通鉴 · 卷8 · 秦纪三",
        "beatCount": 10,
        "huNoteCount": 265,
        "yearStart": -208,
        "yearEnd": -207,
        "isDemo": false
      },
      "9": {
        "id": "vol_009",
        "url": "data/tongjian/vol_009.json",
        "volume": 9,
        "title": "资治通鉴 · 卷9 · 汉纪一",
        "beatCount": 10,
        "huNoteCount": 206,
        "yearStart": -206,
        "yearEnd": -205,
        "isDemo": false
      }
    }
  });

  return Object.freeze({
    VOLUMES_CATALOG,
    BEATS_INDEX,
    BEAT_BY_ID,
    FACTION_TINTS,
    FACTION_IDS,
    FACTION_REGISTRIES,
    PERSON_REGISTRIES,
    STATS,
  });
});
