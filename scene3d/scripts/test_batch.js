// Unit tests for Katana batch tracking, deduplication, metadata formatting, and hook checks.
// Run: node scripts/test_batch.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { loadAvoidList, normalizeHashtags, BANNED_OPENERS } = require('./plan');
const { readTracker, writeTracker, formatScriptTxt, formatMetadataTxt, isDuplicatePremise, loadManifest, seedTrackerFromManifest } = require('./batch');

function runTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'katana-batch-test-'));
  try {
    // 1. tracker.csv roundtrip with commas and quotes
    const csvPath = path.join(tmpDir, 'tracker.csv');
    const rows = [
      {
        ID: '02_chola-navy',
        Title: 'Chola Navy Secret, 1000 Years Ago',
        Core_Premise: 'How Rajendra Chola built a blue-water navy "before Europe".',
        Status: 'SCRIPTED',
        Retries: 0,
        File_Path: '/tmp/02_chola-navy.mp4',
      },
      {
        ID: '01_ashoka-pillar',
        Title: 'Rust-Proof Pillar in Delhi',
        Core_Premise: 'Why the Mehrauli Iron Pillar has not rusted in 1600 years.',
        Status: 'DONE',
        Retries: 1,
        File_Path: '/tmp/01_ashoka-pillar.mp4',
      },
    ];
    writeTracker(csvPath, rows);
    const loaded = readTracker(csvPath);
    assert.strictEqual(loaded.length, 2);
    assert.strictEqual(loaded[0].ID, '01_ashoka-pillar');
    assert.strictEqual(loaded[1].Title, 'Chola Navy Secret, 1000 Years Ago');
    assert.strictEqual(loaded[1].Core_Premise, 'How Rajendra Chola built a blue-water navy "before Europe".');
    assert.strictEqual(loaded[0].Retries, 1);

    // 2. Deduplication via loadAvoidList + isDuplicatePremise
    const avoid = loadAvoidList(null, csvPath);
    assert(avoid.includes('Rust-Proof Pillar in Delhi'));
    assert(avoid.includes('How Rajendra Chola built a blue-water navy "before Europe".'));

    assert.strictEqual(
      isDuplicatePremise({ title: 'Rust-Proof Pillar in Delhi', corePremise: 'Something else' }, loaded),
      true
    );
    assert.strictEqual(
      isDuplicatePremise({ title: 'New Title', corePremise: 'Why the Mehrauli Iron Pillar has not rusted for 1600 years' }, loaded),
      true
    );
    assert.strictEqual(
      isDuplicatePremise({ title: 'Nalanda Library Fire', corePremise: 'How Nalanda manuscripts survived across Tibet and Nepal.' }, loaded),
      false
    );

    // 3. Hashtags normalization (5-8 targeted tags)
    const tags = normalizeHashtags(['#IndianHistory', 'AncientIndia', '#Facts'], 'Indian history', 'hinglish');
    assert(tags.length >= 5 && tags.length <= 8);
    assert(tags.every((t) => t.startsWith('#')));

    // 4. Script & Metadata formatting
    const sampleContent = {
      id: '01_ashoka-pillar',
      youtubeTitle: '1600 Saal Purana Lohe Ka Raaz!',
      niche: 'Indian history',
      lang: 'hinglish',
      corePremise: 'Why the Mehrauli Iron Pillar never rusted.',
      hook: 'Dilli ke is pillar par ek bhi daag nahi hai.',
      source: 'IIT Kanpur metallurgical studies',
      instagramCaption: 'Comment karo agar aapne Qutub Complex dekha hai!',
      hashtags: tags,
      beats: [
        { setting: 'fort', expression: 'surprised', prop: 'question', shot: 'close', text: 'Dilli ke is pillar par ek bhi daag nahi hai.' },
      ],
    };
    const sTxt = formatScriptTxt(sampleContent);
    assert(sTxt.includes('CORE_PREMISE: Why the Mehrauli Iron Pillar never rusted.'));
    assert(sTxt.includes('[fort | surprised | question | close]'));

    const mTxt = formatMetadataTxt(sampleContent);
    assert(mTxt.includes('YOUTUBE_SHORTS_TITLE:\n1600 Saal Purana Lohe Ka Raaz!'));
    assert(mTxt.includes('INSTAGRAM_CAPTION:\nComment karo agar aapne Qutub Complex dekha hai!'));
    assert(mTxt.includes(`HASHTAGS (${tags.length}):`));

    // 5. Banned generic openers check
    assert.strictEqual(BANNED_OPENERS.some((rx) => rx.test('Did you know Delhi has a pillar?')), true);
    assert.strictEqual(BANNED_OPENERS.some((rx) => rx.test('Kya aapko pata hai yeh raaz?')), true);
    assert.strictEqual(BANNED_OPENERS.some((rx) => rx.test('1600 saal mein ek baar bhi zang nahi laga.')), false);

    // 6. Manifest ingestion & tracker seeding (indian-50.json)
    const manifestPath = path.join(__dirname, '..', 'manifests', 'indian-50.json');
    const manifest = loadManifest(manifestPath);
    assert.strictEqual(manifest.length, 50);
    assert.strictEqual(manifest[0].videoId, '01_ramesses_black_pepper');
    assert.strictEqual(manifest[49].videoId, '50_doorway_effect_memory');
    const manifestCsv = path.join(tmpDir, 'manifest_tracker.csv');
    const seeded = seedTrackerFromManifest(manifest, manifestCsv, path.join(tmpDir, 'videos'));
    assert.strictEqual(seeded.length, 50);
    assert.strictEqual(readTracker(manifestCsv).length, 50);

    console.log('[test_batch] All assertions passed!');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests();
