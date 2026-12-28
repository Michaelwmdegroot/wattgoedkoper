import test from 'node:test';
import assert from 'node:assert/strict';
import {compareOffers,compareTechnical,eligibleAlternative,fromOffer,capacityAdvice} from './engine.mjs';
import {fixture} from './fixtures.mjs';
import {comparisonView} from './view.mjs';
import {extract,correct} from '../engine/model.mjs';
const now='2026-12-28T12:00:00Z';
const run=(d)=>compareOffers(d.offers,{now,alternatives:d.alternatives,situation:d.situation});
test('one to five offers yield independent pairs',()=>{
 for(const n of [1,2,5]){const r=run(fixture('equivalent',now,n));assert.equal(r.results.length,n);assert.equal(r.pairs.length,n*(n-1)/2)}
 assert.throws(()=>compareOffers(Array(6).fill({}),{now}));
});
test('five conclusions and maximum three alternatives',()=>{
 for(const [scenario,result] of Object.entries({attractive:'attractive',equivalent:'cheaper-equivalent',different:'cheaper-different',missing:'insufficient',expert:'expert'})){
  const r=run(fixture(scenario,now)).results[0];assert.equal(r.conclusion,result);assert.ok(r.alternatives.length<=3);
 }
});
test('scope differences prevent equivalence and unknown VAT prevents price claims',()=>{
 const d=fixture('equivalent',now);d.alternatives[0].scope={confirmed:true,type:'material',inclusions:['Materiaal'],exclusions:['Plaatsing']};
 assert.equal(run(d).results[0].conclusion,'cheaper-different');
 d.offers[0].price.tax_basis='unknown';assert.equal(run(d).results[0].conclusion,'insufficient');
});
test('missing warranty does not block capacity comparison but blocks equivalence',()=>{
 const d=fixture('equivalent',now,2);d.offers[0].technical.warranty_years={status:'unknown',value:null};
 assert.equal(compareTechnical(...d.offers).usable_kwh.relation,'equal');
 assert.equal(compareTechnical(...d.offers).warranty_years.relation,'unknown');
 assert.equal(run(d).results[0].conclusion,'insufficient');assert.ok(run(d).results[0].priceObservations.length>0);
});
test('stale prices, failed guard, revoked compatibility, unknown availability and proof fail closed',()=>{
 for(const mutate of [
  a=>a.price.checked_at='2025-01-01',a=>a.guard='failed',a=>a.proofs.compatibility.status='withdrawn',
  a=>a.price.availability='unknown',a=>a.price.source_rights='unknown',a=>a.proofs.scope.checked_at='2025-01-01',
  a=>{a.provider='tbt';delete a.guard},a=>{a.mode='market';delete a.g2_approved}
 ]){
  const d=fixture('equivalent',now);d.alternatives=[d.alternatives[0]];mutate(d.alternatives[0]);
  assert.equal(eligibleAlternative(d.alternatives[0],now),false);assert.equal(run(d).results[0].alternatives.length,0);
 }
});
test('corrections flow into comparison and escaped report without filling unknowns',()=>{
 const o=extract([{number:1,method:'pdf-text',text:'Bruikbare capaciteit: 8,6 kWh\nTotaal incl btw: € 8.000,00'}]);
 const before=fromOffer(o,1);o.fields.usableCapacity=correct(o.fields.usableCapacity,'9,2 kWh');
 const after=fromOffer(o,1);assert.equal(after.technical.usable_kwh.value,9.2);assert.notEqual(before.technical.usable_kwh.value,9.2);
 after.label='<script>alert(1)</script>';const html=comparisonView([after],{now});assert.ok(!html.includes('<script>'));assert.ok(html.includes('9,2'));assert.equal(after.technical.nominal_kwh.value,null);
});
test('annual usage alone cannot determine capacity',()=>{
 const a=capacityAdvice({annual_kwh:3500});assert.equal(a.status,'limited');assert.ok(a.questions.length>1);assert.equal(a.capacity_kwh,undefined);
});
test('inconsistent capacity requires expert review and never recommends alternatives',()=>{
 const d=fixture('equivalent',now);d.offers[0].technical.usable_kwh.value=12;
 assert.equal(run(d).results[0].conclusion,'expert');assert.equal(run(d).results[0].alternatives.length,0);
});
test('concept and historical releases cannot become market alternatives',async()=>{
 const {catalogAlternatives}=await import('./engine.mjs');
 const snapshot={schema_version:'wi-catalog/1',data_mode:'market',release_id:'local-test',configurations:[]};
 assert.deepEqual(catalogAlternatives(snapshot,null,now),[]);
 assert.deepEqual(catalogAlternatives({...snapshot,data_mode:'synthetic'},{status:'approved',release_id:'local-test',checked_at:now},now),[]);
});
test('market projection requires current G2 evidence and per-price TBT guard',async()=>{
 const {catalogAlternatives}=await import('./engine.mjs');
 const d=fixture('equivalent',now).alternatives[0],p={...d.price,id:'price-1',sku:'SKU-1',category:'tbt'};
 const snapshot={schema_version:'wi-catalog/1',data_mode:'market',release_id:'local-test',configurations:[{
  identity:{id:'c1',brand:'Demo',model_number:'Model',region:'NL'},facts:Object.fromEntries(Object.entries(d.technical).map(([k,f])=>[k,{...f,quality:'verified'}])),
  prices:[p],warranties:[]
 }]};
 const approval={status:'approved',checked_at:now,release_id:'local-test',configurations:{c1:{
  proofs:d.proofs,scope:d.scope,recurring:d.recurring,prices:{'price-1':{guard:'passed',price_id:'price-1'}}
 }},tbt_guard:{status:'approved',checked_at:now,excluded_skus:['SKU-1']}};
 assert.equal(catalogAlternatives(snapshot,approval,now).length,0);
 approval.tbt_guard.excluded_skus=[];assert.equal(catalogAlternatives(snapshot,approval,now).length,1);
 approval.configurations.c1.proofs.compatibility.status='withdrawn';
 assert.equal(catalogAlternatives(snapshot,approval,now).length,0);
});
