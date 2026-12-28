import {filterCatalog} from './catalog.mjs';
import {priceState} from './price-policy.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const button=(label,action)=>`<button class="btn ghost" data-do="${esc(action)}">${esc(label)}</button>`;
const labels={nominal_kwh:'Nominale capaciteit (kWh)',usable_kwh:'Bruikbare capaciteit (kWh)',inverter_kw:'Omvormervermogen (kW)',phase:'Fasen',backup:'Noodstroom',expandable:'Uitbreidbaar'};
const filterLabels={phase:'Faseaansluiting',backup:'Noodstroom',expandable:'Uitbreidbaar',tax:'Btw-basis',scope:'Leveringsomvang'};
const sourceLink=s=>typeof s==='string'&&s.startsWith('https://')?`<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">Bron openen</a>`:'';
const value=v=>v===null||v===undefined?'Onbekend':typeof v==='boolean'?(v?'Ja':'Nee'):typeof v==='number'?new Intl.NumberFormat('nl-NL').format(v):esc(v);
const price=(p,now,mode)=>mode==='review'&&p.review==='observed'?new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(p.amount_minor/100)+' · bronwaarneming · '+esc(p.tax_basis)+' btw · '+esc(p.scope):priceState(p,now)==='current'?new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(p.amount_minor/100)+' · '+esc(p.tax_basis)+' btw · '+esc(p.scope):'Geen actuele vrijgegeven prijs';
const demoBanner='<p class="notice">Synthetische reviewcatalogus · geen werkelijk marktaanbod. WattGoedkoper is een initiatief van NIVO Groep Holland B.V. met een commerciële relatie met Thuisbatterij Team.</p>';
const bannerFor=mode=>mode==='review'?'<p class="notice">Besloten conceptreview · waargenomen prijzen en specificaties zijn nog niet vrijgegeven. Geen volledig marktaanbod.</p>':mode==='market'?'<p class="notice">Lokale marktgegevensrelease · broncontrole en commerciële relatie per aanbieding.</p>':demoBanner;
export function catalogView(items,filters,now=new Date().toISOString(),mode='synthetic'){
 const banner=bannerFor(mode);
 const rows=filterCatalog(items,filters,now,mode);
 return `<main class="shell route"><h1>Thuisbatterijen</h1>${banner}<div class="catalog-controls">
 <label>Zoeken <input data-search value="${esc(filters.query)}"></label>
 <label>Merk <select data-filter="brand"><option value="">Alle merken</option>${[...new Set(items.map(c=>c.identity.brand))].map(b=>`<option ${filters.brand===b?'selected':''}>${esc(b)}</option>`).join('')}</select></label>
 ${[['nominal','Min. nominale kWh'],['usable','Min. bruikbare kWh'],['power','Min. kW'],['maxPrice','Max. EUR']].map(([k,l])=>`<label>${l}<input type="number" min="0" data-filter="${k}" value="${esc(filters[k])}"></label>`).join('')}
 ${[['phase',['1','3']],['backup',['true','false']],['expandable',['true','false']],['tax',['incl','excl']],['scope',['standard-installation','material']]].map(([k,opts])=>`<label>${esc(filterLabels[k]||k)}<select data-filter="${k}"><option value="">Kies</option>${opts.map(v=>`<option ${filters[k]===v?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}
 ${button('Wis filters','clear-filters')}${button('Merken','brands')}${button('Vergelijk selectie','compare')}</div>
 <div class="productgrid">${rows.map(c=>`<article class="product"><div class="visual" aria-hidden="true"><span class="battery-symbol">ϟ</span></div><h2>${esc(c.identity.brand)} · ${esc(c.identity.model_number)}</h2>${mode==='review'?`<p>SKU ${esc(c.sku)} · ${value(c.facts.modules?.value)} modules · ${value(c.facts.phase?.value)} fase(n)</p>`:''}<p>${value(c.facts.usable_kwh?.value)}${c.facts.usable_kwh?.value!=null?' kWh bruikbaar':''}</p><p>${c.prices?.length?price(c.prices[0],now,mode):'Prijs onbekend'}</p>${button('Details','detail:'+c.identity.id)}${button('Selecteer / verwijder','pick-'+c.identity.id)}</article>`).join('')||'<p role="status">Geen resultaten voor deze filters.</p>'}</div></main>`;
}
export function detailView(c,items=[],now=new Date().toISOString(),mode='synthetic'){
 const banner=bannerFor(mode);
 if(!c)return '<main class="shell route"><h1>Configuratie onbekend</h1>'+button('Catalogus','catalog')+'</main>';
 return `<main class="shell route"><h1>${esc(c.identity.brand)} · ${esc(c.identity.model_number)}</h1>${banner}<section class="panel"><h2>Configuraties</h2><div>${items.filter(x=>x.identity.model_number===c.identity.model_number&&x.identity.brand===c.identity.brand).map(x=>button(x.identity.id,'detail:'+x.identity.id)).join('')}</div><h3>Configuratie ${esc(c.identity.id)}</h3>
 ${Object.entries(c.facts).map(([k,f])=>`<p><strong>${esc(labels[k]||k)}</strong> · ${value(f.value)} <small> · ${esc(f.quality)} · bron ${esc(f.source_id)} · ${esc(f.location)} · ${esc(f.checked_at)} ${sourceLink(f.source_locator)}</small></p>`).join('')}
 ${mode==='review'?`<p>Woo-ID ${esc(c.woo_id)} · SKU ${esc(c.sku)} · systeemidentiteit nog te bevestigen</p>`:''}
 <h2>Componenten</h2>${(c.components||[]).map(x=>`<p>${esc(x.model_number)} · ${esc(x.quantity)} × · bron ${esc(x.evidence_id)}</p>`).join('')||'<p>Onbekend</p>'}
 <h2>Garantie</h2>${(c.warranties||[]).map(w=>`<p>${esc(JSON.stringify(w.terms))} · bron ${esc(w.source_id)}</p>`).join('')||'<p>Onbekend</p>'}
 <h2>Aanbiedingen</h2>${(c.prices||[]).map(p=>`<p>${esc(p.provider)} · ${price(p,now,mode)} · beschikbaarheid ${esc(p.availability||'unknown')} · gecontroleerd ${esc(p.checked_at)} · bron ${esc(p.source_version)} · inbegrepen ${esc((p.installations_included||[]).join(", ")||"Onbekend")} · uitgesloten ${esc((p.installations_excluded||[]).join(", ")||"Onbekend")}</p>`).join('')||'<p>Prijs onbekend</p>'}
 ${button('Vergelijk','pick-'+c.identity.id)}${button('Vergelijk selectie','compare')}${button('Catalogus','catalog')}</section></main>`;
}
export function compareView(items,selected,now=new Date().toISOString(),mode='synthetic'){
 const banner=bannerFor(mode);
 const rows=items.filter(c=>selected.includes(c.identity.id));
 return `<main class="shell route"><h1>Technische vergelijking</h1>${banner}<div class="compare" tabindex="0" aria-label="Vergelijking, horizontaal scrollbaar"><table><thead><tr><th>Kenmerk</th>${rows.map(c=>`<th>${esc(c.identity.model_number)} ${mode==='review'?`<p>${esc(c.sku)}</p>`:''} ${button('Verwijder','pick-'+c.identity.id)}</th>`).join('')}</tr></thead><tbody>
 ${mode==='review'?`<tr><th>Modules</th>${rows.map(c=>`<td>${value(c.facts.modules?.value)}</td>`).join('')}</tr>`:''}
 ${Object.entries(labels).map(([k,l])=>`<tr><th>${l}</th>${rows.map(c=>`<td>${value(c.facts[k]?.value)}</td>`).join('')}</tr>`).join('')}
 <tr><th>Prijsbasis</th>${rows.map(c=>`<td>${c.prices?.length?price(c.prices[0],now,mode):'Onbekend'}</td>`).join('')}</tr></tbody></table></div>${button('Wijzig selectie','catalog')}</main>`;
}
export function brandsView(items,mode='synthetic'){
 const banner=bannerFor(mode);
 return `<main class="shell route"><h1>Merken</h1>${banner}<div class="productgrid">${[...new Set(items.map(c=>c.identity.brand))].map(b=>`<article class="product"><h2>${esc(b)}</h2>${button('Toon modellen','brand:'+b)}</article>`).join('')}</div></main>`;
}
