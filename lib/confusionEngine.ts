import type { HearingProfile } from './audiogram';
import type { LoadedDict } from './cmuDict';
import { normalizeWord } from './cmuDict';
import {
  PHONEME_FREQUENCIES,
  RISK_THRESHOLD,
  bandsOverlap,
  phonemeRisk,
  riskyPhonemes,
} from './phonemes';

export type ConfusionKind = 'substitution' | 'deletion' | 'curated';

export type ConfusablePair = {
  /** The word that was actually said. */
  word1: string;
  /** What this listener's ears might deliver instead. */
  word2: string;
  /** The sound in word1 that carries the distinction. */
  differingPhoneme: string;
  /** What it turns into in word2 — null when the sound is simply dropped. */
  otherPhoneme: string | null;
  kind: ConfusionKind;
  /** 0 to 1: how likely this listener is to miss the distinction. */
  risk: number;
  /** Index of differingPhoneme within word1's pronunciation, when known. */
  position: number;
  /** Coaching copy for curated pairs. */
  note?: string;
  sayInstead?: string;
};

export type ConfusionModel = {
  /** Every surviving pair, worst-first. Both directions are present. */
  pairs: ConfusablePair[];
  /** Fast lookup for live captioning: spoken word -> its confusions. */
  byWord: Map<string, ConfusablePair[]>;
  /** Deduplicated, one row per unordered pair — for display. */
  unique: ConfusablePair[];
  riskyPhonemes: string[];
};

/* ------------------------------------------------------------------ */
/* Curated classics                                                    */
/*                                                                     */
/* Some of the highest-stakes confusions in English don't fall out of  */
/* a single-phoneme edit — "fifteen"/"fifty" hinges on an unstressed   */
/* final syllable, "doesn't"/"does" on a whole cluster. Audiologists   */
/* test these by hand, so we encode them by hand too.                  */
/* ------------------------------------------------------------------ */

type CuratedEntry = {
  word1: string;
  word2: string;
  /** Any of these being at risk is enough to surface the pair. */
  phonemes: string[];
  note: string;
  sayInstead?: string;
};

const CURATED: CuratedEntry[] = [
  // Numbers — the classic teen/ty collapse
  { word1: 'fifteen', word2: 'fifty', phonemes: ['T', 'N'], note: 'The final -n and the stress are what separate these.', sayInstead: 'one-five / five-zero' },
  { word1: 'fourteen', word2: 'forty', phonemes: ['T', 'N'], note: 'The final -n and the stress are what separate these.', sayInstead: 'one-four / four-zero' },
  { word1: 'thirteen', word2: 'thirty', phonemes: ['T', 'N', 'TH'], note: 'The final -n and the stress are what separate these.', sayInstead: 'one-three / three-zero' },
  { word1: 'sixteen', word2: 'sixty', phonemes: ['T', 'N', 'S'], note: 'The final -n and the stress are what separate these.', sayInstead: 'one-six / six-zero' },
  { word1: 'seventeen', word2: 'seventy', phonemes: ['T', 'N'], note: 'The final -n and the stress are what separate these.', sayInstead: 'one-seven / seven-zero' },
  { word1: 'eighteen', word2: 'eighty', phonemes: ['T', 'N'], note: 'The final -n and the stress are what separate these.', sayInstead: 'one-eight / eight-zero' },
  { word1: 'nineteen', word2: 'ninety', phonemes: ['T', 'N'], note: 'The final -n and the stress are what separate these.', sayInstead: 'one-nine / nine-zero' },

  // Negations — mishearing these inverts the sentence
  { word1: "doesn't", word2: 'does', phonemes: ['T', 'N', 'Z'], note: 'The whole negative ending can vanish.', sayInstead: 'does not' },
  { word1: "didn't", word2: 'did', phonemes: ['T', 'N'], note: 'The whole negative ending can vanish.', sayInstead: 'did not' },
  { word1: "wasn't", word2: 'was', phonemes: ['T', 'N', 'Z'], note: 'The whole negative ending can vanish.', sayInstead: 'was not' },
  { word1: "isn't", word2: 'is', phonemes: ['T', 'N', 'Z'], note: 'The whole negative ending can vanish.', sayInstead: 'is not' },
  { word1: "wouldn't", word2: 'would', phonemes: ['T', 'N'], note: 'The whole negative ending can vanish.', sayInstead: 'would not' },
  { word1: "shouldn't", word2: 'should', phonemes: ['T', 'N'], note: 'The whole negative ending can vanish.', sayInstead: 'should not' },
  { word1: "couldn't", word2: 'could', phonemes: ['T', 'N'], note: 'The whole negative ending can vanish.', sayInstead: 'could not' },
  { word1: "haven't", word2: 'have', phonemes: ['T', 'N', 'V'], note: 'The whole negative ending can vanish.', sayInstead: 'have not' },
  { word1: "hasn't", word2: 'has', phonemes: ['T', 'N', 'Z'], note: 'The whole negative ending can vanish.', sayInstead: 'has not' },
  { word1: "won't", word2: 'want', phonemes: ['T', 'OW', 'AA'], note: 'Opposite meanings, nearly identical envelope.', sayInstead: 'will not' },
  { word1: "can't", word2: 'can', phonemes: ['T'], note: 'The final t is the only difference — and it is the quietest sound in the sentence.', sayInstead: 'cannot' },
  { word1: "don't", word2: 'do', phonemes: ['T', 'N'], note: 'The negative rides entirely on the ending.', sayInstead: 'do not' },
];

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

const MASK = '*';

/**
 * Blend of the two risks. The listener has to fail on the *distinction*, so a
 * pair is only as dangerous as the sound that survives — but we weight the
 * worse of the two more heavily, because a lost sound usually drags the
 * comparison with it.
 */
function pairRisk(a: number, b: number): number {
  return Math.max(a, b) * 0.65 + Math.min(a, b) * 0.35;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export type BuildOptions = {
  /** Only consider the N most common words. Lower = faster, more relevant. */
  vocabularyLimit?: number;
  riskThreshold?: number;
};

export function buildConfusionModel(
  profile: HearingProfile,
  loaded: LoadedDict,
  options: BuildOptions = {}
): ConfusionModel {
  const { vocabularyLimit = 9999, riskThreshold = RISK_THRESHOLD } = options;

  const risky = new Set(riskyPhonemes(profile, riskThreshold));
  const riskCache = new Map<string, number>();
  const riskOf = (p: string): number => {
    let cached = riskCache.get(p);
    if (cached === undefined) {
      cached = phonemeRisk(p, profile);
      riskCache.set(p, cached);
    }
    return cached;
  };

  const words = loaded.words.slice(0, vocabularyLimit);
  const dict = loaded.dict;

  // Exact pronunciation -> words that share it (needed for deletion lookups)
  const byPronunciation = new Map<string, string[]>();
  // One-position-masked pronunciation -> candidate slots (substitution pairs)
  const byMask = new Map<string, { word: string; i: number }[]>();

  for (const word of words) {
    const phonemes = dict[word];
    if (!phonemes || phonemes.length === 0) continue;

    const key = phonemes.join(' ');
    const bucket = byPronunciation.get(key);
    if (bucket) bucket.push(word);
    else byPronunciation.set(key, [word]);

    for (let i = 0; i < phonemes.length; i++) {
      const masked = phonemes.slice();
      masked[i] = MASK;
      const mKey = masked.join(' ');
      const slot = byMask.get(mKey);
      if (slot) slot.push({ word, i });
      else byMask.set(mKey, [{ word, i }]);
    }
  }

  const seen = new Set<string>();
  const pairs: ConfusablePair[] = [];

  const push = (pair: ConfusablePair) => {
    // Direction matters here: byWord is keyed on the word that was *spoken*,
    // so "can't -> can" and "can -> can't" are both worth keeping.
    const key = `${pair.word1}>${pair.word2}#${pair.differingPhoneme}#${pair.otherPhoneme ?? '-'}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push(pair);
  };

  /* --- substitutions: two real words differing at exactly one slot ---- */
  for (const slots of byMask.values()) {
    if (slots.length < 2) continue;

    for (let a = 0; a < slots.length; a++) {
      for (let b = a + 1; b < slots.length; b++) {
        const wordA = slots[a].word;
        const wordB = slots[b].word;
        if (wordA === wordB) continue;

        const pA = dict[wordA][slots[a].i];
        const pB = dict[wordB][slots[b].i];
        if (pA === pB) continue;

        const infoA = PHONEME_FREQUENCIES[pA];
        const infoB = PHONEME_FREQUENCIES[pB];
        if (!infoA || !infoB) continue;

        // A vowel never gets mistaken for a consonant — the confusion has to
        // live inside one acoustic neighbourhood to be plausible.
        if (infoA.type !== infoB.type) continue;
        if (!bandsOverlap(pA, pB)) continue;
        if (!risky.has(pA) && !risky.has(pB)) continue;

        const risk = pairRisk(riskOf(pA), riskOf(pB));
        push({
          word1: wordA, word2: wordB,
          differingPhoneme: pA, otherPhoneme: pB,
          kind: 'substitution', risk, position: slots[a].i,
        });
        push({
          word1: wordB, word2: wordA,
          differingPhoneme: pB, otherPhoneme: pA,
          kind: 'substitution', risk, position: slots[b].i,
        });
      }
    }
  }

  /* --- deletions: a quiet sound falls off and leaves another word ---- */
  for (const word of words) {
    const phonemes = dict[word];
    if (!phonemes || phonemes.length < 2) continue;

    for (let i = 0; i < phonemes.length; i++) {
      const p = phonemes[i];
      if (!risky.has(p)) continue;
      const info = PHONEME_FREQUENCIES[p];
      if (!info || info.type !== 'consonant') continue;

      const reduced = phonemes.slice(0, i).concat(phonemes.slice(i + 1)).join(' ');
      const matches = byPronunciation.get(reduced);
      if (!matches) continue;

      for (const other of matches) {
        if (other === word) continue;
        const risk = riskOf(p);
        push({
          word1: word, word2: other,
          differingPhoneme: p, otherPhoneme: null,
          kind: 'deletion', risk, position: i,
        });
        push({
          word1: other, word2: word,
          differingPhoneme: p, otherPhoneme: null,
          kind: 'deletion', risk, position: i,
        });
      }
    }
  }

  /* --- curated classics ---------------------------------------------- */
  for (const entry of CURATED) {
    const trigger = entry.phonemes
      .filter((p) => risky.has(p))
      .sort((a, b) => riskOf(b) - riskOf(a))[0];
    if (!trigger) continue;

    const risk = Math.min(1, riskOf(trigger) + 0.1);
    push({
      word1: entry.word1, word2: entry.word2,
      differingPhoneme: trigger, otherPhoneme: null,
      kind: 'curated', risk, position: -1,
      note: entry.note, sayInstead: entry.sayInstead,
    });
    push({
      word1: entry.word2, word2: entry.word1,
      differingPhoneme: trigger, otherPhoneme: null,
      kind: 'curated', risk, position: -1,
      note: entry.note, sayInstead: entry.sayInstead,
    });
  }

  /* --- rank ----------------------------------------------------------- */
  const rankOf = (w: string) => loaded.rank.get(w) ?? loaded.words.length;
  const commonness = (p: ConfusablePair) => rankOf(p.word1) + rankOf(p.word2);

  // "the"/"a" and "is"/"it" genuinely do collapse together — but mishearing
  // grammatical glue almost never changes what a sentence means, and a list
  // led by function words buries the confusions that actually cost people
  // something. Push them below everything else at the same risk.
  const GLUE_RANK = 60;
  const isGlue = (p: ConfusablePair) =>
    p.kind !== 'curated' &&
    rankOf(p.word1) < GLUE_RANK &&
    rankOf(p.word2) < GLUE_RANK;

  // Bucket the risk before sorting so that among roughly-equally-dangerous
  // pairs, the everyday ones rise. "thin/in" matters more than "thigh/nigh".
  const bucket = (r: number) => Math.round(r * 20);

  pairs.sort((a, b) => {
    if (bucket(b.risk) !== bucket(a.risk)) return bucket(b.risk) - bucket(a.risk);
    if (isGlue(a) !== isGlue(b)) return isGlue(a) ? 1 : -1;
    // Curated entries are hand-picked as high-stakes; let them lead ties.
    if (a.kind !== b.kind) {
      if (a.kind === 'curated') return -1;
      if (b.kind === 'curated') return 1;
    }
    return commonness(a) - commonness(b);
  });

  const byWord = new Map<string, ConfusablePair[]>();
  for (const pair of pairs) {
    const bucket = byWord.get(pair.word1);
    if (bucket) bucket.push(pair);
    else byWord.set(pair.word1, [pair]);
  }

  const uniqueSeen = new Set<string>();
  const unique: ConfusablePair[] = [];
  for (const pair of pairs) {
    const key = pairKey(pair.word1, pair.word2);
    if (uniqueSeen.has(key)) continue;
    uniqueSeen.add(key);
    unique.push(pair);
  }

  return { pairs, byWord, unique, riskyPhonemes: [...risky] };
}

/** The single most dangerous confusion for a spoken word, if any. */
export function lookupConfusion(
  model: ConfusionModel,
  spoken: string
): ConfusablePair | null {
  const word = normalizeWord(spoken);
  if (!word) return null;
  const bucket = model.byWord.get(word);
  if (!bucket || bucket.length === 0) return null;
  return bucket[0];
}

/** All confusions for a word, worst-first. */
export function lookupAllConfusions(
  model: ConfusionModel,
  spoken: string
): ConfusablePair[] {
  const word = normalizeWord(spoken);
  if (!word) return [];
  return model.byWord.get(word) ?? [];
}
