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
export function money(text){
 let s=String(text).replace(/[^\d.,-]/g,'');
 if(!/^-?\d+(?:[.,]\d+)*$/.test(s))return null;
 const sign=s.startsWith('-')?-1:1;s=s.replace('-','');
 const last=Math.max(s.lastIndexOf(','),s.lastIndexOf('.'));
 let decimals='';
 if(last>=0&&s.length-last-1===2){decimals=s.slice(last+1);s=s.slice(0,last)}
 const cents=Number(s.replace(/[.,]/g,'')+decimals.padEnd(2,'0'))*sign;
 return Number.isSafeInteger(cents)?cents:null;
}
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
   if(/@|\b[A-Z]{2}\d{2}[A-Z0-9]{10,}\b|\b(?:\+31|06)[\s\d-]{8,}/i.test(raw))continue;
   let value=raw,unit=null;
   if(['totalIncl','totalExcl','vatAmount','discount','subtotal'].includes(key)){
    const amounts=[...raw.replace(/(?:€|EUR)\s*/gi,'').matchAll(/-?\d[\d.,]*/g)].map(m=>money(m[0])).filter(v=>v!==null);
    for(const amount of amounts)candidates.push({value:amount,original:raw,unit:'EUR-cent',page:page.number,method:page.method,ocrConfidence:page.confidence??null});
    continue;
   }else if(/Capacity|Power/.test(key)){
    const energy=/Capacity/.test(key);
    for(const m of raw.matchAll(/(\d+(?:[.,]\d+)?)\s*(kWh|Wh|kW|W)\b/gi)){
     if(energy!==/wh$/i.test(m[2]))continue;
     const value=Number(m[1].replace(',','.'))*(/^(Wh|W)$/i.test(m[2])?0.001:1);
     candidates.push({value,original:raw,unit:energy?'kWh':'kW',page:page.number,method:page.method,ocrConfidence:page.confidence??null});
    }
    continue;
   }
   if(['modules','vatRate','date'].includes(key)){
    try{value=normalize(key,raw)}catch{value=null}
    if(value===null){candidates.push({value:null,original:raw,unit:null,page:page.number,method:page.method,ocrConfidence:page.confidence??null});continue}
   }
   if(value!==null)candidates.push({value,original:raw,unit,page:page.number,method:page.method,ocrConfidence:page.confidence??null});
  }
  const unique=[...new Set(candidates.map(c=>c.value))];
  const first=candidates[0];
  const lowOCR=candidates.some(c=>c.value===null||c.method==='ocr'&&(c.ocrConfidence===null||c.ocrConfidence<75));
  result.fields[key]={name:key,value:unique.length===1&&!lowOCR?first.value:null,original:first?.original??null,unit:first?.unit??null,status:unique.length>1?'conflict':lowOCR?'uncertain':first?'literal':'unknown',method:first?.method??null,page:first?.page??null,candidates,version:VERSION,confirmed:false,correction:null};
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
 if(['totalIncl','totalExcl','vatAmount','discount','subtotal'].includes(key)){
  if(!/^-?(?:€\s*)?\d[\d.,\s]*(?:\s*EUR)?$/i.test(s))throw Error('Ongeldig bedrag');
  const cents=money(s);if(cents===null||Math.abs(cents)>10000000000)throw Error('Ongeldig bedrag');return cents;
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
 return s.slice(0,160);
}
export function correct(field,input){
 const correction=normalize(field.name,input);
 return {...field,correction,confirmed:correction!==null,status:correction===null?'unknown':field.status==='manual'?'manual':'corrected'};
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
    typeof f.confirmed==='boolean'&&['literal','unknown','conflict','corrected','manual','derived','uncertain'].includes(f.status);
  }));
}
