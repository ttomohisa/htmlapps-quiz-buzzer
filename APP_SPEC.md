# APP_SPEC.md

This file is the product contract for the application created from this template. Replace the starter specification below before asking an LLM to build a new product.

## 1. Product identity

- **Working name:** Single HTML App Starter
- **One-sentence purpose:** Count characters, words and lines, then copy the text or save it as a file.
- **Primary users:** Developers and LLM coding agents starting a new browser utility.
- **Release artifacts:** `dist/index.html`, `dist/index.self-extract.html`, and a repository-root copy of the readable build named from `repository.name` with a leading `htmlapps-` removed

## 2. Problem and outcome

The starter must make the repository's constraints visible and testable without pretending to be a finished end-user product. A user can enter text, see basic counts, copy it, save it, and persist it locally.

A successful replacement app should state here:

- What concrete problem it solves.
- Who experiences the problem.
- What result the user gets in one session.
- Why a local single-HTML implementation is useful.

## 3. Core user flow

1. Open the page locally or through GitHub Pages.
2. Enter or paste text.
3. See character, word, and line counts update immediately.
4. Edit the suggested output filename, then copy or download the text.
5. Use Clear or Use sample and undo the reversible change from the toast when needed.
6. Reload to recover the last saved text and language when local storage is available. The filename resets to the app slug.

## 4. Functional requirements

- Provide a responsive text area.
- Calculate Unicode-aware character count.
- Calculate approximate word and line counts.
- Copy text with a compatibility fallback.
- Download UTF-8 plain text with a user-editable output filename and a predictable `.txt` extension.
- Save the current text and language choice in local storage when available. Do not store the output filename.
- Use the reusable `AppToast.show()` Undo pattern for reversible Clear / Use sample operations. Reserve `AppConfirm.ask()` for irreversible or high-risk actions.
- Switch Japanese and English without reloading.
- Use a light-only interface; do not add a dark-mode or theme switcher.
- End Help with a collapsed “アプリ情報” / “About this app” section outside the app-specific help markers. Include the version, MIT License, UTC build time and expandable full license text. Show library details and notices only for bundled dependencies.

## 5. Data and privacy

- Input text and the language choice stay in the browser. When local storage is unavailable, edits remain in memory only.
- The app makes no runtime network requests. Only following the desktop GitHub link opens an external site.
- There is no server-side storage, login, analytics, telemetry, or tracking.
- Download occurs only after a user action.

## 6. Non-goals

- Collaborative editing.
- Cloud synchronization.
- Rich text formatting.
- Server-side conversion.
- Account management.

## 7. UX and accessibility

- Mobile-first responsive layout from 320px upward.
- All controls have visible labels or accessible names.
- Keyboard focus is visible.
- Motion respects `prefers-reduced-motion`.
- Reversible changes provide a visible Undo action in the reusable toast.
- Irreversible or high-risk destructive actions use the reusable confirmation component, centered on desktop and presented as a safe-area-aware bottom sheet on smartphones.
- Status messages use an `aria-live` region.
- If the finished app needs persistent smartphone access to 3-5 sections or workflow actions, reuse `components/mobile-bottom-bar.html` rather than inventing another fixed bottom bar. For long multi-section tools, prefer its mobile page-tab mode (`data-mobile-page-target`) so tapping a bottom tab shows only that group on smartphones while desktop still shows all sections. Keep unavailable actions disabled until their prerequisites exist.

## 8. Performance expectations

- Initial UI should become interactive without network access.
- Input updates should remain smooth for at least 100,000 characters on a typical desktop browser.
- Avoid rebuilding large DOM sections on every keystroke.

## 9. Browser target

Target current stable desktop and mobile Chromium, Firefox and Safari. Direct `file://` opening is required. Automated checks use Chromium, Firefox and WebKit; device-specific API availability and real-device behavior still need testing.

## 10. Acceptance criteria

- `build-standalone.ps1` produces the readable HTML, a gzip self-extracting variant, and an exact repository-root copy named from `repository.name` with a leading `htmlapps-` removed (for example `htmlapps-tap-counter` → `tap-counter.html`).
- Embedded asset bytes are Base64-encoded exactly once; the complete asset-bundle JSON is not wrapped in a second Base64 layer.
- Assets configured with `gzip` / `auto` can be read through the async embedded-asset API, and the build writes `build-size-report.json`.
- `scripts/verify-standalone.ps1` passes.
- The self-extract loader is ASCII-only, inherits the embedded favicon from the readable HTML, and restores the source HTML byte-for-byte.
- The generated HTML contains no unresolved build placeholder.
- The generated HTML contains no external script, stylesheet, frame, module import, or CSS asset URL.
- Runtime CSP includes `connect-src 'none'`.
- The full core user flow works after opening either generated HTML directly.
- No user data is sent to GitHub or any other service. The repository link contains no input text or filename.
- Japanese and English copy fit at 320px, 390px and desktop widths, with the same title size at each width. At 820px and below the local-processing badge and footer are hidden. Privacy details and the full license remain available in Help.
- The header has the app name, EN / JA switch and Help button, without a version. Use the configured description beneath it, not a second title.
- The desktop footer shows `v{version} · MIT License` on the left and a GitHub link on the right. The original starter links to the template. A derived app uses its own configured repository or omits the link when it is not configured.
- Copy, download, use sample and clear have SVG icons and localized visible labels; mobile action rows use two equal-width columns with 44px minimum tap targets.
- Switching languages preserves the current text, including deliberately empty text, and the edited filename.
- On reload, use the saved language if valid, otherwise the default. Restore saved text even if it is empty. Use the sample only if no saved text is available. Reset the output filename to the app slug.
- Clear and Use sample offer Undo when they change the text. Repeating either action without changing the text must preserve the previous Undo. Copy and download feedback must not discard an active Undo or change what it restores.
- Ignore delayed copy results after a newer edit or output action. They must not replace a newer message, interrupt Undo, move focus or change the selection.
- The output filename can be edited before download; invalid filename characters are sanitized and an empty name falls back to the app slug.

## 11. Open decisions for a new app

Replace these with explicit decisions before implementation:

- Maximum accepted input size.
- Supported input file types.
- Export file formats, default filename, editable filename behavior, sanitization, and extension rules.
- Persistence strategy and reset behavior.
- Undo/redo scope.
- Error and recovery behavior, including stale async-result invalidation when inputs can change during processing.
- Explicit async phases (`empty`, `ready`, `loading-runtime` if needed, `processing`, `result`, `error`) for heavy processing apps.
- Mobile relationship between previews and their directly related controls.
- Smartphone navigation model: bottom-tab page switching, section-scrolling bottom bar, workflow-action bar, or no fixed bottom bar.
- Media coordinate/orientation strategy when drawing overlays.
- Required third-party libraries.
- Whether the app intentionally needs peer-to-peer WebRTC. If so, decide whether the fully serverless same-LAN QR pairing component is appropriate, what DataChannels are required, and how paired-device data is described to users.
- Whether bilingual UI is required.

## In-app help

The upper-right header includes a compact help button. It opens a bilingual “使い方と注意事項” dialog containing:

- the real user workflow,
- privacy and local-processing behavior,
- limitations and data-loss risks,
- any browser or device constraints relevant to the app,
- app information and license text, available offline.

Acceptance criteria: keep instructions in sync with the app and remove starter-only advice. While Help is open, the page behind it stays still. On short and narrow screens the last line of the expanded license and the close button remain reachable. Close with ×, `Esc` or a click outside the dialog.

## WebRTC readiness requirement

When an app uses peer-to-peer WebRTC DataChannels, define which reliable channel represents application readiness. Custom channel layouts must set `readyChannelLabel`; do not define application-ready from ICE/PeerConnection `connected` alone.

## Storage and export failure behavior

- Report successful local persistence only after a successful write/read. When storage fails, keep the text in memory and offer file export.
- Invalidate Undo as soon as newer editing occurs; never overwrite newer input. Validate persisted language values. Clipboard fallback exceptions must be handled and focus/selection restored. Revoke download Blob URLs after a grace period and on pagehide.

- Header language/help controls use the compact Pass-the-Phone Vote appearance, transparent touch highlight and 44px touch targets. Keyboard focus remains visible. Character, word and line counts use unboxed inline number/unit pairs and wrap without horizontal overflow.

## Release-candidate verification

Test the actual downloaded content, localization, persistence errors, stale Undo, component lifecycle, and 320/390/740/1360px layouts. Direct pairing and native share require additional real-device verification; simulated callbacks are not proof of physical device behavior.
