import {cases} from './fixtures.mjs';
import {mkdir} from 'node:fs/promises';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
await mkdir('engine/fixtures',{recursive:true});
for(let i=0;i<cases.length;i++){
 const [name,text]=cases[i];const page=await browser.newPage({viewport:{width:1000,height:700}});
 await page.setContent('<html><body style="font:24px Arial;padding:40px"><h1>Fictieve offerte</h1><pre id="text" style="font:24px Arial;white-space:pre-wrap"></pre></body></html>');
 await page.locator('#text').evaluate((el,t)=>el.textContent=t,text);
 await page.pdf({path:'engine/fixtures/'+name+'.pdf',format:'A4'});
 if(i<3){
  await page.screenshot({path:'engine/fixtures/'+name+'.png'});
  const image=await page.screenshot({type:'jpeg'});await import('node:fs/promises').then(fs=>fs.writeFile('engine/fixtures/'+name+'.jpg',image));
  await page.setContent('<img style="width:100%" src="data:image/jpeg;base64,'+image.toString('base64')+'">');
  await page.pdf({path:'engine/fixtures/'+name+'-scan.pdf',format:'A4'});
 }
 await page.close();
}
await browser.close();
