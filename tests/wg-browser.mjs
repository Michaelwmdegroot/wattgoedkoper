import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import { mkdir } from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const base='http://127.0.0.1:8081/prototype/';
const out='docs/visual-review/wg-002.5';
await mkdir(out,{recursive:true});
const page=await browser.newPage();
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const click=async a=>page.locator(`[data-do="${a}"]`).click();
const shot=async n=>page.screenshot({path:`${out}/${n}.png`,fullPage:true});
for(const width of [320,375,390,768,1024,1440]){
 await page.setViewportSize({width,height:900});await page.goto(base);
 for(const route of ['home','offer','catalog','chooser','admin']){
  await page.goto(base+'#'+route);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,`overflow ${width} ${route}`);
 }
}
for(const width of [390,1440]){
 await page.setViewportSize({width,height:900});await page.goto(base);await shot('home-'+width);
 await click('add');await shot('upload-'+width);
 for(let i=0;i<4;i++)await click('add');
 await click('add');assert.match(await page.locator('[role=status]').innerText(),/vijf/);await shot('five-'+width);
 await click('next');await shot('situation-'+width);await click('next');
 await page.locator('#consent').check();await shot('optin-'+width);
 for(const k of ['name','email','phone'])await page.locator(`[data-group=contact][data-key="${k}"]`).fill(k==='email'?'demo@example.com':'demo');
 await click('next');await shot('analysis-'+width);await click('next');
 await page.locator('[data-group=edit]').first().fill('Gecorrigeerd demo');
 await shot('control-'+width);await click('next');
 assert.equal(await page.locator('thead th').count(),6);
 assert.match(await page.locator('table').innerText(),/Gecorrigeerd demo/);await shot('dashboard-'+width);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await click('next');assert.match(await page.locator('main').innerText(),/Gecorrigeerd demo/);await shot('report-'+width);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await click('reset');assert.equal(await page.locator('.file').count(),0);
 await page.goto(base+'#catalog');await shot('catalog-'+width);
 await click('detail-hyxi-q9');await shot('detail-'+width);await click('pick-hyxi-q9');await click('compare');await shot('compare-'+width);
 await page.goto(base+'#chooser');await shot('chooser-'+width);
 for(let i=0;i<3;i++){await click('choice-Weet ik niet');await click('choice-next')}
 assert.match(await page.locator('main').innerText(),/Onvoldoende/);await shot('choice-result-'+width);
 await page.goto(base+'#admin');await shot('admin-'+width);
}
assert.deepEqual(errors,[]);
for(const count of [1,2]){
 await page.goto(base);await page.goto(base+'#offer');
 for(let i=0;i<count;i++)await click('add');
 await click('next');await click('next');await click('out');await click('next');await click('next');
 assert.equal(await page.locator('thead th').count(),count+1);
 await click('next');assert.match(await page.locator('main').innerText(),/Alle offertes/);
 await click('reset');
}
await click('manual');await click('next');await click('next');await click('out');await click('next');await click('next');
assert.equal(await page.locator('thead th').count(),2);await click('next');await click('reset');
await click('unreadable');await click('next');await click('next');await click('out');await click('next');await click('next');
assert.match(await page.locator('main').innerText(),/Beperkte analyse/);await shot('unreadable');
await page.goto(base+'#catalog');await page.locator('[data-search]').fill('no-match');
assert.match(await page.locator('main').innerText(),/Geen resultaten/);
await page.goto(base);await click('add');await click('manual');
await click('next');await click('next');await page.locator('#consent').check();
for(const k of ['name','email','phone'])await page.locator(`[data-group=contact][data-key="${k}"]`).fill(k==='email'?'demo@example.com':'demo');
await click('next');
const ref=(await page.locator('[role=status]').innerText()).match(/WG-DEMO-[A-F0-9]+/)[0];
await click('back');await click('next');
assert.match(await page.locator('[role=status]').innerText(),new RegExp(ref));
await click('back');await page.locator('#consent').uncheck();await click('next');
assert.equal(await page.locator('[role=status]').count(),0);
await click('next');await click('next');
assert.match(await page.locator('table').innerText(),/Handmatig opgegeven/);
await click('next');await click('reset');
await click('add');await click('next');await click('next');await page.locator('#consent').check();
for(const k of ['name','email','phone'])await page.locator(`[data-group=contact][data-key="${k}"]`).fill(k==='email'?'demo@example.com':'demo');
await click('next');assert.doesNotMatch(await page.locator('[role=status]').innerText(),new RegExp(ref));
assert.deepEqual(errors,[]);
await browser.close();
console.log('Browserinteracties en overflowcontroles geslaagd.');
