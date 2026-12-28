// Use the actual authenticated /raid-planning route and D1. The only
// synthetic network service is Discord, including its delivery receipts.
export async function checkPast421({env,check,api,officerCookie,regularCookie,o,r}){
 const db=env.DB,sql=(s,...p)=>db.prepare(s).bind(...p),at=Math.floor(Date.now()/1000);
 const request=(op,b={},cookie=officerCookie,token='p421')=>api(cookie,'/raid-planning',
   {action:'invite395',op,...b},'POST',{...env,DISCORD_BOT_TOKEN:token});
 const good=async(...p)=>{
   const x=await request(...p);
   if(!x.data?.ok)throw Error('past421 '+p[0]+' '+x.status+' '+x.data?.message);
   return x.data;
 };
 const posts=async()=> (await fetch('https://discord.com/__fixture/past421')).json();
 const [event,prior,other,privateDate,held,skip]=['event','prior','other','staff','held','skip'].map(t=>('past421'+t).padEnd(22,'x'));
 const date=(id,when,title='Gear night')=>sql(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,?2,?3,60,?3+3600,?4,?5,?5,?6)`,id,title,when,o.id,at-99999,at+999999);
 const users=Array.from({length:45},(_,i)=>'80000000000420'+String(i).padStart(4,'0')),seed=JSON.stringify(users);
 const target=at+36000,history=at-36000;
 const signup=(id,user,status,decision,starts=history)=>sql(`INSERT INTO community_event_signups
   (event_id,discord_id,status,decision,rsvp_starts_at,updated_at) VALUES(?,?,?,?,?,unixepoch())`,id,user,status,decision,starts);
 const attend=(id,user,state='present')=>sql('INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_at) VALUES(?,?,?,unixepoch())',id,user,state);
 const marker=(id,json,user=null)=>sql("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',unixepoch(),?)",
   id,user,JSON.stringify(json));
 await db.batch([
  date(event,target,'Titan crew'),date(prior,history),date(other,history),date(privateDate,history),date(held,target+3600),date(skip,target+7200),
  marker(privateDate,['raidCard381','Web planner','','organizer','1581033163721805924'],o.id),
  marker(event,['raidTargeted414']),
  sql('INSERT INTO members(discord_id) SELECT value FROM json_each(?)',seed),
  sql(`INSERT INTO site_users(discord_id,username,first_login,last_login) SELECT value,'Crew '||substr(value,-4),unixepoch(),unixepoch() FROM json_each(?)`,seed),
  sql(`INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at)
    SELECT 'crew '||value,'Crew '||key,value,'member',unixepoch(),unixepoch() FROM json_each(?)`,seed),
  sql(`INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_at)
    SELECT ?1,value,'present',unixepoch() FROM json_each(?2) WHERE key<38`,prior,seed),
  attend(prior,r.id),attend(other,r.id),attend(privateDate,r.id),attend(other,o.id),
  signup(prior,users[38],'tentative','bench'),
  signup(prior,users[39],'no',null),signup(prior,users[40],'yes','declined'),
  signup(prior,users[41],'yes','accepted'),attend(prior,users[41],'absent'),
  signup(prior,users[42],'yes','accepted'),attend(prior,users[42],'excused'),
  signup(prior,users[43],'yes',null),marker(prior,['raidVisibility382',0,'date'],users[43]),
  attend(prior,users[44]),sql('UPDATE members SET banned=1 WHERE discord_id=?',users[44])
 ]);
 const list=await good('list',{event}),base={event,revision:list.revision,viewer:list.viewer};
 const {raids}=await good('past421',base),visible=raids.find(d=>d.id===prior);
 check('.421 lists retained past guild raids, excludes staff dates and separates previous signups',
   list.canInvitePast&&visible?.attendees===39&&visible.signups===1&&!raids.some(d=>[event,privateDate].includes(d.id)));
 const pick={...base,sources:[prior,other]},all={...pick,includeSignups:true};
 const {people}=await good('people421',pick),extra=(await good('people421',all)).people;
 check('.421 dedupes attendance and limits additional names to current prior Yes or Tentative',
   people.length===39&&people.every(p=>p.attended)&&extra.length===40&&extra.filter(p=>!p.attended).length===1&&
   !JSON.stringify(extra).includes(r.id)&&!JSON.stringify(extra).includes(users[0]));
 const mv=(await good('list',{event},regularCookie)).viewer;
 check('.421 no roster leakage through an ordinary member, private source or mixed source',
   (await request('people421',{...all,viewer:mv},regularCookie)).status===403&&
   (await request('people421',{...all,sources:[prior,privateDate]})).status===409);
 const selection={...all,users:extra.map(p=>p.id)},preview=await good('preview421',selection);
 const send={...selection,token:preview.token};
 check('.421 preview is silent and cannot be reused with more, fewer or different recipients',
   preview.people.length===40&&(await request('send421',{...send,users:send.users.slice(1)})).status===409&&
   (await request('send421',{...send,includeSignups:false})).status===409&&!(await posts()).length);
 await db.batch([marker(event,['raidVisibility382',0,'date'],users[0]),marker(event,['raidVisibility382',2,'date'],users[1]),
   marker(skip,['raidVisibility382',0,'date'],r.id)]);
 check('.421 destination Hide before signup and invalid visibility suppress invites and block a stale Send',
   (await good('people421',all)).people.length===38&&(await request('send421',send)).status===409&&
   (await request('preview',{...base,event:skip,role:'',user:r.id})).status===409&&!(await posts()).length);
 await db.batch([marker(event,['raidVisibility382',1,'date'],users[0]),marker(event,['raidVisibility382',1,'date'],users[1]),
   marker(skip,['raidVisibility382',1,'date'],r.id)]);
 const slot=await signup(event,users[0],'no',null,target).run();
 check('.421 new reply blocks stale sends',slot.meta.changes===1&&(await request('send421',send)).status===409&&
   (await good('people421',all)).people.length===39&&!(await posts()).length);
 await sql('DELETE FROM community_event_signups WHERE event_id=?',event).run();
 const fresh=await good('preview421',selection);
 const sent=await good('send421',{...selection,token:fresh.token});
 const writes=await posts(),m=writes[0];
 check('.421 exactly one allowlisted group, no public source, role or mass mention',
   writes.length===1&&sent.sent===40&&!sent.skipped&&!sent.held&&m.enforce_nonce===true&&
   m.allowed_mentions.parse.length===0&&m.allowed_mentions.users.length===40&&
   [r.id,...users.slice(0,39)].every(id=>m.allowed_mentions.users.includes(id))&&
   !m.content.includes('@everyone')&&!m.content.includes('<@&')&&!m.content.includes('Gear night')&&m.content.includes('Titan crew')&&
   m.content.includes('<t:'+target+':')&&m.components[0].components[0].url.includes(event));
 check('.421 invitation reaches recipient inbox, never replies, never seats and never duplicates',
   (await good('inbox',{},regularCookie)).invitations.some(v=>v.id===event)&&
   !(await sql('SELECT 1 FROM community_event_signups WHERE event_id=?',event).first())&&
   !(await good('people421',all)).people.length&&(await request('send421',send)).status===409&&(await posts()).length===1);
 const one=async(id,token)=>{
   const x={...pick,event:id,sources:[other]};
   const names=(await good('people421',x)).people;
   const y={...x,users:names.map(p=>p.id)};
   const pre=await good('preview421',y);
   return good('send421',{...y,token:pre.token},officerCookie,token);
 };
 const denied=await one(skip,'p421skip');
 check('.421 skips a player who has lost Forever membership',denied.skipped===1&&!denied.sent&&(await posts()).length===1);
 const uncertain=await one(held,'p421held');
 await sql("DELETE FROM site_settings WHERE key GLOB ?",'raid-tools343:invite354:'+held+':*').run();
 check('.421 unknown receipt still prevents group and one-person replay after withdrawal',
   uncertain.held===1&&!uncertain.sent&&(await posts()).length===2&&
   !(await good('people421',{...pick,event:held,sources:[other]})).people.length&&
   (await request('preview',{...base,event:held,role:'',user:r.id})).status===409);
 await db.batch([
   sql("DELETE FROM privacy_provider_messages WHERE operation_id GLOB 'raid-past421:past421*'"),
   sql("DELETE FROM site_settings WHERE key GLOB 'raid-tools343:invite354:past421*'"),
   ...['attendance','signups','changes'].map(t=>sql("DELETE FROM community_event_"+t+" WHERE event_id GLOB 'past421*'")),
   sql("DELETE FROM community_events WHERE id GLOB 'past421*'"),
   ...['characters','members','site_users'].map(t=>sql('DELETE FROM '+t+' WHERE discord_id IN (SELECT value FROM json_each(?))',seed))
 ]);
}
