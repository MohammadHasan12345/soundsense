# SoundSense

**Captions that know which sounds your ears drop.**

Built for the Sound for All hackathon (Devpost, deadline 31 July 2026).

Most hearing loss doesn't turn the volume down — it erases specific
frequencies. The sounds that go first are the quiet, high-frequency consonants
(`s`, `f`, `th`, `t`) that tell one word from another. The loud low vowels
survive, so speech still *sounds* like speech; it just stops meaning the right
thing. Amplification replays the parts you already heard.

SoundSense measures which frequencies a person is losing, works out which words
those losses fail to keep apart, and during a live conversation flags only the
handful that would actually change the meaning. Then it turns the same data
around and coaches the *hearing* person on how to say those words differently.

---

## Running it

```bash
npm install
npm run build:dict
npm run dev
```

`build:dict` downloads and preprocesses the CMU Pronouncing Dictionary into
`public/cmudict.json` (~350 KB). It needs network access and only has to run
once — commit the output and Vercel will serve it as a static asset.

Optional, for the load-bearing check:

```bash
cp .env.example .env.local   # then fill in GEMINI_API_KEY
```

Get a key from [Google AI Studio](https://aistudio.google.com/apikey) — the
free tier covers this comfortably, since each sentence is one short
classification call.

Without a key the app still runs end to end — the load-bearing decision falls
back to the offline rules in [lib/loadBearing.ts](lib/loadBearing.ts), which
catch numbers, negations, times, directions and dosages but not judgement
calls.

Live captioning uses the Web Speech API, so it needs Chrome or Edge. Everything
else works in any browser.

---

## How it works

### 1. Hearing profile — [`components/ToneTest.tsx`](components/ToneTest.tsx)

An adaptive staircase over six frequencies (250 Hz – 8 kHz), the same shape
audiologists use: down 10 dB when you hear the tone, up 5 dB when you don't,
stop after two reversals. Tones are pure sines from an `OscillatorNode` with a
20 ms ramp, so the onset click doesn't give away a tone you couldn't otherwise
hear.

There's a calibration step first — the browser has no idea what the hardware is
doing, so the test is **relative, not clinical**. That's enough: the confusion
engine only needs the *shape* of the loss across the spectrum. Anyone with a
real audiogram can type it straight in via
[`AudiogramInput`](components/AudiogramInput.tsx) instead.

The profile lives in `localStorage` and never leaves the device.

### 2. Phoneme risk — [`lib/phonemes.ts`](lib/phonemes.ts)

Each of the 39 ARPAbet phonemes is tagged with its dominant frequency band and
its typical intensity in running speech. Risk is the gap between how loudly a
sound arrives and how loud this person needs it:

```
risk = clamp((worst threshold in band + 12 dB − phoneme intensity) / 40, 0, 1)
```

The 12 dB is an identification margin — detecting a sound and telling *which*
sound it was are different jobs, and speech needs roughly 10–15 dB above
threshold for the second one. Without it a flat 55 dB loss scores as having no
problems at all, which is plainly wrong.

### 3. Confusion engine — [`lib/confusionEngine.ts`](lib/confusionEngine.ts)

Given the at-risk phoneme set, find every pair of real words those sounds fail
to keep apart. Three sources:

- **Substitutions** — words differing at exactly one position, where the two
  phonemes overlap acoustically and at least one is at risk (`thin`/`sin`).
  Found by indexing every word under each of its one-position-masked
  pronunciations.
- **Deletions** — a quiet consonant falls off and leaves another real word
  (`can't`/`can`, `walks`/`walk`).
- **Curated classics** — confusions that don't fall out of a single-phoneme
  edit, because the cue is an unstressed syllable rather than one sound:
  `fifteen`/`fifty`, `doesn't`/`does`, `won't`/`want`. Audiologists test these
  by hand, so they're encoded by hand.

The naive version of this is O(n²) over the dictionary. The hash-index version
runs in **~150 ms over 9,437 words** in the browser, so the whole list rebuilds
instantly when the profile changes.

Results are ranked by risk, then by how common the words are — with grammatical
glue (`the`/`a`, `is`/`it`) pushed down. Those pairs genuinely do collapse
together, but mishearing them almost never changes what a sentence means, and a
list led by function words buries the confusions that cost people something.

Run `npm run check:engine` to print the output for four different audiograms
side by side.

### 4. The second gate — [`app/api/assess/route.ts`](app/api/assess/route.ts)

The engine flags several words a sentence. Showing all of them would be the
same wall of text every other captioning app produces. So each candidate goes
to Gemini with the sentence around it: *would mishearing this change the meaning
in a way that matters?* Numbers, names, times, negations, dosages, directions —
yes. Nearly everything else — no, and it never reaches the screen.

One request covers every candidate in a sentence rather than one per word; in a
live conversation the round trip is the entire latency budget. `gemini-2.5-flash`
with thinking disabled keeps it near-instant, and a response schema means the
answer is parsed rather than scraped. Any failure falls back to the offline
rules rather than dropping captions mid-conversation.

The provider is isolated to this one file — the phoneme scoring, the confusion
search, and the coaching are all local and model-agnostic.

### 5. Two screens, one engine

[`LiveCaption`](components/LiveCaption.tsx) is the deaf user's view: dark,
almost always empty, with amber cards sliding in for the words that passed both
gates. [`SpeakerCoach`](components/SpeakerCoach.tsx) reads the *same* phoneme
risk scores and turns them into instructions for the person talking — don't
contract the negative, read the digits separately, face them while you speak —
plus live nudges when the speaking rate climbs past 160 wpm, or when the same
word trips the filter three times.

---

## Layout

```
app/
  page.tsx              landing
  test/                 tone test + manual audiogram entry
  profile/              audiogram chart, lost sounds, confusable word list
  live/                 live captioning + speaker coaching
  api/assess/           Gemini: is this word load-bearing?
lib/
  audiogram.ts          HearingProfile type, interpolation, persistence, presets
  phonemes.ts           phoneme frequency table + risk scoring
  cmuDict.ts            runtime loader for the pronunciation data
  confusionEngine.ts    profile -> confusable word pairs
  coach.ts              profile -> speaking tips
  loadBearing.ts        offline fallback for the load-bearing check
  useLiveSession.ts     speech recognition + the flagging pipeline
  profileContext.tsx    shared profile/model state
components/             ToneTest, AudiogramInput, ProfileChart, LiveCaption,
                        SpeakerCoach, RiskWord, SiteNav
scripts/
  build-dict.mjs        CMU dictionary -> public/cmudict.json
  check-engine.ts       engine sanity check across four audiograms
```

---

## Caveats

- **Not a medical device.** The tone test is uncalibrated and cannot diagnose
  anything.
- **The phoneme frequency table is approximate.** Real values shift with
  speaker, accent, and surrounding sounds. Good enough to rank risk; not a
  measurement.
- **English only.** The phoneme inventory and the dictionary are both
  English-specific.
- Speech recognition transcribes what was *said*, not what the user *heard* —
  so the flagging is a prediction about their hearing, not an observation of it.

## What's next

- Audiogram photo upload, read with vision instead of typed in by hand
- A browser extension so this works inside Zoom and Google Meet
- Phoneme-level enhancement: boost the specific bands a person is missing
  rather than the whole signal
- Longitudinal tracking — does the profile drift over months?
- Other languages, which means other phoneme inventories and other dictionaries
