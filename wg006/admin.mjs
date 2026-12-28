const $=s=>document.querySelector(s);
const states={new:'Nieuw',review:'In beoordeling',scheduled:'Contact gepland',attempted:'Contactpoging uitgevoerd',contacted:'Contact gehad',qualified:'Gekwalificeerd',unqualified:'Niet gekwalificeerd',closed:'Afgesloten',sold:'Verkocht',withdrawn:'Ingetrokken',report_updated:'Rapport bijgewerkt'};
const next={new:['review','closed'],review:['scheduled','attempted','closed'],scheduled:['attempted','contacted','closed'],attempted:['scheduled','contacted','closed'],contacted:['qualified','unqualified','closed'],qualified:['sold','closed'],unqualified:['closed']};
let csrf='',rows=[];
async function req(path,body){const r=await fetch(path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error?.message||'Verzoek geweigerd');return d}
const api=(a,b)=>req('/wg006/api?action='+a,b);
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
function detail(r){
 const root=$('#detail');root.replaceChildren(el('h2','Dossier '+r.id),el('p',states[r.state]+' · opvolgdoel '+r.dueAt+(r.overdue?' · termijn verstreken':r.dueSoon?' · termijn nadert':'')),
 el('p','Ontvangen: '+r.createdAt+' · mockoverdracht: '+r.delivery.status),el('p','Toestemming: '+r.payload.consent.version+' · '+r.payload.consent.at+(r.withdrawnAt?' · ingetrokken '+r.withdrawnAt:'')));
 const report=r.payload.report;
 root.append(el('p','Contact: '+r.payload.contact.name+' · '+r.payload.contact.phone),el('h3','Rapport '+report.revision),
  el('p','Peildatum '+report.referenceTime+' · '+report.ruleVersion),
  el('p','Situatie: fase '+(report.situation.phase??'onbekend')+' · doel '+(report.situation.goal??'onbekend')));
 const labels={usable_kwh:'Bruikbare capaciteit',nominal_kwh:'Nominale capaciteit',inverter_kw:'Omvormervermogen',phase:'Fasen',ems:'EMS',backup:'Noodstroom',expandable:'Uitbreidbaarheid',warranty_years:'Garantie (jaar)'};
 for(const o of report.offers){
  root.append(el('h3','Offerte '+o.id+' · '+(o.model??'Model onbekend')),
   el('p','Prijs in centen: '+(o.price.observedMinor??'onbekend')+' · '+o.price.taxBasis+' · installatie '+(o.installation.type??'onbekend')),
   el('p','Inbegrepen: '+(o.installation.inclusions.join(', ')||'onbekend')+' · uitgesloten: '+(o.installation.exclusions.join(', ')||'onbekend')));
  const table=el('table');for(const [key,f] of Object.entries(o.technical)){const row=table.insertRow();row.append(el('th',labels[key]||key),el('td',String(f.value??'Onbekend')+' · '+f.status+' · bron '+String(f.original??'Onbekend')))}
  const wrap=el('div');wrap.className='compare';wrap.tabIndex=0;wrap.append(table);root.append(wrap);
  const result=report.results.find(x=>x.id===o.id);
  root.append(el('p','Beoordeling: '+(result?.conclusion??'onvoldoende')+' · aandacht: '+(result?.attention.join(', ')||'geen signalen')));
 }
 root.append(el('h3','Historie'));
 for(const h of r.history)root.append(el('p',(states[h.state]||h.state)+' · '+h.at+' · '+h.actor));
 if(!r.withdrawnAt)for(const state of next[r.state]||[]){const b=el('button',states[state]);b.className='btn ghost';b.onclick=async()=>{try{await api('status',{id:r.id,state});await refresh()}catch(e){$('#status').textContent=e.message}};root.append(b)}
}
function draw(){const q=$('#search').value.toLowerCase(),state=$('#filter').value;$('#list').replaceChildren();for(const r of rows.filter(r=>(!state||r.state===state)&&r.id.toLowerCase().includes(q))){
 const b=el('button',r.id+' · '+states[r.state]+(r.overdue?' · opvolgtermijn verstreken':r.dueSoon?' · opvolgtermijn nadert':''));b.className='btn ghost';b.onclick=()=>detail(r);$('#list').append(b);
}}
async function refresh(){const d=await api('admin',{});rows=d.dossiers;$('#login').hidden=true;$('#workspace').hidden=false;$('#status').textContent='';draw();$('#events').replaceChildren(...d.events.map(e=>el('p',e.day+' · '+e.event+' · '+e.count)))}
for(const [k,v] of Object.entries(states))if(!['withdrawn','report_updated'].includes(k))$('#filter').add(new Option(v,k));
$('#search').oninput=$('#filter').onchange=draw;$('#refresh').onclick=()=>refresh().catch(e=>$('#status').textContent=e.message);
$('#login').onsubmit=async e=>{e.preventDefault();try{const d=await req('/api/?action=admin_login',Object.fromEntries(new FormData(e.target)));csrf=d.csrf;await refresh()}catch(err){$('#status').textContent=err.message}};
$('#logout').onclick=async()=>{await req('/api/?action=admin_logout',{});location.reload()};
try{const s=await req('/api/?action=session');csrf=s.csrf;if(s.authenticated)await refresh()}catch(e){$('#status').textContent=e.message}
