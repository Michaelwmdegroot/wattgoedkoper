import assert from 'node:assert/strict';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await (process.env.WG_BROWSER==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true}));
try{
 for(const width of [320,390,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[],remote=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:8081/'))remote.push(r.url())});
  await page.goto('http://127.0.0.1:8081/intelligence/tbt-review/');
  await page.getByText('66 gestructureerde concepten',{exact:false}).waitFor();
  assert.ok(await page.locator('#candidates a').count()>=8);
  const a=page.locator('[data-candidate-id="3287"]');
  assert.equal(await a.locator('option[value="propose-acceptance"]').isDisabled(),true);
  for(const c of await a.locator('input[type=checkbox]').all())await c.check();
  await a.locator('select').selectOption('propose-acceptance');
  const promise=page.waitForEvent('download');await page.locator('#export-review').click();const download=await promise;
  const stream=await download.createReadStream();let body='';for await(const chunk of stream)body+=chunk;
  const proposal=JSON.parse(body);
  assert.equal(proposal.status,'proposal-only');assert.equal(proposal.decisions.length,1);assert.equal(proposal.decisions[0].woo_id,'3287');
  await a.locator('input[type=checkbox]').first().uncheck();
  assert.equal(await a.locator('select').inputValue(),'');
  await page.getByRole('link',{name:'Open de conceptcatalogus'}).click();
  await page.getByText('66 conceptconfiguraties',{exact:false}).waitFor();
  assert.equal(await page.locator('.product').count(),66);
  await page.locator('[data-search]').fill('Sigenergy');
  assert.equal(await page.locator('.product').count(),26);
  await page.locator('.product').nth(0).getByRole('button',{name:'Selecteer / verwijder'}).click();
  await page.locator('.product').nth(1).getByRole('button',{name:'Selecteer / verwijder'}).click();
  await page.getByRole('button',{name:'Vergelijk selectie'}).click();
  await page.getByRole('heading',{name:'Technische vergelijking'}).waitFor();
  assert.equal(await page.locator('thead th').count(),3);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.getByRole('button',{name:'Wijzig selectie'}).click();
  await page.locator('.product').first().getByRole('button',{name:'Details'}).click();
  await page.getByText('systeemidentiteit nog te bevestigen',{exact:false}).waitFor();
  await page.getByText('bronwaarneming',{exact:false}).first().waitFor();
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);await page.close();
 }
 console.log('PASS local TBT catalog and owner proposal',process.env.WG_BROWSER||'chromium');
}finally{await browser.close()}
