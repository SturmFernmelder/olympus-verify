// Validate cross-links, accessible data and additive publication. The optional local
// directory compares rendered words to source records without bundling the archive.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {guideClasses358} from "../public/static/guide-classes358.js";
import {guideInstances358} from "../public/static/guide-instances358.js";
import {fieldPractice358} from "../public/static/field-practice358.js";
import {fieldCatalog358} from "../public/static/field-guides358.js";
import {recordFields} from "../public/static/guide-library359.js";
const words = s=>s.trim().split(/\s+/u).length;
const data = file => JSON.parse(fs.readFileSync(new URL("../public/static/university/library/"+file+".json",import.meta.url),"utf8"));
const manifest = data("manifest");
const originals = [...guideClasses358,...guideInstances358,...fieldPractice358];
let added = 0, minimum = Infinity, sections = 0, games = 0, facts = 0, compared = 0, longest = 0;
for (const g of originals) {
  const full = fieldCatalog358.find(x=>x.title===g.title);
  assert.deepEqual(full.sections.slice(0,g.sections.length),g.sections);
  const extra = full.sections.slice(g.sections.length);
  assert.ok(extra.length && extra.every(s=>s.title && s.steps.length), g.title);
  added += words(extra.flatMap(s=>s.steps).join(" "));
  minimum = Math.min(minimum,words(full.sections.flatMap(s=>s.steps).join(" ")));
}
const directory = new Map(), partitions = new Map();
const hosts = new Set(manifest.sources.map(s=>new URL(s.root).host));
function text(tag,attrs,...children) {
  if (tag==="a") {
    assert.ok(hosts.has(new URL(attrs.href).host));
    assert.equal(attrs.rel,"noopener noreferrer");
  }
  return [attrs?.text,...children.flat(Infinity)].filter(Boolean).join(" ");
}
for (const {name,count} of manifest.files) {
  const rows = data(name);
  assert.equal(rows.length,count);
  assert.equal(new Set(rows.map(g=>g.id)).size,count);
  for (const g of rows) {
    assert.match(g.id,/^[a-f0-9]{12}$/);
    const rendered = recordFields(g,text);
    assert.ok(rendered.includes(g.url) && !rendered.includes("Source address unavailable"),g.id);
    if (!name.startsWith("warcraft-")) directory.set(g.url, rendered);
    sections += g.sections?.length || 0;
    if (!g.game_count && !g.fact_count) continue;
    const key = g.id[0];
    if (!partitions.has(key)) partitions.set(key,data("details-"+key));
    const detail = partitions.get(key)[g.id];
    assert.equal(detail.games?.length || 0,g.game_count || 0);
    assert.equal(detail.facts?.length || 0,g.fact_count || 0);
    games += g.game_count || 0;
    facts += g.fact_count || 0;
  }
}
assert.equal(directory.size,manifest.pages);
assert.deepEqual([sections,games,facts],[manifest.sections,manifest.games,manifest.facts]);
if (process.argv[2]) {
  for (const title of ["Guides","Journal","References","Variants","Languages","Original-checks"]) {
    const blocks = fs.readFileSync(path.join(process.argv[2],title+".md"),"utf8").replace(/\r/g,"").split("\n\n---\n\n");
    for (const block of blocks) {
      const url = block.slice(1,block.indexOf(">"));
      const rendered = directory.get(url);
      assert.ok(rendered && words(rendered)>=words(block),url);
      if (title==="Guides") longest=Math.max(longest,words(block));
      compared++;
    }
  }
  assert.ok(minimum>=longest);
}
console.log(JSON.stringify({walkthroughs:originals.length,added,minimum,pages:directory.size,sections,games,facts,compared,longest}));
