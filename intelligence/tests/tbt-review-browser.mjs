import assert from 'node:assert/strict';
import {mkdir,realpath} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await (process.env.WG_BROWSER==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true}));
try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8081/'))remote.push(r.url())});
  await page.goto('http://127.0.0.1:8081/intelligence/tbt-review/');
  await page.getByText('111 bronwaarnemingen',{exact:false}).waitFor();
  await page.getByText('66 gestructureerde concepten',{exact:false}).waitFor();
  if(process.env.WG_PRIVATE_REVIEW_SHOTS&&[390,1440].includes(width)){
   const dir=await realpath(process.env.WG_PRIVATE_REVIEW_SHOTS);
   const root=await realpath(process.cwd());
   assert.ok(dir!==root&&!dir.startsWith(root+sep),'Screenshots must stay outside repository');
   await page.screenshot({path:resolve(dir,'tbt-review-'+width+'.png')});
  }
  assert.equal(await page.locator('#candidates article').count(),3);
  assert.equal(await page.locator('#candidates').getByText('TBT AURA-releasepredicate geslaagd, inclusief fingerprint.').count(),1);
  assert.equal(await page.locator('#candidates').getByText('Gestructureerd concept · technische en commerciële beoordeling vereist').count(),2);
  assert.equal(await page.locator('#rows details').count(),111);
  await page.locator('#brand').selectOption({label:'AlphaESS'});
  assert.equal(await page.locator('#rows details').count(),33);
  await page.locator('#query').fill('93');
  assert.equal(await page.locator('#rows details').count(),1);
  await page.locator('#rows summary').first().click();
  assert.ok(await page.locator('#rows details').first().getAttribute('open')!==null);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);await page.close();
 }
 console.log('PASS private TBT review',process.env.WG_BROWSER||'chromium');
}finally{await browser.close()}
