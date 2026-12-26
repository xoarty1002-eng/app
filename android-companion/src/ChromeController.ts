import { Linking, Platform } from 'react-native';

export async function openChromeUrl(
  url: string,
  preferChrome: boolean,
): Promise<void> {
  if (!preferChrome || Platform.OS !== 'android') {
    await Linking.openURL(url);
    return;
  }

  const chromeUrl = `googlechrome://navigate?url=${encodeURIComponent(url)}`;
  try {
    await Linking.openURL(chromeUrl);
  } catch {
    await Linking.openURL(url);
  }
}
