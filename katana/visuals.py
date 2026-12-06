"""Background visuals: AI comic illustrations, stock clips, or procedural motion."""
import math
import random
import subprocess
import urllib.parse
from pathlib import Path

import requests

from .settings import Settings

SEGMENT = 3.8  # seconds per cut

PALETTES = [
    ("0x07131f", "0x0e2f44", "0x1b6b7a"),
    ("0x1a0b2e", "0x3c165c", "0x9d4edd"),
    ("0x0b1d17", "0x14453d", "0x2ec4b6"),
    ("0x2b0f0e", "0x6b1d1c", "0xf77f00"),
    ("0x0a1128", "0x001f54", "0x3a86ff"),
]

ZELVA_STYLE_SUFFIX = (
    ", Franco-Belgian comic book illustration style, Moebius graphic novel art, "
    "clean black ink outlines, cel-shaded bold colors, dramatic cinematic lighting, "
    "9:16 vertical framing, no text, no speech bubbles, no watermark"
)


def _run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True, capture_output=True)


def _pollinations_image(cfg: Settings, scene_prompt: str, dest: Path, seed: int) -> bool:
    """Fetch a 9:16 comic-style illustration from Pollinations.ai (free, no key)."""
    try:
        full_prompt = urllib.parse.quote(f"{scene_prompt}{ZELVA_STYLE_SUFFIX}")
        url = (
            f"https://image.pollinations.ai/prompt/{full_prompt}"
            f"?width={cfg.width}&height={cfg.height}&nologo=true&seed={seed}&model=flux"
        )
        r = requests.get(url, timeout=45)
        r.raise_for_status()
        if len(r.content) < 15_000 or not r.headers.get("content-type", "").startswith("image/"):
            return False
        dest.write_bytes(r.content)
        return True
    except Exception as exc:  # noqa: BLE001
        print(f"[visuals] pollinations '{scene_prompt}' failed: {exc}")
        return False


def _image_to_motion_segment(cfg: Settings, img_path: Path, idx: int, length: float, dest: Path) -> None:
    """Animate a 9:16 illustration with smooth 2.5D Ken Burns push/pan + comic vignette."""
    frames = int(length * cfg.fps) + 1
    # Alternate zoom-in / zoom-out and subtle horizontal pan
    if idx % 2 == 0:
        z_expr = "min(1.0+0.0012*on,1.15)"
        x_expr = "iw/2-(iw/zoom/2)+on*0.25"
    else:
        z_expr = "max(1.15-0.0012*on,1.0)"
        x_expr = "iw/2-(iw/zoom/2)-on*0.25"
    y_expr = "ih/2-(ih/zoom/2)"

    vf = (
        f"scale=1280:2276:force_original_aspect_ratio=increase,"
        f"crop=1280:2276,"
        f"zoompan=z='{z_expr}':x='{x_expr}':y='{y_expr}':d={frames}:s={cfg.width}x{cfg.height}:fps={cfg.fps},"
        f"vignette=PI/5,format=yuv420p"
    )
    _run([
        "ffmpeg", "-y", "-loop", "1", "-i", str(img_path),
        "-vf", vf, "-t", f"{length:.2f}",
        "-c:v", "libx264", "-preset", "fast", "-crf", "20", "-an", str(dest),
    ])


def _procedural_segment(cfg: Settings, idx: int, length: float, dest: Path) -> None:
    """Multi-color animated gradient + grid + vignette fallback."""
    c0, c1, c2 = PALETTES[idx % len(PALETTES)]
    zoom = "min(1+0.0011*on,1.14)" if idx % 2 == 0 else "max(1.14-0.0011*on,1.0)"
    frames = int(length * cfg.fps) + 1
    _run([
        "ffmpeg", "-y", "-f", "lavfi", "-i",
        f"gradients=size={cfg.width}x{cfg.height}:rate={cfg.fps}:speed={0.03 + 0.01 * (idx % 3)}:"
        f"c0={c0}:c1={c1}:c2={c2}:nb_colors=3:duration={length + 0.5}",
        "-vf",
        f"drawgrid=w=120:h=120:t=2:c=white@0.06,"
        f"zoompan=z='{zoom}':d=1:s={cfg.width}x{cfg.height}:fps={cfg.fps},vignette=PI/5",
        "-frames:v", str(frames), "-c:v", "libx264", "-preset", "fast",
        "-pix_fmt", "yuv420p", "-an", str(dest),
    ])


def _pixabay_clip(cfg: Settings, query: str, dest: Path, used: set) -> bool:
    try:
        r = requests.get(
            "https://pixabay.com/api/videos/",
            params={"key": cfg.pixabay_key, "q": query, "per_page": 15, "safesearch": "true"},
            timeout=30,
        )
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
    _run([
        "ffmpeg", "-y", "-stream_loop", "-1", "-i", str(clip), "-t", f"{length:.2f}",
        "-vf", f"scale={cfg.width}:{cfg.height}:force_original_aspect_ratio=increase,"
               f"crop={cfg.width}:{cfg.height},setsar=1,fps={cfg.fps}",
        "-c:v", "libx264", "-preset", "fast", "-crf", "22", "-pix_fmt", "yuv420p",
        "-an", str(dest),
    ])


def build(cfg: Settings, scenes: list[str], duration: float, workdir: Path) -> Path:
    count = max(3, math.ceil(duration / SEGMENT))
    length = duration / count + 0.15
    segments, used = [], set()
    base_seed = random.randint(1000, 99999)

    for i in range(count):
        seg = workdir / f"seg{i}.mp4"
        scene_desc = scenes[i % len(scenes)] if scenes else "cinematic science mystery scene"
        img_path = workdir / f"scene_{i}.jpg"
        clip = workdir / f"clip{i}.mp4"

        if _pollinations_image(cfg, scene_desc, img_path, base_seed + i):
            print(f"[visuals] scene {i + 1}/{count}: AI comic illustration ({scene_desc})")
            _image_to_motion_segment(cfg, img_path, i, length, seg)
        elif cfg.pixabay_key and scenes and _pixabay_clip(cfg, scene_desc, clip, used):
            print(f"[visuals] scene {i + 1}/{count}: Pixabay stock ({scene_desc})")
            _stock_segment(cfg, clip, length, seg)
        else:
            print(f"[visuals] scene {i + 1}/{count}: procedural motion fallback")
            _procedural_segment(cfg, i, length, seg)
        segments.append(seg)

    listing = workdir / "segments.txt"
    listing.write_text("".join(f"file '{p.as_posix()}'\n" for p in segments), encoding="utf-8")
    out = workdir / "background.mp4"
    _run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(listing), "-c", "copy", str(out)])
    return out
