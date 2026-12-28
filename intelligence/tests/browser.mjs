import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=process.env.WG_BROWSER==='webkit'?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const page=await browser.newPage();const errors=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));
page.context().on('request',r=>requests.push({url:r.url(),method:r.method(),body:r.postData()}));
const base='http://127.0.0.1:8081/prototype/';
const out='docs/visual-review/wg-004';
if(process.env.QA_SCREENSHOTS)await mkdir(out,{recursive:true});
const shot=async n=>{if(process.env.QA_SCREENSHOTS)await page.screenshot({path:out+'/'+n+'.png',fullPage:true})};
const click=a=>page.locator('[data-do="'+a+'"]').click();
const widths=[320,375,390,768,1024,1440];
for(const width of widths){
 await page.setViewportSize({width,height:900});
 for(const route of ['catalog','brands','detail:demo-1','compare','chooser']){
  await page.goto(base+'#'+route);await page.locator('main h1').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+' '+route);
  if([390,1440].includes(width))await shot(route.replace(':','-')+'-'+width);
 }
}
for(const [path,title] of [['thuisbatterijen/','Thuisbatterijen'],['thuisbatterijen/merken/','Merken'],['thuisbatterijen/demo-1/demo-q1/','Demo Q1'],['thuisbatterijen/vergelijken/','Technische vergelijking'],['thuisbatterijen/keuzehulp/','Aansluiting'],['offertecheck/','Jouw offertes']]){
 await page.goto(base+path);await page.locator('h1').filter({hasText:title}).waitFor();
}
await page.goto(base+'#catalog');
await page.locator('[data-search]').fill('Demo 2');assert.equal(await page.locator('.product').count(),1);
await click('clear-filters');await page.locator('[data-filter=usable]').fill('8');await page.locator('[data-filter=usable]').blur();
assert.equal(await page.locator('.product').count(),3);
await click('clear-filters');await click('pick-demo-1');await click('pick-demo-2');await click('compare');await page.locator('h1').filter({hasText:'Technische vergelijking'}).waitFor();
assert.equal(await page.locator('thead th').count(),3);
for(const w of [390,1440]){await page.setViewportSize({width:w,height:900});await shot('comparison-filled-'+w)}
await page.goto(base+'#chooser');
for(let i=0;i<3;i++){await click('choice-Weet ik niet');await click('choice-next')}
assert.match(await page.locator('main').innerText(),/Onvoldoende/);
for(const count of [1,2,5]){
 await page.goto(base+'#offer');
 await page.locator('#local-files').setInputFiles(Array(count).fill('engine/fixtures/demo-identification.pdf'));
 await page.waitForFunction(()=>!document.querySelector('[data-do="cancel-processing"]')&&document.querySelector('.file'),null,{timeout:120000});
 for(const a of ['next','next','out','next'])await click(a);
 assert.equal(await page.locator('[data-identify]').count(),count);
 assert.match(await page.locator('[data-identify="0"] option').nth(1).innerText(),/exact/);
 await page.locator('[data-identify="0"]').selectOption('demo-1');
 if(count===1)for(const w of [390,1440]){await page.setViewportSize({width:w,height:900});await shot('identification-'+w)}
 await page.locator('[data-field-key=totalIncl]').first().fill('€ 7.999,00');await page.locator('[data-field-key=totalIncl]').first().blur();
 await click('next');assert.match(await page.locator('main').innerText(),/Demo Q1/);
 await click('next');assert.match(await page.locator('main').innerText(),/7.999,00/);
 if(count===1)await shot('recognition-report');
 await click('reset');
}
assert.ok(requests.every(r=>r.url.startsWith('http://127.0.0.1:8081/')||r.url.startsWith('blob:http://127.0.0.1:8081/')));
assert.ok(requests.every(r=>r.method==='GET'&&!r.body&&!new URL(r.url).search));
if(process.env.WG_PRIVATE_DIR){
 const password=(await readFile(process.env.WG_PRIVATE_DIR+'/login.txt','utf8')).trim();
 await page.goto('http://127.0.0.1:8082/admin/intelligence');
 const unauth=await page.evaluate(async()=> (await fetch('/intelligence/api',{credentials:'omit'})).status);assert.equal(unauth,401);
 await page.locator('[name=username]').fill('demo');await page.locator('[name=password]').fill(password);
 await page.locator('#login button').click();await page.locator('#workspace').waitFor({state:'visible'});
 const security=await page.evaluate(async()=>{
  const session=await (await fetch('/api/?action=session')).json();
  const bad=await fetch('/intelligence/api',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':'wrong'},body:JSON.stringify({action:'release'})});
  const draft=await fetch('/intelligence/api',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:JSON.stringify({action:'draft',type:'brand',record:{id:'xss-'+crypto.randomUUID(),name:'<img src=x onerror=alert(1)>'}})});
  return {bad:bad.status,draft:draft.status};
 });
 assert.equal(security.bad,403);assert.equal(security.draft,200);
 if(process.env.QA_SCREENSHOTS){
  for(const w of [390,1440]){
   await page.setViewportSize({width:w,height:900});
   for(const [id,label] of [['reviews','review-queue'],['prices','price-management'],['releases','release-management']]){
    await page.locator('#'+id).screenshot({path:out+'/'+label+'-'+w+'.png'});
   }
  }
 }
 await page.locator('[name=decision]').selectOption('approved');await page.locator('[name=reason]').fill('Synthetische controle');await page.locator('#review-form button').click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('vastgelegd'));
 page.once('dialog',d=>d.accept());await page.locator('#publish').click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('vastgelegd'));
 await page.locator('#release-select').selectOption('synthetic-v1');
 page.once('dialog',d=>d.accept());await page.locator('#rollback').click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('vastgelegd'));
}
assert.deepEqual(errors,[]);
await browser.close();
console.log('WG-004 browser PASS',process.env.WG_BROWSER||'chromium',widths);
