// Every writer uses the revision it actually opened. A failed request leaves
// an account-scoped recovery copy. It never authorizes a blind retry.
import {openDrafts401, restore, windowInfo} from "./titan-drafts401.js";

const clock = () => Math.floor(Date.now()/1000);
const lifetime = 35*86400;
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b);
const rev = row => row?.revision ?? null;
const keyOf = row => [row.size,row.start,row.duration].join("/");
const conflict = "Another planner changed this lineup. Compare both versions before continuing.";
const offline = "Server save unconfirmed. Check the shared copy before trying again.";
const review = "These edits used older poll replies. Check the current seats and targets, then apply the reviewed draft. If the shared version also changed, copy your edits and use the shared version first.";
const changed = "Poll replies changed. Copy any unsaved edits, then use Reload saved replies.";
const fields = ["tank","healer","melee","ranged"];

function compact(draft) {
  return {
    slots:draft.slots.map(s=>s?[s.person.sharedId,s.role]:null),
    targets:Object.fromEntries(fields.map(k=>[k,draft.targets[k]])),
    replacements:draft.replacements.slice(-100).map(c=>[c.from.sharedId,c.to.sharedId,c.group])
  };
}
function valid(draft,size) {
  const ref = v => typeof v==="string" && /^[a-f0-9]{24}$/.test(v);
  return Array.isArray(draft?.slots) && draft.slots.length===size &&
    draft.slots.every(s=>s===null || (Array.isArray(s)&&s.length===2&&ref(s[0])&&fields.includes(s[1]))) &&
    Array.isArray(draft.replacements) && draft.replacements.length<=100 &&
    draft.replacements.every(r=>Array.isArray(r)&&ref(r[0])&&ref(r[1])&&Number.isInteger(r[2])&&r[2]>=1&&r[2]<=size/5) &&
    fields.every(k=>Number.isInteger(draft.targets?.[k])&&draft.targets[k]>=0)&&fields.reduce((n,k)=>n+draft.targets[k],0)===size;
}
function records(snapshot){
  if(!snapshot?.roster||!Array.isArray(snapshot.lineups))throw Error("invalid_shared_lineups");
  const rows=new Map();
  for(const row of snapshot.lineups){
    const info=windowInfo(row.key);
    if(!info||!row.revision||!Number.isSafeInteger(row.updated)||rows.has(row.key)||
       (row.draft!==null&&!valid(row.draft,info.size)))throw Error("invalid_shared_lineup");
    rows.set(row.key,row);
  }
  return rows;
}

// A seat move is represented by both affected slots. Never merge two
// destinations for the same player or competing sets of role targets.
export function combine402(base,mine,shared){
  if(!base||!mine||!shared)return null;
  const choose=(a,b,c)=>equal(a,b)?c:equal(a,c)||equal(b,c)?b:undefined;
  // Detect divergent moves, role changes and removals even when they
  // touch disjoint destination seats or both leave the original seat empty.
  const positions=doc=>new Map(doc.slots.flatMap((s,i)=>s?[[s[0],[i,s[1]]]]:[]));
  const [original,left,right]=[base,mine,shared].map(positions);
  for(const id of new Set([...original.keys(),...left.keys(),...right.keys()])){
    if(choose(original.get(id)??null,left.get(id)??null,right.get(id)??null)===undefined)return null;
  }
  const slots=base.slots.map((s,i)=>choose(s,mine.slots[i],shared.slots[i]));
  const ids=slots.filter(Boolean).map(s=>s[0]);
  const targets=choose(base.targets,mine.targets,shared.targets);
  const replacements=choose(base.replacements,mine.replacements,shared.replacements);
  if(slots.includes(undefined)||new Set(ids).size!==ids.length||!targets||!replacements)return null;
  return {slots,targets,replacements};
}

export function sharedDrafts402({viewer,shared,request,storage,now=clock}) {
  const legacy=openDrafts401(viewer,storage,now);
  const prefix="olympus.titan402."+viewer+".";
  let cache=storage,warning="",notify=()=>{},stale=false,reading=false;
  let rows=records(shared);
  const pending=new Map(),sending=new Set(),notices=new Map(),failed=new Set(),local=new Set();
  const safety="Local recovery unavailable. Wait for server confirmation before leaving.";
  const inherited=new WeakMap(),sources=new WeakMap();
  function stage(key,p){
    // Keep concurrent devices and browser tabs independent. Clear only the
    // recovery file owned by this editor and only after confirmed success.
    if(inherited.has(p)){
      sources.set(p,inherited.get(p));
      p.token=crypto.randomUUID();
      inherited.delete(p);
    }
    const path=prefix+key+"."+p.token;
    try{
      if(!cache)throw Error();
      cache.setItem(path,JSON.stringify(p));
    }catch{warning=safety;}
  }
  function clear(key,p) {
    const path=prefix+key+"."+p.token;
    try{
      const prior=sources.get(p);
      if(cache?.getItem(path)===JSON.stringify(p))cache.removeItem(path);
      if(prior&&cache?.getItem(prior.path)===prior.value)cache.removeItem(prior.path);
    }catch{warning=safety;}
  }
  try{
    if(cache===undefined)cache=globalThis.localStorage;
    const paths=Array.from({length:cache.length},(_,i)=>cache.key(i));
    for(const path of paths){
      if(!path?.startsWith(prefix))continue;
      try{
        const p=JSON.parse(cache.getItem(path)),key=p.key,info=windowInfo(key);
        if(!info||path!==prefix+key+"."+p.token||!Number.isSafeInteger(p.updated)||
           (p.draft!==null&&!valid(p.draft,info.size))||(p.base&&!valid(p.base,info.size)))throw Error();
        const row=rows.get(key);
        if(now()-p.updated>=lifetime||equal(row?.draft,p.draft)){clear(key,p);continue;}
        if((pending.get(key)?.updated??-1)>p.updated)continue;
        inherited.set(p,{path,value:JSON.stringify(p)});
        pending.set(key,p);
        failed.add(key);
        notices.set(key,p.roster!==shared.roster?review:rev(row)!==p.revision?conflict:offline);
      }catch{warning="A local recovery copy could not be read.";}
    }
  }catch{warning=safety;}
  function list(){
    const result=new Map();
    for(const item of legacy.list())if(!rows.has(keyOf(item)))result.set(keyOf(item),{...item,kind:"Private"});
    for(const [key,row] of rows){
      if(row.draft)result.set(key,{...windowInfo(key),count:row.draft.slots.filter(Boolean).length,updated:row.updated,kind:"Shared"});
    }
    for(const [key,p] of pending){
      const draft=p.draft??rows.get(key)?.draft;
      result.set(key,{...windowInfo(key),count:draft?.slots.filter(Boolean).length??0,updated:p.updated,kind:"Unsaved"});
    }
    return [...result.values()].sort((a,b)=>b.updated-a.updated);
  }
  function read(key,pool){
    const p=pending.get(key),row=rows.get(key);
    if(!row&&!p){
      const old=legacy.read(key,pool);
      if(old.draft)local.add(key);
      return old;
    }
    const raw=p?.draft??row?.draft;
    if(!raw)return {draft:null,warning:""};
    const result=restore(raw,pool,person=>person.sharedId);
    result.draft.targets=raw.targets;
    return result;
  }
  let serial=0;
  async function refresh(){
    if(reading||sending.size||stale)return;
    const start=serial;
    reading=true;
    try{
      const info=await request({mode:"listLineups",viewer});
      if(start!==serial||!info?.ok||info.viewer!==viewer)return;
      const current=records(info);
      if(info.roster!==shared.roster){stale=true;notify(null,false);return;}
      const prior=rows;
      rows=current;
      for(const key of new Set([...prior.keys(),...rows.keys(),...pending.keys()])){
        const p=pending.get(key),row=rows.get(key);
        if(p){
          if(equal(p.draft,row?.draft)){
            pending.delete(key);failed.delete(key);clear(key,p);
            notices.set(key,"Shared copy confirmed.");
            notify(key,true);
          }else{
            if(p.revision!==rev(row))notices.set(key,conflict);
            notify(key,false);
          }
        }else if(rev(prior.get(key))!==rev(row)){
          local.delete(key);
          notices.set(key,row?.draft?"Updated by another planner. Latest shared lineup loaded.":"This lineup was cleared by another planner.");
          notify(key,true);
        }
      }
    }catch{
      warning="Couldn’t check the latest lineups. Reload saved replies to check your access.";
      notify(null,false);
    }finally{reading=false;}
  }
  async function send(key) {
    if(sending.has(key)||failed.has(key)||stale)return;
    const p=pending.get(key);
    if(!p)return;
    const {draft,revision,roster}=p;
    serial++;
    sending.add(key);
    let reread=false;
    try{
      const ack=await request({mode:"saveLineup",viewer,key,draft,revision,roster});
      if(!ack?.ok||ack.key!==key||ack.viewer!==viewer||!ack.revision||ack.revision===revision||
          !Number.isSafeInteger(ack.updated))throw Error();
      rows.set(key,{key,draft,revision:ack.revision,updated:ack.updated});
      if(draft===p.draft){
        pending.delete(key);
        clear(key,p);
        notices.set(key,draft?"Saved to Olympus · "+new Date(ack.updated*1000).toLocaleTimeString():"Shared lineup cleared.");
      }else{
        p.revision=ack.revision;
        p.base=draft;
        stage(key,p);
      }
    }catch(e){
      failed.add(key);
      notices.set(key,e.data?.error==="lineup_capacity"?"Lineup limit reached. Older drafts expire after 35 days.":
        e.status===403?"Reopen the poll with your invited account.":e.status===409?conflict:offline);
      reread=e.status===409;
    }finally{
      sending.delete(key);
      serial++;
      if(!failed.has(key)&&pending.has(key))void send(key);
      else notify(key,!draft&&!failed.has(key));
      if(reread)void refresh();
    }
  }
  function queue(key,draft){
    const row=rows.get(key);
    let p=pending.get(key);
    if(!p){
      p={key,base:row?.draft??null,revision:rev(row),roster:shared.roster,token:crypto.randomUUID()};
      pending.set(key,p);
    }
    if(stale){failed.add(key);notices.set(key,changed);}
    p.updated=now();
    p.draft=draft;
    stage(key,p);
    local.delete(key);
    if(!failed.has(key))notices.set(key,"Saving to Olympus…");
    void send(key);
    return {ok:true};
  }
  return {
    list,read,refresh,
    subscribe(fn){notify=fn;},
    get warning(){return warning||legacy.warning;},
    note(key){
      if(stale)return changed;
      if(pending.has(key)&&pending.get(key).roster!==shared.roster)return review;
      if(local.has(key)&&!rows.has(key)&&!pending.has(key))return "Private browser draft. Share it explicitly or edit to save it to Olympus.";
      return notices.get(key)||"";
    },
    options(key){
      const p=pending.get(key),row=rows.get(key);
      const blocked=!!p&&failed.has(key);
      const fresh=blocked&&!stale&&p.roster===shared.roster;
      const raced=blocked&&p.revision!==rev(row);
      return {revision:rev(row),busy:sending.has(key),blocked,raced,stale,review:blocked&&!raced&&!fresh&&!stale&&!!p.draft,local:local.has(key)&&!row&&!p,retry:fresh&&!raced,
        canMerge:fresh&&raced&&!!combine402(p.base,p.draft,row?.draft),current:row?.draft,pending:p?.draft};
    },
    targets(key){return (pending.get(key)?.draft??rows.get(key)?.draft)?.targets;},
    save(key,draft){
      const raw=compact(draft);
      if(!valid(raw,windowInfo(key).size))return {ok:false,warning:"Check player roles and targets before saving."};
      return queue(key,raw);
    },
    remove(key,expected){
      if(expected!==undefined&&(expected!==rev(rows.get(key))||pending.has(key)))
        return {ok:false,warning:conflict};
      if(!rows.has(key)&&!pending.has(key)){
        const result=legacy.remove(key);
        if(result.ok)local.delete(key);
        return result;
      }
      return queue(key,null);
    },
    adopt(key,draft){
      if(!this.options(key).review)return;
      const raw=compact(draft);
      if(!valid(raw,windowInfo(key).size))return;
      pending.get(key).roster=shared.roster;
      failed.delete(key);
      queue(key,raw);
      notify(key,false);
    },
    retry(key){
      if(!this.options(key).retry)return;
      failed.delete(key);
      queue(key,pending.get(key).draft);
      notify(key,false);
    },
    merge(key){
      if(!this.options(key).canMerge)return;
      const p=pending.get(key),remote=rows.get(key);
      const merged=combine402(p.base,p.draft,remote.draft);
      if(!merged)return;
      failed.delete(key);
      p.base=remote.draft;
      p.revision=rev(remote);
      queue(key,merged);
      notify(key,true);
    },
    discard(key){
      const p=pending.get(key);
      if(!p||sending.has(key))return;
      pending.delete(key);failed.delete(key);clear(key,p);
      notices.delete(key);
      notify(key,true);
    }
  };
}
