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
- **精确年份、跨卷翻页与续读直链**。保留精确年份输入框、`-1 年` / `+1 年` 按钮与上下事件步进控件，支持键盘 `←` / `→` 切换事件节并在卷末/卷首跨卷无缝衔接；事件芯片采用全 367 节精校春秋笔法短标题（`shortTitle`）清晰展示核心史事；通过 `localStorage` 自动记忆阅读进度与白话展开偏好，并提供 `#beat=...` 一键直链分享。
- **事件驱动疆域演进**。随当前事件节同步渲染疆域变动图层，支持「对照变动前」与「重播易手」脉冲提示，且不改动上游 `data/atlas/` 目录下的 189 份原始历代底图快照。
- **无重叠注记排布与底图去重**。`js/tongjian/overlay_layer.js` 在屏幕空间执行模拟退火布局（`solveLabelsSA`），自动避开底图文字、行军箭头与相邻注记，并隐藏与当前事件重名的底图城市标签。
- **人物志、异名考辨与关系图谱**。内置 478 位战国、秦末与楚汉西汉核心人物规范库（按时代三分片为 `persons_zhanguo.json` 163 位、`persons_qinhan.json` 145 位与 `persons_xihan.json` 170 位，按初始卷次定向首屏预加载并在空闲时补齐其余分片），正文自动框选人名并按节消歧省称；点击人名展开「人物志」抽屉，查阅字号/谥号/异名考辨、交互式 SVG 自我中心关系图谱与氏族师承谱系树，并支持一键桥接地图生平行迹。
- **政权本末世系与跨卷返航**。点击地图政权色块或图例可打开右侧「势力详情」面板，查阅 18 个政权（含战国诸雄、秦末张楚、西楚、西汉、三秦、赵代、南越、匈奴与闽越）的国祚、都城、纪事本末与君主世系；跳转其他事件正文后，顶栏自动记录反向链接以便一键（或 `Alt + ←`）回到原阅读位置。
- **全局快搜无缝融合**。`js/tongjian/search_bridge.js` 以零上游侵入方式将通鉴人物及别名（如「子夏」「魏文侯」「韩信」「冒顿」「贾谊」「周亚夫」「李广」「卫青」「霍去病」「张骞」「苏武」「司马迁」）与编年事件、胡注关键词、政权本末融入左上角全局快搜，同时完整保留上游古今地名、州府与帝王年号检索。
- **按卷「搭积木」导入与站内简体中文指南**。顶栏内置常驻选卷下拉框（已收录二十二卷完整编年，涵盖公元前 403 至前 87 年：卷一至卷五《周纪》全五卷、卷六至卷八《秦纪》全三卷及卷九至卷二十二《汉纪一》至《汉纪十四》，合计 367 节、6,831 条胡注），可通过「积木/JSON」抽屉在本地浏览器实时加载并校验自定义单卷 JSON；全站聚焦纯简体中文读史界面（移除语言切换器与冗余多语元数据），「关于游目通鉴」与「数据源与声明」均以站内简体中文弹窗呈现使用说明、卷目概况与开源许可信息。
- **完整继承上游舆图能力、294 卷可扩展冷启动架构、严格 CSP 与移动端适配**。保留江山时序原有历代疆域浏览、古今地名溯源、人物行迹与古琴雅乐功能；手机端自动切换上地图、下三档可拖拽抽屉（`peek` / `half` / `full`）布局，并配备 `<head>` 级当前卷与时代人物分片预加载、294 卷可扩展目录拆分（首屏仅加载约 8.5 KB 的 `js/tongjian/catalog_data.js` 卷目清单，全量编年检索索引 `data/tongjian/beats_index.json` 在首次聚焦快搜时按需懒加载）、非首屏模块（`about_modal.js`、`json_import_drawer.js`、`schema.js`、`person_graph.js`）严格 CSP `'self'` 懒加载、安全响应头（`edgeone.json`）与零配置内容哈希防缓存机制。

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
# 从线上拉取并构建单卷编年 JSON（支持卷一至卷二十二完整编年）
python scripts/tongjian/build_volume.py --volume 1 --title 周纪一 --fetch --out data/tongjian/vol_001.json
python scripts/tongjian/build_volume.py --volume 2 --title 周纪二 --fetch --out data/tongjian/vol_002.json
python scripts/tongjian/build_volume.py --volume 3 --title 周纪三 --fetch --out data/tongjian/vol_003.json
python scripts/tongjian/build_volume.py --volume 4 --title 周纪四 --fetch --out data/tongjian/vol_004.json
python scripts/tongjian/build_volume.py --volume 5 --title 周纪五 --fetch --out data/tongjian/vol_005.json
python scripts/tongjian/build_volume.py --volume 6 --title 秦纪一 --fetch --out data/tongjian/vol_006.json
python scripts/tongjian/build_volume.py --volume 7 --title 秦纪二 --fetch --out data/tongjian/vol_007.json
python scripts/tongjian/build_volume.py --volume 8 --title 秦纪三 --fetch --out data/tongjian/vol_008.json
python scripts/tongjian/build_volume.py --volume 9 --title 汉纪一 --fetch --out data/tongjian/vol_009.json
python scripts/tongjian/build_volume.py --volume 10 --title 汉纪二 --fetch --out data/tongjian/vol_010.json
python scripts/tongjian/build_volume.py --volume 11 --title 汉纪三 --fetch --out data/tongjian/vol_011.json
python scripts/tongjian/build_volume.py --volume 12 --title 汉纪四 --fetch --out data/tongjian/vol_012.json
python scripts/tongjian/build_volume.py --volume 13 --title 汉纪五 --fetch --out data/tongjian/vol_013.json
python scripts/tongjian/build_volume.py --volume 14 --title 汉纪六 --fetch --out data/tongjian/vol_014.json
python scripts/tongjian/build_volume.py --volume 15 --title 汉纪七 --fetch --out data/tongjian/vol_015.json
python scripts/tongjian/build_volume.py --volume 16 --title 汉纪八 --fetch --out data/tongjian/vol_016.json
python scripts/tongjian/build_volume.py --volume 17 --title 汉纪九 --fetch --out data/tongjian/vol_017.json
python scripts/tongjian/build_volume.py --volume 18 --title 汉纪十 --fetch --out data/tongjian/vol_018.json
python scripts/tongjian/build_volume.py --volume 19 --title 汉纪十一 --fetch --out data/tongjian/vol_019.json
python scripts/tongjian/build_volume.py --volume 20 --title 汉纪十二 --fetch --out data/tongjian/vol_020.json
python scripts/tongjian/build_volume.py --volume 21 --title 汉纪十三 --fetch --out data/tongjian/vol_021.json
python scripts/tongjian/build_volume.py --volume 22 --title 汉纪十四 --fetch --out data/tongjian/vol_022.json

# 零配置自动发现 data/tongjian/*.json，同步轻量化首屏目录清单 js/tongjian/catalog_data.js（~8.5 KB）与懒加载编年索引 data/tongjian/beats_index.json
node scripts/tongjian/sync_catalog.js
node scripts/tongjian/sync_catalog.js --check

# 零配置自动发现并更新静态资源、懒加载脚本、分卷 JSON 与 beats_index.json 的 SHA-256 防缓存哈希
node scripts/tongjian/stamp_asset_versions.js
node scripts/tongjian/stamp_asset_versions.js --check

# 单独校验单卷 JSON 或运行 11 项统一确定性仓库与学术完整性审计（含目录拆分与首屏体积上限、按节消歧、纯简中关于与快搜、坐标一致性、367 节短标题、全卷白话对齐/引号/漏译及箭头补丁零重复标签门禁）
node scripts/tongjian/validate_volume.js data/tongjian/vol_001.json
node scripts/tongjian/validate_volume.js data/tongjian/vol_017.json
node scripts/tongjian/validate_volume.js data/tongjian/vol_022.json
node scripts/tongjian/test_schema.js
node scripts/tongjian/audit_tongjian.js

# 生成指定卷次高密度战役舆图视觉抽检拼贴 Contact Sheet（自动挑选每卷核心战役节并标注 0 重叠状态）
node scripts/tongjian/make_contact_sheet.js --vols 17..22 --per-vol 2 --cols 3 --out ./tmp_contact_sheet.png

# 启动本地带 CSP 响应头的无头 Chrome 端到端实测（桌面 1440x900 + 移动 390x844；含纯简中 UI、?lang=en 清理、冷启动零请求 beats_index.json 与快搜按需水合实测；默认扫全部 22 卷，支持 --vols 17,18,19,20,21,22 或 --vols all）
node scripts/tongjian/verify_live.js
node scripts/tongjian/verify_live.js --vols all
```

生成的单卷 JSON 可直接在页面顶栏「积木/JSON」抽屉中导入预览，确认无误后再登记至卷目目录。

## 新增模块结构

游目通鉴的扩展逻辑与上游引擎保持边界隔离，核心新增文件如下。

```text
tongjian-atlas/
├── .github/workflows/ci.yml         # 资源哈希、单源目录、Schema 与统一学术完整性审计 CI 门禁
├── css/tongjian_studio.css          # 伴读浮窗、胡注浮层、白话对照、人物图谱、关于弹窗与移动端抽屉样式
├── js/tongjian/
│   ├── boot_guard.js                # 外置反搬运、防非授权嵌入与简体中文锁定启动守卫（自动剥离 ?lang=，零内联脚本满足严格 CSP）
│   ├── boot_preload.js              # 外置深链、当前卷 JSON、时代主人物分片与地形底图早期预加载脚本（冷启动不预载 beats_index.json）
│   ├── boot_relief.js               # 外置地形晕渲延迟挂载与字体表激活脚本
│   ├── asset_versions.js            # 自动生成的数据文件与懒加载脚本 SHA-256 防缓存哈希表（由 stamp_asset_versions.js 零配置生成）
│   ├── schema.js                    # 单卷编年、政权本末与人物规范库 JSON 校验器（按需懒加载）
│   ├── catalog_data.js              # 自动生成的轻量化首屏卷目清单（~8.5 KB，面向 294 卷扩展，提供 ensureBeatsIndex() 按需懒加载接口）
│   ├── reader_panel.js              # 顶栏选卷、年份步进、跨卷翻页、续读记忆、直链分享、三档移动抽屉、品牌路由与懒加载调度
│   ├── overlay_layer.js             # 事件驱动疆域层、行军箭头与 SA 屏幕空间避让
│   ├── faction_drawer.js            # 势力本末、君主世系与跨卷反向链接
│   ├── person_drawer.js             # 时代定向人物分片加载、人名框选消歧、人物志抽屉与上游生平行迹桥接
│   ├── person_graph.js              # 交互式 SVG 人物关系图谱与氏族师承谱系树（按需/空闲懒加载）
│   ├── json_import_drawer.js        # 单卷 JSON 导入与校验抽屉（点击/悬停按需懒加载）
│   ├── about_modal.js               # 站内纯简体中文关于、使用说明与开源许可弹窗（按需懒加载）
│   └── search_bridge.js             # 零侵入顶栏纯中文全局快搜桥接（人物/别名/编年/胡注/势力，首次聚焦按需水合 beats_index.json）
├── data/tongjian/
│   ├── vol_001.json                 # 卷一（周纪一）30 年完整编年、262 条胡注与白话对照
│   ├── vol_002.json                 # 卷二（周纪二）40 年完整编年、321 条胡注、白话对照与动态疆域
│   ├── vol_003.json                 # 卷三（周纪三）23 年完整编年、355 条胡注、白话对照与动态疆域
│   ├── vol_004.json                 # 卷四（周纪四）25 年完整编年、366 条胡注、白话对照与动态疆域
│   ├── vol_005.json                 # 卷五（周纪五）16 年完整编年、331 条胡注、白话对照与动态疆域（《周纪》全五卷完结）
│   ├── vol_006.json                 # 卷六（秦纪一）28 年完整编年、371 条胡注、白话对照与动态疆域
│   ├── vol_007.json                 # 卷七（秦纪二）18 年完整编年、285 条胡注、白话对照与动态疆域
│   ├── vol_008.json                 # 卷八（秦纪三）10 节同年份多战役完整编年、265 条胡注、白话对照与动态疆域（《秦纪》全三卷完结）
│   ├── vol_009.json                 # 卷九（汉纪一）10 节同年份多战役完整编年、206 条胡注、白话对照与动态疆域
│   ├── vol_010.json                 # 卷十（汉纪二）10 节同年份多战役完整编年、187 条胡注、白话对照与动态疆域
│   ├── vol_011.json                 # 卷十一（汉纪三）10 节同年份多战役完整编年、262 条胡注、白话对照与动态疆域
│   ├── vol_012.json                 # 卷十二（汉纪四）19 节完整编年、298 条胡注、白话对照与动态疆域
│   ├── vol_013.json                 # 卷十三（汉纪五）14 节完整编年、311 条胡注、白话对照与动态疆域
│   ├── vol_014.json                 # 卷十四（汉纪六）12 节完整编年、292 条胡注、白话对照与动态疆域
│   ├── vol_015.json                 # 卷十五（汉纪七）16 节完整编年、315 条胡注、白话对照与动态疆域
│   ├── vol_016.json                 # 卷十六（汉纪八）17 节完整编年、348 条胡注、白话对照与动态疆域
│   ├── vol_017.json                 # 卷十七（汉纪九）10 节完整编年、326 条胡注、白话对照与动态疆域
│   ├── vol_018.json                 # 卷十八（汉纪十）14 节完整编年、316 条胡注、白话对照与动态疆域
│   ├── vol_019.json                 # 卷十九（汉纪十一）9 节完整编年、378 条胡注、白话对照与动态疆域
│   ├── vol_020.json                 # 卷二十（汉纪十二）10 节完整编年、364 条胡注、白话对照与动态疆域
│   ├── vol_021.json                 # 卷二十一（汉纪十三）12 节完整编年、381 条胡注、白话对照与动态疆域
│   ├── vol_022.json                 # 卷二十二（汉纪十四）14 节完整编年、291 条胡注、白话对照与动态疆域（汉武帝五十四年全纪完结）
│   ├── vol_002_demo.json            # PR-01 Schema 回归黄金测试夹具
│   ├── factions_zhanguo.json        # 战国、秦末与楚汉西汉 18 个主要政权本末与君主世系（含匈奴、闽越）
│   ├── persons_zhanguo.json         # 163 位战国与秦初核心人物规范库（异名、氏族师承与关系网）
│   ├── persons_qinhan.json          # 145 位秦末楚汉与西汉核心人物规范库
│   ├── persons_xihan.json           # 170 位西汉高祖至武帝朝及匈奴南越闽越核心人物规范库（三分片合计 478 位）
│   ├── beats_index.json             # 自动生成的全量编年快搜索引（由 sync_catalog.js 零配置生成，浏览器按需懒加载，冷启动零请求）
│   ├── curation/                    # 分卷精校配置（vol_001.json ~ vol_022.json：地名定标、疆域补丁、行军箭头与按节人物消歧）
│   └── LICENSE_MITNC.md             # 独立原创数据集 MITNC-1.0 许可文本
├── scripts/tongjian/
│   ├── build_volume.py              # 维基文库与白话对照解析、对齐与构建脚本
│   ├── sync_catalog.js              # 零配置自动发现并同步 js/tongjian/catalog_data.js（首屏清单）与 data/tongjian/beats_index.json（懒加载索引）
│   ├── validate_volume.js           # Node 命令行 Schema 校验入口
│   ├── test_schema.js               # Schema 单元测试与性能回归套件
│   ├── audit_tongjian.js            # 11 项统一确定性仓库与学术完整性审计器（含目录体积上限、图谱碰撞、按节消歧、纯简中关于/快搜、坐标一致性、短标题、白话对齐/引号/漏译及箭头补丁零重复标签门禁）
│   ├── verify_live.js               # 统一无头 Chrome CDP 双端（桌面 + 移动）端到端实测脚本（含纯简中 UI、?lang=en 清理、零预载 beats_index.json 冷启动与快搜水合验证，支持 --vols all）
│   ├── make_contact_sheet.js        # 无头 Chrome 高密度战役舆图视觉抽检拼贴生成器（自动挑选每卷核心战役节并标注 0 重叠状态）
│   ├── stamp_asset_versions.js      # 零配置自动发现并打标静态资源、懒加载脚本、分卷 JSON 与 beats_index.json SHA-256 哈希脚本
│   └── prompts/extract_beats.md     # 事件与地理标注抽取提示词模板
├── edgeone.json                     # EdgeOne Pages 全站安全响应头（CSP / HSTS / Referrer / Permissions）
├── SECURITY.md                      # 纯静态架构威胁模型与安全漏洞私密反馈策略
└── robots.txt                       # 屏蔽 Anthropic 系列爬虫规则
```

上游历代底图快照位于 `data/atlas/`（共 189 份），本项目对其保持零修改。

## 294 卷可扩展架构与卷十七起生产规范（Route R2）

为支撑《资治通鉴》向全书 294 卷平滑扩展并保持首屏秒开与学术质量底线，项目自 Unit R2-0 起采用以下架构与生产标准：

- **纯简体中文 UI 与零冗余清单**：移除顶栏语言切换器（`#act-locale-menu` / `#locale-popover`）与已废弃的 `data/tongjian/catalog_en_meta.json`，`js/tongjian/boot_guard.js` 在首屏启动前强制锁定简体中文（`zh-CN`）并自动清理遗留 `?lang=` 查询参数。
- **294 卷冷启动分离架构**：`js/tongjian/catalog_data.js` 仅保留每卷紧凑元信息（22 卷约 `8.5 KB`，扩展至全书 294 卷仍严格控制在 `65 KB` 以内）；全量编年快搜索引外置为 `data/tongjian/beats_index.json`，冷启动 0 请求，`#beat=` / `?year=` 深链与跨卷翻页不依赖索引文件，仅在首次聚焦或输入顶栏快搜时按需拉取一次；`sync_catalog.js` 与 `stamp_asset_versions.js` 均采用零配置自动发现机制，新增 `vol_XXX.json` 或人物/政权分片无需手动登记。
- **11 项确定性审计门禁与战役视觉抽检**：`scripts/tongjian/audit_tongjian.js` 自动执行 11 项零依赖结构校验（涵盖目录拆分与首屏体积上限、Schema、安全头、人物/政权引用、图谱无重叠、按节消歧、纯简中关于与快搜、坐标一致性、春秋短标题、Check 10 全卷逐段白话 1:1 对齐/中文引号平衡/古典原文漏译检测，以及 Check 11 全卷 `arrows` 与 `territoryPatches` 零重复标签检测）；批量新增卷次时，配合 `scripts/tongjian/make_contact_sheet.js` 自动抓取每卷最高密度战役节拼贴为标注图，用于人工快速视觉抽检。
- **Route R2 卷十七起内容生产策略（`vol_017.json+`）**：
  - **战役态势全保真**：完整保留全部核心战役的行军箭头（`arrows`）与疆域演变/光晕补丁（`territoryPatches`），保持史地定标与视觉去重标准不降级。
  - **精炼人物规范库（Lean Person Wiki）**：自卷十七起采用精炼入库门槛——优先收录编年中出场 ≥ 2 次的核心人物，并使用双字及以上安全称谓（multi-char safe names），从源头避免单字或泛称误匹配，降低跨卷按节手工消歧维护负担。

## 开发路线图

- [x] PR-01 至 PR-05（Schema 校验、伴读浮窗、双层动态疆域、按卷构建流水线、政权本末与跨卷返航）
- [x] 卷一（周纪一）30 年完整编年、262 条胡注与逐段白话对照
- [x] Wave 1（屏幕空间统一模拟退火注记排布与底图重名城市去重）
- [x] Wave 2（人物名框选、人物百科卡片、别名与避讳消歧及行迹联动）
- [x] Wave 3（交互式 SVG 人物关系图谱与氏族师承谱系树）
- [x] 移动端三档底部抽屉适配（`peek` / `half` / `full`）与触控手势优化
- [x] 安全加固与工程门禁（`edgeone.json` CSP/HSTS、`SECURITY.md`、内容哈希防缓存与 GitHub Actions CI）
- [x] 站内三语「关于游目通鉴」弹窗与顶栏全局快搜桥接（人物/别名/史事/胡注/势力）
- [x] 卷二（周纪二，前 368—前 321 年）40 年完整编年、321 条胡注、逐段白话对照与动态疆域上线，卷三巴蜀/丹阳样本归位
- [x] 卷二人物志扩充至 70 位核心人物（按节消歧省称、氏族师承谱系与孙膑/孟子等懒加载地图行迹桥接）
- [x] 严格 CSP 加固（外置启动脚本消除 `unsafe-inline`）、史地校勘与全卷坐标定标
- [x] 伴读体验与多卷工程基建（`localStorage` 续读记忆、`#beat=` 一键直链分享、跨卷无缝翻页、跨卷同名古地名坐标一致性审计与 `verify_live.js --vols all`）
- [x] 卷三（周纪三，前 320—前 298 年）23 年完整编年、355 条胡注、逐段白话对照与动态疆域上线
- [x] 卷三核心人物志扩充至 100 位战国及通鉴核心人物（完成全 23 节按节消歧与同名谥号防误判）、全 93 节春秋笔法短标题（`shortTitle`）定标与 9 项确定性完整性审计落地
- [x] 卷四（周纪四，前 297—前 273 年）25 年完整编年、366 条胡注、逐段白话对照、动态疆域与全 118 节春秋笔法短标题上线
- [x] 卷四核心人物志扩充至 130 位战国及通鉴核心人物（补齐白起、蔺相如、廉颇、田单、信陵君、春申君等 30 位人物谱系与卷四全 25 节按节消歧）
- [x] 卷五（周纪五，前 272—前 256 年）16 年完整编年、331 条胡注、逐段白话对照、动态疆域与全 134 节春秋笔法短标题上线（《周纪》全五卷 134 节、1,635 条胡注完结）
- [x] 卷五核心人物志扩充至 160 位战国及通鉴核心人物（补齐范雎、赵奢、赵括、触龙、吕不韦、毛遂等 30 位人物谱系与卷五全 16 节按节消歧，《周纪》全五卷收官）
- [x] 卷六（秦纪一，前 255—前 228 年）28 年完整编年、371 条胡注、逐段白话对照、动态疆域与全 162 节春秋笔法短标题上线（累计 6 卷、162 节、2,006 条胡注）
- [x] 卷六核心人物志扩充至 190 位战国及秦初核心人物（补齐秦王政、李斯、李牧、王翦、韩非、荆轲、蔡泽、蒙骜、嫪毐、郑国、内史腾等 30 位人物谱系、8 项上游生平行迹联动与卷六全 28 节按节消歧）
- [x] 卷七（秦纪二，前 227—前 209 年）18 年完整编年、286 条胡注、逐段白话对照、动态疆域、张楚政权百科（11 个政权）与全 180 节春秋笔法短标题上线（累计 7 卷、180 节、2,292 条胡注）
- [x] 卷七核心人物志扩充至 220 位战国及秦初核心人物（补齐王贲、蒙恬、李信、项燕、张良、赵高、扶苏、胡亥、陈胜、吴广、章邯、刘邦、项梁、项羽等 30 位人物谱系、9 项上游生平行迹联动与卷七全 18 节按节消歧）
- [x] 卷八（秦纪三，前 208—前 207 年）10 节同年份多战役完整编年、265 条胡注、逐段白话对照、动态疆域、楚怀王·西楚政权（12 个政权）与 250 位核心人物志收官整部《秦纪》三卷（累计 8 卷、190 节、2,557 条胡注）
- [x] 汉纪基建升级（Unit H0：人物规范库按朝代双分片 `persons_zhanguo.json` 492 KB + `persons_qinhan.json` 476 KB 按需加载、新增西汉/三秦/赵代/南越政权至 16 个、构建流水线新增 `beatSplits` 同年份多战役确定性拆节引擎）
- [x] 卷九（汉纪一，前 206—前 205 年）10 节同年份多战役完整编年、206 条胡注、逐段白话对照、动态疆域与 280 位核心人物志上线（含鸿门宴、十八诸侯、登坛拜韩信、还定三秦、彭城之战、木罂渡河灭魏与双韩信/双王陵/穰侯隔离；累计 9 卷、200 节、2,763 条胡注）
- [x] 卷十（汉纪二，前 204—前 203 年）10 节同年份多战役完整编年、187 条胡注、逐段白话对照、动态疆域与 308 位战国秦汉人物志上线（含井陉背水破赵下燕、随何说黥布、张良借箸代筹、陈平反间范增、纪信诳楚、周苛骂楚、郦食其说齐、汜水破曹咎、广武对峙、潍水囊沙斩龙且与鸿沟之约；累计 10 卷、210 节、2,949 条胡注、16 政权）
- [x] Wave 2 首屏加载性能优化（按所读卷次时代定向加载人物分片、`<head>` 解除 `asset_versions.js` CSSOM 阻塞并提前 `<link rel="preload">` 当前卷与时代主分片 JSON、4 个非首屏脚本严格 CSP `'self'` 按需懒加载与紧凑 `catalog_data.js` 序列化）
- [x] 汉纪三分片基建升级（Unit H1：人物规范库扩展为三时代分片 `persons_zhanguo.json` 163 位 + `persons_qinhan.json` 145 位 + `persons_xihan.json` 56 位合计 364 位，按卷定向预加载 `vol 1–5 / 6–7 / 8–10 / 11–12 / 13+`；新增匈奴与闽越政权百科至 18 个）
- [x] 卷十一（汉纪三，前 202—前 200 年）10 节同年份多战役完整编年、262 条胡注、逐段白话对照与动态疆域上线（含垓下灭楚乌江自刎、定陶称帝南宫论三杰、田横五百士与赦季布斩丁公、娄敬张良议都关中、伪游云梦缚韩信、冒顿鸣镝统一匈奴、叔孙通定朝仪与白登之围；累计 11 卷、220 节、3,211 条胡注）
- [x] 卷十二（汉纪四，前 199—前 188 年）19 节完整编年、298 条胡注、逐段白话对照、动态疆域与 364 位战国秦汉人物志上线（含柏人脱险与和亲匈奴、贯高谋逆、陈豨反代、长乐钟室诛韩信、彭越英布覆亡、陆贾使南越封赵佗、商山四皓安太子、《大风歌》、高祖崩与惠帝即位、萧规曹随、冒顿嫚书季布止战、封东海王摇与除秦挟书律；累计 12 卷、239 节、3,509 条胡注、18 政权）
- [x] 卷十三（汉纪五，前 187—前 178 年）14 节完整编年、311 条胡注、逐段白话对照与动态疆域上线（含吕太后王诸吕与白马之盟、除三族罪妖言令、赵佗称南越武帝、刘章《耕田歌》斩吕、陆贾调和将相、周勃北军左袒平诸吕、迎立代王刘恒为汉文帝、陆贾再使南越赵佗去帝称藩、吴公荐贾谊、贾山《至言》、袁盎揽辔却慎夫人坐与贾谊《论积贮疏》；累计 13 卷、253 节、3,820 条胡注）
- [x] 卷十四（汉纪六，前 177—前 170 年）12 节完整编年、292 条胡注、逐段白话对照、动态疆域与 398 位战国秦汉人物志上线（含灌婴高奴击匈奴与柴武平济北王兴居、张释之虎圈谏啬夫与中渭桥持法「天下之平」、张苍拜相、季布谏毁誉、薄太后掷冒絮明周勃冤、四铢钱与邓通吴王濞铜山、淮南厉王刘长谋反死雍、老上单于嗣立与中行说降胡、贾谊《治安策》、「一尺布」民歌与薄昭自杀司马光论公法外戚；三分片 163 + 145 + 90 合计 398 位人物，更新 `vol 11–14 -> [qinhan, xihan]` 与 `vol 15+ -> [xihan]` 路由；累计 14 卷、265 节、4,112 条胡注、18 政权）
- [x] 卷十五（汉纪七，前 169—前 155 年）16 节完整编年、315 条胡注、逐段白话对照与动态疆域上线（含贾谊再谏徙刘武王梁、晁错《言兵事疏》《守边劝农疏》《论贵粟疏》、河决酸枣、缇萦上书救父除肉刑与尽除田租、老上单于十四万骑入萧关与冯唐论廉颇李牧赦魏尚、分齐为六国分淮南为三国、新垣平玉杯改元诛夷、申屠嘉折辱邓通、军臣单于嗣立、周亚夫细柳营劳军、汉文帝遗诏短丧崩葬霸陵与汉景帝即位行三十税一；累计 15 卷、281 节、4,427 条胡注）
- [x] 卷十六（汉纪八，前 154—前 141 年）17 节完整编年、348 条胡注、逐段白话对照、动态疆域与 434 位战国秦汉人物志上线（含吴楚七国之乱爆发、袁盎请斩晁错于东市、周亚夫委梁绝粮道大破吴楚、东越鏦杀吴王濞与栾布郦寄平定齐赵、废栗太子立王皇后与刘彻为皇太子、苍鹰郅都、临江王刘荣自杀、梁孝王刺杀袁盎与田叔焚狱辞、分梁为五国与定箠令、李广百骑解鞍退胡、宁成任中尉、周亚夫下狱呕血死、汉景帝崩葬阳陵与汉武帝刘彻即位及班固赞文景之治极盛；三分片 `163 + 145 + 126` 合计 434 位人物，更新 `vol 11–15 -> [qinhan, xihan]` 与 `vol 16+ -> [xihan]` 纯单分片首屏路由；吕后与文景之治暨七国之乱（卷十三至卷十六）全线收官；累计 16 卷、298 节、4,775 条胡注、18 政权）
- [x] 294 卷可扩展架构升级（Unit R2-0：纯简体中文 UI 移除语言切换器与 `catalog_en_meta.json`、`catalog_data.js` 轻量化首屏清单 + 懒加载 `beats_index.json`、`sync_catalog.js` / `stamp_asset_versions.js` 零配置自动发现、`audit_tongjian.js` 升级 11 项自动化门禁与 `make_contact_sheet.js` 战役视觉抽检拼贴）
- [x] 卷十七至卷二十二（汉纪九至汉纪十四，前 140 至前 87 年，Unit R2-1 汉武帝五十四年全纪首轮试点）：69 节完整编年、2,056 条胡注、逐段白话对照、完整战役箭头与疆域补丁上线（涵盖建元罢黜百家、张骞凿空西域、马邑之谋、卫青出龙城收河南置朔方、主父偃推恩令、霍去病河西之战与漠北封狼居胥、桑弘羊盐铁均输与五铢钱、平南越置九郡、灭东越、平卫氏朝鲜置四郡、李广利伐大宛、李陵浚稽山与苏武牧羊、巫蛊之祸与太子刘据死难、轮台罪己诏与霍光托孤）；按 Route R2 精炼人物志门槛新增 44 位登场 ≥ 2 次的核心人物（双字安全匹配，三分片 `163 + 145 + 170` 合计 478 位，并接入卫青、霍去病、张骞、苏武上游生平行迹）；累计 22 卷、367 节、6,831 条胡注、18 政权
- [ ] 后续编年卷目（卷二十三《汉纪十五》起：推进汉昭帝、霍光辅政与昭宣中兴，沿 Route R2 流水线按六至八卷批次规模化交付）

## 致谢与来源参考

本项目的完成建立在以下开源项目、古籍整理社区与制图研究参考之上，谨致谢忱。

- **上游历史地图引擎与历代底图**。感谢开源项目 [江山时序（DeanChensj/jiangshan-map）](https://github.com/DeanChensj/jiangshan-map) 及其作者与贡献者。本项目基于其 SVG 历史地图框架、189 份历代疆域与政区快照、古今地名沿革与君主世系引擎、SRTM 与 GMTED2010 地形晕渲瓦片构建，并沿用其收录自 [Wikimedia Commons `Category:Guqin music`](https://commons.wikimedia.org/wiki/Category:Guqin_music) 的五首古琴公有领域录音（Charlie Huang 等演奏）。
- **《资治通鉴》原文与胡三省音注**。感谢中文维基文库（Wikisource）社区校录的 [《資治通鑒 (胡三省音注)》](https://zh.wikisource.org/wiki/%E8%B3%87%E6%B2%BB%E9%80%9A%E9%91%92_(%E8%83%A1%E4%B8%89%E7%9C%81%E9%9F%B3%E6%B3%A8))。原典为北宋司马光编撰、元代胡三省音注的公有领域古籍。
- **白话今译对照语料**。感谢开源仓库 [JY0284/zizhitongjian](https://github.com/JY0284/zizhitongjian) 整理的分卷结构化白话译文，用于本项目按年逐段对齐生成就地白话对照。
- **繁简字表与文本规范化**。感谢 [OpenCC](https://github.com/BYVoid/OpenCC) 及上游 `js/zh_hant.js` 提供的繁简映射字表；`scripts/tongjian/build_volume.py` 在此基础上补充了防扩展区罕用汉字误映射校验。
- **史地考据与地图注记方案参考**。
  - 战国古地名定标、疆域变动与本末纲目参考司马光《资治通鉴》、胡三省《资治通鉴音注》、袁枢《通鉴纪事本末》及谭其骧主编《中国历史地图集》。
  - 事件驱动疆域层通过 SVG `mask` 布尔并集遮罩挖空上游 `.polity-shape`，并在 `#tongjian-base-territory` 组级执行单次 `mix-blend-mode: multiply` 混合渲染以消除多边形重叠暗块。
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
