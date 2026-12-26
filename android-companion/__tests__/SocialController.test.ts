import {Linking, Share, type View} from 'react-native';
import NativeShare from 'react-native-share';
import {captureRef} from 'react-native-view-shot';
import {openSocialLink, shareScreenshot, shareText} from '../src/SocialController';

jest.mock('react-native', () => ({
  Linking: {
    canOpenURL: jest.fn(),
    openURL: jest.fn(),
  },
  Share: {share: jest.fn()},
}));

jest.mock('react-native-share', () => ({__esModule: true, default: {open: jest.fn()}}));
jest.mock('react-native-view-shot', () => ({captureRef: jest.fn()}));

describe('SocialController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('falls back to the public site when a social app cannot be opened', async () => {
    jest.mocked(Linking.canOpenURL).mockResolvedValue(false);
    jest.mocked(Linking.openURL).mockResolvedValue(undefined);

    await openSocialLink('https://instagram.com/', 'instagram://app');

    expect(Linking.openURL).toHaveBeenCalledWith('https://instagram.com/');
  });

  it('shares the captured editor image through Android share targets', async () => {
    const editorView = {} as View;
    jest.mocked(captureRef).mockResolvedValue('file:///tmp/editor.jpg');
    jest.mocked(NativeShare.open).mockResolvedValue({success: true, message: 'shared'});

    await shareScreenshot(editorView, 'Codespace screenshot', 'VS Code Web · Mobile beta');

    expect(captureRef).toHaveBeenCalledWith(editorView, expect.objectContaining({format: 'jpg'}));
    expect(NativeShare.open).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Codespace screenshot',
        url: 'file:///tmp/editor.jpg',
        message: 'VS Code Web · Mobile beta',
      }),
    );
  });

  it('sends only the supplied text to Android sharing', async () => {
    jest.mocked(Share.share).mockResolvedValue({action: 'sharedAction'});

    await shareText('Codespace', 'Mobile beta\nhttps://github.com/codespaces/mobile-beta');

    expect(Share.share).toHaveBeenCalledWith({
      title: 'Codespace',
      message: 'Mobile beta\nhttps://github.com/codespaces/mobile-beta',
    });
  });
});
