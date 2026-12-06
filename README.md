# Katana

Katana writes, voices and renders short vertical videos with no one at the keyboard.

```
Groq (script + visual kit) -> edge TTS (voice + word timings) -> Three.js 2.5D scene -> FFmpeg -> MP4
```

**One workflow:** Actions -> *Katana (3D videos)* -> Run workflow. Choose how many videos (1-10),
and give a topic, or an area for Groq to pick topics from. Each video is split into parallel render
jobs. Download `bundle-1` (1.zip with every MP4 plus its .txt) from the run page. Details are in
[Scene3D](#scene3d-cinematic-25d-renders-threejs) below.

## Legacy 2D renderer (local only)

The Python package `katana/` is the earlier flat 2D renderer. It no longer has a workflow but still runs locally.
Its YouTube upload code (`katana/youtube.py`) is kept for wiring up posting later.

Requirements: Python 3.10+, FFmpeg on your PATH.

```bash
pip install -r requirements.txt
export GROQ_API_KEY=...        # optional; a built-in sample script is used without it
python -m katana run           # render only, writes output/katana_*.mp4
python -m katana run --area tech
python -m katana run --publish # also upload to YouTube
```

## Visuals

- With `PIXABAY_API_KEY` set, each scene is cut from a matching stock clip.
- Without it, Katana generates animated colour backgrounds with a slow zoom and a fresh palette every cut.

## Secrets

| Secret | Needed for |
|---|---|
| `GROQ_API_KEY` | AI-written scripts and visual kits (required by the workflow) |
| `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` | YouTube uploads (later) |

### YouTube setup notes

1. Create a Google Cloud project and enable the YouTube Data API v3.
2. Create an OAuth client (Desktop) and authorise it once with the `youtube.upload` scope to get a refresh token.
3. Set the OAuth consent screen to **In production**. In Testing mode, refresh tokens expire after 7 days and the unattended runs will stop.
4. The default API quota allows roughly six uploads per day.

## Limits

Keep to four to five posts a day. Label AI-generated content as the platforms require.

## Scene3D: cinematic 2.5D renders (Three.js)

`scene3d/` renders a physical 3D scene: three image layers on planes at different depths
(background z=-20, midground z=-5, foreground z=2) for real parallax, a sweeping spotlight with
shadows, bloom and film grain, and a spring-eased camera push-in. Captions are word-synced
to the voiceover and drawn after post-processing so they stay crisp.

Each scene is driven by a content file (`scene3d/content/<id>.json`: script, voice, title and
a `visual` spec). **Any topic works:** `scripts/plan.js` asks Groq to write the script, fact-check
it in a second pass, and act as art director, picking a kit from the catalogue in
`scenes/painters.js` that the procedural painters then draw:

| layer | options |
|---|---|
| background | tunnel, nebula, deep_ocean, circuit, horizon |
| midground | cells, bubbles, shards, rocks, hexgrid, particles |
| hero | bacterium, virus, planet, atom, crystal, dna |

plus a 5-colour palette. Anything outside the catalogue falls back safely.

**On GitHub:** Actions -> *Katana (3D videos)* -> Run workflow.
- **count**: 1-10 videos, each with a different Groq topic from the chosen **area**.
- **topic**: one video on exactly that topic (e.g. "why octopuses have three hearts").
- **content**: re-render an existing file such as `bacteria`, which skips Groq.

This needs the `GROQ_API_KEY` repository secret. Each video's frames are split across parallel jobs
and stitched at the end. Download:
- `bundle-1` - **1.zip** with every video of the run (kept for posting later)
- `scene3d-video-<id>` - one video: the MP4, a .txt with title, script and source, and its content JSON
- `scene3d-test-<id>` - test frames, a parallax pair and the generated assets

**Locally:**
```bash
cd scene3d && npm ci
GROQ_API_KEY=... node scripts/plan.js --topic "why octopuses have three hearts"   # -> content/<id>.json
node scripts/voice.js --content bacteria
SCENE_CHROME_CHANNEL=chrome node scripts/render.js --content bacteria --test   # check frames first
SCENE_CHROME_CHANNEL=chrome node scripts/render.js --content bacteria          # all frames
node scripts/render.js --content bacteria --encode                              # -> output/bacteria/bacteria.mp4
```
