import {reportMarkup} from '/offertecheck/runtime/report.mjs';
import {escape as esc} from '/offertecheck/runtime/comparison/view.mjs';
const root=document.querySelector('#dossiers');
let csrf;
const filters=document.querySelector('#filters'), query=document.querySelector('#query'), filterState=document.querySelector('#state');
function filterDossiers(){
 const term=query.value.trim().toLowerCase(), state=filterState.value;
 root.querySelectorAll('details').forEach(el=>{
  el.hidden=!(el.dataset.search.includes(term)&&(!state||el.dataset.state===state));
 });
}
query.addEventListener('input',filterDossiers);filterState.addEventListener('change',filterDossiers);
async function load(){
 const s=await fetch('/api/?action=session',{cache:'no-store'});const session=await s.json();
 if(!session.authenticated){root.textContent='Log eerst in via het beveiligde beheer.';return;}
 csrf=session.csrf;
 const r=await fetch('/api/offertecheck.php?action=admin',{cache:'no-store'});const d=await r.json();
 if(!r.ok||!d.ok)throw Error('Dossiers niet beschikbaar.');
 filters.hidden=false;
 const selected=filterState.value;
 filterState.innerHTML='<option value="">Alle statussen</option>'+[...new Set(d.dossiers.map(o=>o.state))].map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
 filterState.value=selected;
 root.innerHTML=d.dossiers.length?d.dossiers.map(o=>`<details data-search="${esc((o.id+" "+o.contact.name).toLowerCase())}" data-state="${esc(o.state)}"><summary>${esc(o.id)} · ${esc(o.state)} · ${esc(o.createdAt)}</summary><p>${esc(o.contact.name)} · ${esc(o.contact.phone)} · ${esc(o.contact.email)}</p>${reportMarkup(o.report)}<p>${esc(o.history.map(h=>h.state+' '+h.at).join(' · '))}</p><label>Volgende status <select data-id="${esc(o.id)}"><option value="">Kies status</option>${['review','scheduled','attempted','contacted','qualified','unqualified','closed','sold'].map(v=>`<option value="${v}">${v}</option>`).join('')}</select></label><button data-save="${esc(o.id)}">Wijzig status</button></details>`).join(''):'Geen dossiers.';
 filterDossiers();
}
root.addEventListener('click',async e=>{
 const b=e.target.closest('[data-save]');if(!b)return;
 const state=[...root.querySelectorAll('select')].find(x=>x.dataset.id===b.dataset.save)?.value;
 const r=await fetch('/api/offertecheck.php?action=status',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({id:b.dataset.save,state})});
 if(!r.ok){alert('Statuswijziging geweigerd.');return;}await load();
});
load().catch(()=>root.textContent='Dossiers niet beschikbaar.');
