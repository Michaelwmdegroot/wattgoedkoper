import {PRODUCT_MODELS} from './product-models.mjs';
export const VERSION='wg-offer/1.0';
export const LIMITS=Object.freeze({fileBytes:10*1024**2,totalBytes:50*1024**2,pages:20,totalPages:50,pixels:2500000,timeout:120000});
export const ALIASES={AlphaESS:['alphaess','alpha ess'],Sigenergy:['sigenergy','sigen'],HYXI:['hyxi']};
export function brandCandidates(text){return Object.entries(ALIASES).filter(([,aliases])=>aliases.some(a=>new RegExp('\\b'+a+'\\b','i').test(text))).map(([brand])=>brand)}
export const RULES={
 manufacturer:/\b(?:fabrikant|manufacturer|merk|brand)\b/i,
 model:/\b(?:productmodel|model|product series|productserie)\b/i,
 nominalCapacity:/\b(?:nominale? (?:batterij)?capaciteit|nominal capacity)\b/i,
 usableCapacity:/\b(?:bruikbare (?:batterij)?capaciteit|usable capacity)\b/i,
 moduleCapacity:/\b(?:capaciteit per module|module capacity)\b/i,
 modules:/\b(?:aantal (?:batterij)?modules|module count)\b/i,
 inverterPower:/\b(?:omvormervermogen|inverter power)\b/i,
 batteryPower:/\b(?:batterijvermogen|battery power|charge power)\b/i,
 connection:/\b(?:aansluiting|phase connection)\b/i,
 backup:/\b(?:noodstroom|back.?up|eps)\b/i,
 ems:/\b(?:energiemanagementsysteem|ems|hems)\b/i,
 expansion:/\b(?:uitbreidbaarheid|expandability)\b/i,
 installation:/\b(?:installatie|installation)\b/i,
 commissioning:/\b(?:inbedrijfstelling|commissioning)\b/i,
 meter:/\b(?:meterkast|meter cabinet)\b/i,
 wiring:/\b(?:bekabeling|wiring)\b/i,
 materials:/\b(?:extra materialen|materials)\b/i,
 exclusions:/\b(?:uitsluitingen|exclusions)\b/i,
 extras:/\b(?:optioneel meerwerk|optional extras)\b/i,
 warranty:/\b(?:productgarantie|product warranty)\b/i,
 performanceWarranty:/\b(?:capaciteitsgarantie|performance warranty)\b/i,
 installationWarranty:/\b(?:installatiegarantie|installation warranty)\b/i,
 warrantyTerms:/\b(?:garantievoorwaarden|warranty terms)\b/i,
 maintenance:/\b(?:onderhoud|maintenance)\b/i,
 subscription:/\b(?:abonnement|subscription)\b/i,
 totalIncl:/\b(?:totaal incl(?:usief)?\.? btw|total incl(?:uding)?\.? vat)\b/i,
 totalExcl:/\b(?:totaal excl(?:usief)?\.? btw|total excl(?:uding)?\.? vat)\b/i,
 vatAmount:/\b(?:btw bedrag|vat amount)\b/i,
 vatRate:/\b(?:btw percentage|vat rate)\b/i,
 discount:/\b(?:korting|discount)\b/i,
 subtotal:/\b(?:subtotaal|subtotal)\b/i,
 payment:/\b(?:betalingsvoorwaarden|payment terms)\b/i,
 date:/\b(?:offertedatum|quote date)\b/i,
 validity:/\b(?:geldigheid|valid until)\b/i
};
const MONEY_FIELDS=['totalIncl','totalExcl','vatAmount','discount','subtotal'];
export function money(text){
 let s=String(text??'').trim().replace(/^(?:€\s*|EUR\s*)/i,'').replace(/\s*EUR$/i,'').trim();
 let sign=1;
 if(s.startsWith('-')){sign=-1;s=s.slice(1).trim().replace(/^(?:€\s*|EUR\s*)/i,'').trim()}
 if(!s||!/^\d[\d., \u00a0\u202f]*$/.test(s))return null;
 s=s.replace(/[\u00a0\u202f]/g,' ');
 let whole=s, fraction='';
 const last=s.match(/([.,])(\d{1,2})$/);
 if(last){whole=s.slice(0,-last[0].length);fraction=last[2].padEnd(2,'0')}
 const separators=[...new Set(whole.match(/[., ]/g)||[])];
 if(separators.length>1)return null;
 if(separators.length){
  const groups=whole.split(separators[0]);
  if(!/^\d{1,3}$/.test(groups[0])||groups.slice(1).some(g=>!/^\d{3}$/.test(g)))return null;
  if(last&&separators[0]===last[1])return null;
 }else if(!/^\d+$/.test(whole))return null;
 const cents=Number(whole.replace(/[., ]/g,'')+(fraction||'00'))*sign;
 return Number.isSafeInteger(cents)&&Math.abs(cents)<=10000000000?cents:null;
}
// Only bounded, recognized vocabulary can leave the extractor as free text.
const SAFE_TEXT={
 manufacturer:['AlphaESS','Sigenergy','HYXI','Demo'],
 connection:['1-fase','3-fasen','1 phase','3 phase','single phase','three phase'],
 backup:['ja','nee','optioneel','inbegrepen','yes','no','optional','included'],
 ems:['ja','nee','basis','slim','inbegrepen','optioneel','yes','no','included'],
 expansion:['ja','nee','optioneel','yes','no'],
 installation:['inbegrepen','exclusief','optioneel','included','excluded'],
 commissioning:['inbegrepen','exclusief','included','excluded'],
 meter:['ja','nee','inbegrepen','optioneel','yes','no'],
 wiring:['inbegrepen','exclusief','included','excluded'],
 materials:['inbegrepen','exclusief','included','excluded'],
 maintenance:['inbegrepen','exclusief','geen','included','none'],
 subscription:['geen','ja','nee','none'],
 payment:['Na installatie','vooraf','after installation']
};
function safeText(key,input){
 const s=String(input??'').trim();
 const known=SAFE_TEXT[key]?.find(v=>v.toLowerCase()===s.toLowerCase());
 if(known)return known;
 if(['warranty','performanceWarranty','installationWarranty'].includes(key)&&/^([1-9]|[1-3]\d) (jaar|years?)$/i.test(s))return s.toLowerCase();
 if(key==='model'){const model=PRODUCT_MODELS.find(m=>m.toLowerCase()===s.toLowerCase());if(model)return model;}
 if(key==='validity'&&/^([1-9]\d?|1\d\d) (dagen|days)$/i.test(s))return s.toLowerCase();
 return null;
}
export function effectiveValue(field){return field?.edited?field.correction:field?.value??null}
function safeOriginal(key,value){return value===null?null:formatValue(key,value)}
function linesFor(page){
 const lines=page.text.split(/\n/),out=[];
 for(let i=0;i<lines.length;i++){
  const line=lines[i], hits=[];
  for(const [key,rule] of Object.entries(RULES)){
   const m=rule.exec(line);
   if(m&&(!line.slice(0,m.index).trim()||/^\s*[:=]/.test(line.slice(m.index+m[0].length))))hits.push({key,index:m.index,end:m.index+m[0].length});
  }
  hits.sort((a,b)=>a.index-b.index||b.end-a.end);
  const distinct=[];for(const h of hits)if(!distinct.length||h.index>=distinct.at(-1).end)distinct.push(h);
  for(let j=0;j<distinct.length;j++){
   const h=distinct[j];let raw=line.slice(h.end,distinct[j+1]?.index??line.length).trim();
   if(/^[:=\s]*$/.test(raw)&&!distinct[j+1]&&i+1<lines.length&&!Object.values(RULES).some(r=>r.test(lines[i+1])))raw=lines[i+1].trim();
   out.push({key:h.key,raw});
  }
 }
 return out;
}
export function extract(pages){
 const result={version:VERSION,id:crypto.randomUUID(),fields:{}};
 const rows=pages.map(page=>({page,lines:linesFor(page)}));
 for(const [key,rule] of Object.entries(RULES)){
  const candidates=[];
  for(const {page,lines} of rows)for(const line of lines){
   if(line.key!==key)continue;
   const raw=line.raw.replace(/^\s*[:=]?\s*/,'').trim().slice(0,160);
   if(!raw)continue;
   let value=null,unit=null;
   if(MONEY_FIELDS.includes(key)){
    const amount=money(raw);
    candidates.push({value:amount,original:amount===null?null:raw,unit:'EUR-cent',page:page.number,method:page.method,ocrConfidence:page.confidence??null});
    continue;
   }else if(/Capacity|Power/.test(key)){
    const energy=/Capacity/.test(key);
    for(const m of raw.matchAll(/(\d+(?:[.,]\d+)?)\s*(kWh|Wh|kW|W)\b/gi)){
     if(energy!==/wh$/i.test(m[2]))continue;
     const value=Number(m[1].replace(',','.'))*(/^(Wh|W)$/i.test(m[2])?0.001:1);
     if(value<=0||value>100000)continue;
     candidates.push({value,original:m[0],unit:energy?'kWh':'kW',page:page.number,method:page.method,ocrConfidence:page.confidence??null});
    }
    continue;
   }else value=safeText(key,raw);
   if(['modules','vatRate','date'].includes(key)){
    try{value=normalize(key,raw)}catch{value=null}
    if(value===null){candidates.push({value:null,original:null,unit:null,page:page.number,method:page.method,ocrConfidence:page.confidence??null});continue}
   }
   if(value!==null)candidates.push({value,original:safeOriginal(key,value),unit,page:page.number,method:page.method,ocrConfidence:page.confidence??null});
  }
  const unique=[...new Set(candidates.map(c=>c.value))];
  const first=candidates[0];
  const lowOCR=candidates.some(c=>c.value===null||c.method==='ocr'&&(c.ocrConfidence===null||c.ocrConfidence<75));
  result.fields[key]={name:key,value:unique.length===1&&!lowOCR?first.value:null,original:first?.original??null,unit:first?.unit??null,status:unique.length>1?'conflict':lowOCR?'uncertain':first?'literal':'unknown',method:first?.method??null,page:first?.page??null,candidates,version:VERSION,confirmed:false,correction:null,edited:false};
 }
 const brands=brandCandidates(pages.map(p=>p.text).join('\n'));
 if(result.fields.manufacturer.status==='unknown'&&brands.length){
  const f=result.fields.manufacturer;f.status=brands.length===1?'uncertain':'conflict';f.candidates=brands.map(value=>({value,method:'alias-candidate'}));
  f.value=null;
 }
 const f=result.fields;
 // Module capacity has no established nominal/usable basis. Keep totals unknown.
 return result;
}
export function normalize(key,input){
 const s=String(input??'').trim();
 if(!s)return null;
 if(MONEY_FIELDS.includes(key)){
  const cents=money(s);if(cents===null)throw Error('Ongeldig bedrag');return cents;
 }
 if(/Capacity|Power/.test(key)){
  const m=s.match(/^(\d+(?:[.,]\d+)?)\s*(kWh|Wh|kW|W)?$/i);
  if(!m)throw Error('Ongeldige technische waarde');
  const energy=/Capacity/.test(key),unit=m[2]||(energy?'kWh':'kW');
  if(energy!==/wh$/i.test(unit))throw Error('Onjuiste eenheid');
  const n=Number(m[1].replace(',','.'))*(/^(Wh|W)$/i.test(unit)?0.001:1);
  if(!Number.isFinite(n)||n<=0||n>100000)throw Error('Ongeldige technische waarde');return n;
 }
 if(key==='modules'){if(!/^\d+$/.test(s)||+s<1||+s>100)throw Error('Ongeldig moduleaantal');return +s}
 if(key==='vatRate'){const n=Number(s.replace('%','').replace(',','.'));if(!Number.isFinite(n)||n<0||n>100)throw Error('Ongeldig percentage');return n}
 if(key==='date'){
  const d=s.replace(/^(\d{2})[-/](\d{2})[-/](\d{4})$/,'$3-$2-$1');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)throw Error('Gebruik JJJJ-MM-DD');return d
 }
 const safe=safeText(key,s);if(safe===null)throw Error('Gebruik een herkenbare technische waarde zonder persoonsgegevens');return safe;
}
export function correct(field,input){
 const correction=normalize(field.name,input);
 return {...field,correction,edited:true,confirmed:correction!==null,status:correction===null?'unknown':field.method==='manual'||field.status==='manual'?'manual':'corrected'};
}
export function formatValue(key,value){
 if(value===null||value===undefined)return '';
 if(['totalIncl','totalExcl','vatAmount','discount','subtotal'].includes(key)&&typeof value==='number')return new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(value/100);
 if(/Capacity|Power/.test(key)&&typeof value==='number')return new Intl.NumberFormat('nl-NL',{maximumFractionDigits:4}).format(value)+' '+(/Capacity/.test(key)?'kWh':'kW');
 return String(value);
}
export function validateOffer(o){
 const scalar=v=>v===null||typeof v==='string'||typeof v==='number'&&Number.isFinite(v);
 const nullableString=v=>v===null||typeof v==='string';
 const typed=(key,v)=>{
  if(v===null)return true;
  if(['totalIncl','totalExcl','vatAmount','discount','subtotal'].includes(key))return Number.isSafeInteger(v)&&Math.abs(v)<=10000000000;
  if(/Capacity|Power/.test(key))return typeof v==='number'&&v>0&&v<=100000;
  if(key==='modules')return Number.isInteger(v)&&v>0&&v<=100;
  if(key==='vatRate')return typeof v==='number'&&v>=0&&v<=100;
  if(key==='date')return typeof v==='string'&&(()=>{try{return normalize(key,v)===v}catch{return false}})();
  return typeof v==='string'&&v.length<=160;
 };
 return !!(o&&o.version===VERSION&&typeof o.id==='string'&&o.id.length&&o.fields&&
  Object.keys(RULES).every(k=>{
   const f=o.fields[k];
   return f&&f.name===k&&f.version===VERSION&&scalar(f.value)&&scalar(f.correction)&&typed(k,f.value)&&typed(k,f.correction)&&
    nullableString(f.original)&&nullableString(f.unit)&&nullableString(f.method)&&
    (f.page===null||Number.isInteger(f.page)&&f.page>0)&&Array.isArray(f.candidates)&&
    typeof f.confirmed==='boolean'&&typeof f.edited==='boolean'&&['literal','unknown','conflict','corrected','manual','derived','uncertain'].includes(f.status);
  }));
}
