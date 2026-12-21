'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const config=require('../app.config.json');
const url=pathToFileURL(path.resolve(__dirname,'../dist/index.html')).href;
async function checkUndoAndCopy(page) {
  const editor=page.locator('#editor'),sample=page.locator('#sampleButton'),clear=page.locator('#clearButton');
  const copy=page.locator('#copyButton'),message=page.locator('#appToastMessage'),undo=page.locator('#appToastAction');
  const original=await editor.inputValue();
  await sample.click();
  assert.notEqual(await editor.inputValue(),original);
  await sample.click();
  await undo.click();
  assert.equal(await editor.inputValue(),original,'repeating Use sample must keep the original Undo target');

  // Settle the native write only after the next user action, without OS permissions or sleeps.
  await page.evaluate(()=>{
    window.writes=[];
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:()=>new Promise((resolve,reject)=>window.writes.push({resolve,reject}))
    }});
    document.execCommand=()=>false;
  });
  const settle=(outcome,index=0)=>page.evaluate(([outcome,index])=>{
    window.writes.splice(index,1)[0][outcome]();
  },[outcome,index]);

  for(const outcome of ['resolve','reject']){
    await copy.click();
    await clear.click();
    await clear.click();
    const cleared=await message.textContent();
    await page.locator('#outputFilename').focus();
    await settle(outcome);
    assert.equal(await message.textContent(),cleared,'a stale clipboard result replaced Clear');
    assert.ok(await undo.isVisible());
    assert.equal(await page.evaluate(()=>document.activeElement.id),'outputFilename');
    await undo.click();
    assert.equal(await editor.inputValue(),original);
  }

  await sample.click();
  const restored=await message.textContent();
  await copy.press('Enter');
  await copy.press('Enter');
  await settle('resolve',1);
  const copied=await message.textContent();
  assert.match(copied,/コピーしました|copied/i);
  assert.ok(copied.includes(restored),'keep the Undo target clear alongside Copy feedback');
  await settle('reject');
  assert.equal(await message.textContent(),copied,'a superseded copy replaced a newer result');
  assert.ok(await undo.isVisible());
  await undo.click();
  assert.equal(await editor.inputValue(),original);

  await sample.click();
  await copy.press('Enter');
  await settle('reject');
  assert.match(await message.textContent(),/コピーできません|could not copy/i);
  assert.ok(await undo.isVisible(),'a current copy failure must not discard Undo');
  await copy.click();
  const waiting=page.waitForEvent('download');
  await page.locator('#downloadButton').click();
  await waiting;
  const downloaded=await message.textContent();
  assert.match(downloaded,/ダウンロード|download/i);
  await settle('resolve');
  assert.equal(await message.textContent(),downloaded,'a late copy replaced Download feedback');
  assert.ok(await undo.isVisible());
  await undo.click();
  assert.equal(await editor.inputValue(),original);
  // A denied write after focus moved must not even briefly focus/select the editor.
  await copy.press('Enter');
  await page.locator('#outputFilename').focus();
  await editor.evaluate(e=>e.addEventListener('focus',()=>{e.dataset.refocused='yes';},{once:true}));
  await settle('reject');
  assert.equal(await editor.getAttribute('data-refocused'),null);
  assert.match(await message.textContent(),/コピーできません|could not copy/i);

  // Copying and switching languages do not start a new Undo window.
  await page.clock.install();
  await sample.click();
  await page.clock.fastForward(2000);
  await copy.click();
  await settle('resolve');
  await page.locator('#languageButton').click();
  assert.equal(await undo.textContent(),'Undo');
  assert.match(await message.textContent(),/sample/i);
  await page.clock.fastForward(1500);
  assert.ok(!(await undo.isVisible()),'reporting Copy should not extend Undo');
  assert.match(await message.textContent(),/copied/i);
  assert.ok(await page.locator('#appToast.show').isVisible());
}

(async()=>{
 if(config.slug!=='single-html-app-starter')return;
 const browser=await require('playwright')[process.env.BK_BROWSER||'chromium'].launch();
 try {
  for(const mode of ['normal','storage-denied','invalid-language','clipboard-denied','undo','undo-self-extract']){
   const context=await browser.newContext({locale:'ja-JP',acceptDownloads:true,viewport:{width:390,height:844}});
   try {
    if(mode==='storage-denied')await context.addInitScript(()=>{Storage.prototype.setItem=function(){throw new Error('QuotaExceededError');};});
    if(mode==='invalid-language')await context.addInitScript(slug=>{try{localStorage.setItem(slug+':language','corrupt-value');}catch{}},config.slug);
    if(mode==='clipboard-denied')await context.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('denied');}}});document.execCommand=()=>{throw new Error('denied');};});
    const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/i.test(r.url()))requests.push(r.url());});
    await page.goto(mode==='undo-self-extract'?new URL('index.self-extract.html',url).href:url);const editor=page.locator('#editor'),status=page.locator('#saveStatus'),undo=page.locator('#appToastAction');await editor.waitFor();
    await editor.fill('日本語 test 🐈');assert.equal(await page.locator('#characterCount').textContent(),'10');
    if(mode==='storage-denied'){assert.match(await status.textContent(),/保存できません|unavailable/i);await page.locator('#languageButton').click();assert.match(await status.textContent(),/保存できません|unavailable/i);}
    if(mode==='invalid-language')assert.ok(['ja','en'].includes(await page.locator('html').getAttribute('lang')));
    if(mode==='clipboard-denied'){await page.locator('#copyButton').click();assert.match(await page.locator('#appToastMessage').textContent(),/コピーできません|could not copy/i);}
    if(mode.startsWith('undo'))await checkUndoAndCopy(page);
    if(mode==='normal'){
     await page.locator('#clearButton').click();assert.equal(await editor.inputValue(),'');await undo.click();assert.equal(await editor.inputValue(),'日本語 test 🐈');
     await page.locator('#clearButton').click();await editor.fill('newer edit');assert.ok(!(await undo.isVisible()));assert.equal(await editor.inputValue(),'newer edit');
     await page.locator('#sampleButton').click();await editor.fill('latest');assert.ok(!(await undo.isVisible()));
     const filename=page.locator('#outputFilename');await filename.fill('CON.bad:report.txt');
     const waiting=page.waitForEvent('download');await page.locator('#downloadButton').click();const download=await waiting;
     assert.equal(download.suggestedFilename(),'CON-file.bad-report.txt');assert.equal(await fs.readFile(await download.path(),'utf8'),'latest');
     await page.reload();assert.equal(await editor.inputValue(),'latest');
     await page.locator('#helpButton').focus();await page.keyboard.press('Enter');assert.ok(await page.locator('#helpDialog').isVisible());await page.keyboard.press('Escape');assert.ok(!(await page.locator('#helpDialog').isVisible()));
     await editor.fill('x'.repeat(100000));assert.equal((await page.locator('#characterCount').textContent()).replace(/[^0-9]/g,''),'100000');
    }
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
   }finally{await context.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
