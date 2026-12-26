import { isSecureBrowserNavigation } from '../src/BrowserNavigation';

describe('isSecureBrowserNavigation', () => {
  it('allows HTTPS pages, including GitHub Codespaces hosts', () => {
    expect(
      isSecureBrowserNavigation(
        'https://laughing-disco-qv77qwppgj9qc6w7x.github.dev/',
      ),
    ).toBe(true);
    expect(
      isSecureBrowserNavigation('https://github.com/codespaces/example'),
    ).toBe(true);
    expect(isSecureBrowserNavigation('about:blank')).toBe(true);
  });

  it('rejects insecure, credential-bearing, and non-web URLs', () => {
    expect(isSecureBrowserNavigation('http://github.com')).toBe(false);
    expect(isSecureBrowserNavigation('https://user:pass@example.com')).toBe(
      false,
    );
    expect(
      isSecureBrowserNavigation(['java', 'script:alert(1)'].join('')),
    ).toBe(false);
    expect(isSecureBrowserNavigation('file:///etc/passwd')).toBe(false);
  });
});
