import {readRaidTemplate340} from '../src/raid-extra330';
import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {checkWebAssistants373} from './raid_web_assistants373_runtime.mjs';
import {readCalendar219} from '../src/guild-calendar219';
import {eventForm338,ownAnswers338} from '../src/raid-signup-answers338';
import {seriesView336} from '../src/raid-series336';
import {ASMONGOLD_ID} from '../src/forever-discord';
import {siteMemberLink,siteEntryReturn,siteLoginLocation,siteLoginReturn,siteReturnFromVerifiedState,siteReturnLocation} from '../src/site-return';

export async function checkWebPlanning340(env,check,api,officerCookie,regularCookie,o,m){
 const db=env.DB,endpoint='/raid-planning',at=Math.floor(Date.now()/1000);
 const planner='community/raid-planner',entry=new URL(siteMemberLink(env.SITE_HOST,planner));
 const plannerLogin=new URL(siteLoginLocation(siteEntryReturn(entry)),entry);
 const plannerState=btoa(JSON.stringify({issuedAt:at,returnTo:siteLoginReturn(plannerLogin)}))+'n';
 check('Forever planner deep link survives verified sign-in while nested targets stay denied',
   siteReturnLocation(siteReturnFromVerifiedState(plannerState,at))==='/#/'+planner &&
   siteEntryReturn(new URL('/?to=community/raid-planner/private',entry))===null);
 const get=(cookie,view,extra={})=>api(cookie,endpoint+'?'+new URLSearchParams({view,...extra}),null,'GET',env);
 const viewers=new Map();
 const post=(cookie,body)=>api(cookie,endpoint,{viewer:viewers.get(cookie),...body},'POST',env);
 const member=async(v,ex)=>get(regularCookie,v,ex),organizer=async(v,ex)=>get(officerCookie,v,ex);
 const current=await organizer('templates'),regular=await member('templates');
 if(current.status!==200||!current.data.organizer)throw Error('web template authority '+current.status+' '+JSON.stringify(current.data));
 viewers.set(officerCookie,current.data.viewer);viewers.set(regularCookie,regular.data.viewer);
 await checkWebAssistants373(env,check,api,officerCookie,regularCookie,o,m,post);
 const slot='farm',prior=current.data.slots.find(r=>r.slot===slot),priorRow=await db.prepare('SELECT key,value,updated_at FROM site_settings WHERE key=?').bind('raid-signup-template330:'+o.guild+':'+slot).first();
 const edit={action:'template',slot,revision:prior.revision,minutes:75,capacity:10,tank:1,healer:2,damage:7,rules:'role/healer=2',questions:'Which day do you prefer?',emoji:'healer=💚'};
 const switched=await post(officerCookie,{...edit,viewer:regular.data.viewer});
 check('a form opened by another account cannot act after a signed-in account switch',switched.status===403&&switched.data.error==='raid_account_changed');
 const old=await api(officerCookie,endpoint,{viewer:current.data.viewer,...edit},'POST',env,{'X-Olympus':'1'}),
  malformed=await api(officerCookie,endpoint,{viewer:current.data.viewer,...edit},'POST',env,{'X-Olympus':'old'}),
  cross=await api(officerCookie,endpoint,{viewer:current.data.viewer,...edit},'POST',env,{Origin:'https://elsewhere.invalid'}),
  venue=await api(regularCookie,endpoint+'?view=wallet',null,'GET',{...env,FOREVER_RAID_CHANNEL_ID:ASMONGOLD_ID});
 check('outdated original page gets actionable refresh and a foreign origin or incorrect Forever venue cannot write or read the planner',
  old.status===409&&old.data.error==='reload'&&malformed.status===403&&cross.status===403&&venue.status>=400);
 const basic={action:'scheduleBasic',operation:crypto.randomUUID(),title:'Plain member raid',starts:new Date((at+86400)*1000).toISOString().replace(/\.\d{3}Z$/,'Z'),minutes:60,capacity:20,details:'Bring water'};
 const plainDenied=await post(regularCookie,basic),plain=await post(officerCookie,basic),again=await post(officerCookie,basic);
 if(plain.status!==200)throw Error('basic web schedule '+plain.status+' '+JSON.stringify(plain.data));
 const basicEvent=(await readCalendar219(env,m,plain.data.eventId))[0];
 check('organizer creates a basic guild raid without any template; one original operation replays and a normal attendee cannot schedule',
   plainDenied.status>=400&&plain.data.eventId===again.data.eventId&&basicEvent.title===basic.title&&basicEvent.duration_min===60&&basicEvent.capacity===20&&basicEvent.signup_form===null&&basicEvent.seat_policy===null);
 // An older date has no automatic first publication pending.
 await db.prepare("DELETE FROM site_settings WHERE key='raid-forum342:'||?").bind(basicEvent.id).run();
 await db.prepare('UPDATE community_events SET created_at=1790000000 WHERE id=?').bind(basicEvent.id).run();
 const fill={action:'operation343',tool:'fill394',event:basicEvent.id,revision:basicEvent.revision,value:'preview:1',fields:{}};
 const offered=async read=>(await read('signup',{event:basicEvent.id})).data.tools.some(t=>t.key==='fill394');
 const preview=await post(officerCookie,fill);
 check('the website exposes the signed raid fill-in preview only to the organizer and records no send',
   await offered(organizer)&&!await offered(member)&&preview.data.actions?.[0]?.label==='Send @everyone now'&&
   preview.data.lines.some(line=>line.includes('Healer'))&&(await post(regularCookie,fill)).status>=400&&
   !await db.prepare('SELECT 1 FROM site_settings WHERE key=?').bind('raid-fill-in394:'+basicEvent.id).first());
 await db.prepare('DELETE FROM community_events WHERE id=?').bind(plain.data.eventId).run();
 const denied=await post(regularCookie,edit),written=await post(officerCookie,edit),stale=await post(officerCookie,edit);
 if(written.status!==200)throw Error('web template write '+written.status+' '+JSON.stringify(written.data));
 const saved=await readRaidTemplate340(env,o,slot);
 check('real website officer manages shared Discord template; another member sees no settings and a stale write stays held',regular.status===200&&!regular.data.organizer&&!regular.data.slots.length&&denied.status>=400&&stale.status===409&&saved.settings.seatPolicy.limits[0].max===2&&saved.settings.signupForm.questions[0]===edit.questions);
 const operation=crypto.randomUUID(),body={action:'schedule',slot,revision:saved.revision,operation,title:'Shared website raid',starts:new Date((at+86400)*1000).toISOString().replace(/\.\d{3}Z$/,'Z'),details:'Registered website input'};
 const [a,b]=await Promise.all([post(officerCookie,body),post(officerCookie,body)]);
 if(a.status!==200||b.status!==200)throw Error('web scheduling '+a.status+'/'+b.status+' '+JSON.stringify(a.data));
 const id=a.data.eventId,ex={event:id},original=await organizer('operation',{operation}),foreign=await member('operation',{operation}),other=await post(officerCookie,{...body,title:'Different input'});
 const e=(await readCalendar219(env,m,id))[0];
 // A browser may retry a template schedule after an upgrade. Rebuild the
 // original event-create-v1 record independently from its persisted fields.
 const stored=await db.prepare('SELECT * FROM community_events WHERE id=?').bind(id).first(),t=JSON.parse(stored.role_targets);
 const legacy=JSON.stringify(['event-create-v1',stored.title,stored.details,stored.starts_at,stored.duration_min,stored.capacity,
    t?JSON.stringify({tank:t.tank,healer:t.healer,damage:t.damage}):null]);
 const v1=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(legacy))),x=>x.toString(16).padStart(2,'0')).join('');
 check('browser retry recognizes the pre-profile event record with seat limits and signup questions',
    stored.op_hash===v1&&(await post(officerCookie,body)).data.eventId===id);
 check('lost or concurrent browser schedule returns one real native raid, scoped operation readback and immutable form; changed draft cannot duplicate it',id===b.data.eventId&&original.data.event.id===id&&foreign.data.event===null&&other.status===409&&eventForm338(e).questions[0]===edit.questions&&e.capacity===10);
 const enrolled=await api(regularCookie,'/events/rsvp',{eventId:id,revision:0,status:'yes',eventRevision:1,
   ...applicationFixture417('healer',{signupSpec:'discipline',signupAnswers:['Friday']})},'PUT',env);
 const offer=enrolled.data.event?.myOffer;
 if(offer)check('the automatic healer offer needs the applicant’s confirmation before further class edits',
   (await post(regularCookie,{action:'confirmSeat374',event:id,revision:1,offerRevision:offer.revision})).status===200);
 const own=(await member('signup',ex)).data;
 if(enrolled.status!==200||!own.own)throw Error('web RSVP '+enrolled.status+' '+JSON.stringify(enrolled.data.error));
 {
 const preview=(await organizer('signup',ex)).data;
 const copy={action:'copySetup',event:id,revision:preview.revision,operation:crypto.randomUUID(),title:'Another run',details:'Bring water.',starts:body.starts};
 const duplicate=await post(officerCookie,copy),again=await post(officerCookie,copy);
 const target=duplicate.data.eventId;
 const [cloned]=target?await readCalendar219(env,m,target):[];
 check('officer copies a guild setup once with fresh seats, no inherited notes and no membership escalation',
   !!preview.copy&&!own.copy&&duplicate.status===200&&again.data.eventId===target&&target!==id&&cloned.capacity===10&&
   eventForm338(cloned).questions[0]===edit.questions&&cloned.details===copy.details&&
   await db.prepare("SELECT COUNT(*) FROM community_event_signups WHERE event_id=?").bind(target).first('COUNT(*)')===0&&
   (await post(regularCookie,{...copy,operation:crypto.randomUUID()})).status>=400&&
   (await post(officerCookie,{...copy,revision:preview.revision+1,operation:crypto.randomUUID()})).status===409);
 if(target&&target!==id)await db.batch([db.prepare("DELETE FROM site_settings WHERE key='raid-forum342:'||?").bind(target),
   db.prepare('DELETE FROM community_events WHERE id=?').bind(target)]);
 }
 const self=({revision,own})=>({event:id,revision,signupRevision:own.signupRevision,detailRevision:own.detailRevision});
 const cls=await post(regularCookie,{...self(own),action:'class',cls:'priest',spec:'holy'});
 const afterClass=(await member('signup',ex)).data;
 const note=await post(regularCookie,{...self(afterClass),action:'note',note:'Private officer note'});
 const afterNote=(await member('signup',ex)).data;
 const ans=await post(regularCookie,{...self(afterNote),action:'answers',answerRevision:afterNote.own.answerRevision,answers:['Tuesday only']});
 if(cls.status!==200||note.status!==200||ans.status!==200)throw Error('Web profile changes '+JSON.stringify([cls.status,note.status,ans.status,cls.data.error,note.data.error,ans.data.error,!!offer,self(own),self(afterClass),self(afterNote)]));
 const mine=await member('signup',ex),privateNotes=await organizer('roster',ex),privateAnswers=await organizer('responses',ex);
 const regularRead=await member('responses',ex),native=await ownAnswers338(env,m,e);
 check('website participant edits class, spec, owner note and answers; native reads use the same rows and manager-only pages protect answers',cls.status===200&&note.status===200&&ans.status===200&&mine.data.own.cls==='priest'&&mine.data.own.note==='Private officer note'&&privateNotes.data.rows[0].class_name==='priest'&&privateAnswers.data.rows[0].answers[0].answer==='Tuesday only'&&regularRead.status>=400&&native.answers_json.includes('Tuesday only'));
 const set={event:id,revision:1,action:'targets',targets:'priest/holy=2'},targetDenied=await post(regularCookie,set),target=await post(officerCookie,set);
 const cutoff=await post(officerCookie,{event:id,action:'deadline',revision:2,minutes:45}),observed=await organizer('signup',ex);
 const seq=await post(officerCookie,{event:id,revision:3,action:'series',seriesRevision:0,zone:'America/Chicago',weeks:2,wall:new Date((at+7*86400)*1000).toISOString().slice(0,16)}),seqState=await seriesView336(env,o,id),seqHold=await post(regularCookie,{event:id,revision:3,action:'stopSeries',seriesRevision:1}),seqStop=await post(officerCookie,{event:id,revision:3,action:'stopSeries',seriesRevision:1});
 check('shared composition and signup deadline, timezone series creation and stop obey event revision and original organizer authority',targetDenied.status>=400&&target.status===200&&cutoff.status===200&&observed.data.targets[0].seats===2&&observed.data.starts-observed.data.signupCutoff===2700&&seq.status===200&&seqState.s.weeks===2&&seqState.s.zone==='America/Chicago'&&seqHold.status>=400&&seqStop.status===200);
 const rolling=await post(officerCookie,{event:id,revision:3,action:'openRoll',round:1});
 await db.prepare("UPDATE community_event_signups SET decision='accepted' WHERE event_id=? AND discord_id=?").bind(id,m.id).run();
 const [r,s]=await Promise.all([post(regularCookie,{event:id,revision:3,action:'draw',round:1}),post(regularCookie,{event:id,revision:3,action:'draw',round:1})]),receipt=await organizer('results',{...ex,round:'1'}),readHold=await member('results',{...ex,round:'1'});
 check('browser roll returns one receipt through simultaneous clicks; the current event organizer can read results and regular participants cannot',rolling.status===200&&r.status===200&&s.status===200&&r.data.receipt===s.data.receipt&&receipt.data.rows.length===1&&readHold.status>=400);
 const start=at-900;
 await db.batch([db.prepare('UPDATE community_events SET starts_at=?,ends_at=? WHERE id=?').bind(start,start+4500,id),db.prepare('UPDATE community_event_signups SET rsvp_starts_at=? WHERE event_id=? AND discord_id=?').bind(start,id,m.id),
   db.prepare("INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_at,source) VALUES(?,?,'present',?,'officer')").bind(id,m.id,start+1)]);
 const eligible=await organizer('recipients',ex),ref=eligible.data.rows?.[0]?.ref;
 if(!ref)throw Error('web DKP eligibility '+eligible.status);
 const award={event:id,revision:3,action:'award',page:1,amount:11,ref};
 const grant=await post(officerCookie,award),replay=await post(officerCookie,award),cash=await member('wallet'),book=await organizer('ledger',ex),spend=await post(regularCookie,{event:id,revision:3,action:'spend',amount:3,lot:1});
 const reversed=await post(officerCookie,{event:id,revision:3,action:'reverse',receipt:spend.data.receipt}),noReverse=await post(regularCookie,{event:id,revision:3,action:'reverse',receipt:grant.data.receipt});
 check('web points use opaque recipient choices, own balance, organizer ledger and real atomic reversible receipts',grant.data.applied&&!replay.data.applied&&cash.data.balance>=11&&book.data.rows[0].amount===11&&spend.data.applied&&reversed.data.applied&&noReverse.status>=400&&!JSON.stringify(eligible.data).includes(m.id)&&!JSON.stringify(book.data).includes(m.id));
 const deniedSession=await get('olympus=invalid','signup',ex);
 check('signed-out session and private team namespace cannot enter the general guild planner',deniedSession.status>=400&&(await member('signup',{event:'missingGuildEvent'.padEnd(22,'z')})).status===404);
 await db.prepare('DELETE FROM raid_points339 WHERE event_id=?').bind(id).run();
 await db.prepare("DELETE FROM site_settings WHERE key='raid-forum342:'||?").bind(id).run();
 await db.prepare("DELETE FROM community_events WHERE id=?").bind(id).run();
 if(priorRow)await db.prepare('UPDATE site_settings SET value=?,updated_at=? WHERE key=?').bind(priorRow.value,priorRow.updated_at,priorRow.key).run();
 else await db.prepare('DELETE FROM site_settings WHERE key=?').bind('raid-signup-template330:'+o.guild+':'+slot).run();
}
