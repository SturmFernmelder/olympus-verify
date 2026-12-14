import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {matcher,namespace} from "../public/static/university/guide-tips364.js";
import {cellContext,numbers} from "../public/static/university/guide-context366.js";
import {walk} from "../scripts/guide-references366.mjs";

const file=path=>JSON.parse(readFileSync(new URL(path+".json",import.meta.url),"utf8"));
const db=file("../scripts/guide-evidence366");
const art=file("../public/static/wow/guide-icons366/index");
const read=path=>file("../public/static/university/"+path);
const deck=name=>read("tooltips/"+name);
const checks=read("volumes/catalog");
const ids=new Set(),seen=new Set(),identified=new Set(),usedIcons=new Set();
let total=0,objectives=0,ranked=0;
assert.equal(checks.length,88);
const talents=new Map(Object.values(db.talents).map(t=>[t.definition,t]));
for(const {slug} of checks){
  const name=slug.replaceAll("/","-"),entries=deck(name),scan=matcher(entries);
  for(const e of entries){
    if(e.block)continue;
    assert(!e.unavailable&&e.lines.length&&e.name,slug+" "+e.name);
    const kind=namespace(e),key=kind+":"+(e.id||e.token);
    for(const detail of e.lines){
      assert(!/\b(?:item \d+|unknown reward #\d+)/i.test(detail),slug+" incomplete reference in "+detail);
    }
    if(e.id===3127&&name==="class-warrior"){
      assert.equal(e.lines.filter(t=>/^Level \d+ · /.test(t)).length,1);
      assert(e.lines.some(t=>/^Level 6 · 1s\b/.test(t)));
    }
    if(!e.id)assert(e.token&&kind==="quest"&&e.lines.some(l=>l.includes("No confirmed quest ID")));
    if(e.currentId)assert(e.id===1310706&&e.currentId===399956&&e.lines.some(l=>l.includes("retired")));
    if(e.definition)assert.equal(e.id,talents.get(e.definition).id);
    const expected=kind==="quest"?art.quest:kind==="item"?db.items[e.id]?.icon:
      e.definition?talents.get(e.definition)?.icon:db.spells[e.currentId||e.id]?.icon;
    assert(expected&&art.icons[expected]===e.sprite&&Number.isSafeInteger(e.sprite),slug+" "+key);
    if(kind==="item"){
      const item=db.items[e.id];
      if(item.name)assert.equal(e.name,item.name,key);
      if(item.deprecated)assert(e.numberOnly&&e.lines.some(s=>s.includes("Retired item"))&&!e.lines.some(s=>s.includes("Teaches")));
      if(item.unreleased)assert(e.numberOnly&&e.lines.some(s=>s.includes("not yet implemented")));
      for(const line of [e.subtitle||"",...e.lines]){
        for(const [,min] of line.matchAll(/Requires level (\d+)/g))if(item.min!=null)assert.equal(+min,item.min,key);
        for(const [,level] of line.matchAll(/Item level (\d+)/g))if(item.level>0)assert.equal(+level,item.level,key);
      }
      if([264077,264087].includes(e.id))assert(e.lines.includes("Requires level 20"));
    }
    usedIcons.add(expected);
    ids.add(key);
    if(e.definition)seen.add(e.definition);
  }
  walk(read("volumes/"+name),(text,ctx)=>{
    const refs=numbers(text,ctx);
    const collect=Array.from(text.matchAll(/(?:^|• | · )Collect (.+?) × \d+/g));
    const named=["Talent","Tree and talent","Ability","Recipe","Quest","Item","Spell and ID"].includes(ctx.col)&&!text.includes("#")&&text!=="—";
    if(!refs.length&&!collect.length&&!named)return;
    const spans=[];
    scan(text,(card,start,end)=>{
      assert(end>start&&start>=(spans.at(-1)?.end??0),slug+" overlapping spans");
      spans.push({card,start,end});
    },ctx);
    for(const ref of refs){
      const match=spans.find(m=>m.start===ref.from&&m.end===ref.to);
      assert(match?.card?.id===ref.id&&namespace(match.card)===ref.kind,slug+" "+ctx.col+" "+text);
      total++;
      identified.add(ref.kind+":"+ref.id);
    }
    if(named){
      assert(spans.length,slug+" "+ctx.col+" "+text);
      ranked++;
    }
    for(const m of collect){
      const start=m.index+m[0].indexOf(m[1]),end=start+m[1].length;
      const hit=spans.find(r=>r.start===start&&r.end===end)?.card;
      assert(hit&&(hit.variants||[hit]).every(e=>namespace(e)==="item"),slug+" "+ctx.col+" "+m[1]);
      objectives++;
    }
  });
}
assert.equal(seen.size,467);
function lookup(slug,cols,row,i=0){
  const hits=[];
  matcher(deck(slug))(row[i],(e,start,end)=>hits.push(...(e.variants||[e]).map(x=>[namespace(x),x.id,row[i].slice(start,end)])),cellContext(cols,row,i));
  return hits;
}
assert.deepEqual(lookup("class-hunter",["Family","Ability"],["Bear","Swipe"],1),[["spell",1264494,"Swipe"]]);
assert.deepEqual(lookup("class-priest",["Race","Level 10 leads"],["Human","Divine Grace"],1),[["spell",1277370,"Divine Grace"]]);
assert.deepEqual(lookup("class-priest",["Race","Level 10 leads"],["Gnome","Confounding Flash"],1),[["spell",1277455,"Confounding Flash"]]);
assert.deepEqual(lookup("profession-alchemy",["Recipe"],["Healing Potion"]),[["spell",1244433,"Healing Potion"]]);
assert.deepEqual(lookup("profession-alchemy",["Finished item"],["Healing Potion"]),[["item",929,"Healing Potion"]]);
assert.deepEqual(lookup("class-paladin-holy",["Target and drop"],["Kirtonos the Herald · Loomguard Armbraces"]).filter(a=>a[0]==="quest"),[]);
assert.deepEqual(lookup("class-rogue",["Location"],["Redridge · Alther’s Mill"]),[]);
assert.deepEqual(lookup("profession-alchemy",["First assignment"],["Lyreena Duskblade · Teldrassil (45, 37)"]),[]);
assert.deepEqual(lookup("class-warrior",["Slot","Bring","Quest"],["Head","Corrupted Helm of the Harbinger","The Eyes of the Spire"],2),[["quest",98969,"The Eyes of the Spire"]]);
assert.deepEqual(lookup("race-dwarf",["Character","Active tools"],["Dwarf","Stoneform"],1),[["spell",20594,"Stoneform"]]);
for(const [id,record] of Object.entries(file("../scripts/guide-observed366"))){
  assert(identified.has("spell:"+id)&&db.spells[id].icon===record.icon&&db.spells[id].name===record.name);
}
console.log({guides:checks.length,numbered:total,identities:identified.size,objectives,named:ranked,distinctCards:ids.size,icons:usedIcons.size,talents:seen.size});
