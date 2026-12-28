import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const {market}=JSON.parse(await readFile(process.argv[2],'utf8'));
for(const [name,type] of [['chromium',chromium],['webkit',webkit]]){
 const b=await type.launch();try{
  const p=await b.newPage({viewport:{width:390,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
  // Browser-only synthetic injection. No production endpoint accepts this contract.
  await p.route('**/api/offertecheck.php?action=session',r=>r.fulfill({json:{ok:true,profile:'full-intelligence',adviceEnabled:false}}));
  await p.route('**/api/offertecheck.php?action=catalog',r=>r.fulfill({json:{ok:true,market}}));
  await p.goto('http://127.0.0.1:18707/#catalogus');
  await p.getByRole('heading',{name:'Thuisbatterijen'}).waitFor();
  await p.locator('[data-catalog]').fill('Fictief');
  assert.equal(await p.getByRole('button',{name:'Bekijk configuratie'}).count(),4);
  await p.getByRole('button',{name:'Bekijk configuratie'}).first().click();
  await p.getByRole('button',{name:'Vergelijk',exact:true}).click();
  await p.getByRole('button',{name:'Terug naar catalogus'}).click();
  await p.getByRole('button',{name:'Vergelijk',exact:true}).first().click();
  await p.getByRole('button',{name:'Vergelijk geselecteerde producten'}).click();
  await p.getByRole('heading',{name:'Productvergelijking'}).waitFor();
  assert.equal(await p.locator('thead th').count(),3);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);console.log('PASS isolated synthetic market catalog',name);
 }finally{await b.close();}
}
