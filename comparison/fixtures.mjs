import {TECH} from './engine.mjs';
export const SCENARIOS={
 attractive:'Aantrekkelijke offerte',
 equivalent:'Goedkoper gelijkwaardig',
 different:'Goedkoper met andere specificaties',
 missing:'Onvoldoende informatie',
 expert:'Technische beoordeling nodig'
};
export function fixture(scenario='equivalent',now=new Date().toISOString(),count=1){
 const proof=()=>({status:'approved',checked_at:now});
 const technical=()=>Object.fromEntries(Object.keys(TECH).map((k,i)=>[k,{status:'verified',value:[8.6,9.04,5,1,'EMS demo',true,true,10][i]}]));
 const scope=()=>({confirmed:true,type:'standard-installation',inclusions:['Plaatsing','Inbedrijfstelling'],exclusions:['Meterkastverzwaring']});
 const recurring=()=>({confirmed:true,monthly_minor:0});
 const base=(id,amount)=>({id,label:'Fictief systeem '+id,mode:'synthetic',release:'released',guard:'passed',provider:'independent',
  region:'NL',identity:{status:'verified',value:'Demo '+id},technical:technical(),scope:scope(),recurring:recurring(),
  price_confirmed:true,price:{amount_minor:amount,currency:'EUR',tax_basis:'incl',review:'approved',release:'released',source_rights:'approved',availability:'available',checked_at:now,observed_at:now,valid_until:new Date(Date.parse(now)+30*86400000).toISOString(),category:'external',kind:'regular'},
  proofs:Object.fromEntries(['identity','technical','compatibility','commercial','scope'].map(k=>[k,proof()]))});
 const offers=Array.from({length:Math.min(5,Math.max(1,count))},(_,i)=>base('O'+(i+1),800000+i*25000));
 let alternatives=[base('A',scenario==='attractive'?900000:700000),base('B',950000),base('C',980000),base('D',990000)];
 if(scenario==='different')alternatives[0].technical.inverter_kw.value=3;
 if(scenario==='missing'){offers[0].technical.usable_kwh={status:'unknown',value:null};alternatives=[]}
 if(scenario==='expert'){offers[0].proofs.compatibility.status='withdrawn';alternatives=[]}
 if(scenario==='attractive')alternatives=alternatives.slice(0,1);
 return {offers,alternatives,situation:{annual_kwh:3500,solar:'yes',export_kwh:1200,phase:'1',goal:'self-use'}};
}
