import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {matcher} from "../public/static/university/guide-tips364.js";

const book=slug=>JSON.parse(readFileSync(new URL("../public/static/university/tooltips/"+slug+".json",import.meta.url),"utf8"));
const inspect=entries=>{
  const scan=matcher(entries);
  return text=>{
    const hits=[];
    scan(text,(entry,from,to)=>hits.push([entry.kind,entry.id,text.slice(from,to)]));
    return hits;
  };
};
const holy=inspect(book("class-paladin-holy"));
assert.deepEqual(holy("Cast Flash of Light then Light’s Vigil."),[
  ["spell",19750,"Flash of Light"],["talent",1310911,"Light’s Vigil"]
]);
assert.deepEqual(holy("Hide of the Wild #18510"),[["item",18510,"Hide of the Wild"]]);
assert.deepEqual(holy("Return from In Dreams."),[["quest",5944,"In Dreams"]]);
assert.deepEqual(holy("Ramstein the Gorger, Flash of Lights, Hide of the Wild #1234"),[]);
assert.deepEqual(inspect(book("raid-hyjal-summit"))("Force of Nature #1250316"),[["spell",1250316,"Force of Nature"]]);
const repeated=inspect([{name:"One Journey",id:1,kind:"quest"},{name:"One Journey",id:2,kind:"quest"},
  {name:"Journey",id:3,kind:"item"},{name:"Hero",id:4,kind:"quest"}]);
assert.deepEqual(repeated("One Journey · #2"),[["quest",2,"One Journey"]]);
assert.deepEqual(repeated("One Journey and Hero"),[]);
assert.deepEqual(repeated("One Journey #9 and Hero #4"),[["quest",4,"Hero"]]);
const shadowfang=inspect(book("dungeon-shadowfang-keep"));
assert.deepEqual(shadowfang("Shadowfang Keep, Shadowfang Wolfguard, Kris Legace"),[]);
assert.deepEqual(inspect(book("dungeon-blackrock-spire"))("the next step"),[]);
assert.deepEqual(inspect(book("raid-hyjal-summit"))("Druid of the Claw and the rescue and a return trip"),[]);
assert.deepEqual(inspect(book("profession-alchemy"))("Feathermoon Stronghold"),[]);
assert.deepEqual(holy("in dreams, kill In Dreams, In Dreams Guard"),[]);
assert.deepEqual(holy("In Dreams #5944"),[["quest",5944,"In Dreams"]]);
const specific=inspect([{name:"Shadowfang",kind:"item",id:1482},{name:"Maul",kind:"spell",id:6807},
  {name:"Healing Potion",kind:"item",id:929},{name:"major healing potion",block:true}]);
assert.deepEqual(specific("Shadowfang Keep, Shadowfang Wolfguard, Dire Maul and Major Healing Potion"),[]);
assert.deepEqual(specific("major Healing Potion"),[]);
assert.deepEqual(specific("Equip Shadowfang, cast Maul, drink Healing Potion."),[
  ["item",1482,"Shadowfang"],["spell",6807,"Maul"],["item",929,"Healing Potion"]]);
console.log("Tooltip references passed for spells, talents, gear, quests, encounter IDs and ambiguous names.");
