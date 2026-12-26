import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import WebView from 'react-native-webview';
import type { Codespace } from './GitHubApi';
import { isSecureBrowserNavigation } from './BrowserNavigation';
import { openChromeUrl } from './ChromeController';
import { useClipboardConsole } from './useClipboardConsole';

type Props = {
  codespace: Codespace;
  sourceUrl: string;
  preferChrome: boolean;
  themeMode: 'light' | 'dark';
  textScale: number;
  onClose: () => void;
};

const darkColors = {
  background: '#0B1017',
  surface: '#121A24',
  border: '#253345',
  text: '#F0F5FA',
  muted: '#9BAABD',
  accent: '#72B7FF',
  accentDark: '#15365B',
  button: '#2F81F7',
  error: '#FF8A8A',
};
const lightColors = {
  background: '#F4F7FA',
  surface: '#FFFFFF',
  border: '#D5DFE8',
  text: '#152333',
  muted: '#4F6072',
  accent: '#0969DA',
  accentDark: '#DFEBFA',
  button: '#0969DA',
  error: '#B42318',
};

export function CodespaceBrowser({
  codespace,
  sourceUrl,
  preferChrome,
  themeMode,
  textScale,
  onClose,
}: Props) {
  const webView = useRef<WebView>(null);
  const [currentUrl, setCurrentUrl] = useState(sourceUrl);
  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [navigationError, setNavigationError] = useState('');
  const [commandPadOpen, setCommandPadOpen] = useState(false);
  const {
    appendSnippet,
    busy: clipboardBusy,
    clear: clearConsole,
    copy: copyToClipboard,
    paste: pasteFromClipboard,
    setText: setConsoleText,
    status: consoleStatus,
    text: consoleText,
  } = useClipboardConsole();
  const colors = themeMode === 'light' ? lightColors : darkColors;
  const styles = useMemo(
    () => createStyles(colors, textScale),
    [colors, textScale],
  );
  const currentHost = getHostLabel(currentUrl);

  const openInChrome = useCallback(
    async (url: string) => {
      if (!isSecureBrowserNavigation(url) || url === 'about:blank') {
        setNavigationError('Only secure HTTPS pages can open in a browser.');
        return;
      }
      try {
        await openChromeUrl(url, preferChrome);
      } catch {
        Alert.alert(
          'Unable to open browser',
          'Check that Chrome or another browser is available, then try again.',
        );
      }
    },
    [preferChrome],
  );

  const shouldStartNavigation = useCallback((request: { url: string }) => {
    const allowed = isSecureBrowserNavigation(request.url);
    if (!allowed) {
      setNavigationError('Blocked an insecure or unsupported page link.');
    } else {
      setNavigationError('');
    }
    return allowed;
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (canGoBack) {
          webView.current?.goBack();
        } else {
          onClose();
        }
        return true;
      },
    );
    return () => subscription.remove();
  }, [canGoBack, onClose]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Codespaces"
          onPress={onClose}
          style={styles.closeButton}
        >
          <Text style={styles.closeText}>‹</Text>
        </Pressable>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Codespace in this app</Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {codespace.displayName} · {currentHost}
          </Text>
        </View>
        <ToolbarButton
          accessibilityLabel="Go back in Codespace browser"
          disabled={!canGoBack}
          label="‹"
          onPress={() => webView.current?.goBack()}
          styles={styles}
        />
        <ToolbarButton
          accessibilityLabel="Reload Codespace"
          label="↻"
          onPress={() => {
            setNavigationError('');
            webView.current?.reload();
          }}
          styles={styles}
        />
        <ToolbarButton
          accessibilityLabel="Open Codespace in Chrome"
          label="Chrome"
          onPress={() => openInChrome(currentUrl)}
          styles={styles}
        />
      </View>

      <View style={styles.webViewContainer}>
        <WebView
          ref={webView}
          source={{ uri: sourceUrl }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          thirdPartyCookiesEnabled
          mixedContentMode="never"
          allowFileAccess={false}
          allowFileAccessFromFileURLs={false}
          allowUniversalAccessFromFileURLs={false}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={shouldStartNavigation}
          onNavigationStateChange={navigation => {
            setCurrentUrl(navigation.url);
            setCanGoBack(navigation.canGoBack);
            setLoading(navigation.loading);
          }}
          onLoadStart={() => {
            setLoading(true);
            setNavigationError('');
          }}
          onLoadEnd={() => setLoading(false)}
          onError={({ nativeEvent }) => {
            setLoading(false);
            setNavigationError(
              nativeEvent.description || 'Could not load this page.',
            );
          }}
          onHttpError={({ nativeEvent }) => {
            setNavigationError(
              `The page returned HTTP ${nativeEvent.statusCode}.`,
            );
          }}
          onOpenWindow={({ nativeEvent }) => {
            openInChrome(nativeEvent.targetUrl);
          }}
          style={styles.webView}
        />
        {loading ? (
          <View pointerEvents="none" style={styles.loadingIndicator}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : null}
        {navigationError ? (
          <View style={styles.errorBanner}>
            <Text accessibilityLiveRegion="polite" style={styles.errorText}>
              {navigationError}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.commandBar}>
        <Text style={styles.commandBarTitle}>Codespaces command pad</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: commandPadOpen }}
          onPress={() => setCommandPadOpen(open => !open)}
          style={styles.commandToggle}
        >
          <Text style={styles.commandToggleText}>
            {commandPadOpen ? 'Hide' : 'Show'}
          </Text>
        </Pressable>
      </View>
      {commandPadOpen ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={styles.commandPanel}
        >
          <Text style={styles.commandDescription}>
            Clipboard helper only. It cannot run commands or control the editor.
            PowerShell snippets require PowerShell in your Codespace.
          </Text>
          <TextInput
            accessibilityLabel="Codespaces command text"
            multiline
            onChangeText={setConsoleText}
            placeholder="Paste or type command text"
            placeholderTextColor={colors.muted}
            style={styles.commandInput}
            textAlignVertical="top"
            value={consoleText}
          />
          <View style={styles.commandActions}>
            <ActionButton
              disabled={clipboardBusy}
              label={clipboardBusy ? 'Working…' : 'Paste'}
              onPress={pasteFromClipboard}
              accessibilityLabel="Paste from clipboard"
              styles={styles}
            />
            <ActionButton
              disabled={clipboardBusy}
              label="Copy"
              onPress={copyToClipboard}
              accessibilityLabel="Copy command text to clipboard"
              styles={styles}
            />
            <ActionButton
              label="Clear"
              onPress={clearConsole}
              accessibilityLabel="Clear command text"
              styles={styles}
            />
          </View>
          <Text style={styles.snippetHeading}>PowerShell snippets</Text>
          <ScrollView
            horizontal
            contentContainerStyle={styles.snippetActions}
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
          >
            {[
              'Get-Location',
              'Get-ChildItem',
              'Get-Content README.md -TotalCount 40',
              'git status --short',
              'git log -5 --oneline',
            ].map(snippet => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Add PowerShell snippet ${snippet}`}
                key={snippet}
                onPress={() => appendSnippet(snippet)}
                style={styles.snippetButton}
              >
                <Text style={styles.snippetText}>{snippet}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {consoleStatus ? (
            <Text accessibilityLiveRegion="polite" style={styles.consoleStatus}>
              {consoleStatus}
            </Text>
          ) : null}
        </ScrollView>
      ) : (
        <Text style={styles.downloadNote}>
          This browser has its own GitHub session. Downloads go to Android
          Downloads; use Chrome to install a website when it offers that option.
        </Text>
      )}
    </SafeAreaView>
  );
}

function getHostLabel(url: string): string {
  return /^https:\/\/([^/?#\s]+)/i.exec(url)?.[1] ?? 'Secure page';
}

function ToolbarButton({
  accessibilityLabel,
  disabled = false,
  label,
  onPress,
  styles,
}: {
  accessibilityLabel: string;
  disabled?: boolean;
  label: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={[styles.toolbarButton, disabled ? styles.disabled : null]}
    >
      <Text style={styles.toolbarButtonText}>{label}</Text>
    </Pressable>
  );
}

function ActionButton({
  accessibilityLabel,
  disabled = false,
  label,
  onPress,
  styles,
}: {
  accessibilityLabel: string;
  disabled?: boolean;
  label: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={[styles.actionButton, disabled ? styles.disabled : null]}
    >
      <Text style={styles.actionButtonText}>{label}</Text>
    </Pressable>
  );
}

function createStyles(colors: typeof darkColors, textScale: number) {
  return StyleSheet.create({
    safeArea: { backgroundColor: colors.background, flex: 1 },
    toolbar: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderBottomColor: colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      minHeight: 58,
      paddingHorizontal: 6,
    },
    closeButton: {
      alignItems: 'center',
      height: 44,
      justifyContent: 'center',
      width: 36,
    },
    closeText: { color: colors.text, fontSize: 28, lineHeight: 32 },
    titleContainer: { flex: 1, minWidth: 0, paddingHorizontal: 5 },
    title: { color: colors.text, fontSize: 13, fontWeight: '700' },
    subtitle: { color: colors.muted, fontSize: 10, marginTop: 2 },
    toolbarButton: {
      alignItems: 'center',
      borderColor: colors.border,
      borderRadius: 8,
      borderWidth: 1,
      justifyContent: 'center',
      marginHorizontal: 2,
      minHeight: 38,
      minWidth: 38,
      paddingHorizontal: 6,
    },
    toolbarButtonText: {
      color: colors.accent,
      fontSize: 12 * textScale,
      fontWeight: '700',
    },
    webViewContainer: { backgroundColor: colors.background, flex: 1 },
    webView: { backgroundColor: colors.background, flex: 1 },
    loadingIndicator: {
      alignItems: 'center',
      backgroundColor: colors.background,
      left: 0,
      padding: 8,
      position: 'absolute',
      right: 0,
      top: 0,
    },
    errorBanner: {
      backgroundColor: colors.surface,
      borderColor: colors.error,
      borderRadius: 8,
      borderWidth: 1,
      bottom: 8,
      left: 8,
      padding: 10,
      position: 'absolute',
      right: 8,
    },
    errorText: {
      color: colors.error,
      fontSize: 12 * textScale,
      lineHeight: 17 * textScale,
    },
    commandBar: {
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderTopColor: colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: 42,
      paddingHorizontal: 12,
    },
    commandBarTitle: {
      color: colors.text,
      fontSize: 12 * textScale,
      fontWeight: '700',
    },
    commandToggle: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 40,
      minWidth: 50,
    },
    commandToggleText: {
      color: colors.accent,
      fontSize: 12 * textScale,
      fontWeight: '700',
    },
    commandPanel: {
      backgroundColor: colors.surface,
      borderTopColor: colors.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      flexGrow: 0,
      maxHeight: 300,
      paddingHorizontal: 12,
    },
    commandDescription: {
      color: colors.muted,
      fontSize: 11 * textScale,
      lineHeight: 15 * textScale,
      marginTop: 8,
    },
    commandInput: {
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderRadius: 8,
      borderWidth: 1,
      color: colors.text,
      fontFamily: 'monospace',
      fontSize: 12 * textScale,
      lineHeight: 17 * textScale,
      marginTop: 8,
      minHeight: 70,
      padding: 8,
    },
    commandActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 8,
    },
    actionButton: {
      alignItems: 'center',
      borderColor: colors.border,
      borderRadius: 8,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 36,
      paddingHorizontal: 14,
    },
    actionButtonText: {
      color: colors.accent,
      fontSize: 12 * textScale,
      fontWeight: '700',
    },
    snippetHeading: {
      color: colors.muted,
      fontSize: 11 * textScale,
      fontWeight: '700',
      marginTop: 12,
    },
    snippetActions: { gap: 8, paddingVertical: 6 },
    snippetButton: {
      backgroundColor: colors.accentDark,
      borderColor: colors.border,
      borderRadius: 8,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 34,
      paddingHorizontal: 10,
    },
    snippetText: {
      color: colors.accent,
      fontFamily: 'monospace',
      fontSize: 10 * textScale,
    },
    consoleStatus: {
      color: colors.muted,
      fontSize: 11 * textScale,
      lineHeight: 15 * textScale,
      paddingVertical: 8,
    },
    downloadNote: {
      backgroundColor: colors.surface,
      color: colors.muted,
      fontSize: 10 * textScale,
      lineHeight: 14 * textScale,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    disabled: { opacity: 0.5 },
  });
}
