// Identification never fills offer fields. A candidate always needs review.
const fold=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
const ocrFold=s=>fold(s).replace(/[o]/g,'0').replace(/[il]/g,'1');
export function identify(query,entries){
 const q=fold(query);if(q.length<3||q.length>96)return [];
 const results=[];
 for(const entry of entries){
  if(!entry||!['approved','candidate'].includes(entry.review)||!entry.id)continue;
  const terms=[entry.model_number,entry.sku,...(entry.skus||[]),...(entry.aliases||[])].filter(x=>typeof x==='string');
  if(terms.some(t=>fold(t)===q))results.push({id:entry.id,match:entry.review==='candidate'?'source-candidate':'exact',requires_confirmation:true});
  else if(q.length>=5&&terms.some(t=>ocrFold(t)===ocrFold(query)))results.push({id:entry.id,match:'ocr-candidate',requires_confirmation:true});
 }
 return results;
}
export function identifyPages(pages,items,{candidateOnly=false}={}){
 const entries=items.map(c=>({id:c.identity.id,brand:c.identity.brand,model_number:c.identity.model_number,skus:[...new Set([...(c.skus||[]),...(c.listings||[]).map(l=>l.sku),...(c.prices||[]).map(p=>p.sku)].filter(Boolean))],aliases:c.aliases,review:candidateOnly?'candidate':'approved'}));
 const found=new Map(),brands=[];
 const lines=pages.flatMap(p=>p.text.split(/\n/));
 for(const line of lines){
  const m=line.match(/^\s*(?:merk|brand|fabrikant|manufacturer)\s*[:=]\s*(.+)$/i);
  if(m)brands.push(fold(m[1]));
 }
 for(const line of lines){
  const value=line.replace(/^\s*(?:model|productmodel|merk|brand|sku|artikelnummer)\s*[:=]\s*/i,'').trim();
  for(const candidate of identify(value,entries)){
   const entry=entries.find(e=>e.id===candidate.id);
   if(brands.length&&brands.some(b=>b!==fold(entry.brand)))candidate.match='brand-conflict';
   found.set(candidate.id,candidate);
  }
 }
 return [...found.values()];
}
