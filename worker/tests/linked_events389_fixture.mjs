import '../src/index.ts';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission';
import {VERIFY_APP_ID,OLYMPUS_FOREVER_ID as guild,ASMONGOLD_ID as source,FOREVER_RAID_CHANNEL as raid} from '../src/forever-discord';
import {DISCORD_BOT_OWNER_225 as actor} from '../src/discord-command-owner225';
import {calendarSignals384} from '../src/raid-series336';
import {distribute384} from '../src/event-dispatch384';
import {externalDescription387} from '../src/event-description387';
import {sign} from '../src/site-core';
import {links389} from '../src/raid-linked-config389';
import {advanceLinked389,linkedSignal389,linkedStatus389} from '../src/raid-linked389';
import {ensureNative384} from '../src/raid-native349';
import {countingD1} from './d1_statement_budget.mjs';
import {memberSiteGate} from '../src/site-access';
import {siteMemberLink} from '../src/site-return';
import {contentOf,componentsOf,hashOf} from '../src/community-event-delivery';

const january='rjSAl4fmrP4BzfrBgCzvwi',friday='rW5OoYQFUuI77e8u_TOOFQ',saturday='wgDtefn8l4WV1-sFnCa7fA';
const helper='579155972115660803',player='800000000000000391';
const creator='Sun Captain',handle='sun_captain',title='Hyjal Summit',details='Meet at the summoning stone.';
const iso=n=>new Date(n*1000).toISOString();
const key=id=>'raid-linked389:'+id,transfer=id=>'raid-tools343:transfer:'+id;
const calendar=id=>'https://olympus.roachcouncil.com/#/community/calendar/'+id;
const provider=async(command={})=>(await fetch('https://discord.com/__fixture/linked389',
  {method:'POST',body:JSON.stringify(command)})).json();
async function setup(db){
  const layout='recorded-live-pre-seal-20261017',epoch='b'.repeat(32),catalogue=JSON.parse(raidAdmissionCatalogue316(layout));
  async function batch(rows){while(rows.length)await db.batch(rows.splice(0,40).map(r=>db.prepare(r.sql)));}
  await batch([...catalogue.tables,...catalogue.indexes,{sql:catalogue.slotSQL}]);
  await db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL,epoch).run();
  await db.prepare("INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0)").run();
  await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',unixepoch())").run();
  await batch(catalogue.triggers);
  return {DB:createPrivacyWriteAdmissionDatabase(db,'writer',layout,epoch),GUILD_ID:source,SITE_GUILD_ID:source,
    PRIVACY_WRITE_ADMISSION_ENABLED:'true',PRIVACY_WRITE_ADMISSION_LAYOUT:layout,PRIVACY_WRITE_ADMISSION_EPOCH:epoch,
    DISCORD_BOT_TOKEN:'synthetic',COOKIE_SECRET:'synthetic-389',DISCORD_APP_ID:VERIFY_APP_ID,EVENT_DISCORD_DELIVERY:'on',
    COMMUNITY_FEATURES:'events',FOREVER_RAID_CHANNEL_ID:raid,INTROS_GUILD_ID:source,INTROS_CHANNELS:'raid-signups='+raid,
    SITE_HOST:'olympus.roachcouncil.com'};
}
async function run(raw){
  const meter=countingD1(raw),env=await setup(meter.native),db=env.DB,checks=[];
  const check=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};
  const sql=(q,...args)=>args.length?db.prepare(q).bind(...args):db.prepare(q);
  const due=async()=>!!(await sql('SELECT '+linkedSignal389()+' due').first('due'));
  const row=async k=>(await sql('SELECT value FROM site_settings WHERE key=?',k).first())?.value;
  const receipt=async id=>JSON.parse(await row(key(id))??'null');
  // D1's real clock cannot jump. Move the fixture's retry deadline and,
  // only for the active raid, carry its signed copy across the start time.
  const retryNow=async(id,running)=>{
    const {seal,...q}=await receipt(id);
    q.after=Math.floor(Date.now()/1000)-1;
    if(running){
      const copy=['copy',running.name,Date.parse(running.scheduled_start_time)/1000,
        Date.parse(running.scheduled_end_time)/1000,running.description];
      q.digest=await sign(env.COOKIE_SECRET,'linked-projection389',JSON.stringify([guild,id,copy]));
    }
    const replacement=await sign(env.COOKIE_SECRET,'linked-receipt389',JSON.stringify([guild,id,q]));
    await sql('UPDATE site_settings SET value=? WHERE key=?',JSON.stringify({...q,seal:replacement}),key(id)).run();
  };
  const writeSetting=(k,v)=>sql("INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())",k,JSON.stringify(v)).run();
  const rsvps=async()=>JSON.stringify((await sql("SELECT * FROM community_event_signups ORDER BY event_id,discord_id").all()).results);
  const measured=async(label,fn)=>{
    meter.start();
    const result=await fn(),log=meter.stop(),longest=Math.max(...log.map(x=>new TextEncoder().encode(x.sql).length));
    check(log.length>0&&log.length<100&&longest<100000,label+' · '+log.length+' physical D1 statements · longest SQL '+longest+' bytes');
    return result;
  };
  await sql('INSERT INTO site_users(discord_id,first_login,last_login,global_name,username) VALUES(?,0,0,?,?)',actor,creator,handle).run();
  async function seed(id){
    // Move only the three original date windows forward inside this disposable isolate.
    // D1 clock predicates and the actual provider matching code stay in force after 2027.
    const spec=links389[id],starts=Math.floor(Date.now()/1000)+86400,ends=starts+14400;
    Object.assign(spec,{starts,ends});
    const url=calendar(id),signup=spec.signup?'https://raid-helper.xyz/event/'+spec.signup:null;
    const notice=spec.notice?'https://discord.com/channels/'+guild+'/'+raid+'/'+spec.notice:null;
    await sql(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,capacity,created_by,created_at,
      updated_at,retain_until) VALUES(?1,?1,?2,?3,?4,240,?5,20,?6,1797000000,1797000000,?5+86400)`,id,title,details,starts,ends,actor).run();
    await sql(`INSERT INTO community_event_signups(event_id,discord_id,status,character_key,character_name,raid_role,rsvp_starts_at,
      updated_at,decision,decision_revision,write_nonce) VALUES(?,?,'yes','dawn','Dawn','damage',?,unixepoch(),'accepted',1,'abcdefghijklmnopqrstuv')`,
      id,player,starts).run();
    if(signup)await writeSetting(transfer(id),{data:spec.signup,starts,retain:ends+86400,nonce:'abcdefghijklmnopqrstuv'});
    const listing={id:spec.native??'900000000000000389',name:title,scheduled_start_time:iso(starts),scheduled_end_time:iso(ends),
      description:signup?[details,signup,notice].join('\n'):externalDescription387({id,community:false,creator,handle,details,duration:240,capacity:20}),
      guild_id:guild,creator_id:signup?helper:actor,creator:{id:signup?helper:actor,bot:!!signup},entity_type:3,channel_id:null,
      status:1,privacy_level:2,entity_metadata:{location:'World of Warcraft · Olympus Forever'},recurrence_rule:null,image:null};
    return {id,starts,ends,listing,url,signup,notice};
  }
  async function clear(id){
    await sql('DELETE FROM site_settings WHERE key IN (?,?,?)',key(id),transfer(id),'raid-native349:'+id).run();
    await sql('DELETE FROM community_event_signups WHERE event_id=?',id).run();
    await sql('DELETE FROM community_events WHERE id=?',id).run();
  }
  const next=(id)=>sql("UPDATE community_events SET revision=revision+1,details='New route to the moonwell.' WHERE id=?",id).run();
  const advance=()=>advanceLinked389(env);
  async function previewLinked(e){
    const link=siteMemberLink(env.SITE_HOST,'community/calendar/'+e.id);
    // Match the spacing and divider in the two scheduled weekend titles.
    const previewTitle=e.id===friday?'Fri Dec 18 · 8 PM CT · Hyjal Summit 20 · PRIME B · Leader | Workman’s Raids':
      e.id===saturday?'Sat Dec 19 · 8 PM CT · Barrow Deeps 10 · PRIME B1 · Leader | Workman’s Raids':title;
    await sql('UPDATE community_events SET title=? WHERE id=?',previewTitle,e.id).run();
    const visible=async()=>(await (await memberSiteGate(new Request(link),env,'/')).text()).includes('property="og:title" content="'+previewTitle+'"');
    check(!await visible(),'A synchronized listing alone cannot authorize public link metadata.');
    const content=contentOf({id:e.id,title:previewTitle,starts_at:e.starts,duration_min:240},{guild,channel:raid,host:env.SITE_HOST});
    const hash=await hashOf({content,components:componentsOf(e.id,1,env.SITE_HOST,false,true),allowed_mentions:{parse:[]}});
    const message=links389[e.id].notice??'900000000000000399';
    await sql(`INSERT INTO community_event_deliveries(event_id,purpose,event_revision,starts_at,guild_id,channel_id,
      message_id,frozen_content,payload_hash,op_id,claim_nonce,state,actor,actor_account_incarnation,session_version,
      created_at,updated_at,retain_until,result_code)
      SELECT ?1,'publication',1,?2,?3,?4,?5,?6,?7,?1,?1,'posted',discord_id,account_incarnation,session_version,
      unixepoch(),unixepoch(),?8,?9 FROM site_users WHERE discord_id=?10`,e.id,e.starts,guild,raid,message,content,hash,
      e.ends+86400,'published382:30.12:'+'a'.repeat(43),actor).run();
    check(await visible(),'A current approved Olympus announcement contributes the title and schedule · '+e.id);
    if(links389[e.id].signup){
      await sql("UPDATE community_event_deliveries SET message_id='900000000000000393' WHERE event_id=?",e.id).run();
      check(!await visible(),'A different notice in the same channel cannot authorize the paired preview.');
      await sql('UPDATE community_event_deliveries SET message_id=? WHERE event_id=?',message,e.id).run();
      const original=await row(transfer(e.id));
      await sql("UPDATE site_settings SET value=json_set(value,'$.data','900000000000000393') WHERE key=?",transfer(e.id)).run();
      check(!await visible(),'A replaced Raid-Helper source cannot authorize the original link.');
      await sql('UPDATE site_settings SET value=? WHERE key=?',original,transfer(e.id)).run();
    }
    await sql('UPDATE community_event_deliveries SET cleanup_requested=1 WHERE event_id=?',e.id).run();
    check(!await visible(),'An erasure or cleanup request withdraws the original announcement.');
    await sql('UPDATE community_event_deliveries SET cleanup_requested=0,event_revision=2 WHERE event_id=?',e.id).run();
    check(!await visible(),'A mismatched calendar revision fails closed.');
    await sql("UPDATE community_event_deliveries SET event_revision=1,frozen_content='replaced' WHERE event_id=?",e.id).run();
    check(!await visible(),'A stale frozen body fails closed even with matching receipt identifiers.');
    await sql('DELETE FROM community_event_deliveries WHERE event_id=?',e.id).run();
    await sql('UPDATE community_events SET title=? WHERE id=?',title,e.id).run();
  }
  const dispatch=()=>distribute384(env);
  const jan=await seed(january);
  const signupBefore=await rsvps();
  const reset=(listing,mode='ok',inventory=[])=>provider({reset:true,listing,mode,actor,inventory});
  const unchanged=async()=>(await provider()).writes.length===0;
  await reset(jan.listing);
  check(await due(),'Personal listing is due without requiring an existing native receipt.');
  await measured('Initial personal listing read',advance);
  const linked=await receipt(january);
  check(linked?.state==='synced'&&linked.native===jan.listing.id&&await unchanged(),
    'Matching personal listing is recorded without a provider write.');
  check((await provider()).eventCalls.join(' ')==='inventory read','Even an unchanged listing requires a fresh detail read.');
  check((await linkedStatus389(env,january,1)).native===jan.listing.id&&
    (await linkedStatus389(env,january,2)).native===null,'Only the current calendar revision returns the follow link.');
  check(!await due(),'No immediate second publication is due.');
  await previewLinked(jan);
  const legacy='raid-native349:'+january;
  await sql('DELETE FROM site_settings WHERE key=?',key(january)).run();
  await writeSetting(legacy,{mode:'sending',id:null,revision:1});
  const prior=await row(legacy);
  await advance();
  check((await receipt(january))?.state==='synced'&&await unchanged()&&await row(legacy)===prior,
    'The pre-existing uncertain creation receipt survives adoption unchanged.');
  await sql(`UPDATE community_events SET revision=revision+1,title='New summit route',details=?,starts_at=starts_at+3600,
    ends_at=ends_at+1800,duration_min=210 WHERE id=?`,'Meet at the gate.\n@everyone <@'+player+'> https://example.org',january).run();
  check(await due(),'A calendar edit wakes the link without waiting for its periodic recheck.');
  await measured('Edit on the original Discord ID',advance);
  const first=await provider(),after=await receipt(january);
  check(first.writes.length===1&&first.writes[0].id===jan.listing.id&&after?.state==='synced'&&after.revision===2,
    'Exactly one PATCH updates the originally linked event.');
  check(Object.keys(first.writes[0].body).every(k=>['name','description','scheduled_start_time','scheduled_end_time'].includes(k))&&
    first.listing.name==='New summit route'&&first.listing.scheduled_start_time===iso(jan.starts+3600)&&first.listing.scheduled_end_time===iso(jan.ends+1800)&&
    first.listing.description.includes('Meet at the gate.')&&first.listing.description.includes(jan.url)&&
    !/@|example\.org|Dawn/.test(first.listing.description),'Time, duration and description update without mentions, notes or status changes.');
  await advance();
  check(!await due()&&(await provider()).writes.length===1&&await rsvps()===signupBefore,
    'A second tick leaves the response, seat decision, original RSVP time and Discord listing untouched.');
  check(!/Sun Captain|sun_captain|New summit|Meet at|Dawn/.test(await row(key(january))),
    'Receipts store neither participant data nor published copy.');
  await next(january);
  await reset({...first.listing,description:'An independent organizer edit.\n'+jan.url});
  await advance();
  check(await unchanged()&&(await receipt(january))?.reason==='external_edit','Foreign edits on the linked ID are not overwritten.');
  const clean=()=>sql('DELETE FROM site_settings WHERE key=?',key(january)).run();
  const old={...jan.listing,name:'Before the change'};
  for(const [label,mode,change={},other=[]] of [
    ['Create Events without Manage Events','createOnly'],
    ['Moderator quarantine','quarantine'],
    ['Lost scheduling authority','demoted'],
    ['Inventory rate limit','unavailable'],
    ['Conflicting second read','raced'],
    ['Name-only edit between inventory and first detail read','lateEdit'],
    ['Duplicate listing','ok',{},[{...old,id:'900000000000000392'}]],
    ['Different creator','ok',{creator_id:player,creator:{id:player}}],
    ['Different native ID','ok',{id:'900000000000000393'}],
    ['Different guild','ok',{guild_id:source}],
    ['Recurring event','ok',{recurrence_rule:{frequency:2}}],
    ['Active event','ok',{status:2}],
    ['Different start before binding','ok',{scheduled_start_time:iso(jan.starts+60)}],
    ['Calendar reference inside an unrelated URL','ok',{description:'https://example.org/?x='+jan.url}],
  ]){
    await clean();
    await reset({...old,...change},mode,other);
    await advance();
    check(await unchanged()&&(await receipt(january))?.state==='held',label+' holds without an edit.');
    if(mode==='lateEdit')check((await provider()).eventCalls.join(' ')==='inventory read',
      'A first detail read that differs from inventory stops the write despite intact links.');
  }
  await clean();
  await reset(old);
  await sql("UPDATE community_events SET publication_closed=1 WHERE id=?",january).run();
  await advance();
  check(await unchanged(),'Closed publication cannot bind a listing.');
  await sql("UPDATE community_events SET publication_closed=0 WHERE id=?",january).run();
  await clean();
  await writeSetting('discordDirectoryHidden',{[actor]:'discord-only-optout-v1'});
  await advance();
  check((await provider()).writes.length===1&&!/Sun Captain|sun_captain/.test((await provider()).listing.description),
    'A directory opt-out never republishes a hidden name or handle.');
  await sql("DELETE FROM site_settings WHERE key='discordDirectoryHidden'").run();
  await clean();
  await reset(old,'dropped');
  await advance();
  const pending=await receipt(january);
  check(pending?.state==='pending'&&(await provider()).writes.length===1,'A 502 with no observed edit keeps an uncertain write pending.');
  await next(january);
  await provider({mode:'ok'});
  await retryNow(january);
  await advance();
  check((await provider()).writes.length===1&&(await receipt(january)).state==='pending'&&await row(legacy)===prior,
    'A changing calendar cannot replay an uncertain PATCH or clear the original receipt.');
  await clean();
  await reset(old,'lost');
  await advance();
  check((await receipt(january)).state==='pending'&&(await provider()).writes.length===1,
    'An applied PATCH with a lost reply stays pending until readback.');
  await provider({mode:'ok'});
  await retryNow(january);
  await advance();
  check((await receipt(january)).state==='synced'&&(await provider()).writes.length===1&&await rsvps()===signupBefore,
    'A later exact read settles a lost reply without replay or signup mutation.');
  await sql("UPDATE community_events SET revision=revision+1,details='Unexpected edit.' WHERE id=?",january).run();
  await sql("UPDATE site_settings SET value=json_set(value,'$.native',?) WHERE key=?",player,key(january)).run();
  const reads=(await provider()).reads.length;
  await advance();
  check((await provider()).writes.length===1&&(await provider()).reads.length===reads,
    'A modified receipt cannot redirect the next edit or trigger a provider request.');
  await clear(january);

  for(const id of [friday,saturday]){
    const rh=await seed(id);
    const signup=await rsvps(),paired=await row(transfer(id));
    const badValues=[
      ['Missing Olympus notice and calendar links',{description:rh.signup}],
      ['Wrong Raid-Helper target',{description:rh.notice+'\n'+rh.signup+'0'}],
      ['Signup thread passed as an Event ID',{id:links389[id].signup}],
      ['Another native ID with the original signup and announcement links',{id:'900000000000000396'}],
      ['Wrong bot',{creator_id:VERIFY_APP_ID,creator:{id:VERIFY_APP_ID,bot:true}}],
    ];
    for(const [label,change] of badValues){
      await reset({...rh.listing,...change});
      await advance();
      check(await unchanged()&&(await receipt(id))?.state==='held',label+' cannot authorize a transfer edit.');
      await sql('DELETE FROM site_settings WHERE key=?',key(id)).run();
    }
    await reset(rh.listing,id===friday?'oneDetail':'postLimit');
    const signal=await measured('Combined calendar preflight',()=>calendarSignals384(env,true));
    check(signal.calendar===1,'Calendar continuation wakes for an approved external date.');
    await measured('Raid-Helper adoption',dispatch);
    const delivered=await provider();
    check(delivered.eventCalls.join(' ')==='inventory read patch read',
      'An edit requires one inventory, one detail check before PATCH and one readback.');
    if(id===saturday){
      const pending=await receipt(id);
      check(pending?.state==='pending'&&pending.pending&&pending.native===rh.listing.id&&
        delivered.writes.length===1&&delivered.listing.description.includes(rh.url),
        'A successful PATCH with rate-limited readback retains its pending intent.');
      await provider({mode:'ok'});
      await retryNow(id);
      await measured('Reconcile a rate-limited readback',dispatch);
      const confirmed=await provider(),settled=await receipt(id);
      check(confirmed.eventCalls.join(' ')==='inventory read patch read inventory read'&&
        confirmed.writes.length===1&&settled.state==='synced'&&!settled.pending&&settled.digest===pending.pending&&
        await row(transfer(id))===paired&&await rsvps()===signup,
        'Fresh inventory and one exact read settle the original PATCH without another edit or signup change.');
    }
    const adopted=await receipt(id),view=await provider(),text=view.listing.description;
    check(adopted?.state==='synced'&&adopted.native===rh.listing.id&&view.writes.length===1&&
      text.includes(rh.signup)&&text.includes(rh.url)&&text.includes(rh.notice)&&!text.includes('@'),
      'One in-place edit preserves the original signup, notice and Olympus links.');
    check(!await due()&&(await calendarSignals384(env,true)).calendar===0,'No second publication or announcement is due.');
    await previewLinked(rh);
    await next(id);
    const parallel=await Promise.all([advance(),advance()]);
    check(parallel.filter(r=>r==='synced').length===1,'Only one parallel invocation can complete the edit.');
    const revised=await provider();
    check(revised.writes.length===2&&revised.writes.every(w=>w.id===rh.listing.id)&&
      revised.listing.description.includes('New route to the moonwell.')&&revised.listing.description.includes(rh.signup)&&
      await rsvps()===signup&&await row(transfer(id))===paired,
      'The original RSVP, assignment and transfer survive a later calendar revision.');
    if(id===friday){
      await sql("UPDATE community_events SET revision=revision+1,details='Another route.' WHERE id=?",id).run();
      await sql("UPDATE site_settings SET value=json_set(value,'$.data','') WHERE key=?",transfer(id)).run();
      await dispatch();
      check((await receipt(id))?.state==='held'&&(await provider()).writes.length===2&&
        (await ensureNative384(env,id,3)).state==='existing',
        'A detached transfer cannot update the old listing or publish a replacement.');
    }else{
      check((await receipt(id)).named&&revised.listing.description.includes(creator),'A visible organizer has a named original.');
      await sql('UPDATE community_events SET created_by=NULL WHERE id=?',id).run();
      await retryNow(id);
      check((await calendarSignals384(env,true)).calendar===1,'Erasure wakes the existing named listing without an organizer.');
      await provider({mode:'demoted'});
      await measured('Privacy redaction',dispatch);
      const redacted=await provider(),copy=redacted.listing.description,proof=await receipt(id);
      check(!proof.named&&proof.reason==='redacted'&&redacted.writes.length===3&&redacted.writes[2].id===rh.listing.id&&
        Object.keys(redacted.writes[2].body).join(',')==='description'&&copy.includes(rh.signup)&&copy.includes(rh.url)&&
        copy.includes(rh.notice)&&!/Sun Captain|sun_captain|moonwell|@/.test(copy)&&await rsvps()===signup&&await row(transfer(id))===paired,
        'An erased creator leaves only anonymous directions and all original links on the same event.');
      await retryNow(id);
      check(!await due(),'A redacted event without a creator cannot republish.');
    }
    await clear(id);
  }
  // After the raid starts, only the byline-removal path may touch the
  // authenticated listing. Preserve its channel, status, schedule and seats.
  const live=await seed(saturday);
  await reset(live.listing);
  await advance();
  const before=(await provider()).listing,signup=await rsvps(),paired=await row(transfer(saturday));
  check((await receipt(saturday)).named&&before.description.includes(creator),'Saturday was linked while still scheduled.');
  const began=Math.floor(Date.now()/1000)-3600,ends=began+14400;
  const running={...before,status:2,scheduled_start_time:iso(began),scheduled_end_time:iso(ends)};
  await reset(running);
  await sql("UPDATE community_events SET starts_at=?,ends_at=?,revision=revision+1,details='Late calendar edit.' WHERE id=?",
    began,ends,saturday).run();
  await retryNow(saturday,running);
  await advance();
  check(!await due()&&await unchanged(),'Ordinary calendar edits cannot change a running event.');
  await sql('UPDATE community_events SET created_by=NULL WHERE id=?',saturday).run();
  check((await calendarSignals384(env,true)).calendar===1,'Erasure still schedules redaction after the raid starts.');
  await reset({...running,description:running.description+'\nUnrelated edit.'});
  await advance();
  check(await unchanged()&&(await receipt(saturday)).named,'Redaction cannot overwrite a changed active listing.');
  await reset(running,'demoted');
  await retryNow(saturday);
  await measured('Active raid privacy redaction',dispatch);
  const redacted=await provider(),body=redacted.listing.description,proof=await receipt(saturday);
  check(!proof.named&&proof.reason==='redacted'&&redacted.writes.length===1&&redacted.writes[0].id===running.id&&
    Object.keys(redacted.writes[0].body).join(',')==='description'&&redacted.listing.status===2&&
    redacted.listing.scheduled_start_time===iso(began)&&redacted.listing.scheduled_end_time===iso(ends)&&
    body.includes(live.signup)&&body.includes(live.url)&&body.includes(live.notice)&&
    !/Sun Captain|sun_captain|summoning stone|Late calendar|@/.test(body)&&await rsvps()===signup&&await row(transfer(saturday))===paired,
    'The active event keeps its ID, clock, original links, status and signups with only anonymous directions.');
  return checks;
}
export default {async fetch(request,env){
  try{return Response.json(await run(env.DB));}
  catch(e){return new Response(String(e.stack||e),{status:500});}
}};
