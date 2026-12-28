import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
const root='dist-wg007';
const manifest=JSON.parse(await readFile(path.join(root,'release-checksums.json'),'utf8'));
assert.equal(manifest.schema,'wg-release/1');
const found=[];
async function walk(dir){
 for(const e of await readdir(path.join(root,dir),{withFileTypes:true})){
  const rel=path.join(dir,e.name);
  if(e.isDirectory())await walk(rel);else if(rel!=='release-checksums.json')found.push(rel);
 }
}
await walk('');
assert.deepEqual(found.sort(),Object.keys(manifest.files).sort());
for(const f of found){
 assert(!/(^|\/)(tests?|fixtures?|review|\.env|node_modules\/\.bin)(\/|$)/i.test(f),f);
 assert(!/\.(sql|sqlite|pem|key)$/i.test(f),f);
 assert.equal(createHash('sha256').update(await readFile(path.join(root,f))).digest('hex'),manifest.files[f],f);
}
console.log('PASS release inventory and SHA-256:',found.length,'files');
