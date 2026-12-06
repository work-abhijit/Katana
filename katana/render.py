"""Assemble background + voice + captions into the final MP4."""
import subprocess
import tempfile
from pathlib import Path

from . import captions, visuals, voice
from .settings import VOICES, Settings


def _duration(path: Path) -> float:
    out = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                   "-of", "csv=p=0", str(path)])
    return float(out.strip())


def make_video(cfg: Settings, content: dict, area: str, dest: Path) -> Path:
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        mp3, words = voice.synthesize(content["script"], VOICES[area], work)
        length = min(_duration(mp3) + 0.4, cfg.max_seconds)
        background = visuals.build(cfg, content.get("scenes", []), length, work)
        ass = captions.build(cfg, words, content["title"], length, work)
        # run ffmpeg from the work dir so the subtitle path needs no escaping
        subprocess.run(
            ["ffmpeg", "-y", "-stream_loop", "-1", "-i", background.name, "-i", mp3.name,
             "-t", f"{length:.2f}", "-vf", f"eq=brightness=-0.04,ass={ass.name}",
             "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "fast", "-crf", "22",
             "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "128k",
             "-pix_fmt", "yuv420p", "-r", str(cfg.fps), "-shortest", str(dest.resolve())],
            check=True, capture_output=True, cwd=work)
    return dest
