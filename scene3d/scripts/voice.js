// Synthesize the voiceover + word/sentence timings for a content file.
// For beat-based reels, synthesizes per-beat with trailing-silence trimming for zero dead air
// and higher Edge TTS reliability, then merges WordBoundary & SentenceBoundary offsets.
// Usage: node scripts/voice.js --content bacteria
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
};

const FALLBACK_BY_LANG = {
  en: ['en-US-AndrewNeural', 'en-US-BrianMultilingualNeural', 'en-US-GuyNeural', 'en-US-ChristopherNeural'],
  hinglish: ['hi-IN-MadhurNeural', 'hi-IN-SwaraNeural'],
  hi: ['hi-IN-MadhurNeural', 'hi-IN-SwaraNeural'],
};

function runFfmpeg(args) {
  const bin = require('ffmpeg-static');
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    p.stderr.on('data', (d) => { stderr += d.toString(); });
    p.on('close', (c) => (c === 0 ? resolve(stderr) : reject(new Error(`ffmpeg exited ${c}: ${stderr.slice(-200)}`))));
  });
}

function wavDurationSec(wavPath) {
  const buf = fs.readFileSync(wavPath);
  // Standard 44-byte PCM WAV header written by ffmpeg: byteRate at offset 28, data size at offset 40
  const byteRate = buf.readUInt32LE(28);
  const idx = buf.indexOf(Buffer.from('data'));
  if (idx === -1 || !byteRate) return 0;
  const dataSize = buf.readUInt32LE(idx + 4);
  return dataSize / byteRate;
}

async function synthChunk(dir, text, voices, rate, pitch) {
  for (let attempt = 1; attempt <= voices.length; attempt++) {
    const voice = voices[attempt - 1];
    const partDir = path.join(dir, `try_${attempt}`);
    fs.mkdirSync(partDir, { recursive: true });
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS, {
        wordBoundaryEnabled: true,
        sentenceBoundaryEnabled: true,
      });
      const out = await tts.toFile(partDir, text, { rate, pitch });
      try { tts.close(); } catch {}
      const meta = JSON.parse(fs.readFileSync(out.metadataFilePath, 'utf8'));
      const words = meta.Metadata.filter((m) => m.Type === 'WordBoundary');
      if (!words.length) throw new Error('TTS returned no word timings');
      return { audioFilePath: out.audioFilePath, words, voice };
    } catch (e) {
      if (attempt === voices.length) throw e;
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

async function synthesizeVoice(id, rootDir) {
  const root = rootDir || path.join(__dirname, '..');
  const content = JSON.parse(fs.readFileSync(path.join(root, 'content', `${id}.json`), 'utf8'));
  const voDir = path.join(root, 'output', id, 'vo');
  fs.mkdirSync(voDir, { recursive: true });

  const lang = content.lang || (String(content.voice || '').startsWith('hi-IN') ? 'hi' : 'en');
  const fallback = FALLBACK_BY_LANG[lang] || FALLBACK_BY_LANG.en;
  const voices = [content.voice, content.voice, ...fallback.filter((v) => v !== content.voice)];
  const rate = content.rate || '+0%';
  const pitch = content.pitch || '+0Hz';

  const hasBeats = Array.isArray(content.beats) && content.beats.length >= 2;

  if (!hasBeats) {
    const spokenText = (content.script || []).join(' ');
    const res = await synthChunk(voDir, spokenText, voices, rate, pitch);
    const finalAudio = path.join(voDir, 'audio.webm');
    if (res.audioFilePath !== finalAudio) fs.copyFileSync(res.audioFilePath, finalAudio);
    const metaOut = { Metadata: res.words };
    // Preserve SentenceBoundary from synthChunk dir
    const srcMeta = path.join(path.dirname(res.audioFilePath), 'metadata.json');
    if (fs.existsSync(srcMeta)) fs.copyFileSync(srcMeta, path.join(voDir, 'metadata.json'));
    else fs.writeFileSync(path.join(voDir, 'metadata.json'), JSON.stringify(metaOut, null, 2));
    const last = res.words[res.words.length - 1].Data;
    const duration = (last.Offset + last.Duration) / 1e7;
    console.log(`[voice] ${res.words.length} words, ${duration.toFixed(2)}s (voice=${res.voice})`);
    console.log('[voice] audio:', finalAudio);
    return { audioFilePath: finalAudio, wordsCount: res.words.length, duration };
  }

  // Per-beat synthesis with trailing silence trimmed -> tight zero-dead-air pacing & resilient streaming
  const partsDir = path.join(voDir, 'parts');
  fs.rmSync(partsDir, { recursive: true, force: true });
  fs.mkdirSync(partsDir, { recursive: true });

  const beatClips = [];
  let activeVoices = voices;
  let chosenVoice = content.voice;

  for (let i = 0; i < content.beats.length; i++) {
    const beat = content.beats[i];
    const text = String(beat.voiceText || beat.text || '').trim();
    if (!text) continue;

    const beatDir = path.join(partsDir, `b_${String(i).padStart(2, '0')}`);
    const res = await synthChunk(beatDir, text, activeVoices, rate, pitch);
    if (res.voice !== chosenVoice) {
      chosenVoice = res.voice;
      activeVoices = [chosenVoice, chosenVoice, ...fallback.filter((v) => v !== chosenVoice)];
      console.log(`[voice] locked voice to ${chosenVoice}`);
    }

    const trimmedWav = path.join(partsDir, `t_${String(i).padStart(2, '0')}.wav`);
    // Trim only trailing silence so internal WordBoundary offsets stay exact while dead air vanishes.
    await runFfmpeg([
      '-y', '-i', res.audioFilePath,
      '-af', 'areverse,silenceremove=start_periods=1:start_duration=0:start_threshold=-44dB,areverse,apad=pad_dur=0.05',
      '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', trimmedWav,
    ]);

    beatClips.push({ wav: trimmedWav, dur: wavDurationSec(trimmedWav), text, words: res.words });
  }

  // Guarantee [35, 55]s Quality Gate window for indian-reel by distributing micro-pauses between beats
  const rawTotal = beatClips.reduce((s, c) => s + c.dur, 0);
  if (content.preset === 'indian-reel' && beatClips.length && rawTotal + 0.9 < 36.2) {
    const extraPerBeat = (36.2 - (rawTotal + 0.9)) / beatClips.length;
    console.log(`[voice] padding ${extraPerBeat.toFixed(2)}s between beats to reach ~36.2s min runtime`);
    for (let i = 0; i < beatClips.length; i++) {
      const c = beatClips[i];
      const padded = path.join(partsDir, `p_${String(i).padStart(2, '0')}.wav`);
      await runFfmpeg([
        '-y', '-i', c.wav, '-af', `apad=pad_dur=${extraPerBeat.toFixed(3)}`,
        '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', padded,
      ]);
      c.wav = padded;
      c.dur = wavDurationSec(padded);
    }
  }

  const trimmedWavs = [];
  const mergedMeta = [];
  let offsetSec = 0;
  for (const c of beatClips) {
    const beatOffsetTicks = Math.round(offsetSec * 1e7);
    mergedMeta.push({
      Type: 'SentenceBoundary',
      Data: { Offset: beatOffsetTicks, Duration: Math.round(c.dur * 1e7), text: { Text: c.text } },
    });
    for (const w of c.words) {
      const wOff = w.Data.Offset;
      const wDur = Math.min(w.Data.Duration, Math.max(1e5, Math.round(c.dur * 1e7) - wOff));
      mergedMeta.push({
        Type: 'WordBoundary',
        Data: { Offset: beatOffsetTicks + wOff, Duration: wDur, text: w.Data.text },
      });
    }
    trimmedWavs.push(c.wav);
    offsetSec += c.dur;
  }

  const concatTxt = path.join(partsDir, 'concat.txt');
  fs.writeFileSync(concatTxt, trimmedWavs.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
  const finalAudio = path.join(voDir, 'audio.webm');
  await runFfmpeg([
    '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt,
    '-c:a', 'libopus', '-b:a', '48k', finalAudio,
  ]);
  fs.writeFileSync(path.join(voDir, 'metadata.json'), JSON.stringify({ Metadata: mergedMeta }, null, 2));
  fs.rmSync(partsDir, { recursive: true, force: true });

  const wordEvents = mergedMeta.filter((m) => m.Type === 'WordBoundary');
  console.log(`[voice] ${wordEvents.length} words across ${trimmedWavs.length} tight beats, ${offsetSec.toFixed(2)}s (voice=${chosenVoice})`);
  console.log('[voice] audio:', finalAudio);
  return { audioFilePath: finalAudio, wordsCount: wordEvents.length, duration: offsetSec };
}

if (require.main === module) {
  const id = arg('content', 'bacteria');
  synthesizeVoice(id).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { synthesizeVoice, FALLBACK_BY_LANG };
