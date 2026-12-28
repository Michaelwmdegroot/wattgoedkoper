import {identifyPages} from '../intelligence/src/identify.mjs';
import {extract,LIMITS,validateOffer} from './model.mjs';
const base=new URL('./node_modules/',import.meta.url);
const pdf=()=>import(new URL('pdfjs-dist/build/pdf.mjs',base).href);
let worker=null,initializing=null,sequence=0,initializationMs=0;
const pending=new Map();
function dimensions(b,png){
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(png&&b.length>=24)return [v.getUint32(16),v.getUint32(20)];
 if(!png){let i=2;while(i+9<b.length){if(b[i++]!==255)break;const marker=b[i++];const len=v.getUint16(i);if([0xc0,0xc1,0xc2,0xc3].includes(marker))return [v.getUint16(i+5),v.getUint16(i+3)];if(len<2)break;i+=len}}
 return null;
}
function send(type,blob){
 return new Promise((resolve,reject)=>{
  const id=++sequence;pending.set(id,{resolve,reject});worker.postMessage({id,type,blob});
 });
}
async function ocr(){
 if(!worker){
  worker=new Worker(new URL('./ocr-host.js',import.meta.url));
  worker.onmessage=({data})=>{const job=pending.get(data.id);if(!job)return;pending.delete(data.id);data.error?job.reject(Error(data.error)):job.resolve(data.result)};
  const currentWorker=worker;worker.onerror=()=>{if(worker===currentWorker)cleanup()};
  const start=performance.now();
  initializing=send('init').then(()=>{initializationMs=Math.round(performance.now()-start)});
 }
 await initializing;
}
export async function cleanup(){
 worker?.terminate();worker=null;initializing=null;initializationMs=0;
 for(const job of pending.values())job.reject(Error('Geannuleerd'));
 pending.clear();
}
async function recognize(canvas,signal){
 if(signal?.aborted)throw Error('Geannuleerd');
 await ocr();
 if(signal?.aborted)throw Error('Geannuleerd');
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Rasterisatie mislukt')),'image/png'));
 if(signal?.aborted||!worker)throw Error('Geannuleerd');
 return send('recognize',blob);
}
export async function processFile(file,onStatus=()=>{},signal,maxPages=LIMITS.pages,catalog=null){
 if(signal?.aborted)throw Error('Geannuleerd');
 let timer,abort;const local=new AbortController();
 const stop=new Promise((_,reject)=>{
  abort=()=>{local.abort();cleanup();reject(Error('Geannuleerd'))};
  signal?.addEventListener('abort',abort,{once:true});
  timer=setTimeout(()=>{local.abort();cleanup();reject(Error('Tijdslimiet bereikt'))},LIMITS.timeout);
 });
 try{return await Promise.race([processDocument(file,onStatus,local.signal,maxPages,catalog),stop])}
 finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
}
async function processDocument(file,onStatus,signal,maxPages,catalog){
 const start=performance.now();
 if(!file.size||file.size>LIMITS.fileBytes)throw Error('Leeg bestand of groter dan 10 MB');
 const bytes=new Uint8Array(await file.arrayBuffer());
 const isPDF=String.fromCharCode(...bytes.slice(0,5))==='%PDF-';
 const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
 const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const ext=file.name.split('.').pop().toLowerCase();
 if(!(isPDF&&ext==='pdf'||png&&ext==='png'||jpg&&['jpg','jpeg'].includes(ext)))throw Error('Bestandssignatuur en extensie komen niet overeen');
 const pages=[];let task=null,partial=false;const pageTimes=[];
 const cancelPDF=()=>{task?.destroy().catch(()=>{})};
 signal?.addEventListener('abort',cancelPDF,{once:true});
 const check=()=>{if(signal?.aborted||performance.now()-start>LIMITS.timeout)throw Error('Geannuleerd of tijdslimiet bereikt')};
 try{
  onStatus('Bestand gevalideerd');check();
  if(isPDF){
   const lib=await pdf();check();lib.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.mjs',base).href;
   task=lib.getDocument({data:bytes,isEvalSupported:false,disableFontFace:true,useSystemFonts:false});
   let doc;try{doc=await task.promise}catch(e){throw Error(e.name==='PasswordException'?'Wachtwoordbeveiligde PDF':'Onleesbare PDF')}
   if(doc.numPages>LIMITS.pages)throw Error('Meer dan 20 PDF-pagina’s');
   if(doc.numPages>maxPages)throw Error('Gezamenlijke paginalimiet bereikt');
   for(let n=1;n<=doc.numPages;n++){
    check();onStatus('Tekst uitlezen · pagina '+n);
    const p=await doc.getPage(n);check();const content=await p.getTextContent();check();
    const lines=[];
    for(const item of content.items){
     if(!('str' in item))continue;
     const y=item.transform[5],x=item.transform[4];
     let line=lines.find(l=>Math.abs(l.y-y)<3);
     if(!line){line={y,items:[]};lines.push(line)}
     line.items.push({x,text:item.str});
    }
    const text=lines.sort((a,b)=>b.y-a.y).map(l=>l.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(' ')).join('\n').trim();
    if(text.length>=20){pages.push({number:n,text,method:'pdf-text'});continue}
    onStatus('OCR uitvoeren · pagina '+n);
    const ocrStart=performance.now();
    const v=p.getViewport({scale:1.5});const scale=Math.min(1,Math.sqrt(LIMITS.pixels/(v.width*v.height)));
    const canvas=document.createElement('canvas');canvas.width=Math.floor(v.width*scale);canvas.height=Math.floor(v.height*scale);
    await p.render({canvasContext:canvas.getContext('2d'),viewport:p.getViewport({scale:1.5*scale})}).promise;
    try{const r=await recognize(canvas,signal);pages.push({number:n,...r,method:'ocr'});pageTimes.push(Math.round(performance.now()-ocrStart));if(!r.text.trim())partial=true}finally{canvas.width=canvas.height=0;p.cleanup()}
   }
  }else{
   if(maxPages<1)throw Error('Gezamenlijke paginalimiet bereikt');
   const size=dimensions(bytes,png);
   if(!size||!size[0]||!size[1]||size[0]*size[1]>20000000)throw Error('Ongeldige of te grote afbeelding');
   const image=await createImageBitmap(file,{imageOrientation:'from-image'});
   if(signal?.aborted){image.close();throw Error('Geannuleerd')}
   const scale=Math.min(1,Math.sqrt(LIMITS.pixels/(image.width*image.height)));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(image.width*scale));canvas.height=Math.max(1,Math.floor(image.height*scale));
   canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();
   onStatus('OCR uitvoeren');const ocrStart=performance.now();try{const r=await recognize(canvas,signal);pages.push({number:1,...r,method:'ocr'});pageTimes.push(Math.round(performance.now()-ocrStart));partial=!r.text.trim()}finally{canvas.width=canvas.height=0}
  }
  check();onStatus('Gegevens herkennen');
  const offer=extract(pages);if(!validateOffer(offer))throw Error('Ongeldig resultaat');
  onStatus(partial?'Gedeeltelijk verwerkt':'Analyse beschikbaar');
  return {offer,partial,catalogRelease:catalog?.release_id??null,identification:catalog?identifyPages(pages,catalog.configurations,{candidateOnly:catalog.review_only===true}):[],metrics:{pages:pages.length,ms:Math.round(performance.now()-start),ocrInitializationMs:pages.some(p=>p.method==='ocr')?initializationMs:0,ocrPageMs:pageTimes,methods:pages.map(p=>p.method)}};
 }finally{signal?.removeEventListener('abort',cancelPDF);if(task)await task.destroy().catch(()=>{});if(bytes.byteLength)bytes.fill(0)}
}
