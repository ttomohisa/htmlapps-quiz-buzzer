# Changelog

## 1.1.2

- Enlarge three-player buzzers on phones. Players 1 and 2 share the top row and player 3 sits below them. In landscape the quiz controls move alongside the triangle.
- Add an English screenshot, a Windows launcher for the included HTML and checks for the offline licenses, version copying, phone layout and PR previews.
- Place the version and app license in the desktop footer. Make version details, source and the license available offline in Help on phones and desktops.
- Add a version-only copy action with a manual fallback when clipboard access is denied.
- Include the original Apache 2.0 license for the bundled jsQR decoder.

[Release notes](docs/releases/v1.1.2.md)

## 1.1.1

- Give each player a round buzzer on a shared device. Keep the circles equal in size across standby, buzzing and judging, including the three-player row on phones.

[Release notes](docs/releases/v1.1.1.md)

## 1.1.0

- Give the live red buzzer a raised edge. Highlight the confirmed first player with a green screen, spoken-answer prompt and time. Keep shared touch targets in place through rulings.
- Show the elapsed time and eligible count during play. Start the next question in one step or pause on standby. Hosts can use Space, O and X.
- Return players from the score list when their buzzer opens. Bring the host back to the result when a buzz arrives. Support fullscreen on player devices and request a screen wake lock only in the expanded game.

[Release notes](docs/releases/v1.1.0.md)

## 1.0.1

- Match the Browser Kitty template across role selection, pairing, host, player and shared-device screens.
- Remove decorative illustrations and raised buttons. Highlight the answering player, time to receipt and current score.
- Keep the active phone buzzer red and show each shared-screen key directly on its button.

[Release notes](docs/releases/v1.0.1.md)

## 1.0.0

First release of Quiz Buzzer / 早押しボタン.

- Pair one host with up to eight players on a local network. Exchange cycling QR frames or text codes.
- Award the first eligible buzz in host arrival order. Show elapsed time, award a point, exclude a player after a miss and undo a ruling before continuing.
- Reconnect a disconnected player without losing their score.
- Share a keyboard or touchscreen between two to four players.
- Switch between Japanese and English, mute sound effects and use the fullscreen host view.
- Distribute the app on GitHub Pages and as two standalone HTML downloads.

[Release notes](docs/releases/v1.0.0.md) · [Browser Kitty template](https://github.com/ttomohisa/htmlapps-template)
