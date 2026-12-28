import {extended} from './extended-fixtures.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
for(const [i,f] of extended.entries()){
 const page=await browser.newPage();
 const english=i%2===1;
 const labels=english?['Usable capacity','Inverter power','Total including VAT']:['Bruikbare capaciteit','Omvormervermogen','Totaal incl btw'];
 const rows=[[labels[0],f.capacity+' kWh'],[labels[1],f.power+' kW'],[labels[2],'€ '+f.cents/100+',00']];
 const table=rows.map(([k,v])=>'<tr><td>'+k+'</td><td>'+v+'</td></tr>').join('');
 await page.setContent('<style>body{font:18px Arial;padding:24px}td{padding:10px;border:1px solid #ccc}.page{break-before:page}</style><h1>Fictieve offerte '+i+'</h1><table>'+table+'</table><section class="page"><h2>Voorwaarden</h2><p>Aantal modules: 2</p><p>Aansluiting: 3-fasen</p><p>Noodstroom: optioneel</p><p>EMS: inbegrepen</p><p>Installatie: inbegrepen</p><p>Productgarantie: 5 jaar</p><p>Korting: -€ 500,00</p><p>Btw percentage: 21%</p><p>Offertedatum: 2026-01-15</p><p>Betalingsvoorwaarden: Na installatie</p><p>Contact: Fictieve Contactpersoon</p><p>demo@example.invalid</p>'+(f.conflict?'<p>'+labels[0]+': 99 kWh</p>':'')+'</section>');
 await page.pdf({path:'engine/fixtures/'+f.name+'.pdf',format:'A4'});await page.close();
}
await browser.close();
