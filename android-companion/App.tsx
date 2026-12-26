import React, {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text as NativeText,
  type TextProps,
  TextInput,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { CodespaceChrome } from './src/CodespaceChrome';
import { CodespaceBrowser } from './src/CodespaceBrowser';
import {
  type GitHubPullRequest,
  type GitHubRepository,
  createCodespaceShareMessage,
  type Codespace,
} from './src/GitHubApi';
import { openChromeUrl } from './src/ChromeController';
import { useAppSettings, type ThemePreference } from './src/AppSettings';
import {
  openSocialLink,
  shareScreenshot as shareViewScreenshot,
  shareText,
  SOCIAL_LINKS,
} from './src/SocialController';
import { useWorkspaceController } from './src/useWorkspaceController';

const TOKEN_HELP_URL =
  'https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens';
const TOKEN_CREATE_URL =
  'https://github.com/settings/tokens/new?scopes=codespace,public_repo&description=Cloud%20Dev%20Companion';
const CODESPACES_HELP_URL = 'https://docs.github.com/en/codespaces';
const SUPPORT_URL = 'https://support.github.com/';
const BETA_APK_URL = 'https://github.com/xoarty1002-eng/app/releases/latest';

type ThemeColors = {
  background: string;
  surface: string;
  surfaceRaised: string;
  border: string;
  text: string;
  muted: string;
  subtle: string;
  accent: string;
  accentDark: string;
  button: string;
  input: string;
  onAccent: string;
  green: string;
  successSurface: string;
  error: string;
};

const darkColors: ThemeColors = {
  background: '#0B1017',
  surface: '#121A24',
  surfaceRaised: '#182331',
  border: '#253345',
  text: '#F0F5FA',
  muted: '#9BAABD',
  subtle: '#6E7D90',
  accent: '#72B7FF',
  accentDark: '#15365B',
  button: '#2F81F7',
  input: '#0D141D',
  onAccent: '#FFFFFF',
  green: '#57D6A0',
  successSurface: '#133125',
  error: '#FF8A8A',
};
const lightColors: ThemeColors = {
  background: '#F4F7FA',
  surface: '#FFFFFF',
  surfaceRaised: '#E8EEF4',
  border: '#D5DFE8',
  text: '#152333',
  muted: '#4F6072',
  subtle: '#637487',
  accent: '#0969DA',
  accentDark: '#DFEBFA',
  button: '#0969DA',
  input: '#F4F7FA',
  onAccent: '#FFFFFF',
  green: '#16804A',
  successSurface: '#E1F3E9',
  error: '#B42318',
};

const AppSettingsContext = createContext<ReturnType<
  typeof useAppSettings
> | null>(null);
const ThemeColorsContext = createContext(darkColors);
const AppStylesContext = createContext<ReturnType<typeof createStyles> | null>(
  null,
);
const TextScaleContext = createContext(1);

function useSettings() {
  const settings = useContext(AppSettingsContext);
  if (!settings) {
    throw new Error('App settings context is unavailable.');
  }
  return settings;
}

function useAppStyles() {
  const styles = useContext(AppStylesContext);
  if (!styles) {
    throw new Error('App styles context is unavailable.');
  }
  return styles;
}

function Text(props: TextProps) {
  const scale = useContext(TextScaleContext);
  const baseStyle = StyleSheet.flatten(props.style);
  const scaleStyle =
    baseStyle?.fontSize === undefined
      ? undefined
      : {
          fontSize: baseStyle.fontSize * scale,
          lineHeight: baseStyle.lineHeight
            ? baseStyle.lineHeight * scale
            : undefined,
        };
  return <NativeText {...props} style={[props.style, scaleStyle]} />;
}

function App() {
  const settings = useAppSettings();
  const systemTheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const themeMode = settings.theme === 'system' ? systemTheme : settings.theme;
  const colors = themeMode === 'light' ? lightColors : darkColors;
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <SafeAreaProvider>
      <AppSettingsContext.Provider value={settings}>
        <ThemeColorsContext.Provider value={colors}>
          <AppStylesContext.Provider value={styles}>
            <TextScaleContext.Provider value={settings.textScale}>
              <StatusBar
                barStyle={
                  themeMode === 'light' ? 'dark-content' : 'light-content'
                }
              />
              <WorkspaceScreen themeMode={themeMode} />
            </TextScaleContext.Provider>
          </AppStylesContext.Provider>
        </ThemeColorsContext.Provider>
      </AppSettingsContext.Provider>
    </SafeAreaProvider>
  );
}

function WorkspaceScreen({ themeMode }: { themeMode: 'light' | 'dark' }) {
  const styles = useAppStyles();
  const colors = useContext(ThemeColorsContext);
  const settings = useSettings();
  const { width } = useWindowDimensions();
  const isTablet = width >= 720;
  const {
    activeCodespace,
    busy,
    closeEditor,
    codespaces,
    connect,
    createCodespace,
    createRepository,
    creating,
    disconnect,
    githubLogin,
    openCodespace,
    publicDataBusy,
    publicDataStatus,
    pullRequests,
    repositories,
    refresh,
    setTokenInput,
    status,
    token,
    tokenInput,
  } = useWorkspaceController();
  const [sharingScreenshot, setSharingScreenshot] = useState(false);
  const [activeSection, setActiveSection] = useState<
    'codespaces' | 'repositories' | 'pullRequests' | 'settings'
  >('codespaces');
  const scrollViewRef = useRef<ScrollView>(null);

  const openLink = async (url: string, appUrl?: string) => {
    try {
      await openSocialLink(url, appUrl);
    } catch {
      Alert.alert(
        'Unable to open link',
        'Check that a browser is available, then try again.',
      );
    }
  };

  const openGitHubUrl = async (url: string) => {
    try {
      await openChromeUrl(url, settings.preferChrome);
    } catch {
      Alert.alert(
        'Unable to open GitHub link',
        'Check that a browser is available, then try again.',
      );
    }
  };

  const shareScreenshot = async () => {
    const scrollView = scrollViewRef.current;
    if (!scrollView) {
      Alert.alert(
        'Screenshot unavailable',
        'Wait for the screen to finish loading, then try again.',
      );
      return;
    }

    setSharingScreenshot(true);
    try {
      await shareViewScreenshot(
        scrollView,
        'Share Cloud Dev Companion screenshot',
      );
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
      Alert.alert(
        'Unable to share',
        'Try again or open the link in your browser.',
      );
    }
  };

  if (activeCodespace) {
    const codespaceBrowserProps = {
      codespace: activeCodespace.codespace,
      onClose: closeEditor,
      preferChrome: settings.preferChrome,
      sourceUrl: activeCodespace.url,
      textScale: settings.textScale,
      themeMode,
    };
    return settings.openCodespacesInApp ? (
      <CodespaceBrowser {...codespaceBrowserProps} />
    ) : (
      <CodespaceChrome {...codespaceBrowserProps} />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={[
            styles.content,
            isTablet ? styles.contentTablet : null,
          ]}
          keyboardShouldPersistTaps="handled"
        >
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
              <Text style={styles.betaText}>BETA 0.4.0</Text>
            </View>
          </View>

          <View style={styles.hero}>
            <Text style={styles.eyebrow}>YOUR CLOUD WORK, ON MOBILE</Text>
            <Text style={styles.heroTitle}>
              Pick up where{'\n'}your code lives.
            </Text>
            <Text style={styles.heroBody}>
              Browse your GitHub work and continue in this app or Chrome, using
              the Android system keyboard.
            </Text>
          </View>

          <ScrollView
            horizontal
            keyboardShouldPersistTaps="handled"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.menuRow}
          >
            {(
              [
                ['codespaces', 'Codespaces'],
                ['repositories', 'Repositories'],
                ['pullRequests', 'Pull requests'],
                ['settings', 'Settings'],
              ] as const
            ).map(([section, label]) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: activeSection === section }}
                key={section}
                onPress={() => setActiveSection(section)}
                style={[
                  styles.menuButton,
                  activeSection === section ? styles.menuButtonSelected : null,
                ]}
              >
                <Text
                  style={[
                    styles.menuButtonText,
                    activeSection === section
                      ? styles.menuButtonTextSelected
                      : null,
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.connectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.connectionTitleRow}>
                <View
                  style={[styles.statusDot, token ? styles.onlineDot : null]}
                />
                <Text style={styles.sectionTitle}>
                  {token ? 'GitHub token saved' : 'Connect your account'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="link"
                android_ripple={{ color: '#25405D' }}
                onPress={() => openLink(TOKEN_HELP_URL)}
                hitSlop={10}
              >
                <Text style={styles.textLink}>Help</Text>
              </Pressable>
            </View>
            {!token ? (
              <>
                <Text style={styles.cardBody}>
                  Use a dedicated personal access token with codespace and
                  public_repo scopes. It is encrypted on this device and sent
                  directly to GitHub.
                </Text>
                <TextInput
                  accessibilityLabel="GitHub personal access token"
                  autoCapitalize="none"
                  autoCorrect={false}
                  onChangeText={setTokenInput}
                  onSubmitEditing={connect}
                  placeholder="Paste token with codespace and public_repo scopes"
                  placeholderTextColor={colors.muted}
                  returnKeyType="go"
                  secureTextEntry
                  style={styles.tokenInput}
                  value={tokenInput}
                />
                <Pressable
                  accessibilityRole="link"
                  android_ripple={{ color: '#25405D' }}
                  onPress={() => openLink(TOKEN_CREATE_URL)}
                  style={styles.secondaryLink}
                >
                  <Text style={styles.secondaryLinkText}>
                    Create a token on GitHub ↗
                  </Text>
                </Pressable>
                <PrimaryButton disabled={busy} onPress={connect}>
                  {busy ? 'Connecting…' : 'Connect to GitHub'}
                </PrimaryButton>
              </>
            ) : (
              <View style={styles.connectedActions}>
                <Text style={styles.cardBody}>
                  Your credential stays in Android Keystore-backed secure
                  storage.
                </Text>
                <View style={styles.actionRow}>
                  <PrimaryButton
                    disabled={busy || creating}
                    onPress={refresh}
                    compact
                  >
                    {busy ? 'Refreshing…' : 'Refresh'}
                  </PrimaryButton>
                  <Pressable
                    accessibilityRole="button"
                    android_ripple={{ color: '#253243' }}
                    onPress={() => disconnect()}
                    style={styles.disconnectButton}
                  >
                    <Text style={styles.disconnectText}>Disconnect</Text>
                  </Pressable>
                </View>
              </View>
            )}
            <View style={styles.statusLine}>
              {busy ? (
                <ActivityIndicator color={colors.accent} size="small" />
              ) : null}
              <Text accessibilityLiveRegion="polite" style={styles.statusText}>
                {status}
              </Text>
            </View>
          </View>

          {activeSection === 'codespaces' ? (
            <CodespacesSection
              busy={busy}
              codespaces={codespaces}
              creating={creating}
              isTablet={isTablet}
              onCreateCodespace={createCodespace}
              onOpen={openCodespace}
              onRefresh={refresh}
              onShare={codespace =>
                shareMessage(
                  `Share ${codespace.displayName}`,
                  createCodespaceShareMessage(codespace),
                )
              }
              repositories={repositories}
              token={token}
            />
          ) : null}

          {activeSection === 'repositories' ? (
            <RepositoriesSection
              githubLogin={githubLogin}
              isTablet={isTablet}
              creating={creating}
              onCreateRepository={createRepository}
              onOpen={openGitHubUrl}
              publicDataBusy={publicDataBusy}
              publicDataStatus={publicDataStatus}
              repositories={repositories}
              token={token}
            />
          ) : null}

          {activeSection === 'pullRequests' ? (
            <PullRequestsSection
              githubLogin={githubLogin}
              isTablet={isTablet}
              onOpen={openGitHubUrl}
              publicDataBusy={publicDataBusy}
              publicDataStatus={publicDataStatus}
              pullRequests={pullRequests}
              token={token}
            />
          ) : null}

          {activeSection === 'settings' ? (
            <SettingsSection
              onOpenAndroidSettings={async () => {
                try {
                  await Linking.openSettings();
                } catch {
                  Alert.alert(
                    'Settings unavailable',
                    'Open Android Settings to manage this app.',
                  );
                }
              }}
            />
          ) : null}

          <View style={styles.supportCard}>
            <Text style={styles.supportHeading}>Need a hand?</Text>
            <Text style={styles.cardBody}>
              Learn about Codespaces or get help with your GitHub account.
            </Text>
            <View style={styles.supportLinks}>
              <SupportLink
                label="Codespaces guide"
                onPress={() => openLink(CODESPACES_HELP_URL)}
              />
              <SupportLink
                label="GitHub Support"
                onPress={() => openLink(SUPPORT_URL)}
              />
              <SupportLink
                label={
                  sharingScreenshot
                    ? 'Preparing screenshot…'
                    : 'Share companion screenshot'
                }
                disabled={sharingScreenshot}
                onPress={shareScreenshot}
              />
              <SupportLink
                label="Share beta APK"
                onPress={() =>
                  shareMessage('Cloud Dev Companion beta', BETA_APK_URL)
                }
              />
            </View>
          </View>

          <View style={styles.socialCard}>
            <Text style={styles.supportHeading}>Social controller</Text>
            <Text style={styles.cardBody}>
              Share workspace links or screenshots with Android’s chooser, then
              review and post from the social app. GitHub credentials are never
              included.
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
            Independent community beta · Not affiliated with GitHub · No coding
            agent or IDE
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function CodespacesSection({
  busy,
  codespaces,
  creating,
  isTablet,
  onCreateCodespace,
  onOpen,
  onRefresh,
  onShare,
  repositories,
  token,
}: {
  busy: boolean;
  codespaces: Codespace[];
  creating: boolean;
  isTablet: boolean;
  onCreateCodespace: (repository: GitHubRepository) => Promise<Codespace>;
  onOpen: (codespace: Codespace) => void;
  onRefresh: () => void;
  onShare: (codespace: Codespace) => void;
  repositories: GitHubRepository[];
  token: string | null;
}) {
  const styles = useAppStyles();
  const [selectedRepositoryId, setSelectedRepositoryId] = useState<
    number | null
  >(null);
  const selectedRepository =
    repositories.find(repository => repository.id === selectedRepositoryId) ??
    repositories[0];
  const confirmCreateCodespace = (repository: GitHubRepository) => {
    Alert.alert(
      'Create a Codespace?',
      `GitHub may charge for Codespaces usage. Create one for ${repository.fullName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Create',
          onPress: async () => {
            try {
              const codespace = await onCreateCodespace(repository);
              Alert.alert(
                'Codespace requested',
                `${codespace.displayName} is ${codespace.state.toLowerCase()}.`,
              );
            } catch (error) {
              Alert.alert(
                'Unable to create Codespace',
                error instanceof Error
                  ? error.message
                  : 'GitHub could not create the Codespace.',
              );
            }
          },
        },
      ],
    );
  };
  return (
    <>
      <View style={styles.createCard}>
        <Text style={styles.sectionTitle}>Create a Codespace</Text>
        <Text style={styles.cardBody}>
          Select one of your public repositories. GitHub may bill for compute
          usage; creation happens only after you confirm.
        </Text>
        {!token ? (
          <Text style={styles.sectionCaption}>
            Connect GitHub to create a Codespace.
          </Text>
        ) : repositories.length === 0 ? (
          <Text style={styles.sectionCaption}>
            Create a public repository first or refresh your repository list.
          </Text>
        ) : (
          <>
            <ScrollView
              horizontal
              contentContainerStyle={styles.repositoryPicker}
              keyboardShouldPersistTaps="handled"
              showsHorizontalScrollIndicator={false}
            >
              {repositories.map(repository => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: selectedRepository?.id === repository.id,
                  }}
                  key={repository.id}
                  onPress={() => setSelectedRepositoryId(repository.id)}
                  style={[
                    styles.menuButton,
                    selectedRepository?.id === repository.id
                      ? styles.menuButtonSelected
                      : null,
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.menuButtonText,
                      selectedRepository?.id === repository.id
                        ? styles.menuButtonTextSelected
                        : null,
                    ]}
                  >
                    {repository.fullName}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            {selectedRepository && !selectedRepository.defaultBranch ? (
              <Text style={styles.sectionCaption}>
                This repository has no default branch for a Codespace.
              </Text>
            ) : null}
            <PrimaryButton
              disabled={
                busy ||
                creating ||
                !selectedRepository ||
                !selectedRepository.defaultBranch
              }
              onPress={() => {
                if (selectedRepository) {
                  confirmCreateCodespace(selectedRepository);
                }
              }}
            >
              {creating
                ? 'Creating Codespace…'
                : selectedRepository?.defaultBranch
                ? `Create Codespace · ${selectedRepository.fullName}`
                : 'Choose a repository'}
            </PrimaryButton>
          </>
        )}
      </View>
      <View style={styles.workspaceHeading}>
        <View>
          <Text style={styles.sectionTitle}>Your Codespaces</Text>
          <Text style={styles.sectionCaption}>
            {token
              ? 'Cloud development environments'
              : 'Connect to load your workspaces'}
          </Text>
        </View>
        {token ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh Codespaces"
            disabled={busy || creating}
            onPress={onRefresh}
            style={styles.refreshIcon}
          >
            <Text style={styles.refreshIconText}>↻</Text>
          </Pressable>
        ) : null}
      </View>
      {codespaces.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyGlyph}>⌘</Text>
          <Text style={styles.emptyTitle}>
            {token
              ? 'No active workspaces yet'
              : 'Your workspaces will appear here'}
          </Text>
          <Text style={styles.emptyBody}>
            {token
              ? 'Create a Codespace on GitHub, then refresh this screen.'
              : 'Connect your account to browse your existing Codespaces.'}
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.workspaceList,
            isTablet ? styles.workspaceListTablet : null,
          ]}
        >
          {codespaces.map(codespace => (
            <WorkspaceCard
              key={codespace.name}
              codespace={codespace}
              isTablet={isTablet}
              onOpen={() => onOpen(codespace)}
              onShare={() => onShare(codespace)}
            />
          ))}
        </View>
      )}
    </>
  );
}

function RepositoriesSection({
  githubLogin,
  isTablet,
  creating,
  onCreateRepository,
  onOpen,
  publicDataBusy,
  publicDataStatus,
  repositories,
  token,
}: {
  githubLogin: string;
  isTablet: boolean;
  creating: boolean;
  onCreateRepository: (
    name: string,
    description: string,
  ) => Promise<GitHubRepository>;
  onOpen: (url: string) => void;
  publicDataBusy: boolean;
  publicDataStatus: string;
  repositories: GitHubRepository[];
  token: string | null;
}) {
  const styles = useAppStyles();
  const colors = useContext(ThemeColorsContext);
  const [repositoryName, setRepositoryName] = useState('');
  const [repositoryDescription, setRepositoryDescription] = useState('');
  const submitRepository = async () => {
    try {
      const repository = await onCreateRepository(
        repositoryName,
        repositoryDescription,
      );
      setRepositoryName('');
      setRepositoryDescription('');
      Alert.alert(
        'Public repository created',
        `${repository.fullName} is ready. It includes an initial README.`,
      );
    } catch (error) {
      Alert.alert(
        'Unable to create repository',
        error instanceof Error
          ? error.message
          : 'GitHub could not create the repository.',
      );
    }
  };
  return (
    <>
      <View style={styles.workspaceHeading}>
        <View>
          <Text style={styles.sectionTitle}>Public repositories</Text>
          <Text style={styles.sectionCaption}>
            {githubLogin
              ? `Owned by @${githubLogin} · public repositories`
              : 'Connect GitHub to load'}
          </Text>
        </View>
        {publicDataBusy ? (
          <ActivityIndicator color={colors.accent} size="small" />
        ) : null}
      </View>
      <View style={styles.createCard}>
        <Text style={styles.sectionTitle}>Create a public repository</Text>
        <Text style={styles.cardBody}>
          New repositories are public and include an initial README. Anyone can
          view public repository contents.
        </Text>
        <TextInput
          accessibilityLabel="New public repository name"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setRepositoryName}
          placeholder="Repository name"
          placeholderTextColor={colors.muted}
          style={styles.tokenInput}
          value={repositoryName}
        />
        <TextInput
          accessibilityLabel="New public repository description"
          onChangeText={setRepositoryDescription}
          placeholder="Description (optional)"
          placeholderTextColor={colors.muted}
          style={styles.tokenInput}
          value={repositoryDescription}
        />
        <PrimaryButton
          disabled={
            !token || creating || publicDataBusy || !repositoryName.trim()
          }
          onPress={submitRepository}
        >
          {creating ? 'Creating repository…' : 'Create public repository'}
        </PrimaryButton>
      </View>
      {publicDataStatus ? (
        <Text style={styles.sectionCaption}>{publicDataStatus}</Text>
      ) : null}
      {!token ? (
        <EmptyCard
          title="Connect GitHub first"
          body="Only public repositories are listed."
        />
      ) : repositories.length === 0 && !publicDataBusy ? (
        <EmptyCard
          title="No public repositories found"
          body="Private repositories are hidden."
        />
      ) : (
        <View
          style={[
            styles.dataList,
            isTablet ? styles.workspaceListTablet : null,
          ]}
        >
          {repositories.map(repository => (
            <Pressable
              accessibilityRole="link"
              key={repository.id}
              onPress={() => onOpen(repository.htmlUrl)}
              style={[styles.dataCard, isTablet ? styles.dataCardTablet : null]}
            >
              <Text numberOfLines={1} style={styles.workspaceName}>
                {repository.fullName}
              </Text>
              {repository.description ? (
                <Text numberOfLines={3} style={styles.cardBody}>
                  {repository.description}
                </Text>
              ) : null}
              <Text style={styles.repositoryName}>
                {[
                  repository.language,
                  `Updated ${repository.updatedAt.slice(0, 10)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </>
  );
}

function PullRequestsSection({
  githubLogin,
  isTablet,
  onOpen,
  publicDataBusy,
  publicDataStatus,
  pullRequests,
  token,
}: {
  githubLogin: string;
  isTablet: boolean;
  onOpen: (url: string) => void;
  publicDataBusy: boolean;
  publicDataStatus: string;
  pullRequests: GitHubPullRequest[];
  token: string | null;
}) {
  const styles = useAppStyles();
  const colors = useContext(ThemeColorsContext);
  return (
    <>
      <View style={styles.workspaceHeading}>
        <View>
          <Text style={styles.sectionTitle}>Open pull requests</Text>
          <Text style={styles.sectionCaption}>
            {githubLogin
              ? `In your public repositories · @${githubLogin}`
              : 'Connect GitHub to load'}
          </Text>
        </View>
        {publicDataBusy ? (
          <ActivityIndicator color={colors.accent} size="small" />
        ) : null}
      </View>
      {publicDataStatus ? (
        <Text style={styles.sectionCaption}>{publicDataStatus}</Text>
      ) : null}
      {!token ? (
        <EmptyCard
          title="Connect GitHub first"
          body="Only public repository pull requests are listed."
        />
      ) : pullRequests.length === 0 && !publicDataBusy ? (
        <EmptyCard
          title="No open public pull requests found"
          body="Private repositories are hidden."
        />
      ) : (
        <View
          style={[
            styles.dataList,
            isTablet ? styles.workspaceListTablet : null,
          ]}
        >
          {pullRequests.map(pullRequest => (
            <Pressable
              accessibilityRole="link"
              key={pullRequest.id}
              onPress={() => onOpen(pullRequest.htmlUrl)}
              style={[styles.dataCard, isTablet ? styles.dataCardTablet : null]}
            >
              <Text numberOfLines={2} style={styles.workspaceName}>
                #{pullRequest.number} {pullRequest.title}
              </Text>
              <Text style={styles.repositoryName}>
                {pullRequest.repository} · Updated{' '}
                {pullRequest.updatedAt.slice(0, 10)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </>
  );
}

function EmptyCard({ title, body }: { title: string; body: string }) {
  const styles = useAppStyles();
  return (
    <View style={styles.emptyCard}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
    </View>
  );
}

function SettingsSection({
  onOpenAndroidSettings,
}: {
  onOpenAndroidSettings: () => void;
}) {
  const styles = useAppStyles();
  const settings = useSettings();
  const themeOptions: Array<{ value: ThemePreference; label: string }> = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
  const textOptions = [
    { value: 1, label: '100%' },
    { value: 1.15, label: '115%' },
    { value: 1.3, label: '130%' },
  ];
  return (
    <View style={styles.settingsCard}>
      <Text style={styles.sectionTitle}>Settings</Text>
      <Text style={styles.cardBody}>
        These preferences are stored on this device. They do not change Chrome
        or your GitHub account.
      </Text>
      <Text style={styles.settingLabel}>Theme</Text>
      <View style={styles.settingOptions}>
        {themeOptions.map(option => (
          <SettingOption
            key={option.value}
            label={option.label}
            selected={settings.theme === option.value}
            onPress={() => settings.updateTheme(option.value)}
          />
        ))}
      </View>
      <Text style={styles.settingLabel}>Companion text size</Text>
      <View style={styles.settingOptions}>
        {textOptions.map(option => (
          <SettingOption
            key={option.value}
            label={option.label}
            selected={settings.textScale === option.value}
            onPress={() => settings.updateTextScale(option.value)}
          />
        ))}
      </View>
      <Text style={styles.settingLabel}>Codespace editor</Text>
      <View style={styles.settingOptions}>
        <SettingOption
          label="This app"
          selected={settings.openCodespacesInApp}
          onPress={() => settings.updateOpenCodespacesInApp(true)}
        />
        <SettingOption
          label="Chrome handoff"
          selected={!settings.openCodespacesInApp}
          onPress={() => settings.updateOpenCodespacesInApp(false)}
        />
      </View>
      <Text style={styles.cardBody}>
        The in-app editor uses its own GitHub web session. Sign in there if
        prompted; use Chrome to reuse your browser session or install a website
        when Chrome offers that option.
      </Text>
      <Text style={styles.settingLabel}>Open external links with</Text>
      <View style={styles.settingOptions}>
        <SettingOption
          label="Google Chrome"
          selected={settings.preferChrome}
          onPress={() => settings.updatePreferChrome(true)}
        />
        <SettingOption
          label="Default browser"
          selected={!settings.preferChrome}
          onPress={() => settings.updatePreferChrome(false)}
        />
      </View>
      <Text style={styles.settingLabel}>Reading code in Chrome</Text>
      <Text style={styles.cardBody}>
        Use Chrome’s menu for Install app or Add to Home screen when offered.
        For smaller text, open Chrome Settings → Accessibility; try Desktop site
        if the editor layout is limited.
      </Text>
      <Text style={styles.settingLabel}>Android support</Text>
      <Text style={styles.cardBody}>
        Android 7.0 (API 24) and newer. CI targets Android 16 (API 36). Chrome
        installation availability depends on the website; this app cannot
        install GitHub’s site itself.
      </Text>
      {settings.settingsError ? (
        <Text accessibilityLiveRegion="polite" style={styles.errorText}>
          {settings.settingsError}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={onOpenAndroidSettings}
        style={styles.androidSettingsButton}
      >
        <Text style={styles.supportLinkText}>Open Android app settings</Text>
      </Pressable>
    </View>
  );
}

function SettingOption({
  label,
  onPress,
  selected,
}: {
  label: string;
  onPress: () => void;
  selected: boolean;
}) {
  const styles = useAppStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.settingOption,
        selected ? styles.settingOptionSelected : null,
      ]}
    >
      <Text
        style={[
          styles.settingOptionText,
          selected ? styles.settingOptionTextSelected : null,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function WorkspaceCard({
  codespace,
  isTablet,
  onOpen,
  onShare,
}: {
  codespace: Codespace;
  isTablet: boolean;
  onOpen: () => void;
  onShare: () => void;
}) {
  const styles = useAppStyles();
  return (
    <View
      style={[styles.workspaceCard, isTablet ? styles.dataCardTablet : null]}
    >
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
          android_ripple={{ color: '#25405D' }}
          onPress={onOpen}
          style={({ pressed }) => [
            styles.openButton,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.openButtonText}>Open workspace</Text>
          <Text style={styles.openButtonArrow}>↗</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Share ${codespace.displayName}`}
          android_ripple={{ color: '#253243' }}
          onPress={onShare}
          style={({ pressed }) => [
            styles.shareButton,
            pressed ? styles.pressed : null,
          ]}
        >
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
  const styles = useAppStyles();
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: '#5B9CF3' }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryButton,
        compact ? styles.primaryButtonCompact : null,
        disabled ? styles.disabledButton : null,
        pressed && !disabled ? styles.pressed : null,
      ]}
    >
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
  const styles = useAppStyles();
  return (
    <Pressable
      accessibilityRole="link"
      android_ripple={{ color: '#25405D' }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.supportLink, disabled ? styles.disabledButton : null]}
    >
      <Text style={styles.supportLinkText}>{label}</Text>
      <Text style={styles.linkArrow}>↗</Text>
    </Pressable>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    flex: { flex: 1 },
    safeArea: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28 },
    contentTablet: { alignSelf: 'center', maxWidth: 1050, width: '100%' },
    topBar: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 32,
    },
    brand: { alignItems: 'center', flexDirection: 'row', gap: 10 },
    brandMark: {
      alignItems: 'center',
      backgroundColor: colors.accentDark,
      borderColor: colors.border,
      borderRadius: 13,
      borderWidth: 1,
      height: 42,
      justifyContent: 'center',
      width: 42,
    },
    brandMarkText: { color: colors.accent, fontSize: 13, fontWeight: '800' },
    brandTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
    brandSubtitle: {
      color: colors.subtle,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.5,
    },
    betaPill: {
      backgroundColor: colors.accentDark,
      borderColor: colors.border,
      borderRadius: 20,
      borderWidth: 1,
      paddingHorizontal: 11,
      paddingVertical: 7,
    },
    betaText: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    hero: { marginBottom: 24 },
    eyebrow: {
      color: colors.accent,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1.3,
    },
    heroTitle: {
      color: colors.text,
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: -0.8,
      lineHeight: 40,
      marginTop: 10,
    },
    heroBody: {
      color: colors.muted,
      fontSize: 15,
      lineHeight: 22,
      marginTop: 11,
      maxWidth: 350,
    },
    connectionCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 18,
      borderWidth: 1,
      marginBottom: 26,
      padding: 16,
    },
    sectionHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    connectionTitleRow: { alignItems: 'center', flexDirection: 'row', gap: 9 },
    statusDot: {
      backgroundColor: '#77879A',
      borderRadius: 5,
      height: 9,
      width: 9,
    },
    onlineDot: { backgroundColor: colors.green },
    sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
    textLink: { color: colors.accent, fontSize: 13, fontWeight: '700' },
    cardBody: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 19,
      marginTop: 9,
    },
    tokenInput: {
      backgroundColor: colors.input,
      borderColor: colors.border,
      borderRadius: 12,
      borderWidth: 1,
      color: colors.text,
      fontSize: 14,
      marginTop: 15,
      minHeight: 50,
      paddingHorizontal: 14,
    },
    secondaryLink: {
      alignSelf: 'flex-start',
      marginTop: 12,
      paddingVertical: 4,
    },
    secondaryLinkText: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: '600',
    },
    primaryButton: {
      alignItems: 'center',
      backgroundColor: colors.button,
      borderRadius: 12,
      justifyContent: 'center',
      minHeight: 48,
      paddingHorizontal: 18,
      width: '100%',
    },
    primaryButtonCompact: { flex: 1, minHeight: 44, width: undefined },
    primaryButtonText: {
      color: colors.onAccent,
      fontSize: 14,
      fontWeight: '700',
    },
    disabledButton: { opacity: 0.55 },
    connectedActions: { marginTop: 2 },
    actionRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 10,
      marginTop: 15,
    },
    disconnectButton: {
      alignItems: 'center',
      borderColor: colors.border,
      borderRadius: 12,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 44,
      paddingHorizontal: 16,
    },
    disconnectText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
    statusLine: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 8,
      marginTop: 13,
    },
    statusText: { color: colors.subtle, flex: 1, fontSize: 12, lineHeight: 17 },
    workspaceHeading: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 13,
    },
    sectionCaption: { color: colors.subtle, fontSize: 12, marginTop: 4 },
    menuRow: { gap: 8, marginBottom: 18 },
    menuButton: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 18,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 40,
      paddingHorizontal: 14,
    },
    menuButtonSelected: {
      backgroundColor: colors.accentDark,
      borderColor: colors.accent,
    },
    menuButtonText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
    menuButtonTextSelected: { color: colors.accent },
    createCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 16,
      borderWidth: 1,
      marginBottom: 20,
      padding: 16,
    },
    repositoryPicker: { gap: 8, paddingVertical: 12 },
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
    refreshIconText: { color: colors.accent, fontSize: 22 },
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
    emptyGlyph: { color: colors.accent, fontSize: 23, fontWeight: '700' },
    emptyTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
      marginTop: 10,
    },
    emptyBody: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 6,
      textAlign: 'center',
    },
    workspaceList: { gap: 12, marginBottom: 20 },
    workspaceListTablet: { flexDirection: 'row', flexWrap: 'wrap' },
    dataList: { gap: 10, marginBottom: 20 },
    dataCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 14,
      borderWidth: 1,
      padding: 14,
    },
    dataCardTablet: { flexBasis: '47%', flexGrow: 1, width: '47%' },
    settingsCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 16,
      borderWidth: 1,
      marginBottom: 20,
      padding: 16,
    },
    settingLabel: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
      marginTop: 20,
    },
    settingOptions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 10,
    },
    settingOption: {
      alignItems: 'center',
      borderColor: colors.border,
      borderRadius: 10,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 40,
      paddingHorizontal: 12,
    },
    settingOptionSelected: {
      backgroundColor: colors.accentDark,
      borderColor: colors.accent,
    },
    settingOptionText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
    settingOptionTextSelected: { color: colors.accent },
    errorText: {
      color: colors.error,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 14,
    },
    androidSettingsButton: {
      alignSelf: 'flex-start',
      justifyContent: 'center',
      marginTop: 16,
      minHeight: 40,
    },
    workspaceCard: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: 16,
      borderWidth: 1,
      padding: 14,
    },
    workspaceCardTop: { alignItems: 'center', flexDirection: 'row', gap: 11 },
    workspaceGlyph: {
      alignItems: 'center',
      backgroundColor: colors.accentDark,
      borderRadius: 12,
      height: 40,
      justifyContent: 'center',
      width: 40,
    },
    workspaceGlyphText: {
      color: colors.accent,
      fontFamily: Platform.OS === 'android' ? 'monospace' : undefined,
      fontSize: 13,
      fontWeight: '700',
    },
    workspaceInfo: { flex: 1 },
    workspaceName: { color: colors.text, fontSize: 14, fontWeight: '700' },
    repositoryName: { color: colors.muted, fontSize: 12, marginTop: 3 },
    statePill: {
      backgroundColor: colors.successSurface,
      borderRadius: 16,
      paddingHorizontal: 8,
      paddingVertical: 5,
    },
    stateText: { color: colors.green, fontSize: 10, fontWeight: '700' },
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
    workspaceActions: { flexDirection: 'row', gap: 8, marginTop: 14 },
    openButtonText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
    openButtonArrow: { color: colors.accent, fontSize: 16, marginLeft: 7 },
    shareButton: {
      alignItems: 'center',
      borderColor: colors.border,
      borderRadius: 10,
      borderWidth: 1,
      justifyContent: 'center',
      minHeight: 42,
      paddingHorizontal: 15,
    },
    shareButtonText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
    pressed: { opacity: 0.75 },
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
    supportHeading: { color: colors.text, fontSize: 15, fontWeight: '700' },
    supportLinks: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      marginTop: 12,
    },
    supportLink: {
      alignItems: 'center',
      backgroundColor: colors.surfaceRaised,
      borderRadius: 10,
      flexDirection: 'row',
      gap: 6,
      minHeight: 38,
      paddingHorizontal: 11,
    },
    supportLinkText: { color: colors.accent, fontSize: 12, fontWeight: '600' },
    linkArrow: { color: colors.accent, fontSize: 13 },
    disclaimer: {
      color: colors.subtle,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 17,
      textAlign: 'center',
    },
  });
}

export default App;
