// CI entry point. Preserve the integrity checks on every original walkthrough
// and evidence URL, then exercise their new home in the member-only reader.
import assert from 'node:assert/strict';
import {fieldCatalog358} from '../public/static/field-guides358.js';
import {fieldSources358} from '../public/static/field-sources358.js';

assert.equal(new Set(fieldCatalog358.map(g=>g.slug)).size, fieldCatalog358.length, 'Unique guide addresses');
for(const g of fieldCatalog358){
  assert.match(g.slug,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.notEqual(g.slug,'sources');
  assert.ok(g.summary && g.tags.length && g.sections.length && g.sources.length,g.title);
  for(const s of g.sections)assert.ok(s.title && s.steps.length && s.steps.every(x=>x.trim()),g.title);
}
for(const source of [...fieldSources358,...fieldCatalog358.flatMap(g=>g.sources)]){
  assert.ok(source.name && new URL(source.url).protocol==='https:',source.name);
}

await import('./guide_tooltips364.mjs');
await import('./guide_records366.mjs');
await import('./guide_names367.mjs');
await import('../scripts/guide-gear367.test.mjs');
await import('./guide_quests368.mjs');
await import('./guide_client368.mjs');
await import('./guide_volumes363_browser.mjs');
