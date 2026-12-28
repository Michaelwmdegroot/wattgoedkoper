import test from 'node:test';
import assert from 'node:assert/strict';
import {money,extract,correct,validateOffer,brandCandidates,LIMITS,formatValue,normalize} from './model.mjs';
test('money preserves cents and discounts',()=>{
 for(const [input,expected] of [['€ 8.995,00',899500],['8.995',899500],['8995.00',899500],['-500,00',-50000]])assert.equal(money(input),expected);
});
test('units, conflicts, derivation and corrections retain provenance',()=>{
 const o=extract([{number:2,method:'pdf-text',text:'Capaciteit per module: 3 kWh\nAantal modules: 3\nOmvormervermogen: 5000 W\nBruikbare capaciteit: 8 kWh\nBruikbare capaciteit: 9 kWh'}]);
 assert.equal(o.fields.nominalCapacity.value,null);
 assert.equal(o.fields.nominalCapacity.status,'unknown');
 assert.equal(o.fields.inverterPower.value,5);
 assert.equal(o.fields.usableCapacity.status,'conflict');
 const c=correct(o.fields.usableCapacity,8);
 assert.equal(c.correction,8);assert.equal(c.status,'corrected');assert.equal(c.candidates.length,2);
 assert.ok(validateOffer(o));assert.equal(o.fields.backup.value,null);
});
test('ambiguous values, multiline totals and low OCR are never certain',()=>{
 const o=extract([{number:1,method:'pdf-text',text:'Bruikbare capaciteit: 10 kWh / 12 kWh\nTotaal incl btw:\n€ 7.999,00'}]);
 assert.equal(o.fields.usableCapacity.status,'conflict');assert.equal(o.fields.usableCapacity.value,null);
 assert.equal(o.fields.totalIncl.value,799900);
 const low=extract([{number:1,method:'ocr',confidence:45,text:'Omvormervermogen: 5 kW'}]);
 assert.equal(low.fields.inverterPower.status,'uncertain');assert.equal(low.fields.inverterPower.value,null);
 const corrected=correct(o.fields.totalIncl,'€ 7.999,00');
 assert.equal(corrected.correction,799900);assert.equal(formatValue('totalIncl',799900).replace(/\s/g,''),'€7.999,00');
 assert.throws(()=>normalize('modules','1,5'));
});
test('aliases yield candidates only',()=>{
 assert.deepEqual(brandCandidates('HYXI en AlphaESS'),['AlphaESS','HYXI']);
 assert.equal(extract([{number:1,method:'ocr',text:'HYXI'}]).fields.manufacturer.status,'uncertain');
 assert.equal(LIMITS.pages,20);
});
