import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
export const pages=[
 ['offerte-controleren','Thuisbatterijofferte controleren','Controleer de identiteit van de batterij, de omvormer en de installatieomvang. Vraag bij ontbrekende gegevens om een aangepaste offerte.','Gebruik de offertecheck om de vermelde gegevens te ordenen en correcties aan te brengen.'],
 ['offertes-vergelijken','Thuisbatterijoffertes vergelijken','Leg offertes naast elkaar op bruikbare capaciteit, aansluiting en inbegrepen werkzaamheden. Een lager bedrag kan een andere leveringsomvang hebben.','Vergelijk bedragen alleen bij dezelfde btw-basis en dezelfde installatievoorwaarden.'],
 ['second-opinion','Second opinion thuisbatterij','Een tweede beoordeling helpt je vragen voor de installateur te verzamelen. De uitkomst blijft afhankelijk van de informatie in je offerte.','Bespreek noodstroomwensen en de bestaande aansluiting met een bevoegd installateur.'],
 ['prijs-inclusief-installatie','Thuisbatterijprijs inclusief installatie','Vraag welke plaatsing, bekabeling en inbedrijfstelling in de prijs zitten. Meterkastwerk en bouwkundige aanpassingen kunnen apart staan.','Controleer btw, geldigheid en terugkerende kosten. Zonder gelijke voorwaarden is een prijsverschil moeilijk te duiden.'],
 ['ontbrekende-gegevens','Ontbrekende gegevens in een thuisbatterijofferte','Controleer of nominale en bruikbare capaciteit afzonderlijk staan vermeld. Vraag welke garantievoorwaarden en uitsluitingen gelden.','Vraag bij onduidelijkheid om schriftelijke bevestiging van model, aansluitvoorwaarden en totaalprijs.']
];
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export async function buildSeo(out){
 for(const [slug,title,first,second] of pages){
  const dir=path.join(out,'offertecheck/kennis',slug);await mkdir(dir,{recursive:true});
  const links=pages.filter(p=>p[0]!==slug).map(([s,t])=>`<li><a href="/offertecheck/kennis/${s}/">${esc(t)}</a></li>`).join('');
  await writeFile(path.join(dir,'index.html'),`<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(title)} · WattGoedkoper</title><meta name="description" content="${esc(first)}"><link rel="canonical" href="https://wattgoedkoper.nl/offertecheck/kennis/${slug}/"><link rel="stylesheet" href="/offertecheck/runtime/styles.css"><link rel="stylesheet" href="/offertecheck/offer.css"></head><body><main class="shell route"><a class="brand" href="/">wattgoedkoper.</a><article class="panel"><h1>${esc(title)}</h1><p>${esc(first)}</p><p>${esc(second)}</p><p><a class="btn primary" href="/offertecheck/">Start de offertecheck</a></p></article><nav aria-label="Verder lezen"><ul>${links}</ul></nav></main><footer class="footer"><div class="shell">WattGoedkoper is een initiatief van NIVO Groep Holland B.V.</div></footer></body></html>\n`);
 }
}
export async function writeMatrix(){
 const xml=await readFile('sitemap.xml','utf8');
 const urls=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
 const intents={'/':'Energieplan en huisverkenning','/rekenmodel.html':'Rekenmethode en bronnen','/kennis/':'Kennisoverzicht','/privacy.html':'Privacyinformatie','/nieuwsbrief/':'Nieuwsbriefinschrijving'};
 const rows=urls.map(u=>{const p=new URL(u).pathname;return p==='/'?'| / | Energieplan en huisverkenning | /energieplanner/ | Verbeterd, energieplanner verplaatst | https://wattgoedkoper.nl/energieplanner/ | Home en footer | Ja |':`| ${p} | ${intents[p]||'Bestaande kennis- of informatiepagina'} | ${p} | Behouden | ${u} | Bestaande links | Ja |`});
 for(const [slug,title] of pages)rows.push(`| — | ${title} | /offertecheck/kennis/${slug}/ | Nieuw, noindex | https://wattgoedkoper.nl/offertecheck/kennis/${slug}/ | Onderling en offertecheck | Nee |`);
 rows.push('| — | Offertecheck | /offertecheck/ | Nieuw, noindex | https://wattgoedkoper.nl/offertecheck/ | Home en kennis | Nee |');
 await writeFile('docs/WG-007-SEO-MIGRATION.md','# WG-007 — URL-matrix\n\nBestaande routes behouden. De homepage wordt de offerte-entry, de bestaande energieplanner blijft beschikbaar op /energieplanner/. Nieuwe routes blijven noindex en buiten de sitemap tot eigenaarbesluit. Canonicals voor nieuwe routes zijn voorgestelde productie-URL’s.\n\n| Bestaande URL | Zoekintentie | Bestemming | Actie | Canonical | Interne links | Sitemap |\n|---|---|---|---|---|---|---|\n'+rows.join('\n')+'\n');
}
