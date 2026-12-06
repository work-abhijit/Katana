// Synthesize the voiceover + word/sentence timings for a content file.
// Usage: node scripts/voice.js --content bacteria
const fs = require('fs');
const path = require('path');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
};

async function main() {
  const root = path.join(__dirname, '..');
  const id = arg('content', 'bacteria');
  const content = JSON.parse(fs.readFileSync(path.join(root, 'content', `${id}.json`), 'utf8'));
  const voDir = path.join(root, 'output', id, 'vo');
  fs.mkdirSync(voDir, { recursive: true });

  // The Edge TTS socket sometimes closes mid-stream (often on GitHub runners, and more for some
  // voices); retry with a fresh connection, then fall back to other voices.
  const FALLBACK = ['en-US-ChristopherNeural', 'en-US-GuyNeural', 'en-US-BrianMultilingualNeural', 'en-US-AriaNeural'];
  const voices = [content.voice, content.voice, ...FALLBACK.filter((v) => v !== content.voice)];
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
  console.log(`[voice] ${words.length} words, ${((last.Offset + last.Duration) / 1e7).toFixed(2)}s`);
  console.log('[voice] audio:', audioFilePath);
}

main().catch((e) => { console.error(e); process.exit(1); });
