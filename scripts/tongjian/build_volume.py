#!/usr/bin/env python3
"""
Tongjian Atlas Studio — Volume Data Build Pipeline (PR-04)

Supports:
  1. Fetching or reading Wikisource Hu Sanxing annotated HTML & JY0284/zizhitongjian classical+vernacular Markdown
  2. Nesting-safe HTML parsing separating classical body (`text`) and Hu Sanxing commentary (`hu_note`) with zero residual HTML tags
  3. Fast Traditional -> Simplified Chinese normalization (prefers OpenCC `t2s`, seamlessly falls back to repo `js/zh_hant.js` OpenCC table)
  4. Paragraph alignment between Wikisource commentary and JY0284 vernacular translations
  5. Generating standard LLM extraction prompts (`prompts/extract_beats.md`), calling OpenAI-compatible LLMs, OR building verified offline volume JSON
  6. Automatic schema validation via `node scripts/tongjian/validate_volume.js`
"""

from __future__ import annotations

import argparse
import copy
import html as html_lib
import json
import os
import re
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


REPO_ROOT = Path(__file__).resolve().parents[2]
ZH_HANT_JS = REPO_ROOT / "js" / "zh_hant.js"
MAP_DATA_JS = REPO_ROOT / "js" / "map_data.js"
PROMPT_TEMPLATE_PATH = Path(__file__).resolve().parent / "prompts" / "extract_beats.md"
VALIDATOR_JS = Path(__file__).resolve().parent / "validate_volume.js"
CURATION_DIR = REPO_ROOT / "data" / "tongjian" / "curation"


# ---------------------------------------------------------------------------
# 1. OpenCC / Traditional-to-Simplified Converter
# ---------------------------------------------------------------------------

class OpenCCConverter:
    """Traditional -> Simplified Chinese converter.

    Uses `opencc.OpenCC('t2s')` when installed; otherwise loads the repository's
    audited OpenCC character & phrase tables from `js/zh_hant.js` into a C-speed
    `str.translate` table (< 5 ms for a full Tongjian volume).
    """

    def __init__(self, zh_hant_path: Path = ZH_HANT_JS) -> None:
        self.backend = "fallback"
        self._opencc = None
        self._trans_table: Dict[int, str] = {}
        self._phrases: List[Tuple[str, str]] = []

        try:
            import opencc  # type: ignore

            self._opencc = opencc.OpenCC("t2s")
            self.backend = "opencc"
            return
        except Exception:
            self._opencc = None

        self._load_repo_opencc_table(zh_hant_path)

    def _load_repo_opencc_table(self, zh_hant_path: Path) -> None:
        mapping: Dict[str, str] = {}
        phrases: Dict[str, str] = {
            "西元": "公元",
            "資治通鑑": "资治通鉴",
            "胡三省註": "胡三省注",
            "註曰": "注曰",
            "後漢": "后汉",
            "後魏": "后魏",
            "後周": "后周",
            "戰國": "战国",
        }

        if zh_hant_path.exists():
            src = zh_hant_path.read_text(encoding="utf-8")
            m_s = re.search(r'const S_CHARS\s*=\s*"([^"]+)"', src)
            m_t = re.search(r'const T_CHARS\s*=\s*"([^"]+)"', src)
            if m_s and m_t:
                s_chars = m_s.group(1)
                t_chars = m_t.group(1)
                for tc, sc in zip(t_chars, s_chars):
                    if "\u4e00" <= tc <= "\u9fff" and "\u3400" <= sc <= "\u4dbf":
                        continue
                    mapping.setdefault(tc, sc)

            m_et = re.search(r'const EXTRA_T\s*=\s*"([^"]+)"', src)
            m_es = re.search(r'const EXTRA_S\s*=\s*"([^"]+)"', src)
            if m_et and m_es:
                for tc, sc in zip(m_et.group(1), m_es.group(1)):
                    if "\u4e00" <= tc <= "\u9fff" and "\u3400" <= sc <= "\u4dbf":
                        continue
                    mapping[tc] = sc

            m_p = re.search(r"const PHRASES_T2S\s*=\s*(\{[^}]+\})", src)
            if m_p:
                try:
                    loaded = json.loads(m_p.group(1))
                    if isinstance(loaded, dict):
                        phrases.update(loaded)
                except Exception:
                    pass

        # Essential classical ZZTJ variants not always 1-to-1 in modern tables
        extra_classical = {
            "鑑": "鉴",
            "註": "注",
            "於": "于",
            "裏": "里",
            "裡": "里",
            "後": "后",
            "臺": "台",
            "復": "复",
            "覆": "覆",
            "餘": "余",
            "雲": "云",
            "為": "为",
            "爲": "为",
            "眾": "众",
            "衆": "众",
            "與": "与",
            "無": "无",
            "齊": "齐",
            "趙": "赵",
            "韓": "韩",
            "衛": "卫",
            "鄭": "郑",
            "晉": "晋",
            "魯": "鲁",
            "陳": "陈",
            "滅": "灭",
            "擊": "击",
            "圍": "围",
            "遷": "迁",
            "軍": "军",
            "師": "师",
            "國": "国",
            "將": "将",
            "帥": "帅",
            "陽": "阳",
            "陰": "阴",
            "東": "东",
            "關": "关",
            "縣": "县",
            "華": "华",
            "漢": "汉",
            "紀": "纪",
            "傳": "传",
            "說": "说",
            "諫": "谏",
            "諸": "诸",
            "謀": "谋",
            "請": "请",
            "謂": "谓",
            "讓": "让",
            "諡": "谥",
            "戰": "战",
            "敗": "败",
            "勝": "胜",
            "歸": "归",
            "從": "从",
            "執": "执",
            "據": "据",
            "築": "筑",
            "稱": "称",
            "立": "立",
            "歲": "岁",
            "萬": "万",
            "億": "亿",
            "來": "来",
            "時": "时",
            "書": "书",
            "會": "会",
            "長": "长",
            "門": "门",
            "開": "开",
            "間": "间",
            "馬": "马",
            "騎": "骑",
            "車": "车",
            "輕": "轻",
            "輔": "辅",
            "輩": "辈",
            "達": "达",
            "進": "进",
            "遠": "远",
            "還": "还",
            "邊": "边",
            "鄧": "邓",
            "鄭": "郑",
            "鄰": "邻",
            "鄴": "邺",
            "鄲": "郸",
            "邯": "邯",
            "愼": "慎",
            "榖": "谷",
            "陜": "陕",
            "醜": "丑",
            "敎": "教",
            "擣": "捣",
            "懽": "欢",
            "\U000233cc": "杞",
            "鐵": "铁",
            "鎮": "镇",
            "鐘": "钟",
            "錢": "钱",
            "錯": "错",
            "險": "险",
            "隨": "随",
            "隱": "隐",
            "難": "难",
            "離": "离",
            "雲": "云",
            "頭": "头",
            "領": "领",
            "頻": "频",
            "題": "题",
            "願": "愿",
            "風": "风",
            "飛": "飞",
            "食": "食",
            "飢": "饥",
            "饑": "饥",
            "養": "养",
            "餘": "余",
            "館": "馆",
            "鮮": "鲜",
            "鳥": "鸟",
            "鳳": "凤",
            "黃": "黄",
            "黨": "党",
            "龍": "龙",
            "龜": "龟",
            "處": "处",
            "備": "备",
            "奪": "夺",
            "婦": "妇",
            "孫": "孙",
            "學": "学",
            "實": "实",
            "寵": "宠",
            "對": "对",
            "導": "导",
            "壽": "寿",
            "屬": "属",
            "屢": "屡",
            "岡": "冈",
            "嶺": "岭",
            "廣": "广",
            "慶": "庆",
            "應": "应",
            "廟": "庙",
            "廢": "废",
            "異": "异",
            "棄": "弃",
            "張": "张",
            "強": "强",
            "當": "当",
            "錄": "录",
            "徹": "彻",
            "徑": "径",
            "懷": "怀",
            "愛": "爱",
            "懼": "惧",
            "懲": "惩",
            "懸": "悬",
            "數": "数",
            "斷": "断",
            "舊": "旧",
            "顯": "显",
            "曉": "晓",
            "機": "机",
            "殺": "杀",
            "權": "权",
            "條": "条",
            "來": "来",
            "楊": "杨",
            "極": "极",
            "構": "构",
            "樂": "乐",
            "樓": "楼",
            "標": "标",
            "樹": "树",
            "橋": "桥",
            "歡": "欢",
            "殘": "残",
            "毀": "毁",
            "畢": "毕",
            "氣": "气",
            "決": "决",
            "治": "治",
            "況": "况",
            "河": "河",
            "澤": "泽",
            "濟": "济",
            "漁": "渔",
            "溫": "温",
            "滅": "灭",
            "漢": "汉",
            "滿": "满",
            "漸": "渐",
            "淵": "渊",
            "災": "灾",
            "燒": "烧",
            "營": "营",
            "爭": "争",
            "爵": "爵",
            "獨": "独",
            "獻": "献",
            "王": "王",
            "現": "现",
            "環": "环",
            "產": "产",
            "當": "当",
            "畫": "画",
            "異": "异",
            "發": "发",
            "盡": "尽",
            "監": "监",
            "蓋": "盖",
            "盜": "盗",
            "眾": "众",
            "禮": "礼",
            "禍": "祸",
            "祿": "禄",
            "稱": "称",
            "積": "积",
            "稅": "税",
            "穩": "稳",
            "窮": "穷",
            "立": "立",
            "競": "竞",
            "筆": "笔",
            "策": "策",
            "簡": "简",
            "節": "节",
            "範": "范",
            "築": "筑",
            "糧": "粮",
            "紀": "纪",
            "約": "约",
            "納": "纳",
            "紙": "纸",
            "級": "级",
            "紛": "纷",
            "細": "细",
            "終": "终",
            "組": "组",
            "經": "经",
            "結": "结",
            "絕": "绝",
            "給": "给",
            "統": "统",
            "絲": "丝",
            "絳": "绛",
            "維": "维",
            "綱": "纲",
            "網": "网",
            "縣": "县",
            "縱": "纵",
            "總": "总",
            "績": "绩",
            "繁": "繁",
            "繼": "继",
            "續": "续",
            "罪": "罪",
            "罰": "罚",
            "罷": "罢",
            "義": "义",
            "習": "习",
            "聞": "闻",
            "聯": "联",
            "聲": "声",
            "職": "职",
            "聽": "听",
            "肅": "肃",
            "勝": "胜",
            "能": "能",
            "臣": "臣",
            "臨": "临",
            "舉": "举",
            "興": "兴",
            "舊": "旧",
            "與": "与",
            "艦": "舰",
            "艱": "艰",
            "藝": "艺",
            "節": "节",
            "范": "范",
            "荊": "荆",
            "草": "草",
            "榮": "荣",
            "華": "华",
            "萬": "万",
            "葉": "叶",
            "著": "著",
            "蓋": "盖",
            "蘇": "苏",
            "虜": "虏",
            "處": "处",
            "虛": "虚",
            "號": "号",
            "虧": "亏",
            "雖": "虽",
            "蠻": "蛮",
            "衛": "卫",
            "補": "补",
            "襲": "袭",
            "見": "见",
            "規": "规",
            "視": "视",
            "親": "亲",
            "覺": "觉",
            "觀": "观",
            "解": "解",
            "觸": "触",
            "計": "计",
            "討": "讨",
            "訓": "训",
            "託": "托",
            "記": "记",
            "訟": "讼",
            "訪": "访",
            "設": "设",
            "許": "许",
            "訴": "诉",
            "詔": "诏",
            "評": "评",
            "詞": "词",
            "試": "试",
            "詩": "诗",
            "詰": "诘",
            "誠": "诚",
            "誅": "诛",
            "話": "话",
            "該": "该",
            "詳": "详",
            "語": "语",
            "誤": "误",
            "說": "说",
            "誰": "谁",
            "課": "课",
            "調": "调",
            "談": "谈",
            "請": "请",
            "諒": "谅",
            "論": "论",
            "諸": "诸",
            "諺": "谚",
            "諾": "诺",
            "謀": "谋",
            "謁": "谒",
            "謂": "谓",
            "諭": "谕",
            "諫": "谏",
            "諱": "讳",
            "諡": "谥",
            "講": "讲",
            "謝": "谢",
            "謠": "谣",
            "謹": "谨",
            "證": "证",
            "議": "议",
            "譽": "誉",
            "讀": "读",
            "變": "变",
            "讓": "让",
            "讚": "赞",
            "豐": "丰",
            "貞": "贞",
            "負": "负",
            "財": "财",
            "貢": "贡",
            "貧": "贫",
            "貨": "货",
            "責": "责",
            "貴": "贵",
            "買": "买",
            "費": "费",
            "賀": "贺",
            "賊": "贼",
            "賄": "贿",
            "資": "资",
            "賈": "贾",
            "賞": "赏",
            "賢": "贤",
            "賣": "卖",
            "賦": "赋",
            "質": "质",
            "賜": "赐",
            "賴": "赖",
            "贈": "赠",
            "贊": "赞",
            "贏": "赢",
            "趙": "赵",
            "起": "起",
            "越": "越",
            "躍": "跃",
            "軍": "军",
            "載": "载",
            "輔": "辅",
            "輕": "轻",
            "輝": "辉",
            "輩": "辈",
            "輪": "轮",
            "輸": "输",
            "轉": "转",
            "辭": "辞",
            "辯": "辩",
            "農": "农",
            "迎": "迎",
            "近": "近",
            "返": "返",
            "追": "追",
            "退": "退",
            "逆": "逆",
            "通": "通",
            "連": "连",
            "進": "进",
            "運": "运",
            "過": "过",
            "達": "达",
            "違": "违",
            "遠": "远",
            "遣": "遣",
            "適": "适",
            "遭": "遭",
            "遷": "迁",
            "選": "选",
            "遺": "遗",
            "避": "避",
            "還": "还",
            "邊": "边",
            "邏": "逻",
            "邑": "邑",
            "邦": "邦",
            "邪": "邪",
            "邱": "丘",
            "郡": "郡",
            "部": "部",
            "郭": "郭",
            "郵": "邮",
            "都": "都",
            "鄉": "乡",
            "鄭": "郑",
            "鄰": "邻",
            "鄧": "邓",
            "釋": "释",
            "里": "里",
            "重": "重",
            "野": "野",
            "量": "量",
            "金": "金",
            "針": "针",
            "釣": "钓",
            "鉅": "巨",
            "銀": "银",
            "銅": "铜",
            "銘": "铭",
            "銳": "锐",
            "銷": "销",
            "鋒": "锋",
            "錦": "锦",
            "錯": "错",
            "錫": "锡",
            "錢": "钱",
            "錄": "录",
            "鎮": "镇",
            "鏡": "镜",
            "鐘": "钟",
            "鐵": "铁",
            "鑄": "铸",
            "鑑": "鉴",
            "長": "长",
            "門": "门",
            "閉": "闭",
            "開": "开",
            "閏": "闰",
            "閒": "闲",
            "間": "间",
            "閣": "阁",
            "閥": "阀",
            "閱": "阅",
            "關": "关",
            "防": "防",
            "阻": "阻",
            "阿": "阿",
            "附": "附",
            "降": "降",
            "限": "限",
            "陣": "阵",
            "除": "除",
            "陰": "阴",
            "陳": "陈",
            "陵": "陵",
            "陶": "陶",
            "陷": "陷",
            "陸": "陆",
            "陽": "阳",
            "階": "阶",
            "際": "际",
            "險": "险",
            "隨": "随",
            "隱": "隐",
            "隴": "陇",
            "隸": "隶",
            "隻": "只",
            "雄": "雄",
            "雅": "雅",
            "集": "集",
            "雖": "虽",
            "雙": "双",
            "雜": "杂",
            "雞": "鸡",
            "離": "离",
            "難": "难",
            "雲": "云",
            "靈": "灵",
            "靜": "静",
            "非": "非",
            "面": "面",
            "革": "革",
            "韓": "韩",
            "韋": "韦",
            "音": "音",
            "響": "响",
            "頁": "页",
            "頂": "顶",
            "項": "项",
            "順": "顺",
            "須": "须",
            "頌": "颂",
            "預": "预",
            "頑": "顽",
            "頒": "颁",
            "頓": "顿",
            "頗": "颇",
            "領": "领",
            "頭": "头",
            "頻": "频",
            "顆": "颗",
            "題": "题",
            "額": "额",
            "顏": "颜",
            "願": "愿",
            "類": "类",
            "顧": "顾",
            "顯": "显",
            "風": "风",
            "飛": "飞",
            "飲": "饮",
            "飯": "饭",
            "飾": "饰",
            "飽": "饱",
            "養": "养",
            "餘": "余",
            "館": "馆",
            "饒": "饶",
            "饑": "饥",
            "首": "首",
            "香": "香",
            "馬": "马",
            "馭": "驭",
            "馮": "冯",
            "馳": "驰",
            "駐": "驻",
            "駕": "驾",
            "騎": "骑",
            "騙": "骗",
            "騷": "骚",
            "驅": "驱",
            "驗": "验",
            "驚": "惊",
            "驛": "驿",
            "驟": "骤",
            "高": "高",
            "魏": "魏",
            "魯": "鲁",
            "鮮": "鲜",
            "鳥": "鸟",
            "鳴": "鸣",
            "鴻": "鸿",
            "鳳": "凤",
            "鶴": "鹤",
            "鷹": "鹰",
            "鹽": "盐",
            "麗": "丽",
            "麥": "麦",
            "黃": "黄",
            "黎": "黎",
            "黑": "黑",
            "默": "默",
            "黨": "党",
            "齊": "齐",
            "齒": "齿",
            "齡": "龄",
            "龍": "龙",
            "龜": "龟",
            "卽": "即",
            "旣": "既",
            "鄕": "乡",
            "幷": "并",
            "眞": "真",
            "啓": "启",
            "緜": "绵",
            "鬬": "斗",
            "隄": "堤",
            "嚮": "向",
            "竈": "灶",
            "羣": "群",
            "衞": "卫",
            "敍": "叙",
            "愼": "慎",
            "陜": "陕",
            "鎭": "镇",
            "敎": "教",
            "歎": "叹",
            "醜": "丑",
            "陿": "狭",
            "驩": "欢",
            "淩": "凌",
            "鑒": "鉴",
            "濕": "湿",
        }
        for tc, sc in extra_classical.items():
            mapping.setdefault(tc, sc)

        self._trans_table = str.maketrans(mapping)
        self._phrases = sorted(phrases.items(), key=lambda kv: -len(kv[0]))
        self.backend = "repo-opencc-table"

    def convert(self, text: str) -> str:
        if not text:
            return ""
        if self._opencc is not None:
            return self._opencc.convert(text)
        out = text
        for src_p, dst_p in self._phrases:
            if src_p in out:
                out = out.replace(src_p, dst_p)
        return out.translate(self._trans_table)


# ---------------------------------------------------------------------------
# 2. Nesting-Safe Wikisource HTML Parser (Zero Residual HTML Tags)
# ---------------------------------------------------------------------------

_HU_STYLE_RE = re.compile(
    r"(?:color\s*:\s*(?:#[0-9a-fA-F]{3,6}|green|darkgreen|olive|teal|maroon|brown|gray|grey|rgb\()|font-size\s*:\s*(?:smaller|small|8[0-9]%|90%|0\.[789]em))",
    re.IGNORECASE,
)
_HU_CLASS_TOKENS = {
    "hu-note",
    "hu_note",
    "inline-note",
    "double-line-note",
    "ws-note",
    "commentary",
    "small",
    "zh-note",
}
_SKIP_TAGS = {"script", "style", "noscript"}
_SKIP_IDS = {"headercontainer", "toc", "plainsister", "catlinks", "mw-navigation"}
_SKIP_CLASSES = {
    "mw-editsection",
    "reference",
    "noprint",
    "navbox",
    "ws-noexport",
    "ws-header",
    "ws-footer",
    "licensecontainer",
    "licensebanner",
    "licensetpl",
    "toc",
    "sisitem",
    "plainlinks",
    "mw-empty-elt",
}
_HIDDEN_STYLE_RE = re.compile(
    r"(?:font-size\s*:\s*0(?:px|em|rem|%|pt)?|color\s*:\s*transparent|display\s*:\s*none)(?:\s*;|\s*$)",
    re.IGNORECASE,
)
_BLOCK_TAGS = {"p", "div", "li", "blockquote", "dd", "dt"}
_HEADING_TAGS = {"h1", "h2", "h3", "h4"}
_TAG_RESIDUAL_RE = re.compile(r"<[^>]+>")
_WS_COLLAPSE_RE = re.compile(r"[ \t\r\f\v]+")
_ZHANG_COLLATION_RE = re.compile(r"【章[：:︰][^】]*】")
_BOILERPLATE_MARKERS = (
    "公有领域",
    "姊妹计划",
    "奉敕编辑",
    "返回顶部",
    "Public domain",
)


def _clean_segment_text(raw: str) -> str:
    txt = html_lib.unescape(raw)
    txt = txt.replace("\u200b", "").replace("\ufeff", "").replace("\xa0", " ")
    txt = txt.replace("\ufe30", "：").replace("\u2027", "·")
    txt = _TAG_RESIDUAL_RE.sub("", txt)
    txt = _WS_COLLAPSE_RE.sub(" ", txt)
    txt = re.sub(r"\n+", "", txt)
    return txt.strip()


def _is_hu_note_tag(tag: str, attrs_dict: Dict[str, str]) -> bool:
    if tag == "small":
        return True
    cls_str = attrs_dict.get("class", "")
    if cls_str:
        tokens = set(cls_str.lower().split())
        if tokens & _HU_CLASS_TOKENS:
            return True
    if attrs_dict.get("data-note-type", "").lower() in {"hu", "hu_note", "commentary"}:
        return True
    if tag in {"span", "font"}:
        style = attrs_dict.get("style", "")
        if style and _HU_STYLE_RE.search(style):
            return True
        if tag == "font" and attrs_dict.get("color"):
            return True
    return False


def _is_skip_tag(tag: str, attrs_dict: Dict[str, str]) -> bool:
    if tag in _SKIP_TAGS:
        return True
    elem_id = attrs_dict.get("id", "").strip().lower()
    if elem_id in _SKIP_IDS:
        return True
    cls_str = attrs_dict.get("class", "")
    if cls_str:
        tokens = set(cls_str.lower().split())
        if tokens & _SKIP_CLASSES:
            return True
    style = attrs_dict.get("style", "")
    if style and _HIDDEN_STYLE_RE.search(style):
        return True
    if tag == "sup" and ("reference" in cls_str.lower() or elem_id.startswith("cite_ref")):
        return True
    return False


class _WikisourceHuNoteParser(HTMLParser):
    """Stateful nesting-aware parser separating classical body text from Hu Sanxing notes."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.paragraphs: List[Dict[str, Any]] = []
        self._current_heading = ""
        self._in_heading_depth = 0
        self._heading_buf: List[str] = []

        self._tag_stack: List[Tuple[str, bool, bool]] = []  # (tag, is_note_opener, is_skip_opener)
        self._note_depth = 0
        self._skip_depth = 0

        self._cur_segments: List[Dict[str, str]] = []
        self._cur_type: Optional[str] = None
        self._cur_buf: List[str] = []

    def _flush_segment(self) -> None:
        if self._cur_type is None or not self._cur_buf:
            self._cur_buf = []
            return
        content = _clean_segment_text("".join(self._cur_buf))
        self._cur_buf = []
        if not content:
            return
        if self._cur_segments and self._cur_segments[-1]["type"] == self._cur_type:
            self._cur_segments[-1]["content"] += content
        else:
            self._cur_segments.append({"type": self._cur_type, "content": content})

    def _flush_paragraph(self) -> None:
        self._flush_segment()
        if not self._cur_segments:
            return
        if any(s["type"] == "text" for s in self._cur_segments):
            self.paragraphs.append(
                {
                    "heading": self._current_heading,
                    "segments": self._cur_segments,
                }
            )
        self._cur_segments = []
        self._cur_type = None

    def handle_starttag(self, tag: str, attrs: List[Tuple[str, Optional[str]]]) -> None:
        t = tag.lower()
        attrs_dict = {k.lower(): (v or "") for k, v in attrs}

        is_skip = _is_skip_tag(t, attrs_dict)
        if is_skip:
            self._skip_depth += 1
            self._tag_stack.append((t, False, True))
            return

        if self._skip_depth > 0:
            self._tag_stack.append((t, False, False))
            return

        if t in _HEADING_TAGS:
            self._flush_paragraph()
            self._in_heading_depth += 1
            self._heading_buf = []
            self._tag_stack.append((t, False, False))
            return

        if t in _BLOCK_TAGS and self._note_depth == 0:
            self._flush_paragraph()

        is_note = _is_hu_note_tag(t, attrs_dict)
        if is_note:
            if self._note_depth == 0:
                self._flush_segment()
            self._note_depth += 1

        self._tag_stack.append((t, is_note, False))

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        # Pop matching tag cleanly even on slightly malformed HTML
        matched_idx = -1
        for idx in range(len(self._tag_stack) - 1, -1, -1):
            if self._tag_stack[idx][0] == t:
                matched_idx = idx
                break
        if matched_idx == -1:
            return

        popped = self._tag_stack[matched_idx:]
        del self._tag_stack[matched_idx:]

        for p_tag, was_note, was_skip in reversed(popped):
            if was_skip:
                self._skip_depth = max(0, self._skip_depth - 1)
            if p_tag in _HEADING_TAGS and self._in_heading_depth > 0:
                self._in_heading_depth -= 1
                if self._in_heading_depth == 0:
                    hd = _clean_segment_text("".join(self._heading_buf))
                    if hd:
                        self._current_heading = hd
                    self._heading_buf = []
            if was_note and self._note_depth > 0:
                self._note_depth -= 1
                if self._note_depth == 0:
                    self._flush_segment()
            if p_tag in _BLOCK_TAGS and self._note_depth == 0 and self._skip_depth == 0:
                self._flush_paragraph()

    def handle_data(self, data: str) -> None:
        if self._skip_depth > 0 or not data:
            return
        if self._in_heading_depth > 0:
            self._heading_buf.append(data)
            return

        seg_type = "hu_note" if self._note_depth > 0 else "text"
        if self._cur_type is not None and self._cur_type != seg_type:
            self._flush_segment()
        self._cur_type = seg_type
        self._cur_buf.append(data)

    def finalize(self) -> List[Dict[str, Any]]:
        self._flush_paragraph()
        return self.paragraphs


def parse_wikisource_html(
    html_text: str, converter: Optional[OpenCCConverter] = None
) -> List[Dict[str, Any]]:
    """Parse Wikisource HTML into clean paragraphs with separated `text` & `hu_note` segments."""
    parser = _WikisourceHuNoteParser()
    parser.feed(html_text)
    parser.close()
    raw_paragraphs = parser.finalize()

    conv = converter.convert if converter is not None else (lambda s: s)
    out: List[Dict[str, Any]] = []
    for para in raw_paragraphs:
        segs: List[Dict[str, str]] = []
        for s in para["segments"]:
            cleaned = conv(s["content"]).replace("〈", "").replace("〉", "").strip()
            # Strip enclosing Wikisource note brackets like 〔...〕 or 【...】 consistently if note
            if s["type"] == "hu_note":
                if (cleaned.startswith("〔") and cleaned.endswith("〕")) or (
                    cleaned.startswith("[") and cleaned.endswith("]")
                ):
                    cleaned = cleaned[1:-1].strip()
                # Strip Qing-era Zhang Yu collation remarks 【章：…】 cleanly
                cleaned = _ZHANG_COLLATION_RE.sub("", cleaned).strip()
                cleaned = re.sub(r"^(?:【|\[|〔)?胡三省注(?:】|\]|〕)?[:：]?\s*", "", cleaned).strip()
                if cleaned:
                    cleaned = f"【胡三省注】{cleaned}"
            if cleaned:
                # Coalesce adjacent text segments (e.g. after dropping a pure 【章：…】 collation tag)
                if segs and segs[-1]["type"] == "text" and s["type"] == "text":
                    segs[-1]["content"] += cleaned
                else:
                    segs.append({"type": s["type"], "content": cleaned})
        if not any(s["type"] == "text" for s in segs):
            continue
        plain_body = "".join(s["content"] for s in segs if s["type"] == "text")
        if any(marker in plain_body for marker in _BOILERPLATE_MARKERS):
            continue
        out.append(
            {
                "heading": conv(para.get("heading", "")),
                "segments": segs,
            }
        )
    return out


# ---------------------------------------------------------------------------
# 2b. Annalistic Reign & Year Grouper (Shape A: 1 Beat = 1 Recorded Year)
# ---------------------------------------------------------------------------

_ZH_DIGIT_MAP = {
    "〇": "0",
    "○": "0",
    "零": "0",
    "一": "1",
    "二": "2",
    "三": "3",
    "四": "4",
    "五": "5",
    "六": "6",
    "七": "7",
    "八": "8",
    "九": "9",
}
_YEAR_HINT_RE = re.compile(
    r"(?:(?:公元)?(前)\s*(\d{1,4})\s*年?|公元\s*(\d{1,4})\s*年?|(?<![卷第册条节页百千万])(\d{1,4})\s*年)"
)
_ZH_YEAR_BCE_RE = re.compile(r"(?:公元)?前\s*([〇○零一二三四五六七八九]{1,4})\s*年?")
_ZH_YEAR_CE_RE = re.compile(
    r"(?:公元|[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥][、，,\s]+)([〇○零一二三四五六七八九]{1,4})\s*年?"
)
_KING_HEADER_RE = re.compile(
    r"^((?:周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐|后梁|后唐|后晋|后汉|后周)?[\u4e00-\u9fff]{1,5}(?:王|皇帝|帝|公|后|主))(?:[上中下](?:之[上中下])?|之[上中下]|[甲乙丙丁戊己庚辛壬癸])?$"
)
_YEAR_HEADER_TEXT_RE = re.compile(
    r"^(?:(?:周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐|后梁|后唐|后晋|后汉|后周)?[\u4e00-\u9fff]{1,6})?([元一二三四五六七八九十廿卅]+年)$"
)
_HEADING_YEAR_PREFIX_RE = re.compile(
    r"^((?:(?:周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐|后梁|后唐|后晋|后汉|后周)?[\u4e00-\u9fff]{1,6})?[元一二三四五六七八九十廿卅]+年)"
)
_LEADING_GANZHI_PAREN_RE = re.compile(r"^[（(][^）)]*[）)]\s*")
_DYNASTY_FROM_TITLE_RE = re.compile(r"^(后梁|后唐|后晋|后汉|后周|周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐)纪")


def _parse_zh_positional_digits(raw: str) -> Optional[int]:
    digits = "".join(_ZH_DIGIT_MAP.get(ch, "") for ch in raw)
    if not digits or len(digits) != len(raw):
        return None
    return int(digits)


def extract_year_from_text(text: str) -> Optional[int]:
    """Extract signed historical year (-403..2026, non-zero) from Arabic or Chinese numerals."""
    src = text or ""
    m = _YEAR_HINT_RE.search(src)
    if m:
        raw_digits = m.group(2) or m.group(3) or m.group(4)
        if raw_digits:
            val = int(raw_digits)
            if val != 0:
                year = -val if m.group(1) else val
                if -403 <= year <= 2026:
                    return year

    m_bce = _ZH_YEAR_BCE_RE.search(src)
    if m_bce:
        val = _parse_zh_positional_digits(m_bce.group(1))
        if val is not None and val != 0:
            year = -val
            if -403 <= year <= 2026:
                return year

    m_ce = _ZH_YEAR_CE_RE.search(src)
    if m_ce:
        val = _parse_zh_positional_digits(m_ce.group(1))
        if val is not None and 1 <= val <= 2026:
            return val

    return None


def _extract_dynasty_prefix(volume_title: str) -> str:
    m = _DYNASTY_FROM_TITLE_RE.search(volume_title or "")
    return m.group(1) if m else ""


def _extract_era_name(year_text: str) -> str:
    m = re.match(r"^([\u4e00-\u9fff]{2,4})(?:[元一二三四五六七八九十廿卅]+年)$", (year_text or "").strip())
    if not m:
        return ""
    prefix = m.group(1)
    if prefix.endswith(("王", "帝", "公", "侯", "后", "主")):
        return ""
    return prefix


def _build_era_label(
    dynasty_prefix: str, king_name: str, year_text: str, active_era: str = ""
) -> str:
    base = year_text.strip()
    if re.fullmatch(r"[元一二三四五六七八九十廿卅]+年", base):
        if active_era:
            base = f"{active_era}{base}"
        elif king_name:
            base = f"{king_name}{base}"
    if dynasty_prefix and not base.startswith(dynasty_prefix):
        base = f"{dynasty_prefix}{base}"
    return base


def _is_annalistic_year_para(para: Dict[str, Any]) -> Tuple[bool, Optional[int], str, Optional[str]]:
    """Detect Wikisource annalistic year header paragraph like `二十三年（戊寅、前四○三）...`."""
    text_parts = [s["content"] for s in para["segments"] if s["type"] == "text"]
    body = "".join(text_parts).strip()
    if not body or len(body) > 16 or any(p in body for p in "。，；：？！「」『』①②③④⑤⑥⑦⑧⑨⑩"):
        return False, None, "", None
    if not _YEAR_HEADER_TEXT_RE.match(body):
        return False, None, "", None

    note_parts = [s["content"] for s in para["segments"] if s["type"] == "hu_note"]
    yr = extract_year_from_text(" ".join(note_parts))
    if yr is None:
        yr = extract_year_from_text(body)
    if yr is None:
        return False, None, "", None

    # Preserve substantive year-header Hu commentary (skip pure date-only parentheticals)
    substantive_notes: List[str] = []
    for note in note_parts:
        inner = re.sub(r"^【胡三省注】", "", note).strip()
        inner = _LEADING_GANZHI_PAREN_RE.sub("", inner).strip()
        if inner:
            substantive_notes.append(inner)
    year_note = f"【胡三省注】{''.join(substantive_notes)}" if substantive_notes else None
    return True, yr, body, year_note


def _is_king_reign_para(para: Dict[str, Any]) -> Tuple[bool, str]:
    """Detect Wikisource king/emperor reign header paragraph like `<p><b>威烈王</b><small>...</small></p>`."""
    text_parts = [s["content"] for s in para["segments"] if s["type"] == "text"]
    body = "".join(text_parts).strip()
    if not body or len(body) > 10 or any(p in body for p in "。，；：？！「」『』①②③④⑤⑥⑦⑧⑨⑩年"):
        return False, ""
    m = _KING_HEADER_RE.match(body)
    if m:
        return True, m.group(1)
    return False, ""


def _append_paragraph_segments(target: List[Dict[str, str]], incoming: List[Dict[str, str]]) -> None:
    """Append a classical paragraph's segments into an annual bucket with `\\n\\n` separation."""
    if not incoming:
        return
    if not target:
        for seg in incoming:
            target.append({"type": seg["type"], "content": seg["content"]})
        return

    # Only add paragraph break if target already contains body text (not just a leading year note)
    has_prior_text = any(s["type"] == "text" for s in target)
    for idx, seg in enumerate(incoming):
        seg_type = seg["type"]
        content = seg["content"]
        if idx == 0 and has_prior_text:
            if seg_type == "text":
                if target[-1]["type"] == "text":
                    target[-1]["content"] += "\n\n" + content
                    continue
                content = "\n\n" + content
        if target and target[-1]["type"] == "text" and seg_type == "text":
            target[-1]["content"] += content
        else:
            target.append({"type": seg_type, "content": content})


def _parse_annalistic_year_heading(heading: str) -> Tuple[bool, Optional[int], str]:
    """Detect Wikisource `<h3>` annalistic year headings like `四十三年己丑、前二七二`."""
    raw = (heading or "").strip()
    if not raw or len(raw) > 36:
        return False, None, ""
    m = _HEADING_YEAR_PREFIX_RE.match(raw)
    if not m:
        return False, None, ""
    tail = raw[m.end() :]
    yr = extract_year_from_text(tail) if tail else None
    if yr is None:
        yr = extract_year_from_text(raw)
    if yr is None:
        return False, None, ""
    return True, yr, m.group(1)


def _parse_zh_ordinal_year(year_text: str) -> Optional[int]:
    """Parse Chinese reign-year ordinal suffix (e.g. '元年'->1, '八年'->8, '二十三年'->23)."""
    m = re.search(r"([元一二三四五六七八九十廿卅]+)年$", (year_text or "").strip())
    if not m:
        return None
    raw = m.group(1)
    if raw == "元":
        return 1
    dmap = {"一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9}
    if raw in dmap:
        return dmap[raw]
    if raw == "十":
        return 10
    if raw.startswith("十") and len(raw) == 2 and raw[1] in dmap:
        return 10 + dmap[raw[1]]
    if raw.startswith("廿"):
        return 20 + (dmap[raw[1]] if len(raw) == 2 and raw[1] in dmap else 0)
    if raw.startswith("卅"):
        return 30 + (dmap[raw[1]] if len(raw) == 2 and raw[1] in dmap else 0)
    if "十" in raw:
        parts = raw.split("十", 1)
        tens = dmap.get(parts[0])
        ones = 0 if not parts[1] else dmap.get(parts[1])
        if tens is not None and ones is not None:
            return tens * 10 + ones
    return None


def _is_bare_sequential_year_para(
    para: Dict[str, Any], prev_year: Optional[int], prev_ordinal: Optional[int]
) -> Tuple[bool, Optional[int], str]:
    """Fallback when Wikisource omits the parenthetical date annotation on an ordinal year header like `八年`."""
    if prev_year is None or prev_ordinal is None:
        return False, None, ""
    text_parts = [s["content"] for s in para["segments"] if s["type"] == "text"]
    body = "".join(text_parts).strip()
    if not body or len(body) > 10 or any(p in body for p in "。，；：？！「」『』①②③④⑤⑥⑦⑧⑨⑩"):
        return False, None, ""
    if not _YEAR_HEADER_TEXT_RE.match(body):
        return False, None, ""
    ordinal = _parse_zh_ordinal_year(body)
    if ordinal is None or ordinal != prev_ordinal + 1:
        return False, None, ""
    inferred = 1 if prev_year == -1 else prev_year + 1
    return True, inferred, body


def group_passages_by_year(
    ws_paragraphs: List[Dict[str, Any]], volume_title: str = ""
) -> List[Dict[str, Any]]:
    """Group Wikisource annalistic paragraphs into 1 passage per recorded year (Shape A).

    Supports both `<p>`-level year headers (Vol 1-4) and `<h3>`-level annalistic year headings
    (Vol 5+), while preserving single-paragraph curated `<h3>` fixtures unchanged.
    """
    has_annal_headers = any(_is_annalistic_year_para(p)[0] for p in ws_paragraphs)
    if not has_annal_headers:
        heading_years = [_parse_annalistic_year_heading(p.get("heading", "")) for p in ws_paragraphs]
        has_heading_years = any(h[0] for h in heading_years)
        has_king_banner = any(_is_king_reign_para(p)[0] for p in ws_paragraphs)
        seen_yrs = [h[1] for h in heading_years if h[0] and h[1] is not None]
        has_repeated_year = len(seen_yrs) > len(set(seen_yrs))
        if not (has_heading_years and (has_repeated_year or has_king_banner)):
            return ws_paragraphs

        dynasty_prefix = _extract_dynasty_prefix(volume_title)
        current_king = ""
        current_era_name = ""
        grouped_h: List[Dict[str, Any]] = []
        cur_bucket_h: Optional[Dict[str, Any]] = None
        cur_yr_h: Optional[int] = None

        for para, (is_hy, yr, yr_text) in zip(ws_paragraphs, heading_years):
            is_king, king_name = _is_king_reign_para(para)
            if is_king:
                current_king = king_name
                current_era_name = ""
                continue

            if is_hy and yr is not None:
                found_era = _extract_era_name(yr_text)
                if found_era:
                    current_era_name = found_era
                if cur_bucket_h is None or cur_yr_h != yr:
                    era_label = _build_era_label(dynasty_prefix, current_king, yr_text, current_era_name)
                    yr_disp = f"前{-yr}年" if yr < 0 else f"公元{yr}年"
                    cur_bucket_h = {
                        "heading": f"{era_label}（{yr_disp}）",
                        "eraLabel": era_label,
                        "year": yr,
                        "segments": [],
                    }
                    grouped_h.append(cur_bucket_h)
                    cur_yr_h = yr
                _append_paragraph_segments(cur_bucket_h["segments"], para["segments"])
            elif cur_bucket_h is not None:
                _append_paragraph_segments(cur_bucket_h["segments"], para["segments"])

        return [b for b in grouped_h if any(s["type"] == "text" for s in b["segments"])]

    dynasty_prefix = _extract_dynasty_prefix(volume_title)
    current_king = ""
    current_era_name = ""
    grouped: List[Dict[str, Any]] = []
    cur_bucket: Optional[Dict[str, Any]] = None
    prev_ordinal: Optional[int] = None

    for para in ws_paragraphs:
        is_king, king_name = _is_king_reign_para(para)
        if is_king:
            current_king = king_name
            current_era_name = ""
            continue

        is_yr, yr, yr_text, yr_note = _is_annalistic_year_para(para)
        if not is_yr and cur_bucket is not None:
            seq_ok, seq_yr, seq_text = _is_bare_sequential_year_para(
                para, cur_bucket.get("year"), prev_ordinal
            )
            if seq_ok and seq_yr is not None:
                is_yr, yr, yr_text, yr_note = True, seq_yr, seq_text, None

        if is_yr and yr is not None:
            found_era = _extract_era_name(yr_text)
            if found_era:
                current_era_name = found_era
            era_label = _build_era_label(dynasty_prefix, current_king, yr_text, current_era_name)
            yr_disp = f"前{-yr}年" if yr < 0 else f"公元{yr}年"
            cur_bucket = {
                "heading": f"{era_label}（{yr_disp}）",
                "eraLabel": era_label,
                "year": yr,
                "segments": [],
            }
            if yr_note:
                cur_bucket["segments"].append({"type": "hu_note", "content": yr_note})
            grouped.append(cur_bucket)
            prev_ordinal = _parse_zh_ordinal_year(yr_text)
            continue

        if cur_bucket is not None:
            _append_paragraph_segments(cur_bucket["segments"], para["segments"])

    return [b for b in grouped if any(s["type"] == "text" for s in b["segments"])]


# ---------------------------------------------------------------------------
# 3. JY0284/zizhitongjian Markdown Parser & Paragraph Aligner
# ---------------------------------------------------------------------------

_JY_EXPLICIT_MARKER_RE = re.compile(
    r"^(?:#{1,6}\s+|(?:\*\*|【)?(?:原文|古文|白话|译文|今译)(?:\*\*|】)?[:：]|>)",
    re.MULTILINE,
)
_JY_HEADER_PAREN_YEAR_RE = re.compile(
    r"(?:[（(][^）)]*(?:前\s*\d+|(?:公[元支年]|(?<=[子丑寅卯辰巳午未申酉戌亥、，,\s])元)\s*\d+)[^）)]*[）)]?|[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥][、，,\s]+(?:前\s*\d+|公[元支年]\s*\d+)\s*年?[）)])(?:[/\\][A-Za-z0-9]+)?\s*$"
)
_JY_ERA_IN_HEADER_RE = re.compile(
    r"(?:[\u4e00-\u9fff]{1,2}纪[一二三四五六七八九十百]+\s+)?((?:(?:周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐)?[\u4e00-\u9fff]{1,6})?[元一二三四五六七八九十廿卅]+年)"
)
_JY_KING_PREFIX_RE = re.compile(
    r"^((?:周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐)?[\u4e00-\u9fff]{1,5}(?:王|皇帝|帝|公|后|主))[元一二三四五六七八九十廿卅]+年$"
)


def _clean_jy_line(raw_line: str) -> str:
    return raw_line.replace("崐", "").strip().lstrip("\u3000").strip()


def _parse_jy0284_alternating(text: str) -> List[Dict[str, Any]]:
    """Parse real JY0284/zizhitongjian alternating classical+translation format."""
    blocks: List[Dict[str, Any]] = []
    current_heading = ""
    current_era = ""
    current_king = ""
    current_year: Optional[int] = None
    year_lines: List[str] = []

    def flush_year() -> None:
        nonlocal year_lines
        if current_year is None or not year_lines:
            year_lines = []
            return
        i = 0
        n = len(year_lines)
        while i < n:
            c_text = year_lines[i]
            t_text = year_lines[i + 1] if (i + 1) < n else ""
            blocks.append(
                {
                    "heading": current_heading,
                    "eraLabel": current_era,
                    "year": current_year,
                    "classical": c_text,
                    "translation": t_text,
                }
            )
            i += 2
        year_lines = []

    for raw_line in text.splitlines():
        line = _clean_jy_line(raw_line)
        if not line:
            continue

        # Detect JY0284 year header line (including single- or double-line headers and ASCII parens)
        if (
            len(line) < 48
            and not line.startswith("[")
            and not line.endswith(("。", "！", "？", "”"))
            and _JY_HEADER_PAREN_YEAR_RE.search(line)
        ):
            y = extract_year_from_text(line)
            if y is not None:
                era_m = _JY_ERA_IN_HEADER_RE.search(line)
                cand_era = era_m.group(1) if era_m else ""
                if cand_era:
                    km = _JY_KING_PREFIX_RE.match(cand_era)
                    if km:
                        k = km.group(1)
                        if not current_king or len(k) >= len(current_king) or k != current_king:
                            current_king = k
                    elif current_king:
                        cand_era = f"{current_king}{cand_era}"

                if y == current_year and not year_lines:
                    # Second verbose header line for the same year: upgrade heading/eraLabel if richer
                    if len(line) >= len(current_heading):
                        current_heading = line
                    if len(cand_era) >= len(current_era):
                        current_era = cand_era
                    continue

                flush_year()
                current_year = y
                current_heading = line
                current_era = cand_era
                continue

        if current_year is None:
            # Skip opening volume title banner (e.g. `资治通鉴第一卷(周纪)`)
            continue
        year_lines.append(line)

    flush_year()
    return blocks


def parse_jy0284_markdown(
    md_text: str, converter: Optional[OpenCCConverter] = None
) -> List[Dict[str, Any]]:
    """Parse JY0284/zizhitongjian Markdown (supports both explicit-marker & alternating formats)."""
    conv = converter.convert if converter is not None else (lambda s: s)
    normalized = conv(md_text).replace("崐", "")

    if not _JY_EXPLICIT_MARKER_RE.search(normalized):
        return _parse_jy0284_alternating(normalized)

    lines = normalized.splitlines()
    blocks: List[Dict[str, Any]] = []

    current_heading = ""
    current_era = ""
    current_year: Optional[int] = None
    classical_lines: List[str] = []
    trans_lines: List[str] = []
    mode = "classical"

    def flush() -> None:
        nonlocal classical_lines, trans_lines
        c_text = "".join(classical_lines).strip()
        t_text = "".join(trans_lines).strip()
        if c_text:
            blocks.append(
                {
                    "heading": current_heading,
                    "eraLabel": current_era,
                    "year": current_year,
                    "classical": c_text,
                    "translation": t_text,
                }
            )
        classical_lines = []
        trans_lines = []

    for raw_line in lines:
        line = _clean_jy_line(raw_line)
        if not line:
            if classical_lines and trans_lines:
                flush()
                mode = "classical"
            continue

        if line.startswith("#"):
            flush()
            hd = line.lstrip("#").strip()
            current_heading = hd
            y = extract_year_from_text(hd)
            if y is not None:
                current_year = y
            era_m = re.search(r"(周[^\s（(，,：:]{2,10}|秦[^\s（(，,：:]{2,10}|汉[^\s（(，,：:]{2,10})", hd)
            if era_m:
                current_era = era_m.group(1)
            mode = "classical"
            continue

        if re.match(r"^(?:\*\*|【)?(?:原文|古文)(?:\*\*|】)?[:：]?", line):
            if classical_lines and trans_lines:
                flush()
            body = re.sub(r"^(?:\*\*|【)?(?:原文|古文)(?:\*\*|】)?[:：]?\s*", "", line)
            mode = "classical"
            if body:
                classical_lines.append(body)
            continue

        if re.match(r"^(?:\*\*|【)?(?:白话|译文|今译)(?:\*\*|】)?[:：]?", line):
            body = re.sub(r"^(?:\*\*|【)?(?:白话|译文|今译)(?:\*\*|】)?[:：]?\s*", "", line)
            mode = "translation"
            if body:
                trans_lines.append(body)
            continue

        if line.startswith(">"):
            body = line.lstrip(">").strip()
            if body:
                trans_lines.append(body)
            mode = "translation"
            continue

        if mode == "translation":
            trans_lines.append(line)
        else:
            classical_lines.append(line)

    flush()
    return blocks


def _char_bigrams(text: str) -> set:
    clean = re.sub(r"[^\u4e00-\u9fff]", "", text)
    if len(clean) < 2:
        return set(clean)
    return {clean[i : i + 2] for i in range(len(clean) - 1)}


def _group_jy_by_year(jy_blocks: List[Dict[str, Any]]) -> Dict[int, Dict[str, Any]]:
    grouped: Dict[int, Dict[str, Any]] = {}
    for b in jy_blocks:
        y = b.get("year")
        if y is None:
            continue
        entry = grouped.get(y)
        if entry is None:
            grouped[y] = {
                "heading": b.get("heading", ""),
                "eraLabel": b.get("eraLabel", ""),
                "year": y,
                "classical_parts": [b["classical"]] if b.get("classical") else [],
                "trans_parts": [b["translation"]] if b.get("translation") else [],
            }
        else:
            if b.get("classical"):
                entry["classical_parts"].append(b["classical"])
            if b.get("translation"):
                entry["trans_parts"].append(b["translation"])
    for entry in grouped.values():
        entry["classical"] = "\n\n".join(entry.pop("classical_parts"))
        entry["translation"] = "\n\n".join(entry.pop("trans_parts"))
    return grouped


def align_passages(
    ws_paragraphs: List[Dict[str, Any]],
    jy_blocks: List[Dict[str, Any]],
    allow_duplicate_years: bool = False,
) -> List[Dict[str, Any]]:
    """Align Wikisource paragraphs (with Hu notes) with JY0284 vernacular translations.

    Uses exact year alignment (aggregating all JY0284 translations per year) when Wikisource
    passages have unique years; when `allow_duplicate_years=True`, preserves multi-beat-per-year
    passage order while distributing same-year JY0284 blocks by classical bigram containment;
    falls back to 1-to-1 bigram alignment otherwise.
    """
    if not ws_paragraphs and jy_blocks:
        if not allow_duplicate_years:
            by_year = _group_jy_by_year(jy_blocks)
            if by_year:
                return [
                    {
                        "heading": item["heading"],
                        "eraLabel": item["eraLabel"],
                        "year": item["year"],
                        "segments": [{"type": "text", "content": item["classical"]}],
                        "translation": item["translation"],
                    }
                    for _, item in sorted(by_year.items(), key=lambda kv: kv[0])
                ]
        return [
            {
                "heading": b.get("heading", ""),
                "eraLabel": b.get("eraLabel", ""),
                "year": b.get("year"),
                "segments": [{"type": "text", "content": b["classical"]}],
                "translation": b.get("translation", ""),
            }
            for b in jy_blocks
        ]

    # Exact-year fast path when every Wikisource passage maps to a historical year
    ws_years = [
        p.get("year") if p.get("year") is not None else extract_year_from_text(p.get("heading", ""))
        for p in ws_paragraphs
    ]
    jy_by_year = _group_jy_by_year(jy_blocks)
    has_unique_years = len(set(ws_years)) == len(ws_years)
    if (
        ws_years
        and all(y is not None for y in ws_years)
        and (has_unique_years or allow_duplicate_years)
        and jy_by_year
        and any(y in jy_by_year for y in ws_years)
    ):
        if has_unique_years:
            aligned_by_year: List[Dict[str, Any]] = []
            for para, yr in zip(ws_paragraphs, ws_years):
                matched = jy_by_year.get(yr)  # type: ignore[arg-type]
                heading = para.get("heading", "") or (matched.get("heading", "") if matched else "")
                era_label = para.get("eraLabel", "") or (matched.get("eraLabel", "") if matched else "")
                aligned_by_year.append(
                    {
                        "heading": heading,
                        "eraLabel": era_label,
                        "year": yr,
                        "segments": para["segments"],
                        "translation": matched.get("translation", "") if matched else "",
                    }
                )
            return aligned_by_year

        # Multi-beat-per-year alignment: preserve input order cleanly; unique years use full year
        # translations, while duplicate-year passages distribute same-year JY blocks in order.
        indices_by_year: Dict[int, List[int]] = {}
        for idx, yr in enumerate(ws_years):
            indices_by_year.setdefault(yr, []).append(idx)  # type: ignore[arg-type]

        jy_list_by_year: Dict[int, List[Dict[str, Any]]] = {}
        for b in jy_blocks:
            y = b.get("year")
            if y is not None:
                jy_list_by_year.setdefault(y, []).append(b)

        trans_by_ws_idx: Dict[int, List[str]] = {i: [] for i in range(len(ws_paragraphs))}
        meta_by_ws_idx: Dict[int, Dict[str, Any]] = {}

        for yr, ws_idxs in indices_by_year.items():
            if len(ws_idxs) == 1:
                matched = jy_by_year.get(yr)
                if matched:
                    meta_by_ws_idx[ws_idxs[0]] = matched
                    if matched.get("translation"):
                        trans_by_ws_idx[ws_idxs[0]].append(matched["translation"])
                continue

            yr_jy_blocks = jy_list_by_year.get(yr, [])
            if not yr_jy_blocks:
                continue

            ws_grams_list = [
                _char_bigrams(
                    "".join(s["content"] for s in ws_paragraphs[i]["segments"] if s["type"] == "text")
                )
                for i in ws_idxs
            ]
            last_slot = 0
            for j_pos, jb in enumerate(yr_jy_blocks):
                j_grams = _char_bigrams(jb.get("classical", ""))
                best_slot = -1
                best_score = 0.0
                if j_grams:
                    for slot, p_grams in enumerate(ws_grams_list):
                        if not p_grams:
                            continue
                        inter = len(j_grams & p_grams)
                        score = inter / max(1, len(j_grams))
                        if score > best_score or (
                            score > 0.0 and score == best_score and slot >= last_slot and best_slot < last_slot
                        ):
                            best_score = score
                            best_slot = slot
                if best_slot < 0 or best_score < 0.15:
                    if len(yr_jy_blocks) == len(ws_idxs):
                        best_slot = j_pos
                    else:
                        best_slot = last_slot
                last_slot = best_slot
                target_ws_idx = ws_idxs[best_slot]
                if target_ws_idx not in meta_by_ws_idx:
                    meta_by_ws_idx[target_ws_idx] = jb
                if jb.get("translation"):
                    trans_by_ws_idx[target_ws_idx].append(jb["translation"])

        aligned_multi: List[Dict[str, Any]] = []
        for idx, (para, yr) in enumerate(zip(ws_paragraphs, ws_years)):
            meta_src = meta_by_ws_idx.get(idx) or jy_by_year.get(yr)  # type: ignore[arg-type]
            heading = para.get("heading", "") or (meta_src.get("heading", "") if meta_src else "")
            era_label = para.get("eraLabel", "") or (meta_src.get("eraLabel", "") if meta_src else "")
            aligned_multi.append(
                {
                    "heading": heading,
                    "eraLabel": era_label,
                    "year": yr,
                    "segments": para["segments"],
                    "translation": "\n\n".join(trans_by_ws_idx[idx]),
                }
            )
        return aligned_multi

    jy_grams = [_char_bigrams(b["classical"]) for b in jy_blocks]
    used_jy = set()
    aligned: List[Dict[str, Any]] = []

    for para in ws_paragraphs:
        body_text = "".join(s["content"] for s in para["segments"] if s["type"] == "text")
        p_grams = _char_bigrams(body_text)

        best_idx = -1
        best_score = 0.0
        for idx, b_grams in enumerate(jy_grams):
            if idx in used_jy or not b_grams or not p_grams:
                continue
            inter = len(p_grams & b_grams)
            score = inter / max(1, min(len(p_grams), len(b_grams)))
            if score > best_score:
                best_score = score
                best_idx = idx

        matched = jy_blocks[best_idx] if (best_idx >= 0 and best_score >= 0.25) else None
        if matched is not None:
            used_jy.add(best_idx)

        heading = (matched.get("heading") if matched else "") or para.get("heading", "")
        year = (
            para.get("year")
            or (matched.get("year") if matched else None)
            or extract_year_from_text(heading)
        )
        era_label = para.get("eraLabel", "") or (matched.get("eraLabel") if matched else "")

        aligned.append(
            {
                "heading": heading,
                "eraLabel": era_label,
                "year": year,
                "segments": para["segments"],
                "translation": matched.get("translation", "") if matched else "",
            }
        )

    return aligned


# ---------------------------------------------------------------------------
# 4. Atlas Gazetteer Loader & Prompt / Volume Builders
# ---------------------------------------------------------------------------

def load_atlas_gazetteer(map_data_path: Path = MAP_DATA_JS) -> Dict[str, List[Tuple[float, float]]]:
    """Extract historical place -> candidate [lng, lat] coordinates from js/map_data.js."""
    gazetteer: Dict[str, List[Tuple[float, float]]] = {}
    if not map_data_path.exists():
        return gazetteer

    raw = map_data_path.read_text(encoding="utf-8")
    pattern = re.compile(
        r'\{"ancient":"([^"]+)"[^}]*"coord":\[\s*([0-9.+-]+)\s*,\s*([0-9.+-]+)\s*\]'
    )
    for m in pattern.finditer(raw):
        name = m.group(1).strip()
        coord = (round(float(m.group(2)), 3), round(float(m.group(3)), 3))
        coords = gazetteer.setdefault(name, [])
        if not any(abs(c[0] - coord[0]) < 0.08 and abs(c[1] - coord[1]) < 0.08 for c in coords):
            coords.append(coord)
    return gazetteer


_FALSE_POSITIVE_PLACE_CONTEXTS: Dict[str, re.Pattern[str]] = {
    # "南平百越" is verb phrase ("pacify in the south"), not Fujian Nanping
    "南平": re.compile(r"南平[百东江淮蛮夷越楚吴蜀]"),
}


def extract_places_for_text(
    text: str, gazetteer: Dict[str, List[Tuple[float, float]]], max_places: int = 8
) -> List[Dict[str, Any]]:
    """Find gazetteer place mentions in text; mark multi-location historical names as ambiguous."""
    found: List[Dict[str, Any]] = []
    candidates = sorted((n for n in gazetteer.keys() if len(n) >= 2), key=len, reverse=True)
    for name in candidates:
        if name not in text:
            continue
        fp_re = _FALSE_POSITIVE_PLACE_CONTEXTS.get(name)
        if fp_re:
            # Skip if every occurrence in text matches the non-place verb/phrase context
            if not re.search(re.escape(name), fp_re.sub("", text)):
                continue
        coords = gazetteer[name]
        status = "ambiguous" if len(coords) > 1 else "auto"
        found.append(
            {
                "name": name,
                "resolvedCoord": [coords[0][0], coords[0][1]],
                "status": status,
            }
        )
        if len(found) >= max_places:
            break
    return found


def render_extraction_prompt(
    volume: int,
    volume_title: str,
    aligned_passages: List[Dict[str, Any]],
    template_path: Path = PROMPT_TEMPLATE_PATH,
) -> str:
    template = template_path.read_text(encoding="utf-8")
    passages_md: List[str] = []
    for idx, item in enumerate(aligned_passages, start=1):
        yr_str = f"（参考年份：{item['year']}）" if item.get("year") else ""
        passages_md.append(f"### 段落 {idx}：{item.get('heading') or '未命名'} {yr_str}".strip())
        for seg in item["segments"]:
            prefix = "[正文]" if seg["type"] == "text" else "[胡注]"
            passages_md.append(f"- {prefix} {seg['content']}")
        if item.get("translation"):
            passages_md.append(f"- [白话] {item['translation']}")
        passages_md.append("")

    return (
        template.replace("{{VOLUME}}", str(volume))
        .replace("{{VOLUME_TITLE}}", volume_title)
        .replace("{{ALIGNED_PASSAGES}}", "\n".join(passages_md).strip())
    )


def _safe_encode_url(url: str) -> str:
    """Percent-encode non-ASCII URL path characters safely without double-encoding."""
    parts = urllib.parse.urlsplit(url)
    encoded_path = urllib.parse.quote(parts.path, safe="/%:@")
    return urllib.parse.urlunsplit(
        (parts.scheme, parts.netloc, encoded_path, parts.query, parts.fragment)
    )


def fetch_url_text(url: str, timeout: int = 20) -> str:
    safe_url = _safe_encode_url(url)
    req = urllib.request.Request(
        safe_url,
        headers={
            "User-Agent": "TongjianAtlasBuilder/1.0 (https://github.com/DeanChensj/jiangshan-map)"
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def fetch_wikisource_volume_html(volume: int) -> str:
    """Fetch Wikisource volume HTML, preferring Hu Sanxing commentary edition with redirects."""
    candidate_titles = [
        f"資治通鑒 (胡三省音注)/卷{volume:03d}",
        f"資治通鑑/卷{volume:03d}",
    ]
    last_error = ""
    for page_title in candidate_titles:
        qs = urllib.parse.urlencode(
            {
                "action": "parse",
                "page": page_title,
                "prop": "text",
                "redirects": "1",
                "format": "json",
            }
        )
        url = f"https://zh.wikisource.org/w/api.php?{qs}"
        payload = json.loads(fetch_url_text(url))
        if "error" in payload:
            last_error = payload["error"].get("info", str(payload["error"]))
            continue
        html_text = payload.get("parse", {}).get("text", {}).get("*", "")
        if html_text and html_text.strip():
            return html_text
    raise FileNotFoundError(
        f"Wikisource volume {volume:03d} not found ({last_error or 'empty content'})"
    )


def fetch_jy0284_volume_md(volume: int) -> str:
    list_url = "https://api.github.com/repos/JY0284/zizhitongjian/contents/chapters"
    entries = json.loads(fetch_url_text(list_url))
    prefix = f"{volume:03d}_"
    for item in entries:
        name = item.get("name", "")
        if name.startswith(prefix) and item.get("download_url"):
            return fetch_url_text(item["download_url"])
    raise FileNotFoundError(f"Volume {volume:03d} markdown not found in JY0284/zizhitongjian")


def call_llm_extract(
    prompt: str, api_url: str, api_key: str, model: str, timeout: int = 90
) -> Dict[str, Any]:
    parsed_url = urllib.parse.urlparse(api_url)
    is_local = parsed_url.hostname in {"localhost", "127.0.0.1", "::1"}
    if parsed_url.scheme != "https" and not (parsed_url.scheme == "http" and is_local):
        raise ValueError(f"Refusing to send Authorization header over non-HTTPS URL: {api_url}")
    body = json.dumps(
        {
            "model": model,
            "temperature": 0.1,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": "You output strictly valid JSON conforming to TongjianBeat schema."},
                {"role": "user", "content": prompt},
            ],
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        api_url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        res = json.loads(resp.read().decode("utf-8"))
    content = res["choices"][0]["message"]["content"]
    # Strip optional fenced code block if model wrapped JSON
    content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content.strip())
    return json.loads(content)


_SHORT_TITLE_EDGE_PUNCT_RE = re.compile(r"^[：:、，,；;·\s]+|[：:、，,；;·\s]+$")
_SHORT_TITLE_COLON_RE = re.compile(r"[：:]")
_SHORT_TITLE_CLAUSE_RE = re.compile(r"[：:，,、；;与及]")
_SHORT_TITLE_BING_RE = re.compile(r"并")
_SHORT_TITLE_YEAR_PAREN_RE = re.compile(r"[（(](?:公元)?前?\s*\d{1,4}\s*年?[）)]$")


def derive_short_title(title: str, max_len: int = 10) -> str:
    """Derive a concise Chunqiu-style shortTitle from a full beat title without mid-word slicing."""
    cleaned = _SHORT_TITLE_EDGE_PUNCT_RE.sub("", (title or "").strip())
    if not cleaned or len(cleaned) <= max_len:
        return cleaned

    no_year_paren = _SHORT_TITLE_EDGE_PUNCT_RE.sub(
        "", _SHORT_TITLE_YEAR_PAREN_RE.sub("", cleaned)
    )
    if no_year_paren and len(no_year_paren) <= max_len:
        return no_year_paren
    if no_year_paren:
        cleaned = no_year_paren

    if _SHORT_TITLE_COLON_RE.search(cleaned):
        colon_parts = [
            _SHORT_TITLE_EDGE_PUNCT_RE.sub("", p)
            for p in _SHORT_TITLE_COLON_RE.split(cleaned)
        ]
        colon_parts = [p for p in colon_parts if p]
        if colon_parts and 2 <= len(colon_parts[0]) <= max_len:
            return colon_parts[0]

    parts = [
        _SHORT_TITLE_EDGE_PUNCT_RE.sub("", p)
        for p in _SHORT_TITLE_CLAUSE_RE.split(cleaned)
    ]
    parts = [p for p in parts if p]

    # Split on 并 only when higher-order breaks are absent so verb forms like "尽并齐" stay whole.
    if len(parts) <= 1 and "并" in cleaned:
        bing_parts = [
            _SHORT_TITLE_EDGE_PUNCT_RE.sub("", p)
            for p in _SHORT_TITLE_BING_RE.split(cleaned)
        ]
        bing_parts = [p for p in bing_parts if p]
        if len(bing_parts) > 1 and len(bing_parts[0]) >= 2:
            parts = bing_parts

    if not parts:
        return cleaned

    first = parts[0]
    if len(parts) >= 2:
        second = parts[1]
        combined = f"{first}·{second}"
        if len(combined) <= max_len and (len(second) >= 2 or len(first) < 2):
            return combined
    return first


def _split_segments_into_paragraphs(segments: List[Dict[str, str]]) -> List[List[Dict[str, str]]]:
    """Split a year's interleaved text/hu_note segments into paragraph buckets on blank-line breaks."""
    para_groups: List[List[Dict[str, str]]] = []
    cur: List[Dict[str, str]] = []

    def _flush() -> None:
        nonlocal cur
        if any((s.get("content") or "").strip() for s in cur):
            para_groups.append(cur)
        cur = []

    for seg in segments:
        if seg.get("type") != "text":
            cur.append(copy.deepcopy(seg))
            continue
        raw = seg.get("content") or ""
        parts = re.split(r"\n{2,}", raw)
        for pi, part in enumerate(parts):
            if pi > 0:
                _flush()
            cleaned = part.strip("\r\n")
            if cleaned:
                cur.append({"type": "text", "content": cleaned})
    _flush()
    return para_groups


def _join_paragraph_segments(para_groups: List[List[Dict[str, str]]]) -> List[Dict[str, str]]:
    """Reassemble sliced paragraph buckets into valid interleaved segments with clean \n\n breaks."""
    out: List[Dict[str, str]] = []
    for gi, grp in enumerate(para_groups):
        if not grp:
            continue
        first_text_prefixed = False
        for seg in grp:
            item = copy.deepcopy(seg)
            if gi > 0 and not first_text_prefixed and item.get("type") == "text":
                item["content"] = "\n\n" + (item.get("content") or "").lstrip("\r\n")
                first_text_prefixed = True
            elif gi == 0 and not out and item.get("type") == "text":
                item["content"] = (item.get("content") or "").lstrip("\r\n")
            out.append(item)
        if gi > 0 and not first_text_prefixed:
            out.insert(len(out) - len(grp), {"type": "text", "content": "\n\n"})
    return out


def _validate_base_map_year(value: Any, context: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value == 0 or value < -403 or value > 2026:
        raise ValueError(f"{context}: baseMapYear must be a non-zero integer in [-403, 2026], got {value!r}")
    return value


def _insert_base_map_year(beat: Dict[str, Any], base_map_year: int) -> None:
    reordered: Dict[str, Any] = {}
    inserted = False
    for key, val in beat.items():
        if key == "baseMapYear":
            continue
        reordered[key] = val
        if key == "year":
            reordered["baseMapYear"] = base_map_year
            inserted = True
    if not inserted:
        reordered["baseMapYear"] = base_map_year
    beat.clear()
    beat.update(reordered)


def apply_beat_splits(
    aligned_passages: List[Dict[str, Any]],
    curation: Dict[str, Any],
) -> List[Dict[str, Any]]:
    """Split dense multi-campaign years into sub-beats using curation['beatSplits'] with 100% coverage validation."""
    splits = curation.get("beatSplits") if isinstance(curation, dict) else None
    if not isinstance(splits, list) or not splits:
        return aligned_passages

    splits_by_year: Dict[int, List[Dict[str, Any]]] = {}
    for spec in splits:
        if not isinstance(spec, dict) or not isinstance(spec.get("year"), int) or isinstance(spec.get("year"), bool):
            raise ValueError(f"Invalid beatSplits entry: {spec}")
        splits_by_year.setdefault(spec["year"], []).append(spec)

    out: List[Dict[str, Any]] = []
    for item in aligned_passages:
        yr = item.get("year")
        yr_specs = splits_by_year.get(yr)
        if not yr_specs:
            out.append(item)
            continue

        para_groups = _split_segments_into_paragraphs(item.get("segments") or [])
        total_w = len(para_groups)
        raw_tr = item.get("translation") or ""
        t_paras = [p.strip() for p in re.split(r"\n{2,}", raw_tr) if p.strip()]
        total_t = len(t_paras)
        in_hu_count = sum(1 for s in (item.get("segments") or []) if s.get("type") == "hu_note")

        cursor = 0
        out_hu_count = 0
        for spec in yr_specs:
            pr = spec.get("paraRange")
            if not (
                isinstance(pr, list)
                and len(pr) == 2
                and all(isinstance(x, int) and not isinstance(x, bool) for x in pr)
            ):
                raise ValueError(f"beatSplits entry missing valid paraRange [start, end): {spec}")
            p0, p1 = pr
            if p0 != cursor or p1 <= p0 or p1 > total_w:
                raise ValueError(
                    f"beatSplits coverage gap/overlap for year {yr}: expected start {cursor}, got [{p0}, {p1}) of {total_w}"
                )
            cursor = p1

            sub_segs = _join_paragraph_segments(para_groups[p0:p1])
            out_hu_count += sum(1 for s in sub_segs if s.get("type") == "hu_note")

            tr_range = spec.get("trRange")
            if tr_range is None:
                tr_range = [0, total_t] if (len(yr_specs) == 1 and p0 == 0 and p1 == total_w) else pr
            elif not (
                isinstance(tr_range, list)
                and len(tr_range) == 2
                and all(isinstance(x, int) and not isinstance(x, bool) for x in tr_range)
                and 0 <= tr_range[0] <= tr_range[1]
            ):
                raise ValueError(f"beatSplits entry has invalid trRange [start, end): {spec}")
            t0, t1 = tr_range[0], tr_range[1]
            sub_t = t_paras[t0:t1] if total_t else []

            merge_groups = spec.get("trMergeGroups")
            if merge_groups is not None:
                if not isinstance(merge_groups, list):
                    raise ValueError(f"beatSplits entry trMergeGroups must be a list of index groups: {spec}")
                validated_groups: List[List[int]] = []
                for grp in merge_groups:
                    if (
                        not isinstance(grp, list)
                        or len(grp) < 2
                        or not all(isinstance(idx, int) and not isinstance(idx, bool) for idx in grp)
                    ):
                        raise ValueError(
                            f"beatSplits trMergeGroups group must be a list of >= 2 integers for year {yr}: {grp!r}"
                        )
                    if not all(grp[i] == grp[i - 1] + 1 for i in range(1, len(grp))):
                        raise ValueError(
                            f"beatSplits trMergeGroups group must be sorted contiguous indices for year {yr}: {grp!r}"
                        )
                    if grp[0] < 0 or grp[-1] >= len(sub_t):
                        raise ValueError(
                            f"beatSplits trMergeGroups group out of range for year {yr} (sub_t len={len(sub_t)}): {grp!r}"
                        )
                    validated_groups.append(grp)
                validated_groups.sort(key=lambda g: g[0])
                for i in range(1, len(validated_groups)):
                    if validated_groups[i][0] <= validated_groups[i - 1][-1]:
                        raise ValueError(
                            f"beatSplits trMergeGroups overlapping groups for year {yr}: "
                            f"{validated_groups[i - 1]!r} vs {validated_groups[i]!r}"
                        )
                for grp in reversed(validated_groups):
                    sub_t[grp[0] : grp[-1] + 1] = ["".join(sub_t[grp[0] : grp[-1] + 1])]

            if spec.get("trJoinTail") and len(sub_t) > (p1 - p0):
                keep = (p1 - p0) - 1
                sub_t = sub_t[:keep] + ["".join(sub_t[keep:])]

            sub_item = copy.deepcopy(item)
            if spec.get("id"):
                sub_item["id"] = str(spec["id"])
            if "baseMapYear" in spec and spec["baseMapYear"] is not None:
                sub_item["baseMapYear"] = _validate_base_map_year(
                    spec["baseMapYear"], f"beatSplits[{spec.get('id') or yr}]"
                )
            if spec.get("eraLabel"):
                sub_item["eraLabel"] = str(spec["eraLabel"])
            sub_item["segments"] = sub_segs
            sub_item["translation"] = "\n\n".join(sub_t)
            out.append(sub_item)

        if cursor != total_w:
            raise ValueError(
                f"beatSplits incomplete coverage for year {yr}: covered {cursor}/{total_w} paragraphs"
            )
        if out_hu_count != in_hu_count:
            raise ValueError(
                f"beatSplits Hu-note count drift for year {yr}: input={in_hu_count}, output={out_hu_count}"
            )

    return out


def build_volume_from_passages(
    volume: int,
    volume_title: str,
    aligned_passages: List[Dict[str, Any]],
    gazetteer: Dict[str, List[Tuple[float, float]]],
    default_year: int = -403,
    default_era: str = "周威烈王二十三年",
) -> Dict[str, Any]:
    """Deterministically assemble schema-valid TongjianBeat JSON from aligned passages."""
    beats: List[Dict[str, Any]] = []
    last_year = default_year
    last_era = default_era

    for idx, item in enumerate(aligned_passages, start=1):
        year = item.get("year") or last_year
        if year == 0:
            year = 1
        last_year = year

        era_label = item.get("eraLabel") or last_era
        last_era = era_label

        body_text = "".join(s["content"] for s in item["segments"] if s["type"] == "text")
        heading = item.get("heading") or body_text[:14]
        places = extract_places_for_text(body_text, gazetteer)

        raw_short = item.get("shortTitle")
        if isinstance(raw_short, str) and raw_short.strip():
            short_title = raw_short.strip()
        else:
            short_title = derive_short_title(heading)

        beat_id = str(item.get("id") or f"tj_v{volume:03d}_b{idx:02d}")
        beat: Dict[str, Any] = {
            "id": beat_id,
            "volume": volume,
            "year": year,
        }
        if "baseMapYear" in item and item["baseMapYear"] is not None:
            beat["baseMapYear"] = _validate_base_map_year(item["baseMapYear"], f"passage[{beat_id}]")
        beat["eraLabel"] = era_label
        beat["title"] = heading
        if 2 <= len(short_title) <= 14:
            beat["shortTitle"] = short_title
        beat["segments"] = item["segments"]
        beat["places"] = places
        if item.get("translation"):
            beat["translation"] = item["translation"]
        if item.get("territoryPatches"):
            beat["territoryPatches"] = item["territoryPatches"]
        if item.get("arrows"):
            beat["arrows"] = item["arrows"]
        beats.append(beat)

    prefix = f"资治通鉴 · 卷{volume} · "
    clean_title = str(volume_title or "").strip()
    while clean_title.startswith(prefix):
        clean_title = clean_title[len(prefix):].strip()
    full_title = f"{prefix}{clean_title}" if clean_title else f"资治通鉴 · 卷{volume}"

    return {
        "volume": volume,
        "title": full_title,
        "beats": beats,
    }


def validate_volume_file(json_path: Path, validator_js: Path = VALIDATOR_JS) -> Tuple[int, str, str]:
    proc = subprocess.run(
        ["node", str(validator_js), str(json_path)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(REPO_ROOT),
    )
    return proc.returncode, proc.stdout.strip(), proc.stderr.strip()


# ---------------------------------------------------------------------------
# 5. Built-in Curated Volume 1 Source Bundle (for deterministic offline E2E)
# ---------------------------------------------------------------------------

VOL001_WIKISOURCE_HTML = """
<div class="mw-parser-output">
  <h3>周威烈王二十三年（前403年）</h3>
  <p>
    初命晉大夫魏斯、趙籍、韓虔為諸侯。
    <span class="small">【胡三省註】<a href="/wiki/晉陽">晉陽</a>為趙氏根本，<span>安邑</span>為魏氏舊都，<b>陽翟</b>為韓氏初都；<span style="color:#008000">洛陽</span>乃東周王城所在。三家分晉，司馬光以此託始《資治通鑑》。</span>
    臣光曰：臣聞天子之職莫大於禮，禮莫大於分，分莫大於名。今晉大夫暴蔑其君，剖分晉國，天子既不能討，又寵秩之，使列於諸侯，是區區之名分復不能守而并棄之也！
    <small>【胡三省註】此通鑑開篇第一篇史論，揭櫫名分綱紀之大旨。</small>
  </p>

  <h3>周安王二年（前400年）</h3>
  <p>
    魏文侯以吳起善用兵，廉平盡能得士心，乃以為西河守，以拒秦、韓。
    <span style="color:green">【胡三省註】西河即龍門黃河以西之<b>河西</b>地也，魏據<a href="/wiki/安邑">安邑</a>而以河西扼秦東出之路，秦人不敢東向。</span>
    魏師自安邑西出，拓守河西，築陰晉、洛陰，秦兵數敗，魏遂稱霸中原。
  </p>

  <h3>周安王十六年（前386年）</h3>
  <p>
    初命齊大夫田和為諸侯。田和遷齊康公於海上，食一城以奉其先祀，遂自臨淄受周室冊命為齊侯。
    <span class="hu-note">【胡三省註】臨淄為齊國故都，在今青州臨淄縣。田氏自陳完奔齊，歷數世施惠於民，至田和遂代姜氏有齊國，戰國七雄格局至此全備。</span>
  </p>

  <h3>周安王二十一年（前381年）</h3>
  <p>
    魏武侯疑吳起，吳起懼誅，遂去安邑奔楚。楚悼王素聞其賢，至則任之為相。
    <span style="font-size:smaller">【胡三省註】楚都<b>郢都</b>（今江陵紀南城）。吳起入楚明法審令，捐不急之官，廢公族疏遠者，以撫養戰鬥之士。</span>
    於是南平百越，北卻三晉，西伐秦，諸侯皆患楚之強。
  </p>

  <h3>周烈王元年（前375年）</h3>
  <p>
    韓哀侯滅鄭，因自陽翟徙都新鄭。
    <span class="small">【胡三省註】鄭本都<span>新鄭</span>，韓初都陽翟。韓滅鄭而徙居新鄭，扼中原腹心之衝，然亦四面受敵，為秦、魏所逼。</span>
  </p>
</div>
"""

VOL001_JY0284_MD = """
### 周威烈王二十三年（前403年）
**原文**：初命晋大夫魏斯、赵籍、韩虔为诸侯。臣光曰：臣闻天子之职莫大于礼，礼莫大于分，分莫大于名。今晋大夫暴蔑其君，剖分晋国，天子既不能讨，又宠秩之，使列于诸侯，是区区之名分复不能守而并弃之也！
**白话**：周威烈王首次正式册命晋国大夫魏斯、赵籍、韩虔为诸侯（三家分晋）。司马光评论说：天子最重要的职责是维护礼制与名分，晋国三卿瓜分君国，周天子既无力讨伐反而加封爵位，连最后的名分防线也一并放弃了。

### 周安王二年（前400年）
**原文**：魏文侯以吴起善用兵，廉平尽能得士心，乃以为西河守，以拒秦、韩。魏师自安邑西出，拓守河西，筑阴晋、洛阴，秦兵数败，魏遂称霸中原。
**白话**：魏文侯见吴起善于用兵、廉洁公正深得军心，任命他为西河郡守以抵御秦、韩。魏军自安邑西进巩固河西防线，屡败秦军，魏国借李悝变法与吴起守西河率先称霸中原。

### 周安王十六年（前386年）
**原文**：初命齐大夫田和为诸侯。田和迁齐康公于海上，食一城以奉其先祀，遂自临淄受周室册命为齐侯。
**白话**：周安王正式册命齐国大夫田和为诸侯（田氏代齐）。田和把姜姓齐康公迁到海滨一城奉祀祖先，自己以临淄为都接受周王册封，战国七雄格局正式成型。

### 周安王二十一年（前381年）
**原文**：魏武侯疑吴起，吴起惧诛，遂去安邑奔楚。楚悼王素闻其贤，至则任之为相。于是南平百越，北却三晋，西伐秦，诸侯皆患楚之强。
**白话**：魏武侯猜忌吴起，吴起担心遇害，离开安邑投奔楚国。楚悼王素闻其贤，立刻拜为令尹主持变法强兵；楚国随即南平百越、北退三晋、西攻秦国，令列国震惧。

### 周烈王元年（前375年）
**原文**：韩哀侯灭郑，因自阳翟徙都新郑。
**白话**：韩哀侯发兵灭亡春秋老牌诸侯国郑国，并将韩国国都从阳翟迁至郑国旧都新郑，占据中原交通枢纽。
"""


# ---------------------------------------------------------------------------
# 5b. Generic Volume Curation Loader & Beat Enricher
# ---------------------------------------------------------------------------

def load_volume_curation(
    volume: int, curation_path: Optional[str] = None
) -> Dict[str, Any]:
    """Load static curation JSON for a volume; returns {} when no default file exists."""
    if curation_path:
        path = Path(curation_path)
        if not path.exists():
            raise FileNotFoundError(f"Curation file not found: {path}")
    else:
        path = CURATION_DIR / f"vol_{volume:03d}.json"
        if not path.exists():
            return {}
    loaded = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(loaded, dict):
        raise ValueError(f"Curation JSON root must be an object: {path}")
    return loaded


def enrich_volume_beats(
    volume_obj: Dict[str, Any],
    volume: int,
    full_annals: bool = True,
    curation_path: Optional[str] = None,
) -> Dict[str, Any]:
    """Attach curated titles, places, patches, arrows, and persons from curation JSON."""
    curation = load_volume_curation(volume, curation_path=curation_path)
    if not curation:
        return volume_obj

    tactical = curation.get("tactical")
    if not full_annals and isinstance(tactical, dict) and tactical:
        table = tactical
    else:
        raw_annals = curation.get("annals")
        table = raw_annals if isinstance(raw_annals, dict) else {}

    if not table:
        return volume_obj

    for beat in volume_obj.get("beats", []):
        beat_id = beat.get("id")
        yr = beat.get("year")
        extra = table.get(str(beat_id)) if beat_id else None
        if not isinstance(extra, dict) and yr is not None:
            extra = table.get(str(yr))
        if not isinstance(extra, dict):
            continue
        old_title = beat.get("title")
        if extra.get("title"):
            beat["title"] = extra["title"]
        if isinstance(extra.get("shortTitle"), str) and extra["shortTitle"].strip():
            beat["shortTitle"] = extra["shortTitle"].strip()
        elif extra.get("title") and extra["title"] != old_title:
            derived_short = derive_short_title(beat["title"])
            if 2 <= len(derived_short) <= 14:
                beat["shortTitle"] = derived_short
            else:
                beat.pop("shortTitle", None)
        if extra.get("eraLabel"):
            beat["eraLabel"] = extra["eraLabel"]
        if "baseMapYear" in extra and extra["baseMapYear"] is not None:
            _insert_base_map_year(
                beat,
                _validate_base_map_year(extra["baseMapYear"], f"annals[{beat_id or yr}]"),
            )
        if extra.get("translation"):
            beat["translation"] = extra["translation"]
        if "places" in extra:
            beat["places"] = copy.deepcopy(extra["places"])
        if "territoryPatches" in extra:
            beat["territoryPatches"] = copy.deepcopy(extra["territoryPatches"])
        if "arrows" in extra:
            beat["arrows"] = copy.deepcopy(extra["arrows"])
        if "persons" in extra:
            beat["persons"] = copy.deepcopy(extra["persons"])
        if "segmentReplacements" in extra and isinstance(extra["segmentReplacements"], list):
            for seg in beat.get("segments", []):
                content = seg.get("content")
                if not isinstance(content, str):
                    continue
                for pair in extra["segmentReplacements"]:
                    if isinstance(pair, list) and len(pair) == 2:
                        content = content.replace(pair[0], pair[1])
                seg["content"] = content
        if "translationReplacements" in extra and isinstance(extra["translationReplacements"], list):
            tr = beat.get("translation")
            if isinstance(tr, str):
                for pair in extra["translationReplacements"]:
                    if isinstance(pair, list) and len(pair) == 2:
                        tr = tr.replace(pair[0], pair[1])
                beat["translation"] = tr
    return volume_obj


_SAFE_VARIANT_REPLACEMENTS = (
    ("\U000233cc", "杞"),
    ("\U00021334", "垕"),
    ("\U000216b1", "妃"),
    ("愼", "慎"),
    ("榖", "谷"),
    ("陜", "陕"),
    ("醜", "丑"),
    ("敎", "教"),
    ("擣", "捣"),
    ("懽", "欢"),
)


def normalize_volume_variants(volume_obj: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize known non-classical variant/garbled glyphs across segments and translations."""
    for beat in volume_obj.get("beats", []):
        for seg in beat.get("segments", []):
            content = seg.get("content")
            if isinstance(content, str):
                for old, new in _SAFE_VARIANT_REPLACEMENTS:
                    content = content.replace(old, new)
                seg["content"] = content
    return volume_obj


# ---------------------------------------------------------------------------
# 6. CLI Entrypoint
# ---------------------------------------------------------------------------

def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(
        description="Build Tongjian Atlas single-volume JSON from Wikisource Hu-note HTML & JY0284 Markdown."
    )
    parser.add_argument("--volume", type=int, default=1, help="Volume number (1..294), default 1")
    parser.add_argument("--title", type=str, default="周纪一", help="Volume subtitle (e.g. 周纪一)")
    parser.add_argument(
        "--mode",
        choices=["build", "prompt", "llm"],
        default="build",
        help="build: produce validated volume JSON; prompt: emit LLM prompt; llm: call OpenAI-compatible API",
    )
    parser.add_argument("--fetch", action="store_true", help="Fetch live text from Wikisource & JY0284/zizhitongjian")
    parser.add_argument("--wikisource-html", type=str, default="", help="Path to local Wikisource HTML file")
    parser.add_argument("--jy-md", type=str, default="", help="Path to local JY0284 Markdown file")
    parser.add_argument("--base-json", type=str, default="", help="Path to existing volume JSON to re-enrich offline from curation")
    parser.add_argument("--out", type=str, default="", help="Output JSON path (default data/tongjian/vol_XXX.json)")
    parser.add_argument("--curation", type=str, default="", help="Optional path to volume curation JSON (default data/tongjian/curation/vol_XXX.json)")
    parser.add_argument("--prompt-out", type=str, default="", help="Optional output path for rendered prompt markdown")
    parser.add_argument("--llm-api-url", type=str, default=os.environ.get("OPENAI_API_URL", "https://api.openai.com/v1/chat/completions"))
    parser.add_argument("--llm-model", type=str, default=os.environ.get("OPENAI_MODEL", "gpt-4o-mini"))
    parser.add_argument("--allow-duplicate-years", action="store_true", help="Preserve multi-beat-per-year ordering during passage alignment")
    parser.add_argument("--skip-validate", action="store_true", help="Skip automatic validate_volume.js check")
    args = parser.parse_args(argv)

    if args.base_json:
        t0 = time.perf_counter()
        base_path = Path(args.base_json)
        volume_obj = json.loads(base_path.read_text(encoding="utf-8"))
        volume_obj = normalize_volume_variants(volume_obj)
        volume_obj = enrich_volume_beats(
            volume_obj,
            volume=args.volume,
            full_annals=True,
            curation_path=args.curation or None,
        )
        t_parse_ms = (time.perf_counter() - t0) * 1000.0
        out_path = Path(args.out) if args.out else (REPO_ROOT / "data" / "tongjian" / f"vol_{args.volume:03d}.json")
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(volume_obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        print(f"BUILT: {out_path} ({len(volume_obj.get('beats', []))} beats, offline re-enrich={t_parse_ms:.2f} ms)")
        if not args.skip_validate:
            code, out_s, err_s = validate_volume_file(out_path)
            if code != 0:
                print(f"VALIDATION FAILED:\n{err_s or out_s}", file=sys.stderr)
                return code
            print(f"VALIDATED: {out_s}")
        return 0

    ws_html = ""
    jy_md = ""

    if args.wikisource_html:
        ws_html = Path(args.wikisource_html).read_text(encoding="utf-8")
    elif args.fetch:
        ws_html = fetch_wikisource_volume_html(args.volume)
    elif args.volume == 1:
        ws_html = VOL001_WIKISOURCE_HTML

    if args.jy_md:
        jy_md = Path(args.jy_md).read_text(encoding="utf-8")
    elif args.fetch:
        jy_md = fetch_jy0284_volume_md(args.volume)
    elif args.volume == 1:
        jy_md = VOL001_JY0284_MD

    if not ws_html and not jy_md:
        print(
            "FAIL: No source text supplied. Pass --fetch or --wikisource-html / --jy-md (or --volume 1 for built-in Vol 1 bundle).",
            file=sys.stderr,
        )
        return 1

    t0 = time.perf_counter()
    converter = OpenCCConverter()
    ws_paragraphs = parse_wikisource_html(ws_html, converter) if ws_html else []
    ws_grouped = group_passages_by_year(ws_paragraphs, volume_title=args.title) if ws_paragraphs else []
    jy_blocks = parse_jy0284_markdown(jy_md, converter) if jy_md else []
    aligned = align_passages(ws_grouped, jy_blocks, allow_duplicate_years=args.allow_duplicate_years)
    curation_preview = load_volume_curation(args.volume, curation_path=args.curation or None)
    if curation_preview:
        aligned = apply_beat_splits(aligned, curation_preview)
    t_parse_ms = (time.perf_counter() - t0) * 1000.0

    prompt_text = render_extraction_prompt(args.volume, args.title, aligned)
    if args.prompt_out:
        p_out = Path(args.prompt_out)
        p_out.parent.mkdir(parents=True, exist_ok=True)
        p_out.write_text(prompt_text, encoding="utf-8", newline="\n")

    if args.mode == "prompt":
        if not args.prompt_out:
            print(prompt_text)
        else:
            print(f"PROMPT_WRITTEN: {args.prompt_out} ({len(aligned)} aligned passages, {t_parse_ms:.2f} ms, converter={converter.backend})")
        return 0

    if args.mode == "llm":
        api_key = os.environ.get("OPENAI_API_KEY", "").strip()
        if not api_key:
            print("FAIL: OPENAI_API_KEY environment variable is required for --mode llm", file=sys.stderr)
            return 1
        volume_obj = call_llm_extract(prompt_text, args.llm_api_url, api_key, args.llm_model)
    else:
        gazetteer = load_atlas_gazetteer()
        volume_obj = build_volume_from_passages(args.volume, args.title, aligned, gazetteer)
        volume_obj = normalize_volume_variants(volume_obj)
        is_full_annals = bool(args.fetch or args.wikisource_html or args.jy_md)
        volume_obj = enrich_volume_beats(
            volume_obj,
            volume=args.volume,
            full_annals=is_full_annals,
            curation_path=args.curation or None,
        )

    out_path = Path(args.out) if args.out else (REPO_ROOT / "data" / "tongjian" / f"vol_{args.volume:03d}.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(volume_obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")

    print(
        f"BUILT: {out_path} ({len(volume_obj.get('beats', []))} beats, parse+convert={t_parse_ms:.2f} ms, converter={converter.backend})"
    )

    if not args.skip_validate:
        code, out_s, err_s = validate_volume_file(out_path)
        if code != 0:
            print(f"VALIDATION FAILED:\n{err_s or out_s}", file=sys.stderr)
            return code
        print(f"VALIDATED: {out_s}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
