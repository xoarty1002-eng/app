# Cloud Dev Companion for Android

An independent, unofficial Android beta for viewing a GitHub account's existing Codespaces and opening one in a browser. This is not a port of GitHub Copilot and is not affiliated with or endorsed by GitHub.

## Download beta

[Download Cloud Dev Companion 0.1.0-beta APK](https://github.com/xoarty1002-eng/app/releases/download/cloud-dev-companion-v0.1.0-beta/Cloud-Dev-Companion-0.1.0-beta.apk)

## Beta scope

- Connect with a GitHub personal access token (classic) that has the `codespace` scope.
- List up to 100 Codespaces for the authenticated account.
- Open a Codespace in the device browser.
- Encrypt the saved token with Android Keystore-backed AES-GCM encryption.
- Make requests directly to GitHub; the app has no proxy, analytics, or token collection.

This beta does not create, stop, or edit Codespaces, run coding agents, or provide an IDE.

## Build

Open this directory in Android Studio or run:

```sh
./gradlew assembleDebug
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`. The app requires Android 8.0 (API 26) or later.

## Connect

Create a dedicated personal access token (classic) in GitHub settings with the `codespace` scope. That scope can authorize broader Codespaces operations than this app performs; this beta only issues a read request to list Codespaces. Enter the token in the app. It is stored encrypted on-device and sent only to `api.github.com`; use **Disconnect** to remove it. Revoke the dedicated token after testing.

## Beta and signing

Version `0.1.0-beta` is a development preview. CI produces a debug-signed APK for evaluation, not a stable release. Debug builds are debuggable, and future builds signed with a different key may require uninstalling the previous build before installing. Do not use this preview for sensitive production workflows.
