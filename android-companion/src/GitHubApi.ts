export interface Codespace {
  name: string;
  displayName: string;
  repository: string;
  state: string;
  webUrl: string;
}

export interface GitHubRepository {
  id: number;
  fullName: string;
  description: string;
  language: string;
  htmlUrl: string;
  updatedAt: string;
  defaultBranch: string;
}

export interface GitHubPullRequest {
  id: number;
  number: number;
  title: string;
  repository: string;
  htmlUrl: string;
  updatedAt: string;
}

export interface PublicGitHubOverview {
  login: string;
  repositories: GitHubRepository[];
  pullRequests: GitHubPullRequest[];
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
      throw new Error(
        `GitHub returned invalid Codespace data at item ${index + 1}.`,
      );
    }
    const repository =
      'repository' in entry &&
      typeof entry.repository === 'object' &&
      entry.repository !== null
        ? entry.repository
        : null;
    const name =
      'name' in entry && typeof entry.name === 'string' ? entry.name : '';
    const displayName =
      'display_name' in entry && typeof entry.display_name === 'string'
        ? entry.display_name
        : name;
    const repositoryName =
      repository &&
      'full_name' in repository &&
      typeof repository.full_name === 'string'
        ? repository.full_name
        : '';
    const state =
      'state' in entry && typeof entry.state === 'string'
        ? entry.state
        : 'Unknown';
    const webUrl =
      'web_url' in entry && typeof entry.web_url === 'string'
        ? entry.web_url
        : '';

    if (!name || !repositoryName) {
      throw new Error(
        `GitHub returned incomplete Codespace data at item ${index + 1}.`,
      );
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
  const match = /^https:\/\/([^/?#\s]+)(\/[^?#\s]*)?(?:[?#][^\s]*)?$/i.exec(
    candidate,
  );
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
  return `${codespace.displayName}\n${codespace.repository}\n${getCodespaceUrl(
    codespace,
  )}`;
}

export async function fetchCodespaces(token: string): Promise<Codespace[]> {
  const response = await fetch(
    'https://api.github.com/user/codespaces?per_page=100',
    {
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    },
  );
  const body = await response.text();
  if (!response.ok) {
    let message = `GitHub API returned HTTP ${response.status}.`;
    try {
      const error = JSON.parse(body) as { message?: string };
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

async function fetchGitHubJson(
  url: string,
  token: string,
  request: { method?: 'POST'; body?: Record<string, unknown> } = {},
): Promise<unknown> {
  const response = await fetch(url, {
    method: request.method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    ...(request.body ? { body: JSON.stringify(request.body) } : {}),
  });
  const body = await response.text();
  if (!response.ok) {
    let message = `GitHub API returned HTTP ${response.status}.`;
    try {
      const error = JSON.parse(body) as { message?: string };
      if (error.message) {
        message = `GitHub: ${error.message}`;
      }
    } catch {
      message += ' Could not read the error response.';
    }
    throw new Error(message);
  }
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error('GitHub returned an unreadable API response.');
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parsePublicRepositories(payload: unknown): GitHubRepository[] {
  if (!Array.isArray(payload)) {
    throw new Error('GitHub returned an unexpected repositories response.');
  }
  return payload
    .map((entry, index) => {
      if (!isRecord(entry)) {
        throw new Error(
          `GitHub returned invalid repository data at item ${index + 1}.`,
        );
      }
      const id = entry.id;
      const fullName = entry.full_name;
      const htmlUrl = entry.html_url;
      const updatedAt = entry.updated_at;
      if (
        typeof id !== 'number' ||
        typeof fullName !== 'string' ||
        typeof htmlUrl !== 'string' ||
        typeof updatedAt !== 'string' ||
        typeof entry.private !== 'boolean'
      ) {
        throw new Error(
          `GitHub returned incomplete repository data at item ${index + 1}.`,
        );
      }
      if (
        entry.private ||
        !/^https:\/\/github\.com\/[^/?#\s]+\/[^/?#\s]+\/?$/i.test(htmlUrl)
      ) {
        return null;
      }
      return {
        id,
        fullName,
        description:
          typeof entry.description === 'string' ? entry.description : '',
        language: typeof entry.language === 'string' ? entry.language : '',
        htmlUrl,
        updatedAt,
        defaultBranch:
          typeof entry.default_branch === 'string' ? entry.default_branch : '',
      };
    })
    .filter(
      (repository): repository is GitHubRepository => repository !== null,
    );
}

function parsePublicPullRequests(
  payload: unknown,
  publicRepositories: Set<string>,
): GitHubPullRequest[] {
  if (!isRecord(payload) || !Array.isArray(payload.items)) {
    throw new Error('GitHub returned an unexpected pull requests response.');
  }
  return payload.items.flatMap((entry, index) => {
    if (!isRecord(entry)) {
      throw new Error(
        `GitHub returned invalid pull request data at item ${index + 1}.`,
      );
    }
    const repositoryUrl = entry.repository_url;
    const htmlUrl = entry.html_url;
    const number = entry.number;
    const id = entry.id;
    const title = entry.title;
    const updatedAt = entry.updated_at;
    if (
      typeof repositoryUrl !== 'string' ||
      typeof htmlUrl !== 'string' ||
      typeof number !== 'number' ||
      typeof id !== 'number' ||
      typeof title !== 'string' ||
      typeof updatedAt !== 'string' ||
      !('pull_request' in entry)
    ) {
      return [];
    }
    const repositoryMatch =
      /^https:\/\/api\.github\.com\/repos\/([^/]+\/[^/]+)$/i.exec(
        repositoryUrl,
      );
    const repository = repositoryMatch?.[1] ?? '';
    if (
      !publicRepositories.has(repository.toLowerCase()) ||
      !/^https:\/\/github\.com\/[^/?#\s]+\/[^/?#\s]+\/pull\/\d+\/?$/i.test(
        htmlUrl,
      )
    ) {
      return [];
    }
    return [{ id, number, title, repository, htmlUrl, updatedAt }];
  });
}

export async function createPublicRepository(
  token: string,
  name: string,
  description: string,
): Promise<GitHubRepository> {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error('Enter a repository name.');
  }
  const payload = await fetchGitHubJson(
    'https://api.github.com/user/repos',
    token,
    {
      method: 'POST',
      body: {
        name: trimmedName,
        description: description.trim(),
        private: false,
        auto_init: true,
      },
    },
  );
  const [repository] = parsePublicRepositories([payload]);
  if (!repository) {
    throw new Error('GitHub did not return the new public repository.');
  }
  return repository;
}

export async function createCodespaceForRepository(
  token: string,
  repository: GitHubRepository,
): Promise<Codespace> {
  const match = /^([^/]+)\/([^/]+)$/.exec(repository.fullName);
  if (!match || !repository.defaultBranch) {
    throw new Error('Choose a repository with a default branch.');
  }
  const payload = await fetchGitHubJson(
    `https://api.github.com/repos/${encodeURIComponent(
      match[1],
    )}/${encodeURIComponent(match[2])}/codespaces`,
    token,
    {
      method: 'POST',
      body: { ref: repository.defaultBranch },
    },
  );
  const [codespace] = parseCodespaces(
    JSON.stringify({ codespaces: [payload] }),
  );
  if (!codespace) {
    throw new Error('GitHub did not return the new Codespace.');
  }
  return codespace;
}

export async function fetchPublicGitHubOverview(
  token: string,
): Promise<PublicGitHubOverview> {
  const user = await fetchGitHubJson('https://api.github.com/user', token);
  if (!isRecord(user) || typeof user.login !== 'string') {
    throw new Error('GitHub returned an unexpected account response.');
  }
  const login = user.login;
  const repos = await fetchGitHubJson(
    `https://api.github.com/users/${encodeURIComponent(
      login,
    )}/repos?type=owner&sort=updated&per_page=100`,
    token,
  );
  const repositories = parsePublicRepositories(repos);
  const publicRepositoryNames = new Set(
    repositories.map(repository => repository.fullName.toLowerCase()),
  );
  const query = encodeURIComponent(`is:pr is:open user:${login}`);
  const search = await fetchGitHubJson(
    `https://api.github.com/search/issues?q=${query}&per_page=100`,
    token,
  );
  return {
    login,
    repositories,
    pullRequests: parsePublicPullRequests(search, publicRepositoryNames),
  };
}
