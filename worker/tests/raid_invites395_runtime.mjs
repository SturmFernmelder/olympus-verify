import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {checkPast421} from './raid_past_invites421_runtime.mjs';
export async function checkInvites395({env,check,api,regularCookie,officerCookie,o,r}){
 const db=env.DB,at=Math.floor(Date.now()/1000);
 await checkPast421({env,check,api,regularCookie,officerCookie,o,r});
 const request=(op,body={},cookie=officerCookie,held=false)=>api(cookie,'/raid-planning',
    {action:'invite395',op,...body},'POST',{...env,DISCORD_BOT_TOKEN:held==='former'?'i396former':held==='wrong'?'i395wrong':held?'i395held':'i395'});
 const good=async(...args)=>{
   const res=await request(...args);
   if(!res.data?.ok)throw Error('invite395 '+args[0]+' '+res.status+' '+res.data?.error+' '+res.data?.message);
   return res.data;
 };
 const posts=async()=> (await fetch('https://discord.com/__fixture/invite395')).json();
 for(const held of [false,true,'wrong']){
   const event=held==='wrong'?'invites395WrongDDDDDDD':held?'invites395HeldDDDDDDDD':'invites395SentDDDDDDDD';
   const arg={event};
   await db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'Private details',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(event,at+86400,o.id,at).run();
   const replies=()=>db.prepare('SELECT status,raid_role,decision FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(event,r.id).first();
   const {viewer,revision,canInvite}=await good('list',arg);
   const player=await good('list',arg,regularCookie);
   const base={event,user:r.id,role:'healer',viewer,revision};
   if(!held)check('an ordinary raid rejects the owner self-test flag',
     (await request('preview',{...base,user:o.id,selfTest:'mention'})).status!==200);
   check('only current organizer can invite a different eligible player',canInvite&&!player.canInvite&&!player.pending.length&&
     (await request('preview',{...base,viewer:player.viewer,user:o.id},regularCookie)).status===403&&
     (await request('preview',{...base,user:o.id})).status===409);
   const {token}=await good('preview',base);
   const send={...base,token};
   check('changed role, date revision and account cannot use the preview',!!token&&
     (await request('send',{...send,role:'tank'})).status===409&&
     (await request('send',{...send,revision:revision+1})).status===409&&
     (await request('send',send,regularCookie)).status===409&&!await replies());
   const before=(await posts()).length;
   if(!held){
     const quiet={...base,privateOnly:true},preview=await good('preview',quiet);
     check('private invitation review cannot be switched to a public mention or vice versa',
       preview.channel===null&&(await request('send',{...base,token:preview.token})).status===409&&
       (await request('send',{...quiet,token})).status===409);
     const ack=await good('send',{...quiet,token:preview.token});
     check('inbox-only invitation reaches the chosen player without messages or a seat',
       ack.delivery==='private'&&(await posts()).length===before&&!await replies()&&
       (await good('inbox',{},regularCookie)).invitations.some(x=>x.id===event));
     await db.prepare("DELETE FROM site_settings WHERE key GLOB ?1").bind('raid-tools343:invite354:'+event+':*').run();
   }
   const result=await good('send',send,officerCookie,held);
   const pending=await good('list',arg);
   check('only one invitation, no auto-RSVP or retry after ambiguous provider result',result.delivery===(held?'held':'sent')&&
     pending.pending.length===1&&pending.pending[0].delivery===result.delivery&&
     (await request('send',send)).status===409&&!await replies());
   const custody=await db.prepare("SELECT state,message_id FROM privacy_provider_messages WHERE operation_id GLOB ?1").bind('raid-invite395:'+event+':*').first();
   check('only an exact single-user message can be retained for cleanup',held?custody?.state==='unknown'&&custody.message_id===null:
     custody?.state==='known'&&custody.message_id==='800000000000039501');
   const sent=await posts(),msg=sent[before];
   check('invite includes the local Discord instant and a Central server label',
     msg.content.includes('<t:'+(at+86400)+':F>')&&/Server .* C[SD]T/.test(msg.content));
   check('explicit one-user mention only, no private title or notes',sent.length===before+1&&
     JSON.stringify(msg.allowed_mentions)===JSON.stringify({parse:[],users:[r.id]})&&msg.enforce_nonce===true&&
     msg.content.startsWith('<@'+r.id+'>')&&!msg.content.includes('Private')&&!msg.content.includes('@everyone'));
   const self=await good('inbox',{},regularCookie),mine=self.invitations.find(i=>i.id===event);
   check('only recipient sees the personal invitation after login',mine?.suggestedRole==='healer'&&
     !(await good('inbox')).invitations.some(i=>i.id===event));
   const reply={event,viewer:self.viewer,key:mine.key,choice:held?'absent':'tank',...(held?{}:applicationFixture417('tank',{signupRevision:0}))};
   check('another account cannot reply', (await request('reply',{...reply,viewer})).status!==200&&!await replies());
   await db.prepare("UPDATE community_events SET revision=revision+1,title='Updated raid' WHERE id=?").bind(event).run();
   check('same-time change invalidates the previous confirmation and retains the invitation without a repeat mention',
     (await request('reply',reply,regularCookie)).status===409 && (await posts()).length===before+1);
   const revised=(await good('inbox',{},regularCookie)).invitations.find(i=>i.id===event);
   check('current details shown before accepting a revised invitation',revised?.title==='Updated raid'&&revised.key!==reply.key);
   reply.key=revised.key;
   await good('reply',reply,regularCookie);
   const answer=await replies();
   check('only the participant supplies RSVP and role, never a seat',answer.status===(held?'no':'yes')&&
     (held||answer.raid_role==='tank')&&answer.decision!=='accepted');
   check('answered invitations disappear and cannot replace an existing reply',
     (await request('reply',{...reply,choice:'melee'},regularCookie)).status===409&&
     !(await good('inbox',{},regularCookie)).invitations.some(i=>i.id===event)&&
     !(await good('list',arg)).pending.length&&(await request('preview',base)).status===409&&
     JSON.stringify(answer)===JSON.stringify(await replies()));
   await db.batch([db.prepare("DELETE FROM privacy_provider_messages WHERE operation_id GLOB ?1").bind('raid-invite395:'+event+':*'),
     db.prepare('DELETE FROM site_settings WHERE key GLOB ?1').bind('raid-tools343:invite354:'+event+':*'),
     db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(event),
     db.prepare('DELETE FROM community_events WHERE id=?').bind(event)]);
 }
 // An invitation is consumed by either answer. Test the two personal choices
 // on separate dates, with one real Discord-shaped POST across both dates.
 const initial=(await posts()).length;
 for(const selfTest of ['mention','silent']){
   const ping=selfTest==='mention',event=('owner396'+selfTest).padEnd(22,'z'),arg={event};
   const sql=(query,...values)=>db.prepare(query).bind(...values);
   const replyRow=()=>sql('SELECT discord_id,status,raid_role,decision FROM community_event_signups WHERE event_id=?',event).first();
   const invites='raid-tools343:invite354:'+event+':*',operation='raid-invite395:'+event+':*';
   await sql(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,capacity,created_by,created_at,updated_at,retain_until)
     VALUES(?1,?1,'TEST ONLY · Invitation check',?2,60,?2+3600,20,?3,?4,?4,?2+86400)`,event,at+(ping?86400:172800),o.id,at).run();
   if(ping){
     const unmarked=await good('list',arg);
     check('a test title alone cannot authorize owner delivery',unmarked.selfTestOnly&&!unmarked.canSelfTest);
   }
   await sql("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',unixepoch(),?)",
     event,o.id,JSON.stringify(['raidCard381','Web planner','','organizer','1581033163721805924'])).run();
   const {viewer,revision,selfTestOnly,canSelfTest}=await good('list',arg);
   const base={event,user:o.id,role:'healer',viewer,revision,selfTest};
   check('an empty owner-created staff test date allows only the owner as recipient',selfTestOnly&&canSelfTest&&
     (await request('preview',{...base,user:r.id})).status!==200&&
     (await request('preview',{event,viewer,revision,user:r.id,role:'healer'})).status!==200);
   const preview=await good('preview',base),send={...base,token:preview.token};
   check('self-test mode is explicit and cannot be changed after preview',preview.selfTest===selfTest&&
     preview.channel===(ping?'#raid-announcements':null)&&
     (await request('send',{...send,selfTest:ping?'silent':'mention'})).status!==200);
   if(ping){
     check('live loss of guild ownership invalidates the reviewed delivery',
       !(await good('list',arg,officerCookie,'former')).canSelfTest&&
       (await request('send',send,officerCookie,'former')).status!==200);
     await sql(`INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at)
       SELECT id,?1,'yes',starts_at,unixepoch() FROM community_events WHERE id=?2`,r.id,event).run();
     check('a signup between review and send stops the self-test without disturbing it',
       (await request('send',send)).status!==200&&(await replyRow()).discord_id===r.id&&(await posts()).length===initial);
     await sql('DELETE FROM community_event_signups WHERE event_id=? AND discord_id=?',event,r.id).run();
   }
   const result=await good('send',send),pending=await good('list',arg);
   check('a test invitation does not RSVP or allow a repeat delivery',result.delivery===(ping?'sent':'private')&&
     pending.pending.length===1&&!pending.canSelfTest&&!await replyRow()&&(await request('send',send)).status!==200);
   const sent=await posts(),msg=sent[initial];
   check('both test modes together produce one explicit owner-only mention',sent.length===initial+1&&
     msg.content.includes('TEST ONLY')&&msg.content.includes('<@'+o.id+'>')&&!msg.content.includes('@everyone')&&
     JSON.stringify(msg.allowed_mentions)===JSON.stringify({parse:[],users:[o.id]}));
   if(ping){
     const receipt=await sql('SELECT state,subjects FROM privacy_provider_messages WHERE operation_id GLOB ?',operation).first();
     const refs=JSON.parse(receipt.subjects);
     check('the same sender and recipient appear once in message custody',receipt.state==='known'&&refs.length===1&&refs[0].id===o.id);
   }
   const own=await good('inbox'),mine=own.invitations.find(i=>i.id===event);
   check('the test appears only on the owner home page',mine?.suggestedRole==='healer'&&
     !(await good('inbox',{},regularCookie)).invitations.some(i=>i.id===event));
   const reply={event,viewer:own.viewer,key:mine.key,choice:ping?'healer':'absent',...(ping?applicationFixture417('healer',{signupRevision:0}):{})};
   await good('reply',reply);
   const answer=await replyRow();
   check('the owner can '+(ping?'confirm':'decline')+' exactly once without a seat or a new ping',
     answer.discord_id===o.id&&answer.status===(ping?'yes':'no')&&(!ping||answer.raid_role==='healer')&&
     answer.decision!=='accepted'&&(await request('reply',{...reply,choice:'melee'})).status===409&&
     !(await good('inbox')).invitations.some(i=>i.id===event)&&(await posts()).length===initial+1);
   await db.batch([sql('DELETE FROM privacy_provider_messages WHERE operation_id GLOB ?',operation),
     sql('DELETE FROM site_settings WHERE key GLOB ?',invites),
     sql('DELETE FROM community_event_signups WHERE event_id=?',event),
     sql('DELETE FROM community_event_changes WHERE event_id=?',event),
     sql('DELETE FROM community_events WHERE id=?',event)]);
 }
}
