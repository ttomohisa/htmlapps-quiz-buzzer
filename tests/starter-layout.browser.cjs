'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
// File name retained as the entry point for the two template workflows.
const { builds, engine, run, fits } = require('./quiz-browser.cjs');
const config=require('../app.config.json');
const fs=require('node:fs');
const license=fs.readFileSync(path.resolve(__dirname,'../LICENSE'),'utf8').trim();
const repositoryUrl='https://github.com/'+config.repository.owner+'/'+config.repository.name;

async function checkShell(page){
  assert.equal(await page.locator('header #versionBadge, header .version-badge, #guaranteesTitle').count(),0);
  assert.equal(await page.locator('footer #footerVersion').textContent(),'v'+config.version);
  assert.match(await page.locator('footer').textContent(),/MIT License/);
  assert.equal(await page.locator('footer #footerRepo').getAttribute('href'),repositoryUrl);
  assert.equal(await page.locator('footer #footerRepo').getAttribute('rel'),'noopener noreferrer');
}

// Wait for WebKit to finish restoring focus to the disclosure, then verify
// that its text can actually be read inside the scrolling part of Help.
async function checkLicenseEnd(text) {
  assert.ok(await text.evaluate(async el => {
    const body = el.closest('.dialog-body');
    const painted = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    await painted();
    body.scrollBy({ top: el.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom + 8, behavior: 'instant' });
    await painted();
    const box = body.getBoundingClientRect();
    const bottom = el.getBoundingClientRect().bottom;
    return bottom > Math.max(0, box.top) && bottom <= Math.min(innerHeight, box.bottom) + 1
      && body.scrollWidth <= body.clientWidth + 1;
  }), 'The end of the offline license must be visible in Help');
}

async function checkVersionCopy(about, language) {
  const info = about.locator('[data-bk-info]');
  const revision = await info.getAttribute('data-revision');
  if (revision) assert.match(revision, /^[0-9a-f]{40}$/);
  const url = repositoryUrl + (revision ? '/tree/' + revision : '');
  assert.equal(await info.locator('[data-bk-source]').getAttribute('href'), url);
  assert.equal(await info.locator('[data-bk-source]').textContent(), url);
  const expected = [config.name, 'v' + config.version, await about.locator('#builtAt').textContent(), revision]
    .filter(Boolean).join(' / ');
  const copy = info.getByRole('button', { name: language === 'ja' ? 'バージョン情報をコピー' : 'Copy version info' });
  const manual = info.locator('[data-bk-select]');
  const status = info.locator('[role="status"]');
  // Simulate permission being revoked on the second attempt. Never access the OS clipboard.
  await info.evaluate(el => {
    delete el.dataset.written;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      async writeText(value) {
        if (el.dataset.written) throw new DOMException('Denied', 'NotAllowedError');
        el.dataset.written = value;
      }
    }});
  });
  await copy.press('Enter');
  assert.equal(await info.getAttribute('data-written'), expected);
  assert.equal(await status.textContent(), language === 'ja' ? 'コピーしました' : 'Copied');
  assert.ok(await manual.isHidden());
  await copy.press('Enter');
  await manual.waitFor({ state: 'visible' });
  assert.equal(await manual.inputValue(), expected);
  assert.ok(await manual.evaluate(el => el.selectionStart === 0 && el.selectionEnd === el.value.length));
}

async function checkHelp(page,language){
  const help=page.locator('#helpDialog'),openButton=page.locator('#helpButton');
  await openButton.focus();
  await page.keyboard.press('Enter');
  await help.waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overflowY),'hidden');
  assert.ok(await help.locator('[data-i18n="helpPrivacyBody"]').isVisible());
  assert.equal(await page.locator('main [data-i18n="buildInfo"]').count(),0);
  const about=help.locator('.dialog-body > details.help-build-info:last-child');
  const summary=about.locator(':scope > summary');
  assert.equal(await summary.locator('[data-i18n="buildInfo"]').textContent(),language==='ja'?'アプリ情報':'About this app');
  assert.equal(await summary.locator('svg.about-icon').count(),1);
  assert.ok(!(await about.locator('#buildVersion').isVisible()));
  await summary.press('Enter');
  assert.ok(await help.isVisible(),'keyboard activation inside Help must not dismiss it');
  assert.equal(await about.locator('#buildVersion').textContent(),config.version);
  assert.ok(await about.locator('#buildVersion').isVisible());
  assert.equal(await about.locator('#appLicense').textContent(),'MIT License');
  const built=await page.evaluate(()=>window.StandaloneAssets.manifest.generatedAtUtc);
  assert.equal(await about.locator('#builtAt').textContent(),built.slice(0,16).replace('T',' ')+' UTC');
  assert.equal(await about.locator('#thirdParty').isVisible(),await page.evaluate(()=>window.StandaloneAssets.manifest.dependencies.length>0));
  const disclosure=about.locator('.license-details > summary').first();
  await disclosure.press('Space');
  const licenseText=about.locator('#appLicenseText');
  assert.ok(await licenseText.isVisible());
  assert.equal((await licenseText.textContent()).trim(),license);
  await checkLicenseEnd(licenseText);
  await about.locator('#thirdParty > summary').press('Enter');
  const notices = about.locator('#thirdPartyText');
  assert.match(await notices.textContent(), /qrcode-generator/);
  assert.match(await notices.textContent(), /Apache License/);
  const rights = about.locator('[data-bk-notices]');
  await rights.locator(':scope > summary').press('Enter');
  const bundled = require('../src/app-info.json').bundled;
  assert.equal(await rights.locator('details').count(), bundled.length);
  for (const [index, entry] of bundled.entries()) {
    const item = rights.locator('details').nth(index);
    assert.equal(await item.locator('summary').textContent(), entry.name);
    await item.locator('summary').press('Enter');
    const original = fs.readFileSync(path.resolve(__dirname, '..', entry.file), 'utf8').replace(/\r\n/g, '\n').trim();
    assert.equal(await item.locator('pre').textContent(), original);
    await checkLicenseEnd(item.locator('pre'));
  }
  if (page.viewportSize().width === 320) await checkVersionCopy(about, language);
  assert.ok(await page.locator('#closeHelpButton').evaluate(e=>e.getBoundingClientRect().top>=0));
  await page.keyboard.press('Escape');
  // WebKit can schedule the native dialog close after the Escape key event.
  await help.waitFor({ state: 'hidden' });
  assert.ok(await openButton.evaluate(e=>document.activeElement===e));
  assert.notEqual(await page.evaluate(()=>getComputedStyle(document.documentElement).overflowY),'hidden');
  await openButton.click();
  assert.ok(!(await about.locator('#buildVersion').isVisible()));
  assert.equal(await about.locator('details[open]').count(), 0);
  assert.equal(await about.locator('[data-bk-select]').inputValue(), '');
  assert.ok(await about.locator('[data-bk-select]').evaluate(el => el.hidden));
  await page.locator('#closeHelpButton').click();
  await help.waitFor({ state: 'hidden' });
  await openButton.click();
  await page.mouse.click(2,2);
  await help.waitFor({ state: 'hidden' });
}


async function checkRoleLayout(page) {
  const controls = page.locator('#homeView button');
  assert.equal(await controls.count(), 3);
  for (const control of await controls.all()) {
    const box = await control.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= page.viewportSize().height + 1,
      'All three start actions should be visible without scrolling');
    assert.ok(await control.getAttribute('aria-describedby'));
  }
  // Only small action icons belong in the chooser.
  for (const graphic of await page.locator('#homeView svg, #homeView img').all()) {
    const box = await graphic.boundingBox();
    assert.ok(box.width <= 24 && box.height <= 24);
    assert.equal(await graphic.getAttribute('aria-hidden'), 'true');
  }
}

async function padPositions(page, count) {
  const buttons = await page.locator('#localPads .pad').evaluateAll(pads => pads.map(pad => {
    const { x, y, width, height } = pad.getBoundingClientRect();
    const style = getComputedStyle(pad);
    return { x, y, width, height, radius: style.borderRadius, clipped: pad.scrollHeight > pad.clientHeight + 1 };
  }));
  assert.equal(buttons.length, count);
  for (const { x, y, width, height, radius, clipped } of buttons) {
    assert.equal(radius, '50%', 'Every state of the shared buzzer has a circular edge');
    assert.ok(Math.abs(width - height) < 1, 'The button must be a circle at ' + width + '×' + height);
    assert.ok(width >= 44 && Math.abs(width - buttons[0].width) < 1, 'Equal touch targets');
    assert.ok(x >= 0 && x + width <= page.viewportSize().width + 1);
    assert.ok(y >= 0 && y + height <= page.viewportSize().height + 1, 'Every player can reach their pad');
    assert.ok(!clipped, 'The player, key and points fit inside the button');
  }
  return buttons.map(({ x, y, width, height }) => [x, y, width, height].map(Math.round));
}

async function checkGameLayout(page, width, count = 4) {
  await page.click('#localStart');
  await page.check('input[value="' + count + '"]');
  await page.locator('#localInputs input').first().fill('長い名前のプレイヤーです');
  await fits(page, 'shared setup');
  await page.click('#beginLocal');
  await fits(page, 'standby');
  const positions = () => padPositions(page, count);
  const targets = await positions();
  await page.click('#openRound');
  await fits(page, count + ' active pads');
  assert.deepEqual(await positions(), targets, 'Opening should keep the same circles');
  const pads = page.locator('#localPads button:enabled');
  const keys = { 2: ['A', 'L'], 3: ['A', 'G', 'L'], 4: ['A', 'F', 'J', 'L'] };
  assert.deepEqual(await pads.locator('kbd').allTextContents(), keys[count]);
  if (count === 3) {
    const [[x1, y1, d], [x2, y2], [x3, y3]] = targets;
    if (width > 760 && page.viewportSize().height > 500) {
      assert.ok(x1 < x2 && x2 < x3 && y1 === y2 && y2 === y3, 'Keep one row on desktop');
    } else {
      assert.ok(x1 + d < x2 && y1 === y2, 'Players 1 and 2 are side by side at the top');
      assert.ok(Math.abs(x3 - (x1 + x2) / 2) <= 1 && y3 > y1, 'Player 3 is centered below');
      assert.ok(Math.hypot(x3 - x1, y3 - y1) >= d + 10, 'Leave space between the circular rims');
      if (width === 412) assert.ok(d >= 160, 'Enlarge the previous 116px buttons on a 412px phone');
      if (width === 320) assert.ok(d >= 104, 'The triangle should help on small screens too');
    }
  }
  if (width <= 820) await pads.first().tap();
  else await page.keyboard.press('a');
  await fits(page, 'judging a long name');
  assert.deepEqual(await positions(), targets, 'Buzzing should not move any touch target');
  assert.equal(await page.textContent('#result'), '長い名前のプレイヤーです');
  assert.equal(await page.locator('.pad.is-winner').count(), 1);
  assert.equal(await page.textContent('.pad.is-winner .pad-result'), await page.textContent('#phase'));
  assert.ok(await page.isVisible('#timeIcon'));
  await page.click('#judgeWrong');
  await fits(page, 'reopening');
  assert.deepEqual(await positions(), targets, 'A ruling should not shift the controls');
  await page.click('#openRound');
  assert.deepEqual(await positions(), targets, 'Reopening must keep the same pad locations');
  if (count === 3 && width <= 820) {
    const [x, y, d] = targets[2];
    await page.touchscreen.tap(x + 2, y + 2);
    assert.equal(await page.getAttribute('#hostView','data-phase'), 'open', 'Outside of circle is inactive');
    await page.touchscreen.tap(x + d / 2, y + d / 2);
    assert.ok(await page.locator('.pad:last-child.is-winner').isVisible());
  } else await page.keyboard.press('l');
  await page.click('#judgeCorrect');
  await fits(page, 'next question controls');
  assert.deepEqual(await positions(), targets);
  await page.click('#quickNext');
  assert.deepEqual(await positions(), targets);
  assert.equal(await page.locator('.pad:enabled').count(), count);
  if (count === 3) {
    if (width === 412) {
      // Rotate, then let the browser controls retract while still in landscape.
      const portrait = page.viewportSize();
      for (const size of [{ width: 732, height: 340 }, { width: 732, height: 412 }, portrait]) {
        await page.setViewportSize(size);
        await page.waitForFunction(() => document.querySelector('#localPads').getBoundingClientRect().bottom <= innerHeight + 1);
        await positions();
      }
      assert.deepEqual(await positions(), targets, 'Rotating back must restore the same three targets');
    }
    await page.click('#skipRound');
    assert.deepEqual(await positions(), targets, 'Enabling score reset must not move a buzzer');
    assert.ok(await page.isEnabled('#clearScores'));
  }
  await page.click('#endGame');
  await fits(page, 'end dialog');
  await page.click('#appConfirmOk');
}

run(async visit => {
  for (const [i, [width, height]] of [[320,568],[390,844],[740,360],[1360,900]].entries()) {
    const page = await visit({ width, height, url: builds[i % 2] });
    await checkShell(page);
    const font = await page.locator('#brandName').evaluate(e => getComputedStyle(e).fontSize);
    for (const language of ['ja', 'en']) {
      if (language === 'en') await page.click('#languageButton');
      assert.equal(await page.getAttribute('html', 'lang'), language);
      assert.equal(await page.title(), language === 'ja' ? config.nameJa : config.name);
      assert.equal(await page.textContent('#languageButton'), language === 'ja' ? 'EN' : 'JA');
      assert.equal(await page.locator('#brandName').evaluate(e => getComputedStyle(e).fontSize), font);
      assert.equal(await page.isVisible('footer'), width > 820);
      assert.equal(await page.isVisible('.local-badge'), width > 820);
      assert.equal(await page.locator('h1').count(), 1);
      assert.equal(await page.getAttribute('#appBrandIcon','src'), await page.getAttribute('link[rel="icon"]','href'));
      for (const id of ['languageButton','helpButton','hostStart','joinStart','localStart']) {
        const bounds = await page.locator('#' + id).boundingBox();
        assert.ok(bounds.height >= 44 && bounds.width >= 44, id);
      }
      await fits(page, 'home ' + language);
      await checkRoleLayout(page);
      await checkHelp(page, language);
      await page.click('#joinStart');
      await fits(page, 'nickname');
      await page.keyboard.press('Escape');
      await checkGameLayout(page, width);
    }
    await page.close();
    console.log('Quiz Buzzer ' + engine + ' JA/EN layout, help and game passed at ' + width + 'x' + height);
  }
  for (const [i, [count, width, height]] of [
    [2, 390, 844], [3, 412, 732], [3, 320, 568], [3, 740, 360], [3, 1360, 900]
  ].entries()) {
    const page = await visit({ width, height, url: builds[i % 2], locale: i % 2 ? 'ja-JP' : 'en-US' });
    await checkGameLayout(page, width, count);
    await page.close();
  }
  for (const width of [820, 821]) {
    const page = await visit({ width, height: 1024 });
    await checkShell(page);
    for (const lang of ['ja', 'en']) {
      await fits(page, 'footer breakpoint ' + lang);
      assert.equal(await page.isVisible('footer'), width > 820);
      assert.equal(await page.isVisible('.local-badge'), width > 820);
      await page.click('#languageButton');
    }
    await page.close();
  }
  console.log('Quiz Buzzer ' + engine + ' circular controls for 2, 3 and 4 players passed, including phone triangles and offline licenses');
}).catch(error => { console.error(error); process.exitCode = 1; });
