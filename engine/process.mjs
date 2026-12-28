import {extract,LIMITS,validateOffer} from './model.mjs';
const base=new URL('./node_modules/',import.meta.url);
const pdf=()=>import(new URL('pdfjs-dist/build/pdf.mjs',base).href);
let worker=null;
function dimensions(b,png){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(png&&b.length>=24)return [v.getUint32(16),v.getUint32(20)];
 if(!png){let i=2;while(i+9<b.length){if(b[i++]!==255)break;const marker=b[i++];const len=v.getUint16(i);if([0xc0,0xc1,0xc2,0xc3].includes(marker))return [v.getUint16(i+5),v.getUint16(i+3)];if(len<2)break;i+=len}}
 return null;
}
async function ocr(){
 if(!globalThis.Tesseract)await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL('tesseract.js/dist/tesseract.min.js',base);s.onload=resolve;s.onerror=reject;document.head.append(s)});
 if(!worker){
 worker=await Tesseract.createWorker(['nld','eng'],1,{
  workerPath:new URL('tesseract.js/dist/worker.min.js',base).href,
  corePath:new URL('tesseract.js-core/tesseract-core-lstm.wasm.js',base).href,
  langPath:new URL('./lang/',import.meta.url).href,
  workerBlobURL:false,cacheMethod:'none'
 });}
 return worker;
}
export async function cleanup(){if(worker){await worker.terminate();worker=null}}
async function recognize(canvas){const w=await ocr();const r=await w.recognize(canvas);return {text:r.data.text,confidence:r.data.confidence}}
export async function processFile(file,onStatus=()=>{},signal){
 if(signal?.aborted)throw Error('Geannuleerd');
 let timer,abort;
 const stop=new Promise((_,reject)=>{
  abort=()=>{cleanup();reject(Error('Geannuleerd'))};
  signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>{cleanup();reject(Error('Tijdslimiet bereikt'))},LIMITS.timeout);
 });
 try{return await Promise.race([processDocument(file,onStatus,signal),stop])}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
async function processDocument(file,onStatus,signal){
 const start=performance.now();
 if(!file.size||file.size>LIMITS.fileBytes)throw Error('Leeg bestand of groter dan 10 MB');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const isPDF=String.fromCharCode(...bytes.slice(0,5))==='%PDF-';
 const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
 const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const ext=file.name.split('.').pop().toLowerCase();
 if(!(isPDF&&ext==='pdf'||png&&ext==='png'||jpg&&['jpg','jpeg'].includes(ext)))throw Error('Bestandssignatuur en extensie komen niet overeen');
 const pages=[];let task=null,partial=false;
 const check=()=>{if(signal?.aborted||performance.now()-start>LIMITS.timeout)throw Error('Geannuleerd of tijdslimiet bereikt')};
 try{
  onStatus('Bestand gevalideerd');check();
  if(isPDF){
   const lib=await pdf();lib.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.mjs',base).href;
   task=lib.getDocument({data:bytes,isEvalSupported:false,disableFontFace:true,useSystemFonts:false});
   let doc;try{doc=await task.promise}catch(e){throw Error(e.name==='PasswordException'?'Wachtwoordbeveiligde PDF':'Onleesbare PDF')}
   if(doc.numPages>LIMITS.pages)throw Error('Meer dan 20 PDF-pagina’s');
   for(let n=1;n<=doc.numPages;n++){
    check();onStatus('Tekst uitlezen · pagina '+n);
    const p=await doc.getPage(n);const content=await p.getTextContent();
    const text=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('').trim();
    if(text.length>=20){pages.push({number:n,text,method:'pdf-text'});continue}
    onStatus('OCR uitvoeren · pagina '+n);
    const v=p.getViewport({scale:1.5});const scale=Math.min(1,Math.sqrt(LIMITS.pixels/(v.width*v.height)));
    const canvas=document.createElement('canvas');canvas.width=Math.floor(v.width*scale);canvas.height=Math.floor(v.height*scale);
    await p.render({canvasContext:canvas.getContext('2d'),viewport:p.getViewport({scale:1.5*scale})}).promise;
    try{const r=await recognize(canvas);pages.push({number:n,...r,method:'ocr'});if(!r.text.trim())partial=true}finally{canvas.width=canvas.height=0;p.cleanup()}
   }
  }else{
   const size=dimensions(bytes,png);
   if(!size||!size[0]||!size[1]||size[0]*size[1]>20000000)throw Error('Ongeldige of te grote afbeelding');
   const image=await createImageBitmap(file,{imageOrientation:'from-image'});
   const scale=Math.min(1,Math.sqrt(LIMITS.pixels/(image.width*image.height)));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(image.width*scale));canvas.height=Math.max(1,Math.floor(image.height*scale));
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
   onStatus('OCR uitvoeren');try{const r=await recognize(canvas);pages.push({number:1,...r,method:'ocr'});partial=!r.text.trim()}finally{canvas.width=canvas.height=0}
  }
  check();onStatus('Gegevens herkennen');
  const offer=extract(pages);if(!validateOffer(offer))throw Error('Ongeldig resultaat');
  onStatus(partial?'Gedeeltelijk verwerkt':'Analyse beschikbaar');
  return {offer,partial,metrics:{pages:pages.length,ms:Math.round(performance.now()-start),methods:pages.map(p=>p.method)}};
 }finally{if(task)await task.destroy();if(bytes.byteLength)bytes.fill(0)}
}
