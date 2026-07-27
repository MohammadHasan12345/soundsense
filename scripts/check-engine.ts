/**
 * Sanity check for the confusion engine, run outside the browser.
 *
 *   npm run check:engine
 *
 * Prints timing plus the top confusions for each preset hearing profile, so
 * you can eyeball whether the output actually looks like something a person
 * with that audiogram would struggle with.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { PRESET_PROFILES } from '../lib/audiogram';
import { buildConfusionModel } from '../lib/confusionEngine';
import type { LoadedDict } from '../lib/cmuDict';
import { rankPhonemes } from '../lib/phonemes';

const raw = readFileSync(
  path.join(process.cwd(), 'public', 'cmudict.json'),
  'utf8'
);
const dict = JSON.parse(raw) as Record<string, string[]>;
const words = Object.keys(dict);
const rank = new Map<string, number>();
words.forEach((w, i) => rank.set(w, i));
const loaded: LoadedDict = { dict, rank, words };

console.log(`dictionary: ${words.length} words\n`);

for (const [key, profile] of Object.entries(PRESET_PROFILES)) {
  const start = performance.now();
  const model = buildConfusionModel(profile, loaded);
  const ms = Math.round(performance.now() - start);

  const lost = rankPhonemes(profile)
    .filter((p) => p.risk > 0.5)
    .map((p) => `${p.info.label}(${p.risk.toFixed(2)})`)
    .join(' ');

  console.log(`=== ${profile.label}  [${key}]`);
  console.log(`    built in ${ms}ms — ${model.unique.length} unique pairs`);
  console.log(`    sounds at risk: ${lost || '(none)'}`);
  console.log('    top pairs:');
  for (const p of model.unique.slice(0, 12)) {
    const arrow = p.otherPhoneme ? `${p.differingPhoneme}->${p.otherPhoneme}` : `-${p.differingPhoneme}`;
    console.log(
      `      ${p.word1.padEnd(12)} vs ${p.word2.padEnd(12)} ${arrow.padEnd(10)} ${p.kind.padEnd(12)} risk ${p.risk.toFixed(2)}`
    );
  }

  const probes = ['fifteen', "can't", 'sixty', 'thin', 'walk', 'dose'];
  const found = probes
    .map((w) => {
      const hit = model.byWord.get(w)?.[0];
      return hit ? `${w}->${hit.word2}` : `${w}:—`;
    })
    .join('  ');
  console.log(`    probes: ${found}\n`);
}
