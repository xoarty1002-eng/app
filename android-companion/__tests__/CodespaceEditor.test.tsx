import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Alert} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {CodespaceEditor} from '../src/CodespaceEditor';

jest.mock('../src/SocialController', () => ({
  shareScreenshot: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('@react-native-clipboard/clipboard', () => ({
  __esModule: true,
  default: {setString: jest.fn()},
}));

jest.mock('react-native', () => {
  const mockedReact = jest.requireActual('react');
  const component = (name: string) => {
    const MockComponent = ({children, ...props}: {children?: React.ReactNode}) =>
      mockedReact.createElement(name, props, children);
    return MockComponent;
  };

  return {
    ActivityIndicator: component('activity-indicator'),
    Alert: {alert: jest.fn()},
    BackHandler: {addEventListener: jest.fn(() => ({remove: jest.fn()}))},
    Linking: {openURL: jest.fn()},
    Pressable: component('pressable'),
    ScrollView: component('scroll-view'),
    StyleSheet: {create: (styles: object) => styles, hairlineWidth: 1},
    Text: component('text'),
    TextInput: component('text-input'),
    View: component('view'),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const mockedReact = jest.requireActual('react');

  return {
    SafeAreaView: ({children, ...props}: {children?: React.ReactNode}) =>
      mockedReact.createElement('safe-area', props, children),
  };
});

jest.mock('react-native-webview', () => {
  const mockedReact = jest.requireActual('react');

  return {
    __esModule: true,
    default: mockedReact.forwardRef(
      (
        {source, ...props}: {source: {uri: string}},
        ref: React.ForwardedRef<{injectJavaScript: jest.Mock}>,
      ) => {
        mockedReact.useImperativeHandle(ref, () => ({injectJavaScript: jest.fn()}));
        return mockedReact.createElement('web-view', {
          ...props,
          accessibilityLabel: 'VS Code Web editor',
          nativeID: source.uri,
          testID: 'codespace-webview',
        });
      },
    ),
  };
});

describe('CodespaceEditor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the workspace URL in an in-app WebView and provides a native close action', () => {
    const onClose = jest.fn();
    const sourceUrl = 'https://bright-space-12345.github.dev/';
    const codespace = {
      name: 'bright-space',
      displayName: 'Mobile beta',
      repository: 'octo/example',
      state: 'Available',
      webUrl: sourceUrl,
    };

    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceEditor codespace={codespace} onClose={onClose} sourceUrl={sourceUrl} />,
      );
    });
    const webView = screen.root.findByProps({testID: 'codespace-webview'});

    expect(webView.props.nativeID).toBe(sourceUrl);
    act(() => {
      screen.root.findByProps({accessibilityLabel: 'Close editor'}).props.onPress();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    act(() => screen.unmount());
  });

  it('requires confirmation before sharing a screenshot of the Codespace editor', () => {
    const codespace = {
      name: 'bright-space',
      displayName: 'Mobile beta',
      repository: 'octo/example',
      state: 'Available',
      webUrl: 'https://bright-space-12345.github.dev/',
    };
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceEditor
          codespace={codespace}
          onClose={jest.fn()}
          sourceUrl={codespace.webUrl}
        />,
      );
    });

    act(() => {
      screen.root.findByProps({accessibilityLabel: 'Share Codespace screenshot'}).props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Share Codespace screenshot?',
      expect.stringContaining('GitHub tokens are not added by the app.'),
      expect.any(Array),
    );
    act(() => screen.unmount());
  });

  it('copies selected WebView text only after a matching request from a trusted GitHub origin', () => {
    const sourceUrl = 'https://bright-space-12345.github.dev/';
    const codespace = {
      name: 'bright-space',
      displayName: 'Mobile beta',
      repository: 'octo/example',
      state: 'Available',
      webUrl: sourceUrl,
    };
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceEditor codespace={codespace} onClose={jest.fn()} sourceUrl={sourceUrl} />,
      );
    });

    act(() => {
      screen.root.findByProps({accessibilityLabel: 'Copy selected chat text'}).props.onPress();
    });
    const onMessage = screen.root.findByProps({testID: 'codespace-webview'}).props.onMessage;
    act(() => {
      onMessage({
        nativeEvent: {
          data: JSON.stringify({
            type: 'selection',
            requestId: 'selection-1',
            text: 'answer from Copilot Chat',
          }),
          url: sourceUrl,
        },
      });
    });
    expect(Clipboard.setString).toHaveBeenCalledWith('answer from Copilot Chat');

    act(() => {
      onMessage({
        nativeEvent: {
          data: JSON.stringify({
            type: 'selection',
            requestId: 'selection-1',
            text: 'untrusted text',
          }),
          url: 'https://example.com/',
        },
      });
    });
    expect(Clipboard.setString).toHaveBeenCalledTimes(1);
    act(() => screen.unmount());
  });

  it('provides app-only code keys that copy symbols for pasting with the system keyboard', () => {
    const sourceUrl = 'https://bright-space-12345.github.dev/';
    const codespace = {
      name: 'bright-space',
      displayName: 'Mobile beta',
      repository: 'octo/example',
      state: 'Available',
      webUrl: sourceUrl,
    };
    let screen!: renderer.ReactTestRenderer;
    act(() => {
      screen = renderer.create(
        <CodespaceEditor codespace={codespace} onClose={jest.fn()} sourceUrl={sourceUrl} />,
      );
    });

    act(() => {
      screen.root.findByProps({accessibilityLabel: 'Show app code keys'}).props.onPress();
    });
    act(() => {
      screen.root.findByProps({accessibilityLabel: 'Copy code key {}'}).props.onPress();
    });

    expect(Clipboard.setString).toHaveBeenCalledWith('{}');
    expect(screen.root.findByProps({accessibilityLiveRegion: 'polite'}).props.children).toContain(
      'Paste with your keyboard',
    );
    act(() => screen.unmount());
  });
});
