import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await (process.env.WG_BROWSER==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROME_PATH||undefined}));
const base='http://127.0.0.1:8081';
try{
 for(const width of [320,390,768,1024,1440]){
  const page=await browser.newPage({viewport:{width,height:900}}),errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith(base+'/'))remote.push(r.url())});
  await page.goto(base+'/comparison/review.html');
  for(const [scenario,phrase] of [['attractive','Lijkt aantrekkelijk'],['equivalent','Een goedkoper technisch gelijkwaardig'],['different','Een goedkoper alternatief heeft andere'],['missing','Onvoldoende betrouwbare informatie'],['expert','Een technische beoordeling is nodig']]){
   await page.locator('#scenario').selectOption(scenario);
   await page.locator('#count').selectOption('5');
   await page.getByText(phrase,{exact:false}).first().waitFor();
   assert.equal(await page.locator('.comparison-result article').count(),5);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width+' '+scenario);
   if(process.env.WG_COMPARISON_SHOTS&&[390,1440].includes(width)&&['attractive','missing'].includes(scenario)){
    await mkdir('docs/visual-review/wg-005',{recursive:true});
    await page.screenshot({path:'docs/visual-review/wg-005/'+scenario+'-'+width+'.png',fullPage:true});
   }
  }
  await page.locator('#scenario').selectOption('equivalent');
  await page.locator('#count').selectOption('2');
  await page.getByLabel('Bruikbare capaciteit (kWh)').fill('8');
  await page.getByLabel('Bruikbare capaciteit (kWh)').blur();
  await page.getByText('Een technische beoordeling is nodig',{exact:false}).first().waitFor();
  if(process.env.WG_COMPARISON_SHOTS&&[390,1440].includes(width)){
   await mkdir('docs/visual-review/wg-005',{recursive:true});
   await page.screenshot({path:'docs/visual-review/wg-005/review-'+width+'.png',fullPage:true});
  }
  await page.goto(base+'/comparison/concepts.html');
  await page.getByText('66 concepten',{exact:false}).waitFor();
  await page.locator('#choices input').nth(0).check();await page.locator('#choices input').nth(1).check();
  assert.equal(await page.locator('#comparison thead th').count(),3);
  assert.match(await page.locator('#comparison').innerText(),/niet vrijgegeven/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'concept overflow '+width);
  await page.goto(base+'/prototype/#offer');
  await page.locator('#local-files').setInputFiles(['engine/fixtures/nl.pdf','engine/fixtures/nominal.pdf']);
  await page.waitForFunction(()=>!document.querySelector('[data-do="cancel-processing"]')&&document.querySelectorAll('.file').length===2,null,{timeout:120000});
  for(const a of ['next','next','out','next'])await page.locator('[data-do="'+a+'"]').click();
  assert.equal(await page.locator('[data-quote][data-meta="scopeType"]').count(),2);
  const scope=page.locator('[data-quote="0"][data-meta="scopeType"]');await scope.selectOption('standard-installation');
  await page.locator('[data-quote="0"][data-meta="includes"]').first().check();
  await page.locator('[data-quote="0"][data-meta="scopeConfirmed"]').check();
  await page.locator('[data-quote="0"][data-meta="monthly"]').fill('0');
  await page.locator('[data-quote="0"][data-meta="priceConfirmed"]').check();
  await page.locator('[data-do="next"]').click();
  await page.getByRole('heading',{name:'Jouw vergelijking'}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'dashboard overflow '+width);
  await page.locator('[data-do="next"]').click();
  await page.getByRole('heading',{name:'Basisrapport'}).waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);await page.close();
 }
 console.log('PASS WG-005 browser',process.env.WG_BROWSER||'chromium');
}finally{await browser.close()}
