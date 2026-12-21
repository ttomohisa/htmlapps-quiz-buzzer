# Architecture

## Overview

The repository separates editable source from the release artifact:

```text
app.config.json              Product metadata
APP_SPEC.md                  Product behavior and acceptance contract
dependencies.json            Exact npm packages, assets, and update policy
dependencies.lock.json       Committed tarball SHA-256 lock
components/                   Reusable source snippets copied/adapted into apps
src/index.template.html      App shell, templates, Help and translations
src/quiz.js                  Game state and validation
src/app.js                   UI, audio and WebRTC integration
src/quiz.css                 App layout and touch controls
src/icons.svg                Inline control icons
build-standalone.ps1         Dependency lock verification, embed, and build
scripts/check-dependency-updates.ps1  Update discovery/reporting
scripts/update-dependency.ps1          Reviewed upgrade helper
scripts/verify-standalone.ps1 Static release checks
<repo-name-without-htmlapps->.html  Generated repository-root copy of the readable artifact
dist/index.html              Generated readable release artifact
dist/index.self-extract.html Generated gzip self-extracting artifact
dist/build-size-report.json    Generated size and embedded-asset storage report
```

`dist/index.html`, `dist/index.self-extract.html`, and the repository-root readable copy are generated and must not be edited manually. The root copy is named from `app.config.json` `repository.name`, with a leading `htmlapps-` removed, and must remain byte-for-byte identical to `dist/index.html`.


## Game state

The host keeps a single game in memory. Shared-device play calls the same engine directly. A ready question has no active turn. Opening creates a fresh identifier and records the host's monotonic clock. The first eligible press with that identifier synchronously locks the question before any sound, DOM work or message send. Each opening has its own identifier, including restarts of the same question.

| Current state | Host action | Next state |
| --- | --- | --- |
| ready | Open with an eligible player online | open |
| open | First eligible buzz | locked |
| locked | Correct, add one point | correct |
| locked | Incorrect, exclude this player | miss |
| correct or miss | Undo this ruling | locked |
| miss | Reopen for eligible players | open |
| open or locked | Restart the question | ready |
| open, locked, miss or correct | Skip or advance to standby, clear exclusions | ready |
| correct or miss with no eligible players | Start the next question with at least one player online | open |

`Quiz.startNext` checks that the question is complete before clearing exclusions, advancing and opening with a fresh turn. Peers see a single new snapshot. Scores survive both paths. The host's live clock uses tenths of a second for display. Locking records the difference in milliseconds directly from the host clock. Timer ticks never send messages.

Only a confirmed transition from open to locked for this device triggers the optional double vibration. The score list collapses on a new eligible turn, so repeat snapshots and language changes leave it alone. Entering the expanded game requests an optional screen wake lock. Hiding or leaving the expanded view releases it, including late grants. Returning to a visible expanded game requests a fresh lock.

Player names are inserted as text. Each transmitted snapshot contains only known fields. Names and game data are never written to persistent storage. Language and sound use optional local storage. A failed storage access leaves in-memory controls working.

## WebRTC and reusable components

The shell uses the template dialogs and toast. The builder embeds the [pairing component](WEBRTC_QR_PAIRING.md) once, and the app mounts one controller per pending or connected seat. The QR exchange uses pinned qrcode-generator and jsQR assets. A system camera can open the hosted URL with `#join`. Only the in-app scanner reads the cycling connection codes. No connection description is placed in a URL.

The controller waits for the connected transport and its designated ordered, reliable `quiz-buzzer-v1` channel. A host requests identification and a player sends `hello`. The first accepted nickname assigns the channel a seat. Additional greetings only synchronize state. After the first validated state, the player sees the live buzzer. Removing the pairing panel leaves its channel available to the game. Existing connections survive pairing or canceling a new player.

A `buzz` contains the current turn. The host derives the seat from the channel and sends individual snapshots with the recipient's seat number. A `sync` request resends state. Temporary disconnection marks a seat offline. A recovered connection synchronizes again. A new pairing for an offline seat keeps its name and score. On teardown the app attempts a `bye`, destroys controllers and stops cameras and timers.

## Build pipeline

1. Read `app.config.json`, `dependencies.json`, and `dependencies.lock.json`.
2. Require one matching lock entry for every configured dependency.
3. Resolve each exact npm version through the npm registry when it is not already cached.
4. Verify the tarball SHA-256 against the committed lock before embedding anything.
5. Cache and extract each tarball.
6. Validate the package's own version.
7. Read only the explicitly listed asset files.
8. Calculate SHA-256 hashes for every original embedded asset.
9. Optionally gzip each declared asset (`gzip` / `auto`), then Base64-encode the stored bytes exactly once.
10. Embed the asset bundle JSON directly, avoiding a second Base64 wrapper around the whole bundle.
11. Embed the application sources, icon and data at the declared placeholders. Check replacement counts.
12. Write and verify `dist/index.html`, then copy it byte-for-byte to the repository root using `repository.name` with a leading `htmlapps-` removed.
13. Gzip that HTML, embed it into a small ASCII-only native `DecompressionStream` loader, inherit the readable HTML favicon, and write `dist/index.self-extract.html`.
14. Verify that the loader stays ASCII-only and embedded-only, the favicon matches the readable HTML, and the gzip payload restores byte-for-byte.
15. Write manifests, `build-size-report.json`, and `dist/.nojekyll`; emit warning-only size-budget messages when configured thresholds are exceeded.
16. Reject the declared unresolved build placeholders and common external runtime resource references.

## Dependency maintenance lifecycle

The runtime build stays deterministic while release discovery remains separate from source changes:

1. `scripts/check-dependency-updates.ps1` reads update policies and queries npm for newer versions.
2. `.github/workflows/dependency-updates.yml` runs weekly and creates/refreshes one open maintenance Issue when updates exist.
3. No dependency source file is changed by the scheduled workflow.
4. A human reviews release notes and chooses whether to run `scripts/update-dependency.ps1`.
5. The update helper refreshes the selected lock entry, verifies declared asset paths, runs the standalone build, and rolls config/lock files back if the process fails.

The update checker is a repository-maintenance network operation. It does not run inside the distributed browser app and does not weaken the app's runtime `connect-src 'none'` boundary.

## Build placeholders

Each of these placeholders occurs once in the source template.

- `__WEBRTC_PAIRING__`
- `__QUIZ_ICONS__`
- `__QUIZ_STYLES__`
- `__QUIZ_ENGINE__`
- `__QUIZ_APP__`
- `__APP_CONFIG_JSON__`
- `__BUILD_MANIFEST_JSON__`
- `__EMBEDDED_ASSET_BUNDLE_JSON__`

The build manifest supplies the UTC timestamp, repository link and `LICENSE` text. For bundled dependencies it also carries package details from `dependencies.json` and redistribution notices from `THIRD_PARTY_NOTICES.md`, excluding the starter block marked `TEMPLATE:BEGIN` / `TEMPLATE:END`. Both HTML variants can display this information without fetching files at runtime.

`__APP_ICON_DATA_URI__` intentionally appears exactly twice: once for the browser favicon and once for the upper-left application brand icon. The builder reads `assets/favicon.svg` once and substitutes the same Base64 data URI into both locations; the standalone verifier rejects mismatched icon payloads.

Do not rename or duplicate these placeholders without changing the builder and verifier. Other runtime identifiers that happen to use a `__NAME__` convention are allowed and must not be rejected as build placeholders.

## Embedded asset API

The generated page exposes `window.StandaloneAssets`:

```js
StandaloneAssets.list();
StandaloneAssets.has('library-id', 'asset-key');
StandaloneAssets.bytes('library-id', 'asset-key'); // uncompressed only
await StandaloneAssets.bytesAsync('library-id', 'asset-key'); // compressed or uncompressed
StandaloneAssets.text('library-id', 'asset-key'); // uncompressed only
await StandaloneAssets.textAsync('library-id', 'asset-key');
StandaloneAssets.blobUrl('library-id', 'asset-key'); // uncompressed only
await StandaloneAssets.blobUrlAsync('library-id', 'asset-key');
await StandaloneAssets.loadClassicScript('library-id', 'main', 'ExpectedGlobal');
const module = await StandaloneAssets.importModule('library-id', 'main');
```

Blob URLs are revoked after script/module loading and on page exit. Gzip assets are expanded with native `DecompressionStream` and cached in memory after first use.

### Important limitation

`importModule` does not rewrite relative imports inside a module. Choose a self-contained browser bundle, list every required file and implement a package-specific loader, or bundle the library before embedding.

## Runtime security boundary

The default Content Security Policy blocks ordinary fetch/XHR/WebSocket-style runtime connections with `connect-src 'none'`. It also blocks frames, objects, forms, and external base URLs. Inline CSS and JavaScript are allowed because the release is intentionally one HTML document. Embedded scripts and workers may be loaded through `blob:` URLs. An application that intentionally uses peer-to-peer WebRTC DataChannels may still keep this CSP and the fully serverless `iceServers: []` design; its privacy copy must distinguish “no server/cloud transfer” from “no data leaves this device.”

Static scanning is a guardrail, not a proof. Browser developer tools should still be used to verify that the generated app makes no unexpected request.

## Verification

See [Contributing](../CONTRIBUTING.md) for the unit, browser and QR checks. Release files are built independently and include UTC timestamps. Compare downloaded files against the checksum file from their own release. Real phone tests are listed in [the device checklist](../VERIFY_OFFLINE.md).
