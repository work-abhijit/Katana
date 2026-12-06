"""Assemble background + voice + procedural ambient SFX + captions into the final MP4."""
import math
import random
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

from . import captions, visuals, voice
from .settings import VOICES, Settings


def _duration(path: Path) -> float:
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "csv=p=0", str(path),
    ])
    return float(out.strip())


def _generate_ambient_sfx(duration: float, cut_interval: float, dest: Path) -> None:
    """Generate a subtle dark ambient synth bed + soft risers/impacts at scene cuts."""
    sr = 44100
    total = int(sr * duration)
    rng = random.Random(42)
    lp = 0.0
    cuts = [i * cut_interval for i in range(1, max(1, int(duration / cut_interval)))]

    frames = bytearray()
    for i in range(total):
        t = i / sr
        lp = lp * 0.985 + rng.uniform(-1.0, 1.0) * 0.015
        swell = 0.65 + 0.35 * math.sin(2 * math.pi * 0.14 * t)
        val = (
            lp * 0.9
            + math.sin(2 * math.pi * 55.0 * t) * 0.24 * swell
            + math.sin(2 * math.pi * 82.41 * t) * 0.14 * swell
        )

        for cut in cuts:
            if cut - 0.45 <= t < cut:
                p = (t - (cut - 0.45)) / 0.45
                val += rng.uniform(-1.0, 1.0) * (p * p) * 0.12
            elif cut <= t < cut + 0.55:
                dt = t - cut
                freq = 110.0 * math.exp(-dt * 7.0) + 40.0
                val += math.sin(2 * math.pi * freq * dt) * math.exp(-dt * 5.5) * 0.35

        if t > duration - 0.8:
            val *= max(0.0, (duration - t) / 0.8)

        sample = max(-32767, min(32767, int(val * 32767)))
        frames.extend(struct.pack("<hh", sample, sample))

    with wave.open(str(dest), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(bytes(frames))


def make_video(cfg: Settings, content: dict, area: str, dest: Path) -> Path:
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        mp3, words = voice.synthesize(content["script"], VOICES[area], work)
        length = min(_duration(mp3) + 0.5, cfg.max_seconds)
        background = visuals.build(cfg, content.get("scenes", []), length, work)
        ass = captions.build(cfg, words, content["title"], length, work)

        sfx_wav = work / "sfx.wav"
        _generate_ambient_sfx(length, visuals.SEGMENT, sfx_wav)

        subprocess.run(
            [
                "ffmpeg", "-y", "-stream_loop", "-1", "-i", background.name,
                "-i", mp3.name, "-i", sfx_wav.name,
                "-t", f"{length:.2f}",
                "-filter_complex",
                f"[0:v]eq=brightness=-0.03,ass={ass.name}[v];"
                f"[1:a]aresample=44100,volume=1.35[vo];"
                f"[2:a]volume=0.28[bg];"
                f"[vo][bg]amix=inputs=2:duration=first:dropout_transition=2,"
                f"loudnorm=I=-14:TP=-1.5:LRA=11[a]",
                "-map", "[v]", "-map", "[a]",
                "-c:v", "libx264", "-preset", "fast", "-crf", "20",
                "-c:a", "aac", "-b:a", "192k",
                "-pix_fmt", "yuv420p", "-r", str(cfg.fps), "-shortest",
                str(dest.resolve()),
            ],
            check=True, capture_output=True, cwd=work,
        )
    return dest
