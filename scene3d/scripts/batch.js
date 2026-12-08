// Katana Batch Production Orchestrator
// Implements the 4-phase workflow:
//   Phase 1 (scripts):  Generate N unique scripts -> /scripts/XX_slug.txt + tracker.csv
//   Phase 2 (pilot):    Render & QA videos 01 and 02 first; stop if either fails
//   Phase 3 (batch):    Render remaining videos in parallel batches (up to 10), max 2 retries
//   Phase 4 (metadata): Save /metadata/XX_slug.txt (YT title, IG caption, 5-8 hashtags)
//
// Example:
//   node scripts/batch.js --niche "Indian history" --lang hinglish --out-dir ../output/indian_history --count 50 --phase all
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { planContent, parseCsvRow, slug, loadDotEnv } = require('./plan');
const { verifyVideo } = require('./render');

loadDotEnv();

const ROOT = path.join(__dirname, '..');
const CSV_HEADER = ['ID', 'Title', 'Core_Premise', 'Status', 'Retries', 'File_Path'];

function arg(n, d) {
  const i = process.argv.indexOf(`--${n}`);
  return i > -1 ? process.argv[i + 1] : d;
}
function has(n) {
  return process.argv.includes(`--${n}`);
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function readTracker(csvPath) {
  if (!fs.existsSync(csvPath)) return [];
  const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter(Boolean);
  if (lines.length <= 1) return [];
  return lines.slice(1).map((ln) => {
    const [ID = '', Title = '', Core_Premise = '', Status = 'SCRIPTED', Retries = '0', File_Path = ''] = parseCsvRow(ln);
    return { ID, Title, Core_Premise, Status, Retries: Number(Retries) || 0, File_Path };
  });
}

function writeTracker(csvPath, rows) {
  const sorted = [...rows].sort((a, b) => a.ID.localeCompare(b.ID));
  const lines = [
    CSV_HEADER.join(','),
    ...sorted.map((r) => [
      csvEscape(r.ID),
      csvEscape(r.Title),
      csvEscape(r.Core_Premise),
      csvEscape(r.Status),
      csvEscape(r.Retries),
      csvEscape(r.File_Path),
    ].join(',')),
  ];
  fs.writeFileSync(csvPath, lines.join('\n') + '\n', 'utf8');
}

function formatScriptTxt(content) {
  const lines = [
    `ID: ${content.id}`,
    `TITLE: ${content.youtubeTitle || content.title}`,
    `NICHE: ${content.niche || ''}`,
    `LANGUAGE: ${content.lang || ''}`,
    `CORE_PREMISE: ${content.corePremise || ''}`,
    `HOOK: ${content.hook || (content.script && content.script[0]) || ''}`,
    `SOURCE: ${content.source || 'n/a'}`,
    '',
    'SCRIPT:',
    ...(content.beats
      ? content.beats.map((b, i) => `${i + 1}. [${b.setting} | ${b.expression} | ${b.prop || 'none'} | ${b.shot}] ${b.text}`)
      : (content.script || []).map((s, i) => `${i + 1}. ${s}`)),
  ];
  return lines.join('\n') + '\n';
}

function formatMetadataTxt(content) {
  const hashtags = (content.hashtags || []).slice(0, 8);
  const ytTitle = (content.youtubeTitle || content.title || '').slice(0, 95);
  const igCaption = content.instagramCaption || ytTitle;
  return [
    `YOUTUBE_SHORTS_TITLE:`,
    `${ytTitle}`,
    '',
    `INSTAGRAM_CAPTION:`,
    `${igCaption}`,
    '',
    `HASHTAGS (${hashtags.length}):`,
    hashtags.join(' '),
    '',
    `CORE_PREMISE:`,
    `${content.corePremise || ''}`,
    '',
    `SOURCE:`,
    `${content.source || 'n/a'}`,
  ].join('\n') + '\n';
}

function isDuplicatePremise(candidate, existingRows) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim();
  const cTitle = norm(candidate.title);
  const cPremise = norm(candidate.corePremise);
  const cWords = new Set(cPremise.split(/\s+/).filter((w) => w.length > 3));
  for (const r of existingRows) {
    if (norm(r.Title) === cTitle || norm(r.Core_Premise) === cPremise) return true;
    const rWords = new Set(norm(r.Core_Premise).split(/\s+/).filter((w) => w.length > 3));
    if (cWords.size >= 4 && rWords.size >= 4) {
      let overlap = 0;
      for (const w of cWords) if (rWords.has(w)) overlap++;
      if (overlap / Math.min(cWords.size, rWords.size) >= 0.75) return true;
    }
  }
  return false;
}

function runNodeScript(scriptPath, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [scriptPath, ...args], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', (d) => { const s = d.toString(); out += s; process.stdout.write(s); });
    p.stderr.on('data', (d) => { const s = d.toString(); err += s; process.stderr.write(s); });
    p.on('close', (code) => {
      if (code === 0) resolve({ out, err });
      else reject(new Error(`${path.basename(scriptPath)} exited ${code}: ${(err || out).slice(-300)}`));
    });
  });
}

function loadManifest(manifestPath) {
  if (!manifestPath) return null;
  const resolved = path.isAbsolute(manifestPath) ? manifestPath : path.resolve(ROOT, manifestPath);
  const raw = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  if (!Array.isArray(raw)) throw new Error(`Manifest must be a JSON array: ${resolved}`);
  return raw.map((item, idx) => {
    const num = String(item.id || idx + 1).padStart(2, '0');
    const fileStem = item.file_path ? path.basename(item.file_path, path.extname(item.file_path)) : `${num}_${slug(item.title || 'video')}`;
    return {
      num,
      videoId: fileStem,
      category: item.category || item.niche || '',
      title: item.title || fileStem,
      corePremise: item.core_premise || item.corePremise || item.title || '',
      status: item.status || 'PENDING',
      retries: Number(item.retries) || 0,
      filePath: item.file_path || `videos/${fileStem}.mp4`,
    };
  });
}

function seedTrackerFromManifest(manifest, csvPath, videosDir) {
  const existing = readTracker(csvPath);
  const byId = new Map(existing.map((r) => [r.ID, r]));
  for (const m of manifest) {
    if (!byId.has(m.videoId)) {
      byId.set(m.videoId, {
        ID: m.videoId,
        Title: m.title,
        Core_Premise: m.corePremise,
        Status: m.status || 'PENDING',
        Retries: m.retries || 0,
        File_Path: path.join(videosDir, `${m.videoId}.mp4`),
      });
    }
  }
  const rows = [...byId.values()];
  writeTracker(csvPath, rows);
  return rows;
}

async function phaseScripts(cfg) {
  const manifest = cfg.manifest ? loadManifest(cfg.manifest) : null;
  const total = manifest ? manifest.length : cfg.count;
  console.log(`\n=== PHASE 1: SCRIPTS (${total} videos, lang=${cfg.lang}${manifest ? `, manifest=${path.basename(cfg.manifest)}` : `, niche="${cfg.niche}"`}) ===`);

  let rows = manifest ? seedTrackerFromManifest(manifest, cfg.trackerPath, cfg.videosDir) : readTracker(cfg.trackerPath);

  if (manifest) {
    for (const item of manifest) {
      const row = rows.find((r) => r.ID === item.videoId);
      const contentJson = path.join(ROOT, 'content', `${item.videoId}.json`);
      if (row && ['SCRIPTED', 'DONE', 'NEEDS_REVIEW'].includes(row.Status) && fs.existsSync(contentJson)) {
        console.log(`[batch] ${item.videoId} already scripted (status=${row.Status}), skipping`);
        continue;
      }

      const content = await planContent({
        topic: `${item.title}. Core premise: ${item.corePremise}`,
        niche: item.category || cfg.niche,
        lang: cfg.lang,
        preset: 'indian-reel',
        format: 'story',
        provider: cfg.provider,
        avoidFile: cfg.trackerPath,
        forcedId: item.videoId,
        skipGithubOutput: true,
      });
      content.title = item.title;
      content.corePremise = item.corePremise;
      content.category = item.category;
      fs.writeFileSync(contentJson, JSON.stringify(content, null, 2));

      fs.writeFileSync(path.join(cfg.scriptsDir, `${item.videoId}.txt`), formatScriptTxt(content), 'utf8');
      if (row) {
        row.Title = content.youtubeTitle || item.title;
        row.Core_Premise = item.corePremise;
        row.Status = 'SCRIPTED';
        row.File_Path = path.join(cfg.videosDir, `${item.videoId}.mp4`);
      }
      writeTracker(cfg.trackerPath, rows);
    }
    return readTracker(cfg.trackerPath);
  }

  for (let idx = 1; idx <= cfg.count; idx++) {
    const num = String(idx).padStart(2, '0');
    const existing = rows.find((r) => r.ID === num || r.ID.startsWith(`${num}_`));
    if (existing && existing.Status !== 'PENDING') {
      console.log(`[batch] ${existing.ID} already in tracker.csv (status=${existing.Status}), skipping script generation`);
      continue;
    }

    let content = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const tempId = `${num}_pending_${Date.now()}`;
      const candidate = await planContent({
        niche: cfg.niche,
        lang: cfg.lang,
        preset: 'indian-reel',
        format: 'story',
        provider: cfg.provider,
        avoidFile: cfg.trackerPath,
        forcedId: tempId,
        skipGithubOutput: true,
      });
      const tempJson = path.join(ROOT, 'content', `${tempId}.json`);
      if (!isDuplicatePremise(candidate, rows) || attempt === 3) {
        const finalId = `${num}_${slug(candidate.topic || candidate.title)}`.slice(0, 48);
        candidate.id = finalId;
        const finalJson = path.join(ROOT, 'content', `${finalId}.json`);
        fs.writeFileSync(finalJson, JSON.stringify(candidate, null, 2));
        if (fs.existsSync(tempJson) && tempJson !== finalJson) fs.unlinkSync(tempJson);
        content = candidate;
        break;
      }
      if (fs.existsSync(tempJson)) fs.unlinkSync(tempJson);
      console.warn(`[batch] duplicate premise detected for ${num}, regenerating (attempt ${attempt}/3)...`);
    }

    const scriptFile = path.join(cfg.scriptsDir, `${content.id}.txt`);
    fs.writeFileSync(scriptFile, formatScriptTxt(content), 'utf8');
    rows.push({
      ID: content.id,
      Title: content.youtubeTitle || content.title,
      Core_Premise: content.corePremise || content.topic,
      Status: 'SCRIPTED',
      Retries: 0,
      File_Path: path.join(cfg.videosDir, `${content.id}.mp4`),
    });
    writeTracker(cfg.trackerPath, rows);
  }
  return readTracker(cfg.trackerPath);
}

async function processSingleVideo(row, cfg, trackerLock) {
  const id = row.ID;
  const contentPath = path.join(ROOT, 'content', `${id}.json`);
  const videoOut = path.join(cfg.videosDir, `${id}.mp4`);
  const metaOut = path.join(cfg.metadataDir, `${id}.txt`);

  if (!fs.existsSync(contentPath)) {
    throw new Error(`Missing content JSON: ${contentPath}`);
  }
  const content = JSON.parse(fs.readFileSync(contentPath, 'utf8'));

  let retries = row.Retries || 0;
  let lastErr = null;

  for (let attempt = 0; attempt <= cfg.maxRetries; attempt++) {
    try {
      await trackerLock(async (rows) => {
        const target = rows.find((r) => r.ID === id);
        if (target) { target.Status = 'RENDERING'; target.Retries = retries; }
      });

      console.log(`\n[batch] >>> Rendering ${id} (attempt ${attempt + 1}/${cfg.maxRetries + 1})`);
      await runNodeScript(path.join(__dirname, 'voice.js'), ['--content', id]);
      await runNodeScript(path.join(__dirname, 'render.js'), ['--content', id, '--test']);
      await runNodeScript(path.join(__dirname, 'render.js'), ['--content', id]);
      const encodeArgs = ['--content', id, '--encode', '--out-video', videoOut];
      if (cfg.music) encodeArgs.push('--music', cfg.music);
      await runNodeScript(path.join(__dirname, 'render.js'), encodeArgs);

      const qa = await verifyVideo(id, content, path.join(ROOT, 'output', id), videoOut, {
        minDur: cfg.minDur,
        maxDur: cfg.maxDur,
      });
      if (!qa.ok) throw new Error(`Quality gate failed: ${qa.errors.join(' | ')}`);

      fs.writeFileSync(metaOut, formatMetadataTxt(content), 'utf8');
      await trackerLock(async (rows) => {
        const target = rows.find((r) => r.ID === id);
        if (target) {
          target.Status = 'DONE';
          target.Retries = retries;
          target.File_Path = videoOut;
        }
      });
      console.log(`[batch] DONE ${id} (${qa.duration.toFixed(1)}s, ${qa.width}x${qa.height}, ${qa.meanVol.toFixed(1)}dB)`);
      return { id, status: 'DONE', qa };
    } catch (e) {
      lastErr = e;
      console.error(`[batch] FAILED ${id} (attempt ${attempt + 1}): ${e.message}`);
      if (attempt < cfg.maxRetries) retries++;
    }
  }

  await trackerLock(async (rows) => {
    const target = rows.find((r) => r.ID === id);
    if (target) {
      target.Status = 'NEEDS_REVIEW';
      target.Retries = retries;
      target.File_Path = fs.existsSync(videoOut) ? videoOut : '';
    }
  });
  return { id, status: 'NEEDS_REVIEW', error: lastErr?.message };
}

function createTrackerLock(csvPath) {
  let chain = Promise.resolve();
  return (mutator) => {
    chain = chain.then(async () => {
      const rows = readTracker(csvPath);
      await mutator(rows);
      writeTracker(csvPath, rows);
    });
    return chain;
  };
}

async function runPool(items, concurrency, worker) {
  const results = [];
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(workers);
  return results;
}

function printSummary(csvPath) {
  const rows = readTracker(csvPath);
  const counts = rows.reduce((acc, r) => { acc[r.Status] = (acc[r.Status] || 0) + 1; return acc; }, {});
  console.log('\n=== FINAL BATCH STATUS SUMMARY ===');
  console.log(`Total tracked : ${rows.length}`);
  for (const [k, v] of Object.entries(counts)) console.log(`  ${k.padEnd(14)}: ${v}`);
  const needsReview = rows.filter((r) => r.Status === 'NEEDS_REVIEW');
  if (needsReview.length) {
    console.log('\nFlagged NEEDS_REVIEW:');
    needsReview.forEach((r) => console.log(`  - ${r.ID} (retries=${r.Retries}): ${r.Title}`));
  }
  console.log(`Tracker CSV   : ${csvPath}`);
}

async function main() {
  const outDir = path.resolve(ROOT, arg('out-dir', path.join('..', 'output', 'batch')));
  const cfg = {
    niche: arg('niche', 'Indian history'),
    lang: arg('lang', 'hinglish'),
    manifest: arg('manifest', ''),
    count: Math.max(1, Number(arg('count', '50'))),
    phase: arg('phase', 'all'),
    provider: arg('provider', 'auto'),
    concurrency: Math.min(10, Math.max(1, Number(arg('concurrency', '10')))),
    maxRetries: Math.max(0, Number(arg('max-retries', '2'))),
    minDur: Number(arg('min-dur', '35')),
    maxDur: Number(arg('max-dur', '55')),
    music: arg('music', ''),
    outDir,
    scriptsDir: path.join(outDir, 'scripts'),
    videosDir: path.join(outDir, 'videos'),
    metadataDir: path.join(outDir, 'metadata'),
    trackerPath: path.join(outDir, 'tracker.csv'),
  };

  fs.mkdirSync(cfg.scriptsDir, { recursive: true });
  fs.mkdirSync(cfg.videosDir, { recursive: true });
  fs.mkdirSync(cfg.metadataDir, { recursive: true });
  const trackerLock = createTrackerLock(cfg.trackerPath);

  if (cfg.phase === 'init') {
    if (!cfg.manifest) throw new Error('--phase init requires --manifest <path>');
    seedTrackerFromManifest(loadManifest(cfg.manifest), cfg.trackerPath, cfg.videosDir);
    printSummary(cfg.trackerPath);
    return;
  }

  if (cfg.phase === 'scripts' || cfg.phase === 'all') {
    await phaseScripts(cfg);
    if (cfg.phase === 'scripts') {
      printSummary(cfg.trackerPath);
      return;
    }
  }

  if (cfg.phase === 'pilot' || cfg.phase === 'all') {
    console.log('\n=== PHASE 2: PILOT RUN (Videos 01 & 02) ===');
    const rows = readTracker(cfg.trackerPath);
    const pilotRows = rows.filter((r) => /^0[12]_/.test(r.ID) && r.Status !== 'DONE');
    if (pilotRows.length) {
      const pilotResults = await runPool(pilotRows, 2, (r) => processSingleVideo(r, cfg, trackerLock));
      const failed = pilotResults.filter((r) => r.status !== 'DONE');
      if (failed.length) {
        printSummary(cfg.trackerPath);
        throw new Error(`Pilot run failed for: ${failed.map((f) => f.id).join(', ')}. Fix issues before batch production.`);
      }
    } else {
      console.log('[batch] Pilot videos 01 & 02 already DONE.');
    }
    if (cfg.phase === 'pilot') {
      printSummary(cfg.trackerPath);
      return;
    }
  }

  if (cfg.phase === 'batch' || cfg.phase === 'all') {
    console.log(`\n=== PHASE 3 & 4: BATCH PRODUCTION + METADATA (concurrency=${cfg.concurrency}) ===`);
    const rows = readTracker(cfg.trackerPath);
    const remaining = rows.filter((r) => r.Status !== 'DONE' && (has('include-review') || r.Status !== 'NEEDS_REVIEW'));
    await runPool(remaining, cfg.concurrency, (r) => processSingleVideo(r, cfg, trackerLock));
    printSummary(cfg.trackerPath);
  }
}

if (require.main === module) {
  main().catch((e) => { console.error('\n[batch] ERROR:', e.message); process.exit(1); });
}

module.exports = { readTracker, writeTracker, formatScriptTxt, formatMetadataTxt, isDuplicatePremise, loadManifest, seedTrackerFromManifest, CSV_HEADER };
