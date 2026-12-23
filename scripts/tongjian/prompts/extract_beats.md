# 《资治通鉴》单卷编年态势节点抽取提示词模板（TongjianBeat v1）

你是一位精通中国历史地理与《资治通鉴》（含胡三省注）的史料结构化工程师。
请根据下方提供的**第 {{VOLUME}} 卷（{{VOLUME_TITLE}}）**文白对照与胡三省注材料，将其切分为若干个具有明确时间、地理空间与政权/军事态势变化的核心编年节点（`TongjianBeat[]`），输出**严格合法的 JSON**（不要包裹多余说明文字）。

## 1. 输出 JSON 数据契约

顶层必须是如下对象：

```json
{
  "volume": {{VOLUME}},
  "title": "资治通鉴 · 卷{{VOLUME}} · {{VOLUME_TITLE}}",
  "beats": [
    {
      "id": "tj_v001_b01",
      "volume": {{VOLUME}},
      "year": -403,
      "eraLabel": "周威烈王二十三年",
      "title": "三家分晋：初命韩赵魏为诸侯",
      "shortTitle": "三家分晋",
      "segments": [
        { "type": "text", "content": "初命晋大夫魏斯、赵籍、韩虔为诸侯。" },
        { "type": "hu_note", "content": "【胡三省注】..." }
      ],
      "translation": "现代白话简译...",
      "places": [
        { "name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified" },
        { "name": "晋阳", "resolvedCoord": [112.551, 37.871], "status": "verified" }
      ],
      "territoryPatches": [
        {
          "id": "patch_example_id",
          "label": "河西归魏",
          "fromFaction": "秦",
          "toFaction": "魏",
          "tint": "#7a4988",
          "mode": "polygon",
          "polygon": [[109.52, 34.55], [110.28, 34.62], [110.56, 35.92], [109.42, 35.58]],
          "note": "简要史料依据"
        }
      ],
      "arrows": [
        {
          "faction": "魏",
          "tint": "#7a4988",
          "fromPlace": "安邑",
          "toPlace": "河西",
          "label": "吴起拓守西河"
        }
      ]
    }
  ]
}
```

## 2. 强约束校验清单（必须全部满足，否则无法通过 `validate_volume.js`）

1. **年份**：`year` 必须为 `[-403, 2026]` 范围内的**非零整数**（公元前用负数，如前 403 年为 `-403`）。
2. **正文与胡注严格分离**：
   - `segments` 至少包含 1 个 `"type": "text"` 段；
   - 所有胡三省注必须单独切分为 `"type": "hu_note"` 段，严禁与正文混写，严禁残留 HTML 标签。
3. **地名与歧义标注**：
   - `places[].name` 应尽量与 `"text"` 段中出现的古地名逐字一致，以便前端自动高亮；
   - 坐标格式为 WGS-84 `[lng, lat]`（东经在前、北纬在后）；
   - 古今重名或考证存疑地名（如丹阳、江州、西河、东阳等）须将 `status` 标为 `"ambiguous"`，供人工在地图上点选定标；确凿名城标 `"verified"`，自动匹配标 `"auto"`。
4. **`territoryPatches` 模式互斥**：
   - `mode: "polygon"` 必须提供不少于 3 个顶点的 `polygon`，且**严禁**同时填写 `centerPlace` 或 `radiusKm`；
   - `mode: "halo"` 必须提供非空 `centerPlace`（及可选正数 `radiusKm`），且**严禁**同时填写 `polygon`；
   - 每个 `patch` 与 `arrow` 必须提供合法十六进制颜色 `tint`（参考标准势力色：秦 `#3d3934`、魏 `#7a4988`、赵 `#b54434`、韩 `#d46b27`、齐 `#2b7270`、楚 `#2d6b3f`、燕 `#365880`、蜀 `#8c6239`、巴 `#52788a`、周 `#2585a3`、汉 `#9e352b`、唐 `#b8762c`、明 `#a6382e`、清 `#2e5266`）。
5. **箭头端点**：`arrows[].fromPlace` 与 `toPlace` 不可相同，且必须已在 `places` 中提供坐标或属于江山时序已知古城。
6. **唯一 ID**：同一卷内每个 `beat.id` 与每个 `beat` 内的 `patch.id` 均不得重复。
7. **春秋纲目短标题（`shortTitle`）**：
   - 每个 `beat` 须提供用于目录芯片展示的春秋纲目式 `shortTitle`，长度控制在 **2–10 个汉字**（schema 硬上限 14 字）；
   - 单一核心事件以 3–6 字直陈（如 `"三家分晋"`、`"田氏代齐"`），同年并列双事件以中圆点 `·` 连接 1–2 项提纲（如 `"主父传国·怀王入秦"`、`"甘茂拔宜阳·胡服骑射"`）；
   - **严禁**首尾残留标点（`：`、`:`、`、`、`，`、`,`、`；`、`;`、`·`）或控制字符，**严禁**机械截断词组。

---

## 3. 待抽取的单卷对齐语料

{{ALIGNED_PASSAGES}}
