import type {Env} from './env';
import {now} from './db';
import {OLYMPUS_FOREVER_ID,FOREVER_RAID_SIGNUPS} from './forever-discord';
import {discord} from './community-event-delivery';
import {raidViewerAllows341} from './raid-poll-audience340';
import {safeDiscordText219} from './guild-utilities219';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {type CalendarEvent219,rsvpCalendar219} from './guild-calendar219';
import {reference343,stale343} from './raid-reference343';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const idPattern=/^[1-9]\d{16,19}$/;
const choices=new Map([['Melee','melee'],['Ranged','ranged'],['Healer','healer'],['Tank','tank'],['Absence','absent'],['Bench','bench'],['Tentative','tentative']]);
export const signupImportForm343:OpsForm343={title:'Preview Raid-Helper connection',fields:[['id','Event ID in the Forever signup forum',20,true]]};
const title='Raid-Helper · Private RSVP transfer';
function held():never{throw new OpsInput343('Cannot confirm the original Forever forum event and matching start time. Check the event ID, access and time. Nothing was imported.');}

// Public, unauthenticated event endpoint. Never send a session, bot token,
// Discord ID of the requester or Olympus roster information to Raid-Helper.
async function source(env:Env,a:GuildActor219,e:CalendarEvent219,id:string){
 if(!idPattern.test(id))held();
 const path='/guilds/'+OLYMPUS_FOREVER_ID;
 const [thread,g,m,c]=await Promise.all([discord(env,'GET','/channels/'+id),discord(env,'GET',path),
   discord(env,'GET',path+'/members/'+a.id),discord(env,'GET','/channels/'+FOREVER_RAID_SIGNUPS)]);
 const parent=c.value as Record<string,unknown>|null;
 if([g,m,c].some(x=>x.status!==200)||parent?.id!==FOREVER_RAID_SIGNUPS||parent.type!==15||
    !raidViewerAllows341(a.id,g.value,m.value,parent,(1n<<10n)|(1n<<16n)))held();
 const v=thread.value as Record<string,unknown>|null;
 if(thread.status!==200||v?.id!==id||v.type!==11||v.guild_id!==OLYMPUS_FOREVER_ID||v.parent_id!==FOREVER_RAID_SIGNUPS||
    (v.thread_metadata as {archived?:boolean})?.archived!==false||(v.thread_metadata as {locked?:boolean})?.locked!==false)held();
 try{
   const r=await fetch('https://raid-helper.xyz/api/v4/events/'+id,{redirect:'manual',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
   if(r.status!==200||!r.body)held();
   const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:false});
   let text='',size=0;
   for(;;){
     const part=await reader.read();if(part.done)break;
     if((size+=part.value.byteLength)>524288){await reader.cancel();held();}
     text+=decoder.decode(part.value,{stream:true});
   }
   const d=JSON.parse(text+decoder.decode());
   if(d?.id!==id||d.serverId!==OLYMPUS_FOREVER_ID||d.channelId!==id||d.channelType!=='post'||d.startTime!==e.starts_at||
      typeof d.title!=='string'||!Array.isArray(d.signUps)||d.signUps.length>500)held();
   const byId=new Map<string,string|null>();
   for(const s of d.signUps){
     if(typeof s?.userId!=='string'||!idPattern.test(s.userId))continue;
     byId.set(s.userId,byId.has(s.userId)||s.status!=='primary'?null:choices.get(s.className)??null);
   }
   const usable=Array.from(byId.values()).filter(Boolean).length;
   return {name:safeDiscordText219(d.title,80),byId,usable,skipped:d.signUps.length-usable};
 }catch{held();}
}
export async function signupImport343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
 const ref=await reference343(env,a,e,'transfer',value);
 const active=e.status==='scheduled'&&e.starts_at>now()&&e.signup_cutoff>now();
 const connected=ref.valid?.data;
 const actions:NonNullable<OpsView343['actions']>=[];
 const lines=['Only a matching Discord account can confirm its own preference. Existing Olympus responses and seat decisions are preserved.'];
 if(value.startsWith('c')&&value.slice(11,12)===':'){
   await ref.commit('');return {title,lines:['Disconnected. Existing Olympus responses are unchanged.']};
 }
 const setup=value==='form'||value.startsWith('c');
 if(setup&&(!ref.manager||!active))stale343();
 if(ref.manager&&connected)actions.push({label:'Disconnect this source',value:await ref.token('c','')});
 const id=setup?value==='form'?fields.id!:value.slice(11).split(':')[0]!:connected;
 if(!id||!active){
    if(value!=='view')stale343();
    lines.push(!active?'Transfers close with signups.':ref.manager?'Enter the numeric Raid-Helper event ID to review the pairing.':'The organizer has not connected a matching Raid-Helper event.');
    return {title,lines,actions,form:active&&ref.manager};
 }
 if(value.startsWith('c'))await ref.assert('c',id);
 let external:Awaited<ReturnType<typeof source>>;
 try{external=await source(env,a,e,id);}
 catch(err){
   if(value!=='view')throw err;
   return {title,lines:[...lines,'The source is unavailable. Check the original thread, access and start time. Transfers are held.'],
     ...(ref.manager?{form:true,actions}:{})};
 }
 if(setup){
   if(value==='form')return {title,lines:[...lines,external.name+' → '+safeDiscordText219(e.title,80),new Date(e.starts_at*1000).toISOString(),
     external.usable+' unique supported responses · '+external.skipped+' held. Connecting enables private confirmation only.'],
     actions:[{label:'Connect this event for private confirmation',value:await ref.token('c',id)}]};
   await ref.commit(id);
   return {title,lines:['Connected for private confirmation. No signups were written.']};
 }
 const [existing]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT 1 FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(e.id,a.id)]);
 const mine=external.byId.get(a.id);
 if(value!=='view'){
   if(!mine||!ref.valid||existing?.results.length)stale343();
   await ref.assert('r',mine);
   if(!await rsvpCalendar219(env,a,e.id,e.revision,mine,ref.valid.nonce))throw new OpsInput343('Your current response could not be added. Check signup capacity, deadline and your existing RSVP before trying again.');
   return {title,lines:['Saved your '+mine+' response. The organizer still controls seat assignments. The original signup is unchanged.']};
 }
 if(ref.manager)lines.push(external.name+' · '+external.usable+' unique supported responses · '+external.skipped+' held.');
 if(existing?.results.length)lines.push('You already responded in Olympus. Your current response takes priority.');
 else if(!mine)lines.push('No unique supported response for this Discord account. Use the normal Olympus signup.');
 else{
   lines.push('Your response is '+mine+'. Confirm to add it here. No seat, reminder or character is assigned.');
   actions.unshift({label:'Confirm my '+mine+' RSVP',value:await ref.token('r',mine)});
 }
 return {title,lines,actions,form:ref.manager};
}
