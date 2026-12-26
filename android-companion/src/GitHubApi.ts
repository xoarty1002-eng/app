export interface Codespace {
  name: string;
  displayName: string;
  repository: string;
  state: string;
  webUrl: string;
}

export function parseCodespaces(responseBody: string): Codespace[] {
  let payload: unknown;
  try {
    payload = JSON.parse(responseBody);
  } catch {
    throw new Error('GitHub returned an unreadable response.');
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('codespaces' in payload) ||
    !Array.isArray(payload.codespaces)
  ) {
    throw new Error('GitHub returned an unexpected Codespaces response.');
  }

  return payload.codespaces.map((entry: unknown, index: number) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error(`GitHub returned invalid Codespace data at item ${index + 1}.`);
    }
    const repository =
      'repository' in entry && typeof entry.repository === 'object' && entry.repository !== null
        ? entry.repository
        : null;
    const name = 'name' in entry && typeof entry.name === 'string' ? entry.name : '';
    const displayName =
      'display_name' in entry && typeof entry.display_name === 'string'
        ? entry.display_name
        : name;
    const repositoryName =
      repository && 'full_name' in repository && typeof repository.full_name === 'string'
        ? repository.full_name
        : '';
    const state = 'state' in entry && typeof entry.state === 'string' ? entry.state : 'Unknown';
    const webUrl = 'web_url' in entry && typeof entry.web_url === 'string' ? entry.web_url : '';

    if (!name || !repositoryName) {
      throw new Error(`GitHub returned incomplete Codespace data at item ${index + 1}.`);
    }

    return {
      name,
      displayName: displayName || name,
      repository: repositoryName,
      state,
      webUrl,
    };
  });
}

export function getCodespaceUrl(codespace: Codespace): string {
  const candidate =
    codespace.webUrl ||
    `https://github.com/codespaces/${encodeURIComponent(codespace.name)}`;
  const match = /^https:\/\/([^/?#\s]+)(\/[^?#\s]*)?(?:[?#][^\s]*)?$/i.exec(candidate);
  const host = match?.[1].toLowerCase() ?? '';
  const path = match?.[2] ?? '/';
  const isGitHubCodespacesPage =
    host === 'github.com' && path.startsWith('/codespaces/');
  const isCodespaceWebEditor =
    host.endsWith('.github.dev') && host !== 'github.dev';
  if (
    !match ||
    host.includes('@') ||
    host.includes(':') ||
    (!isGitHubCodespacesPage && !isCodespaceWebEditor)
  ) {
    throw new Error('GitHub returned an unexpected Codespace link.');
  }
  return candidate;
}

export function createCodespaceShareMessage(codespace: Codespace): string {
  return `${codespace.displayName}\n${codespace.repository}\n${getCodespaceUrl(codespace)}`;
}

export async function fetchCodespaces(token: string): Promise<Codespace[]> {
  const response = await fetch('https://api.github.com/user/codespaces?per_page=100', {
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  const body = await response.text();
  if (!response.ok) {
    let message = `GitHub API returned HTTP ${response.status}.`;
    try {
      const error = JSON.parse(body) as {message?: string};
      if (error.message) {
        message = `GitHub: ${error.message}`;
      }
    } catch {
      message += ' Check the token and its codespace scope.';
    }
    throw new Error(message);
  }
  return parseCodespaces(body);
}
