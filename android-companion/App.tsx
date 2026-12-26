import React, {useRef, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {CodespaceEditor} from './src/CodespaceEditor';
import {
  createCodespaceShareMessage,
  type Codespace,
} from './src/GitHubApi';
import {
  openSocialLink,
  shareScreenshot as shareViewScreenshot,
  shareText,
  SOCIAL_LINKS,
} from './src/SocialController';
import {useWorkspaceController} from './src/useWorkspaceController';

const TOKEN_HELP_URL =
  'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens';
const TOKEN_CREATE_URL =
  'https://github.com/settings/tokens/new?scopes=codespace&description=Cloud%20Dev%20Companion';
const CODESPACES_HELP_URL = 'https://docs.github.com/en/codespaces';
const SUPPORT_URL = 'https://support.github.com/';
const BETA_APK_URL =
  'https://github.com/xoarty1002-eng/app/releases/download/cloud-dev-companion-v0.2.3-beta/Cloud-Dev-Companion-0.2.3-beta.apk';

function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <WorkspaceScreen />
    </SafeAreaProvider>
  );
}

function WorkspaceScreen() {
  const {
    activeCodespace,
    busy,
    closeEditor,
    codespaces,
    connect,
    disconnect,
    openCodespace,
    refresh,
    setTokenInput,
    status,
    token,
    tokenInput,
  } = useWorkspaceController();
  const [sharingScreenshot, setSharingScreenshot] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const openLink = async (url: string, appUrl?: string) => {
    try {
      await openSocialLink(url, appUrl);
    } catch {
      Alert.alert('Unable to open link', 'Check that a browser is available, then try again.');
    }
  };

  const shareScreenshot = async () => {
    const scrollView = scrollViewRef.current;
    if (!scrollView) {
      Alert.alert('Screenshot unavailable', 'Wait for the screen to finish loading, then try again.');
      return;
    }

    setSharingScreenshot(true);
    try {
      await shareViewScreenshot(scrollView, 'Share Cloud Dev Companion screenshot');
    } catch {
      Alert.alert(
        'Unable to share screenshot',
        'Try again or choose a compatible image-sharing app.',
      );
    } finally {
      setSharingScreenshot(false);
    }
  };

  const shareMessage = async (title: string, message: string) => {
    try {
      await shareText(title, message);
    } catch {
      Alert.alert('Unable to share', 'Try again or open the link in your browser.');
    }
  };

  if (activeCodespace) {
    return (
      <CodespaceEditor
        codespace={activeCodespace.codespace}
        onClose={closeEditor}
        sourceUrl={activeCodespace.url}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.topBar}>
            <View style={styles.brand}>
              <View style={styles.brandMark}>
                <Text style={styles.brandMarkText}>CD</Text>
              </View>
              <View>
                <Text style={styles.brandTitle}>Cloud Dev</Text>
                <Text style={styles.brandSubtitle}>COMPANION</Text>
              </View>
            </View>
            <View style={styles.betaPill}>
              <Text style={styles.betaText}>BETA 0.2.3</Text>
            </View>
          </View>

          <View style={styles.hero}>
            <Text style={styles.eyebrow}>YOUR CLOUD WORK, ON MOBILE</Text>
            <Text style={styles.heroTitle}>Pick up where{'\n'}your code lives.</Text>
            <Text style={styles.heroBody}>
              View your GitHub Codespaces and continue in the in-app VS Code Web editor.
            </Text>
          </View>

          <View style={styles.connectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.connectionTitleRow}>
                <View style={[styles.statusDot, token ? styles.onlineDot : null]} />
                <Text style={styles.sectionTitle}>
                  {token ? 'GitHub connected' : 'Connect your account'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="link"
                android_ripple={{color: '#25405D'}}
                onPress={() => openLink(TOKEN_HELP_URL)}
                hitSlop={10}>
                <Text style={styles.textLink}>Help</Text>
              </Pressable>
            </View>
            {!token ? (
              <>
                <Text style={styles.cardBody}>
                  Use a dedicated personal access token. It is encrypted on this device and sent
                  directly to GitHub.
                </Text>
                <TextInput
                  accessibilityLabel="GitHub personal access token"
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={setTokenInput}
                  onSubmitEditing={connect}
                  placeholder="Paste token with codespace scope"
                  placeholderTextColor={colors.muted}
                  returnKeyType="go"
                  secureTextEntry
                  style={styles.tokenInput}
                  value={tokenInput}
                />
                <Pressable
                  accessibilityRole="link"
                  android_ripple={{color: '#25405D'}}
                  onPress={() => openLink(TOKEN_CREATE_URL)}
                  style={styles.secondaryLink}>
                  <Text style={styles.secondaryLinkText}>Create a token on GitHub ↗</Text>
                </Pressable>
                <PrimaryButton disabled={busy} onPress={connect}>
                  {busy ? 'Connecting…' : 'Connect to GitHub'}
                </PrimaryButton>
              </>
            ) : (
              <View style={styles.connectedActions}>
                <Text style={styles.cardBody}>
                  Your credential stays in Android Keystore-backed secure storage.
                </Text>
                <View style={styles.actionRow}>
                  <PrimaryButton disabled={busy} onPress={refresh} compact>
                    {busy ? 'Refreshing…' : 'Refresh'}
                  </PrimaryButton>
                  <Pressable
                    accessibilityRole="button"
                    android_ripple={{color: '#253243'}}
                    onPress={() => disconnect()}
                    style={styles.disconnectButton}>
                    <Text style={styles.disconnectText}>Disconnect</Text>
                  </Pressable>
                </View>
              </View>
            )}
            <View style={styles.statusLine}>
              {busy ? <ActivityIndicator color={colors.accent} size="small" /> : null}
              <Text accessibilityLiveRegion="polite" style={styles.statusText}>
                {status}
              </Text>
            </View>
          </View>

          <View style={styles.workspaceHeading}>
            <View>
              <Text style={styles.sectionTitle}>Your Codespaces</Text>
              <Text style={styles.sectionCaption}>
                {token ? 'Cloud development environments' : 'Connect to load your workspaces'}
              </Text>
            </View>
            {token ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh Codespaces"
                disabled={busy}
                onPress={refresh}
                style={styles.refreshIcon}>
                <Text style={styles.refreshIconText}>↻</Text>
              </Pressable>
            ) : null}
          </View>

          {codespaces.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyGlyph}>⌘</Text>
              <Text style={styles.emptyTitle}>
                {token ? 'No active workspaces yet' : 'Your workspaces will appear here'}
              </Text>
              <Text style={styles.emptyBody}>
                {token
                  ? 'Create a Codespace on GitHub, then refresh this screen.'
                  : 'Connect your account to browse your existing Codespaces.'}
              </Text>
            </View>
          ) : (
            <View style={styles.workspaceList}>
              {codespaces.map(codespace => (
                <WorkspaceCard
                  key={codespace.name}
                  codespace={codespace}
                  onOpen={() => openCodespace(codespace)}
                  onShare={() =>
                    shareMessage(
                      `Share ${codespace.displayName}`,
                      createCodespaceShareMessage(codespace),
                    )
                  }
                />
              ))}
            </View>
          )}

          <View style={styles.supportCard}>
            <Text style={styles.supportHeading}>Need a hand?</Text>
            <Text style={styles.cardBody}>
              Learn about Codespaces or get help with your GitHub account.
            </Text>
            <View style={styles.supportLinks}>
              <SupportLink label="Codespaces guide"               onPress={() => openLink(CODESPACES_HELP_URL)} />
              <SupportLink label="GitHub Support" onPress={() => openLink(SUPPORT_URL)} />
              <SupportLink
                label={sharingScreenshot ? 'Preparing screenshot…' : 'Share companion screenshot'}
                disabled={sharingScreenshot}
                onPress={shareScreenshot}
              />
              <SupportLink
                label="Share beta APK"
                onPress={() => shareMessage('Cloud Dev Companion beta', BETA_APK_URL)}
              />
            </View>
          </View>

          <View style={styles.socialCard}>
            <Text style={styles.supportHeading}>Social controller</Text>
            <Text style={styles.cardBody}>
              Share workspace links or screenshots with Android’s chooser, then review and post
              from the social app. GitHub credentials are never included.
            </Text>
            <View style={styles.supportLinks}>
              {SOCIAL_LINKS.map(social => (
                <SupportLink
                  key={social.label}
                  label={social.label}
                  onPress={() => openLink(social.url, social.appUrl)}
                />
              ))}
            </View>
          </View>

          <Text style={styles.disclaimer}>
            Independent community beta · Not affiliated with GitHub · No coding agent or IDE
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function WorkspaceCard({
  codespace,
  onOpen,
  onShare,
}: {
  codespace: Codespace;
  onOpen: () => void;
  onShare: () => void;
}) {
  return (
    <View style={styles.workspaceCard}>
      <View style={styles.workspaceCardTop}>
        <View style={styles.workspaceGlyph}>
          <Text style={styles.workspaceGlyphText}>&gt;_</Text>
        </View>
        <View style={styles.workspaceInfo}>
          <Text numberOfLines={1} style={styles.workspaceName}>
            {codespace.displayName}
          </Text>
          <Text numberOfLines={1} style={styles.repositoryName}>
            {codespace.repository}
          </Text>
        </View>
        <View style={styles.statePill}>
          <Text style={styles.stateText}>{codespace.state}</Text>
        </View>
      </View>
      <View style={styles.workspaceActions}>
        <Pressable
          accessibilityRole="button"
          android_ripple={{color: '#25405D'}}
          onPress={onOpen}
          style={({pressed}) => [styles.openButton, pressed ? styles.pressed : null]}>
          <Text style={styles.openButtonText}>Open workspace</Text>
          <Text style={styles.openButtonArrow}>↗</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Share ${codespace.displayName}`}
          android_ripple={{color: '#253243'}}
          onPress={onShare}
          style={({pressed}) => [styles.shareButton, pressed ? styles.pressed : null]}>
          <Text style={styles.shareButtonText}>Share</Text>
        </Pressable>
      </View>
    </View>
  );
}

function PrimaryButton({
  children,
  compact = false,
  disabled,
  onPress,
}: {
  children: string;
  compact?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{color: '#5B9CF3'}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        styles.primaryButton,
        compact ? styles.primaryButtonCompact : null,
        disabled ? styles.disabledButton : null,
        pressed && !disabled ? styles.pressed : null,
      ]}>
      <Text style={styles.primaryButtonText}>{children}</Text>
    </Pressable>
  );
}

function SupportLink({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      android_ripple={{color: '#25405D'}}
      disabled={disabled}
      onPress={onPress}
      style={[styles.supportLink, disabled ? styles.disabledButton : null]}>
      <Text style={styles.supportLinkText}>{label}</Text>
      <Text style={styles.linkArrow}>↗</Text>
    </Pressable>
  );
}

const colors = {
  background: '#0B1017',
  surface: '#121A24',
  surfaceRaised: '#182331',
  border: '#253345',
  text: '#F0F5FA',
  muted: '#9BAABD',
  subtle: '#6E7D90',
  accent: '#72B7FF',
  accentDark: '#15365B',
  green: '#57D6A0',
};

const styles = StyleSheet.create({
  flex: {flex: 1},
  safeArea: {flex: 1, backgroundColor: colors.background},
  content: {paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28},
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  brand: {alignItems: 'center', flexDirection: 'row', gap: 10},
  brandMark: {
    alignItems: 'center',
    backgroundColor: colors.accentDark,
    borderColor: '#31567D',
    borderRadius: 13,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  brandMarkText: {color: colors.accent, fontSize: 13, fontWeight: '800'},
  brandTitle: {color: colors.text, fontSize: 15, fontWeight: '700'},
  brandSubtitle: {color: colors.subtle, fontSize: 9, fontWeight: '700', letterSpacing: 1.5},
  betaPill: {
    backgroundColor: '#17283A',
    borderColor: '#2A4867',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  betaText: {color: colors.accent, fontSize: 10, fontWeight: '800', letterSpacing: 0.7},
  hero: {marginBottom: 24},
  eyebrow: {color: colors.accent, fontSize: 10, fontWeight: '800', letterSpacing: 1.3},
  heroTitle: {
    color: colors.text,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 40,
    marginTop: 10,
  },
  heroBody: {color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 11, maxWidth: 350},
  connectionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 26,
    padding: 16,
  },
  sectionHeader: {alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between'},
  connectionTitleRow: {alignItems: 'center', flexDirection: 'row', gap: 9},
  statusDot: {backgroundColor: '#77879A', borderRadius: 5, height: 9, width: 9},
  onlineDot: {backgroundColor: colors.green},
  sectionTitle: {color: colors.text, fontSize: 17, fontWeight: '700'},
  textLink: {color: colors.accent, fontSize: 13, fontWeight: '700'},
  cardBody: {color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 9},
  tokenInput: {
    backgroundColor: '#0D141D',
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.text,
    fontSize: 14,
    marginTop: 15,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  secondaryLink: {alignSelf: 'flex-start', marginTop: 12, paddingVertical: 4},
  secondaryLinkText: {color: colors.accent, fontSize: 13, fontWeight: '600'},
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#2F81F7',
    borderRadius: 12,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 18,
    width: '100%',
  },
  primaryButtonCompact: {flex: 1, minHeight: 44, width: undefined},
  primaryButtonText: {color: '#FFFFFF', fontSize: 14, fontWeight: '700'},
  disabledButton: {opacity: 0.55},
  connectedActions: {marginTop: 2},
  actionRow: {alignItems: 'center', flexDirection: 'row', gap: 10, marginTop: 15},
  disconnectButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 16,
  },
  disconnectText: {color: colors.muted, fontSize: 13, fontWeight: '700'},
  statusLine: {alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 13},
  statusText: {color: colors.subtle, flex: 1, fontSize: 12, lineHeight: 17},
  workspaceHeading: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  sectionCaption: {color: colors.subtle, fontSize: 12, marginTop: 4},
  refreshIcon: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 42,
  },
  refreshIconText: {color: colors.accent, fontSize: 22},
  emptyCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 18,
    borderStyle: 'dashed',
    borderWidth: 1,
    marginBottom: 20,
    paddingHorizontal: 22,
    paddingVertical: 25,
  },
  emptyGlyph: {color: colors.accent, fontSize: 23, fontWeight: '700'},
  emptyTitle: {color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 10},
  emptyBody: {color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6, textAlign: 'center'},
  workspaceList: {gap: 12, marginBottom: 20},
  workspaceCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  workspaceCardTop: {alignItems: 'center', flexDirection: 'row', gap: 11},
  workspaceGlyph: {
    alignItems: 'center',
    backgroundColor: '#18283A',
    borderRadius: 12,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  workspaceGlyphText: {color: colors.accent, fontFamily: Platform.OS === 'android' ? 'monospace' : undefined, fontSize: 13, fontWeight: '700'},
  workspaceInfo: {flex: 1},
  workspaceName: {color: colors.text, fontSize: 14, fontWeight: '700'},
  repositoryName: {color: colors.muted, fontSize: 12, marginTop: 3},
  statePill: {backgroundColor: '#133125', borderRadius: 16, paddingHorizontal: 8, paddingVertical: 5},
  stateText: {color: colors.green, fontSize: 10, fontWeight: '700'},
  openButton: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: 10,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 14,
    minHeight: 42,
  },
  workspaceActions: {flexDirection: 'row', gap: 8, marginTop: 14},
  openButtonText: {color: colors.accent, fontSize: 13, fontWeight: '700'},
  openButtonArrow: {color: colors.accent, fontSize: 16, marginLeft: 7},
  shareButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 15,
  },
  shareButtonText: {color: colors.muted, fontSize: 12, fontWeight: '700'},
  pressed: {opacity: 0.75},
  supportCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 4,
    padding: 16,
  },
  socialCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 12,
    padding: 16,
  },
  supportHeading: {color: colors.text, fontSize: 15, fontWeight: '700'},
  supportLinks: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12},
  supportLink: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: 10,
    flexDirection: 'row',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 11,
  },
  supportLinkText: {color: colors.accent, fontSize: 12, fontWeight: '600'},
  linkArrow: {color: colors.accent, fontSize: 13},
  disclaimer: {color: colors.subtle, fontSize: 10, lineHeight: 15, marginTop: 17, textAlign: 'center'},
});

export default App;
