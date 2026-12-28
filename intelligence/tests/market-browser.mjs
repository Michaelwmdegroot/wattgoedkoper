import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await (process.env.WG_BROWSER==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true}));
try{
 for(const width of [320,375,390,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8081/'))remote.push(r.url())});
  await page.goto('http://127.0.0.1:8081/prototype/#market-review');
  await page.getByRole('heading',{name:'Marktgegevens ter beoordeling'}).waitFor();
  await page.getByText('AlphaESS · SMILE-G3-BAT-3.8S',{exact:true}).waitFor();
  assert.ok(await page.getByText('€ 3.550,00',{exact:false}).count());
  await page.locator('[data-market-file]').setInputFiles(fileURLToPath(new URL('../fixtures/source-recognition.pdf',import.meta.url)));
  await page.getByText('AlphaESS · SMILE-G3-BAT-4.5S · source-candidate · onbevestigd',{exact:true}).waitFor();
  await page.locator('[data-market-action="detail"][data-id="0"]').click();
  await page.getByText('Bronreview · geen vrijgegeven configuratie of aanbod').waitFor();
  await page.locator('[data-market-action="pick"]').click();
  await page.locator('[data-market-action="compare"]').click();
  await page.getByRole('heading',{name:'Vergelijk brongegevens'}).waitFor();
  await page.locator('[data-market-action="back"]').click();
  await page.locator('[data-market-search]').fill('HYXI');
  assert.equal(await page.getByText('AlphaESS · SMILE-G3-BAT-3.8S',{exact:true}).count(),0);
  assert.ok(await page.getByText('HYXI · BAT-Q9',{exact:true}).count());
  await page.locator('[data-market-search]').fill('');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.QA_SCREENSHOTS&&[390,1440].includes(width)){
   const dir='docs/visual-review/wg-004.1';await mkdir(dir,{recursive:true});
   await page.screenshot({path:dir+'/market-review-'+width+'.png'});
  }
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);await page.close();
 }
 console.log('PASS market review',process.env.WG_BROWSER||'chromium');
}finally{await browser.close()}
