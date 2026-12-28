import {priceState,grossMinor} from '../intelligence/src/price-policy.mjs';
export const VERSION='wg-comparison/1.1';
export const TECH=Object.freeze({usable_kwh:'Bruikbare capaciteit',nominal_kwh:'Nominale capaciteit',inverter_kw:'Omvormervermogen',phase:'Fasen',ems:'Energiemanagement',backup:'Noodstroom',expandable:'Uitbreidbaarheid',warranty_years:'Productgarantie (jaar)'});
const numeric=new Set(['usable_kwh','nominal_kwh','inverter_kw','phase','warranty_years']);
const features=new Set(['ems','backup','expandable']);
const statuses=['included','supported','optional','absent'];
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const stable=x=>JSON.stringify(canonical(x));
const fold=x=>String(x??'').trim().toLowerCase();
const validTime=(p,now,days=180)=>{
 const t=Date.parse(now),d=Date.parse(p?.checked_at);
 return p?.status==='approved'&&!p.withdrawn&&Number.isFinite(t)&&Number.isFinite(d)&&d<=t&&t-d<=days*86400000&&(!p.valid_until||t<Date.parse(p.valid_until));
};
export function feature(v){
 if(v&&typeof v==='object')return statuses.includes(v.level)?v.level:null;
 const s=fold(v);if(statuses.includes(s))return s;
 return ({inbegrepen:'included',included:'included',ondersteund:'supported',supported:'supported',
  optioneel:'optional',optional:'optional',ja:'supported',yes:'supported',nee:'absent',no:'absent'})[s]||null;
}
function value(o,k){
 const f=o?.technical?.[k];if(!f||!['literal','corrected','manual','derived','verified'].includes(f.status))return null;
 if(numeric.has(k))return typeof f.value==='number'&&Number.isFinite(f.value)&&f.value>0&&(k!=='phase'||[1,3].includes(f.value))?f.value:null;
 if(features.has(k))return feature(f.value);
 return null;
}
const termsKey=w=>w?.confirmed===true&&typeof w.coverage==='string'&&w.coverage&&
 Array.isArray(w.conditions)&&Array.isArray(w.exclusions)&&w.conditions.length&&
 !w.conditions.some(x=>!x)||false;
function warrantyKey(w){
 if(!termsKey(w)||!w.exclusions.every(Boolean))return null;
 return stable([w.coverage,[...w.conditions].sort(),[...w.exclusions].sort()]);
}
function scopeKey(s){
 if(!s||s.confirmed!==true||!['material','standard-installation'].includes(s.type)||
  !Array.isArray(s.inclusions)||!s.inclusions.length||!Array.isArray(s.exclusions))return null;
 const inc=s.inclusions.map(fold),exc=s.exclusions.map(fold);
 if(inc.some(x=>!x||exc.includes(x))||exc.some(x=>!x)||new Set(inc).size!==inc.length||new Set(exc).size!==exc.length)return null;
 return stable([s.type,inc.sort(),exc.sort()]);
}
function normalizedPrice(o,now){
 const p=o?.price,r=o?.recurring,s=scopeKey(o?.scope),t=Date.parse(now);
 if(!p||p.conflict||o.price_confirmed!==true||o.region!=='NL'||p.currency!=='EUR'||!s||
  !r||r.confirmed!==true||r.currency!=='EUR'||r.tax_basis!=='incl'||r.period!=='month'||
  !Number.isSafeInteger(r.amount_minor)||r.amount_minor<0||
  !Number.isSafeInteger(p.one_off_minor)||p.one_off_minor<0||typeof p.one_off_included!=='boolean')return null;
 const checked=Date.parse(p.checked_at),until=Date.parse(p.valid_until);
 if(![t,checked,until].every(Number.isFinite)||checked>t||t>=until)return null;
 let gross;try{gross=grossMinor(p.amount_minor,p.tax_basis,p.vat_bps)}catch{return null}
 const total=gross+(p.one_off_included?0:p.one_off_minor);
 if(!Number.isSafeInteger(total))return null;
 return {total,scope:s,recurring:r.amount_minor};
}
function priceComparable(a,b,now){
 const x=normalizedPrice(a,now),y=normalizedPrice(b,now);
 return !!x&&!!y&&x.scope===y.scope&&x.recurring===y.recurring;
}
// Binding includes all values that can affect a decision. A changed value invalidates the attestation.
export function offerBinding(o){
 return stable({id:o.id,identity:o.identity?.value,configuration:o.configuration_id,technical:o.technical,
  warranty:o.warranty,scope:o.scope,recurring:o.recurring,price:o.price,region:o.region});
}
function boundProof(o,k,now){
 const p=o?.proofs?.[k];return validTime(p,now)&&p.binding===offerBinding(o);
}
function eligiblePrice(a,now,mode){
 return !!a&&(mode==='synthetic-test'?a.mode==='synthetic':a.mode==='market'&&a.g2_approved===true)&&
  a.release==='released'&&a.guard!=='failed'&&
  (a.provider!=='tbt'||a.guard==='passed'&&a.guard_price_id===a.price?.id&&!!a.guard_price_id)&&
  boundProof(a,'price',now)&&boundProof(a,'scope',now)&&priceState(a.price,now)==='current'&&!!normalizedPrice(a,now);
}
export function eligibleAlternative(a,now,mode='market'){
 return !!a&&(mode==='synthetic-test'?a.mode==='synthetic':a.mode==='market'&&a.g2_approved===true)&&
  a.release==='released'&&a.guard!=='failed'&&
  (a.provider!=='tbt'||a.guard==='passed'&&a.guard_price_id===a.price?.id&&!!a.guard_price_id)&&
  ['identity','technical','compatibility','commercial','scope','price'].every(k=>boundProof(a,k,now))&&
  priceState(a.price,now)==='current'&&!!normalizedPrice(a,now)&&!!warrantyKey(a.warranty);
}
export function compareTechnical(a,b){
 return Object.fromEntries(Object.keys(TECH).map(k=>{
  const x=value(a,k),y=value(b,k);
  return [k,{left:x,right:y,relation:x===null||y===null?'unknown':x===y?'equal':'different'}];
 }));
}
function conflict(o){
 const usable=value(o,'usable_kwh'),nominal=value(o,'nominal_kwh');
 const s=o.scope;
 const scopeConflict=s?.inclusions?.some(x=>s?.exclusions?.map(fold).includes(fold(x)));
 return !!scopeConflict||!!o.price?.conflict||usable!==null&&nominal!==null&&usable>nominal||
  Object.values(o.technical||{}).some(f=>['conflict','uncertain'].includes(f?.status));
}
function equivalent(a,b,now){
 const rows=compareTechnical(a,b);
 return !conflict(a)&&!conflict(b)&&Object.entries(rows).every(([k,r])=>r.relation==='equal'&&(!features.has(k)||['included','absent'].includes(r.left)))&&
  !!warrantyKey(a.warranty)&&warrantyKey(a.warranty)===warrantyKey(b.warranty)&&
  ['identity','technical','compatibility','commercial','scope'].every(k=>boundProof(a,k,now)&&boundProof(b,k,now));
}
function siteAssessment(o,s,now){
 const warnings=[],phase=value(o,'phase'),backup=value(o,'backup');
 if(phase!==null&&s.phase&&String(phase)!==String(s.phase))warnings.push('Faseconfiguratie wijkt af van de opgegeven aansluiting. Mogelijk zijn aansluitingsaanpassingen nodig. Laat een installateur dit beoordelen.');
 if(s.goal==='backup'&&(backup!=='included'||!boundProof(o,'technical',now)))warnings.push('Noodstroom is niet aantoonbaar inbegrepen. Controleer de gewenste groepen en voorwaarden met de installateur.');
 if(conflict(o))warnings.push('Tegenstrijdige technische of installatiegegevens vragen om controle.');
 if(!['self-use','backup','dynamic'].includes(s.goal))warnings.push('Geef aan waarvoor je de batterij wilt gebruiken.');
 return warnings;
}
export function capacityAdvice(s={},offers=[]){
 const questions=[],guidance=[];
 if(!['self-use','backup','dynamic'].includes(s.goal))questions.push('Wat wil je met de batterij bereiken?');
 if(!['1','3'].includes(String(s.phase)))questions.push('Welke netaansluiting heb je?');
 if(s.goal==='self-use'&&s.solar!=='no'&&s.solar!=='yes')questions.push('Heb je zonnepanelen?');
 const interval=s.interval;
 const validInterval=interval?.confirmed===true&&Number.isFinite(interval.available_kwh)&&interval.available_kwh>=0&&
  Number.isFinite(interval.demand_kwh)&&interval.demand_kwh>=0&&Number.isFinite(interval.hours)&&interval.hours>0&&interval.hours<=24;
 if(!validInterval)questions.push('Welke laadruimte en energievraag zijn er binnen een representatief tijdvak?');
 if(s.goal==='backup')questions.push('Welke groepen en welk vermogen moeten bij uitval beschikbaar zijn?');
 const assessments=offers.map(o=>{
  const usable=value(o,'usable_kwh'),nominal=value(o,'nominal_kwh');
  if(!validInterval||!['self-use','backup','dynamic'].includes(s.goal)||usable===null||conflict(o))return {id:o.id,status:'limited',text:'Onvoldoende gegevens voor een capaciteitsbeoordeling.',usable,nominal};
  const ceiling=Math.min(interval.available_kwh,interval.demand_kwh);
  const match=usable<ceiling?'kleiner dan':'gelijk aan of groter dan';
  return {id:o.id,status:'indicative',usable,nominal,interval_ceiling_kwh:ceiling,
   text:'De bruikbare capaciteit is '+match+' de kleinste opgegeven energiehoeveelheid in dit tijdvak. Controleer laadvermogen, verliezen en gelijktijdigheid.'};
 });
 if(s.goal==='backup')guidance.push('Controleer noodstroomgroepen en benodigd vermogen.');
 if(s.goal==='dynamic')guidance.push('Controleer stuurbaarheid en tariefvoorwaarden per tijdvak.');
 if(s.goal==='self-use')guidance.push('Vergelijk opwek en verbruik binnen hetzelfde tijdvak.');
 const annual=[['annual_kwh','Jaarverbruik'],['generation_kwh','Zonneproductie'],['export_kwh','Teruglevering']]
  .filter(([k])=>s[k]!==''&&s[k]!=null&&Number.isFinite(Number(s[k]))&&Number(s[k])>=0)
  .map(([k,label])=>label+': '+Number(s[k])+' kWh/jaar');
 if(s.generation_kwh!=null&&s.export_kwh!=null&&s.generation_kwh!==''&&s.export_kwh!==''&&Number(s.export_kwh)>Number(s.generation_kwh))
  questions.push('Controleer de jaaropwek en teruglevering. De teruglevering is hoger dan de opgegeven opwek.');
 return {status:validInterval&&['self-use','backup','dynamic'].includes(s.goal)?'indicative':'limited',guidance:guidance.join(' '),questions,assessments,annual,
  assumption:'Indicatie gebruikt min(beschikbare laadenergie, vraag) in kWh binnen één opgegeven tijdvak. Verliezen, vermogen, timing en seizoenen zijn niet doorgerekend. Jaarwaarden alleen bepalen geen capaciteit.'};
}
export function compareOffers(offers,{now,alternatives=[],situation={},mode='market'}={}){
 if(!Array.isArray(offers)||offers.length<1||offers.length>5||!Number.isFinite(Date.parse(now)))throw Error('Gebruik 1–5 offertes en een geldige referentietijd');
 const pairs=[];
 for(let i=0;i<offers.length;i++)for(let j=i+1;j<offers.length;j++){
  const a=offers[i],b=offers[j],same=priceComparable(a,b,now),x=normalizedPrice(a,now),y=normalizedPrice(b,now);
  pairs.push({left:a.id,right:b.id,technical:compareTechnical(a,b),priceComparable:same,
   difference_minor:same?Math.abs(x.total-y.total):null,lower:same&&x.total!==y.total?(x.total<y.total?a.id:b.id):null});
 }
 const results=offers.map(o=>{
  const warnings=siteAssessment(o,situation,now),needsExpert=conflict(o)||warnings.some(w=>w.includes('aansluiting')||w.includes('Noodstroom'))||
   Object.values(o.proofs||{}).some(p=>['withdrawn','conflict'].includes(p?.status));
  const priceObservations=alternatives.filter(a=>eligiblePrice(a,now,mode)).map(a=>{
   const comparable=priceComparable(o,a,now),p=normalizedPrice(a,now);
   return {id:a.id,label:a.label,amount_minor:p?.total??a.price?.amount_minor,comparable};
  });
  const matches=alternatives.filter(a=>!needsExpert&&!conflict(a)&&eligibleAlternative(a,now,mode)&&priceComparable(o,a,now)&&equivalent(o,a,now))
   .map(a=>({id:a.id,label:a.label,relation:'equivalent',comparable:true,amount_minor:normalizedPrice(a,now).total}))
   .sort((a,b)=>a.amount_minor-b.amount_minor||String(a.id).localeCompare(String(b.id)));
  const total=normalizedPrice(o,now)?.total;
  const cheaper=matches.filter(m=>m.amount_minor<total);
  const conclusion=needsExpert?'expert':cheaper.length?'cheaper-equivalent':matches.some(m=>m.amount_minor>total)?'attractive':matches.some(m=>m.amount_minor===total)?'parity':'insufficient';
  const missing=Object.keys(TECH).filter(k=>value(o,k)===null);
  const levels={identity:boundProof(o,'identity',now)?'Gevalideerd':'Onbevestigd',
   technical:boundProof(o,'technical',now)?'Gevalideerd':'Bronwaarden zonder volledige validatie',
   price:normalizedPrice(o,now)?'Prijsbasis bevestigd':'Onvoldoende bevestigd',
   equivalence:matches.length?'Per alternatief gecontroleerd':'Onvoldoende onderbouwd',
   availability:boundProof(o,'commercial',now)?'Gevalideerd':'Onbevestigd'};
  const strengths=Object.entries(TECH).filter(([k])=>value(o,k)!==null).map(([,label])=>label+' is vermeld.');
  const attention=[...warnings,...missing.map(k=>TECH[k]+' ontbreekt of is onzeker.'),...(!normalizedPrice(o,now)?['Prijs, geldigheid of voorwaarden zijn onvoldoende bevestigd.']:[])];
  return {id:o.id,conclusion,missing,levels,strengths,attention,priceObservations,alternatives:needsExpert?[]:matches.slice(0,3),
   technical:compareTechnical(o,o),questions:['Welke garantievoorwaarden en uitsluitingen gelden?',...attention]};
 });
 return {version:VERSION,reference_time:now,offers,pairs,results,capacity:capacityAdvice(situation,offers)};
}
export function fromOffer(offer,id,meta={},configuration=null){
 const fields=offer?.fields||{},get=k=>{const f=fields[k];return f?{value:f.edited?f.correction:f.value,status:f.status}:null};
 const mapped={usable_kwh:'usableCapacity',nominal_kwh:'nominalCapacity',inverter_kw:'inverterPower',ems:'ems',backup:'backup',expandable:'expansion',warranty_years:'warranty'};
 const technical=Object.fromEntries(Object.entries(mapped).map(([k,f])=>[k,get(f)]));
 const phase=get('connection');
 if(phase){const s=fold(phase.value);phase.value=/^(1[- ]?fase|1 phase|single phase)$/.test(s)?1:/^(3[- ]?fasen|3 phase|three phase)$/.test(s)?3:null}
 technical.phase=phase;
 const w=technical.warranty_years;if(w){const m=String(w.value||'').match(/^(\d+) (?:jaar|years?)$/i);w.value=m?+m[1]:null}
 const minor=x=>x!==''&&x!=null&&Number.isFinite(Number(x))&&Number(x)>=0?Math.round(Number(x)*100):null;
 const incl=get('totalIncl'),excl=get('totalExcl');
 let priceConflict=false;
 if(incl?.value!=null&&excl?.value!=null&&meta.vatConfirmed){
  try{priceConflict=grossMinor(excl.value, 'excl',Number(meta.vatPercent)*100)!==incl.value}catch{priceConflict=true}
 }
 return {id,label:'Offerte '+id,identity:get('model'),configuration_id:configuration,technical,
  region:meta.priceConfirmed?'NL':null,price_confirmed:meta.priceConfirmed===true,
  scope:meta.scopeConfirmed?{confirmed:true,type:meta.scopeType,inclusions:meta.includes||[],exclusions:meta.excludes||[]}:null,
  warranty:meta.warrantyConfirmed?{confirmed:true,coverage:meta.coverage,conditions:meta.conditions?[meta.conditions]:[],exclusions:meta.warrantyExclusions?[meta.warrantyExclusions]:[]}:null,
  recurring:meta.recurringConfirmed?{confirmed:true,amount_minor:minor(meta.monthly),currency:'EUR',tax_basis:'incl',period:'month'}:null,
  price:{conflict:priceConflict,checked_at:meta.checkedAt,valid_until:meta.validUntil?meta.validUntil+'T23:59:59Z':null,
   amount_minor:incl?.value??excl?.value??null,tax_basis:incl?.value!=null?'incl':excl?.value!=null?'excl':'unknown',
   vat_bps:meta.vatConfirmed&&meta.vatPercent!==''&&meta.vatPercent!=null?Number(meta.vatPercent)*100:null,currency:'EUR',
   one_off_minor:minor(meta.oneOff),one_off_included:meta.oneOffBasis==='included'?true:meta.oneOffBasis==='extra'?false:null},proofs:{}};
}
// Only a separately authorized adapter may attach evidence. User confirmation alone cannot approve a catalog.
export function attachQuoteEvidence(o,confirmation,contract,now,mode='market'){
 if(!confirmation||confirmation.binding!==offerBinding(o)||!contract||contract.mode!==mode||
  confirmation.configuration_id!==o.configuration_id||contract.configuration_id!==o.configuration_id||
  !validTime(contract,now)||!confirmation.explicit)return o;
 if(fold(o.identity?.value)!==fold(contract.model))return o;
 const expected={technical:contract.technical,warranty:contract.warranty};
 if(Object.keys(TECH).some(k=>value(o,k)===null||value(o,k)!==value({technical:expected.technical},k))||
  !warrantyKey(o.warranty)||warrantyKey(o.warranty)!==warrantyKey(expected.warranty))return o;
 const normalized=normalizedPrice(o,now);
 if(!normalized||contract.quote_id!==o.id||contract.quote_total_minor!==normalized.total||
  stable(contract.recurring)!==stable(o.recurring)||!scopeKey(o.scope)||scopeKey(o.scope)!==scopeKey(contract.scope))return o;
 const proof={status:'approved',checked_at:contract.checked_at,binding:offerBinding(o)};
 return {...o,proofs:Object.fromEntries(['identity','technical','compatibility','commercial','scope'].map(k=>[k,proof]))};
}
// Approval is listing/price-specific. No configuration-level commercial scope is inherited.
export function catalogAlternatives(snapshot,approval,now,mode='market'){
 if(!snapshot||snapshot.schema_version!=='wi-catalog/1'||!validTime(approval,now)||
  approval.release_id!==snapshot.release_id||approval.mode!==mode||
  snapshot.data_mode!==(mode==='synthetic-test'?'synthetic':'market'))return [];
 return (snapshot.configurations||[]).flatMap(c=>(c.prices||[]).flatMap(p=>{
  const e=approval.prices?.[p.id],listing=(c.listings||[]).find(l=>l.id===e?.listing_id&&l.sku===p.sku);
  if(!e||!listing||e.price_id!==p.id||e.configuration_id!==c.identity.id||!validTime(e,now)||
   !e.scope||e.scope.type!==p.scope||!p.metadata?.comparison||
   stable([...e.scope.inclusions].sort())!==stable([...(p.installations_included||[])].sort())||
   stable([...e.scope.exclusions].sort())!==stable([...(p.installations_excluded||[])].sort())||
   scopeKey(e.scope)!==scopeKey(p.metadata.comparison.scope)||
   stable(e.recurring)!==stable(p.metadata.comparison.recurring)||
   stable(e.one_off)!==stable(p.metadata.comparison.one_off)||
   !['price','scope'].every(k=>validTime(e.proofs?.[k],now)))return [];
  if(p.category==='tbt'&&(!validTime(approval.tbt_guard,now,7)||!Array.isArray(approval.tbt_guard.excluded_skus)||
    approval.tbt_guard.excluded_skus.includes(p.sku)||e.guard!=='passed'||e.guard_price_id!==p.id))return [];
  const technical=Object.fromEntries(Object.entries(c.facts||{}).map(([k,f])=>[k,{value:f.value,status:['verified','derived'].includes(f.quality)?f.quality:'unknown'}]));
  const a={id:p.id,label:c.identity.brand+' '+c.identity.model_number,configuration_id:c.identity.id,
   mode:mode==='synthetic-test'?'synthetic':'market',g2_approved:mode==='market',release:'released',guard:e.guard,
   guard_price_id:e.guard_price_id,provider:p.category,identity:{value:c.identity.model_number},technical,
   warranty:e.warranty,scope:e.scope,recurring:e.recurring,region:c.identity.region,price:{...p,...e.one_off},price_confirmed:true};
  a.proofs=Object.fromEntries(Object.entries(e.proofs).map(([k,v])=>[k,{...v,binding:offerBinding(a)}]));
  return eligiblePrice(a,now,mode)?[a]:[];
 }));
}
export {scopeKey,warrantyKey,normalizedPrice};
