'use client';

import { useEffect, useRef, useState } from 'react';
import type { RiskAlert } from '@/lib/useLiveSession';
import { categoryLabel } from '@/lib/loadBearing';

const VISIBLE_MS = 8000;
const EXIT_MS = 200;

/**
 * One flagged word. This is the only thing that ever appears on the live
 * screen, so it has to say everything in a glance: the word, the twin it
 * could be mistaken for, and the sound that separates them.
 *
 * It is also the one place motion is worth spending: the card arriving is
 * the entire signal, and a hard cut would read as a glitch rather than an
 * alert. Entry is unhurried, exit is quick — the user is reading on the way
 * in and has moved on by the way out.
 */
export default function RiskWord({
  alert,
  onDismiss,
}: {
  alert: RiskAlert;
  onDismiss: (id: string) => void;
}) {
  const [leaving, setLeaving] = useState(false);
  const hoveredRef = useRef(false);
  const startedRef = useRef(0);

  useEffect(() => {
    let raf = 0;
    startedRef.current = Date.now();
    const tick = () => {
      if (hoveredRef.current) {
        startedRef.current = Date.now();
      } else if (Date.now() - startedRef.current > VISIBLE_MS) {
        setLeaving(true);
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => onDismiss(alert.id), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [leaving, alert.id, onDismiss]);

  return (
    <div
      role="status"
      onMouseEnter={() => {
        hoveredRef.current = true;
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        startedRef.current = Date.now();
      }}
      className={`ss-slide-in ${
        leaving ? 'ss-fade-out' : ''
      } w-full max-w-sm rounded-2xl border border-risk/30 bg-panel-raised/95 p-6 shadow-[0_16px_50px_-16px_rgba(0,0,0,0.9)] backdrop-blur`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full border border-risk/25 px-2.5 py-1 text-xs uppercase tracking-[0.14em] text-risk/80">
          {categoryLabel(alert.category)}
        </span>
        <button
          type="button"
          onClick={() => setLeaving(true)}
          aria-label="Dismiss"
          className="-mr-1.5 -mt-1.5 rounded-lg p-2 text-muted-dim hover:text-foreground"
        >
          <svg width="13" height="13" viewBox="0 0 12 12" aria-hidden="true">
            <path
              d="M1 1l10 10M11 1L1 11"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <p className="mt-4 text-[42px] font-medium leading-none tracking-tight text-risk">
        {alert.word}
      </p>

      <p className="mt-3.5 text-base text-muted">
        not <span className="text-muted-dim line-through">{alert.confusableWith}</span>
      </p>

      <p className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-muted-dim">
        {alert.dropped ? (
          <>
            the <span className="font-mono text-risk/80">{alert.soundLabel}</span>{' '}
            is one your ears drop
          </>
        ) : (
          <>
            hinges on the{' '}
            <span className="font-mono text-risk/80">{alert.soundLabel}</span> —
            a sound your ears drop
          </>
        )}
      </p>

      {alert.sayInstead && (
        <p className="mt-2.5 text-sm text-muted-dim">
          ask for <span className="text-foreground">{alert.sayInstead}</span>
        </p>
      )}
    </div>
  );
}
