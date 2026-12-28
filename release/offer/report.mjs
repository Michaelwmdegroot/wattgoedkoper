import {compareOffers,compareTechnical,TECH,normalizedPrice} from './comparison/engine.mjs';
import {escape as esc} from './comparison/view.mjs';
export const REPORT_SCHEMA='wg-report/2';
const statuses=['literal','derived','corrected','manual','unknown','conflict','uncertain','verified'];
const num=v=>v!==''&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1000000?Number(v):null;
const allowed=(v,list)=>list.includes(v)?v:null;
const features=['included','supported','optional','absent'];
const safeValue=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100000?v:allowed(v,features);
export function reportRevision(value){
 let h=2166136261;for(const b of new TextEncoder().encode(JSON.stringify(value))){h^=b;h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0');
}
export function buildReport(offers,{now,situation={},alternatives=[],mode='market',models=[]}={}){
 const comparison=compareOffers(offers,{now,situation,alternatives,mode:'market'});
 const safeOffers=offers.map((o,i)=>{
  const model=models.find(m=>m.toLowerCase()===String(o.identity?.value||'').trim().toLowerCase())??null;
  const p=o.price||{},r=o.recurring||{},s=o.scope||{},w=o.warranty||{};
  return {id:i+1,model,configuration:o.proofs?.identity?.status==='approved'?o.configuration_id:null,
   technical:Object.fromEntries(Object.entries(compareTechnical(o,o)).map(([k,v])=>[k,{value:safeValue(v.left),status:allowed(o.technical?.[k]?.status,statuses)||'unknown',
    original:safeValue(Object.hasOwn(o.originalTechnical||{},k)?o.originalTechnical[k]:v.left),page:Number.isInteger(o.sourcePages?.[k])&&o.sourcePages[k]>0?o.sourcePages[k]:null}])),
   price:{totalInclMinor:normalizedPrice(o,now)?.total??null,basis:normalizedPrice(o,now)?'confirmed':'unknown',
    observedMinor:Number.isSafeInteger(p.amount_minor)&&p.amount_minor>=0?p.amount_minor:null,taxBasis:allowed(p.tax_basis,['incl','excl'])||'unknown',
    vatBps:Number.isSafeInteger(p.vat_bps)&&p.vat_bps>=0&&p.vat_bps<=10000?p.vat_bps:null,
    oneOffMinor:Number.isSafeInteger(p.one_off_minor)&&p.one_off_minor>=0?p.one_off_minor:null,
    oneOffBasis:p.one_off_included===true?'included':p.one_off_included===false?'extra':'unknown',
    recurringMinor:r.confirmed&&Number.isSafeInteger(r.amount_minor)&&r.amount_minor>=0?r.amount_minor:null,
    validUntil:/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(p.valid_until||'')?p.valid_until:null,
    originalMinor:Number.isSafeInteger(o.originalPrice)&&o.originalPrice>=0?o.originalPrice:null,sourceStatus:allowed(o.priceStatus,statuses)||'unknown',
    checkedAt:/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(p.checked_at||'')?p.checked_at:null},
   warranty:{coverage:allowed(w.coverage,['product','product-installation']),conditions:(w.conditions||[]).filter(x=>x==='standaard'),exclusions:(w.exclusions||[]).filter(x=>x==='installatiefouten')},
   installation:{type:allowed(s.type,['material','standard-installation']),inclusions:(s.inclusions||[]).filter(x=>['Materiaal','Plaatsing','Inbedrijfstelling','Meterkastwerk','Bekabeling'].includes(x)),exclusions:(s.exclusions||[]).filter(x=>['Meterkastverzwaring','Bouwkundig werk','Extra bekabeling'].includes(x))},
   source:o.sourceKind==='manual'?'manual':'document'};
 });
 const data={schema:REPORT_SCHEMA,ruleVersion:comparison.version,referenceTime:now,mode:'market',
  situation:{phase:allowed(situation.phase,['1','3']),goal:allowed(situation.goal,['self-use','backup','dynamic']),solar:allowed(situation.solar,['yes','no']),
   annual:num(situation.annual_kwh),generation:num(situation.generation_kwh),export:num(situation.export_kwh),
   interval:situation.interval?.confirmed?{available:num(situation.interval.available_kwh),demand:num(situation.interval.demand_kwh),hours:num(situation.interval.hours)}:null},
  offers:safeOffers,results:comparison.results.map((r,i)=>({id:i+1,conclusion:r.conclusion,missing:r.missing,
   attention:r.attention.map(t=>t.includes('Faseconfiguratie')?'phase':t.includes('Noodstroom is niet')?'backup':t.includes('Tegenstrijdige')?'conflict':null).filter(Boolean),
   alternatives:r.alternatives.map(a=>({id:String(a.id),amountMinor:a.amount_minor})),
   strengths:Object.keys(TECH).filter(k=>safeOffers[i].technical[k].value!==null),
   levels:Object.fromEntries(Object.entries(r.levels).map(([k,v])=>[k,v])),
   questions:[...(r.missing.length?['missing']:[]),...(r.conclusion==='expert'?['expert']:[]),...(!normalizedPrice(offers[i],now)?['price']:[])]})),
  pairs:comparison.pairs.map(p=>({left:offers.findIndex(o=>o.id===p.left)+1,right:offers.findIndex(o=>o.id===p.right)+1,comparable:p.priceComparable,differenceMinor:p.difference_minor})),
  capacity:comparison.capacity.assessments.map(a=>({id:offers.findIndex(o=>o.id===a.id)+1,status:a.status,usable:a.usable,nominal:a.nominal,ceiling:a.interval_ceiling_kwh??null})),
  guidance:{goal:allowed(situation.goal,['self-use','backup','dynamic']),needsInterval:comparison.capacity.status!=='indicative'},
  limitations:['Geen volledige marktvergelijking.','Controleer aansluiting, installatie en garantie met de installateur.']};
 return {...data,revision:reportRevision(data)};
}
const words={literal:'Uitgelezen',derived:'Afgeleid',corrected:'Gecorrigeerd',manual:'Handmatig',unknown:'Onbekend',conflict:'Conflicterend',uncertain:'Onzeker',verified:'Gecontroleerd',included:'Inbegrepen',supported:'Ondersteund',optional:'Optioneel',absent:'Ontbreekt','self-use':'Eigen verbruik',backup:'Noodstroom',dynamic:'Dynamisch',yes:'Ja',no:'Nee','standard-installation':'Standaardinstallatie',material:'Materiaal',product:'Product','product-installation':'Product en installatie',incl:'Inclusief',excl:'Exclusief',extra:'Boven op totaal',attractive:'Aantrekkelijk binnen vergelijkbare aanbiedingen','cheaper-equivalent':'Goedkoper gelijkwaardig','cheaper-different':'Afwijkende specificaties',parity:'Gelijke prijs',expert:'Technische beoordeling nodig',insufficient:'Onvoldoende betrouwbare informatie',limited:'Beperkte beoordeling',indicative:'Indicatief'};
const label=v=>esc(typeof v==='number'?new Intl.NumberFormat('nl-NL',{maximumFractionDigits:4}).format(v):words[v]??v??'Onbekend');
const money=n=>Number.isSafeInteger(n)?esc(new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(n/100)):'Onbekend';
export function reportMarkup(r){
 return `<section class="wg-report"><p class="eyebrow">Persoonlijk basisrapport · ${esc(r.revision)} · ${'Lokale analyse'}</p>
 <h2>Jouw situatie</h2><p>Aansluiting ${label(r.situation.phase)} · Doel ${label(r.situation.goal)} · Zonnepanelen ${label(r.situation.solar)} · Jaarverbruik ${label(r.situation.annual)} kWh · Opwek ${label(r.situation.generation)} · Teruglevering ${label(r.situation.export)}</p>
 <h2>Offertes</h2>${r.offers.map((o,i)=>`<article><h3>Offerte ${o.id} · ${label(o.model)}</h3>
 <p>${label(r.results[i].conclusion)} · vermeld ${money(o.price.observedMinor)} · btw-basis ${label(o.price.taxBasis)} · btw ${o.price.vatBps===null?'onbekend':esc(o.price.vatBps/100)+'%'}</p>
 <p>Vergelijkbaar totaal ${money(o.price.totalInclMinor)} · eenmalig ${money(o.price.oneOffMinor)} (${label(o.price.oneOffBasis)}) · per maand ${money(o.price.recurringMinor)} · geldig tot ${label(o.price.validUntil)} · gecontroleerd ${label(o.price.checkedAt)} · oorspronkelijke prijs ${money(o.price.originalMinor)} (${label(o.price.sourceStatus)})</p>
 <p>Installatie ${label(o.installation.type)} · inbegrepen ${label(o.installation.inclusions.join(', ')||null)} · uitgesloten ${label(o.installation.exclusions.join(', ')||null)}</p>
 <p>Garantie ${label(o.warranty.coverage)} · voorwaarden ${label(o.warranty.conditions.join(', ')||null)} · uitsluitingen ${label(o.warranty.exclusions.join(', ')||null)}</p>
 <p>Sterke punten: ${esc(r.results[i].strengths.map(k=>TECH[k]).join(', ')||'Geen bevestigde kenmerken')}</p>
 <p>Beoordelingsniveaus: ${esc(Object.entries(r.results[i].levels).map(([k,v])=>k+': '+v).join(' · '))}</p>
 <p>Vragen: ${esc(r.results[i].questions.map(q=>({missing:'Welke kenmerken ontbreken?',expert:'Past de aansluiting en noodstroomwens?',price:'Welke kosten en voorwaarden gelden totaal?'})[q]).join(' ')||'Controleer de voorwaarden.')}</p>
 <p>Ontbreekt of onzeker: ${esc(r.results[i].missing.map(k=>TECH[k]||k).join(', ')||'Geen ontbrekende technische velden')} · aandacht ${esc(r.results[i].attention.join(', ')||'Geen signalen')}</p>
 ${r.results[i].alternatives.length?`<p>Gecontroleerde alternatieven: ${r.results[i].alternatives.map(a=>esc(a.id)+' · '+money(a.amountMinor)).join(' / ')}</p>`:''}
 <p>Capaciteit: ${label(r.capacity[i]?.status)} · bruikbaar ${label(r.capacity[i]?.usable)} kWh · nominaal ${label(r.capacity[i]?.nominal)} kWh · grens tijdvak ${label(r.capacity[i]?.ceiling)} kWh</p></article>`).join('')}
 <h2>Gegevens en herkomst</h2><div class="compare" tabindex="0"><table><thead><tr><th>Kenmerk</th>${r.offers.map(o=>'<th>Offerte '+o.id+'</th>').join('')}</tr></thead><tbody>
 ${Object.entries(TECH).map(([k,t])=>`<tr><th>${esc(t)}</th>${r.offers.map(o=>`<td>${label(o.technical[k].value)} · ${label(o.technical[k].status)} · bron ${label(o.technical[k].original)} · pagina ${label(o.technical[k].page)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <h2>Onderlinge vergelijking</h2>${r.pairs.length?r.pairs.map(p=>`<p>Offerte ${p.left} en ${p.right} · ${p.comparable?'Vergelijkbaar prijsverschil '+money(p.differenceMinor):'Prijsbasis onvoldoende vergelijkbaar'}</p>`).join(''):'<p>Een offerte beschikbaar.</p>'}
 <h2>Vervolgadvies</h2><p>Controleer installatieomvang, garantie en aansluiting met de installateur. ${r.guidance.needsInterval?'Vraag een representatief tijdprofiel voor een capaciteitsbeoordeling.':'De indicatie gebruikt de kleinste van laadruimte en energievraag in het opgegeven tijdvak. Verliezen en seizoenen zijn niet doorgerekend.'}</p>
 <p>Bron: offerte en gebruikerscorrecties · peildatum ${esc(r.referenceTime)} · ${esc(r.schema)} · ${esc(r.ruleVersion)}</p>
 ${r.limitations.map(t=>'<p>'+esc(t)+'</p>').join('')}</section>`;
}
