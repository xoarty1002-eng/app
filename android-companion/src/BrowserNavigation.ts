export function isSecureBrowserNavigation(url: string): boolean {
  if (url === 'about:blank') {
    return true;
  }
  return /^https:\/\/(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z\d](?:[a-z\d-]*[a-z\d])?(?::\d+)?(?:[/?#][^\s]*)?$/i.test(
    url,
  );
}
