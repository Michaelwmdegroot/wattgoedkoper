import {catalogView,detailView,compareView,brandsView} from '/intelligence/src/catalog-view.mjs';
const app=document.getElementById('review-app'),status=document.getElementById('review-status');
let items=[],filters={},selected=[],page='catalog',id=null,now=new Date().toISOString();
function render(){
 let html;
 if(page==='detail')html=detailView(items.find(c=>c.identity.id===id),items,now,'review');
 else if(page==='compare')html=compareView(items,selected,now,'review');
 else if(page==='brands')html=brandsView(items,'review');
 else html=catalogView(items,filters,now,'review');
 app.innerHTML=html;
 status.textContent=items.length+' conceptconfiguraties · '+selected.length+' geselecteerd · geen vrijgegeven aanbod';
}
app.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b)return;
 const action=b.dataset.do;
 if(action.startsWith('detail:')){id=action.slice(7);page='detail';}
 else if(action.startsWith('pick-')){
  const key=action.slice(5);
  if(selected.includes(key))selected=selected.filter(x=>x!==key);
  else if(selected.length<5)selected.push(key);
  else{status.textContent='Selecteer maximaal vijf configuraties.';return}
 }else if(action==='compare')page='compare';
 else if(action==='catalog'||action==='clear-filters'){page='catalog';if(action==='clear-filters')filters={};}
 else if(action==='brands')page='brands';
 else if(action.startsWith('brand:')){filters={brand:action.slice(6)};page='catalog';}
 render();
});
app.addEventListener('input',e=>{
 const t=e.target;if(!t.matches('[data-search],[data-filter]'))return;
 const key=t.hasAttribute('data-search')?'query':t.dataset.filter;
 filters[key]=t.value;
 const pos=t.selectionStart;
 render();
 const next=[...app.querySelectorAll('[data-search],[data-filter]')].find(x=>(x.hasAttribute('data-search')?'query':x.dataset.filter)===key);
 if(next){next.focus();if(pos!==null&&pos!==undefined&&next.setSelectionRange)try{next.setSelectionRange(pos,pos)}catch{}}
});
try{
 const res=await fetch('/intelligence/private-tbt-catalog.json',{cache:'no-store'});if(!res.ok)throw Error();
 const data=await res.json();if(data.schema!=='wg-tbt-review-catalog/1'||data.mode!=='draft-only')throw Error();
 items=data.items;now=data.checked_at;render();
}catch{status.textContent='Private conceptcatalogus niet beschikbaar. Start de lokale review.'}
