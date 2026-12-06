# Katana

Katana writes, voices and renders short vertical videos with no one at the keyboard.

```
Groq (script + visual kit) -> edge TTS (voice + word timings) -> Three.js 2.5D scene -> FFmpeg -> MP4
```

**One workflow:** Actions -> *Katana (3D videos)* -> Run workflow. Pick a **format**, choose how
many videos (1-10), and give a topic, or an area for Groq to pick topics from (`trending` uses
today's Google Trends). Each video is split into parallel render jobs. Download `bundle-1` (1.zip
with every MP4 plus its .txt) from the run page.

| format | what it makes |
|---|---|
| `story` (default) | 30-40 s. Kit, Katana's fox mascot, acts out an everyday "Why...?" question beat by beat. See [Story format](#story-format-kit-the-fox). |
| `fact` | 15-20 s cinematic science short. See [Scene3D](#scene3d-cinematic-25d-renders-threejs). |

## Story format: Kit the fox

`scenes/story.html` stages a short story with Kit, a curious cartoon fox with a teal scarf
(`scenes/character.js`, drawn in code, 7 expressions: neutral, happy, surprised, worried, angry,
thinking, smug, plus blinks). Groq writes 7-9 sentences in a fixed shape: a "Why...?" hook, Kit
meeting the situation, the obvious explanation, the twist, the real reason with an example, and a
callback payoff. A second pass fact-checks the lines.

Each sentence is one **beat**, and Groq stages each beat from fixed catalogues
(`scenes/story-sets.js`):

| per beat | options |
|---|---|
| setting | street, store, railway, kitchen, park, lab |
| expression | the 7 above |
| prop (pops up beside Kit) | ticket, coins, car, train, phone, lightbulb, clock, question, chart, globe, or none |
| shot | wide, medium, close (never the same twice in a row) |

Beats change on hard cuts timed to the voice's sentence boundaries. Inside a beat the camera eases
in slowly. Kit hops and squashes on each new expression, breathes and blinks, and casts a real
shadow on the floor. Each setting is three layers: back wall or sky at z=-20, props on the floor at
z=-6, and a floor plane. The `--test` check covers every frame: z order, the camera never moving
backwards within a beat, the camera keeping clear of Kit and above the floor, and Kit's head and
any prop staying in frame. Test frames are one per beat.

`content/kit-chips.json` is a hand-written example ("Why are chip bags half air?") that you can
re-render with **content** = `kit-chips`.

## Posting (YouTube)

`katana/youtube.py` uploads a finished MP4 as a Short. It isn't wired into the workflow yet.
It reads the YouTube secrets from the environment and takes the title and script from the `.txt`
next to the MP4. Uploads are **private** unless you pass `--privacy`.

```bash
pip install -r requirements.txt
python -m katana.youtube output/<id>/<id>.mp4 --tags science,space            # private
python -m katana.youtube output/<id>/<id>.mp4 --privacy public
```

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

The camera only pushes in, never backs up, with a slight 0.8-unit pan to the right. It slips past
the foreground hero in the last ~1.3 s, so the midground carries the final beat. Sparse
midgrounds (rocks, shards, particles) would leave an empty last frame, so there the camera stops
short and holds the hero on the frame edge. Every `--test` run first checks each frame for depth
problems (`test/depth-check.json`): layers out of z order, the camera clipping the hero or
reaching the midground, or the camera moving backwards. Any failure stops the render.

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
GROQ_API_KEY=... node scripts/plan.js --format story --area trending              # a Kit story
node scripts/voice.js --content bacteria
SCENE_CHROME_CHANNEL=chrome node scripts/render.js --content bacteria --test   # check frames first
SCENE_CHROME_CHANNEL=chrome node scripts/render.js --content bacteria          # all frames
node scripts/render.js --content bacteria --encode                              # -> output/bacteria/bacteria.mp4
```
