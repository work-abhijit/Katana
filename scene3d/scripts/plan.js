// Groq / Gemini as scriptwriter & art director: writes the script, visual spec, and platform
// upload metadata for any topic, then runs a second fact-check/polish pass.
//
//   GROQ_API_KEY=... node scripts/plan.js --topic "why octopuses have three hearts"
//   GROQ_API_KEY=... node scripts/plan.js --format story --area trending
//   GEMINI_API_KEY=... node scripts/plan.js --preset indian-reel --niche "Indian history" --lang hinglish
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function loadDotEnv() {
  for (const envPath of [path.join(ROOT, '.env'), path.join(ROOT, '..', '.env')]) {
    if (!fs.existsSync(envPath)) continue;
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m || process.env[m[1]]) continue;
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
      process.env[m[1]] = val;
    }
  }
}
loadDotEnv();
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const MODEL = process.env.KATANA_MODEL || 'openai/gpt-oss-120b';
const GEMINI_MODEL = process.env.KATANA_GEMINI_MODEL || 'gemini-3.5-flash-lite';

// Must match the catalogue in scenes/painters.js
const BACKGROUNDS = ['tunnel', 'nebula', 'deep_ocean', 'circuit', 'horizon'];
const MIDGROUNDS = ['cells', 'bubbles', 'shards', 'rocks', 'hexgrid', 'particles'];
const HEROES = ['bacterium', 'virus', 'planet', 'atom', 'crystal', 'dna'];

// Voice pools by language (AndrewMultilingual drops the TTS stream on GitHub runners more often).
const VOICES_BY_LANG = {
  en: ['en-US-AndrewNeural', 'en-US-BrianMultilingualNeural', 'en-US-GuyNeural'],
  hinglish: ['hi-IN-MadhurNeural', 'hi-IN-SwaraNeural'],
  hi: ['hi-IN-MadhurNeural', 'hi-IN-SwaraNeural'],
};

const MOTIFS_BY_THEME = {
  history: ['mummy', 'pepper', 'potato', 'crown_sword', 'temple_monolith', 'dam_water', 'boat_ocean', 'observatory', 'diamond', 'map_pin', 'coin_note', 'gold_bars', 'hourglass', 'brass_loupe', 'cutaway_slab', 'balance_scale', 'shield_lock', 'stone_arch', 'globe_arcs'],
  tech: ['upi_qr', 'plug_pin', 'fastag_car', 'train_wire', 'ceiling_fan', 'aadhaar_math', 'battery_signal', 'lpg_cylinder', 'biscuit_holes', 'airplane_window', 'fuel_nozzle', 'coin_note', 'shield_lock', 'hourglass', 'balance_scale', 'cutaway_slab', 'brass_loupe', 'globe_arcs'],
  money: ['price_tag', 'coin_note', 'gold_bars', 'coffee_cups', 'balance_scale', 'shield_lock', 'hourglass', 'brass_loupe', 'cutaway_slab', 'brain_spotlight', 'globe_arcs'],
  geography: ['map_pin', 'boat_ocean', 'train_wire', 'fastag_car', 'fossil_ammonite', 'dam_water', 'temple_monolith', 'hourglass', 'balance_scale', 'observatory', 'brass_loupe', 'globe_arcs', 'stone_arch'],
  psychology: ['brain_spotlight', 'stone_arch', 'coffee_cups', 'hourglass', 'balance_scale', 'price_tag', 'battery_signal', 'brass_loupe', 'cutaway_slab', 'shield_lock', 'globe_arcs'],
};
const MOTIFS = [...new Set(Object.values(MOTIFS_BY_THEME).flat())];
const CAM_MOVES = ['push_in', 'whip_zoom', 'dutch_left', 'dutch_right', 'pan_left', 'pan_right'];

function motifThemeFor(niche = '') {
  const s = String(niche).toLowerCase();
  if (/tech|upi|rail|fan|aadhaar|coin|fastag|battery|dabbawala|highway/.test(s)) return 'tech';
  if (/money|emi|gold|kirana|shrinkflation|mrp|card|ulip|coaching|restaurant/.test(s)) return 'money';
  if (/geo|station|train|kerala|bangalore|srinagar|lonar|punjab|timezone|fuel/.test(s)) return 'geography';
  if (/psych|bias|memory|serial|reels|sunk|goal|bargain|pratfall|vibration|doorway/.test(s)) return 'psychology';
  return 'history';
}

// Story format: must match scenes/story-sets.js and scenes/character.js
const SETTINGS = {
  street: 'city sidewalk with shops and buildings',
  store: 'supermarket aisle and checkout',
  railway: 'countryside railway track with a little train',
  kitchen: 'home kitchen with stove and fridge',
  park: 'park with trees and a bench',
  lab: 'science classroom with chalkboard and flasks',
  fort: 'sandstone heritage fort with arches and torches (great for history and mythology)',
  night: 'dramatic dark night skyline and glowing screen (great for dark psychology and mystery)',
  studio: 'modern dark studio with glowing display charts (great for tech facts and explainers)',
};
const EXPRESSIONS = ['neutral', 'happy', 'surprised', 'worried', 'angry', 'thinking', 'smug'];
const PROPS = ['ticket', 'coins', 'car', 'train', 'phone', 'lightbulb', 'clock', 'question', 'chart', 'globe'];
const SHOTS = ['wide', 'medium', 'close'];

const BANNED_OPENERS = [
  /^did you know/i,
  /^kya aapko pata/i,
  /^kya aap jaante/i,
  /^have you ever wondered/i,
  /^in today'?s video/i,
  /^aaj hum baat/i,
];

const TREND_RULES = (trends, recent) => `Today's trending searches (with a news headline each):
${trends}
Pick the ONE trend that leads most naturally to a surprising, well-established science or
curiosity fact (the science behind the weather, a sport, a machine, an animal, a place...).
Never pick politics, crime, deaths, disasters, private people, celebrity gossip or medical advice.
The script must not report the news itself (it may be wrong or change); open with the trend as
the hook, then explain the evergreen fact behind it. Avoid: ${recent || 'none'}.
Add "trend": the exact trend you picked.`;

const LANG_RULES = {
  en: 'Write in punchy, natural spoken English. Contractions allowed, no emojis in narration.',
  hinglish: `Write in conversational Hinglish (everyday Hindi + English words written cleanly in Roman/Latin script only — NO Devanagari script).
Example tone: "Duniya ka sabse bada empire sirf ek galati se khatam hua, aur kisi ne notice tak nahi kiya."
Keep sentences crisp, fast-paced, and culturally relatable to an Indian Gen-Z/millennial audience. No emojis in narration.`,
  hi: `Write in conversational, modern spoken Hindi (Devanagari script) that sounds natural for Indian YouTube Shorts/Reels.
Keep vocabulary punchy and relatable (everyday Hindi, avoiding overly stiff textbook Sanskritized words). No emojis in narration.`,
};

const PLAN_PROMPT = (topic, area, recent, usedVisuals, trends, niche, lang) => `You are the writer and art director of a 15-20 second vertical science/curiosity short.
${topic ? `Topic: ${topic}` : trends ? TREND_RULES(trends, recent)
    : `Pick ONE surprising, well-established topic in ${niche ? `niche "${niche}"` : `area: ${area}`}. Avoid: ${recent || 'none'}.`}

LANGUAGE: ${LANG_RULES[lang] || LANG_RULES.en}

SCRIPT rules:
- 4 or 5 short sentences, 40-55 words total. Spoken, no emojis.
- Sentence 1 is the hook (max 10 words) with a pattern interrupt or curiosity gap. NEVER start with "Did you know".
- Only state facts that are well established and widely documented. No invented statistics.
  Round numbers honestly ("about", "roughly"). If unsure of a number, leave it out.
- Spell numbers as words so text-to-speech reads them correctly.
- Sentence 2 should pivot to a second idea; give one word from sentence 2 as "passCueWord"
  (the camera passes the hero object on that word).

VISUAL rules: build a 2.5D scene from these parts ONLY:
- background: one of ${JSON.stringify(BACKGROUNDS)}
- midground (a cluster of many objects): one of ${JSON.stringify(MIDGROUNDS)}
- hero (one big foreground object): one of ${JSON.stringify(HEROES)}
- palette: 5 hex colours "bgDark","bgGlow","mid","hero","accent". Dark backgrounds, a hero colour
  that contrasts strongly with "mid", vivid but not neon-everything.
${usedVisuals.length ? `These combinations were used recently; choose a DIFFERENT background/midground/hero combination: ${usedVisuals.join(', ')}` : ''}

Reply with JSON only:
{"title": "under 60 chars", "topic": "...", "corePremise": "one sentence summary of the unique premise",${trends ? ' "trend": "the trend you picked",' : ''}
 "script": ["sentence", "..."], "passCueWord": "...",
 "source": "the well-known source or body of evidence for the main claim",
 "youtubeTitle": "click-worthy YouTube Shorts title under 60 chars",
 "instagramCaption": "punchy Reels caption under 150 chars with engagement hook",
 "hashtags": ["#Tag1", "#Tag2", "#Tag3", "#Tag4", "#Tag5", "#Tag6"],
 "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
 "visual": {"background": "...", "midground": "...", "hero": "...", "count": 14-30,
            "palette": {"bgDark": "#......", "bgGlow": "#......", "mid": "#......", "hero": "#......", "accent": "#......"}}}`;

const STORY_PROMPT = (topic, area, recent, trends) => `You write 30-40 second vertical explainer shorts starring Kit, a curious
cartoon fox with a teal scarf. Each video answers an everyday "Why...?" question that sounds like a paradox,
by putting Kit in the situation and then revealing the real reason.
${topic ? `Topic: ${topic}` : trends ? TREND_RULES(trends, recent)
    : `Pick ONE everyday "why" question in the area: ${area} (money, shopping, travel, food, the body, the home,
nature, technology...). It must have a surprising, well-established answer. Avoid: ${recent || 'none'}.`}

STORY rules (7 to 9 sentences, 75-110 words total; one sentence = one beat on screen):
1. The hook: a "Why...?" question, max 12 words, that sounds odd or unfair.
2. Kit meets it in a concrete everyday moment (buying, waiting, cooking, travelling...).
3. The obvious explanation most people assume ("A rip-off, right?").
4. The twist: that's not it.
5-7. The real reason, explained simply with one concrete example or number.
Last. A short callback payoff that ties back to Kit's moment.
- A narrator tells it in the third person. Always call Kit "Kit", never "he", "she" or "it".
- Spoken, contractions, short sentences, no emojis. Spell numbers as words.
- Only well-established, widely documented facts. No invented statistics; round honestly.

For each sentence choose how it is staged:
- "setting": one of ${JSON.stringify(SETTINGS)} (use the keys). Use 2-4 different settings in the video,
  keep the same setting for beats that happen in one place.
- "expression": Kit's face, one of ${JSON.stringify(EXPRESSIONS)}, matching the emotion of the beat.
- "prop": an icon that pops up beside Kit, one of ${JSON.stringify(PROPS)} or null. Use props on 3-5 beats.
- "shot": one of ${JSON.stringify(SHOTS)}; never the same shot twice in a row. Start close on the hook.

Reply with JSON only:
{"title": "under 60 chars, a question", "topic": "...", "corePremise": "one sentence premise",${trends ? ' "trend": "the trend you picked",' : ''}
 "source": "the well-known source or body of evidence for the main claim",
 "youtubeTitle": "click-worthy YouTube Shorts title under 60 chars",
 "instagramCaption": "punchy Reels caption under 150 chars",
 "hashtags": ["#Shorts", "#DidYouKnow", "#ScienceFacts", "#Curiosity", "#Explainer"],
 "tags": ["shorts", "science", "explainer", "facts"],
 "beats": [{"text": "sentence", "setting": "...", "expression": "...", "prop": "..." or null, "shot": "..."}]}`;

const INDIAN_REEL_PROMPT = (niche, lang, topic, recent, trends, allowedMotifs) => `You write viral, fast-paced 36-44 second vertical documentary Shorts/Reels for an Indian audience (lively RicksClips3000 / FactTechz pacing).
Niche: ${niche || 'Indian history & curious facts'}
Language & Tone: ${LANG_RULES[lang] || LANG_RULES.hinglish}
${topic ? `Specific Topic: ${topic}` : trends ? TREND_RULES(trends, recent)
    : `Pick ONE fresh, lesser-known, genuinely surprising premise in "${niche || 'Indian history'}".
DEDUPLICATION RULE: Strictly avoid these already-used premises/titles and cliché overused viral tropes:
${recent || 'none'}`}

RETENTION & PACING RULES (STRICT — EXACTLY 10-11 beats, 8-11 words per beat, 90-110 words TOTAL):
1. Beat 1 (0-3s Hook, MAX 10 words): Instant pattern interrupt or curiosity gap!
   - NEVER open with "Did you know", "Kya aapko pata hai", "Have you ever wondered", or boring textbook background.
   - NEVER use hedging words like "shayad", "maybe", or "lagbhag" in Beat 1!
2. Beats 2-9 (Body): Lively friend-explaining-an-absurd-true-story tone! Each beat is ONE ultra-crisp 8-11 word sentence (~3s per visual cut). NEVER mention "Kit" or any fox.
3. Act 3 Pivot & Ending (Last 2 beats): Pivot with a "Samjho iske peeche ka twist..." / "Asli reason suno..." reveal, then end on a sharp debate question or seamless loop back to Beat 1 (never generic "Comment karo!").
4. DUAL-SCRIPT RULE (STRICT FOR NATIVE INDIAN AUDIO + READABLE CAPTIONS):
   - "text": Crisp Roman Hinglish for captions (max 11 words!).
   - "voiceText": Exact same sentence in EVERYDAY SPOKEN Hindi Devanagari + English words in English script (e.g., "British ne Bengal ke farmers ko aloo ugane par tax discount diya!" -> "British ने Bengal के farmers को आलू उगाने पर tax discount दिया!").
     CRITICAL: Do NOT use stiff textbook Sanskrit words like "उपनिवेशकाल", "प्रशासन", "आपूर्ति", "प्रोत्साहन", "निर्यात", "प्रभावशाली" — keep English loanwords ("British", "tax", "farmers", "export", "researchers", "rule", "market", "discount") in English! ALWAYS spell ALL numbers, percentages, and years in spoken words inside voiceText (NEVER write "1800s", "1200", "2000" — write "अठारह सौ के दौर", "बारह सौ", "दो हज़ार", "पंद्रह percent") so the Hindi TTS never reads digits one-by-one.
- Strictly well-established facts only. No fabricated statistics. No emojis in beat text.

VISUAL STAGING (every beat depicts a real 3D physical artifact/map/object — NO flat charts, NO glowing lightbulbs, NO cartoon icons, NO UI stat badges):
- "motif": pick ONE ONLY from ${JSON.stringify(allowedMotifs)} that matches this sentence (use "globe_arcs" for modern-day closing beats).
- "camera": pick ONE from ${JSON.stringify(CAM_MOVES)}; use "whip_zoom" on Beat 1 and vary consecutive beats.

Reply with JSON only:
{
  "title": "short internal title under 60 chars",
  "topic": "short topic label (3-6 words)",
  "corePremise": "unique 1-sentence core premise for deduplication tracking",
  "hook": "exact Beat 1 opening sentence",
  "source": "credible historical/scientific/documented source",
  "youtubeTitle": "click-worthy YouTube Shorts title under 60 chars",
  "instagramCaption": "punchy Reels caption with 1-2 emojis + debate CTA (under 160 chars)",
  "hashtags": ["#SpecificTopicTag", "#NicheIndia", "#ReelsIndia", "#YouTubeShorts", "#HindiFacts", "#India"],
  "tags": ["youtube", "tags", "for", "niche"],
  "beats": [{"text": "8-11 word Roman Hinglish line", "voiceText": "Everyday Devanagari + English TTS line", "motif": "...", "camera": "..."}]
}`;

const CHECK_PROMPT = (script, extraRule = '') => `Fact-check and tighten this short video script. Flag any claim that is false, exaggerated,
disputed, or a number that is wrong or not well established. Then return a corrected script that keeps the EXACT
same number of sentences (each sentence keeping its role), removing or softening anything doubtful.
CRITICAL LENGTH & HOOK RULES:
- Keep EVERY sentence short and punchy (8-11 words max; total ${words(script)} words or shorter, NEVER longer).
- Sentence 1 MUST remain a punchy, intriguing scroll-stopper hook (NEVER turn Sentence 1 into dry textbook prose, and NEVER add "shayad" or "maybe").
- If a detail is legendary or debated, frame the mystery directly (e.g. "Kya sach mein Pharaoh ki naak mein Indian kaali mirch mili?").${extraRule ? '\n' + extraRule : ''}

SCRIPT:
${script.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Reply with JSON only: {"issues": ["..."], "script": ["sentence", "..."]}`;

const words = (script) => script.join(' ').split(/\s+/).filter(Boolean).length;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Read already-used titles/premises from .recent.json and/or tracker.csv.
function loadAvoidList(recentFile, avoidFile) {
  const items = [];
  if (recentFile && fs.existsSync(recentFile)) {
    try { items.push(...JSON.parse(fs.readFileSync(recentFile, 'utf8'))); } catch {}
  }
  if (avoidFile && fs.existsSync(avoidFile)) {
    const ext = path.extname(avoidFile).toLowerCase();
    const raw = fs.readFileSync(avoidFile, 'utf8');
    if (ext === '.json') {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) items.push(...parsed);
        else items.push(...Object.keys(parsed));
      } catch {}
    } else if (ext === '.csv') {
      const lines = raw.split(/\r?\n/).slice(1).filter(Boolean);
      for (const ln of lines) {
        const cols = parseCsvRow(ln);
        if (cols[1]) items.push(cols[1]);
        if (cols[2]) items.push(cols[2]);
      }
    }
  }
  return [...new Set(items.map((s) => String(s).trim()).filter(Boolean))];
}

function parseCsvRow(line) {
  const out = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else inQ = !inQ;
    } else if (ch === ',' && !inQ) {
      out.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

// Google Trends daily RSS (no key). Returns "- trend: headline" lines, or '' if unreadable.
async function fetchTrends(geo) {
  try {
    const res = await fetch(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`,
      { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
      const title = (it.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
      const news = (it.match(/<ht:news_item_title>([^<]*)<\/ht:news_item_title>/) || [])[1] || '';
      return title && `- ${unesc(title)}${news ? `: ${unesc(news)}` : ''}`;
    }).filter(Boolean).slice(0, 20);
    console.log(`[plan] ${items.length} trends from Google Trends (${geo})`);
    return items.join('\n');
  } catch (e) {
    console.error(`[plan] could not read Google Trends (${e.message}); falling back to curated topic`);
    return '';
  }
}

let groqExtras = { reasoning_effort: 'low', response_format: { type: 'json_object' }, max_completion_tokens: 1800 };

async function callGroq(prompt, temperature, maxTokens = 1800, maxAttempts = 6) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('GROQ_API_KEY is not set');
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let wait = 5000 * attempt;
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          temperature,
          ...groqExtras,
          ...(groqExtras.max_completion_tokens ? { max_completion_tokens: maxTokens } : {}),
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        if (res.status === 429) {
          const hinted = Number(res.headers.get('retry-after')) * 1000 || Number((body.match(/try again in ([\d.]+)s/) || [])[1]) * 1000;
          wait = Math.min(65000, (hinted || 20000) + 1500);
        } else if (res.status === 400 && Object.keys(groqExtras).length) {
          console.error('[plan] Groq rejected optional parameters; retrying without them');
          groqExtras = {}; wait = 0;
        }
        throw new Error(`HTTP ${res.status}: ${body.slice(0, 160)}`);
      }
      const text = (await res.json()).choices[0].message.content.trim().replace(/^```(?:json)?|```$/gm, '').trim();
      return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    } catch (e) {
      console.error(`[plan] Groq attempt ${attempt} failed: ${e.message}`);
      if (attempt === maxAttempts) throw e;
      if (wait) { console.error(`[plan] waiting ${(wait / 1000).toFixed(0)}s`); await sleep(wait); }
    }
  }
}

const GEMINI_MODELS = [
  process.env.KATANA_GEMINI_MODEL || 'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
];

async function callGemini(prompt, temperature, maxTokens = 2500) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');
  const ATTEMPTS = 6;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const model = GEMINI_MODELS[(attempt - 1) % GEMINI_MODELS.length];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
    let wait = 4000 * attempt;
    try {
      const res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        if (res.status === 429 || res.status >= 500) wait = Math.min(30000, 3000 * attempt);
        throw new Error(`Gemini (${model}) HTTP ${res.status}: ${body.slice(0, 140)}`);
      }
      const payload = await res.json();
      const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const text = rawText.trim().replace(/^```(?:json)?|```$/gm, '').trim();
      return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    } catch (e) {
      console.error(`[plan] Gemini attempt ${attempt} (${model}) failed: ${e.message}`);
      if (attempt === ATTEMPTS) throw e;
      await sleep(wait);
    }
  }
}

function resolveProvider(preferred = 'auto') {
  if (preferred === 'groq') return 'groq';
  if (preferred === 'gemini') return 'gemini';
  if (process.env.GROQ_API_KEY) return 'groq';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  throw new Error('Set GROQ_API_KEY or GEMINI_API_KEY in environment');
}

async function llm(prompt, temperature, maxTokens, provider = 'auto') {
  const p = resolveProvider(provider);
  const hasBackup = provider === 'auto' && process.env.GROQ_API_KEY && process.env.GEMINI_API_KEY;
  try {
    return await (p === 'gemini'
      ? callGemini(prompt, temperature, maxTokens)
      : callGroq(prompt, temperature, maxTokens, hasBackup ? 1 : 6));
  } catch (err) {
    if (hasBackup) {
      const alt = p === 'gemini' ? 'groq' : 'gemini';
      console.warn(`[plan] ${p} failed (${err.message}); failing over to ${alt}`);
      return alt === 'gemini' ? callGemini(prompt, temperature, maxTokens) : callGroq(prompt, temperature, maxTokens, 3);
    }
    throw err;
  }
}

// Unicode dashes/quotes from the model -> plain text that TTS and the caption font handle well.
const clean = (s) => String(s).replace(/\s*[–—]\s*/g, ', ').replace(/[‐-‒−]/g, '-')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'scene';

const PLACEHOLDER_TAGS = new Set(['#5to8', '#targeted', '#indianniche', '#hashtags', '#tag1', '#tag2', '#tag3', '#tag4', '#tag5', '#tag6', '#specifictopictag', '#nicheindia']);

function normalizeHashtags(rawTags, niche, lang) {
  const cleaned = (Array.isArray(rawTags) ? rawTags : [])
    .map((t) => String(t).trim().replace(/\s+/g, ''))
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`))
    .filter((t) => !PLACEHOLDER_TAGS.has(t.toLowerCase()));
  const nicheTag = niche ? `#${niche.replace(/[^a-zA-Z0-9]/g, '')}` : '#FactsIndia';
  const defaults = [
    nicheTag,
    lang === 'hinglish' || lang === 'hi' ? '#HindiFacts' : '#Shorts',
    '#IndianFacts',
    '#ReelsIndia',
    '#YouTubeShorts',
    '#InstagramReels',
    '#India',
    '#ViralShorts',
  ];
  const merged = [...new Set([...cleaned, ...defaults])].filter((t) => t.length > 1);
  return merged.slice(0, 8);
}

function pickVoice(lang) {
  const pool = VOICES_BY_LANG[lang] || VOICES_BY_LANG.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

async function planContent(opts = {}) {
  const topic = opts.topic || '';
  const area = opts.area || 'science';
  const niche = opts.niche || '';
  const lang = ['en', 'hi', 'hinglish'].includes(opts.lang) ? opts.lang : 'en';
  const preset = opts.preset || (niche ? 'indian-reel' : 'default');
  const format = preset === 'indian-reel' ? 'story' : (opts.format === 'story' ? 'story' : 'fact');
  const provider = opts.provider || 'auto';
  const contentDir = opts.contentDir || path.join(ROOT, 'content');
  fs.mkdirSync(contentDir, { recursive: true });

  const recentFile = path.join(contentDir, '.recent.json');
  const recentLocal = fs.existsSync(recentFile) ? JSON.parse(fs.readFileSync(recentFile, 'utf8')) : [];
  const avoidList = loadAvoidList(recentFile, opts.avoidFile);
  const recentStr = avoidList.slice(-30).join('; ');

  const visFile = path.join(contentDir, '.recent-visuals.json');
  const usedVisuals = fs.existsSync(visFile) ? JSON.parse(fs.readFileSync(visFile, 'utf8')) : [];

  const defaultGeo = (lang === 'hinglish' || lang === 'hi') ? 'IN' : 'US';
  const trends = !topic && area === 'trending' ? await fetchTrends(process.env.KATANA_TRENDS_GEO || defaultGeo) : '';

  if (format === 'story') {
    const isReel = preset === 'indian-reel';
    const themeKey = motifThemeFor(niche || topic || area);
    const allowedMotifs = MOTIFS_BY_THEME[themeKey] || MOTIFS_BY_THEME.history;
    const prompt = isReel
      ? INDIAN_REEL_PROMPT(niche, lang, topic, recentStr, trends, allowedMotifs)
      : STORY_PROMPT(topic, area === 'trending' && !trends ? 'everyday life' : area, recentStr, trends);

    const plan = await llm(prompt, 0.9, 3400, provider);
    if (plan.trend) console.log(`[plan] trend picked: ${plan.trend}`);
    const raw = (Array.isArray(plan.beats) ? plan.beats : []).filter((b) => b && String(b.text || '').trim());
    if (raw.length < 4) throw new Error('LLM returned no usable story beats');

    const extraRule = isReel
      ? [
          'Do NOT mention "Kit" or any fox character.',
          lang === 'hinglish' ? 'Keep every sentence in casual conversational Roman Hinglish (8-11 words max per sentence, NO Devanagari).' : '',
        ].filter(Boolean).join(' ')
      : 'Always refer to Kit by name only if mentioned, never "he", "his", "him", "she" or "her".';

    const check = await llm(CHECK_PROMPT(raw.map((b) => b.text), extraRule), 0.1, 2500, provider);
    const fixed = Array.isArray(check.script) && check.script.length === raw.length ? check.script : null;
    if (Array.isArray(check.script) && !fixed) console.error('[plan] fact-check changed sentence count; keeping original lines');
    const issues = Array.isArray(check.issues) ? check.issues : [];
    console.log(`[plan] fact-check: ${issues.length ? issues.join(' | ') : 'no issues raised'}`);

    const one = (v, list, def) => (list.includes(v) ? v : def);

    if (isReel) {
      let voiceLines = raw.map((b) => clean(b.voiceText || b.text));
      const captionLines = raw.map((b, i) => clean(fixed ? fixed[i] : b.text));
      if (lang === 'hinglish' && fixed && fixed.some((s, i) => clean(s) !== clean(raw[i].text))) {
        try {
          const conv = await llm(
            `Convert each Roman Hinglish sentence into EVERYDAY SPOKEN Hindi Devanagari, keeping English loanwords ("British", "tax", "farmers", "pepper", "mummy", "export", "discount", "market", "researchers", "UPI", "EMI") in English script and spelling numbers in Devanagari words. Avoid stiff Sanskritized Hindi. Keep exact array length (${captionLines.length}).\nSentences:\n${captionLines.map((s, i) => `${i + 1}. ${s}`).join('\n')}\nReply JSON only: {"voiceLines": ["..."]}`,
            0.1, 2000, provider
          );
          if (Array.isArray(conv.voiceLines) && conv.voiceLines.length === captionLines.length) {
            voiceLines = conv.voiceLines.map(clean);
          }
        } catch (e) {
          console.warn('[plan] voiceLines conversion skipped:', e.message);
        }
      }

      const beats = raw.map((b, i) => {
        const txt = captionLines[i];
        let stat = b.stat ? clean(b.stat).slice(0, 24) : null;
        // Drop stale numeric stat badge if fact-check removed that number from the beat text.
        if (stat && /\d/.test(stat) && !stat.match(/\d+/g).every((d) => txt.includes(d) || (d === '1800' && txt.includes('19th')))) {
          stat = null;
        }
        return {
          text: txt,
          voiceText: voiceLines[i] || txt,
          motif: one(b.motif, allowedMotifs, allowedMotifs[0]),
          stat,
          camera: one(b.camera, CAM_MOVES, CAM_MOVES[i % CAM_MOVES.length]),
        };
      }).filter((b) => b.text);

      if (beats.length && BANNED_OPENERS.some((rx) => rx.test(beats[0].text))) {
        console.warn('[plan] warning: beat 1 matched discouraged generic opener:', beats[0].text);
      }

      const title = clean(plan.title || plan.youtubeTitle || '');
      const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
      const baseId = opts.forcedId || `${slug(title || plan.topic || topic || area)}-${stamp}`;
      let id = baseId;
      if (!opts.forcedId) {
        for (let k = 2; fs.existsSync(path.join(contentDir, `${id}.json`)); k++) id = `${baseId}-${k}`;
      }
      const hashtags = normalizeHashtags(plan.hashtags, niche, lang);
      const content = {
        id,
        scene: 'reel.html',
        format: 'reel',
        preset,
        niche: niche || area,
        lang,
        title: title.slice(0, 90),
        youtubeTitle: clean(plan.youtubeTitle || title).slice(0, 95),
        instagramCaption: clean(plan.instagramCaption || `${title} — comment your thoughts!`),
        hashtags,
        tags: Array.isArray(plan.tags) && plan.tags.length ? plan.tags.slice(0, 15) : hashtags.map((h) => h.slice(1)),
        topic: plan.topic || topic || title,
        corePremise: clean(plan.corePremise || plan.topic || title),
        hook: clean(plan.hook || beats[0]?.text || ''),
        voice: pickVoice(lang),
        rate: '+14%',
        pitch: '+0Hz',
        seed: Math.floor(Math.random() * 1e6),
        source: plan.source || '',
        trend: plan.trend || '',
        factCheckIssues: issues,
        script: beats.map((b) => b.text),
        beats,
      };
      fs.writeFileSync(path.join(contentDir, `${id}.json`), JSON.stringify(content, null, 2));
      fs.writeFileSync(recentFile, JSON.stringify([...recentLocal, content.corePremise || content.title].slice(-120)));
      console.log(`[plan] ${id}: "${content.title}"  ${beats.length} beats, ${words(content.script)} words, lang=${lang}, motifs=${[...new Set(beats.map((b) => b.motif))].join('/')}`);
      if (process.env.GITHUB_OUTPUT && !opts.skipGithubOutput) fs.appendFileSync(process.env.GITHUB_OUTPUT, `id=${id}\n`);
      return content;
    }

    const beats = raw.map((b, i) => ({
      text: clean(fixed ? fixed[i] : b.text),
      setting: one(b.setting, Object.keys(SETTINGS), 'street'),
      expression: one(b.expression, EXPRESSIONS, 'neutral'),
      prop: one(b.prop, PROPS, null),
      shot: one(b.shot, SHOTS, i === 0 ? 'close' : 'medium'),
    })).filter((b) => b.text);

    if (preset === 'indian-reel' && beats.length && BANNED_OPENERS.some((rx) => rx.test(beats[0].text))) {
      console.warn('[plan] warning: beat 1 matched discouraged generic opener:', beats[0].text);
    }

    const title = clean(plan.title || plan.youtubeTitle || '');
    const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
    const baseId = opts.forcedId || `${slug(title || plan.topic || topic || area)}-${stamp}`;
    let id = baseId;
    if (!opts.forcedId) {
      for (let k = 2; fs.existsSync(path.join(contentDir, `${id}.json`)); k++) id = `${baseId}-${k}`;
    }

    const hashtags = normalizeHashtags(plan.hashtags, niche, lang);
    const content = {
      id,
      scene: 'story.html',
      format: 'story',
      preset,
      niche: niche || area,
      lang,
      title: title.slice(0, 90),
      youtubeTitle: clean(plan.youtubeTitle || title).slice(0, 95),
      instagramCaption: clean(plan.instagramCaption || `${title} — comment your thoughts!`),
      hashtags,
      tags: Array.isArray(plan.tags) && plan.tags.length ? plan.tags.slice(0, 15) : hashtags.map((h) => h.slice(1)),
      topic: plan.topic || topic || title,
      corePremise: clean(plan.corePremise || plan.topic || title),
      hook: clean(plan.hook || beats[0]?.text || ''),
      voice: pickVoice(lang),
      rate: preset === 'indian-reel' ? '+8%' : '+6%',
      pitch: '+0Hz',
      seed: Math.floor(Math.random() * 1e6),
      source: plan.source || '',
      trend: plan.trend || '',
      factCheckIssues: issues,
      script: beats.map((b) => b.text),
      beats,
    };
    fs.writeFileSync(path.join(contentDir, `${id}.json`), JSON.stringify(content, null, 2));
    fs.writeFileSync(recentFile, JSON.stringify([...recentLocal, content.corePremise || content.title].slice(-120)));
    console.log(`[plan] ${id}: "${content.title}"  ${beats.length} beats, ${words(content.script)} words, lang=${lang}, settings=${[...new Set(beats.map((b) => b.setting))].join('/')}`);
    if (process.env.GITHUB_OUTPUT && !opts.skipGithubOutput) fs.appendFileSync(process.env.GITHUB_OUTPUT, `id=${id}\n`);
    return content;
  }

  // Fact / 2.5D engine format
  const plan = await llm(PLAN_PROMPT(topic, area === 'trending' && !trends ? 'science' : area,
    recentStr, usedVisuals.slice(-8), trends, niche, lang), 0.9, 1800, provider);
  if (plan.trend) console.log(`[plan] trend picked: ${plan.trend}`);
  if (!Array.isArray(plan.script) || plan.script.length < 2) throw new Error('LLM returned no usable script');

  const check = await llm(CHECK_PROMPT(plan.script), 0.1, 1800, provider);
  if (Array.isArray(check.script) && check.script.length >= 2) plan.script = check.script;
  plan.script = plan.script.map(clean).filter(Boolean);
  plan.title = clean(plan.title || plan.youtubeTitle || '');
  const issues = Array.isArray(check.issues) ? check.issues : [];
  console.log(`[plan] fact-check: ${issues.length ? issues.join(' | ') : 'no issues raised'}`);

  const v = plan.visual || {};
  const visual = {
    background: BACKGROUNDS.includes(v.background) ? v.background : 'nebula',
    midground: MIDGROUNDS.includes(v.midground) ? v.midground : 'particles',
    hero: HEROES.includes(v.hero) ? v.hero : 'crystal',
    count: v.count,
    palette: v.palette,
  };
  const combo = () => `${visual.background}/${visual.midground}/${visual.hero}`;
  const pickDiff = (list, not) => { const opts = list.filter((x) => x !== not); return opts[Math.floor(Math.random() * opts.length)]; };
  for (let tries = 0; usedVisuals.slice(-8).includes(combo()) && tries < 10; tries++) {
    visual.midground = pickDiff(MIDGROUNDS, visual.midground);
    visual.hero = pickDiff(HEROES, visual.hero);
  }
  const cueOk = plan.passCueWord && plan.script.join(' ').toLowerCase().includes(String(plan.passCueWord).toLowerCase());
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const baseId = opts.forcedId || `${slug(plan.title || plan.topic || topic || area)}-${stamp}`;
  let id = baseId;
  if (!opts.forcedId) {
    for (let k = 2; fs.existsSync(path.join(contentDir, `${id}.json`)); k++) id = `${baseId}-${k}`;
  }
  const hashtags = normalizeHashtags(plan.hashtags, niche, lang);
  const content = {
    id,
    scene: 'engine.html',
    format: 'fact',
    preset,
    niche: niche || area,
    lang,
    title: String(plan.title || '').slice(0, 90),
    youtubeTitle: clean(plan.youtubeTitle || plan.title).slice(0, 95),
    instagramCaption: clean(plan.instagramCaption || `${plan.title} — save & share!`),
    hashtags,
    tags: Array.isArray(plan.tags) && plan.tags.length ? plan.tags.slice(0, 15) : hashtags.map((h) => h.slice(1)),
    topic: plan.topic || topic || plan.title,
    corePremise: clean(plan.corePremise || plan.topic || plan.title),
    hook: clean(plan.script[0] || ''),
    voice: pickVoice(lang),
    rate: '+4%',
    pitch: '+0Hz',
    passCueWord: cueOk ? plan.passCueWord : '',
    seed: Math.floor(Math.random() * 1e6),
    source: plan.source || '',
    trend: plan.trend || '',
    factCheckIssues: issues,
    script: plan.script,
    visual,
  };
  fs.writeFileSync(path.join(contentDir, `${id}.json`), JSON.stringify(content, null, 2));
  fs.writeFileSync(recentFile, JSON.stringify([...recentLocal, content.corePremise || content.title].slice(-120)));
  fs.writeFileSync(visFile, JSON.stringify([...usedVisuals, combo()].slice(-20)));
  console.log(`[plan] ${id}: "${content.title}"  visual=${visual.background}/${visual.midground}/${visual.hero}`);
  if (process.env.GITHUB_OUTPUT && !opts.skipGithubOutput) fs.appendFileSync(process.env.GITHUB_OUTPUT, `id=${id}\n`);
  return content;
}

if (require.main === module) {
  planContent({
    topic: arg('topic', ''),
    area: arg('area', 'science'),
    niche: arg('niche', ''),
    lang: arg('lang', 'en'),
    preset: arg('preset', ''),
    format: arg('format', 'fact'),
    provider: arg('provider', 'auto'),
    avoidFile: arg('avoid-file', ''),
    forcedId: arg('id', ''),
  }).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { planContent, loadAvoidList, parseCsvRow, normalizeHashtags, slug, BANNED_OPENERS, loadDotEnv };
