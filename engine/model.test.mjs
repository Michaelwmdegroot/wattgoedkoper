import test from 'node:test';
import assert from 'node:assert/strict';
import {money,extract,correct,validateOffer,brandCandidates,LIMITS} from './model.mjs';
test('money preserves cents and discounts',()=>{
 for(const [input,expected] of [['€ 8.995,00',899500],['8.995',899500],['8995.00',899500],['-500,00',-50000]])assert.equal(money(input),expected);
});
test('units, conflicts, derivation and corrections retain provenance',()=>{
 const o=extract([{number:2,method:'pdf-text',text:'Capaciteit per module: 3 kWh\nAantal modules: 3\nOmvormervermogen: 5000 W\nBruikbare capaciteit: 8 kWh\nBruikbare capaciteit: 9 kWh'}]);
 assert.equal(o.fields.nominalCapacity.value,9);
 assert.equal(o.fields.nominalCapacity.status,'derived');
 assert.equal(o.fields.inverterPower.value,5);
 assert.equal(o.fields.usableCapacity.status,'conflict');
 const c=correct(o.fields.usableCapacity,8);
 assert.equal(c.correction,8);assert.equal(c.status,'corrected');assert.equal(c.candidates.length,2);
 assert.ok(validateOffer(o));assert.equal(o.fields.backup.value,null);
});
test('aliases yield candidates only',()=>{
 assert.deepEqual(brandCandidates('HYXI en AlphaESS'),['AlphaESS','HYXI']);
 assert.equal(extract([{number:1,method:'ocr',text:'HYXI'}]).fields.manufacturer.status,'uncertain');
 assert.equal(LIMITS.pages,20);
});
