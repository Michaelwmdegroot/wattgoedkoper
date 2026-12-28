const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
const money=n=>n==null?'Onbekend':new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(n/100);
const $=id=>document.getElementById(id);
let proposals=new Map();
function details(r,expanded=false){
 const box=el(expanded?'article':'details');
 box.append(el(expanded?'h3':'summary',r.brand+' · '+r.id+' · '+(r.sku||'SKU onbekend')));
 box.append(el('p',r.title),el('p','Woo-prijs '+money(r.woo_minor)+' · feed '+money(r.feed_minor)+' · btw '+r.tax_basis),
 el('p','Voorraadstatus '+r.stock+' · bronstatus '+r.feed_stock+' · commerciële leverbaarheid onbevestigd'),
 el('p','Serie '+(r.series||'onbekend')+' · modules '+(r.modules||'onbekend')+' · capaciteit bron '+(r.capacity_display_kwh||'onbekend')+' · omvormer '+(r.inverter_kw||'onbekend')+' · fasen '+(r.phase||'onbekend')),
 el('p','Installatie: '+(r.scope||'onbekend')),el('p','Beslissing nodig · geen catalogusvrijgave'));
 if(r.runtime){
  const rt=r.runtime;
  box.append(el('p','Native controle '+rt.checked_at+' · tax-aware brutoprijs komt overeen'));
  if(rt.aura_release===true)box.append(el('p','TBT AURA-releasepredicate geslaagd, inclusief fingerprint.'));
  if(rt.neo_owner_marker===true)box.append(el('p','TBT NEO-eigenaarmarker aanwezig; aanvullende beoordeling vereist.'));
  if(rt.showroom_scope)box.append(el('p','Getoonde TBT-prijscontext, geen afzonderlijk configuratiebewijs: '+rt.showroom_scope));
 }
 const proposal=proposals.get(r.id);
 box.append(el('p',proposal?'Gestructureerd concept · technische en commerciële beoordeling vereist':'Alleen bronwaarneming · configuratie nog niet gekoppeld'));
 if(proposal){
  box.append(el('p','Bron: '+proposal.source_kind+' · '+proposal.source_reference),
   el('p','Modelreferentie: '+proposal.model_reference+' · '+proposal.module_model+' × '+proposal.modules),
   el('p','Nominaal '+(proposal.nominal_kwh??'onbekend')+' kWh · bruikbaar '+(proposal.usable_kwh??'onbekend')+' kWh · '+proposal.inverter_kw+' kW · '+proposal.phase+' fase(n)'),
   el('p','Conceptprijs '+money(proposal.price_minor)+' incl. btw · scope '+proposal.scope_type+' · commerciële leverbaarheid onbevestigd'));
 }
 const list=el('ul');for(const a of (proposal?proposal.blockers:r.actions)){
  const li=el('li');
  if(expanded){const label=el('label');const check=el('input');check.type='checkbox';label.append(check,document.createTextNode(a));li.append(label)}
  else li.textContent=a;
  list.append(li);
 }box.append(list);
 if(expanded)box.append(el('small','Vinkjes zijn alleen een tijdelijke controlelijst en geven niets vrij.'));
 return box;
}
try{
 const res=await fetch('/intelligence/private-tbt-review.json',{cache:'no-store'});if(!res.ok)throw Error();
 const data=await res.json();$('status').textContent='Gecontroleerd '+data.checked_at+' · '+data.rows.length+' bronwaarnemingen · 0 vrijgegeven';
 const manifest=await fetch('/intelligence/private-tbt-manifest.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);
 if(manifest){proposals=new Map(manifest.entries.map(e=>[e.woo_id,e]));$('status').textContent+=' · '+proposals.size+' gestructureerde concepten';}
 for(const id of data.candidates){const r=data.rows.find(x=>x.id===id);if(r)$('candidates').append(details(r,true))}
 for(const b of Object.keys(data.summary)){const o=el('option',b);o.value=b;$('brand').append(o)}
 const render=()=>{const q=$('query').value.toLowerCase(),b=$('brand').value;
 const rows=data.rows.filter(r=>(!b||r.brand===b)&&[r.id,r.sku,r.title].join(' ').toLowerCase().includes(q));
 $('count').textContent=rows.length+' resultaten';$('rows').replaceChildren(...rows.map(r=>details(r)));};
 $('brand').addEventListener('change',render);$('query').addEventListener('input',render);render();
}catch{$('status').textContent='Geen lokale export beschikbaar. Start de review met WG_TBT_PRIVATE_DIR.'}
