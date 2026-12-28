import {captureGuildActor219} from '../src/guild-command-authority219';
import {CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {availabilityButton331} from '../src/raid-availability331';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,VERIFY_APP_ID} from '../src/forever-discord';

export async function checkAvailability331(base,check,organizer,regular){
 const cfg={...base,GUILD_ID:ASMONGOLD_ID,SITE_GUILD_ID:ASMONGOLD_ID,INTROS_GUILD_ID:ASMONGOLD_ID,INTROS_CHANNELS:'raid-signups=800000000000000789',SITE_ADMINS:organizer,
  FOREVER_RAID_CHANNEL_ID:FOREVER_RAID_CHANNEL,DISCORD_APP_ID:VERIFY_APP_ID,DISCORD_BOT_TOKEN:'local-poll-fixture',
  CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:ASMONGOLD_ID,ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
 const old=await base.DB.prepare('SELECT guid,verified_at FROM characters WHERE discord_id IN(?1,?2)').bind(organizer,regular).all();
 const at=Math.floor(Date.now()/1000),channel=FOREVER_RAID_CHANNEL;
 await base.DB.prepare('UPDATE characters SET verified_at=?1 WHERE discord_id IN(?2,?3)').bind(at,organizer,regular).run();
 const fixture=async(action,who='',choices=[])=> (await fetch('https://discord.com/__fixture/availability',{headers:{Authorization:'Bot local-poll-fixture',action,'fixture-voter':who,'fixture-choices':JSON.stringify(choices)}})).json();
 const permissions=String((1n<<10n)|(1n<<11n)|(1n<<16n)|(1n<<49n));
 const interaction=(type,id,data)=>({type,id:'800000000000000009',data,guild_id:OLYMPUS_FOREVER_ID,channel_id:channel,app_permissions:permissions,member:{user:{id,username:'fixture'},roles:[]}});
 const actor=id=>captureGuildActor219(cfg,interaction(2,id,{name:'raid'}),at,at);
 const a=await actor(organizer),b=await actor(regular);
 const clicked=(u,id)=>interaction(3,u.id,{custom_id:id,component_type:2});
 const run=async(u,i)=>{const v=await raidHub222(cfg,u,i);assertGuildAnswer219(v);return v;};
 const click=(u,id)=>run(u,clicked(u,id));
 const button=(view,label)=>view.components.flatMap(r=>r.components).find(c=>c.label===label)?.custom_id;
 const open=u=>click(u,availabilityButton331(u).custom_id);
 const track=async(u,label)=>click(u,button(await open(u),label));
 const modal=(u,id)=>raidModal222(clicked(u,id),u).data.custom_id;
 const form=(u,id,fields)=>interaction(5,u.id,{custom_id:id,components:Object.entries(fields).map(([custom_id,value])=>({type:1,components:[{type:4,custom_id,value}]}))});
 const rejected=async(work)=>{try{await work();return false;}catch{return true;}};
 const first=await track(a,'Progression'),plain=await track(b,'Progression');
 const submit=modal(a,button(first,'Propose dates…'));
 const date=n=>new Date((at+86400*n)*1000).toISOString().slice(0,16).replace('T',' ');
 const f={dates:date(3)+'\n'+date(5),hours:'12',consent:'PUBLISH'};
 const attempt=(v=f,changes={})=>run(a,{...form(a,submit,v),...changes});
 const wrongChannel=await run(a,{...clicked(a,availabilityButton331(a).custom_id),channel_id:'800000000000000201'});
 check('raid availability exposes only its current venue; a nonorganizer cannot publish or use an organizer control',
   wrongChannel.content.includes(channel)&&!button(plain,'Propose dates…')&&await rejected(()=>run(b,form(b,submit.replace(a.id,b.id),f))));
 const tooMany=Array.from({length:11},(_,n)=>date(3+n)).join('\n');
 const mayPostTextOnly=String(BigInt(permissions)&~(1n<<49n));
 const held=await Promise.all([rejected(()=>attempt({...f,consent:'no'})),rejected(()=>attempt({...f,dates:date(3)+'\n'+date(3)})),rejected(()=>attempt({...f,dates:tooMany})),rejected(()=>attempt(f,{app_permissions:mayPostTextOnly}))]);
 check('poll creation holds missing SEND_POLLS, unconfirmed publication, duplicate times and excessive options before any channel effect',held.every(Boolean)&&(await fixture('stats')).sequence===0);
 const send=await Promise.allSettled([attempt(),attempt()]);
 const result=await fixture('stats');
 check('concurrent verified organizer submissions claim a single native multi-select poll and cannot duplicate its channel post',
   send.filter(s=>s.status==='fulfilled'&&s.value.content.includes(result.last)).length===1&&result.sequence===1);
 await fixture('vote','first',[2,9]);await fixture('vote','second',[2]);await fixture('vote','first',[9]);
 const totals=await track(b,'Progression');
 await fixture('withdraw','first');
 const after=await track(b,'Progression');
 await fixture('noresults');const missing=await track(a,'Progression');await fixture('normal');
 check('Discord-owned vote changes and withdrawal are reflected in distinct answer counts and absent result data stays unknown',
   (totals.content.match(/ · 1/g)||[]).length===2&&after.content.includes(' · 0')&&after.content.includes(' · 1')&&missing.content.includes('unavailable')&&!missing.content.includes(' · 0'));
 const farm=await track(a,'Farm'),farmSubmit=modal(a,button(farm,'Propose dates…'));
 await fixture('lost');const unknown=await run(a,form(a,farmSubmit,f));await fixture('normal');
 const receipt=await fixture('stats'),find=modal(a,button(unknown,'Recover original poll…'));
 const recovery=()=>run(a,form(a,find,{message:receipt.last}));
 await fixture('spoof');const differentAuthor=await rejected(recovery);
 await fixture('mismatch');const wrongAnswers=await rejected(recovery);
 await fixture('normal');const recovered=await recovery();
 check('lost poll response is held without resending; exact reference, bot author, channel and original choices are required to recover it',
    unknown.content.includes('uncertain')&&differentAuthor&&wrongAnswers&&recovered.content.includes(receipt.last)&&await rejected(()=>run(a,form(a,farmSubmit,f)))&&(await fixture('stats')).sequence===2);
 await fixture('vote','third',[9]);
 await fixture('final');const closed=await track(a,'Progression');
 check('only final provider results release a planning slot, stale submission cannot publish a replacement',
   closed.content.includes('Final totals')&&!!button(closed,'Propose dates…')&&await rejected(()=>attempt())&&(await fixture('stats')).sequence===2);
 const picker=view=>(view.components??[]).flatMap(r=>r.components).find(c=>c.placeholder==='Draft a raid from a winning date');
 const select=(user,c,ts)=>run(user,interaction(3,user.id,{component_type:3,custom_id:c,values:[ts]}));
 const menu=picker(closed),future=menu.options.map(v=>v.value);
 const unrelated=String(Number(future[0])+600);
 check('only organizers see private drafts for future winning dates, including every tied choice',!picker(totals)&&!picker(await track(b,'Progression'))&&
   future.length===2&&menu.options.every(x=>x.description.includes('Tied'))&&await rejected(()=>select(b,menu.custom_id.replace(a.id,b.id),future[0]))&&
   await rejected(()=>select(a,menu.custom_id,unrelated)));
 const previews=await Promise.all(future.map(ts=>select(a,menu.custom_id,ts)));
 check('choosing a tied date previews it in local Discord time and UTC without scheduling or copying votes',previews.every((v,i)=>v.content.includes('<t:'+future[i]+':F>')&&v.content.includes('UTC')&&v.content.includes('tied'))&&
   (await base.DB.prepare("SELECT COUNT(*) n FROM community_events WHERE title='Final poll raid'").first()).n===0);
 const forms=previews.map(v=>modal(a,button(v,'Schedule selected date…')));
 const submitDate=(idx,consent='SCHEDULE')=>run(a,{...form(a,forms[idx],{title:'Final poll raid',minutes:'120',capacity:'20',details:'Meet outside.',consent}),id:'80000000000003360'+idx});
 await fixture('noresults');const unavailable=await rejected(()=>submitDate(0));await fixture('novotes');
 const empty=await track(a,'Progression'),zeroHeld=await rejected(()=>submitDate(1));
 await fixture('normal');
 check('missing/zero final votes and missing confirmation cannot schedule a raid',unavailable&&zeroHeld&&!picker(empty)&&empty.content.includes('Nobody voted')&&await rejected(()=>submitDate(0,'NO')));
 const choices=await Promise.allSettled([submitDate(0),submitDate(1)]);
 const scheduled=await base.DB.prepare("SELECT id,starts_at FROM community_events WHERE title='Final poll raid'").all();
 const event=scheduled.results[0],status=await track(a,'Progression'),stale=await submitDate(0);
 check('two conflicting organizer confirmations schedule one event and create no signup, message or reminder; custody survives another interaction',
   choices.some(found=>found.status==='fulfilled')&&scheduled.results.length===1&&future.includes(String(event.starts_at))&&status.content.includes(event.id)&&
   !picker(status)&&stale.content.includes(event.id)&&(await fixture('stats')).sequence===2&&
   (await base.DB.prepare('SELECT COUNT(*) n FROM community_event_signups WHERE event_id=?').bind(event.id).first()).n===0);
 const rows=await base.DB.prepare("SELECT key,value,updated_by FROM site_settings WHERE key LIKE 'raid-availability331:%'").all();
 check('poll custody contains only the bounded tracks and no voter, organizer or response histories',
   rows.results.length===2&&rows.results.every(r=>!r.updated_by&&!r.value.includes(regular)&&!r.value.includes(organizer)&&!r.value.includes('count')&&!r.value.includes('voter')));
 const previous=await track(a,'Farm'),oldMenu=picker(previous);
 const draft=await select(a,oldMenu.custom_id,oldMenu.options[0].value);
 const oldConfirm=modal(a,button(draft,'Schedule selected date…'));
 const confirm=()=>run(a,form(a,oldConfirm,{title:'Held outdated date',minutes:'120',capacity:'20',details:'Meet outside.',consent:'SCHEDULE'}));
 const priorAdmins=cfg.SITE_ADMINS;cfg.SITE_ADMINS='';
 let lostStaff;try{lostStaff=await rejected(confirm);}finally{cfg.SITE_ADMINS=priorAdmins;}
 const newPoll=modal(a,button(previous,'Propose dates…'));
 await run(a,form(a,newPoll,f));
 check('expired organizer authority or a newer poll on the same track invalidates the unconfirmed private draft',
   lostStaff&&await rejected(confirm)&&(await base.DB.prepare("SELECT COUNT(*) n FROM community_events WHERE title='Held outdated date'").first()).n===0);
 await base.DB.prepare("DELETE FROM site_settings WHERE key='raid-forum342:'||?").bind(event.id).run();
 for(const r of old.results)await base.DB.prepare('UPDATE characters SET verified_at=?2 WHERE guid=?1').bind(r.guid,r.verified_at).run();
}
