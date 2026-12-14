import assert from "node:assert/strict";
import {test} from "node:test";
import {setImmediate as turn} from "node:timers/promises";
import {guideResources} from "../public/static/university/guide-load369.js";

// Use the real queue, fetch response parser and abort signals. Only the HTTP
// boundary and the wall clock are synthetic. Drain microtasks between ticks.
function mount(t,serve){
  t.mock.timers.enable({apis:["Date","setTimeout"],now:Date.UTC(2026,11,14)});
  t.mock.method(Math,"random",()=>0);
  const controller=new AbortController(),calls=[];
  t.mock.method(globalThis,"fetch",(url,options)=>{
    calls.push({url,options});
    return serve(calls.length,options.signal);
  });
  globalThis.window=new EventTarget();
  const abort=()=>controller.abort();
  t.after(()=>{abort();delete globalThis.window;});
  const tick=async ms=>{t.mock.timers.tick(ms);await turn();};
  return {...guideResources(controller.signal),calls,abort,tick};
}

test("only two reads start, either outcome releases a slot and disposal stops queued work",async t=>{
  const replies=[];
  const {json,calls,abort,tick}=mount(t,(_,signal)=>new Promise((resolve,reject)=>{
    replies.push(resolve);
    signal.addEventListener("abort",()=>reject(signal.reason),{once:true});
  }));
  const all=Promise.allSettled(["a","b","c","d","e"].map(id=>json(id+".json")));
  assert.equal(calls.length,2);
  replies[0](Response.json({ok:true}));
  await turn();
  assert.equal(calls.length,3);
  replies[1](new Response(null,{status:403}));
  await turn();
  assert.equal(calls.length,4);
  abort();
  const [first,denied,...stopped]=await all;
  assert.deepEqual(first.value,{ok:true});
  assert.equal(denied.reason.status,403);
  for(const item of stopped)assert.equal(item.reason.name,"AbortError");
  await tick(60000);
  assert.equal(calls.length,4);
  assert(calls.slice(2).every(c=>c.options.signal.aborted));
});

test("same-path requests share a flight, denials never retry and a fresh read can recover",async t=>{
  const {json,calls,tick}=mount(t,n=>n<=2?new Response(null,{status:n===1?401:403}):Response.json(["fresh"]));
  const path="volumes/catalog.json";
  for(const status of [401,403]){
    const request=json(path);
    assert.equal(json(path),request);
    await assert.rejects(request,{status});
    await tick(60000);
  }
  assert.equal(calls.length,2);
  assert.deepEqual(await json(path),["fresh"]);
  assert.equal(calls.length,3);
  for(const {url,options} of calls){
    assert.equal(url,"/static/university/"+path);
    assert.equal(options.credentials,"same-origin");
    assert.equal(options.redirect,"error");
    assert.equal(options.cache,"no-store");
  }
});

test("invalid JSON, bad data and overload back off, exhaust four retries and evict the failed response",async t=>{
  const {json,calls,tick}=mount(t,n=>{
    if(n===1)return new Response('{"incomplete":');
    if(n===2)return Response.json({wrong:"shape"});
    return n<=5?new Response(null,{status:503}):Response.json(["ok"]);
  });
  const failed=assert.rejects(json("index.json",Array.isArray),{status:503});
  await turn();
  for(const [i,ms] of [500,1250,2500,5000].entries()){
    await tick(ms-1);
    assert.equal(calls.length,i+1);
    await tick(1);
    assert.equal(calls.length,i+2);
  }
  await failed;
  assert.deepEqual(await json("index.json",Array.isArray),["ok"]);
});

test("Retry-After accepts seconds and HTTP dates, without holding up unrelated reads",async t=>{
  const {json,calls,tick}=mount(t,n=>{
    if(n===1||n===3)return new Response(null,{status:429,headers:{
      "Retry-After":n===1?"3":new Date(Date.now()+4000).toUTCString()
    }});
    return Response.json(n);
  });
  const request=json("volumes/catalog.json");
  await turn();
  const other=json("index.json");
  await tick(1000);
  assert.equal(await other,2);
  await tick(1999);
  assert.equal(calls.length,2);
  await tick(1);
  assert.equal(calls.length,3);
  await tick(3999);
  assert.equal(calls.length,3);
  await tick(1);
  assert.equal(await request,4);
});

test("leaving during backoff cancels the pending retry",async t=>{
  const {json,calls,abort,tick}=mount(t,()=>new Response(null,{status:503}));
  const stopped=assert.rejects(json("index.json"),{name:"AbortError"});
  await turn();
  abort();
  await tick(60000);
  await stopped;
  assert.equal(calls.length,1);
});

test("delayed recovery respects Retry-After, wakes once on reconnect and stops on disposal",async t=>{
  const {recover,abort,tick}=mount(t,assert.fail);
  const wakes=[];
  const online=()=>window.dispatchEvent(new Event("online"));
  for(const status of [401,403])assert.equal(recover("private",{status},assert.fail),false);
  recover("image",{status:503},()=>wakes.push("image"));
  recover("details",{status:429,after:40000},()=>wakes.push("details"));
  await tick(1000);
  online();
  online();
  assert.deepEqual(wakes,["image"]);
  await tick(38999);
  assert.deepEqual(wakes,["image"]);
  await tick(1);
  assert.deepEqual(wakes,["image","details"]);
  recover("new",{status:503},()=>wakes.push("stale"));
  abort();
  online();
  await tick(60000);
  assert.deepEqual(wakes,["image","details"]);
});
