"""Build an ASS subtitle file: Zelva-style bold yellow black-outlined lower-third captions."""
import re
from pathlib import Path

from .settings import Settings

GROUP = 4  # words per caption card


def _ts(t: float) -> str:
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


def _clean(s: str) -> str:
    return re.sub(r"[{}\\]", "", s).strip()


def build(cfg: Settings, words: list[dict], title: str, duration: float, workdir: Path) -> Path:
    # ASS BGR color: &H0015CCFA = #FACC15 (Zelva bold yellow), &H00FFFFFF = white highlight
    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {cfg.width}
PlayResY: {cfg.height}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Card,Arial Black,68,&H0015CCFA,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,9,2,2,70,70,300,1
Style: Title,Arial,52,&H00FED7AA,&H00FFFFFF,&H00000000,&H90000000,-1,0,0,0,100,100,2,0,1,5,0,8,70,70,120,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [f"Dialogue: 1,{_ts(0)},{_ts(min(duration, 3.2))},Title,,0,0,0,,{_clean(title).upper()}"]
    for i in range(0, len(words), GROUP):
        card = words[i:i + GROUP]
        for j, active in enumerate(card):
            start = active["s"]
            end = card[j + 1]["s"] if j + 1 < len(card) else active["e"] + 0.18
            parts = []
            for k, w in enumerate(card):
                # Active word pops in bright white-gold, rest in Zelva yellow
                colour = r"{\c&H00FFFFFF&}" if k == j else r"{\c&H0015CCFA&}"
                parts.append(f"{colour}{_clean(w['w'])}")
            pop = r"{\fscx95\fscy95\t(0,80,\fscx100\fscy100)}"
            lines.append(f"Dialogue: 0,{_ts(start)},{_ts(end)},Card,,0,0,0,,{pop}{' '.join(parts)}")
    out = workdir / "captions.ass"
    out.write_text(header + "\n".join(lines), encoding="utf-8")
    return out
