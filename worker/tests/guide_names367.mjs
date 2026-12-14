// Exercise the shipped per-guide dictionaries. Numbered citations alone
// miss bare set rewards, player instructions and recipe names in tables.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {matcher,namespace} from "../public/static/university/guide-tips364.js";
import {cellContext,numbers} from "../public/static/university/guide-context366.js";

const read=path=>JSON.parse(readFileSync(new URL("../public/static/university/"+path+".json",import.meta.url),"utf8"));
const guides=read("volumes/catalog");
let objectives=0,sets=0,orders=0,shortLabels=0;
function find(scan,text,ctx={prose:true}){
  const hits=[];
  scan(text,(entry,a,b)=>{
    assert(a>=(hits.at(-1)?.b||0)&&a<b,"Overlapping guide terms in "+text);
    hits.push({a,b,label:text.slice(a,b),records:entry.variants||[entry]});
  },ctx);
  return hits;
}
for(const {slug} of guides){
  const file=slug.replaceAll("/","-");
  const scan=matcher(read("tooltips/"+file));
  for(const {columns,rows} of read("volumes/"+file).sections){
    if(!rows)continue;
    for(const row of rows)for(let i=0;i<columns.length;i++){
      const c=columns[i],text=row[i];
      if(!["Objectives","Objective and route","Objective leads","Six pieces","Order for the producer",
        "Writ and quest","Design and teaching item","Archived item","Scroll"].includes(c))continue;
      const ctx=cellContext(columns,row,i),hits=find(scan,text,ctx);
      const includes=(name,kind)=>hits.some(h=>h.label===name&&h.records.every(r=>namespace(r)===kind));
      if(c==="Six pieces"){
        for(const piece of text.split(", ")){
          assert(includes(piece,"item"),slug+" unlinked set item "+piece);
          const {records}=hits.find(h=>h.label===piece);
          assert(records.length===1&&records[0].tier1,slug+" unexpected set alternative "+piece);
          sets++;
        }
      }else if(c==="Order for the producer"){
        const recipe=text.split(" · ")[0].replace(/^\d+ × /,"");
        assert(includes(recipe,"spell"),slug+" missing producer recipe "+recipe);
        orders++;
      }else if(["Writ and quest","Design and teaching item","Archived item","Scroll"].includes(c)){
        const ref=numbers(text,ctx)[0];
        const blank=ref&&!text.slice(0,ref.from).trim();
        assert(ref&&hits.some(h=>(blank?h.a===ref.from:h.a===0&&h.b<=ref.from)&&
          h.records.every(r=>r.id===ref.id&&namespace(r)===ref.kind&&r.name)),
          slug+" missing numbered label "+text);
        shortLabels++;
      }else{
        for(const [,target] of text.matchAll(/(?:^| · | • )([^·•←]+?) ← /g)){
          assert(includes(target,"item"),slug+" missing objective "+target);
          objectives++;
        }
      }
    }
  }
}
const records=(slug,text)=>find(matcher(read("tooltips/"+slug)),text)
  .flatMap(h=>h.records.map(r=>[h.label,r.id]));
assert.deepEqual(records("dungeon-stratholme","Maleki’s Ice Tomb. Stay outside Pummel range."),[["Ice Tomb",16869],["Pummel",15615]]);
assert.deepEqual(records("raid-hyjal-summit","Force of Nature entry."),[["Force of Nature",1250316],["Force of Nature",1250320]]);
assert.deepEqual(records("dungeon-blackrock-depths","Start at Ragnar Thunderbrew. Look for Lost Thunderbrew Recipe from Hurley Blackbreath / Blackbreath Crony."),[["Lost Thunderbrew Recipe",11312]]);
assert.deepEqual(records("dungeon-blackrock-spire","Rend arena."),[]);
assert.deepEqual(records("raid-the-barrow-deeps","Blizzard announced eight encounters."),[]);
assert.deepEqual(records("class-warrior","A Rogue's stronger Expose Armor is up."),[["Expose Armor",8647]]);
assert.deepEqual(records("class-warrior","Corrupted Leggings of the Harbinger → Legplates of Glory.").at(-1),["Legplates of Glory",280901]);
assert.deepEqual(numbers("Your spells 15% cheaper. Item 7406 #7406", {kind:"item"}).map(r=>r.id),[7406]);
assert.deepEqual(numbers("1 × item 238788, 1 × EZ-Thro Shell").map(r=>[r.kind,r.id]),[["item",238788]]);
assert(objectives&&sets&&orders&&shortLabels);
console.log({objectives,sets,orders,shortLabels});
