import { GoogleGenAI, Type } from '@google/genai';
import {
  RISK_CATEGORIES,
  heuristicAssessAll,
  type Assessment,
  type RiskCategory,
} from '@/lib/loadBearing';

/*
 * The confusion engine decides which words this listener *could* mishear.
 * That's usually several words a sentence — far too many to show. This route
 * is the second gate: of those, which ones would actually change the meaning?
 *
 * One request covers every candidate in a sentence rather than one request per
 * word: during live captioning the round trip is the latency budget, and a
 * sentence with four risky words shouldn't cost four of them.
 */

export const runtime = 'nodejs';

// Flash is the right tier here — a short, well-specified classification with a
// hard latency budget, and it sits inside the free tier. Thinking is switched
// off; deliberation on a yes/no call costs more time than it buys.
const MODEL = 'gemini-2.5-flash';

type Candidate = {
  word: string;
  confusableWith?: string;
};

type AssessRequest = {
  sentence: string;
  /** Batched form. */
  candidates?: Candidate[];
  /** Single-word form, kept for convenience. */
  word?: string;
  confusableWith?: string;
};

/**
 * Gemini's structured output uses an OpenAPI schema subset — the `Type` enum
 * rather than JSON Schema's lowercase names, and no `additionalProperties`.
 */
const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    assessments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          isLoadBearing: { type: Type.BOOLEAN },
          category: { type: Type.STRING, enum: [...RISK_CATEGORIES] },
        },
        required: ['word', 'isLoadBearing', 'category'],
        propertyOrdering: ['word', 'isLoadBearing', 'category'],
      },
    },
  },
  required: ['assessments'],
};

function buildPrompt(sentence: string, candidates: Candidate[]): string {
  const lines = candidates
    .map((c) =>
      c.confusableWith
        ? `- "${c.word}" (their ears may deliver "${c.confusableWith}" instead)`
        : `- "${c.word}"`
    )
    .join('\n');

  return `A person with hearing loss is listening to this sentence:

"${sentence}"

These words are at risk of being misheard:
${lines}

For each one, decide whether it is load-bearing — whether mishearing it would change the meaning in a way that matters. A word is load-bearing if it is a number, quantity, name, time, date, negation (can/can't, do/don't), dosage, instruction, yes/no, or direction, or if the sentence would otherwise be understood as saying something materially different.

A word is NOT load-bearing if the listener would still take away the same meaning — filler, hedges, and words whose sense is obvious from the rest of the sentence.

Be strict. Most at-risk words are not load-bearing, and flagging them anyway is the failure mode we care about.

Return one entry per word above, using the word exactly as given.`;
}

function normalizeRequest(body: AssessRequest): {
  sentence: string;
  candidates: Candidate[];
} {
  const sentence = (body.sentence ?? '').trim();
  const candidates =
    body.candidates && body.candidates.length > 0
      ? body.candidates
      : body.word
        ? [{ word: body.word, confusableWith: body.confusableWith }]
        : [];
  return { sentence, candidates };
}

function fallback(candidates: Candidate[]) {
  return Response.json({
    assessments: heuristicAssessAll(candidates.map((c) => c.word)),
    source: 'heuristic',
  });
}

export async function POST(req: Request) {
  let body: AssessRequest;
  try {
    body = (await req.json()) as AssessRequest;
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { sentence, candidates } = normalizeRequest(body);

  if (!sentence || candidates.length === 0) {
    return Response.json({ assessments: [], source: 'empty' });
  }

  // No key configured — the app still works, just with the offline rules.
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallback(candidates);

  try {
    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: buildPrompt(sentence, candidates),
      config: {
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        thinkingConfig: { thinkingBudget: 0 },
        maxOutputTokens: 512,
      },
    });

    // Safety filters and token limits both surface as a missing body rather
    // than a thrown error.
    const text = response.text;
    if (!text) return fallback(candidates);

    const parsed = JSON.parse(text) as { assessments?: Assessment[] };

    // Trust but verify: only return entries for words we actually asked about.
    const requested = new Map(
      candidates.map((c) => [c.word.toLowerCase(), c.word])
    );
    const assessments: Assessment[] = [];
    for (const entry of parsed.assessments ?? []) {
      const original = requested.get(String(entry.word).toLowerCase());
      if (!original) continue;
      assessments.push({
        word: original,
        isLoadBearing: Boolean(entry.isLoadBearing),
        category: (RISK_CATEGORIES as readonly string[]).includes(entry.category)
          ? (entry.category as RiskCategory)
          : 'other',
      });
    }

    return Response.json({ assessments, source: 'gemini' });
  } catch (error) {
    // A live conversation cannot wait for us to sort this out — fall back to
    // the offline rules and keep captioning.
    console.error('[assess] falling back to heuristic:', error);
    return fallback(candidates);
  }
}
