// Contract for sanitized public exports only. No network or upstream writes.
const allowed=new Set(['external_id','sku','configuration_id','price_minor','currency','tax_basis','scope','availability','publication','technical_review','commercial_review','release','source_version','checked_at']);
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function planImport(feed,previous=[]){
 if(feed?.schema!=='wi-tbt-public/1'||typeof feed.version!=='string'||!Array.isArray(feed.rows))throw Error('Ongeldig feedcontract');
 const seenIds=new Set(),seenSku=new Set(),accepted=[],blocked=[],conflicts=[];
 for(const row of feed.rows){
  const reject=reason=>blocked.push({external_id:typeof row?.external_id==='string'&&/^\d{1,20}$/.test(row.external_id)?row.external_id:null,reason});
  if(!row||Object.keys(row).some(k=>!allowed.has(k))){reject('Niet-toegestane velden');continue}
  if(typeof row.external_id!=='string'||!/^\d{1,20}$/.test(row.external_id??'')||!/^[-.A-Z0-9]{3,80}$/.test(row.sku??'')||!/^[-a-z0-9]{3,96}$/.test(row.configuration_id??'')){reject('Identiteit ongeldig');continue}
  if(seenIds.has(row.external_id)||seenSku.has(row.sku)){
   conflicts.push({external_id:row.external_id,reason:'Dubbele identiteit'});
   for(const a of accepted.filter(a=>a.external_id===row.external_id||a.sku===row.sku))conflicts.push({external_id:a.external_id,reason:'Dubbele identiteit'});
   continue
  }
  seenIds.add(row.external_id);seenSku.add(row.sku);
  if(row.publication!=='published'||row.technical_review!=='approved'||row.commercial_review!=='approved'||row.release!=='released'){reject('HOLD of ontbrekende vrijgave');continue}
  if(!Number.isSafeInteger(row.price_minor)||row.price_minor<=0||row.currency!=='EUR'||!['incl','excl'].includes(row.tax_basis)||!['material','standard-installation','custom'].includes(row.scope)||!['available','backorder','unknown','unavailable','withdrawn','hold'].includes(row.availability)||!date(row.checked_at)||typeof row.source_version!=='string'||!/^[-a-zA-Z0-9._]{1,80}$/.test(row.source_version)){reject('Prijsbasis onvolledig');continue}
  const old=previous.find(p=>p.external_id===row.external_id);
  if(old&&(old.sku!==row.sku||old.configuration_id!==row.configuration_id)){conflicts.push({external_id:row.external_id,reason:'Mapping gewijzigd'});continue}
  accepted.push({...row,change:!old?'new':old.price_minor!==row.price_minor||old.tax_basis!==row.tax_basis||old.scope!==row.scope?'price-changed':'unchanged'});
 }
 const duplicateIds=new Set(conflicts.map(c=>c.external_id));
 const safe=accepted.filter(r=>!duplicateIds.has(r.external_id));
 return {accepted:safe,blocked,conflicts,missing:previous.filter(p=>!seenIds.has(p.external_id)).map(p=>p.external_id)};
}
// The public Ads feed has no SKU, installation or release evidence.
// An independently reviewed mapping is mandatory; feed IDs are not SKUs.
export function adaptPublicFeed(rows,mappings,version){
 const mapped=[],blocked=[];
 for(const row of rows){
  const id=typeof row.item_id==='string'&&/^tbt-wc-(\d{1,20})$/.exec(row.item_id);
  const matches=mappings.filter(m=>m.item_id===row.item_id&&m.review==='approved');
  if(!id||matches.length!==1){blocked.push({reason:'Exacte goedgekeurde mapping ontbreekt'});continue}
  const m=matches[0];
  const raw=row.sale_price||row.price;
  const price=typeof raw==='string'&&/^(\d{1,8})\.(\d{2}) EUR$/.exec(raw);
  if(!price||m.publication!=='published'||m.technical_review!=='approved'||m.commercial_review!=='approved'||m.release!=='released'){
   blocked.push({reason:'Prijs of vrijgave ontbreekt'});continue;
  }
  mapped.push({external_id:id[1],sku:m.sku,configuration_id:m.configuration_id,price_minor:Number(BigInt(price[1])*100n+BigInt(price[2])),currency:'EUR',tax_basis:m.tax_basis,scope:m.scope,availability:({in_stock:'available',backorder:'backorder',out_of_stock:'unavailable'})[row.availability]||'unknown',publication:m.publication,technical_review:m.technical_review,commercial_review:m.commercial_review,release:m.release,source_version:version,checked_at:m.checked_at});
 }
 return {feed:{schema:'wi-tbt-public/1',version,rows:mapped},blocked};
}
