Single HTML App Template
========================

1. Read README.md (English) or README.ja.md (Japanese).
2. Rewrite APP_SPEC.md for the new application.
3. In app.config.json, set name/nameJa, description/descriptionJa and the actual repository.owner and repository.name. Use a stable X.Y.Z version (1.0.0) and a slug like tap-counter (lowercase ASCII letters and digits, single hyphens between groups).
   Changing the slug skips the starter layout and behavior tests and the translation-key check. In the same PR, replace them with app-specific checks, remove their starter-only conditions and run them in PR and release CI. See "Starting a new app" in AGENTS.md.
   Replace assets\favicon.svg. The build reuses it for the browser favicon and app icon.
4. Inspect components/ and reuse generic patterns where they fit: Undo toast for reversible actions, confirmation dialog for irreversible/high-risk actions, compact popover menus, preset/custom numeric settings, async source guards, the mobile bottom bar for persistent smartphone navigation/actions, and webrtc-qr-pairing.html for fully serverless same-LAN browser pairing. For the WebRTC component, also copy the pinned assets from examples/dependencies.webrtc-qr.json. For long 3-5 group smartphone tools, prefer mobile page tabs over one long stacked page.
   See components/README.md for file picker/export, progress, action toolbar, media preview, range, segmented, empty, fullscreen and before/after snippets.
5. Ask the coding LLM to read AGENTS.md first. Replace the demo markup (APP:BEGIN to APP:END), logic (APP:SCRIPT:BEGIN to APP:SCRIPT:END) and Help text (APP:HELP:BEGIN to APP:HELP:END) in src\index.template.html. Keep the shared header, footer and About this app section.
   Match the data-i18n keys to entries in translations.ja and translations.en outside the markers. Startup and language changes overwrite the HTML text. Check Help in both languages.
6. If dependencies change, sync dependencies.lock.json with scripts\sync-dependency-lock.ps1 and review THIRD_PARTY_NOTICES.md. Put the actual notices after TEMPLATE:END or replace the entire marked block. Use scripts\update-dependency.ps1 for reviewed upgrades.
7. If the app exports files, make the output filename user-editable before export.
8. Run build-standalone.bat on Windows. It runs scripts\check-powershell-syntax.ps1 before the build; fix parser or encoding failures instead of bypassing them.
9. Review dist\build-size-report.json, then open dist\index.html and dist\index.self-extract.html directly with the network disabled. In both languages, check the desktop footer and open Help > About this app on a phone. The full license should be readable offline.

Do not edit either generated HTML in dist\ manually.

WebRTC readiness

For custom WebRTC DataChannel layouts, set readyChannelLabel to a reliable control channel and wait for onConnected rather than raw PeerConnection connected.

Before release, run CI and test target phones. Include non-empty docs/releases/vX.Y.Z.md for the new version. The template's OWNER placeholder disables automatic app releases. See docs/RELEASING.md.
