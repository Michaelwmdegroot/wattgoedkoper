import {processFile,cleanup} from './runtime/engine/process.mjs';
import {extract,correct,formatValue,effectiveValue,LIMITS} from './runtime/engine/model.mjs';
import {fromOffer,compareTechnical,attachQuoteEvidence,offerBinding,normalizedPrice,catalogAlternatives,TECH} from './runtime/comparison/engine.mjs';
import {quoteControls,updateQuote} from './runtime/comparison/quote-controls.mjs';
import {escape as esc} from './runtime/comparison/view.mjs';
import {buildReport,reportMarkup} from './runtime/report.mjs';
import models from './runtime/models.mjs';
const app=document.querySelector('#app');
const labels={manufacturer:'Fabrikant',model:'Productmodel',nominalCapacity:'Nominale capaciteit',usableCapacity:'Bruikbare capaciteit',moduleCapacity:'Capaciteit per module',modules:'Aantal modules',inverterPower:'Omvormervermogen',batteryPower:'Batterijvermogen',connection:'Aansluiting',backup:'Noodstroom',ems:'EMS',expansion:'Uitbreidbaarheid',installation:'Installatie',commissioning:'Inbedrijfstelling',meter:'Meterkast',wiring:'Bekabeling',materials:'Materialen',exclusions:'Uitsluitingen',extras:'Meerwerk',warranty:'Productgarantie',performanceWarranty:'Prestatiegarantie',installationWarranty:'Installatiegarantie',warrantyTerms:'Garantievoorwaarden',maintenance:'Onderhoud',subscription:'Abonnement',totalIncl:'Totaal incl. btw',totalExcl:'Totaal excl. btw',vatRate:'Btw (%)',payment:'Betalingsvoorwaarden',validity:'Geldigheid',date:'Offertedatum'};
let offers=[],step=0,situation={},now=new Date().toISOString(),message='',busy=false,controller=null,generation=0,consent=false,contact={},dossier=null,key=crypto.randomUUID(),session=null,pending=false,reportCache=null,withdrawn=false,situationDone=false,market=null,catalogQuery='',catalogDetail=null,catalogSelected=[],analytics=false,analysisKey=crypto.randomUUID(),measured=false,measureQueue=Promise.resolve(),prior=[];
const button=(text,action,style='ghost')=>`<button type="button" class="btn ${style}" data-action="${action}">${esc(text)}</button>`;
const field=(label,key,value='',type='text',extra='')=>`<div class="field"><label>${esc(label)}<input type="${type}" data-situation="${key}" value="${esc(value)}" ${extra}></label></div>`;
const select=(label,key,opts)=>`<div class="field"><label>${esc(label)}<select data-situation="${key}"><option value="">Weet ik niet</option>${opts.map(([v,t])=>`<option value="${v}" ${situation[key]===v?'selected':''}>${esc(t)}</option>`).join('')}</select></label></div>`;
const statuses={literal:'Uitgelezen',derived:'Afgeleid',corrected:'Gecorrigeerd',manual:'Handmatig',unknown:'Onbekend',conflict:'Conflict',uncertain:'Onzeker',verified:'Gecontroleerd'};
function reset(){
 if(dossier&&!withdrawn&&!prior.some(x=>x.id===dossier))prior.push({id:dossier});
 else if(pending&&!dossier&&!prior.some(x=>x.key===key))prior.push({key});
 generation++;analysisKey=crypto.randomUUID();measured=false;controller?.abort();cleanup();controller=null;offers=[];step=0;situation={};situationDone=false;now=new Date().toISOString();consent=false;contact={};dossier=null;withdrawn=false;key=crypto.randomUUID();pending=false;busy=false;reportCache=null;message='';}
function measure(event){
 if(analytics&&measured){const key=analysisKey;measureQueue=measureQueue.then(()=>request('event',{event,key})).catch(()=>{});}
}
function startMeasure(){if(!measured&&analytics){measured=true;measure('started');}}
async function request(action,data){
 if(!session){const r=await fetch('/api/offertecheck.php?action=session',{cache:'no-store'});session=await r.json();if(!r.ok||!session.ok)throw Error('Adviesroute is nog niet beschikbaar.');}
 const r=await fetch('/api/offertecheck.php?action='+action,{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:JSON.stringify(data)});
 const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error?.message||'Verzoek mislukt');return d;
}
function mapped(o,i){
 const raw=fromOffer(o.document,i+1,o.meta,o.configId||null);
 const contract=market?.quoteContracts?.[o.configId];
 const bound=contract&&o.confirmation?attachQuoteEvidence(raw,o.confirmation,
  {...contract,quote_id:i+1,quote_total_minor:normalizedPrice(raw,now)?.total},now):raw;
 const original=fromOffer({fields:Object.fromEntries(Object.entries(o.document.fields).map(([k,f])=>[k,{...f,edited:false}]))},i+1,{});
 const keys={usable_kwh:'usableCapacity',nominal_kwh:'nominalCapacity',inverter_kw:'inverterPower',phase:'connection',ems:'ems',backup:'backup',expandable:'expansion',warranty_years:'warranty'};
 return {...bound,originalPrice:original.price.amount_minor,priceStatus:(o.document.fields.totalIncl?.value!=null?o.document.fields.totalIncl:o.document.fields.totalExcl)?.status||'unknown',sourceKind:o.manual?'manual':'document',originalTechnical:Object.fromEntries(Object.entries(compareTechnical(original,original)).map(([k,v])=>[k,v.left])),
 sourcePages:Object.fromEntries(Object.entries(keys).map(([k,f])=>[k,o.document.fields[f]?.page??null]))};
}
function report(){
 const data=offers.map(mapped),stamp=JSON.stringify([data,situation,now,market?.snapshot?.release_id]);
 if(reportCache?.stamp!==stamp)reportCache={stamp,value:buildReport(data,{now,situation,models:market?[...models,...Object.values(market.quoteContracts).map(c=>c.model)]:models,alternatives:market?catalogAlternatives(market.snapshot,market.approval,now):[]})};
 return reportCache.value;
}
function home(){return `<main id="main"><section class="hero shell"><div><h1>BETAAL NIET TE VEEL VOOR JE BATTERIJ.</h1><p>Heb je een thuisbatterijofferte ontvangen? Ontdek wat je krijgt, wat je betaalt en welke vragen je kunt stellen.</p>${button('Check gratis mijn offerte','start','primary')}</div>
 <div class="upload"><h2>Check je offerte</h2><div class="drop" data-drop><strong>Voeg je offerte toe</strong><span>PDF, JPG of PNG · maximaal vijf</span>${button('Kies bestanden','pick')}</div>${button('Handmatig invoeren','manual')}</div></section>
 <section class="shell benefits"><div class="cards">${['Inzicht in je offerte','Vergelijk je offertes','Kies zelf je vervolgstap'].map((t,i)=>`<article><b>0${i+1}</b><h3>${t}</h3></article>`).join('')}</div></section>
 <section class="lime"><div class="shell"><h2>Meer dan alleen de prijs.</h2><p>Voorbeeld van een basisrapport · fictief</p><p>Technische kenmerken, prijsbasis en ontbrekende informatie overzichtelijk bij elkaar.</p></div></section></main>`}
function uploads(){return `<section class="panel"><h2>1. Offertes toevoegen</h2><p>Bestanden blijven in je browser. Vernieuwen beëindigt de tijdelijke analyse.</p>
 <div class="drop" data-drop><strong>Sleep bestanden hierheen</strong><span>PDF, JPG of PNG · 10 MB per bestand</span>${button('Kies bestanden','pick')}</div>
 ${offers.map((o,i)=>`<div class="file"><span>${esc(o.name)} · ${esc(o.status)}</span>${button('Verwijder','remove:'+i)}</div>`).join('')}
 ${button('Handmatige offerte toevoegen','manual')}<div class="actions">${button('Verder naar situatie','next','primary')}</div></section>`}
function situationView(){return `<section class="panel narrow"><h2>2. Jouw situatie</h2>
 ${select('Elektriciteitsaansluiting','phase',[['1','1 fase'],['3','3 fasen']])}
 ${select('Zonnepanelen','solar',[['yes','Ja'],['no','Nee']])}
 ${field('Jaarverbruik (kWh)','annual_kwh',situation.annual_kwh,'number','min="0" max="1000000"')}
 ${situation.solar==='yes'?field('Jaaropwek (kWh)','generation_kwh',situation.generation_kwh,'number','min="0" max="1000000"')+field('Teruglevering (kWh)','export_kwh',situation.export_kwh,'number','min="0" max="1000000"'):''}
 ${select('Gebruiksdoel','goal',[['self-use','Eigen verbruik'],['backup','Noodstroom'],['dynamic','Dynamisch contract']])}
 <p>Jaarverbruik alleen is onvoldoende om de batterij te dimensioneren.</p></section>`}
function advice(){return `<section class="panel narrow"><h2>3. Persoonlijk advies</h2><p>WattGoedkoper is een initiatief van NIVO Groep Holland B.V. Een adviseur kan je op verzoek telefonisch helpen. We vergelijken niet de volledige markt onafhankelijk.</p>
 ${session?.adviceEnabled&&!withdrawn?`<label class="consent"><input type="checkbox" data-consent ${consent?'checked':''}> Ik wil telefonisch advies aanvragen</label>
 ${consent?`<p>${esc(session.consentText)}</p>${session.reviewOnly?`<p>Lokale review: ${esc(session.reviewHint)}</p>`:''}${['name','phone','email'].map((k,i)=>`<div class="field"><label>${['Naam','Telefoonnummer','E-mail (optioneel)'][i]}<input data-contact="${k}" type="${['text','tel','email'][i]}" value="${esc(contact[k]||'')}"></label></div>`).join('')}
 ${button(dossier?'Dossier bijwerken':'Bevestig adviesaanvraag','submit','primary')}`:''}`:'<p>Persoonlijk advies is nog niet geactiveerd. Je kunt zonder contactgegevens verder.</p>'}
 ${dossier?`<p role="status">Aanvraag ${esc(dossier)} · ${withdrawn?'ingetrokken':'opgeslagen'}.</p>${withdrawn?'':button('Toestemming intrekken','withdraw')}`:''}
 ${pending?button('Herstel ontvangst','recover'):''}
 <div class="actions">${button('Verder zonder persoonlijk advies','next','primary')}</div></section>`}
function review(){return `<section class="panel"><h2>5. Controleer je gegevens</h2><p>Wijzig alleen waarden die je kunt bevestigen. Lege velden blijven onbekend.</p>
 ${offers.map((o,i)=>`<article class="panel"><h3>Offerte ${i+1} · ${esc(o.name)}</h3>
 ${Object.entries(o.document.fields).filter(([k])=>labels[k]).map(([k,f])=>`<div class="field"><label>${esc(labels[k])} · ${esc(statuses[f.status]||'Onbekend')}<input data-edit="${i}:${k}" value="${esc(formatValue(k,effectiveValue(f)))}" placeholder="Onbekend"></label>
 <small>Bron: ${esc(f.original??'Onbekend')} · pagina ${esc(f.page??'–')}</small></div>`).join('')}
 ${quoteControls(o.meta,i)}
 ${market?`<label class="field">Gecontroleerde configuratie<select data-config="${i}"><option value="">Onbevestigd</option>${Object.entries(market.quoteContracts).filter(([,c])=>c.status==='approved').map(([id,c])=>`<option value="${esc(id)}" ${o.configId===id?'selected':''}>${esc(c.model)}</option>`).join('')}</select></label>
 ${o.configId?button('Bevestig configuratie en gecontroleerde gegevens','bind:'+i):''}`:''}</article>`).join('')}</section>`}
function catalog(){
 if(!market)return `<section class="panel"><h1>Thuisbatterijen</h1><p>Er zijn momenteel geen commercieel vrijgegeven catalogusaanbiedingen voor vergelijking.</p>${button('Check mijn offerte','start','primary')}${button('Keuzehulp','chooser')}</section>`;
 const all=market.snapshot.configurations,items=all.filter(c=>[c.identity.brand,c.identity.model_number].some(v=>String(v).toLowerCase().includes(catalogQuery.toLowerCase())));
 const selected=all.filter(c=>catalogSelected.includes(c.identity.id));
 const detail=all.find(c=>c.identity.id===catalogDetail);
 const facts=c=>Object.entries(c.facts).filter(([,f])=>['verified','derived'].includes(f.quality)).map(([k,f])=>`<p>${esc(TECH[k]||k)} · ${esc(f.value)} · gecontroleerd ${esc(f.checked_at)}</p>`).join('');
 const ctl=c=>button(catalogSelected.includes(c.identity.id)?'Verwijder uit vergelijking':'Vergelijk','select-product:'+encodeURIComponent(c.identity.id));
 if(detail)return `<section class="panel"><h1>${esc(detail.identity.brand)} · ${esc(detail.identity.model_number)}</h1>${facts(detail)}
 <p>Brongegevens zijn alleen van toepassing op deze configuratie.</p>${ctl(detail)}${button('Terug naar catalogus','catalog')}</section>`;
 if(catalogDetail==='compare')return `<section class="panel"><h1>Productvergelijking</h1><div class="compare" tabindex="0"><table><thead><tr><th>Kenmerk</th>${selected.map(c=>`<th>${esc(c.identity.model_number)}</th>`).join('')}</tr></thead><tbody>
 ${Object.entries(TECH).map(([k,t])=>`<tr><th>${esc(t)}</th>${selected.map(c=>`<td>${esc(c.facts[k]?.value??'Onbekend')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 ${selected.map(ctl).join('')}${button('Terug naar catalogus','catalog')}</section>`;
 return `<section class="panel"><h1>Thuisbatterijen</h1><p>Vrijgegeven productgegevens. Controleer voorwaarden en actualiteit bij de aanbieder.</p>
 <label class="field">Zoek merk of model<input data-catalog value="${esc(catalogQuery)}"></label>
 ${items.length?items.map(c=>`<article class="panel"><h2>${esc(c.identity.brand)} · ${esc(c.identity.model_number)}</h2>
 ${button('Bekijk configuratie','detail:'+encodeURIComponent(c.identity.id))}${ctl(c)}</article>`).join(''):'<p>Geen resultaten.</p>'}
 ${selected.length?button('Vergelijk geselecteerde producten','compare','primary'):''}
 ${button('Keuzehulp','chooser')}${button('Check mijn offerte','start','primary')}</section>`;
}

function dashboard(r){
 const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(n/100):'Onbekend';
 const val=v=>v==null?'Onbekend':typeof v==='number'?new Intl.NumberFormat('nl-NL').format(v):({included:'Inbegrepen',supported:'Ondersteund',optional:'Optioneel',absent:'Ontbreekt'})[v]||esc(v);
 return `<section class="panel wg-report dashboard"><p class="eyebrow">Jouw analyse · ${esc(r.revision)}</p><h1>Jouw resultaten</h1>
 <p>Je ziet de gegevens uit je offertes en je eigen correcties. Een ontbrekende waarde blijft onbekend.</p>
 <div class="result-grid">${r.offers.map((o,i)=>`<article><p class="eyebrow">Offerte ${o.id}</p><h2>${esc(o.model||'Model onbekend')}</h2>
 <p class="result-price">${money(o.price.observedMinor)}</p><p>Vermeld bedrag · ${esc(({incl:'incl. btw',excl:'excl. btw'})[o.price.taxBasis]||'btw-basis onbekend')}</p>
 <p>Bruikbaar: ${val(o.technical.usable_kwh.value)} kWh</p><p>Vermogen: ${val(o.technical.inverter_kw.value)} kW</p>
 <p>${r.results[i].conclusion==='cheaper-equivalent'?'Een gecontroleerd goedkoper alternatief is beschikbaar.':r.results[i].conclusion==='attractive'?'Aantrekkelijk binnen de gecontroleerde vergelijking.':'Geen definitief marktoordeel beschikbaar.'}</p>
 <p>Capaciteitsbeoordeling: ${r.capacity[i].status==='indicative'?'indicatief':'beperkt'}</p>
 ${r.results[i].alternatives.length?`<p>Gecontroleerde aanbiedingen</p><ul>${r.results[i].alternatives.map(a=>`<li>${esc(a.id)} · ${money(a.amountMinor)}</li>`).join('')}</ul>`:''}</article>`).join('')}</div>
 <h2>Offertes naast elkaar</h2><div class="compare" tabindex="0" aria-label="Technische vergelijking, horizontaal scrollbaar"><table><thead><tr><th>Kenmerk</th>${r.offers.map(o=>`<th>Offerte ${o.id}</th>`).join('')}</tr></thead><tbody>
 ${Object.entries(TECH).map(([k,t])=>`<tr><th>${esc(t)}</th>${r.offers.map(o=>`<td>${val(o.technical[k].value)}</td>`).join('')}</tr>`).join('')}
 </tbody></table></div><h2>Aandachtspunten</h2><p>Controleer ontbrekende installatievoorwaarden, garantie en prijsbasis met de installateur.</p>
 ${r.pairs.map(p=>`<p>Offerte ${p.left} en ${p.right} · ${p.comparable?'Vergelijkbaar verschil '+money(p.differenceMinor):'Prijsbasis onvoldoende vergelijkbaar'}</p>`).join('')}
 <h2>Vervolgvragen</h2><ul><li>Welke werkzaamheden en materialen zijn inbegrepen?</li><li>Welke garantievoorwaarden en uitsluitingen gelden?</li></ul></section>`;
}
function previous(){return prior.length?`<section class="panel no-print"><h2>Eerdere aanvragen in deze sessie</h2>
 ${prior.map((p,i)=>`<p>${esc(p.id||'Ontvangst nog niet bevestigd')} ${p.id?button('Trek aanvraag in','prior-withdraw:'+i):button('Herstel ontvangst','prior-recover:'+i)}</p>`).join('')}</section>`:'';}
function render(){
 const route=step===0?'home':step===8?'catalogus':step===9?'keuzehulp':'offerte';
 if(location.hash!=='#'+route)history.replaceState(null,'','#'+route);
 const nav=`<header class="shell nav"><a class="brand" href="#home" data-action="home">wattgoedkoper<i>.</i></a><button class="menu" data-action="menu" aria-label="Menu" aria-expanded="false">☰</button><nav class="navlinks"><a href="#offerte" data-action="start">Offertecheck</a><a href="#catalogus" data-action="catalog">Thuisbatterijen</a><a href="#keuzehulp" data-action="chooser">Keuzehulp</a></nav></header>`;
 let content='';
 if(step===0)content=home();
 else if(step===8)content=`<main id="main" class="shell route">${catalog()}</main>`;
 else if(step===9)content=`<main id="main" class="shell route"><section class="panel"><h1>Keuzehulp</h1><p>Kies eerst je doel. Voor een capaciteitsadvies is ook een tijdprofiel nodig.</p>${select('Gebruiksdoel','goal',[['self-use','Eigen verbruik'],['backup','Noodstroom'],['dynamic','Dynamisch contract']])}<p>${situation.goal?'Bespreek passende functies en installatievoorwaarden met je installateur.':'Er is onvoldoende informatie voor een gericht advies.'}</p>${button('Naar offertecheck','start','primary')}${button('Catalogus','catalog')}</section></main>`;
 else {
 const body=step===1?uploads():step===2?situationView():step===3?advice():step===4?`<section class="panel"><h2>4. Analyse</h2><p role="status">${esc(busy?'Bestand verwerken…':'Lokale verwerking afgerond.')}</p>${button('Annuleer','cancel')}</section>`:step===5?review():`<section class="panel">${step===7?'<h1>Persoonlijk rapport</h1>':''}${step===6?dashboard(report()):reportMarkup(report())}<div class="actions">${step===6?button('Bekijk rapport','next','primary'):button('Print / opslaan als PDF','print','primary')}${button('Persoonlijk advies','advice')}${button('Nieuwe analyse','reset')}</div></section>`;
 content=`<main id="main" class="shell route"><div class="journey-panel"><p class="eyebrow">Offertecheck · stap ${step} van 7</p><div class="stepper">${['Offertes','Situatie','Advies','Analyse','Controle','Resultaat','Rapport'].map((t,i)=>`<span class="${step===i+1?'active':''}"><b>${i+1}</b>${t}</span>`).join('')}</div>
 ${body}${step===2||step===4&&!busy||step===5?`<div class="actions">${step===5?button('Offertes beheren','files'):button('Terug','back')}${button('Verder','next','primary')}</div>`:step===3?button('Terug','back'):''}</div></main>`;
 }
 app.innerHTML=nav+(message?`<div class="shell"><p class="notice" role="status">${esc(message)}</p></div>`:'')+content+previous()+
 `<footer class="footer"><div class="shell">WattGoedkoper is een initiatief van NIVO Groep Holland B.V. · <a href="/energieplanner/">Energieplanner</a> · <a href="/kennis/">Kennisbank</a> · <a href="/offertecheck/kennis/offertes-vergelijken/">Offertes vergelijken</a>
 ${session?.analyticsAvailable?`<label><input type="checkbox" data-analytics ${analytics?'checked':''}> Deel anonieme gebruiksstatistiek</label>`:''}</div></footer><input type="file" id="picker" accept=".pdf,.jpg,.jpeg,.png" multiple hidden>`;
}
async function add(files){
 startMeasure();message='';const list=[...files];
 for(const file of list){
  if(offers.length>=5){message='Maximaal vijf offertes per analyse. Het extra bestand is geweigerd.';break;}
  if(!/\.(pdf|jpe?g|png)$/i.test(file.name)||!file.size||file.size>LIMITS.fileBytes||
    offers.reduce((n,o)=>n+(o.file?.size||0),0)+file.size>LIMITS.totalBytes){message='Bestandstype of bestandsgrootte niet toegestaan.';continue;}
  offers.push({name:file.name,file,status:'Geselecteerd',document:extract([]),meta:{},manual:false});
 }
 step=1;render();
}
function manual(){
 if(offers.length>=5){message='Maximaal vijf offertes per analyse.';render();return;}
 startMeasure();const document=extract([]);for(const f of Object.values(document.fields)){f.value=null;f.original=null;f.status='manual';f.method='manual';}
 offers.push({name:'Handmatige offerte '+(offers.length+1),status:'Handmatig',document,meta:{},manual:true});step=5;render();
}
async function process(){
 startMeasure();step=4;busy=true;controller=new AbortController();const token=++generation;render();let used=0;
 for(const o of offers){
  if(token!==generation)return;if(!o.file)continue;
  try{const result=await processFile(o.file,t=>{if(token===generation){o.status=t;message=t;render();}},controller.signal,LIMITS.totalPages-used);
   if(token!==generation)return;used+=result.metrics.pages;o.document=result.offer;o.status=result.partial?'Gedeeltelijk verwerkt':'Verwerkt';
  }catch(e){if(token!==generation)return;o.status='Onleesbaar';o.document=extract([]);message=e.message;}
  o.file=null;
 }
 if(token!==generation)return;await cleanup();busy=false;step=5;
 measure(offers.some(o=>o.status==='Onleesbaar')?offers.some(o=>o.status!=='Onleesbaar')?'partial':'failed':offers.some(o=>o.status==='Gedeeltelijk verwerkt')?'partial':'completed');render();
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el)return;e.preventDefault();const [a,arg]=el.dataset.action.split(':');message='';
 try{
 if(a==='menu'){const n=document.querySelector('.navlinks');n.classList.toggle('open');el.setAttribute('aria-expanded',n.classList.contains('open'));return;}
 if(a==='home'){step=0;}
 if(a==='start'){step=1;}
 if(a==='catalog'){step=8;catalogDetail=null;}
 if(a==='detail'){catalogDetail=decodeURIComponent(arg);step=8;}
 if(a==='compare'){catalogDetail='compare';step=8;}
 if(a==='select-product'){const id=decodeURIComponent(arg);if(catalogSelected.includes(id))catalogSelected=catalogSelected.filter(x=>x!==id);else if(catalogSelected.length<3)catalogSelected.push(id);else message='Selecteer maximaal drie producten.';}
 if(a==='chooser'){step=9;}
 if(a==='pick'){document.querySelector('#picker').click();return;}
 if(a==='manual'){manual();return;}
 if(a==='remove'){offers.splice(+arg,1);}
 if(a==='reset'){reset();step=1;}
 if(a==='back'){step=Math.max(1,step-1);}
 if(a==='files'){step=1;}
 if(a==='prior-recover'){const p=prior[+arg],d=await request('recover',{key:p.key});p.id=d.id;delete p.key;if(d.withdrawn)prior.splice(+arg,1);}
 if(a==='prior-withdraw'){await request('withdraw',{id:prior[+arg].id});prior.splice(+arg,1);message='Toestemming ingetrokken.';}
 if(a==='bind'){
  const o=offers[+arg],raw=fromOffer(o.document,+arg+1,o.meta,o.configId);
  o.confirmation={explicit:true,configuration_id:o.configId,binding:offerBinding(raw)};
  if(!mapped(o,+arg).proofs?.identity)message='Gegevens komen onvoldoende overeen met de gecontroleerde configuratie.';
 }
 if(a==='advice'){step=3;}
 if(a==='cancel'){generation++;controller?.abort();await cleanup();busy=false;step=1;message='Analyse geannuleerd.';}
 if(a==='next'){
  if(step===5&&situationDone)measure('report_viewed');
  if(step===1&&!offers.length){message='Voeg minstens één offerte toe of voer deze handmatig in.';}
  else if(step===3&&consent&&!dossier){message='Bevestig je aanvraag of kies verder zonder advies.';}
  else if(step===2){situationDone=true;step=3;}
  else if(step===5&&!situationDone){step=2;}
  else if(step===3){await process();return;}
  else if(step===4){step=5;}
  else step=Math.min(7,step+1);
 }
 if(a==='submit'){
  if(!consent||!contact.name?.trim()||!contact.phone?.trim())throw Error('Vul naam en telefoon in en bevestig toestemming.');
  pending=true;const token=generation;
  if(dossier){await request('update',{id:dossier,consent:true,report:report()});if(token!==generation)return;pending=false;message='Rapport bijgewerkt.';}
  else {const d=await request('create',{key,...contact,consent:true,consentVersion:session?.consentVersion,report:report()});if(token!==generation)return;dossier=d.id;pending=false;message='Je adviesaanvraag is opgeslagen. Telefonische opvolging is beoogd binnen één werkdag.';}
 }
 if(a==='recover'){const d=await request('recover',{key});dossier=d.id;pending=false;message='Ontvangst hersteld.';}
 if(a==='withdraw'){await request('withdraw',{id:dossier});consent=false;withdrawn=true;contact={};message='Toestemming ingetrokken.';}
 if(a==='print'){measure('pdf');window.print();return;}
 }catch(err){message=err.message;}
 render();
});
document.addEventListener('input',e=>{const el=e.target;if(el.dataset.catalog!==undefined){catalogQuery=el.value;render();const q=document.querySelector('[data-catalog]');q?.focus();q?.setSelectionRange(catalogQuery.length,catalogQuery.length);}});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.id==='picker'){add(el.files);return;}
 if(el.matches('[data-analytics]')){request('analytics-consent',{consent:el.checked}).then(()=>{analytics=el.checked;measured=false;render();}).catch(()=>{analytics=false;message='Meting niet ingeschakeld.';render();});return;}
 if(el.matches('[data-consent]')){consent=el.checked;render();return;}
 if(el.dataset.edit){const [i,k]=el.dataset.edit.split(':');try{offers[i].document.fields[k]=correct(offers[i].document.fields[k],el.value);message='';}catch(err){message=err.message;render();}return;}
 if(el.dataset.situation){situation[el.dataset.situation]=el.type==='number'?(el.value!==''&&el.validity.valid?Number(el.value):null):el.value;if(el.dataset.situation==='solar')render();}
 if(el.dataset.contact)contact[el.dataset.contact]=el.value;
 if(el.dataset.config!==undefined){const o=offers[+el.dataset.config];o.configId=el.value;o.confirmation=null;render();}

 if(el.dataset.quote!==undefined){const o=offers[+el.dataset.quote];o.meta=updateQuote(o.meta,el,now);}
});
document.addEventListener('dragover',e=>{if(e.target.closest('[data-drop]')){e.preventDefault();e.target.closest('[data-drop]').classList.add('drag');}});
document.addEventListener('dragleave',e=>e.target.closest('[data-drop]')?.classList.remove('drag'));
document.addEventListener('drop',e=>{if(e.target.closest('[data-drop]')){e.preventDefault();add(e.dataTransfer.files);}});
window.addEventListener('pagehide',()=>{generation++;controller?.abort();cleanup();offers=[];});
function syncRoute(){const r=location.hash.slice(1);step=({'home':0,'offerte':1,'catalogus':8,'keuzehulp':9})[r]??0;render();}
window.addEventListener('hashchange',syncRoute);
if(location.hash)syncRoute();
fetch('/api/offertecheck.php?action=session',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(d.ok){session=d;if(d.profile==='full-intelligence')fetch('/api/offertecheck.php?action=catalog',{cache:'no-store'}).then(r=>r.json()).then(x=>{if(x.ok){market=x.market;render();}}).catch(()=>{});}}).catch(()=>{}).finally(render);
render();

window.addEventListener('pageshow',e=>{if(e.persisted){reset();render();}});

function expireAnalysis(){if(Date.now()-Date.parse(now)>=24*3600000){reset();render();}}
setInterval(expireAnalysis,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)expireAnalysis();});
