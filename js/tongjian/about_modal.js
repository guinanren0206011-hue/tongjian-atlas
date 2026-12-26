/**
 * Tongjian Atlas Studio — Native In-Site About, Usage Guide & Attribution Modal
 * Pure zero-dependency UMD module:
 *   - Browser: intercepts #lnk-tj-about and #lnk-tj-disclaimer-about to open #tj-about-modal in-site,
 *     synced with TongjianReader locale hooks (zh / zh-tw / en), exports window.TongjianAboutModal
 *   - Node.js: exports pure helpers (renderModalInnerHtml, resolveLocale, getLocaleCopy, escapeHtml)
 */
(function (root, factory) {
  const exported = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = exported;
  } else {
    const prevModal = root.TongjianAboutModal;
    const prevLocale =
      prevModal && typeof prevModal.getState === 'function' && prevModal.getState()
        ? prevModal.getState().locale
        : null;
    root.TongjianAboutModal = exported;
    if (typeof document !== 'undefined') {
      const bootstrap = () => {
        exported.mount();
        if (prevLocale) exported.setLocale(prevLocale);
      };
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
      } else {
        bootstrap();
      }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const CATALOG_DATA =
    typeof module === 'object' && module.exports
      ? require('./catalog_data.js')
      : (root && root.TongjianCatalogData) || null;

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

  function formatSpanZh(start, end) {
    if (!Number.isInteger(start) || !Number.isInteger(end)) return '';
    const s = start < 0 ? `公元前 ${-start}` : `公元 ${start}`;
    const e = end < 0 ? `前 ${-end} 年` : `${end} 年`;
    return `${s}—${e}`;
  }

  function formatSpanEn(start, end) {
    if (!Number.isInteger(start) || !Number.isInteger(end)) return '';
    if (start < 0 && end < 0) return `${-start}–${-end} BCE`;
    if (start > 0 && end > 0) return `${start}–${end} CE`;
    return `${start < 0 ? `${-start} BCE` : `${start} CE`}–${end < 0 ? `${-end} BCE` : `${end} CE`}`;
  }

  function extractSubtitleFromTitle(title) {
    if (typeof title !== 'string' || !title.trim()) return '';
    const parts = title
      .split(/[·・]/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length >= 2 ? parts[parts.length - 1] : parts[0] || '';
  }

  function toTwChronicleLabel(raw) {
    return String(raw || '')
      .replace(/纪/g, '紀')
      .replace(/汉/g, '漢')
      .replace(/齐/g, '齊')
      .replace(/赵/g, '趙')
      .replace(/韩/g, '韓')
      .replace(/晋/g, '晉')
      .replace(/国/g, '國');
  }

  function formatVolumeDetail(v, loc) {
    const beats = Number.isFinite(v && v.beatCount) ? v.beatCount : 0;
    const notes = Number.isFinite(v && v.huNoteCount) ? v.huNoteCount : 0;
    const raw =
      loc === 'en'
        ? v && v.aboutDetailEn
        : loc === 'zh-tw'
          ? (v && (v.aboutDetailTw || v.aboutDetailZh))
          : v && v.aboutDetailZh;
    const prefix =
      loc === 'en'
        ? `${beats} annual beats, ${notes} Hu Sanxing commentaries, and paragraph-aligned translations`
        : loc === 'zh-tw'
          ? `完整收錄 ${beats} 個年度事件節、${notes} 條胡三省原注與逐段對齊白話譯文`
          : `完整收录 ${beats} 个年度事件节、${notes} 条胡三省原注与逐段对齐白话译文`;

    if (typeof raw === 'string' && raw.trim()) {
      const expanded = raw
        .trim()
        .replace(/\{beatCount\}/g, String(beats))
        .replace(/\{huNoteCount\}/g, String(notes));
      if (expanded.includes(String(beats)) && expanded.includes(String(notes))) {
        return expanded;
      }
      if (loc === 'en') {
        const joiner = /^[a-z]/.test(expanded) ? ' ' : ': ';
        return `${prefix}${joiner}${expanded}`;
      }
      return `${prefix}，${expanded}`;
    }

    return loc === 'en' ? `${prefix}.` : `${prefix}。`;
  }

  function buildDataItems(locale, catalogData) {
    const loc = resolveLocale(locale);
    const source = catalogData && typeof catalogData === 'object' ? catalogData : CATALOG_DATA;
    const volumes = source && Array.isArray(source.VOLUMES_CATALOG) ? source.VOLUMES_CATALOG : [];
    const stats = (source && source.STATS) || {
      volumeCount: volumes.length,
      personCount: 0,
      factionCount: 0,
    };

    const items = volumes.map((v) => {
      const volNum = Number.isInteger(v && v.volume) ? v.volume : 1;
      const volCn = formatChineseNumeral(volNum);
      const isDemo = Boolean(v && v.isDemo);

      if (loc === 'en') {
        const badge =
          (v && typeof v.badgeEn === 'string' && v.badgeEn.trim()) ||
          `Vol. ${volNum} · ${isDemo ? 'Demo' : 'Complete'}`;
        const rawSub =
          (v && typeof v.subtitleEn === 'string' && v.subtitleEn.trim()) || `Volume ${volNum}`;
        const span = formatSpanEn(v && v.yearStart, v && v.yearEnd);
        const title = span && !/[（(].*\d/.test(rawSub) ? `${rawSub} (${span})` : rawSub;
        return {
          badge,
          title,
          detail: formatVolumeDetail(v, 'en'),
        };
      }

      if (loc === 'zh-tw') {
        const badge =
          (v && typeof v.badgeTw === 'string' && v.badgeTw.trim()) ||
          `卷${volCn} · ${isDemo ? '示例版' : '完整版'}`;
        const fallbackSub = toTwChronicleLabel(extractSubtitleFromTitle(v && v.title) || `卷${volCn}`);
        const rawSub =
          (v && typeof v.subtitleTw === 'string' && v.subtitleTw.trim()) ||
          (v && typeof v.subtitleZh === 'string' && v.subtitleZh.trim()
            ? toTwChronicleLabel(v.subtitleZh.trim())
            : fallbackSub);
        const span = formatSpanZh(v && v.yearStart, v && v.yearEnd);
        const title = span && !/[（(].*\d/.test(rawSub) ? `${rawSub}（${span}）` : rawSub;
        return {
          badge,
          title,
          detail: formatVolumeDetail(v, 'zh-tw'),
        };
      }

      const badge =
        (v && typeof v.badgeZh === 'string' && v.badgeZh.trim()) ||
        `卷${volCn} · ${isDemo ? '示例版' : '完整版'}`;
      const rawSub =
        (v && typeof v.subtitleZh === 'string' && v.subtitleZh.trim()) ||
        extractSubtitleFromTitle(v && v.title) ||
        `卷${volCn}`;
      const span = formatSpanZh(v && v.yearStart, v && v.yearEnd);
      const title = span && !/[（(].*\d/.test(rawSub) ? `${rawSub}（${span}）` : rawSub;
      return {
        badge,
        title,
        detail: formatVolumeDetail(v, 'zh'),
      };
    });

    const volNums = volumes.map((v) => v && v.volume).filter((n) => Number.isInteger(n));
    const minVol = volNums.length ? Math.min.apply(null, volNums) : 1;
    const maxVol = volNums.length ? Math.max.apply(null, volNums) : 1;
    const personCount = Number.isFinite(stats.personCount) ? stats.personCount : 0;
    const factionCount = Number.isFinite(stats.factionCount) ? stats.factionCount : 0;
    const personShardLabel =
      source && Array.isArray(source.PERSON_REGISTRIES) && source.PERSON_REGISTRIES.length
        ? source.PERSON_REGISTRIES.map((p) => String(p).split('/').pop()).join(' + ')
        : 'persons_zhanguo.json';

    if (loc === 'en') {
      const volSpanEn = minVol === maxVol ? `Vol. ${minVol}` : `Vol. ${minVol}–${maxVol}`;
      items.push(
        {
          badge: 'Person Registry',
          title: `${personShardLabel} (${personCount} Canonical Figures)`,
          detail: `${personCount} historical figures across ${volSpanEn} and Sima Guang with structured aliases, courtesy/posthumous titles, clan/master lineages, and relation edges.`,
        },
        {
          badge: 'Faction Chronicles',
          title: `factions_zhanguo.json (${factionCount} Major Polities)`,
          detail: `Thematic Jishibenmo entries for ${factionCount} major polities, paired with upstream monarch genealogy timelines.`,
        }
      );
    } else if (loc === 'zh-tw') {
      const volSpanTw =
        minVol === maxVol
          ? `卷${formatChineseNumeral(minVol)}`
          : `卷${formatChineseNumeral(minVol)}至卷${formatChineseNumeral(maxVol)}`;
      items.push(
        {
          badge: '人物規範庫',
          title: `${personShardLabel}（${personCount} 位核心人物）`,
          detail: `收錄編年（${volSpanTw}）與司馬光等 ${personCount} 位人物的本名、字號、諡號、通假異名考辨、氏族師承與關係網絡。`,
        },
        {
          badge: '政權本末庫',
          title: `factions_zhanguo.json（${factionCount} 個主要政權）`,
          detail: `收錄 ${factionCount} 個主要政權的紀事本末綱目，並複用上游世系引擎展示歷代君主在位年表。`,
        }
      );
    } else {
      const volSpanZh =
        minVol === maxVol
          ? `卷${formatChineseNumeral(minVol)}`
          : `卷${formatChineseNumeral(minVol)}至卷${formatChineseNumeral(maxVol)}`;
      items.push(
        {
          badge: '人物规范库',
          title: `${personShardLabel}（${personCount} 位核心人物）`,
          detail: `收录编年（${volSpanZh}）与司马光等 ${personCount} 位人物的本名、字号、谥号、通假异名考辨、氏族师承与关系网络。`,
        },
        {
          badge: '政权本末库',
          title: `factions_zhanguo.json（${factionCount} 个主要政权）`,
          detail: `收录 ${factionCount} 个主要政权的纪事本末纲目，并复用上游世系引擎展示历代君主在位年表。`,
        }
      );
    }

    return items;
  }

  const EXTERNAL_LINKS = Object.freeze({
    projectRepo: 'https://github.com/guinanren0206011-hue/tongjian-atlas',
    issues: 'https://github.com/guinanren0206011-hue/tongjian-atlas/issues',
    upstreamRepo: 'https://github.com/DeanChensj/jiangshan-map',
  });

  const ABOUT_COPY = Object.freeze({
    zh: {
      seal: '游目通鉴',
      title: '关于游目通鉴 · Tongjian Atlas',
      subtitle: '《资治通鉴》编年伴读与动态历史舆图 · 独立开源衍生项目',
      closeLabel: '关闭关于窗口',
      introHeading: '项目简介',
      introParagraphs: [
        '游目通鉴（Tongjian Atlas）是一款面向《资治通鉴》逐年伴读与胡三省音注研读的动态历史地图应用，项目名取自《楚辞·离骚》「忽反顾以游目兮，将往观乎四荒」与王羲之《兰亭集序》「游目骋怀」。',
        '本站基于开源项目江山时序（DeanChensj/jiangshan-map，GPL-3.0）二次开发，为独立衍生站点，非 deanchen.me/jiangshan-map 官方站点。上游 189 份历代底图保持零修改，所有通鉴编年、人物志与势力图层均以独立模块叠加呈现。',
      ],
      guideHeading: '快速使用指南',
      guideItems: [
        {
          label: '年份与事件步进',
          detail: '伴读栏支持精确年份输入、-1 年 / +1 年微调、事件标签跳转与键盘 ← / → 逐节翻阅，地图疆域与战局态势同步联动。',
        },
        {
          label: '胡注与逐段译文',
          detail: '点击正文内 [胡注] 弹出不遮挡阅读流的胡三省原注浮卡；点击段末 [译] 可逐段展开白话对照，亦可在段首一键切换全节译文。',
        },
        {
          label: '人物志与关系图谱',
          detail: '点击正文高亮人名进入「人物志」抽屉，查阅异名/谥号/避讳考辨、自我中心关系图谱与氏族师承谱系树，并可一键桥接地图生平行迹。',
        },
        {
          label: '势力本末与跨卷返航',
          detail: '点击地图政权色块或图例打开「势力详情」，按当前年份排序浏览《通鉴纪事本末》与君主世系；跳转他卷正文后可按 Alt + ← 一键返回原阅读位置。',
        },
        {
          label: '顶栏全局快搜',
          detail: '左上角搜索框支持直接检索通鉴人物与别名（如「子夏」「魏文侯」「李悝」「韩信」）、卷内史事与胡注（如「三家分晋」「烹阿」）、战国与秦汉政权（如「田齐」「西楚」「西汉」）以及上游古今地名、州府与帝王年号。',
        },
        {
          label: '按卷「搭积木」导入',
          detail: '顶栏「积木/JSON」抽屉支持在本地浏览器内存中实时导入并校验自定义单卷 JSON，纯前端运行，不上传服务器。',
        },
      ],
      dataHeading: '当前上线卷目与数据集',
      dataItems: buildDataItems('zh', CATALOG_DATA),
      licenseHeading: '来源致谢与许可声明',
      licenseRows: [
        {
          scope: '组合 Web 应用与衍生代码',
          license: 'GNU GPL v3.0',
          detail: '基于 DeanChensj/jiangshan-map 衍生（Copyright © 2026 DeanChensj），继承其 SVG 地图引擎、189 份历代疆域底图、古今地名溯源与君主世系引擎、SRTM/GMTED2010 地形晕渲及 Wikimedia Commons 古琴公有领域录音；整体分发遵循 GPL-3.0。',
        },
        {
          scope: '郡县 / 州府政区边界层（prefecture）',
          license: 'CHGIS V6 非商业条款',
          detail: '源自哈佛大学与复旦大学历史地理研究中心 CHGIS V6 及 Hartwell GIS，不含于 GPL-3.0，仅限非商业学术展示，请勿单独再分发。',
        },
        {
          scope: '原创通鉴数据集（data/tongjian/）',
          license: 'MITNC-1.0（独立分发时）',
          detail: 'data/tongjian/ 下原创编年、人物与势力结构化数据独立分发时适用 MIT + NO CLAUDE License (MITNC-1.0)；随本组合 Web 应用整体分发时仍受 GPL-3.0 约束。',
        },
        {
          scope: '古籍语料与史地考据参考',
          license: '公有领域 / 开源语料',
          detail: '原文与胡三省音注源自中文维基文库校录本；白话对照语料感谢 JY0284/zizhitongjian；繁简转换参考 OpenCC；史地考据参考谭其骧《中国历史地图集》与袁枢《通鉴纪事本末》。',
        },
      ],
      disclaimer: '制图声明：历史疆域、政区边界与进军路线均为示意性复原，不构成精确勘界依据。',
      linksHeading: '相关链接（可选外部访问）',
      linkProject: '游目通鉴仓库 · tongjian-atlas',
      linkIssues: '纠错与建议 · GitHub Issues',
      linkUpstream: '上游引擎 · DeanChensj/jiangshan-map',
      closeBtn: '返回读史',
    },
    'zh-tw': {
      seal: '遊目通鑑',
      title: '關於遊目通鑑 · Tongjian Atlas',
      subtitle: '《資治通鑑》編年伴讀與動態歷史輿圖 · 獨立開源衍生專案',
      closeLabel: '關閉關於視窗',
      introHeading: '專案簡介',
      introParagraphs: [
        '遊目通鑑（Tongjian Atlas）是一款面向《資治通鑑》逐年伴讀與胡三省音注研讀的動態歷史地圖應用，專案名取自《楚辭·離騷》「忽反顧以遊目兮，將往觀乎四荒」與王羲之《蘭亭集序》「遊目騁懷」。',
        '本站基於開源專案江山時序（DeanChensj/jiangshan-map，GPL-3.0）二次開發，為獨立衍生站點，非 deanchen.me/jiangshan-map 官方站點。上游 189 份歷代底圖保持零修改，所有通鑑編年、人物志與勢力圖層均以獨立模組疊加呈現。',
      ],
      guideHeading: '快速使用指南',
      guideItems: [
        {
          label: '年份與事件步進',
          detail: '伴讀欄支援精確年份輸入、-1 年 / +1 年微調、事件標籤跳轉與鍵盤 ← / → 逐節翻閱，地圖疆域與戰局態勢同步聯動。',
        },
        {
          label: '胡注與逐段譯文',
          detail: '點擊正文內 [胡注] 彈出不遮擋閱讀流的胡三省原注浮卡；點擊段末 [譯] 可逐段展開白話對照，亦可在段首一鍵切換全節譯文。',
        },
        {
          label: '人物志與關係圖譜',
          detail: '點擊正文高亮人名進入「人物志」抽屜，查閱異名/諡號/避諱考辨、自我中心關係圖譜與氏族師承譜系樹，並可一鍵橋接地圖生平行跡。',
        },
        {
          label: '勢力本末與跨卷返航',
          detail: '點擊地圖政權色塊或圖例開啟「勢力詳情」，按當前年份排序瀏覽《通鑑紀事本末》與君主世系；跳轉他卷正文後可按 Alt + ← 一鍵返回原閱讀位置。',
        },
        {
          label: '頂欄全局快搜',
          detail: '左上角搜尋框支援直接檢索通鑑人物與別名（如「子夏」「魏文侯」「李悝」「韓信」）、卷內史事與胡注（如「三家分晉」「烹阿」）、戰國與秦漢政權（如「田齊」「西楚」「西漢」）以及上游古今地名、州府與帝王年號。',
        },
        {
          label: '按卷「搭積木」匯入',
          detail: '頂欄「積木/JSON」抽屜支援在本地瀏覽器記憶體中即時匯入並校驗自訂單卷 JSON，純前端運行，不上傳伺服器。',
        },
      ],
      dataHeading: '當前上線卷目與資料集',
      dataItems: buildDataItems('zh-tw', CATALOG_DATA),
      licenseHeading: '來源致謝與授權聲明',
      licenseRows: [
        {
          scope: '組合 Web 應用與衍生程式碼',
          license: 'GNU GPL v3.0',
          detail: '基於 DeanChensj/jiangshan-map 衍生（Copyright © 2026 DeanChensj），繼承其 SVG 地圖引擎、189 份歷代疆域底圖、古今地名溯源與君主世系引擎、SRTM/GMTED2010 地形暈渲及 Wikimedia Commons 古琴公有領域錄音；整體分發遵循 GPL-3.0。',
        },
        {
          scope: '郡縣 / 州府政區邊界層（prefecture）',
          license: 'CHGIS V6 非商業條款',
          detail: '源自哈佛大學與復旦大學歷史地理研究中心 CHGIS V6 及 Hartwell GIS，不含於 GPL-3.0，僅限非商業學術展示，請勿單獨再分發。',
        },
        {
          scope: '原創通鑑資料集（data/tongjian/）',
          license: 'MITNC-1.0（獨立分發時）',
          detail: 'data/tongjian/ 下原創編年、人物與勢力結構化資料獨立分發時適用 MIT + NO CLAUDE License (MITNC-1.0)；隨本組合 Web 應用整體分發時仍受 GPL-3.0 約束。',
        },
        {
          scope: '古籍語料與史地考據參考',
          license: '公有領域 / 開源語料',
          detail: '原文與胡三省音注源自中文維基文庫校錄本；白話對照語料感謝 JY0284/zizhitongjian；繁簡轉換參考 OpenCC；史地考據參考譚其驤《中國歷史地圖集》與袁樞《通鑑紀事本末》。',
        },
      ],
      disclaimer: '製圖聲明：歷史疆域、政區邊界與進軍路線均為示意性復原，不構成精確勘界依據。',
      linksHeading: '相關連結（可選外部造訪）',
      linkProject: '遊目通鑑倉庫 · tongjian-atlas',
      linkIssues: '糾錯與建議 · GitHub Issues',
      linkUpstream: '上游引擎 · DeanChensj/jiangshan-map',
      closeBtn: '返回讀史',
    },
    en: {
      seal: 'Youmu Tongjian',
      title: 'About Youmu Tongjian · Tongjian Atlas',
      subtitle: 'Year-by-Year Zizhi Tongjian Reader & Dynamic Historical Atlas · Independent Open-Source Derivative',
      closeLabel: 'Close about dialog',
      introHeading: 'Overview',
      introParagraphs: [
        'Youmu Tongjian (Tongjian Atlas) is an interactive historical atlas built for year-by-year study of Sima Guang’s Zizhi Tongjian alongside Hu Sanxing’s classical commentaries. Its name draws from the Chu Ci ("gaze across the four frontiers") and Wang Xizhi’s Lantingji Xu.',
        'Built as an independent derivative of DeanChensj/jiangshan-map (GNU GPL v3.0), this site is not the official deanchen.me/jiangshan-map deployment. All 189 upstream historical map snapshots remain untouched while Tongjian annals, person profiles, and faction chronicles layer cleanly on top.',
      ],
      guideHeading: 'How to Use',
      guideItems: [
        {
          label: 'Year & Event Stepping',
          detail: 'Use the exact year input, -1 / +1 year buttons, event chips, or ← / → keys to step beat-by-beat with synchronized territory patches and campaign arrows.',
        },
        {
          label: 'Hu Notes & Vernacular Translations',
          detail: 'Click inline [胡注] badges for non-displacing Hu Sanxing commentary cards, and click [译] at any paragraph end (or the header toggle) for aligned modern Chinese translations.',
        },
        {
          label: 'Person Wiki & Relation Graph',
          detail: 'Click highlighted figures in the text to inspect canonical names, aliases/posthumous/taboo disambiguation, an interactive ego relation graph and clan/lineage tree, plus map journey links.',
        },
        {
          label: 'Faction Chronicles & Backlink Return',
          detail: 'Click any polity polygon or legend swatch to open thematic Jishibenmo chronicles and monarch genealogies; after jumping across beats or volumes, press Alt + ← to return to your exact reading scroll.',
        },
        {
          label: 'Global Quick Search',
          detail: 'Search directly from the top-left bar for Tongjian figures & aliases (e.g. Wei Si, Zixia, Han Xin), volume beats & Hu-note keywords (e.g. Three Jin), Warring States and Qin-Han polities (e.g. Tian Qi, Western Chu, Western Han), plus upstream places, eras, and regimes.',
        },
        {
          label: 'Local Custom Volume Import',
          detail: 'Open the JSON drawer to load and schema-validate custom volume JSON files locally in browser memory—nothing is uploaded to any server.',
        },
      ],
      dataHeading: 'Current Volumes & Datasets',
      dataItems: buildDataItems('en', CATALOG_DATA),
      licenseHeading: 'Attribution, Data Sources & Licensing',
      licenseRows: [
        {
          scope: 'Combined Web Application & Derivative Code',
          license: 'GNU GPL v3.0',
          detail: 'Derived from DeanChensj/jiangshan-map (Copyright © 2026 DeanChensj), inheriting its SVG map engine, 189 historical territory snapshots, place genealogy & monarch engines, SRTM/GMTED2010 relief tiles, and public-domain Wikimedia Commons guqin recordings.',
        },
        {
          scope: 'Prefecture / Circuit Boundary Layer (prefecture)',
          license: 'CHGIS V6 Non-Commercial Terms',
          detail: 'Derived from Harvard/Fudan CHGIS V6 and Hartwell GIS. Excluded from GPL-3.0; strictly for non-commercial academic display—do not redistribute separately.',
        },
        {
          scope: 'Original Structured Datasets (data/tongjian/)',
          license: 'MITNC-1.0 (when standalone)',
          detail: 'Original datasets under data/tongjian/ carry the MIT + NO CLAUDE License (MITNC-1.0) when distributed standalone; as part of this combined web app, overall distribution remains under GNU GPL v3.0.',
        },
        {
          scope: 'Texts & Historical References',
          license: 'Public Domain / Open Corpora',
          detail: 'Classical text & Hu Sanxing notes from Chinese Wikisource; modern translation corpus via JY0284/zizhitongjian; Traditional/Simplified tables via OpenCC; cartographic references include Tan Qixiang’s Historical Atlas of China and Yuan Shu’s Tongjian Jishibenmo.',
        },
      ],
      disclaimer: 'Cartographic Notice: Historical borders, administrative boundaries, and campaign routes are illustrative approximations, not surveyed boundaries.',
      linksHeading: 'Optional External Links',
      linkProject: 'Project Repo · tongjian-atlas',
      linkIssues: 'Feedback & Errata · GitHub Issues',
      linkUpstream: 'Upstream Engine · DeanChensj/jiangshan-map',
      closeBtn: 'Back to Atlas',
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

  function resolveLocale(locale) {
    if (typeof locale === 'string' && locale.trim()) {
      const low = locale.trim().toLowerCase();
      if (low === 'en' || low.startsWith('en-')) return 'en';
      if (low === 'zh-tw' || low.includes('hant') || low === 'zh-hk') return 'zh-tw';
      return 'zh';
    }
    if (typeof window !== 'undefined' && window.atlasApp && typeof window.atlasApp.locale === 'string') {
      return resolveLocale(window.atlasApp.locale);
    }
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) {
      return resolveLocale(document.documentElement.lang);
    }
    return 'zh';
  }

  function getLocaleCopy(locale) {
    return ABOUT_COPY[resolveLocale(locale)] || ABOUT_COPY.zh;
  }

  function renderModalInnerHtml(locale, overrides = null) {
    const loc = resolveLocale(locale);
    const base = getLocaleCopy(loc);
    const copy = overrides && typeof overrides === 'object' ? Object.assign({}, base, overrides) : Object.assign({}, base);
    if (overrides && overrides.catalog && !Array.isArray(overrides.dataItems)) {
      copy.dataItems = buildDataItems(loc, overrides.catalog);
    }

    const introHtml = (Array.isArray(copy.introParagraphs) ? copy.introParagraphs : [])
      .map((p) => `<p class="tj-about-p">${escapeHtml(p)}</p>`)
      .join('');

    const guideHtml = (Array.isArray(copy.guideItems) ? copy.guideItems : [])
      .map(
        (item) =>
          '<li class="tj-about-guide-item">' +
            `<strong class="tj-about-guide-label">${escapeHtml(item && item.label)}</strong>` +
            `<span class="tj-about-guide-detail">${escapeHtml(item && item.detail)}</span>` +
          '</li>'
      )
      .join('');

    const dataHtml = (Array.isArray(copy.dataItems) ? copy.dataItems : [])
      .map(
        (item) =>
          '<div class="tj-about-data-card">' +
            `<span class="tj-about-data-badge">${escapeHtml(item && item.badge)}</span>` +
            `<div class="tj-about-data-title">${escapeHtml(item && item.title)}</div>` +
            `<p class="tj-about-data-detail">${escapeHtml(item && item.detail)}</p>` +
          '</div>'
      )
      .join('');

    const licenseHtml = (Array.isArray(copy.licenseRows) ? copy.licenseRows : [])
      .map(
        (row) =>
          '<div class="tj-about-license-row">' +
            '<div class="tj-about-license-head">' +
              `<span class="tj-about-license-scope">${escapeHtml(row && row.scope)}</span>` +
              `<span class="tj-about-license-tag">${escapeHtml(row && row.license)}</span>` +
            '</div>' +
            `<p class="tj-about-license-detail">${escapeHtml(row && row.detail)}</p>` +
          '</div>'
      )
      .join('');

    return [
      '<div class="tj-about-dialog" role="document">',
      '  <header class="tj-about-header">',
      '    <div class="tj-about-heading-wrap">',
      `      <span class="tj-about-seal">${escapeHtml(copy.seal)}</span>`,
      '      <div class="tj-about-titles">',
      `        <h2 id="tj-about-title" class="tj-about-title">${escapeHtml(copy.title)}</h2>`,
      `        <p class="tj-about-subtitle">${escapeHtml(copy.subtitle)}</p>`,
      '      </div>',
      '    </div>',
      `    <button id="tj-about-close" class="tj-about-close" type="button" aria-label="${escapeHtml(copy.closeLabel)}" title="${escapeHtml(copy.closeLabel)}">×</button>`,
      '  </header>',
      '  <div class="tj-about-body" tabindex="0">',
      '    <section class="tj-about-section">',
      `      <h3 class="tj-about-sec-title">${escapeHtml(copy.introHeading)}</h3>`,
      `      ${introHtml}`,
      '    </section>',
      '    <section class="tj-about-section">',
      `      <h3 class="tj-about-sec-title">${escapeHtml(copy.guideHeading)}</h3>`,
      `      <ul class="tj-about-guide-list">${guideHtml}</ul>`,
      '    </section>',
      '    <section class="tj-about-section">',
      `      <h3 class="tj-about-sec-title">${escapeHtml(copy.dataHeading)}</h3>`,
      `      <div class="tj-about-data-grid">${dataHtml}</div>`,
      '    </section>',
      '    <section class="tj-about-section">',
      `      <h3 class="tj-about-sec-title">${escapeHtml(copy.licenseHeading)}</h3>`,
      `      <div class="tj-about-license-list">${licenseHtml}</div>`,
      `      <p class="tj-about-disclaimer">${escapeHtml(copy.disclaimer)}</p>`,
      '    </section>',
      '  </div>',
      '  <footer class="tj-about-footer">',
      `    <div class="tj-about-links" aria-label="${escapeHtml(copy.linksHeading)}">`,
      `      <a class="tj-about-ext-link" href="${escapeHtml(EXTERNAL_LINKS.projectRepo)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.linkProject)} ↗</a>`,
      `      <a class="tj-about-ext-link" href="${escapeHtml(EXTERNAL_LINKS.issues)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.linkIssues)} ↗</a>`,
      `      <a class="tj-about-ext-link" href="${escapeHtml(EXTERNAL_LINKS.upstreamRepo)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.linkUpstream)} ↗</a>`,
      '    </div>',
      `    <button id="tj-about-done" class="tj-about-done-btn" type="button">${escapeHtml(copy.closeBtn)}</button>`,
      '  </footer>',
      '</div>',
    ].join('\n');
  }

  /* --------------------------------------------------------------------------
     Browser Runtime Controller
     -------------------------------------------------------------------------- */

  const state = {
    mounted: false,
    open: false,
    locale: 'zh',
    modalEl: null,
    lastTrigger: null,
  };

  function closeCompetingOverlays() {
    if (typeof window === 'undefined') return;
    if (window.atlasApp && typeof window.atlasApp._closeHeaderPopovers === 'function') {
      try {
        window.atlasApp._closeHeaderPopovers();
      } catch (_) {}
    }
    if (window.TongjianReader) {
      if (typeof window.TongjianReader.closeGithubPopover === 'function') {
        window.TongjianReader.closeGithubPopover();
      }
      if (typeof window.TongjianReader.closeHuPopover === 'function') {
        window.TongjianReader.closeHuPopover();
      }
    }
  }

  function renderDom() {
    if (!state.modalEl) return;
    state.modalEl.setAttribute('data-locale', state.locale);
    state.modalEl.innerHTML = renderModalInnerHtml(state.locale);
  }

  function setLocale(locale) {
    const next = resolveLocale(locale);
    const changed = next !== state.locale;
    state.locale = next;
    if (state.modalEl && (changed || !state.modalEl.firstChild)) {
      renderDom();
    }
    return state.locale;
  }

  function open(options = {}) {
    if (typeof document === 'undefined') return false;
    if (!state.mounted) mount();
    if (!state.modalEl) return false;

    const loc = resolveLocale(options.locale);
    if (loc !== state.locale) {
      state.locale = loc;
      renderDom();
    }

    closeCompetingOverlays();
    state.lastTrigger = options.trigger || document.activeElement || null;
    state.open = true;
    state.modalEl.classList.remove('is-hidden');
    state.modalEl.setAttribute('data-open', 'true');
    document.body.classList.add('tj-about-modal-open');

    const bodyEl = state.modalEl.querySelector('.tj-about-body');
    if (bodyEl) bodyEl.scrollTop = 0;

    const closeBtn = state.modalEl.querySelector('#tj-about-close');
    if (closeBtn && typeof closeBtn.focus === 'function') {
      closeBtn.focus();
    }

    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('tongjian:about-open', { detail: { locale: state.locale } }));
    }
    return true;
  }

  function close() {
    if (!state.open || !state.modalEl) return false;
    state.open = false;
    state.modalEl.classList.add('is-hidden');
    state.modalEl.setAttribute('data-open', 'false');
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('tj-about-modal-open');
    }

    const trigger = state.lastTrigger;
    state.lastTrigger = null;
    if (trigger && typeof trigger.focus === 'function' && document.contains(trigger)) {
      try {
        trigger.focus();
      } catch (_) {}
    }

    if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('tongjian:about-close', { detail: { locale: state.locale } }));
    }
    return true;
  }

  function bindTriggerLink(id) {
    const el = document.getElementById(id);
    if (!el || el.__tjAboutBound) return;
    el.__tjAboutBound = true;
    el.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === 'number' && e.button !== 0)) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      open({ trigger: el });
    });
  }

  function mount() {
    if (state.mounted || typeof document === 'undefined' || !document.body) return false;
    if (typeof window !== 'undefined' && window.__ATLAS_GUARD_BLOCKED) return false;

    state.mounted = true;
    state.locale = resolveLocale();

    let modal = document.getElementById('tj-about-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'tj-about-modal';
      modal.className = 'tj-about-modal is-hidden';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'tj-about-title');
      modal.setAttribute('data-open', 'false');
      document.body.appendChild(modal);
    }
    state.modalEl = modal;
    renderDom();

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        close();
        return;
      }
      const closeBtn = e.target && e.target.closest && e.target.closest('#tj-about-close, #tj-about-done');
      if (closeBtn) {
        e.preventDefault();
        close();
      }
    });

    // Capture-phase Escape so closing the modal never cascades into underlying reader/atlas panels
    window.addEventListener(
      'keydown',
      (e) => {
        if (!state.open || e.key !== 'Escape') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      },
      true
    );

    bindTriggerLink('lnk-tj-about');
    bindTriggerLink('lnk-tj-disclaimer-about');
    return true;
  }

  return {
    EXTERNAL_LINKS,
    ABOUT_COPY,
    escapeHtml,
    resolveLocale,
    getLocaleCopy,
    buildDataItems,
    renderModalInnerHtml,
    mount,
    open,
    close,
    setLocale,
    isOpen: () => state.open,
    getState: () => ({
      mounted: state.mounted,
      open: state.open,
      locale: state.locale,
    }),
  };
});
