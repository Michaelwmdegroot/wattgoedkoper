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
 <label>Btw bij netto prijs (%) <input type="number" min="0" max="100" step="0.01" data-quote="${i}" data-meta="vatPercent" value="${escape(meta.vatPercent??'')}"></label>
 ${check('vatConfirmed','Btw-tarief expliciet vermeld en gecontroleerd',meta.vatConfirmed)}
 <label>Eenmalige bijkomende kosten (€) <input type="number" min="0" step="0.01" data-quote="${i}" data-meta="oneOff" value="${escape(meta.oneOff??'')}" placeholder="Onbekend"></label>
 <label>Eenmalige kosten <select data-quote="${i}" data-meta="oneOffBasis"><option value="">Onbekend</option>${[['included','In totaal inbegrepen'],['extra','Boven op totaal']].map(([v,t])=>`<option value="${v}" ${meta.oneOffBasis===v?'selected':''}>${t}</option>`).join('')}</select></label>
 ${check('recurringConfirmed','Maandelijkse kosten inclusief btw gecontroleerd',meta.recurringConfirmed)}
 <label>Garantiedekking <select data-quote="${i}" data-meta="coverage"><option value="">Onbekend</option>${[['product','Product'],['product-installation','Product en installatie']].map(([v,t])=>`<option value="${v}" ${meta.coverage===v?'selected':''}>${t}</option>`).join('')}</select></label>
 <label>Garantievoorwaarden <select data-quote="${i}" data-meta="conditions"><option value="">Onbekend of afwijkend</option><option value="standaard" ${meta.conditions==='standaard'?'selected':''}>Standaardvoorwaarden gecontroleerd</option></select></label>
 <label>Garantie-uitsluitingen <select data-quote="${i}" data-meta="warrantyExclusions"><option value="">Onbekend of afwijkend</option><option value="installatiefouten" ${meta.warrantyExclusions==='installatiefouten'?'selected':''}>Installatiefouten uitgesloten</option></select></label>
 ${check('warrantyConfirmed','Garantieomvang, voorwaarden en uitsluitingen gecontroleerd',meta.warrantyConfirmed)}
 ${check('priceConfirmed','Totaalprijs voor Nederland en geldigheid gecontroleerd',meta.priceConfirmed)}
 </fieldset>`;
}
export function updateQuote(meta,element,now=new Date().toISOString()){
 const key=element.dataset.meta;
 if(['includes','excludes'].includes(key)){
  const set=new Set(meta[key]||[]);element.checked?set.add(element.nextElementSibling?.textContent||element.parentElement.textContent.trim()):set.delete(element.nextElementSibling?.textContent||element.parentElement.textContent.trim());
  meta[key]=[...set];meta.scopeConfirmed=false;
 }else if(key==='scopeType'){meta[key]=element.value;meta.scopeConfirmed=false}
 else if(['monthly','validUntil','oneOff','oneOffBasis','vatPercent','coverage','conditions','warrantyExclusions'].includes(key))meta[key]=element.value;
 else if(['scopeConfirmed','priceConfirmed','recurringConfirmed','warrantyConfirmed','vatConfirmed'].includes(key)){meta[key]=element.checked;if(key==='priceConfirmed')meta.checkedAt=element.checked?now:null}
 return meta;
}
