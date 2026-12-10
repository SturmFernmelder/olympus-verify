import type {Env} from './env';
import type {Interaction} from './discord';
import type {HubAnswer222,HubRow222} from './raid-hub222';
import {now} from './db';
import {communityFeatures,randomToken} from './community-context';
import {destination,discord,ownMessage,qualifyDestination} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID} from './forever-discord';
import {currentGuildActor219,guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';

const tracks={progression:'Progression',farm:'Farm',pickup:'Pickup'} as const;
type Track=keyof typeof tracks;
type Receipt={revision:number;ref:string;state:'held'|'posted'|'finished'|'refused';dates:number[];hours:number;message:string|null};
type Button=Extract<HubRow222['components'][number],{type:2}>;
const button=(label:string,custom_id:string,style=2):Button=>({type:2,style,label,custom_id});
const row=(...components:Button[]):HubRow222=>({type:1,components});
const code=(a:GuildActor219,action:string,track:Track='progression',rev=0)=>['r222',a.id,a.deadline,'p331',action,track,rev].join(':');
const home=(a:GuildActor219)=>row(button('Availability polls',code(a,'home')),button('Raid hub',['r222',a.id,a.deadline,'hub','-',0,1].join(':')));
export const availabilityButton331=(a:GuildActor219)=>button('Availability polls',code(a,'home'));
export const isAvailability331=(i:Interaction)=>i.data?.custom_id?.split(':')[3]==='p331';
const snow=/^[0-9]{17,20}$/;
const requiredPollPerms=(1n<<10n)|(1n<<11n)|(1n<<16n)|(1n<<49n);
function control(a:GuildActor219,i:Interaction){
 const p=/^r222:([0-9]{17,20}):([0-9]{10}):p331:(home|view|form|send|find|recover):(progression|farm|pickup):([0-9]{1,9})$/.exec(i.data?.custom_id??'');
 const until=Number(p?.[2]);
 if(!p||p[1]!==a.id||until<=now()||until>a.deadline||a.guild!==OLYMPUS_FOREVER_ID)throw Error('Open a fresh availability panel in Olympus Forever.');
 return {action:p[3],track:p[4] as Track,revision:Number(p[5]),until};
}
export function availabilityModal331(i:Interaction,a:GuildActor219){
 if(i.type!==3)return null;
 const p=control(a,i);
 if(p.action!=='form'&&p.action!=='find')return null;
 if(i.channel_id!==FOREVER_RAID_CHANNEL) return null;
 const field=(custom_id:string,label:string,max_length:number,placeholder:string,style=1)=>({type:1,components:[{type:4,custom_id,label,style,max_length,placeholder,required:true}]});
 const send=p.action==='form';
 return {type:9,data:{title:send?'Publish a '+tracks[p.track]+' raid poll':'Recover original poll',custom_id:code(a,send?'send':'recover',p.track,p.revision),
  components:send?[field('dates','2–10 start times, one per line (UTC)',210,'2027-02-03 19:30\n2027-02-05 19:30',2),
   field('hours','Poll stays open for 1–168 hours',3,'24'),field('consent','Type PUBLISH to post in the raid channel',7,'PUBLISH')]:
   [field('message','Message ID of the original poll',20,'Copy Message ID in Discord')]}};
}
function fields(i:Interaction,keys:string[]){
 if(i.type!==5||i.data?.components?.length!==keys.length)throw Error('Complete the current poll form.');
 const values:Record<string,string>={};
 for(const r of i.data.components){
  const f=r.components?.[0];if(r.type!==1||r.components?.length!==1||f?.type!==4||typeof f.custom_id!=='string'||!keys.includes(f.custom_id)||Object.hasOwn(values,f.custom_id)||typeof f.value!=='string'||f.value.length>210)throw Error('Complete the current poll form.');
  values[f.custom_id]=f.value.trim();
 }
 return values;
}
const format=(ts:number)=>new Date(ts*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
function times(input:string){
 const lines=input.split(/\r?\n/).map(s=>s.trim());
 if(lines.length<2||lines.length>10)throw Error('Enter between two and ten distinct UTC start times, one per line.');
 const dates=lines.map(line=>{
  if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(line))throw Error('Enter UTC start times as YYYY-MM-DD HH:MM.');
  const ts=Date.parse(line.replace(' ','T')+':00Z')/1000;
  if(!Number.isSafeInteger(ts)||format(ts)!==line+' UTC'||ts<=now()||ts>now()+366*86400)throw Error('Use real future UTC dates within the next year.');
  return ts;
 });
 if(new Set(dates).size!==dates.length)throw Error('Each proposed time must be different.');
 return dates.sort((a,b)=>a-b);
}
const question=(track:Track)=>'Which '+tracks[track].toLowerCase()+' raid starts can you attend?';
const reference=(ref:string)=>'Olympus raid availability · '+ref;
const key=(track:Track)=>'raid-availability331:'+OLYMPUS_FOREVER_ID+':'+track;
// Three fixed keys contain only UTC dates and bot message custody. Discord owns individual votes and withdrawals.
async function get(env:Env,a:GuildActor219,track:Track){
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT value FROM site_settings WHERE key=?1').bind(key(track))]);
 const raw=(result!.results[0] as {value?:unknown}|undefined)?.value;
 if(raw===undefined)return {raw:null,value:null};
 if(typeof raw!=='string')throw Error('The poll receipt is unavailable.');
 const value=JSON.parse(raw) as Receipt;
 if(!Number.isSafeInteger(value.revision)||value.revision<1||value.revision>999999998||!(/^[A-Za-z0-9_-]{20,24}$/).test(value.ref)||
  !['held','posted','finished','refused'].includes(value.state)||!Array.isArray(value.dates)||value.dates.length<2||value.dates.length>10||
  !value.dates.every(n=>Number.isSafeInteger(n)&&n>0&&n<4e9)||!Number.isInteger(value.hours)||value.hours<1||value.hours>168||
  (value.message!==null&&!snow.test(value.message))||(value.state==='posted'||value.state==='finished')&&!value.message)throw Error('The poll receipt is unavailable.');
 return {raw,value};
}
async function swap(env:Env,a:GuildActor219,track:Track,old:string|null,next:Receipt){
 const sql=old===null?'INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch()) ON CONFLICT(key) DO NOTHING':
    'UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3';
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(sql).bind(key(track),JSON.stringify(next),...(old===null?[]:[old]))]);
 return result!.meta.changes===1;
}
interface NativePoll{
 question?:{text?:string};answers?:{answer_id:number;poll_media?:{text?:string}}[];
 allow_multiselect?:boolean;expiry?:string;results?:{is_finalized:boolean;answer_counts:{id:number;count:number}[]};
}
function observed(v:unknown,d:NonNullable<ReturnType<typeof destination>>,app:string,track:Track,p:Receipt,id?:string){
 if(!ownMessage(v,d,app)||id!==undefined&&v.id!==id||v.content!==reference(p.ref))return null;
 const poll=(v as {poll?:NativePoll}).poll;
 if(!poll||poll.question?.text!==question(track)||poll.allow_multiselect!==true||typeof poll.expiry!=='string'||!Number.isFinite(Date.parse(poll.expiry))||
 !Array.isArray(poll.answers)||poll.answers.length!==p.dates.length||!poll.answers.every((ans,index)=>Number.isSafeInteger(ans?.answer_id)&&ans.answer_id>0&&ans.poll_media?.text===format(p.dates[index]!))||
 new Set(poll.answers.map(x=>x.answer_id)).size!==p.dates.length)return null;
 const results=poll.results;
 if(results&&(!Array.isArray(results.answer_counts)||typeof results.is_finalized!=='boolean'||results.answer_counts.length>p.dates.length||
     new Set(results.answer_counts.map(x=>x?.id)).size!==results.answer_counts.length||
     !results.answer_counts.every(x=>x&&poll.answers!.some(ans=>ans.answer_id===x.id)&&Number.isSafeInteger(x.count)&&x.count>=0)))return null;
 return {message:v.id,final:results?.is_finalized===true,counts:results?poll.answers.map(ans=>results.answer_counts.find(x=>x.id===ans.answer_id)?.count??0):null};
}
function maySend(i:Interaction){
 const bits=(i as Interaction&{app_permissions?:unknown}).app_permissions;
 return typeof bits==='string'&&/^\d{1,25}$/.test(bits)&&((BigInt(bits)&8n)===8n||(BigInt(bits)&requiredPollPerms)===requiredPollPerms);
}
export async function availability331(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 const c=control(a,i),d=destination(env),track=c.track;
 if(!communityFeatures(env).has('events')||d?.guild!==OLYMPUS_FOREVER_ID||d.channel!==FOREVER_RAID_CHANNEL||i.guild_id!==d.guild)throw Error('Raid polls are available only in the Olympus Forever raid channel.');
 if(i.channel_id!==d.channel)return {content:'Open /raid hub in <#'+d.channel+'> and choose Availability polls there.'};
 if(c.action==='home')return {content:'Choose a raid to propose times or see the current poll. In Discord, vote for all dates you can attend. Other people in the channel can see your choices. Use Remove Vote to withdraw or choose different dates before the poll closes.',
  components:[row(...(Object.keys(tracks) as Track[]).map(k=>button(tracks[k],code(a,'view',k)))),home(a)]};
 const staff=await guildStaffNow219(env,a);
 let {raw,value}=await get(env,a,track);
 let outcome='',snapshot:ReturnType<typeof observed>=null;
 if((c.action==='send'||c.action==='recover')&&(!staff||c.revision!==(value?.revision??0)))throw Error('A current organizer must reopen the current poll.');
 if(c.action==='send'){
  if(env.EVENT_DISCORD_DELIVERY!=='on')throw Error('Guild event publication is switched off.');
  if(value&&value.state!=='refused'&&value.state!=='finished')throw Error('The original poll is still open or awaiting its receipt. Check it before publishing another.');
  const f=fields(i,['dates','hours','consent']);
  if(f.consent!=='PUBLISH')throw Error('Nothing was posted. Type PUBLISH to confirm the destination.');
  const dates=times(f.dates!),hours=Number(f.hours);
  if(!/^[1-9]\d{0,2}$/.test(f.hours!)||hours>168||now()+hours*3600>=dates[0]!)throw Error('Choose 1–168 hours and close the poll before the first proposed start.');
  if(!maySend(i))throw Error('In this raid channel Olympus Verify needs View Channel, Send Messages, Read Message History and Send Polls.');
  const app=await qualifyDestination(env,d);if(!app)throw Error('The configured raid channel or bot identity could not be confirmed.');
  const claim:Receipt={revision:c.revision+1,ref:randomToken(),state:'held',dates,hours,message:null};
  if(!await swap(env,a,track,raw,claim))throw Error('The poll changed. Reopen the current poll.');
  raw=JSON.stringify(claim);value=claim;
  if(!await guildStaffNow219(env,a)||c.until<=now()){
    await swap(env,a,track,raw,{...claim,state:'refused'});throw Error('Current organizer access could not be confirmed. Nothing was posted.');
  }
  try{
   const r=await discord(env,'POST','/channels/'+d.channel+'/messages',{content:reference(claim.ref),allowed_mentions:{parse:[]},nonce:claim.ref,enforce_nonce:true,
    poll:{question:{text:question(track)},answers:dates.map(ts=>({poll_media:{text:format(ts)}})),duration:hours,allow_multiselect:true,layout_type:1}});
   if(r.status>=200&&r.status<300)snapshot=observed(r.value,d,app,track,claim);
   if(snapshot||[400,401,403,404,429].includes(r.status)){
    const settled:Receipt={...claim,state:snapshot?'posted':'refused',message:snapshot?.message??null};
    if(await swap(env,a,track,raw,settled)){value=settled;raw=JSON.stringify(settled);}
   }
  }catch{/* An uncertain POST or custody write leaves the original claim held. */}
 }else if(c.action!=='view'&&c.action!=='recover')throw Error('Open the current poll.');
 if(value&&(c.action==='recover'||(c.action==='view'&&value.message))){
  const recovery=c.action==='recover',id=recovery?fields(i,['message']).message:value.message;
  if(!id||!snow.test(id)||recovery&&value.state!=='held')throw Error('Use the copied message ID of the held poll.');
  const app=await qualifyDestination(env,d);
  if(!app)throw Error('The raid channel is unavailable. Reopen the poll when Discord is available.');
  const result=await discord(env,'GET','/channels/'+d.channel+'/messages/'+id);
  snapshot=result.status===200?observed(result.value,d,app,track,value,id):null;
  if(!snapshot&&recovery)throw Error('That message does not prove the held poll. The original request stays held.');
  if(!snapshot)outcome='Discord could not confirm the current totals.';
  if(snapshot&&(recovery||snapshot.final&&value.state!=='finished')){
   const newValue:Receipt={...value,state:snapshot.final?'finished':'posted',message:id};
   if(!await swap(env,a,track,raw,newValue))throw Error('The poll changed. Open it again.');
   value=newValue;
  }
 }
 const controls:Button[]=[];
 const lines=[tracks[track]+' raid availability'];
 if(value?.message){
  lines.push('Open the poll to vote or change your availability: https://discord.com/channels/'+d.guild+'/'+d.channel+'/'+value.message);
  if(snapshot?.counts)lines.push(snapshot.final?'Final totals':'Current totals',...snapshot.counts.map((n,j)=>'<t:'+value!.dates[j]+':F> · '+n));
  else if(!outcome)lines.push('Vote totals are currently unavailable.');
 }else if(value?.state==='held'){
  lines.push('Delivery is uncertain. Check the raid channel for reference '+value.ref+'. Recover its original message before starting another poll.');
  if(staff)controls.push(button('Recover original poll…',code(a,'find',track,value.revision)));
 }else lines.push(value?.state==='refused'?'Discord refused the last post. Review the channel permissions before trying again.':'No poll has been published for this raid.');
 if(outcome)lines.push(outcome);
 if(staff&&(!value||value.state==='refused'||value.state==='finished'))controls.push(button('Propose dates…',code(a,'form',track,value?.revision??0),1));
 if(!await currentGuildActor219(env,a)||c.until<=now())throw Error('Open a fresh raid hub to view this poll.');
 return {content:lines.join('\n'),components:[...(controls.length?[row(...controls)]:[]),home(a)]};
}
