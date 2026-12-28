import {TECH,compareOffers,normalizedPrice} from './engine.mjs';
export const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const money=n=>Number.isSafeInteger(n)?new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(n/100):'Onbekend';
const display=v=>v===null||v===undefined?'Onbekend':typeof v==='boolean'?(v?'Ja':'Nee'):typeof v==='number'?new Intl.NumberFormat('nl-NL').format(v):escape(({included:'Inbegrepen',supported:'Ondersteund',optional:'Optioneel',absent:'Ontbreekt'})[v]||v);
const conclusions={'attractive':'Lijkt aantrekkelijk ten opzichte van de beschikbare gelijkwaardige aanbiedingen.',
 'cheaper-equivalent':'Een goedkoper technisch gelijkwaardig alternatief is onderbouwd.',
 'cheaper-different':'Een goedkoper alternatief heeft andere specificaties.',
 parity:'Een gelijkwaardig alternatief heeft dezelfde vermelde totaalprijs.',
 expert:'Een technische beoordeling is nodig voordat aanbiedingen worden vergeleken.',
 insufficient:'Onvoldoende betrouwbare informatie voor een prijsbeoordeling.'};
export function comparisonView(offers,options){
 const r=compareOffers(offers,options);
 return `<section class="panel comparison-result"><h2>Jouw vergelijking</h2>
 ${r.results.map((x,i)=>`<article><h3>${escape(offers[i].label)}</h3><p>${conclusions[x.conclusion]}</p>
 <details class="offer-detail" ${i===0?'open':''}><summary>Details van deze offerte</summary><p>Vermeld bedrag: ${money(offers[i].price?.amount_minor)} · btw-basis: ${escape(offers[i].price?.tax_basis||'onbekend')}</p><p>Vergelijkbaar totaal incl. btw: ${money(normalizedPrice(offers[i],r.reference_time)?.total)}</p>
 ${x.missing.length?`<p>Aandachtspunten: ${x.missing.map(k=>escape(TECH[k])).join(', ')}</p>`:'<p>Alle technische vergelijkingsvelden zijn ingevuld.</p>'}
 <details><summary>Beoordelingsniveaus</summary><dl>${Object.entries(x.levels).map(([k,v])=>`<dt>${({identity:'Productidentificatie',technical:'Technische gegevens',price:'Prijsvergelijkbaarheid',equivalence:'Gelijkwaardigheid',availability:'Commerciële leverbaarheid'})[k]}</dt><dd>${escape(v)}</dd>`).join('')}</dl></details>
 ${x.alternatives.length?`<h4>Onderbouwde alternatieven</h4><ul>${x.alternatives.map(a=>`<li>${escape(a.label)} · ${money(a.amount_minor)} · ${a.relation==='equivalent'?'gelijkwaardig':'afwijkende specificaties of voorwaarden'}${a.comparable?'':' · prijsbasis of omvang verschilt'}</li>`).join('')}</ul>`:'<p>Geen voldoende onderbouwde alternatieven.</p>'}
${x.priceObservations.length?`<details><summary>Prijswaarnemingen</summary><ul>${x.priceObservations.slice(0,3).map(p=>`<li>${escape(p.label)} · ${money(p.amount_minor)} · ${p.comparable?'prijsbasis vergelijkbaar':'niet vergelijkbare prijsbasis'}</li>`).join('')}</ul><p>Een prijswaarneming alleen bewijst geen technische gelijkwaardigheid.</p></details>`:''}
 <h4>Sterke punten</h4><ul>${x.strengths.map(s=>`<li>${escape(s)}</li>`).join('')||'<li>Onvoldoende informatie.</li>'}</ul>
 <h4>Aandachtspunten</h4><ul>${x.attention.map(s=>`<li>${escape(s)}</li>`).join('')||'<li>Controleer de voorwaarden bij de aanbieder.</li>'}</ul>
 <h4>Vragen voor de installateur</h4><ul>${x.questions.map(q=>`<li>${escape(q)}</li>`).join('')}</ul></details></article>`).join('')}
 ${r.pairs.length?`<details ${r.pairs.length<=1?'open':''}><summary>Vergelijkbaarheid van prijzen</summary><ul>${r.pairs.map(p=>`<li>Offerte ${escape(p.left)} en ${escape(p.right)} · ${p.priceComparable?'Prijsbasis en scope komen overeen'+(p.lower!==null?' · offerte '+escape(p.lower)+' heeft een '+money(p.difference_minor)+' lager vermeld totaal':' · gelijke vermelde totalen'):'Prijsbasis, scope of terugkerende kosten onvoldoende vergelijkbaar'}</li>`).join('')}</ul></details>`:''}
 <h3>Leveringsomvang en kosten</h3>${offers.map(o=>`<p><strong>${escape(o.label)}</strong> · ${escape(o.scope?.type||'Omvang onbekend')} · inbegrepen: ${escape(o.scope?.inclusions?.join(', ')||'Onbekend')} · uitgesloten: ${escape(o.scope?.exclusions?.join(', ')||'Onbekend')} · per maand: ${o.recurring?.confirmed?money(o.recurring.monthly_minor):'Onbekend'}</p>`).join('')}
 ${r.capacity.assessments.map(a=>`<p>Offerte ${escape(a.id)} · ${escape(a.text)} · bruikbaar ${display(a.usable)} kWh · nominaal ${display(a.nominal)} kWh</p>`).join('')}
 <h3>Sterke punten</h3><p>Ingevulde kenmerken zijn hieronder per offerte zichtbaar. Onbekende waarden tellen niet mee als bewijs.</p>
 <h3>Aandachtspunten</h3><p>Controleer installatieomvang, terugkerende kosten en garantie voordat je prijzen vergelijkt.</p>
 ${options.hideTable?'':` <h3>Technische kenmerken</h3><p class="table-hint">Veeg de tabel horizontaal als er meer offertes zijn.</p><div class="compare" tabindex="0" aria-label="Technische vergelijking, horizontaal scrollbaar"><table><thead><tr><th>Kenmerk</th>${offers.map(o=>`<th>${escape(o.label)}</th>`).join('')}</tr></thead><tbody>
 ${Object.entries(TECH).map(([k,label])=>`<tr><th>${label}</th>${offers.map(o=>{const f=r.results[offers.indexOf(o)].technical[k];return `<td>${display(f.left)}</td>`}).join('')}</tr>`).join('')}
 </tbody></table></div>`}<h3>Indicatieve capaciteitsbeoordeling</h3><p>${r.capacity.annual.map(escape).join(' · ')}</p><p>${escape(r.capacity.guidance)}</p><p>${escape(r.capacity.assumption)}</p><ul>${r.capacity.questions.map(q=>`<li>${escape(q)}</li>`).join('')}</ul>
 <p>Referentietijd: ${escape(r.reference_time)} · ${escape(r.version)}</p></section>`;
}
