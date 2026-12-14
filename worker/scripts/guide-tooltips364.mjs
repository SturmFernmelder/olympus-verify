// Run from the project root with node worker/scripts/guide-tooltips364.mjs [--write].
// Emit only the reference cards used by each volume. The member browser never
// needs the source atlases, a remote tooltip script, or a per-hover request.
import assert from "node:assert/strict";
import fs from "node:fs";
import {items} from "./guide-items364.mjs";
import {spells} from "./guide-spells364.mjs";
import {matcher} from "../public/static/university/guide-tips364.js";

const root=new URL("../public/static/university/",import.meta.url);
const output=new URL("tooltips/",root);
const read=file=>JSON.parse(fs.readFileSync(new URL(file+".json",root),"utf8"));
const index=read("index").guides;
const catalog=read("volumes/catalog");
const writing=process.argv.includes("--write");
const data=[...items(),...spells()];
const counts={},unique=new Set(),byScope=new Map();
if(writing)fs.mkdirSync(output,{recursive:true});
function key(name){return name.toLowerCase().replace(/[’‘]/g,"'").replace(/[‑‐]/g,"-");}
function check(e){
  assert(e.name&&typeof e.name==="string"&&e.lines.length&&e.lines.every(l=>typeof l==="string"&&l.trim()),e.name);
  if(e.icon)assert(/^\/static\/wow\/[\w/-]+\.(?:png|jpg|webp)$/.test(e.icon)&&fs.existsSync(new URL("../public"+e.icon,import.meta.url)),e.icon);
}
for(const card of data)check(card);
function observations(volume) {
  const entries=new Map();
  for(const s of volume.sections){
    if(s.columns?.join("|")!=="Spell and ID|Pulls with a cast|Median|Earliest to latest")continue;
    for(const [text,pulls,median,range] of s.rows){
      const match=text.match(/^(.+) #(\d+)$/);
      if(!match)continue;
      const [,name,number]=match,id=Number(number);
      if(!entries.has(id))entries.set(id,{kind:"spell",name,id,subtitle:"First successful cast · observed pulls",lines:[]});
      entries.get(id).lines.push(s.title.split(" · ")[0]+" · "+pulls+" pulls · median "+median+" · range "+range);
    }
  }
  return [...entries.values()];
}
function scopePool(scope,extra){
  const list=data.filter(e=>!e.scope||e.scope===scope).concat(extra);
  const names=new Map();
  for(const e of list){
    const k=key(e.name);
    if(!names.has(k))names.set(k,[]);
    names.get(k).push(e);
  }
  return {names,scan:matcher(list,true)};
}
function strings(a,emit){
  if(typeof a==="string")emit(a);
  else if(a&&typeof a==="object")for(const v of Object.values(a))strings(v,emit);
}
let total=0,hits=0;
for(const topic of catalog){
  const file=topic.slug.replaceAll("/","-");
  const volume=read("volumes/"+file);
  const [kind,id,spec]=topic.slug.split("/");
  const scope=kind+"/"+id;
  const group=kind==="class"||kind==="raid"?scope:"world";
  if(!byScope.has(group))byScope.set(group,scopePool(scope,observations(volume)));
  const {names,scan}=byScope.get(group);
  const matched=new Set(),identified=new Set(),rejected=new Set();
  // Retain ambiguous alternatives for the matcher so that an explicit ID
  // elsewhere in the article never makes a bare quest title look unique.
  const visit=value=>scan(value,(e,from,to,withId)=>{
    if(!e){rejected.add(key(value.slice(from,to)));return;}
    if(e.kind==="quest"&&withId)identified.add(e.id);
    matched.add(key(e.name));
    unique.add(e);
    hits++;
  });
  strings(volume.sections,visit);
  const entry=index.find(e=>e.kind===kind&&e.id===id);
  if(entry?.file){
    const c=read(entry.file.slice(0,-5));
    const course=spec?c.specs.find(s=>s.id===spec):c;
    strings(course.overview,visit);
    strings(course.tracks,visit);
    for(const f of c.factFiles)strings(read("facts/"+f),visit);
  }
  // A rejected longer phrase must still suppress shorter matches in the
  // reduced browser dictionary. A sentinel carries no speculative game data.
  const cards=[...matched].flatMap(n=>names.get(n)).map(e=>
    e.kind==="quest"&&identified.has(e.id)?{...e,identified:true}:e);
  for(const name of rejected)if(!matched.has(name))cards.push({name,block:true});
  for(const e of cards)if(!e.block)check(e);
  if(topic.slug==="class/paladin/holy"){
    for(const name of ["Flash of Light","Spiritual Focus","Hide of the Wild","In Dreams"])assert(matched.has(key(name)),name);
    console.log("Holy Paladin",matched.size,"terms");
  }
  assert(cards.length,topic.slug);
  counts[kind]=(counts[kind]||0)+cards.length;
  const target=new URL(file+".json",output);
  const json=JSON.stringify(cards)+"\n";
  total+=Buffer.byteLength(json);
  if(writing)fs.writeFileSync(target,json);
  else assert(fs.readFileSync(target,"utf8")===json,"Regenerate "+file);
}
console.log({files:catalog.length,total,hits,counts,distinct:Object.fromEntries(["spell","talent","item","quest","recipe"].map(kind=>[kind,[...unique].filter(x=>x.kind===kind).length]))});
