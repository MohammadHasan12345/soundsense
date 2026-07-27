'use client';

import { useMemo } from 'react';
import type { HearingProfile } from '@/lib/audiogram';
import { speakerTips } from '@/lib/coach';
import type { LiveStats } from '@/lib/useLiveSession';

const FAST_WPM = 160;

/**
 * The panel for the person doing the talking — on their own phone, or on a
 * shared screen. Same engine as the listener's view, pointed the other way:
 * instead of "here's the word you'd miss", it's "here's how to say it so they
 * don't have to".
 */
export default function SpeakerCoach({
  profile,
  stats,
}: {
  profile: HearingProfile;
  stats?: LiveStats;
}) {
  const tips = useMemo(() => speakerTips(profile), [profile]);
  const fast = stats?.wpm != null && stats.wpm > FAST_WPM;
  const repeats = stats?.repeats ?? [];

  return (
    <aside className="rounded-3xl border border-line bg-panel p-7">
      <header>
        <p className="text-xs uppercase tracking-[0.18em] text-muted-dim">
          For the person speaking
        </p>
        <h2 className="mt-2.5 text-xl font-medium tracking-tight">
          How to be easier to hear
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          These aren&rsquo;t generic tips. They come from which sounds this
          person&rsquo;s ears actually drop — the same data driving the word
          alerts on the other screen.
        </p>
      </header>

      {/* live coaching */}
      {(fast || repeats.length > 0) && (
        <div className="mt-7 space-y-3">
          {fast && (
            <div className="ss-slide-in rounded-xl border border-risk/25 bg-risk/[0.05] px-5 py-4">
              <p className="text-base text-risk">
                ~{stats?.wpm} words per minute — try slowing down
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                At this pace the consonants get compressed, and those are
                already the parts they can&rsquo;t hear.
              </p>
            </div>
          )}

          {repeats.slice(0, 2).map((repeat) => (
            <div
              key={repeat.word}
              className="ss-slide-in rounded-xl border border-line-strong bg-panel-raised px-5 py-4"
            >
              <p className="text-base">
                <span className="text-risk">{repeat.word}</span> has come up{' '}
                {repeat.count} times
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                {repeat.pair.sayInstead ? (
                  <>
                    Consider saying{' '}
                    <span className="text-foreground">
                      {repeat.pair.sayInstead}
                    </span>{' '}
                    instead.
                  </>
                ) : (
                  <>
                    It can arrive as &ldquo;{repeat.pair.word2}&rdquo;. Worth
                    rephrasing rather than repeating.
                  </>
                )}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* static tips */}
      <ul className="mt-7 space-y-6">
        {tips.map((tip, index) => (
          <li key={tip.id}>
            <div className="flex gap-3.5">
              <span className="mt-0.5 font-mono text-sm text-muted-dim">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="min-w-0">
                <p className="text-base font-medium leading-snug">{tip.title}</p>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
                  {tip.body}
                </p>
                {tip.instead && (
                  <div className="mt-3 space-y-1.5 rounded-lg border border-line bg-background/60 px-4 py-3 text-[15px]">
                    <p className="text-muted-dim">
                      <span className="mr-2 text-muted-dim/70">instead of</span>
                      <span className="line-through">{tip.instead.avoid}</span>
                    </p>
                    <p className="text-foreground">
                      <span className="mr-2 text-muted-dim/70">say</span>
                      {tip.instead.say}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
