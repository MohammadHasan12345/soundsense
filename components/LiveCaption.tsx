'use client';

import RiskWord from './RiskWord';
import type { useLiveSession } from '@/lib/useLiveSession';

type Session = ReturnType<typeof useLiveSession>;

/**
 * The live view. Almost all of it is empty, almost all of the time — that
 * emptiness is the product. Every other captioning tool prints every word;
 * this one stays quiet until a word arrives that your ears would actually
 * get wrong.
 */
export default function LiveCaption({
  session,
  showTranscript,
  onToggleTranscript,
  ready,
}: {
  session: Session;
  showTranscript: boolean;
  onToggleTranscript: () => void;
  ready: boolean;
}) {
  const { status, listening, start, stop, alerts, dismissAlert, interim, lastHeard, stats } =
    session;

  return (
    <div className="relative flex min-h-[70vh] flex-col overflow-hidden rounded-3xl border border-line bg-panel/40">
      {/* alert stack */}
      <div className="pointer-events-none absolute right-4 top-4 z-20 flex w-full max-w-sm flex-col items-end gap-3 sm:right-6 sm:top-6">
        {alerts.map((alert) => (
          <div key={alert.id} className="pointer-events-auto w-full">
            <RiskWord alert={alert} onDismiss={dismissAlert} />
          </div>
        ))}
      </div>

      {/* the quiet middle */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-24 text-center">
        {status === 'unsupported' ? (
          <Message
            title="This browser can’t listen"
            body="Live captioning uses the Web Speech API, which today means Chrome or Edge. Your hearing profile and word list still work everywhere."
          />
        ) : status === 'denied' ? (
          <Message
            title="Microphone blocked"
            body="Allow microphone access in your browser’s site settings, then start listening again."
          />
        ) : listening ? (
          <>
            <div className="relative flex h-20 w-20 items-center justify-center">
              {alerts.length === 0 && (
                <span className="ss-pulse-ring absolute inset-0 rounded-full border border-safe/25" />
              )}
              <span
                className={`h-3 w-3 rounded-full transition-colors duration-300 ${
                  alerts.length > 0 ? 'bg-risk' : 'ss-breathe bg-safe'
                }`}
              />
            </div>
            <p className="mt-7 max-w-sm text-base leading-relaxed text-muted-dim">
              {alerts.length > 0
                ? 'Something worth a second look.'
                : 'Listening. Nothing here is likely to trip you up.'}
            </p>
          </>
        ) : (
          <>
            <p className="max-w-md text-lg leading-relaxed text-muted">
              When you start listening, this screen stays empty. That&rsquo;s the
              point — words only appear when your ears would get them wrong.
            </p>
            {!ready && (
              <p className="mt-4 text-sm text-muted-dim">
                Loading your word list…
              </p>
            )}
          </>
        )}
      </div>

      {/* what's being heard — off by default */}
      {showTranscript && (
        <div className="border-t border-line px-6 py-5">
          <p className="text-xs uppercase tracking-[0.18em] text-muted-dim">
            what the microphone is hearing
          </p>
          <p className="mt-2.5 min-h-[3rem] text-base leading-relaxed text-muted-dim">
            {lastHeard}
            {interim && <span className="opacity-60"> {interim}</span>}
            {!lastHeard && !interim && <span className="opacity-40">—</span>}
          </p>
        </div>
      )}

      {/* controls */}
      <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-5 sm:px-6">
        <button
          type="button"
          onClick={listening ? stop : start}
          disabled={status === 'unsupported'}
          data-lift
          className={`rounded-xl px-6 py-3.5 text-base font-medium disabled:cursor-not-allowed disabled:opacity-40 ${
            listening
              ? 'border border-line-strong bg-panel-raised text-foreground hover:border-muted-dim'
              : 'bg-foreground text-background hover:opacity-90'
          }`}
        >
          {listening ? 'Stop listening' : 'Start listening'}
        </button>

        <button
          type="button"
          onClick={onToggleTranscript}
          className="rounded-xl px-4 py-3.5 text-[15px] text-muted hover:text-foreground"
        >
          {showTranscript ? 'Hide' : 'Show'}
          {' what’s being heard'}
        </button>

        <div className="ml-auto flex items-center gap-6 text-sm text-muted-dim">
          <span>
            <span className="font-mono text-muted">{stats.wordsHeard}</span> words
            heard
          </span>
          <span>
            <span className="font-mono text-risk/80">{stats.alertsShown}</span>{' '}
            flagged
          </span>
        </div>
      </div>
    </div>
  );
}

function Message({ title, body }: { title: string; body: string }) {
  return (
    <div className="max-w-md">
      <p className="text-lg font-medium">{title}</p>
      <p className="mt-3 text-base leading-relaxed text-muted">{body}</p>
    </div>
  );
}
