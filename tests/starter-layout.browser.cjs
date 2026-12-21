'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const config=require('../app.config.json');
const fs=require('node:fs');
const license=fs.readFileSync(path.resolve(__dirname,'../LICENSE'),'utf8').trim();
const starterRepo=config.repository.owner==='OWNER' && config.repository.name==='single-html-app-template';
const repositoryUrl=starterRepo?'https://github.com/ttomohisa/htmlapps-template':
  'https://github.com/'+config.repository.owner+'/'+config.repository.name;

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
  const body=help.locator('.dialog-body');
  await body.evaluate(e=>{e.scrollTop=e.scrollHeight;});
  assert.ok(await body.evaluate(e=>e.scrollWidth<=e.clientWidth));
  assert.ok(await licenseText.evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1));
  assert.ok(await page.locator('#closeHelpButton').evaluate(e=>e.getBoundingClientRect().top>=0));
  await page.keyboard.press('Escape');
  assert.ok(!(await help.isVisible()));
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

// New tools must be able to replace the starter without retaining a text editor.
async function checkReplacedWorkspace(browser){
  const page=await browser.newPage({locale:'en-US',viewport:{width:320,height:480}});
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  try {
    const source=fs.readFileSync(path.resolve(__dirname,'../dist/index.html'),'utf8');
    const html=source.replace(/<!-- APP:BEGIN[\s\S]*?<!-- APP:END -->/,'<section>New tool</section>');
    assert.ok(!html.includes('id="editor"'));
    await page.setContent(html);
    assert.deepEqual(errors,[]);
    await checkShell(page);
    await page.locator('#languageButton').click();
    assert.equal(await page.locator('#brandName').textContent(),config.nameJa);
    await checkHelp(page,'ja');
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}

(async()=>{
  if(config.slug!=='single-html-app-starter'){console.log('Starter-only UI checks skipped; replace with app-specific checks.');return;}
  const engine=process.env.BK_BROWSER||'chromium';
  const browser=await require('playwright')[engine].launch();
  try {
    await checkReplacedWorkspace(browser);
    for(const [width,height] of [[320,568],[390,844],[740,360],[1360,900]]){
      const context=await browser.newContext({viewport:{width,height},locale:'ja-JP',hasTouch:width<820});
      try{
        const page=await context.newPage();
        const errors=[],requests=[];
        page.on('pageerror',e=>errors.push(String(e)));
        page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
        await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href);
        await page.locator('#editor').waitFor();
        await checkShell(page);
        const font=await page.locator('.brand-name').evaluate(e=>getComputedStyle(e).fontSize);
        await page.locator('#editor').fill('');
        for(let i=0;i<2;i++){
          await page.locator('#languageButton').click();
          assert.equal(await page.locator('#editor').inputValue(),'');
          const language=await page.locator('html').getAttribute('lang');
          assert.equal(await page.locator('#languageButton').textContent(),language==='ja'?'EN':'JA');
          for(const id of ['languageButton','helpButton']){
            const control=page.locator('#'+id);
            const css=await control.evaluate(el=>{const s=getComputedStyle(el);return {border:s.borderTopWidth,bg:s.backgroundColor,tap:s.getPropertyValue('-webkit-tap-highlight-color'),touch:s.touchAction};});
            assert.equal(css.border,'0px');
            assert.equal(css.bg,'rgba(0, 0, 0, 0)');
            if(css.tap)assert.equal(css.tap,'rgba(0, 0, 0, 0)');
            assert.equal(css.touch,'manipulation');
            if(width<=680){const bounds=await control.boundingBox();assert.ok(bounds.height>=44&&bounds.width>=44);}
          }
          for(const item of await page.locator('.stat').all()){
            const css=await item.evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,border:s.borderTopWidth,radius:s.borderRadius,display:s.display};});
            assert.equal(css.background,'rgba(0, 0, 0, 0)');
            assert.equal(css.border,'0px');
            assert.equal(css.radius,'0px');
            assert.ok(['inline-flex','flex'].includes(css.display)); // A flex item may be blockified.
          }
          await page.locator('#languageButton').focus();
          await page.keyboard.press('Tab');
          await page.locator('#helpButton').focus();
          assert.ok(await page.locator('#helpButton').evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle!=='none'));
          assert.equal(await page.locator('.page-intro h1,.page-intro h2').count(),0);
          assert.equal(await page.locator('h1.brand-name').count(),1);
          assert.equal(await page.locator('#brandName').textContent(),language==='ja'?config.nameJa:config.name);
          assert.ok(await page.locator('#brandName').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1));
          assert.equal(await page.locator('.page-intro p').textContent(),language==='ja'?config.descriptionJa:config.description);
          for(const id of ['copyButton','downloadButton','sampleButton','clearButton']){
            const button=page.locator('#'+id);
            assert.equal(await button.locator('svg[aria-hidden="true"]').count(),1);
            assert.ok((await button.locator('span[data-i18n]').textContent()).trim());
            const bounds=await button.boundingBox();
            assert.ok(bounds.height>=44,[engine,width,language,id,'height:',bounds.height].join(' '));
          }
          if(width<=520){
            const copy=await page.locator('#copyButton').boundingBox(),download=await page.locator('#downloadButton').boundingBox(),sample=await page.locator('#sampleButton').boundingBox(),clear=await page.locator('#clearButton').boundingBox();
            assert.ok(Math.abs(copy.y-download.y)<1);
            assert.ok(Math.abs(sample.y-clear.y)<1);
            assert.ok(sample.y>copy.y);
            assert.ok(Math.abs(copy.width-download.width)<1);
            for(const label of await page.locator('.toolbar-actions button > span').all()){
              assert.ok(await label.evaluate(e=>e.getBoundingClientRect().height<=parseFloat(getComputedStyle(e).lineHeight)+1),'keep short mobile actions on one line');
            }
            if(language==='ja' && config.nameJa==='単一HTMLアプリ スターター'){
              const fits=await page.locator('#brandName').evaluate(e=>{
                const range=document.createRange();
                range.setStart(e.firstChild,0);
                range.setEnd(e.firstChild,e.textContent.indexOf(' '));
                return range.getBoundingClientRect().height < parseFloat(getComputedStyle(e).lineHeight)*1.7;
              });
              assert.ok(fits,'wrap the starter title at the space, not inside アプリ');
            }
          }
          assert.equal(await page.locator('.brand-name').evaluate(e=>getComputedStyle(e).fontSize),font);
          assert.equal(await page.locator('.local-badge').isVisible(),width>820);
          assert.equal(await page.locator('body > footer').isVisible(),width>820);
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          await checkHelp(page,language);
        }
        await page.reload();assert.equal(await page.locator('#editor').inputValue(),'');
        assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
        await page.goto(pathToFileURL(path.resolve(__dirname,'../dist/index.self-extract.html')).href);
        await page.locator('#editor').waitFor({timeout:20000});
        await checkShell(page);
        assert.ok(await page.locator('#editor').isVisible());
        await checkHelp(page,await page.locator('html').getAttribute('lang'));
        assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
      }finally{await context.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
