// Check what readers actually receive, including typed links and set bonuses.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cardRenderer} from "../public/static/university/guide-cards367.js";
import {matcher,namespace} from "../public/static/university/guide-tips364.js";
import {cellContext} from "../public/static/university/guide-context366.js";
import {runs} from "../public/static/university/guide-labels367.js";
const read=name=>JSON.parse(readFileSync(new URL(name+".json",import.meta.url)));
const {items,quests,build,locale}=read("../scripts/guide-observed368");
const art=read("../public/static/wow/guide-icons366/index");
const book=name=>read("../public/static/university/"+name);
assert.equal(art.build,build);
assert.equal(locale,"enUS");
const h=(tag,props,...children)=>({style:{},text:props?.class?.split(" ").includes("volId")?"":props?.text||
  children.map(c=>c?.text??c??"").join(" ")});
const observed=new Set(),seenQuest=new Set(),hyjal=new Set();
let copies=0;
for(const {slug} of book("volumes/catalog")){
  const file=slug.replaceAll("/","-"),cards=book("tooltips/"+file);
  const render=cardRenderer(h,cards);
  for(const e of cards){
    if(e.block)continue;
    if(namespace(e)==="quest")assert(!render(e)[0].text.includes("Untitled quest"),slug+" "+e.id);
    if(namespace(e)==="quest"&&quests[e.id]){
      const q=quests[e.id],text=render(e)[0].text;
      assert(e.numberOnly&&!/Untitled quest|^Quest #?\d+/.test(e.name));
      assert(q.success?text.includes(q.title):text.includes("The client returned no quest title."),e.name);
      seenQuest.add(e.id);
    }
    if(namespace(e)!=="item"||!items[e.id])continue;
    const r=items[e.id],tag=slug+" "+e.id;
    assert.equal(e.name,r.name,tag);
    assert.equal(e.sprite,art.icons[r.texture],tag);
    assert(e.sprite!==art.icons[134400]&&!e.journalOnly,tag);
    assert.equal(e.gear.level,r.ilvl,tag);
    assert.equal(e.gear.min,r.min,tag);
    const text=render(e)[0].text;
    for(const line of [r.name,r.slot,r.type,r.speed,...r.lines].filter(Boolean)){
      assert(text.includes(line),tag+" missing "+line);
    }
    assert(!/vary between versions|20%? [Pp]arry|11%? [Cc]rit|unavailable|collected this appearance|\(0\/0\)/.test(text),tag);
    observed.add(e.id);
    copies++;
  }
  const sections=book("volumes/"+file).sections;
  if(slug==="raid/hyjal-summit"){
    const scan=matcher(cards);
    for(const s of sections.filter(s=>/^(Compare gear effects|Artisan’s Tier by class)/.test(s.title))){
      const i=s.columns.findIndex(c=>c==="Item"||c==="Finished item");
      for(const row of s.rows){
        const id=Number(row[i].split("#").at(-1));
        const spans=runs(row[i],cellContext(s.columns,row,i),scan);
        assert(spans.length===1&&spans[0].e.id===id&&spans[0].text===items[id].name,row[i]);
        hyjal.add(id);
      }
    }
  }
  if(slug.startsWith("class/"))for(const s of sections)for(const row of s.rows||[]){
    const t=row.join(" ");
    if(t.includes("Stoneshatter"))assert(!/\b11 crit\b/.test(t),slug);
    if(t.includes("Sang'thraze"))assert(!/\b20 parry\b/.test(t),slug);
  }
}
assert.equal(observed.size,55);
assert.deepEqual(hyjal,observed);
assert.equal(seenQuest.size,7);
console.log({items:observed.size,quests:seenQuest.size,directLinks:hyjal.size,copies});
