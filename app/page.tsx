import Link from 'next/link';
import type { CSSProperties } from 'react';

const SAMPLE_SENTENCE =
  "So the appointment moved to fifteen past four, and I can't get there before then — take the second left after the pharmacy and I'll meet you outside.";

/** Stagger helper — the page assembles rather than flashing into place. */
const rise = (ms: number) => ({ '--ss-delay': `${ms}ms` }) as CSSProperties;

export default function Home() {
  return (
    <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
      {/* a single warm bloom behind the hero, the only decoration in the app */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] max-w-[130vw] -translate-x-1/2 rounded-full opacity-[0.16] blur-[110px]"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, var(--risk) 0%, transparent 68%)',
        }}
      />

      {/* ---------------- hero ---------------- */}
      <section className="relative py-20 sm:py-28">
        <p
          className="ss-rise text-xs uppercase tracking-[0.2em] text-muted-dim"
          style={rise(0)}
        >
          Sound for All
        </p>
        <h1
          className="ss-rise mt-5 max-w-3xl text-4xl font-medium leading-[1.08] tracking-tight sm:text-6xl"
          style={rise(70)}
        >
          Captions that know which sounds{' '}
          <span className="text-risk">your</span> ears drop
        </h1>
        <p
          className="ss-rise mt-7 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl"
          style={rise(140)}
        >
          Most hearing loss doesn&rsquo;t turn the volume down. It erases
          specific frequencies — and with them, the quiet high consonants that
          tell one word from another. SoundSense learns your hearing profile,
          then flags only the words you&rsquo;re likely to confuse.
        </p>

        <div
          className="ss-rise mt-10 flex flex-wrap items-center gap-5"
          style={rise(210)}
        >
          <Link
            href="/test"
            data-pressable
            data-lift
            className="rounded-xl bg-foreground px-7 py-4 text-base font-medium text-background hover:opacity-90"
          >
            Take the 60-second hearing test →
          </Link>
          <Link
            href="/profile"
            data-pressable
            className="text-base text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            Or enter your audiogram manually
          </Link>
        </div>
      </section>

      {/* ---------------- the mechanism ---------------- */}
      <Section title="Why volume doesn’t fix it">
        <div className="grid gap-8 md:grid-cols-2">
          <p className="text-base leading-relaxed text-muted sm:text-lg">
            Vowels are loud and low-pitched. They survive almost any hearing
            loss, which is why speech still <em>sounds</em> like speech.
            Consonants are the opposite — the{' '}
            <Sound>s</Sound>, <Sound>f</Sound>, <Sound>th</Sound> and{' '}
            <Sound>t</Sound> that separate words live at the top of the range
            and carry the least energy.
          </p>
          <p className="text-base leading-relaxed text-muted sm:text-lg">
            So the sentence arrives with its rhythm intact and its meaning
            gone. Turning it up amplifies the parts you already heard.{' '}
            <span className="text-foreground">
              Knowing exactly which sounds are missing is the only thing that
              tells you which words are at risk
            </span>{' '}
            — and that answer is different for every pair of ears.
          </p>
        </div>
      </Section>

      {/* ---------------- demo comparison ---------------- */}
      <Section title="The same sentence, two approaches">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-panel p-7">
            <p className="text-sm text-muted-dim">Standard captions</p>
            <p className="mt-5 text-base leading-relaxed text-muted sm:text-lg">
              {SAMPLE_SENTENCE}
            </p>
            <p className="mt-6 border-t border-line pt-5 text-sm leading-relaxed text-muted-dim">
              Everything, every time. You read instead of listening, and the
              words that actually mattered are buried in the ones that
              didn&rsquo;t.
            </p>
          </div>

          <div className="relative flex min-h-[280px] flex-col rounded-2xl border border-line bg-panel p-7">
            <p className="text-sm text-muted-dim">SoundSense</p>

            <div className="flex flex-1 flex-col items-end justify-center gap-3 py-6">
              <MiniCard
                word="fifteen"
                not="fifty"
                tag="a number"
                note="the ending is inaudible to you"
              />
              <MiniCard
                word="can't"
                not="can"
                tag="a negative"
                note="the final t is one your ears drop"
              />
            </div>

            <p className="mt-auto border-t border-line pt-5 text-sm leading-relaxed text-muted-dim">
              Two words. The rest of that sentence was never at risk for this
              listener, so it never appeared.
            </p>
          </div>
        </div>
      </Section>

      {/* ---------------- how it works ---------------- */}
      <Section title="How it works">
        <ol className="grid gap-9 md:grid-cols-3">
          <Step
            n="01"
            title="Test your hearing"
            body="Six tones, sixty seconds, in your browser. Or type in the audiogram you already have."
          />
          <Step
            n="02"
            title="We map your blind spots"
            body="Your thresholds become a list of speech sounds you're losing, and from that, every pair of common words those sounds fail to keep apart."
          />
          <Step
            n="03"
            title="Only see what you'd miss"
            body="Live speech is checked against your list, then against an LLM — would mishearing this actually change the meaning? Nearly always the answer is no, and the screen stays empty."
          />
        </ol>
      </Section>

      {/* ---------------- the thesis ---------------- */}
      <section className="border-t border-line py-16">
        <div className="rounded-3xl border border-risk/20 bg-risk/[0.03] p-8 sm:p-14">
          <p className="max-w-3xl text-2xl font-medium leading-snug tracking-tight sm:text-4xl">
            Accessibility isn&rsquo;t something you install on a disabled
            person.
          </p>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            Half of every conversation happens in someone else&rsquo;s mouth. So
            SoundSense runs the same engine in two directions: the deaf user
            sees the words their ears will get wrong, and the hearing person
            sees exactly how to say those words differently. Not &ldquo;speak
            up&rdquo; — <em>don&rsquo;t contract the negative, read the digits
            separately, face them while you talk.</em>
          </p>
          <Link
            href="/live"
            data-pressable
            data-lift
            className="mt-9 inline-block rounded-xl border border-line-strong bg-panel-raised px-6 py-3.5 text-base hover:border-muted-dim"
          >
            See both screens →
          </Link>
        </div>
      </section>

      <footer className="border-t border-line py-12 text-sm leading-relaxed text-muted-dim">
        <p className="max-w-2xl">
          Built for the Sound for All hackathon. Everything except the
          load-bearing check runs in your browser — your hearing profile never
          leaves this device. Not a medical hearing test; see an audiologist for
          that.
        </p>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-line py-16">
      <h2 className="text-sm uppercase tracking-[0.18em] text-muted-dim">
        {title}
      </h2>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Sound({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded bg-panel-raised px-1.5 py-0.5 font-mono text-[0.9em] text-foreground">
      {children}
    </span>
  );
}

function MiniCard({
  word,
  not,
  tag,
  note,
}: {
  word: string;
  not: string;
  tag: string;
  note: string;
}) {
  return (
    <div className="w-full max-w-[290px] rounded-xl border border-risk/30 bg-panel-raised p-5">
      <p className="text-xs uppercase tracking-[0.14em] text-risk/80">{tag}</p>
      <p className="mt-2.5 text-3xl font-medium leading-none tracking-tight text-risk">
        {word}
      </p>
      <p className="mt-3 text-sm text-muted">
        not <span className="text-muted-dim line-through">{not}</span>
      </p>
      <p className="mt-3 border-t border-line pt-3 text-sm text-muted-dim">
        {note}
      </p>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <li>
      <span className="font-mono text-sm text-risk/70">{n}</span>
      <h3 className="mt-3 text-lg font-medium tracking-tight">{title}</h3>
      <p className="mt-2.5 text-base leading-relaxed text-muted">{body}</p>
    </li>
  );
}
