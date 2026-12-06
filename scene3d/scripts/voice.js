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

  const tts = new MsEdgeTTS();
  await tts.setMetadata(content.voice, OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS, {
    wordBoundaryEnabled: true,
    sentenceBoundaryEnabled: true,
  });
  const { audioFilePath, metadataFilePath } = await tts.toFile(voDir, content.script.join(' '), {
    rate: content.rate || '+0%',
    pitch: content.pitch || '+0Hz',
  });

  const meta = JSON.parse(fs.readFileSync(metadataFilePath, 'utf8'));
  const words = meta.Metadata.filter((m) => m.Type === 'WordBoundary');
  if (!words.length) throw new Error('TTS returned no word timings; captions would be empty');
  const last = words[words.length - 1].Data;
  console.log(`[voice] ${words.length} words, ${((last.Offset + last.Duration) / 1e7).toFixed(2)}s`);
  console.log('[voice] audio:', audioFilePath);
}

main().catch((e) => { console.error(e); process.exit(1); });
