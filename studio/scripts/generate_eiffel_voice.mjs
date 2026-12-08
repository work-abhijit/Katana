// Synthesizes the voiceover for the Eiffel Tower Con short using Edge TTS and writes:
//   - src/videos/eiffel/words.json
//   - src/videos/eiffel/audio/voice.wav (48 kHz stereo)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

const SCRIPT = [
  "In 1925, one con artist sold the Eiffel Tower for scrap metal, and the buyer actually paid him.",
  "Paris, 1925. The tower had only been built to last twenty years, and its paint bills were bankrupting the city.",
  "Victor Lustig read one tiny newspaper article about those costs, and printed official looking government stationery.",
  "He invited six wealthy scrap dealers to a luxury hotel and claimed the city was quietly tearing it down.",
  "To make it believable, he begged them to keep it top secret, then waited for the greediest bidder.",
  "One dealer, André Poisson, wanted the steel so badly he slipped Victor a massive cash bribe.",
  "Luckily for Victor, Poisson was too humiliated to call the police.",
  "Unluckily for Paris, Victor did not stop there.",
  "It's the classic confidence trick: make your victim feel crooked too, and they'll guard your secret for free.",
  "Months later, Victor actually came back to Paris and tried to sell the exact same tower a second time.",
  "That buyer went straight to the cops, forcing Victor to flee to America, where he counterfeited cash until Alcatraz.",
].join(" ");

const VOICES = [
  "en-US-ChristopherNeural",
  "en-US-AndrewMultilingualNeural",
  "en-US-BrianMultilingualNeural",
  "en-US-GuyNeural",
];

const root = path.resolve(import.meta.dirname, "..");
const audioDir = path.join(root, "src", "videos", "eiffel", "audio");
const wordsPath = path.join(root, "src", "videos", "eiffel", "words.json");
fs.mkdirSync(audioDir, { recursive: true });

let rawAudioPath = null;
let words = [];

for (let i = 0; i < VOICES.length * 2; i++) {
  const voice = VOICES[i % VOICES.length];
  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.WEBM_24KHZ_16BIT_MONO_OPUS, {
      wordBoundaryEnabled: true,
      sentenceBoundaryEnabled: true,
    });
    const out = await tts.toFile(audioDir, SCRIPT, { rate: "+4%", pitch: "+0Hz" });
    try { tts.close(); } catch {}
    const meta = JSON.parse(fs.readFileSync(out.metadataFilePath, "utf8"));
    const wb = meta.Metadata.filter((m) => m.Type === "WordBoundary");
    if (!wb.length) throw new Error("No WordBoundary metadata returned");
    words = wb.map((m) => ({
      w: m.Data.text.Text,
      s: Number((m.Data.Offset / 1e7).toFixed(3)),
      e: Number(((m.Data.Offset + m.Data.Duration) / 1e7).toFixed(3)),
    }));
    rawAudioPath = out.audioFilePath;
    console.log(`[eiffel-voice] voice=${voice}, words=${words.length}, dur=${words[words.length - 1].e}s`);
    break;
  } catch (err) {
    console.error(`[eiffel-voice] attempt ${i + 1} (${voice}) failed: ${err.message}`);
    if (i === VOICES.length * 2 - 1) throw err;
    await new Promise((r) => setTimeout(r, 2500));
  }
}

const wavPath = path.join(audioDir, "voice.wav");
const ffmpegBin = process.env.FFMPEG_PATH || "ffmpeg";
execFileSync(ffmpegBin, ["-y", "-i", rawAudioPath, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", wavPath], { stdio: "inherit" });
fs.writeFileSync(wordsPath, JSON.stringify(words, null, 2));
console.log(`[eiffel-voice] wrote ${wavPath} and ${wordsPath}`);
