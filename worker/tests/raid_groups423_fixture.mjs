import worker from '../src/index';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {saveGroupPlan423} from '../src/raid-group-store423';
import {provision} from './qualification_runtime_test.mjs';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,VERIFY_APP_ID} from '../src/forever-discord';
import {CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233';

const owner='800000000000000761',leader='800000000000000762',assistant='800000000000000763';
const thread='800000000000042309',raid='groups423'.padEnd(22,'a'),other='other423'.padEnd(22,'a');
const site='https://guild.example',hex=b=>[...new Uint8Array(b)].map(n=>n.toString(16).padStart(2,'0')).join('');
const player=n=>String(800000000000004200n+BigInt(n)),name=n=>'Raider '+String(n).padStart(2,'0');
const parts=x=>x.components.flatMap(r=>r.components);
const has=(x,label)=>parts(x).some(c=>c.label===label||c.placeholder===label);
function control(x,label) {
  const c=parts(x).find(c=>c.label===label||c.placeholder===label);
  if(!c)throw Error('Missing '+label+' in '+JSON.stringify([x.content,parts(x).map(b=>b.label||b.placeholder)]));
  return c;
}
const option=(x,picker,n)=>control(x,picker).options.find(o=>o.label.includes(name(n)))?.value;
const open='Manage groups',choose='Choose a confirmed raider',move='Choose a destination',swap='Choose a swap partner';

export default {async fetch(_request,{DB},ctx) {
  const cfg=await provision(DB),db=cfg.DB,at=Math.floor(Date.now()/1000),start=at+96000;
  const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const env={...cfg,DB,GUILD_ID:ASMONGOLD_ID,SITE_GUILD_ID:ASMONGOLD_ID,INTROS_GUILD_ID:ASMONGOLD_ID,
    INTROS_CHANNELS:'raid-signups=800000000000000789',SITE_ADMINS:owner,FOREVER_RAID_CHANNEL_ID:FOREVER_RAID_CHANNEL,
    DISCORD_APP_ID:VERIFY_APP_ID,DISCORD_CLIENT_SECRET:'local-groups-only',
    CF_VERSION_METADATA:{id:'11111111-2222-3333-4444-555555555555',tag:'raid-groups-423',timestamp:new Date().toISOString()},
    DISCORD_PUBLIC_KEY:hex(await crypto.subtle.exportKey('raw',keys.publicKey)),COMMUNITY_FEATURES:'events,attendance',
    EVENT_DISCORD_DELIVERY:'on',CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,
      profile:CANONICAL_PROFILE233,guildId:ASMONGOLD_ID,ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
  const checks=[],check=(label,ok)=>{if(!ok)throw Error(label);checks.push(label);};
  // Use the website's actual session, read and save routes to prove both directions.
  const login=await worker.fetch(new Request(site+'/auth/login'),env,ctx);
  const state=new URL(login.headers.get('Location')).searchParams.get('state');
  const auth=await worker.fetch(new Request(site+'/auth/callback?code=fixture-groups-423&state='+encodeURIComponent(state),
    {headers:{Cookie:login.headers.get('Set-Cookie').split(';')[0]}}),env,ctx);
  const cookie=auth.headers.getSetCookie().find(c=>c.startsWith('__Host-olg='))?.split(';')[0];
  if(auth.status!==303||!cookie)throw Error('Local login failed: '+auth.status);
  async function web(body) {
    const r=await worker.fetch(new Request(site+'/api/community/'+(body?'events/decide':'event?id='+raid),
      {method:body?'POST':'GET',headers:{Cookie:cookie,Origin:site,'X-Olympus':'2','Content-Type':'application/json'},
       body:body?JSON.stringify(body):undefined}),env,ctx);
    const data=await r.json();
    if(r.status!==200)throw Error('Group website '+r.status+' '+JSON.stringify(data).slice(0,160));
    return data;
  }
  const place=(snapshot,n,groupNumber)=>({ref:snapshot.groupSeats.find(s=>s.displayName===name(n)).ref,groupNumber});
  const saveWeb=(snapshot,groups)=>web({eventId:raid,revision:snapshot.event.revision,signupGeneration:snapshot.event.signupGeneration,groups});
  const people=[[owner,'Organizer'],[leader,'Leader'],[assistant,'Assistant'],
    ...Array.from({length:30},(_,i)=>[player(i+1),name(i+1)])];
  const rows=people.flatMap(([id,label])=>[
    db.prepare('INSERT OR IGNORE INTO members(discord_id,username) VALUES(?1,?2)').bind(id,label),
    db.prepare('INSERT OR IGNORE INTO site_users(discord_id,username,first_login,last_login,in_server) VALUES(?1,?2,?3,?3,1)').bind(id,label,at),
    db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at) VALUES(?1,?2,?3,'member',?4,?4)").bind(label.toLowerCase(),label,id,at),
    db.prepare("INSERT OR IGNORE INTO community_refs(discord_id,ref,created_at) VALUES(?1,?2,?3)").bind(id,'grp423'.padEnd(16,'_')+id.slice(-6),at)
  ]);
  while(rows.length)await db.batch(rows.splice(0,25));
  const grant=(id,fields)=>db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?1,'updated',?2,?3,?4)")
    .bind(raid,id,at,JSON.stringify(fields));
  const appointed=['raidAssistant373',1,'date'];
  const receipt={state:'posted',due:at-1,starts:start,revision:1,retain:at+300000,
    nonce:'forum423'.padEnd(22,'a'),token:'local',proof:'local',threadId:thread,messageId:thread};
  await db.batch([
    ...[raid,other].map((event,n)=>db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,capacity,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,?2,?3,60,?3+3600,40,?4,?5,?5,?6)")
      .bind(event,'Groups '+n,start+n*7200,owner,at,at+300000)),
    grant(leader,['raidLead381']),grant(leader,appointed),grant(assistant,appointed),
    db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,?3)").bind('raid-forum342:'+raid,JSON.stringify(receipt),at)
  ]);
  let seq=0;
  async function click(id,c,value,flags=64) {
    const key=++seq;
    const i={type:3,id:String(900000000000042300n+BigInt(key)),token:'fixture-groups-423-'+key,
      application_id:VERIFY_APP_ID,guild_id:OLYMPUS_FOREVER_ID,channel_id:thread,
      member:{user:{id,username:people.find(r=>r[0]===id)[1]},roles:[]},
      message:{id:flags?'800000000000042311':thread,flags,channel_id:thread},
      data:{component_type:c.type,custom_id:c.custom_id,values:value===undefined?undefined:[value]}};
    const body=JSON.stringify(i),ts=String(Math.floor(Date.now()/1000)),pending=[];
    const sig=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(ts+body)));
    const response=await worker.fetch(new Request('https://verify.example/interactions',{method:'POST',body,
      headers:{'Content-Type':'application/json','X-Signature-Timestamp':ts,'X-Signature-Ed25519':sig}}),
      env,{waitUntil(p){pending.push(p);}});
    const result=await response.json();
    await Promise.all(pending);
    if(!(result.type===5&&result.data.flags===64||flags===64&&result.type===6))throw Error('Private reply missing '+JSON.stringify(result));
    const answer=await (await fetch('https://discord.com/__fixture/reply/'+key)).json();
    if(!answer)throw Error('No private reply '+key);
    return answer;
  }
  const forum=id=>click(id,{type:2,custom_id:'r222:signup381:'+raid+':1:view'},undefined,0);
  const detail=(id,event=raid)=>click(id,{type:2,custom_id:['r222',id,at+145,'event',event,1,1].join(':')});
  const roster=async (id,event=raid)=>click(id,control(await detail(id,event),'View roster'));
  const card=await forum(assistant);
  const first=await click(assistant,control(card,open));
  check('the real signup card opens an empty private editor with no choices or save', card.components.length<=3&&!has(first,choose)&&!has(first,'Save move')&&
    /confirm/i.test(JSON.stringify(first))&&!(await web()).groupSeats.length);
  check('ordinary members and assistants on a different date have no editor',
    !has(await forum(player(1)),open)&&!has(await roster(assistant,other),open));
  // 26 confirmed seats force a second page. Never expose a provisional offer,
  // an old reply, a waitlist entry or a retiring account as a movable raider.
  await db.batch([
    ...Array.from({length:30},(_,i)=>db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,decision,decision_revision,rsvp_starts_at,updated_at,raid_role) VALUES(?1,?2,?3,?4,2,?5,?6,'damage')")
      .bind(raid,player(i+1),i===26?'tentative':'yes',i===27?'bench':'accepted',i===28?start-900:start,at)),
    db.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at) VALUES(?1,?2,'retiring',1,?3,?3)").bind(player(30),'b'.repeat(32),at),
    db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,note,revision) VALUES(?1,?2,'priest','holy','Never share this note',1)").bind(raid,player(1))
  ]);
  const snapshot=async()=>JSON.stringify((await db.prepare("SELECT * FROM community_event_signups WHERE event_id=?1 ORDER BY discord_id").bind(raid).all()).results);
  const before=await snapshot(),initial=await web();
  const generation=()=>db.prepare('SELECT signup_generation FROM community_events WHERE id=?').bind(raid).first('signup_generation');
  const group=(page,n)=>page.groupSeats.find(s=>s.displayName===name(n)).groupNumber;
  check('the website sees only 26 accepted current replies',initial.groupSeats.length===26&&initial.event.canEditGroups);
  await saveWeb(initial,Array.from({length:10},(_,i)=>place(initial,i+1,i<5?1:2)));
  const seeded=await web(),version=seeded.event.signupGeneration;
  const list=async id=>click(id,control(await roster(id),open));
  const select=async (id,page,n)=>{
    if(option(page,choose,n)===undefined&&has(page,'Next'))page=await click(id,control(page,'Next'));
    const value=option(page,choose,n);
    if(value===undefined)throw Error('Missing raider '+n+' on '+JSON.stringify(control(page,choose).options.map(o=>o.label)));
    return click(id,control(page,choose),value);
  };
  const current=await list(assistant),next=await click(assistant,control(current,'Next'));
  const all=[current,next].flatMap(page=>control(page,choose).options.map(o=>o.label));
  check('assistant pages through every confirmed raider exactly once with private notes and held replies omitted',
    all.length===26&&new Set(all).size===26&&all.every(x=>!/(27|28|29|30)\b/.test(x))&&
    has(next,'Previous')&&!has(next,'Next')&&!JSON.stringify([current,next]).includes('Never share this note'));
  const raider=await select(assistant,current,11);
  const destinations=control(raider,move);
  check('website placements make both full groups unavailable as move destinations',
    !destinations.options.some(o=>['0','1','2'].includes(o.value))&&destinations.options.some(o=>o.value==='3'));
  const preview=await click(assistant,destinations,'3'),confirm=control(preview,'Save move');
  await click(leader,confirm);
  await click(assistant,confirm,undefined,0);
  await click(assistant,{...confirm,custom_id:confirm.custom_id.replace(/.$/,last=>last==='a'?'b':'a')});
  check('previews, copied user controls and a public replay write nothing',await generation()===version);
  await saveWeb(seeded,[place(seeded,12,4)]);
  await click(assistant,confirm);
  const stale=await web();
  check('a simultaneous website edit invalidates the stale Discord confirmation',
    group(stale,11)===null&&group(stale,12)===4&&stale.event.signupGeneration===version+1);
  const backend={...env,DB:db};
  const actor=await captureGuildActor219(backend,{type:2,guild_id:OLYMPUS_FOREVER_ID,application_id:VERIFY_APP_ID,
    data:{name:'raid'},member:{user:{id:assistant,username:'Assistant'},roles:[]}},at,at);
  const attempt=(groups,until)=>saveGroupPlan423(backend,actor,raid,1,version+1,groups,until);
  check('the shared writer refuses an expired confirmation, a sixth member and a mixed invalid swap as one unit',
    !await attempt([place(stale,11,3)],at-1)&&!await attempt([place(stale,11,1)])&&
    !await attempt([place(stale,11,3),{ref:'x'.repeat(22),groupNumber:4}])&&await generation()===version+1);
  const reviewMove=async (id,n,groupTo)=>{
    const selected=await select(id,await list(id),n);
    const choices=control(selected,move),dest=choices.options.find(o=>o.value===String(groupTo));
    if(!dest)throw Error('Destination missing '+groupTo);
    return click(id,choices,dest.value);
  };
  const ready=await reviewMove(leader,11,3),save=control(ready,'Save move');
  await click(leader,save);
  await click(leader,save);
  const moved=await web();
  check('the selected raid leader can move a confirmed raider once and the website sees it',
    group(moved,11)===3&&moved.event.signupGeneration===version+2);
  const main=await list(assistant),pick=await select(assistant,main,1);
  const partners=await click(assistant,control(pick,'More raiders'));
  check('the final swap partner is reachable on page two and the first page refuses its selection',
    has(partners,'Previous raiders')&&control(partners,swap).options.length===1&&
    !has(await click(assistant,control(pick,swap),control(partners,swap).options[0].value),'Save swap'));
  const swapWith=option(pick,swap,6);
  if(swapWith===undefined)throw Error('Missing swap partner');
  const review=await click(assistant,control(pick,swap),swapWith);
  check('the assistant can review a swap without changing the roster',has(review,'Save swap')&&await generation()===version+2);
  await click(assistant,control(review,'Save swap'));
  const swapped=await web();
  check('the website sees both halves of an atomic Discord swap across two full groups',
    group(swapped,1)===2&&group(swapped,6)===1&&swapped.event.signupGeneration===version+3);
  const assign=control(await reviewMove(owner,13,3),'Save move');
  await click(owner,assign);
  const removeChoice=control(await reviewMove(owner,13,0),'Remove from group');
  await click(owner,removeChoice);
  const ungrouped=await web();
  check('unassigning preserves the confirmed seat',group(ungrouped,13)===null&&ungrouped.event.signupGeneration===version+5);
  const revoked=control(await reviewMove(assistant,14,3),'Save move');
  await grant(assistant,['raidAssistant373',0]).run();
  await click(assistant,revoked);
  check('revocation after review rejects the write',await generation()===version+5&&!has(await roster(assistant),open));
  const audit=await db.prepare("SELECT actor FROM audit WHERE subject=? AND action='community.raid_groups' ORDER BY rowid").bind(raid).all();
  check('successful edits record the editor and never modify an RSVP, offer or attendance',
    JSON.stringify(audit.results.map(r=>r.actor))===JSON.stringify([owner,owner,leader,assistant,owner,owner])&&
    before===await snapshot()&&!await db.prepare('SELECT 1 FROM community_event_attendance').first());
  return Response.json({calls:seq,checks});
}};
