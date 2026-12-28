import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {planImport} from '../src/tbt-import.mjs';
import {identify} from '../src/identify.mjs';
const feed=JSON.parse(await readFile(new URL('../fixtures/tbt-public.json',import.meta.url)));
test('public import excludes held and private rows and detects changes',()=>{
 const first=planImport(feed);
 assert.equal(first.accepted.length,1);assert.equal(first.blocked.length,1);
 assert.equal(planImport(feed,first.accepted).accepted[0].change,'unchanged');
 const changed=structuredClone(feed);changed.rows[0].price_minor++;
 assert.equal(planImport(changed,first.accepted).accepted[0].change,'price-changed');
 changed.rows[0].cost=123;assert.equal(planImport(changed).accepted.length,0);
 assert.deepEqual(planImport({...feed,rows:[]},first.accepted).missing,['101']);
});
test('duplicate identities fail closed',()=>{
 const duplicate=structuredClone(feed);duplicate.rows.push({...duplicate.rows[0]});
 assert.equal(planImport(duplicate).accepted.length,0);
});
test('aliases and OCR remain candidates and preserve ambiguity',()=>{
 const entries=[{id:'a',model_number:'Demo Q9',sku:'DEMO-09',aliases:['Demo nine'],review:'approved'},{id:'b',model_number:'Demo Q9',review:'approved'}];
 assert.equal(identify('Demo Q9',entries).length,2);
 assert.equal(identify('DEMO-O9',entries)[0].match,'ocr-candidate');
 assert.deepEqual(identify('unregistered',entries),[]);
 assert.deepEqual(identify('Demo Q9',[{...entries[0],review:'hold'}]),[]);
});
import {priceState,grossMinor,comparable} from '../src/price-policy.mjs';
import {filterCatalog} from '../src/catalog.mjs';
test('price basis, validity and freshness are explicit',()=>{
 const p={amount_minor:800000,currency:'EUR',tax_basis:'incl',review:'approved',release:'released',source_rights:'approved',category:'tbt',checked_at:'2026-12-20',observed_at:'2026-12-19',scope:'standard',region:'NL'};
 assert.equal(priceState(p,'2026-12-28'),'stale');
 assert.equal(priceState({...p,checked_at:'2026-12-25'},'2026-12-28'),'current');
 assert.equal(priceState({...p,tax_basis:'unknown'},'2026-12-28'),'unconfirmed');
 assert.equal(priceState({...p,kind:'sale',checked_at:'2026-12-24'},'2026-12-28'),'stale');
 assert.equal(grossMinor(10000,'incl',2100),10000);
 assert.equal(grossMinor(10000,'excl',2100),12100);
 assert.equal(grossMinor(101,'excl',900),110);
 assert.throws(()=>grossMinor(10000,'excl',null));
 assert.equal(comparable(p,{...p,scope:'hardware'}),false);
});
test('unknown facts never satisfy filters',()=>{
 const c={identity:{id:'x',brand:'Demo',model_number:'Q'},facts:{usable_kwh:{quality:'unknown',value:null}}};
 assert.equal(filterCatalog([c],{usable:1}).length,0);
 assert.equal(filterCatalog([c],{brand:'Demo'}).length,1);
});
import {validateSource,publicIPv4,collect,csvCell} from '../src/collector.mjs';
test('collector rejects SSRF, unreviewed rights and redirects by default',async()=>{
 const p={host:'example.org',paths:['/feed'],rights:'approved',automation:'approved',robots:'allowed'};
 assert.ok(validateSource('https://example.org/feed',p));
 for(const u of ['http://example.org/feed','https://127.0.0.1/feed','https://example.org@127.0.0.1/feed','https://example.org/other','https://example.org/feed?x=1'])assert.throws(()=>validateSource(u,p));
 assert.throws(()=>validateSource('https://example.org/feed',{...p,rights:'unknown'}));
 for(const ip of ['127.0.0.1','10.1.1.1','169.254.169.254','192.168.1.1','::1'])assert.equal(publicIPv4(ip),false);
 await assert.rejects(collect('https://example.org/feed',p,{resolve:async()=>[{address:'127.0.0.1'}],fetchPinned:()=>{throw Error('unexpected')}}));
 assert.equal(await collect('https://example.org/feed',p,{resolve:async()=>[{address:'8.8.8.8'}],fetchPinned:async()=> 'fixture'}),'fixture');
 assert.equal(csvCell('=1+1'),'"\'=1+1"');
});
test('duplicate SKU across external IDs blocks both records',()=>{
 const f=structuredClone(feed);f.rows.push({...f.rows[0],external_id:'999'});
 assert.equal(planImport(f).accepted.length,0);
});
import {identifyPages} from '../src/identify.mjs';
test('explicit wrong brand is a conflict, never a confirmed match',()=>{
 const items=[{identity:{id:'a',brand:'Demo 1',model_number:'Demo Q1'},aliases:['Demo Q1']}];
 assert.equal(identifyPages([{text:'Merk: Other\nModel: Demo Q1'}],items)[0].match,'brand-conflict');
});
import {adaptPublicFeed} from '../src/tbt-import.mjs';
test('TBT feed needs exact independent release mapping and preserves gross cents',()=>{
 const row={item_id:'tbt-wc-123',price:'6495.00 EUR',sale_price:'',availability:'in_stock'};
 assert.equal(adaptPublicFeed([row],[],'v1').blocked.length,1);
 const mapping={item_id:row.item_id,review:'approved',sku:'DEMO-Q9-1',configuration_id:'demo-q9-one',publication:'published',technical_review:'approved',commercial_review:'approved',release:'released',tax_basis:'incl',scope:'standard-installation',checked_at:'2026-12-28'};
 const r=adaptPublicFeed([row],[mapping],'v1');
 assert.equal(r.feed.rows[0].price_minor,649500);
 assert.equal(planImport(r.feed).accepted[0].tax_basis,'incl');
 assert.equal(adaptPublicFeed([row],[{...mapping,release:'hold'}],'v1').blocked.length,1);
});
