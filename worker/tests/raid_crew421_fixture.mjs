import worker from '../src/index';
import {provision} from './qualification_runtime_test.mjs';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,VERIFY_APP_ID} from '../src/forever-discord';
import {CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233';

const owner='800000000000000761',leader='800000000000000762',assist='800000000000000763';
const future='crew421'.padEnd(22,'a'),other='private421'.padEnd(22,'a');
const old=['first421','second421'].map(e=>e.padEnd(22,'a'));
const hex=b=>[...new Uint8Array(b)].map(n=>n.toString(16).padStart(2,'0')).join('');
const getReply=async()=> (await fetch('https://discord.com/__fixture/crew421')).json();
const posts=async()=> (await fetch('https://discord.com/__fixture/moves416')).json();
const parts=x=>x.components.flatMap(r=>r.components);
const get=(x,name)=>{
  const c=parts(x).find(c=>c.label===name||c.placeholder===name);
  if(!c)throw Error('Missing '+name+' in '+JSON.stringify([x.content,x.embeds,parts(x).map(c=>c.label||c.placeholder)]).slice(0,680));
  return c;
};
const has=(x,name)=>parts(x).some(c=>c.label===name||c.placeholder===name);
export default {async fetch(_request,{DB}){
  const cfg=await provision(DB),db=cfg.DB,at=Math.floor(Date.now()/1000);
  const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const env={...cfg,DB,GUILD_ID:ASMONGOLD_ID,SITE_GUILD_ID:ASMONGOLD_ID,INTROS_GUILD_ID:ASMONGOLD_ID,
    INTROS_CHANNELS:'raid-signups=800000000000000789',SITE_ADMINS:owner,FOREVER_RAID_CHANNEL_ID:FOREVER_RAID_CHANNEL,DISCORD_APP_ID:VERIFY_APP_ID,
    DISCORD_PUBLIC_KEY:hex(await crypto.subtle.exportKey('raw',keys.publicKey)),COMMUNITY_FEATURES:'events,attendance',
    EVENT_DISCORD_DELIVERY:'on',CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,
      profile:CANONICAL_PROFILE233,guildId:ASMONGOLD_ID,ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
  const checks=[],check=(label,ok)=>{if(!ok)throw Error(label);checks.push(label);};
  const ids=Array.from({length:27},(_,n)=>String(800000000000000801n+BigInt(n)));
  const persons=[[owner,'Creator'],[leader,'Leader'],[assist,'Assistant'],...ids.map((id,n)=>[id,'Player '+String(n+1).padStart(2,'0')])];
  const rows=persons.flatMap(([id,name])=>[
    db.prepare('INSERT INTO members(discord_id,username) VALUES(?1,?2)').bind(id,name),
    db.prepare('INSERT INTO site_users(discord_id,username,first_login,last_login,in_server) VALUES(?1,?2,?3,?3,1)').bind(id,name,at),
    db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at) VALUES(?1,?2,?3,'member',?4,?4)").bind(name.toLowerCase(),name,id,at)
  ]);
  while(rows.length)await db.batch(rows.splice(0,25));
  const when=[at+86400,at+7200,at-86400,at-7200];
  await db.batch([future,other,...old].map((event,n)=>db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,?2,?3,60,?3+3600,?4,?5,?5,?6)")
    .bind(event,'Hyjal '+n,when[n],owner,at-90000,at+300000)));
  const signup=(n,id)=>db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at) VALUES(?1,?2,'yes',?3,?4)")
    .bind(old[n],id,when[n+2],when[n+2]-3600);
  const attended=(n,id)=>db.prepare("INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_by,recorded_at) VALUES(?1,?2,'present',?3,?4)")
    .bind(old[n],id,owner,when[n+2]+1000);
  await db.batch([attended(0,ids[0]),attended(1,ids[0]),attended(1,ids[1]),...ids.slice(2).map(x=>signup(1,x))]);
  const history=async()=>JSON.stringify(await Promise.all(['community_event_signups','community_event_attendance'].map(
    table=>db.prepare('SELECT * FROM '+table+' ORDER BY event_id,discord_id').all().then(x=>x.results))));
  const before=await history();
  let seq=0;
  const click=async(id,c,values,flags=64)=>{
    const i={type:3,id:String(900000000000042000n+BigInt(++seq)),token:'fixture-crew-421-private-'+seq,
      application_id:VERIFY_APP_ID,guild_id:OLYMPUS_FOREVER_ID,channel_id:FOREVER_RAID_CHANNEL,
      member:{user:{id,username:persons.find(r=>r[0]===id)[1]},roles:[]},
      message:{id:'800000000000042011',flags,channel_id:FOREVER_RAID_CHANNEL},
      data:{component_type:c.type,custom_id:c.custom_id,values}};
    const body=JSON.stringify(i),ts=String(Math.floor(Date.now()/1000)),pending=[];
    const sig=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(ts+body)));
    const response=await worker.fetch(new Request('https://verify.example/interactions',{method:'POST',body,
      headers:{'Content-Type':'application/json','X-Signature-Timestamp':ts,'X-Signature-Ed25519':sig}}),
      env,{waitUntil(p){pending.push(p);}});
    const result=await response.json();
    await Promise.all(pending);
    if(![5,6].includes(result.type))throw Error('No deferred response: '+JSON.stringify(result).slice(0,200));
    return getReply();
  };
  const menu=(id,event=future)=>click(id,{type:2,custom_id:['r222',id,at+145,'manage',event,1,1].join(':')});
  const view=(id,event=future)=>click(id,{type:2,custom_id:['r222',id,at+145,'event',event,1,1].join(':')});
  const first=await menu(owner);
  const expected=['Manage groups','Leader & assistants','Invite past raiders','Assignments & waitlist','One reminder…','Record attendance',
    'Lock attendance…','Recurring series','Edit event…','Cancel event…','Announcement','Signup deadline…','Export roster (.csv)',
    'Close signups now','Signup post','Event details','View roster','Composition & history','Raid operations'];
  for(const label of expected)get(first,label);
  check('all organizer actions and navigation fit five rows together',first.components.length===5&&parts(first).length===expected.length);
  const team=await click(owner,get(first,'Leader & assistants'));
  const choose=get(team,'Choose a verified raid leader');
  const bad=await click(owner,choose,[assist]);
  check('ordinary raider cannot be made leader',!has(bad,'Make raid leader'));
  const ready=await click(owner,choose,[leader]);
  const save=get(ready,'Make raid leader');
  check('no leader change before confirmation',!has(await view(leader),'Edit event…'));
  await click(owner,save,undefined,0);
  await click(leader,save);
  check('public or copied confirmation cannot delegate',!has(await view(leader),'Edit event…'));
  const changed=await click(owner,save);
  check('organizer and chosen leader keep date-scoped editing',JSON.stringify(changed).includes('Saved.')&&
    has(await view(leader),'Edit event…')&&has(await view(owner),'Edit event…')&&!has(await view(leader,other),'Edit event…'));
  const series='active421'.padEnd(22,'a');
  const repeat=()=>db.prepare('UPDATE site_settings SET value=?1 WHERE key=?2').bind(
    JSON.stringify({status:'active',anchor:other}),'raid-series336:'+series).run();
  await db.batch([
    db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,?3)").bind(
      'raid-series336:'+series,JSON.stringify({status:'active',anchor:future}),at),
    db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?1,'updated',NULL,?2,?3)")
      .bind(future,at,JSON.stringify(['seriesMember336',series]))
  ]);
  const current=await click(leader,get(await menu(leader),'Leader & assistants'));
  check('only the organizer can reassign the leader',!has(current,'Choose a verified raid leader')&&!has(current,'Lead this raid myself'));
  const add=await click(leader,get(current,'Add an assistant'),[assist]);
  check('new appointments on an active series stay on the selected date',
    JSON.stringify(current).includes('apply to this date only')&&JSON.stringify(add).includes('apply to this date only'));
  await click(leader,get(add,'Add assistant'));
  const rights=await menu(assist);
  check('assistant has editing but cannot appoint another assistant',has(rights,'Edit event…')&&!has(rights,'Leader & assistants')&&!has(await view(assist,other),'Edit event…'));
  const reviewRemoval=async()=>click(leader,get(await click(leader,get(await menu(leader),'Leader & assistants')),'Remove an assistant'),['0']);
  const beforeRollover=await reviewRemoval();
  check('only repeating assistants are labelled on the anchor',JSON.stringify(beforeRollover).includes('Only assistants marked')&&
    !JSON.stringify(await click(leader,get(await menu(leader),'Leader & assistants'))).includes('Assist ↻'));
  await repeat();
  const invalidated=await click(leader,get(beforeRollover,'Remove assistant'));
  check('rollover during review invalidates old repeat scope',!JSON.stringify(invalidated).includes('Saved.')&&has(await view(assist),'Edit event…'));
  const stale=await click(owner,save);
  check('old reviewed roster cannot overwrite later assignments',!JSON.stringify(stale).includes('Saved.'));
  const restored=await click(owner,get(await click(owner,get(first,'Leader & assistants')),'Lead this raid myself'));
  await click(owner,get(restored,'Make raid leader'));
  check('restoring organizer leadership retires earlier delegate access only',!has(await view(leader),'Edit event…')&&has(await view(assist),'Edit event…'));

  const currentTeam=await click(owner,get(first,'Leader & assistants'));
  const afterRollover=await click(owner,get(currentTeam,'Remove an assistant'),['0']);
  await click(owner,get(afterRollover,'Remove assistant'));
  check('organizer revokes access after reviewing a single date',JSON.stringify(afterRollover).includes('Only this date changes.')&&
    !has(await view(assist),'Edit event…'));
  const historyButton=get(first,'Invite past raiders'),source=await click(owner,historyButton);
  const past=get(source,'Choose up to 12 past raids');
  const picks=await click(owner,past,['0','1']);
  const picker='Choose players to preview';
  check('two prior dates default to distinct attendees',get(picks,picker).options.length===2&&
    get(picks,picker).options.every(o=>o.description==='Attended'));
  const more=await click(owner,get(picks,'Include previous signups'));
  const second=await click(owner,get(more,'Next'));
  check('optional signups span pages and no one is contacted yet',get(more,picker).max_values===25&&
    get(second,picker).options.length===2&&(await posts()).length===0);
  const pageReview=await click(owner,get(more,'Preview all 25 shown'));
  check('preview all fits exactly one Discord page and still needs a send click',has(pageReview,'Send 25 invitations')&&
    has(pageReview,'Change selection')&&(await posts()).length===0);
  const preview=await click(owner,get(more,picker),['0','2']);
  const send=get(preview,'Send 2 invitations');
  check('only individually selected names appear on the private review',JSON.stringify(preview).includes('Player 01')&&
    JSON.stringify(preview).includes('Player 03')&&!JSON.stringify(preview).includes('Player 02')&&(await posts()).length===0);
  const altered=send.custom_id.split(':');
  altered[5]=altered[5].slice(0,-1)+'3';
  await click(owner,{...send,custom_id:altered.join(':')});
  check('changed recipient mask refused without a message',(await posts()).length===0);
  const receipt=await click(owner,send);
  check('reviewed send returns results',has(receipt,'Review remaining players')&&JSON.stringify(receipt).includes('2 sent'));
  await click(owner,send);
  const messages=await posts(),payload=messages[0]?.body;
  check('single approved post with one mention per reviewed user and no replay',messages.length===1&&
    messages[0].path==='/channels/'+FOREVER_RAID_CHANNEL+'/messages'&&
    JSON.stringify(payload.allowed_mentions)===JSON.stringify({parse:[],users:[ids[0],ids[2]]})&&!payload.content.includes('@everyone'));
  check('all existing attendance and signup rows identical, no new RSVP',before===await history());
  return Response.json({ok:true,calls:seq,checks});
}};
