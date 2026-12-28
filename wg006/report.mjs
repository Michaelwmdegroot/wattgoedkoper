import {compareOffers,compareTechnical,TECH,normalizedPrice} from '../comparison/engine.mjs';
import {escape as esc,comparisonView} from '../comparison/view.mjs';
export const REPORT_SCHEMA='wg-report/1';
const bounded=v=>v!==''&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=1000000?Number(v):null;
const statuses=['literal','derived','corrected','manual','unknown','conflict','uncertain','verified'];
const cleanField=f=>({value:typeof f?.value==='number'||['included','supported','optional','absent'].includes(f?.value)?f.value:null,
 status:statuses.includes(f?.status)?f.status:'unknown'});
// Stable display revision, not an authorization token.
function revision(value){let h=2166136261;for(const c of JSON.stringify(value)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')}
export function buildReport(offers,{now,situation={},alternatives=[],mode='market'}={}){
 const comparison=compareOffers(offers,{now,situation,alternatives,mode});
 const safeOffers=offers.map((o,i)=>({id:i+1,model:/^(?:HYXI|AlphaESS|Sigenergy|Demo) (?:AURA Q9|Q9|SMILE|SigenStor|HomeCell 9)$/i.test(o.identity?.value||'')?o.identity.value:null,
  technical:Object.fromEntries(Object.entries(compareTechnical(o,o)).map(([k,v])=>[k,{...cleanField({...o.technical?.[k],value:v.left}),
   original:cleanField({value:Object.hasOwn(o.originalTechnical||{},k)?o.originalTechnical[k]:v.left,status:'literal'}).value,page:Number.isInteger(o.sourcePages?.[k])&&o.sourcePages[k]>0?o.sourcePages[k]:null}])),
  price:{totalInclMinor:normalizedPrice(o,now)?.total??null,basis:normalizedPrice(o,now)?'confirmed':'unknown',
   observedMinor:Number.isSafeInteger(o.price?.amount_minor)?o.price.amount_minor:null,
   taxBasis:['incl','excl'].includes(o.price?.tax_basis)?o.price.tax_basis:'unknown'},
  warranty:{coverage:['product','product-installation'].includes(o.warranty?.coverage)?o.warranty.coverage:null,
   conditions:(o.warranty?.conditions||[]).filter(x=>x==='standaard'),exclusions:(o.warranty?.exclusions||[]).filter(x=>x==='installatiefouten')},
  installation:{type:['material','standard-installation'].includes(o.scope?.type)?o.scope.type:null,
   inclusions:(o.scope?.inclusions||[]).filter(x=>['Materiaal','Plaatsing','Inbedrijfstelling','Meterkastwerk','Bekabeling'].includes(x)),
   exclusions:(o.scope?.exclusions||[]).filter(x=>['Meterkastverzwaring','Bouwkundig werk','Extra bekabeling'].includes(x))},
  source:o.sourceKind==='manual'?'manual':'document'}));
 const data={schema:REPORT_SCHEMA,ruleVersion:comparison.version,referenceTime:now,mode:mode==='synthetic-test'?'synthetic':'market',
  situation:{phase:['1','3'].includes(situation.phase)?situation.phase:null,goal:['self-use','backup','dynamic'].includes(situation.goal)?situation.goal:null,
   solar:['yes','no'].includes(situation.solar)?situation.solar:null,
   annual:bounded(situation.annual_kwh),generation:bounded(situation.generation_kwh),export:bounded(situation.export_kwh),
   interval:situation.interval?.confirmed?{available:bounded(situation.interval.available_kwh),demand:bounded(situation.interval.demand_kwh),hours:bounded(situation.interval.hours)}:null},
  offers:safeOffers,results:comparison.results.map((r,i)=>({id:i+1,conclusion:r.conclusion,
   missing:r.missing,attention:r.attention.map(t=>t.includes('Faseconfiguratie')?'phase':t.includes('Noodstroom is niet')?'backup':t.includes('Tegenstrijdige')?'conflict':null).filter(Boolean),
   alternatives:r.alternatives.map(a=>({id:String(a.id),amountMinor:a.amount_minor}))})),
  pairs:comparison.pairs.map(p=>({left:p.left,right:p.right,comparable:p.priceComparable,differenceMinor:p.difference_minor})),
  capacity:comparison.capacity.assessments.map(a=>({id:a.id,status:a.status,usable:a.usable,nominal:a.nominal})),
  limitations:['Geen volledige marktvergelijking.','Controleer aansluiting, installatie en garantie met de installateur.']};
 return {...data,revision:revision(data)};
}
const words={literal:'Uitgelezen',derived:'Afgeleid',corrected:'Gecorrigeerd',manual:'Handmatig',unknown:'Onbekend',conflict:'Conflicterend',uncertain:'Onzeker',verified:'Gecontroleerd',included:'Inbegrepen',supported:'Ondersteund',optional:'Optioneel',absent:'Ontbreekt', 'self-use':'Eigen verbruik',backup:'Noodstroom',dynamic:'Dynamisch',yes:'Ja',no:'Nee', 'standard-installation':'Standaardinstallatie',material:'Materiaal',product:'Product','product-installation':'Product en installatie',incl:'Inclusief',excl:'Exclusief'};
const formatLabel=v=>esc(words[v]??v??'Onbekend');
export function reportMarkup(report,offers,options){
 return `<section class="wg-report"><p class="eyebrow">Persoonlijk basisrapport · ${esc(report.revision)} · ${report.mode==='synthetic'?'Fictieve testgegevens':'Lokale analyse'}</p>
 <h2>Jouw situatie</h2><p>Aansluiting: ${esc(report.situation.phase??'Onbekend')} · Doel: ${formatLabel(report.situation.goal)} · Zonnepanelen: ${formatLabel(report.situation.solar)} · Jaarverbruik: ${esc(report.situation.annual??'Onbekend')} kWh · Opwek: ${esc(report.situation.generation??'Onbekend')} kWh · Teruglevering: ${esc(report.situation.export??'Onbekend')} kWh</p>
 <h2>Offertes</h2>${report.offers.map(o=>`<p>Offerte ${o.id} · ${esc(o.model??'Model onbekend')} · vermeld bedrag ${o.price.observedMinor===null?'onbekend':esc(new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(o.price.observedMinor/100))} · btw-basis ${formatLabel(o.price.taxBasis)} · installatie ${formatLabel(o.installation.type)} · inbegrepen ${esc(o.installation.inclusions.join(', ')||'onbekend')} · uitgesloten ${esc(o.installation.exclusions.join(', ')||'onbekend')} · garantiedekking ${formatLabel(o.warranty.coverage)} · voorwaarden ${esc(o.warranty.conditions.join(', ')||'onbekend')} · uitsluitingen ${esc(o.warranty.exclusions.join(', ')||'onbekend')}</p>`).join('')}
 <h2>Gegevens en herkomst</h2><div class="compare" tabindex="0"><table><thead><tr><th>Kenmerk</th>${report.offers.map(o=>'<th>Offerte '+o.id+'</th>').join('')}</tr></thead><tbody>
 ${Object.entries(TECH).map(([k,label])=>`<tr><th>${esc(label)}</th>${report.offers.map(o=>`<td>${formatLabel(o.technical[k].value)} · ${formatLabel(o.technical[k].status)} · bron ${formatLabel(o.technical[k].original)} · pagina ${esc(o.technical[k].page??'–')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 ${comparisonView(offers,{...options,hideTable:true})}<p>Bron: gecontroleerde offertegegevens en eventuele gebruikerscorrecties. Peildatum ${esc(report.referenceTime)} · ${esc(report.schema)} · ${esc(report.ruleVersion)}.</p>
 <p>Onbekende waarden blijven onbekend. Dit rapport geeft geen installatiegarantie.</p></section>`;
}
