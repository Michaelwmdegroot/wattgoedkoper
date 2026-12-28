import assert from 'node:assert/strict';
import {cases} from './fixtures.mjs';
import {extended} from './extended-fixtures.mjs';
import {writeFile} from 'node:fs/promises';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=process.env.WG_BROWSER==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const page=await browser.newPage();const requests=[],errors=[];
page.context().on('request',r=>requests.push({url:r.url(),method:r.method(),body:r.postData()}));
page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:8081/engine/');
const results=[];const counts={correct:0,incorrect:0,expectedUnknown:0,missed:0,conflicts:0};
const byField={};
function record(key,kind){byField[key]??={correct:0,incorrect:0,expectedUnknown:0,missed:0,conflicts:0};byField[key][kind]++}
for(const [name,,expected] of cases){
 const result=await page.evaluate(async name=>{
  const {processFile,cleanup}=await import('/engine/process.mjs');
  const blob=await (await fetch('./fixtures/'+name+'.pdf')).blob();
  const r=await processFile(new File([blob],name+'.pdf',{type:'application/pdf'}));await cleanup();return r;
 },name);
 for(const [key,value] of Object.entries(expected)){
  const actual=result.offer.fields[key].value;
  const kind=actual===value?'correct':actual===null?'missed':'incorrect';counts[kind]++;record('pdf-text:'+key,kind);
  assert.equal(actual,value,name+' '+key);
 }
 if(name==='conflict'){assert.equal(result.offer.fields.usableCapacity.status,'conflict');counts.conflicts++}
 if(name==='missing'){assert.equal(result.offer.fields.usableCapacity.status,'unknown');counts.expectedUnknown++}
 results.push({name,...result.metrics});
}
for(const f of extended){
 const result=await page.evaluate(async name=>{
  const {processFile,cleanup}=await import('/engine/process.mjs');
  const blob=await (await fetch('./fixtures/'+name+'.pdf')).blob();
  const r=await processFile(new File([blob],name+'.pdf'));await cleanup();return r;
 },f.name);
 const fields=result.offer.fields;
 assert.equal(fields.usableCapacity.value,f.conflict?null:f.capacity,f.name);
 if(f.conflict)assert.equal(fields.usableCapacity.status,'conflict');
 assert.equal(fields.inverterPower.value,f.power,f.name);
 assert.equal(fields.totalIncl.value,f.cents,f.name);
 const expected={usableCapacity:f.conflict?null:f.capacity,inverterPower:f.power,totalIncl:f.cents,...f.common};
 for(const [key,field] of Object.entries(fields)){
  if(key in expected){
   const kind=key==='usableCapacity'&&f.conflict?'conflicts':field.value===expected[key]?'correct':field.value===null?'missed':'incorrect';
   counts[kind]++;record('multi-pdf:'+key,kind);assert.equal(field.value,expected[key],f.name+' '+key);
  }else{
   assert.equal(field.value,null,'Onverwacht veld '+f.name+' '+key);
   counts.expectedUnknown++;record('multi-pdf:'+key,'expectedUnknown');
  }
 }
 for(const k of f.expectedUnknown)assert.equal(fields[k].value,null,f.name+' '+k);
 for(const text of f.forbidden)assert.ok(!JSON.stringify(fields).includes(text));
 results.push({name:f.name,...result.metrics});
}
for(const name of ['nl-scan.pdf','nl.jpg','nl.png']){
 const r=await page.evaluate(async name=>{
  const {processFile,cleanup}=await import('/engine/process.mjs');
  const blob=await (await fetch('./fixtures/'+name)).blob();
  const r=await processFile(new File([blob],name));await cleanup();return r;
 },name);
 assert.equal(r.metrics.methods[0],'ocr');assert.equal(r.offer.fields.usableCapacity.value,9,name);
 results.push({name,...r.metrics});
}
assert.deepEqual(errors,[]);
const invalid=await page.evaluate(async()=>{
 const {processFile}=await import('/engine/process.mjs');
 const files=[new File([],'empty.pdf'),new File(['not a PDF'],'fake.pdf'),new File(['x'],'bad.exe'),new File([new Uint8Array(10*1024**2+1)],'large.pdf')];
 return Promise.all(files.map(async f=>{try{await processFile(f);return false}catch{return true}}));
});
assert.ok(invalid.every(Boolean));
await page.locator('#files').setInputFiles(['engine/fixtures/nl.pdf','engine/fixtures/price.pdf','engine/fixtures/nl.png','engine/fixtures/nl.jpg','engine/fixtures/nl-scan.pdf']);
await page.waitForFunction(()=>document.querySelectorAll('#list .file').length===5&&document.querySelector('#status').textContent.includes('Analyse beschikbaar'),null,{timeout:120000}).catch(()=>{});
await page.waitForFunction(()=>document.querySelectorAll('#review .panel').length===5,null,{timeout:120000});
const technicalPrice=page.locator('#review label').filter({hasText:'totalIncl'}).locator('input').first();
await technicalPrice.fill('€ 7.999,00');await technicalPrice.blur();
assert.match(await page.locator('#report').innerText(),/7.999,00/);
if(process.env.QA_OUTPUT)await page.screenshot({path:'docs/visual-review/wg-003-desktop.png',fullPage:true});
await page.setViewportSize({width:390,height:844});
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
if(process.env.QA_OUTPUT)await page.screenshot({path:'docs/visual-review/wg-003-mobile.png',fullPage:true});
await page.locator('#reset').click();assert.equal(await page.locator('#review .panel').count(),0);
await page.goto('http://127.0.0.1:8081/prototype/');
await page.locator('#local-files').setInputFiles('engine/fixtures/offer-2.pdf');
await page.waitForFunction(()=>document.querySelector('[data-do="next"]')&&!document.querySelector('[data-do="cancel-processing"]'));
const action=async a=>page.locator('[data-do="'+a+'"]').click();
await action('next');await action('next');await action('out');await action('next');
await page.locator('[data-field-key="totalIncl"]').fill('€ 7.999,00');
await page.locator('[data-field-key="totalIncl"]').blur();
if(process.env.QA_OUTPUT)await page.screenshot({path:'docs/visual-review/wg-003.1-review-mobile.png',fullPage:true});
await action('next');assert.match(await page.locator('main').innerText(),/7.999,00/);
if(process.env.QA_OUTPUT){await page.setViewportSize({width:1440,height:900});await page.screenshot({path:'docs/visual-review/wg-003.1-report-desktop.png',fullPage:true})}
await action('next');assert.match(await page.locator('main').innerText(),/7.999,00/);
await action('reset');
const cancelled=await page.evaluate(async()=>{
 const {processFile}=await import('../engine/process.mjs');
 const blob=await (await fetch('../engine/fixtures/nl-scan.pdf')).blob();
 const controller=new AbortController();
 const job=processFile(new File([blob],'scan.pdf'),()=>{},controller.signal);
 controller.abort();
 try{await job;return false}catch{return true}
});
assert.ok(cancelled);
await page.evaluate(async()=>{
 const blob=await (await fetch('../engine/fixtures/nl-scan.pdf')).blob();
 const dt=new DataTransfer();dt.items.add(new File([blob],'scan.pdf'));
 const picker=document.querySelector('#local-files');picker.files=dt.files;picker.dispatchEvent(new Event('change',{bubbles:true}));
 document.querySelector('[data-do="reset"]').click();
});
await page.waitForTimeout(500);
assert.equal(await page.locator('[data-doc]').count(),0);
assert.equal(await page.locator('.file').count(),0);
// Real PDF failures, per-page fallback, and early page limits.
const special=await page.evaluate(async()=>{
 const {processFile,cleanup}=await import('/engine/process.mjs');
 const out={};
 for(const name of ['encrypted','corrupt','over-pages','mixed','partial']){
  const blob=await (await fetch('../engine/fixtures/'+name+'.pdf')).blob();
  try{
   const r=await processFile(new File([blob],name+'.pdf'));
   out[name]={partial:r.partial,methods:r.metrics.methods,pages:r.metrics.pages};
  }catch(e){out[name]={error:e.message}}
  await cleanup();
 }
 const blob=await (await fetch('../engine/fixtures/mixed.pdf')).blob();
 try{await processFile(new File([blob],'mixed.pdf'),()=>{},undefined,1);out.budget='unexpected'}catch(e){out.budget=e.message}
 return out;
});
assert.match(special.encrypted.error,/Wachtwoord/);
assert.match(special.corrupt.error,/Onleesbare/);
assert.match(special['over-pages'].error,/20/);
assert.deepEqual(special.mixed.methods,['pdf-text','ocr']);
assert.equal(special.partial.partial,true);
assert.match(special.budget,/paginalimiet/);
// Interrupt the real worker at initialization and recognition, then process again.
const lifecycle=await page.evaluate(async()=>{
 const {processFile,cleanup}=await import('/engine/process.mjs');
 const blob=await (await fetch('../engine/fixtures/nl.png')).blob();
 const NativeWorker=window.Worker;const results=[];
 try{
  for(const phase of ['init','recognize']){
   const controller=new AbortController();let started=0,terminated=0;
   window.Worker=class extends NativeWorker{
    constructor(...args){super(...args);started++}
    postMessage(data,...args){super.postMessage(data,...args);if(data.type===phase)setTimeout(()=>controller.abort(),10)}
    terminate(){terminated++;return super.terminate()}
   };
   let cancelled=false;
   try{await processFile(new File([blob],'scan.png'),()=>{},controller.signal)}catch(e){cancelled=/Geannuleerd/.test(e.message)}
   await cleanup();results.push({phase,started,terminated,cancelled});
  }
 }finally{window.Worker=NativeWorker;await cleanup()}
 const r=await processFile(new File([blob],'scan.png'));await cleanup();
 return {results,recovered:r.metrics.methods};
});
for(const r of lifecycle.results){assert.ok(r.started>0&&r.terminated>0&&r.cancelled,JSON.stringify(r))}
assert.deepEqual(lifecycle.recovered,['ocr']);
results.push({name:'special-pdf-and-worker-lifecycle',special,lifecycle});
await page.goto('http://127.0.0.1:8081/prototype/');
await page.locator('#local-files').setInputFiles('engine/fixtures/offer-2.pdf');
await page.waitForFunction(()=>!document.querySelector('[data-do="cancel-processing"]')&&document.querySelector('.file'));
for(const a of ['next','next','out','next'])await action(a);
const price=page.locator('[data-field-key="totalIncl"]');
await price.fill('');await price.blur();
assert.equal(await price.inputValue(),'');
await action('next');
const priceRow=page.locator('tr').filter({has:page.locator('th').filter({hasText:'Totaal incl. btw'})});
assert.match(await priceRow.innerText(),/Onbekend/);
await action('back');assert.equal(await price.inputValue(),'');
await action('next');await action('next');
assert.match(await priceRow.innerText(),/Onbekend/);
await page.evaluate(()=>{window.print=()=>{window.__printed=true}});await action('print');
assert.equal(await page.evaluate(()=>window.__printed),true);
assert.doesNotMatch(await priceRow.innerText(),/5.250|5250/);
await action('reset');
await page.locator('[data-do="manual"]').first().click();
await action('next');await action('next');await action('out');await action('next');
const manualPrice=page.locator('[data-field-key="totalIncl"]');
assert.equal(await manualPrice.inputValue(),'');
await manualPrice.fill('€ 7.999,00');await manualPrice.blur();
await action('next');assert.match(await priceRow.innerText(),/7.999,00/);
// Reset while a real OCR worker is initializing and start a fresh analysis.
await action('next');await action('reset');
await page.evaluate(async()=>{
 const blob=await (await fetch('/engine/fixtures/nl.png')).blob();
 const NativeWorker=window.Worker;
 window.__workerLifecycle={started:0,terminated:0};
 window.Worker=class extends NativeWorker{
  postMessage(data,...args){
   super.postMessage(data,...args);
   if(data.type==='init'){
    window.__workerLifecycle.started++;
    queueMicrotask(()=>document.querySelector('[data-do="reset"]').click());
   }
  }
  terminate(){window.__workerLifecycle.terminated++;return super.terminate()}
 };
 window.__restoreWorker=()=>{window.Worker=NativeWorker};
 const dt=new DataTransfer();dt.items.add(new File([blob],'scan.png'));
 const picker=document.querySelector('#local-files');picker.files=dt.files;picker.dispatchEvent(new Event('change',{bubbles:true}));
});
await page.waitForFunction(()=>window.__workerLifecycle.started>0&&window.__workerLifecycle.terminated>0);
await page.evaluate(()=>window.__restoreWorker());
await page.locator('#local-files').setInputFiles('engine/fixtures/nl.pdf');
await page.waitForFunction(()=>!document.querySelector('[data-do="cancel-processing"]')&&document.querySelectorAll('.file').length===1);
await page.waitForTimeout(300);
assert.equal(await page.locator('.file').count(),1);
assert.doesNotMatch(await page.locator('main').innerText(),/scan.png|Geannuleerd/);
for(const a of ['next','next','out','next','next','next'])await action(a);
await action('reset');
const storage=await page.evaluate(async()=>({local:localStorage.length,session:sessionStorage.length,databases:(await indexedDB.databases()).length,caches:(await caches.keys()).length,workers:(await navigator.serviceWorker.getRegistrations()).length}));
assert.deepEqual(storage,{local:0,session:0,databases:0,caches:0,workers:0});
const localBlobs=requests.filter(r=>/^blob:http:\/\/127\.0\.0\.1:8081\/[0-9a-f-]{36}$/.test(r.url));
const httpRequests=requests.filter(r=>!localBlobs.includes(r));
assert.deepEqual(httpRequests.filter(r=>!r.url.startsWith('http://127.0.0.1:8081/')||r.method!=='GET'||r.body),[]);
assert.ok(requests.every(r=>!new URL(r.url).search&&!r.url.includes('7.999')));
assert.deepEqual(errors,[]);
const report=JSON.stringify({results,counts,byField,httpRequests:httpRequests.length,localBlobReads:localBlobs.length,externalRequests:0},null,2);
if(process.env.QA_OUTPUT)await writeFile(process.env.QA_OUTPUT,report+'\n');
console.log(report);
await browser.close();
