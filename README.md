# Katana

Katana writes, voices, renders and posts short vertical videos on a schedule, with no one at the keyboard.

```
Groq (script) -> edge-tts (voice + word timings) -> visuals -> FFmpeg (captions, mix) -> YouTube Shorts
```

State is kept in `state.json` so topics don't repeat. A GitHub Actions workflow runs it four times a day.

## Run it locally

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

## Automating it on GitHub

Add these repository secrets (Settings -> Secrets and variables -> Actions):

| Secret | Needed for |
|---|---|
| `GROQ_API_KEY` | AI-written scripts |
| `PIXABAY_API_KEY` | stock footage (optional) |
| `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` | YouTube uploads |

Scheduled runs publish. To test, open Actions -> Katana -> Run workflow and leave "publish" off: the video is attached to the run as a downloadable artifact and nothing is posted.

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

Each scene is driven by a content file (`scene3d/content/<id>.json`: script, voice, title).

**On GitHub:** Actions -> *Scene3D (2.5D render)* -> Run workflow (content `bacteria`, chunks `6`).
Frames are split across parallel jobs and stitched at the end. Download:
- `scene3d-test-frames` - test frames, a parallax pair and the generated assets
- `scene3d-video` - the final MP4 plus a .txt with title, script and source

**Locally:**
```bash
cd scene3d && npm ci
node scripts/voice.js --content bacteria
SCENE_CHROME_CHANNEL=chrome node scripts/render.js --content bacteria --test   # check frames first
SCENE_CHROME_CHANNEL=chrome node scripts/render.js --content bacteria          # all frames
node scripts/render.js --content bacteria --encode                              # -> output/bacteria/bacteria.mp4
```
