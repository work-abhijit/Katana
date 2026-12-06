// Groq as art director: writes the script AND the visual spec for any topic, then a second
// Groq pass fact-checks the script. Output: content/<id>.json (consumed by voice.js / render.js).
//
//   GROQ_API_KEY=... node scripts/plan.js --topic "why octopuses have three hearts"
//   GROQ_API_KEY=... node scripts/plan.js --area space        # Groq picks a topic in that area
//   GROQ_API_KEY=... node scripts/plan.js --area trending     # a science angle on a Google trend
//   GROQ_API_KEY=... node scripts/plan.js --format story --area trending   # Kit the fox acts it out
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const MODEL = process.env.KATANA_MODEL || 'openai/gpt-oss-120b';

// Must match the catalogue in scenes/painters.js
const BACKGROUNDS = ['tunnel', 'nebula', 'deep_ocean', 'circuit', 'horizon'];
const MIDGROUNDS = ['cells', 'bubbles', 'shards', 'rocks', 'hexgrid', 'particles'];
const HEROES = ['bacterium', 'virus', 'planet', 'atom', 'crystal', 'dna'];
// AndrewMultilingual drops the TTS stream on GitHub runners far more than the others, so it's not in the rotation.
const VOICES = ['en-US-ChristopherNeural', 'en-US-GuyNeural', 'en-US-EmmaMultilingualNeural', 'en-US-BrianMultilingualNeural'];

// Story format: must match scenes/story-sets.js and scenes/character.js
const SETTINGS = {
  street: 'city sidewalk with shops and buildings', store: 'supermarket aisle and checkout',
  railway: 'countryside railway track with a little train', kitchen: 'home kitchen with stove and fridge',
  park: 'park with trees and a bench', lab: 'science classroom with chalkboard and flasks',
};
const EXPRESSIONS = ['neutral', 'happy', 'surprised', 'worried', 'angry', 'thinking', 'smug'];
const PROPS = ['ticket', 'coins', 'car', 'train', 'phone', 'lightbulb', 'clock', 'question', 'chart', 'globe'];
const SHOTS = ['wide', 'medium', 'close'];

const TREND_RULES = (trends, recent) => `Today's trending searches (with a news headline each):
${trends}
Pick the ONE trend that leads most naturally to a surprising, well-established science or
curiosity fact (the science behind the weather, a sport, a machine, an animal, a place...).
Never pick politics, crime, deaths, disasters, private people, celebrity gossip or medical advice.
The script must not report the news itself (it may be wrong or change); open with the trend as
the hook, then explain the evergreen fact behind it. Avoid: ${recent || 'none'}.
Add "trend": the exact trend you picked.`;

const PLAN_PROMPT = (topic, area, recent, usedVisuals, trends) => `You are the writer and art director of a 15-20 second vertical science/curiosity short.
${topic ? `Topic: ${topic}` : trends ? TREND_RULES(trends, recent)
    : `Pick ONE surprising, well-established topic in the area: ${area}. Avoid: ${recent || 'none'}.`}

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
Pick parts that suit the topic's mood; they are stylised, so be creative rather than literal (a
history topic can use horizon + particles + crystal, a tech topic can use nebula + shards + atom).
${usedVisuals.length ? `These combinations were used recently; choose a DIFFERENT background/midground/hero combination: ${usedVisuals.join(', ')}` : ''}

Reply with JSON only:
{"title": "under 60 chars", "topic": "...",${trends ? ' "trend": "the trend you picked",' : ''} "script": ["sentence", "..."], "passCueWord": "...",
 "source": "the well-known source or body of evidence for the main claim",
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
{"title": "under 60 chars, a question", "topic": "...",${trends ? ' "trend": "the trend you picked",' : ''}
 "source": "the well-known source or body of evidence for the main claim",
 "beats": [{"text": "sentence", "setting": "...", "expression": "...", "prop": "..." or null, "shot": "..."}]}`;

const CHECK_PROMPT = (script) => `Fact-check this short video script. Flag any claim that is false, exaggerated,
disputed, or a number that is wrong or not well established. Then return a corrected script that keeps the same
structure (same number of sentences, each sentence keeping its role), removing or softening anything doubtful.
Removing a doubtful detail is better than adding qualifiers. Keep the length (${words(script)} words, within 10%),
short punchy spoken sentences, the first sentence still the hook, numbers spelled as words.

SCRIPT:
${script.map((s, i) => `${i + 1}. ${s}`).join('\n')}

Reply with JSON only: {"issues": ["..."], "script": ["sentence", "..."]}`;

const words = (script) => script.join(' ').split(/\s+/).filter(Boolean).length;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Google Trends daily RSS (no key). Returns "- trend: headline" lines, or '' if it can't be read.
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
    console.error(`[plan] could not read Google Trends (${e.message}); falling back to a science topic`);
    return '';
  }
}

// Free Groq tier: 8000 tokens/minute. Keep reasoning short, and on 429 wait as long as Groq asks.
let extras = { reasoning_effort: 'low', response_format: { type: 'json_object' }, max_completion_tokens: 1500 };
async function groq(prompt, temperature, maxTokens = 1500) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('GROQ_API_KEY is not set');
  const ATTEMPTS = 6;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let wait = 5000 * attempt;
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: MODEL, temperature, ...extras, ...(extras.max_completion_tokens ? { max_completion_tokens: maxTokens } : {}), messages: [{ role: 'user', content: prompt }] }),
      });
      if (!res.ok) {
        const body = await res.text();
        if (res.status === 429) {
          const hinted = Number(res.headers.get('retry-after')) * 1000 || Number((body.match(/try again in ([\d.]+)s/) || [])[1]) * 1000;
          wait = Math.min(65000, (hinted || 20000) + 1500);
        } else if (res.status === 400 && Object.keys(extras).length) {
          console.error('[plan] Groq rejected optional parameters; retrying without them');
          extras = {}; wait = 0;
        }
        throw new Error(`HTTP ${res.status}: ${body.slice(0, 160)}`);
      }
      const text = (await res.json()).choices[0].message.content.trim().replace(/^```(?:json)?|```$/gm, '').trim();
      return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    } catch (e) {
      console.error(`[plan] Groq attempt ${attempt} failed: ${e.message}`);
      if (attempt === ATTEMPTS) throw e;
      if (wait) { console.error(`[plan] waiting ${(wait / 1000).toFixed(0)}s`); await sleep(wait); }
    }
  }
}

// Unicode dashes/quotes from the model -> plain text that TTS and the caption font handle well.
const clean = (s) => String(s).replace(/\s*[–—]\s*/g, ', ').replace(/[‐-‒−]/g, '-')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'scene';

async function main() {
  const topic = arg('topic', '');
  const area = arg('area', 'science');
  const format = arg('format', 'fact') === 'story' ? 'story' : 'fact';
  const recentFile = path.join(ROOT, 'content', '.recent.json');
  const recent = fs.existsSync(recentFile) ? JSON.parse(fs.readFileSync(recentFile, 'utf8')) : [];

  const visFile = path.join(ROOT, 'content', '.recent-visuals.json');
  const usedVisuals = fs.existsSync(visFile) ? JSON.parse(fs.readFileSync(visFile, 'utf8')) : [];

  const trends = !topic && area === 'trending' ? await fetchTrends(process.env.KATANA_TRENDS_GEO || 'US') : '';
  if (format === 'story') return story(topic, area === 'trending' && !trends ? 'everyday life' : area, recent, recentFile, trends);
  const plan = await groq(PLAN_PROMPT(topic, area === 'trending' && !trends ? 'science' : area,
    recent.slice(-20).join('; '), usedVisuals.slice(-8), trends), 0.9);
  if (plan.trend) console.log(`[plan] trend picked: ${plan.trend}`);
  if (!Array.isArray(plan.script) || plan.script.length < 2) throw new Error('Groq returned no usable script');

  const check = await groq(CHECK_PROMPT(plan.script), 0.1);
  if (Array.isArray(check.script) && check.script.length >= 2) plan.script = check.script;
  plan.script = plan.script.map(clean).filter(Boolean);
  plan.title = clean(plan.title || '');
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
  // Groq still repeats itself sometimes: if this exact combo was used recently, vary it ourselves.
  const combo = () => `${visual.background}/${visual.midground}/${visual.hero}`;
  const pick = (list, not) => { const opts = list.filter((x) => x !== not); return opts[Math.floor(Math.random() * opts.length)]; };
  for (let tries = 0; usedVisuals.slice(-8).includes(combo()) && tries < 10; tries++) {
    visual.midground = pick(MIDGROUNDS, visual.midground);
    visual.hero = pick(HEROES, visual.hero);
  }
  const cueOk = plan.passCueWord && plan.script.join(' ').toLowerCase().includes(String(plan.passCueWord).toLowerCase());
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const baseId = `${slug(plan.title || plan.topic || topic || area)}-${stamp}`;
  let id = baseId;
  for (let k = 2; fs.existsSync(path.join(ROOT, 'content', `${id}.json`)); k++) id = `${baseId}-${k}`;
  const content = {
    id, scene: 'engine.html', title: String(plan.title || '').slice(0, 90), topic: plan.topic || topic,
    voice: VOICES[Math.floor(Math.random() * VOICES.length)], rate: '+4%', pitch: '+0Hz',
    passCueWord: cueOk ? plan.passCueWord : '', seed: Math.floor(Math.random() * 1e6),
    source: plan.source || '', trend: plan.trend || '', factCheckIssues: issues, script: plan.script, visual,
  };
  fs.writeFileSync(path.join(ROOT, 'content', `${id}.json`), JSON.stringify(content, null, 2));
  fs.writeFileSync(recentFile, JSON.stringify([...recent, content.title].slice(-60)));
  fs.writeFileSync(visFile, JSON.stringify([...usedVisuals, combo()].slice(-20)));
  console.log(`[plan] ${id}: "${content.title}"  visual=${visual.background}/${visual.midground}/${visual.hero}`);
  console.log(`[plan] script: ${content.script.join(' ')}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `id=${id}\n`);
}

// Story format: Kit acts the script out, one beat per sentence (scenes/story.html).
async function story(topic, area, recent, recentFile, trends) {
  const plan = await groq(STORY_PROMPT(topic, area, recent.slice(-20).join('; '), trends), 0.9, 3000);
  if (plan.trend) console.log(`[plan] trend picked: ${plan.trend}`);
  const raw = (Array.isArray(plan.beats) ? plan.beats : []).filter((b) => b && String(b.text || '').trim());
  if (raw.length < 4) throw new Error('Groq returned no usable story');

  // Fact-check keeps the sentence count, so the corrected lines map back onto the beats by index.
  const check = await groq(CHECK_PROMPT(raw.map((b) => b.text)) +
    '\nThe character is Kit, a fox: refer to Kit by name only, never "he", "his", "him", "she" or "her".', 0.1, 2500);
  const fixed = Array.isArray(check.script) && check.script.length === raw.length ? check.script : null;
  if (Array.isArray(check.script) && !fixed) console.error('[plan] fact-check changed the sentence count; keeping the original lines');
  const issues = Array.isArray(check.issues) ? check.issues : [];
  console.log(`[plan] fact-check: ${issues.length ? issues.join(' | ') : 'no issues raised'}`);

  const one = (v, list, def) => (list.includes(v) ? v : def);
  const beats = raw.map((b, i) => ({
    text: clean(fixed ? fixed[i] : b.text),
    setting: one(b.setting, Object.keys(SETTINGS), 'street'),
    expression: one(b.expression, EXPRESSIONS, 'neutral'),
    prop: one(b.prop, PROPS, null),
    shot: one(b.shot, SHOTS, i === 0 ? 'close' : 'medium'),
  })).filter((b) => b.text);
  const title = clean(plan.title || '');
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const baseId = `${slug(title || plan.topic || topic || area)}-${stamp}`;
  let id = baseId;
  for (let k = 2; fs.existsSync(path.join(ROOT, 'content', `${id}.json`)); k++) id = `${baseId}-${k}`;
  const content = {
    id, scene: 'story.html', format: 'story', title: title.slice(0, 90), topic: plan.topic || topic,
    voice: VOICES[Math.floor(Math.random() * VOICES.length)], rate: '+6%', pitch: '+0Hz',
    seed: Math.floor(Math.random() * 1e6), source: plan.source || '', trend: plan.trend || '',
    factCheckIssues: issues, script: beats.map((b) => b.text), beats,
  };
  fs.writeFileSync(path.join(ROOT, 'content', `${id}.json`), JSON.stringify(content, null, 2));
  fs.writeFileSync(recentFile, JSON.stringify([...recent, content.title].slice(-60)));
  console.log(`[plan] ${id}: "${content.title}"  ${beats.length} beats, ${words(content.script)} words, settings ${[...new Set(beats.map((b) => b.setting))].join('/')}`);
  beats.forEach((b, i) => console.log(`[plan]  ${i + 1}. [${b.setting} ${b.expression} ${b.prop || '-'} ${b.shot}] ${b.text}`));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `id=${id}\n`);
}

main().catch((e) => { console.error(e); process.exit(1); });
