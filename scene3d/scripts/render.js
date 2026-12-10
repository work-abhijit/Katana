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

function buildDocumentaryBedWav(outWav, duration, cutTimes, content = {}) {
  const sr = 22050;
  const n = Math.ceil(duration * sr);
  const buf = new Float32Array(n);
  const beats = Array.isArray(content.beats) ? content.beats : [];

  // Dark Tactile Documentary Score (104 BPM = 0.5769s per quarter beat)
  // Act 1 & 2 (0 -> 70%): Pulsing dark cello/sub-bass + light ticking clockwork + subtle ethnic string plucks
  // Act 3 (70% -> 94%): Warm resonant string chord swell + building low tension riser
  // Ending (last ~0.9s): Deep resonant low percussion climax hit (zero fade-out tail)
  const act3Start = duration * 0.70;
  const endStart = Math.max(act3Start + 1.4, duration - 0.9);
  const beatLen = 60 / 104;

  const bassProg = [73.42, 65.41, 58.27, 55.0]; // D2 - C2 - Bb1 - A1 (moody documentary minor)
  const pluckNotes = [293.66, 329.63, 349.23, 440.0, 293.66, 261.63]; // Dm folk/tanpura plucks
  const triadAct3 = [146.83, 174.61, 220.0]; // Dm warm resonant chord

  let seed = 4242;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed / 4294967296) * 2 - 1; };

  let lpNoise = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const step = Math.floor(t / (beatLen / 2));
    const subT = t - step * (beatLen / 2);
    lpNoise = lpNoise * 0.78 + rand() * 0.22;
    let s = 0;

    if (t < act3Start) {
      const qStep = Math.floor(t / beatLen);
      const qT = t - qStep * beatLen;
      const bf = bassProg[Math.floor(qStep / 4) % bassProg.length];
      // Pulsing dark sub-cello drone + warm 2nd harmonic
      const pulseEnv = Math.exp(-3.4 * qT);
      s += (Math.sin(2 * Math.PI * bf * t) + 0.35 * Math.sin(2 * Math.PI * bf * 2 * t)) * (0.14 + 0.10 * pulseEnv);

      // Light cinematic ticking clockwork percussion on 8th-note grid
      s += Math.sin(2 * Math.PI * (step % 2 === 0 ? 1320 : 980) * subT) * Math.exp(-62 * subT) * (step % 2 === 0 ? 0.08 : 0.045);

      // Soft historical plucked string harmonics every bar (open midrange)
      if (step % 4 === 0) {
        const pf = pluckNotes[Math.floor(step / 4) % pluckNotes.length];
        s += (Math.sin(2 * Math.PI * pf * subT) + 0.25 * Math.sin(2 * Math.PI * pf * 1.5 * subT)) * Math.exp(-5.5 * subT) * 0.07;
      }
    } else if (t < endStart) {
      const dtPivot = t - act3Start;
      const dip = dtPivot < 0.2 ? 0.18 : Math.min(1, (dtPivot - 0.2) / 0.35);
      const swell = 0.55 + 0.45 * Math.min(1, dtPivot / Math.max(1, endStart - act3Start));
      // Warm resonant minor string swell + low pulsing bass
      for (const pf of triadAct3) {
        s += Math.sin(2 * Math.PI * pf * t) * 0.065 * swell * dip;
      }
      s += Math.sin(2 * Math.PI * 73.42 * t) * 0.20 * dip;
      // Steady forensic pulse tick
      const tickT = t % 0.5;
      s += Math.sin(2 * Math.PI * 1180 * tickT) * Math.exp(-58 * tickT) * 0.09 * dip;
    } else {
      // Final deep low percussion climax button right at the end
      const bt = t - endStart;
      if (bt < 0.72) {
        s += Math.sin(2 * Math.PI * (74 * Math.exp(-5.5 * bt) + 36) * bt) * Math.exp(-4.8 * bt) * 0.42;
        s += lpNoise * Math.exp(-12 * bt) * 0.14;
      }
    }
    buf[i] = s;
  }

  // Tactile Foley & Documentary SFX layer (NO UI bloops):
  // 1) Hook 0.0s deep sub-bass impact + crisp air/cloth whoosh
  const hookLen = Math.min(n, Math.floor(0.48 * sr));
  let hLp = 0;
  for (let i = 0; i < hookLen; i++) {
    const t = i / sr;
    hLp = hLp * 0.8 + rand() * 0.2;
    buf[i] += Math.sin(2 * Math.PI * (70 * Math.exp(-6.5 * t) + 32) * t) * Math.exp(-6.5 * t) * 0.46;
    if (t < 0.24) buf[i] += hLp * Math.sin(Math.PI * t / 0.24) * 0.22;
  }

  // 2) Act 3 riser breath before reveal
  const pivStart = Math.max(0, Math.floor((act3Start - 0.35) * sr));
  const pivEnd = Math.min(n, Math.floor((act3Start + 0.1) * sr));
  let pLp = 0;
  for (let i = pivStart; i < pivEnd; i++) {
    const u = (i - pivStart) / Math.max(1, pivEnd - pivStart);
    pLp = pLp * 0.72 + rand() * 0.28;
    buf[i] += pLp * Math.pow(u, 1.5) * 0.18;
  }

  // 3) Per-beat tactile SFX: low whip-pan air whoosh + parchment/grain rustle OR metallic bronze click/clank
  cutTimes.forEach((tc, idx) => {
    if (tc <= 0.25 || tc >= duration - 0.35) return;
    const beat = beats[idx] || {};
    const motif = String(beat.motif || '');
    const txt = String(beat.text || '');

    // Low-pass air whip-pan whoosh (-0.15s .. +0.06s)
    const w0 = Math.max(0, Math.floor((tc - 0.15) * sr));
    const w1 = Math.min(n, Math.floor((tc + 0.06) * sr));
    let wLp = 0;
    for (let i = w0; i < w1; i++) {
      const u = (i - w0) / Math.max(1, w1 - w0);
      wLp = wLp * 0.82 + rand() * 0.18;
      buf[i] += wLp * Math.sin(Math.PI * u) * 0.22;
    }

    // Tactile texture at cut: brass/metallic click-clank vs parchment/spice dry grain rustle
    const isMetal = /coin_note|gold_bars|balance_scale|shield_lock|crown_sword|brass_loupe|plug_pin|train_wire/.test(motif) || /\b(gold|coin|iron|metal|scale|lock|tax|rs|₹)\b/i.test(txt);
    const f0 = Math.max(0, Math.floor(tc * sr));
    const f1 = Math.min(n, Math.floor((tc + (isMetal ? 0.24 : 0.18)) * sr));
    for (let i = f0; i < f1; i++) {
      const dt = i / sr - tc;
      if (isMetal) {
        buf[i] += (Math.sin(2 * Math.PI * 1140 * dt) + 0.55 * Math.sin(2 * Math.PI * 2280 * dt)) * Math.exp(-22 * dt) * 0.14
          + Math.sin(2 * Math.PI * 165 * dt) * Math.exp(-18 * dt) * 0.12;
      } else {
        // Dry crisp parchment unroll / spice grain texture
        buf[i] += rand() * Math.exp(-20 * dt) * (0.12 + 0.06 * Math.sin(2 * Math.PI * 24 * dt));
      }
    }
  });

  const pcmBytes = n * 2;
  const wav = Buffer.alloc(44 + pcmBytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + pcmBytes, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sr, 24);
  wav.writeUInt32LE(sr * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(pcmBytes, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-0.98, Math.min(0.98, buf[i]));
    wav.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(outWav, wav);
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

  let bedInput = musicPath;
  if (!bedInput) {
    let cutTimes = [];
    const metaPath = path.join(outDir, 'vo', 'metadata.json');
    if (fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      cutTimes = meta.Metadata.filter((m) => m.Type === 'SentenceBoundary').map((m) => m.Data.Offset / 1e7);
    }
    bedInput = path.join(outDir, 'vo', 'bed_sfx.wav');
    buildDocumentaryBedWav(bedInput, duration, cutTimes, content);
  }

  const audioArgs = musicPath ? ['-stream_loop', '-1', '-i', bedInput] : ['-i', bedInput];
  const bedFilter = musicPath
    ? '[2:a]aresample=44100,volume=0.12,lowpass=f=5000[bedraw]'
    : '[2:a]aresample=44100,volume=0.62[bedraw]';

  // Broadcast vocal chain (80Hz HPF, 3:1 compression, 9kHz air boost) + sidechain ducking + -14 LUFS master
  await runFfmpeg([
    '-y', '-framerate', String(FPS), '-i', path.join(framesDir, 'f_%04d.jpg'),
    '-i', path.join(outDir, 'vo', 'audio.webm'),
    ...audioArgs,
    '-filter_complex',
    `[1:a]aresample=44100,highpass=f=80,acompressor=threshold=-18dB:ratio=3:attack=5:release=60,treble=g=2.5:f=9000,volume=1.50,asplit=2[vo][vosc];${bedFilter};[bedraw][vosc]sidechaincompress=threshold=0.022:ratio=5:attack=12:release=240[bedduck];[vo][bedduck]amix=inputs=2:duration=first:dropout_transition=1,loudnorm=I=-14:TP=-1.0:LRA=11[a]`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '24',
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

module.exports = { durationFromMetadata, openScene, testFrames, renderFrames, encodeVideo, verifyVideo, buildDocumentaryBedWav, FPS };
