import type { HearingProfile } from './audiogram';
import { phonemeRisk, RISK_THRESHOLD } from './phonemes';

/**
 * The other half of the product.
 *
 * The same phoneme risk scores that tell a deaf user which words to watch also
 * tell the *hearing* person how to speak so those words stop being a problem.
 * Accessibility isn't something you install on a disabled person — half of
 * this conversation is happening in someone else's mouth.
 */

export type SpeakerTip = {
  id: string;
  /** Short imperative headline. */
  title: string;
  /** Why, in one sentence, grounded in this specific listener's hearing. */
  body: string;
  /** Concrete swap, when there is one. */
  instead?: { avoid: string; say: string };
  /** Which sound drove this tip — used to sort by severity. */
  phonemes: string[];
};

type TipRule = {
  id: string;
  /** Fires when any of these sounds is at risk. */
  phonemes: string[];
  title: string;
  body: string;
  instead?: { avoid: string; say: string };
};

const RULES: TipRule[] = [
  {
    id: 'plurals',
    phonemes: ['S', 'Z'],
    title: 'Say the number, not just the plural',
    body: 'The s that marks a plural or a possessive lives at the very top of the frequency range — one of the first sounds to go. "Cat" and "cats" arrive identical.',
    instead: { avoid: 'Bring the files', say: 'Bring both files' },
  },
  {
    id: 'teens',
    phonemes: ['T', 'F', 'TH', 'N'],
    title: 'Break numbers into digits',
    body: '"Fifteen" and "fifty" differ only in an unstressed ending. Reading digits out separately removes the guess entirely.',
    instead: { avoid: 'Fifteen minutes', say: 'One-five minutes' },
  },
  {
    id: 'negation-t',
    phonemes: ['T'],
    title: 'Never contract a negative',
    body: 'The final t in "can\'t" is the quietest sound in the sentence, and it is the only thing separating it from "can". Mishearing it inverts what you said.',
    instead: { avoid: "I can't make it", say: 'I cannot make it' },
  },
  {
    id: 'negation-n',
    phonemes: ['N', 'M', 'NG'],
    title: 'Spell out the negative',
    body: 'The nasal ending that carries "don\'t" and "isn\'t" sits low in the frequency range, exactly where this listener loses ground.',
    instead: { avoid: "That doesn't work", say: 'That does not work' },
  },
  {
    id: 'th',
    phonemes: ['TH', 'DH'],
    title: 'Watch the th words',
    body: 'The th sound is the quietest consonant in English and the highest in frequency — for this listener it is effectively silent. "Thin" arrives as "in", "three" as "free".',
    instead: { avoid: 'Three of them', say: 'Number three, of them' },
  },
  {
    id: 'f-v',
    phonemes: ['F', 'V'],
    title: 'F and v need context',
    body: 'These land in the same faint high band. "Vault" and "fault", "leaf" and "leave" are the same word to these ears unless the sentence disambiguates.',
  },
  {
    id: 'sibilants',
    phonemes: ['SH', 'CH', 'JH', 'ZH'],
    title: 'Sh, ch and j blur together',
    body: 'These crowd into one narrow high-frequency band. When one is lost the others go with it — "chip", "ship" and "jib" collapse into each other.',
  },
  {
    id: 'stops',
    phonemes: ['P', 'K', 'T'],
    title: 'Hard consonants are near-silent here',
    body: 'P, t and k carry almost no energy — they are bursts of air, not tone. Slowing down gives each one room to register.',
  },
  {
    id: 'h',
    phonemes: ['HH'],
    title: 'Words can lose their opening',
    body: 'The h at the start of a word is faint enough that "has" arrives as "as" and "heart" as "art". Lead with the noun when it matters.',
  },
  {
    id: 'lowfreq',
    phonemes: ['M', 'N', 'W', 'UW', 'AA'],
    title: 'Low sounds are what get lost here',
    body: 'Unusually, this listener loses the low end rather than the high. Vowel colour and nasals blur, so the shape of a word matters more than its consonants — lower your pitch less, not more.',
  },
];

const ALWAYS: SpeakerTip[] = [
  {
    id: 'face',
    title: 'Face them while you talk',
    body: 'Lip-reading fills in exactly the consonants that hearing loss removes. Turning away, or covering your mouth, takes away the backup.',
    phonemes: [],
  },
  {
    id: 'pace',
    title: 'Stay under about 150 words a minute',
    body: 'Fast speech compresses consonants first. The sounds already sitting at the edge of audibility are the ones that get squeezed out.',
    phonemes: [],
  },
  {
    id: 'rephrase',
    title: 'Rephrase, don’t repeat',
    body: 'Saying the same sentence louder replays the same missing sounds. Different words carry the meaning through a different part of the spectrum.',
    phonemes: [],
  },
];

/** Tips for this specific listener, most relevant first. */
export function speakerTips(profile: HearingProfile): SpeakerTip[] {
  const scored = RULES.map((rule) => {
    const risks = rule.phonemes.map((p) => phonemeRisk(p, profile));
    return { rule, peak: risks.length ? Math.max(...risks) : 0 };
  })
    .filter((entry) => entry.peak > RISK_THRESHOLD)
    .sort((a, b) => b.peak - a.peak);

  const specific: SpeakerTip[] = scored.map(({ rule }) => ({
    id: rule.id,
    title: rule.title,
    body: rule.body,
    instead: rule.instead,
    phonemes: rule.phonemes,
  }));

  return [...specific, ...ALWAYS];
}
