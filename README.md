# 游目通鉴 · Tongjian Atlas

面向《资治通鉴》逐年伴读与胡三省音注研读的动态历史地图应用，基于开源项目 [江山时序（DeanChensj/jiangshan-map）](https://github.com/DeanChensj/jiangshan-map) 二次开发。

An interactive historical atlas for year-by-year reading of the *Zizhi Tongjian* with Hu Sanxing commentaries, built as an independent derivative of [DeanChensj/jiangshan-map](https://github.com/DeanChensj/jiangshan-map) (GPL-3.0).

项目名取自《楚辞·离骚》「忽反顾以游目兮，将往观乎四荒」与王羲之《兰亭集序》「游目骋怀」。本站为独立衍生项目，非 `deanchen.me/jiangshan-map` 官方站点。

- **在线体验**：[https://youmutongjian.top](https://youmutongjian.top)（支持桌面端悬浮伴读与手机端三档底部抽屉，免代理直连）
- **源码仓库**：[guinanren0206011-hue/tongjian-atlas](https://github.com/guinanren0206011-hue/tongjian-atlas)

![游目通鉴主界面预览（卷一·公元前 403 年三家分晋）](assets/tongjian_preview.webp)

## 核心功能

- **编年伴读与胡三省原注**。默认加载《资治通鉴》卷一（周纪一，公元前 403 年至前 369 年，共 30 个年度事件节），完整收录 262 条胡三省原注，正文点击 `[胡注]` 即弹出浮动注疏卡片。
- **逐段就地白话对照**。每段文言文末提供 `[译]` 按钮，支持单段展开或顶栏一键切换全部白话译文，不打断原典行文节奏。
- **精确年份与事件步进**。保留精确年份输入框、`-1 年` / `+1 年` 按钮与上下事件步进控件，支持键盘 `←` / `→` 切换事件节。
- **事件驱动疆域演进**。随当前事件节同步渲染疆域变动图层，支持「对照变动前」与「重播易手」脉冲提示，且不改动上游 `data/atlas/` 目录下的 189 份原始历代底图快照。
- **无重叠注记排布与底图去重**。`js/tongjian/overlay_layer.js` 在屏幕空间执行模拟退火布局（`solveLabelsSA`），自动避开底图文字、行军箭头与相邻注记，并隐藏与当前事件重名的底图城市标签。
- **政权本末世系与跨卷返航**。点击地图政权色块可打开右侧「势力详情」面板，查阅国祚、都城、纪事本末与君主世系；跳转其他事件正文后，顶栏自动记录反向链接以便一键回到原阅读位置。
- **按卷「搭积木」导入**。顶栏内置常驻选卷下拉框（已收录卷一 30 年全文与卷二秦伐巴蜀演示卷），可通过「积木/JSON」抽屉实时加载本地自定义单卷 JSON 文件。
- **完整继承上游舆图能力**。保留江山时序原有历代疆域浏览、古今地名溯源、人物行迹、舆图小试与古琴雅乐功能。

## 本地运行

本项目为纯静态前端应用，无构建步骤与第三方运行时依赖。克隆仓库后使用任意静态 HTTP 服务器即可在本地打开。

```bash
git clone https://github.com/guinanren0206011-hue/tongjian-atlas.git
cd tongjian-atlas
python -m http.server 8000
```

在浏览器访问 `http://localhost:8000/` 即可进入游目通鉴。如需测试最新修改而不受浏览器缓存影响，可开启无缓存模式或强制刷新页面。

## 按卷构建与数据校验

新增其他卷次的编年数据时，可使用内置 Python 流水线解析维基文库胡注 HTML 与白话对照 Markdown，并自动执行 JSON Schema 校验。

```bash
# 从线上拉取并构建单卷编年 JSON（以卷一为例）
python scripts/tongjian/build_volume.py --volume 1 --title 周纪一 --fetch --out data/tongjian/vol_001.json

# 仅导出供大语言模型抽取地理事件的标准提示词
python scripts/tongjian/build_volume.py --volume 2 --title 周纪二 --fetch --mode prompt --prompt-out tmp_vol002_prompt.md

# 单独校验单卷 JSON 或政权本末数据是否符合结构规范
node scripts/tongjian/validate_volume.js data/tongjian/vol_001.json
node scripts/tongjian/validate_volume.js data/tongjian/factions_zhanguo.json --factions
```

生成的单卷 JSON 可直接在页面顶栏「积木/JSON」抽屉中导入预览，确认无误后再登记至卷目目录。

## 新增模块结构

游目通鉴的扩展逻辑与上游引擎保持边界隔离，核心新增文件如下。

```text
tongjian-atlas/
├── css/tongjian_studio.css          # 伴读浮窗、胡注浮层、白话对照与注记胶囊样式
├── js/tongjian/
│   ├── schema.js                    # 单卷编年与政权本末 JSON 校验器
│   ├── reader_panel.js              # 顶栏选卷、年份步进、正文伴读与品牌路由
│   ├── overlay_layer.js             # 事件驱动疆域层、行军箭头与 SA 屏幕空间避让
│   ├── faction_drawer.js            # 势力本末、君主世系与跨卷反向链接
│   └── json_import_drawer.js        # 单卷 JSON 导入与校验抽屉
├── data/tongjian/
│   ├── vol_001.json                 # 卷一（周纪一）30 年完整编年、胡注与白话对照
│   ├── vol_002_demo.json            # 卷二（秦伐巴蜀与丹阳蓝田）演示数据
│   ├── factions_zhanguo.json        # 战国主要政权本末与君主世系
│   └── LICENSE_MITNC.md             # 独立原创数据集 MITNC-1.0 许可文本
├── scripts/tongjian/
│   ├── build_volume.py              # 维基文库与白话对照解析、对齐与构建脚本
│   ├── validate_volume.js           # Node 命令行 Schema 校验入口
│   └── prompts/extract_beats.md     # 事件与地理标注抽取提示词模板
└── robots.txt                       # 屏蔽 Anthropic 系列爬虫规则
```

上游历代底图快照位于 `data/atlas/`（共 189 份），本项目对其保持零修改。

## 开发路线图

- [x] PR-01 至 PR-05（Schema 校验、伴读浮窗、双层动态疆域、按卷构建流水线、政权本末与跨卷返航）
- [x] 卷一（周纪一）30 年完整编年、262 条胡注与逐段白话对照
- [x] Wave 1（屏幕空间统一模拟退火注记排布与底图重名城市去重）
- [ ] Wave 2（人物名框选、人物百科卡片、别名与避讳消歧及行迹联动）
- [ ] Wave 3（人物关系图谱与氏族师承谱系树）
- [ ] 持续扩充卷二及后续战国编年卷目

## 致谢与来源参考

本项目的完成建立在以下开源项目、古籍整理社区与制图研究参考之上，谨致谢忱。

- **上游历史地图引擎与历代底图**。感谢开源项目 [江山时序（DeanChensj/jiangshan-map）](https://github.com/DeanChensj/jiangshan-map) 及其作者与贡献者。本项目基于其 SVG 历史地图框架、189 份历代疆域与政区快照、古今地名沿革与君主世系引擎、SRTM 与 GMTED2010 地形晕渲瓦片构建，并沿用其收录自 [Wikimedia Commons `Category:Guqin music`](https://commons.wikimedia.org/wiki/Category:Guqin_music) 的五首古琴公有领域录音（Charlie Huang 等演奏）。
- **《资治通鉴》原文与胡三省音注**。感谢中文维基文库（Wikisource）社区校录的 [《資治通鑒 (胡三省音注)》](https://zh.wikisource.org/wiki/%E8%B3%87%E6%B2%BB%E9%80%9A%E9%91%92_(%E8%83%A1%E4%B8%89%E7%9C%81%E9%9F%B3%E6%B3%A8))。原典为北宋司马光编撰、元代胡三省音注的公有领域古籍。
- **白话今译对照语料**。感谢开源仓库 [JY0284/zizhitongjian](https://github.com/JY0284/zizhitongjian) 整理的分卷结构化白话译文，用于本项目按年逐段对齐生成就地白话对照。
- **繁简字表与文本规范化**。感谢 [OpenCC](https://github.com/BYVoid/OpenCC) 及上游 `js/zh_hant.js` 提供的繁简映射字表；`scripts/tongjian/build_volume.py` 在此基础上补充了防扩展区罕用汉字误映射校验。
- **史地考据与地图注记方案参考**。
  - 战国古地名定标、疆域变动与本末纲目参考司马光《资治通鉴》、胡三省《资治通鉴音注》、袁枢《通鉴纪事本末》及谭其骧主编《中国历史地图集》。
  - 事件驱动疆域层通过 SVG `clipPath` 偶奇挖空复用上游 `.polity-shape` 的 `mix-blend-mode: multiply` 混合渲染方式。
  - 屏幕空间注记排布求解器 `solveLabelsSA` 参考地图点要素注记模拟退火算法（Christensen, Marks & Shieber, 1995, *An Empirical Study of Algorithms for Point-Feature Label Placement*, ACM TOG）与 Eduard Imhof 地图注记规范，并衔接上游 `_rescaleSvgTypography` 实现零回流避让。
- **独立数据许可与页面字体**。`data/tongjian/` 独立数据集许可文本引用自 [the-shop/mitnc](https://github.com/the-shop/mitnc) 发布的 `MIT + NO CLAUDE License (MITNC-1.0)`；页面排版沿用上游配置加载 Google Fonts 的 `Ma Shan Zheng`、`Noto Serif SC` 与 `Noto Sans SC`。

## 许可协议与爬虫政策

| 范围 | 适用许可与条款 | 说明 |
| :--- | :--- | :--- |
| 组合 Web 应用与衍生代码 | **GNU GPL v3.0**（见 [`LICENSE`](LICENSE)） | 基于 `DeanChensj/jiangshan-map` 衍生，整体分发遵循 GPL-3.0，不附加额外限制 |
| 上游郡县/州府政区边界层（`prefecture`） | **CHGIS V6 非商业条款**（不含于 GPL-3.0） | 源自哈佛大学与复旦大学历史地理研究中心 CHGIS V6 及 Hartwell GIS，仅限非商业学术展示，勿单独再分发 |
| 原创编年结构化数据（`data/tongjian/`） | 独立分发时适用 **MITNC-1.0**（见 [`data/tongjian/LICENSE_MITNC.md`](data/tongjian/LICENSE_MITNC.md)） | 随本组合 Web 应用整体分发时仍受 GPL-3.0 约束 |
| Web 爬虫策略 | [`robots.txt`](robots.txt) | 明确禁止 `ClaudeBot`、`Claude-Web`、`Claude-User`、`Claude-SearchBot` 与 `anthropic-ai` 抓取本站 |

历史疆域与政区轮廓为示意性复原，不构成精确勘界依据。上游底图与引擎原始版权归原作者所有（`Copyright © 2026 DeanChensj`），详见 [DeanChensj/jiangshan-map](https://github.com/DeanChensj/jiangshan-map) 及 [`data/atlas/README.md`](data/atlas/README.md)。
