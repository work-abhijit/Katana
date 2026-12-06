"""Build an ASS subtitle file: a pinned title plus word-highlighted captions."""
import re
from pathlib import Path

from .settings import Settings

GROUP = 3  # words per caption card


def _ts(t: float) -> str:
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


def _clean(s: str) -> str:
    return re.sub(r"[{}\\]", "", s).upper()


def build(cfg: Settings, words: list[dict], title: str, duration: float, workdir: Path) -> Path:
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {cfg.width}
PlayResY: {cfg.height}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Card,Arial,92,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,6,0,2,60,60,420,1
Style: Title,Arial,62,&H0000D7FF,&H0000D7FF,&H00000000,&H90000000,-1,0,0,0,100,100,0,0,1,5,0,8,70,70,150,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [f"Dialogue: 1,{_ts(0)},{_ts(duration)},Title,,0,0,0,,{_clean(title)}"]
    for i in range(0, len(words), GROUP):
        card = words[i:i + GROUP]
        for j, active in enumerate(card):
            start = active["s"]
            end = card[j + 1]["s"] if j + 1 < len(card) else active["e"] + 0.15
            parts = []
            for k, w in enumerate(card):
                colour = r"{\c&H00D7FF&}" if k == j else r"{\c&HFFFFFF&}"
                parts.append(f"{colour}{_clean(w['w'])}")
            pop = r"{\fscx92\fscy92\t(0,90,\fscx100\fscy100)}"
            lines.append(f"Dialogue: 0,{_ts(start)},{_ts(end)},Card,,0,0,0,,{pop}{' '.join(parts)}")
    out = workdir / "captions.ass"
    out.write_text(header + "\n".join(lines), encoding="utf-8")
    return out
