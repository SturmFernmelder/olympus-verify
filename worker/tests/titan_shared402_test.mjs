import test from "node:test";
import assert from "node:assert/strict";
import {sharedDrafts402,combine402} from "../public/static/titan-shared402.js";

const targets={tank:2,healer:2,melee:3,ranged:3};
const viewer="x".repeat(22),key="10/1798000200/1";
const info=(draft,revision="1")=>({roster:"demo",lineups:[{key,updated:1700000000,revision,draft}]});
const people=["a","b","c"].map(c=>({id:c.repeat(24),sharedId:(c==="a"?"d":c==="b"?"e":"f").repeat(24),
  role:"tank",flex:["melee"],sizes:[10],name:"Private "+c,notes:"personal"}));
const draft=(...indexes)=>({slots:Array.from({length:10},(_,i)=>people[indexes[i]]?[people[indexes[i]].sharedId,"tank"]:null),
  targets,replacements:[]});
const open=(s)=>s.read(key,people).draft;
const serial=(...indexes)=>({...draft(),slots:draft(...indexes).slots.map((s,i)=>s?{person:people[indexes[i]],role:s[1]}:null)});
const memory=()=>{
  const data=new Map();
  return {get length(){return data.size;},key:i=>[...data.keys()][i],getItem:k=>data.get(k)??null,
    setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),data};
};
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const session=(opts={})=>sharedDrafts402({viewer,shared:info(draft(0)),storage:memory(),request:async()=>{throw Error();},...opts});
const ack=(r,revision)=>({viewer:r.viewer,key,ok:true,updated:1700000000,revision});

test("three-way merge preserves disjoint seats and targets",()=>{
  const current={...draft(0,null,2),targets:{...targets,melee:4,ranged:2}};
  assert.deepEqual(combine402(draft(0),draft(0,1),current),{...draft(0,1,2),targets:current.targets});
});
test("merge never moves one player to two seats or resolves a competing target, removal or replacement by order",()=>{
  assert.equal(combine402(draft(0),draft(null,0),draft(null,null,0)),null);
  assert.equal(combine402(draft(0),draft(1),draft(2)),null);
  assert.equal(combine402(draft(0),draft(null,0),draft()),null);
  assert.equal(combine402(draft(0),draft(),draft(null,0)),null);
  assert.equal(combine402(draft(0),draft(1),null),null);
  assert.equal(combine402(draft(0),{...draft(0),targets:{tank:1}},{...draft(0),targets:{tank:3}}),null);
  assert.equal(combine402(draft(0),{...draft(0),replacements:[[1]]},{...draft(0),replacements:[[2]]}),null);
});
test("rapid moves wait for their own receipt and share only the latest queued layout",async()=>{
  const sent=[],resume=[],storage=memory(),s=session({storage,request:body=>new Promise(r=>{sent.push(body);resume.push(r);})});
  s.save(key,serial(1));s.save(key,serial(2));s.save(key,serial(1,0));
  assert.equal(sent.length,1);assert.equal(storage.length,1);
  assert.doesNotMatch([...storage.data.values()][0],/Private|personal|aaaaaaaaaaaa/);
  resume[0](ack(sent[0],"2"));await flush();
  assert.equal(sent.length,2);assert.equal(sent[1].revision,"2");assert.deepEqual(sent[1].draft,draft(1,0));
  resume[1](ack(sent[1],"3"));await flush();
  assert.equal(storage.length,0);assert.equal(s.options(key).busy,false);
});
test("two browsers edit separate seats with explicit merge only after conflict",async()=>{
  let remote=info(draft(0)),writes=0;
  const request=async b=>{
    if(b.mode==="listLineups")return {ok:true,viewer:b.viewer,...remote};
    if(b.revision!==remote.lineups[0].revision)throw {status:409};
    remote=info(b.draft,String(++writes+1));return ack(b,remote.lineups[0].revision);
  };
  const a=session({request}),b=session({request,viewer:"y".repeat(22)});
  a.save(key,serial(0,1));await flush();b.save(key,serial(0,null,2));await flush();
  assert.equal(writes,1);assert.equal(b.options(key).canMerge,true);
  b.retry(key);await flush();assert.equal(writes,1);
  b.merge(key);await flush();assert.equal(writes,2);
  assert.deepEqual(remote.lineups[0].draft,draft(0,1,2));
  await a.refresh();assert.equal(open(a).slots[2].person.id,people[2].id);
});
test("lost response on reload keeps a scoped local copy and cannot replace a new version",async()=>{
  const storage=memory(),a=session({storage});a.save(key,serial(1));await flush();
  assert.equal(storage.length,1);
  assert.equal(open(session({storage,viewer:"z".repeat(22)})).slots[0].person.id,people[0].id);
  const b=session({storage,shared:info(draft(2),"2")});
  assert.equal(open(b).slots[0].person.id,people[1].id);
  assert.equal(b.options(key).raced,true);assert.equal(b.options(key).canMerge,false);
  b.discard(key);assert.equal(storage.length,0);assert.equal(open(b).slots[0].person.id,people[2].id);
});
test("a lost success reconciles by readback without another write",async()=>{
  const storage=memory(),a=session({storage});a.save(key,serial(1));await flush();
  const b=session({storage,shared:info(draft(1),"2")});
  assert.equal(storage.length,0);assert.equal(b.options(key).blocked,false);
});
test("an obsolete poll cannot replace a fresh team response and unsafe fields stay out of the request",async()=>{
  const calls=[],s=session({request:async body=>{calls.push(body);return {ok:true,viewer,roster:"changed",lineups:[]};}});
  await s.refresh();
  s.save(key,serial(2));assert.equal(s.options(key).blocked,true);assert.equal(calls.length,1);
  assert.equal(calls[0].mode,"listLineups");
});
test("interrupted edits can be explicitly reviewed against updated replies",async()=>{
  const storage=memory(),a=session({storage});a.save(key,serial(1));await flush();
  const sent=[],b=session({storage,shared:{...info(draft(0)),roster:"new"},
    request:async body=>{sent.push(body);return ack(body,"2");}});
  assert.equal(b.options(key).review,true);assert.equal(b.options(key).retry,false);
  assert.equal(sent.length,0);b.adopt(key,open(b));await flush();
  assert.equal(sent.length,1);assert.equal(sent[0].roster,"new");
  assert.equal(storage.length,0);
});
test("a late save response cannot clear a second tab's newer local edit",async()=>{
  let finish;
  const storage=memory();
  const first=session({storage,request:r=>new Promise(resolve=>{finish=()=>resolve(ack(r,"2"));})});
  first.save(key,serial(1));
  const second=session({storage});
  second.save(key,serial(2));
  assert.equal(storage.length,2);
  finish();await flush();
  assert.equal(storage.length,1);
  assert.equal(open(session({storage})).slots[0].person.id,people[2].id);
});
test("a private forget confirmation cannot clear a new shared row",async()=>{
  const storage=memory(),requests=[];
  storage.setItem("olympus.titan401."+viewer+"."+key,JSON.stringify({...draft(),updated:1700000000,sequence:1}));
  const a=session({storage,now:()=>1700000001,shared:{roster:"demo",lineups:[]},request:async q=>{
    requests.push(q);return {viewer,ok:true,...info(draft(1))};
  }});
  open(a);
  assert.equal(a.options(key).local,true);
  const expected=a.options(key).revision;
  await a.refresh();
  assert.equal(a.options(key).local,false);
  assert.equal(a.remove(key,expected).ok,false);
  assert.deepEqual(requests.map(r=>r.mode),["listLineups"]);
});
test("browser storage denial still permits an online save",async()=>{
  const s=session({storage:null,request:async body=>ack(body,"2")});
  s.save(key,serial(2));await flush();
  assert.match(s.note(key),/Saved to Olympus/);assert.equal(open(s).slots[0].person.id,people[2].id);
});
