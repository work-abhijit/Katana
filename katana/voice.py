"""Text-to-speech with per-word timings (edge-tts, free)."""
import asyncio
import json
from pathlib import Path


async def _speak(text: str, voice: str, mp3: Path) -> list[dict]:
    import edge_tts

    words: list[dict] = []
    comm = edge_tts.Communicate(text, voice, rate="+5%", boundary="WordBoundary")
    with open(mp3, "wb") as fh:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                fh.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = chunk["offset"] / 1e7
                words.append({"w": chunk["text"], "s": start,
                              "e": start + chunk["duration"] / 1e7})
    return words


def synthesize(text: str, voice: str, workdir: Path) -> tuple[Path, list[dict]]:
    mp3 = workdir / "voice.mp3"
    words = asyncio.run(_speak(text, voice, mp3))
    if not words:
        raise RuntimeError("TTS returned no word timings; refusing to render without captions")
    (workdir / "words.json").write_text(json.dumps(words), encoding="utf-8")
    return mp3, words
