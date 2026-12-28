import {fromOffer} from '../comparison/engine.mjs';
import {comparisonView} from '../comparison/view.mjs';
import {processFile,cleanup} from './process.mjs';
import {RULES,LIMITS,correct,extract,effectiveValue,formatValue} from './model.mjs';
const $=s=>document.querySelector(s);
let entries=[],total=0,pages=0,controller=null,busy=false,epoch=0;
const status=t=>{$('#status').textContent=t};
function element(tag,text){const e=document.createElement(tag);if(text!=null)e.textContent=String(text);return e}
function button(text,fn){const b=element('button',text);b.className='btn ghost';b.onclick=fn;return b}
function render(){
 const list=$('#list'),review=$('#review'),report=$('#report');list.replaceChildren();review.replaceChildren();report.replaceChildren();
 entries.forEach((entry,i)=>{
  const row=element('div','Offerte '+(i+1)+' · '+entry.status);row.className='file';
  row.append(button('Verwijder',()=>{if(busy)return;total-=entry.size;pages-=entry.pages||0;entries.splice(i,1);render()}));list.append(row);
  if(!entry.offer)return;
  const panel=element('section');panel.className='panel';panel.append(element('h2','Controle offerte '+(i+1)));
  for(const [key,f] of Object.entries(entry.offer.fields)){
   const label=element('label',key+' · '+f.status);label.className='field';
   const inp=element('input');inp.value=formatValue(key,effectiveValue(f));inp.placeholder='Onbekend';
   inp.onchange=()=>{try{entry.offer.fields[key]=correct(f,inp.value);render()}catch(error){inp.setCustomValidity(error.message);inp.reportValidity();inp.oninput=()=>inp.setCustomValidity('')}};
   label.append(inp,element('small',f.original?'Bron: '+f.original+' · pagina '+f.page:'Geen bronwaarde'));panel.append(label);
  }review.append(panel);
 });
 if(entries.length){const usable=entries.filter(e=>e.offer);if(usable.length){const section=element('div');section.innerHTML=comparisonView(usable.map((e,i)=>fromOffer(e.offer,i+1)),{now:new Date().toISOString()});report.append(section)}report.append(element('h2','Basisrapport'),element('p',entries.length+' offerte(s) in deze analyse.'));
  const missing=entries.reduce((n,e)=>n+Object.values(e.offer?.fields||{}).filter(f=>f.status==='unknown'&&!f.confirmed).length,0);
  const conflicts=entries.reduce((n,e)=>n+Object.values(e.offer?.fields||{}).filter(f=>f.status==='conflict'||f.status==='uncertain').length,0);
  report.append(element('p','Onbekende velden: '+missing+' · Conflicten of onzekere waarden: '+conflicts));
  const wrap=element('div');wrap.className='compare';const table=element('table');
  for(const key of ['Veld',...Object.keys(RULES)]){
   const tr=element('tr');tr.append(element('th',key));
   entries.forEach((e,i)=>{const f=e.offer?.fields[key];tr.append(element('td',key==='Veld'?'Offerte '+(i+1):f?(formatValue(key,effectiveValue(f))||'Onbekend')+' · '+f.status:'Niet verwerkt'))});table.append(tr);
  }wrap.append(table);report.append(wrap,element('h3','Vragen voor de aanbieder'),element('p','Welke capaciteit is bruikbaar? Is installatie inbegrepen? Welke garantievoorwaarden en terugkerende kosten gelden? Bevestig het eindtotaal inclusief of exclusief btw.'),button('Print / PDF',()=>window.print()));
 }
}
async function intake(files){
 if(busy){status('Wacht tot de huidige verwerking klaar is');return}
 busy=true;controller=new AbortController();const current=epoch;
 try{for(const file of files){
  if(controller.signal.aborted||current!==epoch)break;
  if(entries.length>=5||total+file.size>LIMITS.totalBytes){status('Limiet van vijf bestanden of 50 MB bereikt');break}
  const entry={size:file.size,status:'Valideren'};entries.push(entry);total+=file.size;render();
  try{
   const result=await processFile(file,t=>{if(current===epoch)status(t)},controller.signal);
   if(current!==epoch)break;
   if(pages+result.metrics.pages>LIMITS.totalPages)throw Error('Meer dan 50 pagina’s totaal');
   pages+=result.metrics.pages;entry.pages=result.metrics.pages;entry.offer=result.offer;entry.status=result.partial?'Gedeeltelijk verwerkt':'Analyse beschikbaar';
  }catch(e){entry.status=controller.signal.aborted?'Geannuleerd':e.message}
  if(current===epoch)render();
 }}finally{busy=false;await cleanup();$('#files').value=''}
}
$('#files').onchange=e=>intake([...e.target.files]);
$('#drop').ondragover=e=>e.preventDefault();
$('#drop').ondrop=e=>{e.preventDefault();intake([...e.dataTransfer.files])};
$('#manual').onclick=()=>{if(busy||entries.length>=5)return;const offer=extract([]);for(const f of Object.values(offer.fields))f.status='manual';entries.push({offer,size:0,status:'Handmatig'});render()};
$('#cancel').onclick=()=>{controller?.abort();status('Annulering aangevraagd')};
$('#reset').onclick=()=>{controller?.abort();epoch++;entries=[];total=pages=0;render();status('Analyse gewist')};
window.addEventListener('pagehide',()=>{controller?.abort();cleanup()});
setTimeout(()=>{controller?.abort();epoch++;entries=[];total=pages=0;render();cleanup();status('Sessie verlopen')},24*60*60*1000);
