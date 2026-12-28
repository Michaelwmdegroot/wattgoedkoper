import {writeFile,readFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import {filterCatalog} from '../src/catalog.mjs';
const raw=await readFile(new URL('../catalog/synthetic-v1.json',import.meta.url));
const snapshot=JSON.parse(raw);
let t=performance.now();
for(let i=0;i<10000;i++)filterCatalog(snapshot.configurations,{usable:5});
const filterMs=performance.now()-t;
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const page=await browser.newPage();t=performance.now();
await page.goto('http://127.0.0.1:8081/prototype/#catalog');await page.locator('.product').first().waitFor();
const pageMs=performance.now()-t;
const analysis=await page.evaluate(async snapshot=>{
 const {processFile,cleanup}=await import('/engine/process.mjs');
 const blob=await (await fetch('/engine/fixtures/demo-identification.pdf')).blob();
 const out=[];
 for(const catalog of [null,snapshot]){
  const start=performance.now();await processFile(new File([blob],'demo.pdf'),()=>{},undefined,20,catalog);
  out.push(Math.round(performance.now()-start));
 }
 await cleanup();return out;
},snapshot);
await browser.close();
const result={measured_at:new Date().toISOString(),snapshot_bytes:raw.length,configurations:snapshot.configurations.length,filter_10000_ms:Math.round(filterMs),page_ready_ms:Math.round(pageMs),pdf_analysis_ms_without_and_with_catalog:analysis,limits:'Een lokale Chromium-run, geen mobiele hardwaremeting.'};
if(process.env.QA_OUTPUT)await writeFile(process.env.QA_OUTPUT,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
