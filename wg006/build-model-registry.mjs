import {readFileSync,writeFileSync} from 'node:fs';
const source=JSON.parse(readFileSync(new URL('../intelligence/market-review.json',import.meta.url)));
const models=new Set(['HYXI AURA Q9','HYXI Q9','AlphaESS SMILE','Sigenergy SigenStor','Demo HomeCell 9']);
const safe=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9 .+/()-]{0,79}$/.test(s);
for(const r of source.records){
 if(r.kind==='source-candidate'||!safe(r.model)||!safe(r.brand))continue;
 models.add(r.model);if(safe(r.brand+' '+r.model))models.add(r.brand+' '+r.model);
}
const list=[...models].sort(),json=JSON.stringify(list,null,2);
const files=[['models.json',json+'\n'],['../engine/product-models.mjs','// Generated from the controlled market review register.\nexport const PRODUCT_MODELS=Object.freeze('+json+');\n']];
for(const [path,data] of files){
 const url=new URL(path,import.meta.url);
 if(process.argv.includes('--check')){if(readFileSync(url,'utf8')!==data)throw Error('Registry out of date: '+path)}
 else writeFileSync(url,data);
}
