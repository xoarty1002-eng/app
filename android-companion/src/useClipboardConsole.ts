import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';

export function useClipboardConsole() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const paste = useCallback(async () => {
    setBusy(true);
    try {
      const value = await Clipboard.getString();
      setText(value);
      setStatus(value ? 'Pasted from clipboard.' : 'Clipboard is empty.');
    } catch {
      setStatus('Could not read the clipboard.');
      Alert.alert(
        'Paste unavailable',
        'Android could not read the clipboard. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }, []);

  const copy = useCallback(async () => {
    if (!text) {
      setStatus('Enter or paste text before copying.');
      return;
    }
    setBusy(true);
    try {
      await Clipboard.setString(text);
      setStatus(
        'Copied to clipboard. Paste it into the Codespace terminal in Chrome.',
      );
    } catch {
      setStatus('Could not write to the clipboard.');
      Alert.alert(
        'Copy unavailable',
        'Android could not write to the clipboard. Try again.',
      );
    } finally {
      setBusy(false);
    }
  }, [text]);

  const appendSnippet = useCallback((snippet: string) => {
    setText(current => (current ? `${current}\n${snippet}` : snippet));
    setStatus(
      'Snippet added. Copy it, then paste it into a PowerShell-enabled Codespace.',
    );
  }, []);

  const clear = useCallback(() => {
    setText('');
    setStatus('Command text cleared.');
  }, []);

  return {
    appendSnippet,
    busy,
    clear,
    copy,
    paste,
    setText,
    status,
    text,
  };
}
