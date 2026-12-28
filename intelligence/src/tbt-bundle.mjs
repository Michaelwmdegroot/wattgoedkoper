import {createHash} from 'node:crypto';
import {planImport} from './tbt-import.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex').slice(0,20);
/** Convert a complete sanitized export plus explicit editorial mappings into draft records.
 * Existing configuration, provider and scope IDs must already exist in the editorial store.
 * A failed or partial fetch never implies delisting.
 */
export function tbtDraftBundle(feed,mappings,{previous=[],complete=false,sourceUrl,checkedAt}={}){
 if(!/^https:\/\/[a-z0-9.-]+\/[a-z0-9/_.-]+$/i.test(sourceUrl||'')||!/^\d{4}-\d{2}-\d{2}$/.test(checkedAt||''))throw Error('Bron en controledatum vereist');
 if(!Array.isArray(mappings))throw Error('Mappingregister vereist');
 const plan=planImport(feed,previous),records=[],blocked=[...plan.blocked,...plan.conflicts];
 const add=(type,record)=>records.push({type,record});
 const sid='tbt-source-'+hash(sourceUrl+'|'+feed.version);
 add('source',{id:sid,source_type:'public-feed',locator:sourceUrl,document_version:feed.version,rights_status:'unknown',document_status:'unknown'});
 for(const row of plan.accepted){
  const matches=mappings.filter(m=>m.external_id===row.external_id&&m.sku===row.sku&&m.configuration_id===row.configuration_id);
  if(matches.length!==1){blocked.push({external_id:row.external_id,reason:'Mapping ontbreekt of conflicteert'});continue}
  const m=matches[0];
  if(!['listing_id','provider_id','scope_id','price_id','evidence_id'].every(k=>typeof m[k]==='string'&&/^[a-zA-Z0-9._-]{1,96}$/.test(m[k]))){blocked.push({external_id:row.external_id,reason:'Referenties ontbreken'});continue}
  if(row.availability!=='available'){blocked.push({external_id:row.external_id,reason:'Niet beschikbaar of onbekend; beoordeel intrekking'});continue}
  add('evidence',{id:m.evidence_id,source_id:sid,location_ref:'external-id '+row.external_id,checked_at:checkedAt});
  if(!m.existing_listing)add('listing',{id:m.listing_id,configuration_id:row.configuration_id,provider_id:m.provider_id,external_id:row.external_id,sku:row.sku});
  const payload={checked_at:checkedAt,kind:m.kind||'regular',availability:row.availability,region:m.region||'NL',original_display:(row.price_minor/100).toFixed(2)+' EUR',installations:m.installations||'unknown',one_off:[],recurring:[],conditions:[],components:[],valid_until:m.valid_until||null};
  add('price',{id:m.price_id,listing_id:m.listing_id,scope_id:m.scope_id,evidence_id:m.evidence_id,amount_minor:row.price_minor,currency:'EUR',tax_basis:row.tax_basis,observed_at:checkedAt,payload_json:JSON.stringify(payload),supersedes_id:m.supersedes_id||null});
 }
 const reliableComplete=complete===true&&plan.blocked.length===0&&plan.conflicts.length===0;
 return {bundle:{schema:'wi-editorial-import/1',version:feed.version,records},blocked,withdrawalCandidates:reliableComplete?plan.missing:[],complete:reliableComplete};
}
