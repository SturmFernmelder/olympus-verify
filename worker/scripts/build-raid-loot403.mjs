// Build only from the Forever client-backed tooltip records already shipped
// to the site's Guides section. Never infer an item from a nearby spell ID.
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
const base=new URL('../public/static/university/tooltips/',import.meta.url);
const target=new URL('../public/static/university/raid-items403.json',import.meta.url);
const items=new Map(),ambiguous=new Set();
for(const file of readdirSync(base).filter(f=>f.endsWith('.json')).sort()){
  for(const r of JSON.parse(readFileSync(new URL(file,base),'utf8'))){
    if(r.kind!=='item'||!Number.isSafeInteger(r.id)||r.id<1||r.id>9999999||!r.name||/^#|^Item #?\d+$/i.test(r.name))continue;
    const name=r.name.trim().normalize('NFC');
    const entry=[r.id,name,r.gear?.slot??'',r.gear?.type??'',r.gear?.level??0,r.gear?.min??0,r.quality??-1];
    const prev=items.get(r.id);
    if(prev&&prev[1]!==name)ambiguous.add(r.id);
    if(!prev||prev.filter(Boolean).length<entry.filter(Boolean).length)items.set(r.id,entry);
  }
}
for(const id of ambiguous)items.delete(id);
const data=JSON.stringify([...items.values()].sort((a,b)=>a[0]-b[0]))+'\n';
if(process.argv.includes('--check')){
  if(readFileSync(target,'utf8')!==data)throw Error('Regenerate the Forever loot catalogue with node scripts/build-raid-loot403.mjs');
}else writeFileSync(target,data);
console.log(items.size,'Forever item references,',ambiguous.size,'ambiguous IDs withheld');
