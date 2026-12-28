import {fixture,SCENARIOS} from './fixtures.mjs';
import {comparisonView} from './view.mjs';
const $=id=>document.getElementById(id);
for(const [k,v] of Object.entries(SCENARIOS))$('scenario').add(new Option(v,k));
for(let i=1;i<=5;i++)$('count').add(new Option(i,i));
let data,now;
function reset(){
 now=new Date().toISOString();data=fixture($('scenario').value,now,+$('count').value);
 const edit=$('edit');edit.replaceChildren();
 const h=document.createElement('h2');h.textContent='Wijzig het eerste demo-offerte';edit.append(h);
 const grid=document.createElement('div');grid.className='edit-grid';edit.append(grid);
 for(const [label,key,initial] of [['Bruikbare capaciteit (kWh)','capacity',data.offers[0].technical.usable_kwh.value],['Prijs (€)','price',data.offers[0].price.amount_minor/100]]){
  const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.type='number';input.min='0.01';input.step='any';input.value=initial;l.append(input);grid.append(l);
  input.addEventListener('change',()=>{const v=Number(input.value);if(key==='capacity'){data.offers[0].technical.usable_kwh={value:v>0?v:null,status:'corrected'};data.offers[0].proofs.technical={...(data.offers[0].proofs.technical||{}),status:'conflict'};}else data.offers[0].price.amount_minor=v>0?Math.round(v*100):null;render()});
 }
 const l=document.createElement('label');l.textContent='Installatiescope';const select=document.createElement('select');
 for(const [v,t] of [['standard','Standaardinstallatie'],['material','Alleen materiaal'],['unknown','Onbekend']])select.add(new Option(t,v));
 l.append(select);grid.append(l);select.onchange=()=>{data.offers[0].scope=select.value==='unknown'?null:select.value==='material'?{confirmed:true,type:'material',inclusions:['Materiaal'],exclusions:['Installatie']}:fixture('equivalent',now).offers[0].scope;render()};
 render();
}
function render(){$('result').innerHTML=comparisonView(data.offers,{now,mode:'synthetic-test',alternatives:data.alternatives,situation:data.situation})}
$('scenario').onchange=$('count').onchange=$('reset').onclick=reset;$('print').onclick=()=>window.print();reset();
