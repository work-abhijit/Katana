"""Write the short's script, title, description and tags with Groq."""
import json
import random
import re

import requests

from .settings import TOPIC_AREAS, Settings

PROMPT = """You write scripts for 35-45 second vertical videos that sound like a sharp, \
curious friend talking, never like a news anchor or an AI.

Area: {area}. Angle: {angle}.
Rules:
- 95-120 words. Contractions. Mix 3-word punches with longer lines.
- First sentence is the hook: 12 words max, a specific surprising number or a claim \
most people would dispute. Never start with "Did you know".
- Every claim is concrete: real numbers, names, places, dates. Explain WHY.
- No filler, no "mind-blowing", no calls to action, no emojis.
- Do not reuse these recent topics: {recent}

Reply with JSON only:
{{"script": "...", "title": "under 70 chars", "description": "1-2 sentences",
  "tags": ["8 to 12 short lowercase tags, no #"],
  "scenes": ["5 to 7 short visual search phrases in script order"]}}"""

FALLBACK = {
    "script": ("Your skeleton replaces itself roughly every ten years. Cells called "
               "osteoclasts dissolve old bone while osteoblasts lay down new bone in "
               "its place. It's why a broken arm can heal at all. The skeleton you "
               "have today isn't the one you had a decade ago, and your body never "
               "asked permission."),
    "title": "Your skeleton replaces itself every 10 years",
    "description": "Bone is living tissue that is constantly rebuilt.",
    "tags": ["science", "body", "facts", "shorts"],
    "scenes": ["x-ray skeleton", "bone cells microscope", "healing arm cast"],
}


def _extract_json(text: str) -> dict:
    text = re.sub(r"^```(?:json)?|```$", "", text.strip(), flags=re.MULTILINE).strip()
    return json.loads(text, strict=False)


def write(cfg: Settings, area: str, recent: list[str], angle: str | None = None) -> dict:
    if not cfg.groq_key:
        print("[script] no GROQ_API_KEY, using built-in sample")
        return dict(FALLBACK)
    prompt = PROMPT.format(area=area, angle=angle or random.choice(TOPIC_AREAS[area]),
                           recent=", ".join(recent[-20:]) or "none")
    for attempt in (1, 2, 3):
        try:
            r = requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {cfg.groq_key}"},
                json={"model": cfg.groq_model, "temperature": 0.9,
                      "messages": [{"role": "user", "content": prompt}]},
                timeout=60,
            )
            r.raise_for_status()
            data = _extract_json(r.json()["choices"][0]["message"]["content"])
            if all(k in data for k in ("script", "title", "description", "tags")):
                data.setdefault("scenes", [])
                return data
        except Exception as exc:  # noqa: BLE001 - retry on any failure
            print(f"[script] attempt {attempt} failed: {exc}")
    print("[script] falling back to built-in sample")
    return dict(FALLBACK)
