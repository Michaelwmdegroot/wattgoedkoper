import {TECH} from './engine.mjs';
import {escape} from './view.mjs';
const $=id=>document.getElementById(id);
let items=[],selected=new Set();
function render(){
 const q=$('query').value.toLowerCase();
 const found=items.filter(c=>[c.identity.brand,c.identity.model_number,c.sku,c.woo_id].join(' ').toLowerCase().includes(q));
 $('status').textContent=found.length+' concepten · '+selected.size+'/5 geselecteerd';
 $('choices').replaceChildren(...found.map(c=>{
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='checkbox';input.checked=selected.has(c.identity.id);input.disabled=!input.checked&&selected.size>=5;
  input.onchange=()=>{input.checked?selected.add(c.identity.id):selected.delete(c.identity.id);render()};
  label.append(input,document.createTextNode(' '+c.identity.brand+' · '+c.sku+' · Woo '+c.woo_id));return label;
 }));
 const rows=items.filter(c=>selected.has(c.identity.id));
 // Source observations are displayed only here. They are never promoted to verified facts.
 const fields={usable_kwh:'usable_kwh',nominal_kwh:'nominal_kwh',inverter_kw:'inverter_kw',phase:'phase',ems:'ems',backup:'backup',expandable:'expandable',warranty_years:'warranty_years'};
 const val=(c,k)=>c.facts?.[fields[k]]?.value??null;
 $('comparison').innerHTML=rows.length?`<h2>Bronwaarden naast elkaar</h2><p>Verschillen zijn waarnemingen. Verificatie en gelijkwaardigheid blijven open.</p>
 <div class="compare" tabindex="0" aria-label="Conceptvergelijking, horizontaal scrollbaar"><table><thead><tr><th>Kenmerk</th>${rows.map(c=>`<th>${escape(c.sku)}</th>`).join('')}</tr></thead><tbody>
 ${Object.entries(TECH).map(([k,label])=>`<tr><th>${label}</th>${rows.map(c=>`<td>${val(c,k)===null?'Onbekend':escape(val(c,k))+' · bronwaarneming'}</td>`).join('')}</tr>`).join('')}
 <tr><th>Prijswaarneming</th>${rows.map(c=>`<td>${c.prices?.[0]?new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(c.prices[0].amount_minor/100):'Onbekend'} · niet vrijgegeven</td>`).join('')}</tr>
 </tbody></table></div>`:'<h2>Bronwaarden naast elkaar</h2><p>Selecteer maximaal vijf concepten.</p>';
}
$('query').oninput=render;
try{
 const response=await fetch('/intelligence/private-tbt-catalog.json',{cache:'no-store'});
 if(!response.ok)throw Error();
 const data=await response.json();if(data.schema!=='wg-tbt-review-catalog/1'||data.mode!=='draft-only')throw Error();
 items=data.items;render();
}catch{$('status').textContent='Private TBT-export niet beschikbaar. Start de lokale reviewlauncher.'}
