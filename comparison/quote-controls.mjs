import {escape} from './view.mjs';
const inclusions=['Materiaal','Plaatsing','Inbedrijfstelling','Meterkastwerk','Bekabeling'];
const exclusions=['Meterkastverzwaring','Bouwkundig werk','Extra bekabeling'];
export function quoteControls(meta={},i){
 const check=(key,label,checked)=>`<label><input type="checkbox" data-quote="${i}" data-meta="${key}" ${checked?'checked':''}> ${escape(label)}</label>`;
 const options=(key,values,selected)=>values.map(v=>check(key,v,(selected||[]).includes(v))).join('');
 return `<fieldset class="quote-controls"><legend>Optioneel · vergelijkingsbasis offerte ${i+1}</legend>
 <p>Bevestig alleen wat je in de offerte hebt gecontroleerd. Kies maatwerk bij andere voorwaarden. Maatwerk krijgt geen automatische prijsvergelijking.</p>
 <label>Leveringsomvang <select data-quote="${i}" data-meta="scopeType"><option value="">Onbekend</option>${[['material','Alleen materiaal'],['standard-installation','Standaardinstallatie'],['custom','Maatwerk']].map(([v,t])=>`<option value="${v}" ${meta.scopeType===v?'selected':''}>${t}</option>`).join('')}</select></label>
 <p>Inbegrepen</p>${options('includes',inclusions,meta.includes)}
 <p>Uitgesloten</p>${options('excludes',exclusions,meta.excludes)}
 ${check('scopeConfirmed','Omvang en uitsluitingen gecontroleerd',meta.scopeConfirmed)}
 <label>Terugkerende kosten per maand (€) <input type="number" min="0" max="100000" step="0.01" data-quote="${i}" data-meta="monthly" value="${escape(meta.monthly??'')}" placeholder="Onbekend"></label>
 <label>Geldig tot <input type="date" data-quote="${i}" data-meta="validUntil" value="${escape(meta.validUntil||'')}"></label>
 ${check('priceConfirmed','Totaalprijs inclusief btw voor Nederland gecontroleerd',meta.priceConfirmed)}
 </fieldset>`;
}
export function updateQuote(meta,element){
 const key=element.dataset.meta;
 if(['includes','excludes'].includes(key)){
  const set=new Set(meta[key]||[]);element.checked?set.add(element.nextElementSibling?.textContent||element.parentElement.textContent.trim()):set.delete(element.nextElementSibling?.textContent||element.parentElement.textContent.trim());
  meta[key]=[...set];meta.scopeConfirmed=false;
 }else if(key==='scopeType'){meta[key]=element.value;meta.scopeConfirmed=false}
 else if(key==='monthly'||key==='validUntil')meta[key]=element.value;
 else if(['scopeConfirmed','priceConfirmed'].includes(key)){meta[key]=element.checked;if(key==='priceConfirmed')meta.checkedAt=element.checked?new Date().toISOString():null}
 return meta;
}
