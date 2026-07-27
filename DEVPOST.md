# Devpost submission draft

Everything here is a draft to edit down, not to paste as-is. The demo video is
yours to record.

---

## Project name

SoundSense

## Tagline

Captions that know which sounds your ears drop.

## Elevator version

Hearing loss doesn't lower the volume — it erases specific frequencies, and
with them the quiet consonants that tell words apart. SoundSense learns which
frequencies you've lost, works out which words your ears can no longer keep
apart, and flags only those. Then it coaches the person talking to you on how
to say them differently.

---

## Inspiration

Every captioning tool solves the same problem the same way: transcribe
everything, put it on screen, let the user read instead of listen. That treats
deafness as an absence of sound.

It isn't. Audiologically, the common pattern is that the loud low-frequency
vowels come through fine and the quiet high-frequency consonants — `s`, `f`,
`th`, `t` — disappear. Speech still arrives with its rhythm and prosody intact.
It just stops being reliably decodable. That's why "speak up" doesn't help:
amplification replays the parts you already heard.

Two things follow, and neither is what existing tools do.

First: which words are at risk is **different for every pair of ears**. Someone
losing the top of the range confuses `fifteen` and `fifty`. Someone with a
reverse-slope loss doesn't — they confuse `sun` and `sum`. A caption stream
that shows everything to everyone is throwing that information away.

Second: half the conversation is happening in someone else's mouth. Nobody is
building for them.

## What it does

**1. Learns your hearing.** A 60-second in-browser tone test across six
frequencies, using the same adaptive staircase audiologists use. Or paste in
the audiogram you already have.

**2. Builds your personal confusion list.** From your thresholds it scores
every English speech sound for how likely you are to miss it, then searches the
9,437 most common English words for every pair those losses fail to keep
apart — by substitution (`thin`/`sin`), by deletion (`can't`/`can`,
`walks`/`walk`), and by a curated set of classics whose cue is an unstressed
syllable rather than a single sound (`fifteen`/`fifty`).

**3. Flags only what matters.** During a live conversation, speech recognition
feeds each sentence to that list. Several words usually match — showing them
all would be the wall of text we were trying to escape. So the candidates go to
Gemini with the surrounding sentence: would mishearing this one actually change
the meaning? A number, a name, a time, a negation, a dosage, a direction — yes.
Nearly everything else — no, and nothing appears.

The result is a screen that is empty almost all the time. **The emptiness is
the feature.** It means your hearing is coping right now. When a card does slide
in, it's worth looking at.

**4. Coaches the other person.** The same phoneme risk scores drive a second
panel for whoever is talking. Not "speak up" — *don't contract the negative,
read the digits separately, say "both files" not "the files", face them while
you talk.* Plus live nudges when the pace passes 160 wpm, or when the same word
has tripped the filter three times.

## How we built it

Next.js 16 (App Router) + TypeScript + Tailwind. The whole pipeline runs
client-side except the load-bearing check.

- **Web Audio API** for the tone test — `OscillatorNode` into a `GainNode`,
  with a 20 ms ramp so the onset click doesn't give away a tone you couldn't
  otherwise hear.
- **A phoneme frequency table** mapping all 39 ARPAbet phonemes to their
  dominant band and their intensity in running speech. Risk is the gap between
  the two, plus a 12 dB identification margin — detecting a sound and knowing
  *which* sound it was are different jobs.
- **The CMU Pronouncing Dictionary**, preprocessed at build time down to the
  most common ~9.4k words plus a hand-picked set of high-stakes ones
  (contractions, numbers, dosages, directions).
- **A hash-indexed confusion search.** The obvious implementation is O(n²) and
  unusable. Indexing every word under each of its one-position-masked
  pronunciations turns it into hash lookups: ~150 ms for the full list, so it
  rebuilds instantly whenever the profile changes.
- **Gemini 2.5 Flash** for the load-bearing gate, with a response schema so the
  answer is parsed rather than scraped, thinking disabled for latency, and one
  request per sentence rather than per word. The provider is confined to a
  single route file; everything else is local.
- **Web Speech API** for live transcription.

## Challenges

**Calibration is impossible in a browser.** There's no way to know what the
speakers are doing. We stopped trying: the test is explicitly relative, with a
calibration step up front and a clear disclaimer, because the confusion engine
only needs the *shape* of the loss, not absolute dB.

**The first risk formula said a flat 55 dB loss had no problems.** It compared
threshold directly against phoneme intensity. But a sound sitting right at your
threshold is detectable, not identifiable — adding a 12 dB identification
margin fixed it, and made the reverse-slope and flat profiles produce sensible
output instead of nothing at all.

**Function words drowned the list.** `the`/`a` and `is`/`it` genuinely do
collapse together, and they're the most frequent words in English, so they
dominated everything. But mishearing grammatical glue almost never changes what
a sentence means. Demoting pairs where both words are top-60 frequency turned
the list from noise into something a person would actually read.

**Silence is hard to demo.** The best-behaved version of this product shows you
nothing. The live view has an optional "show what's being heard" panel so a
viewer can see the sentences streaming past and watch the app decline to flag
them.

## What's next

- Audiogram photo upload, read with vision instead of typed in by hand
- A browser extension so this works inside Zoom and Google Meet
- Phoneme-level enhancement — boost the exact bands a person is missing rather
  than the whole signal
- Longitudinal tracking: does the profile drift over months?
- Other languages, which means other phoneme inventories and other dictionaries

---

## Demo video outline (2–3 min)

1. **(0:00–0:30) The problem.** A standard captioning app, transcribing
   everything. Say the line out loud: hearing loss doesn't lower the volume, it
   deletes sounds — and the sounds it deletes are the ones that tell words
   apart.
2. **(0:30–1:00) Take the tone test on camera.** Six tones, a minute. Land on
   the audiogram + speech-sounds chart on the profile page — the amber dots
   above the line are the sounds falling into the quiet zone.
3. **(1:00–1:30) The word list, then swap the audiogram.** Use the "same
   engine, different ears" comparison to show reverse-slope loss producing a
   completely different list. This is the point generic captioning can't reach.
4. **(1:30–2:00) Live conversation.** Turn on "show what's being heard" so the
   viewer sees full sentences streaming past with nothing flagged — then say a
   sentence with a number and a negation in it and let the cards slide in.
5. **(2:00–2:30) The coaching panel.** *This is the part that's different.*
   Read a tip out loud, then say the sentence the recommended way and show it
   no longer trips the filter. Close on the thesis line: accessibility isn't
   something you install on a disabled person.

## Deliverables checklist

- [x] Project name + tagline
- [x] Working prototype (deploy to Vercel — set `GEMINI_API_KEY` in project
      env vars, and make sure `public/cmudict.json` is committed)
- [x] Project description (above)
- [x] Build notes (above + README.md)
- [ ] Demo video
