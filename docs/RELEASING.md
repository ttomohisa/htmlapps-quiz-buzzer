# Releasing Quiz Buzzer / リリース手順

## Prepare a release

1. Set a new stable `X.Y.Z` version in `app.config.json` and write a non-empty `docs/releases/vX.Y.Z.md`. Include changes, validation and any device limitations. Update the changelog, Help, READMEs and screenshots when relevant.
2. Run [the checks](../CONTRIBUTING.md), inspect both standalone HTML variants, and commit the generated `quiz-buzzer.html`. After committing, run `node scripts/package-release.cjs` to exercise packaging for that commit.
3. Open a pull request to `main`. Review the read-only build and release checks. Confirm that the logs include Quiz Buzzer behavior, WebRTC, QR and layout checks.
4. A push to `main` builds [GitHub Pages](../.github/workflows/deploy-pages.yml). Set **Settings → Pages → Source** to **GitHub Actions**. Verify the [live site](https://ttomohisa.github.io/htmlapps-quiz-buzzer/) after deployment.
5. When the config, notes, release scripts or release workflow change, the separate [release workflow](../.github/workflows/release.yml) checks the version, repository, build, tests, notes and assets. The write job runs on `main`. It creates a tag at the validated commit, uploads the HTML files and `SHA256SUMS` to a draft and publishes it.

Missing notes can skip publication. Use the new version’s exact filename. Never move a tag or overwrite a published release. Rerun an interrupted draft on the same commit. After publication verify the tag, release assets and hashes. The Pages and release builds may have different embedded UTC build times.

## 日本語

1. `app.config.json` のバージョンを上げ、`docs/releases/vX.Y.Z.md` に変更点・検証内容・制約を書きます。必要に応じて変更履歴、使い方、日英のREADME、スクリーンショットも更新します。
2. [ビルドとテスト](../CONTRIBUTING.md)を実行し、通常版と自己展開版を確認します。自動生成された `quiz-buzzer.html` を含めてコミットします。
3. `main` 向けPRでビルドとリリースの読み取り専用チェックを確認し、実際に早押し、WebRTC、QR、各画面幅のテストが実行されたことをログで確認します。
4. マージ後、GitHub Pagesの公開と、検証済みコミットのタグ・リリース作成を確認します。リリースノートがないと公開が省略される場合があります。
5. 公開したファイルをダウンロードし、`SHA256SUMS` と照合します。作成済みのタグは移動せず、公開済みリリースを上書きしないでください。
