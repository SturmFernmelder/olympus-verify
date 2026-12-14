import assert from "node:assert/strict";
import {applyQuestEvidence} from "../scripts/guide-quests368.mjs";
import {matcher} from "../public/static/university/guide-tips364.js";
import {runs} from "../public/static/university/guide-labels367.js";
import {cardRenderer} from "../public/static/university/guide-cards367.js";

const observed={
  1156:{success:true,title:"<NYI> <TXT> speak to alchemist pestlezugg"},
  2868:{success:true,title:"<TXT> The Shriveled Heart"},
  2955:{success:false},
  2971:{success:true,title:"<UNUSED>"},
  4299:{success:true,title:"<NYI> <TXT>The Tomb of the Seven"},
  6201:{success:true,title:"<UNUSED> The Legacy of the Ashbringer"},
  80131:{success:false}
};
const ids=Object.keys(observed).map(Number);
function initial(){
  const quests=new Map(ids.map(id=>[id,{id,kind:"quest",name:"Quest "+id,lines:[],sprite:0}]));
  quests.set(4604,{kind:"quest",id:4604,name:"More Sparklematic Action",sprite:0,lines:[
    "Start · The Sparklematic 5200",
    "Earlier · #2955 or The Sparklematic 5200! #4605 or The Sparklematic 5200! #4606"
  ]});
  return quests;
}

const quests=applyQuestEvidence(initial(),observed);
const entries=[...quests.values()],lookup=matcher(entries);
const h=(tag,props,...children)=>({props,children,style:{}});
const render=cardRenderer(h,entries);
const text=node=>typeof node==="string"?node:node?.props?.text||node?.children?.map(text).join("")||"";
const visible=q=>render(q)[0].children.filter(n=>n.props?.class?.includes("volId")!==true).map(text);
for(const id of ids){
  const card=quests.get(id);
  assert(card.numberOnly&&card.sprite===0);
  assert(!/^(?:Untitled|Quest \d)/.test(card.name));
  const original="Quest "+id+" #"+id;
  const parts=runs(original,{kind:"quest",col:"Quest"},lookup);
  assert.equal(parts.length,1);
  assert.equal(parts[0].raw,original);
  assert.equal(parts[0].text,card.name);
  assert.equal(parts[0].e,card);
  assert.deepEqual(runs(card.name,{prose:true},lookup),[]);
  const lines=visible(card);
  if(observed[id].success)assert(lines.includes("Client title · "+observed[id].title));
  else assert(lines.includes("The client returned no quest title."));
}
assert.match(quests.get(2868).name,/text record/);
assert.match(quests.get(4299).name,/not implemented/);
assert.match(quests.get(6201).name,/unused/);
const next=quests.get(4604);
assert.deepEqual(visible(next).slice(1),["Start · The Sparklematic 5200","Earlier · The Sparklematic 5200!","One other prerequisite is unconfirmed."]);
for(const id of [2955,4605,4606])assert(next.lines.some(l=>l.includes("#"+id)));
for(const row of [undefined,{success:true,title:"New quest"},{success:false,title:"Unexpected title"}]){
  const fresh=initial();
  assert.throws(()=>applyQuestEvidence(fresh,{...observed,80131:row}),/80131/);
  assert.deepEqual(fresh,initial());
}
console.log("PASS · seven numeric quest references, client title fidelity, Sparklematic alternatives and evidence guards");
