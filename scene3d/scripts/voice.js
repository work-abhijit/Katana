// Synthesize the voiceover + word/sentence timings for a content file.
// Usage: node scripts/voice.js --content bacteria
const fs = require('fs');
const path = require('path');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
};

const FALLBACK_BY_LANG = {
  en: ['en-US-ChristopherNeural', 'en-US-GuyNeural', 'en-US-BrianMultilingualNeural', 'en-US-AriaNeural'],
  hinglish: ['en-IN-PrabhatNeural', 'en-IN-NeerjaNeural', 'en-US-ChristopherNeural'],
  hi: ['hi-IN-MadhurNeural', 'hi-IN-SwaraNeural'],
};

async function synthesizeVoice(id, rootDir) {
  const root = rootDir || path.join(__dirname, '..');
  const content = JSON.parse(fs.readFileSync(path.join(root, 'content', `${id}.json`), 'utf8'));
  const voDir = path.join(root, 'output', id, 'vo');
  fs.mkdirSync(voDir, { recursive: true });

  const lang = content.lang || (String(content.voice || '').startsWith('hi-IN') ? 'hi' : String(content.voice || '').startsWith('en-IN') ? 'hinglish' : 'en');
  const fallback = FALLBACK_BY_LANG[lang] || FALLBACK_BY_LANG.en;
  const voices = [content.voice, content.voice, ...fallback.filter((v) => v !== content.voice)];

  let audioFilePath, words;
  for (let attempt = 1; attempt <= voices.length; attempt++) {
    const voice = voices[attempt - 1];
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS, {
        wordBoundaryEnabled: true,
        sentenceBoundaryEnabled: true,
      });
      const out = await tts.toFile(voDir, content.script.join(' '), {
        rate: content.rate || '+0%',
        pitch: content.pitch || '+0Hz',
      });
      try { tts.close(); } catch {}
      const meta = JSON.parse(fs.readFileSync(out.metadataFilePath, 'utf8'));
      words = meta.Metadata.filter((m) => m.Type === 'WordBoundary');
      if (!words.length) throw new Error('TTS returned no word timings; captions would be empty');
      audioFilePath = out.audioFilePath;
      if (voice !== content.voice) console.log(`[voice] used fallback voice ${voice}`);
      break;
    } catch (e) {
      console.error(`[voice] attempt ${attempt} (${voice}) failed: ${e.message}`);
      if (attempt === voices.length) throw e;
      await new Promise((r) => setTimeout(r, 3000 * attempt));
    }
  }
  const last = words[words.length - 1].Data;
  const duration = (last.Offset + last.Duration) / 1e7;
  console.log(`[voice] ${words.length} words, ${duration.toFixed(2)}s`);
  console.log('[voice] audio:', audioFilePath);
  return { audioFilePath, wordsCount: words.length, duration };
}

if (require.main === module) {
  const id = arg('content', 'bacteria');
  synthesizeVoice(id).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { synthesizeVoice, FALLBACK_BY_LANG };
