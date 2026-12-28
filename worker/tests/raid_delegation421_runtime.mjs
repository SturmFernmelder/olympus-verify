// Real Workerd D1, two signed-in browser sessions and a separately captured
// Discord actor. The synthetic Discord provider accepts GETs only.
import {captureGuildActor219} from '../src/guild-command-authority219';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';
import {assistant373,manageAssistants373,inheritAssistants373} from '../src/raid-assistants373';
import {readCalendar219} from '../src/guild-calendar219';
import {editGuildRaid330} from '../src/raid-event-edit330';
import {readRaidMeta381} from '../src/raid-meta381';
import {metadataFields219} from '../src/guild-calendar-metadata219';

export async function checkDelegation421(base,check,api,owner,lead,id,creator,leader){
 const db=base.DB,env={...base,DISCORD_BOT_TOKEN:'synthetic-schedule370-lead'};
 // Use the existing signed-in notice fixture, also known to the no-lead
 // Discord provider. It has no characters or membership at this point.
 const observer='800000000000000769',now=Math.floor(Date.now()/1000);
 const child='K'.repeat(22),nonce='q'.repeat(22);
 const noCarry=async()=>{
   await inheritAssistants373(env,id,child,nonce).run();
   return !await db.prepare('SELECT 1 FROM community_event_changes WHERE event_id=?').bind(child).first();
 };
 const get=async(cookie,local=env)=>(await api(cookie,'/event?id='+id,null,'GET',local)).data?.event;
 const actors=await Promise.all([owner,lead].map(async cookie=>
   [cookie,(await api(cookie,'/raid-planning?view=templates',null,'GET',base)).data?.viewer]));
 const viewers=new Map(actors);
 let revision=(await get(owner)).revision;
 const post=(cookie,operation,version,target,extra={},local=env)=>api(cookie,'/raid-planning',
   {action:'assistants373',operation,event:id,revision,viewer:viewers.get(cookie),version,target,...extra},'POST',local);
 const stored=()=>db.prepare("SELECT created_by,revision FROM community_events WHERE id=?").bind(id).first();
 try{
   await db.batch([
     db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,nonce,created_at,updated_at,retain_until)
        SELECT ?1,'series336:dateonly421','Private repeat',starts_at+604800,duration_min,ends_at+604800,created_by,?2,created_at,updated_at,retain_until+604800
        FROM community_events WHERE id=?3`).bind(child,nonce,id),
     db.prepare('INSERT INTO members(discord_id) VALUES(?)').bind(observer),
     db.prepare("INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at) VALUES('cloud healer','Cloud Healer','Player-87-00042007',?,'member',unixepoch(),unixepoch())").bind(observer)
   ]);
   const readTeam=cookie=>api(cookie,'/raid-planning?view=leadership421&event='+id,null,'GET',env);
   const start=await readTeam(lead);
   if(start.status!==200)throw Error('Lead management HTTP '+start.status+' '+start.data.error);
   const version=start.data.version,access=await get(lead);
   check('selected raid leader sees assistant controls, can edit, and cannot replace themselves or the organizer',
     access.canDelegate&&access.canManage&&access.canEdit&&!start.data.canSetLeader&&
     start.data.leader?.id===leader&&start.data.assistants.length===0&&
     start.data.viewer===viewers.get(lead)&&start.data.account===leader&&start.data.revision===revision&&
     (await post(owner,'list')).data.version===version&&
     (await post(lead,'setLeader',version,observer)).status===409&&
     (await post(lead,'grant',version,creator)).status>=400&&
     (await post(lead,'list',version,null,{},base)).status===409);
   const find=await post(lead,'search',version,null,{query:'loud Hea',leader:false});
   check('assistant search finds a verified character and filters stale team controls',
     find.data.matches?.some(c=>c.id===observer)&&(await post(lead,'search',version-1,null,{query:'rain'})).status===409);
   const added=await post(lead,'grant',version,observer),next=added.data.version;
   check('only one concurrent grant wins, irrespective of who opened the earlier form',
     added.data.assistants?.[0]?.id===observer&&next>version&&
     (await post(owner,'setLeader',version,observer)).status===409);
   check('neither the selected leader nor their assistant propagates to the next weekly date',
     added.data.assistants?.[0]?.dateOnly===true&&await noCarry()&&
     metadataFields219((await db.prepare('SELECT fields FROM community_event_changes WHERE id=?').bind(next).first()).fields)?.[0]==='raidAssistantGranted');
   const a=await captureGuildActor219(env,{type:2,data:{name:'raid'},guild_id:OLYMPUS_FOREVER_ID,member:{user:{id:observer}}},now,now);
   const raid=(await readCalendar219(env,a,id))[0];
   const edit={title:'Updated by assistant',starts:new Date(raid.starts_at*1000).toISOString(),minutes:'90',details:'Preparation'};
   check('an ordinary assistant edits this date in Discord but cannot appoint others',
     !await manageAssistants373(env,a,raid,{operation:'list'})&&
     await editGuildRaid330(env,a,raid,a.deadline,edit));
   const changed=await stored();
   check('stale event revision blocks a leadership change',changed.revision===revision+1&&(await post(owner,'setLeader',next,observer)).status===409);
   revision=changed.revision;
   const removed=await post(lead,'revoke',next,observer);
   check('leader can remove an assistant and the saved Discord editor loses access',
     removed.data.assistants?.length===0&&!await assistant373(env,observer,id)&&
     !await editGuildRaid330(env,a,{...raid,revision},a.deadline,edit));
   const captains=await post(owner,'search',removed.data.version,null,{query:'Cloud Healer',leader:true});
   const preview=await post(owner,'reviewLeader',removed.data.version,observer);
   check('leader search and review do not grant access, and lost Forever authority holds the save',
     captains.data.matches?.[0]?.id===observer&&preview.data.candidate?.id===observer&&
     !await assistant373(env,observer,id)&&(await post(owner,'setLeader',removed.data.version,observer,{},base)).status>=400);
   const replaced=await post(owner,'setLeader',removed.data.version,observer);
   const newCard=await readRaidMeta381(env,id);
   check('one change atomically retires the former leader and updates the card while preserving creator and signup revision',
     replaced.data.leader?.id===observer&&newCard.leader==='<@'+observer+'>'&&
     (await stored()).created_by===creator&&(await stored()).revision===revision&&
     !await assistant373(env,leader,id)&&await assistant373(env,observer,id)&&
     (await readTeam(lead)).status===409&&(await get(owner)).canDelegate);
   const ordinary=await post(owner,'grantDate',replaced.data.version,leader,{},base);
   const former=await get(lead,base);
   check('former leader can be appointed as an ordinary assistant without restoring delegation privileges',
     ordinary.data.assistants?.[0]?.id===leader&&former.canManage&&former.canEdit&&!former.canDelegate&&
     (await post(lead,'list')).status===409);
   check('new organizer appointments also stay on this date',ordinary.data.assistants?.[0]?.dateOnly===true&&await noCarry());
   const reset=await post(owner,'reviewLeader',ordinary.data.version,'');
   const reverted=await post(owner,'setLeader',ordinary.data.version,'');
   check('returning the lead to the creator preserves other assistants, strips the outgoing grant, and keeps announcement metadata',
     reset.data.candidate?.id===creator&&reverted.data.leader===null&&
     (await readTeam(owner)).data.version===reverted.data.version&&
     !await assistant373(env,observer,id)&&await assistant373(env,leader,id)&&
     (await get(owner)).raidMeta.leaderId===creator&&(await get(owner)).raidMeta.post==='#raid-announcements');
 }finally{
   await db.batch([
     db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(child),
     db.prepare('DELETE FROM community_events WHERE id=? AND nonce=?').bind(child,nonce),
     ...['characters','members'].map(t=>db.prepare('DELETE FROM '+t+' WHERE discord_id=?').bind(observer))
   ]);
 }
}
