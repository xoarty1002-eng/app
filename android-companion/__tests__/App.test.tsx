/**
 * @format
 */

import {
  createCodespaceShareMessage,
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
            repository: {full_name: 'octo/example'},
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
      getCodespaceUrl({...codespace, webUrl: 'https://example.com/codespaces/space'}),
    ).toThrow('unexpected Codespace link');
    expect(() =>
      getCodespaceUrl({...codespace, webUrl: 'https://github.com.evil.example/codespaces/space'}),
    ).toThrow('unexpected Codespace link');
    expect(() =>
      getCodespaceUrl({...codespace, webUrl: 'https://user@bright-space.github.dev/'}),
    ).toThrow('unexpected Codespace link');
    expect(() =>
      getCodespaceUrl({...codespace, webUrl: 'http://github.com/codespaces/space'}),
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
