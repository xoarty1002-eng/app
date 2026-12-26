# Cloud Dev Companion for Android

An independent React Native beta for viewing and opening GitHub Codespaces on Android. It is not a Copilot port, does not include coding agents, and is not affiliated with GitHub.

## Download beta

[Download the latest published Cloud Dev Companion 0.3.0-beta APK](https://github.com/xoarty1002-eng/app/releases/download/cloud-dev-companion-v0.3.0-beta/Cloud-Dev-Companion-0.3.0-beta.apk)

Version 0.3.0-beta is currently the latest published APK. Version 0.4.0 is in development and does not have a published APK yet.

## Features

- Connect with a dedicated GitHub personal access token (classic) with `codespace` and `public_repo` scopes for Codespaces and public repository creation.
- Keep the saved credential in Android Keystore and automatically refresh GitHub data when the app returns from the background; temporary network errors do not erase the token.
- List up to 100 Codespaces and open the browser-based VS Code editor in the app or the browser selected in settings.
- Open the browser-based Codespaces editor inside the app by default, with native back/reload controls and an always-available Chrome handoff. The in-app browser uses a separate GitHub web session; sign in there if prompted.
- Download files from the in-app browser to Android Downloads. Android handles any installation prompt only after the user opens a downloaded APK; the app never silently installs packages.
- Browse the signed-in user's public repositories and open pull requests in those public repositories. Private repositories are filtered out.
- Create public repositories with an initial README, then request a Codespace from any of the listed public repositories. Creating a Codespace may incur GitHub billing charges and requires confirmation in the app.
- Choose system, light, or dark theme; adjust companion text size; and choose Chrome or the default browser for links.
- Use a responsive single-column phone layout and wider two-column cards on tablets.
- Use Chrome's own install or Add to Home screen menu when the GitHub-hosted page supports it.
- Use the native Codespaces command pad to paste from Android's clipboard, edit text, copy it back, or insert PowerShell snippets. The command pad does not execute commands or control Chrome; PowerShell snippets require PowerShell to be installed in the Codespace.
- Capture and share a screenshot of the companion screen with a user-selected Android app. It cannot capture Chrome or other apps.
- Share a Codespace name, repository, and GitHub URL with the native Android share sheet. Choose Instagram or any compatible installed app there; Instagram may not accept plain-text links in every share flow.
- Open Instagram directly when installed, with a web fallback, and share a captured companion-screen image through Android's image share sheet.
- Open official Instagram, WhatsApp, Facebook, X, LinkedIn, Codespaces documentation, and GitHub Support links in the installed app or browser.
- Send requests directly to `api.github.com`; there is no companion server, analytics, or token collection.

Social links and the Android share sheet do not access social accounts or require social/storage/contact permissions. The app requests Internet access and, only on Android 9 or older when downloading a file, external-storage permission. It does not request biometric authentication or package-install permission. Android's system share sheet lets the user choose a compatible installed app and review the content before posting. Screenshots may contain private code; inspect them before sharing. The app never adds or shares the saved GitHub token.

Chrome controls whether a site is installable as a PWA. If the site is not installable, Chrome may offer Add to Home screen as a browser shortcut instead. This companion cannot add an install button to GitHub's pages or promise installation of `github.dev`, which is operated by GitHub. A Trusted Web Activity also requires the website owner to verify the Android app through Digital Asset Links; this project does not own GitHub's domains. Chrome uses the device's installed keyboard, including Microsoft SwiftKey.

Compatibility: the companion supports Android 7.0 (API 24) and newer; CI targets Android 16 (API 36). The in-app browser loads secure HTTPS pages and hands downloads to Android Downloads. The Chrome fallback uses Chrome's Android URL scheme, then the user's default browser if Chrome is unavailable. Chrome/PWA installation support is controlled by Chrome and the website; use the Chrome handoff when the site offers installation.

Screenshot sharing captures only the companion screen; it does not capture another app or publish anything automatically. Android's share sheet hands the image to a compatible app selected by the user.

This beta can request creation of a Codespace from a public repository, but it does not stop or modify existing Codespaces, run coding agents, or provide a native IDE. The editor is GitHub's browser-based VS Code experience. GitHub web sign-in inside the in-app browser is separate from Chrome's cookies. Chrome remains available for full browser compatibility and for Chrome's own install or Add to Home screen menu; the companion cannot install a third-party website as a PWA or make `github.dev` installable. Copilot Chat can be used there if available to the signed-in GitHub account, but the companion does not read chat history or extract chat-generated links.

## App structure

The app follows a lightweight model-view-controller separation: `src/GitHubApi.ts` owns GitHub data and URL validation; `src/useWorkspaceController.ts` owns workspace and public-data loading plus user-triggered creation; `src/useClipboardConsole.ts` owns native clipboard actions; `src/AppSettings.ts` persists display preferences; `src/ChromeController.ts` handles browser handoff; `src/SocialController.ts` owns native link and share-sheet actions; and `App.tsx`, `src/CodespaceBrowser.tsx`, and `src/CodespaceChrome.tsx` render the screens.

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

The standalone APK is written to `android/app/build/outputs/apk/release/app-release.apk`. CI runs the instrumentation tests, builds the APK, and verifies a clean install on Android 16 (API 36). The old release's ephemeral debug signing key was not retained, so users installing a new CI APK over 0.2.2 must uninstall first; uninstalling clears the saved GitHub token. The minimum Android version is Android 7.0 (API 24).

## Connect

Create a dedicated personal access token (classic) with `codespace` and `public_repo` scopes. These permit Codespaces operations and creating public repositories; this app does not create private repositories, modify repository contents, or stop existing Codespaces. Creating a Codespace may incur GitHub billing charges. The companion reads Codespaces, account profile, public repositories, and open pull requests in those public repositories. It does not expose private repositories. The token is stored through Android Keystore-backed secure storage and sent only to `api.github.com`. Use **Disconnect** to remove it and revoke the dedicated token after testing.

## Beta and signing

Version `0.3.0` is signed with the CI runner's temporary Android debug key to avoid requiring signing passwords. Version 0.4.0 will use the same CI signing approach. Users must uninstall 0.3.0 before installing 0.4.0; uninstalling removes the locally saved GitHub token, so reconnect after installation. The debug key changes on each CI run, so every later APK built this way also requires uninstalling the previous app first. Do not use this preview for sensitive production workflows. Huawei AppGallery submission is canceled and has not been attempted.
