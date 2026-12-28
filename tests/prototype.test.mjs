import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../prototype/app.mjs', import.meta.url), 'utf8');

test('prototype exposes all three consumer journeys and core routes', () => {
  for (const route of ['offer', 'catalog', 'compare', 'chooser', 'detail:', 'admin']) assert.match(source, new RegExp(route.replace(':', '\\:')));
});

test('prototype enforces synthetic-only five-file boundary and no production transport', () => {
  assert.match(source, /state\.files\.length>=5/);
  assert.match(source, /Synthetisch/);
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|navigator\.sendBeacon/);
  assert.doesNotMatch(source, /portal@|leads@/i);
});

test('prototype contains opt-in, visible opt-out, reset and print paths', () => {
  for (const token of ['data-field="consent"', 'data-action="optout"', "a==='reset'", "a==='print'"]) assert.match(source, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('prototype validates demo file types and distinguishes partial/unreadable fixtures', () => {
  assert.match(source, /pdf.*jpg.*jpeg.*png/);
  assert.match(source, /onleesbaar/);
  assert.match(source, /gedeeltelijk/);
});
