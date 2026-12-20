export async function checkInvites395({env,check,api,regularCookie,officerCookie,o,r}){
 const db=env.DB,at=Math.floor(Date.now()/1000);
 const request=(op,body={},cookie=officerCookie,held=false)=>api(cookie,'/raid-planning',
    {action:'invite395',op,...body},'POST',{...env,DISCORD_BOT_TOKEN:held==='wrong'?'i395wrong':held?'i395held':'i395'});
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
   const result=await good('send',send,officerCookie,held);
   const pending=await good('list',arg);
   check('only one invitation, no auto-RSVP or retry after ambiguous provider result',result.delivery===(held?'held':'sent')&&
     pending.pending.length===1&&pending.pending[0].delivery===result.delivery&&
     (await request('send',send)).status===409&&!await replies());
   const custody=await db.prepare("SELECT state,message_id FROM privacy_provider_messages WHERE operation_id GLOB ?1").bind('raid-invite395:'+event+':*').first();
   check('only an exact single-user message can be retained for cleanup',held?custody?.state==='unknown'&&custody.message_id===null:
     custody?.state==='known'&&custody.message_id==='800000000000039501');
   const sent=await posts(),msg=sent[before];
   check('explicit one-user mention only, no private title or notes',sent.length===before+1&&
     JSON.stringify(msg.allowed_mentions)===JSON.stringify({parse:[],users:[r.id]})&&msg.enforce_nonce===true&&
     msg.content.startsWith('<@'+r.id+'>')&&!msg.content.includes('Private')&&!msg.content.includes('@everyone'));
   const self=await good('inbox',{},regularCookie),mine=self.invitations.find(i=>i.id===event);
   check('only recipient sees the personal invitation after login',mine?.suggestedRole==='healer'&&
     !(await good('inbox')).invitations.some(i=>i.id===event));
   const reply={event,viewer:self.viewer,key:mine.key,choice:held?'absent':'tank'};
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
}
