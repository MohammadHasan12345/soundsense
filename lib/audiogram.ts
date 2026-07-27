/**
 * The user's hearing profile: how loud a tone has to be, at each test
 * frequency, before they can hear it. Higher dB = more loss.
 *
 * Nothing here is clinical. The tone test runs through whatever speakers or
 * headphones the browser happens to be driving, so the numbers are relative,
 * not calibrated. They are good enough to tell which *end* of the spectrum a
 * person is losing, which is all the confusion engine needs.
 */

export const TEST_FREQUENCIES = [250, 500, 1000, 2000, 4000, 8000] as const;

export type TestFrequency = (typeof TEST_FREQUENCIES)[number];

export type HearingProfile = {
  /** Frequency (Hz) -> threshold in dB HL-ish. 0 = perfect, 100 = profound. */
  thresholds: Record<number, number>;
  testDate: string;
  /** How the profile was produced, so the UI can caveat appropriately. */
  source: 'tone-test' | 'manual' | 'preset';
  /** Optional label, used for the built-in demo profiles. */
  label?: string;
};

export const NORMAL_THRESHOLD = 20;

/** Severity bands, used for plain-language copy. Never shown as jargon. */
export function severityOf(dB: number): {
  key: 'fine' | 'mild' | 'moderate' | 'severe' | 'profound';
  label: string;
} {
  if (dB <= 25) return { key: 'fine', label: 'comes through fine' };
  if (dB <= 40) return { key: 'mild', label: 'a little faint' };
  if (dB <= 60) return { key: 'moderate', label: 'often missed' };
  if (dB <= 80) return { key: 'severe', label: 'usually missed' };
  return { key: 'profound', label: 'almost never heard' };
}

export function emptyProfile(source: HearingProfile['source'] = 'manual'): HearingProfile {
  return {
    thresholds: Object.fromEntries(
      TEST_FREQUENCIES.map((f) => [f, NORMAL_THRESHOLD])
    ),
    testDate: new Date().toISOString(),
    source,
  };
}

/**
 * Estimated threshold at an arbitrary frequency, interpolated on a log scale
 * (which is how frequency is perceived, and how audiograms are plotted).
 * Frequencies outside the tested range clamp to the nearest tested value.
 */
export function thresholdAt(profile: HearingProfile, freq: number): number {
  const points = Object.entries(profile.thresholds)
    .map(([f, dB]) => [Number(f), dB] as [number, number])
    .filter(([f]) => Number.isFinite(f))
    .sort((a, b) => a[0] - b[0]);

  if (points.length === 0) return NORMAL_THRESHOLD;
  if (freq <= points[0][0]) return points[0][1];
  if (freq >= points[points.length - 1][0]) return points[points.length - 1][1];

  for (let i = 0; i < points.length - 1; i++) {
    const [f1, d1] = points[i];
    const [f2, d2] = points[i + 1];
    if (freq >= f1 && freq <= f2) {
      const t = (Math.log2(freq) - Math.log2(f1)) / (Math.log2(f2) - Math.log2(f1));
      return d1 + t * (d2 - d1);
    }
  }
  return points[points.length - 1][1];
}

/**
 * The worst (highest) threshold anywhere inside a frequency band. We sample
 * the band rather than only using tested points so that narrow bands — /m/ at
 * 200-400 Hz, say — still get a sensible answer.
 */
export function worstThresholdInBand(
  profile: HearingProfile,
  low: number,
  high: number
): number {
  const samples: number[] = [low, high, Math.sqrt(low * high)];
  for (const f of TEST_FREQUENCIES) {
    if (f >= low && f <= high) samples.push(f);
  }
  return Math.max(...samples.map((f) => thresholdAt(profile, f)));
}

/** Average threshold across the speech-critical range. Used for headline copy. */
export function speechAverage(profile: HearingProfile): number {
  const speechFreqs = [500, 1000, 2000, 4000];
  const sum = speechFreqs.reduce((acc, f) => acc + thresholdAt(profile, f), 0);
  return sum / speechFreqs.length;
}

/* ------------------------------------------------------------------ */
/* Persistence                                                         */
/* ------------------------------------------------------------------ */

/*
 * localStorage exposed as an external store, so React can read it with
 * useSyncExternalStore instead of a hydrate-then-setState effect. The snapshot
 * has to be referentially stable between reads or React re-renders forever —
 * hence the raw-string cache.
 */

const STORAGE_KEY = 'soundsense.profile';

let cachedRaw: string | null = null;
let cachedProfile: HearingProfile | null = null;
let primed = false;

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function parseProfile(raw: string | null): HearingProfile | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as HearingProfile;
    return parsed?.thresholds ? parsed : null;
  } catch {
    return null;
  }
}

export function subscribeToProfile(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab editing the same profile should show up here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) notify();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function getStoredProfile(): HearingProfile | null {
  if (typeof window === 'undefined') return null;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  if (!primed || raw !== cachedRaw) {
    cachedRaw = raw;
    cachedProfile = parseProfile(raw);
    primed = true;
  }
  return cachedProfile;
}

/** Server render has no storage — always null, and stable. */
export function getServerProfile(): HearingProfile | null {
  return null;
}

export function storeProfile(profile: HearingProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* private browsing / quota — the app still works, it just won't remember */
  }
  notify();
}

export function clearStoredProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
  notify();
}

/* ------------------------------------------------------------------ */
/* Demo presets — used on the profile page to show how different ears  */
/* produce completely different word lists.                            */
/* ------------------------------------------------------------------ */

export const PRESET_PROFILES: Record<string, HearingProfile> = {
  'high-frequency': {
    label: 'Sloping high-frequency loss',
    source: 'preset',
    testDate: '2026-01-01T00:00:00.000Z',
    thresholds: { 250: 15, 500: 20, 1000: 30, 2000: 55, 4000: 70, 8000: 80 },
  },
  'noise-notch': {
    label: 'Noise-notch loss',
    source: 'preset',
    testDate: '2026-01-01T00:00:00.000Z',
    thresholds: { 250: 10, 500: 10, 1000: 15, 2000: 30, 4000: 65, 8000: 35 },
  },
  'low-frequency': {
    label: 'Reverse-slope (low-frequency) loss',
    source: 'preset',
    testDate: '2026-01-01T00:00:00.000Z',
    thresholds: { 250: 65, 500: 55, 1000: 40, 2000: 20, 4000: 15, 8000: 20 },
  },
  flat: {
    label: 'Flat moderate loss',
    source: 'preset',
    testDate: '2026-01-01T00:00:00.000Z',
    thresholds: { 250: 50, 500: 50, 1000: 55, 2000: 55, 4000: 55, 8000: 60 },
  },
};
