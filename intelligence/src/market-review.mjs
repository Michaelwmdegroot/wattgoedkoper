const esc=v=>String(v??'Onbekend').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const money=n=>new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(n/100);
const link=url=>typeof url==='string'&&url.startsWith('https://')?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">Bron openen ↗</a>`:'Bron onbekend';
let data=null,failed=false,query='',recognition='',detail=null,comparison=false;
const selected=new Set();
export function marketAction(action,id){
 if(action==='detail'){detail=Number(id);comparison=false}
 if(action==='back'){detail=null;comparison=false}
 if(action==='compare'){detail=null;comparison=true}
 if(action==='pick'){const n=Number(id);if(selected.has(n))selected.delete(n);else if(selected.size<3)selected.add(n)}
}
export async function loadMarketReview(){
 if(data||failed)return;
 try{
  const paths=['market-review.json','research-tbt-feed.json','research-external-prices.json','market-sources.json'];
  data=await Promise.all(paths.map(async p=>{const r=await fetch('/intelligence/'+p,{cache:'no-store'});if(!r.ok)throw Error();return r.json()}));
 }catch{failed=true}
}
export async function testMarketDocument(file){
 if(!data||!file) return;
 recognition='Bronkandidaat onderzoeken…';
 try{
  const {processFile,cleanup}=await import('../../engine/process.mjs');
  const configurations=data[0].records.filter(r=>r.kind!=='source-candidate').map((r,i)=>({identity:{id:String(i),brand:r.brand,model_number:r.model}}));
  const result=await processFile(file,()=>{},undefined,20,{review_only:true,release_id:'source-review',configurations});
  recognition=result.identification.map(c=>{const r=configurations.find(x=>x.identity.id===c.id);return r.identity.brand+' · '+r.identity.model_number+' · '+c.match+' · onbevestigd'}).join(' | ')||'Geen betrouwbare bronkandidaat gevonden.';
  await cleanup();
 }catch{recognition='Document kon niet worden verwerkt. Gebruik een synthetisch PDF-voorbeeld.'}
}
export function setMarketQuery(v){query=v.toLowerCase()}
export function marketReview(){
 if(!data)return `<main class="shell route"><h1>Marktgegevens ter beoordeling</h1><p>${failed?'Brongegevens niet beschikbaar.':'Brongegevens laden…'}</p></main>`;
 const [research,tbt,external,candidates]=data;
 const action=(a,id,label)=>`<button class="btn ghost" data-market-action="${a}" data-id="${id??''}">${esc(label)}</button>`;
 const spec=r=>Object.entries(r.values).map(([k,v])=>`<p>${esc(k)} · ${esc(v)}</p>`).join('')||'<p>Onbekend</p>';
 if(detail!==null&&research.records[detail]){
  const r=research.records[detail];return `<main class="shell route"><h1>${esc(r.brand)} · ${esc(r.model)}</h1><p class="notice">Bronreview · geen vrijgegeven configuratie of aanbod</p><section class="panel"><h2>Technische brongegevens</h2>${spec(r)}<p>${esc(r.notes)}</p><p>Versie ${esc(r.source_version)} · ${esc(r.location)} · ${esc(r.checked_at.slice(0,10))}</p>${link(r.source)}</section>${action('pick',detail,selected.has(detail)?'Verwijder uit vergelijking':'Selecteer voor vergelijking')}${action('back','','Terug')}${action('compare','','Vergelijk selectie')}</main>`;
 }
 if(comparison)return `<main class="shell route"><h1>Vergelijk brongegevens</h1><p class="notice">Onbevestigde technische bronobservaties · geen marktadvies</p><div class="compare" tabindex="0"><table><thead><tr><th>Kenmerk</th>${[...selected].map(i=>`<th>${esc(research.records[i].model)} ${action('pick',i,'Verwijder')}</th>`).join('')}</tr></thead><tbody>${['nominal_kwh','usable_kwh','inverter_kw','phase','charge_kw','discharge_kw'].map(k=>`<tr><th>${esc(k)}</th>${[...selected].map(i=>`<td>${esc(research.records[i].values[k]??'Onbekend')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${action('back','','Terug naar bronregister')}</main>`;
 const fields={nominal_kwh:'Nominaal (kWh)',usable_kwh:'Bruikbaar (kWh)',module_kwh:'Module (kWh)',modules:'Modules',phase:'Fasen',charge_kw:'Laadvermogen (kW)',discharge_kw:'Ontlaadvermogen (kW)',chemistry:'Chemie'};
 const matches=r=>(r.brand+' '+(r.model||r.title||'')).toLowerCase().includes(query);
 return `<main class="shell route"><p><a href="#catalog">Terug naar demonstratiecatalogus</a></p><h1>Marktgegevens ter beoordeling</h1>
 <p class="notice">Echte bronwaarnemingen · uitsluitend lokale review · geen goedgekeurd marktaanbod. Bronrechten, exacte configuraties en installatievoorwaarden vereisen menselijke beoordeling.</p>
 <section class="panel"><h2>Bronherkenning testen</h2><p>Gebruik uitsluitend een synthetisch testdocument. Kandidaten zijn onbevestigd en vullen geen offertevelden.</p><label>Selecteer lokaal testdocument <input type="file" data-market-file accept=".pdf,.jpg,.jpeg,.png"></label><p role="status">${esc(recognition)}</p></section>
 <label>Zoek merk of model <input data-market-search value="${esc(query)}"></label>
 <h2>Technische bronwaarnemingen</h2>${action('compare','','Vergelijk selectie ('+selected.size+'/3)')}<div class="productgrid">${research.records.map((r,i)=>({...r,index:i})).filter(matches).map(r=>`<article class="product"><h3>${esc(r.brand)} · ${esc(r.model)}</h3><p>${esc(r.kind)} · ${esc(r.generation)} · ${esc(r.region)}</p>
 ${Object.entries(r.values).map(([k,v])=>`<p>${esc(fields[k]||k)} · ${esc(v)}</p>`).join('')||'<p>Specificaties nog niet gevalideerd.</p>'}
 <p>Bronversie ${esc(r.source_version)} · ${esc(r.location)}</p><p>Gecontroleerd ${esc(r.checked_at.slice(0,10))} · rechten onbevestigd</p><p>${esc(r.notes)}</p>${link(r.source)}<div>${action('detail',r.index,'Details')}${action('pick',r.index,selected.has(r.index)?'Verwijder':'Selecteer')}</div></article>`).join('')}</div>
 <h2>Externe prijswaarnemingen</h2><p>${esc(external.notes)} · ${esc(external.checked_at)} · ${link(external.source)}</p>
 ${external.observations.filter(r=>matches({brand:'Sessy',...r})).map(r=>`<p>${esc(r.model)} · ${money(r.amount_minor)} incl. btw · materiaal · beschikbaarheid onbekend</p>`).join('')}
 <h2>TBT publieke feed · onbevestigde koppeling</h2><p>Waargenomen ${esc(tbt.observed_at.slice(0,10))} · ${link(tbt.source)}. SKU, btw-basis, installatie en technische/commerciële vrijgave ontbreken per rij.</p>
 <div class="compare" tabindex="0" aria-label="TBT waarnemingen"><table><thead><tr><th>Bron-ID</th><th>Titel</th><th>Waargenomen bedrag</th><th>Bronstatus</th></tr></thead><tbody>${tbt.rows.filter(matches).map(r=>`<tr><td>${esc(r.item_id)}</td><td>${esc(r.title)}</td><td>${/^\d+\.\d{2} EUR$/.test(r.price)?money(Number(r.price.split(' ')[0])*100):'Onbekend'}</td><td>${esc(r.availability)} · niet vrijgegeven</td></tr>`).join('')}</tbody></table></div>
 <h2>Overige bronkandidaten</h2>${candidates.filter(r=>!query||r.brand.toLowerCase().includes(query)).map(r=>`<p>${esc(r.brand)} · ${esc(r.series_candidate)} · ${link(r.source_url)} · verificatie open</p>`).join('')}</main>`;
}
