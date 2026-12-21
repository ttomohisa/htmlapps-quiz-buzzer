# PR preview security

1. **Build** ([preview.yml](../.github/workflows/preview.yml)). For same-repository PRs to `main`, the build uses read-only repository access, no Cloudflare secrets and no persisted checkout credentials. It uploads `dist/` as `pr-preview-site`.
2. **Deploy** ([preview-deploy.yml](../.github/workflows/preview-deploy.yml)). A successful build triggers the default-branch workflow. It validates the source run, repository, open PR, head SHA and named artifact. A fresh deployment runner repeats the checks and validates the static files. It uses scripts from the trusted workflow revision, not code, npm settings or Wrangler configuration from the artifact.
3. **Verify and report.** Once the URL is posted, a separate read-only job checks for HTTP 200 without Cloudflare credentials. A trusted job reports this on the PR commit as `PR preview browser tests`. Despite the name, this template only probes the public URL over HTTP. The Playwright tests in [standalone validation](../.github/workflows/build-standalone.yml) run against local files.

[preview-command.cjs](../.github/scripts/preview-command.cjs) generates `preview-control/wrangler.json` under `RUNNER_TEMP` for the shared `bk-previews` Worker. The root `wrangler.preview.jsonc` is an example, not a workflow input. Changes to trusted deployment scripts take effect after merge into the default branch.

Cleanup uses the trusted base workflow and never checks out PR content. Cloudflare secrets must remain scoped to the least privileges required; repository writers can change workflows, so this separation does not replace branch protection or review.

No Codex Security scan or paid scanning workflow is introduced.
