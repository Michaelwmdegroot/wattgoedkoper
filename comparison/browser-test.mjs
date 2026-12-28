import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await (process.env.WG_BROWSER==='webkit'?webkit.launch():chromium.launch({executablePath:process.env.CHROME_PATH||undefined}));
const base='http://127.0.0.1:8081';
const click=(p,a)=>p.locator('[data-do="'+a+'"]').click();
const ready=(p,n)=>p.waitForFunction(n=>!document.querySelector('[data-do="cancel-processing"]')&&[...document.querySelectorAll('.file')].filter(e=>e.textContent.includes('Analyse beschikbaar')).length===n,n,{timeout:120000});
async function confirm(p,i){
 const q=k=>p.locator('[data-quote="'+i+'"][data-meta="'+k+'"]');
 await p.locator('[data-identify="'+i+'"]').selectOption('cmp-Q1');
 await q('scopeType').selectOption('standard-installation');
 const box=(key,label)=>p.locator('label').filter({has:p.locator('[data-quote="'+i+'"][data-meta="'+key+'"]')}).filter({hasText:new RegExp('^\\s*'+label+'\\s*$')}).locator('input');
 for(const name of ['Materiaal','Plaatsing','Inbedrijfstelling'])await box('includes',name).check();
 await box('excludes','Meterkastverzwaring').check();await q('scopeConfirmed').check();
 await q('monthly').fill('0');await q('recurringConfirmed').check();
 await q('oneOff').fill('0');await q('oneOffBasis').selectOption('included');
 await q('validUntil').fill('2099-12-31');
 await q('coverage').selectOption('product');await q('conditions').selectOption('standaard');
 await q('warrantyExclusions').selectOption('installatiefouten');await q('warrantyConfirmed').check();
 await q('priceConfirmed').check();await click(p,'bind-offer:'+i);
}
try{
 for(const width of [320,390,768,1024,1440]){
  const p=await browser.newPage({viewport:{width,height:900}}),errors=[],remote=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))remote.push(r.url())});
  await p.goto(base+'/comparison/review.html');
  for(const [scenario,phrase] of [['attractive','Lijkt aantrekkelijk'],['equivalent','Een goedkoper technisch gelijkwaardig'],['different','Onvoldoende betrouwbare informatie'],['missing','Onvoldoende betrouwbare informatie'],['expert','Een technische beoordeling is nodig']]){
   await p.locator('#scenario').selectOption(scenario);await p.locator('#count').selectOption('5');
   await p.getByText(phrase,{exact:false}).first().waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'review overflow '+width);
  }
  for(const count of [1,2,5]){
   await p.goto(base+'/prototype/?comparison-test=1&run='+count+'-'+width+'#offer');
   await p.locator('#local-files').setInputFiles(Array(count).fill('comparison/synthetic-quote.pdf'));
   await ready(p,count);
   await p.locator('[data-do="next"]').click();
   await p.locator('[data-key="Aansluiting"]').selectOption('1-fase');
   await p.locator('[data-key="Doel"]').selectOption('Eigen verbruik');
   await p.locator('[data-key="Zonnepanelen"]').selectOption('Ja');
   await p.locator('[data-key="intervalAvailable"]').fill('6');await p.locator('[data-key="intervalDemand"]').fill('4');
   await p.locator('[data-key="intervalHours"]').fill('3');await p.locator('#interval-confirm').check();
   await click(p,'next');await click(p,'out');await click(p,'next');
   assert.equal(await p.locator('[data-identify]').count(),count);
   for(let i=0;i<count;i++)await confirm(p,i);
   if(count===1&&(width===390||width===1440))if(process.env.WG_COMPARISON_SHOTS){
    await mkdir('docs/visual-review/wg-005.1',{recursive:true});await p.screenshot({path:'docs/visual-review/wg-005.1/control-'+width+'.png',fullPage:true});
   }
   await click(p,'next');
   await p.getByText('Een goedkoper technisch gelijkwaardig alternatief is onderbouwd.').first().waitFor();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'dashboard overflow '+width);
   if(count===1&&[390,1440].includes(width)&&process.env.WG_COMPARISON_SHOTS)await p.screenshot({path:'docs/visual-review/wg-005.1/dashboard-'+width+'.png',fullPage:true});
   await click(p,'next');await p.getByRole('heading',{name:'Basisrapport'}).waitFor();
   assert.match(await p.locator('main').innerText(),/goedkoper technisch gelijkwaardig/);
   if(count===1&&[390,1440].includes(width)&&process.env.WG_COMPARISON_SHOTS)await p.screenshot({path:'docs/visual-review/wg-005.1/report-'+width+'.png',fullPage:true});
  }
  if(width===390){
   await p.goto(base+'/prototype/?comparison-test=1&run=correction#offer');
   await p.locator('#local-files').setInputFiles('comparison/synthetic-quote.pdf');await ready(p,1);
   await p.locator('[data-do="next"]').click();await click(p,'next');await click(p,'out');await click(p,'next');
   await confirm(p,0);
   const backup=p.locator('[data-doc="0"][data-field-key="backup"]');await backup.fill('optioneel');await backup.blur();
   await click(p,'next');await p.getByText('Onvoldoende betrouwbare informatie',{exact:false}).first().waitFor();
   assert.equal(await p.getByText('Een goedkoper technisch gelijkwaardig alternatief is onderbouwd.').count(),0);
   for(const variant of ['scope','warranty','phase']){
    await p.goto(base+'/prototype/?comparison-test=1&run=negative-'+variant+'#offer');
    await p.locator('#local-files').setInputFiles('comparison/synthetic-quote.pdf');await ready(p,1);
    await p.locator('[data-do="next"]').click();
    if(variant==='phase')await p.locator('[data-key="Aansluiting"]').selectOption('3-fasen');
    await click(p,'next');await click(p,'out');await click(p,'next');await confirm(p,0);
    const q=k=>p.locator('[data-quote="0"][data-meta="'+k+'"]');
    if(variant==='scope'){await q('scopeType').selectOption('material');await q('scopeConfirmed').check()}
    if(variant==='warranty'){await q('coverage').selectOption('product-installation');await q('warrantyConfirmed').check()}
    if(variant!=='phase')await click(p,'bind-offer:0');
    await click(p,'next');
    assert.equal(await p.getByText('Een goedkoper technisch gelijkwaardig alternatief is onderbouwd.').count(),0);
    if(variant==='phase')await p.getByText('Faseconfiguratie wijkt af',{exact:false}).first().waitFor();
   }
   await p.goto(base+'/prototype/?comparison-test=1&run=manual#offer');await click(p,'manual');
   for(const a of ['next','next','out','next'])await click(p,a);
   for(const [key,value] of Object.entries({model:'Demo HomeCell 9',usableCapacity:'8,6 kWh',nominalCapacity:'9,04 kWh',inverterPower:'5 kW',connection:'1-fase',ems:'inbegrepen',backup:'inbegrepen',expansion:'nee',warranty:'10 jaar',totalIncl:'€ 8.000,00'})){
    const field=p.locator('[data-doc="0"][data-field-key="'+key+'"]');await field.fill(value);await field.blur();
   }
   await confirm(p,0);await click(p,'next');
   await p.getByText('Een goedkoper technisch gelijkwaardig alternatief is onderbouwd.').first().waitFor();
  }
  // Commercial mode never uses synthetic approvals.
  await p.goto(base+'/prototype/?run=commercial-'+width+'#offer');await p.locator('#local-files').setInputFiles('comparison/synthetic-quote.pdf');await ready(p,1);
  await p.locator('[data-do="next"]').click();await click(p,'next');await click(p,'out');await click(p,'next');await click(p,'next');
  assert.equal(await p.getByText('Een goedkoper technisch gelijkwaardig alternatief is onderbouwd.').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);await p.close();
 }
 console.log('PASS integrated WG-005.1',process.env.WG_BROWSER||'chromium');
}finally{await browser.close()}
