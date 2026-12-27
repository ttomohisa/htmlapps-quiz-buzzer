# PR preview security

1. **Build** ([preview.yml](../.github/workflows/preview.yml)). For same-repository PRs to `main`, the build uses read-only repository access, no Cloudflare secrets and no persisted checkout credentials. It uploads `dist/` as `pr-preview-site`.
2. **Deploy** ([preview-deploy.yml](../.github/workflows/preview-deploy.yml)). A successful build triggers the default-branch workflow. It validates the source run, repository, open PR, head SHA and named artifact. A fresh deployment runner repeats the checks and validates the static files. It uses scripts from the trusted workflow revision, not code, npm settings or Wrangler configuration from the artifact.
3. **Verify and report.** When the preview is published, a separate read-only job checks its HTML digest and runs the public browser checks below without Cloudflare credentials. A trusted job reports the result on the PR commit as `PR preview browser tests`. The [standalone validation](../.github/workflows/build-standalone.yml) also runs the quiz and preview unit tests and checks local HTML files.

[preview-command.cjs](../.github/scripts/preview-command.cjs) generates `preview-control/wrangler.json` under `RUNNER_TEMP` for the shared `bk-previews` Worker. The root `wrangler.preview.jsonc` is an example, not a workflow input. Changes to trusted deployment scripts take effect after merge into the default branch.

Cleanup uses the trusted base workflow and never checks out PR content. Cloudflare secrets must remain scoped to the least privileges required; repository writers can change workflows, so this separation does not replace branch protection or review.

No Codex Security scan or paid scanning workflow is introduced.

## Public browser checks

The header check verifies the language switch followed by Help, their localized names and tooltips, 44 × 44 px targets, a 20 px Help icon and an 8 px gap on narrow screens or coarse pointers (16 px otherwise). It also verifies that Escape closes Help and restores keyboard focus.

The trusted read-only check compares the served HTML with the SHA-256 of the uploaded document. Chromium, Firefox and WebKit use fresh profiles at 320, 390 and 1360 px to check Japanese and English, opening and closing Help, horizontal overflow, browser errors and unexpected network requests. See **PR preview browser tests** on the PR head commit and the linked Actions run. Failed browser cases save available screenshots for seven days. Trusted workflow changes apply to subsequent PRs after landing on the default branch.

## Close and retry

A same-repository PR closure triggers **PR preview closed** without credentials or checkout. **Cleanup PR preview** runs from the default branch. It verifies the PR, repository, base branch and head or merge commit, waits for the per-PR deployment queue, then checks the PR again before deleting only its preview. For an earlier missed event, select **Cleanup PR preview → Run workflow** on main and enter the closed PR number. Allow time for the original URL to return HTTP 404.
