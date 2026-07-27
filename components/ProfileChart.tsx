'use client';

import { useMemo } from 'react';
import type { HearingProfile } from '@/lib/audiogram';
import { TEST_FREQUENCIES } from '@/lib/audiogram';
import { PHONEME_FREQUENCIES, phonemeRisk } from '@/lib/phonemes';

/*
 * An audiogram, read the way audiologists read one: quiet at the top, loud at
 * the bottom. Anything sitting *above* your line is a sound that never
 * reaches you.
 *
 * The speech sounds are plotted on the same axes — this is the "speech
 * banana" — which is what makes the whole idea legible in one glance: the
 * vowels sit low and left where almost everyone still hears them, and the
 * consonants that tell words apart sit high and right, right where the line
 * usually falls away.
 */

const W = 720;
const H = 400;
const PAD = { top: 24, right: 20, bottom: 38, left: 46 };

const F_MIN = 190;
const F_MAX = 9600;
const DB_MAX = 110;

/** A readable subset — the full 40 phonemes overlap into mush. */
const PLOTTED = [
  'M', 'N', 'NG', 'UW', 'AA', 'AE', 'IY', 'ER', 'L', 'R', 'W', 'Y',
  'B', 'D', 'G', 'P', 'T', 'K', 'JH', 'CH', 'SH', 'V', 'Z', 'F', 'S', 'TH', 'HH',
];

const plotX = (freq: number) =>
  PAD.left +
  ((Math.log2(freq) - Math.log2(F_MIN)) / (Math.log2(F_MAX) - Math.log2(F_MIN))) *
    (W - PAD.left - PAD.right);

const plotY = (dB: number) =>
  PAD.top + (dB / DB_MAX) * (H - PAD.top - PAD.bottom);

type Marker = { phoneme: string; label: string; x: number; y: number; risk: number };

/** Nudge overlapping labels apart so every sound stays readable. */
function deoverlap(markers: Marker[]): Marker[] {
  const placed: Marker[] = [];
  for (const m of [...markers].sort((a, b) => a.x - b.x)) {
    const next = { ...m };
    let guard = 0;
    while (
      guard++ < 24 &&
      placed.some((p) => Math.abs(p.x - next.x) < 19 && Math.abs(p.y - next.y) < 15)
    ) {
      next.y += guard % 2 === 1 ? -15 : 15;
    }
    placed.push(next);
  }
  return placed;
}

export default function ProfileChart({
  profile,
  className = '',
}: {
  profile: HearingProfile;
  className?: string;
}) {
  const markers = useMemo(() => {
    const raw: Marker[] = PLOTTED.map((phoneme) => {
      const info = PHONEME_FREQUENCIES[phoneme];
      const center = Math.sqrt(info.freqRange[0] * info.freqRange[1]);
      return {
        phoneme,
        label: info.label,
        x: plotX(center),
        y: plotY(info.intensity),
        risk: phonemeRisk(phoneme, profile),
      };
    });
    return deoverlap(raw);
  }, [profile]);

  const points = TEST_FREQUENCIES.map((f) => ({
    freq: f,
    dB: profile.thresholds[f] ?? 20,
    x: plotX(f),
    y: plotY(profile.thresholds[f] ?? 20),
  }));

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  // Everything above the line is out of reach — shade it.
  const areaPath = `M${points[0].x},${PAD.top} ${points
    .map((p) => `L${p.x},${p.y}`)
    .join(' ')} L${points[points.length - 1].x},${PAD.top} Z`;

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
        role="img"
        aria-label="Your hearing profile plotted against the speech sounds of English"
      >
        {/* dB gridlines */}
        {[0, 20, 40, 60, 80, 100].map((dB) => (
          <g key={dB}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={plotY(dB)}
              y2={plotY(dB)}
              stroke="var(--border)"
              strokeWidth={1}
            />
            <text
              x={PAD.left - 10}
              y={plotY(dB) + 4}
              textAnchor="end"
              fontSize={11.5}
              fill="var(--muted-dim)"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {dB}
            </text>
          </g>
        ))}

        {/* frequency gridlines */}
        {TEST_FREQUENCIES.map((f) => (
          <g key={f}>
            <line
              x1={plotX(f)}
              x2={plotX(f)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="var(--border)"
              strokeWidth={1}
            />
            <text
              x={plotX(f)}
              y={H - PAD.bottom + 18}
              textAnchor="middle"
              fontSize={11.5}
              fill="var(--muted-dim)"
              fontFamily="var(--font-geist-mono), monospace"
            >
              {f >= 1000 ? `${f / 1000}k` : f}
            </text>
          </g>
        ))}

        {/* the region you cannot reach */}
        <path d={areaPath} fill="var(--risk)" opacity={0.07} />

        {/* speech sounds */}
        {markers.map((m) => {
          const lost = m.risk > 0.5;
          return (
            <g key={m.phoneme}>
              <circle
                cx={m.x}
                cy={m.y}
                r={9.5}
                fill={lost ? 'var(--risk)' : 'var(--panel-raised)'}
                fillOpacity={lost ? 0.16 : 1}
                stroke={lost ? 'var(--risk)' : 'var(--border-strong)'}
                strokeWidth={1}
                strokeOpacity={lost ? 0.55 : 1}
              />
              <text
                x={m.x}
                y={m.y + 3.5}
                textAnchor="middle"
                fontSize={10.5}
                fill={lost ? 'var(--risk)' : 'var(--muted)'}
                fontFamily="var(--font-geist-mono), monospace"
              >
                {m.label}
              </text>
            </g>
          );
        })}

        {/* the user's threshold line — drawn in once, left to right, so the
            eye follows the slope rather than being handed a finished shape */}
        <path
          className="ss-draw"
          pathLength={1}
          d={linePath}
          fill="none"
          stroke="var(--foreground)"
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.85}
        />
        {points.map((p) => (
          <circle
            key={p.freq}
            cx={p.x}
            cy={p.y}
            r={3.5}
            fill="var(--background)"
            stroke="var(--foreground)"
            strokeWidth={2}
          />
        ))}

        <text
          x={PAD.left - 10}
          y={PAD.top - 10}
          textAnchor="end"
          fontSize={10.5}
          fill="var(--muted-dim)"
        >
          quiet
        </text>
      </svg>

      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-muted-dim">
        <span className="flex items-center gap-2">
          <span className="h-[2px] w-5 rounded bg-foreground/80" />
          your hearing
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full border border-risk/60 bg-risk/15" />
          sounds that fall in your quiet zone
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full border border-line-strong bg-panel-raised" />
          sounds that still reach you
        </span>
      </div>
    </div>
  );
}
