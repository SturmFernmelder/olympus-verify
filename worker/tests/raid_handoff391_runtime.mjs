import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {readCalendar219} from '../src/guild-calendar219';
import {operations343} from '../src/raid-ops343';
import {links389} from '../src/raid-linked-config389';
import {privacySubjectKey} from '../src/privacy-serving-authority';
import {legacyPrefix392,legacyPlaces392,retimeLegacy392} from '../src/raid-legacy392';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';
import {decideRaidSignup307} from '../src/guild-roster-decisions307';

// The signed-in calendar harness supplies original synthetic OAuth sessions
// and live interaction witnesses. No account names come from the provider.
export async function checkHandoff391(env,check,api,officerCookie,regularCookie,o,r){
 const id='rW5OoYQFUuI77e8u_TOOFQ',pair=links389[id],previous={...pair};
 const starts=Math.floor(Date.now()/1000)+86400,ends=starts+14400,thread=pair.signup;
 const nonce='v'.repeat(22),transfer='raid-tools343:transfer:'+id;
 const sql=(q,...args)=>args.length?env.DB.prepare(q).bind(...args):env.DB.prepare(q);
 const fixture=mode=>fetch('https://discord.com/__fixture/import343',{method:'POST',
   body:JSON.stringify(mode?{mode,thread,startTime:starts,userId:r.id}:null)});
 const post='https://discord.com/channels/'+o.guild+'/'+thread+'/'+thread;
 const press=async(a,custom_id)=>{
   const answer=await raidHub222(env,a,{type:3,guild_id:a.guild,data:{custom_id,component_type:2}});
   assertGuildAnswer219(answer);return answer;
 };
 const buttons=answer=>answer.components.flatMap(row=>row.components);
 const shortcut=async a=>{
   const card=await press(a,['r222',a.id,a.deadline,'event',id,1,1].join(':'));
   const all=buttons(card);
   check('A connected date offers private transfer instead of a competing signup post for '+(a===o?'organizers':'members'),
     all.some(b=>b.label==='Raid-Helper RSVP')&&!all.some(b=>b.label==='Signup post'));
   return press(a,all.find(b=>b.label==='Raid-Helper RSVP').custom_id);
 };
 const member=n=>String(812345678900000000n+BigInt(n));
 const get=(cookie,view='handoff',revision=1,page=1)=>
   api(cookie,'/raid-planning?view='+view+'&event='+id+'&revision='+revision+'&page='+page,null,'GET',env);
 const replies=async()=>JSON.stringify((await sql('SELECT * FROM community_event_signups WHERE event_id=? ORDER BY discord_id',id).all()).results);
 const visibility=await sql("SELECT * FROM site_settings WHERE key='discordDirectoryHidden'").first();
 const privateOnly=/Local1[2-7]|8123456789|Name never disclosed|Untrusted source|@everyone/;
 const pattern='8123456789000000__';
 try{
   Object.assign(pair,{starts,ends});
   const prefix='WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<16) ';
   const uid="printf('8123456789000000%02d',x)";
   await env.DB.batch([
     sql(prefix+"INSERT INTO site_users(discord_id,username,first_login,last_login,denied) SELECT "+uid+",'Local'||x,1,2,x=13 FROM n"),
     sql(prefix+'INSERT INTO members(discord_id) SELECT '+uid+' FROM n'),
     sql(prefix+"INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at) SELECT 'pair391'||x,'Pair'||x,"+uid+",'member',1,2 FROM n"),
     sql("INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Friday summit','',?2,240,?3,?4,unixepoch(),unixepoch(),?3+86400)",id,starts,ends,o.id),
     sql('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())',transfer,JSON.stringify({data:thread,starts,nonce,retain:ends+86400})),
     sql("INSERT INTO site_settings(key,value,updated_at) VALUES('discordDirectoryHidden',?,unixepoch()) ON CONFLICT(key) DO UPDATE SET value=excluded.value",JSON.stringify({[member(16)]:'discord-only-optout-v1'})),
     sql("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',?,unixepoch(),json_array('raidVisibility382',0,'date'))",id,member(12)),
     sql("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,write_nonce) VALUES(?,?,'no',?,unixepoch(),?)",id,member(11),starts,nonce)
   ]);
   await fixture('ok');
   // A Worker-bound timestamp is a double. The receipt used the INTEGER
   // starts_at column. Visibility must still depend on the exact nonce.
   await sql("INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT id,'updated',?,unixepoch(),json_array('raidVisibility382',1,starts_at,?) FROM community_events WHERE id=?",member(11),nonce,id).run();
   const before=await replies(),event=(await readCalendar219(env,o,id))[0];
   const view=(a,page)=>operations343(env,a,event,'transfer',page??'view',{});
   const one=await view(o),two=await view(o,'page:2'),lines=[...one.lines,...two.lines].join('\n');
   check('Private comparison names only current eligible local accounts, sorts pending first and preserves withdrawals',
     lines.includes('Private handoff · 1/2')&&lines.includes('Private handoff · 2/2')&&
     lines.includes('11 awaiting personal confirmation')&&lines.includes('Tank · Local1 · Awaiting confirmation')&&
     lines.includes('Tank · Local11 · Keep Olympus: No (different)')&&!privateOnly.test(lines)&&
     lines.includes('1 queued')&&lines.includes('2 duplicate rows')&&one.links?.[0]?.url===post&&
     one.actions.some(a=>a.value==='page:2')&&two.actions.some(a=>a.value==='page:1'),lines);
   const denied=async task=>{try{await task();return false;}catch{return true;}};
   check('Pages require organizer authority and a current page number',
     await denied(()=>view(r,'page:2'))&&await denied(()=>view(o,'page:3'))&&await denied(()=>view(o,'page:0')));
   const organizer=await shortcut(o),ordinary=await shortcut(r);
   check('Discord keeps the original link and named list private and offers individual confirmation',
     buttons(organizer).some(b=>b.url===post)&&JSON.stringify(organizer).includes('Private handoff')&&
     !privateOnly.test(JSON.stringify(organizer.embeds))&&!/Private handoff|Local[0-9]|Original signup post/.test(JSON.stringify(ordinary))&&
     JSON.stringify(ordinary).includes('Confirm my ranged RSVP'));
   const first=await get(officerCookie),next=await get(officerCookie,'handoff',1,2);
   check('Organizer GET and private Discord tool agree with no write controls, IDs or vendor names in the response',
     first.status===200&&next.status===200&&first.data.original===post&&first.data.page===1&&first.data.next===2&&
     next.data.page===2&&next.data.next===null&&first.data.viewer&&first.data.eventId===id&&first.data.revision===1&&
     JSON.stringify(first.data.lines)===JSON.stringify(one.lines)&&JSON.stringify(next.data.lines)===JSON.stringify(two.lines)&&
     !privateOnly.test(JSON.stringify(first.data))&&!first.data.actions&&!first.data.form,first.status);
   const other=await get(regularCookie);
   check('Ordinary readers and stale revisions cannot retrieve private names or links',
     other.status===409&&!/Local[0-9]|Original signup post|Private handoff/.test(JSON.stringify(other.data))&&
     (await get(officerCookie,'handoff',2)).status===409&&(await get(officerCookie,'handoff',1,3)).status===409);
   const allLines=async()=>JSON.stringify([await view(o),await view(o,'page:2')]);
   const tally='Planning only · 11 active requests · Tank 5 · Healer 5 · Melee 0 · Ranged 1';
   check('The complete private plan is identical across pages, never adds an existing No or withheld account',
     one.lines.includes(tally)&&two.lines.includes(tally)&&lines.includes('4 private or awaiting eligibility')&&
     lines.includes('1 visible in both lists · 0 at a previous time · 1 different at this time')&&
     lines.includes('0 places reserved by leaders')&&!JSON.stringify(ordinary).includes('Planning only'));
   await fixture('roles391');
   const roles=await allLines();
   check('Active roles, bench, tentative and absent are distinct intentions with no automatic seat or RSVP',
     roles.includes('8 active requests · Tank 3 · Healer 3 · Melee 1 · Ranged 1')&&
     roles.includes('Bench 1 · Tentative 1 · Absent 1')&&await replies()===before);
   await sql('UPDATE characters SET verified_at=NULL WHERE discord_id=?',member(1)).run();
   const withheld=await allLines();
   check('An unverified account drops out of both the names and role breakdown until it requalifies',
     withheld.includes('7 active requests · Tank 3 · Healer 3 · Melee 0 · Ranged 1')&&
     !withheld.includes('Local1 ·')&&withheld.includes('5 private or awaiting eligibility'));
   await sql('UPDATE characters SET verified_at=2 WHERE discord_id=?',member(1)).run();
   await fixture('end391');
   const changedEnd=await allLines();
   check('When durations disagree the organizer cannot mistake a stale count for current availability',
     changedEnd.includes('Planning paused')&&!changedEnd.includes('active requests'));
   await fixture('ok');
   await sql('UPDATE community_event_signups SET rsvp_starts_at=? WHERE event_id=?',starts-60,id).run();
   const movedReply=await allLines();
   check('A response at the previous time is separate from current differences and never added to the plan',
     movedReply.includes(tally)&&movedReply.includes('1 at a previous time · 0 different at this time'));
   await sql('UPDATE community_event_signups SET rsvp_starts_at=? WHERE event_id=?',starts,id).run();
   await sql("UPDATE community_event_signups SET write_nonce=? WHERE event_id=? AND discord_id=?",'w'.repeat(22),id,member(11)).run();
   check('Different write nonce keeps an old opt-in private',!(await allLines()).includes('Local11'));
   await sql("UPDATE community_event_signups SET write_nonce=? WHERE event_id=? AND discord_id=?",nonce,id,member(11)).run();
   await sql("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',?,unixepoch(),json_array('startsAt'))",id,o.id).run();
   check('An intervening move hides the earlier opt-in even if the time moves back',!(await allLines()).includes('Local11'));
   await fixture('changed');
   const changed=(await get(officerCookie)).data,more=(await get(officerCookie,'handoff',1,2)).data;
   const fresh=[...changed.lines,...more.lines].join('\n');
   check('A later GET reads changed upstream preferences across pages without another connection or RSVP',
     fresh.includes('Melee · Local1 · Awaiting confirmation')&&!fresh.includes('Tank · Local1 · Awaiting confirmation'));
   for(const mode of ['failed','denied','moved']){
     await fixture(mode);
     check('The organizer sees no stale live handoff on '+mode,(await get(officerCookie)).status===409);
   }
   const login=(await get(officerCookie,'signup')).data,memberLogin=(await get(regularCookie,'signup')).data;
   check('An unavailable provider leaves signup controls and local actor-specific handoff hints in place',
     login.handoff===true&&login.handoffManager===true&&memberLogin.handoff===true&&memberLogin.handoffManager===false);
   await fixture('ok');
   const keys=[];
   for(const [n,who] of [r.id,member(1)].entries()){
     keys.push(legacyPrefix392+id+':'+await privacySubjectKey(env,who));
     await sql("INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())",keys[n],
       JSON.stringify({origin:n?'tank':'ranged',position:n+1,entered:starts-9000+n,latest:n?'tank':'ranged',source:thread,nonce,starts,
       retain:ends+86400,plan:'protected',version:'c'.repeat(16)})).run();
   }
   const protectedView=await view(o);
   check('An active paired date rejects replacement and disconnection',
     !protectedView.definition&&!protectedView.actions.some(x=>x.label.includes('Disconnect'))&&
     await denied(()=>operations343(env,o,event,'transfer','form',{id:thread})));
   const select=async v=>(await view(o,v.value)).actions.find(x=>x.label.startsWith('Reserve one place'));
   const holds=await Promise.all(protectedView.actions.filter(x=>x.label.startsWith('Plan #')).map(select));
   check('Original order, private plan and signed Discord choices stay within the interaction limits',
     holds.length===2&&holds.every(h=>h.value.length<=100)&&JSON.stringify(await shortcut(o)).includes('Plan #1'));
   await sql("UPDATE community_events SET capacity=1 WHERE id=?",id).run();
   const held=()=>sql('SELECT '+legacyPlaces392('?1')+' n',id).first('n');
   check('Other people cannot reserve a place or use a stale source',await denied(()=>view(r,holds[0].value)));
   await fixture('changed');
   check('An upstream role change invalidates the planning token',await denied(()=>view(o,holds[0].value)));
   await fixture('ok');
   const results=await Promise.allSettled(holds.map(h=>view(o,h.value)));
   check('Two requests for the last place reserve one without touching either RSVP',
     results.filter(x=>x.status==='fulfilled').length===1&&await held()===1&&await replies()===before,JSON.stringify(results));
   const i=results.findIndex(x=>x.status==='fulfilled');
   check('A second use cannot move or release the planned place',await denied(()=>view(o,holds[i].value)));
   const person=[r.id,member(1)][i],alternate=[member(1),r.id][i];
   const original='Plan #'+(i+1)+' ';
   for(const marker of ['signupPause341','signupDeadline332']){
     const rule=marker==='signupPause341'?[marker]:[marker,1500];
     await sql("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',NULL,unixepoch(),?)",id,JSON.stringify(rule)).run();
     const closed=(await readCalendar219(env,o,id))[0];
     const run=(actor,value='view')=>operations343(env,actor,closed,'transfer',value,{});
     const list=await run(o),menu=await run(o,list.actions.find(x=>x.label.startsWith(original)).value);
     const release=menu.actions.find(x=>x.label.startsWith('Release planning hold'));
     check(marker+' preserves organizer navigation and closes all new plans and confirmations',
       closed.signup_cutoff<=Math.floor(Date.now()/1000)&&release&&menu.actions.length===2&&
       list.actions.filter(x=>x.label.startsWith('Plan #')).length===1&&
       !(await run(r)).actions.some(x=>x.label.startsWith('Confirm my'))&&
       (await get(officerCookie,'signup')).data.handoffManager&&!(await get(regularCookie,'signup')).data.handoff&&
       JSON.stringify(await shortcut(o)).includes('Signups are closed')&&await denied(()=>run(o,holds[1-i].value)));
     check(marker+' allows one signed release, never a different actor, replay, stale write or RSVP',
       await denied(()=>run(r,release.value))&&await held()===1&&!!await run(o,release.value)&&
       await held()===0&&await denied(()=>run(o,release.value))&&await denied(()=>view(o,holds[1-i].value))&&await replies()===before);
     await sql("DELETE FROM community_event_changes WHERE event_id=? AND json_extract(fields,'$[0]')=?",id,marker).run();
     const again=await select((await view(o)).actions.find(x=>x.label.startsWith(original)));
     await view(o,again.value);
   }
   await sql("UPDATE site_settings SET value=? WHERE key='discordDirectoryHidden'",
     JSON.stringify({[person]:'discord-only-optout-v1',[member(16)]:'discord-only-optout-v1'})).run();
   const privateAction=(await view(o)).actions.find(x=>x.label.startsWith('Review private hold'));
   const hidden=await view(o,privateAction.value);
   check('Private reservations still count and expose only release and navigation',
     hidden.lines.includes('Private reservation · identity unavailable')&&hidden.actions.length===2&&
     hidden.actions[1].label==='Release planning hold'&&await held()===1);
   await sql("UPDATE site_settings SET value=? WHERE key='discordDirectoryHidden'",JSON.stringify({[member(16)]:'discord-only-optout-v1'})).run();
   check('Visibility change invalidates the earlier anonymous release',await denied(()=>view(o,hidden.actions[1].value)));
   const add=who=>sql("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,write_nonce) VALUES(?,?,'yes',?,unixepoch(),?)",id,who,starts,nonce).run();
   await add(alternate);
   const changeTime=(seconds,stamp)=>env.DB.batch([
     sql('UPDATE community_events SET starts_at=starts_at+?1,ends_at=ends_at+?1,retain_until=retain_until+?1,nonce=?2 WHERE id=?3',seconds,stamp,id),
     ...retimeLegacy392(env,id,stamp)]);
   const keptUntil=async limit=>sql("SELECT count(*) n FROM site_settings WHERE key IN (?,?,?) AND value->>'retain'=? AND value->>'starts'=?",...keys,transfer,limit,starts).first('n');
   const delayed=await changeTime(172800,'l'.repeat(22));
   check('Postponing past the initial cleanup keeps both histories and the pairing, with the same original start',
     delayed[1].meta.changes===3&&await keptUntil(ends+3*86400)===3&&
     (await env.DB.batch(retimeLegacy392(env,id,'s'.repeat(22))))[0].meta.changes===0);
   check('A move cannot lend a protected spot to someone else before restoring the original date',await held()===1);
   const moved=(await readCalendar219(env,o,id))[0];
   const local=(actor,v='view')=>operations343(env,actor,moved,'transfer',v,{});
   const protectedHolds=await local(o);
   check('After a move organizers can review a blind local hold without opening transfers or showing source details',
     protectedHolds.actions.length===1&&protectedHolds.actions[0].label.startsWith('Review hold ')&&
     !protectedHolds.links&&!privateOnly.test(JSON.stringify(protectedHolds))&&
     (await get(officerCookie,'signup')).data.handoffManager&&!(await get(regularCookie,'signup')).data.handoff);
   const releaseOnly=await local(o,protectedHolds.actions[0].value),release=releaseOnly.actions[1];
   check('Only the organizer can release the reviewed version at the new time, once',
     release.label.startsWith('Release hold ')&&await denied(()=>local(r,release.value))&&
     await denied(()=>view(o,release.value))&&await held()===1&&!!await local(o,release.value)&&
     await denied(()=>local(o,release.value))&&await held()===0);
   await changeTime(-172800,'e'.repeat(22));
   check('Moving back shortens the retention window again',await keptUntil(ends+86400)===3);
   await view(o,(await select((await view(o)).actions.find(x=>x.label.startsWith(original)))).value);
   await fixture('failed');
   const outage=await view(o);
   check('An upstream outage keeps local release available without returning cached names',outage.actions.length===1&&
     outage.actions[0].label.startsWith('Review hold ')&&!outage.links&&!privateOnly.test(JSON.stringify(outage)));
   await fixture('ok');
   const accept=who=>decideRaidSignup307(env,o,event,o.deadline,who,0,'accepted');
   check('Protected seat blocks another offer',!await accept(alternate)&&await held()===1);
   await add(person);
   check('A matching player trades the hold for one normal seat decision',await held()===1&&await accept(person)&&await held()===0);
   await sql('DELETE FROM community_event_signups WHERE event_id=? AND discord_id IN (?,?)',id,person,alternate).run();
   await env.DB.batch([clearSettingsAttribution348(env,person,await privacySubjectKey(env,person)),clearSettingsAttribution348(env,alternate,await privacySubjectKey(env,alternate))]);
   check('Erasure clears both blind source and actively reserved preferences',!await sql('SELECT 1 FROM site_settings WHERE key IN (?,?)',...keys).first()&&await held()===0);
   await sql("UPDATE site_settings SET value=json_set(value,'$.data','') WHERE key=?",transfer).run();
   const after=(await get(officerCookie,'signup')).data;
   check('A disconnected date loses the shortcut, and no handoff read or refresh wrote an Olympus RSVP',
     !after.handoff&&!after.handoffManager&&(await get(officerCookie)).status===409&&await replies()===before);
 }finally{
   Object.assign(pair,previous);
   await fixture(null);
   await env.DB.batch([
     sql('DELETE FROM site_settings WHERE key=?',transfer),
     visibility?sql("UPDATE site_settings SET value=? WHERE key='discordDirectoryHidden'",visibility.value):sql("DELETE FROM site_settings WHERE key='discordDirectoryHidden'"),
     sql('DELETE FROM community_events WHERE id=?',id),
     sql('DELETE FROM characters WHERE discord_id LIKE ?',pattern),
     sql('DELETE FROM members WHERE discord_id LIKE ?',pattern),
     sql('DELETE FROM site_users WHERE discord_id LIKE ?',pattern)
   ]);
 }
}
