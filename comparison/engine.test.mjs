import test from 'node:test';
import assert from 'node:assert/strict';
import {compareOffers,compareTechnical,eligibleAlternative,fromOffer,capacityAdvice,offerBinding,catalogAlternatives,attachQuoteEvidence,normalizedPrice} from './engine.mjs';
import {fixture,syntheticContract} from './fixtures.mjs';
import {extract,correct} from '../engine/model.mjs';
import {comparisonView} from './view.mjs';
const now='2026-12-28T12:00:00Z';
const run=d=>compareOffers(d.offers,{now,mode:'synthetic-test',alternatives:d.alternatives,situation:d.situation});
const attest=o=>{for(const p of Object.values(o.proofs||{}))p.binding=offerBinding(o);return o};
test('one to five offers and complete positive comparison',()=>{
 for(const n of [1,2,5]){const r=run(fixture('equivalent',now,n));assert.equal(r.results.length,n);assert.equal(r.pairs.length,n*(n-1)/2);assert.equal(r.results[0].conclusion,'cheaper-equivalent');assert.ok(r.results[0].alternatives.length<=3)}
 assert.throws(()=>compareOffers(Array(6).fill({}),{now}));
});
test('gross conversion requires explicit VAT and identical scope and recurring basis',()=>{
 const d=fixture('equivalent',now,2),o=d.offers[1];o.price.amount_minor=700000;o.price.tax_basis='excl';o.price.vat_bps=2100;
 assert.equal(run(d).pairs[0].difference_minor,47000);
 delete o.price.vat_bps;assert.equal(run(d).pairs[0].priceComparable,false);
 for(const change of [a=>a.scope.type='material',a=>a.scope.exclusions.push('Plaatsing'),a=>a.recurring.amount_minor=100,a=>a.price.valid_until='2020-01-01']){
  const x=fixture('equivalent',now,2);change(x.offers[1]);assert.equal(run(x).pairs[0].difference_minor,null);
 }
});
test('different price basis is only an observation, never a cheaper alternative',()=>{
 const r=run(fixture('different',now)).results[0];assert.equal(r.conclusion,'insufficient');assert.equal(r.alternatives.length,0);assert.ok(r.priceObservations.some(p=>!p.comparable));
 const d=fixture('equivalent',now);d.alternatives[0].price.tax_basis='excl';delete d.alternatives[0].price.vat_bps;attest(d.alternatives[0]);
 assert.notEqual(run(d).results[0].conclusion,'cheaper-equivalent');
});
test('optional, supported and unknown features cannot prove included equivalence',()=>{
 for(const k of ['backup','ems','expandable'])for(const v of ['optional','supported','unknown','ja']){
  const d=fixture('equivalent',now);d.offers[0].technical[k].value=v;d.alternatives[0].technical[k].value=v;
  attest(d.offers[0]);attest(d.alternatives[0]);assert.notEqual(run(d).results[0].conclusion,'cheaper-equivalent',k+v);
 }
});
test('warranty terms and contradictory installation block equivalence',()=>{
 const d=fixture('equivalent',now);d.alternatives[0].warranty.exclusions=['anders'];attest(d.alternatives[0]);
 assert.notEqual(run(d).results[0].conclusion,'cheaper-equivalent');
 const x=fixture('equivalent',now);x.offers[0].scope.exclusions.push('Plaatsing');attest(x.offers[0]);
 assert.equal(run(x).results[0].conclusion,'expert');assert.equal(run(x).results[0].alternatives.length,0);
});
test('three phase against one phase and backup goal require site review',()=>{
 const d=fixture('equivalent',now);d.offers[0].technical.phase.value=3;d.offers[0].technical.backup.value='optional';attest(d.offers[0]);
 d.situation={phase:'1',goal:'backup'};const r=run(d).results[0];assert.equal(r.conclusion,'expert');assert.equal(r.alternatives.length,0);assert.ok(r.attention.length>=2);
});
test('per-listing price proof cannot inherit scope from another seller',()=>{
 const {snapshot,approval}=syntheticContract(now);
 const c=snapshot.configurations[0],p=c.prices[0];p.scope='material';p.installations_included=['Materiaal'];p.installations_excluded=['Plaatsing'];
 assert.equal(catalogAlternatives(snapshot,approval,now,'synthetic-test').some(a=>a.id===p.id),false);
 p.scope='standard-installation';p.sku='OTHER';assert.equal(catalogAlternatives(snapshot,approval,now,'synthetic-test').some(a=>a.id===p.id),false);
});
test('revocations, stale evidence, guard and G2 hold fail closed',()=>{
 for(const mutate of [a=>a.proofs.compatibility.status='withdrawn',a=>a.price.checked_at='2020-01-01',a=>a.guard='failed',a=>a.price.availability='unknown']){
  const d=fixture('equivalent',now);mutate(d.alternatives[0]);assert.equal(eligibleAlternative(d.alternatives[0],now,'synthetic-test'),false);
 }
 const d=fixture('equivalent',now);assert.equal(compareOffers(d.offers,{now,alternatives:d.alternatives}).results[0].alternatives.length,0);
 const {snapshot,approval}=syntheticContract(now);approval.tbt_guard={status:'approved',checked_at:now,excluded_skus:['CMP-Q1']};
 snapshot.configurations[0].prices[0].category='tbt';const e=approval.prices['price-Q1'];e.guard='passed';e.guard_price_id='price-Q1';
 assert.equal(catalogAlternatives(snapshot,approval,now,'synthetic-test').some(a=>a.id==='price-Q1'),false);
 assert.equal(catalogAlternatives(snapshot,null,now).length,0);
});
test('corrections invalidate exact quote binding and do not overwrite source',()=>{
 const d=fixture('equivalent',now);d.offers[0].technical.usable_kwh.value=8;
 assert.equal(run(d).results[0].alternatives.length,0);
 const o=extract([{number:1,method:'pdf-text',text:'Bruikbare capaciteit: 8,6 kWh\nTotaal incl btw: € 8.000,00'}]);
 const before=fromOffer(o,1);o.fields.usableCapacity=correct(o.fields.usableCapacity,'9,2 kWh');
 const after=fromOffer(o,1);assert.equal(after.technical.usable_kwh.value,9.2);assert.equal(before.technical.usable_kwh.value,8.6);
 after.label='<script>alert(1)</script>';assert.ok(!comparisonView([after],{now}).includes('<script>'));
});
test('interval advice uses explicit values, never annual consumption alone',()=>{
 assert.equal(capacityAdvice({annual_kwh:3500},fixture('equivalent',now).offers).assessments[0].status,'limited');
 const s={phase:'1',goal:'self-use',interval:{confirmed:true,available_kwh:6,demand_kwh:4,hours:3}};
 const r=capacityAdvice(s,fixture('equivalent',now).offers).assessments[0];assert.equal(r.status,'indicative');assert.equal(r.interval_ceiling_kwh,4);
});
test('product confirmation cannot bind a different quote or configuration',()=>{
 const {contract}=syntheticContract(now),d=fixture('equivalent',now),o=d.offers[0];delete o.proofs;
 const confirmation={explicit:true,configuration_id:o.configuration_id,binding:offerBinding(o)};
 assert.deepEqual(attachQuoteEvidence(o,confirmation,{...contract,quote_id:'other',quote_total_minor:800000,recurring:o.recurring},now,'synthetic-test').proofs,undefined);
});
