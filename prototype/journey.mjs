import {expertRequest,loadReportModels} from '../wg006/client.mjs';
import {buildReport,reportMarkup} from '../wg006/report.mjs';
import {quoteControls,updateQuote} from '../comparison/quote-controls.mjs';
import {fromOffer,compareTechnical,catalogAlternatives,attachQuoteEvidence,offerBinding} from '../comparison/engine.mjs';
import {testMode} from '../comparison/test-mode.mjs';
import {fixture} from '../comparison/fixtures.mjs';
import {comparisonView} from '../comparison/view.mjs';
import {loadMarketReview,marketReview,setMarketQuery,testMarketDocument,marketAction} from '../intelligence/src/market-review.mjs';
import {loadCatalog} from '../intelligence/src/catalog-loader.mjs';
import {catalogView,detailView,compareView,brandsView} from '../intelligence/src/catalog-view.mjs';
const expertMode=new URLSearchParams(location.search).get('expert')==='1';
let reportModels=[];
if(expertMode)reportModels=await loadReportModels().catch(()=>[]);
let withdrawn=false;const priorDossiers=[];
let analysisId=crypto.randomUUID(),analyticsConsent=false,analyticsReady=false,analysisStarted=false,analysisMeasured=false,pendingCreate=null;
let dossierKey=crypto.randomUUID(),submittedRevision=null,expertBusy=false,expertMessage='',reportMail=false,reportEmail='';
let reportCache=null;
function currentReport(){
 const data=offers.map(comparisonOffer),options={now:analysisTime,mode:syntheticTest?'synthetic-test':'market',
  alternatives:catalogAlternatives(catalogSnapshot,testData?.approval||null,analysisTime,syntheticTest?'synthetic-test':'market'),situation:comparisonSituation()};
 const key=JSON.stringify([data,options]);
 if(reportCache?.key!==key)reportCache={key,data,options,report:buildReport(data,{...options,models:reportModels})};
 return reportCache;
}
function expertPanel(){
 return `<section class="panel"><h2>Bespreek je rapport</h2><p>NIVO Groep Holland B.V. kan je telefonisch helpen met de technische beoordeling. WattGoedkoper is een initiatief van NIVO en vergelijkt niet de volledige markt. Deze omgeving gebruikt uitsluitend fictieve gegevens en verstuurt niets extern.</p>
 ${dossier?`<p role="status">Fictief dossier ${esc(dossier)} · ${withdrawn?'ingetrokken':'ontvangst opgeslagen'}. Overdracht uitsluitend via lokale mock. Beoogde opvolging binnen één werkdag. Een nieuwe analyse trekt dit dossier niet in.</p>${withdrawn?'':'<button class="btn ghost" data-do="withdraw-expert">Toestemming intrekken</button>'}`:''}
 ${pendingCreate?`<button class="btn primary" data-do="recover-expert">Herstel ontvangst</button>`:!withdrawn&&(!dossier||submittedRevision!==currentReport().report.revision)?`<label><input id="expert-consent" type="checkbox" ${consent?'checked':''}> Ik vraag vrijwillig telefonisch advies en geef toestemming om mijn fictieve contactgegevens en dit rapport met NIVO te delen.</label>
 ${consent?`<p>Gebruik uitsluitend: Demo Consument, +31000000000 en eventueel demo@example.test.</p>${input('Naam','name',contact.name,'contact')}${input('Telefoon','phone',contact.phone,'contact')}${input('E-mail (optioneel)','email',contact.email,'contact')}
 ${btn(dossier?'Werk fictief dossier bij':'Bevestig adviesaanvraag','submit-expert','primary')}`:'<p>Je kunt het volledige rapport zonder advies bekijken.</p>'}`:' '}
 ${btn(dossier?'Verder met rapport':'Verder zonder persoonlijk advies','decline-expert','ghost')}
 ${expertMessage?`<p role="status" class="notice">${esc(expertMessage)}</p>`:''}</section>`;
}
async function expertAction(action){
 if(expertBusy)return;
 expertBusy=true;expertMessage='';
 try{
  if(action==='recover-expert'){
   const result=await expertRequest('recover',{key:dossierKey});dossier=result.id;submittedRevision=result.revision;withdrawn=result.withdrawn;pendingCreate=null;expertMessage='Ontvangst hersteld.';
  }else if(action==='submit-expert'){
   if(!consent)throw Error('Bevestig eerst de toestemming.');
   const {report}=currentReport();
   const body={key:dossierKey,id:dossier,...contact,consent:true,consentVersion:'wg006-local-v1',report};
   if(!dossier)pendingCreate??=body;
   const sent=dossier?body:pendingCreate;const result=await expertRequest(dossier?'update':'create',sent);pendingCreate=null;
   dossier=result.id;submittedRevision=sent.report.revision;expertMessage='Fictieve adviesaanvraag bevestigd.';
  }else if(action==='withdraw-expert'){
   await expertRequest('withdraw',{id:dossier});submittedRevision=null;consent=false;contact={name:'',phone:'',email:''};withdrawn=true;expertMessage='Toestemming ingetrokken. Het dossier blijft geregistreerd als ingetrokken.';
  }else if(action==='report-mock'){
   await expertRequest('report_mock',{email:reportEmail,consent:reportMail,report:currentReport().report,analysisKey:analysisMeasured&&analyticsConsent&&analyticsReady?analysisId:null});expertMessage='Rapportmail lokaal gesimuleerd. Geen bericht verzonden.';reportMail=false;
  }
 }catch(e){if(e.status>=400&&e.status<500)pendingCreate=null;expertMessage=e.message}
 finally{expertBusy=false;render()}
}
function startAnalysis(){if(!analysisStarted){analysisStarted=true;analysisMeasured=analyticsConsent&&analyticsReady;measure('analysis_started')}}
function measure(event){
 if(expertMode&&analyticsConsent&&analyticsReady&&analysisMeasured)expertRequest('event',{event,key:analysisId}).catch(()=>{});
}
const syntheticTest=new URLSearchParams(location.search).get('comparison-test')==='1';
let analysisTime=new Date().toISOString(),testData=syntheticTest?testMode(analysisTime):null;
let catalogSnapshot=testData?.snapshot||await loadCatalog().catch(()=>({release_id:null,configurations:[]}));
let catalogItems=catalogSnapshot.configurations;
function comparisonOffer(o,i){
 const raw=fromOffer(o.document?.offer,i+1,o.compareMeta,o.productId||null);
 const bound=syntheticTest?attachQuoteEvidence(raw,o.confirmation,testData.contractFor(i+1),analysisTime,'synthetic-test'):raw;
 const fields={usable_kwh:'usableCapacity',nominal_kwh:'nominalCapacity',inverter_kw:'inverterPower',phase:'connection',ems:'ems',backup:'backup',expandable:'expansion',warranty_years:'warranty'};
 const original=o.document?fromOffer({fields:Object.fromEntries(Object.entries(o.document.offer.fields).map(([k,f])=>[k,{...f,edited:false}]))},i+1,{}):null;
 return {...bound,sourceKind:o.status==='manual'?'manual':'document',originalTechnical:original?Object.fromEntries(Object.entries(compareTechnical(original,original)).map(([k,v])=>[k,v.left])):{},
  sourcePages:original?Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,o.document.offer.fields[f]?.page??null])):{}};
}
function confirmOffer(o,i){
 if(!o.productId)return;
 const raw=fromOffer(o.document?.offer,i+1,o.compareMeta,o.productId);
 o.confirmation={explicit:true,configuration_id:o.productId,binding:offerBinding(raw)};
}

let catalogFilters={};
if(location.hash==='#market-review')await loadMarketReview();
const PRODUCTS=[
 {id:'hyxi-q9',brand:'HYXI',model:'AURA Q9 demo',capacity:'8,6 kWh',power:'5 kW',backup:'ATS demo',ems:'Onbekend',basis:'Geen prijsbasis',source:'Fictieve fixture'},
 {id:'alpha-demo',brand:'AlphaESS',model:'SMILE demo',capacity:'Onbekend',power:'Onbekend',backup:'Onbekend',ems:'Onbekend',basis:'Geen prijsbasis',source:'Broncontrole nodig'},
 {id:'sigen-demo',brand:'Sigenergy',model:'SigenStor demo',capacity:'Onbekend',power:'Onbekend',backup:'Onbekend',ems:'Onbekend',basis:'Geen prijsbasis',source:'Broncontrole nodig'},
 {id:'homecell-demo',brand:'Demomerk',model:'HomeCell 9',capacity:'9 kWh demo',power:'5 kW demo',backup:'Optioneel',ems:'Demo EMS',basis:'Fictief',source:'Demo-bron'}
];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));

const root=document.querySelector('#app');
const fields=['Merk en model','Capaciteit','Omvormervermogen','Aansluiting','Modules','Noodstroom','EMS','Installatie','Meterkast','Garantie','Abonnement','Totaalprijs','Btw','Betaling','Geldig tot'];
const defaults=['Demo HomeCell','9 kWh','5 kW','1-fase','1','Onbekend','Onbekend','Inclusief','Onbekend','Onbekend','Onbekend','Onbekend','Onbekend','Onbekend','Onbekend'];
const scenarios=['Aantrekkelijke offerte','Goedkoper gelijkwaardig alternatief','Afwijkende specificaties','Onvoldoende informatie','Technische beoordeling nodig'];
let offers=[], step=1, consent=false, contact={name:'',email:'',phone:''}, dossier=null, reference=null, situation={}, scenario=0, selected=[], query='', brand='', chooserStep=0, choices={}, manual=false, active=0, message='';
const btn=(label,action,kind='')=>`<button class="btn ${kind}" data-do="${action}">${label}</button>`;
const input=(label,key,value,group)=>`<div class="field"><label for="${group}-${key}">${esc(label)}</label><input id="${group}-${key}" data-group="${group}" data-key="${key}" value="${esc(value)}" placeholder="Onbekend"></div>`;
function add(status='ready'){if(expertMode)startAnalysis();
 if(offers.length===5){message='Maximaal vijf offertes toegestaan.';return}
 const profiles=[
  ['Demo Compact','6 kWh','3 kW','1-fase','1','Nee','Basis','Inclusief','Nee','5 jaar','Geen','€ 5.400','Inclusief','Na installatie','30 dagen'],
  ['Demo HomeCell','9 kWh','5 kW','1-fase','1','Ja','Slim','Inclusief','Ja','10 jaar','Geen','€ 7.200','Inclusief','Na installatie','30 dagen'],
  ['Demo Plus','18 kWh','10 kW','3-fasen','2','Optioneel','Slim','Exclusief','Ja','Onbekend','Onbekend','€ 11.900','Onbekend','Onbekend','14 dagen']
 ];
 const profile=profiles[offers.length%profiles.length];
 const values=Object.fromEntries(fields.map((f,i)=>[f,['unreadable','manual'].includes(status)||status==='partial'&&i>2?'Onbekend':profile[i]]));
 const entry={status,values,edited:{}};
 if(status==='manual'){
  const offer=extract([]);for(const field of Object.values(offer.fields)){field.status='manual';field.method='manual'};
  entry.document={offer,metrics:{pages:0},partial:false};
 }
 offers.push(entry);
 message='';
}
function reset(){if(expertMode&&dossier&&!withdrawn&&!priorDossiers.includes(dossier))priorDossiers.push(dossier);reportCache=null;if(expertMode&&analyticsConsent)expertRequest('analytics',{consent:false,key:analysisId}).catch(()=>{});analyticsConsent=false;analyticsReady=false;analysisId=crypto.randomUUID();analysisStarted=false;analysisMeasured=false;withdrawn=false;pendingCreate=null;dossierKey=crypto.randomUUID();submittedRevision=null;expertMessage='';reportMail=false;reportEmail='';analysisTime=new Date().toISOString();if(syntheticTest){testData=testMode(analysisTime);catalogSnapshot=testData.snapshot;catalogItems=catalogSnapshot.configurations}revision++;processing?.abort();processing=null;cleanup();processingStatus='';offers=[];step=1;consent=false;contact={name:'',email:'',phone:''};dossier=null;reference=null;situation={};scenario=0;manual=false;active=0;message='';}
function nav(){return `<header class="nav shell"><a class="brand" href="#home">wattgoedkoper<span>.</span></a><nav class="navlinks"><a href="#offer">Offertecheck</a><a href="#catalog">Thuisbatterijen</a><a href="#chooser">Keuzehulp</a><a href="/comparison/review.html">Vergelijkingsreview</a><a href="#how">Hoe het werkt</a></nav>${btn('Menu','menu','ghost')}${btn('Check gratis','start','primary')}</header>`}
function home(){return `<main><section class="hero shell"><div><h1>BETAAL NIET TE VEEL VOOR JE BATTERIJ.</h1><p>Heb je een thuisbatterijofferte ontvangen? Ontdek wat je krijgt, wat je betaalt en hoe deze zich verhoudt tot passende alternatieven.</p>${btn('Check gratis mijn offerte','start','primary')}</div><div class="upload"><h2>Check je offerte</h2><div class="drop" data-drop><strong>⇧</strong><strong>Voeg je offerte toe</strong><span>PDF, JPG of PNG · synthetische demo</span>${btn('Kies demo-offerte','add','ghost')}</div>${btn('Handmatig invoeren','manual','ghost')}</div></section><section class="shell benefits"><div class="cards">${['Inzicht in je offerte','Vergelijk passende opties','Kies zelf je vervolgstap'].map((x,i)=>`<article><b>0${i+1}</b><h3>${x}</h3></article>`).join('')}</div></section><section class="lime"><div class="shell"><h2>Meer dan alleen de prijs.</h2><p>Fictieve voorbeeldanalyse</p><div class="metrics"><div>Capaciteit<strong>9 kWh</strong></div><div>Prijsbasis<strong>Te controleren</strong></div><div>Techniek<strong>Voorbeeld</strong></div></div></div></section></main>`}
function table(){return `<div class="compare"><table><thead><tr><th>Kenmerk</th>${offers.map((_,i)=>`<th>Offerte ${i+1}</th>`).join('')}</tr></thead><tbody>${fields.map(f=>`<tr><th>${f}</th>${offers.map(o=>`<td>${esc(o.values[f]||'Onbekend')}<small>${o.status==='manual'?'Handmatig opgegeven':o.edited[f]?'Gecorrigeerd':o.values[f]==='Onbekend'?'Onbekend':'Demo-herkend'}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div>`}
function demoComparison(){
 const now=new Date().toISOString();
 const mapped=offers.map((o,i)=>{
  const base=fixture('equivalent',now).offers[0],v=o.values||{};
  base.id=i+1;base.label='Offerte '+(i+1)+' · fictief';
  const num=s=>{const m=String(s||'').match(/(\d+(?:[.,]\d+)?)/);return m?Number(m[1].replace(',','.')):null};
  const known=(value)=>({value,status:value===null?'unknown':'manual'});
  base.technical={usable_kwh:known(num(v.Capaciteit)),nominal_kwh:known(null),inverter_kw:known(num(v.Omvormervermogen)),
   phase:known(num(v.Aansluiting)),ems:known(v.EMS==='Onbekend'?null:v.EMS),backup:known(v.Noodstroom==='Ja'?true:v.Noodstroom==='Nee'?false:null),
   expandable:known(null),warranty_years:known(num(v.Garantie))};
  base.price.amount_minor=null;base.price_confirmed=false;base.scope=null;base.recurring=null;base.proofs={};
  const amount=String(v.Totaalprijs||'').replace(/[^0-9]/g,'');
  if(amount&&v.Totaalprijs!=='Onbekend')base.price.amount_minor=Number(amount)*100;
  return base;
 });
 return comparisonView(mapped,{now,hideTable:true,alternatives:[],situation:comparisonSituation()});
}
function report(){return '<div class="report"><span class="tag">Synthetisch rapport</span><h2>Jouw situatie</h2><p>'+ (Object.entries(situation).map(([k,v])=>esc(k)+': '+esc(v)).join(' · ')||'Niet ingevuld')+'</p><h2>Alle offertes en vergelijking</h2>'+table()+demoComparison()+'<p><a href="/comparison/review.html">Open de afzonderlijke synthetische scenarioreview</a></p></div>'}
function identificationView(o,i){
 const candidates=o.document?.identification||[];
 const chosen=catalogItems.find(c=>c.identity.id===o.productId);
 const fieldsToCompare=[['usableCapacity','usable_kwh'],['inverterPower','inverter_kw']];
 const differences=chosen?fieldsToCompare.flatMap(([field,key])=>{
  const actual=o.document.offer.fields[field];const known=chosen.facts[key];
  const value=effectiveValue(actual);
  return value!==null&&known?.quality==='verified'&&value!==known.value?[`Afwijking ${labels[field]} · offerte ${value} · catalogus ${known.value}`]:[];
 }):[];
 return `<p>Catalogusversie: ${esc(o.document?.catalogRelease||catalogSnapshot.release_id||'Onbekend')}</p><label>Productidentificatie <select data-identify="${i}"><option value="">Niet bevestigd</option>${[...candidates,...catalogItems.filter(x=>!candidates.some(c=>c.id===x.identity.id)).map(x=>({id:x.identity.id,match:'Handmatige keuze'}))].map(c=>{const item=catalogItems.find(x=>x.identity.id===c.id);return item?`<option value="${esc(c.id)}" ${o.productId===c.id?'selected':''}>${esc(item.identity.brand)} · ${esc(item.identity.model_number)} · ${esc(c.match)}</option>`:''}).join('')}</select></label>${differences.map(d=>`<p role="status">${esc(d)}</p>`).join('')}`;
}
function documentReview(){
 return offers.map((o,i)=>o.document?`<section class="panel"><h2>Broncontrole offerte ${i+1}</h2>${identificationView(o,i)}${quoteControls(o.compareMeta,i)}${o.productId?btn(o.confirmation&&o.confirmation.binding===offerBinding(fromOffer(o.document.offer,i+1,o.compareMeta,o.productId))?'Gegevens bevestigd':'Bevestig product en huidige gegevens','bind-offer:'+i,'ghost'):''}${Object.entries(o.document.offer.fields).map(([k,f])=>`<div class="field"><label>${esc(labels[k]||k)} · ${esc(f.status)} <input data-doc="${i}" data-field-key="${k}" value="${esc(formatValue(k,effectiveValue(f)))}" placeholder="Onbekend"></label><small>Pagina ${f.page??'–'} · ${esc(f.original??'Geen bronwaarde')}</small>${f.candidates.length>1?`<small>Kandidaten: ${f.candidates.map(c=>esc(formatValue(k,c.value))).join(' / ')}</small>`:''}${effectiveValue(f)!==null?btn(f.confirmed?'Bevestigd':'Bevestig waarde','confirm-doc:'+i+':'+k,'ghost'):''}</div>`).join('')}</section>`:'').join('');
}
function documentSummary(){
 if(!offers.some(o=>o.document))return '';
 return `<section class="panel"><h2>Alle offertes · productidentificatie</h2>${offers.map((o,i)=>{const c=catalogItems.find(x=>x.identity.id===o.productId);return `<p>Offerte ${i+1} · ${c?esc(c.identity.brand)+' · '+esc(c.identity.model_number):'Niet bevestigd'} · catalogus ${esc(o.document?.catalogRelease||'onbekend')}</p>`}).join('')}</section><section class="compare"><h2>Gecontroleerde documentgegevens</h2><table><thead><tr><th>Veld</th>${offers.map((_,i)=>`<th>Offerte ${i+1}</th>`).join('')}</tr></thead><tbody>${Object.keys(RULES).map(k=>`<tr><th>${esc(labels[k]||k)}</th>${offers.map(o=>{const f=o.document?.offer.fields[k],manual=o.values[fields[fieldMap.indexOf(k)]];return `<td>${esc(f?formatValue(k,effectiveValue(f))||'Onbekend':manual||'Onbekend')}<small>${esc(f?({manual:'Handmatig opgegeven',corrected:'Gecorrigeerd',unknown:'Onbekend',literal:'Herkend',conflict:'Conflicterend',uncertain:'Onzeker'}[f.status]||f.status):(o.status==='manual'?'Handmatig opgegeven':'Demo'))}</small></td>`}).join('')}</tr>`).join('')}</tbody></table></section>`;
}
function situationForm(){
 const choices={'Aansluiting':['Weet ik niet','1-fase','3-fasen'],'Zonnepanelen':['Weet ik niet','Ja','Nee'],
  'Contract':['Weet ik niet','Vast','Variabel','Dynamisch'],'Doel':['Weet ik niet','Eigen verbruik','Noodstroom','Dynamisch'],
  'Elektrische auto':['Weet ik niet','Ja','Nee'],'Warmtepomp':['Weet ik niet','Ja','Nee']};
 const keys=['Aansluiting','Zonnepanelen','Jaarverbruik',...(situation.Zonnepanelen==='Ja'?['Opwek','Teruglevering']:[]),'Contract','Doel','Elektrische auto','Warmtepomp'];
 return keys.map(k=>choices[k]?`<div class="field"><label for="situation-${esc(k)}">${esc(k)}</label><select id="situation-${esc(k)}" data-group="situation" data-key="${esc(k)}"><option value="">Kies een antwoord</option>${choices[k].map(v=>`<option ${situation[k]===v?'selected':''}>${esc(v)}</option>`).join('')}</select></div>`:
  input(k+' (kWh per jaar)',k,situation[k],'situation')).join('')+
  `<fieldset><legend>Optioneel · representatief tijdvak</legend><p>Gebruik gemeten of zelf opgegeven waarden voor hetzelfde tijdvak.</p>
  ${[['Beschikbare laadenergie (kWh)','intervalAvailable'],['Energievraag (kWh)','intervalDemand'],['Duur (uren)','intervalHours']].map(([l,k])=>input(l,k,situation[k],'situation')).join('')}
  <label><input type="checkbox" id="interval-confirm" ${situation.intervalConfirmed?'checked':''}> Waarden horen bij hetzelfde tijdvak</label></fieldset>`;
}
function comparisonSituation(){
 return {annual_kwh:situation.Jaarverbruik,solar:({Ja:'yes',Nee:'no'})[situation.Zonnepanelen],
  phase:({'1-fase':'1','3-fasen':'3'})[situation.Aansluiting],goal:({'Eigen verbruik':'self-use',Noodstroom:'backup',Dynamisch:'dynamic'})[situation.Doel],
  export_kwh:situation.Teruglevering, generation_kwh:situation.Opwek,contract:situation.Contract,interval:situation.intervalConfirmed&&['intervalAvailable','intervalDemand','intervalHours'].every(k=>situation[k]!==undefined&&situation[k]!=='')?{confirmed:true,available_kwh:Number(situation.intervalAvailable),demand_kwh:Number(situation.intervalDemand),hours:Number(situation.intervalHours)}:null};
}
function offer(){let body='';
if(step===1)body=`<h1>Jouw offertes</h1><div class="drop" data-drop>⇧ <p>Alleen synthetische voorbeelden</p>${btn('Voeg demo toe','add','ghost')}${btn('Gedeeltelijk','partial','ghost')}${btn('Onleesbaar','unreadable','ghost')}${btn('Handmatig','manual','ghost')}</div>${offers.map((o,i)=>`<div class="file">Offerte ${i+1} · ${o.status} ${btn('Verwijder','remove-'+i,'ghost')}</div>`).join('')}`;
if(step===2)body=`<h1>Jouw situatie</h1>${situationForm()}`;
if(step===3&&expertMode)body=`<h1>Persoonlijk advies</h1><p>Je kunt je rapport direct bekijken. Telefonisch advies van NIVO Groep Holland B.V. is vrijwillig. Je bevestigt de aanvraag pas na controle van je rapport.</p><label><input type="checkbox" id="consent" ${consent?'checked':''}> Ik wil na de controle eventueel persoonlijk advies aanvragen</label>${dossier?`<p>Bevestigd dossier ${esc(dossier)} · ${withdrawn?'ingetrokken':'actief'}</p>${withdrawn?'':btn('Toestemming intrekken','withdraw-expert','ghost')}`:''}${pendingCreate?btn('Herstel ontvangst','recover-expert','ghost'):''}${btn('Verder zonder persoonlijk advies','out','ghost')}`;
if(step===3&&!expertMode)body=`<h1>Persoonlijk advies</h1><label><input type="checkbox" id="consent" ${consent?'checked':''}> Ik wil persoonlijk advies van NIVO</label>${consent?Object.keys(contact).map(k=>input(k,k,contact[k],'contact')).join(''):''}<p>Je krijgt hetzelfde basisrapport zonder advies. Gebruik uitsluitend fictieve gegevens.</p>${btn('Verder zonder persoonlijk advies','out','ghost')}`;
if(step===4)body=`<h1>Analyse</h1><p>Demonstratiestatus</p>${['Ontvangen','Uitlezen','Herkennen','Controleren','Vergelijken','Rapport voorbereiden'].map(x=>`<div class="option">${x}<span class="tag">Demo</span></div>`).join('')}`;
if(step===5)body=`<h1>Gegevens controleren</h1><div class="actions">${offers.map((_,i)=>btn('Offerte '+(i+1),'tab-'+i,active===i?'primary':'ghost')).join('')}</div>${offers[active]?fields.map(f=>input(f,f,offers[active].values[f],'edit')).join(''):''}`;
if(step===6)body='<h1>Jouw dashboard</h1>'+ (offers.some(o=>['unreadable','partial','manual'].includes(o.status))?'<p class="notice">Beperkte analyse · ontbrekende gegevens blijven onbekend.</p>':'')+table()+demoComparison()+'<p><a href="/comparison/review.html">Bekijk uitgewerkte fictieve scenario’s</a></p>';
if(step===7)body=report()+btn('Print / PDF','print','primary')+btn('Nieuwe analyse','reset','ghost');
if(step===5&&offers.some(o=>o.document||o.origin==='document'))body='<h1>Gegevens controleren</h1>'+documentReview();
if((step===6||step===7)&&offers.some(o=>o.document||o.origin==='document'))body=(step===7?`<h1>Basisrapport</h1><h2>Jouw situatie</h2><p>${Object.entries(situation).map(([k,v])=>esc(k)+': '+esc(v)).join(' · ')||'Niet ingevuld'}</p>`:'<h1>Jouw dashboard</h1>')+documentSummary()+comparisonView(offers.map(comparisonOffer),{now:analysisTime,mode:syntheticTest?'synthetic-test':'market',hideTable:offers.some(o=>o.document),alternatives:catalogAlternatives(catalogSnapshot,testData?.approval||null,analysisTime,syntheticTest?'synthetic-test':'market'),situation:comparisonSituation()})+(step===7?btn('Print / PDF','print','primary')+btn('Nieuwe analyse','reset','ghost'): '<p>Controleer de bronwaarden en ontbrekende gegevens. Er wordt geen marktoordeel gegeven.</p>');
if(expertMode&&(step===6||step===7)){
 const {data,options,report}=currentReport();
 body=`<h1>${step===7?'Basisrapport':'Jouw dashboard'}</h1>${step===6?expertPanel():''}
 ${reportMarkup(report,data,options)}
 ${step===6?'':`<section class="panel"><h2>Optionele rapportmail</h2><p>Los van advies en marketing. Alleen een lokale simulatie.</p>
 ${input('Fictief e-mailadres','email',reportEmail,'report-email')}<label><input type="checkbox" id="report-mail-consent" ${reportMail?'checked':''}> Bevestig afzonderlijke rapportmail</label>${btn('Simuleer rapportmail','report-mock','ghost')}</section>
 ${btn('Print / PDF','print','primary')}${btn('Bespreek met expert','open-expert','ghost')}${btn('Nieuwe analyse','reset','ghost')}${expertMessage?`<p role="status">${esc(expertMessage)}</p>`:''}`}`;
}
return `<main class="shell route">${expertMode?`<p class="notice">Lokale WG-006-omgeving · uitsluitend fictieve gegevens</p><label><input id="analytics-consent" type="checkbox" ${analyticsConsent?'checked':''}> Sta afzonderlijke geaggregeerde gebruiksmeting toe voor een volgende analysestart</label>`:''}${syntheticTest?'<p class="notice">Geïsoleerde synthetische acceptatietest · geen marktadvies.</p>':''}<div class="eyebrow">Offertecheck · stap ${step} van 7</div><div class="panel journey-panel">${step===1&&expertMode&&(priorDossiers.length||expertMessage==='Eerdere aanvraag ingetrokken.')?`<section class="panel"><h2>Eerdere aanvragen in deze sessie</h2><p>Een nieuwe analyse trekt eerdere aanvragen niet in.</p>${expertMessage?`<p role="status">${esc(expertMessage)}</p>`:''}${priorDossiers.map(id=>`<p>${esc(id)} ${btn('Toestemming intrekken','withdraw-prior:'+id,'ghost')}</p>`).join('')}</section>`:''}${step===1?filePicker():''}${dossier&&step>=4?`<p role="status" class="notice success">Fictieve adviesaanvraag bevestigd · ${esc(dossier)} · Analyse in voorbereiding</p>`:''}${body}${message?`<p role="status" class="notice">${esc(message)}</p>`:''}<div class="actions">${step>1&&step<7?btn('Terug','back','ghost'):''}${step<7?btn('Verder','next','primary'):''}</div></div></main>`}
function currentRoute(){
 if(location.hash)return location.hash.slice(1);
 const parts=location.pathname.split('/').filter(Boolean).slice(1);
 if(parts[0]==='offertecheck')return 'offer';
 if(parts[0]!=='thuisbatterijen')return 'home';
 if(parts[1]==='merken')return 'brands';
 if(parts[1]==='vergelijken')return 'compare';
 if(parts[1]==='keuzehulp')return 'chooser';
 if(parts[1]&&parts[2]){
  const item=catalogItems.find(c=>c.identity.brand.toLowerCase().replace(/[^a-z0-9]+/g,'-')===parts[1]&&c.identity.model_number.toLowerCase().replace(/[^a-z0-9]+/g,'-')===parts[2]);
  return 'detail:'+(item?.identity.id||'unknown');
 }
 return 'catalog';
}
function render(){const referenceTime=new Date().toISOString();const route=currentRoute();let content=route==='market-review'?marketReview():route==='home'?home():route==='offer'?offer():route==='catalog'?catalogView(catalogItems,catalogFilters,referenceTime,catalogSnapshot.data_mode):route==='brands'?brandsView(catalogItems,catalogSnapshot.data_mode):route==='compare'?compareView(catalogItems,selected,referenceTime,catalogSnapshot.data_mode):route==='chooser'?chooser():route.startsWith('detail:')?detailView(catalogItems.find(c=>c.identity.id===route.slice(7)),catalogItems,referenceTime,catalogSnapshot.data_mode):route==='admin'?'<main class="shell route"><h1>Beheerpreview</h1><p>Synthetische werkvoorraad · 128 analyses</p></main>':'<main class="shell route"><h1>Hoe het werkt</h1><p>Voeg toe, controleer en vergelijk.</p></main>';root.innerHTML=nav()+content+'<footer class="footer"><div class="shell">WattGoedkoper · initiatief van NIVO Groep Holland B.V. · lokale demo</div></footer>';if(route==='home')root.querySelector('.upload')?.insertAdjacentHTML('beforeend',filePicker());document.querySelectorAll('[data-do="menu"]').forEach(x=>x.classList.add('menu'))}
function catalog(){return `<main class="shell route"><h1>Thuisbatterijen</h1><div class="catalog-controls"><input aria-label="Zoeken" data-search value="${esc(query)}"><select aria-label="Merk" id="brand"><option value="">Alle merken</option>${PRODUCTS.map(p=>`<option ${brand===p.id?'selected':''} value="${p.id}">${p.brand}</option>`).join('')}</select>${btn('Vergelijk selectie','compare','ghost')}</div><div class="productgrid">${PRODUCTS.filter(p=>(!brand||p.id===brand)&&(`${p.brand} ${p.model}`).toLowerCase().includes(query.toLowerCase())).map(p=>`<article class="product"><div class="visual">⌁</div><h2>${p.model}</h2><p>${p.capacity}</p>${btn('Details','detail-'+p.id,'ghost')}${btn(selected.includes(p.id)?'Verwijder':'+ Vergelijk','pick-'+p.id,'primary')}</article>`).join('')||'<p>Geen resultaten</p>'}</div></main>`}
function comparison(){return `<main class="shell route"><h1>Productvergelijking</h1><div class="compare"><table><thead><tr><th>Kenmerk</th>${PRODUCTS.filter(p=>selected.includes(p.id)).map(p=>`<th>${p.model}${btn('Verwijder','pick-'+p.id,'ghost')}</th>`).join('')}</tr></thead><tbody>${['capacity','power','backup','ems','basis','source'].map(k=>`<tr><th>${k}</th>${PRODUCTS.filter(p=>selected.includes(p.id)).map(p=>`<td>${p[k]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${btn('Catalogus','catalog','ghost')}</main>`}
function detail(id){const p=PRODUCTS.find(x=>x.id===id);return p?`<main class="shell route"><h1>${p.model}</h1><div class="panel">${['capacity','power','backup','ems','basis','source'].map(k=>`<p>${k} · ${p[k]}</p>`).join('')}${btn('Vergelijk','pick-'+id,'primary')}${btn('Vergelijk selectie','compare','ghost')}</div></main>`:catalog()}
const questions=['Aansluiting','Zonnepanelen','Doel'];
const answers=[['Weet ik niet','1-fase','3-fasen'],['Weet ik niet','Ja','Nee'],['Weet ik niet','Eigen verbruik','Back-up','Oriënteren']];
function chooser(){
 const unknown=Object.values(choices).includes('Weet ik niet')||Object.keys(choices).length<3;
 const phase=choices[0]==='1-fase'?1:choices[0]==='3-fasen'?3:null;
 const matches=!unknown&&phase?catalogItems.filter(c=>c.facts.phase?.quality==='verified'&&c.facts.phase.value===phase):[];
 return `<main class="shell route"><div class="panel narrow"><h1>${chooserStep<3?questions[chooserStep]:'Keuzehulp resultaat'}</h1>${chooserStep<3?answers[chooserStep].map(v=>btn(v,'choice-'+v,choices[chooserStep]===v?'primary':'ghost')).join('')+btn('Verder','choice-next','primary'):`<p>${unknown?'Onvoldoende informatie voor capaciteitsadvies.':'Bekijk de technische kenmerken bij de gekozen aansluiting. Dit is een synthetische selectie.'}</p>${matches.map(c=>btn(esc(c.identity.model_number)+' · '+esc(c.identity.id),'detail:'+c.identity.id,'ghost')).join('')}`+btn('Catalogus','catalog','primary')+btn('Opnieuw','choice-reset','ghost')}</div></main>`;
}
function routeTo(r){if(location.hash==='#'+r)render();else location.hash=r}
document.addEventListener('click',e=>{const el=e.target.closest('[data-do]');if(!el)return;e.preventDefault();e.stopImmediatePropagation();const a=el.dataset.do;if(expertMode&&expertBusy)return;message='';
if(expertMode&&a.startsWith('withdraw-prior:')){
 const id=a.slice(15);if(expertBusy||!priorDossiers.includes(id))return;expertBusy=true;
 expertRequest('withdraw',{id}).then(()=>{const i=priorDossiers.indexOf(id);if(i>=0)priorDossiers.splice(i,1);expertMessage='Eerdere aanvraag ingetrokken.'}).catch(e=>{expertMessage=e.message}).finally(()=>{expertBusy=false;render()});return;
}
if(expertMode&&['submit-expert','withdraw-expert','report-mock','recover-expert'].includes(a)){expertAction(a);return}
if(expertMode&&a==='decline-expert'){consent=false;contact={name:'',phone:'',email:''};render();return}
if(expertMode&&a==='open-expert'){step=6;render();return}
if(a.startsWith('bind-offer:')){const i=+a.slice(11);if(offers[i]){confirmOffer(offers[i],i);render()}return}
if(a.startsWith('confirm-doc:')){const [,i,k]=a.split(':');const f=offers[+i]?.document?.offer.fields[k];if(f&&effectiveValue(f)!==null){f.confirmed=true;render()}return}
if(a==='cancel-processing'){processing?.abort();return}
if(expertMode&&a==='reset'&&pendingCreate){expertMessage='Herstel eerst de ontvangst voordat je een nieuwe analyse start.';render();return}
if(a==='start'&&expertMode&&pendingCreate){expertMessage='Herstel eerst de ontvangst.';render();return}
if(a==='start'){reset();routeTo('offer')}
else if(a==='manual'){
 if(!location.hash||location.hash==='#home')reset();
 add('manual');active=Math.max(0,offers.length-1);routeTo('offer');
}
else if(a==='add'&&(!location.hash||location.hash==='#home')){reset();add();routeTo('offer')}
else if(['add','partial','unreadable'].includes(a)){add(a==='add'?'ready':a);render()}
else if(a.startsWith('remove-')){offers.splice(+a.slice(7),1);active=0;render()}
else if(a==='next'){
 const invalid=document.querySelector('input:invalid');if(invalid){invalid.reportValidity();return}
 if(processing)message='Wacht tot de verwerking klaar is of annuleer.';
 else if(step===1&&!offers.length)message='Voeg een offerte toe of kies handmatig.';
 else if(!expertMode&&step===3&&consent&&(!contact.name.trim()||!contact.email.includes('@')||!contact.phone.trim()))message='Vul de fictieve contactgegevens in.';
 else {if(!expertMode&&step===3&&consent&&!dossier){reference??='WG-DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase();dossier=reference}step=Math.min(7,step+1);if(expertMode&&step===6){const good=offers.filter(o=>o.status==='Analyse beschikbaar'||o.status==='manual').length;const partial=offers.some(o=>o.status==='Gedeeltelijk verwerkt');measure(good===offers.length?'analysis_completed':good||partial?'analysis_partial':'analysis_failed');}if(expertMode&&step===7)measure('report_viewed')}
 render()
}
else if(a==='out'){consent=false;if(!expertMode)dossier=null;contact={name:'',email:'',phone:''};step=4;render()}
else if(a==='back'){step--;render()}
else if(a.startsWith('tab-')){active=+a.slice(4);render()}
else if(a.startsWith('scenario-')){scenario=+a.slice(9);render()}
else if(a==='reset'){reset();routeTo('offer')}
else if(a==='print'){if(expertMode)measure('pdf_action');window.print()}
else if(a==='menu'){document.querySelector('.navlinks').classList.toggle('open')}
else if(a==='clear-filters'){catalogFilters={};render()}
else if(a.startsWith('brand:')){catalogFilters={brand:a.slice(6)};routeTo('catalog')}
else if(a.startsWith('pick-')){const id=a.slice(5);selected=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id];render()}
else if(a.startsWith('detail-'))routeTo('detail:'+a.slice(7));
else if(a==='compare')routeTo('compare');
else if(a==='choice-reset'){chooserStep=0;choices={};render()}
else if(a.startsWith('choice-')){if(a==='choice-next')chooserStep=Math.min(3,chooserStep+1);else choices[chooserStep]=a.slice(7);render()}
else routeTo(a);
},true);
document.addEventListener('input',e=>{const el=e.target;if(el.dataset.group==='edit'&&offers[active]){offers[active].values[el.dataset.key]=el.value;offers[active].edited[el.dataset.key]=true}if(el.dataset.group==='situation')situation[el.dataset.key]=el.value;if(el.dataset.group==='contact')contact[el.dataset.key]=el.value;if(el.dataset.group==='report-email')reportEmail=el.value;if(el.hasAttribute('data-search')){catalogFilters.query=el.value;query=el.value;const pos=el.selectionStart;render();const next=document.querySelector('[data-search]');next.focus();next.setSelectionRange(pos,pos)}});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='analytics-consent'){analyticsConsent=el.checked;analyticsReady=false;if(!el.checked)analysisMeasured=false;const enabled=el.checked;expertRequest('analytics',{consent:enabled,key:analysisId}).then(()=>{analyticsReady=enabled;}).catch(()=>{analyticsConsent=false;el.checked=false});return}
 if(el.id==='expert-consent'){consent=el.checked;if(!consent)contact={name:'',phone:'',email:''};render();return}
 if(el.id==='report-mail-consent'){reportMail=el.checked;return}
 if(el.id==='interval-confirm'){situation.intervalConfirmed=el.checked;return}
 if(el.dataset.group==='situation'&&el.tagName==='SELECT'){situation[el.dataset.key]=el.value;if(el.dataset.key==='Zonnepanelen'){if(el.value!=='Ja'){delete situation.Opwek;delete situation.Teruglevering}render()}return}
 if(el.hasAttribute('data-quote')){const o=offers[+el.dataset.quote];if(o){o.confirmation=null;const b=document.querySelector('[data-do="bind-offer:'+el.dataset.quote+'"]');if(b)b.textContent='Bevestig product en huidige gegevens';o.compareMeta=updateQuote(o.compareMeta||{},el,analysisTime);if(el.dataset.meta==='validUntil'){o.compareMeta.priceConfirmed=false;const c=document.querySelector('[data-quote="'+el.dataset.quote+'"][data-meta="priceConfirmed"]');if(c)c.checked=false}if(['includes','excludes','scopeType'].includes(el.dataset.meta)){const c=document.querySelector('[data-quote="'+el.dataset.quote+'"][data-meta="scopeConfirmed"]');if(c)c.checked=false}}return}
 if(el.id==='local-files'){const files=[...el.files];if(!location.hash||location.hash==='#home'){reset();routeTo('offer')}ingest(files);return}
 if(el.hasAttribute('data-doc')){
  const field=offers[+el.dataset.doc]?.document?.offer.fields[el.dataset.fieldKey];if(!field)return;
  try{const o=offers[+el.dataset.doc];o.confirmation=null;o.document.offer.fields[el.dataset.fieldKey]=correct(field,el.value);if(['totalIncl','totalExcl','vatRate'].includes(el.dataset.fieldKey)&&o.compareMeta)o.compareMeta.priceConfirmed=false;render()}
  catch(error){el.setCustomValidity(error.message);el.reportValidity();el.addEventListener('input',()=>el.setCustomValidity(''),{once:true})}
  return;
 }
 if(el.hasAttribute('data-identify')){const o=offers[+el.dataset.identify];if(o){o.productId=el.value;o.confirmation=null}render();return}
 if(el.id==='consent'){consent=el.checked;if(!consent&&!expertMode){dossier=null;contact={name:'',email:'',phone:''}}render()}
 if(el.id==='brand'){brand=el.value;render()}
 if(el.dataset.filter){catalogFilters[el.dataset.filter]=el.value;render()}
});
document.addEventListener('dragover',e=>{if(e.target.closest('[data-drop]'))e.preventDefault()});
document.addEventListener('drop',e=>{if(!e.target.closest('[data-drop]'))return;e.preventDefault();const files=[...e.dataTransfer.files];if(!location.hash||location.hash==='#home'){reset();routeTo('offer')}ingest(files)});
window.addEventListener('hashchange',render);
import {processFile,cleanup} from '../engine/process.mjs';
import {correct,formatValue,normalize,RULES,LIMITS,effectiveValue,extract} from '../engine/model.mjs';
const fieldMap=['model','usableCapacity','inverterPower','connection','modules','backup','ems','installation','meter','warranty','subscription','totalIncl','vatRate','payment','validity'];
const labels={manufacturer:'Fabrikant',model:'Productmodel',nominalCapacity:'Nominale capaciteit',usableCapacity:'Bruikbare capaciteit',moduleCapacity:'Capaciteit per module',modules:'Aantal modules',inverterPower:'Omvormervermogen',batteryPower:'Batterijvermogen',connection:'Aansluiting',backup:'Noodstroom',ems:'EMS',expansion:'Uitbreidbaarheid',installation:'Installatie',commissioning:'Inbedrijfstelling',meter:'Meterkast',wiring:'Bekabeling',materials:'Materialen',exclusions:'Uitsluitingen',extras:'Optioneel meerwerk',warranty:'Productgarantie',performanceWarranty:'Prestatiegarantie',installationWarranty:'Installatiegarantie',warrantyTerms:'Garantievoorwaarden',maintenance:'Onderhoud',subscription:'Abonnement',totalIncl:'Totaal incl. btw',totalExcl:'Totaal excl. btw',vatAmount:'Btw-bedrag',vatRate:'Btw-percentage',discount:'Korting',subtotal:'Subtotaal',payment:'Betalingsvoorwaarden',date:'Offertedatum',validity:'Geldigheid'};
let processing=null,revision=0,processingStatus='';
function filePicker(){return `<label class="btn ghost">Selecteer lokale bestanden <input id="local-files" type="file" accept=".pdf,.jpg,.jpeg,.png" multiple hidden></label>${processingStatus?`<p role="status">${esc(processingStatus)}</p>`:''}${processing?btn('Annuleren','cancel-processing','ghost')+btn('Analyse wissen','reset','ghost'):''}`}
async function ingest(files){
 if(expertMode&&files.length)startAnalysis();
 if(processing)return;
 processing=new AbortController();const current=revision,signal=processing.signal;
 try{for(const file of files){
  if(signal.aborted||current!==revision)break;
  if(offers.length>=5){processingStatus='Maximaal vijf offertes';break}
  const entry={origin:'document',status:'Verwerken',values:Object.fromEntries(fields.map(f=>[f,'Onbekend'])),edited:{},document:null};
  offers.push(entry);render();
  try{
   const used=offers.reduce((n,o)=>n+(o.document?.metrics.pages||0),0);
   const result=await processFile(file,t=>{if(current===revision){processingStatus=t;render()}},signal,LIMITS.totalPages-used,catalogSnapshot);
   if(current!==revision)break;
   entry.document=result;entry.status=result.partial?'Gedeeltelijk verwerkt':'Analyse beschikbaar';
   fieldMap.forEach((k,i)=>{const f=result.offer.fields[k];entry.values[fields[i]]=formatValue(k,f?.value)||'Onbekend'});
  }catch(e){entry.status=signal.aborted?'Geannuleerd':e.message}
  if(current===revision)render();
 }}finally{if(current===revision){await cleanup();processing=null;processingStatus=signal.aborted?'Geannuleerd':'Verwerking afgerond';render()}}
}
render();

window.addEventListener('hashchange',async()=>{if(currentRoute()==='market-review'){await loadMarketReview();render()}});
document.addEventListener('input',e=>{if(e.target.matches('[data-market-search]')){setMarketQuery(e.target.value);const pos=e.target.selectionStart;render();const el=document.querySelector('[data-market-search]');el?.focus();el?.setSelectionRange(pos,pos)}});

document.addEventListener('change',async e=>{if(e.target.matches('[data-market-file]')){await testMarketDocument(e.target.files[0]);render()}});

document.addEventListener('click',e=>{const el=e.target.closest('[data-market-action]');if(el){e.preventDefault();marketAction(el.dataset.marketAction,el.dataset.id);render();window.scrollTo(0,0)}});

let printDetails=[];
window.addEventListener('beforeprint',()=>{printDetails=[...document.querySelectorAll('.wg-report details:not([open])')];printDetails.forEach(d=>d.open=true)});
window.addEventListener('afterprint',()=>{printDetails.forEach(d=>d.open=false);printDetails=[]});
