import assert from 'node:assert/strict';
import {cases} from './fixtures.mjs';
import {writeFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const page=await browser.newPage();const requests=[],errors=[];
page.on('request',r=>requests.push({url:r.url(),method:r.method(),body:r.postData()}));
page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8081/engine/');
const results=[];const counts={correct:0,incorrect:0,expectedUnknown:0,missed:0,conflicts:0};
for(const [name,,expected] of cases){
 const result=await page.evaluate(async name=>{
  const {processFile,cleanup}=await import('./process.mjs');
  const blob=await (await fetch('./fixtures/'+name+'.pdf')).blob();
  const r=await processFile(new File([blob],name+'.pdf',{type:'application/pdf'}));await cleanup();return r;
 },name);
 for(const [key,value] of Object.entries(expected)){
  const actual=result.offer.fields[key].value;
  if(actual===value)counts.correct++;else if(actual===null)counts.missed++;else counts.incorrect++;
  assert.equal(actual,value,name+' '+key);
 }
 if(name==='conflict'){assert.equal(result.offer.fields.usableCapacity.status,'conflict');counts.conflicts++}
 if(name==='missing'){assert.equal(result.offer.fields.usableCapacity.status,'unknown');counts.expectedUnknown++}
 results.push({name,ms:result.metrics.ms,methods:result.metrics.methods});
}
for(const name of ['nl-scan.pdf','nl.jpg','nl.png']){
 const r=await page.evaluate(async name=>{
  const {processFile,cleanup}=await import('./process.mjs');
  const blob=await (await fetch('./fixtures/'+name)).blob();
  const r=await processFile(new File([blob],name));await cleanup();return r;
 },name);
 assert.equal(r.metrics.methods[0],'ocr');assert.equal(r.offer.fields.usableCapacity.value,9,name);
 results.push({name,ms:r.metrics.ms,methods:r.metrics.methods});
}
assert.deepEqual(errors,[]);
await page.locator('#files').setInputFiles(['engine/fixtures/nl.pdf','engine/fixtures/price.pdf','engine/fixtures/nl.png','engine/fixtures/nl.jpg','engine/fixtures/nl-scan.pdf']);
await page.waitForFunction(()=>document.querySelectorAll('#list .file').length===5&&document.querySelector('#status').textContent.includes('Analyse beschikbaar'),null,{timeout:120000}).catch(()=>{});
await page.waitForFunction(()=>document.querySelectorAll('#review .panel').length===5,null,{timeout:120000});
await page.locator('#review input').first().fill('Gecorrigeerde demo');
await page.locator('#review input').first().blur();
assert.match(await page.locator('#report').innerText(),/Gecorrigeerde demo/);
if(process.env.QA_OUTPUT)await page.screenshot({path:'docs/visual-review/wg-003-desktop.png',fullPage:true});
await page.setViewportSize({width:390,height:844});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
if(process.env.QA_OUTPUT)await page.screenshot({path:'docs/visual-review/wg-003-mobile.png',fullPage:true});
await page.locator('#reset').click();assert.equal(await page.locator('#review .panel').count(),0);
assert.ok(requests.every(r=>r.url.startsWith('http://127.0.0.1:8081/')&&r.method==='GET'&&!r.body));
const report=JSON.stringify({results,counts,requests:requests.length,externalRequests:0},null,2);
if(process.env.QA_OUTPUT)await writeFile(process.env.QA_OUTPUT,report+'\n');
console.log(report);
await browser.close();
