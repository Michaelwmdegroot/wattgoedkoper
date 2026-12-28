import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
// Generate a valid, entirely synthetic, multi-page PDF without external tools.
function pdf(pages){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 const kids=[];
 for(let i=0;i<pages;i++){
  const page=objects.length+1,stream=page+1;kids.push(page+' 0 R');
  const body='BT /F1 14 Tf 50 760 Td (Fictieve offerte pagina '+(i+1)+') Tj 0 -24 Td (Bruikbare capaciteit: 8.6 kWh) Tj 0 -24 Td (Totaal incl btw: EUR 8995.00) Tj ET';
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents '+stream+' 0 R >>');
  objects.push('<< /Length '+Buffer.byteLength(body)+' >>\nstream\n'+body+'\nendstream');
 }
 objects[1]='<< /Type /Pages /Count '+pages+' /Kids ['+kids.join(' ')+'] >>';
 let data='%PDF-1.4\n',offset=[0];
 objects.forEach((v,i)=>{offset.push(Buffer.byteLength(data));data+=(i+1)+' 0 obj\n'+v+'\nendobj\n';});
 const xref=Buffer.byteLength(data);data+='xref\n0 '+offset.length+'\n0000000000 65535 f \n';
 for(const n of offset.slice(1))data+=String(n).padStart(10,'0')+' 00000 n \n';
 data+='trailer\n<< /Size '+offset.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return Buffer.from(data);
}
const b=await chromium.launch();
try{
 const p=await b.newPage({viewport:{width:390,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:18707/');await p.getByRole('button',{name:'Check gratis mijn offerte'}).click();
 const files=Array.from({length:6},(_,i)=>({name:'synthetic-'+i+'.pdf',mimeType:'application/pdf',buffer:pdf(10)}));
 await p.locator('#picker').setInputFiles(files);assert.equal(await p.locator('.file').count(),5);
 assert.match(await p.locator('[role=status]').innerText(),/vijf/);
 const cdp=await p.context().newCDPSession(p);const before=await cdp.send('Runtime.getHeapUsage');
 await p.getByRole('button',{name:'Verder naar situatie'}).click();await p.getByRole('button',{name:'Verder',exact:true}).click();
 const start=performance.now();await p.getByRole('button',{name:'Verder zonder persoonlijk advies'}).click();
 await p.getByRole('heading',{name:'5. Controleer je gegevens'}).waitFor({timeout:180000});
 const elapsed=Math.round(performance.now()-start),after=await cdp.send('Runtime.getHeapUsage');
 assert.equal(await p.locator('[data-edit$=":usableCapacity"]').count(),5);
 await p.getByRole('button',{name:'Verder',exact:true}).click();assert.equal(await p.locator('.wg-report article').count(),5);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 const result={status:'PASS',browser:'chromium',viewport:390,documents:5,pages:50,elapsedMs:elapsed,heapBefore:before,heapAfter:after,note:'One bounded desktop emulation run; no physical mobile or sustained load proof.'};
 await writeFile('docs/visual-review/wg-007/load-result.json',JSON.stringify(result,null,2)+'\n');console.log(result);
}finally{await b.close();}
