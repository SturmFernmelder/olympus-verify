// Offline coverage and document quality checks. No publisher bodies or member data.
import {bookFor} from "../public/static/university/handbook360.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const read=f=>JSON.parse(fs.readFileSync(new URL("../public/static/university/"+f+".json",import.meta.url)));
const library=read("library/guides");
const details=Object.assign({},...Array.from("0123456789abcdef",n=>read("library/details-"+n)));
const atlas=read("handbook-world360");
const byID=new Map(), map=new Map(), sources=new Set(), links=new Set();
const words=lines=>(lines.join(" ").match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu)||[]).length;
const clean=v=>typeof v==="string" && v.trim().length && !/\b(undefined|NaN)\b|\[object Object\]|[\u0000-\u0008\uFFFD]/.test(v);
for(const g of library) {
  const key=g.url;
  assert(!byID.has(g.id),key);
  const book=bookFor(g,details[g.id],atlas);
  assert(book&&clean(book.title)&&book.sections.length,key);
  if(book.partial)assert(clean(book.gap),key);
  for(const s of book.sections) {
    assert(clean(s.title)&&s.steps.length&&s.steps.every(clean),key+" "+s.title);
    if(s.rows) {
      assert(s.columns.length>1&&s.columns.every(clean),key);
      for(const row of s.rows)assert(row.length===s.columns.length&&row.every(v=>v!=null&&clean(String(v))),key+" "+s.title+" "+row.join("|").slice(0,115));
    }
  }
  assert(book.basis.every(clean),key);
  for(const url of book.basis.filter(u=>u.startsWith("https://")))links.add(new URL(url).host);
  const prose=book.sections.flatMap(x=>x.steps);
  const data=book.sections.flatMap(x=>x.rows||[]).flat();
  const hash=createHash("sha256").update(JSON.stringify([prose,data])).digest("hex");
  sources.add(g.source);
  const entry={id:g.id,title:book.title,url:g.url,kind:book.kind,steps:words(prose),table:words(data),unique:hash,gap:book.gap||"",sections:book.sections.length};
  byID.set(g.id,entry);
  map.set(hash,entry);
}
const all=[...byID.values()];
const counts=Object.fromEntries(Object.entries(Object.groupBy(all,x=>x.kind)).map(([k,a])=>[k,a.length]));
assert.equal(all.length,read("library/manifest").counts?.guides??library.length);
assert(all.length>=3920);
const retitled=library.find(g=>g.title?.startsWith("Duskwood Survival Guide"));
if(retitled)assert.match(bookFor(retitled,details[retitled.id],atlas).title,/^Duskwood/);
const cases=[
 ["sleeping-bag",/211527/],["18-slot-bag-and-running-speed-trinket",/260307/],["an-enticing-offer",/Duskweed/],
 ["how-does-hit-chance",/Surefooted/],["pvp-tier-list-dps",/Affliction/],["raid-sets-sources",/token/i],
 ["all-library-books",/Wendell/],["class-and-race-combinations",/Shaman/],["legacy-system",/Novice Warlock/]
];
for(const [slug,test] of cases) {
  const g=library.find(x=>x.url.includes(slug));
  assert(g,slug);
  assert(test.test(JSON.stringify(bookFor(g,details[g.id],atlas).sections)),slug);
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(all));
console.log(JSON.stringify({entries:all.length,publishers:sources.size,distinctBodies:map.size,limited:all.filter(r=>r.gap).length,sections:all.reduce((a,b)=>a+b.sections,0),counts,credits:[...links]}));
