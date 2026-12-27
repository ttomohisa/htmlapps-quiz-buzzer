# Contributing to Quiz Buzzer

Read [the app contract](AGENTS.md), [game specification](APP_SPEC.md) and [architecture](docs/ARCHITECTURE.md). Keep the Japanese and English interfaces, Help, both READMEs and the screenshots in sync.

## Build

Use PowerShell 7, tar, Node 24 and npm. The first build downloads packages into the ignored `.cache/` directory. The build verifies their archives against `dependencies.lock.json`. Only the two browser libraries declared in `dependencies.json` are bundled. Playwright is test tooling.

```powershell
pwsh -NoProfile -File scripts/check-powershell-syntax.ps1
pwsh -NoProfile -File scripts/check-repository.ps1
```

Edit `src/index.template.html`, `src/icons.svg`, `src/quiz.css`, `src/quiz.js`, `src/app.js` and the pairing component as needed. Running the check also generates `dist/index.html`, `dist/index.self-extract.html` and the readable `quiz-buzzer.html`. Commit the regenerated root copy with source changes. Leave `dist/` and `release/` untracked. Use [the dependency workflow](docs/DEPENDENCIES.md) for upgrades.

## Checks

```powershell
node --test tests/release.test.cjs tests/component-contracts.test.cjs tests/webrtc-scan-guide.test.mjs tests/webrtc-camera.test.mjs tests/webrtc-lifecycle.test.mjs tests/preview-browser.test.cjs tests/preview-cleanup.test.cjs
npm install --no-save --no-package-lock --ignore-scripts --no-audit --no-fund playwright@1.58.2
npx playwright install chromium firefox webkit
foreach ($engine in 'chromium', 'firefox', 'webkit') {
  $env:BK_BROWSER = $engine
  foreach ($suite in 'starter-layout', 'starter-behavior', 'components') {
    node "tests/$suite.browser.cjs"
    if ($LASTEXITCODE -ne 0) { throw "Failed $engine $suite" }
  }
}
$env:BK_BROWSER = 'chromium'
node scripts/capture-screenshots.cjs
```

The two `starter-` filenames are entry points shared with the template workflows. They run the quiz’s layout and gameplay checks. `component-contracts.test.cjs` loads the quiz engine cases. Chromium also runs real multi-player WebRTC sessions and scans rendered QR images through simulated camera streams. Set `BK_TEST_RTC=1` to run the multi-player cases on another browser with support for direct local connections. Browser automation requires permission to communicate locally. Check physical phones separately using [the device checklist](VERIFY_OFFLINE.md).

The screenshot script captures the three-player phone layout and the winning buzzer. It also pairs four browser contexts and plays six rounds before capturing the seventh in both languages. Avoid including pairing codes, personal information or diagnostic details in public images.

## Releases

Use a pull request. Review the two workflow logs for actual browser test runs. Follow [the release process](docs/RELEASING.md) for new versions.
