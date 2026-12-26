import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Keychain from 'react-native-keychain';
import {
  fetchCodespaces,
  createCodespaceForRepository,
  createPublicRepository,
  fetchPublicGitHubOverview,
  getCodespaceUrl,
  type Codespace,
  type GitHubPullRequest,
  type GitHubRepository,
} from './GitHubApi';

const TOKEN_SERVICE = 'cloud-dev-companion.github-token';

export function useWorkspaceController() {
  const [tokenInput, setTokenInput] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [codespaces, setCodespaces] = useState<Codespace[]>([]);
  const [repositories, setRepositories] = useState<GitHubRepository[]>([]);
  const [pullRequests, setPullRequests] = useState<GitHubPullRequest[]>([]);
  const [githubLogin, setGitHubLogin] = useState('');
  const [publicDataBusy, setPublicDataBusy] = useState(false);
  const [publicDataStatus, setPublicDataStatus] = useState('');
  const [activeCodespace, setActiveCodespace] = useState<{
    codespace: Codespace;
    url: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState(
    'Connect GitHub to see your cloud workspaces.',
  );
  const requestId = useRef(0);
  const publicRequestId = useRef(0);
  const credentialEpoch = useRef(0);
  const previousAppState = useRef(AppState.currentState);

  const loadPublicData = useCallback(async (candidate: string) => {
    const request = ++publicRequestId.current;
    setPublicDataBusy(true);
    setPublicDataStatus('Loading public repositories and pull requests…');
    try {
      const overview = await fetchPublicGitHubOverview(candidate);
      if (request !== publicRequestId.current) {
        return;
      }
      setGitHubLogin(overview.login);
      setRepositories(overview.repositories);
      setPullRequests(overview.pullRequests);
      setPublicDataStatus(
        `${overview.repositories.length} public repositories · ${overview.pullRequests.length} open pull requests`,
      );
    } catch (error) {
      if (request !== publicRequestId.current) {
        return;
      }
      setPublicDataStatus(
        error instanceof Error
          ? error.message
          : 'Could not load public GitHub data.',
      );
    } finally {
      if (request === publicRequestId.current) {
        setPublicDataBusy(false);
      }
    }
  }, []);

  const loadWorkspaces = useCallback(
    async (candidate: string, save: boolean) => {
      const request = ++requestId.current;
      setBusy(true);
      setStatus('Connecting securely to GitHub…');
      try {
        const result = await fetchCodespaces(candidate);
        if (request !== requestId.current) {
          return;
        }
        if (save) {
          const saved = await Keychain.setGenericPassword('github', candidate, {
            service: TOKEN_SERVICE,
          });
          if (!saved) {
            throw new Error('Android could not securely save the token.');
          }
          if (request !== requestId.current) {
            await Keychain.resetGenericPassword({ service: TOKEN_SERVICE });
            return;
          }
        }
        setToken(candidate);
        setCodespaces(result);
        setStatus(
          result.length === 0
            ? 'Connected. No Codespaces were found for this account.'
            : `Connected · ${result.length} Codespace${
                result.length === 1 ? '' : 's'
              }`,
        );
        loadPublicData(candidate);
      } catch (error) {
        if (request !== requestId.current) {
          return;
        }
        if (!save) {
          setToken(candidate);
        }
        setStatus(
          error instanceof Error
            ? error.message
            : 'Could not connect to GitHub. Try again.',
        );
      } finally {
        if (request === requestId.current) {
          setBusy(false);
        }
      }
    },
    [loadPublicData],
  );

  useEffect(() => {
    let active = true;
    Keychain.getGenericPassword({ service: TOKEN_SERVICE })
      .then(saved => {
        if (active && saved) {
          loadWorkspaces(saved.password, false);
        }
      })
      .catch(() => {
        if (active) {
          setStatus(
            'Could not read the saved token. Connect again to continue.',
          );
        }
      });
    return () => {
      active = false;
      requestId.current += 1;
    };
  }, [loadWorkspaces]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      const returnedToForeground =
        (previousAppState.current === 'background' ||
          previousAppState.current === 'inactive') &&
        nextAppState === 'active';
      previousAppState.current = nextAppState;
      if (returnedToForeground && token) {
        loadWorkspaces(token, false);
      }
    });
    return () => subscription.remove();
  }, [loadWorkspaces, token]);

  const connect = useCallback(() => {
    const candidate = tokenInput.trim();
    if (!candidate) {
      setStatus('Enter a GitHub token with the codespace scope.');
      return;
    }
    setTokenInput('');
    credentialEpoch.current += 1;
    loadWorkspaces(candidate, true);
  }, [loadWorkspaces, tokenInput]);

  const refresh = useCallback(() => {
    if (token) {
      loadWorkspaces(token, false);
    } else {
      setStatus('Connect with a GitHub token before refreshing.');
    }
  }, [loadWorkspaces, token]);

  const disconnect = useCallback(async () => {
    requestId.current += 1;
    publicRequestId.current += 1;
    credentialEpoch.current += 1;
    setBusy(false);
    try {
      await Keychain.resetGenericPassword({ service: TOKEN_SERVICE });
      setToken(null);
      setCodespaces([]);
      setRepositories([]);
      setPullRequests([]);
      setGitHubLogin('');
      setPublicDataStatus('');
      setStatus('Disconnected. The saved token was removed from this device.');
    } catch {
      setStatus('Could not remove the saved token. Try again.');
    }
  }, []);

  const createRepository = useCallback(
    async (name: string, description: string) => {
      if (!token) {
        throw new Error('Connect GitHub before creating a repository.');
      }
      const requestEpoch = credentialEpoch.current;
      setCreating(true);
      try {
        const repository = await createPublicRepository(
          token,
          name,
          description,
        );
        if (requestEpoch === credentialEpoch.current) {
          setRepositories(current => [
            repository,
            ...current.filter(item => item.id !== repository.id),
          ]);
          setPublicDataStatus(
            `Created public repository ${repository.fullName}.`,
          );
        }
        return repository;
      } finally {
        setCreating(false);
      }
    },
    [token],
  );

  const createCodespace = useCallback(
    async (repository: GitHubRepository) => {
      if (!token) {
        throw new Error('Connect GitHub before creating a Codespace.');
      }
      const requestEpoch = credentialEpoch.current;
      setCreating(true);
      try {
        const codespace = await createCodespaceForRepository(token, repository);
        if (requestEpoch === credentialEpoch.current) {
          setCodespaces(current => [
            codespace,
            ...current.filter(item => item.name !== codespace.name),
          ]);
          setStatus(
            `Codespace ${
              codespace.displayName
            } is ${codespace.state.toLowerCase()}.`,
          );
        }
        return codespace;
      } finally {
        setCreating(false);
      }
    },
    [token],
  );

  const openCodespace = useCallback((codespace: Codespace) => {
    try {
      setActiveCodespace({ codespace, url: getCodespaceUrl(codespace) });
    } catch {
      setStatus('GitHub returned an unexpected Codespace URL.');
    }
  }, []);

  const closeEditor = useCallback(() => setActiveCodespace(null), []);

  return {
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
  };
}
