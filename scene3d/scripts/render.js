// Katana scene3d renderer: headless Chromium + Three.js, one deterministic frame at a time.
//
//   node scripts/render.js --content bacteria --test             test frames + parallax pair + asset PNGs
//   node scripts/render.js --content bacteria --chunk 2 --chunks 6   render only that slice of frames
//   node scripts/render.js --content bacteria                    render every frame
//   node scripts/render.js --content bacteria --encode           frames + voice -> output/<id>/<id>.mp4
//
// Env: SCENE_CHROME_CHANNEL=chrome uses an installed Chrome (local). Default is Playwright's Chromium.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const FPS = 30;
const ROOT = path.join(__dirname, '..');
const argv = process.argv;
const has = (n) => argv.includes(`--${n}`);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i > -1 ? argv[i + 1] : d; };

const ID = arg('content', 'bacteria');
const CONTENT = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `${ID}.json`), 'utf8'));
const OUT = path.join(ROOT, 'output', ID);
const FRAMES = path.join(OUT, 'frames');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };

function durationFromMetadata() {
  const meta = JSON.parse(fs.readFileSync(path.join(OUT, 'vo', 'metadata.json'), 'utf8'));
  const words = meta.Metadata.filter((m) => m.Type === 'WordBoundary');
  const last = words[words.length - 1].Data;
  return (last.Offset + last.Duration) / 1e7 + 0.9; // must match DURATION in the scene
}

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      const file = path.join(ROOT, url);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });
}

function ffmpeg(args) {
  const bin = require('ffmpeg-static');
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'ignore', 'inherit'] });
    p.on('close', (c) => (c === 0 ? resolve() : reject(new Error(`ffmpeg exited ${c}`))));
  });
}

async function openScene() {
  const { chromium } = require('playwright');
  const channel = process.env.SCENE_CHROME_CHANNEL || undefined;
  const browser = await chromium.launch({
    channel, headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => { errors.push(String(e)); console.error('PAGE ERROR:', e.message); });
  const { server, base } = await serve();
  await page.goto(`${base}/scenes/${CONTENT.scene}?id=${ID}`, { waitUntil: 'networkidle' });
  try {
    await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 90000 });
  } catch (e) {
    throw new Error(`Scene did not become ready. Page errors: ${errors.join(' | ') || 'none'}`);
  }
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  return { browser, page, server };
}

async function testFrames(page) {
  const dir = path.join(OUT, 'test');
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  const assets = await page.evaluate(() => window.__assets || {});
  for (const [k, v] of Object.entries(assets)) fs.writeFileSync(path.join(dir, 'assets', `${k}.png`), Buffer.from(v.split(',')[1], 'base64'));
  // Depth / clipping check over every frame first: a failing layout should never reach render.
  const report = await page.evaluate(() => window.__checkDepth ? window.__checkDepth() : null);
  if (report) {
    fs.writeFileSync(path.join(dir, 'depth-check.json'), JSON.stringify(report, null, 2));
    const pass = report.summary || (report.heroPassAt == null ? 'camera holds the hero on the frame edge (no pass)'
      : `hero passed at ${report.heroPassAt.toFixed(2)}s (${report.beforeEnd.toFixed(2)}s before the end), ` +
        `min clearance ${report.minClearance.toFixed(3)}`);
    console.log(`[test] depth check: ${report.frames} frames, ${report.failCount || 0} failures, ${pass}`);
    if (report.failCount) throw new Error(`Depth check failed (${report.failCount}):\n  ${report.fails.join('\n  ')}`);
  }

  const D = durationFromMetadata(); // shots scale with the video; the hero pass sits in the last ~2 s
  const at = (s) => Number(Math.max(0.6, s).toFixed(2));
  // A scene can name its own test shots (story scenes: one per beat); otherwise the engine set.
  const own = await page.evaluate(() => window.__testShots || null);
  const shots = own ? own.map((s) => [s.name, s.t, s.override]) : [
    ['t01_start', 0.6], ['t02_approach', at(D * 0.25)], ['t03_mid', at(D * 0.55)],
    ['t04_before_pass', at(D - 2.6)], ['t05_passing', at(D - 1.4)], ['t06_end', at(D - 0.25)],
    ['parallax_camX-1', 5.0, { x: -1.0, z: 8 }], ['parallax_camX+1', 5.0, { x: 1.0, z: 8 }],
  ];
  for (const [name, t, ov] of shots) {
    const t0 = Date.now();
    await page.evaluate(({ t, ov }) => window.renderAt(t, ov), { t, ov });
    await page.screenshot({ path: path.join(dir, `${name}.png`) });
    console.log(`[test] ${name}: ${((Date.now() - t0) / 1000).toFixed(1)}s/frame`);
  }
}

async function renderFrames(page, total) {
  const chunks = Number(arg('chunks', 1));
  const chunk = Number(arg('chunk', 0));
  const per = Math.ceil(total / chunks);
  const from = chunk * per;
  const to = Math.min(total, from + per);
  fs.mkdirSync(FRAMES, { recursive: true });
  console.log(`[render] frames ${from}..${to - 1} of ${total} (chunk ${chunk + 1}/${chunks})`);
  const start = Date.now();
  for (let i = from; i < to; i++) {
    await page.evaluate((idx) => window.renderFrame(idx), i);
    await page.screenshot({ path: path.join(FRAMES, `f_${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
    const done = i - from + 1;
    if (done % 30 === 0 || i === to - 1) {
      const el = (Date.now() - start) / 1000;
      console.log(`[render] ${done}/${to - from}  ${(el / done).toFixed(2)}s/frame, ~${((el / done) * (to - i - 1)).toFixed(0)}s left`);
    }
  }
}

async function encode(duration, total) {
  const missing = [];
  for (let i = 0; i < total; i++) if (!fs.existsSync(path.join(FRAMES, `f_${String(i).padStart(4, '0')}.jpg`))) missing.push(i);
  if (missing.length) throw new Error(`${missing.length} frames missing (first: ${missing[0]}); a render chunk failed`);
  const video = path.join(OUT, `${ID}.mp4`);
  const d = duration.toFixed(2);
  const drone = '0.5*sin(2*PI*55*t)+0.3*sin(2*PI*82.41*t)';
  await ffmpeg([
    '-y', '-framerate', String(FPS), '-i', path.join(FRAMES, 'f_%04d.jpg'),
    '-i', path.join(OUT, 'vo', 'audio.webm'),
    '-f', 'lavfi', '-i', `aevalsrc=${drone}|${drone}:s=44100:d=${d}`,
    '-filter_complex',
    '[1:a]aresample=44100,volume=1.3[vo];[2:a]volume=0.10,lowpass=f=220[bed];[vo][bed]amix=inputs=2:duration=longest:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[a]',
    '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '23',
    '-c:a', 'aac', '-b:a', '192k', '-t', d, '-movflags', '+faststart', video,
  ]);
  fs.writeFileSync(path.join(OUT, `${ID}.txt`),
    `TITLE: ${CONTENT.title}\n\nSCRIPT:\n${CONTENT.script.join(' ')}\n\nSOURCE: ${CONTENT.source || 'n/a'}\n`);
  console.log('[encode] done:', video);
}

async function main() {
  const duration = durationFromMetadata();
  const total = Math.ceil(duration * FPS);
  console.log(`[scene3d] ${ID}: ${duration.toFixed(2)}s = ${total} frames`);
  if (has('encode')) return encode(duration, total);

  const { browser, page, server } = await openScene();
  try {
    if (has('test')) await testFrames(page);
    else await renderFrames(page, total);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
