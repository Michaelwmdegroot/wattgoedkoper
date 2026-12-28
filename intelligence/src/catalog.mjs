import {priceState} from './price-policy.mjs';
export function filterCatalog(items,filters={},now=new Date().toISOString(),mode='released'){
 const q=(filters.query||'').trim().toLowerCase();
 return items.filter(c=>{
  const id=c.identity||{},f=c.facts||{};
  const val=k=>(['verified','derived'].includes(f[k]?.quality)||(mode==='review'&&f[k]?.quality==='source-observed'))?f[k].value:null;
  if(q&&![id.brand,id.model_number,id.family,...(mode==='review'?[c.sku,c.woo_id]:[])].some(v=>String(v||'').toLowerCase().includes(q)))return false;
  if(filters.brand&&id.brand!==filters.brand)return false;
  for(const [filter,key] of [['nominal','nominal_kwh'],['usable','usable_kwh'],['power','inverter_kw']]){
   if(filters[filter]!==undefined&&filters[filter]!==''&&(typeof val(key)!=='number'||val(key)<Number(filters[filter])))return false;
  }
  for(const [filter,key] of [['phase','phase'],['backup','backup'],['expandable','expandable']]){
   if(filters[filter]!==undefined&&filters[filter]!==''&&String(val(key))!==String(filters[filter]))return false;
  }
  if(filters.maxPrice!==undefined&&filters.maxPrice!==''){
   if(!c.prices?.some(p=>(mode==='review'?p.review==='observed'&&(!filters.scope||p.scope===filters.scope)&&(!filters.tax||p.tax_basis===filters.tax):priceState(p,now)==='current'&&p.scope===filters.scope&&p.tax_basis===filters.tax)&&p.amount_minor<=Number(filters.maxPrice)*100))return false;
  }
  return true;
 }).sort((a,b)=>String(a.identity.brand).localeCompare(String(b.identity.brand),'nl')||String(a.identity.model_number).localeCompare(String(b.identity.model_number),'nl')||a.identity.id.localeCompare(b.identity.id));
}
