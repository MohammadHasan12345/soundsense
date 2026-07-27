'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ConfusablePair, ConfusionModel } from './confusionEngine';
import { lookupConfusion } from './confusionEngine';
import { normalizeWord } from './cmuDict';
import { PHONEME_FREQUENCIES } from './phonemes';
import type { Assessment, RiskCategory } from './loadBearing';
import { heuristicAssessAll } from './loadBearing';

export type RiskAlert = {
  id: string;
  word: string;
  confusableWith: string;
  soundLabel: string;
  dropped: boolean;
  category: RiskCategory;
  sentence: string;
  sayInstead?: string;
};

export type LiveStats = {
  /** Rolling estimate over the last 20 seconds. Null until there's enough. */
  wpm: number | null;
  wordsHeard: number;
  alertsShown: number;
  /** Words flagged as confusable this session, most frequent first. */
  repeats: { word: string; count: number; pair: ConfusablePair }[];
};

/** Don't re-alert on the same word for this long — one nudge is enough. */
const REPEAT_SUPPRESSION_MS = 25_000;
/** Never send more than this many words from one sentence to be assessed. */
const MAX_CANDIDATES = 6;
const WPM_WINDOW_MS = 20_000;

type Status = 'idle' | 'listening' | 'unsupported' | 'denied' | 'error';

export function useLiveSession(model: ConfusionModel | null) {
  const [status, setStatus] = useState<Status>('idle');
  const [alerts, setAlerts] = useState<RiskAlert[]>([]);
  const [interim, setInterim] = useState('');
  const [lastHeard, setLastHeard] = useState('');
  const [alertsShown, setAlertsShown] = useState(0);
  const [assessSource, setAssessSource] = useState<'gemini' | 'heuristic' | null>(null);

  const [wordTimes, setWordTimes] = useState<number[]>([]);
  const [flagCounts, setFlagCounts] = useState<Map<string, { count: number; pair: ConfusablePair }>>(
    () => new Map()
  );

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const listeningRef = useRef(false);
  const lastAlertedRef = useRef<Map<string, number>>(new Map());
  // The recognition callbacks outlive any single render, so they read the
  // model through a ref rather than closing over a stale one.
  const modelRef = useRef(model);
  useEffect(() => {
    modelRef.current = model;
  }, [model]);

  /* ---------------------------------------------------------------- */

  const pushAlert = useCallback((alert: RiskAlert) => {
    setAlerts((prev) => [alert, ...prev].slice(0, 4));
    setAlertsShown((n) => n + 1);
  }, []);

  const dismissAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const processTranscript = useCallback(
    async (text: string) => {
      const currentModel = modelRef.current;
      const trimmed = text.trim();
      if (!trimmed) return;

      setLastHeard(trimmed);

      const tokens = trimmed.split(/\s+/).map(normalizeWord).filter(Boolean);
      if (tokens.length === 0) return;

      const now = Date.now();
      setWordTimes((prev) =>
        [...prev, ...tokens.map(() => now)].filter((t) => now - t < 5 * 60_000)
      );

      if (!currentModel) return;

      // Which words could this listener's ears turn into a different word?
      const seen = new Set<string>();
      const hits: { word: string; pair: ConfusablePair }[] = [];
      for (const token of tokens) {
        if (seen.has(token)) continue;
        seen.add(token);
        const pair = lookupConfusion(currentModel, token);
        if (pair) hits.push({ word: token, pair });
      }

      if (hits.length === 0) return;

      // The coach cares about every occurrence, even suppressed ones.
      setFlagCounts((prev) => {
        const next = new Map(prev);
        for (const hit of hits) {
          const existing = next.get(hit.word);
          next.set(hit.word, {
            count: (existing?.count ?? 0) + 1,
            pair: hit.pair,
          });
        }
        return next;
      });

      const candidates = hits
        .filter((hit) => {
          const last = lastAlertedRef.current.get(hit.word);
          return last === undefined || now - last > REPEAT_SUPPRESSION_MS;
        })
        .sort((a, b) => b.pair.risk - a.pair.risk)
        .slice(0, MAX_CANDIDATES);

      if (candidates.length === 0) return;

      let assessments: Assessment[];
      try {
        const res = await fetch('/api/assess', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sentence: trimmed,
            candidates: candidates.map((c) => ({
              word: c.word,
              confusableWith: c.pair.word2,
            })),
          }),
        });
        if (!res.ok) throw new Error(`assess failed: ${res.status}`);
        const data = (await res.json()) as {
          assessments: Assessment[];
          source: 'gemini' | 'heuristic' | 'empty';
        };
        assessments = data.assessments ?? [];
        if (data.source === 'gemini' || data.source === 'heuristic') {
          setAssessSource(data.source);
        }
      } catch {
        assessments = heuristicAssessAll(candidates.map((c) => c.word));
        setAssessSource('heuristic');
      }

      for (const assessment of assessments) {
        if (!assessment.isLoadBearing) continue;
        const hit = candidates.find((c) => c.word === assessment.word);
        if (!hit) continue;

        lastAlertedRef.current.set(hit.word, Date.now());
        pushAlert({
          id: `${hit.word}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          word: hit.word,
          confusableWith: hit.pair.word2,
          soundLabel:
            PHONEME_FREQUENCIES[hit.pair.differingPhoneme]?.label ??
            hit.pair.differingPhoneme.toLowerCase(),
          dropped: hit.pair.otherPhoneme === null,
          category: assessment.category,
          sentence: trimmed,
          sayInstead: hit.pair.sayInstead,
        });
      }
    },
    [pushAlert]
  );

  /* ---------------------------------------------------------------- */

  const stop = useCallback(() => {
    listeningRef.current = false;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setInterim('');
    setStatus('idle');
  }, []);

  const start = useCallback(() => {
    if (typeof window === 'undefined') return;
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) {
      setStatus('unsupported');
      return;
    }

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      const transcript = result[0].transcript;
      if (result.isFinal) {
        setInterim('');
        void processTranscript(transcript);
      } else {
        setInterim(transcript);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        listeningRef.current = false;
        setStatus('denied');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setStatus('error');
      }
    };

    // Chrome ends the session after a pause; restart so a conversation can
    // breathe without the user re-arming the mic.
    recognition.onend = () => {
      if (listeningRef.current) {
        try {
          recognition.start();
        } catch {
          /* already restarting */
        }
      }
    };

    recognitionRef.current = recognition;
    listeningRef.current = true;
    setStatus('listening');
    try {
      recognition.start();
    } catch {
      /* start() throws if already running */
    }
  }, [processTranscript]);

  useEffect(() => {
    return () => {
      listeningRef.current = false;
      recognitionRef.current?.abort();
    };
  }, []);

  /* ---------------------------------------------------------------- */

  const stats = useMemo<LiveStats>(() => {
    // Measured from the most recent word rather than the wall clock, so the
    // figure describes how fast they were actually talking instead of decaying
    // toward zero during a pause.
    const latest = wordTimes.length > 0 ? wordTimes[wordTimes.length - 1] : 0;
    const recent = wordTimes.filter((t) => latest - t < WPM_WINDOW_MS);
    const wpm =
      recent.length >= 10
        ? Math.round((recent.length / WPM_WINDOW_MS) * 60_000)
        : null;

    const repeats = [...flagCounts.entries()]
      .map(([word, { count, pair }]) => ({ word, count, pair }))
      .filter((entry) => entry.count >= 3)
      .sort((a, b) => b.count - a.count);

    return { wpm, wordsHeard: wordTimes.length, alertsShown, repeats };
  }, [wordTimes, flagCounts, alertsShown]);

  return {
    status,
    listening: status === 'listening',
    start,
    stop,
    alerts,
    dismissAlert,
    interim,
    lastHeard,
    stats,
    assessSource,
  };
}
