// Offline coverage and document quality checks. No publisher bodies or member data.
import {bookFor} from "../public/static/university/handbook360.js";
import {relatedChapters} from "../public/static/university/handbook-related362.js";
import {panelEvidence} from "../public/static/university/handbook-builds361.js";
import {observed,checkedQuery} from "../public/static/university/handbook-builds361-data.js";
import {trees} from "../public/static/university/handbook-classes360-data.js";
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
// Simulate the reader spending ranks in displayed order. A legal final
// split is insufficient if a prerequisite is only learned in a later row.
let routes=0,alternatives=0;
const titles=new Map();
function validateOrder(rows,cls,points,reset){
  let level=10;
  const skills=new Map(),spent=new Map();
  for(const [range,tree,label,add,after] of rows){
    const name=reset?label:label.replace(/ \d+\/\d+$/,"");
    const list=trees[cls][tree];
    const [,tier,,cap,requires]=list.find(x=>x[0]===name);
    const id=tree+"/"+name;
    const n=reset?add:Number(label.match(/ (\d+)\/\d+$/)[1]);
    const total=(skills.get(id)||0)+n;
    assert(Number.isInteger(n)&&n>0&&total<=cap,id);
    assert.equal(range,n===1?String(level):level+"–"+(level+n-1));
    assert((spent.get(tree)||0)>=5*(tier-1),id);
    if(requires)assert.equal(skills.get(tree+"/"+requires),list.find(x=>x[0]===requires)[3],id);
    if(reset)assert.equal(after,total+"/"+cap,id);
    skills.set(id,total);
    spent.set(tree,(spent.get(tree)||0)+n);
    level+=n;
  }
  assert.equal(level-10,points);
  assert(points>0&&points<=51);
}
for(const g of library) {
  const key=g.url;
  assert(!byID.has(g.id),key);
  const book=bookFor(g,details[g.id],atlas);
  assert(book&&clean(book.title)&&book.sections.length,key);
  titles.set(g.id,[book.title,book.sections.map(s=>s.title)]);
  if(book.partial)assert(clean(book.gap),key);
  for(const s of book.sections) {
    assert(clean(s.title)&&s.steps.length&&s.steps.every(clean),key+" "+s.title);
    if(s.rows) {
      assert(s.columns.length>1&&s.columns.every(clean),key);
      for(const row of s.rows)assert(row.length===s.columns.length&&row.every(v=>v!=null&&clean(String(v))),key+" "+s.title+" "+row.join("|").slice(0,115));
    }
  }
  if(observed[g.id]){
    const [cls,branches]=observed[g.id];
    const points=branches.flatMap(x=>x[1]).reduce((n,x)=>n+x[1],0);
    assert.equal(g.character_class.toLowerCase(),cls);
    const path=book.sections.find(s=>s.columns?.includes("Before spending"));
    assert(path,key);
    validateOrder(path.rows,cls,points,false);
    routes++;
    if(g.url.includes("activeVariantId")){
      const mode=panelEvidence(g);
      if(mode==="uncertain")assert(book.gap,key);
      if(mode==="matched"){
        assert(path.steps.some(s=>s.includes("selected talent tab")),key);
        assert.equal(panelEvidence({...g,url:g.url+"0"}),"uncertain",key);
      }
      if(mode==="warriorRoute")assert(path.steps.some(s=>s.includes("51–60")&&s.includes("1–30")),key);
      if(mode==="hordeRoute")assert(path.steps.some(s=>s.includes("Horde")&&s.includes("1–40")),key);
    }
    const delta=book.sections.find(s=>s.columns?.includes("Change in ranks"));
    if(delta){
      assert.equal(delta.rows.reduce((a,r)=>a+Number(r[3]),0),0,key);
      const alt=book.sections.find(s=>s.columns?.includes("Rank afterward"));
      assert(alt,key);
      validateOrder(alt.rows,cls,points,true);
      alternatives++;
    }
  }
  if(g.id==="875ca583ac00"||g.id==="a5ab00850b2b"){
    const smith=g.id==="a5ab00850b2b";
    const found=book.sections.flatMap(s=>s.rows||[]).find(r=>r[0].includes(smith?"#2752":"#8168"));
    assert(found,key);
    if(smith){
      assert.match(found[2],/Bronze Warhammer × 4/);
      assert.equal(found[2].split("Bronze Warhammer").length,2);
      assert.match(found[3],/#7978/);
    }else{
      assert.match(found[0],/Maximum level 29/);
      assert.match(found[2],/blacksmith and farm/);
      assert.doesNotMatch(found[2],/kill|credit marker/i);
    }
  }
  if(g.id==="e96b8d4ca7bb"||g.id==="03ea09c7b044"){
    const many=g.id==="e96b8d4ca7bb";
    const spell=book.sections.flatMap(s=>s.rows||[]).find(r=>String(r[0]).includes(many?"#1250316":"#1302496"));
    assert.deepEqual(spell.slice(1),many?["6 of 6","20.7 s","20.1–21.0 s"]:["1 of 3","314.5 s","314.5 s · one observation"]);
  }
  if(g.id==="f75da3ae91d2"){
    const writ=book.sections.flatMap(s=>s.rows||[]).find(r=>r.join(" ").includes("94344"));
    assert(writ.some(x=>String(x).includes("#22813")&&String(x).includes("#22815")));
  }
  if(g.id==="a6d60a69121c")assert(!observed[g.id]&&book.gap.includes("48"),key);
  if(g.id==="5073d6b4c9b3")assert.equal(panelEvidence(g),"matched");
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
assert.equal(routes,Object.keys(observed).length);
for(const id of Object.keys(checkedQuery))assert(observed[id]&&titles.has(id),id);
for(const g of library)for(const {id,chapter,guide} of relatedChapters(g.id)){
  const [name,list]=titles.get(id);
  assert.equal(list.filter(s=>s===chapter).length,1,g.id+" "+chapter);
  if(id!==g.id)assert.equal(guide,name,g.id);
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
console.log(JSON.stringify({entries:all.length,routes,alternatives,publishers:sources.size,distinctBodies:map.size,limited:all.filter(r=>r.gap).length,sections:all.reduce((a,b)=>a+b.sections,0),counts,credits:[...links]}));
