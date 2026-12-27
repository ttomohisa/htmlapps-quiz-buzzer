# Quiz Buzzer / 早押しボタン

A quiz host and up to eight players use their browsers as a buzzer system. The host runs the game, sees the first response and awards points. Two to four people can also share a single screen.

## Start and connect

- Use the Browser Kitty shell, one icon, a Japanese/English switch, Help and the desktop footer. Keep all buttons and labels usable at 320px. Keep the live button and the host controls close to the result.
- From the role chooser, the host generates a fresh connection QR for **one** player. A player enters a nickname, scans it in this app, waits for the host to open the reply scanner and then shows a reply QR. Provide manual codes in both directions. Let the host add each additional player separately without dropping existing connections.
- Reuse the template pairing component. Use one ordered, reliable WebRTC DataChannel per player, with no signaling service, STUN or TURN. Wait for complete ICE gathering with host candidates. Bind each reply to its own invitation. Require both connected transport and an open designated channel, then exchange identity and state before showing a live player.
- Closing pairing stops cameras, QR timers and pending attempts. A temporary disconnect suspends input. On recovery the host resends current state. Allow a host to pair a new device into a disconnected seat, retaining the nickname and score.
- Single-device mode needs no pairing. Set 2, 3 or 4 players and optional nicknames. Each player gets a circular button and a distinct letter key. Give all players equal diameters in each layout and keep the buttons circular in every game state.

## Rounds

- The host starts with question 1 in standby. The host opens the buzzers only when at least one eligible player is online. Players cannot buzz in advance. A new opening has a new turn identifier.
- Accept only the first eligible buzz on the host for the current opening, in callback order. Stop accepting immediately, announce the name and show elapsed time measured by the host from opening to receipt. This is **not** a measurement of finger speed. Network and device latency can affect the outcome.
- A correct answer adds one point and closes the question. A miss scores zero and excludes the player from this question. The host can reopen for the remaining players, undo a ruling before continuing, restart the current question without awarding a point or move on. The next question clears exclusions and keeps scores.
- A participant sends only their nickname and presses, never a trusted identity, score or timestamp. Reject malformed, stale, repeated and ineligible presses. Apply host state snapshots to every player. Show distinct locked, excluded, offline and winning states in words. Touch, mouse and keyboard work without repeat. Play optional local sound effects on the host.
- Keep the buzzer in reach. Use a raised red face when active and a clear disabled state otherwise. After host confirmation, give only the selected player the green turn prompt and elapsed time. Use a distinct ruling screen for correct and incorrect answers. A new eligible opening closes the score list. Keep shared pad positions fixed across a ruling and reopening.
- In a three-player phone game, put players 1 and 2 at the top left and right and center player 3 below them. Keep all three visible and equally large in portrait and landscape. A 412 × 732 CSS pixel viewport should fit circles at least 160 pixels across. Use a single row for desktop play and preserve the A, G, L key assignments. Keep two- and four-player layouts unchanged.
- Show the live host clock and the number still eligible. Keep the host's result visible when a buzz arrives. Use Space for the current opening action, O for correct and X for incorrect. Do not override modal dialogs or the normal Space action of other focused controls.
- On a correct answer or once no one can answer, offer a single explicit action to open the next question. Keep a separate standby path for reading questions and managing seats. Never advance on a ruling alone.
- Offer an expanded view for both hosts and players. Request a screen wake lock only while the game is expanded and visible. Keep the game functional if fullscreen or wake locks are unavailable.
- Show scores and connection status. Confirm leaving a game, removing a player or clearing all scores. Never lose scores on a language switch. Release connections and media on exit or page hide.

## Data boundary

Only the UI language and sound preference may be stored. Game data lives in memory and is lost when the host reloads or exits. Names, scores, availability, current question, outcome and elapsed time are shared with paired players over WebRTC. Camera frames are decoded locally. QR and manual codes can contain network details and should only be shown to trusted people. No analytics, remote assets, startup API, account, cloud sync, user file input or export. Keep the network-blocking CSP. A hosted visit downloads the initial HTML.

## Acceptance

- Build readable `dist/index.html` and identical `quiz-buzzer.html`, plus ASCII-loader `dist/index.self-extract.html` with matching favicon. Pin and lock the template's qrcode-generator and jsQR packages, and include their licenses offline.
- Test both file URLs, fresh/blocked storage, both languages, keyboard, small/short screens, score and adjudication transitions, input validation, audio toggle, Help scrolling and camera denial without unexpected requests or console errors.
- Test real DataChannels with multiple browser contexts, rapid competing presses, stale codes, reconnection and cancellation. Exercise QR decoding with images of the rendered frames. Record real-phone testing separately from browser automation.
- Keep build checks, reusable component tests, release tests and the application-specific browser checks active in CI. Provide screenshots from the real app, Japanese and English documentation and release notes.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.
