import {communityContext} from '../src/community-context';
import {browserEventId340,captureWebRaidPlanner340} from '../src/raid-web-authority340';
import {scheduleTargeted414,isTargeted414} from '../src/raid-targeted414';
import {advanceSeries336,configureSeries336,seriesView336} from '../src/raid-series336';
import {forumOperation342} from '../src/raid-forum342';
import {publicationTime343} from '../src/raid-recurring343';
import {localLabel380} from '../src/raid-zones380';
import {noticeChannel358} from '../src/raid-approval358';
import {alertQueue370} from '../src/raid-alerts370';
import {createCalendar219} from '../src/guild-calendar219';

// Signed website owner session, genuine D1 event/series/announcement queues.
// No clock jump, direct RSVP insertion or live Discord endpoint.
export async function checkTargeted414(base,check,cookie){
 const env={...base,EVENT_DISCORD_DELIVERY:'on',PRIVACY_ERASURE_ENABLED:'true',CHANNEL_NOTICES:noticeChannel358};
 const db=env.DB,sql=(q,...args)=>db.prepare(q).bind(...args);
 const ctx=await communityContext(env,new Request('https://guild.example/api/community/raid-planning',{headers:{Cookie:cookie}}));
 const a=await captureWebRaidPlanner340(env,ctx);
 const start=Math.floor(Date.now()/86400000)*86400+4*86400+20*3600;
 const seed={title:'Titan Vanguard weekly',starts:start,minutes:180,size:20,weekly:true,operation:crypto.randomUUID(),details:'Review your invitation.'};
 const schedule=d=>scheduleTargeted414(env,a,d);
 const rejected=async request=>{try{await request();return false;}catch{return true;}};
 const rows=async()=> (await sql(`SELECT e.id,e.starts_at starts,${isTargeted414('e')} targeted,
   (SELECT count(*) FROM community_event_signups WHERE event_id=e.id) replies,
   json_extract(f.value,'$.state') forum,json_extract(f.value,'$.due') due
   FROM community_events e LEFT JOIN site_settings f ON f.key='raid-forum342:'||e.id
   WHERE e.created_by=? AND e.title LIKE 'Titan Vanguard%' ORDER BY starts_at`,a.id).all()).results;
 const first=await schedule(seed),again=await schedule(seed);
 const {s,raw}=await seriesView336(env,a,first.id);
 check('owner confirmation enrolls one Chicago weekly series and one signup timer, including on replay',
   first.id===await browserEventId340(env,a,seed.operation)&&first.forum==='queued'&&first.weekly&&
   JSON.stringify(first)===JSON.stringify(again)&&s.revision===1&&s.zone==='America/Chicago'&&s.weeks===1&&
   s.publication.days===7&&s.publication.time==='12:00'&&(await rows()).length===1);
 check('an unrelated operation or a changed recurrence cannot adopt the same date',
   await rejected(()=>schedule({...seed,operation:crypto.randomUUID()}))&&await rejected(()=>schedule({...seed,weekly:false})));
 const second={...seed,title:'Titan Vanguard one-off',weekly:false,starts:start+1800,operation:crypto.randomUUID()};
 const race=await Promise.allSettled([schedule(second),schedule({...second,operation:crypto.randomUUID()})]);
 const dates=await rows();
 check('concurrent duplicate attempts create one additional date, pacing the two signup threads in different ticks',
   race.filter(r=>r.status==='fulfilled').length===1&&dates.length===2&&dates[1].due>=dates[0].due+360);
 check('the first two weekly children are scheduled on successive ticks',
   await advanceSeries336(env)==='created'&&await advanceSeries336(env)==='created');
 const all=await rows();
 check('all dates keep the no-ping marker, their own signup thread and no implicit signups',
   all.length===4&&all.every(e=>e.targeted===1&&e.forum==='queued'&&e.replies===0)&&
   all.slice(2).every(e=>e.due===publicationTime343(e.starts,{days:7,time:'12:00'})&&
     localLabel380(e.starts,s.zone).slice(-5)===localLabel380(start,s.zone).slice(-5)));
 const ordinary=await createCalendar219(env,a,{title:'Titan Vanguard ordinary',starts:new Date((start+3600)*1000).toISOString(),
   minutes:60,capacity:10,details:'Meet outside.'},{webOperation:crypto.randomUUID(),source:{basic:true}});
 const plain={...seed,title:ordinary.title,starts:ordinary.starts_at,weekly:false,operation:crypto.randomUUID()};
 check('a similarly named ordinary date cannot be adopted or silently marked',
   await rejected(()=>schedule(plain))&&(await rows()).find(e=>e.id===ordinary.id).targeted===0);
 await configureSeries336(env,a,first.id,1,1,null);
 check('stopping a series prevents an old confirmation from restarting it',
   await rejected(()=>schedule(seed))&&!(await seriesView336(env,a,first.id)).s);
 const cancel=await forumOperation342(env,a,first.id,1,{action:'forumPreview'});
 await forumOperation342(env,a,first.id,1,{action:'forumCancel',token:cancel.token});
 check('replaying an approval after explicit thread cancellation cannot rearm it',(await schedule(seed)).forum==='none');
 for(const {id,targeted} of await rows()){
   const receipt=JSON.stringify({state:'posted',threadId:'800000000000000414'});
   await db.batch([sql('INSERT OR REPLACE INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())','raid-forum342:'+id,receipt),
     ...alertQueue370(env,id,receipt)]);
   const alert=await sql('SELECT 1 FROM site_settings WHERE key=?','raid-alert370:'+id).first();
   check(targeted?'targeted dates suppress opt-in alerts':'ordinary same-title raids still enqueue opt-in alerts',!!alert===!targeted);
   await db.batch([sql('DELETE FROM site_settings WHERE key IN (?,?)','raid-forum342:'+id,'raid-alert370:'+id),
     sql('DELETE FROM community_event_changes WHERE event_id=?',id),sql('DELETE FROM community_events WHERE id=?',id)]);
 }
 check('targeted series settings are cleared after explicit stop',!await sql('SELECT 1 FROM site_settings WHERE key=?',raw.key).first());
}
