'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useProfile } from '@/lib/profileContext';

const LINKS = [
  { href: '/test', label: 'Hearing test' },
  { href: '/profile', label: 'Your profile' },
  { href: '/live', label: 'Live' },
];

export default function SiteNav() {
  const pathname = usePathname();
  const { profile, hydrated } = useProfile();

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-background/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-5 sm:px-8">
        <Link
          href="/"
          data-pressable
          className="flex items-center gap-2.5 text-base font-medium tracking-tight"
        >
          <WaveMark />
          SoundSense
        </Link>

        <div className="ml-auto flex items-center gap-1">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                data-pressable
                aria-current={active ? 'page' : undefined}
                className={`rounded-lg px-3.5 py-2 text-[15px] ${
                  active
                    ? 'bg-panel-raised text-foreground'
                    : 'text-muted hover:text-foreground'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          {hydrated && (
            <span
              className={`ml-2 hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] sm:flex ${
                profile
                  ? 'border-safe/30 text-safe'
                  : 'border-line text-muted-dim'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  profile ? 'bg-safe' : 'bg-muted-dim'
                }`}
              />
              {profile ? 'profile loaded' : 'no profile yet'}
            </span>
          )}
        </div>
      </nav>
    </header>
  );
}

function WaveMark() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Left bars are tall (low frequencies survive), right bars fade out —
          the shape of the loss this app is about. */}
      <rect x="1" y="6" width="2" height="8" rx="1" fill="var(--foreground)" />
      <rect x="5" y="3" width="2" height="14" rx="1" fill="var(--foreground)" />
      <rect x="9" y="5" width="2" height="10" rx="1" fill="var(--foreground)" opacity="0.7" />
      <rect x="13" y="7" width="2" height="6" rx="1" fill="var(--risk)" opacity="0.6" />
      <rect x="17" y="9" width="2" height="2" rx="1" fill="var(--risk)" opacity="0.35" />
    </svg>
  );
}
