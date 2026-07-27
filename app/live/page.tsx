'use client';

import Link from 'next/link';
import { useState } from 'react';
import LiveCaption from '@/components/LiveCaption';
import SpeakerCoach from '@/components/SpeakerCoach';
import { useProfile } from '@/lib/profileContext';
import { useLiveSession } from '@/lib/useLiveSession';

type View = 'listen' | 'coach';

export default function LivePage() {
  const { profile, hydrated, model, dictState } = useProfile();
  const session = useLiveSession(model);
  const [showTranscript, setShowTranscript] = useState(false);
  const [view, setView] = useState<View>('listen');

  if (!hydrated) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-5 py-24 text-muted">
        Loading…
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 py-24 text-center">
        <p className="text-muted">
          Live flagging needs to know which sounds your ears drop.
        </p>
        <Link
          href="/test"
          data-pressable
          data-lift
          className="mt-6 rounded-xl bg-foreground px-6 py-3.5 text-base font-medium text-background"
        >
          Take the 60-second test
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Live</h1>
          <p className="mt-1.5 text-base text-muted">
            Two screens, one engine — what you&rsquo;d miss, and how they can
            avoid causing it.
          </p>
        </div>

        <div className="flex gap-1 rounded-xl border border-line bg-panel p-1 lg:hidden">
          {(
            [
              ['listen', 'Listening'],
              ['coach', 'Coaching'],
            ] as [View, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`rounded-lg px-4 py-2 text-[15px] ${
                view === key
                  ? 'bg-panel-raised text-foreground'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className={view === 'listen' ? '' : 'hidden lg:block'}>
          <LiveCaption
            session={session}
            showTranscript={showTranscript}
            onToggleTranscript={() => setShowTranscript((v) => !v)}
            ready={dictState === 'ready' && model !== null}
          />

          <p className="mt-4 text-sm leading-relaxed text-muted-dim">
            Every word is checked against your personal confusion list, then
            against Gemini — is mishearing this one actually going to change
            what was said? Only the ones that pass both make it to the screen.
            {session.assessSource === 'heuristic' && (
              <span className="ml-1 text-risk/70">
                (running on the offline rules — no API key configured)
              </span>
            )}
          </p>
        </div>

        <div className={view === 'coach' ? '' : 'hidden lg:block'}>
          <SpeakerCoach profile={profile} stats={session.stats} />
        </div>
      </div>
    </div>
  );
}
