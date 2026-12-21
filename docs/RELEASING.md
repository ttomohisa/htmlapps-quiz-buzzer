# Release workflow / リリース手順

[The app release workflow](../.github/workflows/release.yml) is separate from GitHub Pages and Cloudflare previews. This template keeps the `OWNER` placeholder. Merging a change here does not automatically create a tag or GitHub Release.

1. In `app.config.json`, set `repository.owner` and `repository.name` to the actual GitHub names. Use a stable `version` in `X.Y.Z` form (e.g. `1.0.0`, no leading zeros, prerelease or build suffix). Use lowercase ASCII letters and digits for `slug`, with single hyphens between groups, e.g. `tap-counter`. Release checks are stricter than the JSON schema.
2. For each release, bump the version and add non-empty `docs/releases/vX.Y.Z.md` with the changes, checks and known limitations. Keep both standalone builds enabled and their output paths relative to and inside the checkout. Update the changelog and both READMEs as needed.
3. Review the PR build and tests. [Replace the starter-only checks](../AGENTS.md#starting-a-new-app) when changing the slug. PR validation is read-only. Leave merging to the owner.
4. Changes to `app.config.json`, `docs/releases/**`, either release script or the workflow itself trigger validation on PRs to `main` and pushes to `main`. For a configured release, it checks the build, unit tests and three browser engines, then packages both HTML files and `SHA256SUMS`.
5. Only on `main`, a separate job verifies the tested commit, version, notes and asset hashes. It creates the tag at that commit, uploads all three assets to a draft and publishes it. It skips published releases and refuses to move a tag or publish a draft with unexpected assets. Retry an interrupted draft by rerunning the failed workflow on the same commit.

**Missing notes:** The workflow runs build and unit checks first. With matching repository names, it checks the stable version **before** looking for notes. An invalid version fails even without notes. With valid settings and no notes file, a PR or push skips the release workflow’s browser checks, packaging and publication. A manual run on `main` with matching repository names requires the file. An existing but empty file fails packaging. A manual run can publish a configured, unpublished version.

## 日本語

[アプリのリリース](../.github/workflows/release.yml)はGitHub PagesやCloudflareのプレビューとは別です。このテンプレートでは所有者名を仮の `OWNER` のままにしているため、マージしてもタグとGitHub Releaseは自動作成されません。

1. `app.config.json` の `repository.owner` と `repository.name` に実際のGitHubの所有者名とリポジトリ名を設定します。`version` は安定版の `X.Y.Z` 形式（例：`1.0.0`）です。各数値の先頭に余分なゼロを付けず、プレリリースやビルド情報も付けません。`slug` は半角英小文字と数字を使い、`tap-counter` のように単語をハイフン1つでつなぎます。リリース時の検査はJSONスキーマより厳しくなっています。
2. リリースごとにバージョンを上げ、`docs/releases/vX.Y.Z.md` に変更内容・検証結果・既知の制約を書きます。通常版と自己展開版を両方とも有効にし、出力先はリポジトリ内の相対パスで指定します。必要に応じて変更履歴と日英READMEも更新します。
3. PRでビルドとテストの結果を確認します。slugを変えたら、[スターター専用の検査を置き換えます](../AGENTS.md#starting-a-new-app)。PRでの検証は読み取り専用です。マージは所有者が行います。
4. `app.config.json`、`docs/releases/**`、リリース用スクリプトのどちらか、またはワークフロー自体を変更すると、`main` 向けPRと `main` へのpushで検証が始まります。公開設定が揃っていれば、ビルド、単体テスト、3ブラウザーでの検査を経て、2種類のHTMLと `SHA256SUMS` をまとめます。
5. `main` でのみ、別ジョブが対象コミット、バージョン、ノート、ファイルのハッシュを照合します。検証済みのコミットにタグを付け、下書きに3ファイルを添付してから公開します。公開済みReleaseは変更せず、別コミットのタグは移動しません。想定外の添付物がある下書きは公開しません。途中で止まった場合は、同じコミットで失敗したワークフローを再実行します。

**ノートがない場合：** まずビルドと単体テストを行います。所有者名とリポジトリ名が一致すると、ノートの有無より先にバージョンを検査します。形式が不正ならノートがなくてもエラーです。設定が正しく、ファイルが未作成の場合は、PRとpushではリリース用のブラウザー検査・パッケージ作成・公開をスキップします。実際のリポジトリ名と所有者名を設定して `main` から手動実行する場合はノートが必須です。空ファイルはパッケージ作成時にエラーになります。設定済みの未公開バージョンは手動実行でも公開できます。

## Release constraints and verification / 公開条件と検証

The [release tests](../tests/release.test.cjs) use a mock GitHub API. They do not verify the target repository’s permissions or create a real release.

[リリーステスト](../tests/release.test.cjs)ではGitHub APIを模擬しています。実際の公開権限の確認やReleaseの作成は行いません。

## Template maintenance release / テンプレート本体のリリース

The template itself keeps placeholder application metadata. Prepare its version in app.config.json, CHANGELOG and a note under `docs/template-releases/` (separate from derived apps' `docs/releases/`). Refresh actual screenshots and the source ZIP, then run the template CI including `python scripts/package-template-source.py --check`. After the maintainer merges, Pages follows its existing deployment workflow. If a versioned GitHub Release is desired for the template itself, the maintainer creates the tag and Release at the verified main commit using the template note and source ZIP. The derived-app workflow deliberately does not publish it automatically.

テンプレート本体はアプリの仮リポジトリ設定を保持します。app.config.json、CHANGELOG、`docs/template-releases/` のノートを更新し（派生アプリ用の `docs/releases/` とは分離）、実スクリーンショットとソースZIPを再生成します。CIでは `python scripts/package-template-source.py --check` も実行します。管理者がマージした後は既存のPages公開フローが動きます。テンプレート本体のバージョン付きGitHub Releaseが必要な場合は、確認済みmainコミットに管理者がタグを作り、テンプレート用ノートとソースZIPでReleaseを作成します。派生アプリ用の自動公開ワークフローはテンプレート自体を公開しません。
