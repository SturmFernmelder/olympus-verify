import {applicationFixture417,rsvpFixture417} from './raid_applications417_runtime.mjs';
import {createCalendar219,calendarRoster219} from '../src/guild-calendar219';
import {expireOffers374} from '../src/raid-offers374';
import {saveSeatSnapshot335} from '../src/raid-seat-policy335';
import {communityScopedEraseStatements} from '../src/community-data-registry';

export async function checkWebOffers374(env,check,api,creator,member,owner,applicant,post){
 const db=env.DB,ids=[],now=Math.floor(Date.now()/1000);
 const make=async(title,offset=43200,automatic=false,preference=null)=>{
   const raid=await createCalendar219(env,owner,{title,details:'Meet at the entrance.',starts:new Date((now+offset)*1000).toISOString(),minutes:90,capacity:1});
   const id=raid.id;
   ids.push(id);
   const read=async(cookie=member)=>(await api(cookie,'/event?id='+id,null,'GET',env)).data;
   const rsvp=async(status,revision=0,cookie=member)=>{
     const e=(await read(cookie)).event;
     const app=status==='no'?{}:applicationFixture417('healer',{signupDetailsRevision:e.mine?.signupDetailsRevision??0});
     return api(cookie,'/events/rsvp',{eventId:id,eventRevision:e.revision,revision,status,...app},'PUT',env);
   };
   const decide=async(entries)=>(await api(creator,'/events/decide',{eventId:id,entries},'POST',env)).data.results;
   const confirm=(offerRevision,cookie=member)=>post(cookie,{action:'confirmSeat374',event:id,revision:raid.revision,offerRevision});
   if(automatic){
     const {nonce}=await db.prepare('SELECT nonce FROM community_events WHERE id=?').bind(id).first();
     const saved=await saveSeatSnapshot335(env,id,nonce,{slot:'farm',version:1,limits:[]}).run();
     if(saved.meta.changes!==1)throw Error('Offer test failed to set automatic capacity');
   }
   if(preference?!await rsvpFixture417(env,applicant,id,raid.revision,preference):(await rsvp(automatic?'tentative':'yes')).status!==200)throw Error('Offer test application was refused');
   const ref=(await read(creator)).signups[0].ref;
   const accept=async(revision=0)=>(await decide([{ref,revision,decision:'accepted'}]))[0];
   return {id,read,rsvp,decide,confirm,ref,accept};
 };
 try{
   const q=await make('Final place',4*86400);
   const submitted=await q.accept(),offered=(await q.read()).event;
   const extra=await q.rsvp('yes',0,creator),secondRef=(await q.read(creator)).signups.find(s=>s.ref!==q.ref)?.ref;
   const trySecond=async()=> (await q.decide([{ref:secondRef,revision:0,decision:'accepted'}]))[0];
   check('another Yes remains a pending application when all seats have been offered',
     extra.status===200&&extra.data.event.openInterest&&extra.data.event.mine.decision===null&&
     extra.data.event.mine.status==='yes'&&(await trySecond()).result==='full');
   check('new dated leader acceptance creates an offer, preserves original intent and protects the place against a second assignment',
     submitted.result==='ok'&&submitted.revision===1&&offered.mine.status==='tentative'&&offered.mine.decision==='accepted'&&
     offered.mine.raidRole==='healer'&&offered.myOffer?.deadline===now+3*86400&&!offered.myOffer.flagged&&!offered.myOffer.expired&&
     (await trySecond()).result==='full');
   check('ordinary replies, stale organizer actions, repeated acceptance and another account cannot confirm or reset the offer',
     (await q.rsvp('yes',1)).data.error==='seat_offer_pending'&&(await q.rsvp('tentative',1)).data.error==='seat_offer_pending'&&
     (await q.confirm(1,creator)).status>=400&&(await q.accept()).result==='stale_revision'&&(await q.accept(1)).revision===1&&
     (await q.read()).event.myOffer?.revision===1);
   // Use a spare fixture account for the decision attribution only. The real
   // organizer and member sessions are used by all later runtime checks.
   const erased='800000000000374599';
   await db.prepare('UPDATE community_event_signups SET decided_by=? WHERE event_id=? AND discord_id=?').bind(erased,q.id,applicant.id).run();
   await db.batch(communityScopedEraseStatements(env,erased,['events']));
   check('erasing the organizer attribution preserves the offered place and its confirmation requirement',
     !!await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=? AND discord_id=? AND decided_by IS NULL').bind(q.id,applicant.id).first()&&
     (await q.read()).event.myOffer?.revision===1&&(await q.rsvp('yes',1)).data.error==='seat_offer_pending'&&
     (await trySecond()).result==='full');
   const ok=await q.confirm(1);
   if(ok.status!==200)throw Error('Member confirmation '+ok.status+' '+ok.data.error);
   const current=(await q.read(creator)).signups.find(s=>s.ref===q.ref).decisionRevision;
   check('full confirmed rosters remain open for interest without automatic bench or excess offers',
     (await q.rsvp('yes',1,creator)).data.event.mine.decision===null&&(await trySecond()).result==='full');
   const repeated=await q.accept(current),confirmed=(await q.read()).event;
   check('member confirmation is single-use and repeated assignment preserves the confirmed seat',
     ok.data.confirmed===true&&current===2&&(await q.confirm(1)).status>=400&&repeated.result==='ok'&&repeated.revision===current&&confirmed.myOffer===null&&
     confirmed.mine.status==='yes'&&confirmed.mine.decision==='accepted');
   const damage=await make('Discord role through web confirmation',4*86400,false,'melee');
   check('confirming on the website keeps the original Discord melee preference on the roster',
     (await damage.accept()).result==='ok'&&(await damage.confirm(1)).status===200&&
     (await calendarRoster219(env,owner,damage.id))[0]?.preference==='melee');
   const w=await make('Hold then withdraw');
   await w.rsvp('tentative',0,creator);
   const second=(await w.read(creator)).signups.find(s=>s.ref!==w.ref).ref;
   const mixed=await w.decide([{ref:w.ref,revision:0,decision:'accepted'},{ref:second,revision:0,decision:'accepted'}]);
   check('a batch keeps receipt and decision indices aligned and stops at the seat cap',mixed[0].result==='ok'&&mixed[1].result==='full'&&
      (await w.read()).event.myOffer?.flagged===true&&(await w.read(creator)).event.myOffer===null);
   const withdrawn=await w.rsvp('no',1),next=await w.decide([{ref:second,revision:0,decision:'accepted'}]);
   check('withdrawal releases the offer to the next applicant without a live confirmation button for the first',
     withdrawn.status===200&&next[0].result==='ok'&&(await w.confirm(1)).status>=400&&(await w.read()).event.mine.decision===null&&
     (await w.read(creator)).event.myOffer?.revision===1);
   const moved=await make('Changed date');
   await moved.accept();
   await db.prepare('UPDATE community_events SET starts_at=starts_at+3600,ends_at=ends_at+3600,revision=revision+1 WHERE id=?').bind(moved.id).run();
   const old=(await moved.read()).event,resubmitted=await moved.rsvp('yes',1);
   check('a different start retires the receipt, requires a fresh application and never converts the old offer into a seat',
     old.myOffer===null&&old.mine.changedSinceRsvp&&resubmitted.status===200&&resubmitted.data.event.mine.decision===null&&
     (await moved.accept(1)).result==='stale_revision'&&(await moved.accept(2)).result==='ok'&&(await moved.read()).event.myOffer?.revision===3);
   const automatic=await make('Rescheduled automatic capacity',54000,true);
   await automatic.accept();
   await db.prepare('UPDATE community_events SET starts_at=starts_at+3600,ends_at=ends_at+3600,revision=revision+1 WHERE id=?').bind(automatic.id).run();
   const reapply=await automatic.rsvp('yes',1);
   check('automatic capacity cannot silently confirm the old leader offer after a date change',
     reapply.status===200&&reapply.data.event.mine.status==='tentative'&&reapply.data.event.mine.decision==='bench'&&
     (await automatic.accept(2)).result==='ok'&&(await automatic.read()).event.myOffer?.revision===3);
   const legacy=await make('Original accepted tentative');
   await db.prepare("UPDATE community_event_signups SET status='tentative',decision='accepted',decision_revision=1,decided_by=?,decided_at=unixepoch()-9000 WHERE event_id=?")
      .bind(owner.id,legacy.id).run();
   const due=await make('Expiry check',43200,false,'ranged');
   await due.accept();
   await db.batch([db.prepare('UPDATE community_event_signups SET decided_at=? WHERE event_id=? AND discord_id=?').bind(now-9000,due.id,applicant.id),
     db.prepare("UPDATE community_event_changes SET at=? WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='raidOffer374'").bind(now-9000,due.id,applicant.id)]);
   check('an expired offer cannot be confirmed or bypassed before automatic release',
     (await due.read()).event.myOffer?.expired===true&&(await due.confirm(1)).status>=400&&
     (await due.rsvp('yes',1)).data.error==='seat_offer_pending'&&(await due.rsvp('yes',0,creator)).data.event.mine.decision===null);
   check('the sweep moves only the expired offer to standby and never reclassifies old unmarked decisions',
      (await expireOffers374(env))===1&&(await expireOffers374(env))===0&&(await due.read()).event.mine.decision==='bench'&&
      (await calendarRoster219(env,owner,due.id)).some(x=>x.preference==='ranged')&&
      (await due.rsvp('yes',1,creator)).status===200&&(await legacy.read()).event.myOffer===null&&
      (await legacy.read()).event.mine.decision==='accepted'&&(await q.read()).event.mine.status==='yes');
   const changed=await q.rsvp('tentative',confirmed.mine.revision);
   check('a later tentative reply cannot revive or replay the consumed receipt',
     changed.status===200&&changed.data.event.mine.status==='tentative'&&(await q.read()).event.myOffer===null&&(await q.confirm(1)).status>=400);
 }finally{
   if(ids.length)await db.batch(['community_event_signups','community_event_changes','community_events']
     .map(t=>db.prepare('DELETE FROM '+t+' WHERE '+(t==='community_events'?'id':'event_id')+' IN(SELECT value FROM json_each(?))').bind(JSON.stringify(ids))));
 }
}
