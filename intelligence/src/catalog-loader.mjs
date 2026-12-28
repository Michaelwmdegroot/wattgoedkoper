export async function loadCatalog(){
 const response=await fetch('/intelligence/catalog/current.json',{cache:'no-store'});
 if(!response.ok)throw Error('Catalogus niet beschikbaar');
 const expected=response.headers.get('X-Catalog-SHA256');
 const bytes=await response.arrayBuffer();
 const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');
 if(!expected||digest!==expected)throw Error('Catalogusintegriteit ongeldig');
 const catalog=JSON.parse(new TextDecoder().decode(bytes));
 if(catalog.schema_version!=='wi-catalog/1'||!catalog.release_id.startsWith('synthetic-')&&!catalog.release_id.startsWith('local-'))throw Error('Onbekende reviewrelease');
 return catalog;
}
