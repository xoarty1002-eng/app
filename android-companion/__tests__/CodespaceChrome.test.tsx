import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, Linking } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { CodespaceChrome } from '../src/CodespaceChrome';

jest.mock('@react-native-clipboard/clipboard', () => ({
  __esModule: true,
  default: {
    getString: jest.fn(),
    setString: jest.fn(),
  },
}));

jest.mock('react-native', () => {
  const mockedReact = jest.requireActual('react');
  const component = (name: string) => {
    const MockComponent = ({
      children,
      ...props
    }: {
      children?: React.ReactNode;
    }) => mockedReact.createElement(name, props, children);
    return MockComponent;
  };
  return {
    Alert: { alert: jest.fn() },
    Linking: { openURL: jest.fn() },
    Platform: { OS: 'android' },
    Pressable: component('pressable'),
    ScrollView: component('scroll-view'),
    StyleSheet: { create: (styles: object) => styles, hairlineWidth: 1 },
    Text: component('text'),
    TextInput: component('text-input'),
    View: component('view'),
    useWindowDimensions: () => ({
      width: 400,
      height: 800,
      scale: 1,
      fontScale: 1,
    }),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const mockedReact = jest.requireActual('react');
  return {
    SafeAreaView: ({ children, ...props }: { children?: React.ReactNode }) =>
      mockedReact.createElement('safe-area', props, children),
  };
});

describe('CodespaceChrome', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Clipboard.getString).mockResolvedValue('');
    jest.mocked(Clipboard.setString).mockImplementation(() => {});
  });

  const codespace = {
    name: 'bright-space',
    displayName: 'Mobile beta',
    repository: 'octo/example',
    state: 'Available',
    webUrl: 'https://bright-space-12345.github.dev/',
  };

  it('opens the validated Codespace URL in Chrome from the native screen', async () => {
    jest.mocked(Linking.openURL).mockResolvedValue(undefined);
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceChrome
          codespace={codespace}
          onClose={jest.fn()}
          preferChrome
          sourceUrl={codespace.webUrl}
          textScale={1}
          themeMode="dark"
        />,
      );
    });

    await act(async () => {
      await screen.root
        .findByProps({ accessibilityLabel: 'Open Codespace in Google Chrome' })
        .props.onPress();
    });

    expect(Linking.openURL).toHaveBeenCalledWith(
      `googlechrome://navigate?url=${encodeURIComponent(codespace.webUrl)}`,
    );
    expect(
      screen.root.findAll(
        node =>
          typeof node.props.children === 'string' &&
          node.props.children.includes('Install app'),
      ).length,
    ).toBeGreaterThan(0);
    act(() => screen.unmount());
  });

  it('falls back to the default browser when Chrome is unavailable', async () => {
    jest
      .mocked(Linking.openURL)
      .mockRejectedValueOnce(new Error('Chrome unavailable'))
      .mockResolvedValueOnce(undefined);
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceChrome
          codespace={codespace}
          onClose={jest.fn()}
          preferChrome
          sourceUrl={codespace.webUrl}
          textScale={1}
          themeMode="dark"
        />,
      );
    });

    await act(async () => {
      await screen.root
        .findByProps({ accessibilityLabel: 'Open Codespace in Google Chrome' })
        .props.onPress();
    });

    expect(Linking.openURL).toHaveBeenNthCalledWith(
      2,
      'https://bright-space-12345.github.dev/',
    );
    act(() => screen.unmount());
  });

  it('explains when no browser can open the Codespace URL', async () => {
    jest.mocked(Linking.openURL).mockRejectedValue(new Error('No handler'));
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceChrome
          codespace={codespace}
          onClose={jest.fn()}
          preferChrome
          sourceUrl={codespace.webUrl}
          textScale={1}
          themeMode="dark"
        />,
      );
    });

    await act(async () => {
      await screen.root
        .findByProps({ accessibilityLabel: 'Open Codespace in Google Chrome' })
        .props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Unable to open Codespace',
      expect.stringContaining('another browser'),
    );
    act(() => screen.unmount());
  });

  it('pastes clipboard text, adds PowerShell snippets, and copies the result', async () => {
    jest.mocked(Clipboard.getString).mockResolvedValue('Get-Location');
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceChrome
          codespace={codespace}
          onClose={jest.fn()}
          preferChrome
          sourceUrl={codespace.webUrl}
          textScale={1}
          themeMode="dark"
        />,
      );
    });

    await act(async () => {
      await screen.root
        .findByProps({ accessibilityLabel: 'Paste from clipboard' })
        .props.onPress();
    });
    expect(
      screen.root.findByProps({ accessibilityLabel: 'Codespaces command text' })
        .props.value,
    ).toBe('Get-Location');

    act(() => {
      screen.root
        .findByProps({
          accessibilityLabel: 'Add PowerShell snippet git status --short',
        })
        .props.onPress();
    });
    const commandText = 'Get-Location\ngit status --short';
    expect(
      screen.root.findByProps({ accessibilityLabel: 'Codespaces command text' })
        .props.value,
    ).toBe(commandText);

    await act(async () => {
      await screen.root
        .findByProps({
          accessibilityLabel: 'Copy command text to clipboard',
        })
        .props.onPress();
    });
    expect(Clipboard.setString).toHaveBeenCalledWith(commandText);
    act(() => screen.unmount());
  });
});
