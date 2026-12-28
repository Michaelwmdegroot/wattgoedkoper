import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReport,reportMarkup} from './report.mjs';
import {fixture} from '../comparison/fixtures.mjs';
const now='2026-12-28T12:00:00.000Z';
test('report revisions reflect corrections, retain source and limit alternatives',()=>{
 const f=fixture('equivalent',now,2);
 const r=buildReport(f.offers,{now,alternatives:f.alternatives,situation:f.situation,mode:'synthetic-test'});
 assert.equal(r.offers.length,2);assert.ok(r.results.every(x=>x.alternatives.length<=3));
 const original=f.offers[0].technical.usable_kwh.value;
 f.offers[0].originalTechnical={usable_kwh:original};f.offers[0].technical.usable_kwh={value:7,status:'corrected'};
 const changed=buildReport(f.offers,{now,alternatives:f.alternatives,mode:'synthetic-test'});
 assert.notEqual(changed.revision,r.revision);assert.equal(changed.offers[0].technical.usable_kwh.original,original);
 assert.equal(changed.offers[0].technical.usable_kwh.status,'corrected');
 assert.match(reportMarkup(changed,f.offers,{now}),/Gegevens en herkomst/);
});
test('market hold, unknowns and arbitrary document text stay out of recommendations',()=>{
 const f=fixture('missing',now,1);f.offers[0].identity={value:'private@example.test'};
 const r=buildReport(f.offers,{now,alternatives:f.alternatives});
 assert.equal(r.offers[0].model,null);assert.equal(r.results[0].alternatives.length,0);
 assert.ok(!JSON.stringify(r).includes('private@example.test'));
});
