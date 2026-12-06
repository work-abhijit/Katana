// Groq as art director: writes the script AND the visual spec for any topic, then a second
// Groq pass fact-checks the script. Output: content/<id>.json (consumed by voice.js / render.js).
//
//   GROQ_API_KEY=... node scripts/plan.js --topic "why octopuses have three hearts"
//   GROQ_API_KEY=... node scripts/plan.js --area space        # Groq picks a topic in that area
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const MODEL = process.env.KATANA_MODEL || 'openai/gpt-oss-120b';

// Must match the catalogue in scenes/painters.js
const BACKGROUNDS = ['tunnel', 'nebula', 'deep_ocean', 'circuit', 'horizon'];
const MIDGROUNDS = ['cells', 'bubbles', 'shards', 'rocks', 'hexgrid', 'particles'];
const HEROES = ['bacterium', 'virus', 'planet', 'atom', 'crystal', 'dna'];
const VOICES = ['en-US-ChristopherNeural', 'en-US-AndrewMultilingualNeural', 'en-US-EmmaMultilingualNeural', 'en-US-BrianMultilingualNeural'];

const PLAN_PROMPT = (topic, area, recent) => `You are the writer and art director of a 15-20 second vertical science/curiosity short.
${topic ? `Topic: ${topic}` : `Pick ONE surprising, well-established topic in the area: ${area}. Avoid: ${recent || 'none'}.`}

SCRIPT rules:
- 4 or 5 short sentences, 40-55 words total. Spoken, contractions, no emojis.
- Sentence 1 is the hook (max 10 words) with the single most surprising fact.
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
Pick the parts that best fit the topic (e.g. space -> nebula + rocks + planet; tech -> circuit +
hexgrid + crystal; biology -> tunnel + cells + bacterium/virus/dna; ocean -> deep_ocean + bubbles).

Reply with JSON only:
{"title": "under 60 chars", "topic": "...", "script": ["sentence", "..."], "passCueWord": "...",
 "source": "the well-known source or body of evidence for the main claim",
 "visual": {"background": "...", "midground": "...", "hero": "...", "count": 14-30,
            "palette": {"bgDark": "#......", "bgGlow": "#......", "mid": "#......", "hero": "#......", "accent": "#......"}}}`;

const CHECK_PROMPT = (script) => `Fact-check this short video script. Flag any claim that is false, exaggerated,
disputed, or a number that is wrong or not well established. Then return a corrected script that keeps the same
structure (same number of sentences, similar length), removing or softening anything doubtful.

SCRIPT:
${script.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Reply with JSON only: {"issues": ["..."], "script": ["sentence", "..."]}`;

async function groq(prompt, temperature) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('GROQ_API_KEY is not set');
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, temperature, messages: [{ role: 'user', content: prompt }] }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const text = (await res.json()).choices[0].message.content.trim().replace(/^```(?:json)?|```$/gm, '').trim();
      return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    } catch (e) {
      console.error(`[plan] Groq attempt ${attempt} failed: ${e.message}`);
      if (attempt === 3) throw e;
    }
  }
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'scene';

async function main() {
  const topic = arg('topic', '');
  const area = arg('area', 'science');
  const recentFile = path.join(ROOT, 'content', '.recent.json');
  const recent = fs.existsSync(recentFile) ? JSON.parse(fs.readFileSync(recentFile, 'utf8')) : [];

  const plan = await groq(PLAN_PROMPT(topic, area, recent.slice(-20).join('; ')), 0.9);
  if (!Array.isArray(plan.script) || plan.script.length < 2) throw new Error('Groq returned no usable script');

  const check = await groq(CHECK_PROMPT(plan.script), 0.1);
  if (Array.isArray(check.script) && check.script.length >= 2) plan.script = check.script;
  const issues = Array.isArray(check.issues) ? check.issues : [];
  console.log(`[plan] fact-check: ${issues.length ? issues.join(' | ') : 'no issues raised'}`);

  // Guard against anything outside the catalogue (painters.js also falls back safely).
  const v = plan.visual || {};
  const visual = {
    background: BACKGROUNDS.includes(v.background) ? v.background : 'nebula',
    midground: MIDGROUNDS.includes(v.midground) ? v.midground : 'particles',
    hero: HEROES.includes(v.hero) ? v.hero : 'crystal',
    count: v.count, palette: v.palette,
  };
  const cueOk = plan.passCueWord && plan.script.join(' ').toLowerCase().includes(String(plan.passCueWord).toLowerCase());
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const id = `${slug(plan.title || plan.topic || topic || area)}-${stamp}`;
  const content = {
    id, scene: 'engine.html', title: String(plan.title || '').slice(0, 90), topic: plan.topic || topic,
    voice: VOICES[Math.floor(Math.random() * VOICES.length)], rate: '+4%', pitch: '+0Hz',
    passCueWord: cueOk ? plan.passCueWord : '', seed: Math.floor(Math.random() * 1e6),
    source: plan.source || '', factCheckIssues: issues, script: plan.script, visual,
  };
  fs.writeFileSync(path.join(ROOT, 'content', `${id}.json`), JSON.stringify(content, null, 2));
  fs.writeFileSync(recentFile, JSON.stringify([...recent, content.title].slice(-60)));
  console.log(`[plan] ${id}: "${content.title}"  visual=${visual.background}/${visual.midground}/${visual.hero}`);
  console.log(`[plan] script: ${content.script.join(' ')}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `id=${id}\n`);
}

main().catch((e) => { console.error(e); process.exit(1); });
