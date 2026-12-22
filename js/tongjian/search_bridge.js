/**
 * Tongjian Atlas Studio — Global Quick Search Bridge
 * Pure zero-dependency UMD module integrating Tongjian persons, volume beats/Hu-notes,
 * and Warring States factions into upstream #inp-map-search without editing js/app.js or js/atlas_search.js.
 *
 * Browser: window.TongjianSearchBridge | Node: CommonJS exports for unit testing.
 */
(function (root, factory) {
  const exported = factory();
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Fallback Traditional -> Simplified table for queries arriving before js/zh_hant.js loads or in bare Node tests
  const FALLBACK_T =
    '吳齊趙韓晉衛馬張儀孫臏龐鄒軻嘗嬰漢東國傳紀鑑鑒變滅戰遷亂擊敗師諸萬與義樂嚴聶俠澤濁圍殺弒奪歸舉薦讓稱號諡懷肅獻靈廢絕盡並開縣將軍帥從縱橫連遠進還過達邊鄴鄰鄲錯長門關陽陰陳陸陝險隨隱雙離難雲靜順顧領頭題類顯風飛餘驅騎鳴鴻黃點黨龍龜歷書學說論語經禮圖廣勢遊為無舊時會來極權湯濟溫獨現畫異當發眾確種簡約結統絲維綱編練總續羅聯聲聽勝臨興藝節蘇華葉蓋處虛雖見規視觀計認討議記講許設證評識譯試詩誠誅話詳請諾讀調談謀諫謂謹護譽賢責貴資賞賜賴贈趨躍踐蹤跡車軌輕載輩輪輸轉辭辯遺邁後復徵禦據敵數斷條楊傑樹樣橋歡殲殘毀氣匯滿漁濱潛燈災煙燒熱爭愛環璽電監盤禍祿禪積稅穩窮竊競筆糧緊紅納紙級紛細終組綜綠網綿緩締縮績織繞繪罰罷習聰職脅脈腳脫臉艦艱蔣蕭藍藥虜補裝裡製襲觸訂訓訊諱訟訪詐訴詞詔誕詭詢詣該誤誘課誼諜謊諧謁諭讒諮謙譜讚貞負貢財貨貧貪販購貫貳貸貿費賀賊賈賄賦賠賽贊贏趕軒軟較輔輝輯遼違選遜鄧鐵鎮錢銀銅錦鏡鐘閒閩閣闊隊階際隴頁頂項須頓頒頗顏額顛飢飲飯飾飽養館馭駁駐駿驚驟驥魚鳥鳳鵝鶴鷹齒';
  const FALLBACK_S =
    '吴齐赵韩晋卫马张仪孙膑庞邹轲尝婴汉东国传纪鉴鉴变灭战迁乱击败师诸万与义乐严聂侠泽浊围杀弑夺归举荐让称号谥怀肃献灵废绝尽并开县将军帅从纵横连远进还过达边邺邻郸错长门关阳阴陈陆陕险随隐双离难云静顺顾领头题类显风飞余驱骑鸣鸿黄点党龙龟历书学说论语经礼图广势游为无旧时会来极权汤济温独现画异当发众确种简约结统丝维纲编练总续罗联声听胜临兴艺节苏华叶盖处虚虽见规视观计认讨议记讲许设证评识译试诗诚诛话详请诺读调谈谋谏谓谨护誉贤责贵资赏赐赖赠趋跃践踪迹车轨轻载辈轮输转辞辩遗迈后复征御据敌数断条杨杰树样桥欢歼残毁气汇满渔滨潜灯灾烟烧热争爱环玺电监盘祸禄禅积税稳穷窃竞笔粮紧红纳纸级纷细终组综绿网绵缓缔缩绩织绕绘罚罢习聪职胁脉脚脱脸舰艰蒋萧蓝药虏补装里制袭触订训讯讳讼访诈诉词诏诞诡询诣该误诱课谊谍谎谐谒谕谗咨谦谱赞贞负贡财货贫贪贩购贯贰贷贸费贺贼贾贿赋赔赛赞赢赶轩软较辅辉辑辽违选逊邓铁镇钱银铜锦镜钟闲闽阁阔队阶际陇页顶项须顿颁颇颜额颠饥饮饭饰饱养馆驭驳驻骏惊骤骥鱼鸟凤鹅鹤鹰齿';

  const FALLBACK_T2S_MAP = Object.create(null);
  for (let i = 0; i < FALLBACK_T.length && i < FALLBACK_S.length; i++) {
    if (!FALLBACK_T2S_MAP[FALLBACK_T[i]]) {
      FALLBACK_T2S_MAP[FALLBACK_T[i]] = FALLBACK_S[i];
    }
  }

  const VOL_NUM_ZH = Object.freeze({ 1: '一', 2: '二', 3: '三', 4: '四', 5: '五' });

  const BUILTIN_BEAT_FALLBACK = Object.freeze([
    { id: 'tj_v001_b01', volume: 1, year: -403, eraLabel: '周威烈王二十三年', title: '三家分晋：初命韩赵魏为诸侯', enTitle: 'Partition of Jin (Three Jin)', enAliases: ['three jin', 'partition of jin', 'wei si'], places: ['晋阳', '安邑', '洛邑', '西河', '中山'] },
    { id: 'tj_v001_b02', volume: 1, year: -402, eraLabel: '周威烈王二十四年', title: '周威烈王崩与盗杀楚声王', enTitle: 'Death of King Weilie of Zhou & King Sheng of Chu', places: ['洛邑', '郢'] },
    { id: 'tj_v001_b03', volume: 1, year: -401, eraLabel: '周安王元年', title: '秦伐魏至阳孤', enTitle: 'Qin Attacks Wei to Yanggu', places: ['阳孤'] },
    { id: 'tj_v001_b04', volume: 1, year: -400, eraLabel: '周安王二年', title: '三晋伐楚、郑围阳翟与三君易位', enTitle: 'Three Jin Invade Chu & Siege of Yangdi', places: ['桑丘', '阳翟'] },
    { id: 'tj_v001_b05', volume: 1, year: -399, eraLabel: '周安王三年', title: '王子定奔晋与虢山崩壅河', enTitle: 'Prince Ding Flees to Jin', places: ['虢山'] },
    { id: 'tj_v001_b06', volume: 1, year: -398, eraLabel: '周安王四年', title: '楚围郑与郑人杀相驷子阳', enTitle: 'Chu Besieges Zheng', places: ['新郑'] },
    { id: 'tj_v001_b07', volume: 1, year: -397, eraLabel: '周安王五年', title: '聂政刺杀韩相侠累', enTitle: 'Nie Zheng Assassinates Xia Lei', places: ['阳翟'] },
    { id: 'tj_v001_b08', volume: 1, year: -396, eraLabel: '周安王六年', title: '郑弑繻公与宋悼公薨', enTitle: 'Regicide in Zheng', places: ['新郑'] },
    { id: 'tj_v001_b09', volume: 1, year: -394, eraLabel: '周安王八年', title: '齐伐鲁取最与郑负黍归韩', enTitle: 'Qi Captures Zui from Lu', places: ['最', '负黍'] },
    { id: 'tj_v001_b10', volume: 1, year: -393, eraLabel: '周安王九年', title: '魏伐郑与晋烈公薨', enTitle: 'Wei Attacks Zheng', places: ['城酸枣'] },
    { id: 'tj_v001_b11', volume: 1, year: -391, eraLabel: '周安王十一年', title: '秦取韩宜阳六邑与田和迁齐康公', enTitle: 'Qin Takes Yiyang & Tian He Exiles Duke Kang', places: ['宜阳', '临淄'] },
    { id: 'tj_v001_b12', volume: 1, year: -390, eraLabel: '周安王十二年', title: '秦晋武城之战与鲁败齐于平陆', enTitle: 'Battle of Wucheng & Pinglu', places: ['武城', '平陆'] },
    { id: 'tj_v001_b13', volume: 1, year: -389, eraLabel: '周安王十三年', title: '田和浊泽之会请为诸侯', enTitle: 'Tian He Meets Marquis Wen at Zhuoze', places: ['浊泽'] },
    { id: 'tj_v001_b14', volume: 1, year: -387, eraLabel: '周安王十五年', title: '秦取南郑、魏文侯薨与吴起奔楚', enTitle: 'Marquis Wen Dies & Wu Qi Flees to Chu', places: ['南郑', '西河', '安邑'] },
    { id: 'tj_v001_b15', volume: 1, year: -386, eraLabel: '周安王十六年', title: '田氏代齐：初命田和为诸侯', enTitle: 'Tian Clan Replaces Qi', enAliases: ['tian replaces qi', 'tian he'], places: ['临淄', '邯郸'] },
    { id: 'tj_v001_b16', volume: 1, year: -385, eraLabel: '周安王十七年', title: '秦献公归立与韩取郑阳城', enTitle: 'Duke Xian of Qin Ascends', places: ['雍', '阳城'] },
    { id: 'tj_v001_b17', volume: 1, year: -383, eraLabel: '周安王十九年', title: '魏败赵师于兔台', enTitle: 'Wei Defeats Zhao at Tutai', places: ['兔台'] },
    { id: 'tj_v001_b18', volume: 1, year: -382, eraLabel: '周安王二十年', title: '日全食', enTitle: 'Total Solar Eclipse', places: [] },
    { id: 'tj_v001_b19', volume: 1, year: -381, eraLabel: '周安王二十一年', title: '楚悼王薨与吴起变法遇害', enTitle: 'Death of King Dao & Wu Qi Killed in Chu', enAliases: ['wu qi reform'], places: ['郢'] },
    { id: 'tj_v001_b20', volume: 1, year: -380, eraLabel: '周安王二十二年', title: '齐伐燕取桑丘与三晋伐齐', enTitle: 'Qi Takes Sangqiu & Three Jin Attack Qi', places: ['桑丘'] },
    { id: 'tj_v001_b21', volume: 1, year: -379, eraLabel: '周安王二十三年', title: '姜齐绝祀、田氏尽并齐与齐威王立', enTitle: 'End of Jiang Qi & King Wei of Qi Ascends', places: ['临淄'] },
    { id: 'tj_v001_b22', volume: 1, year: -378, eraLabel: '周安王二十四年', title: '狄败魏于浍与三晋伐齐至灵丘', enTitle: 'Three Jin Advance to Lingqiu', places: ['浍', '灵丘'] },
    { id: 'tj_v001_b23', volume: 1, year: -377, eraLabel: '周安王二十五年', title: '蜀取楚兹方与子思论卫政', enTitle: 'Shu Takes Zifang & Zisi Advises Wey', places: ['兹方'] },
    { id: 'tj_v001_b24', volume: 1, year: -376, eraLabel: '周安王二十六年', title: '周安王崩与三晋废晋靖公分其地', enTitle: 'Three Jin Depose Duke Jing of Jin', places: ['曲沃'] },
    { id: 'tj_v001_b25', volume: 1, year: -375, eraLabel: '周烈王元年', title: '韩哀侯灭郑徙都新郑', enTitle: 'Han Conquers Zheng & Moves to Xinzheng', places: ['新郑'] },
    { id: 'tj_v001_b26', volume: 1, year: -373, eraLabel: '周烈王三年', title: '燕鲁魏三路伐齐与三国君薨', enTitle: 'Yan, Lu & Wei Attack Qi', places: ['林狐', '博陵'] },
    { id: 'tj_v001_b27', volume: 1, year: -372, eraLabel: '周烈王四年', title: '赵伐卫取都鄙七十三与魏败赵于北蔺', enTitle: 'Zhao Campaigns Against Wey & Battle of Beilin', places: ['北蔺', '濮阳'] },
    { id: 'tj_v001_b28', volume: 1, year: -371, eraLabel: '周烈王五年', title: '魏取楚鲁阳、严遂弑韩哀侯与魏国争立', enTitle: 'Wei Takes Luyang & Succession Crisis', places: ['鲁阳', '安邑'] },
    { id: 'tj_v001_b29', volume: 1, year: -370, eraLabel: '周烈王六年', title: '齐威王来朝与烹阿封即墨', enTitle: 'King Wei of Qi: Boils A & Enfeoffs Jimo', enAliases: ['peng a', 'jimo'], places: ['临淄', '即墨', '阿'] },
    { id: 'tj_v001_b30', volume: 1, year: -369, eraLabel: '周烈王七年', title: '周烈王崩与韩赵伐魏浊泽之战', enTitle: 'Battle of Zhuoze: Han & Zhao Besiege Wei', places: ['浊泽', '安邑'] },
    { id: 'tj_v002_b01', volume: 2, year: -368, eraLabel: '周显王元年', title: '齐伐魏取观津与赵侵齐取长城', enTitle: 'Qi Takes Guanjin & Zhao Raids Qi Wall', places: ['临淄', '观津', '邯郸', '长城'] },
    { id: 'tj_v002_b02', volume: 2, year: -366, eraLabel: '周显王三年', title: '魏韩宅阳之会与秦败魏韩于洛阳', enTitle: 'Meeting at Zhaiyang & Battle of Luoyang', places: ['宅阳', '洛阳', '栎阳'] },
    { id: 'tj_v002_b03', volume: 2, year: -365, eraLabel: '周显王四年', title: '魏伐宋', enTitle: 'Wei Attacks Song', places: ['安邑', '商丘'] },
    { id: 'tj_v002_b04', volume: 2, year: -364, eraLabel: '周显王五年', title: '石门之战：秦献公大败三晋', enTitle: 'Battle of Shimen: Qin Defeats Three Jin', enAliases: ['shimen'], places: ['栎阳', '石门', '安邑', '洛阳'] },
    { id: 'tj_v002_b05', volume: 2, year: -362, eraLabel: '周显王七年', title: '浍水与少梁之战、秦孝公即位', enTitle: 'Battles of Kuai & Shaoliang; Duke Xiao Ascends', places: ['安邑', '浍', '栎阳', '少梁', '蓟'] },
    { id: 'tj_v002_b06', volume: 2, year: -361, eraLabel: '周显王八年', title: '秦孝公下求贤令与卫鞅西入秦', enTitle: 'Duke Xiao Edict & Wei Yang Enters Qin', enAliases: ['shang yang', 'wei yang'], places: ['栎阳', '雍', '安邑', '河西'] },
    { id: 'tj_v002_b07', volume: 2, year: -359, eraLabel: '周显王十年', title: '商鞅变法与徙木立信', enTitle: 'Shang Yang Reforms & Moving the Pole', enAliases: ['shang yang', 'shang yang reform'], places: ['栎阳', '新郑'] },
    { id: 'tj_v002_b08', volume: 2, year: -358, eraLabel: '周显王十一年', title: '秦败韩师于西山', enTitle: 'Qin Defeats Han at Xishan', places: ['栎阳', '西山', '宜阳', '新郑'] },
    { id: 'tj_v002_b09', volume: 2, year: -357, eraLabel: '周显王十二年', title: '魏韩会于鄗', enTitle: 'Wei and Han Meet at Hao', places: ['安邑', '新郑', '鄗'] },
    { id: 'tj_v002_b10', volume: 2, year: -356, eraLabel: '周显王十三年', title: '赵燕会于阿与赵齐宋会于平陆', enTitle: 'Conferences at E and Pinglu', places: ['邯郸', '阿', '平陆'] },
    { id: 'tj_v002_b11', volume: 2, year: -355, eraLabel: '周显王十四年', title: '齐威王与魏惠王会田论宝', enTitle: 'King Wei of Qi & King Hui Discuss Treasures', places: ['临淄', '南城', '高唐', '徐州', '杜平', '曲阜'] },
    { id: 'tj_v002_b12', volume: 2, year: -354, eraLabel: '周显王十五年', title: '秦取魏少梁与魏伐赵围邯郸', enTitle: 'Qin Takes Shaoliang & Wei Besieges Handan', places: ['栎阳', '元里', '少梁', '安邑', '邯郸', '郢'] },
    { id: 'tj_v002_b13', volume: 2, year: -353, eraLabel: '周显王十六年', title: '桂陵之战：孙膑田忌围魏救赵', enTitle: 'Battle of Guiling: Besiege Wei to Rescue Zhao', enAliases: ['guiling', 'sun bin', 'tian ji'], places: ['临淄', '大梁', '桂陵', '邯郸', '新郑', '陵观', '廪丘', '洛阳'] },
    { id: 'tj_v002_b14', volume: 2, year: -352, eraLabel: '周显王十七年', title: '秦大良造伐魏与诸侯围襄陵', enTitle: 'Qin Attacks Wei & Siege of Xiangling', places: ['栎阳', '安邑', '襄陵', '新郑'] },
    { id: 'tj_v002_b15', volume: 2, year: -351, eraLabel: '周显王十八年', title: '卫鞅降固阳、魏归邯郸与申不害相韩', enTitle: 'Wei Yang Takes Guyang & Shen Buhai Serves Han', enAliases: ['shen buhai'], places: ['栎阳', '固阳', '邯郸', '漳水', '新郑'] },
    { id: 'tj_v002_b16', volume: 2, year: -350, eraLabel: '周显王十九年', title: '秦徙都咸阳、废井田开阡陌与置三十一县', enTitle: 'Qin Moves Capital to Xianyang & County System', enAliases: ['shang yang', 'xianyang'], places: ['栎阳', '咸阳', '彤', '邯郸', '新郑'] },
    { id: 'tj_v002_b17', volume: 2, year: -348, eraLabel: '周显王二十一年', title: '商鞅更为赋税法', enTitle: 'Shang Yang Tax Reform', enAliases: ['shang yang'], places: ['咸阳'] },
    { id: 'tj_v002_b18', volume: 2, year: -347, eraLabel: '周显王二十二年', title: '赵公子范袭邯郸败死', enTitle: 'Prince Fan of Zhao Fails Raid on Handan', places: ['邯郸'] },
    { id: 'tj_v002_b19', volume: 2, year: -346, eraLabel: '周显王二十三年', title: '卫贬号曰侯服属三晋与鲁景公立', enTitle: 'Wey Demoted to Marquis Under Three Jin', places: ['濮阳', '临淄', '曲阜'] },
    { id: 'tj_v002_b20', volume: 2, year: -344, eraLabel: '周显王二十五年', title: '诸侯会于京师', enTitle: 'Lords Assemble at Royal Capital', places: ['京师'] },
    { id: 'tj_v002_b21', volume: 2, year: -343, eraLabel: '周显王二十六年', title: '周显王致伯于秦与秦会诸侯于逢泽', enTitle: 'Zhou Grants Hegemony to Qin at Fengze', places: ['咸阳', '逢泽', '洛阳'] },
    { id: 'tj_v002_b22', volume: 2, year: -341, eraLabel: '周显王二十八年', title: '马陵之战：孙膑减灶破庞涓', enTitle: 'Battle of Maling: Sun Bin Defeats Pang Juan', enAliases: ['maling', 'sun bin', 'pang juan'], places: ['临淄', '大梁', '新郑', '马陵', '郢'] },
    { id: 'tj_v002_b23', volume: 2, year: -340, eraLabel: '周显王二十九年', title: '商鞅河西之战与魏徙大梁', enTitle: 'Shang Yang Hexi Campaign & Wei Moves to Daliang', enAliases: ['shang yang', 'hexi'], places: ['咸阳', '河西', '安邑', '大梁', '商于', '临淄', '邯郸'] },
    { id: 'tj_v002_b24', volume: 2, year: -338, eraLabel: '周显王三十一年', title: '秦孝公薨与商鞅车裂', enTitle: 'Death of Duke Xiao & Execution of Shang Yang', enAliases: ['shang yang'], places: ['咸阳', '大梁', '商于', '郑'] },
    { id: 'tj_v002_b25', volume: 2, year: -337, eraLabel: '周显王三十二年', title: '韩相申不害卒', enTitle: 'Death of Chancellor Shen Buhai', places: ['新郑'] },
    { id: 'tj_v002_b26', volume: 2, year: -336, eraLabel: '周显王三十三年', title: '孟子见梁惠王论仁义与利', enTitle: 'Mencius Meets King Hui of Liang', enAliases: ['mencius', 'mengzi'], places: ['邹', '大梁', '太丘'] },
    { id: 'tj_v002_b27', volume: 2, year: -335, eraLabel: '周显王三十四年', title: '秦伐韩拔宜阳', enTitle: 'Qin Captures Yiyang from Han', places: ['咸阳', '宜阳', '新郑'] },
    { id: 'tj_v002_b28', volume: 2, year: -334, eraLabel: '周显王三十五年', title: '齐魏徐州相王与楚大败越尽取吴故地', enTitle: 'Xuzhou Mutual Kingship & Chu Conquers Yue', enAliases: ['xuzhou'], places: ['徐州', '临淄', '大梁', '郢', '浙江', '会稽', '新郑'] },
    { id: 'tj_v002_b29', volume: 2, year: -333, eraLabel: '周显王三十六年', title: '楚围徐州与苏秦合纵六国', enTitle: 'Chu Besieges Xuzhou & Su Qin Vertical Alliance', enAliases: ['su qin', 'xuzhou', 'vertical alliance', 'diaoyin'], places: ['咸阳', '雕阴', '郢', '徐州', '洛阳', '蓟', '邯郸', '新郑', '大梁', '临淄', '洹水', '函谷关'] },
    { id: 'tj_v002_b30', volume: 2, year: -332, eraLabel: '周显王三十七年', title: '犀首破合纵与魏献阴晋于秦', enTitle: 'Gongsun Yan Breaks Alliance & Wei Cedes Yinjin', places: ['咸阳', '阴晋', '大梁', '邯郸', '临淄', '蓟'] },
    { id: 'tj_v002_b31', volume: 2, year: -330, eraLabel: '周显王三十九年', title: '秦围焦曲沃与魏尽入河西地于秦', enTitle: 'Wei Cedes All Hexi Territory to Qin', enAliases: ['hexi'], places: ['咸阳', '少梁', '河西', '焦', '曲沃'] },
    { id: 'tj_v002_b32', volume: 2, year: -329, eraLabel: '周显王四十年', title: '秦渡河取汾阴皮氏拔焦与楚怀王立', enTitle: 'Qin Crosses Yellow River & King Huai Ascends', places: ['咸阳', '汾阴', '皮氏', '焦', '郢', '商丘', '临淄'] },
    { id: 'tj_v002_b33', volume: 2, year: -328, eraLabel: '周显王四十一年', title: '张仪取蒲阳、魏尽入上郡十五县于秦', enTitle: 'Zhang Yi Takes Puyang & Wei Cedes Shangjun', enAliases: ['zhang yi', 'shangjun'], places: ['咸阳', '蒲阳', '上郡', '大梁'] },
    { id: 'tj_v002_b34', volume: 2, year: -327, eraLabel: '周显王四十二年', title: '秦县义渠与归焦曲沃于魏', enTitle: 'Qin Makes Yiqu a County', places: ['咸阳', '义渠', '焦', '曲沃'] },
    { id: 'tj_v002_b35', volume: 2, year: -326, eraLabel: '周显王四十三年', title: '赵武灵王即位尊礼肥义', enTitle: 'King Wuling of Zhao Ascends', places: ['邯郸'] },
    { id: 'tj_v002_b36', volume: 2, year: -325, eraLabel: '周显王四十四年', title: '秦惠文王初称王与卫嗣君严法', enTitle: 'King Huiwen of Qin Assumes Royal Title', places: ['咸阳', '濮阳', '大梁'] },
    { id: 'tj_v002_b37', volume: 2, year: -324, eraLabel: '周显王四十五年', title: '张仪伐魏取陕与苏秦奔齐反间', enTitle: 'Zhang Yi Takes Shan & Su Qin Flees to Qi', enAliases: ['zhang yi', 'su qin'], places: ['咸阳', '陕', '蓟', '临淄'] },
    { id: 'tj_v002_b38', volume: 2, year: -323, eraLabel: '周显王四十六年', title: '张仪会齐楚于啮桑与韩燕称王', enTitle: 'Meeting at Niesang & Han/Yan Assume Kingship', enAliases: ['zhang yi'], places: ['咸阳', '啮桑', '新郑', '蓟', '邯郸'] },
    { id: 'tj_v002_b39', volume: 2, year: -322, eraLabel: '周显王四十七年', title: '张仪相魏与秦伐魏取曲沃平周', enTitle: 'Zhang Yi Serves Wei & Qin Takes Quwo', enAliases: ['zhang yi'], places: ['咸阳', '大梁', '曲沃', '平周'] },
    { id: 'tj_v002_b40', volume: 2, year: -321, eraLabel: '周显王四十八年', title: '周显王崩、田婴封薛与孟尝君养士', enTitle: 'Death of King Xian & Lord Mengchang Retainers', enAliases: ['mengchang'], places: ['洛阳', '蓟', '临淄', '薛', '郢', '新郑'] },
    { id: 'tj_v003_b01', volume: 3, year: -316, eraLabel: '周慎靓王五年', title: '秦司马错伐灭巴蜀', enTitle: 'Sima Cuo Conquers Ba and Shu', enAliases: ['ba shu', 'sima cuo'], places: ['咸阳', '成都', '江州'] },
    { id: 'tj_v003_b02', volume: 3, year: -312, eraLabel: '周赧王三年', title: '丹阳之战破楚取汉中', enTitle: 'Battle of Danyang & Qin Takes Hanzhong', enAliases: ['danyang', 'hanzhong'], places: ['咸阳', '丹阳', '蓝田', '汉中'] },
  ]);

  const FACTION_SEARCH_META = Object.freeze({
    qin: {
      title: '秦国',
      enTitle: 'State of Qin',
      aliases: ['秦', '秦国', '嬴秦', '强秦'],
      capitals: ['咸阳', '栎阳', '雍'],
      enAliases: ['qin', 'state of qin'],
    },
    chu: {
      title: '楚国',
      enTitle: 'State of Chu',
      aliases: ['楚', '楚国', '荆楚'],
      capitals: ['郢', '陈', '寿春'],
      enAliases: ['chu', 'state of chu'],
    },
    zhao: {
      title: '赵国',
      enTitle: 'State of Zhao',
      aliases: ['赵', '赵国', '三晋'],
      capitals: ['邯郸', '中牟'],
      enAliases: ['zhao', 'state of zhao', 'three jin'],
    },
    wei: {
      title: '魏国',
      enTitle: 'State of Wei',
      aliases: ['魏', '魏国', '梁', '梁国', '三晋'],
      capitals: ['安邑', '大梁'],
      enAliases: ['wei', 'state of wei', 'three jin'],
    },
    han: {
      title: '韩国',
      enTitle: 'State of Han',
      aliases: ['韩', '韩国', '三晋'],
      capitals: ['阳翟', '新郑'],
      enAliases: ['han', 'state of han', 'three jin'],
    },
    qi: {
      title: '齐国（田齐）',
      enTitle: 'State of Qi (Tian Qi)',
      aliases: ['齐', '齐国', '田齐', '姜齐'],
      capitals: ['临淄'],
      enAliases: ['qi', 'tian qi', 'state of qi'],
    },
    yan: {
      title: '燕国',
      enTitle: 'State of Yan',
      aliases: ['燕', '燕国'],
      capitals: ['蓟'],
      enAliases: ['yan', 'state of yan'],
    },
    zhou: {
      title: '东周（周王室）',
      enTitle: 'Eastern Zhou Royal Court',
      aliases: ['周', '东周', '周王室', '西周公', '东周公'],
      capitals: ['洛邑', '王城'],
      enAliases: ['zhou', 'eastern zhou'],
    },
    shu: {
      title: '古蜀国',
      enTitle: 'Ancient State of Shu',
      aliases: ['蜀', '蜀国', '古蜀', '古蜀国', '开明蜀'],
      capitals: ['成都'],
      enAliases: ['shu', 'ancient shu'],
    },
    ba: {
      title: '巴国',
      enTitle: 'State of Ba',
      aliases: ['巴', '巴国', '巴子国'],
      capitals: ['江州', '阆中'],
      enAliases: ['ba', 'state of ba'],
    },
  });

  const EN_PERSON_OVERRIDES = Object.freeze({
    sima_guang: { title: 'Sima Guang', aliases: ['sima guang', 'junshi', 'chen guang'] },
    wei_si: { title: 'Wei Si (Marquis Wen of Wei)', aliases: ['wei si', 'marquis wen of wei', 'wei wenhou'] },
    bu_shang: { title: 'Bu Shang (Zixia)', aliases: ['bu shang', 'zixia', 'bu zixia'] },
    duangan_mu: { title: 'Duangan Mu', aliases: ['duangan mu'] },
    li_ke: { title: 'Li Ke / Li Kui', aliases: ['li ke', 'li kui'] },
    wu_qi: { title: 'Wu Qi', aliases: ['wu qi'] },
    shang_yang: { title: 'Shang Yang (Wei Yang)', aliases: ['shang yang', 'wei yang'] },
    sima_cuo: { title: 'Sima Cuo', aliases: ['sima cuo'] },
    zhang_yi: { title: 'Zhang Yi', aliases: ['zhang yi'] },
    tian_he: { title: 'Tian He', aliases: ['tian he'] },
    qi_weiwang: { title: 'King Wei of Qi', aliases: ['king wei of qi', 'tian yinqi'] },
    chu_daowang: { title: 'King Dao of Chu', aliases: ['king dao of chu'] },
    chu_huaiwang: { title: 'King Huai of Chu', aliases: ['king huai of chu'] },
    wei_ji: { title: 'Wei Ji (Marquis Wu of Wei)', aliases: ['wei ji', 'marquis wu of wei'] },
    wei_ying: { title: 'King Hui of Wei', aliases: ['wei ying', 'king hui of wei'] },
    zhao_ji: { title: 'Zhao Ji (Marquis Lie of Zhao)', aliases: ['zhao ji'] },
    han_qian: { title: 'Han Qian (Marquis Jing of Han)', aliases: ['han qian'] },
    zhi_yao: { title: 'Zhi Yao (Earl Zhi)', aliases: ['zhi yao', 'zhi bo'] },
    yu_rang: { title: 'Yu Rang', aliases: ['yu rang'] },
    nie_zheng: { title: 'Nie Zheng', aliases: ['nie zheng'] },
    ximen_bao: { title: 'Ximen Bao', aliases: ['ximen bao'] },
    yue_yang: { title: 'Yue Yang', aliases: ['yue yang'] },
    kong_ji: { title: 'Kong Ji (Zisi)', aliases: ['kong ji', 'zisi'] },
    qin_xiaogong: { title: 'Duke Xiao of Qin', aliases: ['duke xiao of qin', 'qin xiaogong'] },
    qin_huiwenwang: { title: 'King Huiwen of Qin', aliases: ['king huiwen of qin', 'ying si'] },
    sun_bin: { title: 'Sun Bin', aliases: ['sun bin', 'sunzi'] },
    tian_ji: { title: 'Tian Ji', aliases: ['tian ji'] },
    zou_ji: { title: 'Zou Ji (Marquis Cheng)', aliases: ['zou ji', 'marquis cheng'] },
    qi_xuanwang: { title: 'King Xuan of Qi', aliases: ['king xuan of qi', 'tian pijiang', 'qi xuanwang'] },
    tian_ying: { title: 'Tian Ying (Lord Jingguo)', aliases: ['tian ying', 'lord jingguo', 'jingguojun'] },
    tian_wen_mengchang: { title: 'Tian Wen (Lord Mengchang)', aliases: ['lord mengchang', 'mengchangjun', 'mengchang', 'tian wen', 'duke of xue'] },
    pang_juan: { title: 'Pang Juan', aliases: ['pang juan'] },
    gongshu_cuo: { title: 'Gongshu Cuo', aliases: ['gongshu cuo', 'gongsun cuo'] },
    wei_shen: { title: 'Crown Prince Shen of Wei', aliases: ['wei shen', 'prince shen', 'taizi shen'] },
    gongzi_ang: { title: 'Prince Ang of Wei', aliases: ['gongzi ang', 'wei ang', 'prince ang'] },
    qin_xiangong: { title: 'Duke Xian of Qin', aliases: ['duke xian of qin', 'qin xiangong', 'ying shixi'] },
    gan_long: { title: 'Gan Long', aliases: ['gan long'] },
    gongzi_qian: { title: 'Prince Qian of Qin', aliases: ['gongzi qian', 'ying qian', 'prince qian'] },
    zhao_liang: { title: 'Zhao Liang', aliases: ['zhao liang'] },
    gongsun_yan: { title: 'Gongsun Yan (Xishou)', aliases: ['gongsun yan', 'xishou'] },
    han_zhaohou: { title: 'Marquis Zhao of Han', aliases: ['marquis zhao of han', 'han zhaohou', 'han wu'] },
    shen_buhai: { title: 'Shen Buhai', aliases: ['shen buhai', 'shenzi'] },
    han_xuanhuiwang: { title: 'King Xuanhui of Han', aliases: ['king xuanhui of han', 'han xuanhuiwang', 'han kang'] },
    su_qin: { title: 'Su Qin', aliases: ['su qin', 'su jun'] },
    meng_ke: { title: 'Mencius (Meng Ke)', aliases: ['mencius', 'mengzi', 'meng ke'] },
    yan_wengong: { title: 'Duke Wen of Yan', aliases: ['duke wen of yan', 'yan wengong'] },
    yan_yiwang: { title: 'King Yi of Yan', aliases: ['king yi of yan', 'yan yiwang'] },
    zhao_suhou: { title: 'Marquis Su of Zhao', aliases: ['marquis su of zhao', 'zhao suhou', 'zhao yu'] },
    zhao_wulingwang: { title: 'King Wuling of Zhao', aliases: ['king wuling of zhao', 'zhao wulingwang', 'zhao yong'] },
    fei_yi: { title: 'Fei Yi', aliases: ['fei yi'] },
    chu_weiwang: { title: 'King Wei of Chu', aliases: ['king wei of chu', 'chu weiwang', 'xiong shang'] },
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
    if (!/^[+-]?\d{2,4}$/.test(body)) return null;
    let num = Number(body);
    if (!Number.isSafeInteger(num) || num === 0) return null;
    if (isBce && num > 0) num = -num;
    return num;
  }

  function formatYearZh(year) {
    if (!Number.isInteger(year) || year === 0) return '';
    return year < 0 ? `前${-year}` : `${year}`;
  }

  function formatYearEn(year) {
    if (!Number.isInteger(year) || year === 0) return '';
    return year < 0 ? `${-year} BCE` : `${year} CE`;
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

  function humanizePersonId(id) {
    return String(id || '')
      .split('_')
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  function personTitleEn(person) {
    if (!person) return '';
    const ov = EN_PERSON_OVERRIDES[person.id];
    if (ov && ov.title) return ov.title;
    const roman = humanizePersonId(person.id);
    return roman ? `${roman} (${person.canonicalName || person.id})` : person.canonicalName || '';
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

    const enForms = [];
    const ov = EN_PERSON_OVERRIDES[person.id];
    if (ov && Array.isArray(ov.aliases)) {
      for (let i = 0; i < ov.aliases.length; i++) enForms.push(ov.aliases[i].toLowerCase());
    }
    if (person.id) {
      const idSpaced = String(person.id).replace(/_/g, ' ').toLowerCase();
      if (!enForms.includes(idSpaced)) enForms.push(idSpaced);
    }

    return {
      canonical,
      canonicalNorm: applyFallbackT2S(canonical).toLowerCase(),
      surnameNorm: applyFallbackT2S(String(person.surname || '').replace(/[（(][^）)]*[）)]/g, '').trim()).toLowerCase(),
      aliasForms,
      enForms,
    };
  }

  function searchPersons(normQ, qFold, isAscii, persons, isEn) {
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

      if (!score && isAscii && qFold.length >= 3) {
        const exactEn = forms.enForms.find((e) => e === normQ || foldLatin(e) === qFold);
        if (exactEn) {
          score = 150;
          matchedSurface = forms.canonical;
        } else if (forms.enForms.some((e) => e.startsWith(normQ) || foldLatin(e).startsWith(qFold))) {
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
      const subEnParts = [];
      if (matchedViaAlias && matchedSurface !== forms.canonical) {
        subEnParts.push(`aka ${matchedSurface}`);
      }
      if (person.activeSpan) subEnParts.push(person.activeSpan);
      else if (factionLbl) subEnParts.push(factionLbl);
      const subEn = subEnParts.join(' · ') || 'Tongjian Person Wiki';

      hits.push({
        tongjianKind: 'tj_person',
        kind: 'person',
        bucket: 'person_era',
        dynasty: isEn ? { badge: 'Tongjian', title: 'Tongjian' } : { badge: '通鉴', title: '通鉴' },
        titleZh: forms.canonical,
        titleEn: personTitleEn(person),
        subZh,
        subEn,
        score,
        personId: person.id,
        canonicalName: forms.canonical,
        matchedSurface,
      });
    }

    return hits;
  }

  function mergeBeatsWithFallback(liveBeats) {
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
    for (let i = 0; i < BUILTIN_BEAT_FALLBACK.length; i++) {
      const fb = BUILTIN_BEAT_FALLBACK[i];
      if (!byId.has(fb.id)) {
        out.push(fb);
      }
    }
    return out;
  }

  function searchBeats(normQ, qFold, isAscii, queryYear, liveBeats, isEn) {
    const beats = mergeBeatsWithFallback(liveBeats);
    const fbById = new Map(BUILTIN_BEAT_FALLBACK.map((b) => [b.id, b]));
    const hits = [];

    for (let i = 0; i < beats.length; i++) {
      const beat = beats[i];
      if (!beat || !beat.id || !beat.title) continue;
      const fb = fbById.get(beat.id) || null;
      const vol = Number.isInteger(beat.volume) ? beat.volume : (fb && fb.volume) || 1;
      const volCn = VOL_NUM_ZH[vol] || String(vol);
      const yrZh = formatYearZh(beat.year);
      const yrEn = formatYearEn(beat.year);
      const titleNorm = applyFallbackT2S(beat.title).toLowerCase();
      const titleLead = titleNorm.split(/[：:]/)[0];
      const eraNorm = applyFallbackT2S(beat.eraLabel || '').toLowerCase();

      let score = 0;
      let matchContext = '';

      if (queryYear !== null && beat.year === queryYear) {
        score = 140;
      }

      if (!isAscii) {
        if (titleNorm === normQ || (titleLead && titleLead === normQ)) {
          score = Math.max(score, 154);
        } else if (normQ.length >= 2 && titleNorm.startsWith(normQ)) {
          score = Math.max(score, 144);
        } else if (normQ.length >= 2 && titleNorm.includes(normQ)) {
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
      } else if (qFold.length >= 3 && fb) {
        const enTitle = (fb.enTitle || '').toLowerCase();
        const enAliases = Array.isArray(fb.enAliases) ? fb.enAliases : [];
        if (enAliases.some((a) => a === normQ || foldLatin(a) === qFold) || foldLatin(enTitle) === qFold) {
          score = Math.max(score, 150);
        } else if (
          enTitle.includes(normQ) ||
          foldLatin(enTitle).includes(qFold) ||
          enAliases.some((a) => a.includes(normQ) || foldLatin(a).includes(qFold))
        ) {
          score = Math.max(score, 130);
        }
      }

      if (score <= 0) continue;

      const baseMeta = [yrZh ? `${yrZh}年` : '', beat.eraLabel || `卷${volCn}`].filter(Boolean).join(' · ');
      const subZh = matchContext ? `${yrZh ? `${yrZh}年 · ` : ''}${matchContext}` : baseMeta;
      const titleEn = (fb && fb.enTitle) ? `${fb.enTitle} (${beat.title})` : beat.title;
      const subEn = `${yrEn ? `${yrEn} · ` : ''}Vol.${vol} Zizhi Tongjian`;

      hits.push({
        tongjianKind: 'tj_beat',
        kind: 'event',
        bucket: 'event',
        dynasty: isEn
          ? { badge: `Vol.${vol} · ${yrEn || ''}`.trim(), title: `Vol.${vol}` }
          : { badge: `卷${volCn}·${yrZh}`, title: `卷${volCn}` },
        titleZh: beat.title,
        titleEn,
        subZh,
        subEn,
        score,
        beatId: beat.id,
        year: beat.year,
        volumeNumber: vol,
      });
    }

    return hits;
  }

  function searchFactions(normQ, qFold, isAscii, factions, isEn) {
    if (!Array.isArray(factions) || !factions.length) return [];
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

      if (!isAscii) {
        if (titleNorm === normQ || bareNorm === normQ) {
          score = normQ.length === 1 ? 106 : 144;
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
      } else if (qFold.length >= 2 && meta && Array.isArray(meta.enAliases)) {
        if (meta.enAliases.some((a) => a === normQ || foldLatin(a) === qFold)) {
          score = normQ === 'three jin' ? 124 : 138;
        } else if (qFold.length >= 3 && meta.enAliases.some((a) => a.startsWith(normQ) || foldLatin(a).startsWith(qFold))) {
          score = 110;
        }
      }

      if (score <= 0) continue;

      const chronCount = jsbmList.length;
      const defaultSubZh = chronCount ? `通鉴纪事本末（${chronCount} 篇）与君主世系` : '战国政权本末与君主世系';
      const subZh = matchDetail || defaultSubZh;
      const titleEn = (meta && meta.enTitle) ? `${meta.enTitle} (${displayTitle})` : displayTitle;
      const subEn = chronCount
        ? `${chronCount} Jishibenmo chronicles & monarch lineage`
        : 'Faction chronicles & monarch lineage';

      hits.push({
        tongjianKind: 'tj_faction',
        kind: 'polity',
        bucket: 'regime',
        dynasty: isEn ? { badge: 'Tongjian', title: 'Tongjian' } : { badge: '通鉴', title: '通鉴' },
        titleZh: displayTitle,
        titleEn,
        subZh,
        subEn,
        score,
        factionId: fid,
      });
    }

    return hits;
  }

  /**
   * Pure search across Tongjian persons, volume beats (+ fallback directory), and Warring States factions.
   * Returns TongjianSearchEntry[] sorted deterministically by score descending.
   */
  function searchTongjianCatalog(rawQuery, catalog = {}, options = {}) {
    if (options && options.excludedPeople) return [];
    const normQ = normalizeQuery(rawQuery, options && options.toHans);
    if (!normQ) return [];

    const isAscii = /[a-z]/i.test(normQ) && !/[\u3400-\u9fff]/.test(normQ);
    const qFold = isAscii ? foldLatin(normQ) : '';
    const isEn = Boolean(options && options.locale === 'en');
    const queryYear = parseYearQuery(normQ);

    const persons = Array.isArray(catalog && catalog.persons) ? catalog.persons : [];
    const beats = Array.isArray(catalog && catalog.beats) ? catalog.beats : [];
    const factions = Array.isArray(catalog && catalog.factions) ? catalog.factions : [];

    const personHits = searchPersons(normQ, qFold, isAscii, persons, isEn);
    const beatHits = searchBeats(normQ, qFold, isAscii, queryYear, beats, isEn);
    const factionHits = searchFactions(normQ, qFold, isAscii, factions, isEn);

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

  const state = {
    mounted: false,
    hooked: false,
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
    if (reader && Array.isArray(reader.VOLUMES_CATALOG)) {
      const hit = reader.VOLUMES_CATALOG.find((v) => v && v.volume === volumeNumber);
      if (hit && hit.url) return hit.url;
    }
    if (volumeNumber === 2) return 'data/tongjian/vol_002.json';
    if (volumeNumber === 3) return 'data/tongjian/vol_003_demo.json';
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
        const volUrl = resolveVolumeUrl(item.volumeNumber, reader);
        if (volUrl && typeof reader.loadVolumeByUrl === 'function') {
          reader.loadVolumeByUrl(volUrl, { syncMap: true }).then((ok) => {
            if (!ok || typeof reader.getBeats !== 'function') return;
            const loaded = reader.getBeats();
            const idx = Array.isArray(loaded) ? loaded.findIndex((b) => b && b.id === item.beatId) : -1;
            if (idx >= 0 && typeof reader.selectBeat === 'function') {
              reader.selectBeat(idx);
            }
          });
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
        const upstream = origQuery.call(this, rawQuery, excludedPeople);
        if (excludedPeople) return upstream;
        const toHansFn = typeof this._toHans === 'function' ? this._toHans.bind(this) : null;
        const tjHits = searchTongjianCatalog(rawQuery, catalogFn(), {
          locale: this && this.locale,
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
        if (this && this.locale === 'en') {
          return ['Wei Si', 'Three Jin', "Chang'an", 'Zhenguan'];
        }
        const base = ['三家分晋', '魏文侯', '子夏', '长安'];
        return typeof this._zh === 'function' ? base.map((s) => this._zh(s)) : base;
      };
      wrappedSamples.__tjSearchWrapped = true;
      target._getSearchSampleQueries = wrappedSamples;
      hooked = true;
    }

    if (hooked) state.hooked = true;
    return hooked;
  }

  function mount() {
    if (state.mounted || typeof window === 'undefined') return false;
    if (window.__ATLAS_GUARD_BLOCKED) return false;
    state.mounted = true;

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
    BUILTIN_BEAT_FALLBACK,
    FACTION_SEARCH_META,
    EN_PERSON_OVERRIDES,
    escapeHtml,
    normalizeQuery,
    parseYearQuery,
    extractSnippet,
    searchTongjianCatalog,
    mergeSearchResults,
    hookAtlasSearch,
    mount,
    getState: () => ({
      mounted: state.mounted,
      hooked: state.hooked,
    }),
  };
});
