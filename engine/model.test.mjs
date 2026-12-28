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
test('strict money grammar is shared by extraction and correction',()=>{
 for(const bad of ['1.2.3','1 2 3','12,3456','1,23,456','1.000,000','12 34','1e3','1/2']){
  assert.equal(money(bad),null,bad);
  assert.throws(()=>normalize('totalIncl',bad),undefined,bad);
  const f=extract([{number:1,method:'pdf-text',text:'Totaal incl btw: '+bad}]).fields.totalIncl;
  assert.equal(f.value,null,bad);
 }
 for(const [s,n] of [['1,2',120],['1.2',120],['1 234,5',123450],['1.234',123400],['€ 7.999,00',799900],['-€ 500,00',-50000]])assert.equal(normalize('totalIncl',s),n,s);
});
test('explicit clearing never restores original values',async()=>{
 const {effectiveValue}=await import('./model.mjs');
 const original=extract([{number:1,method:'pdf-text',text:'Totaal incl btw: € 8.995,00'}]).fields.totalIncl;
 const cleared=correct(original,'');
 assert.equal(cleared.value,899500);assert.equal(cleared.correction,null);
 assert.equal(effectiveValue(cleared),null);assert.equal(cleared.edited,true);
 assert.equal(effectiveValue(correct(cleared,'€ 7.999,00')),799900);
});
test('free text and provenance exclude synthetic personal data',()=>{
 const samples=['bij Jan Testpersoon, Teststraat 19, 1234 AB Teststad','Jan Testpersoon <jan@example.invalid>','+31 6 12345678','IBAN NL91ABNA0417164300','Teststraat 19','Jan Testpersoon'];
 for(const text of samples){
  const o=extract([{number:1,method:'pdf-text',text:'Installatie: '+text+'\nBetalingsvoorwaarden: '+text+'\nProductmodel: '+text}]);
  for(const key of ['installation','payment','model']){
   assert.equal(o.fields[key].value,null,text);
   assert.ok(!JSON.stringify(o.fields[key]).includes(text),text);
   assert.throws(()=>correct(o.fields[key],text),undefined,text);
  }
 }
 const o=extract([{number:1,method:'pdf-text',text:'Installatie: inbegrepen\nTotaal incl btw: € 7.999,00'}]);
 assert.equal(o.fields.installation.value,'inbegrepen');
});
