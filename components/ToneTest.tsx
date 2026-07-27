'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { HearingProfile } from '@/lib/audiogram';
import { TEST_FREQUENCIES } from '@/lib/audiogram';

/*
 * An adaptive staircase, the same shape audiologists use (down 10 when you
 * hear it, up 5 when you don't, stop after two reversals). It runs through
 * whatever hardware the browser has, so the absolute numbers mean nothing —
 * but the *shape* across frequencies, which is all the confusion engine
 * needs, comes out right.
 */

const START_LEVEL = 60;
const MIN_LEVEL = 0;
const MAX_LEVEL = 100;
const STEP_DOWN = 10;
const STEP_UP = 5;
const REQUIRED_REVERSALS = 2;
const MAX_TRIALS = 8;
const TONE_MS = 1000;

/** Our dB scale to a linear gain, with 90 treated as full output. */
function dbToGain(dB: number): number {
  return Math.min(1, Math.pow(10, (dB - 90) / 20));
}

type Phase = 'calibrate' | 'testing' | 'done';

type FreqState = {
  level: number;
  trials: number;
  reversals: number[];
  lastDirection: 'up' | 'down' | null;
};

function freshFreqState(): FreqState {
  return { level: START_LEVEL, trials: 0, reversals: [], lastDirection: null };
}

export default function ToneTest({
  onComplete,
}: {
  onComplete: (profile: HearingProfile) => void;
}) {
  const [phase, setPhase] = useState<Phase>('calibrate');
  const [freqIndex, setFreqIndex] = useState(0);
  const [state, setState] = useState<FreqState>(freshFreqState);
  const [thresholds, setThresholds] = useState<Record<number, number>>({});
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  const getContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) {
        setAudioError('This browser does not support the Web Audio API.');
        return null;
      }
      ctxRef.current = new Ctor();
    }
    if (ctxRef.current.state === 'suspended') void ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  const playTone = useCallback(
    (freq: number, dB: number, ms = TONE_MS) => {
      const ctx = getContext();
      if (!ctx) return;

      stopRef.current?.();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const target = Math.max(dbToGain(dB), 1e-6);
      const now = ctx.currentTime;
      const end = now + ms / 1000;

      // Ramp in and out — a hard start would click, and a click is audible
      // even when the tone underneath it is not.
      gain.gain.setValueAtTime(1e-6, now);
      gain.gain.exponentialRampToValueAtTime(target, now + 0.02);
      gain.gain.setValueAtTime(target, end - 0.02);
      gain.gain.exponentialRampToValueAtTime(1e-6, end);

      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(end + 0.01);

      setPlaying(true);
      const timer = window.setTimeout(() => setPlaying(false), ms);

      stopRef.current = () => {
        window.clearTimeout(timer);
        try {
          osc.stop();
        } catch {
          /* already stopped */
        }
        setPlaying(false);
        stopRef.current = null;
      };
    },
    [getContext]
  );

  // Present a tone whenever we arrive at a new trial. The short beat first
  // keeps the user from answering one tone while hearing the next.
  useEffect(() => {
    if (phase !== 'testing') return;
    const freq = TEST_FREQUENCIES[freqIndex];
    if (freq === undefined) return;
    const timer = window.setTimeout(() => playTone(freq, state.level), 400);
    return () => window.clearTimeout(timer);
    // Trials are what advance the test; level alone can repeat.
  }, [phase, freqIndex, state.trials, state.level, playTone]);

  useEffect(() => {
    return () => {
      stopRef.current?.();
      void ctxRef.current?.close();
    };
  }, []);

  const finishFrequency = useCallback(
    (freq: number, reversals: number[], level: number) => {
      const threshold =
        reversals.length > 0
          ? Math.round(reversals.reduce((a, b) => a + b, 0) / reversals.length)
          : Math.round(level);

      const nextThresholds = { ...thresholds, [freq]: threshold };
      setThresholds(nextThresholds);

      if (freqIndex + 1 >= TEST_FREQUENCIES.length) {
        setPhase('done');
        onComplete({
          thresholds: nextThresholds,
          testDate: new Date().toISOString(),
          source: 'tone-test',
        });
      } else {
        setFreqIndex((i) => i + 1);
        setState(freshFreqState());
      }
    },
    [thresholds, freqIndex, onComplete]
  );

  const respond = useCallback(
    (heard: boolean) => {
      stopRef.current?.();
      const freq = TEST_FREQUENCIES[freqIndex];
      if (freq === undefined) return;

      const direction: 'up' | 'down' = heard ? 'down' : 'up';
      const reversals =
        state.lastDirection && state.lastDirection !== direction
          ? [...state.reversals, state.level]
          : state.reversals;

      const trials = state.trials + 1;
      const rawNext = heard ? state.level - STEP_DOWN : state.level + STEP_UP;
      const nextLevel = Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, rawNext));

      const atFloor = heard && rawNext < MIN_LEVEL;
      const atCeiling = !heard && rawNext > MAX_LEVEL;
      const done =
        reversals.length >= REQUIRED_REVERSALS ||
        trials >= MAX_TRIALS ||
        atFloor ||
        atCeiling;

      if (done) {
        // At the floor they heard everything we could play; at the ceiling
        // they heard nothing. Both are edges, not averages.
        const finalLevel = atFloor ? MIN_LEVEL : atCeiling ? MAX_LEVEL : state.level;
        finishFrequency(freq, atFloor || atCeiling ? [] : reversals, finalLevel);
        return;
      }

      setState({
        level: nextLevel,
        trials,
        reversals,
        lastDirection: direction,
      });
    },
    [freqIndex, state, finishFrequency]
  );

  const currentFreq = TEST_FREQUENCIES[freqIndex];

  if (audioError) {
    return (
      <div className="rounded-2xl border border-line bg-panel p-7 text-base text-muted">
        {audioError} You can still enter your hearing profile by hand below.
      </div>
    );
  }

  if (phase === 'calibrate') {
    return (
      <Calibrate
        playing={playing}
        onPlayReference={() => playTone(1000, 70, 1600)}
        onStart={() => {
          stopRef.current?.();
          setPhase('testing');
          setFreqIndex(0);
          setState(freshFreqState());
          setThresholds({});
        }}
      />
    );
  }

  if (phase === 'done') {
    return (
      <div className="rounded-2xl border border-safe/30 bg-panel p-10 text-center">
        <p className="text-base text-safe">Test complete</p>
        <p className="mt-2.5 text-base text-muted">Building your word list…</p>
      </div>
    );
  }

  const progress = (freqIndex + (state.trials > 0 ? 0.5 : 0)) / TEST_FREQUENCIES.length;

  return (
    <div className="rounded-2xl border border-line bg-panel p-8 sm:p-10">
      <div className="flex items-baseline justify-between">
        <p className="text-xs uppercase tracking-[0.18em] text-muted-dim">
          Tone {freqIndex + 1} of {TEST_FREQUENCIES.length}
        </p>
        <p className="font-mono text-sm text-muted-dim">
          {currentFreq >= 1000 ? `${currentFreq / 1000} kHz` : `${currentFreq} Hz`}
        </p>
      </div>

      <div className="mt-3.5 h-[3px] w-full overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-foreground/70 transition-[width] duration-500 ease-out"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>

      <div className="my-14 flex flex-col items-center">
        <div className="relative flex h-32 w-32 items-center justify-center">
          {playing && (
            <>
              <span className="ss-pulse-ring absolute inset-0 rounded-full border border-foreground/30" />
              <span
                className="ss-pulse-ring absolute inset-0 rounded-full border border-foreground/20"
                style={{ animationDelay: '0.6s' }}
              />
            </>
          )}
          <span
            className={`h-20 w-20 rounded-full border transition-colors duration-300 ${
              playing
                ? 'border-foreground/40 bg-foreground/[0.07]'
                : 'border-line bg-panel-raised'
            }`}
          />
        </div>
        <p className="mt-7 h-6 text-base text-muted" aria-live="polite">
          {playing ? 'Playing…' : 'Did you hear that tone?'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => respond(true)}
          data-lift
          className="rounded-xl border border-safe/40 bg-safe/[0.06] px-6 py-6 text-lg font-medium text-safe hover:bg-safe/[0.12]"
        >
          I hear it
        </button>
        <button
          type="button"
          onClick={() => respond(false)}
          data-lift
          className="rounded-xl border border-line-strong bg-panel-raised px-6 py-6 text-lg font-medium text-muted hover:border-muted-dim hover:text-foreground"
        >
          I don&rsquo;t hear it
        </button>
      </div>

      <button
        type="button"
        onClick={() => playTone(currentFreq, state.level)}
        className="mt-4 w-full rounded-xl px-4 py-3 text-base text-muted hover:text-foreground"
      >
        Play it again
      </button>

      <p className="mt-7 text-center text-sm leading-relaxed text-muted-dim">
        Guessing is fine — the test corrects itself. If you are unsure, say you
        don&rsquo;t hear it.
      </p>
    </div>
  );
}

function Calibrate({
  playing,
  onPlayReference,
  onStart,
}: {
  playing: boolean;
  onPlayReference: () => void;
  onStart: () => void;
}) {
  const [played, setPlayed] = useState(false);

  return (
    <div className="rounded-2xl border border-line bg-panel p-8 sm:p-10">
      <h2 className="text-xl font-medium tracking-tight">Set your volume first</h2>
      <p className="mt-3.5 max-w-lg text-base leading-relaxed text-muted">
        Put on headphones if you have them, and find somewhere quiet. Play the
        reference tone and turn your system volume up or down until it sits at a
        comfortable conversational level — clearly there, not loud.
      </p>

      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => {
            onPlayReference();
            setPlayed(true);
          }}
          data-lift
          className="flex items-center justify-center gap-3 rounded-xl border border-line-strong bg-panel-raised px-6 py-4 text-base hover:border-muted-dim"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              playing ? 'ss-breathe bg-foreground' : 'bg-muted-dim'
            }`}
          />
          Play reference tone
        </button>

        <button
          type="button"
          onClick={onStart}
          disabled={!played}
          data-lift
          className="rounded-xl bg-foreground px-6 py-4 text-base font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
        >
          Volume is set — start the test
        </button>
      </div>

      <p className="mt-9 border-t border-line pt-6 text-sm leading-relaxed text-muted-dim">
        Once you start, don&rsquo;t change your volume — everything after this
        is measured relative to it. The test takes about a minute. This is not a
        medical hearing test and cannot diagnose anything; see an audiologist
        for that.
      </p>
    </div>
  );
}
