import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Alert, BackHandler, Linking } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { CodespaceBrowser } from '../src/CodespaceBrowser';

jest.mock('@react-native-clipboard/clipboard', () => ({
  __esModule: true,
  default: {
    getString: jest.fn(),
    setString: jest.fn(),
  },
}));

jest.mock('react-native-webview', () => {
  const mockedReact = jest.requireActual('react');
  return {
    __esModule: true,
    default: mockedReact.forwardRef(
      (props: Record<string, unknown>, _ref: React.Ref<unknown>) =>
        mockedReact.createElement('webview', props),
    ),
  };
});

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
    ActivityIndicator: component('activity-indicator'),
    Alert: { alert: jest.fn() },
    BackHandler: {
      addEventListener: jest.fn(() => ({ remove: jest.fn() })),
    },
    Linking: { openURL: jest.fn() },
    Platform: { OS: 'android' },
    Pressable: component('pressable'),
    ScrollView: component('scroll-view'),
    StyleSheet: { create: (styles: object) => styles, hairlineWidth: 1 },
    Text: component('text'),
    TextInput: component('text-input'),
    View: component('view'),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const mockedReact = jest.requireActual('react');
  return {
    SafeAreaView: ({ children, ...props }: { children?: React.ReactNode }) =>
      mockedReact.createElement('safe-area', props, children),
  };
});

describe('CodespaceBrowser', () => {
  const codespace = {
    name: 'bright-space',
    displayName: 'Mobile beta',
    repository: 'octo/example',
    state: 'Available',
    webUrl: 'https://bright-space-12345.github.dev/',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(Clipboard.getString).mockResolvedValue('');
    jest.mocked(Clipboard.setString).mockImplementation(() => {});
  });

  it('loads the validated Codespace without passing the GitHub API token', () => {
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceBrowser
          codespace={codespace}
          onClose={jest.fn()}
          preferChrome
          sourceUrl={codespace.webUrl}
          textScale={1}
          themeMode="dark"
        />,
      );
    });

    const webView = screen.root.findByType('webview');
    expect(webView.props.source).toEqual({ uri: codespace.webUrl });
    expect(webView.props.source.headers).toBeUndefined();
    expect(webView.props.javaScriptEnabled).toBe(true);
    expect(webView.props.mixedContentMode).toBe('never');
    expect(
      webView.props.onShouldStartLoadWithRequest({ url: codespace.webUrl }),
    ).toBe(true);
    act(() => screen.unmount());
  });

  it('blocks insecure navigation and reports why', () => {
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceBrowser
          codespace={codespace}
          onClose={jest.fn()}
          preferChrome
          sourceUrl={codespace.webUrl}
          textScale={1}
          themeMode="dark"
        />,
      );
    });

    const webView = screen.root.findByType('webview');
    let shouldLoad = true;
    act(() => {
      shouldLoad = webView.props.onShouldStartLoadWithRequest({
        url: 'http://example.com',
      });
    });

    expect(shouldLoad).toBe(false);
    expect(
      screen.root.findAllByProps({
        children: 'Blocked an insecure or unsupported page link.',
      }).length,
    ).toBeGreaterThan(0);
    act(() => screen.unmount());
  });

  it('uses the Android back button to return to the Codespaces list', () => {
    const onClose = jest.fn();
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceBrowser
          codespace={codespace}
          onClose={onClose}
          preferChrome
          sourceUrl={codespace.webUrl}
          textScale={1}
          themeMode="dark"
        />,
      );
    });

    const backPressHandler = jest.mocked(BackHandler.addEventListener).mock
      .calls[0][1];
    let handled: boolean | null | undefined;
    act(() => {
      handled = backPressHandler();
    });

    expect(handled).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => screen.unmount());
  });

  it('opens the current Codespace in Chrome for site installation support', async () => {
    jest.mocked(Linking.openURL).mockResolvedValue(undefined);
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceBrowser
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
        .findByProps({ accessibilityLabel: 'Open Codespace in Chrome' })
        .props.onPress();
    });

    expect(Linking.openURL).toHaveBeenCalledWith(
      `googlechrome://navigate?url=${encodeURIComponent(codespace.webUrl)}`,
    );
    act(() => screen.unmount());
  });

  it('reports when no browser can open a secure Codespace URL', async () => {
    jest.mocked(Linking.openURL).mockRejectedValue(new Error('No handler'));
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceBrowser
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
        .findByProps({ accessibilityLabel: 'Open Codespace in Chrome' })
        .props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Unable to open browser',
      expect.stringContaining('another browser'),
    );
    act(() => screen.unmount());
  });
});
