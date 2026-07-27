'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { HearingProfile } from './audiogram';
import {
  clearStoredProfile,
  getServerProfile,
  getStoredProfile,
  storeProfile,
  subscribeToProfile,
} from './audiogram';
import type { LoadedDict } from './cmuDict';
import { loadCmuDict } from './cmuDict';
import type { ConfusionModel } from './confusionEngine';
import { buildConfusionModel } from './confusionEngine';

type DictState = 'loading' | 'ready' | 'error';

type ProfileContextValue = {
  profile: HearingProfile | null;
  /** False until localStorage has been read, so pages don't flash the wrong state. */
  hydrated: boolean;
  saveProfile: (profile: HearingProfile) => void;
  resetProfile: () => void;
  dict: LoadedDict | null;
  dictState: DictState;
  /** Confusions for the *current* profile. Null until both are ready. */
  model: ConfusionModel | null;
  /** Build a model for some other profile — used to compare hearing profiles. */
  modelFor: (profile: HearingProfile) => ConfusionModel | null;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

const alwaysTrue = () => true;
const alwaysFalse = () => false;

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  // localStorage is an external store, so read it as one rather than
  // hydrating into state from an effect.
  const profile = useSyncExternalStore(
    subscribeToProfile,
    getStoredProfile,
    getServerProfile
  );
  const hydrated = useSyncExternalStore(
    subscribeToProfile,
    alwaysTrue,
    alwaysFalse
  );

  const [dict, setDict] = useState<LoadedDict | null>(null);
  const [dictState, setDictState] = useState<DictState>('loading');

  useEffect(() => {
    let alive = true;
    loadCmuDict()
      .then((loaded) => {
        if (!alive) return;
        setDict(loaded);
        setDictState('ready');
      })
      .catch(() => {
        if (alive) setDictState('error');
      });
    return () => {
      alive = false;
    };
  }, []);

  const saveProfile = useCallback((next: HearingProfile) => {
    storeProfile(next);
  }, []);

  const resetProfile = useCallback(() => {
    clearStoredProfile();
  }, []);

  // ~150ms over 9.4k words, so recomputing on profile change is fine.
  const model = useMemo(() => {
    if (!dict || !profile) return null;
    return buildConfusionModel(profile, dict);
  }, [dict, profile]);

  const modelFor = useCallback(
    (other: HearingProfile) => (dict ? buildConfusionModel(other, dict) : null),
    [dict]
  );

  const value = useMemo<ProfileContextValue>(
    () => ({
      profile,
      hydrated,
      saveProfile,
      resetProfile,
      dict,
      dictState,
      model,
      modelFor,
    }),
    [profile, hydrated, saveProfile, resetProfile, dict, dictState, model, modelFor]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside <ProfileProvider>');
  return ctx;
}
