import {useCallback, useEffect, useRef, useState} from 'react';
import * as Keychain from 'react-native-keychain';
import {
  fetchCodespaces,
  getCodespaceUrl,
  type Codespace,
} from './GitHubApi';

const TOKEN_SERVICE = 'cloud-dev-companion.github-token';

export function useWorkspaceController() {
  const [tokenInput, setTokenInput] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [codespaces, setCodespaces] = useState<Codespace[]>([]);
  const [activeCodespace, setActiveCodespace] = useState<{
    codespace: Codespace;
    url: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Connect GitHub to see your cloud workspaces.');
  const requestId = useRef(0);

  const loadWorkspaces = useCallback(async (candidate: string, save: boolean) => {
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
          await Keychain.resetGenericPassword({service: TOKEN_SERVICE});
          return;
        }
      }
      setToken(candidate);
      setCodespaces(result);
      setStatus(
        result.length === 0
          ? 'Connected. No Codespaces were found for this account.'
          : `Connected · ${result.length} Codespace${result.length === 1 ? '' : 's'}`,
      );
    } catch (error) {
      if (request !== requestId.current) {
        return;
      }
      setStatus(
        error instanceof Error ? error.message : 'Could not connect to GitHub. Try again.',
      );
    } finally {
      if (request === requestId.current) {
        setBusy(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    Keychain.getGenericPassword({service: TOKEN_SERVICE})
      .then(saved => {
        if (active && saved) {
          loadWorkspaces(saved.password, false);
        }
      })
      .catch(() => {
        if (active) {
          setStatus('Could not read the saved token. Connect again to continue.');
        }
      });
    return () => {
      active = false;
      requestId.current += 1;
    };
  }, [loadWorkspaces]);

  const connect = useCallback(() => {
    const candidate = tokenInput.trim();
    if (!candidate) {
      setStatus('Enter a GitHub token with the codespace scope.');
      return;
    }
    setTokenInput('');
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
    setBusy(false);
    try {
      await Keychain.resetGenericPassword({service: TOKEN_SERVICE});
      setToken(null);
      setCodespaces([]);
      setStatus('Disconnected. The saved token was removed from this device.');
    } catch {
      setStatus('Could not remove the saved token. Try again.');
    }
  }, []);

  const openCodespace = useCallback((codespace: Codespace) => {
    try {
      setActiveCodespace({codespace, url: getCodespaceUrl(codespace)});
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
    disconnect,
    openCodespace,
    refresh,
    setTokenInput,
    status,
    token,
    tokenInput,
  };
}
