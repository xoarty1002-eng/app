/**
 * @format
 */

import {
  createCodespaceForRepository,
  createPublicRepository,
  createCodespaceShareMessage,
  fetchPublicGitHubOverview,
  getCodespaceUrl,
  parseCodespaces,
} from '../src/GitHubApi';

describe('parseCodespaces', () => {
  it('maps Codespace details for the mobile workspace cards', () => {
    const result = parseCodespaces(
      JSON.stringify({
        codespaces: [
          {
            name: 'bright-space',
            display_name: 'Mobile beta',
            state: 'Available',
            web_url: 'https://github.com/codespaces/bright-space',
            repository: { full_name: 'octo/example' },
          },
        ],
      }),
    );

    expect(result).toEqual([
      {
        name: 'bright-space',
        displayName: 'Mobile beta',
        repository: 'octo/example',
        state: 'Available',
        webUrl: 'https://github.com/codespaces/bright-space',
      },
    ]);
  });

  describe('fetchPublicGitHubOverview', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('returns only public owned repositories and pull requests in those repositories', async () => {
      jest.spyOn(globalThis, 'fetch').mockImplementation(async input => {
        const url = String(input);
        const body = url.endsWith('/user')
          ? { login: 'octo' }
          : url.includes('/users/')
          ? [
              {
                id: 1,
                full_name: 'octo/public-repo',
                html_url: 'https://github.com/octo/public-repo',
                updated_at: '2025-01-02T00:00:00Z',
                default_branch: 'main',
                private: false,
                description: 'Public project',
                language: 'TypeScript',
              },
              {
                id: 2,
                full_name: 'octo/private-repo',
                html_url: 'https://github.com/octo/private-repo',
                updated_at: '2025-01-01T00:00:00Z',
                private: true,
                description: null,
                language: null,
              },
            ]
          : {
              items: [
                {
                  id: 9,
                  number: 12,
                  title: 'Public change',
                  updated_at: '2025-01-03T00:00:00Z',
                  repository_url:
                    'https://api.github.com/repos/octo/public-repo',
                  html_url: 'https://github.com/octo/public-repo/pull/12',
                  pull_request: {},
                },
                {
                  id: 10,
                  number: 13,
                  title: 'Private change',
                  updated_at: '2025-01-04T00:00:00Z',
                  repository_url:
                    'https://api.github.com/repos/octo/private-repo',
                  html_url: 'https://github.com/octo/private-repo/pull/13',
                  pull_request: {},
                },
              ],
            };
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify(body),
        } as Response;
      });

      await expect(fetchPublicGitHubOverview('token')).resolves.toEqual({
        login: 'octo',
        repositories: [
          {
            id: 1,
            fullName: 'octo/public-repo',
            description: 'Public project',
            language: 'TypeScript',
            htmlUrl: 'https://github.com/octo/public-repo',
            updatedAt: '2025-01-02T00:00:00Z',
            defaultBranch: 'main',
          },
        ],
        pullRequests: [
          {
            id: 9,
            number: 12,
            title: 'Public change',
            repository: 'octo/public-repo',
            htmlUrl: 'https://github.com/octo/public-repo/pull/12',
            updatedAt: '2025-01-03T00:00:00Z',
          },
        ],
      });
    });

    it('creates only public repositories and creates a Codespace from its default branch', async () => {
      const fetchMock = jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          text: async () =>
            JSON.stringify({
              id: 21,
              full_name: 'octo/new-public-repo',
              html_url: 'https://github.com/octo/new-public-repo',
              updated_at: '2025-02-01T00:00:00Z',
              default_branch: 'trunk',
              private: false,
              description: 'Created from Android',
            }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 201,
          text: async () =>
            JSON.stringify({
              name: 'new-space',
              display_name: 'new-public-repo',
              state: 'Queued',
              web_url: 'https://github.com/codespaces/new-space',
              repository: { full_name: 'octo/new-public-repo' },
            }),
        } as Response);

      const repository = await createPublicRepository(
        'token',
        'new-public-repo',
        'Created from Android',
      );
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        'https://api.github.com/user/repos',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            name: 'new-public-repo',
            description: 'Created from Android',
            private: false,
            auto_init: true,
          }),
        }),
      );
      expect(repository.defaultBranch).toBe('trunk');

      await expect(
        createCodespaceForRepository('token', repository),
      ).resolves.toMatchObject({
        name: 'new-space',
        repository: 'octo/new-public-repo',
        state: 'Queued',
      });
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        'https://api.github.com/repos/octo/new-public-repo/codespaces',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ ref: 'trunk' }),
        }),
      );
    });
  });

  it('supports empty responses and rejects malformed response shapes', () => {
    expect(parseCodespaces('{"codespaces":[]}')).toEqual([]);
    expect(() => parseCodespaces('{"message":"Not found"}')).toThrow(
      'unexpected Codespaces response',
    );
    expect(() => parseCodespaces('{')).toThrow('unreadable response');
  });

  it('accepts the GitHub Codespaces page or its secure github.dev editor URL', () => {
    const codespace = {
      name: 'space with slash/',
      displayName: 'Space',
      repository: 'octo/example',
      state: 'Available',
      webUrl: '',
    };
    expect(getCodespaceUrl(codespace)).toBe(
      'https://github.com/codespaces/space%20with%20slash%2F',
    );
    expect(
      getCodespaceUrl({
        ...codespace,
        webUrl: 'https://bright-space-12345.github.dev/',
      }),
    ).toBe('https://bright-space-12345.github.dev/');
    expect(
      getCodespaceUrl({
        ...codespace,
        webUrl: 'https://bright-space-12345.app.github.dev/',
      }),
    ).toBe('https://bright-space-12345.app.github.dev/');
  });

  it('rejects non-HTTPS, deceptive hosts, credentials, and unrelated URLs', () => {
    const codespace = {
      name: 'bright-space',
      displayName: 'Space',
      repository: 'octo/example',
      state: 'Available',
      webUrl: '',
    };
    expect(() =>
      getCodespaceUrl({
        ...codespace,
        webUrl: 'https://example.com/codespaces/space',
      }),
    ).toThrow('unexpected Codespace link');
    expect(() =>
      getCodespaceUrl({
        ...codespace,
        webUrl: 'https://github.com.evil.example/codespaces/space',
      }),
    ).toThrow('unexpected Codespace link');
    expect(() =>
      getCodespaceUrl({
        ...codespace,
        webUrl: 'https://user@bright-space.github.dev/',
      }),
    ).toThrow('unexpected Codespace link');
    expect(() =>
      getCodespaceUrl({
        ...codespace,
        webUrl: 'http://github.com/codespaces/space',
      }),
    ).toThrow('unexpected Codespace link');
  });

  it('shares the workspace title, repository, and GitHub URL', () => {
    const codespace = {
      name: 'bright-space',
      displayName: 'Mobile beta',
      repository: 'octo/example',
      state: 'Available',
      webUrl: 'https://github.com/codespaces/bright-space',
    };

    expect(createCodespaceShareMessage(codespace)).toBe(
      'Mobile beta\nocto/example\nhttps://github.com/codespaces/bright-space',
    );
  });
});
