import {Linking, Share, type ScrollView, type View} from 'react-native';
import NativeShare from 'react-native-share';
import {captureRef} from 'react-native-view-shot';

export const SOCIAL_LINKS: Array<{label: string; url: string; appUrl?: string}> = [
  {label: 'Instagram', url: 'https://www.instagram.com/', appUrl: 'instagram://app'},
  {label: 'WhatsApp', url: 'https://www.whatsapp.com/'},
  {label: 'Facebook', url: 'https://www.facebook.com/'},
  {label: 'X', url: 'https://x.com/'},
  {label: 'LinkedIn', url: 'https://www.linkedin.com/'},
];

export async function openSocialLink(url: string, appUrl?: string): Promise<void> {
  if (appUrl) {
    try {
      if (await Linking.canOpenURL(appUrl)) {
        await Linking.openURL(appUrl);
        return;
      }
    } catch {
      // Fall through to the website when the native app cannot be opened.
    }
  }
  await Linking.openURL(url);
}

export async function shareText(title: string, message: string): Promise<void> {
  await Share.share({title, message});
}

export async function shareScreenshot(
  target: ScrollView | View,
  title: string,
  message?: string,
): Promise<void> {
  const imageUri = await captureRef(target, {
    format: 'jpg',
    quality: 0.9,
    result: 'tmpfile',
    snapshotContentContainer: true,
  });
  await NativeShare.open({
    title,
    url: imageUri,
    type: 'image/jpeg',
    message,
    failOnCancel: false,
    useInternalStorage: true,
  });
}
