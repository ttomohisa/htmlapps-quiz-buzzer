# Single HTML App Template

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-template/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-template/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-template/)

[日本語版 README](README.ja.md)

A GitHub repository template for building privacy-friendly browser apps that can be distributed as a **single self-contained HTML file**.

It generalizes the approach used by [PDF Organizer](https://github.com/ttomohisa/html-pdf-organizer): develop from readable source, pin external libraries, embed workers/WASM/fonts/support assets at build time, verify the generated file, and publish it through GitHub Pages.

## 🚀 Live demo

### [Open the starter app on GitHub Pages](https://ttomohisa.github.io/htmlapps-template/)

GitHub Pages delivers the initial HTML. The starter is designed so application processing can remain inside the browser, with runtime network connections blocked by the default Content Security Policy.

[![Single HTML App Template screenshot](assets/screenshot.png)](https://ttomohisa.github.io/htmlapps-template/)

## Features

- Build a complete browser app into `dist/index.html` and automatically copy the readable build to the repository root using the repository name without a leading `htmlapps-` (for example `htmlapps-tap-counter` → `tap-counter.html`)
- Also generate an optional gzip self-extracting `dist/index.self-extract.html`
- Build on Windows by double-clicking `build-standalone.bat`
- No Python or Node.js required for the standard build flow
- Pin exact npm package versions and embed only explicitly selected files
- Lock npm package tarballs by SHA-256 with committed `dependencies.lock.json`
- Check dependency releases weekly and maintain a GitHub Issue without automatic version changes or pull requests
- Embed large assets with `gzip` / `auto` compression when useful
- Record SHA-256 hashes for downloaded package tarballs and embedded files
- Block runtime network connections with `connect-src 'none'`
- Avoid runtime CDN, remote fonts, analytics, and telemetry by default
- Run a Windows PowerShell syntax / encoding preflight before builds so quoting errors and BOM-less non-ASCII scripts fail early
- Validate builds and deploy GitHub Pages with GitHub Actions
- Post the Cloudflare Workers preview URL on eligible PRs, then check that it returns HTTP 200
- Use `assets/favicon.svg` as the single icon source for both the browser favicon and upper-left application brand icon
- Start with Japanese / English UI, responsive layout, keyboard access, and a light-only interface
- Reuse confirmation dialogs, Undo toasts, popover menus, numeric setting fields, async-state guards, and smartphone bottom bars with page switching
- Keep product requirements in `APP_SPEC.md` and implementation rules for coding LLMs in `AGENTS.md`
- Require file-producing apps to let users edit the output filename before export
- Generate `build-size-report.json` so size regressions are visible without automatically sacrificing UX

## Quick start

### Create a repository from this template

1. Open this repository on GitHub.
2. Choose **Use this template** and create a new repository.
3. Rewrite `APP_SPEC.md` for the app you want to build.
4. In `app.config.json`, set `name` / `nameJa`, `description` / `descriptionJa` and the actual GitHub `repository.owner` and `repository.name` (not a URL). Set `version` to a stable `X.Y.Z` such as `1.0.0` and `slug` to a name like `tap-counter` (lowercase ASCII letters and digits, with single hyphens between groups).
5. **Changing the slug skips the starter’s browser and translation checks.** In the same PR, replace those checks with tests of your app’s layout, main workflow and Japanese/English keys. Remove the starter-only conditions and run the replacements in both PR and release CI. See [the setup checklist](AGENTS.md#starting-a-new-app).
6. Ask your coding LLM to read `AGENTS.md` first. In `src/index.template.html`, replace the workspace (`APP:BEGIN` to `APP:END`), logic (`APP:SCRIPT:BEGIN` to `APP:SCRIPT:END`) and Help (`APP:HELP:BEGIN` to `APP:HELP:END`). Reuse `components/` where appropriate.
7. Match the `data-i18n` keys in the markup to entries in `translations.ja` and `translations.en` **outside** those sections. The app replaces the HTML text on startup and every language switch.
8. Run `build-standalone.bat` on Windows. It checks PowerShell syntax and encoding before building.
9. Open both HTML files in `dist/` offline. Switch languages and check that Help describes the new app in both.

A reusable LLM request and workflow are available in [LLM Workflow](docs/LLM_WORKFLOW.md).

### Shared layout

- The header shows the app name, language switch and Help button. Use one short sentence below it in each language, without repeating the title.
- The desktop footer shows `v{version} · MIT License` and a GitHub link. The original starter links to this template. New apps link to their own repository once configured. Update the badges and demo links in both READMEs separately.
- At 820px and below, the footer and local-processing badge disappear. Open **Help → About this app** on any screen to read the version, license and UTC build time. The full text of `LICENSE` is available offline.

### Build locally

Double-click `build-standalone.bat` on Windows 10/11, or run:

```bat
build-standalone.bat
```

Generated output:

```text
dist/
├─ index.html
├─ index.self-extract.html
├─ dependency-manifest.json
├─ build-size-report.json
├─ self-extract-manifest.json
└─ .nojekyll
```

`dist/index.html`, `dist/index.self-extract.html`, and the repository-root readable copy are generated files. The root copy is named from `app.config.json` → `repository.name` with a leading `htmlapps-` removed and is byte-for-byte identical to `dist/index.html`. For example, `htmlapps-tap-counter` generates `tap-counter.html`. Edit `src/index.template.html` and rebuild instead of modifying generated HTML directly.

## Usage

A typical development cycle is:

1. Define product behavior and acceptance criteria in `APP_SPEC.md`.
2. Update app metadata in `app.config.json`.
3. Add exact third-party dependencies to `dependencies.json` only when necessary, then sync `dependencies.lock.json`.
4. Implement the app in `src/index.template.html`.
5. Reuse generic UI patterns from `components/` instead of rebuilding common interactions differently in every app.
6. Run `build-standalone.bat`.
7. Open `dist/index.html` directly and verify the main workflow, responsive behavior, keyboard access, and output filenames.
8. If the self-extracting build is enabled, also test `dist/index.self-extract.html`.
9. Check `dist/build-size-report.json` before publishing when large libraries or WASM assets are involved.

### Files to know

| File | Purpose |
| --- | --- |
| `AGENTS.md` | Implementation contract for coding LLMs |
| `APP_SPEC.md` | Product behavior and acceptance criteria |
| `app.config.json` | App name, slug, version, descriptions, build settings |
| `dependencies.json` | Exact npm packages, files to embed, and update-check policy |
| `dependencies.lock.json` | Committed tarball SHA-256 lock used by future builds |
| `src/index.template.html` | Editable application source |
| `components/` | Reusable UI / connection patterns; most are dependency-free |
| `build-standalone.bat` | Windows build entry point |
| `build-standalone.ps1` | Standalone HTML builder |
| `docs/LLM_WORKFLOW.md` | Recommended workflow for coding LLMs |

## Preview pull requests with Cloudflare Workers

The template includes an optional PR Preview workflow for checking the generated app on desktop and real smartphones before merge.

Configure these repository secrets under **Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN` — a token that can edit Workers Scripts
- `CLOUDFLARE_ACCOUNT_ID` — the Cloudflare account ID that owns the Preview Worker

Set both secrets in each new repository. They are not copied from this template.

1. **Build.** For same-repository PRs targeting `main`, `.github/workflows/preview.yml` checks and builds `dist/` on open, update or reopen. It uploads `pr-preview-site` without using Cloudflare credentials.
2. **Deploy.** After a successful build, `.github/workflows/preview-deploy.yml` on the default branch checks the run, open PR, current head SHA and artifact. With both secrets configured, it publishes to `bk-previews` using Wrangler `4.135.0` and posts or updates the PR’s stable URL. Without them it skips deployment with a notice.
3. **Verify.** A separate read-only job checks for HTTP 200. The report job attaches the result to the PR commit. The URL can appear before verification finishes.

`.github/scripts/preview-command.cjs` generates `preview-control/wrangler.json` in the runner’s temporary directory. The workflow does not read the example `wrangler.preview.jsonc`. See [PR preview security](docs/PR_PREVIEW_SECURITY.md). Preview cleanup is separate (`.github/workflows/preview-cleanup.yml`), as is production deployment to GitHub Pages.

## Versioned releases

For a derived app, set the actual repository owner/name in `app.config.json`. In a PR, bump `version` to a new stable `X.Y.Z` and add non-empty `docs/releases/vX.Y.Z.md`. After validation on `main`, the workflow tags the tested commit and publishes both HTML files and `SHA256SUMS`. With valid settings, a PR or push without the notes file skips packaging and publication. The template’s `OWNER` placeholder disables automatic app releases. See [Release workflow](docs/RELEASING.md).

## Publish with GitHub Pages

The repository includes a workflow that builds the generated HTML and deploys `dist` to GitHub Pages.

1. Create a repository from this template and push it to GitHub.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Push to `main`, or manually run the deployment workflow from the Actions tab.
4. After a successful deployment, the generated app is available from that repository's GitHub Pages URL.

`.github/workflows/deploy-pages.yml` builds on a Windows runner, verifies the generated output, and publishes `dist` when Pages is enabled. If Pages has not been configured yet, the workflow keeps the build result as an Actions artifact and skips only deployment.

## Development and build layout

```text
.
├─ AGENTS.md
├─ APP_SPEC.md
├─ app.config.json
├─ dependencies.json
├─ dependencies.lock.json
├─ components/
│  ├─ async-state.html
│  ├─ confirm-dialog.html
│  ├─ mobile-bottom-bar.html
│  ├─ popover-menu.html
│  ├─ setting-field.html
│  ├─ toast.html
│  ├─ file-picker.html
│  ├─ file-export.html
│  ├─ progress-panel.html
│  ├─ action-toolbar.html
│  ├─ media-preview.html
│  ├─ range-slider.html
│  ├─ segmented-control.html
│  ├─ empty-state.html
│  ├─ fullscreen.html
│  ├─ before-after.html
│  ├─ media-file-picker.html
│  └─ webrtc-qr-pairing.html
├─ src/
│  └─ index.template.html
├─ scripts/
│  ├─ build-self-extract.ps1
│  ├─ check-dependency-updates.ps1
│  ├─ check-powershell-syntax.ps1
│  ├─ check-repository.ps1
│  ├─ dependency-tools.ps1
│  ├─ sync-dependency-lock.ps1
│  ├─ update-dependency.ps1
│  ├─ verify-self-extract.ps1
│  └─ verify-standalone.ps1
├─ docs/
├─ examples/
├─ dist/
├─ build-standalone.bat
├─ build-standalone.ps1
└─ .github/workflows/
```

### Add or update dependencies

Add exact package versions and required files to `dependencies.json`, then create the matching committed lock entry:

```powershell
.\scripts\sync-dependency-lock.ps1 -Id dayjs
```

`dependencies.lock.json` stores the expected package tarball SHA-256. Normal builds refuse to continue if the downloaded/cached tarball differs from the lock. The starter has no dependencies, so its initial lock is empty.

Each dependency can also define an update-check policy (`patch`, `minor`, `major`, or `manual`). The weekly `.github/workflows/dependency-updates.yml` workflow checks npm and creates or refreshes a maintenance Issue when an allowed update exists. It never changes versions or opens a pull request automatically.

Check locally:

```powershell
.\scripts\check-dependency-updates.ps1
```

Apply the suggested update only after review:

```powershell
.\scripts\update-dependency.ps1 -Id dayjs
```

See `examples/dependencies.dayjs.json`, `examples/dependencies.webrtc-qr.json`, and [Embedded Dependency Lifecycle](docs/DEPENDENCIES.md) for policy, lock, Issue, and upgrade details.

To discard the package cache and download pinned packages again:

```bat
build-standalone.bat -ForceDownload
```

The build process can:

- Download pinned package tarballs from the official npm registry
- Verify every tarball against committed `dependencies.lock.json`
- Embed only explicitly declared files
- Store selected large assets with `gzip` / `auto` compression
- Record SHA-256 hashes for package tarballs and embedded files
- Reject unresolved build placeholders and prohibited external runtime references
- Generate `dist/dependency-manifest.json`
- Generate `dist/build-size-report.json`
- Warn when configured size budgets are exceeded without automatically failing solely because the app became large

The required PowerShell scripts avoid `Get-FileHash` and `::new()` so they remain compatible with more constrained Windows PowerShell environments.

### Self-extracting HTML

A normal build can create two variants:

- `dist/index.html`: readable output suited to debugging, SEO, and the default GitHub Pages entry point
- `dist/index.self-extract.html`: gzip-compressed output restored in the browser with `DecompressionStream`

The self-extracting version remains a single offline-capable HTML file, but requires JavaScript and a browser with `DecompressionStream`. Keep the normal HTML as the default Pages entry point and treat the self-extracting variant as an optional distribution artifact.

To skip the self-extracting file:

```powershell
.\build-standalone.ps1 -SkipSelfExtract
```

## Reusable UI components

`components/` contains reusable patterns intended to keep finished apps consistent without forcing every app into the same layout. Most are dependency-free; the WebRTC pairing component declares its required embedded assets separately.

- `confirm-dialog.html`: irreversible or high-risk actions such as overwrite or permanent deletion
- `toast.html`: lightweight feedback and Undo for reversible actions
- `popover-menu.html`: compact Filter / Manage / More menus with outside-click and `Esc` handling
- `setting-field.html`: preset + custom numeric input patterns
- `async-state.html`: guards against stale asynchronous results after the source changes
- `mobile-bottom-bar.html`: safe-area-aware smartphone bottom tabs with true page switching, section navigation, workflow actions, and real disabled states
- `webrtc-qr-pairing.html`: fully serverless WebRTC host/join UI with QR/camera signaling, ICE diagnostics, complete-gathering guards, cleanup, and retry handling; use `examples/dependencies.webrtc-qr.json`

- `file-picker.html`: File selection, drag/drop and optional mobile media fallback.
- `file-export.html`: Editable filename, Blob download and supported native sharing.
- `progress-panel.html`: Progress, cancellation and retry.
- `action-toolbar.html`: SVG-labeled native action buttons.
- `media-preview.html`: Local image/video preview and intrinsic dimensions.
- `range-slider.html`: Independent start/end range controls.
- `segmented-control.html`: Native radio mode selection.
- `empty-state.html`: Empty state with optional action.
- `fullscreen.html`: Native fullscreen or dialog fallback.
- `before-after.html`: Aligned local image comparison.
- `media-file-picker.html`: Compact legacy-compatible media picker fallback.

See [Reusable UI components](docs/COMPONENTS.md) for usage and UX rules. For the connection component, see [WebRTC QR Pairing](docs/WEBRTC_QR_PAIRING.md).

## Privacy and runtime network protection

The starter Content Security Policy blocks ordinary runtime network connections with `connect-src 'none'`. The intended architecture is to embed required application assets into the generated HTML so user processing can stay inside the browser. Optional WebRTC DataChannel apps can still use the fully serverless QR-pairing component without adding a CDN/API endpoint; document clearly that paired-device data is sent directly to the other browser.

A GitHub Pages deployment still needs the initial HTML request. For a fully disconnected session, open the generated `dist/index.html` or `dist/index.self-extract.html` locally.

Static checks are guardrails rather than proof of privacy or security. Before publishing an app, also inspect its browser network activity and review any third-party code you add.

## Limitations

- This is a development template, not a framework; app-specific functionality still belongs in `APP_SPEC.md` and `src/index.template.html`.
- Browser capabilities differ, so features such as sensors, WebCodecs, WASM threads, file-system APIs, or `DecompressionStream` may need compatibility handling in individual apps.
- A single HTML file can become large when embedding WASM, models, fonts, or media assets. Use the size report and compression options rather than removing useful UX blindly.
- `connect-src 'none'` is appropriate for fully local apps but must be reviewed if a future app intentionally requires network APIs.
- Static verification cannot prove that all third-party code is secure or privacy-preserving.
- The self-extracting variant requires JavaScript and `DecompressionStream`; use the normal generated HTML when broader compatibility matters.

## Dependencies

The starter application has no third-party runtime dependencies by default.

Pin dependencies in `dependencies.json` and sync `dependencies.lock.json`. For bundled libraries, Help lists the packages and includes the notices from `THIRD_PARTY_NOTICES.md`. Replace the entire starter block, including both markers, or add the required notices after `TEMPLATE:END`. Text inside the block is not included in the app. Scheduled checks only open or update Issues; dependency changes remain a human decision.

## Contributing

Bug reports, improvements to the build system, and reusable UI proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE). Applications created from this template should update authorship and third-party notices as appropriate.

## WebRTC template note

The reusable QR pairing component considers the application connected only after the designated DataChannel is `open`. Custom DataChannel layouts use `readyChannelLabel` for a reliable control channel.

## Refresh template screenshots and source ZIP

For this template repository only: build normally, install the pinned Playwright development tooling, run `node scripts/capture-template-screenshots.cjs`, then run `python scripts/package-template-source.py`. The source ZIP contains tracked files including hidden configuration and current screenshots, excluding itself and the temporary asset-refresh workflow. Generated standalone builds are distributed separately. These optional developer tasks do not change the PowerShell-only standard build.

## Browser regression tests

GitHub Actions checks Chromium, Firefox and WebKit. Starter checks cover Japanese and English at 320/390/740/1360px, saved content, Undo, denied permissions, 100,000 characters, and both standalone variants. Replace starter-only tests with actual application workflows and run them in release validation. Retain reusable component checks. Playwright WebKit does not replace real iPhone Safari; check camera, sharing, file selection and WebRTC on target devices.

For a versioned template release (rather than a derived application), see the [template maintenance release procedure](docs/RELEASING.md#template-maintenance-release--テンプレート本体のリリース). Verify the existing source ZIP without rewriting it using `python scripts/package-template-source.py --check`.
