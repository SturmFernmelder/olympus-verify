import test from "node:test";
import assert from "node:assert/strict";
import { encounters397, mountLog397 } from "../public/static/raid-log397.js";
const raid={start:Date.parse("2026-12-19T20:00:00-06:00")/1000,capacity:10};
raid.end=raid.start+14400;
const id="Player-6929-00000001",guest="Player-6794-00000002";
const at=(event,n=0)=>'12/19/2026 20:00:0'+n+'.000-6  '+event;
const begin=at('ENCOUNTER_START,7,"Archivist",1,10,44');
const end=at('ENCOUNTER_END,7,"Archivist",1,10,0',6);
function actions(player=id,flags="514"){
  return ["SWING_DAMAGE","SPELL_DAMAGE","SPELL_HEAL"].map((event,i)=>at(event+','+player+',"Player Name",0x'+flags+',0x0',i+1));
}
const file=lines=>new Blob([lines.join('\r\n')]);
const valid=[begin,...actions().flatMap((line,i)=>[line,actions(guest)[i]]),end];
test("counts players across shards once in a single map and difficulty, including wipes",async()=>{
  const [row]=await encounters397(file([...valid,...valid]),raid);
  assert.deepEqual([...row.guids],[id,guest]);
  assert.deepEqual([...row.bosses],["Archivist"]);
  assert.equal(row.pulls,2);assert.equal(row.key,"44 / 1");
  assert.equal(JSON.stringify([...row.guids]).includes("Player Name"),false);
});
test("only matching completed encounters and active friendly player sources qualify",async()=>{
  for(const lines of [
    valid.slice(0,-1),valid.slice(1),[begin,...actions().slice(0,2),end],
    [begin,...actions("Pet-6929-00000001"),...actions(id,"540"),...actions(guest,"518"),end],
    [begin,...actions(),end.replace(",7,",",9,")],[begin,...actions(),at("ZONE_CHANGE,2",5),end],
    [begin,...actions(),end.replace("20:00:06","24:00:06")],
    [begin,...actions(),end.replace("20:00:06","20:00:02")],
    valid.map(x=>x.replace("12/19","02/31")),valid.map(x=>x.replace(".000-6",".000")),
    valid.map(x=>x.replace(",10,",",20,")),valid.map(x=>x.replace("20:","18:")),
    [begin,...actions(),end.replace("12/19/2026 20:00:06","12/20/2026 00:00:00")]
  ])assert.deepEqual(await encounters397(file(lines),raid),[]);
});
test("explicit UTC offsets preserve half-hour zones and daylight changes",async()=>{
  const shift=(d,z)=>valid.map(x=>x.replace("12/19/2026 20:00",d).replace(".000-6",".000"+z));
  assert.equal((await encounters397(file(shift("12/20/2026 07:30","+5:30")),raid)).length,1);
  const start=Date.parse("2026-11-01T01:30:00-05:00")/1000;
  for(const zone of ["-5","-6"])assert.equal((await encounters397(file(shift("11/01/2026 01:30",zone)),{...raid,start,end:start+900})).length,zone==="-5"?1:0);
});
test("rejects oversized inputs, non-raid sizes and superseded reads",async()=>{
  await assert.rejects(encounters397({size:1024**3+1},raid));
  await assert.rejects(encounters397(file(valid),{...raid,capacity:5}));
  assert.deepEqual(await encounters397(file(valid),raid,()=>false),[]);
});
test("local preview only stages exact GUIDs with a deliberate selection",async()=>{
  const nodes=[],h=(tag,attrs,...items)=>{const n={tag,attrs,items,append(...a){n.items.push(...a)},replaceChildren(){n.items=[]},addEventListener(type,f){n[type]=f}};nodes.push(n);return n;};
  const host=h("div");host.isConnected=true;
  let csv;
  mountLog397({h,host,...raid,onCsv:s=>{csv=s},onReset:()=>{csv=undefined}});
  const input=nodes.find(x=>x.tag==="input");
  input.files=[file(valid)];await input.change();
  assert.equal(csv,undefined);
  nodes.find(x=>x.tag==="button").attrs.onclick();
  assert.equal(csv,["character_guid,state,reason",guest+",present,",id+",present,"].join("\n"));
  const old=nodes.find(x=>x.tag==="button");
  input.files=[file([])];const next=input.change();
  assert.equal(csv,undefined);
  old.attrs.onclick();await next;
  assert.equal(csv,undefined);
  input.files=[file(valid)];await input.change();nodes.filter(x=>x.tag==="button").at(-1).attrs.onclick();
  assert.ok(csv);input.cancel();assert.equal(csv,undefined);
});
