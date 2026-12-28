import {extract,correct} from '../engine/model.mjs';
import {fromOffer} from '../comparison/engine.mjs';
import {buildReport} from '../dist-wg007/offertecheck/runtime/report.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const models=JSON.parse(await readFile('lib/offer-models.json','utf8'));
const offers=Array.from({length:5},(_,i)=>{
 const doc=extract([]);for(const f of Object.values(doc.fields)){f.status='manual';f.method='manual';}
 doc.fields.usableCapacity=correct(doc.fields.usableCapacity,'8,6 kWh');
 doc.fields.totalIncl=correct(doc.fields.totalIncl, String(7000+i*100));
 return {...fromOffer(doc,i+1),sourceKind:'manual'};
});
const now=new Date().toISOString();
await writeFile(process.argv[2],JSON.stringify(buildReport(offers,{now,models})));
