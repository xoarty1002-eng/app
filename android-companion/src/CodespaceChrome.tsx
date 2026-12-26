import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Codespace } from './GitHubApi';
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
};

export function CodespaceChrome({
  codespace,
  sourceUrl,
  preferChrome,
  themeMode,
  textScale,
  onClose,
}: Props) {
  const [opening, setOpening] = useState(false);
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
  const { width } = useWindowDimensions();
  const isTablet = width >= 720;
  const colors = themeMode === 'light' ? lightColors : darkColors;
  const styles = useMemo(
    () => createStyles(colors, textScale),
    [colors, textScale],
  );

  const openInChrome = useCallback(async () => {
    setOpening(true);
    try {
      await openChromeUrl(sourceUrl, preferChrome);
    } catch {
      Alert.alert(
        'Unable to open Codespace',
        'Check that Chrome or another browser is available, then try again.',
      );
    } finally {
      setOpening(false);
    }
  }, [preferChrome, sourceUrl]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to Codespaces"
          onPress={onClose}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Open in Chrome</Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {codespace.displayName} · {codespace.repository}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          isTablet ? styles.contentTablet : null,
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.chromeBadge}>
          <Text style={styles.chromeBadgeText}>CHROME</Text>
        </View>
        <Text style={styles.heading}>Continue in your browser</Text>
        <Text style={styles.body}>
          Chrome uses its own browser session and the Android system keyboard.
          If this site supports installation, open Chrome’s menu and choose
          “Install app.” Otherwise, Chrome may offer “Add to Home screen” as a
          shortcut.
        </Text>
        <Text selectable style={styles.url}>
          {sourceUrl}
        </Text>
        <View style={styles.consoleCard}>
          <Text style={styles.consoleHeading}>Codespaces command pad</Text>
          <Text style={styles.consoleDescription}>
            Clipboard helper only; it cannot run commands or control Chrome.
            These PowerShell snippets work only if PowerShell is installed in
            your Codespace.
          </Text>
          <TextInput
            accessibilityLabel="Codespaces command text"
            multiline
            onChangeText={setConsoleText}
            placeholder="Paste or type command text"
            placeholderTextColor={colors.muted}
            style={styles.consoleInput}
            textAlignVertical="top"
            value={consoleText}
          />
          <View style={styles.consoleActions}>
            <ConsoleButton
              disabled={clipboardBusy}
              label={clipboardBusy ? 'Working…' : 'Paste'}
              onPress={pasteFromClipboard}
              accessibilityLabel="Paste from clipboard"
              styles={styles}
            />
            <ConsoleButton
              disabled={clipboardBusy}
              label="Copy"
              onPress={copyToClipboard}
              accessibilityLabel="Copy command text to clipboard"
              styles={styles}
            />
            <ConsoleButton
              label="Clear"
              onPress={clearConsole}
              accessibilityLabel="Clear command text"
              styles={styles}
            />
          </View>
          <Text style={styles.snippetHeading}>PowerShell snippets</Text>
          <View style={styles.snippetActions}>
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
          </View>
          {consoleStatus ? (
            <Text accessibilityLiveRegion="polite" style={styles.consoleStatus}>
              {consoleStatus}
            </Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open Codespace in Google Chrome"
          disabled={opening}
          onPress={openInChrome}
          style={[styles.openButton, opening ? styles.disabled : null]}
        >
          <Text style={styles.openButtonText}>
            {opening ? 'Opening Chrome…' : 'Open in Google Chrome'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={styles.cancelButton}
        >
          <Text style={styles.cancelText}>Back to Codespaces</Text>
        </Pressable>
        <Text style={styles.note}>
          Installation availability is decided by Chrome and the website owner.
          This app cannot install a third-party site as a PWA or make github.dev
          installable.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function ConsoleButton({
  disabled = false,
  label,
  onPress,
  accessibilityLabel,
  styles,
}: {
  disabled?: boolean;
  label: string;
  onPress: () => void;
  accessibilityLabel: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={[styles.consoleButton, disabled ? styles.disabled : null]}
    >
      <Text style={styles.consoleButtonText}>{label}</Text>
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
      paddingHorizontal: 10,
    },
    backButton: {
      alignItems: 'center',
      height: 44,
      justifyContent: 'center',
      width: 44,
    },
    backText: { color: colors.text, fontSize: 28, lineHeight: 32 },
    titleContainer: { flex: 1, paddingHorizontal: 8 },
    title: { color: colors.text, fontSize: 15, fontWeight: '700' },
    subtitle: { color: colors.muted, fontSize: 11, marginTop: 2 },
    content: {
      alignSelf: 'center',
      flexGrow: 1,
      justifyContent: 'center',
      maxWidth: 760,
      padding: 24,
      width: '100%',
    },
    contentTablet: { paddingHorizontal: 36 },
    chromeBadge: {
      alignSelf: 'flex-start',
      backgroundColor: colors.accentDark,
      borderColor: colors.border,
      borderRadius: 16,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    chromeBadgeText: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1,
    },
    heading: {
      color: colors.text,
      fontSize: 24 * textScale,
      fontWeight: '800',
      marginTop: 18,
    },
    body: {
      color: colors.muted,
      fontSize: 14 * textScale,
      lineHeight: 21 * textScale,
      marginTop: 10,
    },
    url: {
      color: colors.accent,
      fontSize: 12 * textScale,
      lineHeight: 18 * textScale,
      marginTop: 18,
    },
    consoleCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 14,
      borderWidth: 1,
      marginTop: 22,
      padding: 14,
    },
    consoleButton: {
      alignItems: 'center',
      borderColor: colors.border,
      borderRadius: 9,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 40,
      paddingHorizontal: 14,
    },
    consoleButtonText: {
      color: colors.accent,
      fontSize: 12 * textScale,
      fontWeight: '700',
    },
    disabled: { opacity: 0.6 },
    consoleHeading: {
      color: colors.text,
      fontSize: 16 * textScale,
      fontWeight: '700',
    },
    consoleDescription: {
      color: colors.muted,
      fontSize: 12 * textScale,
      lineHeight: 18 * textScale,
      marginTop: 6,
    },
    consoleInput: {
      backgroundColor: colors.background,
      borderColor: colors.border,
      borderRadius: 10,
      borderWidth: 1,
      color: colors.text,
      fontFamily: 'monospace',
      fontSize: 13 * textScale,
      lineHeight: 19 * textScale,
      marginTop: 12,
      minHeight: 112,
      padding: 12,
    },
    consoleActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 10,
    },
    snippetHeading: {
      color: colors.muted,
      fontSize: 12 * textScale,
      fontWeight: '700',
      marginTop: 16,
    },
    snippetActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 8,
    },
    snippetButton: {
      backgroundColor: colors.accentDark,
      borderColor: colors.border,
      borderRadius: 9,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 38,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    snippetText: {
      color: colors.accent,
      fontFamily: 'monospace',
      fontSize: 11 * textScale,
    },
    consoleStatus: {
      color: colors.muted,
      fontSize: 11 * textScale,
      lineHeight: 16 * textScale,
      marginTop: 10,
    },
    openButton: {
      alignItems: 'center',
      backgroundColor: colors.button,
      borderRadius: 12,
      justifyContent: 'center',
      marginTop: 24,
      minHeight: 50,
      paddingHorizontal: 16,
    },
    openButtonText: {
      color: '#FFFFFF',
      fontSize: 14 * textScale,
      fontWeight: '700',
    },
    cancelButton: {
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 14,
      minHeight: 44,
    },
    cancelText: { color: colors.accent, fontSize: 13, fontWeight: '600' },
    note: {
      color: colors.muted,
      fontSize: 11 * textScale,
      lineHeight: 16 * textScale,
      marginTop: 22,
    },
  });
}
