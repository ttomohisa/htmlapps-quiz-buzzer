# Security and privacy

## Reporting a problem

Use the private vulnerability reporting option on the repository’s Security tab if it is available. Otherwise contact the maintainer privately. Report the app version from Help, browser, operating system and minimal steps. Omit live pairing codes, QR images, IP addresses, participant names and session data.

## Boundaries

Quiz Buzzer is a static HTML application. The hosted page is delivered by GitHub Pages. Directly opening the downloaded file avoids that initial page request. The page has no analytics, remote dependencies or backend. The CSP blocks ordinary fetch, XHR, WebSocket and other application requests with `connect-src 'none'`. This does not disable browser WebRTC.

- A host and player intentionally exchange descriptions containing local connectivity details and temporary connection parameters. Use a private channel or show them in person. Only the separate app-opening QR is suitable for a public screen.
- The app uses a separate WebRTC connection with `iceServers: []` for each player. Camera frames stay on the device. No camera or microphone tracks are added to a connection.
- Once paired, players see nicknames, scores, connection status, current question number and results. The host’s browser is the authority. The first valid buzz for the active opening wins. Each channel controls one seat. A player cannot submit a score, trusted timestamp or a seat selection.
- Entered names are displayed as text. Game messages and signaling input have size limits. A reply must correspond to the current invitation. There is no independent identity verification. Hosts should confirm who is pairing before handing over a disconnected player’s seat.
- The game is for trusted participants. Browser scheduling, hardware and network latency affect the result. It is unsuitable for high-stakes competitions.
- Only language and sound preferences are written to browser storage. Scores and connection state live in memory. Manually copying a pairing code may leave a copy in your clipboard or messaging history.
- Reloading or closing the host page clears the game. Keep the page in the foreground. Disconnect on shared devices when finished.

## Distribution

Use [official releases](https://github.com/ttomohisa/htmlapps-quiz-buzzer/releases) and compare saved files with the release’s `SHA256SUMS`. A fresh build includes a different build time. Dependency archives are pinned and checked against [the lock](dependencies.lock.json) before extraction. Review dependency updates, their licenses and release scripts before publishing.
