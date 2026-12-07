import { useCallback, useEffect, useState } from 'react';
import type { OptionalModulesConfig, ThemeMode, UserPreferences } from '../domain/types';

const PREFS_KEY = 'observatorio:preferences:v1';

const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  discreetMode: false,
  modules: {
    impulsivity: false,
    recovery: false,
    menstrualCycle: false,
  },
};

function loadInitialPreferences(): UserPreferences {
  if (typeof localStorage === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      return {
        ...DEFAULT_PREFERENCES,
        theme: prefersDark ? 'dark' : 'light',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      theme: parsed?.theme === 'dark' ? 'dark' : 'light',
      discreetMode: Boolean(parsed?.discreetMode),
      modules: {
        impulsivity: Boolean(parsed?.modules?.impulsivity),
        recovery: Boolean(parsed?.modules?.recovery),
        menstrualCycle: Boolean(parsed?.modules?.menstrualCycle),
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function usePreferences() {
  const [preferences, setPreferences] = useState<UserPreferences>(loadInitialPreferences);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', preferences.theme === 'dark' ? '#111210' : '#F7F5F0');
    }
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage write error
    }
  }, [preferences]);

  const setTheme = useCallback((theme: ThemeMode) => {
    setPreferences((prev) => ({ ...prev, theme }));
  }, []);

  const toggleDiscreetMode = useCallback(() => {
    setPreferences((prev) => ({ ...prev, discreetMode: !prev.discreetMode }));
  }, []);

  const toggleModule = useCallback((moduleKey: keyof OptionalModulesConfig) => {
    setPreferences((prev) => ({
      ...prev,
      modules: {
        ...prev.modules,
        [moduleKey]: !prev.modules[moduleKey],
      },
    }));
  }, []);

  return {
    preferences,
    setTheme,
    toggleDiscreetMode,
    toggleModule,
  };
}
