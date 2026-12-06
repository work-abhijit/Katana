"""Background visuals: stock clips when a key is available, otherwise procedural motion."""
import random
import subprocess
from pathlib import Path

import requests

from .settings import Settings

SEGMENT = 3.4  # seconds per cut

PALETTES = [
    ("0x0b132b", "0x1c2541", "0x3a506b"),
    ("0x1a0b2e", "0x4a1c6b", "0xb5179e"),
    ("0x03120e", "0x0b3d2e", "0x1b998b"),
    ("0x2b0a0a", "0x6b1c1c", "0xf77f00"),
    ("0x0a1128", "0x001f54", "0x034078"),
]


def _run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True, capture_output=True)


def _procedural_segment(cfg: Settings, idx: int, length: float, dest: Path) -> None:
    c0, c1, c2 = PALETTES[idx % len(PALETTES)]
    zoom = ("min(1+0.0009*on,1.12)" if idx % 2 == 0 else "max(1.12-0.0009*on,1.0)")
    frames = int(length * cfg.fps) + 1
    _run(["ffmpeg", "-y", "-f", "lavfi", "-i",
          f"gradients=size={cfg.width}x{cfg.height}:rate={cfg.fps}:speed={0.02 + 0.01 * (idx % 3)}:"
          f"c0={c0}:c1={c1}:c2={c2}:nb_colors=3:duration={length + 0.5}",
          "-vf", f"zoompan=z='{zoom}':d=1:s={cfg.width}x{cfg.height}:fps={cfg.fps},vignette=PI/5",
          "-frames:v", str(frames), "-c:v", "libx264", "-preset", "fast",
          "-pix_fmt", "yuv420p", "-an", str(dest)])


def _pixabay_clip(cfg: Settings, query: str, dest: Path, used: set) -> bool:
    try:
        r = requests.get("https://pixabay.com/api/videos/",
                         params={"key": cfg.pixabay_key, "q": query, "per_page": 15,
                                 "safesearch": "true"}, timeout=30)
        r.raise_for_status()
        hits = r.json().get("hits", [])
        random.shuffle(hits)
        for hit in hits:
            if hit["id"] in used:
                continue
            url = (hit["videos"].get("medium") or hit["videos"].get("small") or {}).get("url")
            if not url:
                continue
            with requests.get(url, stream=True, timeout=120) as resp:
                resp.raise_for_status()
                with open(dest, "wb") as fh:
                    for part in resp.iter_content(1 << 20):
                        fh.write(part)
            used.add(hit["id"])
            return True
    except Exception as exc:  # noqa: BLE001
        print(f"[visuals] pixabay '{query}' failed: {exc}")
    return False


def _stock_segment(cfg: Settings, clip: Path, length: float, dest: Path) -> None:
    _run(["ffmpeg", "-y", "-stream_loop", "-1", "-i", str(clip), "-t", f"{length:.2f}",
          "-vf", f"scale={cfg.width}:{cfg.height}:force_original_aspect_ratio=increase,"
                 f"crop={cfg.width}:{cfg.height},setsar=1,fps={cfg.fps}",
          "-c:v", "libx264", "-preset", "fast", "-crf", "23", "-pix_fmt", "yuv420p",
          "-an", str(dest)])


def build(cfg: Settings, scenes: list[str], duration: float, workdir: Path) -> Path:
    count = max(2, int(duration / SEGMENT) + 1)
    length = duration / count + 0.15
    segments, used = [], set()
    for i in range(count):
        seg = workdir / f"seg{i}.mp4"
        clip = workdir / f"clip{i}.mp4"
        if cfg.pixabay_key and scenes and _pixabay_clip(cfg, scenes[i % len(scenes)], clip, used):
            _stock_segment(cfg, clip, length, seg)
        else:
            _procedural_segment(cfg, i, length, seg)
        segments.append(seg)
    listing = workdir / "segments.txt"
    listing.write_text("".join(f"file '{p.as_posix()}'\n" for p in segments), encoding="utf-8")
    out = workdir / "background.mp4"
    _run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(listing), "-c", "copy", str(out)])
    return out
