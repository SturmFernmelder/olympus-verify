import type { Env } from './env';
import { now } from './db';
import { communityFeatures } from './community-context';
import { componentsOf, contentOf, destination, discord, exactPayload, ownMessage, type ActionRow } from './community-event-delivery';
import { FOREVER_RAID_CHANNEL, FOREVER_RAID_SIGNUPS, OLYMPUS_FOREVER_ID, VERIFY_APP_ID, validForeverInstall } from './forever-discord';
import { raidPublisherAllows342 } from './raid-poll-audience340';

export type ForumEvent342 = {id:string;revision:number;starts_at:number;duration_min:number;title:string;display375?:CardDisplay375};
type Result = {state:'posted'|'refused'|'unknown';threadId?:string;messageId?:string};
const forum = {guild:OLYMPUS_FOREVER_ID,channel:FOREVER_RAID_SIGNUPS,host:''};
const isObject = (v:unknown):v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
const snow = (v:unknown):v is string => typeof v==='string' && /^[1-9]\d{16,19}$/.test(v);
const empty = (v:unknown) => Array.isArray(v) && v.length===0;

/** Only the same public fields as the announcement. Never include the raid's
 * free-form preparation, signup answers, participants or organizer identity. */
export function forumPreview342(e:ForumEvent342):{name:string;content:string} {
  if(typeof e.title!=='string'||!e.title.length||e.title.length>80||e.title.trim()!==e.title||
    /[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069\uFEFF]|@(?:everyone|here)|<[@#]/iu.test(e.title))
    throw Error('Choose a plain raid title without mentions before scheduling a forum post.');
  return {name:new Date(e.starts_at*1000).toISOString().slice(0,10)+' UTC · '+e.title,content:contentOf(e,forum)};
}

function allowed(env:Env,e:ForumEvent342):boolean {
  const d=destination(env);
  return validForeverInstall(env) && d?.guild===OLYMPUS_FOREVER_ID && d.channel===FOREVER_RAID_CHANNEL &&
    !!env.DISCORD_BOT_TOKEN && env.EVENT_DISCORD_DELIVERY==='on' && communityFeatures(env).has('events') &&
    typeof e.id==='string' && /^[A-Za-z0-9_-]{22}$/.test(e.id) && Number.isSafeInteger(e.revision) && e.revision>0 && e.revision<=999999999 &&
    Number.isSafeInteger(e.starts_at) && e.starts_at>now() && e.starts_at<=now()+366*86400 &&
    Number.isSafeInteger(e.duration_min) && e.duration_min>=15 && e.duration_min<=720;
}

/** No tag was included in the reviewed preview. A required tag must never be
 * guessed from a label or silently chosen by list position. */
export function usableForum(c:unknown):boolean {
  if(!isObject(c) || c.id!==forum.channel || c.guild_id!==forum.guild || c.type!==15 ||
      typeof c.flags!=='number' || !Number.isSafeInteger(c.flags) || c.flags<0 || (c.flags&16)!==0 ||
      !Array.isArray(c.available_tags) || c.available_tags.length>20)return false;
  const tags=new Set<string>();
  for(const tag of c.available_tags){
    if(!isObject(tag)||!snow(tag.id)||tags.has(tag.id)||typeof tag.name!=='string'||!tag.name.trim()||typeof tag.moderated!=='boolean')return false;
    tags.add(tag.id);
  }
  return true;
}

function threadIdentity(t:unknown):t is Record<string,unknown> & {id:string} {
  return isObject(t) && snow(t.id) && t.id!==forum.channel && t.id!==FOREVER_RAID_CHANNEL && t.type===11 &&
    t.guild_id===forum.guild && t.parent_id===forum.channel && t.owner_id===VERIFY_APP_ID;
}
function activeThread(t:Record<string,unknown>,name:string,archived=false):boolean {
  return t.name===name && (t.applied_tags===undefined||empty(t.applied_tags)) && isObject(t.thread_metadata) &&
    t.thread_metadata.archived===archived && t.thread_metadata.locked===false;
}

export function matchesStarter348(e:ForumEvent342,id:string,t:unknown,m:unknown,archived=false){
  const preview=forumPreview342(e);
  return threadIdentity(t)&&t.id===id&&(activeThread(t,preview.name,archived)||activeThread(t,heading375(e),archived))&&
    (starter(m,id,preview.content,componentsOf(e.id,e.revision,forum.host,false,true))||
     starter(m,id,editedBody375(e,'open').content,componentsOf(e.id,e.revision,forum.host,false,true))||
     ((e.display375==='closed'||e.starts_at<=now())&&starter(m,id,editedBody375(e,'closed').content,[])));
}
function starter(m:unknown,id:string,content:string,buttons:ActionRow[]):boolean {
  if(!isObject(m) || m.id!==id || (m.guild_id!==undefined && m.guild_id!==forum.guild) ||
    (m.application_id!=null && m.application_id!==VERIFY_APP_ID) || m.mention_everyone!==false ||
    !empty(m.mention_roles) || !empty(m.mentions) || (m.mention_channels!==undefined && !empty(m.mention_channels)) ||
    (m.sticker_items!==undefined && !empty(m.sticker_items)) || m.poll!=null || m.message_reference!=null)return false;
  if(m.allowed_mentions!==undefined && (!isObject(m.allowed_mentions)||!empty(m.allowed_mentions.parse)||
     Object.keys(m.allowed_mentions).some(k=>k!=='parse')))return false;
  return ownMessage(m,{...forum,channel:id},VERIFY_APP_ID) && exactPayload(m,content,buttons);
}

/** One claimed operation, one POST, no automatic retry. A forum thread and
 * its first message have the same snowflake. Discord doesn't guarantee nonce
 * deduplication on this endpoint. Never turn an ambiguous send into a refusal. */
export async function sendForum342(env:Env,event:ForumEvent342,beforeSend:()=>Promise<{idle:number|undefined}|null>):Promise<Result> {
  const refused:Result={state:'refused'};
  let outcome:Result=refused;
  try {
    const {id,revision,starts_at,duration_min,title}=event;
    const e={id,revision,starts_at,duration_min,title};
    if(!allowed(env,e))return refused;
    const {name,content}=forumPreview342(e);
    const components=componentsOf(id,revision,forum.host,false,true);
    const path='/guilds/'+forum.guild,channel='/channels/'+forum.channel;
    const [self,guild,member,room]=await Promise.all(['/users/@me',path,path+'/members/'+VERIFY_APP_ID,channel]
      .map(p=>discord(env,'GET',p)));
    if([self,guild,member,room].some(r=>r.status!==200) || !isObject(self.value) || self.value.id!==VERIFY_APP_ID || self.value.bot!==true ||
      !usableForum(room.value) || !raidPublisherAllows342(guild.value,member.value,room.value))return refused;
    const admission=await beforeSend();
    if(!admission||!allowed(env,e))return refused;
    const {idle}=admission;
    const matchesIdle=(t:Record<string,unknown>)=>idle===undefined||isObject(t.thread_metadata)&&t.thread_metadata.auto_archive_duration===idle;
    outcome={state:'unknown'};
    const sent=await discord(env,'POST',channel+'/threads',{name,...(idle===undefined?{}:{auto_archive_duration:idle}),applied_tags:[],message:{content,components,allowed_mentions:{parse:[]}}});
    // The common transport intentionally discards error bodies, so a status
    // alone cannot release this claim for another send, even on a 429.
    const thread=sent.value;
    if(![200,201].includes(sent.status)||!threadIdentity(thread))return outcome;
    const threadId=thread.id;
    outcome={state:'unknown',threadId,messageId:threadId};
    if(!matchesIdle(thread)||!activeThread(thread,name)||!starter(thread.message,threadId,content,components))return outcome;
    const resource='/channels/'+threadId;
    const [actual,message]=await Promise.all([discord(env,'GET',resource),discord(env,'GET',resource+'/messages/'+threadId)]);
    if(actual.status!==200||!threadIdentity(actual.value)||actual.value.id!==threadId||!matchesIdle(actual.value)||!activeThread(actual.value,name)||
       message.status!==200||!starter(message.value,threadId,content,components))return outcome;
    return {state:'posted',threadId,messageId:threadId};
  } catch { return outcome; }
}

/** Only the presentation changes. Both representations derive from the
 * authorized public fields. No mention, RSVP, note or private link is carried. */
export type CardDisplay375='open'|'closed'|'cancelled';
// Friday evening in Chicago is already Saturday in UTC. Keep the thread
// date on the same local day as the weekly plan and let Discord localize the time.
function heading375(e:ForumEvent342){
  const local=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',weekday:'short',month:'short',day:'numeric'}).format(e.starts_at*1000);
  return local+' CT · '+e.title;
}
function editedBody375(e:ForumEvent342,mode:CardDisplay375) {
  const content=mode==='open'?forumPreview342(e).content.replace(
    / · (\d+) minutes\nUse the signup buttons/,(_,minutes:string)=>{
      const h=Math.floor(Number(minutes)/60);
      const unit=h===1?'hour':'hours';
      const time=h&&Number(minutes)%60===0?h+' '+unit+' ('+minutes+' minutes)':minutes+' minutes';
      return ' · '+time+'\nUse the signup buttons';
    }):'**'+(mode==='cancelled'?'Raid cancelled':'Signups closed')+'** · <t:'+e.starts_at+':F>\nOpen /raid hub for the current calendar.';
  return {content,components:mode==='open'?componentsOf(e.id,e.revision,forum.host,false,true):[],allowed_mentions:{parse:[]}};
}

type Prior375={revision:number;starts:number;retain:number;display375?:CardDisplay375;token:string};
const currentThread375=(t:unknown,id:string):t is Record<string,unknown>&{id:string;name:string}=>
  threadIdentity(t)&&t.id===id&&typeof t.name==='string'&&!!t.name&&activeThread(t,t.name);

// Older receipts contain only a signature of the previous public fields.
// Recover the title and duration from the bot's own card and re-render it
// exactly. The text alone grants no permission to adopt an unrelated card.
async function matchPrevious375(id:string,thread:string,m:unknown,prior:Prior375,
  signed:(p:Prior375,e:ForumEvent342)=>Promise<boolean>) {
  if(!isObject(m)||typeof m.content!=='string'||m.content.length>1800)return false;
  const mode=prior.display375??'open';
  let title='',duration_min=0;
  if(mode==='open'){
    const parts=/^\*\*(.+)\*\*\n<t:\d+:F> · <t:\d+:R> · (?:\d+ hours? \()?(\d+) minutes/.exec(m.content);
    if(!parts)return false;
    title=parts[1]!.replace(/\\(.)/gu,'$1');
    duration_min=Number(parts[2]);
  }
  const e={id,title,duration_min,revision:prior.revision,starts_at:prior.starts};
  const body=editedBody375(e,mode);
  const content=prior.display375?body.content:forumPreview342(e).content;
  return starter(m,thread,content,body.components)&&(mode!=='open'||await signed(prior,e));
}

/** PATCH only the original, bot-owned, unlocked thread in the Forever forum.
 * A retry always reads both objects first. Staged content survives a lost
 * response, so a subsequent edit can reconcile it without another POST. */
export async function editStarter375<P extends Prior375>(env:Env,e:ForumEvent342,id:string,mode:CardDisplay375,
  prior:P[],signed:(p:Prior375,e:ForumEvent342)=>Promise<boolean>,stage:(observed:P)=>Promise<boolean>,
  current:()=>Promise<boolean>) {
  if(!allowed(env,e)||!snow(id))return false;
  const target=editedBody375(e,mode),name=heading375(e);
  const path='/channels/'+id,msg=path+'/messages/'+id,guild='/guilds/'+forum.guild;
  const [self,g,bot,room,t,m]=await Promise.all(['/users/@me',guild,guild+'/members/'+VERIFY_APP_ID,
    '/channels/'+forum.channel,path,msg].map(p=>discord(env,'GET',p)));
  if([self,g,bot,room,t,m].some(r=>r.status!==200)||!isObject(self.value)||self.value.id!==VERIFY_APP_ID||
    self.value.bot!==true||!usableForum(room.value)||!raidPublisherAllows342(g.value,bot.value,room.value)||
    !currentThread375(t.value,id))return false;
  let observed:P|undefined;
  for(const item of prior)if(await matchPrevious375(e.id,id,m.value,item,signed)){observed=item;break;}
  if(!observed||!await stage(observed)||!allowed(env,e))return false;
  if(!starter(m.value,id,target.content,target.components)){
    const result=await discord(env,'PATCH',msg,target);
    if(result.status!==200||!starter(result.value,id,target.content,target.components))return false;
  }
  if(t.value.name!==name){
    if(!await current())return false;
    const result=await discord(env,'PATCH',path,{name});
    if(result.status!==200||!currentThread375(result.value,id)||result.value.name!==name)return false;
  }
  const [channel,message]=await Promise.all([discord(env,'GET',path),discord(env,'GET',msg)]);
  return channel.status===200&&currentThread375(channel.value,id)&&channel.value.name===name&&
    message.status===200&&starter(message.value,id,target.content,target.components);
}
