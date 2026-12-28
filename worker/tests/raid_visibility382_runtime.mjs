import {applicationFixture417,rsvpFixture417} from './raid_applications417_runtime.mjs';
import {createCalendar219} from '../src/guild-calendar219';
import {visibleSql382,visibilityState382,visibility382} from '../src/raid-visibility382';
import {metadataFields219} from '../src/guild-calendar-metadata219';
import {communityScopedEraseStatements} from '../src/community-data-registry';
import {confirmSeat374} from '../src/raid-offers374';
import {raidSnapshot382} from '../src/raid-snapshot382';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {FOREVER_RAID_CHANNEL,VERIFY_APP_ID} from '../src/forever-discord';

export async function checkVisibility382(env,check,api,creator,member,owner,raider){
 const db=env.DB,start=Math.floor(Date.now()/1000)+259200;
 const raid=await createCalendar219(env,owner,{title:'Private card exercise',details:'Meet at the entrance.',starts:new Date(start*1000).toISOString(),minutes:90,capacity:20});
 const {id,revision:rev}=raid;
 const read=async(cookie=member)=>(await api(cookie,'/event?id='+id,null,'GET',env)).data;
 const update=async(body,cookie=member)=>{
   const app=['yes','tentative'].includes(body.status)?applicationFixture417(body.raidRole,{
     signupDetailsRevision:(await read(cookie)).event.mine?.signupDetailsRevision??0}):{};
   return api(cookie,'/events/rsvp',{eventId:id,eventRevision:rev,...app,...body},'PUT',env);
 };
 const choice=(e,cardChoice)=>({eventRevision:e.revision,revision:e.mine?.revision??0,cardChoice,cardStamp:e.cardVisibility.stamp});
 const visible=async()=>!!await db.prepare(`SELECT 1 FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
   WHERE e.id=?1 AND s.discord_id=?2 AND ${visibleSql382()}`).bind(id,raider.id).first();
 const snapshot=async()=>JSON.stringify(await db.prepare('SELECT * FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,raider.id).first());
 const state=()=>visibilityState382(env,raider,id,rev);
 const toggle=(action,stamp)=>visibility382(env,raider,id,rev,action,stamp);
 const hub=async (custom_id,a=raider,partial={})=>{
   const view=await raidHub222(env,a,{type:3,application_id:VERIFY_APP_ID,guild_id:a.guild,
     member:{user:{id:a.id}},channel_id:FOREVER_RAID_CHANNEL,
     message:{id:'800000000000382268',flags:64,channel_id:FOREVER_RAID_CHANNEL},
     data:{component_type:2,custom_id},...partial});
   assertGuildAnswer219(view);
   return view;
 };
 const unavailable=async(...args)=>{try{await hub(...args);return false;}catch{return true;}};
 const pick=(view,action)=>view.components?.flatMap(row=>row.components)
   .find(control=>control.custom_id?.split(':')[3]===action)?.custom_id;
 try{
   const first=(await read()).event;
   check('a new signup defaults to visible but no missing answer appears on a card',
     first.cardVisibility?.shown===false&&first.cardVisibility.hidden===false&&first.cardVisibility.canToggle===false&&(await state())===null);
   const pre=await hub(['r222',owner.id,owner.deadline,'event',id,rev,1].join(':'),owner);
   const beforeButton=pick(pre,'cardhide');
   if(!beforeButton)throw Error('Missing pre-signup hide option');
   await hub(beforeButton,owner);
   check('a member can hide before signing up without manufacturing an RSVP or changing another member’s default',
     (await read(creator)).event.cardVisibility.hidden===true&&!(await read(creator)).event.mine&&
     (await read()).event.cardVisibility.hidden===false);
   const body={...choice(first,'signup'),status:'yes',raidRole:'healer',remindMention:true};
   check('sharing cannot cross accounts, change venue or add a name without a saved answer',
     (await update(body,creator)).status===409&&(await update({...body,status:'no'})).status===400&&
     await visibilityState382({...env,FOREVER_RAID_CHANNEL_ID:undefined},raider,id,rev)===null&&!await visible());
   const wrote=await update({status:'yes',raidRole:'healer',remindMention:true,revision:0});
   if(wrote.status!==200)throw Error('Sharing signup rejected '+wrote.status+' '+wrote.data.error);
   const current=(await read()).event,original=await snapshot();
   check('an existing website signup without any sharing record is visible in Discord without returning the nonce',
     current.cardVisibility.shown&&current.cardVisibility.canToggle&&(await state())?.shown&&await visible()&&
     (await db.prepare("SELECT count(*) AS n FROM community_event_changes WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='raidVisibility382'").bind(id,raider.id).first()).n===0&&
     !JSON.stringify(current).includes(JSON.parse(original).write_nonce));
   const hide=await update(choice(current,'hide'));
   const hidden=await state();
   check('web hide preserves every signup field and stale actions do not opt back in',
     hide.status===200&&hide.data.shown===false&&hidden?.shown===false&&!await visible()&&
     (await update(choice(current,'show'))).status===409&&await snapshot()===original);
   const detail=await hub(['r222',raider.id,raider.deadline,'event',id,rev,1].join(':'));
   const info=pick(detail,'cardinfo');
   if(!info)throw Error('Private card has no visibility preview');
   const preview=await hub(info),showButton=pick(preview,'cardshow');
   check('private raid details open a separate preview before showing a name',
     !!showButton&&showButton.endsWith(':'+hidden.stamp)&&!await visible()&&await snapshot()===original);
   const alter=showButton.slice(0,-1)+(showButton.endsWith('X')?'Y':'X');
   check('the private preview refuses an expired control, a different actor, an old date, a foreign venue or a wrong post',
     await unavailable(showButton.replace(':'+raider.deadline+':',':1000000000:'))&&
     await unavailable(showButton,owner)&&await unavailable(showButton.replace(':'+id+':'+rev+':',':'+id+':'+(rev+1)+':'))&&
     await unavailable(showButton,raider,{guild_id:env.GUILD_ID})&&
     await unavailable(showButton,raider,{message:{flags:0,channel_id:FOREVER_RAID_CHANNEL}})&&
     await unavailable(showButton,raider,{channel_id:'800000000000382267'})&&
     await unavailable('r222:signup381:'+id+':'+rev+':cardinfo')&&!await visible());
   await hub(alter);
   check('an altered Show proof cannot modify either the signup or publication setting',!await visible()&&await snapshot()===original);
   const displayed=await hub(showButton),hideButton=pick(displayed,'cardhide');
   check('the stamped button consents only to current card visibility and offers an immediate hide action',
     !!hideButton&&await visible()&&await snapshot()===original&&pick(await hub(info),'cardhide')===hideButton);
   check('a different person or channel cannot withdraw the owner’s permission',
     await unavailable(hideButton,owner)&&await unavailable(hideButton,raider,{channel_id:'800000000000382267'})&&await visible());
   await hub(hideButton);
   await hub(showButton);
   check('a held Show cannot undo Hide and neither control changes any signup column',!await visible()&&await snapshot()===original);
   const fresh=await state();
   check('only a fresh Show applies. Hide invalidates the earlier private control even for the same answer',
     await toggle('show','xxxxxxxxxxxxxxxx')===null&&await toggle('show',fresh.stamp)===true&&await visible()&&
     await toggle('hide')===false&&!await visible()&&await toggle('show',fresh.stamp)===null&&await snapshot()===original);
   const newAnswer=(await read()).event;
   check('resubmitting stale consent with an answer cannot override a later Discord hide',
     await toggle('show',(await state()).stamp)===true&&await toggle('hide')===false&&
     (await update({...body,...choice(newAnswer,'signup')})).status===409&&await snapshot()===original&&!await visible());
   const show=await update(choice((await read()).event,'show'));
   check('sharing separately never changes a signup or a reminder preference',
     show.data.shown===true&&await visible()&&await snapshot()===original);
   const ref=(await read(creator)).signups[0].ref;
   const decided=await api(creator,'/events/decide',{eventId:id,entries:[{ref,revision:0,decision:'accepted'}]},'POST',env);
   const offered=(await read()).event;
   check('a seat offer and the explicit confirmation keep the original sharing choice',
     decided.data.results[0].result==='ok'&&offered.myOffer&&await visible()&&
     await confirmSeat374(env,raider,raid,offered.myOffer.revision)&&await visible());
   await db.prepare("UPDATE raid_signup_details333 SET spec='TestSpec',note='TestPrivateNote',revision=revision+1 WHERE event_id=? AND discord_id=?").bind(id,raider.id).run();
   await db.prepare(`INSERT INTO community_event_changes(event_id,actor,at,action,fields)
     SELECT event_id,discord_id,unixepoch(),'updated',json_array('raidGroup376',?3,decision_revision,3)
     FROM community_event_signups WHERE event_id=?1 AND discord_id=?2`).bind(id,raider.id,raid.starts_at).run();
   const fields=JSON.stringify((await raidSnapshot382(env,id,rev)).fields);
   check('an opted-in healer has the correct class and confirmed group without notes, spec or ID',
     fields.includes('Healer')&&fields.includes('G3')&&fields.includes('Priest')&&!fields.includes('TestSpec')&&
     !fields.includes('TestPrivateNote')&&!fields.includes(raider.id));
   const beforeWithdraw=await state();
   check('withdrawal removes the name and a new Discord signup retains the per-date setting, never a stale button',
     await rsvpFixture417(env,raider,id,rev,'absent')&&!await visible()&&
     await rsvpFixture417(env,raider,id,rev,'tank')&&await visible()&&await toggle('show',beforeWithdraw.stamp)===null);
   const newSignup=(await read()).event;
   const privateAnswer=await update({...choice(newSignup,'signupHidden'),raidRole:'tank',status:'yes'});
   check('web Hide with signup is atomic, top-level state is shared and the prior affirmative control is stale',
     privateAnswer.status===200&&!await visible()&&(await state())?.hidden===true&&
     (await update({...choice(newSignup,'signup'),raidRole:'healer',status:'yes'})).status===409&&!await visible());
   check('the new Hide and any older withdrawal record survive Discord re-answer, withdrawal and return',
     await rsvpFixture417(env,raider,id,rev,'melee')&&!await visible()&&
     await rsvpFixture417(env,raider,id,rev,'absent')&&!await visible()&&
     await rsvpFixture417(env,raider,id,rev,'tank')&&!await visible()&&(await read()).event.cardVisibility.hidden);
   const hiddenRows=JSON.stringify((await raidSnapshot382(env,id,rev)).fields);
   check('a new private answer counts once toward tank and no longer shows class or group',
     hiddenRows.includes('Tank')&&hiddenRows.includes('1 private')&&!hiddenRows.includes('Priest')&&!hiddenRows.includes('G3'));
   check('a new affirmative choice works for the replacement signup',await toggle('show',(await state()).stamp)&&await visible());
   // Exact .382 legacy records are narrower than the new per-date setting.
   await db.prepare(`INSERT INTO community_event_changes(event_id,actor,at,action,fields)
     SELECT event_id,discord_id,unixepoch(),'updated',json_array('raidVisibility382',1,rsvp_starts_at,write_nonce)
     FROM community_event_signups WHERE event_id=?1 AND discord_id=?2`).bind(id,raider.id).run();
   const move=(revision,offset)=>api(creator,'/events/update',{eventId:id,revision,startsAt:new Date((raid.starts_at+offset)*1000).toISOString()},'POST',env);
   check('moving a raid and restoring the original clock time does not resurrect an old opt-in',
     await visible()&&(await move(rev,3600)).status===200&&!await visible()&&(await move(rev+1,0)).status===200&&!await visible());
   const markers=(await db.prepare("SELECT fields FROM community_event_changes WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='raidVisibility382' ORDER BY id").bind(id,raider.id).all()).results;
   check('export supplies field names only and fails closed on malformed consent',
     markers.length>1&&markers.every(({fields})=>metadataFields219(fields)?.join()===
       (JSON.parse(fields)[1]?'raidCardSharingApproved':'raidCardSharingWithdrawn'))&&
     [['raidVisibility382',1],['raidVisibility382',0,'extra'],['raidVisibility382',1,start,'bad']]
       .every(v=>metadataFields219(JSON.stringify(v))===null));
   const erased='800000000000382299';
   await db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',?,unixepoch(),?)")
     .bind(id,erased,markers[0].fields).run();
   await db.batch(communityScopedEraseStatements(env,erased,['events']));
   check('the registered eraser unlinks and removes the visibility marker',
     !!await db.prepare("SELECT 1 FROM community_event_changes WHERE event_id=? AND actor IS NULL AND fields='[]'").bind(id).first());
 }finally{
   await db.prepare("DELETE FROM site_settings WHERE key='raid-move416:'||?").bind(id).run();
   await db.batch(['community_event_signups','community_event_changes','community_events']
     .map(t=>db.prepare('DELETE FROM '+t+' WHERE '+(t==='community_events'?'id':'event_id')+'=?').bind(id)));
 }
}
