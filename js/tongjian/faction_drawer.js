/**
 * Tongjian Atlas Studio — V2 Faction Wiki Drawer (Jishibenmo + Reused Monarch Genealogy) (PR-05)
 *
 * Strictly isolated zero-dependency UMD module:
 *   - Listens to polity polygon clicks on #atlas-svg (#grp-polities, #tongjian-base-territory,
 *     #grp-polity-labels) and #map-key legend swatches without breaking map pan/zoom or PR-04 coord picker.
 *   - Mounts a top mode-switch tab bar ("正文伴读" | "势力详情") inside #tj-reader-panel.
 *   - Preserves #tj-reader-scroll.scrollTop with zero drift across single or consecutive faction inspections.
 *   - Sub-tab 1 ("通鉴纪事本末"): era-ranked thematic chronicles from data/tongjian/factions_zhanguo.json
 *     with one-click jumps back to corresponding TongjianBeat (auto-loading Vol 1 / Vol 2 when needed).
 *   - Sub-tab 2 ("君主世系谱"): directly reuses js/atlas_genealogy.js (_resolvePolity, _getPolityMonarchs,
 *     _polityRulers, _polityStages, _polityEvents) and highlights the monarch reigning in currentYear.
 *
 * Browser: window.TongjianFactionDrawer | Node: CommonJS exports for unit testing.
 */
(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    root.TongjianFactionDrawer = exported;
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

  const DEFAULT_FACTIONS_URL = 'data/tongjian/factions_zhanguo.json';

  const DEFAULT_FACTION_TINTS = {
    qin: '#3d3934',
    chu: '#2d6b3f',
    zhao: '#b54434',
    wei: '#7a4988',
    han: '#d46b27',
    qi: '#2b7270',
    yan: '#365880',
    zhou: '#2585a3',
    shu: '#8c6239',
    ba: '#52788a',
    zheng: '#1c7eb2',
    lu: '#c4516c',
    song: '#8a5a36',
    yue: '#4e6da6',
    zhongshan: '#4f8f44',
    yiqu: '#c4942b',
    wei_minor: '#5f7d8c',
    chu_zhangchu: '#2d6b3f',
    chu_xichu: '#2d6b3f',
    han_empire: '#b5452f',
    xiongnu: '#6e5238',
    nanyue: '#7d5a38',
    minyue: '#3a7a6d',
    sanqin: '#c8923a',
    dai: '#8a5a8c',
    xin: '#9b5b34',
    gengshi: '#a63a50',
    chimei: '#d46b27',
    donghan: '#a4432c',
    chengjia: '#b89830',
    weixiao: '#6b7d47',
    xianbei: '#7c6345',
    huangjin: '#c49a2a',
    dongzhuo: '#a63a50',
    caowei: '#4a6fa5',
    yuanshao: '#b58938',
    yuanshu: '#c06c84',
    liubiao: '#765898',
    sunwu: '#3f8f6a',
    shuhan: '#7c8f3f',
    gongsun_zan: '#2f7d8c',
    gongsun_liaodong: '#7a528a',
    liuzhang: '#9c5d42',
    zhanglu: '#a63a50',
    lvbu: '#8a5a44',
    mateng_hansui: '#6b7d47',
    shixie: '#4d7c99',
    wuhuan: '#7d6b52',
    nanzhong: '#5b7a5e',
    gaogouli: '#5b6e82',
    xijin: '#a0683f',
    murong_xianbei: '#6d7d5e',
    hanzhao: '#9a3b3b',
    chenghan: '#4d7a64',
    qianliang: '#8a6f42',
    daiguo: '#5e7180',
    duan_xianbei: '#736858',
    qiuchi: '#806a52',
    dongjin: '#4c7491',
    houzhao: '#8c4743',
    tuyuhun: '#6a7d8a',
    yuwen_xianbei: '#7a705a',
  };

  const FACTION_TINTS = Object.freeze(
    Object.assign(
      {},
      DEFAULT_FACTION_TINTS,
      CATALOG_DATA && CATALOG_DATA.FACTION_TINTS && typeof CATALOG_DATA.FACTION_TINTS === 'object'
        ? CATALOG_DATA.FACTION_TINTS
        : null
    )
  );

  const KNOWN_GENEALOGY_KEYS = Object.freeze({
    qin: 'qin_state',
    chu: 'chu_state',
    zhao: 'zhao_state',
    wei: 'wei_state',
    han: 'han_state',
    qi: 'qi_state',
    yan: 'yan_state',
    zhou: 'dongzhou',
    shu: 'shu_state',
    ba: 'ba_state',
    zheng: 'zheng_state',
    lu: 'lu_state',
    song: 'song_state',
    yue: 'yue_state',
    zhongshan: 'zhongshan',
    yiqu: 'yiqu',
    chu_zhangchu: 'zhangchu',
    chu_xichu: 'xichu',
    han_empire: 'xihan',
    sanqin: 'sanqin',
    dai: 'dai',
    xiongnu: 'xiongnu',
    nanyue: 'nanyue',
    minyue: 'minyue',
    xin: 'xin_wangmang',
    gengshi: 'gengshi',
    donghan: 'donghan',
    chengjia: 'chengjia',
    caowei: 'caowei',
    shuhan: 'shuhan',
    sunwu: 'sunwu',
    yuanshao: 'yuanshao',
    liubiao: 'liubiao',
    liuzhang: 'liuzhang',
    zhanglu: 'zhanglu',
    gongsun_liaodong: 'gongsun_liaodong',
    xijin: 'xijin',
    hanzhao: 'hanzhao',
    chenghan: 'chenghan',
    qianliang: 'qianliang',
    daiguo: 'daiguo',
    dongjin: 'dongjin',
    houzhao: 'houzhao',
    tuyuhun: 'tuyuhun',
    murong_xianbei: 'qianyan',
  });

  const CANONICAL_MAP_TITLES = Object.freeze({
    qin: '秦',
    chu: '楚',
    zhao: '赵',
    wei: '魏',
    han: '韩',
    qi: '齐',
    yan: '燕',
    zhou: '周',
    shu: '蜀',
    ba: '巴',
    zheng: '郑',
    lu: '鲁',
    song: '宋',
    yue: '越',
    zhongshan: '中山',
    yiqu: '义渠',
    wei_minor: '卫',
    chu_zhangchu: '楚（张楚 · 怀王）',
    chu_xichu: '西楚',
    han_empire: '汉',
    xiongnu: '匈奴',
    nanyue: '南越',
    minyue: '闽越',
    sanqin: '三秦',
    dai: '代',
    xin: '新朝',
    gengshi: '更始',
    chimei: '赤眉军',
    donghan: '东汉',
    chengjia: '成家',
    weixiao: '隗嚣',
    xianbei: '鲜卑',
    huangjin: '黄巾军',
    dongzhuo: '董卓',
    caowei: '曹操',
    yuanshao: '袁绍',
    yuanshu: '袁术',
    liubiao: '刘表',
    sunwu: '孙策',
    shuhan: '刘备',
    gongsun_zan: '公孙瓒',
    gongsun_liaodong: '公孙氏（辽东）',
    liuzhang: '刘璋',
    zhanglu: '张鲁',
    lvbu: '吕布',
    mateng_hansui: '马腾、韩遂',
    shixie: '士燮',
    wuhuan: '乌桓',
    nanzhong: '南中',
    gaogouli: '高句丽',
    xijin: '晋',
    murong_xianbei: '慕容鲜卑',
    hanzhao: '汉赵',
    chenghan: '成汉',
    qianliang: '前凉',
    daiguo: '代',
    duan_xianbei: '段部鲜卑',
    qiuchi: '仇池',
    dongjin: '东晋',
    houzhao: '后赵',
    tuyuhun: '吐谷浑',
    yuwen_xianbei: '宇文鲜卑',
  });

  const FACTION_ALIAS_TABLE = Object.freeze({
    '楚（张楚 · 怀王）': 'chu_zhangchu',
    '楚(张楚 · 怀王)': 'chu_zhangchu',
    张楚: 'chu_zhangchu',
    chu_zhangchu: 'chu_zhangchu',
    zhangchu: 'chu_zhangchu',
    '楚（怀王 · 项羽）': 'chu_xichu',
    '楚(怀王 · 项羽)': 'chu_xichu',
    '西楚 / 楚怀王政权': 'chu_xichu',
    诸侯: 'chu_xichu',
    西楚: 'chu_xichu',
    西楚霸王: 'chu_xichu',
    chu_xichu: 'chu_xichu',
    xichu: 'chu_xichu',
    汉: 'han_empire',
    汉国: 'han_empire',
    西汉: 'han_empire',
    汉朝: 'han_empire',
    han_empire: 'han_empire',
    匈奴: 'xiongnu',
    南匈奴: 'xiongnu',
    北匈奴: 'xiongnu',
    冒顿: 'xiongnu',
    单于: 'xiongnu',
    匈奴帝国: 'xiongnu',
    xiongnu: 'xiongnu',
    南越: 'nanyue',
    南粤: 'nanyue',
    南越国: 'nanyue',
    nanyue: 'nanyue',
    闽越: 'minyue',
    闽越国: 'minyue',
    东越: 'minyue',
    东瓯: 'minyue',
    东海: 'minyue',
    '闽越 / 东瓯': 'minyue',
    minyue: 'minyue',
    三秦: 'sanqin',
    sanqin: 'sanqin',
    '赵、代': 'dai',
    '常山、代': 'dai',
    代: 'dai',
    代国: 'dai',
    dai: 'dai',
    新: 'xin',
    新朝: 'xin',
    新莽: 'xin',
    王莽: 'xin',
    xin: 'xin',
    xin_wangmang: 'xin',
    更始: 'gengshi',
    更始政权: 'gengshi',
    绿林: 'gengshi',
    绿林军: 'gengshi',
    gengshi: 'gengshi',
    赤眉: 'chimei',
    赤眉军: 'chimei',
    chimei: 'chimei',
    东汉: 'donghan',
    后汉: 'donghan',
    刘秀: 'donghan',
    窦融: 'donghan',
    '西域都护（伊吾、南道）': 'donghan',
    '西域都护(伊吾、南道)': 'donghan',
    西域长史府: 'donghan',
    donghan: 'donghan',
    成家: 'chengjia',
    公孙述: 'chengjia',
    '公孙述（蜀）': 'chengjia',
    '公孙述(蜀)': 'chengjia',
    chengjia: 'chengjia',
    隗嚣: 'weixiao',
    西州: 'weixiao',
    weixiao: 'weixiao',
    鲜卑: 'xianbei',
    '鲜卑（檀石槐）': 'xianbei',
    '鲜卑(檀石槐)': 'xianbei',
    檀石槐: 'xianbei',
    秃发鲜卑: 'xianbei',
    拓跋鲜卑: 'xianbei',
    xianbei: 'xianbei',
    黄巾: 'huangjin',
    黄巾军: 'huangjin',
    '黄巾军（太平道）': 'huangjin',
    '黄巾军(太平道)': 'huangjin',
    太平道: 'huangjin',
    huangjin: 'huangjin',
    董卓: 'dongzhuo',
    '董卓（凉州军阀）': 'dongzhuo',
    dongzhuo: 'dongzhuo',
    曹操: 'caowei',
    曹魏: 'caowei',
    '曹操（兖豫·许昌政权）': 'caowei',
    '曹魏（曹操·曹丕·曹叡）': 'caowei',
    caowei: 'caowei',
    袁绍: 'yuanshao',
    '河北袁氏（袁绍）': 'yuanshao',
    yuanshao: 'yuanshao',
    袁术: 'yuanshu',
    仲家: 'yuanshu',
    '淮南袁术（仲家）': 'yuanshu',
    yuanshu: 'yuanshu',
    刘表: 'liubiao',
    荆州刘表: 'liubiao',
    liubiao: 'liubiao',
    孙策: 'sunwu',
    孙权: 'sunwu',
    孙吴: 'sunwu',
    东吴: 'sunwu',
    吴: 'sunwu',
    吴国: 'sunwu',
    '刘繇 · 孙氏': 'sunwu',
    '江东孙氏（孙策·孙权）': 'sunwu',
    '东吴（孙策·孙权）': 'sunwu',
    sunwu: 'sunwu',
    刘备: 'shuhan',
    蜀汉: 'shuhan',
    '陶谦 · 刘备': 'shuhan',
    '刘备（徐州·客荆）': 'shuhan',
    '蜀汉（刘备·刘禅）': 'shuhan',
    shuhan: 'shuhan',
    公孙瓒: 'gongsun_zan',
    幽州公孙瓒: 'gongsun_zan',
    gongsun_zan: 'gongsun_zan',
    公孙度: 'gongsun_liaodong',
    公孙康: 'gongsun_liaodong',
    公孙渊: 'gongsun_liaodong',
    '公孙渊（燕）': 'gongsun_liaodong',
    '燕（公孙渊）': 'gongsun_liaodong',
    '公孙氏（辽东）': 'gongsun_liaodong',
    '公孙氏(辽东)': 'gongsun_liaodong',
    辽东公孙氏: 'gongsun_liaodong',
    gongsun_liaodong: 'gongsun_liaodong',
    刘焉: 'liuzhang',
    刘璋: 'liuzhang',
    '益州刘氏（刘焉·刘璋）': 'liuzhang',
    liuzhang: 'liuzhang',
    张鲁: 'zhanglu',
    五斗米道: 'zhanglu',
    '汉中张鲁（五斗米道）': 'zhanglu',
    zhanglu: 'zhanglu',
    吕布: 'lvbu',
    徐州吕布: 'lvbu',
    lvbu: 'lvbu',
    '马腾、韩遂': 'mateng_hansui',
    '马腾·韩遂': 'mateng_hansui',
    '马腾·韩遂（凉州）': 'mateng_hansui',
    马腾: 'mateng_hansui',
    韩遂: 'mateng_hansui',
    马超: 'mateng_hansui',
    mateng_hansui: 'mateng_hansui',
    士燮: 'shixie',
    '士燮（交州）': 'shixie',
    交州士氏: 'shixie',
    shixie: 'shixie',
    乌桓: 'wuhuan',
    '乌桓（蹋顿）': 'wuhuan',
    辽西乌桓: 'wuhuan',
    蹋顿: 'wuhuan',
    wuhuan: 'wuhuan',
    南中: 'nanzhong',
    南中豪帅: 'nanzhong',
    '南中豪帅（雍闿·孟获）': 'nanzhong',
    孟获: 'nanzhong',
    雍闿: 'nanzhong',
    nanzhong: 'nanzhong',
    高句丽: 'gaogouli',
    高句骊: 'gaogouli',
    gaogouli: 'gaogouli',
    西晋: 'xijin',
    晋朝: 'xijin',
    司马晋: 'xijin',
    xijin: 'xijin',
    xijin_rise: 'xijin',
    慕容鲜卑: 'murong_xianbei',
    慕容氏: 'murong_xianbei',
    慕容廆: 'murong_xianbei',
    murong_xianbei: 'murong_xianbei',
    汉赵: 'hanzhao',
    前赵: 'hanzhao',
    '汉（前赵）': 'hanzhao',
    '汉赵（前赵）': 'hanzhao',
    hanzhao: 'hanzhao',
    成汉: 'chenghan',
    大成: 'chenghan',
    成蜀: 'chenghan',
    chenghan: 'chenghan',
    前凉: 'qianliang',
    张凉: 'qianliang',
    qianliang: 'qianliang',
    '代国（拓跋鲜卑）': 'daiguo',
    拓跋代: 'daiguo',
    拓跋氏: 'daiguo',
    daiguo: 'daiguo',
    段部鲜卑: 'duan_xianbei',
    段氏鲜卑: 'duan_xianbei',
    段务勿尘: 'duan_xianbei',
    段匹磾: 'duan_xianbei',
    duan_xianbei: 'duan_xianbei',
    仇池: 'qiuchi',
    仇池氐: 'qiuchi',
    杨茂搜: 'qiuchi',
    qiuchi: 'qiuchi',
    东晋: 'dongjin',
    江左: 'dongjin',
    dongjin: 'dongjin',
    后赵: 'houzhao',
    石赵: 'houzhao',
    houzhao: 'houzhao',
    吐谷浑: 'tuyuhun',
    tuyuhun: 'tuyuhun',
    宇文鲜卑: 'yuwen_xianbei',
    宇文部: 'yuwen_xianbei',
    宇文氏: 'yuwen_xianbei',
    yuwen_xianbei: 'yuwen_xianbei',
    前燕: 'murong_xianbei',
    '慕容鲜卑（前燕）': 'murong_xianbei',
    qianyan: 'murong_xianbei',
    三齐: 'qi',
    qin: 'qin',
    qin_state: 'qin',
    秦: 'qin',
    秦国: 'qin',
    嬴秦: 'qin',
    chu: 'chu',
    chu_state: 'chu',
    楚: 'chu',
    楚国: 'chu',
    荆楚: 'chu',
    zhao: 'zhao',
    zhao_state: 'zhao',
    赵: 'zhao',
    赵国: 'zhao',
    wei: 'wei',
    wei_state: 'wei',
    魏: 'wei',
    魏国: 'wei',
    梁: 'wei',
    梁国: 'wei',
    han: 'han',
    han_state: 'han',
    韩: 'han',
    韩国: 'han',
    qi: 'qi',
    qi_state: 'qi',
    齐: 'qi',
    齐国: 'qi',
    田齐: 'qi',
    姜齐: 'qi',
    '齐国（田齐）': 'qi',
    yan: 'yan',
    yan_state: 'yan',
    燕: 'yan',
    燕国: 'yan',
    zhou: 'zhou',
    dongzhou: 'zhou',
    周: 'zhou',
    东周: 'zhou',
    周王室: 'zhou',
    '东周（周王室）': 'zhou',
    西周公: 'zhou',
    东周公: 'zhou',
    shu: 'shu',
    shu_state: 'shu',
    蜀: 'shu',
    蜀国: 'shu',
    古蜀: 'shu',
    古蜀国: 'shu',
    开明蜀: 'shu',
    ba: 'ba',
    ba_state: 'ba',
    巴: 'ba',
    巴国: 'ba',
    巴子国: 'ba',
    zheng: 'zheng',
    zheng_state: 'zheng',
    郑: 'zheng',
    郑国: 'zheng',
    lu: 'lu',
    lu_state: 'lu',
    鲁: 'lu',
    鲁国: 'lu',
    song: 'song',
    song_state: 'song',
    宋: 'song',
    宋国: 'song',
    yue: 'yue',
    yue_state: 'yue',
    越: 'yue',
    越国: 'yue',
    于越: 'yue',
    zhongshan: 'zhongshan',
    中山: 'zhongshan',
    中山国: 'zhongshan',
    鲜虞: 'zhongshan',
    yiqu: 'yiqu',
    义渠: 'yiqu',
    义渠戎: 'yiqu',
    wei_minor: 'wei_minor',
    卫: 'wei_minor',
    卫国: 'wei_minor',
  });

  // Curated reign dates enriching upstream lore_detail.js POLITY_SUMMARIES.rulersZh
  // (upstream REGIONAL_ERA_TRACKS begins at 221 CE, so Warring States polities only store arrow chains)
  const ZHANGUO_REIGN_TABLE = Object.freeze({
    qin_state: {
      prefix: '秦',
      rulers: [
        { key: '简公', name: '秦简公', from: -414, to: -400, note: '初租禾、令吏初带剑，抵御魏西河攻势' },
        { key: '惠公', name: '秦惠公', from: -399, to: -387, note: '与魏争阴晋，连年抗衡三晋' },
        { key: '献公', name: '秦献公', from: -384, to: -362, note: '徙都栎阳、废人殉、初为户籍相伍' },
        { key: '孝公', name: '秦孝公', from: -361, to: -338, note: '任商鞅两次变法，徙都咸阳，破魏收河西' },
        { key: '惠文王', name: '秦惠文王', from: -337, to: -311, note: '前325年称王；任张仪连横、司马错灭巴蜀、丹阳破楚取汉中' },
        { key: '武王', name: '秦武王', from: -310, to: -307, note: '置左右丞相，拔韩宜阳通三川，举鼎绝膑而薨' },
        { key: '昭襄王', name: '秦昭襄王', from: -306, to: -251, note: '在位五十六年，用范雎白起破楚拔郢、长平大胜、九鼎入秦' },
        { key: '孝文王', name: '秦孝文王', from: -250, to: -250, note: '正式即位三日而薨，传位子楚' },
        { key: '庄襄王', name: '秦庄襄王', from: -249, to: -247, note: '任吕不韦为相，灭东周公、置三川与太原郡' },
        { key: '秦王政', name: '秦王政（未统一前）', from: -246, to: -222, note: '前238年亲政平嫪毐、罢吕不韦，前230—前222年次第灭韩赵魏楚燕' },
        { key: '始皇帝', name: '秦始皇帝（嬴政）', from: -221, to: -210, note: '前221年灭齐一统海内，称始皇帝、废分封置郡县、北击匈奴南定百越' },
        { key: '秦二世', name: '秦二世（胡亥）', from: -209, to: -207, note: '沙丘矫诏嗣立，任赵高行严刑峻法，陈胜吴广起义及巨鹿之败后被弑于望夷宫' },
        { key: '子婴', name: '秦王子婴', from: -207, to: -207, note: '诛杀赵高，在位四十六日，降刘邦于轵道旁，秦亡' },
      ],
    },
    chu_state: {
      prefix: '楚',
      rulers: [
        { key: '声王', name: '楚声王', from: -407, to: -402, note: '战国初楚君，在位六年遇盗而薨' },
        { key: '悼王', name: '楚悼王', from: -401, to: -381, note: '任吴起变法图强，南平百越、北却三晋' },
        { key: '肃王', name: '楚肃王', from: -380, to: -370, note: '诛杀射伤悼王尸的贵戚七十余家' },
        { key: '宣王', name: '楚宣王', from: -369, to: -340, note: '楚势再振，东并邾、西拒秦师' },
        { key: '威王', name: '楚威王', from: -339, to: -329, note: '徐州大败齐师，遣庄𫏋略定巴黔中至滇池' },
        { key: '怀王', name: '楚怀王', from: -328, to: -299, note: '初任屈原、长合从；丹阳汉中大败于秦，前299年入武关被留' },
        { key: '顷襄王', name: '楚顷襄王', from: -298, to: -263, note: '前278年白起拔郢，被迫东迁于陈' },
        { key: '考烈王', name: '楚考烈王', from: -262, to: -238, note: '任春申君黄歇，灭鲁并前241年再迁寿春' },
        { key: '幽王', name: '楚幽王', from: -237, to: -228, note: '李园专政，国势日蹙' },
        { key: '负刍', name: '楚王负刍', from: -227, to: -223, note: '前224年秦将王翦破寿春被俘，楚亡' },
      ],
    },
    zhao_state: {
      prefix: '赵',
      rulers: [
        { key: '烈侯', name: '赵烈侯', from: -408, to: -400, note: '前403年受周威烈王命正式列为诸侯' },
        { key: '武公', name: '赵武公', from: -399, to: -387, note: '烈侯弟，承三晋初立之局' },
        { key: '敬侯', name: '赵敬侯', from: -386, to: -375, note: '前386年定都邯郸，奠定赵国雄都根基' },
        { key: '成侯', name: '赵成侯', from: -374, to: -350, note: '筑赵南长城，与魏齐角逐中原' },
        { key: '肃侯', name: '赵肃侯', from: -349, to: -326, note: '前332年伐卫取都鄙七十三，筑漳河堤、扩土中原' },
        { key: '武灵王', name: '赵武灵王', from: -325, to: -299, note: '推行胡服骑射，破林胡楼烦，奠定灭中山之局' },
        { key: '惠文王', name: '赵惠文王', from: -298, to: -266, note: '前296年灭中山，任廉颇、蔺相如、赵奢，赵国极盛' },
        { key: '孝成王', name: '赵孝成王', from: -265, to: -245, note: '受韩上党引发前260年长平之战，精锐丧尽' },
        { key: '悼襄王', name: '赵悼襄王', from: -244, to: -236, note: '任李牧备匈奴，然猜忌廉颇、国力渐虚' },
        { key: '幽缪王', name: '赵幽缪王', from: -235, to: -228, note: '误中秦反间诛李牧，前228年邯郸陷落' },
        { key: '代王嘉', name: '代王嘉', from: -227, to: -222, note: '奔代自立抗秦六年，前222年亡' },
      ],
    },
    wei_state: {
      prefix: '魏',
      rulers: [
        { key: '文侯', name: '魏文侯', from: -445, to: -396, note: '前403年列为诸侯；用李悝变法、吴起守西河，首霸中原' },
        { key: '武侯', name: '魏武侯', from: -395, to: -370, note: '承文侯霸业，然猜忌吴起致其奔楚' },
        { key: '惠王', name: '魏惠王', from: -369, to: -319, note: '徙都大梁；桂陵马陵败于齐，前338年河西失守于秦' },
        { key: '襄王', name: '魏襄王', from: -318, to: -296, note: '合纵连横间力图自保，张仪曾相魏' },
        { key: '昭王', name: '魏昭王', from: -295, to: -277, note: '伊阙之战败于白起，联五国伐齐' },
        { key: '安釐王', name: '魏安釐王', from: -276, to: -243, note: '弟信陵君无忌窃符救赵、五国败秦于河外' },
        { key: '景湣王', name: '魏景湣王', from: -242, to: -228, note: '秦连年蚕食魏东郡、垣蒲阳' },
        { key: '魏王假', name: '魏王假', from: -227, to: -225, note: '前225年王贲引河沟灌大梁，魏亡' },
      ],
    },
    han_state: {
      prefix: '韩',
      rulers: [
        { key: '景侯', name: '韩景侯', from: -408, to: -400, note: '前403年受周王命正式列为诸侯，都阳翟' },
        { key: '烈侯', name: '韩烈侯', from: -399, to: -387, note: '初立韩宗室格局，与郑交兵' },
        { key: '文侯', name: '韩文侯', from: -386, to: -377, note: '攻郑取阳城、伐宋至彭城' },
        { key: '哀侯', name: '韩哀侯', from: -376, to: -374, note: '前375年攻灭郑国并迁都新郑' },
        { key: '昭侯', name: '韩昭侯', from: -362, to: -333, note: '任申不害以术治国，内修政教十五年' },
        { key: '宣惠王', name: '韩宣惠王', from: -332, to: -312, note: '前323年参与五国相王，直面秦军东出压力' },
        { key: '襄王', name: '韩襄王', from: -311, to: -296, note: '秦拔宜阳，韩转与齐魏合纵抗秦' },
        { key: '釐王', name: '韩釐王', from: -295, to: -273, note: '伊阙之战为白起所破，国势大削' },
        { key: '桓惠王', name: '韩桓惠王', from: -272, to: -239, note: '上党归赵引发长平之战；遣水工郑国入秦修渠' },
        { key: '韩王安', name: '韩王安', from: -238, to: -230, note: '前230年秦内史腾入新郑，六国中首亡' },
      ],
    },
    qi_state: {
      prefix: '齐',
      rulers: [
        { key: '田和', name: '齐太公田和', from: -386, to: -384, note: '前386年周安王命为齐侯，田氏代齐正式立国' },
        { key: '桓公午', name: '齐桓公午', from: -374, to: -357, note: '始创稷下学宫，招徕天下游士' },
        { key: '威王', name: '齐威王', from: -356, to: -320, note: '任邹忌改革、田忌孙膑桂陵马陵大破魏军' },
        { key: '宣王', name: '齐宣王', from: -319, to: -301, note: '稷下学宫极盛，前314年乘子之乱伐燕' },
        { key: '湣王', name: '齐湣王', from: -300, to: -284, note: '灭宋称东帝，旋遭乐毅合五国破临淄' },
        { key: '襄王', name: '齐襄王', from: -283, to: -265, note: '凭田单即墨火牛阵复国还临淄' },
        { key: '齐王建', name: '齐王建', from: -264, to: -221, note: '四十余年不修战备，前221年降秦，战国田齐亡' },
        { key: '田儋', name: '齐王田儋（秦末复齐）', from: -209, to: -208, note: '前209年田齐宗室田儋杀狄令复立齐国，次年救魏战死临济' },
        { key: '田荣', name: '田假 / 田巿 / 齐王田荣', from: -208, to: -205, note: '田荣逐田假立田巿，前206年并三齐自立为齐王，前205年败死平原' },
        { key: '田广', name: '齐王田广 / 田横', from: -205, to: -203, note: '田横立田荣子田广复齐；前203年冬潍水战败田广被俘，田横旋入海岛，复国田齐终结' },
        { key: '韩信', name: '齐王韩信（汉初异姓王）', from: -203, to: -202, note: '前203年春汉封韩信为齐王，前202年正月徙封楚王，齐地归入西汉直辖' },
      ],
    },
    yan_state: {
      prefix: '燕',
      rulers: [
        { key: '湣公', name: '燕湣公', from: -438, to: -415, note: '战国前夕燕国国君，简公之前代' },
        { key: '简公', name: '燕简公', from: -414, to: -373, note: '战国初北守幽燕' },
        { key: '桓公', name: '燕桓公', from: -372, to: -362, note: '徙都临易以备齐赵' },
        { key: '文公', name: '燕文公', from: -361, to: -333, note: '厚礼苏秦倡合纵，始与秦通婚' },
        { key: '易王', name: '燕易王', from: -332, to: -321, note: '前323年与韩魏赵中山相王' },
        { key: '燕王哙', name: '燕王哙', from: -320, to: -314, note: '前316年让国于子之引发内乱，齐军破燕' },
        { key: '昭王', name: '燕昭王', from: -311, to: -279, note: '筑台招贤，任乐毅破齐七十余城、秦开却东胡' },
        { key: '惠王', name: '燕惠王', from: -278, to: -272, note: '猜忌乐毅改用骑劫，田单复齐' },
        { key: '武成王', name: '燕武成王', from: -271, to: -258, note: '与赵交兵互有胜负' },
        { key: '孝王', name: '燕孝王', from: -257, to: -255, note: '在位三年，国势渐衰' },
        { key: '燕王喜', name: '燕王喜', from: -254, to: -222, note: '太子丹遣荆轲刺秦未遂，退保辽东，前222年战国燕亡' },
        { key: '韩广', name: '燕王韩广（秦末复燕）', from: -209, to: -206, note: '陈胜旧将徇燕自立复燕，前206年徙辽东为臧荼所杀' },
        { key: '臧荼', name: '燕王臧荼', from: -206, to: -202, note: '从项羽救赵受封燕王，旋并辽东归汉，前202年反叛被俘' },
        { key: '卢绾', name: '燕王卢绾', from: -202, to: -195, note: '汉高帝同里亲信受封燕王，前195年通胡陈豨事泄亡入匈奴' },
      ],
    },
    dongzhou: {
      prefix: '周',
      rulers: [
        { key: '威烈王', name: '周威烈王', from: -425, to: -402, note: '前403年命韩赵魏为诸侯，《资治通鉴》开篇于此' },
        { key: '安王', name: '周安王', from: -401, to: -376, note: '前386年命田和为齐侯，王室威权尽失' },
        { key: '烈王', name: '周烈王', from: -375, to: -369, note: '齐威王来朝，韩灭郑' },
        { key: '显王', name: '周显王', from: -368, to: -321, note: '东西周分治，致伯于秦孝公、惠文王' },
        { key: '慎靓王', name: '周慎靓王', from: -320, to: -315, note: '前316年秦灭巴蜀之际居洛邑王城' },
        { key: '周赧王', name: '周赧王', from: -314, to: -256, note: '债台高筑，前256年卒而九鼎入秦' },
        { key: '东周君', name: '东周君', from: -255, to: -249, note: '前249年秦庄襄王灭东周公，周祀遂绝' },
      ],
    },
    shu_state: {
      prefix: '蜀',
      rulers: [
        { key: '开明九世', name: '开明氏蜀王（战国中后期）', from: -403, to: -317, note: '都成都，一度北取汉中南郑与秦楚接壤' },
        { key: '芦子霸王', name: '末代蜀王（开明十二世）', from: -316, to: -316, note: '前316年与巴、苴相攻，秦司马错由石牛道灭蜀置郡' },
      ],
    },
    ba_state: {
      prefix: '巴',
      rulers: [
        { key: '巴王', name: '巴国诸王（战国时期）', from: -403, to: -317, note: '据川东峡江，都江州（重庆）与阆中' },
        { key: '末代巴王', name: '末代巴王', from: -316, to: -316, note: '前316年求救于秦，司马错灭蜀后顺势虏巴王置巴郡' },
      ],
    },
    zhangchu: {
      prefix: '张楚',
      rulers: [
        { key: '陈胜', name: '陈王陈胜（张楚王）', from: -209, to: -208, note: '前209年大泽乡起义，入陈称王号「张楚」，六月后败亡' },
        { key: '景驹', name: '假楚王景驹', from: -208, to: -208, note: '秦嘉立于留县，旋为项梁所破' },
        { key: '楚怀王', name: '楚怀王（熊心）', from: -208, to: -206, note: '陈胜败后项梁立于盱眙，承反秦共主之统' },
      ],
    },
    xichu: {
      prefix: '楚',
      rulers: [
        { key: '楚怀王', name: '楚怀王 / 义帝（熊心）', from: -208, to: -206, note: '项梁采范增计立楚怀王孙心于盱眙，前206年尊为义帝徙郴遇弑' },
        { key: '项羽', name: '西楚霸王项羽（项籍）', from: -206, to: -202, note: '巨鹿破秦主力，戏下分封十八诸侯，都彭城，垓下败亡于乌江' },
      ],
    },
    xihan: {
      prefix: '汉',
      rulers: [
        { key: '汉高帝', name: '汉高帝（刘邦）', from: -206, to: -195, note: '前206年封汉王都南郑，还定三秦，前202年垓下灭楚即皇帝位' },
        { key: '汉惠帝', name: '汉惠帝（刘盈）', from: -194, to: -188, note: '高帝嫡子，仁弱守成，萧规曹随、与民休息' },
        { key: '高后', name: '高后吕雉（临朝称制）', from: -187, to: -180, note: '以太后临朝称制八年，延续黄老无为之治' },
        { key: '汉文帝', name: '汉文帝（刘恒）', from: -179, to: -157, note: '轻徭薄赋、除肉刑，开启文景之治' },
        { key: '汉景帝', name: '汉景帝（刘启）', from: -156, to: -141, note: '平七国之乱、削藩集权，国库充盈' },
        { key: '汉武帝', name: '汉武帝（刘彻）', from: -140, to: -87, note: '推恩削藩、北击匈奴、通西域、独尊儒术，汉帝国极盛' },
        { key: '汉昭帝', name: '汉昭帝（刘弗陵）', from: -86, to: -74, note: '霍光辅政、召开盐铁会议，与民更始' },
        { key: '汉宣帝', name: '汉宣帝（刘询）', from: -73, to: -49, note: '设西域都护府、呼韩邪单于内附，昭宣中兴' },
        { key: '汉元帝', name: '汉元帝（刘奭）', from: -48, to: -33, note: '昭君出塞和亲，外戚宦官渐兴' },
        { key: '汉成帝', name: '汉成帝（刘骜）', from: -32, to: -7, note: '王氏外戚专权，汉室渐衰' },
        { key: '汉哀帝', name: '汉哀帝（刘欣）', from: -6, to: -1, note: '丁傅外戚与董贤用事，未及中兴而崩' },
        { key: '汉平帝', name: '汉平帝（刘衎）', from: 1, to: 5, note: '王莽居摄专政，西汉名存实亡' },
        { key: '孺子婴', name: '孺子婴（刘婴）', from: 6, to: 8, note: '王莽摄政称假皇帝，公元8年禅位立新朝，西汉终' },
      ],
    },
    sanqin: {
      prefix: '三秦',
      rulers: [
        { key: '章邯', name: '雍王章邯（都废丘）', from: -206, to: -205, note: '秦降将分王咸阳以西，陈仓败退守废丘，前205年汉水灌废丘自杀' },
        { key: '司马欣', name: '塞王司马欣（都栎阳）', from: -206, to: -206, note: '秦故长史分王咸阳以东至河，前206年八月降汉，后从楚自刭汜水' },
        { key: '董翳', name: '翟王董翳（都高奴）', from: -206, to: -206, note: '秦故都尉分王上郡，前206年八月降汉，后从楚自刭汜水' },
      ],
    },
    dai: {
      prefix: '赵代',
      rulers: [
        { key: '赵歇', name: '代王 / 赵王歇', from: -208, to: -204, note: '张耳陈余所立赵后，项羽徙为代王，前205年陈余破张耳复迎归赵' },
        { key: '张耳', name: '常山王张耳', from: -206, to: -202, note: '项羽封常山王都襄国，前205年败走归汉，后随韩信破赵封赵王' },
        { key: '陈余', name: '代王陈余（相赵）', from: -205, to: -204, note: '袭逐张耳复立赵王歇，自受代王封而留傅赵，遣夏说守代' },
        { key: '夏说', name: '代相国夏说', from: -205, to: -205, note: '以代相国守代，前205年闰九月为韩信张耳所破、禽于阏与' },
      ],
    },
    nanyue: {
      prefix: '南越',
      rulers: [
        { key: '赵佗', name: '南越武王 / 武帝赵佗', from: -204, to: -137, note: '秦南海龙川令行南海尉事，秦末并桂林象郡自立于番禺，陆贾两使归汉称臣' },
        { key: '赵眜', name: '南越文王赵眜', from: -137, to: -122, note: '赵佗之孙，依汉平闽越，广州象岗墓出土「文帝行玺」' },
        { key: '赵婴齐', name: '南越明王赵婴齐', from: -122, to: -115, note: '曾入长安宿卫，嗣位后渐违汉法' },
        { key: '赵兴', name: '南越哀王赵兴', from: -115, to: -112, note: '欲举国内属，为丞相吕嘉所弑' },
        { key: '赵建德', name: '术阳侯赵建德', from: -112, to: -111, note: '吕嘉所立末代南越王，前111年汉武帝遣路博德杨仆灭南越置九郡' },
      ],
    },
    xiongnu: {
      prefix: '匈奴',
      label: '匈奴单于世系',
      rulers: [
        { key: '头曼单于', name: '头曼单于', from: -220, to: -209, note: '匈奴早期可考单于，蒙恬北逐后北徙，前209年为其子冒顿鸣镝射杀' },
        { key: '冒顿单于', name: '冒顿单于', from: -209, to: -174, note: '鸣镝弑父自立，灭东胡、逐月氏、控弦三十余万，前200年白登围汉高祖，开启汉匈和亲' },
        { key: '老上单于', name: '老上单于（稽粥）', from: -174, to: -161, note: '冒顿子，败月氏王、统控西域，任中行说抗衡汉文帝' },
        { key: '军臣单于', name: '军臣单于', from: -161, to: -126, note: '老上单于子，历文景武三朝；马邑之谋后汉匈全面开战，卫青收复河南地' },
        { key: '伊稚斜单于', name: '伊稚斜单于', from: -126, to: -114, note: '军臣弟，自立为单于；漠南、河西、漠北诸役大败于卫青霍去病，匈奴远遁漠北' },
      ],
    },
    minyue: {
      prefix: '闽越',
      label: '闽越 / 东瓯世系',
      rulers: [
        { key: '无诸', name: '闽越王无诸', from: -202, to: -192, note: '越王勾践后裔，秦废为君长；佐汉灭楚，前202年高祖复封闽越王，都东冶' },
        { key: '摇', name: '东海王摇（东瓯王）', from: -192, to: -160, note: '越王勾践后裔，佐汉击楚有功；前192年惠帝封东海王，都东瓯，世称东瓯王' },
        { key: '郢', name: '闽越王郢', from: -160, to: -135, note: '多次发兵攻东瓯与南越，前135年汉武帝发兵讨之，其弟余善杀郢降汉' },
        { key: '余善', name: '繇君丑 / 东越王余善', from: -135, to: -110, note: '汉初封繇君丑为越繇王、余善为东越王并治闽地；前111—前110年余善叛汉称帝被平，闽越内徙江淮' },
      ],
    },
    xijin: {
      prefix: '西晋',
      label: '西晋帝系',
      rulers: [
        { key: '晋武帝', name: '晋武帝（司马炎）', from: 265, to: 290, note: '265年受魏禅建西晋，280年六路灭吴一统天下，史称太康之治' },
        { key: '晋惠帝', name: '晋惠帝（司马衷）', from: 290, to: 306, note: '贾后乱政引发八王之乱，西晋由盛转衰' },
        { key: '晋怀帝', name: '晋怀帝（司马炽）', from: 306, to: 313, note: '311年永嘉之乱洛阳陷落，为汉赵所掳遇害' },
        { key: '晋愍帝', name: '晋愍帝（司马业）', from: 313, to: 316, note: '即位于长安，316年刘曜陷长安出降，西晋亡' },
      ],
    },
  });

  function getCatalogData() {
    return CATALOG_DATA || (root && root.TongjianCatalogData) || null;
  }

  function getBeatDirectory() {
    const cd = getCatalogData();
    return cd && cd.BEAT_BY_ID && typeof cd.BEAT_BY_ID === 'object' ? cd.BEAT_BY_ID : null;
  }

  function formatFallbackBeatLabel(beatId) {
    if (typeof beatId !== 'string') return { volume: 1, title: String(beatId || '') };
    const m = beatId.match(/^tj_v0*(\d+)_b0*(\d+)$/i);
    if (m) {
      const vol = Number(m[1]);
      const sec = Number(m[2]);
      if (Number.isInteger(vol) && vol >= 1 && Number.isInteger(sec) && sec >= 1) {
        return { volume: vol, title: `卷${vol} · 第${sec}节` };
      }
    }
    return { volume: 1, title: beatId };
  }

  function resolveVolumeUrlForBeatId(beatId) {
    if (typeof beatId !== 'string' || !beatId) return '';
    const beatDir = getBeatDirectory();
    if (beatDir && Object.prototype.hasOwnProperty.call(beatDir, beatId)) {
      const entry = beatDir[beatId];
      if (entry && typeof entry.volumeUrl === 'string' && entry.volumeUrl) {
        return entry.volumeUrl;
      }
    }
    const m = beatId.match(/^tj_v(\d{3})_b\d+$/);
    if (!m) return '';
    const volNum = Number(m[1]);
    if (!Number.isInteger(volNum) || volNum < 1) return '';
    const cd = getCatalogData();
    const catalog = cd && Array.isArray(cd.VOLUMES_CATALOG) ? cd.VOLUMES_CATALOG : [];
    const volEntry = catalog.find((v) => v && v.volume === volNum && typeof v.url === 'string' && v.url);
    return volEntry ? volEntry.url : '';
  }

  /* --------------------------------------------------------------------------
     Pure Helpers (strictly deterministic & unit-testable in Node)
     -------------------------------------------------------------------------- */

  function escapeHtml(raw) {
    return String(raw === null || raw === undefined ? '' : raw)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatYearShort(year) {
    if (!Number.isInteger(year) || year === 0) return '—';
    return year < 0 ? `前 ${-year} 年` : `${year} 年`;
  }

  function formatYearSpan(from, to) {
    if (!Number.isInteger(from) || !Number.isInteger(to)) return '—';
    const f = from < 0 ? `前${-from}` : String(from);
    const t = to < 0 ? `前${-to}` : String(to);
    return from === to ? `${f}年` : `${f}—${t}年`;
  }

  /**
   * Standardize a raw polity/map title or alias into a canonical factionId (or null if unknown).
   */
  function normalizeFactionId(rawTitle, year) {
    if (typeof rawTitle !== 'string') return null;
    const trimmed = rawTitle.trim();
    if (!trimmed) return null;

    // Year-aware Three Kingdoms, Western/Eastern Jin & Sixteen Kingdoms disambiguation before falling back to static aliases
    const bare = trimmed.replace(/[（(][^）)]*[）)]/g, '').trim();
    if (Number.isInteger(year) && year !== 0) {
      if (year >= 317 && year <= 420 && (trimmed === '晋' || trimmed === '晋国' || bare === '晋')) return 'dongjin';
      if (year >= 317 && year <= 376 && (trimmed === '西域长史府' || bare === '西域长史府')) return 'qianliang';
      if (year >= 319 && year <= 329 && (trimmed === '赵' || trimmed === '赵国' || bare === '赵')) return 'hanzhao';
      if (year >= 330 && year <= 351 && (trimmed === '赵' || trimmed === '赵国' || bare === '赵')) return 'houzhao';
      if (year >= 304 && year <= 329 && (trimmed === '汉' || trimmed === '汉国' || bare === '汉')) return 'hanzhao';
      if (year >= 304 && year <= 347 && (trimmed === '成' || trimmed === '成国' || bare === '成')) return 'chenghan';
      if (
        year >= 310 &&
        year <= 376 &&
        (trimmed === '代' || trimmed === '代国' || bare === '代' || trimmed === '拓跋鲜卑')
      ) {
        return 'daiguo';
      }
      if (year >= 265 && year <= 316 && (trimmed === '晋' || trimmed === '晋国' || bare === '晋')) return 'xijin';
      if (year >= 265 && year <= 316 && (trimmed === '西域长史府' || bare === '西域长史府')) return 'xijin';
      if (year >= 200 && (trimmed === '魏' || trimmed === '魏国' || bare === '魏')) return 'caowei';
      if (year >= 200 && (trimmed === '吴' || trimmed === '吴国' || bare === '吴')) return 'sunwu';
      if (year >= 200 && (trimmed === '蜀' || trimmed === '蜀国' || bare === '蜀')) return 'shuhan';
      if (year >= 220 && (trimmed === '西域长史府' || bare === '西域长史府')) return 'caowei';
      if (year >= 237 && year <= 238 && (trimmed === '燕' || trimmed === '燕国' || bare === '燕')) return 'gongsun_liaodong';
    }

    if (Object.prototype.hasOwnProperty.call(FACTION_ALIAS_TABLE, trimmed)) {
      return FACTION_ALIAS_TABLE[trimmed];
    }
    const lower = trimmed.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(FACTION_ALIAS_TABLE, lower)) {
      return FACTION_ALIAS_TABLE[lower];
    }

    // Route Chu-Han parenthetical Chu titles before paren-stripping so they never collapse into Warring States chu
    if (/^楚[（(][^）)]*张楚/.test(trimmed)) return 'chu_zhangchu';
    if (/^楚[（(][^）)]*(?:项羽|西楚)/.test(trimmed)) return 'chu_xichu';

    // Strip parenthetical annotations, e.g. "秦（战国）" or "齐国(田齐)"
    if (bare && bare !== trimmed) {
      if (Object.prototype.hasOwnProperty.call(FACTION_ALIAS_TABLE, bare)) {
        return FACTION_ALIAS_TABLE[bare];
      }
      const bareLower = bare.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(FACTION_ALIAS_TABLE, bareLower)) {
        return FACTION_ALIAS_TABLE[bareLower];
      }
    }

    return null;
  }

  const POST_QIN_ERA_HEADERS = Object.freeze({
    qi: {
      from: -209,
      to: -202,
      displayTitle: '齐（秦末复齐）',
      spanText: '前209—前202年',
      seatZh: '临淄',
      summaryZh:
        '前221年秦灭战国田齐；前209年秦末大起义中，田齐宗室田儋起兵复齐，历经田荣并三齐、田广与田横据齐；前203年冬韩信潍水斩龙且俘田广终结复国田齐，前203年春受封齐王，至前202年正月徙封楚王，齐地正式并入大一统西汉。',
    },
    yan: {
      from: -209,
      to: -195,
      displayTitle: '燕（秦末复燕）',
      spanText: '前209—前195年',
      seatZh: '蓟（北京）',
      summaryZh:
        '前222年秦灭战国燕国；前209年秦末韩广徇燕复国，前206年项羽封臧荼为燕王并杀韩广；前204年韩信传檄下燕，前202年臧荼反叛被俘后汉改封卢绾为燕王，前195年卢绾通胡亡入匈奴。',
    },
  });

  function getEraContextualPolityMeta(factionId, year) {
    if (!factionId || !Number.isInteger(year) || year === 0) return null;
    const spec = POST_QIN_ERA_HEADERS[factionId];
    if (!spec) return null;
    if (year >= spec.from && year <= spec.to) return spec;
    return null;
  }

  /**
   * Resolve a raw polity title against the loaded faction Map, with safe graceful degradation.
   * Never throws on unknown, empty, or malformed input.
   */
  function resolveFactionRecord(rawTitle, factionMap, fallbackTint, year) {
    const cleanRaw = typeof rawTitle === 'string' ? rawTitle.trim() : '';
    const factionId = normalizeFactionId(cleanRaw, year);
    const wiki =
      factionId && factionMap && typeof factionMap.get === 'function'
        ? factionMap.get(factionId) || null
        : null;
    const eraMeta = getEraContextualPolityMeta(factionId, year);

    const displayTitle =
      (eraMeta && eraMeta.displayTitle) ||
      (wiki && wiki.title) ||
      (factionId && CANONICAL_MAP_TITLES[factionId]) ||
      cleanRaw ||
      '未知政权';

    const genealogyKey =
      (wiki && wiki.genealogyKey) ||
      (factionId && KNOWN_GENEALOGY_KEYS[factionId]) ||
      null;

    const mapTitle =
      (factionId && CANONICAL_MAP_TITLES[factionId]) ||
      cleanRaw.replace(/[（(][^）)]*[）)]/g, '').trim() ||
      displayTitle;

    const tint =
      fallbackTint ||
      (factionId && FACTION_TINTS[factionId]) ||
      '#6b645c';

    return {
      factionId: factionId || 'unknown',
      rawTitle: cleanRaw || displayTitle,
      mapTitle,
      displayTitle,
      genealogyKey,
      tint,
      matched: Boolean(wiki),
      degraded: !wiki,
      degradedNotice: wiki
        ? ''
        : `「${displayTitle}」暂未收录《通鉴纪事本末》专题词条，已自动回退展示上游政权档案与世系。`,
      wiki,
      jishibenmo: wiki && Array.isArray(wiki.jishibenmo) ? wiki.jishibenmo : [],
    };
  }

  /**
   * Annotate and order jishibenmo entries by relevance to currentYear (active era first).
   */
  function rankJishibenmoForYear(entries, currentYear) {
    if (!Array.isArray(entries) || !entries.length) return [];
    const yr = Number.isInteger(currentYear) && currentYear !== 0 ? currentYear : -316;

    return entries
      .map((entry, idx) => {
        const isCurrent = yr >= entry.yearStart && yr <= entry.yearEnd;
        const relation = isCurrent
          ? 'current'
          : entry.yearEnd < yr
            ? 'past'
            : 'future';
        const dist = isCurrent
          ? 0
          : Math.min(Math.abs(yr - entry.yearStart), Math.abs(yr - entry.yearEnd));
        return {
          ...entry,
          _origIdx: idx,
          isCurrent,
          relation,
          distance: dist,
        };
      })
      .sort((a, b) => {
        if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
        if (a.distance !== b.distance) return a.distance - b.distance;
        return a._origIdx - b._origIdx;
      });
  }

  /**
   * Build structured monarch lineage items by reusing js/atlas_genealogy.js outputs:
   *   1. Structured monarchs from atlasApp._getPolityMonarchs(desc) (Three Kingdoms, Northern Wei, etc.)
   *   2. Arrow-delimited rulers string from atlasApp._polityRulers(desc) enriched with ZHANGUO_REIGN_TABLE
   *   3. Curated Warring States fallback table if lore_detail.js is still lazy-loading
   */
  function buildGenealogyTimeline(options) {
    const {
      polityMonarchs = [],
      rulersString = '',
      genealogyKey = null,
      currentYear = -316,
    } = options || {};

    const yr = Number.isInteger(currentYear) && currentYear !== 0 ? currentYear : -316;

    // 1. Direct structured list from atlas_genealogy.js _getPolityMonarchs(desc)
    if (Array.isArray(polityMonarchs) && polityMonarchs.length > 0) {
      return polityMonarchs.map((m) => {
        const from = Number.isInteger(m.from) ? m.from : null;
        const to = Number.isInteger(m.to) ? m.to : from;
        const isCurrent = Boolean(from !== null && to !== null && yr >= from && yr <= to);
        const eraText = Array.isArray(m.eras) && m.eras.length ? `年号：${m.eras.join('、')}` : '';
        return {
          name: m.zh || m.en || '—',
          from,
          to,
          note: eraText,
          personKey: m.personKey || null,
          isCurrent,
          source: 'atlas_genealogy_spans',
        };
      });
    }

    const tableEntry = genealogyKey && ZHANGUO_REIGN_TABLE[genealogyKey] ? ZHANGUO_REIGN_TABLE[genealogyKey] : null;
    const rawTokens =
      typeof rulersString === 'string' && rulersString.trim()
        ? rulersString
            .split(/\s*[→>]\s*/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    // 2. Curated canonical chronological table (prevents upstream rulersZh from dropping prefix/interior rulers or inverting order)
    if (tableEntry && Array.isArray(tableEntry.rulers) && tableEntry.rulers.length > 0) {
      const source = rawTokens.length > 0 ? 'atlas_genealogy_rulers' : 'tongjian_reign_table';
      return tableEntry.rulers.map((r) => ({
        name: r.name,
        from: r.from,
        to: r.to,
        note: r.note || '',
        personKey: null,
        isCurrent: yr >= r.from && yr <= r.to,
        source,
      }));
    }

    // 3. Fallback for non-table upstream polities with arrow-delimited rulersZh chains
    if (rawTokens.length > 0) {
      return rawTokens.map((tok) => ({
        name: tok,
        from: null,
        to: null,
        note: '',
        personKey: null,
        isCurrent: false,
        source: 'atlas_genealogy_rulers',
      }));
    }

    return [];
  }

  /**
   * Push an Obsidian-style backlink jump origin onto the navigation stack (bounded to maxDepth).
   * Ignores invalid entries or self-jumps (origin.beatId === origin.targetBeatId).
   */
  function pushJumpHistory(stack, entry, maxDepth = 20) {
    if (!Array.isArray(stack) || !entry || !entry.beatId) return stack;
    if (entry.targetBeatId && entry.targetBeatId === entry.beatId) return stack;
    const top = stack.length ? stack[stack.length - 1] : null;
    if (top && top.beatId === entry.beatId && top.volumeNumber === entry.volumeNumber) {
      stack[stack.length - 1] = { ...top, ...entry };
      return stack;
    }
    stack.push(entry);
    while (stack.length > maxDepth) {
      stack.shift();
    }
    return stack;
  }

  /**
   * Pop the most recent Obsidian-style jump origin from the navigation stack.
   */
  function popJumpHistory(stack) {
    if (!Array.isArray(stack) || !stack.length) return null;
    return stack.pop();
  }

  /* --------------------------------------------------------------------------
     Browser Runtime Controller
     -------------------------------------------------------------------------- */

  const state = {
    mounted: false,
    factionsLoaded: false,
    factionsById: new Map(),
    viewMode: 'reader', // 'reader' | 'faction'
    activeSubtab: 'jishibenmo', // 'jishibenmo' | 'genealogy'
    activeRecord: null,
    activePolityDesc: null,
    currentYear: -403,
    currentVolumeNumber: 1,
    currentVolumeTitle: '资治通鉴 · 卷1 · 周纪一',
    currentBeats: [],
    currentBeatId: null,
    currentBeatIndex: 0,
    savedReaderScrollTop: 0,
    jumpHistory: [],
    jumpSeq: 0,
    lastOpenMs: 0,
    lastPointerDown: null,
    lastDragEndAt: 0,
    lastMapOpenAt: 0,
    els: {},
  };

  function getAtlasApp() {
    return typeof window !== 'undefined' && window.atlasApp && !window.atlasApp.__guardBlocked
      ? window.atlasApp
      : null;
  }

  function getReaderApi() {
    return typeof window !== 'undefined' && window.TongjianReader ? window.TongjianReader : null;
  }

  function injectStyles() {
    if (typeof document === 'undefined' || document.getElementById('tj-faction-drawer-styles')) return;
    const style = document.createElement('style');
    style.id = 'tj-faction-drawer-styles';
    style.textContent = [
      /* Make native & Tongjian event-driven polity polygons clickable without breaking coord picker */
      'body.tj-studio-active:not(.tj-picking-coord) #grp-polities .polity-shape { cursor: pointer; }',
      'body.tj-studio-active:not(.tj-picking-coord) #tongjian-base-territory .polity-shape { pointer-events: fill; cursor: pointer; }',
      'body.tj-studio-active:not(.tj-picking-coord) #grp-polity-labels .polity-caption { pointer-events: auto; cursor: pointer; }',

      /* Top Mode Tab Bar inside #tj-reader-panel */
      '#tj-mode-tabs {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  padding: 6px 12px 0;',
      '  background: linear-gradient(180deg, rgba(235, 226, 208, 0.72), rgba(244, 238, 226, 0.55));',
      '  border-bottom: 1px solid rgba(94, 79, 59, 0.18);',
      '  flex-shrink: 0;',
      '}',
      '.tj-mode-tab {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  padding: 6px 12px 7px;',
      '  border: 1px solid transparent;',
      '  border-bottom: none;',
      '  border-radius: 7px 7px 0 0;',
      '  background: transparent;',
      '  color: #6b6156;',
      '  font-size: 12.5px;',
      '  font-weight: 600;',
      '  font-family: inherit;',
      '  cursor: pointer;',
      '  white-space: nowrap;',
      '  flex-shrink: 0;',
      '  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;',
      '  position: relative;',
      '  top: 1px;',
      '}',
      '.tj-mode-tab:hover { color: #2b2622; background: rgba(255, 252, 245, 0.55); }',
      '.tj-mode-tab.is-active {',
      '  background: #f8f3e8;',
      '  color: #2b2622;',
      '  border-color: rgba(94, 79, 59, 0.22);',
      '  box-shadow: 0 -2px 6px rgba(43, 38, 34, 0.04);',
      '}',
      '.tj-mode-tab-group {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 4px;',
      '  border: 1px solid transparent;',
      '  border-bottom: none;',
      '  border-radius: 7px 7px 0 0;',
      '  padding: 0 4px 0 0;',
      '  background: transparent;',
      '  position: relative;',
      '  top: 1px;',
      '  flex-shrink: 0;',
      '  transition: background 140ms ease, border-color 140ms ease;',
      '}',
      '.tj-mode-tab-group:hover { background: rgba(255, 252, 245, 0.55); }',
      '.tj-mode-tab-group.is-active {',
      '  background: #f8f3e8;',
      '  border-color: rgba(94, 79, 59, 0.24);',
      '  box-shadow: 0 -2px 6px rgba(43, 38, 34, 0.05);',
      '}',
      '.tj-mode-tab-group .tj-mode-tab {',
      '  border: none;',
      '  background: transparent;',
      '  box-shadow: none;',
      '  top: 0;',
      '  padding: 6px 6px 7px 11px;',
      '}',
      '.tj-tab-swatch {',
      '  width: 8px;',
      '  height: 8px;',
      '  border-radius: 50%;',
      '  background: var(--tj-tab-tint, #b5452f);',
      '  flex-shrink: 0;',
      '}',
      '.tj-tab-close {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  width: 20px;',
      '  height: 20px;',
      '  margin: 0 2px 1px 0;',
      '  padding: 0;',
      '  border: 1px solid rgba(181, 69, 47, 0.42);',
      '  border-radius: 50%;',
      '  background: rgba(181, 69, 47, 0.12);',
      '  font-size: 14px;',
      '  font-weight: 700;',
      '  line-height: 1;',
      '  color: #a8321c;',
      '  cursor: pointer;',
      '  flex-shrink: 0;',
      '  transition: background 120ms ease, color 120ms ease, border-color 120ms ease, transform 120ms ease;',
      '}',
      '.tj-tab-close:hover {',
      '  background: #b5452f;',
      '  border-color: #b5452f;',
      '  color: #fffaf2;',
      '  transform: scale(1.06);',
      '}',
      '.tj-mode-hint {',
      '  margin-left: auto;',
      '  font-size: 11px;',
      '  color: #8a7f73;',
      '  padding-bottom: 4px;',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '}',

      /* Toggle visibility when panel is in Faction Wiki mode (keeps exact year controls permanent!) */
      '#tj-reader-panel.tj-faction-mode #tj-beat-strip,',
      '#tj-reader-panel.tj-faction-mode #tj-backlink-bar,',
      '#tj-reader-panel.tj-faction-mode #tj-reader-scroll { display: none !important; }',

      /* Obsidian-style Backlink Return Bar above #tj-reader-scroll */
      '#tj-backlink-bar {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 6px;',
      '  padding: 6px 12px;',
      '  background: linear-gradient(90deg, rgba(251, 241, 224, 0.96), rgba(246, 236, 217, 0.92));',
      '  border-bottom: 1px solid rgba(181, 69, 47, 0.25);',
      '  flex-shrink: 0;',
      '}',
      '#tj-backlink-bar.is-hidden { display: none; }',
      '.tj-backlink-btn {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 5px;',
      '  min-width: 0;',
      '  max-width: 100%;',
      '  padding: 4px 9px;',
      '  border: 1px solid rgba(181, 69, 47, 0.45);',
      '  border-radius: 6px;',
      '  background: rgba(255, 252, 245, 0.92);',
      '  color: #9e331e;',
      '  font-size: 12px;',
      '  font-weight: 700;',
      '  font-family: inherit;',
      '  cursor: pointer;',
      '  transition: background 120ms ease, color 120ms ease, border-color 120ms ease;',
      '}',
      '.tj-backlink-btn:hover { background: #b5452f; border-color: #b5452f; color: #fffaf2; }',
      '.tj-backlink-text {',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '  white-space: nowrap;',
      '}',
      '.tj-backlink-depth {',
      '  padding: 0 5px;',
      '  border-radius: 999px;',
      '  background: rgba(181, 69, 47, 0.14);',
      '  color: #9e331e;',
      '  font-size: 10.5px;',
      '  font-weight: 700;',
      '  flex-shrink: 0;',
      '}',
      '.tj-backlink-btn:hover .tj-backlink-depth { background: rgba(255, 250, 242, 0.24); color: #fffaf2; }',
      '.tj-backlink-via {',
      '  font-size: 11px;',
      '  color: #7c6f62;',
      '  white-space: nowrap;',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '  flex: 1 1 auto;',
      '}',
      '.tj-backlink-clear {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  width: 20px;',
      '  height: 20px;',
      '  padding: 0;',
      '  border: 1px solid transparent;',
      '  border-radius: 50%;',
      '  background: transparent;',
      '  color: #8b7e70;',
      '  font-size: 13px;',
      '  cursor: pointer;',
      '  flex-shrink: 0;',
      '}',
      '.tj-backlink-clear:hover { background: rgba(94, 79, 59, 0.12); color: #2b2622; }',
      '#tj-faction-view {',
      '  display: none;',
      '  flex-direction: column;',
      '  flex: 1 1 auto;',
      '  min-height: 0;',
      '  overflow: hidden;',
      '  background: rgba(248, 243, 232, 0.96);',
      '}',
      '#tj-reader-panel.tj-faction-mode #tj-faction-view { display: flex; }',

      /* Faction Hero Banner */
      '.tj-fac-hero {',
      '  padding: 12px 15px 10px;',
      '  border-bottom: 1px solid rgba(94, 79, 59, 0.16);',
      '  border-left: 4px solid var(--tj-faction-tint, #3d3934);',
      '  background: linear-gradient(135deg, rgba(255, 252, 245, 0.88), rgba(242, 234, 219, 0.72));',
      '  flex-shrink: 0;',
      '}',
      '.tj-fac-hero-top {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '}',
      '.tj-fac-title-group { display: flex; align-items: baseline; gap: 8px; min-width: 0; }',
      '.tj-fac-name {',
      '  margin: 0;',
      '  font-family: "Noto Serif SC", "Source Han Serif SC", "Songti SC", Georgia, serif;',
      '  font-size: 18px;',
      '  font-weight: 700;',
      '  color: #241f1b;',
      '}',
      '.tj-fac-span { font-size: 11.5px; color: #6e6459; font-weight: 600; }',
      '.tj-fac-back-btn {',
      '  padding: 3px 9px;',
      '  border: 1px solid rgba(94, 79, 59, 0.28);',
      '  border-radius: 5px;',
      '  background: rgba(255, 252, 245, 0.88);',
      '  color: #463e36;',
      '  font-size: 11.5px;',
      '  font-family: inherit;',
      '  cursor: pointer;',
      '  white-space: nowrap;',
      '}',
      '.tj-fac-back-btn:hover { background: #fffdf8; border-color: #b5452f; color: #b5452f; }',
      '.tj-fac-meta { margin-top: 4px; font-size: 11.5px; color: #5f564c; line-height: 1.45; }',
      '.tj-fac-summary { margin: 6px 0 0; font-size: 12.2px; color: #3a332d; line-height: 1.55; }',

      /* Sub-tabs: 通鉴纪事本末 | 君主世系谱 */
      '.tj-fac-subtabs {',
      '  display: flex;',
      '  gap: 8px;',
      '  padding: 8px 14px;',
      '  background: rgba(239, 231, 215, 0.56);',
      '  border-bottom: 1px solid rgba(94, 79, 59, 0.14);',
      '  flex-shrink: 0;',
      '}',
      '.tj-fac-subtab {',
      '  flex: 1;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  gap: 5px;',
      '  padding: 6px 10px;',
      '  border: 1px solid rgba(94, 79, 59, 0.22);',
      '  border-radius: 6px;',
      '  background: rgba(255, 252, 245, 0.72);',
      '  color: #564d44;',
      '  font-size: 12.5px;',
      '  font-weight: 600;',
      '  font-family: inherit;',
      '  cursor: pointer;',
      '  transition: all 140ms ease;',
      '}',
      '.tj-fac-subtab:hover { background: #fffdf8; color: #2b2622; }',
      '.tj-fac-subtab.is-active {',
      '  background: var(--tj-faction-tint, #3d3934);',
      '  border-color: var(--tj-faction-tint, #3d3934);',
      '  color: #fffaf2;',
      '  box-shadow: 0 2px 6px rgba(43, 38, 34, 0.18);',
      '}',
      '.tj-subtab-count {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  min-width: 18px;',
      '  height: 17px;',
      '  padding: 0 5px;',
      '  border-radius: 999px;',
      '  font-size: 10.5px;',
      '  background: rgba(43, 38, 34, 0.1);',
      '}',
      '.tj-fac-subtab.is-active .tj-subtab-count { background: rgba(255, 250, 242, 0.22); color: #fffaf2; }',

      /* Scrollable Sub-tab Content */
      '.tj-fac-body {',
      '  flex: 1 1 auto;',
      '  overflow-y: auto;',
      '  padding: 12px 15px 18px;',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 10px;',
      '}',
      '.tj-fac-pane.is-hidden { display: none; }',

      /* Jishibenmo Cards */
      '.tj-jsbm-card {',
      '  padding: 11px 12px;',
      '  border: 1px solid rgba(94, 79, 59, 0.18);',
      '  border-radius: 8px;',
      '  background: rgba(255, 252, 245, 0.82);',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 6px;',
      '}',
      '.tj-jsbm-card.is-current-era {',
      '  border-color: rgba(181, 69, 47, 0.55);',
      '  background: linear-gradient(180deg, rgba(255, 251, 242, 0.98), rgba(252, 242, 229, 0.88));',
      '  box-shadow: 0 3px 10px rgba(181, 69, 47, 0.08);',
      '}',
      '.tj-jsbm-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }',
      '.tj-jsbm-title {',
      '  margin: 0;',
      '  font-family: "Noto Serif SC", "Source Han Serif SC", serif;',
      '  font-size: 14px;',
      '  font-weight: 700;',
      '  color: #241f1b;',
      '  line-height: 1.35;',
      '}',
      '.tj-jsbm-badge {',
      '  padding: 1px 6px;',
      '  border-radius: 4px;',
      '  font-size: 10.5px;',
      '  font-weight: 700;',
      '  white-space: nowrap;',
      '  flex-shrink: 0;',
      '}',
      '.tj-jsbm-badge.is-current { background: #b5452f; color: #fffaf2; }',
      '.tj-jsbm-badge.is-past { background: rgba(94, 79, 59, 0.12); color: #675d52; }',
      '.tj-jsbm-badge.is-future { background: rgba(43, 114, 112, 0.12); color: #245c5a; }',
      '.tj-jsbm-span { font-size: 11.5px; color: #7b6f63; font-weight: 600; }',
      '.tj-jsbm-summary { margin: 0; font-size: 12.6px; color: #36302a; line-height: 1.62; }',
      '.tj-jsbm-beats { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }',
      '.tj-beat-jump-btn {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 4px;',
      '  padding: 3px 8px;',
      '  border: 1px solid rgba(181, 69, 47, 0.36);',
      '  border-radius: 5px;',
      '  background: rgba(181, 69, 47, 0.08);',
      '  color: #9b3622;',
      '  font-size: 11.5px;',
      '  font-weight: 600;',
      '  font-family: inherit;',
      '  cursor: pointer;',
      '  transition: background 120ms ease, color 120ms ease;',
      '}',
      '.tj-beat-jump-btn:hover { background: #b5452f; color: #fffaf2; }',

      /* Graceful degradation notice */
      '.tj-fac-notice {',
      '  padding: 10px 12px;',
      '  border: 1px dashed rgba(155, 115, 58, 0.45);',
      '  border-radius: 7px;',
      '  background: rgba(246, 236, 214, 0.55);',
      '  color: #6b5328;',
      '  font-size: 12.2px;',
      '  line-height: 1.55;',
      '}',

      /* Monarch Genealogy Timeline (reusing atlas_genealogy.js) */
      '.tj-gen-source {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  font-size: 11px;',
      '  color: #7c7165;',
      '  padding: 0 2px 4px;',
      '}',
      '.tj-gen-list {',
      '  list-style: none;',
      '  margin: 0;',
      '  padding: 0 0 0 12px;',
      '  border-left: 2px solid rgba(94, 79, 59, 0.22);',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 8px;',
      '}',
      '.tj-gen-item {',
      '  position: relative;',
      '  padding: 8px 10px;',
      '  border: 1px solid rgba(94, 79, 59, 0.16);',
      '  border-radius: 7px;',
      '  background: rgba(255, 252, 245, 0.84);',
      '  transition: border-color 120ms ease, background 120ms ease;',
      '}',
      '.tj-gen-item.is-clickable { cursor: pointer; }',
      '.tj-gen-item.is-clickable:hover { border-color: rgba(181, 69, 47, 0.45); background: #fffdf8; }',
      '.tj-gen-item::before {',
      '  content: "";',
      '  position: absolute;',
      '  left: -18px;',
      '  top: 13px;',
      '  width: 8px;',
      '  height: 8px;',
      '  border-radius: 50%;',
      '  background: #b9ae9e;',
      '  border: 2px solid #f8f3e8;',
      '}',
      '.tj-gen-item.is-current {',
      '  border-color: rgba(181, 69, 47, 0.65);',
      '  background: linear-gradient(180deg, rgba(255, 250, 239, 0.98), rgba(252, 241, 224, 0.92));',
      '  box-shadow: 0 2px 8px rgba(181, 69, 47, 0.1);',
      '}',
      '.tj-gen-item.is-current::before {',
      '  background: #b5452f;',
      '  box-shadow: 0 0 0 3px rgba(181, 69, 47, 0.22);',
      '}',
      '.tj-gen-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }',
      '.tj-gen-name {',
      '  font-family: "Noto Serif SC", "Source Han Serif SC", serif;',
      '  font-size: 13.5px;',
      '  font-weight: 700;',
      '  color: #241f1b;',
      '}',
      '.tj-gen-years { font-size: 11.5px; color: #6e6357; font-weight: 600; }',
      '.tj-gen-current-tag {',
      '  display: inline-block;',
      '  margin-left: 6px;',
      '  padding: 1px 5px;',
      '  border-radius: 4px;',
      '  background: #b5452f;',
      '  color: #fffaf2;',
      '  font-size: 10px;',
      '  font-weight: 700;',
      '  vertical-align: 1px;',
      '}',
      '.tj-gen-note { margin: 4px 0 0; font-size: 11.8px; color: #544b42; line-height: 1.48; }',
      '.tj-gen-stages {',
      '  margin-top: 6px;',
      '  padding-top: 8px;',
      '  border-top: 1px dashed rgba(94, 79, 59, 0.2);',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  gap: 5px;',
      '  align-items: center;',
      '}',
      '.tj-gen-stage-lbl { font-size: 11px; color: #7c7165; font-weight: 600; margin-right: 2px; }',
      '.tj-gen-stage-chip {',
      '  padding: 2px 7px;',
      '  border: 1px solid rgba(94, 79, 59, 0.24);',
      '  border-radius: 999px;',
      '  background: rgba(255, 252, 245, 0.85);',
      '  color: #4b433b;',
      '  font-size: 11px;',
      '  font-family: inherit;',
      '  cursor: pointer;',
      '}',
      '.tj-gen-stage-chip:hover { border-color: #b5452f; color: #b5452f; }',
    ].join('\n');
    document.head.appendChild(style);
  }

  function withAssetVersion(url) {
    if (!url || typeof window === 'undefined' || !window.TONGJIAN_ASSET_VERSIONS) return url;
    const ver = window.TONGJIAN_ASSET_VERSIONS[url];
    if (!ver || String(url).includes('?')) return url;
    return `${url}?v=${ver}`;
  }

  function loadFactionsData(url) {
    if (typeof fetch !== 'function') return Promise.resolve(false);
    const rawUrl = url || DEFAULT_FACTIONS_URL;
    const versionedUrl = withAssetVersion(rawUrl);
    const fetchOpts =
      versionedUrl !== rawUrl || /[?&]v=[^&]+/.test(versionedUrl) ? undefined : { cache: 'no-cache' };
    return fetch(versionedUrl, fetchOpts)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((payload) => {
        const list = Array.isArray(payload)
          ? payload
          : payload && Array.isArray(payload.factions)
            ? payload.factions
            : [];
        state.factionsById.clear();
        for (let i = 0; i < list.length; i++) {
          const item = list[i];
          if (item && typeof item.factionId === 'string' && item.factionId.trim()) {
            state.factionsById.set(item.factionId.trim(), item);
          }
        }
        state.factionsLoaded = true;
        if (state.viewMode === 'faction' && state.activeRecord) {
          renderFactionView(state.activeRecord);
        }
        return true;
      })
      .catch(() => false);
  }

  function preloadUpstreamGenealogy() {
    const app = getAtlasApp();
    if (!app) return Promise.resolve(false);
    const tasks = [];
    if (typeof app._ensureGenealogy === 'function') {
      tasks.push(Promise.resolve(app._ensureGenealogy()).catch(() => false));
    }
    if (typeof app._ensureLoreDetail === 'function') {
      tasks.push(Promise.resolve(app._ensureLoreDetail()).catch(() => false));
    }
    if (!tasks.length) return Promise.resolve(false);
    return Promise.all(tasks).then(() => true);
  }

  function resolveUpstreamPolityDesc(record, year) {
    const app = getAtlasApp();
    const lore = typeof window !== 'undefined' ? window.ATLAS_LORE_DATA : null;

    if (app && typeof app._resolvePolity === 'function') {
      try {
        const desc = app._resolvePolity(record.mapTitle, year);
        if (desc && desc.curated) return desc;
        if (record.genealogyKey && lore && Array.isArray(lore.POLITY_PROFILES)) {
          const prof = lore.POLITY_PROFILES.find((p) => p && p.key === record.genealogyKey);
          if (prof) return { ...prof, curated: true };
        }
        return desc;
      } catch (_) {}
    }

    if (record.genealogyKey && lore && Array.isArray(lore.POLITY_PROFILES)) {
      const prof = lore.POLITY_PROFILES.find((p) => p && p.key === record.genealogyKey);
      if (prof) return { ...prof, curated: true };
    }
    return null;
  }

  function resolveBeatLabel(beatId) {
    if (Array.isArray(state.currentBeats)) {
      const live = state.currentBeats.find((b) => b && b.id === beatId);
      if (live) {
        return {
          year: live.year,
          title: live.title,
          inCurrentVolume: true,
        };
      }
    }
    const beatDir = getBeatDirectory();
    const known = beatDir && Object.prototype.hasOwnProperty.call(beatDir, beatId) ? beatDir[beatId] : null;
    if (known) {
      return {
        year: known.year,
        title: known.title,
        volumeUrl: known.volumeUrl,
        inCurrentVolume: false,
      };
    }
    const fb = formatFallbackBeatLabel(beatId);
    const fallbackVolUrl = resolveVolumeUrlForBeatId(beatId);
    return {
      year: null,
      title: fb.title,
      volumeUrl: fallbackVolUrl || undefined,
      inCurrentVolume: false,
    };
  }

  function ensureBeatsIndexHydratedForFaction(record) {
    if (typeof window === 'undefined' || !record) return;
    const cd = getCatalogData();
    if (!cd || typeof cd.ensureBeatsIndex !== 'function') return;
    if (typeof cd.isBeatsIndexLoaded === 'function' && cd.isBeatsIndexLoaded()) return;

    let rawPromise;
    try {
      rawPromise = cd.ensureBeatsIndex();
    } catch (_) {
      return;
    }
    Promise.resolve(rawPromise)
      .then(() => {
        if (state.viewMode !== 'faction' || state.activeRecord !== record || !state.els.view) return;
        const bodyEl = state.els.view.querySelector('.tj-fac-body');
        const prevBodyScroll = bodyEl ? bodyEl.scrollTop : 0;
        renderFactionView(record);
        if (bodyEl) bodyEl.scrollTop = prevBodyScroll;
      })
      .catch(() => {});
  }

  function ensureUpstreamGenealogyHydrated(record) {
    const app = getAtlasApp();
    if (!app || !record) return;
    const needsGenealogy =
      typeof app._isGenealogyLoaded === 'function'
        ? !app._isGenealogyLoaded()
        : typeof app._resolvePolity !== 'function';
    const needsLore = typeof app._isLoreDetailLoaded === 'function' ? !app._isLoreDetailLoaded() : true;
    if (!needsGenealogy && !needsLore) return;
    preloadUpstreamGenealogy().then((ok) => {
      if (ok && state.viewMode === 'faction' && state.activeRecord === record) {
        renderFactionView(record);
      }
    });
  }

  function setSubtab(subtab) {
    const next = subtab === 'genealogy' ? 'genealogy' : 'jishibenmo';
    state.activeSubtab = next;
    const { subtabJsbm, subtabGen, paneJsbm, paneGen, view } = state.els;
    if (subtabJsbm) {
      subtabJsbm.classList.toggle('is-active', next === 'jishibenmo');
      subtabJsbm.setAttribute('aria-selected', String(next === 'jishibenmo'));
    }
    if (subtabGen) {
      subtabGen.classList.toggle('is-active', next === 'genealogy');
      subtabGen.setAttribute('aria-selected', String(next === 'genealogy'));
    }
    if (paneJsbm) paneJsbm.classList.toggle('is-hidden', next !== 'jishibenmo');
    if (paneGen) paneGen.classList.toggle('is-hidden', next !== 'genealogy');
    if (view) view.setAttribute('data-subtab', next);
    if (next === 'genealogy' && state.activeRecord) {
      ensureUpstreamGenealogyHydrated(state.activeRecord);
    }
  }

  function syncModeTabsUi() {
    const {
      panel,
      tabReader,
      tabFactionGroup,
      tabFaction,
      tabFactionLabel,
      tabFactionSwatch,
      tabFactionClose,
      modeHint,
      view,
    } = state.els;
    if (!panel) return;
    const isFaction = state.viewMode === 'faction';
    const isPerson = panel.classList.contains('tj-person-mode');
    panel.classList.toggle('tj-faction-mode', isFaction);
    panel.setAttribute('data-view-mode', state.viewMode);

    if (tabReader) {
      tabReader.classList.toggle('is-active', !isFaction && !isPerson);
      tabReader.setAttribute('aria-selected', String(!isFaction && !isPerson));
    }
    if (tabFactionGroup) {
      tabFactionGroup.classList.toggle('is-active', isFaction);
    }
    if (tabFaction) {
      tabFaction.classList.toggle('is-active', isFaction);
      tabFaction.setAttribute('aria-selected', String(isFaction));
    }
    if (state.activeRecord) {
      const activeEraMeta = getEraContextualPolityMeta(state.activeRecord.factionId, state.currentYear);
      const tabTitle =
        (activeEraMeta && activeEraMeta.displayTitle) || state.activeRecord.displayTitle;
      if (tabFactionLabel) tabFactionLabel.textContent = `${tabTitle}详情`;
      if (tabFactionSwatch) {
        tabFactionSwatch.style.setProperty('--tj-tab-tint', state.activeRecord.tint || '#b5452f');
        tabFactionSwatch.style.display = 'inline-block';
      }
      if (tabFactionClose) tabFactionClose.style.display = isFaction ? 'inline-flex' : 'none';
      if (modeHint) modeHint.textContent = isFaction ? '点 × 或「返回正文」恢复阅读位置' : '点地图色块可切势力';
    } else {
      if (tabFactionLabel) tabFactionLabel.textContent = '势力详情';
      if (tabFactionSwatch) tabFactionSwatch.style.display = 'none';
      if (tabFactionClose) tabFactionClose.style.display = 'none';
      if (modeHint) modeHint.textContent = '点政权看本末 · 点人名查人物志';
    }

    if (view) {
      view.setAttribute('data-open', String(isFaction));
    }
  }

  function resolveLiveUpstreamPolityTitle(mapTitle, targetFid) {
    if (!mapTitle || typeof document === 'undefined') return mapTitle || null;
    const grpPolities = document.getElementById('grp-polities');
    if (!grpPolities) return mapTitle;
    const shapes = grpPolities.querySelectorAll('.polity-shape:not(.neighbor)');
    let fidMatch = null;
    for (let i = 0; i < shapes.length; i++) {
      const t = (shapes[i].getAttribute('data-polity-title') || '').trim();
      if (!t) continue;
      if (t === mapTitle) return t;
      if (!fidMatch && targetFid && normalizeFactionId(t, state.currentYear) === targetFid) {
        fidMatch = t;
      }
    }
    return fidMatch || mapTitle;
  }

  function syncMapPolityFocus(mapTitle) {
    const targetFid = mapTitle ? normalizeFactionId(mapTitle, state.currentYear) || '' : '';
    const upstreamTitle = mapTitle ? resolveLiveUpstreamPolityTitle(mapTitle, targetFid) : null;
    const app = getAtlasApp();
    if (app && typeof app._setPolityFocus === 'function') {
      try {
        app._setPolityFocus(upstreamTitle);
      } catch (_) {}
    }

    const baseGrp = document.getElementById('tongjian-base-territory');
    if (!baseGrp) return;
    if (!mapTitle) {
      baseGrp.classList.remove('has-polity-focus');
      baseGrp.removeAttribute('data-focus-polity');
      baseGrp.removeAttribute('data-focus-faction-id');
      baseGrp.querySelectorAll('.is-focused').forEach((el) => el.classList.remove('is-focused'));
      if (window.TongjianOverlay && typeof window.TongjianOverlay.syncFocusMask === 'function') {
        window.TongjianOverlay.syncFocusMask();
      }
      return;
    }
    baseGrp.classList.add('has-polity-focus');
    baseGrp.setAttribute('data-focus-polity', mapTitle);
    baseGrp.setAttribute('data-focus-faction-id', targetFid);
    baseGrp.querySelectorAll('.polity-shape').forEach((el) => {
      const owner = (
        el.getAttribute('data-faction') ||
        (el.classList.contains('is-phase-before')
          ? el.getAttribute('data-from')
          : el.getAttribute('data-to')) ||
        el.getAttribute('data-to') ||
        ''
      ).trim();
      const ownerFid = normalizeFactionId(owner, state.currentYear) || '';
      const matched = Boolean((targetFid && ownerFid && ownerFid === targetFid) || owner === mapTitle);
      el.classList.toggle('is-focused', matched);
    });
    if (window.TongjianOverlay && typeof window.TongjianOverlay.syncFocusMask === 'function') {
      window.TongjianOverlay.syncFocusMask();
    }
  }

  function resyncMapPolityFocus() {
    if (state.viewMode === 'faction' && state.activeRecord) {
      syncMapPolityFocus(state.activeRecord.mapTitle || null);
      return true;
    }
    const baseGrp = typeof document !== 'undefined' ? document.getElementById('tongjian-base-territory') : null;
    if (baseGrp && baseGrp.classList.contains('has-polity-focus')) {
      syncMapPolityFocus(null);
    }
    return false;
  }

  function setMode(mode, options = {}) {
    const nextMode = mode === 'faction' ? 'faction' : 'reader';
    const readerScroll = document.getElementById('tj-reader-scroll');
    const prevMode = state.viewMode;

    // Capture original reader scrollTop ONLY when leaving reader mode (never overwrite during consecutive faction clicks!)
    if (prevMode === 'reader' && nextMode === 'faction' && readerScroll) {
      state.savedReaderScrollTop = readerScroll.scrollTop;
      if (state.els.view) {
        state.els.view.setAttribute('data-saved-scroll', String(state.savedReaderScrollTop));
      }
      if (state.els.panel) {
        state.els.panel.setAttribute('data-saved-scroll', String(state.savedReaderScrollTop));
      }
    }

    state.viewMode = nextMode;
    syncModeTabsUi();

    if (nextMode === 'reader') {
      syncMapPolityFocus(null);

      if (options.restoreScroll !== false && readerScroll) {
        const targetScroll = state.savedReaderScrollTop;
        readerScroll.scrollTop = targetScroll;
        const syncRestoredAttr = () => {
          const val = String(readerScroll.scrollTop);
          if (state.els.view) state.els.view.setAttribute('data-restored-scroll', val);
          if (state.els.panel) state.els.panel.setAttribute('data-restored-scroll', val);
        };
        syncRestoredAttr();
        if (typeof requestAnimationFrame === 'function') {
          requestAnimationFrame(() => {
            if (state.viewMode === 'reader') {
              readerScroll.scrollTop = targetScroll;
              syncRestoredAttr();
            }
          });
        }
      }
    }
  }

  function renderFactionView(record) {
    const {
      view,
      facHero,
      facName,
      facSpan,
      facMeta,
      facSummary,
      countJsbm,
      countGen,
      paneJsbm,
      paneGen,
    } = state.els;
    if (!view || !record) return;

    const app = getAtlasApp();
    const desc = resolveUpstreamPolityDesc(record, state.currentYear);
    const eraMeta = getEraContextualPolityMeta(record.factionId, state.currentYear);
    state.activePolityDesc = desc;

    view.style.setProperty('--tj-faction-tint', record.tint || '#3d3934');
    if (facHero) facHero.style.setProperty('--tj-faction-tint', record.tint || '#3d3934');

    const titleText =
      (eraMeta && eraMeta.displayTitle) ||
      (record.matched ? record.displayTitle : (desc && desc.zh) || record.displayTitle);
    if (facName) facName.textContent = titleText;

    if (facSpan) {
      facSpan.textContent = eraMeta
        ? eraMeta.spanText
        : desc && Number.isInteger(desc.from) && Number.isInteger(desc.to)
          ? formatYearSpan(desc.from, desc.to)
          : `当前年份：${formatYearShort(state.currentYear)}`;
    }

    if (facMeta) {
      const parts = [];
      const seat = (eraMeta && eraMeta.seatZh) || (desc && desc.seatZh);
      if (seat) parts.push(`都城：${seat}`);
      parts.push(`当前定位：${formatYearShort(state.currentYear)}`);
      facMeta.textContent = parts.join(' · ');
    }

    if (facSummary) {
      const sum = (eraMeta && eraMeta.summaryZh) || (desc && desc.summaryZh) || '';
      facSummary.textContent = sum;
      facSummary.style.display = sum ? 'block' : 'none';
    }

    // ---- Sub-tab 1: 《通鉴纪事本末》 ----
    const ranked = rankJishibenmoForYear(record.jishibenmo, state.currentYear);
    if (countJsbm) countJsbm.textContent = String(ranked.length);

    if (paneJsbm) {
      let html = '';
      if (record.degraded) {
        html += `<div class="tj-fac-notice">${escapeHtml(record.degradedNotice)}</div>`;
      }
      if (ranked.length) {
        for (let i = 0; i < ranked.length; i++) {
          const item = ranked[i];
          const badgeClass =
            item.relation === 'current'
              ? 'is-current'
              : item.relation === 'past'
                ? 'is-past'
                : 'is-future';
          const badgeText =
            item.relation === 'current'
              ? '当世本末'
              : item.relation === 'past'
                ? '前事渊源'
                : '后世演变';

          const beatsHtml = (Array.isArray(item.relatedBeatIds) ? item.relatedBeatIds : [])
            .map((bid) => {
              const meta = resolveBeatLabel(bid);
              const yrPrefix = Number.isInteger(meta.year) ? `${formatYearShort(meta.year)} · ` : '';
              return `<button type="button" class="tj-beat-jump-btn" data-jump-beat="${escapeHtml(bid)}">跳至正文：${escapeHtml(yrPrefix + meta.title)} ↗</button>`;
            })
            .join('');

          html += [
            `<article class="tj-jsbm-card${item.isCurrent ? ' is-current-era' : ''}" data-jsbm-idx="${i}">`,
            '  <div class="tj-jsbm-head">',
            `    <h3 class="tj-jsbm-title">${escapeHtml(item.title)}</h3>`,
            `    <span class="tj-jsbm-badge ${badgeClass}">${badgeText}</span>`,
            '  </div>',
            `  <div class="tj-jsbm-span">${escapeHtml(formatYearSpan(item.yearStart, item.yearEnd))}</div>`,
            `  <p class="tj-jsbm-summary">${escapeHtml(item.summary)}</p>`,
            beatsHtml ? `  <div class="tj-jsbm-beats">${beatsHtml}</div>` : '',
            '</article>',
          ].join('\n');
        }
      } else if (desc && app && typeof app._polityEvents === 'function') {
        // Graceful fallback: surface upstream chronicle events if available
        let events = [];
        try {
          events = app._polityEvents(desc) || [];
        } catch (_) {}
        if (events.length) {
          html += '<div class="tj-jsbm-card">';
          html += '<div class="tj-jsbm-head"><h3 class="tj-jsbm-title">上游编年大事参考</h3><span class="tj-jsbm-badge is-past">回退数据</span></div>';
          html += events
            .slice(0, 6)
            .map((ev) => {
              const headline = ev.milestone
                ? ev.milestone.headline
                : (ev.landmark && ev.landmark.zh) || '';
              return `<div class="tj-jsbm-summary"><strong>${escapeHtml(formatYearShort(ev.year))}</strong>：${escapeHtml(headline)}</div>`;
            })
            .join('');
          html += '</div>';
        }
      }
      paneJsbm.innerHTML = html;
    }

    // ---- Sub-tab 2: 君主世系谱（复用 js/atlas_genealogy.js） ----
    let polityMonarchs = [];
    let rulersString = '';
    let stages = [];
    if (desc && app) {
      if (typeof app._getPolityMonarchs === 'function') {
        try {
          polityMonarchs = app._getPolityMonarchs(desc) || [];
        } catch (_) {}
      }
      if (!polityMonarchs.length && typeof app._polityRulers === 'function') {
        try {
          rulersString = app._polityRulers(desc) || '';
        } catch (_) {}
      }
      if (typeof app._polityStages === 'function') {
        try {
          stages = app._polityStages(desc) || [];
        } catch (_) {}
      }
    }
    if (!rulersString && desc && desc.rulersZh) {
      rulersString = desc.rulersZh;
    }

    const resolvedGenealogyKey =
      (desc && desc.key && ZHANGUO_REIGN_TABLE[desc.key] ? desc.key : null) ||
      record.genealogyKey ||
      (desc && desc.key) ||
      null;

    const timeline = buildGenealogyTimeline({
      polityMonarchs,
      rulersString,
      genealogyKey: resolvedGenealogyKey,
      currentYear: state.currentYear,
    });

    if (countGen) countGen.textContent = String(timeline.length);

    if (paneGen) {
      let genHtml = '';
      const sourceLabel = timeline.length
        ? timeline[0].source === 'atlas_genealogy_spans'
          ? '数据来源：atlas_genealogy.js（编年帝系）'
          : timeline[0].source === 'atlas_genealogy_rulers'
            ? '数据来源：atlas_genealogy.js · 政权帝系谱'
            : '数据来源：通鉴世系纪年'
        : '数据来源：atlas_genealogy.js';

      genHtml += `<div class="tj-gen-source"><span>${escapeHtml(sourceLabel)}</span><span>点击君主可跳至即位年</span></div>`;

      if (timeline.length) {
        genHtml += '<ol class="tj-gen-list">';
        for (let i = 0; i < timeline.length; i++) {
          const r = timeline[i];
          const canJump = Number.isInteger(r.from) && r.from !== 0;
          const spanStr =
            Number.isInteger(r.from) && Number.isInteger(r.to) ? formatYearSpan(r.from, r.to) : '';
          genHtml += [
            `<li class="tj-gen-item${r.isCurrent ? ' is-current' : ''}${canJump ? ' is-clickable' : ''}"${canJump ? ` data-ruler-year="${r.from}"` : ''} data-ruler-name="${escapeHtml(r.name)}">`,
            '  <div class="tj-gen-row">',
            `    <span class="tj-gen-name">${escapeHtml(r.name)}${r.isCurrent ? '<span class="tj-gen-current-tag">当世在位</span>' : ''}</span>`,
            spanStr ? `    <span class="tj-gen-years">${escapeHtml(spanStr)}</span>` : '',
            '  </div>',
            r.note ? `  <p class="tj-gen-note">${escapeHtml(r.note)}</p>` : '',
            '</li>',
          ].join('\n');
        }
        genHtml += '</ol>';
      } else {
        genHtml += `<div class="tj-fac-notice">「${escapeHtml(titleText)}」暂无结构化君主世系记录。</div>`;
      }

      if (stages.length) {
        genHtml += '<div class="tj-gen-stages"><span class="tj-gen-stage-lbl">上游疆域阶段：</span>';
        genHtml += stages
          .slice(0, 6)
          .map(
            (st) =>
              `<button type="button" class="tj-gen-stage-chip" data-stage-year="${st.from}">${escapeHtml(formatYearSpan(st.from, st.to))}</button>`
          )
          .join('');
        genHtml += '</div>';
      }

      paneGen.innerHTML = genHtml;
    }

    // Update live telemetry attributes
    view.setAttribute('data-active-faction', record.factionId);
    view.setAttribute('data-active-title', titleText);
    view.setAttribute('data-degraded', String(record.degraded));
    view.setAttribute('data-jishibenmo-count', String(ranked.length));
    view.setAttribute('data-monarch-count', String(timeline.length));
    view.setAttribute('data-genealogy-source', timeline.length ? timeline[0].source : 'empty');

    const activeMonarch = timeline.find((r) => r.isCurrent);
    view.setAttribute('data-current-monarch', activeMonarch ? activeMonarch.name : '');
  }

  function openFaction(rawTitle, options = {}) {
    const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();

    const reader = getReaderApi();
    if (reader && typeof reader.getState === 'function') {
      const rs = reader.getState();
      if (Number.isInteger(rs.currentYear) && rs.currentYear !== 0) {
        state.currentYear = rs.currentYear;
      }
      if (rs.collapsed && typeof reader.setCollapsed === 'function') {
        reader.setCollapsed(false);
      }
      if (typeof reader.closeHuPopover === 'function') {
        reader.closeHuPopover();
      }
    }

    const record = resolveFactionRecord(rawTitle, state.factionsById, options.tint, state.currentYear);
    state.activeRecord = record;

    // Switch panel into faction mode (captures savedReaderScrollTop on reader -> faction transition)
    setMode('faction');
    if (options.subtab === 'genealogy' || options.subtab === 'jishibenmo') {
      setSubtab(options.subtab);
    } else if (options.keepSubtab !== true) {
      setSubtab('jishibenmo');
    }

    renderFactionView(record);

    // Subtle visual highlight of the selected polity across both upstream & Tongjian base layers
    syncMapPolityFocus(record.mapTitle || null);

    const t1 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    state.lastOpenMs = Number((t1 - t0).toFixed(3));
    if (state.els.view) {
      state.els.view.setAttribute('data-open-ms', String(state.lastOpenMs));
    }

    // Lazily hydrate beats_index.json & upstream genealogy/lore detail on demand instead of contending with initial boot
    ensureBeatsIndexHydratedForFaction(record);
    ensureUpstreamGenealogyHydrated(record);

    window.dispatchEvent(
      new CustomEvent('tongjian:faction-open', {
        detail: {
          factionId: record.factionId,
          title: record.displayTitle,
          rawTitle: record.rawTitle,
          year: state.currentYear,
          degraded: record.degraded,
          openMs: state.lastOpenMs,
        },
      })
    );

    return {
      record,
      openMs: state.lastOpenMs,
    };
  }

  function closeFaction() {
    setMode('reader', { restoreScroll: true });
    window.dispatchEvent(
      new CustomEvent('tongjian:faction-close', {
        detail: {
          restoredScrollTop: state.savedReaderScrollTop,
        },
      })
    );
  }

  function renderBacklinkBar() {
    const { backlinkBar, backlinkBtn, backlinkText, backlinkDepth, backlinkVia, panel } = state.els;
    if (!backlinkBar) return;
    const depth = state.jumpHistory.length;
    if (panel) panel.setAttribute('data-backlink-depth', String(depth));
    if (!depth) {
      backlinkBar.classList.add('is-hidden');
      backlinkBar.setAttribute('data-has-backlink', 'false');
      backlinkBar.setAttribute('data-origin-beat-id', '');
      return;
    }

    const top = state.jumpHistory[depth - 1];
    const yrLabel = formatYearShort(top.year);
    const shortTitle = top.title && top.title.length > 14 ? `${top.title.slice(0, 14)}…` : top.title || top.beatId;
    if (backlinkText) {
      backlinkText.textContent = `↩ 返回原阅读：${yrLabel} · ${shortTitle}`;
    }
    if (backlinkBtn) {
      backlinkBtn.title = `回到跳转前原位置：${yrLabel}「${top.title || top.beatId}」（快捷键 Alt + ←）`;
    }
    if (backlinkDepth) {
      backlinkDepth.textContent = `${depth} 步`;
      backlinkDepth.style.display = depth > 1 ? 'inline-block' : 'none';
    }
    if (backlinkVia) {
      backlinkVia.textContent = top.viaFactionTitle ? `经「${top.viaFactionTitle}」跳转` : '';
      backlinkVia.style.display = top.viaFactionTitle ? 'inline' : 'none';
    }

    backlinkBar.classList.remove('is-hidden');
    backlinkBar.setAttribute('data-has-backlink', 'true');
    backlinkBar.setAttribute('data-origin-beat-id', String(top.beatId || ''));
    backlinkBar.setAttribute('data-origin-year', String(top.year || ''));
  }

  function restoreScrollPosition(targetScroll) {
    const readerScroll = document.getElementById('tj-reader-scroll');
    if (!readerScroll) return;
    const safeScroll = Number.isFinite(targetScroll) && targetScroll >= 0 ? targetScroll : 0;
    readerScroll.scrollTop = safeScroll;
    const syncAttr = () => {
      const val = String(readerScroll.scrollTop);
      if (state.els.view) state.els.view.setAttribute('data-restored-scroll', val);
      if (state.els.panel) state.els.panel.setAttribute('data-restored-scroll', val);
    };
    syncAttr();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        if (state.viewMode === 'reader') {
          readerScroll.scrollTop = safeScroll;
          syncAttr();
        }
      });
    }
  }

  function captureCurrentOrigin(targetBeatId) {
    const reader = getReaderApi();
    const rs = reader && typeof reader.getState === 'function' ? reader.getState() : null;
    const curBeat =
      (rs && rs.currentBeat) ||
      (Array.isArray(state.currentBeats)
        ? state.currentBeats.find((b) => b && b.id === state.currentBeatId)
        : null);
    if (!curBeat || !curBeat.id) return null;

    const readerScroll = document.getElementById('tj-reader-scroll');
    const scrollTop =
      state.viewMode === 'faction'
        ? state.savedReaderScrollTop
        : readerScroll
          ? readerScroll.scrollTop
          : 0;

    const volumeNumber = (rs && rs.volumeNumber) || state.currentVolumeNumber || curBeat.volume || 1;
    const volumeTitle = (rs && rs.volumeTitle) || state.currentVolumeTitle || `资治通鉴 · 卷${volumeNumber}`;
    const volumeData =
      Array.isArray(state.currentBeats) && state.currentBeats.length
        ? {
            volume: volumeNumber,
            title: volumeTitle,
            beats: state.currentBeats.slice(),
          }
        : null;

    return {
      beatId: curBeat.id,
      beatIndex: rs && Number.isInteger(rs.currentIndex) ? rs.currentIndex : state.currentBeatIndex,
      year: curBeat.year,
      title: curBeat.title,
      volumeNumber,
      volumeTitle,
      volumeData,
      scrollTop,
      viaFactionId: state.activeRecord ? state.activeRecord.factionId : null,
      viaFactionTitle: state.activeRecord ? state.activeRecord.displayTitle : null,
      targetBeatId: targetBeatId || null,
    };
  }

  function returnToPreviousOrigin() {
    state.jumpSeq += 1;
    const origin = popJumpHistory(state.jumpHistory);
    renderBacklinkBar();
    if (!origin) return false;

    const reader = getReaderApi();
    if (!reader) return false;

    setMode('reader', { restoreScroll: false });

    // 1. Origin beat is in currently loaded volume
    if (Array.isArray(state.currentBeats)) {
      const idx = state.currentBeats.findIndex((b) => b && b.id === origin.beatId);
      if (idx >= 0) {
        reader.selectBeat(idx);
        restoreScrollPosition(origin.scrollTop);
        window.dispatchEvent(
          new CustomEvent('tongjian:backlink-return', {
            detail: { origin, remainingDepth: state.jumpHistory.length },
          })
        );
        return true;
      }
    }

    // 2. Restore cross-volume origin instantaneously from saved volumeData snapshot
    if (origin.volumeData && Array.isArray(origin.volumeData.beats) && origin.volumeData.beats.length) {
      state.jumpSeq += 1;
      const targetIdx = Math.max(
        0,
        origin.volumeData.beats.findIndex((b) => b && b.id === origin.beatId)
      );
      reader.loadVolume(origin.volumeData, { initialIndex: targetIdx, syncMap: true });
      restoreScrollPosition(origin.scrollTop);
      window.dispatchEvent(
        new CustomEvent('tongjian:backlink-return', {
          detail: { origin, remainingDepth: state.jumpHistory.length },
        })
      );
      return true;
    }

    // 3. Fallback: load built-in volume URL via reader.loadVolumeByUrl with sequence lock
    const volUrl = resolveVolumeUrlForBeatId(origin.beatId);
    if (volUrl && typeof reader.loadVolumeByUrl === 'function') {
      const seq = ++state.jumpSeq;
      reader
        .loadVolumeByUrl(volUrl, { targetBeatId: origin.beatId, syncMap: true })
        .then((ok) => {
          if (!ok || seq !== state.jumpSeq) return;
          restoreScrollPosition(origin.scrollTop);
          window.dispatchEvent(
            new CustomEvent('tongjian:backlink-return', {
              detail: { origin, remainingDepth: state.jumpHistory.length },
            })
          );
        })
        .catch(() => {});
      return true;
    }

    return false;
  }

  function clearJumpHistory() {
    state.jumpHistory.length = 0;
    renderBacklinkBar();
  }

  function jumpToBeatById(beatId) {
    if (!beatId) return false;
    const reader = getReaderApi();
    if (!reader) return false;

    const origin = captureCurrentOrigin(beatId);

    // Clicking the link for the beat we are ALREADY reading simply closes Faction Wiki & restores scroll
    if (origin && origin.beatId === beatId) {
      closeFaction();
      return true;
    }

    // 1. Check current loaded volume first
    if (Array.isArray(state.currentBeats)) {
      const idx = state.currentBeats.findIndex((b) => b && b.id === beatId);
      if (idx >= 0) {
        state.jumpSeq += 1;
        if (origin) {
          pushJumpHistory(state.jumpHistory, origin);
          renderBacklinkBar();
        }
        setMode('reader', { restoreScroll: false });
        reader.selectBeat(idx);
        return true;
      }
    }

    // 2. Load the matching built-in volume via reader.loadVolumeByUrl with sequence lock
    const volUrl = resolveVolumeUrlForBeatId(beatId);
    if (volUrl && typeof reader.loadVolumeByUrl === 'function') {
      const seq = ++state.jumpSeq;
      reader
        .loadVolumeByUrl(volUrl, { targetBeatId: beatId, syncMap: true })
        .then((ok) => {
          if (!ok || seq !== state.jumpSeq) return;
          if (origin) {
            pushJumpHistory(state.jumpHistory, origin);
            renderBacklinkBar();
          }
          setMode('reader', { restoreScroll: false });
        })
        .catch(() => {});
      return true;
    }

    return false;
  }

  /**
   * Detect polity title from a pointer/click event on #atlas-svg.
   * Respects higher-priority interactive elements (cities, Tongjian place markers, milestones)
   * and prioritizes our event-driven #tongjian-base-territory over clipped upstream #grp-polities.
   */
  function extractPolityFromMapEvent(e) {
    if (!e) return null;
    const hasCoords =
      typeof e.clientX === 'number' &&
      typeof e.clientY === 'number' &&
      (e.clientX !== 0 || e.clientY !== 0);

    const stack =
      hasCoords && typeof document.elementsFromPoint === 'function'
        ? document.elementsFromPoint(e.clientX, e.clientY)
        : e.target
          ? [e.target]
          : [];

    // Do not hijack clicks on cities, Tongjian place markers, milestones, corridors, or journey pins
    for (let i = 0; i < stack.length; i++) {
      const el = stack[i];
      if (!el || !el.closest) continue;
      if (
        el.closest(
          '.tj-ov-place, .settlement-node, .milestone-pin, .journey-node, .corridor-node, .corridor-hit'
        )
      ) {
        return null;
      }
      if (el.id === 'atlas-svg') break;
    }

    // Priority 1: Event-driven native base territory layer (#tongjian-base-territory)
    for (let i = 0; i < stack.length; i++) {
      const el = stack[i];
      if (!el || !el.closest) continue;
      const baseShape = el.closest('#tongjian-base-territory .polity-shape');
      if (baseShape) {
        const raw =
          baseShape.getAttribute('data-faction') ||
          (baseShape.classList.contains('is-phase-before')
            ? baseShape.getAttribute('data-from')
            : baseShape.getAttribute('data-to')) ||
          baseShape.getAttribute('data-to') ||
          baseShape.getAttribute('data-from');
        if (raw) {
          return {
            title: raw.trim(),
            tint: baseShape.getAttribute('fill') || undefined,
            source: 'tongjian-base-territory',
          };
        }
      }
    }

    // Priority 2: Upstream polity captions & polygons (#grp-polity-labels / #grp-polities)
    for (let i = 0; i < stack.length; i++) {
      const el = stack[i];
      if (!el || !el.closest) continue;
      const polEl = el.closest(
        '#grp-polities .polity-shape, #grp-polity-labels .polity-caption'
      );
      if (polEl) {
        const title =
          (polEl.dataset && polEl.dataset.polityTitle) ||
          polEl.getAttribute('data-polity-title');
        if (title) {
          return {
            title: title.trim(),
            tint: polEl.getAttribute('fill') || undefined,
            source: 'grp-polities',
          };
        }
      }
    }

    // Priority 3: Direct synthetic click on .polity-shape / .polity-caption (e.g. unit/automated DOM click)
    if (e.target && e.target.closest) {
      const direct = e.target.closest('.polity-shape, .polity-caption');
      if (direct) {
        const title =
          direct.getAttribute('data-faction') ||
          (direct.classList.contains('is-phase-before')
            ? direct.getAttribute('data-from')
            : direct.getAttribute('data-to')) ||
          (direct.dataset && direct.dataset.polityTitle) ||
          direct.getAttribute('data-polity-title');
        if (title) {
          return {
            title: title.trim(),
            tint: direct.getAttribute('fill') || undefined,
            source: 'direct-target',
          };
        }
      }
    }

    return null;
  }

  function buildDom() {
    const panel = document.getElementById('tj-reader-panel');
    const header = document.getElementById('tj-drag-handle');
    const footer = panel ? panel.querySelector('.tj-panel-footer') : null;
    if (!panel || !header) return false;
    if (document.getElementById('tj-faction-view')) return true;

    // 1. Top mode-switch tab bar inside #tj-reader-panel
    const modeTabs = document.createElement('div');
    modeTabs.id = 'tj-mode-tabs';
    modeTabs.setAttribute('role', 'tablist');
    modeTabs.setAttribute('aria-label', '伴读与势力百科视图切换');
    modeTabs.innerHTML = [
      '<button id="tj-tab-reader" class="tj-mode-tab is-active" type="button" role="tab" aria-selected="true">正文伴读</button>',
      '<div id="tj-tab-faction-group" class="tj-mode-tab-group">',
      '  <button id="tj-tab-faction" class="tj-mode-tab" type="button" role="tab" aria-selected="false">',
      '    <span id="tj-tab-faction-swatch" class="tj-tab-swatch" style="display:none"></span>',
      '    <span id="tj-tab-faction-label">势力详情</span>',
      '  </button>',
      '  <button id="tj-tab-faction-close" class="tj-tab-close" type="button" title="关闭势力详情并返回原阅读位置" aria-label="关闭势力详情" style="display:none">×</button>',
      '</div>',
      '<span id="tj-mode-hint" class="tj-mode-hint">点政权看本末 · 点人名查人物志</span>',
    ].join('\n');

    header.insertAdjacentElement('afterend', modeTabs);

    // 1b. Obsidian-style Backlink Return Bar right above #tj-reader-scroll
    const readerScroll = document.getElementById('tj-reader-scroll');
    const backlinkBar = document.createElement('div');
    backlinkBar.id = 'tj-backlink-bar';
    backlinkBar.className = 'is-hidden';
    backlinkBar.setAttribute('role', 'navigation');
    backlinkBar.setAttribute('aria-label', '跳转反向链接返回栏');
    backlinkBar.setAttribute('data-has-backlink', 'false');
    backlinkBar.innerHTML = [
      '<button id="tj-backlink-return" class="tj-backlink-btn" type="button">',
      '  <span id="tj-backlink-text" class="tj-backlink-text">↩ 返回原阅读位置</span>',
      '  <span id="tj-backlink-depth" class="tj-backlink-depth" style="display:none"></span>',
      '</button>',
      '<span id="tj-backlink-via" class="tj-backlink-via"></span>',
      '<button id="tj-backlink-clear" class="tj-backlink-clear" type="button" title="清除返回记录" aria-label="清除返回记录">×</button>',
    ].join('\n');
    if (readerScroll && readerScroll.parentNode === panel) {
      panel.insertBefore(backlinkBar, readerScroll);
    } else {
      modeTabs.insertAdjacentElement('afterend', backlinkBar);
    }

    // 2. Sibling Faction Wiki drawer body inside #tj-reader-panel
    const view = document.createElement('section');
    view.id = 'tj-faction-view';
    view.setAttribute('aria-label', '势力详情与君主世系抽屉');
    view.setAttribute('data-open', 'false');
    view.setAttribute('data-subtab', 'jishibenmo');
    view.innerHTML = [
      '<div id="tj-fac-hero" class="tj-fac-hero">',
      '  <div class="tj-fac-hero-top">',
      '    <div class="tj-fac-title-group">',
      '      <h2 id="tj-fac-name" class="tj-fac-name">势力详情</h2>',
      '      <span id="tj-fac-span" class="tj-fac-span"></span>',
      '    </div>',
      '    <button id="tj-fac-back-btn" class="tj-fac-back-btn" type="button">← 返回正文</button>',
      '  </div>',
      '  <div id="tj-fac-meta" class="tj-fac-meta"></div>',
      '  <p id="tj-fac-summary" class="tj-fac-summary"></p>',
      '</div>',
      '<div class="tj-fac-subtabs" role="tablist" aria-label="势力百科子页签">',
      '  <button id="tj-subtab-jishibenmo" class="tj-fac-subtab is-active" type="button" role="tab" aria-selected="true" data-subtab="jishibenmo">',
      '    <span>通鉴纪事本末</span>',
      '    <span id="tj-count-jishibenmo" class="tj-subtab-count">0</span>',
      '  </button>',
      '  <button id="tj-subtab-genealogy" class="tj-fac-subtab" type="button" role="tab" aria-selected="false" data-subtab="genealogy">',
      '    <span>君主世系谱</span>',
      '    <span id="tj-count-genealogy" class="tj-subtab-count">0</span>',
      '  </button>',
      '</div>',
      '<div class="tj-fac-body">',
      '  <div id="tj-pane-jishibenmo" class="tj-fac-pane" role="tabpanel"></div>',
      '  <div id="tj-pane-genealogy" class="tj-fac-pane is-hidden" role="tabpanel"></div>',
      '</div>',
    ].join('\n');

    if (footer) {
      panel.insertBefore(view, footer);
    } else {
      panel.appendChild(view);
    }

    state.els = {
      panel,
      modeTabs,
      tabReader: modeTabs.querySelector('#tj-tab-reader'),
      tabFactionGroup: modeTabs.querySelector('#tj-tab-faction-group'),
      tabFaction: modeTabs.querySelector('#tj-tab-faction'),
      tabFactionSwatch: modeTabs.querySelector('#tj-tab-faction-swatch'),
      tabFactionLabel: modeTabs.querySelector('#tj-tab-faction-label'),
      tabFactionClose: modeTabs.querySelector('#tj-tab-faction-close'),
      modeHint: modeTabs.querySelector('#tj-mode-hint'),
      backlinkBar,
      backlinkBtn: backlinkBar.querySelector('#tj-backlink-return'),
      backlinkText: backlinkBar.querySelector('#tj-backlink-text'),
      backlinkDepth: backlinkBar.querySelector('#tj-backlink-depth'),
      backlinkVia: backlinkBar.querySelector('#tj-backlink-via'),
      backlinkClear: backlinkBar.querySelector('#tj-backlink-clear'),
      view,
      facHero: view.querySelector('#tj-fac-hero'),
      facName: view.querySelector('#tj-fac-name'),
      facSpan: view.querySelector('#tj-fac-span'),
      facMeta: view.querySelector('#tj-fac-meta'),
      facSummary: view.querySelector('#tj-fac-summary'),
      btnBack: view.querySelector('#tj-fac-back-btn'),
      subtabJsbm: view.querySelector('#tj-subtab-jishibenmo'),
      subtabGen: view.querySelector('#tj-subtab-genealogy'),
      countJsbm: view.querySelector('#tj-count-jishibenmo'),
      countGen: view.querySelector('#tj-count-genealogy'),
      paneJsbm: view.querySelector('#tj-pane-jishibenmo'),
      paneGen: view.querySelector('#tj-pane-genealogy'),
    };

    syncModeTabsUi();
    return true;
  }

  function bindEvents() {
    const {
      tabReader,
      tabFaction,
      tabFactionClose,
      backlinkBtn,
      backlinkClear,
      btnBack,
      subtabJsbm,
      subtabGen,
      paneJsbm,
      paneGen,
    } = state.els;

    if (backlinkBtn) {
      backlinkBtn.addEventListener('click', () => returnToPreviousOrigin());
    }
    if (backlinkClear) {
      backlinkClear.addEventListener('click', () => clearJumpHistory());
    }

    tabReader.addEventListener('click', () => {
      if (state.viewMode !== 'reader') closeFaction();
    });

    tabFactionClose.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeFaction();
    });

    tabFaction.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('#tj-tab-faction-close')) return;
      if (state.activeRecord) {
        if (state.viewMode !== 'faction') {
          setMode('faction');
          renderFactionView(state.activeRecord);
          resyncMapPolityFocus();
        }
      } else {
        // Default to active beat's primary territory/arrow faction (falling back to Qin)
        let defaultFaction = '秦';
        const curBeat = Array.isArray(state.currentBeats)
          ? state.currentBeats.find((b) => b && b.id === state.currentBeatId)
          : null;
        if (curBeat && Array.isArray(curBeat.territoryPatches) && curBeat.territoryPatches.length) {
          defaultFaction = curBeat.territoryPatches[0].toFaction || defaultFaction;
        } else if (curBeat && Array.isArray(curBeat.arrows) && curBeat.arrows.length) {
          defaultFaction = curBeat.arrows[0].faction || defaultFaction;
        }
        openFaction(defaultFaction);
      }
    });

    btnBack.addEventListener('click', () => closeFaction());
    subtabJsbm.addEventListener('click', () => setSubtab('jishibenmo'));
    subtabGen.addEventListener('click', () => setSubtab('genealogy'));

    // Delegate Beat Jump clicks inside Sub-tab 1 (通鉴纪事本末)
    paneJsbm.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest && e.target.closest('[data-jump-beat]');
      if (!btn) return;
      const beatId = btn.getAttribute('data-jump-beat');
      if (beatId) jumpToBeatById(beatId);
    });

    // Delegate Ruler / Stage year jumps inside Sub-tab 2 (君主世系谱)
    paneGen.addEventListener('click', (e) => {
      const stageBtn = e.target && e.target.closest && e.target.closest('[data-stage-year]');
      if (stageBtn) {
        const y = Number(stageBtn.getAttribute('data-stage-year'));
        const reader = getReaderApi();
        if (reader && Number.isInteger(y) && y !== 0) {
          reader.setYear(y, { syncMap: true });
        }
        return;
      }

      const rulerItem = e.target && e.target.closest && e.target.closest('[data-ruler-year]');
      if (rulerItem) {
        const y = Number(rulerItem.getAttribute('data-ruler-year'));
        const reader = getReaderApi();
        if (reader && Number.isInteger(y) && y !== 0) {
          reader.setYear(y, { syncMap: true });
        }
      }
    });

    // Keep Faction Wiki synced with Tongjian year / beat changes
    window.addEventListener('tongjian:beat-change', (ev) => {
      const d = ev && ev.detail;
      if (!d) return;
      if (Array.isArray(d.beats)) state.currentBeats = d.beats;
      if (d.beat && d.beat.id) state.currentBeatId = d.beat.id;
      if (Number.isInteger(d.index)) state.currentBeatIndex = d.index;
      const reader = getReaderApi();
      if (reader && typeof reader.getState === 'function') {
        const rs = reader.getState();
        if (Number.isInteger(rs.volumeNumber)) state.currentVolumeNumber = rs.volumeNumber;
        if (rs.volumeTitle) state.currentVolumeTitle = rs.volumeTitle;
      }
      const yr =
        (Number.isInteger(d.year) && d.year !== 0 && d.year) ||
        (d.beat && Number.isInteger(d.beat.year) && d.beat.year !== 0 && d.beat.year) ||
        null;
      if (yr) {
        state.currentYear = yr;
        if (state.viewMode === 'faction' && state.activeRecord) {
          renderFactionView(state.activeRecord);
        }
      }
      if (state.viewMode === 'faction' && state.activeRecord) {
        resyncMapPolityFocus();
      }
    });

    window.addEventListener('tongjian:year-change', (ev) => {
      const d = ev && ev.detail;
      if (d && Number.isInteger(d.year) && d.year !== 0) {
        state.currentYear = d.year;
        if (state.viewMode === 'faction' && state.activeRecord) {
          renderFactionView(state.activeRecord);
          resyncMapPolityFocus();
        }
      }
    });

    window.addEventListener('tongjian:person-open', () => {
      if (state.viewMode === 'faction') {
        setMode('reader', { restoreScroll: false });
      }
    });

    // Escape closes Faction Wiki tab; Alt + ArrowLeft returns to Obsidian-style backlink origin
    window.addEventListener('keydown', (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.key === 'ArrowLeft') {
        if (state.jumpHistory.length > 0 && state.viewMode === 'reader') {
          e.preventDefault();
          e.stopPropagation();
          returnToPreviousOrigin();
          return;
        }
      }
      if (e.key !== 'Escape') return;
      if (state.viewMode !== 'faction') return;
      if (document.body.classList.contains('tj-picking-coord')) return;
      const impDrawer = document.getElementById('tj-import-drawer');
      if (impDrawer && !impDrawer.classList.contains('is-hidden')) return;
      closeFaction();
    });

    // Bind map polygon clicks cleanly on #atlas-svg (distinguishing real click from map drag)
    const svg = document.getElementById('atlas-svg');
    if (svg) {
      svg.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
        state.lastPointerDown = { x: e.clientX, y: e.clientY, time: Date.now() };
      });

      const handleMapActivation = (e, isSyntheticClick) => {
        if (document.body.classList.contains('tj-picking-coord')) return;
        const app = getAtlasApp();
        if (app && app.challenge) return;
        if (app && app._annotActiveTool && app._annotActiveTool !== 'pan') return;

        const now = Date.now();
        // Ignore drags (> 6px pointer movement) and any trailing synthetic click right after a drag
        if (!isSyntheticClick && state.lastPointerDown) {
          const dist = Math.hypot(
            e.clientX - state.lastPointerDown.x,
            e.clientY - state.lastPointerDown.y
          );
          if (dist > 6) {
            state.lastDragEndAt = now;
            return;
          }
        }
        if (isSyntheticClick && now - state.lastDragEndAt < 280) return;

        // Dedupe pointerup + immediate click pair
        if (now - state.lastMapOpenAt < 180) return;

        const hit = extractPolityFromMapEvent(e);
        if (!hit || !hit.title) return;

        state.lastMapOpenAt = now;
        openFaction(hit.title, { tint: hit.tint, keepSubtab: false });
      };

      svg.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse' && typeof e.button === 'number' && e.button !== 0) return;
        handleMapActivation(e, false);
        state.lastPointerDown = null;
      });

      svg.addEventListener('click', (e) => {
        handleMapActivation(e, true);
      });
    }

    // Intercept #map-key legend swatch clicks in capture phase so clicking Qin/Chu/Zhao in legend
    // opens Tongjian's Faction Wiki drawer instead of updating the hidden upstream #chronicle-pane
    document.addEventListener(
      'click',
      (e) => {
        if (!document.body.classList.contains('tj-studio-active')) return;
        if (document.body.classList.contains('tj-picking-coord')) return;
        const entry = e.target && e.target.closest && e.target.closest('#map-key .key-entry');
        if (!entry || entry.classList.contains('key-neighbor-entry')) return;
        const label = (entry.textContent || '').trim();
        if (!label) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        openFaction(label, { keepSubtab: false });
      },
      true
    );
  }

  function mount(options = {}) {
    if (state.mounted || typeof document === 'undefined') return;
    if (typeof window !== 'undefined' && window.__ATLAS_GUARD_BLOCKED) return;

    injectStyles();

    const tryMount = (attempt) => {
      if (state.mounted) return;
      if (buildDom()) {
        state.mounted = true;
        const reader = getReaderApi();
        if (reader && typeof reader.getState === 'function') {
          const rs = reader.getState();
          if (Number.isInteger(rs.currentYear) && rs.currentYear !== 0) {
            state.currentYear = rs.currentYear;
          }
          if (Number.isInteger(rs.volumeNumber)) {
            state.currentVolumeNumber = rs.volumeNumber;
          }
          if (rs.volumeTitle) {
            state.currentVolumeTitle = rs.volumeTitle;
          }
          if (rs.currentBeat && rs.currentBeat.id) {
            state.currentBeatId = rs.currentBeat.id;
            state.currentBeatIndex = Number.isInteger(rs.currentIndex) ? rs.currentIndex : 0;
          }
          if (typeof reader.getBeats === 'function') {
            const existingBeats = reader.getBeats();
            if (Array.isArray(existingBeats) && existingBeats.length) {
              state.currentBeats = existingBeats;
            }
          }
        }
        bindEvents();
        loadFactionsData(options.factionsUrl || DEFAULT_FACTIONS_URL);
        return;
      }
      if (attempt < 40) {
        setTimeout(() => tryMount(attempt + 1), 60);
      }
    };

    tryMount(0);
  }

  return {
    // Pure helpers (unit-testable in Node)
    FACTION_TINTS,
    CANONICAL_MAP_TITLES,
    KNOWN_GENEALOGY_KEYS,
    FACTION_ALIAS_TABLE,
    ZHANGUO_REIGN_TABLE,
    escapeHtml,
    formatYearShort,
    formatYearSpan,
    formatFallbackBeatLabel,
    resolveVolumeUrlForBeatId,
    normalizeFactionId,
    getEraContextualPolityMeta,
    resolveFactionRecord,
    rankJishibenmoForYear,
    buildGenealogyTimeline,
    pushJumpHistory,
    popJumpHistory,

    // Runtime API
    mount,
    openFaction,
    closeFaction,
    resyncMapPolityFocus,
    setMode,
    setSubtab,
    jumpToBeatById,
    returnToPreviousOrigin,
    clearJumpHistory,
    getFactions: () => Array.from(state.factionsById.values()),
    getState: () => ({
      mounted: state.mounted,
      factionsLoaded: state.factionsLoaded,
      factionCount: state.factionsById.size,
      viewMode: state.viewMode,
      activeSubtab: state.activeSubtab,
      activeFactionId: state.activeRecord ? state.activeRecord.factionId : null,
      activeTitle: state.activeRecord ? state.activeRecord.displayTitle : null,
      currentYear: state.currentYear,
      savedReaderScrollTop: state.savedReaderScrollTop,
      jumpHistoryDepth: state.jumpHistory.length,
      lastOpenMs: state.lastOpenMs,
    }),
  };
});
