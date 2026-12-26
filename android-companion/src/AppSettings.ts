import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_KEY = 'cloud-dev-companion.theme';
const TEXT_SCALE_KEY = 'cloud-dev-companion.text-scale';
const PREFER_CHROME_KEY = 'cloud-dev-companion.prefer-chrome';

export function useAppSettings() {
  const [theme, setTheme] = useState<ThemePreference>('system');
  const [textScale, setTextScale] = useState(1);
  const [preferChrome, setPreferChrome] = useState(true);
  const [settingsError, setSettingsError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      AsyncStorage.getItem(THEME_KEY),
      AsyncStorage.getItem(TEXT_SCALE_KEY),
      AsyncStorage.getItem(PREFER_CHROME_KEY),
    ])
      .then(([savedTheme, savedScaleValue, savedChrome]) => {
        if (!active) {
          return;
        }
        const savedScale = Number(savedScaleValue);
        if (
          savedTheme === 'system' ||
          savedTheme === 'light' ||
          savedTheme === 'dark'
        ) {
          setTheme(savedTheme);
        }
        if ([1, 1.15, 1.3].includes(savedScale)) {
          setTextScale(savedScale);
        }
        if (savedChrome === 'true' || savedChrome === 'false') {
          setPreferChrome(savedChrome === 'true');
        }
      })
      .catch(() => {
        if (active) {
          setSettingsError(
            'Could not load saved settings. Defaults are being used.',
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const save = useCallback(async (key: string, value: string) => {
    try {
      await AsyncStorage.setItem(key, value);
      setSettingsError('');
    } catch {
      setSettingsError(
        'Could not save this setting. Check device storage and try again.',
      );
    }
  }, []);

  const updateTheme = useCallback(
    (value: ThemePreference) => {
      setTheme(value);
      save(THEME_KEY, value);
    },
    [save],
  );
  const updateTextScale = useCallback(
    (value: number) => {
      setTextScale(value);
      save(TEXT_SCALE_KEY, String(value));
    },
    [save],
  );
  const updatePreferChrome = useCallback(
    (value: boolean) => {
      setPreferChrome(value);
      save(PREFER_CHROME_KEY, String(value));
    },
    [save],
  );

  return {
    preferChrome,
    settingsError,
    textScale,
    theme,
    updatePreferChrome,
    updateTextScale,
    updateTheme,
  };
}
