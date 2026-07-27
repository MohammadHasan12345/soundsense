'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import ProfileChart from '@/components/ProfileChart';
import { useProfile } from '@/lib/profileContext';
import { PRESET_PROFILES, speechAverage } from '@/lib/audiogram';
import { PHONEME_FREQUENCIES, rankPhonemes } from '@/lib/phonemes';
import type { ConfusablePair } from '@/lib/confusionEngine';

const PAIRS_SHOWN = 48;

export default function ProfilePage() {
  const { profile, hydrated, model, dictState, modelFor, resetProfile } =
    useProfile();
  const [comparisonKey, setComparisonKey] = useState<string>('low-frequency');

  const lostSounds = useMemo(
    () => (profile ? rankPhonemes(profile).filter((p) => p.risk > 0.5) : []),
    [profile]
  );

  const comparison = useMemo(() => {
    const preset = PRESET_PROFILES[comparisonKey];
    if (!preset) return null;
    return { preset, model: modelFor(preset) };
  }, [comparisonKey, modelFor]);

  if (!hydrated) {
    return <Centered>Loading your profile…</Centered>;
  }

  if (!profile) {
    return (
      <Centered>
        <p className="text-muted">You haven&rsquo;t set up a hearing profile yet.</p>
        <Link
          href="/test"
          data-pressable
          data-lift
          className="mt-6 inline-block rounded-xl bg-foreground px-6 py-3.5 text-base font-medium text-background"
        >
          Take the 60-second test
        </Link>
      </Centered>
    );
  }

  const average = Math.round(speechAverage(profile));

  return (
    <div className="mx-auto w-full max-w-5xl px-5 py-14 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-muted-dim">
            Your hearing profile
          </p>
          <h1 className="mt-2.5 text-3xl font-medium tracking-tight sm:text-4xl">
            {lostSounds.length === 0
              ? 'Your ears are getting the whole alphabet'
              : `${lostSounds.length} speech sounds are slipping past you`}
          </h1>
        </div>
        <div className="text-right text-sm text-muted-dim">
          <p>
            {profile.source === 'tone-test'
              ? 'from your tone test'
              : profile.source === 'manual'
                ? 'entered by hand'
                : 'example profile'}
          </p>
          <p className="mt-1">
            {new Date(profile.testDate).toLocaleDateString()} · speech average{' '}
            <span className="font-mono">{average} dB</span>
          </p>
        </div>
      </header>

      {/* ---------------- audiogram ---------------- */}
      <section className="mt-9 rounded-2xl border border-line bg-panel p-6 sm:p-7">
        <ProfileChart profile={profile} />
      </section>

      {/* ---------------- lost sounds ---------------- */}
      <section className="mt-10">
        <h2 className="text-lg font-medium tracking-tight">
          Sounds your ears drop
        </h2>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">
          These are the sounds that arrive quieter than you can pick them out.
          Notice how few of them are vowels — vowels are loud and low, so they
          get through. What you lose are the consonants, and the consonants are
          what tell one word from another.
        </p>

        {lostSounds.length === 0 ? (
          <p className="mt-5 rounded-lg border border-safe/25 bg-safe/[0.04] p-4 text-base text-safe">
            Nothing is scoring as at-risk on this profile. Try the test again in
            a quieter room, or load one of the example profiles to see how the
            engine behaves.
          </p>
        ) : (
          <div className="mt-5 flex flex-wrap gap-2">
            {lostSounds.map(({ phoneme, risk, info }) => (
              <div
                key={phoneme}
                className="flex items-center gap-2.5 rounded-lg border border-risk/25 bg-risk/[0.05] py-2 pl-3 pr-3.5"
                title={`${Math.round(risk * 100)}% likely to be missed`}
              >
                <span className="font-mono text-lg text-risk">
                  {info.label}
                </span>
                <span className="text-sm text-muted-dim">
                  as in {info.example}
                </span>
                <span className="ml-1 font-mono text-xs text-risk/60">
                  {Math.round(risk * 100)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ---------------- confusable words ---------------- */}
      <section className="mt-12">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-lg font-medium tracking-tight">
            Words that will trip you up
          </h2>
          {model && (
            <p className="text-sm text-muted-dim">
              {model.unique.length.toLocaleString()} pairs found across the{' '}
              9,437 most common English words
            </p>
          )}
        </div>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">
          Every row is a pair of real words that, to your ears, arrive sounding
          the same. This list is yours — a different audiogram produces a
          completely different one.
        </p>

        <div className="mt-5">
          {dictState === 'loading' && <Skeleton />}
          {dictState === 'error' && (
            <p className="rounded-lg border border-line bg-panel p-4 text-base text-muted">
              Couldn&rsquo;t load the pronunciation dictionary. Run{' '}
              <code className="font-mono text-foreground">npm run build:dict</code>{' '}
              and reload.
            </p>
          )}
          {model && <PairGrid pairs={model.unique.slice(0, PAIRS_SHOWN)} />}
        </div>
      </section>

      {/* ---------------- comparison ---------------- */}
      <section className="mt-12">
        <h2 className="text-lg font-medium tracking-tight">
          The same engine, different ears
        </h2>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">
          This is the part generic captioning can&rsquo;t do. Swap the
          audiogram and the word list changes completely, because the sounds
          being lost are different.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {Object.entries(PRESET_PROFILES).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => setComparisonKey(key)}
              className={`rounded-full border px-4 py-2 text-[15px] ${
                comparisonKey === key
                  ? 'border-foreground/40 bg-panel-raised text-foreground'
                  : 'border-line text-muted hover:text-foreground'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <ComparisonColumn
            title="You"
            subtitle={
              profile.source === 'tone-test' ? 'from your tone test' : 'your profile'
            }
            pairs={model?.unique.slice(0, 8) ?? []}
          />
          <ComparisonColumn
            title={comparison?.preset.label ?? ''}
            subtitle="example profile"
            pairs={comparison?.model?.unique.slice(0, 8) ?? []}
          />
        </div>
      </section>

      {/* ---------------- footer actions ---------------- */}
      <div className="mt-14 flex flex-wrap items-center gap-4 border-t border-line pt-7">
        <Link
          href="/live"
          data-pressable
          data-lift
          className="rounded-xl bg-foreground px-6 py-3.5 text-base font-medium text-background hover:opacity-90"
        >
          Start listening →
        </Link>
        <Link
          href="/test"
          data-pressable
          className="text-base text-muted underline-offset-4 hover:text-foreground hover:underline"
        >
          Retake the test
        </Link>
        <button
          type="button"
          onClick={resetProfile}
          className="ml-auto text-base text-muted-dim transition-colors hover:text-foreground"
        >
          Delete my profile
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function PairGrid({ pairs }: { pairs: ConfusablePair[] }) {
  if (pairs.length === 0) {
    return (
      <p className="rounded-lg border border-line bg-panel p-4 text-base text-muted">
        No confusable pairs for this profile — the sounds that tell words apart
        are all still reaching you.
      </p>
    );
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {pairs.map((pair) => (
        <li
          key={`${pair.word1}-${pair.word2}`}
          className="rounded-xl border border-line bg-panel px-4 py-3.5 transition-colors duration-150 hover:border-line-strong hover:bg-panel-raised"
        >
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-medium">{pair.word1}</span>
            <span className="text-sm text-muted-dim">vs</span>
            <span className="text-lg text-muted">{pair.word2}</span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-sm">
            <span className="rounded-md bg-risk/10 px-2 py-0.5 font-mono text-risk">
              {pair.otherPhoneme ? 'swaps' : 'drops'} the{' '}
              {soundLabel(pair.differingPhoneme)}
            </span>
            <span className="font-mono text-muted-dim">
              {Math.round(pair.risk * 100)}%
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ComparisonColumn({
  title,
  subtitle,
  pairs,
}: {
  title: string;
  subtitle: string;
  pairs: ConfusablePair[];
}) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-6">
      <p className="text-base font-medium">{title}</p>
      <p className="mt-0.5 text-sm text-muted-dim">{subtitle}</p>
      <ul className="mt-4 space-y-2">
        {pairs.length === 0 && (
          <li className="text-sm text-muted-dim">nothing at risk</li>
        )}
        {pairs.map((pair) => (
          <li
            key={`${pair.word1}-${pair.word2}`}
            className="flex items-baseline gap-2 text-base"
          >
            <span className="text-foreground">{pair.word1}</span>
            <span className="text-muted-dim">/</span>
            <span className="text-muted">{pair.word2}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="ss-breathe h-[68px] rounded-lg border border-line bg-panel"
        />
      ))}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 py-24 text-center">
      {children}
    </div>
  );
}

/** ARPAbet is an internal detail — people read "th", not "TH". */
function soundLabel(phoneme: string): string {
  return PHONEME_FREQUENCIES[phoneme]?.label ?? phoneme.toLowerCase();
}
