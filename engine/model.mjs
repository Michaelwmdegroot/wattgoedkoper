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
export function extract(pages){
 const result={version:VERSION,id:crypto.randomUUID(),fields:{}};
 for(const [key,rule] of Object.entries(RULES)){
  const candidates=[];
  for(const page of pages)for(const line of page.text.split(/\n/)){
   const match=rule.exec(line);if(!match)continue;
   const raw=line.slice(match.index+match[0].length).replace(/^\s*[:=–-]?\s*/,'').trim().slice(0,160);
   if(!raw)continue;
   if(/@|\b[A-Z]{2}\d{2}[A-Z0-9]{10,}\b|\b(?:\+31|06)[\s\d-]{8,}/i.test(raw))continue;
   let value=raw,unit=null;
   if(['totalIncl','totalExcl','vatAmount','discount','subtotal'].includes(key)){
    const amounts=[...raw.replace(/(?:€|EUR)\s*/gi,'').matchAll(/-?\d[\d.,]*/g)].map(m=>money(m[0])).filter(v=>v!==null);
    for(const amount of amounts)candidates.push({value:amount,original:raw,unit:'EUR-cent',page:page.number,method:page.method,ocrConfidence:page.confidence??null});
    continue;
   }else if(/Capacity|Power/.test(key)){
    const m=raw.match(/(\d+(?:[.,]\d+)?)\s*(kWh|Wh|kW|W)\b/i);
    if(!m)continue;
    const energy=/Capacity/.test(key);if(energy!==/wh$/i.test(m[2]))continue;
    value=Number(m[1].replace(',','.'))*(/^(Wh|W)$/i.test(m[2])?0.001:1);unit=energy?'kWh':'kW';
   }
   if(value!==null)candidates.push({value,original:raw,unit,page:page.number,method:page.method,ocrConfidence:page.confidence??null});
  }
  const unique=[...new Set(candidates.map(c=>c.value))];
  const first=candidates[0];
  result.fields[key]={name:key,value:unique.length===1?first.value:null,original:first?.original??null,unit:first?.unit??null,status:unique.length>1?'conflict':first?'literal':'unknown',method:first?.method??null,page:first?.page??null,candidates,version:VERSION,confirmed:false,correction:null};
 }
 const brands=brandCandidates(pages.map(p=>p.text).join('\n'));
 if(result.fields.manufacturer.status==='unknown'&&brands.length){
  const f=result.fields.manufacturer;f.status=brands.length===1?'uncertain':'conflict';f.candidates=brands.map(value=>({value,method:'alias-candidate'}));
  f.value=null;
 }
 const f=result.fields;
 if(f.moduleCapacity.status==='literal'&&f.modules.status==='literal'&&f.nominalCapacity.status==='unknown'){
  const count=Number(f.modules.value),capacity=Number(f.moduleCapacity.value);
  if(Number.isInteger(count)&&count>0&&count<=100&&capacity>0){
   Object.assign(f.nominalCapacity,{value:count*capacity,unit:'kWh',status:'derived',method:'moduleCapacity × modules',page:f.moduleCapacity.page,candidates:[{inputs:['moduleCapacity','modules']}]});
  }
 }
 return result;
}
export function correct(field,value){return {...field,correction:value,confirmed:true,status:'corrected'}}
export function validateOffer(o){
 const scalar=v=>v===null||typeof v==='string'||typeof v==='number'&&Number.isFinite(v);
 const nullableString=v=>v===null||typeof v==='string';
 return !!(o&&o.version===VERSION&&typeof o.id==='string'&&o.id.length&&o.fields&&
  Object.keys(RULES).every(k=>{
   const f=o.fields[k];
   return f&&f.name===k&&f.version===VERSION&&scalar(f.value)&&scalar(f.correction)&&
    nullableString(f.original)&&nullableString(f.unit)&&nullableString(f.method)&&
    (f.page===null||Number.isInteger(f.page)&&f.page>0)&&Array.isArray(f.candidates)&&
    typeof f.confirmed==='boolean'&&['literal','unknown','conflict','corrected','manual','derived','uncertain'].includes(f.status);
  }));
}
