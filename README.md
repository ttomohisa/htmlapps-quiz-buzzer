# Quiz Buzzer

Turn phones on the same Wi-Fi into buzzers and see the first player and everyone’s scores on a shared host screen. Part of Browser Kitty.

**[Open the app](https://ttomohisa.github.io/htmlapps-quiz-buzzer/)** · [Join as a player](https://ttomohisa.github.io/htmlapps-quiz-buzzer/#join) · [Download](https://github.com/ttomohisa/htmlapps-quiz-buzzer/releases/latest) · [日本語](README.ja.md)

![The host has locked question 7 for Haruto and can judge the answer. Four players are connected.](assets/screenshot-en.png)

[Role selection](assets/screenshot-home.png) · [Mobile start screen](assets/screenshot-home-mobile.png) · [Live buzzer](assets/screenshot-mobile.png) · [First to buzz](assets/screenshot-answer.png) · [After a ruling](assets/screenshot-result.png) · [Shared keyboard](assets/screenshot-shared.png) · [Shared touchscreen](assets/screenshot-shared-mobile.png)

## Features

- One host and up to eight connected players. No account or installation required.
- See who buzzed first, time to receipt, scores and connection status. The host can switch sound effects on or off.
- Share a touchscreen or keyboard with two to four players without a network.
- Switch between Japanese and English during the game. Open **?** for help.

## Connect phones

Use the same Wi-Fi and the same version of the app on all devices. Start with the web version for camera support.

1. **Host** selects **Host a quiz**. If a player needs the app, show **QR to open this app**. They can scan that one with their phone’s ordinary camera. Close the dialog to return to the pairing QR.
2. **Player** selects **Join a quiz**, enters a nickname and selects **Scan the host’s QR**. Use the camera inside the app to read all the cycling QR frames on the host’s screen.
3. **Host** selects **Scan reply QR**. Once the camera preview is visible, the **player** selects **Show reply QR** and shows the phone to the host’s camera.
4. The player’s name appears when connected. Use **Add player** and a fresh pairing QR for each additional phone.

**Without a camera**, open **Pair with text codes** on the host and **Use a code without a camera** on the phone. Privately transfer the complete connection code to the player. Choose **Use connection code**, then **Create reply code**. Copy the latest reply back to the host, paste it in the reply field and select **Apply reply**.

## Play a round

1. Read a question of your own and select **Open buzzers** when players can answer.
2. Players tap the red button or press Space. Once the host confirms the first buzz, exactly one player sees a green screen with **Your turn**. That player answers out loud.
3. Award one point for a correct answer. A player who misses sits out the rest of the question. **Reopen for 3**, for example, lets three remaining players try again. Choose **Undo ruling** to correct a mistake before reopening or moving on.
4. After a correct answer or when no one can answer, **Start question 2** opens the next question immediately. Select **Standby** to pause before the next question.
5. Add players or change seats on standby. To replace a disconnected phone, use **…** beside the player and choose **Reconnect and keep score**.

**Host shortcuts** work on both a connected host and a shared screen. Use Space to open, reopen or start the next question, `O` for correct and `X` for incorrect. When you tab to another control, Space activates that control.

**Fullscreen** is available to hosts and players. Use the button at the top right. While expanded, supported browsers try to keep the screen awake. The device may override this in power saving mode.

**On a shared screen**, choose **Play on one device**, select the number of players and tap **Set up game**. With [three players on a phone](assets/screenshot-shared-three.png), player 1 is at the top left, player 2 at the top right and player 3 in the center below them. Tap your red buzzer. The [first player's buzzer](assets/screenshot-shared-three-answer.png) turns green. The keyboard shortcuts are `A L` for two players, `A G L` for three and `A F J L` for four.

## Privacy

- The web version initially loads HTML from GitHub Pages. Images, QR tools and styles are embedded. There is no analytics or signaling service.
- Pairing uses QR images or manually exchanged codes. Share them only with trusted players because they can contain network details. The camera decodes QR frames locally. No audio or video is sent.
- WebRTC sends buzzes directly to the host. The host shares nicknames, scores, availability, who buzzed first, elapsed time and rulings with connected players.
- The browser only saves language and sound preferences. **Closing or reloading the host page disconnects the players and clears the scores.**

## Devices and limitations

Use a current browser with WebRTC data channels such as Chrome, Edge or Firefox. For the camera use HTTPS and grant access. Camera, vibration and fullscreen support depend on the browser and OS.

- Arrival order at the host decides who answers. The displayed time runs from opening to receipt. Device and network latency can change the order.
- There are no external STUN or TURN servers. Guest Wi-Fi isolation, a VPN, firewall or local name resolution restrictions can prevent direct connections. Check the connection diagnostics, try another browser or network and keep the screens awake. Manual codes also require direct connectivity.
- See [verification steps](VERIFY_OFFLINE.md) for offline and physical device checks.

## Single-file downloads

Download `quiz-buzzer.html` from the [latest release](https://github.com/ttomohisa/htmlapps-quiz-buzzer/releases/latest) and open it directly. The smaller `quiz-buzzer.self-extract.html` needs the browser’s `DecompressionStream` API. Each file runs independently. Multiplayer still needs a local network. Use manual codes or the web version if camera permissions are restricted for local files.

On Windows, extract the source archive and double-click `start-local.bat` to open the included `quiz-buzzer.html` in your default browser.

## Build

Based on [the Browser Kitty template](https://github.com/ttomohisa/htmlapps-template) and the QR handoff in [Presentation Remote](https://github.com/ttomohisa/htmlapps-presentation-remote). Edit `src/` and `components/webrtc-qr-pairing.html`. Use PowerShell 7 and tar. The first build downloads the pinned npm packages.

```powershell
pwsh -NoProfile -File scripts/check-powershell-syntax.ps1
pwsh -NoProfile -File scripts/check-repository.ps1
```

[Specification](APP_SPEC.md) · [Development and tests](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE). The qrcode-generator and jsQR licenses are included in [third-party notices](THIRD_PARTY_NOTICES.md) and inside **About this app**.

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. Review the separate credits and licenses for bundled software or assets.
