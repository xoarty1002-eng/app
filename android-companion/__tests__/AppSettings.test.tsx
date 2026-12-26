import React from 'react';
import renderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppSettings } from '../src/AppSettings';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

let currentSettings: ReturnType<typeof useAppSettings>;

function SettingsHarness() {
  currentSettings = useAppSettings();
  return null;
}

describe('useAppSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
    jest.mocked(AsyncStorage.setItem).mockResolvedValue();
  });

  it('loads stored preferences and persists user changes', async () => {
    jest.mocked(AsyncStorage.getItem).mockImplementation(async key => {
      if (key.endsWith('.theme')) {
        return 'light';
      }
      if (key.endsWith('.text-scale')) {
        return '1.15';
      }
      if (key.endsWith('.prefer-chrome')) {
        return 'false';
      }
      if (key.endsWith('.open-codespaces-in-app')) {
        return 'false';
      }
      return null;
    });

    let screen!: renderer.ReactTestRenderer;
    await act(async () => {
      screen = renderer.create(<SettingsHarness />);
      await Promise.resolve();
    });

    expect(currentSettings.theme).toBe('light');
    expect(currentSettings.textScale).toBe(1.15);
    expect(currentSettings.preferChrome).toBe(false);
    expect(currentSettings.openCodespacesInApp).toBe(false);

    await act(async () => {
      currentSettings.updateTheme('dark');
      currentSettings.updateTextScale(1.3);
      currentSettings.updatePreferChrome(true);
      currentSettings.updateOpenCodespacesInApp(true);
    });

    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'cloud-dev-companion.theme',
      'dark',
    );
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'cloud-dev-companion.text-scale',
      '1.3',
    );
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'cloud-dev-companion.prefer-chrome',
      'true',
    );
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'cloud-dev-companion.open-codespaces-in-app',
      'true',
    );
    await act(async () => screen.unmount());
  });

  it('defaults to the in-app Codespace editor', async () => {
    let screen!: renderer.ReactTestRenderer;
    await act(async () => {
      screen = renderer.create(<SettingsHarness />);
      await Promise.resolve();
    });

    expect(currentSettings.openCodespacesInApp).toBe(true);
    await act(async () => screen.unmount());
  });

  it('surfaces storage write failures instead of hiding them', async () => {
    jest
      .mocked(AsyncStorage.setItem)
      .mockRejectedValue(new Error('storage unavailable'));
    let screen!: renderer.ReactTestRenderer;
    await act(async () => {
      screen = renderer.create(<SettingsHarness />);
      await Promise.resolve();
    });
    await act(async () => {
      currentSettings.updateTheme('light');
    });
    expect(currentSettings.settingsError).toContain('Could not save');
    await act(async () => screen.unmount());
  });
});
