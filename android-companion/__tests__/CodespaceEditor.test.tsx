import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {CodespaceEditor} from '../src/CodespaceEditor';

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
    StyleSheet: {create: (styles: object) => styles, hairlineWidth: 1},
    Text: component('text'),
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
    default: ({source}: {source: {uri: string}}) =>
      mockedReact.createElement('web-view', {
        accessibilityLabel: 'VS Code Web editor',
        nativeID: source.uri,
        testID: 'codespace-webview',
      }),
  };
});

describe('CodespaceEditor', () => {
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
});
