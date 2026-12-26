# Cloud Dev Companion for Android

An independent React Native beta for viewing existing GitHub Codespaces and opening VS Code Web inside the app. It is not a Copilot port, does not include coding agents, and is not affiliated with GitHub.

## Download beta

[Download the latest published Cloud Dev Companion 0.2.2-beta APK](https://github.com/xoarty1002-eng/app/releases/download/cloud-dev-companion-v0.2.2-beta/Cloud-Dev-Companion-0.2.2-beta.apk)

Version 0.2.2-beta is currently the latest published APK. Version 0.3.0 is in development and does not have a published APK yet.

## Features

- Connect with a dedicated GitHub personal access token (classic) with the `codespace` scope.
- List up to 100 Codespaces and open the browser-based VS Code editor inside the app.
- Copy selected chat text from the embedded WebView and use an app-only code-key panel for symbols or custom text.
- Capture a screenshot of the open Codespace editor and share it with a user-selected Android app.
- Sign in to GitHub in the embedded editor if prompted; WebView sign-in is separate from Chrome.
- Share a Codespace name, repository, and GitHub URL with the native Android share sheet. Choose Instagram or any compatible installed app there; Instagram may not accept plain-text links in every share flow.
- Open Instagram directly when installed, with a web fallback, and share a captured companion-screen image through Android's image share sheet.
- Open official Instagram, WhatsApp, Facebook, X, LinkedIn, Codespaces documentation, and GitHub Support links in the installed app or browser.
- Store the token through Android Keystore-backed secure storage. Requests go directly to `api.github.com`; there is no companion server, analytics, or token collection.

Social links and the Android share sheet do not access social accounts or require social/storage/contact permissions. The app requests only Internet access; it does not request biometric authentication. Android's system share sheet lets the user choose a compatible installed app and review the content before posting. Screenshots may contain private code; inspect them before sharing. The app never adds or shares the saved GitHub token.

The editor's **Copy selection** action copies selected text from trusted GitHub/Codespaces pages to Android's system clipboard. The app-only **Code keys** panel copies common symbols or custom text so the user can paste them with the current Android keyboard, including Microsoft SwiftKey. It is not a replacement keyboard or an Android input method and requests no keyboard permissions. Clipboard contents are managed by Android and may be visible to the user or other apps; avoid copying secrets. Text selection depends on the page's DOM: Copilot Chat text is selectable, but editor-rendered code may require VS Code's own copy command or Android's long-press selection.

Compatibility: the app supports Android API 24 and newer, and uses the device's installed Android System WebView/Chrome provider for the embedded editor. Keep that provider updated. The app-only code panel uses Android's clipboard API and is independent of the installed keyboard. A physical-device check is still needed for long-press selection, clipboard behavior, and editor layouts across different WebView provider versions.

Screenshot sharing captures only the companion screen; it does not capture another app or publish anything automatically. Android's share sheet hands the image to a compatible app selected by the user.

This beta does not create, stop, or edit Codespaces, run coding agents, or provide a native IDE. The editor is GitHub's browser-based VS Code experience hosted in an Android WebView. Copilot Chat can be used there if it is available to the signed-in GitHub account, but the companion has no supported API to read chat history or extract chat-generated links; users must copy/share those links themselves.

## App structure

The app follows a lightweight model-view-controller separation: `src/GitHubApi.ts` owns Codespaces data and URL validation; `src/useWorkspaceController.ts` owns connection and workspace actions; `src/SocialController.ts` owns native link and share-sheet actions; and `App.tsx` plus `src/CodespaceEditor.tsx` render the screens.

## Build and test

Requirements: Node.js 20+, JDK 17, Android SDK Platform 36, Build Tools 36.0.0, and NDK 27.1.12297006.

```sh
npm ci
npm test
npm run lint
npm run typecheck
cd android
./gradlew :app:connectedReleaseAndroidTest
./gradlew :app:assembleRelease
```

The standalone APK is written to `android/app/build/outputs/apk/release/app-release.apk`. CI runs the instrumentation tests and verifies a clean install after uninstalling 0.2.2, because the old release's ephemeral debug signing key was not retained. The minimum Android version is API 24.

## Connect

Create a dedicated personal access token (classic) with the `codespace` scope. That scope can authorize broader Codespaces operations than this app performs; this beta only issues a read request to list Codespaces. The token is stored through Android Keystore-backed secure storage and sent only to `api.github.com`. Use **Disconnect** to remove it and revoke the dedicated token after testing.

## Beta and signing

Version `0.3.0` is signed with the CI runner's temporary Android debug key to avoid requiring signing passwords. Users must uninstall 0.2.2 before installing it; uninstalling removes the locally saved GitHub token, so reconnect after installation. The debug key changes on each CI run, so every later APK built this way also requires uninstalling the previous app first. Do not use this preview for sensitive production workflows. Huawei AppGallery submission is canceled and has not been attempted.
