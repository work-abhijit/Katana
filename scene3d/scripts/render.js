// Katana scene3d renderer: headless Chromium + Three.js, one deterministic frame at a time.
//
//   node scripts/render.js --content bacteria --test             test frames + parallax pair + asset PNGs
//   node scripts/render.js --content bacteria --chunk 2 --chunks 6   render only that slice of frames
//   node scripts/render.js --content bacteria                    render every frame
//   node scripts/render.js --content bacteria --encode           frames + voice -> output/<id>/<id>.mp4
//   node scripts/render.js --content bacteria --verify           run quality gate on output/<id>/<id>.mp4
//
// Env: SCENE_CHROME_CHANNEL=chrome uses an installed Chrome (local). Default is Playwright's Chromium.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { BANNED_OPENERS } = require('./plan');

const FPS = 30;
const ROOT = path.join(__dirname, '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };

function cliArg(argv, n, d) {
  const i = argv.indexOf(`--${n}`);
  return i > -1 ? argv[i + 1] : d;
}

function durationFromMetadata(outDir) {
  const meta = JSON.parse(fs.readFileSync(path.join(outDir, 'vo', 'metadata.json'), 'utf8'));
  const words = meta.Metadata.filter((m) => m.Type === 'WordBoundary');
  const last = words[words.length - 1].Data;
  return (last.Offset + last.Duration) / 1e7 + 0.9; // must match DURATION in the scene
}

function serve(rootDir = ROOT) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent((req.url || '/').split('?')[0]);
      const file = path.join(rootDir, url);
      if (!file.startsWith(rootDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });
}

function runFfmpeg(args, capture = false) {
  const bin = require('ffmpeg-static');
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: capture ? ['ignore', 'pipe', 'pipe'] : ['ignore', 'ignore', 'inherit'] });
    let stdout = '', stderr = '';
    if (capture) {
      p.stdout.on('data', (d) => { stdout += d.toString(); });
      p.stderr.on('data', (d) => { stderr += d.toString(); });
    }
    p.on('close', (c) => (c === 0 ? resolve({ code: c, stdout, stderr }) : reject(Object.assign(new Error(`ffmpeg exited ${c}`), { code: c, stdout, stderr }))));
  });
}

async function openScene(id, content, rootDir = ROOT) {
  const { chromium } = require('playwright');
  const channel = process.env.SCENE_CHROME_CHANNEL || undefined;
  const useD3d11 = process.env.SCENE_GL ? process.env.SCENE_GL === 'd3d11' : process.platform === 'win32';
  const glArgs = useD3d11
    ? ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist']
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({
    channel,
    headless: true,
    args: glArgs,
  });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => { errors.push(String(e)); console.error('PAGE ERROR:', e.message); });
  const { server, base } = await serve(rootDir);
  await page.goto(`${base}/scenes/${content.scene}?id=${id}`, { waitUntil: 'networkidle' });
  try {
    await page.waitForFunction(() => window.__ready === true || window.__error, null, { timeout: 90000 });
  } catch (e) {
    throw new Error(`Scene did not become ready. Page errors: ${errors.join(' | ') || 'none'}`);
  }
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  return { browser, page, server };
}

async function testFrames(page, outDir) {
  const dir = path.join(outDir, 'test');
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
  const assets = await page.evaluate(() => window.__assets || {});
  for (const [k, v] of Object.entries(assets)) fs.writeFileSync(path.join(dir, 'assets', `${k}.png`), Buffer.from(v.split(',')[1], 'base64'));
  // Depth / framing / safe-zone check over every frame first: a failing layout should never reach render.
  const report = await page.evaluate(() => window.__checkDepth ? window.__checkDepth() : null);
  if (report) {
    fs.writeFileSync(path.join(dir, 'depth-check.json'), JSON.stringify(report, null, 2));
    const pass = report.summary || (report.heroPassAt == null ? 'camera holds the hero on the frame edge (no pass)'
      : `hero passed at ${report.heroPassAt.toFixed(2)}s (${report.beforeEnd.toFixed(2)}s before the end), ` +
        `min clearance ${report.minClearance.toFixed(3)}`);
    console.log(`[test] depth check: ${report.frames} frames, ${report.failCount || 0} failures, ${pass}`);
    if (report.failCount) throw new Error(`Depth check failed (${report.failCount}):\n  ${report.fails.join('\n  ')}`);
  }

  const D = durationFromMetadata(outDir);
  const at = (s) => Number(Math.max(0.6, s).toFixed(2));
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
  return report;
}

async function renderFrames(page, framesDir, total, chunk = 0, chunks = 1) {
  const per = Math.ceil(total / chunks);
  const from = chunk * per;
  const to = Math.min(total, from + per);
  fs.mkdirSync(framesDir, { recursive: true });
  console.log(`[render] frames ${from}..${to - 1} of ${total} (chunk ${chunk + 1}/${chunks})`);
  const start = Date.now();
  for (let i = from; i < to; i++) {
    const dataUrl = await page.evaluate((idx) => {
      window.renderFrame(idx);
      const c = document.querySelector('canvas');
      return c ? c.toDataURL('image/jpeg', 0.92) : null;
    }, i);
    const outFile = path.join(framesDir, `f_${String(i).padStart(4, '0')}.jpg`);
    if (dataUrl) {
      fs.writeFileSync(outFile, Buffer.from(dataUrl.split(',')[1], 'base64'));
    } else {
      await page.screenshot({ path: outFile, type: 'jpeg', quality: 92 });
    }
    const done = i - from + 1;
    if (done % 60 === 0 || i === to - 1) {
      const el = (Date.now() - start) / 1000;
      console.log(`[render] ${done}/${to - from}  ${(el / done).toFixed(2)}s/frame, ~${((el / done) * (to - i - 1)).toFixed(0)}s left`);
    }
  }
}

async function encodeVideo(id, content, outDir, duration, total, opts = {}) {
  const framesDir = path.join(outDir, 'frames');
  const missing = [];
  for (let i = 0; i < total; i++) if (!fs.existsSync(path.join(framesDir, `f_${String(i).padStart(4, '0')}.jpg`))) missing.push(i);
  if (missing.length) throw new Error(`${missing.length} frames missing (first: ${missing[0]}); a render chunk failed`);

  const video = opts.outVideo || path.join(outDir, `${id}.mp4`);
  fs.mkdirSync(path.dirname(video), { recursive: true });
  const d = duration.toFixed(2);
  const musicPath = opts.music && fs.existsSync(opts.music) ? opts.music : null;

  // Procedural copyright-free warm ambient pad (Am7 harmonic chord with gentle pulse) when no external track is provided.
  const padExpr = '0.32*sin(2*PI*110*t)+0.22*sin(2*PI*164.81*t)+0.18*sin(2*PI*220*t)+0.12*sin(2*PI*261.63*t)';
  const audioArgs = musicPath
    ? ['-stream_loop', '-1', '-i', musicPath]
    : ['-f', 'lavfi', '-i', `aevalsrc=${padExpr}|${padExpr}:s=44100:d=${d}`];
  const bedFilter = musicPath
    ? '[2:a]aresample=44100,volume=0.11,lowpass=f=4500[bed]'
    : '[2:a]volume=0.07,lowpass=f=320[bed]';

  await runFfmpeg([
    '-y', '-framerate', String(FPS), '-i', path.join(framesDir, 'f_%04d.jpg'),
    '-i', path.join(outDir, 'vo', 'audio.webm'),
    ...audioArgs,
    '-filter_complex',
    `[1:a]aresample=44100,volume=1.35[vo];${bedFilter};[vo][bed]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[a]`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '23',
    '-c:a', 'aac', '-b:a', '192k', '-t', d, '-movflags', '+faststart', video,
  ]);
  fs.writeFileSync(path.join(outDir, `${id}.txt`),
    `TITLE: ${content.youtubeTitle || content.title}\n\nSCRIPT:\n${content.script.join(' ')}\n\nSOURCE: ${content.source || 'n/a'}\n`);
  console.log('[encode] done:', video);
  return video;
}

// Quality Gate check using ffmpeg-static (works identically on Windows and Linux without external ffprobe).
async function verifyVideo(id, content, outDir, videoPath, opts = {}) {
  const minDur = opts.minDur ?? (content.preset === 'indian-reel' ? 35 : 8);
  const maxDur = opts.maxDur ?? (content.preset === 'indian-reel' ? 55 : 65);
  const errors = [];

  if (!fs.existsSync(videoPath) || fs.statSync(videoPath).size < 10_000) {
    errors.push(`Video file missing or empty: ${videoPath}`);
    return { ok: false, errors };
  }

  // 1) Decode integrity + stream inspection via ffmpeg -v info -i <video> -af volumedetect -f null -
  let stderr = '';
  try {
    const res = await runFfmpeg(['-v', 'info', '-i', videoPath, '-af', 'volumedetect', '-f', 'null', '-'], true);
    stderr = res.stderr || '';
  } catch (e) {
    errors.push(`Video failed decode check: ${e.message} ${(e.stderr || '').slice(-200)}`);
    return { ok: false, errors };
  }

  const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const duration = durMatch ? Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3]) : 0;
  const resMatch = stderr.match(/Video:.*?,\s*(\d{3,4})x(\d{3,4})/);
  const width = resMatch ? Number(resMatch[1]) : 0;
  const height = resMatch ? Number(resMatch[2]) : 0;
  const hasAudio = /Audio:\s*/.test(stderr);
  const volMatch = stderr.match(/mean_volume:\s*(-?\d+(?:\.\d+)?)\s*dB/);
  const meanVol = volMatch ? Number(volMatch[1]) : -99;

  if (width !== 1080 || height !== 1920) errors.push(`Expected 1080x1920, got ${width}x${height}`);
  if (duration < minDur || duration > maxDur) errors.push(`Duration ${duration.toFixed(2)}s outside [${minDur}, ${maxDur}]s`);
  if (!hasAudio) errors.push('No audio stream found');
  if (meanVol < -45) errors.push(`Audio too quiet or silent (mean_volume=${meanVol} dB)`);

  // 2) Depth & safe-zone check
  const depthFile = path.join(outDir, 'test', 'depth-check.json');
  if (fs.existsSync(depthFile)) {
    const depth = JSON.parse(fs.readFileSync(depthFile, 'utf8'));
    if (depth.failCount > 0) errors.push(`Depth/safe-zone check had ${depth.failCount} failures: ${(depth.fails || []).slice(0, 3).join('; ')}`);
  }

  // 3) Hook & WordBoundary sync check
  const metaFile = path.join(outDir, 'vo', 'metadata.json');
  if (fs.existsSync(metaFile)) {
    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    const words = meta.Metadata.filter((m) => m.Type === 'WordBoundary');
    const sents = meta.Metadata.filter((m) => m.Type === 'SentenceBoundary');
    if (!words.length) errors.push('No WordBoundary timings in metadata.json');
    else {
      const firstWordT = words[0].Data.Offset / 1e7;
      if (firstWordT > 1.0) errors.push(`Hook starts late at ${firstWordT.toFixed(2)}s`);
    }
    if (sents.length >= 2) {
      const hookDur = (sents[1].Data.Offset - sents[0].Data.Offset) / 1e7;
      if (hookDur > 5.0) errors.push(`Hook sentence too long (${hookDur.toFixed(2)}s > 5.0s)`);
    }
  }
  const firstLine = (content.script && content.script[0]) || '';
  if (content.preset === 'indian-reel' && BANNED_OPENERS.some((rx) => rx.test(firstLine))) {
    errors.push(`Hook uses discouraged generic opener: "${firstLine}"`);
  }

  return {
    ok: errors.length === 0,
    width,
    height,
    duration,
    meanVol,
    errors,
  };
}

async function main() {
  const argv = process.argv;
  const has = (n) => argv.includes(`--${n}`);
  const id = cliArg(argv, 'content', 'bacteria');
  const content = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `${id}.json`), 'utf8'));
  const outDir = path.join(ROOT, 'output', id);
  const framesDir = path.join(outDir, 'frames');
  const duration = durationFromMetadata(outDir);
  const total = Math.ceil(duration * FPS);
  console.log(`[scene3d] ${id}: ${duration.toFixed(2)}s = ${total} frames`);

  if (has('verify')) {
    const videoPath = cliArg(argv, 'video', path.join(outDir, `${id}.mp4`));
    const minDur = argv.includes('--min-dur') ? Number(cliArg(argv, 'min-dur', '35')) : undefined;
    const maxDur = argv.includes('--max-dur') ? Number(cliArg(argv, 'max-dur', '55')) : undefined;
    const qa = await verifyVideo(id, content, outDir, videoPath, { minDur, maxDur });
    console.log('[verify]', JSON.stringify(qa));
    if (!qa.ok) process.exit(1);
    return;
  }

  if (has('encode')) {
    await encodeVideo(id, content, outDir, duration, total, {
      outVideo: cliArg(argv, 'out-video', ''),
      music: cliArg(argv, 'music', ''),
    });
    return;
  }

  const { browser, page, server } = await openScene(id, content, ROOT);
  try {
    if (has('test')) await testFrames(page, outDir);
    else await renderFrames(page, framesDir, total, Number(cliArg(argv, 'chunk', 0)), Number(cliArg(argv, 'chunks', 1)));
  } finally {
    await browser.close();
    server.close();
  }
}

if (require.main === module) {
  main().catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { durationFromMetadata, openScene, testFrames, renderFrames, encodeVideo, verifyVideo, FPS };
