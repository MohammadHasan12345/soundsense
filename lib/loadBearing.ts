/**
 * "Load-bearing" = mishearing this word changes what the sentence means in a
 * way that matters. "The meeting is at fifteen past" is load-bearing.
 * "I think that's nice" is not, even though `think` is full of sounds this
 * listener will miss.
 *
 * This is the filter that keeps the live screen empty. Gemini makes the call
 * (see app/api/assess/route.ts); the heuristic here is the instant local
 * fallback for when the API key is absent or the request fails, so the demo
 * never goes dark.
 */

export const RISK_CATEGORIES = [
  'number',
  'negation',
  'name',
  'time',
  'direction',
  'dosage',
  'instruction',
  'yes-no',
  'other',
] as const;

export type RiskCategory = (typeof RISK_CATEGORIES)[number];

export type Assessment = {
  word: string;
  isLoadBearing: boolean;
  category: RiskCategory;
};

const NUMBERS = new Set([
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight',
  'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
  'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'thirty', 'forty',
  'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred', 'thousand',
  'million', 'half', 'quarter', 'double', 'triple', 'first', 'second', 'third',
]);

const NEGATIONS = new Set([
  'not', 'no', 'never', 'none', 'nothing', 'cannot', "can't", "won't", "don't",
  "doesn't", "didn't", "isn't", "aren't", "wasn't", "weren't", "haven't",
  "hasn't", "hadn't", "shouldn't", "wouldn't", "couldn't", "mustn't", "ain't",
]);

// Only words that pin down a *specific* time. "week", "hour" and "morning"
// are usually scene-setting, not the point of the sentence.
const TIMES = new Set([
  'today', 'tomorrow', 'tonight', 'yesterday', 'noon', 'midnight', 'monday',
  'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'june', 'july', 'august',
  'september', 'october', 'november', 'december', 'daily', 'weekly',
]);

// "go", "back", "up" and "turn" are directional maybe a tenth of the time —
// "that's right", "call you back", "let's go". Without context we'd be
// guessing, so only the words that are almost always literal directions.
const DIRECTIONS = new Set([
  'left', 'right', 'north', 'south', 'east', 'west',
]);

const DOSAGE = new Set([
  'dose', 'doses', 'pill', 'pills', 'milligram', 'milligrams', 'teaspoon',
  'tablespoon', 'twice', 'once', 'tablet', 'tablets', 'capsule', 'capsules',
]);

const YES_NO = new Set(['yes', 'no', 'yeah', 'yep', 'nope', 'okay', 'ok']);

/*
 * There is deliberately no verb list here. Whether "take", "call" or "meet" is
 * load-bearing depends entirely on the sentence around it — "take the second
 * left" versus "take your time" — and guessing from the word alone floods the
 * screen, which is the one thing this app must not do. That call needs the
 * context, so it belongs to the model; when the API is unavailable we would
 * rather miss a word than cry wolf.
 */

/** Instant, offline judgement. Deliberately conservative — the model is better. */
export function heuristicAssess(word: string): Assessment {
  const w = word.toLowerCase();

  const table: [Set<string>, RiskCategory][] = [
    [NEGATIONS, 'negation'],
    [NUMBERS, 'number'],
    [TIMES, 'time'],
    [DIRECTIONS, 'direction'],
    [DOSAGE, 'dosage'],
    [YES_NO, 'yes-no'],
  ];

  for (const [set, category] of table) {
    if (set.has(w)) return { word, isLoadBearing: true, category };
  }

  if (/^\d/.test(w)) return { word, isLoadBearing: true, category: 'number' };

  return { word, isLoadBearing: false, category: 'other' };
}

export function heuristicAssessAll(words: string[]): Assessment[] {
  return words.map(heuristicAssess);
}

/** Plain-language label for the card. */
export function categoryLabel(category: RiskCategory): string {
  switch (category) {
    case 'number': return 'a number';
    case 'negation': return 'a negative';
    case 'name': return 'a name';
    case 'time': return 'a time';
    case 'direction': return 'a direction';
    case 'dosage': return 'a dosage';
    case 'instruction': return 'an instruction';
    case 'yes-no': return 'yes or no';
    default: return 'meaning-carrying';
  }
}
