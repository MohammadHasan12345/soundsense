'use client';

import { useState } from 'react';
import type { HearingProfile } from '@/lib/audiogram';
import {
  NORMAL_THRESHOLD,
  TEST_FREQUENCIES,
  PRESET_PROFILES,
  severityOf,
} from '@/lib/audiogram';

/**
 * The fallback path: someone who already has an audiogram printout can type it
 * in directly, which is more accurate than anything a laptop speaker can
 * measure. Also the fastest way to demo a profile you don't personally have.
 */
export default function AudiogramInput({
  initial,
  onSave,
}: {
  initial?: HearingProfile | null;
  onSave: (profile: HearingProfile) => void;
}) {
  const [thresholds, setThresholds] = useState<Record<number, number>>(() => {
    const base = initial?.thresholds;
    return Object.fromEntries(
      TEST_FREQUENCIES.map((f) => [f, base?.[f] ?? NORMAL_THRESHOLD])
    );
  });

  const set = (freq: number, value: number) =>
    setThresholds((prev) => ({ ...prev, [freq]: value }));

  return (
    <div className="rounded-2xl border border-line bg-panel p-7 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-lg font-medium tracking-tight">
          Enter it by hand
        </h3>
        <p className="text-sm text-muted-dim">
          Higher = you need it louder
        </p>
      </div>

      <p className="mt-2.5 max-w-xl text-base leading-relaxed text-muted">
        If you have an audiogram from an audiologist, read the numbers off the
        left-hand scale at each frequency and drop them in here. Otherwise,
        start from one of the shapes below.
      </p>

      <div className="mt-7 space-y-5">
        {TEST_FREQUENCIES.map((freq) => {
          const value = thresholds[freq];
          const severity = severityOf(value);
          return (
            <div key={freq}>
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor={`freq-${freq}`}
                  className="font-mono text-sm text-muted"
                >
                  {freq >= 1000 ? `${freq / 1000} kHz` : `${freq} Hz`}
                </label>
                <span className="text-sm text-muted-dim">
                  <span
                    className={
                      severity.key === 'fine' ? 'text-safe' : 'text-risk'
                    }
                  >
                    {severity.label}
                  </span>
                  <span className="ml-2 font-mono">{value} dB</span>
                </span>
              </div>
              <input
                id={`freq-${freq}`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={value}
                onChange={(e) => set(freq, Number(e.target.value))}
                className="mt-2 w-full accent-[var(--risk)]"
              />
            </div>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        <span className="self-center text-sm text-muted-dim">
          Start from:
        </span>
        {Object.entries(PRESET_PROFILES).map(([key, preset]) => (
          <button
            key={key}
            type="button"
            onClick={() => setThresholds({ ...preset.thresholds })}
            className="rounded-full border border-line px-4 py-2 text-[15px] text-muted hover:border-muted-dim hover:text-foreground"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() =>
          onSave({
            thresholds,
            testDate: new Date().toISOString(),
            source: 'manual',
          })
        }
        data-lift
        className="mt-8 w-full rounded-xl bg-foreground px-6 py-4 text-base font-medium text-background hover:opacity-90"
      >
        Save this profile
      </button>
    </div>
  );
}
