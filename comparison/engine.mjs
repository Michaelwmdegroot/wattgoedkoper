import {priceState,comparable} from '../intelligence/src/price-policy.mjs';

export const VERSION='wg-comparison/1';
export const TECH=Object.freeze({
 usable_kwh:'Bruikbare capaciteit',nominal_kwh:'Nominale capaciteit',inverter_kw:'Omvormervermogen',
 phase:'Fasen',ems:'Energiemanagement',backup:'Noodstroom',expandable:'Uitbreidbaarheid',
 warranty_years:'Productgarantie (jaar)'
});
const numberKeys=new Set(['usable_kwh','nominal_kwh','inverter_kw','phase','warranty_years']);
const known=(key,v)=>numberKeys.has(key)?typeof v==='number'&&Number.isFinite(v)&&v>0&&(key!=='phase'||[1,3].includes(v)):typeof v==='boolean'||typeof v==='string'&&v.trim().length>0&&!['unknown','onbekend'].includes(v.toLowerCase());
const value=(o,k)=>{
 const f=o?.technical?.[k];if(!f||!['literal','corrected','manual','derived','verified'].includes(f.status)||!known(k,f.value))return null;
 if(typeof f.value==='string'){
  const v=f.value.trim().toLowerCase();
  if(['backup','expandable'].includes(k)){if(['ja','yes','inbegrepen','included'].includes(v))return true;if(['nee','no'].includes(v))return false}
  return v;
 }
 return f.value;
};
export function fromOffer(offer,id,meta={}){
 const fields=offer?.fields||{}, get=k=>{const f=fields[k];return f?{value:f.edited?f.correction:f.value,status:f.status}:null};
 const mapped={usable_kwh:'usableCapacity',nominal_kwh:'nominalCapacity',inverter_kw:'inverterPower',ems:'ems',backup:'backup',expandable:'expansion',warranty_years:'warranty'};
 const technical=Object.fromEntries(Object.entries(mapped).map(([k,f])=>[k,get(f)]));
 const phase=get('connection');
 if(phase){const s=String(phase.value||'').toLowerCase();phase.value=/^(1[- ]?fase|1 phase|single phase)$/.test(s)?1:/^(3[- ]?fasen|3 phase|three phase)$/.test(s)?3:null;}
 technical.phase=phase;
 const warranty=technical.warranty_years;
 if(warranty){const m=String(warranty.value||'').match(/^(\d+) (?:jaar|years?)$/i);warranty.value=m?+m[1]:null}
 const monthly=meta.monthly!==''&&meta.monthly!=null?Math.round(Number(meta.monthly)*100):null;
 return {id,label:'Offerte '+id,identity:get('model'),technical,region:meta.priceConfirmed?'NL':null,price_confirmed:meta.priceConfirmed===true,
  scope:meta.scopeConfirmed?{confirmed:true,type:meta.scopeType,inclusions:meta.includes||[],exclusions:meta.excludes||[]}:null,
  recurring:Number.isSafeInteger(monthly)&&monthly>=0?{confirmed:true,monthly_minor:monthly}:null,price:{checked_at:meta.checkedAt,valid_until:meta.validUntil?meta.validUntil+'T23:59:59Z':null,amount_minor:get('totalIncl')?.value??null,tax_basis:get('totalIncl')?.value!=null?'incl':'unknown',currency:'EUR'},commercial:null};
}
function scopeKey(s){
 if(!s||s.confirmed!==true||!['material','standard-installation'].includes(s.type)||!Array.isArray(s.inclusions)||!Array.isArray(s.exclusions)||!s.inclusions.length)return null;
 return JSON.stringify([s.type,[...s.inclusions].sort(),[...s.exclusions].sort()]);
}
function recurringKey(r){
 return r&&r.confirmed===true&&Number.isSafeInteger(r.monthly_minor)&&r.monthly_minor>=0?'EUR/month:'+r.monthly_minor:null;
}
function priceBasisKnown(a,now){
 const t=Date.parse(now),checked=Date.parse(a?.price?.checked_at),until=Date.parse(a?.price?.valid_until);
 if(![t,checked,until].every(Number.isFinite)||checked>t||t>=until)return false;
 return !!a?.price&&Number.isSafeInteger(a.price.amount_minor)&&a.price.amount_minor>0&&
  a.price.tax_basis==='incl'&&a.price.currency==='EUR'&&a.price_confirmed===true&&
  !!scopeKey(a.scope)&&!!recurringKey(a.recurring)&&a.region==='NL';
}
function priceComparable(a,b,now){
 return priceBasisKnown(a,now)&&priceBasisKnown(b,now)&&scopeKey(a.scope)===scopeKey(b.scope)&&recurringKey(a.recurring)===recurringKey(b.recurring);
}
function liveProof(p,now){
 if(!p||p.status!=='approved'||p.withdrawn)return false;
 const t=Date.parse(now),d=Date.parse(p.checked_at);
 return Number.isFinite(t)&&Number.isFinite(d)&&d<=t&&t-d<=180*86400000&&(!p.valid_until||t<Date.parse(p.valid_until));
}
export function eligibleAlternative(a,now){
 return !!a&&(a.mode==='synthetic'||a.mode==='market'&&a.g2_approved===true)&&a.release==='released'&&a.guard!=='failed'&&(a.provider!=='tbt'||a.guard==='passed'&&(a.mode==='synthetic'||a.guard_price_id===a.price?.id&&!!a.guard_price_id))&&
  ['identity','technical','compatibility','commercial','scope'].every(k=>liveProof(a.proofs?.[k],now))&&
  priceState(a.price,now)==='current'&&!!scopeKey(a.scope)&&!!recurringKey(a.recurring);
}
export function compareTechnical(a,b){
 return Object.fromEntries(Object.keys(TECH).map(k=>{
  const x=value(a,k),y=value(b,k);
  return [k,{left:x,right:y,relation:x===null||y===null?'unknown':x===y?'equal':'different'}];
 }));
}
function technicalConflict(o){
 const usable=value(o,'usable_kwh'),nominal=value(o,'nominal_kwh');
 return usable!==null&&nominal!==null&&usable>nominal||Object.values(o?.technical||{}).some(f=>f?.status==='conflict'||f?.status==='uncertain');
}
function equivalent(a,b){
 const rows=compareTechnical(a,b);
 return Object.values(rows).every(r=>r.relation==='equal')&&
  ['technical','compatibility','commercial'].every(k=>a.proofs?.[k]&&b.proofs?.[k]);
}
export function capacityAdvice(s={}){
 const questions=[];
 if(!Number.isFinite(+s.annual_kwh)||+s.annual_kwh<=0)questions.push('Wat is je jaarlijkse stroomverbruik?');
 if(s.solar==='yes'&&(!Number.isFinite(+s.export_kwh)||s.export_kwh===null||s.export_kwh===''||+s.export_kwh<0))questions.push('Hoeveel stroom lever je jaarlijks terug?');
 if(!['1','3'].includes(String(s.phase)))questions.push('Welke netaansluiting heb je?');
 if(!['self-use','backup','dynamic'].includes(s.goal))questions.push('Wat wil je met de batterij bereiken?');
 if(!['yes','no'].includes(s.solar))questions.push('Heb je zonnepanelen?');
 questions.push('Voor dimensionering zijn ook verbruiks- en opwekprofielen per tijdvak nodig.');
 const guidance=s.goal==='backup'?'Controleer welke groepen bij uitval gevoed moeten worden en het benodigde vermogen.':s.goal==='dynamic'?'Onderzoek stuurbaarheid en tariefvoorwaarden met tijdsprofielen.':s.goal==='self-use'&&s.solar==='yes'?'Vergelijk opwek en verbruik per tijdvak om het overschot te beoordelen.':'Bepaal eerst het gebruiksdoel en de beschikbare energieprofielen.';
 return {status:questions.length>1?'limited':'indicative',guidance,questions,assumption:'Jaarwaarden beschrijven geen pieken of gelijktijdigheid. Er wordt geen definitieve capaciteit berekend.'};
}
export function compareOffers(offers,{now,alternatives=[],situation={}}={}){
 if(!Array.isArray(offers)||offers.length<1||offers.length>5||!Number.isFinite(Date.parse(now)))throw Error('Gebruik 1–5 offertes en een geldige referentietijd');
 const pairs=[];
 for(let i=0;i<offers.length;i++)for(let j=i+1;j<offers.length;j++)
  {
   const a=offers[i],b=offers[j],same=priceComparable(a,b,now);
   pairs.push({left:a.id,right:b.id,technical:compareTechnical(a,b),priceComparable:same,
    difference_minor:same?Math.abs(a.price.amount_minor-b.price.amount_minor):null,
    lower:same?(a.price.amount_minor===b.price.amount_minor?null:a.price.amount_minor<b.price.amount_minor?a.id:b.id):null});
  }
 const results=offers.map(o=>{
  // Market conclusions require current, independently approved evidence.
  const quoteProof=['identity','technical','compatibility','commercial'].every(k=>liveProof(o.proofs?.[k],now));
  const matches=alternatives.filter(a=>!technicalConflict(o)&&!technicalConflict(a)&&eligibleAlternative(a,now)&&priceBasisKnown(o,now)&&
   Object.keys(TECH).every(k=>value(o,k)!==null&&value(a,k)!==null)&&quoteProof)
   .map(a=>({id:a.id,label:a.label,relation:priceComparable(o,a,now)&&equivalent(o,a)?'equivalent':'different',
    comparable:priceComparable(o,a,now),amount_minor:a.price.amount_minor}))
   .sort((a,b)=>Number(b.relation==='equivalent'&&b.amount_minor<o.price.amount_minor)-Number(a.relation==='equivalent'&&a.amount_minor<o.price.amount_minor)||a.amount_minor-b.amount_minor||String(a.id).localeCompare(String(b.id)));
  const priceObservations=alternatives.filter(a=>eligibleAlternative(a,now)&&priceComparable(o,a,now))
   .map(a=>({id:a.id,amount_minor:a.price.amount_minor})).slice(0,3);
  const price=o.price?.amount_minor;
  const cheaper=matches.filter(m=>m.amount_minor<price);
  const expert=technicalConflict(o)||Object.values(o.proofs||{}).some(p=>p?.status==='withdrawn'||p?.status==='conflict');
  const conclusion=expert?'expert':!matches.length?'insufficient':cheaper.some(m=>m.relation==='equivalent')?'cheaper-equivalent':cheaper.length?'cheaper-different':matches.some(m=>m.relation==='equivalent'&&m.amount_minor>price)?'attractive':matches.some(m=>m.relation==='equivalent'&&m.amount_minor===price)?'parity':'insufficient';
  const missing=Object.keys(TECH).filter(k=>value(o,k)===null);
  const levels={
   identity:liveProof(o.proofs?.identity,now)?'Gevalideerd':o.identity?.value?'Kandidaat, onbevestigd':'Onbekend',
   technical:liveProof(o.proofs?.technical,now)?'Gevalideerd':missing.length?'Gedeeltelijk ingevuld':'Bronwaarden zonder volledige validatie',
   price:priceBasisKnown(o,now)?'Prijsbasis bevestigd':'Onvoldoende bevestigd',
   equivalence:quoteProof&&!technicalConflict(o)&&!missing.length?'Beoordeling per alternatief mogelijk':'Onvoldoende onderbouwd',
   availability:liveProof(o.proofs?.commercial,now)?'Gevalideerd':'Onbevestigd'
  };
  const strengths=Object.entries(TECH).filter(([k])=>value(o,k)!==null).map(([,label])=>label+' is vermeld.');
  const attention=[...missing.map(k=>TECH[k]+' ontbreekt of is onzeker.'),...(!priceBasisKnown(o,now)?['Prijs, geldigheid of voorwaarden zijn onvoldoende bevestigd.']:[])];
  return {id:o.id,conclusion,missing,levels,strengths,attention,priceObservations,alternatives:matches.slice(0,3),technical:compareTechnical(o,o),
   questions:['Welke garantievoorwaarden en uitsluitingen gelden?',...missing.map(k=>'Bevestig '+TECH[k].toLowerCase()+'.'),...(!scopeKey(o.scope)?['Welke werkzaamheden zijn inbegrepen en uitgesloten?']:[]),...(!recurringKey(o.recurring)?['Welke terugkerende kosten gelden?']:[])]};
 });
 return {version:VERSION,reference_time:now,offers,pairs,results,capacity:capacityAdvice(situation)};
}

// A released catalog is usable only with separately supplied, current comparison evidence.
// The current WG-004 snapshot has no G2 approval contract, so market results fail closed.
export function catalogAlternatives(snapshot,approval,now){
 if(!snapshot||snapshot.schema_version!=='wi-catalog/1'||snapshot.data_mode!=='market'||
    approval?.status!=='approved'||approval.release_id!==snapshot.release_id||!liveProof(approval,now))return [];
 return (snapshot.configurations||[]).flatMap(c=>{
  const proof=approval.configurations?.[c.identity?.id];
  if(!proof||!['identity','technical','compatibility','commercial','scope'].every(k=>liveProof(proof.proofs?.[k],now)))return [];
  const technical=Object.fromEntries(Object.entries(c.facts||{}).map(([k,f])=>[k,{value:f.value,status:f.quality==='verified'?'verified':f.quality==='derived'?'derived':'unknown'}]));
  if(c.warranties?.length===1&&Number.isFinite(c.warranties[0].terms?.years))
   technical.warranty_years={status:'verified',value:c.warranties[0].terms.years};
  return (c.prices||[]).filter(p=>{
   if(p.category!=='tbt')return true;
   const guard=approval.tbt_guard;
   return liveProof(guard,now)&&Array.isArray(guard.excluded_skus)&&typeof p.sku==='string'&&
    !guard.excluded_skus.includes(p.sku)&&proof.prices?.[p.id]?.guard==='passed'&&proof.prices[p.id].price_id===p.id;
  }).map(p=>({id:c.identity.id+'-'+p.id,label:c.identity.brand+' '+c.identity.model_number,
   mode:'market',g2_approved:true,release:'released',guard:proof.prices?.[p.id]?.guard,guard_price_id:proof.prices?.[p.id]?.price_id,provider:p.category,
   technical,price:p,price_confirmed:true,region:c.identity.region,
   scope:proof.scope,recurring:proof.recurring,proofs:proof.proofs})).filter(a=>eligibleAlternative(a,now));
 });
}
