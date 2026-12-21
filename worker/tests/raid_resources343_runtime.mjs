import {tools343} from '../src/raid-ops343';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {componentsOf} from '../src/community-event-delivery';
import {forumPayload342} from '../src/raid-forum342';
import {forumPreview342} from '../src/raid-forum-provider342';
import {myRole354,resources343,resourcesDue343,advanceResources343} from '../src/raid-resources343';
import {foreverMember343,sourceAccess343} from '../src/raid-resources343-provider';
import {readCalendar219} from '../src/guild-calendar219';
import {sign} from '../src/site-core';
import {OLYMPUS_FOREVER_ID,VERIFY_APP_ID} from '../src/forever-discord';

const provider=async (mode,timeouts)=>(await fetch('https://discord.com/__fixture/resources343',{method:'POST',body:JSON.stringify({mode,timeouts})})).json();
const refused=async f=>{try{await f();return false;}catch{return true;}};
export async function checkRaidResources343(env,check,o,r){
  const db=env.DB,at=Math.floor(Date.now()/1000),ids=[];
  const key=id=>'raid-resources343:'+id;
  const read=id=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key(id)).first('value');
  const create=async suffix=>{
    await provider('reset');
    const id=('resource343'+suffix).padEnd(22,'x');
    await db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?1,'Resource fixture',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,at+7200,o.id,at).run();
    ids.push(id);
    await db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
      VALUES(?1,?2,'yes','accepted',?3,?4),(?1,?5,'yes','bench',?3,?4)`).bind(id,r.id,at+7200,at,o.id).run();
    const [e]=await readCalendar219(env,o,id);
    const act=(v,actor=o)=>resources343(env,actor,e,v,{});
    const preview=async v=>(await act(v)).actions[0].value;
    const consent=async v=>act(await preview(v));
    return {id,e,act,preview,consent};
  };
  // Advance only this signed synthetic test receipt. No wall-clock or D1 method override.
  const due=async(id,tamper=false)=>{
    const row=JSON.parse(await read(id));
    row.next=at-1;
    if(!tamper)row.seal=await sign(env.COOKIE_SECRET,'raid-resources343',
      JSON.stringify([OLYMPUS_FOREVER_ID,VERIFY_APP_ID,id,{...row,seal:undefined}]));
    await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(row),key(id)).run();
    if(!await db.prepare('SELECT 1 FROM site_settings WHERE key=? AND '+resourcesDue343).bind(key(id)).first())throw Error('missing resource tick');
    await advanceResources343(env);
  };
  try{
    {
      const test=await create('privatepick'),id=test.id;
      await test.consent('pickrole');
      const pick=(v,actor=r)=>myRole354(env,actor,test.e,v);
      const request=(await pick('view')).actions[0].value;
      check('private role starts empty and a benched user cannot request access',!(await provider()).seat&&!(await pick('view',o)).actions&&await refused(()=>pick(request,o)));
      const hub=(custom_id,actor=r)=>raidHub222(env,actor,{type:3,guild_id:actor.guild,data:{component_type:2,custom_id}});
      const page=tools343.findIndex(t=>t.key==='myrole')+1;
      const menu=await hub(['r222',r.id,r.deadline,'opsview',id,test.e.revision,page].join(':'));
      assertGuildAnswer219(menu);
      const direct=menu.components.flatMap(row=>row.components).find(c=>c.label==='Request temporary access');
      check('private role menu and button share a single actor-bound choice',!!direct&&menu.components[0].components[0].type===3&&await refused(()=>hub(direct.custom_id,o)));
      await hub(direct.custom_id);
      check('private consent cannot replay and does not issue a role directly',await refused(()=>pick(request))&&!(await provider()).seat);
      await due(id);
      check('scheduled seat check applies an accepted private choice',(await provider()).seat);
      await provider('reactionPartialLeft');await due(id);
      check('private opt-in cannot prevent removal on loss of membership',!(await provider()).seat);
      await provider('ok');await test.consent('sync');
      check('access returns only while consent and membership are current',(await provider()).seat);
      const beforeReset=(await pick('view')).actions[0].value;
      await test.consent('pickagain');
      check('reviewed private reset invalidates old preferences and pending actions while retaining the role',
        !(await provider()).seat&&await refused(()=>pick(beforeReset))&&!!JSON.parse(await read(id)).role);
      await test.consent('reset');await test.consent('pick');
      check('reset and re-enable requires a new private choice',!(await provider()).seat);
      await pick((await pick('view')).actions[0].value);
      await due(id);
      await pick((await pick('view')).actions[0].value);
      await due(id);
      check('withdrawing the choice revokes the temporary role and preserves signup',!(await provider()).seat&&await db.prepare("SELECT status FROM community_event_signups WHERE event_id=? AND discord_id=?").bind(id,r.id).first('status')==='yes');
      await db.prepare("DELETE FROM site_settings WHERE key GLOB ?").bind('raid-tools343:choice354:'+id+':*').run();
    }
    {
      const test=await create('reaction'),id=test.id,e=test.e,thread='800000000000034271';
      const q={state:'posted',revision:e.revision,due:at-4,starts:e.starts_at,retain:e.retain_until,nonce:'r'.repeat(22),
        threadId:thread,messageId:thread,token:await forumPayload342(env,{...e,retain:e.retain_until})};
      q.proof=await sign(env.COOKIE_SECRET,'raid-forum342',JSON.stringify([id,o.id,o.birth,o.generation,o.version,q.revision,q.starts,q.due,q.nonce,q.token]));
      const forumKey='raid-forum342:'+id;
      await db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES (?,?,unixepoch())').bind(forumKey,JSON.stringify(q)).run();
      await provider('reactionFixture',{id:thread,...forumPreview342(e),components:componentsOf(id,e.revision,'',false,true)});
      const token=await test.preview('optrole');
      await provider('changedStarter');
      check('an edited starter cannot enable a reaction role',await refused(()=>test.act(token))&&!(await provider()).role);
      await provider('noEmoji');await test.act(token);
      check('only a reacted eligible seat can receive access, never a benched reactor',!(await provider()).seat&&JSON.parse(await read(id)).reaction===thread);
      await provider('ok');await due(id);
      check('a current ✅ on this exact post enables only the temporary event role',(await provider()).seat&&JSON.parse(await read(id)).optIns===1);
      await provider('reaction429');await due(id);
      check('reaction rate limits retain the existing grant and resume later',(await provider()).seat&&JSON.parse(await read(id)).readCode===429);
      await provider('badCount');await due(id);
      check('a short reaction read does not imply withdrawal',(await provider()).seat&&JSON.parse(await read(id)).state==='held');
      await provider('reactionPartial');await due(id);
      check('an ambiguous reaction read cannot revoke a confirmed holder',(await provider()).seat&&JSON.parse(await read(id)).state==='held');
      const held=JSON.parse(await read(id));
      check('known assignments retain a bounded independent access check during a prolonged reaction outage',
        held.stage==='reaction'&&held.next>at&&held.next<held.expires&&held.next<=Math.floor(Date.now()/1000)+180);
      for(const failure of ['reactionPartialLeft','reactionPartialQuarantine']){
        const before=(await provider()).writes.length;
        await provider(failure);await due(id);
        const after=await provider(),receipt=JSON.parse(await read(id));
        check('incomplete reaction evidence still permits revocation for independent loss of access · '+failure,
          !after.seat&&receipt.grants.length===0&&receipt.state==='held'&&receipt.stage==='reaction'&&
          after.writes.length===before+1&&after.writes.at(-1)[0]==='DELETE'&&after.writes.at(-1)[1].endsWith('/roles/'+after.role.id));
        await provider('reactionPartial');await test.consent('sync');
        check('an inconclusive reaction never restores the role after access returns · '+failure,
          !(await provider()).seat&&(await provider()).writes.length===before+1);
        await provider('ok');await test.consent('sync');
        check('the exact role resumes only with confirmed consent and current access · '+failure,
          (await provider()).seat&&(await provider()).role.id===after.role.id);
      }
      await provider('reactionPartial');
      await db.prepare("UPDATE community_event_signups SET decision='bench' WHERE event_id=? AND discord_id=?").bind(id,r.id).run();
      await due(id);
      check('a benched holder loses temporary access despite a broken reaction list',!(await provider()).seat);
      await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=? AND discord_id=?").bind(id,r.id).run();
      await provider('ok');await due(id);
      await provider('noEmoji');await test.consent('sync');
      check('unreacting withdraws access',!(await provider()).seat);
      const personal=(v='view',actor=r)=>myRole354(env,actor,e,v);
      const recover=(await personal()).actions[0].value;
      check('a deleted reaction requires a new private choice by the accepted participant',await refused(()=>personal(recover,o))&&!(await provider()).seat);
      await personal(recover);
      await test.consent('sync');
      check('recovery restores only the temporary opt-in after independent access checks',(await provider()).seat&&await refused(()=>personal(recover)));
      await provider('ok');
      const clear=(await personal()).actions.find(x=>x.value.startsWith('clear:')).value;
      const cleaned=await personal(clear);
      await test.consent('sync');
      check('after a signed private choice only the caller’s original check reaction is cleared and no automatic withdrawal occurs',
        cleaned.lines[1].includes('was cleared')&&(await provider()).seat&&
        (await provider()).writes.at(-1)[1]==='/channels/'+thread+'/messages/'+thread+'/reactions/%E2%9C%85/'+r.id&&await refused(()=>personal(clear)));
      await provider('reactionPartial');await due(id);
      const duringHold=await personal();
      check('a held reaction sweep still offers withdrawal of a private yes only',JSON.parse(await read(id)).state==='held'&&
        duringHold.actions.length===1&&duringHold.actions[0].value.startsWith('no:'));
      await personal(duringHold.actions[0].value);
      await due(id);
      check('private withdrawal revokes a recovered seat even during a reaction outage',!(await provider()).seat&&JSON.parse(await read(id)).stage==='reaction');
      await provider('ok');await test.consent('sync');
      await provider('clear403');
      const failed=(await personal()).actions.find(x=>x.value.startsWith('clear:')).value;
      check('a refused cleanup cannot replace a withdrawal or replay',(await personal(failed)).lines[1].includes('unconfirmed')&&await refused(()=>personal(failed)));
      await test.consent('sync');
      check('a retained reaction cannot override the raider’s private withdrawal',!(await provider()).seat);
      await provider('ok');
      const overrides=await personal(),follow=overrides.actions.find(x=>x.value.startsWith('follow:')).value;
      await personal(follow);await test.consent('sync');
      const opted=await personal(),revoke=opted.actions.find(x=>x.value.startsWith('revoke:')).value;
      check('a signed return to reaction control restores only the caller’s temporary access',
        (await provider()).seat&&await refused(()=>personal(follow))&&/^no:\d{10}:[\w-]{22}$/.test(opted.actions[0].value));
      await provider('reactionPartial');await due(id);
      const paused=await personal();
      check('a follower can still withdraw while the reaction list is unavailable',
        paused.actions.length===1&&paused.actions[0].value.startsWith('no:')&&
        !paused.lines.join().includes('withdrawal is saved')&&await refused(()=>personal(revoke)));
      await personal(paused.actions[0].value);await due(id);
      check('an explicit withdrawal from reaction mode takes effect during the outage',
        !(await provider()).seat&&!(await personal()).actions);
      await provider('ok');await test.consent('sync');
      await personal((await personal()).actions.find(x=>x.value.startsWith('follow:')).value);
      await test.consent('sync');
      const freshRemoval=(await personal()).actions.find(x=>x.value.startsWith('revoke:')).value;
      const removed=await personal(freshRemoval);
      await test.consent('sync');
      check('a single personal withdrawal clears just their check and preserves their seat',
        !(await provider()).seat&&removed.lines[1].includes('was cleared')&&await refused(()=>personal(freshRemoval))&&
        await db.prepare("SELECT decision FROM community_event_signups WHERE event_id=? AND discord_id=?").bind(id,r.id).first('decision')==='accepted');
      await provider('noEmoji');
      await test.consent('reset');
      check('reviewed reset restores standard accepted-seat behavior',(await provider()).seat&&!JSON.parse(await read(id)).reaction);
      await test.consent('optin');
      check('reviewed opt-in drops a nonreacting seat',!(await provider()).seat);
      await test.consent('end');
      await db.prepare('DELETE FROM site_settings WHERE key=?').bind(forumKey).run();
    }
    const {id,act,preview,consent}=await create('primary');
    const offered=await act('view'),approve=await preview('voice');
    check('only the current creator can confirm a specific role and room, with no effect on preview or forged inputs',
      offered.actions.map(x=>x.value).join(',')==='role,voice,pickrole,pickvoice'&&await refused(()=>act(approve,r))&&await refused(()=>act(approve.replace('voice','role')))&&
      !(await read(id))&&!(await provider()).writes.length);
    await Promise.allSettled([act(approve),act(approve)]);
    const first=await provider(),wire=await read(id),receipt=JSON.parse(wire);
    check('concurrent consent provisions one zero-permission role, one private voice room and only a confirmed seat',
      receipt.state==='active'&&first.writes.length===3&&first.seat&&first.role.permissions==='0'&&first.role.mentionable===false&&
      first.room.type===2&&first.room.permission_overwrites.length===3&&first.room.permission_overwrites.some(x=>x.id===first.role.id&&x.type===0)&&
      first.room.permission_overwrites.some(x=>x.id===OLYMPUS_FOREVER_ID&&(BigInt(x.deny)&1024n)!==0n)&&
      !wire.includes(o.id)&&!wire.includes(r.id)&&await refused(()=>act(approve)));
    const change=v=>db.prepare('UPDATE community_event_signups SET decision=? WHERE event_id=? AND discord_id=?').bind(v,id,r.id).run();
    await change('bench');await due(id);
    check('a benched player loses only the owned temporary role on the next tick',
      !(await provider()).seat&&(await provider()).writes.length===4&&JSON.parse(await read(id)).grants.length===0);
    await change('accepted');await provider('left');await consent('sync');
    check('an accepted signup alone cannot grant without current membership of both servers',!(await provider()).seat);
    await provider('ok');await consent('sync');
    const ready=await provider();
    check('a current accepted member is restored to the same temporary role',
      ready.seat&&ready.role.id===first.role.id&&ready.writes.length===5);
    for(const mode of ['extra','opened','edited','reused','discussion','bitrate','hiddenChat','quarantine']){
      await provider(mode);
      await consent('end');
      check('cleanup holds without deleting anything on '+mode,
        (await provider()).writes.length===5&&JSON.parse(await read(id)).state==='held');
    }
    await provider('ok');
    await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(id).run();
    await due(id);
    const done=await provider();
    check('cancelled raid cleans the owned room then its role, reads both back and leaves no assignments',
      !done.room&&!done.role&&!done.seat&&done.writes.length===7&&done.writes[5][1]==='/channels/'+first.room.id&&
      done.writes[6][1]==='/guilds/'+OLYMPUS_FOREVER_ID+'/roles/'+first.role.id&&JSON.parse(await read(id)).state==='closed');
    const paced=await create('paced');
    await provider('limited');await paced.consent('voice');
    const waiting=JSON.parse(await read(paced.id));
    check('a limited member read keeps the two confirmed resource IDs and schedules seat checks without a repeated creation',
      waiting.state==='held'&&waiting.readCode===429&&waiting.stage==='member'&&waiting.next<waiting.expires&&
      (await paced.act('view')).lines.some(x=>x.includes('429'))&&(await provider()).writes.length===2);
    await provider('limitedOwner');await due(paced.id);
    const ownerHold=JSON.parse(await read(paced.id));
    check('organizer transport failures use the same bounded read budget without a grant',
      ownerHold.state==='held'&&ownerHold.stage==='authority'&&ownerHold.readCode===503&&ownerHold.readAttempts===2&&
      ownerHold.next<ownerHold.expires&&(await provider()).writes.length===2);
    await provider('ok');await due(paced.id);
    const resumed=JSON.parse(await read(paced.id));
    check('a clean tick assigns exactly once after fresh eligibility reads on the original role and room',
      resumed.state==='active'&&resumed.role===waiting.role&&resumed.room===waiting.room&&resumed.grants.length===1&&
      !resumed.stage&&!resumed.readCode&&(await provider()).writes.length===3);
    await provider('edited');await paced.consent('sync');
    const held=JSON.parse(await read(paced.id));
    check('a changed role stays held without an automatic grant retry',
      held.state==='held'&&held.stage==='inventory'&&held.next===held.expires);
    await provider('ok');
    await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(paced.id).run();
    await provider('limitedHistory');await advanceResources343(env);
    const closing=JSON.parse(await read(paced.id));
    check('cancellation triggers cleanup immediately and a limited history check schedules cleanup only',
      closing.state==='held'&&closing.stage==='room'&&closing.closingHold&&closing.readAttempts===1&&
      closing.readCode===429&&closing.next<closing.expires&&(await provider()).writes.length===3);
    await provider('ok');await due(paced.id);
    check('a cancelled held raid resumes checked cleanup without waiting for expiry',
      JSON.parse(await read(paced.id)).state==='closed'&&!(await provider()).role&&!(await provider()).room);
    const wick=await create('wick');
    await provider('brokenBody');await wick.consent('voice');
    const provisioned=JSON.parse(await read(wick.id)),pristine=await provider();
    check('invalid 200 membership body after provision keeps both receipts and schedules a bounded read retry',
      provisioned.state==='held'&&provisioned.stage==='member'&&provisioned.readCode===0&&provisioned.readAttempts===1&&
      provisioned.next>at&&provisioned.next<provisioned.expires&&provisioned.grants.length===0&&
      provisioned.room===pristine.room.id&&provisioned.role===pristine.role.id&&pristine.room.permission_overwrites.length===3&&
      pristine.writes.length===2&&!pristine.seat);
    await provider('wickRecipient');await due(wick.id);
    const protectedSeat=await provider();
    check('the exact Wick deny added after creation permits inventory but a quarantined recipient receives no grant',
      protectedSeat.room.permission_overwrites.length===4&&JSON.parse(await read(wick.id)).state==='active'&&
      !protectedSeat.seat&&protectedSeat.writes.length===2);
    const drift=['wickBit','wickAllow','wickRole','wickDuplicate','wickType'];
    for(const mode of drift){
      await provider(mode);await wick.consent('sync');
      const blocked=JSON.parse(await read(wick.id));
      check('unrecognized room override prevents seat sync on '+mode,
        blocked.state==='held'&&blocked.stage==='inventory'&&blocked.inventoryCheck==='voice'&&blocked.next===blocked.expires&&
        !blocked.grants.length&&(await provider()).writes.length===2);
    }
    await provider('wick');await wick.consent('sync');
    const assigned=await provider(),synced=JSON.parse(await read(wick.id));
    check('seat sync resumes on exactly the original resources with only the additional Wick deny',
      synced.state==='active'&&synced.grants.length===1&&synced.room===provisioned.room&&synced.role===provisioned.role&&
      assigned.seat&&assigned.writes.length===3&&assigned.writes[2][0]==='PUT');
    for(const mode of drift){
      await provider(mode);await wick.consent('end');
      check('unrecognized override prevents direct room cleanup on '+mode,
        JSON.parse(await read(wick.id)).state==='held'&&(await provider()).writes.length===3);
    }
    await provider('wick');
    await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(wick.id).run();
    await due(wick.id);
    const retired=await provider();
    check('timer cleanup accepts the exact Wick deny on list, direct read and DELETE and retires only owned objects',
      JSON.parse(await read(wick.id)).state==='closed'&&!retired.seat&&!retired.room&&!retired.role&&retired.writes.length===5&&
      retired.writes[3][1]==='/channels/'+provisioned.room&&retired.writes[4][1]==='/guilds/'+OLYMPUS_FOREVER_ID+'/roles/'+provisioned.role);
    const timed=await create('timeouts');
    const pastZ='2024-02-29T10:45:32.123456Z',pastOffset='2024-02-29T10:45:32.999999+00:00';
    const future='2099-07-31T23:59:59.123456+00:00';
    const awaiting=async()=> (await timed.act('view')).lines.some(line=>line.includes('1 accepted seat awaiting access'));
    await provider('timeouts',{source:future,forever:null});
    await timed.consent('voice');
    const mine=await timed.act('mine');
    check('organizer can privately inspect their own server access but cannot select another participant',
      (await timed.act('view')).actions.some(a=>a.value==='mine')&&mine.lines.length===3&&
      !mine.lines.join(' ').includes(r.id)&&!mine.lines.join(' ').includes(future)&&
      await refused(()=>timed.act('mine',r))&&await refused(()=>timed.act('mine:'+r.id)));
    const original=await provider();
    check('a current source timeout permits initial role and room creation but reports one accepted seat awaiting access',
      !!original.role&&!!original.room&&!original.seat&&original.writes.length===2&&
      original.writes.every(([verb])=>verb==='POST')&&await awaiting());
    for(const [reason,state] of [
      ['Forever timeout',{forever:future,source:pastZ}],
      ['invalid source calendar date',{source:'2025-02-29T00:00:00Z'}],
      ['malformed Forever time',{forever:'yesterday'}],
      ['source blocking role',{source:pastOffset,blocked:true}],
      ['Forever quarantine',{forever:pastZ,quarantined:true}]
    ]){
      await provider('timeouts',state);await timed.consent('sync');
      const blocked=await provider();
      check('the original role and room grant no seat on '+reason,
        !blocked.seat&&blocked.writes.length===2&&blocked.role.id===original.role.id&&blocked.room.id===original.room.id);
    }
    for(const invalid of ['2024-02-29T24:00:00Z','2024-02-29T00:00:00.1234567Z','2024-02-29T00:00:00+01:00','2024-02-29T00:00:00',0]){
      await provider('timeouts',{source:invalid,forever:invalid});
      check('both membership reads hold invalid Discord timeout '+invalid,
        !await sourceAccess343(env,r.id)&&!(await foreverMember343(env,r.id)).ok);
    }
    await provider('timeouts',{source:pastZ,forever:null});
    check('past source timeout and null Forever timeout both allow the current seat',
      await sourceAccess343(env,r.id)&&(await foreverMember343(env,r.id)).ok);
    await provider('timeouts',{forever:pastOffset});
    check('past Forever timeout and absent source timeout both allow the current seat',
      await sourceAccess343(env,r.id)&&(await foreverMember343(env,r.id)).ok);
    await provider('timeouts',{source:'2024-02-29T10:45:32+00:00',forever:'2024-02-29T10:45:32.1Z'});
    check('whole seconds and single fractional digits are valid past UTC timestamps',
      await sourceAccess343(env,r.id)&&(await foreverMember343(env,r.id)).ok);
    await provider('timeouts',{source:pastOffset,forever:pastZ});
    await timed.consent('sync');
    const granted=await provider();
    const detail=(await timed.act('view')).lines.join(' ');
    check('expired timeouts on both servers grant exactly once and clear the pending seat without exposing the member’s history',
      granted.seat&&granted.role.id===original.role.id&&granted.room.id===original.room.id&&granted.writes.length===3&&
      granted.writes[2][0]==='PUT'&&granted.writes[2][1]==='/guilds/'+OLYMPUS_FOREVER_ID+'/members/'+r.id+'/roles/'+original.role.id&&
      JSON.parse(await read(timed.id)).grants.length===1&&!detail.includes('1 accepted seat awaiting access')&&
      ![r.id,pastOffset,pastZ,'A past timeout has expired.'].some(value=>detail.includes(value)));
    await timed.consent('end');
    const missing=await create('missing');
    await missing.consent('role');
    await db.prepare('DELETE FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(missing.id,r.id).run();
    await due(missing.id);
    check('an erased signup cannot identify a holder for removal and prompts moderator review',
      (await missing.act('view')).lines.some(x=>x.includes('unmatched assignments'))&&(await provider()).seat);
    const roleOnly=await create('roleOnly');
    await provider('low');await roleOnly.consent('role');
    check('missing bot permissions refuse creation without touching Discord',
      !(await provider()).writes.length&&JSON.parse(await read(roleOnly.id)).state==='held');
    await provider('ok');await roleOnly.consent('role');
    await due(roleOnly.id,true);
    check('role-only mode creates no room and a damaged settlement can never authorize further writes',
      !(await provider()).room&&(await provider()).writes.length===2&&JSON.parse(await read(roleOnly.id)).state==='damaged');
    const lost=await create('lost');
    await provider('unknown');await lost.consent('voice');
    await advanceResources343(env);
    check('ambiguous creation is terminal without another POST, assignment, room or destructive cleanup',
      JSON.parse(await read(lost.id)).state==='unknown'&&(await provider()).writes.length===1&&!(await lost.act('view')).actions.length);
    const old=JSON.parse(await read(lost.id));
    old.retain=at-1;
    old.seal=await sign(env.COOKIE_SECRET,'raid-resources343',
      JSON.stringify([OLYMPUS_FOREVER_ID,VERIFY_APP_ID,lost.id,{...old,seal:undefined}]));
    await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(old),key(lost.id)).run();
    await advanceResources343(env);
    check('an extended event retains its uncertain receipt beyond the original retention boundary',
      JSON.parse(await read(lost.id)).state==='unknown'&&!(await lost.act('view')).actions.length);
    await db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(lost.id).run();
    await db.prepare('DELETE FROM community_events WHERE id=?').bind(lost.id).run();
    await advanceResources343(env);
    const tombstone=JSON.parse(await read(lost.id));
    check('retiring an unresolved event keeps a moderator receipt without participant proofs',
      tombstone.state==='review'&&!!tombstone.name&&!tombstone.grants&&!tombstone.owner);
  }finally{
    await provider('off');
    if(ids.length)await db.batch(ids.flatMap(id=>[
      db.prepare('DELETE FROM site_settings WHERE key=?').bind(key(id)),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)
    ]));
  }
}
