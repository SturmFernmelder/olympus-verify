import {runApprovals417,reviewOffer417} from '../src/raid-approval417';
import {applicationFixture417} from './raid_applications417_runtime.mjs';

export async function checkApprovals417({env,check,api,officerCookie,regularCookie,o,r,id,receipt}){
 const db=env.DB;
 const read=async cookie=>(await api(cookie,'/event?id='+id,null,'GET',env)).data;
 const inbox=async cookie=>(await api(cookie,'/raid-planning',{action:'invite395',op:'inbox'},'POST',env)).data.offers?.find(x=>x.id===id);
 const {viewer}=(await api(regularCookie,'/raid-planning?view=signup&event='+id,null,'GET',env)).data;
 const confirm=fields=>api(regularCookie,'/raid-planning',{viewer,event:id,revision:1,action:'confirmSeat374',offerRevision:1,...fields},'POST',env);
 const apply=await api(regularCookie,'/events/rsvp',{eventId:id,revision:0,eventRevision:1,status:'yes',...applicationFixture417()},'PUT',env);
 if(apply.status!==200)throw Error('application 417 '+JSON.stringify(apply.data));
 const {ref}=(await read(officerCookie)).signups[0];
 // Emulate a saved .416 application. A missing name must block even a current offer.
 await db.prepare("UPDATE community_event_signups SET character_name=NULL,character_key=NULL WHERE event_id=?").bind(id).run();
 // Changing a character clears its former class by trigger. Record the
 // legacy class separately, just as the old independent class form did.
 await db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,revision,note) VALUES(?,?,'warrior','protection',1,'Private note')").bind(id,r.id).run();
 const decision=await api(officerCookie,'/events/decide',{eventId:id,entries:[{ref,decision:'accepted',revision:0}]},'POST',env);
 const {event}=await read(regularCookie);
 check('approved applicant has a private pending seat and a personal inbox notification',
    decision.data.results?.[0].result==='ok'&&event.myOffer?.needsApplication&&event.mine.status==='tentative'&&
    (await inbox(regularCookie))?.deadline===event.myOffer.deadline&&!await inbox(officerCookie));
 const sent=await runApprovals417(env);
 const forum=async()=>(await (await fetch('https://discord.com/__fixture/raid-forum342',{method:'POST',body:'{}'})).json()).offers;
 const [post]=await forum();
 check('only the approved applicant is mentioned once in the authenticated signup thread '+sent,
   sent==='known'&&post?.channel_id===receipt.threadId&&post.mentions.length===1&&post.mentions[0].id===r.id&&
   post.allowed_mentions.parse.length===0&&!/@everyone|@here|<@&/.test(post.content)&&
   await runApprovals417(env)==='idle'&&(await forum()).length===1);
 const click=actor=>reviewOffer417(env,actor,{type:3,guild_id:actor.guild,application_id:env.DISCORD_APP_ID,
   member:{user:{id:actor.id}},message:post,channel_id:post.channel_id,
   data:{component_type:2,custom_id:post.components[0].components[0].custom_id}});
 check('the Discord shortcut opens a private review for the recipient only',
   (await click(r)).id===id&&await click(o).then(()=>false,()=>true));
 const missing=await confirm({});
 const row=await db.prepare('SELECT s.revision signupRevision,d.revision signupDetailsRevision FROM community_event_signups s JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id WHERE s.event_id=?').bind(id).first();
 const swap=await confirm(applicationFixture417('tank',{...row,signupClass:'paladin',signupSpec:'protection'}));
 const preserved=await db.prepare('SELECT s.status,d.class_name,d.spec FROM community_event_signups s JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id WHERE s.event_id=?').bind(id).first();
 check('an incomplete reply cannot replace its approved class while confirming',
   swap.status===409&&preserved.status==='tentative'&&preserved.class_name==='warrior'&&preserved.spec==='protection');
 const complete=await confirm(applicationFixture417('tank',row));
 const details=await db.prepare('SELECT note,revision FROM raid_signup_details333 WHERE event_id=? AND discord_id=?').bind(id,r.id).first();
 check('completing a missing name retains the original private note and advances its revision',
   details?.note==='Private note'&&details.revision===2&&!JSON.stringify(post).includes('Private note'));
 check('complete a legacy seat offer explicitly from the other platform without a duplicate signup '+complete.status+' '+(complete.data.error||''),
    missing.status!==200&&complete.status===200&&!await inbox(regularCookie)&&(await read(regularCookie)).event.mine.status==='yes'&&
    await db.prepare('SELECT COUNT(*) n FROM community_event_signups WHERE event_id=?').bind(id).first('n')===1);
}
