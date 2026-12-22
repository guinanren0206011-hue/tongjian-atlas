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
            "鄲": "单",
            "邯": "邯",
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
_YEAR_HINT_RE = re.compile(r"(?:公元)?(前)?\s*(\d{1,4})\s*年?")
_ZH_YEAR_BCE_RE = re.compile(r"(?:公元)?前\s*([〇○零一二三四五六七八九]{1,4})\s*年?")
_ZH_YEAR_CE_RE = re.compile(
    r"(?:公元|[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥][、，,\s]+)([〇○零一二三四五六七八九]{1,4})\s*年?"
)
_KING_HEADER_RE = re.compile(
    r"^(?:周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐|后梁|后唐|后晋|后汉|后周)?[\u4e00-\u9fff]{1,5}(?:王|皇帝|帝|公|后|主)$"
)
_YEAR_HEADER_TEXT_RE = re.compile(
    r"^(?:(?:周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐|后梁|后唐|后晋|后汉|后周)?[\u4e00-\u9fff]{1,6})?([元一二三四五六七八九十廿卅]+年)$"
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
        val = int(m.group(2))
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


def _build_era_label(dynasty_prefix: str, king_name: str, year_text: str) -> str:
    base = year_text.strip()
    if re.fullmatch(r"[元一二三四五六七八九十廿卅]+年", base):
        if king_name:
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
    combined = body + " " + " ".join(note_parts)
    yr = extract_year_from_text(combined)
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
    if not body or len(body) > 8 or any(p in body for p in "。，；：？！「」『』①②③④⑤⑥⑦⑧⑨⑩年"):
        return False, ""
    if _KING_HEADER_RE.match(body):
        return True, body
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


def group_passages_by_year(
    ws_paragraphs: List[Dict[str, Any]], volume_title: str = ""
) -> List[Dict[str, Any]]:
    """Group Wikisource annalistic paragraphs into 1 passage per recorded year (Shape A).

    Preserves `<h3>`-style curated inputs unchanged when no annalistic `<p>` year headers exist.
    """
    has_annal_headers = any(_is_annalistic_year_para(p)[0] for p in ws_paragraphs)
    if not has_annal_headers:
        return ws_paragraphs

    dynasty_prefix = _extract_dynasty_prefix(volume_title)
    current_king = ""
    grouped: List[Dict[str, Any]] = []
    cur_bucket: Optional[Dict[str, Any]] = None

    for para in ws_paragraphs:
        is_king, king_name = _is_king_reign_para(para)
        if is_king:
            current_king = king_name
            continue

        is_yr, yr, yr_text, yr_note = _is_annalistic_year_para(para)
        if is_yr and yr is not None:
            era_label = _build_era_label(dynasty_prefix, current_king, yr_text)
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
_JY_HEADER_PAREN_YEAR_RE = re.compile(r"[（(][^）)]*(?:前\s*\d+|公元\s*\d+)[^）)]*[）)]\s*$")
_JY_ERA_IN_HEADER_RE = re.compile(
    r"(?:周纪[一二三四五六七八九十]+\s+)?((?:(?:周|秦|汉|魏|晋|宋|齐|梁|陈|隋|唐)?[\u4e00-\u9fff]{1,6})?[元一二三四五六七八九十廿卅]+年)"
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
    ws_paragraphs: List[Dict[str, Any]], jy_blocks: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    """Align Wikisource paragraphs (with Hu notes) with JY0284 vernacular translations.

    Uses exact year alignment (aggregating all JY0284 translations per year) when Wikisource
    passages have unique years; falls back to 1-to-1 bigram alignment otherwise.
    """
    if not ws_paragraphs and jy_blocks:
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

    # Exact-year fast path when every Wikisource passage maps to a distinct historical year
    ws_years = [
        p.get("year") if p.get("year") is not None else extract_year_from_text(p.get("heading", ""))
        for p in ws_paragraphs
    ]
    jy_by_year = _group_jy_by_year(jy_blocks)
    if (
        ws_years
        and all(y is not None for y in ws_years)
        and len(set(ws_years)) == len(ws_years)
        and jy_by_year
        and any(y in jy_by_year for y in ws_years)
    ):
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

        beat: Dict[str, Any] = {
            "id": f"tj_v{volume:03d}_b{idx:02d}",
            "volume": volume,
            "year": year,
            "eraLabel": era_label,
            "title": heading,
            "segments": item["segments"],
            "places": places,
        }
        if item.get("translation"):
            beat["translation"] = item["translation"]
        if item.get("territoryPatches"):
            beat["territoryPatches"] = item["territoryPatches"]
        if item.get("arrows"):
            beat["arrows"] = item["arrows"]
        beats.append(beat)

    return {
        "volume": volume,
        "title": f"资治通鉴 · 卷{volume} · {volume_title}",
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

VOL001_TACTICAL_ENRICHMENT: Dict[int, Dict[str, Any]] = {
    -403: {
        "title": "三家分晋：初命韩赵魏为诸侯",
        "places": [
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "晋阳", "resolvedCoord": [112.551, 37.871], "status": "verified"},
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_sanjia_fenjin_halo",
                "label": "三家分晋（韩赵魏立国）",
                "fromFaction": "周",
                "toFaction": "魏",
                "tint": "#7a4988",
                "mode": "halo",
                "centerPlace": "安邑",
                "radiusKm": 95,
                "note": "前403年周威烈王册命韩、赵、魏为诸侯，《资治通鉴》由此开篇。",
            }
        ],
        "arrows": [
            {
                "faction": "周",
                "tint": "#2585a3",
                "fromPlace": "洛阳",
                "toPlace": "安邑",
                "label": "周室册命魏氏",
            },
            {
                "faction": "周",
                "tint": "#b54434",
                "fromPlace": "洛阳",
                "toPlace": "晋阳",
                "label": "周室册命赵氏",
            },
        ],
    },
    -400: {
        "title": "吴起守西河与魏霸中原",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "河西", "resolvedCoord": [110.12, 34.95], "status": "ambiguous"},
            {"name": "西河", "resolvedCoord": [110.22, 35.25], "status": "ambiguous"},
        ],
        "territoryPatches": [
            {
                "id": "patch_hexi_to_wei",
                "label": "魏据河西（吴起守西河）",
                "fromFaction": "秦",
                "toFaction": "魏",
                "tint": "#7a4988",
                "mode": "polygon",
                "polygon": [
                    [109.52, 34.55],
                    [110.28, 34.62],
                    [110.48, 35.25],
                    [110.56, 35.92],
                    [109.95, 36.12],
                    [109.42, 35.58],
                    [109.38, 34.92],
                ],
                "note": "魏文侯任吴起为西河守，巩固黄河以西防线，压制秦国东出。",
            }
        ],
        "arrows": [
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "河西",
                "label": "吴起西出守西河",
            }
        ],
    },
    -386: {
        "title": "田氏代齐：初命田和为诸侯",
        "places": [
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_tianshi_daiqi",
                "label": "田氏代齐（七雄成型）",
                "fromFaction": "齐",
                "toFaction": "齐",
                "tint": "#2b7270",
                "mode": "halo",
                "centerPlace": "临淄",
                "radiusKm": 85,
                "note": "前386年周安王册命田和为齐侯，战国七雄格局最终成型。",
            }
        ],
        "arrows": [
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "洛阳",
                "toPlace": "临淄",
                "label": "册命田和为齐侯",
            }
        ],
    },
    -381: {
        "title": "吴起奔楚变法与楚势北张",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "郢都", "resolvedCoord": [112.201, 30.351], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_wuqi_chu_reform",
                "label": "吴起变法强楚",
                "fromFaction": "楚",
                "toFaction": "楚",
                "tint": "#2d6b3f",
                "mode": "halo",
                "centerPlace": "郢都",
                "radiusKm": 95,
                "note": "吴起相楚悼王变法强兵，南平百越、北却三晋。",
            }
        ],
        "arrows": [
            {
                "faction": "楚",
                "tint": "#2d6b3f",
                "fromPlace": "安邑",
                "toPlace": "郢都",
                "label": "吴起去魏奔楚",
            }
        ],
    },
    -375: {
        "title": "韩哀侯灭郑徙都新郑",
        "places": [
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_zheng_to_han",
                "label": "韩灭郑（徙都新郑）",
                "fromFaction": "郑",
                "toFaction": "韩",
                "tint": "#d46b27",
                "mode": "polygon",
                "polygon": [
                    [113.25, 34.15],
                    [114.18, 34.05],
                    [114.32, 34.62],
                    [113.82, 34.88],
                    [113.22, 34.68],
                ],
                "note": "前375年韩哀侯灭郑，自阳翟迁都新郑，中原小国进一步兼并。",
            }
        ],
        "arrows": [
            {
                "faction": "韩",
                "tint": "#d46b27",
                "fromPlace": "阳翟",
                "toPlace": "新郑",
                "label": "韩灭郑徙都",
            }
        ],
    },
}


VOL001_ANNALS_ENRICHMENT: Dict[int, Dict[str, Any]] = {
    -403: {
        "title": "三家分晋：初命韩赵魏为诸侯",
        "places": [
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "晋阳", "resolvedCoord": [112.551, 37.871], "status": "verified"},
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "平阳", "resolvedCoord": [111.521, 36.081], "status": "verified"},
            {"name": "长子", "resolvedCoord": [112.881, 36.121], "status": "verified"},
            {"name": "中山", "resolvedCoord": [114.38, 38.31], "status": "verified"},
            {"name": "西河", "resolvedCoord": [110.22, 35.25], "status": "ambiguous"},
        ],
        "territoryPatches": [
            {
                "id": "patch_sanjia_fenjin_halo",
                "label": "三家分晋（韩赵魏立国）",
                "fromFaction": "周",
                "toFaction": "魏",
                "tint": "#7a4988",
                "mode": "halo",
                "centerPlace": "安邑",
                "radiusKm": 95,
                "note": "前403年周威烈王册命韩、赵、魏为诸侯，《资治通鉴》由此开篇。",
            }
        ],
        "arrows": [
            {
                "faction": "周",
                "tint": "#7a4988",
                "fromPlace": "洛阳",
                "toPlace": "安邑",
                "label": "周室册命魏氏",
            },
            {
                "faction": "周",
                "tint": "#b54434",
                "fromPlace": "洛阳",
                "toPlace": "晋阳",
                "label": "周室册命赵氏",
            },
            {
                "faction": "周",
                "tint": "#d46b27",
                "fromPlace": "洛阳",
                "toPlace": "阳翟",
                "label": "周室册命韩氏",
            },
        ],
    },
    -402: {
        "title": "周威烈王崩与盗杀楚声王",
        "places": [
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "郢都", "resolvedCoord": [112.201, 30.351], "status": "verified"},
        ],
    },
    -401: {
        "title": "秦伐魏至阳孤",
        "places": [
            {"name": "雍城", "resolvedCoord": [107.381, 34.461], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "阳孤", "resolvedCoord": [111.67, 35.25], "status": "ambiguous"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "雍城",
                "toPlace": "安邑",
                "label": "秦伐魏至阳孤",
            }
        ],
    },
    -400: {
        "title": "三晋伐楚、郑围阳翟与三君易位",
        "places": [
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "桑丘", "resolvedCoord": [114.95, 32.78], "status": "ambiguous"},
        ],
        "arrows": [
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "桑丘",
                "label": "三晋伐楚至桑丘",
            },
            {
                "faction": "郑",
                "tint": "#1c7eb2",
                "fromPlace": "新郑",
                "toPlace": "阳翟",
                "label": "郑围韩阳翟",
            },
        ],
    },
    -399: {
        "title": "王子定奔晋与虢山崩壅河",
        "places": [
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "虢山", "resolvedCoord": [111.18, 34.78], "status": "verified"},
        ],
    },
    -398: {
        "title": "楚围郑与郑人杀相驷子阳",
        "places": [
            {"name": "郢都", "resolvedCoord": [112.201, 30.351], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "楚",
                "tint": "#2d6b3f",
                "fromPlace": "郢都",
                "toPlace": "新郑",
                "label": "楚师北上围郑",
            }
        ],
    },
    -397: {
        "title": "聂政刺杀韩相侠累",
        "places": [
            {"name": "濮阳", "resolvedCoord": [115.03, 35.76], "status": "verified"},
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
            {"name": "轵", "resolvedCoord": [112.69, 35.07], "status": "verified"},
        ],
    },
    -396: {
        "title": "郑弑繻公与宋悼公薨",
        "places": [
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
            {"name": "商丘", "resolvedCoord": [115.65, 34.42], "status": "verified"},
        ],
    },
    -394: {
        "title": "齐伐鲁取最与郑负黍归韩",
        "places": [
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "曲阜", "resolvedCoord": [116.99, 35.6], "status": "verified"},
            {"name": "负黍", "resolvedCoord": [113.03, 34.43], "status": "verified"},
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
        ],
    },
    -393: {
        "title": "魏伐郑与晋烈公薨",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
    },
    -391: {
        "title": "秦取韩宜阳六邑与田和迁齐康公",
        "places": [
            {"name": "雍城", "resolvedCoord": [107.381, 34.461], "status": "verified"},
            {"name": "宜阳", "resolvedCoord": [112.18, 34.52], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "雍城",
                "toPlace": "宜阳",
                "label": "秦伐韩宜阳取六邑",
            }
        ],
    },
    -390: {
        "title": "秦晋武城之战与鲁败齐于平陆",
        "places": [
            {"name": "武城", "resolvedCoord": [109.9, 34.58], "status": "ambiguous"},
            {"name": "襄阳", "resolvedCoord": [115.07, 34.43], "status": "ambiguous"},
            {"name": "平陆", "resolvedCoord": [116.49, 35.72], "status": "verified"},
        ],
    },
    -389: {
        "title": "田和浊泽之会请为诸侯",
        "places": [
            {"name": "浊泽", "resolvedCoord": [113.85, 34.22], "status": "ambiguous"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
        ],
    },
    -387: {
        "title": "秦取南郑、魏文侯薨与吴起奔楚",
        "places": [
            {"name": "雍城", "resolvedCoord": [107.381, 34.461], "status": "verified"},
            {"name": "南郑", "resolvedCoord": [107.021, 33.071], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "西河", "resolvedCoord": [110.22, 35.25], "status": "ambiguous"},
            {"name": "郢都", "resolvedCoord": [112.201, 30.351], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_nanzheng_to_qin",
                "label": "秦伐蜀取南郑",
                "fromFaction": "蜀",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "南郑",
                "radiusKm": 65,
                "note": "前387年秦伐蜀夺取汉中要地南郑。",
            },
            {
                "id": "patch_wuqi_chu_reform",
                "label": "吴起奔楚变法强楚",
                "fromFaction": "楚",
                "toFaction": "楚",
                "tint": "#2d6b3f",
                "mode": "halo",
                "centerPlace": "郢都",
                "radiusKm": 95,
                "note": "魏武侯疑吴起，吴起奔楚相楚悼王变法强兵，南平百越、北却三晋、西伐秦。",
            },
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "雍城",
                "toPlace": "南郑",
                "label": "秦伐蜀取南郑",
            },
            {
                "faction": "楚",
                "tint": "#2d6b3f",
                "fromPlace": "安邑",
                "toPlace": "郢都",
                "label": "吴起去魏奔楚",
            },
        ],
    },
    -386: {
        "title": "田氏代齐：初命田和为诸侯",
        "places": [
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_tianshi_daiqi",
                "label": "田氏代齐（七雄成型）",
                "fromFaction": "齐",
                "toFaction": "齐",
                "tint": "#2b7270",
                "mode": "halo",
                "centerPlace": "临淄",
                "radiusKm": 85,
                "note": "前386年周安王册命田和为齐侯，战国七雄格局最终成型。",
            }
        ],
        "arrows": [
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "洛阳",
                "toPlace": "临淄",
                "label": "册命田和为齐侯",
            },
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "邯郸",
                "label": "赵朝合魏袭邯郸",
            },
        ],
    },
    -385: {
        "title": "秦献公归立与韩取郑阳城",
        "places": [
            {"name": "河西", "resolvedCoord": [110.12, 34.95], "status": "ambiguous"},
            {"name": "雍城", "resolvedCoord": [107.381, 34.461], "status": "verified"},
            {"name": "阳城", "resolvedCoord": [113.14, 34.4], "status": "verified"},
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "韩",
                "tint": "#d46b27",
                "fromPlace": "阳翟",
                "toPlace": "阳城",
                "label": "韩伐郑取阳城",
            }
        ],
    },
    -383: {
        "title": "魏败赵师于兔台",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "兔台", "resolvedCoord": [114.8, 36.15], "status": "ambiguous"},
        ],
    },
    -382: {
        "title": "日全食",
        "places": [],
    },
    -381: {
        "title": "楚悼王薨与吴起变法遇害",
        "places": [
            {"name": "郢都", "resolvedCoord": [112.201, 30.351], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_wuqi_death_chu",
                "label": "吴起遇害与楚变法中止",
                "fromFaction": "楚",
                "toFaction": "楚",
                "tint": "#2d6b3f",
                "mode": "halo",
                "centerPlace": "郢都",
                "radiusKm": 80,
                "note": "前381年楚悼王薨，贵戚大臣射杀吴起，肃王夷乱党七十余家，变法遂止。",
            }
        ],
    },
    -380: {
        "title": "齐伐燕取桑丘与三晋伐齐",
        "places": [
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "蓟城", "resolvedCoord": [116.321, 39.901], "status": "verified"},
            {"name": "桑丘", "resolvedCoord": [115.65, 39.02], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "临淄",
                "toPlace": "桑丘",
                "label": "齐伐燕取桑丘",
            }
        ],
    },
    -379: {
        "title": "姜齐绝祀、田氏尽并齐与齐威王立",
        "places": [
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "濮阳", "resolvedCoord": [115.03, 35.76], "status": "verified"},
        ],
    },
    -378: {
        "title": "狄败魏于浍与三晋伐齐至灵丘",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "灵丘", "resolvedCoord": [116.24, 36.85], "status": "ambiguous"},
        ],
    },
    -377: {
        "title": "蜀取楚兹方与子思论卫政",
        "places": [
            {"name": "成都", "resolvedCoord": [104.071, 30.571], "status": "verified"},
            {"name": "兹方", "resolvedCoord": [109.58, 31.02], "status": "ambiguous"},
            {"name": "濮阳", "resolvedCoord": [115.03, 35.76], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "蜀",
                "tint": "#8c6239",
                "fromPlace": "成都",
                "toPlace": "兹方",
                "label": "蜀伐楚取兹方",
            }
        ],
    },
    -376: {
        "title": "周安王崩与三晋废晋靖公分其地",
        "places": [
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "晋阳", "resolvedCoord": [112.551, 37.871], "status": "verified"},
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_jin_extinction",
                "label": "三晋废晋靖公尽分其地",
                "fromFaction": "晋",
                "toFaction": "魏",
                "tint": "#7a4988",
                "mode": "halo",
                "centerPlace": "安邑",
                "radiusKm": 85,
                "note": "前376年魏、韩、赵共废晋靖公为庶人，瓜分残余晋地，唐叔绝祀。",
            }
        ],
    },
    -375: {
        "title": "韩哀侯灭郑徙都新郑",
        "places": [
            {"name": "阳翟", "resolvedCoord": [113.471, 34.211], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_zheng_to_han",
                "label": "韩灭郑（徙都新郑）",
                "fromFaction": "郑",
                "toFaction": "韩",
                "tint": "#d46b27",
                "mode": "polygon",
                "polygon": [
                    [113.25, 34.15],
                    [114.18, 34.05],
                    [114.32, 34.62],
                    [113.82, 34.88],
                    [113.22, 34.68],
                ],
                "note": "前375年韩哀侯灭郑，自阳翟迁都新郑，中原小国进一步兼并。",
            }
        ],
        "arrows": [
            {
                "faction": "韩",
                "tint": "#d46b27",
                "fromPlace": "阳翟",
                "toPlace": "新郑",
                "label": "韩灭郑徙都",
            }
        ],
    },
    -373: {
        "title": "燕鲁魏三路伐齐与三国君薨",
        "places": [
            {"name": "蓟城", "resolvedCoord": [116.321, 39.901], "status": "verified"},
            {"name": "曲阜", "resolvedCoord": [116.99, 35.6], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "阳关", "resolvedCoord": [117.08, 35.98], "status": "verified"},
            {"name": "博陵", "resolvedCoord": [116.15, 36.45], "status": "ambiguous"},
        ],
    },
    -372: {
        "title": "赵伐卫取都鄙七十三与魏败赵于北蔺",
        "places": [
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "濮阳", "resolvedCoord": [115.03, 35.76], "status": "verified"},
            {"name": "北蔺", "resolvedCoord": [111.14, 37.52], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_zhao_wei_dubi73",
                "label": "赵伐卫取都鄙七十三",
                "fromFaction": "卫",
                "toFaction": "赵",
                "tint": "#b54434",
                "mode": "halo",
                "centerPlace": "濮阳",
                "radiusKm": 65,
                "note": "前372年赵成侯伐卫，夺取都鄙七十三邑，卫国益弱。",
            }
        ],
        "arrows": [
            {
                "faction": "赵",
                "tint": "#b54434",
                "fromPlace": "邯郸",
                "toPlace": "濮阳",
                "label": "赵伐卫取都鄙七十三",
            }
        ],
    },
    -371: {
        "title": "魏取楚鲁阳、严遂弑韩哀侯与魏国争立",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "鲁阳", "resolvedCoord": [112.9, 33.74], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_luyang_to_wei",
                "label": "魏伐楚取鲁阳",
                "fromFaction": "楚",
                "toFaction": "魏",
                "tint": "#7a4988",
                "mode": "halo",
                "centerPlace": "鲁阳",
                "radiusKm": 55,
                "note": "前371年魏伐楚夺取南阳门户鲁阳。",
            }
        ],
        "arrows": [
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "鲁阳",
                "label": "魏伐楚取鲁阳",
            }
        ],
    },
    -370: {
        "title": "齐威王来朝与烹阿封即墨",
        "places": [
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "即墨", "resolvedCoord": [120.451, 36.391], "status": "verified"},
            {"name": "东阿", "resolvedCoord": [116.25, 36.33], "status": "verified"},
            {"name": "鄄", "resolvedCoord": [115.51, 35.56], "status": "verified"},
            {"name": "怀", "resolvedCoord": [113.18, 35.06], "status": "verified"},
        ],
    },
    -369: {
        "title": "周烈王崩与韩赵伐魏浊泽之战",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "浊泽", "resolvedCoord": [110.85, 34.93], "status": "ambiguous"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "韩",
                "tint": "#d46b27",
                "fromPlace": "新郑",
                "toPlace": "安邑",
                "label": "韩师伐魏至浊泽",
            },
            {
                "faction": "赵",
                "tint": "#b54434",
                "fromPlace": "邯郸",
                "toPlace": "安邑",
                "label": "赵师合韩伐魏",
            },
        ],
    },
}


def _merge_places(
    curated: List[Dict[str, Any]], auto_places: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    merged: List[Dict[str, Any]] = []
    seen = set()
    for p in curated:
        name = p.get("name", "")
        if name and name not in seen:
            merged.append(dict(p))
            seen.add(name)
    for p in auto_places:
        name = p.get("name", "")
        if name and name not in seen:
            merged.append(dict(p))
            seen.add(name)
    return merged


def enrich_vol001_beats(volume_obj: Dict[str, Any], full_annals: Optional[bool] = None) -> Dict[str, Any]:
    """Attach historically accurate titles, places, patches, and arrows for Vol 1."""
    beats = volume_obj.get("beats", [])
    use_annals = full_annals if full_annals is not None else (len(beats) > 5)
    table = VOL001_ANNALS_ENRICHMENT if use_annals else VOL001_TACTICAL_ENRICHMENT

    for beat in beats:
        yr = beat.get("year")
        extra = table.get(yr)
        if not extra:
            continue
        if extra.get("title"):
            beat["title"] = extra["title"]
        if "places" in extra:
            if use_annals:
                beat["places"] = _merge_places(extra["places"], beat.get("places", []))
            else:
                beat["places"] = extra["places"]
        if extra.get("territoryPatches"):
            beat["territoryPatches"] = extra["territoryPatches"]
        if extra.get("arrows"):
            beat["arrows"] = extra["arrows"]
    return volume_obj


VOL002_ANNALS_ENRICHMENT: Dict[int, Dict[str, Any]] = {
    -368: {
        "title": "齐伐魏取观津与赵侵齐取长城",
        "places": [
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "观津", "resolvedCoord": [115.05, 35.95], "status": "ambiguous"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "长城", "resolvedCoord": [116.73, 36.48], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_guanjin_to_qi",
                "label": "魏观津入齐",
                "fromFaction": "魏",
                "toFaction": "齐",
                "tint": "#2b7270",
                "mode": "halo",
                "centerPlace": "观津",
                "radiusKm": 50,
                "note": "前368年齐伐魏，魏惠王献观（观津/畔观）以和。",
            },
            {
                "id": "patch_changcheng_to_zhao",
                "label": "齐长城入赵",
                "fromFaction": "齐",
                "toFaction": "赵",
                "tint": "#b54434",
                "mode": "halo",
                "centerPlace": "长城",
                "radiusKm": 48,
                "note": "前368年赵乘齐魏交兵，南侵齐境并夺取济北卢县一带齐长城要隘。",
            },
        ],
        "arrows": [
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "临淄",
                "toPlace": "观津",
                "label": "齐伐魏取观津",
            },
            {
                "faction": "赵",
                "tint": "#b54434",
                "fromPlace": "邯郸",
                "toPlace": "长城",
                "label": "赵侵齐取长城",
            },
        ],
    },
    -366: {
        "title": "魏韩宅阳之会与秦败魏韩于洛阳",
        "places": [
            {"name": "宅阳", "resolvedCoord": [113.48, 34.81], "status": "verified"},
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "栎阳",
                "toPlace": "洛阳",
                "label": "秦败魏韩于洛阳",
            },
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "宅阳",
                "toPlace": "洛阳",
                "label": "魏韩合师西抵洛阳",
            },
        ],
    },
    -365: {
        "title": "魏伐宋",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "商丘", "resolvedCoord": [115.65, 34.42], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "商丘",
                "label": "魏师东伐宋",
            }
        ],
    },
    -364: {
        "title": "石门之战：秦献公大败三晋",
        "places": [
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "石门", "resolvedCoord": [108.92, 34.72], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "栎阳",
                "toPlace": "石门",
                "label": "石门之战秦败三晋",
            },
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "石门",
                "label": "三晋西进战于石门",
            },
        ],
        "persons": [
            {"personId": "qin_xiangong", "surfaceForms": ["献公"], "roleInBeat": "石门之战大败三晋"},
        ],
    },
    -362: {
        "title": "浍水与少梁之战、秦孝公即位",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "浍", "resolvedCoord": [111.71, 35.63], "status": "verified"},
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "少梁", "resolvedCoord": [110.44, 35.48], "status": "verified"},
            {"name": "蓟", "resolvedCoord": [116.401, 39.901], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "浍",
                "label": "魏败韩赵于浍",
            },
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "栎阳",
                "toPlace": "少梁",
                "label": "少梁之战获公孙痤",
            },
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "少梁",
                "label": "魏师西战少梁败绩",
            },
        ],
        "persons": [
            {"personId": "qin_xiangong", "surfaceForms": ["献公"], "roleInBeat": "少梁破魏后薨逝"},
            {"personId": "qin_xiaogong", "surfaceForms": ["孝公"], "roleInBeat": "即位发愤布德修政"},
            {"personId": "yan_wengong", "surfaceForms": ["文公"], "roleInBeat": "燕桓公薨，子文公立"},
        ],
    },
    -361: {
        "title": "秦孝公下求贤令与卫鞅西入秦",
        "places": [
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "雍", "resolvedCoord": [107.39, 34.48], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "河西", "resolvedCoord": [110.12, 34.95], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "安邑",
                "toPlace": "栎阳",
                "label": "卫鞅辞魏西入秦",
            }
        ],
        "persons": [
            {"personId": "qin_xiaogong", "surfaceForms": ["孝公"], "roleInBeat": "颁求贤令延揽卫鞅"},
            {"personId": "qin_xiangong", "surfaceForms": ["献公"], "roleInBeat": "求贤令追述徙治栎阳遗志"},
            {"personId": "gongshu_cuo", "surfaceForms": ["公叔"], "roleInBeat": "临终向魏惠王荐杀卫鞅"},
            {"personId": "wei_ying", "surfaceForms": ["惠王"], "roleInBeat": "问病公叔痤而不听用卫鞅"},
        ],
    },
    -359: {
        "title": "商鞅变法与徙木立信",
        "places": [
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_shangyang_reform_1",
                "label": "商鞅初行变法（徙木立信）",
                "fromFaction": "秦",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "栎阳",
                "radiusKm": 80,
                "note": "前359年秦孝公任卫鞅为左庶长，定什伍连坐、军功爵制与耕战之令，秦国由是大治。",
            }
        ],
        "persons": [
            {"personId": "qin_xiaogong", "surfaceForms": ["孝公"], "roleInBeat": "力主卫鞅变法与徙木立信"},
            {"personId": "han_zhaohou", "surfaceForms": ["昭侯"], "roleInBeat": "韩懿侯薨，子昭侯立"},
        ],
    },
    -358: {
        "title": "秦败韩师于西山",
        "places": [
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "西山", "resolvedCoord": [112.22, 34.42], "status": "verified"},
            {"name": "宜阳", "resolvedCoord": [112.10, 34.52], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "栎阳",
                "toPlace": "西山",
                "label": "秦败韩师于西山",
            },
            {
                "faction": "韩",
                "tint": "#d46b27",
                "fromPlace": "新郑",
                "toPlace": "西山",
                "label": "韩师西御于西山",
            },
        ],
    },
    -357: {
        "title": "魏韩会于鄗",
        "places": [
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
            {"name": "鄗", "resolvedCoord": [114.61, 37.61], "status": "verified"},
        ],
    },
    -356: {
        "title": "赵燕会于阿与赵齐宋会于平陆",
        "places": [
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "阿", "resolvedCoord": [116.25, 36.33], "status": "verified"},
            {"name": "平陆", "resolvedCoord": [116.49, 35.72], "status": "verified"},
        ],
    },
    -355: {
        "title": "齐威王与魏惠王会田论宝",
        "places": [
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "南城", "resolvedCoord": [117.63, 35.33], "status": "verified"},
            {"name": "高唐", "resolvedCoord": [116.23, 36.86], "status": "verified"},
            {"name": "徐州", "resolvedCoord": [117.24, 34.98], "status": "verified"},
            {"name": "杜平", "resolvedCoord": [109.91, 35.12], "status": "verified"},
            {"name": "曲阜", "resolvedCoord": [116.99, 35.60], "status": "verified"},
        ],
        "persons": [
            {"personId": "qi_weiwang", "surfaceForms": ["威王"], "roleInBeat": "会田论宝 · 举四臣以折魏惠王"},
            {"personId": "wei_ying", "surfaceForms": ["惠王"], "roleInBeat": "炫径寸之珠 · 闻齐四臣有惭色"},
        ],
    },
    -354: {
        "title": "秦取魏少梁与魏伐赵围邯郸",
        "places": [
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "元里", "resolvedCoord": [109.94, 35.18], "status": "verified"},
            {"name": "少梁", "resolvedCoord": [110.44, 35.48], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "郢", "resolvedCoord": [112.21, 30.42], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_shaoliang_to_qin",
                "label": "秦破元里取少梁",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "少梁",
                "radiusKm": 55,
                "note": "前354年秦败魏师于元里，斩首七千级，攻取河西要邑少梁。",
            }
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "栎阳",
                "toPlace": "少梁",
                "label": "秦伐少梁破元里",
            },
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "邯郸",
                "label": "魏伐赵围邯郸",
            },
            {
                "faction": "楚",
                "tint": "#2d6b3f",
                "fromPlace": "郢",
                "toPlace": "邯郸",
                "label": "楚使景舍救赵",
            },
        ],
    },
    -353: {
        "title": "桂陵之战：孙膑田忌围魏救赵",
        "places": [
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "桂陵", "resolvedCoord": [114.62, 35.24], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
            {"name": "陵观", "resolvedCoord": [112.88, 34.75], "status": "ambiguous"},
            {"name": "廪丘", "resolvedCoord": [113.18, 34.94], "status": "ambiguous"},
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_handan_to_wei",
                "label": "十月邯郸降魏",
                "fromFaction": "赵",
                "toFaction": "魏",
                "tint": "#7a4988",
                "mode": "halo",
                "centerPlace": "邯郸",
                "radiusKm": 46,
                "note": "前353年十月，魏军久围终克赵都邯郸；随即回师救魏，于桂陵为齐师所破。",
            },
            {
                "id": "patch_lingguan_to_han",
                "label": "东周陵观廪丘入韩",
                "fromFaction": "周",
                "toFaction": "韩",
                "tint": "#d46b27",
                "mode": "halo",
                "centerPlace": "陵观",
                "radiusKm": 40,
                "note": "前353年韩乘中原大战伐东周，取陵观、廪丘二邑（胡注：史无所考，廪丘《史记》作邢丘）。",
            },
        ],
        "arrows": [
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "大梁",
                "toPlace": "邯郸",
                "label": "魏伐赵克邯郸",
            },
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "邯郸",
                "toPlace": "桂陵",
                "label": "魏师还救桂陵",
            },
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "临淄",
                "toPlace": "大梁",
                "label": "齐救赵直趋大梁",
            },
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "大梁",
                "toPlace": "桂陵",
                "label": "桂陵大败魏师",
            },
            {
                "faction": "韩",
                "tint": "#d46b27",
                "fromPlace": "新郑",
                "toPlace": "陵观",
                "label": "韩伐东周取陵观廪丘",
            },
        ],
        "persons": [
            {"personId": "sun_bin", "surfaceForms": ["孙子"], "roleInBeat": "居辎车为军师 · 献围魏救赵之策"},
            {"personId": "qi_weiwang", "surfaceForms": ["威王"], "roleInBeat": "尊孙膑为师 · 遣田忌救赵"},
        ],
    },
    -352: {
        "title": "秦大良造伐魏与诸侯围襄陵",
        "places": [
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "襄陵", "resolvedCoord": [111.43, 35.87], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "栎阳",
                "toPlace": "安邑",
                "label": "秦大良造伐魏",
            },
            {
                "faction": "韩",
                "tint": "#d46b27",
                "fromPlace": "新郑",
                "toPlace": "襄陵",
                "label": "诸侯合围魏襄陵",
            },
        ],
    },
    -351: {
        "title": "卫鞅降固阳、魏归邯郸与申不害相韩",
        "places": [
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "固阳", "resolvedCoord": [110.22, 38.80], "status": "ambiguous"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "漳水", "resolvedCoord": [114.45, 36.32], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_guyang_to_qin",
                "label": "秦卫鞅围降魏固阳",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "固阳",
                "radiusKm": 65,
                "note": "前351年秦卫鞅北围魏上郡北塞固阳并迫降之，动摇魏国河西北翼。",
            },
            {
                "id": "patch_handan_return_zhao",
                "label": "魏归邯郸于赵",
                "fromFaction": "魏",
                "toFaction": "赵",
                "tint": "#b54434",
                "mode": "halo",
                "centerPlace": "邯郸",
                "radiusKm": 46,
                "note": "前351年魏因东西受敌，遂将前353年所克邯郸归还赵国，并与赵盟于漳水上。",
            },
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "栎阳",
                "toPlace": "固阳",
                "label": "卫鞅围降固阳",
            }
        ],
        "persons": [
            {"personId": "shen_buhai", "surfaceForms": ["申子"], "roleInBeat": "相韩十五年 · 行黄老刑名之术"},
            {"personId": "han_zhaohou", "surfaceForms": ["昭侯"], "roleInBeat": "任用申不害并藏弊袴以待有功"},
        ],
    },
    -350: {
        "title": "秦徙都咸阳、废井田开阡陌与置三十一县",
        "places": [
            {"name": "栎阳", "resolvedCoord": [109.25, 34.62], "status": "verified"},
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "彤", "resolvedCoord": [109.76, 34.51], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_xianyang_capital",
                "label": "秦徙都咸阳（二次变法）",
                "fromFaction": "秦",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "咸阳",
                "radiusKm": 75,
                "note": "前350年商鞅筑冀阙宫庭于咸阳，徙都行县制（三十一县）、废井田开阡陌、平度量衡。",
            }
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "栎阳",
                "toPlace": "咸阳",
                "label": "秦徙都咸阳",
            },
            {
                "faction": "赵",
                "tint": "#b54434",
                "fromPlace": "邯郸",
                "toPlace": "新郑",
                "label": "赵公子緤争立败奔韩",
            },
        ],
    },
    -348: {
        "title": "商鞅更为赋税法",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
        ],
    },
    -347: {
        "title": "赵公子范袭邯郸败死",
        "places": [
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
        ],
    },
    -346: {
        "title": "卫贬号曰侯服属三晋与鲁景公立",
        "places": [
            {"name": "濮阳", "resolvedCoord": [115.03, 35.76], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "曲阜", "resolvedCoord": [116.99, 35.60], "status": "verified"},
        ],
    },
    -344: {
        "title": "诸侯会于京师",
        "places": [
            {"name": "京师", "resolvedCoord": [112.451, 34.621], "status": "verified"},
        ],
    },
    -343: {
        "title": "周显王致伯于秦与秦会诸侯于逢泽",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "逢泽", "resolvedCoord": [114.42, 34.74], "status": "verified"},
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "逢泽",
                "label": "公子少官会诸侯于逢泽",
            }
        ],
    },
    -341: {
        "title": "马陵之战：孙膑减灶破庞涓",
        "places": [
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
            {"name": "马陵", "resolvedCoord": [115.48, 35.83], "status": "ambiguous"},
            {"name": "郢", "resolvedCoord": [112.21, 30.42], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "大梁",
                "toPlace": "新郑",
                "label": "魏庞涓伐韩",
            },
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "临淄",
                "toPlace": "大梁",
                "label": "齐师救韩直走魏都",
            },
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "新郑",
                "toPlace": "马陵",
                "label": "庞涓撤韩追击入伏",
            },
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "大梁",
                "toPlace": "马陵",
                "label": "马陵伏击破魏",
            },
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "临淄",
                "toPlace": "郢",
                "label": "田忌不克出奔楚",
            },
        ],
        "persons": [
            {"personId": "sun_bin", "surfaceForms": ["孙子"], "roleInBeat": "减灶诱敌 · 马陵设伏破庞涓"},
            {"personId": "zou_ji", "surfaceForms": ["成侯"], "roleInBeat": "主勿救韩 · 设卜构陷田忌奔楚"},
            {"personId": "qi_weiwang", "surfaceForms": ["威王"], "roleInBeat": "采孙膑晚救之策破魏救韩"},
        ],
    },
    -340: {
        "title": "商鞅河西之战与魏徙大梁",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "河西", "resolvedCoord": [110.12, 34.95], "status": "verified"},
            {"name": "安邑", "resolvedCoord": [110.951, 35.121], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "商于", "resolvedCoord": [110.33, 33.70], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_hexi_to_qin",
                "label": "魏献河西入秦",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "polygon",
                "polygon": [
                    [109.52, 34.55],
                    [110.28, 34.62],
                    [110.48, 35.25],
                    [110.56, 35.92],
                    [109.95, 36.12],
                    [109.42, 35.58],
                    [109.38, 34.92],
                ],
                "note": "前340年商鞅诈盟袭虏魏公子卬、大破魏师，魏惠王献河西地以和，遂去安邑徙都大梁。",
            }
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "安邑",
                "label": "商鞅伐魏破公子卬",
            },
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "安邑",
                "toPlace": "大梁",
                "label": "魏东徙大梁",
            },
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "临淄",
                "toPlace": "大梁",
                "label": "齐乘虚伐魏",
            },
            {
                "faction": "赵",
                "tint": "#b54434",
                "fromPlace": "邯郸",
                "toPlace": "大梁",
                "label": "赵乘虚伐魏",
            },
        ],
        "persons": [
            {"personId": "gongshu_cuo", "surfaceForms": ["公叔"], "roleInBeat": "魏惠王失河西后痛悔不用其言"},
            {"personId": "chu_weiwang", "surfaceForms": ["威王商"], "roleInBeat": "楚宣王薨，子威王商立"},
        ],
    },
    -338: {
        "title": "秦孝公薨与商鞅车裂",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "商于", "resolvedCoord": [110.33, 33.70], "status": "verified"},
            {"name": "郑", "resolvedCoord": [109.76, 34.51], "status": "verified"},
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "大梁",
                "label": "商君亡魏不受",
            },
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "大梁",
                "toPlace": "商于",
                "label": "魏复内之还商于",
            },
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "商于",
                "toPlace": "郑",
                "label": "商君北击郑兵败",
            },
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "郑",
                "label": "秦师攻杀商君",
            },
        ],
        "persons": [
            {"personId": "qin_xiaogong", "surfaceForms": ["孝公"], "roleInBeat": "秦孝公薨逝"},
            {"personId": "qin_huiwenwang", "surfaceForms": ["惠文王"], "roleInBeat": "嗣立并车裂商鞅"},
        ],
    },
    -337: {
        "title": "韩相申不害卒",
        "places": [
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
    },
    -336: {
        "title": "孟子见梁惠王论仁义与利",
        "places": [
            {"name": "邹", "resolvedCoord": [116.97, 35.40], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "太丘", "resolvedCoord": [116.22, 34.05], "status": "verified"},
        ],
        "persons": [
            {"personId": "wei_ying", "surfaceForms": ["惠王"], "roleInBeat": "大梁见孟子问利国之道"},
        ],
    },
    -335: {
        "title": "秦伐韩拔宜阳",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "宜阳", "resolvedCoord": [112.10, 34.52], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_yiyang_to_qin",
                "label": "韩宜阳入秦",
                "fromFaction": "韩",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "宜阳",
                "radiusKm": 50,
                "note": "前335年秦军东出函谷攻拔韩国重镇宜阳。",
            }
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "宜阳",
                "label": "秦伐韩拔宜阳",
            }
        ],
    },
    -334: {
        "title": "齐魏徐州相王与楚大败越尽取吴故地",
        "places": [
            {"name": "徐州", "resolvedCoord": [117.24, 34.98], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "郢", "resolvedCoord": [112.21, 30.42], "status": "verified"},
            {"name": "浙江", "resolvedCoord": [120.16, 30.25], "status": "verified"},
            {"name": "会稽", "resolvedCoord": [120.58, 30.00], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_wuyue_to_chu",
                "label": "楚败越尽取吴故地至浙江",
                "fromFaction": "越",
                "toFaction": "楚",
                "tint": "#2d6b3f",
                "mode": "polygon",
                "polygon": [
                    [117.35, 32.15],
                    [119.35, 32.45],
                    [121.25, 31.35],
                    [120.45, 30.08],
                    [119.25, 29.55],
                    [117.65, 29.75],
                    [116.85, 30.85],
                ],
                "note": "前334年越王无彊听齐说伐楚，楚威王大败之，乘胜尽取吴故地东至浙江。",
            }
        ],
        "arrows": [
            {
                "faction": "越",
                "tint": "#4f7d6e",
                "fromPlace": "会稽",
                "toPlace": "郢",
                "label": "越王无彊伐楚",
            },
            {
                "faction": "楚",
                "tint": "#2d6b3f",
                "fromPlace": "郢",
                "toPlace": "浙江",
                "label": "楚大败越尽取吴故地",
            },
        ],
        "persons": [
            {"personId": "han_zhaohou", "surfaceForms": ["昭侯"], "roleInBeat": "旱年筑高门 · 屈宜臼谏其不时"},
        ],
    },
    -333: {
        "title": "楚围徐州与苏秦合纵六国",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "雕阴", "resolvedCoord": [109.42, 35.98], "status": "verified"},
            {"name": "郢", "resolvedCoord": [112.21, 30.42], "status": "verified"},
            {"name": "徐州", "resolvedCoord": [117.24, 34.98], "status": "verified"},
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "蓟", "resolvedCoord": [116.401, 39.901], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "洹水", "resolvedCoord": [114.35, 36.11], "status": "verified"},
            {"name": "函谷关", "resolvedCoord": [110.92, 34.64], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_diaoyin_to_qin",
                "label": "魏雕阴归秦",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "雕阴",
                "radiusKm": 55,
                "note": "前333年秦使公孙衍（犀首）伐魏，大败其师四万余人，禽将龙贾，攻取上郡重镇雕阴。",
            }
        ],
        "arrows": [
            {
                "faction": "楚",
                "tint": "#2d6b3f",
                "fromPlace": "郢",
                "toPlace": "徐州",
                "label": "楚伐齐围徐州",
            },
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "雕阴",
                "label": "秦犀首破魏取雕阴",
            },
        ],
        "persons": [
            {"personId": "su_qin", "surfaceForms": ["苏君"], "roleInBeat": "合纵六国为从约长 · 激资张仪入秦"},
            {"personId": "yan_wengong", "surfaceForms": ["文公"], "roleInBeat": "资苏秦车马启合纵 · 同年薨"},
            {"personId": "zhao_suhou", "surfaceForms": ["肃侯"], "roleInBeat": "尊宠苏秦倡洹水结盟"},
            {"personId": "han_zhaohou", "surfaceForms": ["昭侯"], "roleInBeat": "高门成而昭侯薨"},
            {
                "personId": "zou_ji",
                "surfaceForms": ["成侯"],
                "excludeForms": ["卫成侯"],
                "roleInBeat": "齐宣王即位察知其卖田忌",
            },
            {"personId": "yan_yiwang", "surfaceForms": ["易王"], "roleInBeat": "燕文公薨，子易王立"},
        ],
    },
    -332: {
        "title": "犀首破合纵与魏献阴晋于秦",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "阴晋", "resolvedCoord": [110.08, 34.56], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "蓟", "resolvedCoord": [116.401, 39.901], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_yinjin_to_qin",
                "label": "魏献阴晋于秦（更名宁秦）",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "阴晋",
                "radiusKm": 48,
                "note": "前332年魏以关中东门阴晋（华阴）求和于秦，秦惠文王改名宁秦。",
            }
        ],
        "arrows": [
            {
                "faction": "魏",
                "tint": "#7a4988",
                "fromPlace": "大梁",
                "toPlace": "邯郸",
                "label": "魏从犀首伐赵",
            },
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "临淄",
                "toPlace": "邯郸",
                "label": "齐从犀首伐赵",
            },
            {
                "faction": "齐",
                "tint": "#2b7270",
                "fromPlace": "临淄",
                "toPlace": "蓟",
                "label": "齐伐燕取十城复归之",
            },
        ],
        "persons": [
            {"personId": "zhao_suhou", "surfaceForms": ["肃侯"], "roleInBeat": "从约既败而责让苏秦"},
        ],
    },
    -330: {
        "title": "秦围焦曲沃与魏尽入河西地于秦",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "少梁", "resolvedCoord": [110.44, 35.48], "status": "verified"},
            {"name": "河西", "resolvedCoord": [110.12, 34.95], "status": "verified"},
            {"name": "焦", "resolvedCoord": [111.18, 34.78], "status": "verified"},
            {"name": "曲沃", "resolvedCoord": [111.02, 34.62], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_hexi_complete_to_qin",
                "label": "魏尽入少梁河西地于秦",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "polygon",
                "polygon": [
                    [109.45, 34.50],
                    [110.35, 34.60],
                    [110.58, 35.35],
                    [110.62, 36.15],
                    [109.85, 36.30],
                    [109.32, 35.62],
                    [109.32, 34.88],
                ],
                "note": "前330年秦伐魏围焦、曲沃，魏正式将少梁与河西余地全部交割归秦。",
            }
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "焦",
                "label": "秦围焦曲沃",
            }
        ],
    },
    -329: {
        "title": "秦渡河取汾阴皮氏拔焦与楚怀王立",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "汾阴", "resolvedCoord": [110.45, 35.36], "status": "verified"},
            {"name": "皮氏", "resolvedCoord": [110.71, 35.59], "status": "verified"},
            {"name": "焦", "resolvedCoord": [111.18, 34.78], "status": "verified"},
            {"name": "郢", "resolvedCoord": [112.21, 30.42], "status": "verified"},
            {"name": "商丘", "resolvedCoord": [115.65, 34.42], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_fenyin_to_qin",
                "label": "汾阴皮氏入秦",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "汾阴",
                "radiusKm": 52,
                "note": "前329年秦军东渡黄河，攻取魏河东重邑汾阴、皮氏，立足河东。",
            },
            {
                "id": "patch_jiao_to_qin",
                "label": "魏焦城入秦",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "焦",
                "radiusKm": 40,
                "note": "前329年秦师同役攻拔崤函要津焦城。",
            },
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "汾阴",
                "label": "秦渡河取汾阴皮氏",
            },
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "焦",
                "label": "秦攻拔魏焦城",
            },
            {
                "faction": "宋",
                "tint": "#9a6b32",
                "fromPlace": "商丘",
                "toPlace": "临淄",
                "label": "宋剔成出奔齐",
            },
        ],
        "persons": [
            {"personId": "chu_huaiwang", "surfaceForms": ["怀王槐"], "roleInBeat": "楚威王薨，子怀王槐立"},
        ],
    },
    -328: {
        "title": "张仪取蒲阳、魏尽入上郡十五县于秦",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "蒲阳", "resolvedCoord": [110.94, 36.70], "status": "verified"},
            {"name": "上郡", "resolvedCoord": [109.781, 38.051], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_shangjun_to_qin",
                "label": "魏尽入上郡十五县于秦",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "polygon",
                "polygon": [
                    [108.60, 35.65],
                    [110.42, 35.95],
                    [110.55, 37.80],
                    [110.45, 39.15],
                    [109.15, 39.10],
                    [108.55, 37.35],
                ],
                "note": "前328年张仪取蒲阳复归之以示恩，魏遂尽献陕北上郡十五县于秦，秦北界直抵河套。",
            }
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "蒲阳",
                "label": "张仪围取魏蒲阳",
            }
        ],
    },
    -327: {
        "title": "秦县义渠与归焦曲沃于魏",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "义渠", "resolvedCoord": [107.64, 35.71], "status": "verified"},
            {"name": "焦", "resolvedCoord": [111.18, 34.78], "status": "verified"},
            {"name": "曲沃", "resolvedCoord": [111.02, 34.62], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_yiqu_to_qin",
                "label": "秦县义渠（义渠称臣）",
                "fromFaction": "义渠",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "义渠",
                "radiusKm": 65,
                "note": "前327年秦在陇东置义渠县并臣服义渠君，西北部边患大减。",
            },
            {
                "id": "patch_jiao_return_wei",
                "label": "秦归焦曲沃于魏",
                "fromFaction": "秦",
                "toFaction": "魏",
                "tint": "#7a4988",
                "mode": "halo",
                "centerPlace": "焦",
                "radiusKm": 45,
                "note": "前327年秦在尽得河西、上郡后，将前329年所拔焦、曲沃二邑暂归魏国以示笼络。",
            },
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "义渠",
                "label": "秦县义渠",
            }
        ],
    },
    -326: {
        "title": "赵武灵王即位尊礼肥义",
        "places": [
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
        ],
        "persons": [
            {"personId": "zhao_suhou", "surfaceForms": ["肃侯"], "roleInBeat": "赵肃侯薨，子武灵王立"},
        ],
    },
    -325: {
        "title": "秦惠文王初称王与卫嗣君严法",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "濮阳", "resolvedCoord": [115.03, 35.76], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
        ],
    },
    -324: {
        "title": "张仪伐魏取陕与苏秦奔齐反间",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "陕", "resolvedCoord": [111.15, 34.77], "status": "verified"},
            {"name": "蓟", "resolvedCoord": [116.401, 39.901], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_shan_to_qin",
                "label": "魏陕邑入秦",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "陕",
                "radiusKm": 50,
                "note": "前324年秦相张仪帅师东出伐魏，攻取崤函咽喉陕邑。",
            }
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "陕",
                "label": "张仪伐魏取陕",
            },
            {
                "faction": "燕",
                "tint": "#3e628a",
                "fromPlace": "蓟",
                "toPlace": "临淄",
                "label": "苏秦伪罪奔齐反间",
            },
        ],
        "persons": [
            {"personId": "yan_yiwang", "surfaceForms": ["易王"], "roleInBeat": "许苏秦伪罪奔齐行反间计"},
        ],
    },
    -323: {
        "title": "张仪会齐楚于啮桑与韩燕称王",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "啮桑", "resolvedCoord": [116.55, 34.72], "status": "ambiguous"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
            {"name": "蓟", "resolvedCoord": [116.401, 39.901], "status": "verified"},
            {"name": "邯郸", "resolvedCoord": [114.491, 36.611], "status": "verified"},
        ],
    },
    -322: {
        "title": "张仪相魏与秦伐魏取曲沃平周",
        "places": [
            {"name": "咸阳", "resolvedCoord": [108.701, 34.331], "status": "verified"},
            {"name": "大梁", "resolvedCoord": [114.351, 34.791], "status": "verified"},
            {"name": "曲沃", "resolvedCoord": [111.22, 35.36], "status": "verified"},
            {"name": "平周", "resolvedCoord": [111.82, 37.02], "status": "verified"},
        ],
        "territoryPatches": [
            {
                "id": "patch_quwo_pingzhou_to_qin",
                "label": "曲沃平周入秦",
                "fromFaction": "魏",
                "toFaction": "秦",
                "tint": "#3d3934",
                "mode": "halo",
                "centerPlace": "曲沃",
                "radiusKm": 58,
                "note": "前322年张仪免秦相而相魏，欲令魏先事秦；魏王不听，秦师东攻取河东曲沃与汾水平周。",
            }
        ],
        "arrows": [
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "曲沃",
                "label": "秦伐魏取曲沃平周",
            },
            {
                "faction": "秦",
                "tint": "#3d3934",
                "fromPlace": "咸阳",
                "toPlace": "大梁",
                "label": "张仪免秦相而相魏",
            },
        ],
    },
    -321: {
        "title": "周显王崩、田婴封薛与孟尝君养士",
        "places": [
            {"name": "洛阳", "resolvedCoord": [112.451, 34.621], "status": "verified"},
            {"name": "蓟", "resolvedCoord": [116.401, 39.901], "status": "verified"},
            {"name": "临淄", "resolvedCoord": [118.351, 36.821], "status": "verified"},
            {"name": "薛", "resolvedCoord": [117.24, 34.98], "status": "verified"},
            {"name": "郢", "resolvedCoord": [112.21, 30.42], "status": "verified"},
            {"name": "新郑", "resolvedCoord": [113.741, 34.401], "status": "verified"},
        ],
        "persons": [
            {"personId": "tian_ying", "surfaceForms": ["田婴", "靖郭君"], "roleInBeat": "封薛专齐政 · 采海大鱼谏止城薛"},
            {"personId": "tian_wen_mengchang", "surfaceForms": ["孟尝君"], "roleInBeat": "嗣为薛公 · 散财养士并书门版纳谏"},
        ],
    },
}


def enrich_vol002_beats(volume_obj: Dict[str, Any]) -> Dict[str, Any]:
    """Attach historically accurate titles, places, patches, arrows, and person disambiguation for Vol 2."""
    for beat in volume_obj.get("beats", []):
        yr = beat.get("year")
        extra = VOL002_ANNALS_ENRICHMENT.get(yr)
        if not extra:
            continue
        if extra.get("title"):
            beat["title"] = extra["title"]
        if "places" in extra:
            beat["places"] = [dict(p) for p in extra["places"]]
        if extra.get("territoryPatches"):
            beat["territoryPatches"] = extra["territoryPatches"]
        if extra.get("arrows"):
            beat["arrows"] = extra["arrows"]
        if extra.get("persons"):
            beat["persons"] = [dict(p) for p in extra["persons"]]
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
    parser.add_argument("--out", type=str, default="", help="Output JSON path (default data/tongjian/vol_XXX.json)")
    parser.add_argument("--prompt-out", type=str, default="", help="Optional output path for rendered prompt markdown")
    parser.add_argument("--llm-api-url", type=str, default=os.environ.get("OPENAI_API_URL", "https://api.openai.com/v1/chat/completions"))
    parser.add_argument("--llm-model", type=str, default=os.environ.get("OPENAI_MODEL", "gpt-4o-mini"))
    parser.add_argument("--skip-validate", action="store_true", help="Skip automatic validate_volume.js check")
    args = parser.parse_args(argv)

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
    aligned = align_passages(ws_grouped, jy_blocks)
    t_parse_ms = (time.perf_counter() - t0) * 1000.0

    prompt_text = render_extraction_prompt(args.volume, args.title, aligned)
    if args.prompt_out:
        p_out = Path(args.prompt_out)
        p_out.parent.mkdir(parents=True, exist_ok=True)
        p_out.write_text(prompt_text, encoding="utf-8")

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
        if args.volume == 1:
            is_full_annals = bool(args.fetch or args.wikisource_html or args.jy_md)
            volume_obj = enrich_vol001_beats(volume_obj, full_annals=is_full_annals)
        elif args.volume == 2:
            volume_obj = enrich_vol002_beats(volume_obj)

    out_path = Path(args.out) if args.out else (REPO_ROOT / "data" / "tongjian" / f"vol_{args.volume:03d}.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(volume_obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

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
