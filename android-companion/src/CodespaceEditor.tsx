import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import Clipboard from '@react-native-clipboard/clipboard';
import WebView, {type WebViewMessageEvent} from 'react-native-webview';
import type {Codespace} from './GitHubApi';
import {shareScreenshot} from './SocialController';

type Props = {
  codespace: Codespace;
  sourceUrl: string;
  onClose: () => void;
};

const colors = {
  background: '#0B1017',
  surface: '#121A24',
  border: '#253345',
  text: '#F0F5FA',
  muted: '#9BAABD',
  subtle: '#6E7D90',
  accent: '#72B7FF',
};

const CODE_KEYS = ['()', '{}', '[]', '=>', ';', 'Tab'];

type SelectionMessage = {
  type: 'selection';
  requestId: string;
  text: string;
};

function isSelectionMessage(value: unknown): value is SelectionMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return (
    'type' in value &&
    value.type === 'selection' &&
    'requestId' in value &&
    typeof value.requestId === 'string' &&
    'text' in value &&
    typeof value.text === 'string'
  );
}

function isTrustedEditorOrigin(rawUrl: string): boolean {
  const match = /^https:\/\/([^/?#\s]+)(?:[/?#]|$)/i.exec(rawUrl);
  const hostname = match?.[1].toLowerCase();
  if (!hostname || hostname.includes('@') || hostname.includes(':')) {
    return false;
  }
  return (
    hostname === 'github.com' ||
    (hostname.endsWith('.github.dev') && hostname !== 'github.dev')
  );
}

export function CodespaceEditor({codespace, sourceUrl, onClose}: Props) {
  const webViewRef = useRef<WebView>(null);
  const copyRequestId = useRef(0);
  const pendingCopyRequest = useRef<string | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sharingScreenshot, setSharingScreenshot] = useState(false);
  const [showCodeKeys, setShowCodeKeys] = useState(false);
  const [customText, setCustomText] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const viewportRef = useRef<View>(null);

  const handleHardwareBack = useCallback(() => {
    if (canGoBack && webViewRef.current) {
      webViewRef.current?.goBack();
    } else {
      onClose();
    }
    return true;
  }, [canGoBack, onClose]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      handleHardwareBack,
    );
    return () => subscription.remove();
  }, [handleHardwareBack]);

  const openInBrowser = useCallback(async () => {
    try {
      await Linking.openURL(sourceUrl);
    } catch {
      Alert.alert('Unable to open browser', 'Try again after checking your browser app.');
    }
  }, [sourceUrl]);

  const shareEditorScreenshot = useCallback(() => {
    Alert.alert(
      'Share Codespace screenshot?',
      'This captures the visible editor. Check it for private code or credentials before choosing a destination. GitHub tokens are not added by the app.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Continue',
          onPress: () => {
            const viewport = viewportRef.current;
            if (!viewport) {
              Alert.alert('Screenshot unavailable', 'Wait for the editor to finish loading.');
              return;
            }
            setSharingScreenshot(true);
            shareScreenshot(
              viewport,
              'Share Codespace screenshot',
              `VS Code Web · ${codespace.displayName}\n${sourceUrl}`,
            )
              .catch(() => {
                Alert.alert(
                  'Unable to share screenshot',
                  'Try again or choose a compatible image-sharing app.',
                );
              })
              .finally(() => setSharingScreenshot(false));
          },
        },
      ],
    );
  }, [codespace.displayName, sourceUrl]);

  const requestCopySelection = useCallback(() => {
    if (!webViewRef.current) {
      setCopyStatus('The editor is not ready yet.');
      return;
    }
    const requestId = `selection-${++copyRequestId.current}`;
    pendingCopyRequest.current = requestId;
    webViewRef.current?.injectJavaScript(
      `window.ReactNativeWebView.postMessage(JSON.stringify({type:"selection",requestId:${JSON.stringify(
        requestId,
      )},text:String(window.getSelection ? window.getSelection() : "")}));true;`,
    );
    setCopyStatus('Checking the selected text…');
  }, []);

  const handleWebViewMessage = useCallback((event: WebViewMessageEvent) => {
    if (!isTrustedEditorOrigin(event.nativeEvent.url)) {
      return;
    }

    let payload: unknown;
    try {
      payload = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (
      !isSelectionMessage(payload) ||
      payload.requestId !== pendingCopyRequest.current
    ) {
      return;
    }

    pendingCopyRequest.current = null;
    if (!payload.text.trim()) {
      setCopyStatus('No selected text found. Select chat text first.');
      return;
    }
    Clipboard.setString(payload.text);
    setCopyStatus(`Copied ${payload.text.length} characters. Paste with your keyboard.`);
  }, []);

  const copyCodeKey = useCallback((key: string) => {
    const value = key === 'Tab' ? '    ' : key;
    Clipboard.setString(value);
    setCopyStatus(`Copied ${key}. Paste with your keyboard.`);
  }, []);

  const copyCustomText = useCallback(() => {
    if (!customText) {
      setCopyStatus('Type text before copying it.');
      return;
    }
    Clipboard.setString(customText);
    setCopyStatus(`Copied ${customText.length} characters. Paste with your keyboard.`);
  }, [customText]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.toolbar}>
        <Pressable
          accessibilityLabel="Close editor"
          accessibilityRole="button"
          android_ripple={{color: '#253243', borderless: true}}
          onPress={onClose}
          style={styles.toolbarButton}>
          <Text style={styles.toolbarIcon}>‹</Text>
        </Pressable>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>VS Code Web</Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {codespace.displayName} · {codespace.repository}
          </Text>
        </View>
        <Pressable
          accessibilityLabel="Reload editor"
          accessibilityRole="button"
          android_ripple={{color: '#253243', borderless: true}}
          onPress={() => webViewRef.current?.reload()}
          style={styles.toolbarButton}>
          <Text style={styles.toolbarIcon}>↻</Text>
        </Pressable>
        <Pressable
          accessibilityLabel="Share Codespace screenshot"
          accessibilityRole="button"
          android_ripple={{color: '#253243', borderless: true}}
          disabled={sharingScreenshot}
          onPress={shareEditorScreenshot}
          style={styles.toolbarButton}>
          <Text style={styles.shareIcon}>{sharingScreenshot ? '…' : '⇧'}</Text>
        </Pressable>
      </View>

      <View style={styles.signInHint}>
        <Text style={styles.signInText}>Sign in to GitHub in this view if prompted.</Text>
        {isLoading ? <ActivityIndicator color={colors.accent} size="small" /> : null}
      </View>
      <View style={styles.editorTools}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Copy selected chat text"
          onPress={requestCopySelection}
          style={styles.toolButton}>
          <Text style={styles.toolButtonText}>Copy selection</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={showCodeKeys ? 'Hide app code keys' : 'Show app code keys'}
          onPress={() => setShowCodeKeys(value => !value)}
          style={styles.toolButton}>
          <Text style={styles.toolButtonText}>{showCodeKeys ? 'Hide code keys' : 'Code keys'}</Text>
        </Pressable>
      </View>
      {showCodeKeys ? (
        <View style={styles.codeKeyboard}>
          <ScrollView horizontal contentContainerStyle={styles.codeKeyRow}>
            {CODE_KEYS.map(key => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Copy code key ${key}`}
                key={key}
                onPress={() => copyCodeKey(key)}
                style={styles.codeKey}>
                <Text style={styles.codeKeyText}>{key}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.customTextRow}>
            <TextInput
              accessibilityLabel="Custom code text"
              onChangeText={setCustomText}
              placeholder="Custom text or code"
              placeholderTextColor={colors.subtle}
              style={styles.customTextInput}
              value={customText}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy custom code text"
              onPress={copyCustomText}
              style={styles.copyCustomButton}>
              <Text style={styles.toolButtonText}>Copy</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      {copyStatus ? (
        <Text accessibilityLiveRegion="polite" style={styles.copyStatus}>
          {copyStatus}
        </Text>
      ) : null}
      <View accessibilityElementsHidden style={styles.progressTrack}>
        {isLoading ? (
          <View style={[styles.progressBar, {width: `${Math.max(progress * 100, 8)}%`}]} />
        ) : null}
      </View>

      <View ref={viewportRef} collapsable={false} style={styles.editorSurface}>
        <WebView
          ref={webViewRef}
          accessibilityLabel="VS Code Web editor"
          originWhitelist={['*']}
          source={{uri: sourceUrl}}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={request => request.url.startsWith('https://')}
          onMessage={handleWebViewMessage}
          onNavigationStateChange={navigation => setCanGoBack(navigation.canGoBack)}
          onLoadStart={() => {
            setIsLoading(true);
            setLoadError(null);
            setProgress(0);
          }}
          onLoadProgress={({nativeEvent}) => setProgress(nativeEvent.progress)}
          onLoadEnd={() => {
            setIsLoading(false);
            setProgress(1);
          }}
          onError={({nativeEvent}) => {
            setIsLoading(false);
            setLoadError(nativeEvent.description || 'The Codespace editor could not be reached.');
          }}
          style={styles.webView}
        />

        {loadError ? (
          <View style={styles.errorOverlay}>
            <Text style={styles.errorTitle}>Could not load VS Code Web</Text>
            <Text style={styles.errorText}>{loadError}</Text>
            <View style={styles.errorActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => webViewRef.current?.reload()}
                style={styles.retryButton}>
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={openInBrowser}
                style={styles.browserButton}>
                <Text style={styles.browserText}>Open in browser</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {backgroundColor: colors.background, flex: 1},
  toolbar: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    minHeight: 58,
    paddingHorizontal: 10,
  },
  toolbarButton: {
    alignItems: 'center',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  toolbarIcon: {color: colors.text, fontSize: 28, lineHeight: 32, textAlign: 'center'},
  shareIcon: {color: colors.accent, fontSize: 22, fontWeight: '700', lineHeight: 30},
  titleContainer: {flex: 1, paddingHorizontal: 8},
  title: {color: colors.text, fontSize: 15, fontWeight: '700'},
  subtitle: {color: colors.muted, fontSize: 11, marginTop: 2},
  signInHint: {
    alignItems: 'center',
    backgroundColor: '#101923',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 34,
    paddingHorizontal: 16,
  },
  signInText: {color: colors.subtle, flex: 1, fontSize: 11},
  editorTools: {
    alignItems: 'center',
    backgroundColor: '#101923',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toolButton: {
    backgroundColor: '#182331',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 11,
  },
  toolButtonText: {color: colors.accent, fontSize: 12, fontWeight: '600'},
  codeKeyboard: {
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 8,
    paddingTop: 6,
  },
  codeKeyRow: {gap: 8, paddingHorizontal: 12},
  codeKey: {
    alignItems: 'center',
    backgroundColor: '#202D3B',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 38,
    minWidth: 44,
    paddingHorizontal: 10,
  },
  codeKeyText: {color: colors.text, fontSize: 14, fontWeight: '600'},
  customTextRow: {alignItems: 'center', flexDirection: 'row', gap: 8, paddingHorizontal: 12},
  customTextInput: {
    backgroundColor: '#0D141D',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    color: colors.text,
    flex: 1,
    marginTop: 8,
    minHeight: 40,
    paddingHorizontal: 10,
  },
  copyCustomButton: {
    alignItems: 'center',
    backgroundColor: '#202D3B',
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  copyStatus: {backgroundColor: '#101923', color: colors.muted, fontSize: 11, paddingHorizontal: 14, paddingVertical: 4},
  progressTrack: {backgroundColor: colors.background, height: 2},
  progressBar: {backgroundColor: colors.accent, height: 2},
  editorSurface: {flex: 1, position: 'relative'},
  webView: {backgroundColor: '#FFFFFF', flex: 1},
  errorOverlay: {
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    left: 24,
    padding: 18,
    position: 'absolute',
    right: 24,
    top: '35%',
  },
  errorTitle: {color: colors.text, fontSize: 16, fontWeight: '700'},
  errorText: {color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 8},
  errorActions: {flexDirection: 'row', gap: 10, marginTop: 16},
  retryButton: {
    alignItems: 'center',
    backgroundColor: '#2F81F7',
    borderRadius: 10,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
  },
  retryText: {color: '#FFFFFF', fontSize: 13, fontWeight: '700'},
  browserButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 42,
  },
  browserText: {color: colors.accent, fontSize: 12, fontWeight: '600'},
});
