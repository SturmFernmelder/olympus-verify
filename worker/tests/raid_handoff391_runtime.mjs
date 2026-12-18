import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {readCalendar219} from '../src/guild-calendar219';
import {operations343} from '../src/raid-ops343';
import {links389} from '../src/raid-linked-config389';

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
