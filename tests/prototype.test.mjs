import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../prototype/journey.mjs',import.meta.url),'utf8');
const html=await readFile(new URL('../prototype/index.html',import.meta.url),'utf8');
test('only the current prototype entrypoint is loaded',()=>{
 assert.match(html,/journey\.mjs/);
 assert.doesNotMatch(html,/app\.mjs/);
});
test('active prototype has no external transport',()=>{
 assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
});
test('active prototype limits offers and creates unique demo references',()=>{
 assert.match(source,/offers.length===5/);
 assert.match(source,/crypto.randomUUID/);
});
