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

async function checkHelp(page,language){
  const help=page.locator('#helpDialog'),openButton=page.locator('#helpButton');
  await openButton.focus();
  await page.keyboard.press('Enter');
  assert.ok(await help.isVisible());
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
  await about.locator('#thirdParty > summary').press('Enter');
  const notices = about.locator('#thirdPartyText');
  assert.match(await notices.textContent(), /qrcode-generator/);
  assert.match(await notices.textContent(), /Apache License/);
  const body=help.locator('.dialog-body');
  await body.evaluate(e=>{e.scrollTop=e.scrollHeight;});
  assert.ok(await body.evaluate(e=>e.scrollWidth<=e.clientWidth));
  assert.ok(await notices.evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1));
  assert.ok(await page.locator('#closeHelpButton').evaluate(e=>e.getBoundingClientRect().top>=0));
  await page.keyboard.press('Escape');
  // WebKit can schedule the native dialog close after the Escape key event.
  await help.waitFor({ state: 'hidden' });
  assert.ok(await openButton.evaluate(e=>document.activeElement===e));
  assert.notEqual(await page.evaluate(()=>getComputedStyle(document.documentElement).overflowY),'hidden');
  await openButton.click();
  assert.ok(!(await about.locator('#buildVersion').isVisible()));
  await page.locator('#closeHelpButton').click();
  assert.ok(!(await help.isVisible()));
  await openButton.click();
  await page.mouse.click(2,2);
  assert.ok(!(await help.isVisible()));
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
  if (count === 3) assert.equal(new Set(targets.map(rect => rect[1])).size, 1, 'Three players share one row');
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
  await page.keyboard.press('l');
  await page.click('#judgeCorrect');
  await fits(page, 'next question controls');
  assert.deepEqual(await positions(), targets);
  await page.click('#quickNext');
  assert.deepEqual(await positions(), targets);
  assert.equal(await page.locator('.pad:enabled').count(), count);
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
  for (const [count, width, height] of [[2, 390, 844], [3, 412, 732], [3, 320, 568]]) {
    const page = await visit({ width, height, url: builds[count % 2] });
    await checkGameLayout(page, width, count);
    await page.close();
  }
  console.log('Quiz Buzzer ' + engine + ' circular controls for 2, 3 and 4 players passed');
}).catch(error => { console.error(error); process.exitCode = 1; });
