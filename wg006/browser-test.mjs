import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
const {chromium,webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await (process.env.WG_BROWSER==='webkit'?webkit.launch():chromium.launch());
const base='http://127.0.0.1:8083', pdf='comparison/synthetic-quote.pdf';
const click=(p,a)=>p.locator('[data-do="'+a+'"]').click();
async function ready(p,n){await p.waitForFunction(n=>!document.querySelector('[data-do="cancel-processing"]')&&[...document.querySelectorAll('.file')].filter(e=>e.textContent.includes('Analyse beschikbaar')).length===n,n,{timeout:120000})}
async function confirm(p,i){
 const q=k=>p.locator('[data-quote="'+i+'"][data-meta="'+k+'"]');
 await p.locator('[data-identify="'+i+'"]').selectOption('cmp-Q1');await q('scopeType').selectOption('standard-installation');
 const box=(key,label)=>p.locator('label').filter({has:p.locator('[data-quote="'+i+'"][data-meta="'+key+'"]')}).filter({hasText:new RegExp('^\\s*'+label+'\\s*$')}).locator('input');
 for(const name of ['Materiaal','Plaatsing','Inbedrijfstelling'])await box('includes',name).check();
 await box('excludes','Meterkastverzwaring').check();await q('scopeConfirmed').check();
 await q('monthly').fill('0');await q('recurringConfirmed').check();await q('oneOff').fill('0');await q('oneOffBasis').selectOption('included');
 await q('validUntil').fill('2099-12-31');await q('coverage').selectOption('product');await q('conditions').selectOption('standaard');
 await q('warrantyExclusions').selectOption('installatiefouten');await q('warrantyConfirmed').check();await q('priceConfirmed').check();await click(p,'bind-offer:'+i);
}
async function dashboard(p,n,positive=false){
 await p.goto(base+'/prototype/?expert=1&comparison-test=1&run='+Math.random()+'#offer');
 await p.locator('#local-files').setInputFiles(Array(n).fill(pdf));await ready(p,n);
 await click(p,'next');
 if(positive){await p.locator('[data-key="Aansluiting"]').selectOption('1-fase');await p.locator('[data-key="Doel"]').selectOption('Eigen verbruik')}
 await click(p,'next');
 if(process.env.WG006_SHOTS&&[390,1440].includes(p.viewportSize().width))await p.screenshot({path:'docs/visual-review/wg-006/advieskeuze-'+p.viewportSize().width+'.png',fullPage:true});
 await click(p,'out');await click(p,'next');
 if(positive)for(let i=0;i<n;i++)await confirm(p,i);
 await click(p,'next');await p.getByRole('heading',{name:'Jouw dashboard'}).waitFor();
}
let correctedId,correctedRevision;
try{
 for(const width of [320,375,390,768,1024,1440,1920]){
  const context=await browser.newContext({viewport:{width,height:900}}),p=await context.newPage(),errors=[],remote=[],posts=[];
  let createBody=null;
  p.on('request',r=>{if(r.url()===base+'/wg006/api?action=create'&&r.method()==='POST')createBody=r.postDataJSON()});
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))remote.push(r.url());if(r.method()==='POST')posts.push(r.postData()||'')});
  await dashboard(p,1,width===390||width===1440);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'dashboard overflow '+width);
  if([390,1440].includes(width)){
   assert.match(await p.locator('main').innerText(),/Goedkoper gelijkwaardig/);
   if(process.env.WG006_SHOTS){await mkdir('docs/visual-review/wg-006',{recursive:true});await p.screenshot({path:'docs/visual-review/wg-006/dashboard-'+width+'.png',fullPage:true})}
   await p.locator('#expert-consent').check();await p.locator('#contact-name').fill('Demo Consument');await p.locator('#contact-phone').fill('+31000000000');
   if(process.env.WG006_SHOTS)await p.screenshot({path:'docs/visual-review/wg-006/advies-'+width+'.png',fullPage:true});
   await click(p,'submit-expert'); try {await p.getByText('Fictief dossier',{exact:false}).first().waitFor({timeout:8000})} catch(e){console.log('UI',await p.locator('[role=status]').allTextContents());throw e}
   const checks=await p.evaluate(async body=>{
    const s=await (await fetch('/wg006/api?action=session')).json();
    const post=async (action,data,token=s.csrf)=>{const r=await fetch('/wg006/api?action='+action,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify(data)});return [r.status,await r.json()]};
    const altered=structuredClone(body.report);altered.offers[0].price.observedMinor++;const {reportRevision}=await import('/wg006/report.mjs');const {revision,...content}=altered;altered.revision=reportRevision(content);
    const replay=await post('create',body),conflict=await post('create',{...body,report:altered});
    return [replay,conflict,await post('create',{...body,consent:false}),await post('create',body,'invalid'),await post('admin',{})];
   },createBody);
   assert.equal(checks[0][0],200);assert.equal(checks[0][1].replayed,true);assert.equal(checks[1][0],409);
   assert.equal(checks[2][0],422);assert.equal(checks[3][0],403);assert.equal(checks[4][0],401);
   if(process.env.WG006_SHOTS)await p.screenshot({path:'docs/visual-review/wg-006/bevestiging-'+width+'.png',fullPage:true});
  }
  await click(p,'next');await p.getByRole('heading',{name:'Basisrapport'}).waitFor();
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'report overflow '+width);
  if([390,1440].includes(width)&&process.env.WG006_SHOTS)await p.screenshot({path:'docs/visual-review/wg-006/rapport-'+width+'.png',fullPage:true});
  if(width===1440&&process.env.WG_BROWSER!=='webkit'){
   await p.emulateMedia({media:'print'});const bytes=await p.pdf();assert.ok(bytes.length>1000);await p.emulateMedia({media:'screen'});
   await p.locator('#report-email-email').fill('demo@example.test');await p.locator('#report-mail-consent').check();await click(p,'report-mock');
   await p.getByText('Rapportmail lokaal gesimuleerd',{exact:false}).waitFor();
  }
  if([390,1440].includes(width)){
   await click(p,'open-expert');await click(p,'withdraw-expert');await p.getByText('Toestemming ingetrokken.').waitFor();
   await click(p,'decline-expert');await click(p,'next');await p.getByRole('heading',{name:'Basisrapport'}).waitFor();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  assert.ok(posts.every(x=>!x.includes('synthetic-quote.pdf')&&!x.includes('OCR')));await context.close();
 }
 for(const n of [2,3,4,5]){
  const p=await browser.newPage();await dashboard(p,n,true);
  assert.equal(await p.locator('.wg-report table').first().locator('thead th').count(),n+1);
  await p.locator('#expert-consent').check();await p.locator('#contact-name').fill('Demo Consument');await p.locator('#contact-phone').fill('+31000000000');
  const sent=p.waitForResponse(r=>r.url().includes('action=create')&&r.request().method()==='POST');
  await click(p,'submit-expert');const response=await sent;assert.equal(response.status(),201);
  const id=(await response.json()).id;const payload=response.request().postDataJSON();assert.equal(payload.report.offers.length,n);
  // Return to the advice step and decline the optional choice. The receipt must survive.
  for(let i=0;i<3;i++)await click(p,'back');
  await p.getByText('Bevestigd dossier '+id,{exact:false}).waitFor();await click(p,'out');
  for(let i=0;i<2;i++)await click(p,'next');
  await p.getByText('Fictief dossier '+id,{exact:false}).first().waitFor();
  if(n===2){
   await click(p,'next');await click(p,'reset');await p.getByText('Eerdere aanvragen in deze sessie').waitFor();
   await click(p,'withdraw-prior:'+id);await p.getByText('Eerdere aanvraag ingetrokken.').waitFor();await p.close();continue;
  }
  await click(p,'withdraw-expert');await p.getByText('Toestemming ingetrokken.',{exact:false}).waitFor();
  const result=await p.evaluate(async id=>{
   const s=await (await fetch('/wg006/api?action=session')).json();
   const r=await fetch('/wg006/api?action=withdraw',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':s.csrf},body:JSON.stringify({id})});return r.status;
  },id);assert.equal(result,200);await click(p,'next');await click(p,'reset');
  await p.getByRole('heading',{name:'Jouw offertes'}).waitFor();await p.close();
 }
 // Analytics is separately opt-in and enforced by the server.
 const an=await browser.newPage();await an.goto(base+'/prototype/?expert=1#offer');
 let analyticsKey='00000000-0000-0000-0000-000000000000';
 const event=()=>an.evaluate(async key=>{const s=await (await fetch('/wg006/api?action=session')).json();return (await fetch('/wg006/api?action=event',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':s.csrf},body:JSON.stringify({event:'analysis_started',key})})).status},analyticsKey);
 assert.equal(await event(),403);
 const enabled=an.waitForResponse(r=>r.url().includes('action=analytics'));await an.locator('#analytics-consent').check();const enabledResponse=await enabled;assert.equal(enabledResponse.status(),200);analyticsKey=enabledResponse.request().postDataJSON().key;
 assert.equal(await event(),200);assert.equal(await event(),200);
 // Repeating a terminal outcome is idempotent and a conflicting outcome is refused.
 const outcome=kind=>an.evaluate(async ({key,kind})=>{const s=await (await fetch('/wg006/api?action=session')).json();
  return (await fetch('/wg006/api?action=event',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':s.csrf},body:JSON.stringify({event:kind,key})})).status},{key:analyticsKey,kind});
 assert.equal(await outcome('analysis_partial'),200);assert.equal(await outcome('analysis_partial'),200);assert.equal(await outcome('analysis_failed'),409);

 const disabled=an.waitForResponse(r=>r.url().includes('action=analytics'));await an.locator('#analytics-consent').uncheck();await disabled;assert.equal(await event(),403);await an.close();
 // A damaged document does not prevent a limited report or advice choice.
 const p=await browser.newPage();await p.goto(base+'/prototype/?expert=1#offer');
 await p.locator('#local-files').setInputFiles('engine/fixtures/corrupt.pdf');
 await p.getByText('Bestand',{exact:false}).first().count();
 await p.waitForFunction(()=>!document.querySelector('[data-do="cancel-processing"]'));
 for(const a of ['next','next','out','next','next'])await click(p,a);
 await p.getByRole('heading',{name:'Jouw dashboard'}).waitFor();await click(p,'next');await p.getByRole('heading',{name:'Basisrapport'}).waitFor();await p.close();
 // Simulate a lost response after durable acceptance, then retry with the same key.
 const lost=await browser.newPage();await dashboard(lost,1,false);
 await lost.locator('#expert-consent').check();await lost.locator('#contact-name').fill('Demo Consument');await lost.locator('#contact-phone').fill('+31000000000');
 await lost.route('**/wg006/api?action=create',async route=>{const response=await route.fetch();assert.equal(response.status(),201);await route.abort('failed')},{times:1});
 await click(lost,'submit-expert');await lost.locator('[role=status].notice').waitFor();
 const replay=lost.waitForResponse(r=>r.url().includes('action=recover')&&r.request().method()==='POST');
 await click(lost,'recover-expert');assert.ok((await (await replay).json()).id);
 await lost.getByText('Fictief dossier',{exact:false}).first().waitFor();await lost.close();
 // Corrections create a new report revision and remain visible in both views.
 const cp=await browser.newPage();await cp.goto(base+'/prototype/?expert=1&comparison-test=1&run=correct#offer');
 await cp.locator('#local-files').setInputFiles(pdf);await ready(cp,1);
 for(const a of ['next','next','out','next'])await click(cp,a);
 const field=cp.locator('[data-doc="0"][data-field-key="usableCapacity"]');await field.fill('7 kWh');await field.blur();
 await click(cp,'next');assert.match(await cp.locator('.wg-report').innerText(),/7/);
 const rev=await cp.locator('.wg-report .eyebrow').innerText();await click(cp,'next');
 assert.equal(await cp.locator('.wg-report .eyebrow').innerText(),rev);
 await click(cp,'open-expert');await cp.locator('#expert-consent').check();await cp.locator('#contact-name').fill('Demo Consument');await cp.locator('#contact-phone').fill('+31000000000');
 await click(cp,'submit-expert');await cp.getByText('Fictief dossier',{exact:false}).first().waitFor();
 correctedId=(await cp.locator('[role=status]').allTextContents()).join(' ').match(/WG-[A-F0-9]{12}/)[0];
 await click(cp,'back');
 const corrected=cp.locator('[data-doc="0"][data-field-key="usableCapacity"]');await corrected.fill('6 kWh');await corrected.blur();await click(cp,'next');
 const updated=cp.waitForResponse(r=>r.url().includes('action=update'));await click(cp,'submit-expert');assert.equal((await updated).status(),200);
 assert.match(await cp.locator('.wg-report').innerText(),/6/);correctedRevision=(await cp.locator('.wg-report .eyebrow').innerText()).match(/[a-f0-9]{8}/i)[0].toLowerCase();
 await click(cp,'next');await click(cp,'reset');await cp.getByText('Eerdere aanvragen in deze sessie').waitFor();
 assert.ok(await cp.locator('[data-do="withdraw-prior:'+correctedId+'"]').count());

 await cp.close();
 if(process.env.WG006_TEST_LOGIN_FILE){
  const password=(await readFile(process.env.WG006_TEST_LOGIN_FILE,'utf8')).trim();
  const ap=await browser.newPage({viewport:{width:1440,height:900}});await ap.goto(base+'/wg006/admin');
  await ap.locator('[name=password]').fill(password);await ap.getByRole('button',{name:'Inloggen'}).click();
  await ap.locator('#workspace').waitFor();
  await ap.locator('#search').fill(correctedId);await ap.locator('#list button').first().click();
  assert.ok(await ap.locator('[aria-label="Opgeslagen rapportrevisie"] option').count()>=2);
  assert.equal(await ap.locator('[aria-label="Opgeslagen rapportrevisie"]').inputValue(),correctedRevision);
  assert.match(await ap.locator('#detail .wg-report').innerText(),/6/);
  await ap.locator('#search').fill('');await ap.locator('#list button').filter({hasText:'Nieuw'}).first().click();
  await ap.getByText('Historie',{exact:true}).waitFor();
  if(process.env.WG006_SHOTS)await ap.screenshot({path:'docs/visual-review/wg-006/beheer-1440.png',fullPage:true});
  // Select an active dossier and make a permitted transition.
  const review=ap.getByRole('button',{name:'In beoordeling',exact:true});
  assert.equal(await review.count(),1);await review.click();await ap.getByRole('button',{name:/WG-.*In beoordeling/}).first().waitFor();
  await ap.setViewportSize({width:390,height:900});assert.ok(await ap.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'beheer overflow');
  if(process.env.WG006_SHOTS)await ap.screenshot({path:'docs/visual-review/wg-006/beheer-390.png',fullPage:true});
  await ap.getByRole('button',{name:'Uitloggen'}).click();await ap.locator('#login').waitFor();await ap.close();
 }
 console.log('PASS WG006 integrated',process.env.WG_BROWSER||'chromium');
}finally{await browser.close()}
