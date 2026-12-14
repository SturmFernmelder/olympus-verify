// node worker/scripts/guide-gear367.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import {enrichGear} from "./guide-gear367.mjs";

const {items}=JSON.parse(fs.readFileSync(new URL("guide-evidence366.json",import.meta.url)));
const make=(id,lines=[])=>enrichGear({id,lines});
const cloak=make(18510,["8 Stamina, 10 Intellect, 48 armor, 42 healing, 14 spell damage","Leatherworking 300"]);
assert.deepEqual(cloak.gear,{bind:"Binds when equipped",slot:"Back",level:62,min:57,
  stats:["48 Armor","+8 Stamina","+10 Intellect","Equip: +14 Spell Damage","Equip: +42 Healing"]});
assert.deepEqual(cloak.lines,["Leatherworking 300"]);
assert.equal(make(18518).lines[0],"Requires Leatherworking (300)");
assert.equal(make(18518).gear.slot,undefined);
assert.equal(make(280986).gear.classes,"Druid");
assert.equal(make(280986).gear.type,"Leather");
assert.equal(make(280901).tier1,true);
assert.equal(make(273944).tier1,undefined);
assert.equal(make(280901).gear.bind,"Binds when picked up");
assert.equal(make(273944).gear.bind,"Binds when equipped");
assert.equal(make(19019).gear.speed,"Speed 1.90");
assert.equal(make(19019).gear.slot,"One-Hand");
assert.equal(make(19019).gear.type,"Sword");
assert.equal(make(19019).gear.stats,undefined);
assert.equal(make(3030).gear.type,"Arrow");
assert.equal(make(3030).gear.speed,undefined);
assert.equal(items[266153].icon,7957679);
assert.equal(make(266153).journalOnly,undefined);
assert.equal(make(266153).gear.classes,"Priest, Shaman, Druid");
assert.equal(make(266153).gear.stats[0],"109 - 165 Damage");
assert.equal(make(929).gear.classes,undefined);
assert.equal(make(929).gear.min,12);
assert.equal(make(929).gear.type,"Consumable");
assert.equal(make(238786).gear.type,"Engineering");
assert.equal(make(21271).gear,undefined);
for(const id of [5608,9379,18388,18537]){
  const c=make(id,["20 parry","Drop lead · Alpha"]);
  assert(c.gear.stats.length);
  assert(!c.gear.stats.some(t=>t.includes("20% Parry")||t.includes("11% Critical")));
  assert(!c.lines.includes("20 parry"));
  assert(c.lines.includes("Drop lead · Alpha"));
}
const totals={cards:0,stats:0,tier:0,withheld:0};
for(const [id,row] of Object.entries(items)){
  const card=make(+id);
  if(!card.gear)continue;
  totals.cards++;
  if(card.tier1)totals.tier++;
  if(row.statsConflict)totals.withheld++;
  if(card.gear.stats)totals.stats++;
  if(row.delay)assert.equal(card.gear.speed,"Speed "+(row.delay/1000).toFixed(2));
  if(row.level)assert.equal(card.gear.level,row.level);
  if(row.min)assert.equal(card.gear.min,row.min);
  if(row.bind)assert(card.gear.bind);
  for(const value of Object.values(card.gear).flat())assert(!/NaN|Infinity|undefined|#/.test(value),id);
}
assert.equal(totals.tier,108);
assert.equal(totals.withheld,0);
console.log(totals);
