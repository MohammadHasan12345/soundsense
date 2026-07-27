/**
 * Build-time data pipeline for SoundSense.
 *
 * Downloads the CMU Pronouncing Dictionary and a word-frequency list, then
 * emits a pre-processed, frequency-ordered subset as JSON.
 *
 * The full CMU dictionary is ~134k words. The confusion engine only cares
 * about words that actually show up in conversation, so we keep the most
 * common ~10k plus a hand-picked list of words that carry meaning when
 * misheard (contractions, numbers, directions).
 *
 *   node scripts/build-dict.mjs
 *
 * Output: public/cmudict.json  -> { "hello": ["HH","AH","L","OW"], ... }
 * Keys are written in descending frequency order, so Object.keys() index
 * doubles as a frequency rank at runtime.
 */

import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const CMU_URL =
  'https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict';
const FREQ_URL =
  'https://raw.githubusercontent.com/first20hours/google-10000-english/master/google-10000-english-usa.txt';

const TARGET_WORDS = 10000;

/**
 * Everyday words that are disastrous to mishear but that the raw frequency
 * list either omits (contractions) or ranks oddly. Force-included, and slotted
 * in at a realistic rank so the confusion engine treats them as common.
 */
const HIGH_STAKES = [
  // negations — the single highest-stakes confusion class
  "can't", "won't", "don't", "doesn't", "didn't", "isn't", "aren't", "wasn't",
  "weren't", "haven't", "hasn't", "hadn't", "shouldn't", "wouldn't", "couldn't",
  "mustn't", "ain't", "cannot",
  // teen/ty numbers — the classic clinical example
  'thirteen', 'thirty', 'fourteen', 'forty', 'fifteen', 'fifty', 'sixteen',
  'sixty', 'seventeen', 'seventy', 'eighteen', 'eighty', 'nineteen', 'ninety',
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight',
  'nine', 'ten', 'eleven', 'twelve', 'hundred', 'thousand', 'million',
  // dosage / medical
  'dose', 'doses', 'pill', 'pills', 'milligram', 'milligrams', 'daily',
  'twice', 'once', 'teaspoon', 'tablespoon',
  // time & direction
  'today', 'tomorrow', 'tonight', 'yesterday', 'noon', 'midnight',
  'left', 'right', 'north', 'south', 'east', 'west', 'stop', 'go',
];

/** Rank to slot HIGH_STAKES words in at, if the frequency list omits them. */
const HIGH_STAKES_RANK = 1200;

/**
 * Textbook minimal pairs. Worth having in the dictionary so the engine can
 * demonstrate the mechanism, but genuinely uncommon — they get appended at
 * the rare end so they never outrank real conversational vocabulary.
 */
const MINIMAL_PAIRS = [
  'thin', 'sin', 'fin', 'shin', 'tin', 'pin', 'bin', 'win', 'kin', 'chin',
  'thigh', 'sigh', 'tie', 'pie', 'buy', 'fie', 'high', 'lie', 'my', 'nigh',
  'sick', 'thick', 'tick', 'pick', 'kick', 'lick', 'mesh', 'mess',
  'path', 'pass', 'pat', 'pack', 'bath', 'bass', 'bat', 'back',
  'mouth', 'mouse', 'south', 'sows', 'both', 'boat', 'bowl',
  'free', 'three', 'tree', 'she', 'sea', 'see', 'tea', 'key', 'knee', 'fee',
  'thumb', 'some', 'sum', 'dumb', 'come', 'gum', 'thought', 'sought',
  'fought', 'taught', 'caught', 'bought', 'walk', 'work', 'talk',
];

async function fetchText(url) {
  process.stdout.write(`  fetching ${url}\n`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.text();
}

/** `hello HH AH0 L OW1  # comment` -> ["hello", ["HH","AH","L","OW"]] */
function parseCmuLine(line) {
  const withoutComment = line.split('#')[0].trim();
  if (!withoutComment) return null;

  const parts = withoutComment.split(/\s+/);
  const rawWord = parts[0];

  // Skip alternate pronunciations: `read(2) R EH1 D`
  if (rawWord.includes('(')) return null;

  const word = rawWord.toLowerCase();
  // Strip stress markers (AH0 -> AH) and drop anything non-alphabetic
  const phonemes = parts.slice(1).map((p) => p.replace(/\d/g, '').toUpperCase());
  if (phonemes.length === 0) return null;

  return [word, phonemes];
}

async function main() {
  console.log('SoundSense — building pronunciation data');

  const [cmuRaw, freqRaw] = await Promise.all([
    fetchText(CMU_URL),
    fetchText(FREQ_URL),
  ]);

  /** @type {Map<string, string[]>} */
  const fullDict = new Map();
  for (const line of cmuRaw.split('\n')) {
    const entry = parseCmuLine(line);
    if (entry) fullDict.set(entry[0], entry[1]);
  }
  console.log(`  parsed ${fullDict.size.toLocaleString()} CMU entries`);

  const freqOrder = freqRaw
    .split('\n')
    .map((w) => w.trim().toLowerCase())
    .filter(Boolean);
  console.log(`  frequency list: ${freqOrder.length.toLocaleString()} words`);

  // Start from the frequency list, keeping only words CMU can pronounce.
  /** @type {string[]} */
  const ordered = [];
  const included = new Set();
  for (const word of freqOrder) {
    if (ordered.length >= TARGET_WORDS) break;
    if (included.has(word) || !fullDict.has(word)) continue;
    // Single letters other than a/i are usually list artifacts
    if (word.length === 1 && !'ai'.includes(word)) continue;
    ordered.push(word);
    included.add(word);
  }

  // Slot the high-stakes words in at a realistic position, and park the
  // textbook minimal pairs at the rare end.
  const insertAt = Math.min(HIGH_STAKES_RANK, ordered.length);
  const highStakesExtras = HIGH_STAKES.filter(
    (w) => !included.has(w) && fullDict.has(w)
  );
  ordered.splice(insertAt, 0, ...highStakesExtras);
  highStakesExtras.forEach((w) => included.add(w));

  const minimalExtras = MINIMAL_PAIRS.filter(
    (w) => !included.has(w) && fullDict.has(w)
  );
  ordered.push(...minimalExtras);
  minimalExtras.forEach((w) => included.add(w));

  /** @type {Record<string, string[]>} */
  const out = {};
  for (const word of ordered) out[word] = fullDict.get(word);

  const missing = [...HIGH_STAKES, ...MINIMAL_PAIRS].filter((w) => !out[w]);
  if (missing.length) {
    console.warn(`  ! not found in CMU dict: ${missing.join(', ')}`);
  }

  const outDir = path.join(process.cwd(), 'public');
  await mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, 'cmudict.json');
  await writeFile(outPath, JSON.stringify(out), 'utf8');

  const kb = Math.round(JSON.stringify(out).length / 1024);
  console.log(
    `  wrote ${Object.keys(out).length.toLocaleString()} words to public/cmudict.json (${kb} KB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
