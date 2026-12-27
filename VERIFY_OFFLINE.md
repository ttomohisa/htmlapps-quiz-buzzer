# Offline and device checks / 動作確認手順

## 保存したファイルで遊ぶ

1. [リリース](https://github.com/ttomohisa/htmlapps-quiz-buzzer/releases/latest)から通常版と自己展開版を保存します。各ファイルを別々に試してください。
2. ネットワークを切って新しいブラウザウィンドウでHTMLを開きます。右上の「？」で使い方と「アプリ情報」のライセンスを開きます。
3. 「この端末だけで遊ぶ」で2人・3人・4人を順に試し、全員のボタンが同じ大きさの円になることを確認します。3人対戦ではスマホを縦横に回し、上段の左右と下段中央にボタンが収まることを確認します。下中央をタップし、3人目に解答権が移ることを確認します。4人対戦では、受付前のキー入力が無効になること、受付中に `F` と `J` を続けて押しても解答者が1人になることを確認します。
4. 不正解にして再開し、最初の人が押せないことを確認します。判定や再開でボタンが動かないことも確認します。スペースで受付、`O` で正解、`X` で不正解を試します。判定の訂正、次の問題をすぐに開始する場合と準備する場合、得点、言語切替、終了を確認します。
5. 開発者ツールでHTTP(S)の追加リクエストが発生していないことを確認します。設定を除き、名前や得点は再読み込み後に残りません。

## 実機での接続

1. 司会端末と2台以上のスマホを、端末同士で通信できる同じWi-Fiにつなぎます。HTTPS版を開き、最初の案内用QRと、画面が切り替わる接続用QRを区別してください。
2. [手順](README.ja.md#スマホをつなぐ)に従って1人ずつつなぎます。カメラ映像の縦横比、読み取り枠の正方形、明るさ、背面カメラ、接続やキャンセル後のカメラ停止を確認します。カメラの許可を拒否した場合は手動コードも試します。
3. 同時に押し、「あなたの番です」が1台だけに出ることと、全員に同じ解答者と得点が表示されることを確認します。全画面での自動消灯の抑制と解除、先着時の振動は対応端末で確認します。参加者の1台を退出させ、司会画面の「…」から再接続して得点が残ることを確認します。
4. 接続サーバーが不要なことを確かめるには、アプリを開いた後、外部インターネットにつながらないローカルWi-Fiでも手順を繰り返します。Wi-Fi自体は有効にしてください。
5. 実機の種類、ブラウザ、OS、権限、回線の種類と結果を記録します。接続コードやQR、IPアドレス、名前は記録しないでください。

## English checklist

- Save both release files. Compare the hashes with the release’s `SHA256SUMS`. Open each file on its own with networking disabled. Test the Help licenses, language switch, shared keyboard and touch pads, stable pad positions, scoring, exclusions, undo, host shortcuts, both next-question paths, reset and exit. Confirm there are no extra HTTP(S) requests.
- Rotate a phone in a three-player game. Two buttons should share the top row with one centered below. Tap the lower circle and check that player 3 gets the turn. Check that all three stay in place through judging, reopening and the next question.
- For real devices, use a host and two phones on local Wi-Fi. Load the HTTPS app, scan the app-opening QR with the phone camera and exchange the cycling pairing QRs inside the app. Verify rear camera selection, an undistorted preview, a square guide and camera shutdown after scan, cancel and exit. Deny camera permission and repeat with codes.
- Buzz together and verify all screens agree on one winner. Only that player should see “Your turn”. Check optional haptic feedback and the fullscreen wake lock on supported phones. Check that leaving fullscreen restores the normal timeout. Award a point. Disconnect that player and pair the same seat again. Confirm the score is retained.
- Test a network with local communication enabled and no internet uplink after loading the app. Keep Wi-Fi on. WebRTC traffic between the paired devices is expected.
- Record platform and outcome without personal data. Automated tests use isolated browsers and simulated camera input. Physical phone, lens and network checks are separate.

## Verify a release

```powershell
Get-Content SHA256SUMS
foreach ($file in 'quiz-buzzer.html', 'quiz-buzzer.self-extract.html') {
  [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([IO.File]::ReadAllBytes((Resolve-Path $file).Path))).ToLowerInvariant()
}
```

With GNU coreutils, run `sha256sum -c SHA256SUMS` in the download directory.
