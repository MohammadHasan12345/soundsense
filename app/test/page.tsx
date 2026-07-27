'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ToneTest from '@/components/ToneTest';
import AudiogramInput from '@/components/AudiogramInput';
import { useProfile } from '@/lib/profileContext';
import type { HearingProfile } from '@/lib/audiogram';

export default function TestPage() {
  const router = useRouter();
  const { profile, saveProfile } = useProfile();
  const [showManual, setShowManual] = useState(false);

  const finish = (next: HearingProfile) => {
    saveProfile(next);
    router.push('/profile');
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-14 sm:px-8">
      <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">
        Find out which sounds reach you
      </h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">
        Six tones, from the low rumble of a vowel to the high hiss of an{' '}
        <span className="rounded bg-panel-raised px-1.5 py-0.5 font-mono text-[0.9em] text-foreground">
          s
        </span>
        . Tell us which ones you can hear. That&rsquo;s the whole test.
      </p>

      <div className="mt-10">
        <ToneTest onComplete={finish} />
      </div>

      <div className="mt-10 border-t border-line pt-7">
        <button
          type="button"
          onClick={() => setShowManual((v) => !v)}
          className="text-base text-muted hover:text-foreground"
        >
          {showManual ? '− Hide manual entry' : '+ I already have an audiogram'}
        </button>

        {showManual && (
          <div className="mt-5">
            <AudiogramInput initial={profile} onSave={finish} />
          </div>
        )}
      </div>
    </div>
  );
}
