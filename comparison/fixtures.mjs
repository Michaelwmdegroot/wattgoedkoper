import {TECH,offerBinding,catalogAlternatives,attachQuoteEvidence} from './engine.mjs';
export const SCENARIOS={attractive:'Aantrekkelijke offerte',equivalent:'Goedkoper gelijkwaardig',different:'Afwijkende prijsbasis',missing:'Onvoldoende informatie',expert:'Technische beoordeling nodig'};
const proof=now=>({status:'approved',checked_at:now});
const technical=()=>Object.fromEntries(Object.keys(TECH).map((k,i)=>[k,{status:'verified',value:[8.6,9.04,5,1,'included','included','absent',10][i]}]));
const scope=()=>({confirmed:true,type:'standard-installation',inclusions:['Materiaal','Plaatsing','Inbedrijfstelling'],exclusions:['Meterkastverzwaring']});
const recurring=()=>({confirmed:true,amount_minor:0,currency:'EUR',tax_basis:'incl',period:'month'});
const warranty=()=>({confirmed:true,coverage:'product',conditions:['standaard'],exclusions:['installatiefouten']});
const oneOff=()=>({one_off_minor:0,one_off_included:true});
const price=(now,amount,id,sku)=>({id,sku,amount_minor:amount,currency:'EUR',tax_basis:'incl',review:'approved',release:'released',source_rights:'approved',availability:'available',checked_at:now,observed_at:now,valid_until:new Date(Date.parse(now)+30*86400000).toISOString(),category:'external',kind:'regular',scope:'standard-installation',installations_included:scope().inclusions,installations_excluded:scope().exclusions,metadata:{comparison:{scope:scope(),recurring:recurring(),one_off:oneOff()}}});
export function syntheticContract(now){
 const configurations=['Q1','Q2','Q3','Q4'].map((n,i)=>{
  const id='cmp-'+n,sku='CMP-'+n,p=price(now,[700000,950000,980000,990000][i],'price-'+n,sku);
  return {identity:{id,brand:'Fictief',model_number:i===0?'Demo HomeCell 9':'Demo Q'+(i+1),region:'NL'},
   facts:Object.fromEntries(Object.entries(technical()).map(([k,f])=>[k,{quality:'verified',value:f.value}])),
   listings:[{id:'listing-'+n,sku}],prices:[p]};
 });
 const snapshot={schema_version:'wi-catalog/1',data_mode:'synthetic',release_id:'synthetic-comparison-v1',configurations};
 const prices=Object.fromEntries(configurations.map((c,i)=>{
  const p=c.prices[0];return [p.id,{...proof(now),price_id:p.id,listing_id:c.listings[0].id,configuration_id:c.identity.id,
   scope:scope(),recurring:recurring(),one_off:oneOff(),warranty:warranty(),proofs:Object.fromEntries(['identity','technical','compatibility','commercial','scope','price'].map(k=>[k,proof(now)]))}];
 }));
 const approval={...proof(now),mode:'synthetic-test',release_id:snapshot.release_id,prices};
 const contract={...proof(now),mode:'synthetic-test',configuration_id:'cmp-Q1',model:'Demo HomeCell 9',technical:technical(),scope:scope(),warranty:warranty()};
 return {snapshot,approval,contract};
}
export function fixture(scenario='equivalent',now=new Date().toISOString(),count=1){
 const {snapshot,approval,contract}=syntheticContract(now);
 const alternatives=catalogAlternatives(snapshot,approval,now,'synthetic-test');
 const offers=Array.from({length:Math.min(5,Math.max(1,count))},(_,i)=>{
  const o={id:'O'+(i+1),label:'Fictief systeem O'+(i+1),mode:'synthetic',configuration_id:'cmp-Q1',
   identity:{value:'Demo HomeCell 9'},technical:technical(),warranty:warranty(),scope:scope(),recurring:recurring(),region:'NL',price_confirmed:true,
   price:{...price(now,800000+i*25000,'quote-'+i,'QUOTE'),...oneOff()}};
  return attachQuoteEvidence(o,{binding:offerBinding(o),configuration_id:o.configuration_id,explicit:true},{...contract,quote_id:o.id,quote_total_minor:800000+i*25000,recurring:recurring()},now,'synthetic-test');
 });
 if(scenario==='attractive')alternatives[0].price.amount_minor=900000; // Rebind the explicit test approval below.
 if(scenario==='attractive'){
  const p=snapshot.configurations[0].prices[0];p.amount_minor=900000;
  return {offers,alternatives:catalogAlternatives(snapshot,approval,now,'synthetic-test').slice(0,1),situation:{annual_kwh:3500,solar:'yes',export_kwh:1200,phase:'1',goal:'self-use'}};
 }
 if(scenario==='different'){
  const p=snapshot.configurations[0].prices[0],e=approval.prices[p.id];p.scope='material';p.installations_included=['Materiaal'];p.installations_excluded=['Plaatsing'];
  p.metadata.comparison.scope={confirmed:true,type:'material',inclusions:p.installations_included,exclusions:p.installations_excluded};e.scope=p.metadata.comparison.scope;
  return {offers,alternatives:catalogAlternatives(snapshot,approval,now,'synthetic-test').slice(0,1),situation:{phase:'1',goal:'self-use'}};
 }
 if(scenario==='missing'){offers[0].technical.usable_kwh={status:'unknown',value:null};offers[0].proofs={};}
 if(scenario==='expert'){offers[0].proofs.compatibility.status='withdrawn'}
 return {offers,alternatives:scenario==='missing'?[]:alternatives,situation:{annual_kwh:3500,solar:'yes',export_kwh:1200,phase:'1',goal:'self-use'}};
}
