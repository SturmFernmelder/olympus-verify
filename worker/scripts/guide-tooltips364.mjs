// Regenerate with node worker/scripts/guide-tooltips364.mjs --write.
// The browser sees a dictionary per volume. Every numeric binding is typed.
import assert from "node:assert/strict";
import fs from "node:fs";
import {catalogCards,walk} from "./guide-references366.mjs";
import {matcher,namespace} from "../public/static/university/guide-tips364.js";
import {numbers} from "../public/static/university/guide-context366.js";
const root=new URL("../public/static/university/",import.meta.url);
const output=new URL("tooltips/",root);
const read=file=>JSON.parse(fs.readFileSync(new URL(file+".json",root),"utf8"));
const index=read("index").guides;
const catalog=read("volumes/catalog");
const volumes=new Map(catalog.map(t=>[t.slug,read("volumes/"+t.slug.replaceAll("/","-"))]));
const writing=process.argv.includes("--write");
const data=catalogCards([...volumes.values()]);
const counts={},unique=new Map(),byScope=new Map();
if(writing)fs.mkdirSync(output,{recursive:true});
const key=name=>name.toLowerCase().replace(/[’‘]/g,"'").replace(/[‑‐]/g,"-");
const token=e=>namespace(e)+":"+(e.id||e.token);
function check(e){
  assert(e.name&&typeof e.name==="string"&&e.lines.length&&e.lines.every(l=>typeof l==="string"&&l.trim()),e.name+" #"+e.id);
  assert(Number.isSafeInteger(e.sprite)&&e.sprite>=0&&(Number.isSafeInteger(e.id)&&e.id>0||e.kind==="quest"&&e.token),e.name);
}
for(const card of data)check(card);
function scopePool(scope){
  const records=new Map(),[kind,stated]=scope.split("/");
  const cls=kind==="class"?{warrior:1,paladin:2,hunter:4,rogue:8,priest:16,shaman:64,mage:128,warlock:256,druid:1024}[stated]:0;
  for(const e of data){
    if(e.scope&&e.scope!==scope)continue;
    if(cls&&e.race&&e.eligible?.length&&!e.eligible.some(n=>n.toLowerCase()===stated))continue;
    if(e.classes&&cls&&!(e.classes&cls)&&e.kind==="quest"){
      records.set(token(e),{...e,numberOnly:true});
      continue;
    }
    const id=token(e);
    const old=records.get(id);
    if(!old||e.kind==="talent"||old.numberOnly&&!e.numberOnly)records.set(id,e);
  }
  return records;
}
function strings(a,emit){
  if(typeof a==="string")emit(a,{prose:true});
  else if(a&&typeof a==="object")for(const v of Object.values(a))strings(v,emit);
}
let total=0,hits=0,variants=0,numbered=0;
const absent=new Set(),missingArt=new Set();
for(const {slug} of catalog){
  const file=slug.replaceAll("/","-");
  const volume=volumes.get(slug);
  const [kind,id,spec]=slug.split("/");
  const scope=kind+"/"+id;
  const group=["class","race","raid"].includes(kind)?scope:"world";
  if(!byScope.has(group))byScope.set(group,scopePool(scope));
  const records=byScope.get(group);
  const required=new Set(),used=new Set(),matched=new Set(),rejected=new Set();
  walk(volume,(text,ctx)=>{
    for(const ref of numbers(text,ctx)){required.add(token(ref));numbered++;}
  });
  const list=[];
  for(const [id,e] of records){
    if(required.has(id))list.push({...e,identified:true});
    else if(!e.numberOnly)list.push(e);
  }
  for(const id of required)if(!records.has(id))absent.add(id);
  const scan=matcher(list,true);
  const visit=(value,ctx)=>scan(value,(e,from,to)=>{
    const k=key(value.slice(from,to));
    if(!e){rejected.add(k);return;}
    matched.add(k);
    if(e.variants)variants++;
    for(const card of e.variants||[e]){
      used.add(card);
      unique.set(token(card),card);
      if(card.unavailable)missingArt.add(token(card));
    }
    hits++;
  },ctx);
  walk(volume,visit);
  const entry=index.find(e=>e.kind===kind&&e.id===id);
  if(entry?.file){
    const c=read(entry.file.slice(0,-5));
    const course=spec?c.specs.find(s=>s.id===spec):c;
    strings(course.overview,visit);
    strings(course.tracks,visit);
    for(const f of c.factFiles)strings(read("facts/"+f),visit);
  }
  // Preserve alternatives and rejected longer phrases. Reducing the dictionary
  // must never make a homonym unique or expose a nested, unrelated substring.
  const cards=list.filter(e=>used.has(e)||e.identified||
    [e.name,...(e.aliases||[])].some(n=>matched.has(key(n))));
  for(const name of rejected)if(!matched.has(name))cards.push({name,block:true});
  for(const e of cards)if(!e.block)assert(!e.unavailable,slug+" missing texture for "+token(e));
  if(slug==="class/paladin/holy"){
    for(const name of ["Flash of Light","Spiritual Focus","Hide of the Wild","In Dreams"])assert(matched.has(key(name)),name);
    console.log("Holy Paladin",matched.size,"terms");
  }
  assert(cards.length,slug);
  counts[kind]=(counts[kind]||0)+cards.length;
  const target=new URL(file+".json",output);
  const json=JSON.stringify(cards)+"\n";
  total+=Buffer.byteLength(json);
  if(fs.existsSync(target)&&fs.readFileSync(target,"utf8")===json)continue;
  assert(writing,"Regenerate "+file);
  fs.writeFileSync(target,json);
}
console.log({files:catalog.length,total,hits,numbered,variants,counts,missingArt:[...missingArt],distinct:Object.fromEntries(["spell","talent","item","quest","recipe"].map(kind=>[kind,[...unique.values()].filter(x=>x.kind===kind).length]))});
assert.deepEqual([...absent],[]);
