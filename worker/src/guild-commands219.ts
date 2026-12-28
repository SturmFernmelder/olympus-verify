/** Verify owns these commands in the main guild. Replies are ephemeral. Only an
 * explicitly armed one-shot reminder uses the configured public raid channel;
 * local/live registration checks never create a raid or send a test notice. */
import {isRaidInteraction, foreverRaidMode, OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {previewRaid380,scheduleModal380} from './raid-schedule380';
import {foreverRaidForumLink332} from './forever-discord';
import type { Env } from './env';
import { isOlympusHub224, olympusHub224, olympusModal224 } from './olympus-hub224';
import {calendarEmbed357} from './raid-display357';
import {raidDetail381,raidRoster381} from './raid-cards381';
import {raidOrganizerFence307} from './guild-roster-decisions307';
import {offerControl374} from './raid-confirmation374';
import {readTheme357,roleLabel357} from './raid-theme357';
import {presetQuestionModal338} from './raid-extra330';
import {applicationModal417,isApplication417,startApplication417} from './raid-application-ui417';
import {isQuestion338,questionModal338} from './raid-signup-questions338';
import { isRaidHub222, raidHub222, raidModal222, attendanceModal339, raidAutocomplete222, assertHubRows222, type HubRow222 } from './raid-hub222';
import { API, credentialFetch, json, reply, subcommand, type Interaction } from './discord';
import { now } from './db';
import { rateLimited } from './site-core';
import { sourceDestination, type ActionRow } from './community-event-delivery';
import { runEventReminders } from './community-event-reminders';
import { captureGuildActor219, currentGuildActor219, guildActorBatch219, type GuildActor219 } from './guild-command-authority219';
import { GUILD_COMMAND_NAMES_228 } from './guild-command-definitions228';
import { workshopOrderDraft221 } from './guild-workshop-order221';
import { createCalendar219, readCalendar219, calendarRoster219, rsvpCalendar219, attendanceCalendar219, eventId219, type CalendarEvent219 } from './guild-calendar219';
import { consentCalendarReminder219 } from './guild-reminder219';
import { RSVP_CHOICES_219 } from './guild-calendar-metadata219';
import { guideLookup219, workshopLookup219, referenceLookup219, safeDiscordText219, type GuildEmbed219 } from './guild-utilities219';
import { siteMemberLink } from './site-return';
import {capturePrivateComponent280} from './private-component280';
import {clockMs,elapsedClass,errorRef,heldCause} from './log';
import {privacyActorAlreadyBound,privacySiteFailure,readPrivacySubject} from './privacy-serving-authority';

const COMPONENT=/^raid219:rsvp:([A-Za-z0-9_-]{22}):([1-9][0-9]{0,8}):(tank|healer|melee|ranged|tentative|bench|absent)$/;
export const isGuildCommand219=(i:Interaction):boolean=>isOlympusHub224(i)||isRaidHub222(i)||(i.type===2&&GUILD_COMMAND_NAMES_228.has(i.data?.name??''))||(i.type===3&&COMPONENT.test(i.data?.custom_id??''));
export function guildCommandReadOnly219(i:Interaction):boolean {
 if(isOlympusHub224(i))return true;
 if(i.type!==2||!GUILD_COMMAND_NAMES_228.has(i.data?.name??''))return false;
 return !['raid','event'].includes(i.data!.name!)||['list','roster'].includes(subcommand(i)??'');
}
const options219=(i:Interaction):Record<string,unknown>=>{
 const sub=i.data?.options?.find(row=>row.type===1),rows=sub?.options??i.data?.options??[];
 return Object.fromEntries(rows.filter(row=>typeof row.name==='string'&&Object.hasOwn(row,'value')).map(row=>[row.name,row.value]));
};
const page219=(value:unknown)=>{if(value===undefined)return 1;if(!Number.isSafeInteger(value)||Number(value)<1||Number(value)>100)throw Error('Choose a page from 1 to 100.');return Number(value);};
export function rsvpComponents219(event:Pick<CalendarEvent219,'id'|'revision'>&Partial<Pick<CalendarEvent219,'signup_cutoff'>>,host:string, actor?:GuildActor219):ActionRow[] {
 const choices=event.signup_cutoff!==undefined&&event.signup_cutoff<=now()?['absent']:RSVP_CHOICES_219;
 const buttons=choices.map(choice=>({type:2 as const,style:choice==='absent'?2:3,label:roleLabel357(choice[0]!.toUpperCase()+choice.slice(1)),custom_id:`raid219:rsvp:${event.id}:${event.revision}:${choice}`}));
 return [{type:1,components:buttons.slice(0,4)},{type:1,components:[...buttons.slice(4),...(actor ? [{type:2 as const,style:2,label:'Raid hub',custom_id:['r222',actor.id,actor.deadline,'hub','-',0,1].join(':')}] : []), {type:2,style:5,label:'Open raid',url:siteMemberLink(host,'community/calendar/'+event.id)}]}];
}
export interface Answer219 {content?:string;embeds?:GuildEmbed219[];components?:(ActionRow|HubRow222)[]}
function signupNotice384(a:GuildActor219,choice:unknown):string {
 return a.guild===OLYMPUS_FOREVER_ID&&choice!=='absent'?
  ' Forever raid cards show signups by default. Previous hide choices stay in place. Use /raid hub → this date → Hide me from card.':'';
}
export function assertGuildAnswer219(answer:Answer219):void {
 if((answer.content?.length??0)>2000||(answer.embeds?.length??0)>10||(answer.components?.length??0)>5)throw Error('This result exceeds Discord limits. Narrow your selection and try again.');
 let chars=0;
 for(const embed of answer.embeds??[]){
  if((embed.author!==undefined||embed.thumbnail!==undefined)&&!readTheme357(embed.author,embed.thumbnail))throw Error('Invalid raid artwork.');
  chars+=embed.author?.name.length??0;
  if(embed.title.length>256||(embed.description?.length??0)>4096||(embed.fields?.length??0)>25||(embed.footer?.text.length??0)>2048)throw Error('This result exceeds Discord limits. Narrow your selection and try again.');
  chars+=embed.title.length+(embed.description?.length??0)+(embed.footer?.text.length??0);
  for(const field of embed.fields??[]){if(field.name.length>256||field.value.length>1024)throw Error('This result exceeds Discord limits. Narrow your selection and try again.');chars+=field.name.length+field.value.length;}
 }
 assertHubRows222(answer.components??[]);
 if(chars>6000)throw Error('This result exceeds Discord limits. Narrow your selection and try again.');
}
export async function executeGuildCommand219(env:Env,a:GuildActor219,i:Interaction):Promise<Answer219> {
 if(isOlympusHub224(i))return olympusHub224(env,a,i);
 if(isRaidHub222(i))return raidHub222(env,a,i);
 const name=i.data?.name??'',sub=subcommand(i)??'',v=options219(i),host=sourceDestination(env)!.host,component=COMPONENT.exec(i.data?.custom_id??'');
 if(component){
  if(component[3]!=='absent'&&a.guild===OLYMPUS_FOREVER_ID){
    const [event]=await readCalendar219(env,a,component[1]!,1,false,true);
    if(event?.guild_raid&&event.revision===Number(component[2])&&event.signup_cutoff>now())return startApplication417(env,a,event,component[3]!);
  }
  const ok=await rsvpCalendar219(env,a,component[1]!,Number(component[2]),component[3]!);
  if(!ok&&component[3]!=='absent'){
    const [current]=await readCalendar219(env,a,component[1]!,1,false,true);
    const offer=current&&await offerControl374(env,a,current);
    if(offer)return {content:offer.text,components:offer.control?[{type:1,components:[offer.control]}]:[]};
    if(current&&current.status==='scheduled'&&current.starts_at>now()&&current.signup_cutoff<=now())return {content:'Signups have closed. Choose Absent to withdraw before the start.'};
  }
  return {content:ok?`${component[3]==='bench'?'Bench requested.':'Your '+component[3]+' preference was saved.'} Open /raid hub to check this date and confirm an offered seat.`+signupNotice384(a,component[3]):'Nothing changed. The event, roster capacity, account or button revision is no longer current. Open the calendar and check your signup.'};
 }
 if(name==='guide'||name==='forever'){
  const aliases:Readonly<Record<string,string>>={guide:'class',talents:'talent',consumables:'consumes',buffs:'buffs',attunement:'attunement'};
  return {embeds:[await guideLookup219(env,a,name==='forever'?(aliases[sub]??''):sub,v)]};
 }
 if(name==='workshop')return {embeds:[sub==='order'?workshopOrderDraft221(env,v):await workshopLookup219(env,a,v.query??v.search,page219(v.page))]};
 if(!['raid','event'].includes(name))return {embeds:[await referenceLookup219(env,a,name)]};
 if(['schedule','create'].includes(sub)){
  if(a.guild===OLYMPUS_FOREVER_ID)return previewRaid380(env,a,i,v);
  const event=await createCalendar219(env,a,{...v,source381:`/${name} ${sub}`});
  return {content:'Raid scheduled. Olympus checks for a Discord event and a single public announcement. These buttons update your own signup.',embeds:[await raidDetail381(env,a,event,siteMemberLink(host,'community/calendar/'+event.id))],components:rsvpComponents219(event,host,a)};
 }
 if(sub==='list'){
  const events=await readCalendar219(env,a,undefined,page219(v.page),false,true);
  const forum=foreverRaidForumLink332(a.guild,i.guild_id),rows=events[0]?rsvpComponents219(events[0],host,a):[];
  if(forum)rows.push({type:1,components:[{type:2,style:5,label:'Forever #raid-signups',url:forum}]});
  return {content:!events.length?'No upcoming Olympus events are currently scheduled.':events.length>5?'More dates on page '+(page219(v.page)+1)+'.':undefined,
   embeds:events.length?[calendarEmbed357(events,siteMemberLink(host,'community/raid-planner'),page219(v.page),false,host)]:[],components:rows};
 }
 const id=eventId219(v.id),event=(await readCalendar219(env,a,id,1,false,sub==='roster'))[0];if(!event)throw Error('This calendar event is unavailable.');
 if(sub==='roster'){
  const manager=a.guild===OLYMPUS_FOREVER_ID?await raidOrganizerFence307(env,a,event,6):null;
  const rows=await calendarRoster219(env,a,id,page219(v.page),event,manager);
  const rosterUrl=siteMemberLink(host,'community/calendar/'+id+'/roster');
  const components=event.status==='scheduled'&&event.starts_at>now()?rsvpComponents219(event,host,a):[];
  components.push({type:1,components:[{type:2,style:2,label:'Roster assignments & waitlist',custom_id:['r222',a.id,a.deadline,'assign',id,event.revision,1].join(':')}]});
  const offer=await offerControl374(env,a,event);
  if(offer?.control)components.unshift({type:1,components:[offer.control]});
  return {content:offer?.text,embeds:[await raidRoster381(env,a,event,rosterUrl,rows,page219(v.page))],components};
 }
 if(sub==='rsvp'){
  if(v.choice!=='absent'&&a.guild===OLYMPUS_FOREVER_ID&&event.guild_raid&&event.signup_cutoff>now())return startApplication417(env,a,event,String(v.choice));
  const ok=await rsvpCalendar219(env,a,id,event.revision,String(v.choice));
  if(!ok&&v.choice!=='absent'){
    const [e]=await readCalendar219(env,a,id,1,false,true);
    const offer=e&&await offerControl374(env,a,e);
    if(offer)return {content:offer.text,components:offer.control?[{type:1,components:[offer.control]}]:[]};
  }
  return {content:ok?((await (await import('./raid-seat-policy335')).seatOutcome335(env,a,id))??(v.choice==='absent'?'Your withdrawal was recorded.':'Your signup preference was saved. Open this date in /raid hub to confirm an offered seat.'))+signupNotice384(a,v.choice): (v.choice!=='absent'&&event.starts_at>now()&&event.signup_cutoff<=now()?'Signups have closed. Choose Absent to withdraw before the start.':'Nothing changed. The event may have started, filled or changed; check the current calendar.')};
 }
 if(sub==='remind'){
  const op=await consentCalendarReminder219(env,a,id,String(v.mode));
  if(!op)throw Error('No reminder change was confirmed. A previously sent, claimed or unknown reminder cannot be armed again; check its status in the raid reminder menu.');
  if(op==='cancelled')return {content:'Reminder cancelled or marked for its existing cleanup process. A message already in flight can remain unknown until reconciled.'};
  if(v.mode==='now')await runEventReminders(env,{eventId:id,opId:op});
  const rows=await guildActorBatch219(env,a,[env.DB.prepare('SELECT state,starts_at FROM community_event_reminders WHERE event_id=?1 AND op_id=?2').bind(id,op)]),row=rows[0]!.results[0] as {state:string;starts_at:number}|undefined;
  return {content:row?.state==='posted'?'The one authorized reminder was delivered to the configured raid channel.':row?.state==='armed'?'One reminder is armed. The ordinary quarter-hour cron sends at the next eligible tick within one hour before start. This is one reminder, not a post every 15 minutes.':'Reminder outcome: '+safeDiscordText219(row?.state??'unconfirmed',30)+'. Open /raid hub to check the event before sending another reminder.'};
 }
 if(sub==='attendance'){
  const ok=await attendanceCalendar219(env,a,id,String(v.action),v.member,v.state);
  return {content:ok?(v.action==='lock'?'The post-start attendance record is locked against further website and command edits. Unrecorded members remain unrecorded.':'The explicitly observed attendance state was recorded. Use attendance lock when the record is complete.'):'Nothing changed. Attendance requires a started event and an unlocked record; select an existing signup or listed member.'};
 }
 throw Error('Choose a supported calendar subcommand.');
}
// Only these private controls have a fixed no-modal, read-only response in
// Forever. Other venues still open the immediate schedule modal (.222).
function privateMenu418(env:Env,i:Interaction){
 if(!validForeverInstall(env)||!foreverRaidMode(env)||i.guild_id!==OLYMPUS_FOREVER_ID||
    i.type!==3||i.data?.component_type!==2)return null;
 const id=i.data.custom_id??'';
 if(/^r222:\d{17,20}:\d{10}:create:-:0:1$/.test(id))return 'schedule';
 if(/^r222:\d{17,20}:\d{10}:(?:assign|waitlist|offers):[\w-]{22}:[1-9]\d{0,8}:[1-9]\d{0,2}$/.test(id))return 'assignments';
 return null;
}

// .418: Discord requires the initial response within 3s. The signature,
// venue and original private message authorize only an empty type 6 ACK.
// The caller must prove the schema, bind the subject and claim the interaction
// before running any menu. Keep the signed clock and all authority checks.
export function capturePrivateMenu418(env:Env,i:Interaction,signedAt:number){
 const menu=privateMenu418(env,i),actor=i.member?.user?.id;
 if(!menu||!actor||typeof i.id!=='string'||!/^\d{17,20}$/.test(i.id)||
    typeof i.token!=='string'||!/^[A-Za-z0-9_.-]{20,2048}$/.test(i.token))return null;
 const update=capturePrivateComponent280(env,i,signedAt,'hub');
 const at=now(),start=clockMs(),current=()=>update(actor)&&privateMenu418(env,i)===menu;
 if(!current())return null;
 const path=`${API}/webhooks/${env.DISCORD_APP_ID}/${i.token}/messages/@original`;
 let started=false;
 return {
  ack:json({type:6}),current,
  async run(bound:Env){
   if(started||!current()||privateMenu418(bound,i)!==menu||!privacyActorAlreadyBound(bound,actor))return;
   started=true;
   let answer:Answer219;
   if(rateLimited('gc219:'+actor,30,60)){
    answer={content:'Too many guild commands in one minute. Wait a moment before trying again.'};
   }else try{
    const a=await captureGuildActor219(bound,i,at,signedAt);
    if(a.id!==actor||!current())return;
    answer=await executeGuildCommand219(bound,a,i);
    assertGuildAnswer219(answer);
    if(!await currentGuildActor219(bound,a))return;
   }catch(e){
    const failure=privacySiteFailure(e),cause=failure?.cause??heldCause(e);
    try{console.warn('raid_menu_held',menu,errorRef(e),cause,elapsedClass(clockMs()-start));}catch{}
    // A failed guarded SELECT can show static guidance during overload.
    // A changed subject or an uncertain write cannot release a response.
    if(failure&&(failure.group!=='read'||cause!=='storage_overloaded'))return;
    // Require a fresh, successful read under the same subject-generation
    // guard before replacing an existing private menu with an error.
    if(!current())return;
    try{await readPrivacySubject(bound,actor);}catch{return;}
    answer=cause==='storage_overloaded'?{content:'Olympus could not load this menu. Open /raid hub again in a moment.'}:
      {content:'Current access to this menu could not be confirmed. Reopen /raid hub and check the date and your organizer permissions.'};
   }
   await patchGuildReply(path,current,answer);
  }
 };
}

/** Token stays in this original in-memory continuation only. It is never
 * persisted, printed, placed in audit fields or passed to an automatic retry. */
export async function handleGuildCommand219(env:Env,i:Interaction,signedAt:number,defer?:(work:()=>Promise<unknown>)=>void):Promise<Response> {
 if(!isGuildCommand219(i))return reply('Unknown guild command.');
 if(isRaidInteraction(i)&&foreverRaidMode(env)&&i.guild_id!==OLYMPUS_FOREVER_ID)return i.type===4?json({type:8,data:{choices:[]}}):reply('Use /raid in the Olympus Forever server.');
 const privateUpdate=capturePrivateComponent280(env,i,signedAt,'hub');
 if(!defer||typeof i.token!=='string'||i.token.length<20||i.token.length>2048||!/^[A-Za-z0-9_.-]+$/.test(i.token))return i.type===4?json({type:8,data:{choices:[]}}):reply('This command could not start. Run the command again.');
 let a:GuildActor219;
 try{a=await captureGuildActor219(env,i,now(),signedAt);}catch{
  if(i.type===4)return json({type:8,data:{choices:[]}});
  const text=isRaidInteraction(i)&&foreverRaidMode(env)?
    'This raid needs a current PRIME character link and verified Asmongold rank. Check My status in the Asmongold verification channel, then reopen /raid here.':
    'Verify a character and sign in on the Olympus website first. This command needs a current, eligible site account in this server.';
  // The nickname form is open to new Forever members independently of raid eligibility (.392).
  if(i.type===2&&isRaidHub222(i)&&i.guild_id===OLYMPUS_FOREVER_ID&&validForeverInstall(env)&&foreverRaidMode(env)){
    const {foreverNicknameButton392}=await import('./forever-nickname392');
    return reply(text+'\n\nPlease use your WoW character name as your Olympus Forever server nickname. You can set it here before verification.',
      {components:[{type:1,components:[foreverNicknameButton392()]}]});
  }
  return reply(text);
 }
 if(rateLimited('gc219:'+a.id,30,60))return i.type===4?json({type:8,data:{choices:[]}}):reply('Too many guild commands in one minute. Wait a moment before trying again.');
 try{
  if(i.type===4&&isRaidHub222(i))return json(await raidAutocomplete222(env,a,i));
  const modal=isApplication417(i)?await applicationModal417(env,i,a):isQuestion338(i)?await questionModal338(env,i,a):isOlympusHub224(i)?olympusModal224(i,a):isRaidHub222(i)?
    (await presetQuestionModal338(env,i,a))??(a.guild===OLYMPUS_FOREVER_ID?await scheduleModal380(env,i,a):null)??(await attendanceModal339(env,i,a))??raidModal222(i,a):null;
  if(modal)return json(modal);
 }catch{return i.type===4?json({type:8,data:{choices:[]}}):reply('This private control expired or changed. Open /olympus or the raid hub again.');}
 const update=privateUpdate(a.id),path=`${API}/webhooks/${env.DISCORD_APP_ID}/${i.token}/messages/@original`;
 defer(async()=>{
  let answer:Answer219;
  try{answer=await executeGuildCommand219(env,a,i);if(i.type===2 && (i.data?.name==='raid'||i.data?.name==='event')){
    const action=subcommand(i);
    const trail='<@'+a.id+'> · /'+i.data.name+(action&&/^[a-z0-9_-]{1,32}$/.test(action)?' '+action:'');
    const text='-# '+trail+(answer.content?'\n'+answer.content:'');
    if(text.length<=2000)answer={...answer,content:text};
   }
   assertGuildAnswer219(answer);}catch(e){answer={content:e instanceof Error&&e.message.length<=300&&!/https?:|token|secret|SQL|constraint/i.test(e.message)?e.message:'The command could not be confirmed. Check the current result in Discord before repeating the action.'};}
  if(!await currentGuildActor219(env,a))answer={content:'Your account or original request changed. Check My status and run a fresh command.'};
  await patchGuildReply(path,()=>now()<a.deadline&&(!update||privateUpdate(a.id)),answer);
 });
 return update?json({type:6}):json({type:5,data:{flags:64}});
}

// New interaction required after expiry. No token refresh, background replay,
// public fallback, follow-up POST or retry is permitted.
async function patchGuildReply(path:string,current:()=>boolean,answer:Answer219){
 if(!current())return;
 try{
  const response=await credentialFetch(path,{method:'PATCH',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({content:'',embeds:[],components:[],...answer,allowed_mentions:{parse:[]}})},
   ()=>{if(!current())throw Error('guild_reply_expired_or_changed');});
  if(!response.ok)console.warn('guild_command_private_reply_unavailable',errorRef(response));
  await response.body?.cancel();
 }catch(e){try{console.warn('guild_command_private_reply_unavailable',errorRef(e));}catch{}}
}
