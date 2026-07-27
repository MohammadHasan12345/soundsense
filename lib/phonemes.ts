import type { HearingProfile } from './audiogram';
import { worstThresholdInBand } from './audiogram';

export type PhonemeInfo = {
  /** Dominant acoustic energy band, in Hz. */
  freqRange: [number, number];
  /** Typical intensity in conversational speech, in dB SPL at 1m. */
  intensity: number;
  /** How a person would write the sound. Used everywhere in the UI. */
  label: string;
  /** A word containing it, with the sound in question capitalised. */
  example: string;
  type: 'vowel' | 'consonant';
  manner:
    | 'vowel'
    | 'fricative'
    | 'stop'
    | 'affricate'
    | 'nasal'
    | 'liquid'
    | 'glide';
};

/**
 * Approximate acoustic profile of each English phoneme (ARPAbet, the alphabet
 * the CMU dictionary uses).
 *
 * Two things drive everything downstream:
 *   - freqRange: where the sound's identifying energy lives
 *   - intensity: how loud it is in normal conversation
 *
 * The pattern that makes this app work: vowels are LOW frequency and LOUD, so
 * they survive almost any hearing loss. The consonants that tell words apart
 * are HIGH frequency and QUIET, so they vanish first. That is why volume
 * doesn't fix hearing loss — the loud parts were never the problem.
 *
 * These are textbook averages. Real values move with speaker, accent, and
 * context. Good enough to rank risk; not a measurement.
 */
export const PHONEME_FREQUENCIES: Record<string, PhonemeInfo> = {
  // Vowels — low frequency, high intensity (usually survive hearing loss)
  AA: { freqRange: [300, 800], intensity: 70, label: 'ah', example: 'fAther', type: 'vowel', manner: 'vowel' },
  AE: { freqRange: [600, 1800], intensity: 68, label: 'a', example: 'cAt', type: 'vowel', manner: 'vowel' },
  AH: { freqRange: [600, 1200], intensity: 68, label: 'uh', example: 'bUt', type: 'vowel', manner: 'vowel' },
  AO: { freqRange: [400, 800], intensity: 70, label: 'aw', example: 'dOg', type: 'vowel', manner: 'vowel' },
  AW: { freqRange: [400, 1200], intensity: 68, label: 'ow', example: 'hOW', type: 'vowel', manner: 'vowel' },
  AY: { freqRange: [400, 2500], intensity: 68, label: 'eye', example: 'hIde', type: 'vowel', manner: 'vowel' },
  EH: { freqRange: [500, 1800], intensity: 66, label: 'eh', example: 'bEd', type: 'vowel', manner: 'vowel' },
  ER: { freqRange: [500, 1500], intensity: 66, label: 'er', example: 'bIRd', type: 'vowel', manner: 'vowel' },
  EY: { freqRange: [400, 2500], intensity: 66, label: 'ay', example: 'sAy', type: 'vowel', manner: 'vowel' },
  IH: { freqRange: [300, 2500], intensity: 64, label: 'ih', example: 'bIt', type: 'vowel', manner: 'vowel' },
  IY: { freqRange: [300, 3000], intensity: 64, label: 'ee', example: 'bEAt', type: 'vowel', manner: 'vowel' },
  OW: { freqRange: [400, 1000], intensity: 68, label: 'oh', example: 'shOW', type: 'vowel', manner: 'vowel' },
  OY: { freqRange: [400, 2500], intensity: 66, label: 'oy', example: 'bOY', type: 'vowel', manner: 'vowel' },
  UH: { freqRange: [300, 1000], intensity: 66, label: 'uu', example: 'bOOk', type: 'vowel', manner: 'vowel' },
  UW: { freqRange: [300, 800], intensity: 66, label: 'oo', example: 'bOOt', type: 'vowel', manner: 'vowel' },

  // Consonants — HIGH frequency, low intensity (lost first)
  S: { freqRange: [4000, 8000], intensity: 45, label: 's', example: 'See', type: 'consonant', manner: 'fricative' },
  Z: { freqRange: [4000, 7000], intensity: 50, label: 'z', example: 'Zoo', type: 'consonant', manner: 'fricative' },
  SH: { freqRange: [2500, 6000], intensity: 50, label: 'sh', example: 'SHe', type: 'consonant', manner: 'fricative' },
  ZH: { freqRange: [2500, 6000], intensity: 52, label: 'zh', example: 'meaSure', type: 'consonant', manner: 'fricative' },
  F: { freqRange: [3000, 6000], intensity: 42, label: 'f', example: 'Five', type: 'consonant', manner: 'fricative' },
  V: { freqRange: [3000, 5500], intensity: 48, label: 'v', example: 'Voice', type: 'consonant', manner: 'fricative' },
  TH: { freqRange: [3500, 8000], intensity: 40, label: 'th', example: 'THink', type: 'consonant', manner: 'fricative' },
  DH: { freqRange: [3000, 6000], intensity: 45, label: 'th', example: 'THis', type: 'consonant', manner: 'fricative' },
  T: { freqRange: [2000, 6000], intensity: 48, label: 't', example: 'Top', type: 'consonant', manner: 'stop' },
  D: { freqRange: [2000, 4000], intensity: 52, label: 'd', example: 'Dog', type: 'consonant', manner: 'stop' },
  K: { freqRange: [2000, 5000], intensity: 50, label: 'k', example: 'Cat', type: 'consonant', manner: 'stop' },
  G: { freqRange: [1500, 4000], intensity: 52, label: 'g', example: 'Go', type: 'consonant', manner: 'stop' },
  P: { freqRange: [1500, 5000], intensity: 42, label: 'p', example: 'Pen', type: 'consonant', manner: 'stop' },
  B: { freqRange: [800, 2500], intensity: 52, label: 'b', example: 'Boy', type: 'consonant', manner: 'stop' },
  CH: { freqRange: [2500, 6000], intensity: 50, label: 'ch', example: 'CHeck', type: 'consonant', manner: 'affricate' },
  JH: { freqRange: [2000, 5000], intensity: 52, label: 'j', example: 'Judge', type: 'consonant', manner: 'affricate' },
  M: { freqRange: [200, 400], intensity: 55, label: 'm', example: 'Man', type: 'consonant', manner: 'nasal' },
  N: { freqRange: [250, 500], intensity: 55, label: 'n', example: 'No', type: 'consonant', manner: 'nasal' },
  NG: { freqRange: [250, 1500], intensity: 55, label: 'ng', example: 'siNG', type: 'consonant', manner: 'nasal' },
  L: { freqRange: [300, 3000], intensity: 55, label: 'l', example: 'Love', type: 'consonant', manner: 'liquid' },
  R: { freqRange: [600, 2500], intensity: 55, label: 'r', example: 'Run', type: 'consonant', manner: 'liquid' },
  W: { freqRange: [300, 700], intensity: 55, label: 'w', example: 'We', type: 'consonant', manner: 'glide' },
  Y: { freqRange: [300, 2500], intensity: 55, label: 'y', example: 'Yes', type: 'consonant', manner: 'glide' },
  HH: { freqRange: [1500, 5000], intensity: 40, label: 'h', example: 'He', type: 'consonant', manner: 'glide' },
};

export const ALL_PHONEMES = Object.keys(PHONEME_FREQUENCIES);

/** Above this, we treat a sound as one the user is likely to lose. */
export const RISK_THRESHOLD = 0.5;

/**
 * Detecting a sound and *identifying* it are different jobs. Speech sounds
 * need roughly 10-15 dB above threshold before a listener can tell which one
 * they heard, so a sound sitting right at threshold is already unreliable.
 * Without this margin, a flat 55 dB loss scores as having no problems at all,
 * which is plainly wrong.
 */
const IDENTIFICATION_MARGIN = 12;

/**
 * How likely this listener is to miss this sound, 0 (safe) to 1 (gone).
 *
 * The comparison is between how loud the sound arrives (its intensity in
 * running speech) and how loud it has to be for this person to make it out at
 * those frequencies. A 40 dB spread maps the gap onto 0..1.
 */
export function phonemeRisk(phoneme: string, profile: HearingProfile): number {
  const data = PHONEME_FREQUENCIES[phoneme];
  if (!data) return 0;

  const [low, high] = data.freqRange;
  const worst = worstThresholdInBand(profile, low, high);
  const gap = worst + IDENTIFICATION_MARGIN - data.intensity;
  return Math.max(0, Math.min(1, gap / 40));
}

export type PhonemeRisk = {
  phoneme: string;
  risk: number;
  info: PhonemeInfo;
};

/** Every phoneme scored for this listener, worst first. */
export function rankPhonemes(profile: HearingProfile): PhonemeRisk[] {
  return ALL_PHONEMES.map((phoneme) => ({
    phoneme,
    risk: phonemeRisk(phoneme, profile),
    info: PHONEME_FREQUENCIES[phoneme],
  })).sort((a, b) => b.risk - a.risk);
}

export function riskyPhonemes(
  profile: HearingProfile,
  threshold = RISK_THRESHOLD
): string[] {
  return ALL_PHONEMES.filter((p) => phonemeRisk(p, profile) > threshold);
}

/** Do two phonemes share acoustic territory? Used to keep pairs plausible. */
export function bandsOverlap(a: string, b: string): boolean {
  const infoA = PHONEME_FREQUENCIES[a];
  const infoB = PHONEME_FREQUENCIES[b];
  if (!infoA || !infoB) return false;
  return (
    infoA.freqRange[0] <= infoB.freqRange[1] &&
    infoB.freqRange[0] <= infoA.freqRange[1]
  );
}
