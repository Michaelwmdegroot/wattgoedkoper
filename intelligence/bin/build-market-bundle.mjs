import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const base=new URL('../',import.meta.url);
const read=async n=>JSON.parse(await readFile(new URL(n,base),'utf8'));
const research=await read('market-review.json'),feed=await read('research-tbt-feed.json');
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,20);
const records=[], add=(type,record)=>records.push({type,record});
add('category',{id:'battery-market',label:'Thuisbatterij'});
const brands=new Set(),sources=new Set();
for(const r of research.records){
 if(r.kind==='source-candidate')continue;
 const bid='brand-'+hash(r.brand),fid='family-'+hash(r.brand+'|'+r.generation),mid='model-'+hash(r.brand+'|'+r.model),sid='source-'+hash(r.source),eid='evidence-'+hash(r.source+'|'+r.location);
 if(!brands.has(bid)){add('brand',{id:bid,name:r.brand});brands.add(bid)}
 if(!brands.has(fid)){add('family',{id:fid,brand_id:bid,category_id:'battery-market',name:r.generation});brands.add(fid)}
 if(!sources.has(sid)){add('source',{id:sid,source_type:'manufacturer',locator:r.source,document_version:r.source_version,rights_status:'unknown',document_status:'unknown'});sources.add(sid)}
 if(!sources.has(eid)){add('evidence',{id:eid,source_id:sid,location_ref:r.location,checked_at:r.checked_at.slice(0,10)});sources.add(eid)}
 add('model',{id:mid,family_id:fid,model_number:r.model,generation:r.generation,region:r.region});
 const cid='config-'+hash(r.brand+'|'+r.model);
 if(r.kind==='system')add('configuration',{id:cid,model_id:mid,region:r.region});
 for(const [field,value] of Object.entries(r.values)){
  add('fact',{id:'fact-'+hash(mid+'|'+field),subject_type:r.kind==='system'?'configuration':'model',subject_id:r.kind==='system'?cid:mid,field_name:field,value_json:JSON.stringify(value),quality:'verified',evidence_id:eid,derivation_json:null,supersedes_id:null});
 }
}
const sid='source-tbt-public-'+feed.checksum.slice(0,12);
add('source',{id:sid,source_type:'public-feed',locator:feed.source,document_version:feed.checksum.slice(0,16),rights_status:'unknown',document_status:'unknown'});
const cents=s=>{const m=/^(\d{1,8})\.(\d{2}) EUR$/.exec(s||'');return m?Number(BigInt(m[1])*100n+BigInt(m[2])):null};
for(const row of feed.rows){
 if(!/^tbt-wc-\d{1,20}$/.test(row.item_id)||!row.title||/[@<>]/.test(row.title))continue;
 add('observation',{id:'obs-'+hash(feed.checksum+'|'+row.item_id),source_id:sid,external_id:row.item_id,title:row.title.slice(0,240),amount_minor:cents(row.price),sale_minor:cents(row.sale_price),currency:'EUR',tax_basis:'unknown',scope_type:'unknown',availability:({in_stock:'available',out_of_stock:'unavailable',backorder:'backorder'})[row.availability]||'unknown',observed_at:feed.observed_at.slice(0,10),payload_json:JSON.stringify({brand:row.brand,source_version:feed.checksum.slice(0,16),release_status:'unconfirmed',scope_note:'SKU, btw en installatie niet bewezen'})});
}
const external=await read('research-external-prices.json');
const extSource='source-sessy-public-20261228';
add('source',{id:extSource,source_type:'public-page',locator:external.source,document_version:'webpage-20261228',rights_status:'unknown',document_status:'unknown'});
for(const r of external.observations)add('observation',{id:'obs-'+hash(extSource+'|'+r.model),source_id:extSource,external_id:r.model,title:r.model,amount_minor:r.amount_minor,sale_minor:null,currency:r.currency,tax_basis:r.tax_basis,scope_type:r.scope,availability:r.availability,observed_at:external.checked_at,payload_json:JSON.stringify({brand:'Sessy',source_version:'webpage-20261228',release_status:'unconfirmed',scope_note:'Installatieoptie afzonderlijk te kiezen'})});
const bundle={schema:'wi-editorial-import/1',version:'market-review-20261228-v1',records};
await writeFile(new URL('market-import-bundle.json',base),JSON.stringify(bundle,null,2)+'\n');
console.log(records.length,'conceptrecords');
