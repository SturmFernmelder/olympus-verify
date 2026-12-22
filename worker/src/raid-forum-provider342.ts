import {serverSlot397} from './raid-server-time394';
import type { Env } from './env';
import { now } from './db';
import { communityFeatures } from './community-context';
import { componentsOf, contentOf, destination, discord, exactPayload, ownMessage, type ActionRow } from './community-event-delivery';
import { FOREVER_RAID_CHANNEL, FOREVER_RAID_SIGNUPS, OLYMPUS_FOREVER_ID, VERIFY_APP_ID, validForeverInstall } from './forever-discord';
import { memberAllows,raidPublisherAllows342 } from './raid-poll-audience340';
import { palette357,raidTheme357,raidIcon357,readTheme357 } from './raid-theme357';
import {fieldsDigest382,validFields382,type Snapshot382} from './raid-snapshot382';
import {raidEmbedKeys383,readRosterFields382,type RosterField382} from './raid-roster-view382';
import {siteMemberLink} from './site-return';
import {sign} from './site-core';
import {activityLines388} from './event-description387';

export type ForumEvent342 = {id:string;revision:number;starts_at:number;duration_min:number;title:string;display375?:CardDisplay375;roster382?:string;publicDetails388?:string|null};
type Result = {state:'posted'|'refused'|'unknown';threadId?:string;messageId?:string};
const forum = {guild:OLYMPUS_FOREVER_ID,channel:FOREVER_RAID_SIGNUPS,host:''};
const isObject = (v:unknown):v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
const snow = (v:unknown):v is string => typeof v==='string' && /^[1-9]\d{16,19}$/.test(v);
const empty = (v:unknown) => Array.isArray(v) && v.length===0;

/** Preserve this exact title/time representation. Signed historical approval,
 * archive and board receipts all use these bytes, including the UTC name. */
export function forumPreview342(e:ForumEvent342):{name:string;content:string} {
  if(typeof e.title!=='string'||!e.title.length||e.title.length>80||e.title.trim()!==e.title||
    /[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069\uFEFF]|@(?:everyone|here)|<[@#]/iu.test(e.title))
    throw Error('Choose a plain raid title without mentions before scheduling a forum post.');
  return {name:new Date(e.starts_at*1000).toISOString().slice(0,10)+' UTC · '+e.title,content:contentOf(e,forum)};
}

// Calendar parity (17 Dec 2026). Only the explicit, fenced public projection
// can add details. A calendar row's raw details property is never a fallback.
function withDetails388(e:ForumEvent342,base:string){
  const raw=e.publicDetails388;
  if(!raw)return base;
  if(typeof raw!=='string'||raw.length>500)throw Error('invalid_public_raid_notes');
  const copy=activityLines388(raw,false,600);
  return copy?base+'\n\n'+copy:base;
}

// The publication authorization above signs the original title and UTC
// instant. Project a second clock only into the display. A previous message
// may have either exact rendering, never a user-supplied server label.
function clocked397(e:ForumEvent342,base:string) {
  const line=serverSlot397(e.starts_at,e.starts_at+60*e.duration_min);
  return base.replace('\nUse the signup buttons', '\n'+line+'\nUse the signup buttons');
}
export function forumDisplay388(e:ForumEvent342){
  const base=clocked397(e,forumPreview342(e).content);
  const preview=withDetails388(e,base);
  return {name:heading375(e),content:preview===base?base:base+'\n\n**Added on verified roster refresh**'+preview.slice(base.length)};
}
// Store only an independent MAC. Neither a new format nor a directory
// opt-out invalidates an organizer's existing title/time approval.
const bodyMac388=(env:Env,id:string,thread:string,revision:number,text:string)=>
  sign(env.COOKIE_SECRET,'forum-copy388',JSON.stringify([forum.guild,forum.channel,id,thread,revision,text]));
function sealedCopy397(env:Env,e:ForumEvent342,thread:string,display:CardDisplay375|undefined,legacy:boolean){
  if(display&&display!=='open')return undefined;
  const original=display?editedBody375(e,display,true).content:forumPreview342(e).content;
  const base=legacy?original:clocked397(e,original);
  const content=withDetails388(e,base);
  return base!==content?bodyMac388(env,e.id,thread,e.revision,content):undefined;
}
export function copySeal388(env:Env,e:ForumEvent342,thread:string,display?:CardDisplay375){
  return sealedCopy397(env,e,thread,display,false);
}
// A .396 post can still be the source for mirrors and reminders before its
// first refresh. Read only these two exact authenticated projections.
export async function matchesCopy397(env:Env,e:ForumEvent342,thread:string,display:CardDisplay375|undefined,seal:string){
  return typeof seal==='string'&&(seal===await copySeal388(env,e,thread,display)||
    seal===await sealedCopy397(env,e,thread,display,true));
}

function allowed(env:Env,e:ForumEvent342,redacting=false):boolean {
  const d=destination(env);
  return validForeverInstall(env) && d?.guild===OLYMPUS_FOREVER_ID && d.channel===FOREVER_RAID_CHANNEL &&
    !!env.DISCORD_BOT_TOKEN && env.EVENT_DISCORD_DELIVERY==='on' && communityFeatures(env).has('events') &&
    typeof e.id==='string' && /^[A-Za-z0-9_-]{22}$/.test(e.id) && Number.isSafeInteger(e.revision) && e.revision>0 && e.revision<=999999999 &&
    Number.isSafeInteger(e.starts_at) && (redacting||e.starts_at>now()) && e.starts_at<=now()+366*86400 &&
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

// These controls are identical for every player and contain no RSVP state.
// Buttons on a .380 or earlier starter stay valid until the next calendar edit.
function signupRows381(id:string,revision:number):ActionRow[]{
  const custom=(choice:string)=>'r222:signup381:'+id+':'+revision+':'+choice;
  const actions=componentsOf(id,revision,forum.host,false,true)[0]!;
  actions.components.push({type:2,style:1,label:'Roster & groups',custom_id:custom('view')});
  return [{type:1,components:[
    {type:2,style:2,label:'🛡️ Tank',custom_id:custom('tank')},
    {type:2,style:2,label:'💚 Healer',custom_id:custom('healer')},
    {type:2,style:2,label:'🗡️ Melee',custom_id:custom('melee')},
    {type:2,style:2,label:'🏹 Ranged',custom_id:custom('ranged')},
    {type:2,style:2,label:'🪑 Bench',custom_id:custom('bench')}
  ]},actions];
}

// The existing immutable art catalogue is selected locally from the title. A
// room without Embed Links receives the same text and controls without art.
function publicCard381(content:string,eventId:string,fields?:RosterField382[]){
  const title=/^\*\*(.+)\*\*\n/.exec(content)?.[1]?.replace(/\\(.)/gu,'$1');
  if(!title)throw Error('Cannot render the approved raid title.');
  return {...raidTheme357(raidIcon357(title)),title:'Open raid on Olympus ↗',
    url:siteMemberLink('olympus.roachcouncil.com','community/calendar/'+eventId),description:content,color:palette357.gold,...(fields?{fields}:{})};
}
function publicBody381(content:string,components:ActionRow[],rich:string|false,clear=false,fields?:RosterField382[]) {
  return {components,allowed_mentions:{parse:[]},...(rich?
    {content:'',embeds:[publicCard381(content,rich,fields)]}:{content,...(clear?{embeds:[]}: {})})};
}
function starterText381(eventId:string,m:Record<string,unknown>,fields?:RosterField382[]):string|null{
  if(typeof m.content!=='string'||!Array.isArray(m.embeds))return null;
  if(!m.embeds.length)return m.content;
  if(m.content!==''||m.embeds.length!==1||!isObject(m.embeds[0])||
    m.flags!==undefined&&(typeof m.flags!=='number'||!Number.isInteger(m.flags)||m.flags<0||m.flags>0xffffffff||(m.flags&4)))return null;
  const embed=m.embeds[0],text=embed.description;
  if(typeof text!=='string'||text.length>1800||!/^\*\*.+\*\*\n/.test(text)||embed.color!==palette357.gold||
    embed.type!==undefined&&embed.type!=='rich'||embed.flags!==undefined&&embed.flags!==0||
    (fields?!validFields382(embed.fields,fields):embed.fields!==undefined)||
    !raidEmbedKeys383(embed,['title','url','description','author','thumbnail','color','type','flags','fields']))return null;
  const art=readTheme357(embed.author,embed.thumbnail,true);
  const expected=publicCard381(text,eventId);
  return art&&art.thumbnail.url===expected.thumbnail.url&&embed.title===expected.title&&embed.url===expected.url?text:null;
}

function rosterRows382(e:Pick<ForumEvent342,'id'|'revision'>,legacy=false):ActionRow[]{
  return [...signupRows381(e.id,e.revision),{type:1,components:[{type:2,style:2,label:legacy?'Show me on card':'Hide or show my name · visible by default',
    custom_id:'r222:signup381:'+e.id+':'+e.revision+':cardinfo'}]}];
}
function readFields382(m:unknown){
  if(!isObject(m)||!Array.isArray(m.embeds)||m.embeds.length!==1||!isObject(m.embeds[0]))return null;
  return readRosterFields382(m.embeds[0].fields,5200);
}
export async function signedRoster382(env:Env,e:ForumEvent342,m:unknown){
  if(!e.roster382)return true; // Legacy payloads reject additional fields in starterText381.
  const fields=readFields382(m);
  return !!fields&&await fieldsDigest382(env,e.id,e.revision,fields)===e.roster382;
}
function openStarter381(m:unknown,thread:string,e:ForumEvent342,content:string){
  if(e.roster382){
    const fields=readFields382(m);
    return !!fields&&(starter(m,thread,content,rosterRows382(e),e.id,fields)||
      starter(m,thread,content,rosterRows382(e,true),e.id,fields));
  }
  return starter(m,thread,content,rosterRows382(e),e.id)||
    starter(m,thread,content,rosterRows382(e))||
    starter(m,thread,content,signupRows381(e.id,e.revision),e.id)||
    starter(m,thread,content,signupRows381(e.id,e.revision))||
    starter(m,thread,content,componentsOf(e.id,e.revision,forum.host,false,true));
}

export function matchesStarter348(e:ForumEvent342,id:string,t:unknown,m:unknown,archived=false){
  const preview=forumPreview342(e);
  return threadIdentity(t)&&t.id===id&&(activeThread(t,preview.name,archived)||activeThread(t,heading375(e),archived))&&
    ([preview.content,editedBody375(e,'open',true).content].some(base=>
       openStarter381(m,id,e,withDetails388(e,base))||
       openStarter381(m,id,e,withDetails388(e,clocked397(e,base))))||
     ((e.display375==='closed'||e.starts_at<=now())&&starter(m,id,editedBody375(e,'closed').content,[])));
}
function starter(m:unknown,id:string,content:string,buttons:ActionRow[],rich:string|false=false,fields?:RosterField382[]):boolean {
  if(!isObject(m) || m.id!==id || (m.guild_id!==undefined && m.guild_id!==forum.guild) ||
    (m.application_id!=null && m.application_id!==VERIFY_APP_ID) || m.mention_everyone!==false ||
    !empty(m.mention_roles) || !empty(m.mentions) || (m.mention_channels!==undefined && !empty(m.mention_channels)) ||
    (m.sticker_items!==undefined && !empty(m.sticker_items)) || m.poll!=null || m.message_reference!=null)return false;
  if(m.allowed_mentions!==undefined && (!isObject(m.allowed_mentions)||!empty(m.allowed_mentions.parse)||
     Object.keys(m.allowed_mentions).some(k=>k!=='parse')))return false;
  if(!ownMessage(m,{...forum,channel:id},VERIFY_APP_ID))return false;
  if(!rich)return exactPayload(m,content,buttons);
  return Array.isArray(m.embeds)&&m.embeds.length===1&&starterText381(rich,m,fields)===content&&exactPayload({...m,embeds:[]},'',buttons);
}

/** One claimed operation, one POST, no automatic retry. A forum thread and
 * its first message have the same snowflake. Discord doesn't guarantee nonce
 * deduplication on this endpoint. Never turn an ambiguous send into a refusal. */
export async function sendForum342(env:Env,event:ForumEvent342,beforeSend:()=>Promise<{idle:number|undefined;targeted:boolean}|null>):Promise<Result> {
  const refused:Result={state:'refused'};
  let outcome:Result=refused;
  try {
    const {id,revision,starts_at,duration_min,title}=event;
    const e={id,revision,starts_at,duration_min,title};
    if(!allowed(env,e))return refused;
    // No free text or roster on POST. Only a verified, settled thread may
    // receive either projection through the signed refresh below.
    const {name,content}=forumDisplay388(e);
    // Offer Hide from the first frame, before the first roster refresh.
    const components=rosterRows382(e);
    const path='/guilds/'+forum.guild,channel='/channels/'+forum.channel;
    const [self,guild,member,room]=await Promise.all(['/users/@me',path,path+'/members/'+VERIFY_APP_ID,channel]
      .map(p=>discord(env,'GET',p)));
    if([self,guild,member,room].some(r=>r.status!==200) || !isObject(self.value) || self.value.id!==VERIFY_APP_ID || self.value.bot!==true ||
      !usableForum(room.value) || !raidPublisherAllows342(guild.value,member.value,room.value))return refused;
    const rich=memberAllows(VERIFY_APP_ID,guild.value,member.value,room.value,1n<<14n)?id:false;
    const messageBody=publicBody381(content,components,rich);
    const admission=await beforeSend();
    if(!admission||!allowed(env,e))return refused;
    const {idle}=admission;
    const matchesIdle=(t:Record<string,unknown>)=>idle===undefined||isObject(t.thread_metadata)&&t.thread_metadata.auto_archive_duration===idle;
    outcome={state:'unknown'};
    // Discord reads notification flags from the nested forum starter.
    const starterBody=admission.targeted?{...messageBody,flags:4096}:messageBody;
    const sent=await discord(env,'POST',channel+'/threads',{name,...(idle===undefined?{}:{auto_archive_duration:idle}),applied_tags:[],message:starterBody});
    // The common transport intentionally discards error bodies, so a status
    // alone cannot release this claim for another send, even on a 429.
    const thread=sent.value;
    if(![200,201].includes(sent.status)||!threadIdentity(thread))return outcome;
    const threadId=thread.id;
    outcome={state:'unknown',threadId,messageId:threadId};
    if(!matchesIdle(thread)||!activeThread(thread,name)||!starter(thread.message,threadId,content,components,rich))return outcome;
    const resource='/channels/'+threadId;
    const [actual,message]=await Promise.all([discord(env,'GET',resource),discord(env,'GET',resource+'/messages/'+threadId)]);
    if(actual.status!==200||!threadIdentity(actual.value)||actual.value.id!==threadId||!matchesIdle(actual.value)||!activeThread(actual.value,name)||
       message.status!==200||!starter(message.value,threadId,content,components,rich))return outcome;
    return {state:'posted',threadId,messageId:threadId};
  } catch { return outcome; }
}

/** Only the presentation changes. Both representations derive from the
 * authorized public fields. No mention, RSVP note or private link is carried. */
export type CardDisplay375='open'|'closed'|'cancelled';
// Friday evening in Chicago is already Saturday in UTC. Keep the thread
// date on the same local day as the weekly plan and let Discord localize the time.
function heading375(e:ForumEvent342){
  const local=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',weekday:'short',month:'short',day:'numeric'}).format(e.starts_at*1000);
  return local+' CT · '+e.title;
}
function editedBody375(e:ForumEvent342,mode:CardDisplay375,legacy=false) {
  const content=mode==='open'?forumPreview342(e).content.replace(
    / · (\d+) minutes\nUse the signup buttons/,(_,minutes:string)=>{
      const h=Math.floor(Number(minutes)/60);
      const unit=h===1?'hour':'hours';
      const time=h&&Number(minutes)%60===0?h+' '+unit+' ('+minutes+' minutes)':minutes+' minutes';
      return ' · '+time+'\nUse the signup buttons';
    }):'**'+(mode==='cancelled'?'Raid cancelled':'Signups closed')+'** · <t:'+e.starts_at+':F>\nOpen /raid hub for the current calendar.';
  return {content:!legacy&&mode==='open'?clocked397(e,content):content,components:mode==='open'?signupRows381(e.id,e.revision):[],allowed_mentions:{parse:[]}};
}

type Prior375={revision:number;starts:number;retain:number;display375?:CardDisplay375;roster382?:string;token:string;copy388?:string};
const currentThread375=(t:unknown,id:string):t is Record<string,unknown>&{id:string;name:string}=>
  threadIdentity(t)&&t.id===id&&typeof t.name==='string'&&!!t.name&&activeThread(t,t.name);

// Older receipts contain only a signature of the previous public fields.
// Recover the title and duration from the bot's own card and re-render it
// exactly. The text alone grants no permission to adopt an unrelated card.
async function matchPrevious375(env:Env,id:string,thread:string,m:unknown,prior:Prior375,
  signed:(p:Prior375,e:ForumEvent342)=>Promise<boolean>) {
  if(!isObject(m))return false;
  const fields=prior.roster382?readFields382(m):null;
  if(prior.roster382&&(!fields||await fieldsDigest382(env,id,prior.revision,fields)!==prior.roster382))return false;
  const text=starterText381(id,m,fields??undefined);
  if(!text||text.length>1800)return false;
  const mode=prior.display375??'open';
  let title='',duration_min=0;
  if(mode==='open'){
    const parts=/^\*\*(.+)\*\*\n<t:\d+:F> · <t:\d+:R> · (?:\d+ hours? \()?(\d+) minutes/.exec(text);
    if(!parts)return false;
    title=parts[1]!.replace(/\\(.)/gu,'$1');
    duration_min=Number(parts[2]);
    if(!Number.isSafeInteger(duration_min)||duration_min<15||duration_min>720)return false;
  }
  const e={id,title,duration_min,revision:prior.revision,starts_at:prior.starts,roster382:prior.roster382};
  const legacy=prior.display375?editedBody375(e,mode,true).content:forumPreview342(e).content;
  const bases=mode==='open'?[legacy,clocked397(e,legacy)]:[legacy];
  const base=bases.find(line=>prior.copy388?text.startsWith(line+'\n\n'):text===line);
  if(!base||prior.copy388&&(mode!=='open'||prior.copy388!==await bodyMac388(env,id,thread,e.revision,text)))return false;
  const content=prior.copy388?text:base;
  return mode==='open'?openStarter381(m,thread,e,content)&&await signed(prior,e):starter(m,thread,content,[]);
}

/** Loss of organizer access may only subtract our own signed projections.
 * Keep the original approved title/time and RSVP controls. Verify the
 * reduced starter as well if a previous scrub lost its response. */
export async function clearRoster382<P extends Prior375>(env:Env,id:string,thread:string,prior:P[],
    signed:(p:Prior375,e:ForumEvent342)=>Promise<boolean>,current:()=>Promise<boolean>):Promise<P|null>{
  if(!validForeverInstall(env)||!snow(thread)||!prior.length)return null;
  const path='/channels/'+thread,msg=path+'/messages/'+thread;
  const guild='/guilds/'+forum.guild;
  const [self,g,bot,c,t,m]=await Promise.all(['/users/@me',guild,guild+'/members/'+VERIFY_APP_ID,
    '/channels/'+forum.channel,path,msg].map(p=>discord(env,'GET',p)));
  if([self,g,bot,c].some(r=>r.status!==200)||!isObject(self.value)||self.value.id!==VERIFY_APP_ID||
    self.value.bot!==true||!usableForum(c.value)||!raidPublisherAllows342(g.value,bot.value,c.value))return null;
  if(t.status!==200||!currentThread375(t.value,thread)||m.status!==200||!isObject(m.value))return null;
  for(const p of prior){
    if(!(p.roster382||p.copy388)||p.display375&&p.display375!=='open')continue;
    const clean={...p,roster382:undefined,copy388:undefined};
    if(await matchPrevious375(env,id,thread,m.value,clean,signed))return p;
    if(!await matchPrevious375(env,id,thread,m.value,p,signed))continue;
    const text=starterText381(id,m.value,readFields382(m.value)??undefined);
    const content=p.copy388?text?.split('\n\n')[0]:text;
    if(!content||!await current())return null;
    const themed=Array.isArray(m.value.embeds)&&m.value.embeds.length>0;
    const rich=themed&&memberAllows(VERIFY_APP_ID,g.value,bot.value,c.value,1n<<14n)?id:false;
    const patch=await discord(env,'PATCH',msg,publicBody381(content,signupRows381(id,p.revision),rich,themed));
    if(patch.status!==200||!await matchPrevious375(env,id,thread,patch.value,clean,signed))return null;
    const verify=await discord(env,'GET',msg);
    if(verify.status===200&&await matchPrevious375(env,id,thread,verify.value,clean,signed))return p;
  }
  return null;
}

/** PATCH only the original, bot-owned, unlocked thread in the Forever forum.
 * A retry always reads both objects first. Staged content survives a lost
 * response, so a subsequent edit can reconcile it without another POST. */
export async function editStarter375<P extends Prior375>(env:Env,e:ForumEvent342,id:string,mode:CardDisplay375,
  prior:P[],signed:(p:Prior375,e:ForumEvent342)=>Promise<boolean>,stage:(observed:P,rich:boolean)=>Promise<boolean>,
  current:()=>Promise<boolean>,snapshot?:Snapshot382,keepOriginal=false) {
  const redacting=mode!=='open'&&prior.some(p=>p.roster382||p.copy388);
  if(!allowed(env,e,redacting)||!snow(id))return false;
  const target=editedBody375(e,mode);
  if(keepOriginal)target.content=clocked397(e,forumPreview342(e).content);
  if(mode==='open')target.content=withDetails388(e,target.content);
  const path='/channels/'+id,msg=path+'/messages/'+id,guild='/guilds/'+forum.guild;
  const [self,g,bot,room,t,m]=await Promise.all(['/users/@me',guild,guild+'/members/'+VERIFY_APP_ID,
    '/channels/'+forum.channel,path,msg].map(p=>discord(env,'GET',p)));
  if([self,g,bot,room,t,m].some(r=>r.status!==200)||!isObject(self.value)||self.value.id!==VERIFY_APP_ID||
    self.value.bot!==true||!usableForum(room.value)||!raidPublisherAllows342(g.value,bot.value,room.value)||
    !currentThread375(t.value,id))return false;
  let observed:P|undefined;
  for(const item of prior)if(await matchPrevious375(env,e.id,id,m.value,item,signed)){observed=item;break;}
  if(!observed)return false;
  // A moderator's label must not block an opt-out or roster update. Only
  // normalize our own UTC heading on an unchanged open occurrence. Compare
  // to the committed revision, not an in-flight PATCH awaiting readback.
  const sameOpen=mode==='open'&&prior[0]?.revision===e.revision&&(prior[0].display375??'open')==='open';
  const name=sameOpen&&t.value.name!==forumPreview342(e).name?t.value.name:heading375(e);
  const rich=mode==='open'&&memberAllows(VERIFY_APP_ID,g.value,bot.value,room.value,1n<<14n)?e.id:false;
  const fields=rich?snapshot?.fields:undefined;
  if(mode==='open')target.components=rosterRows382(e);
  if(!await stage(observed,!!fields)||!allowed(env,e,redacting))return false;
  if(!starter(m.value,id,target.content,target.components,rich,fields)){
    const clear=isObject(m.value)&&Array.isArray(m.value.embeds)&&m.value.embeds.length>0;
    const result=await discord(env,'PATCH',msg,publicBody381(target.content,target.components,rich,clear,fields));
    if(result.status!==200||!starter(result.value,id,target.content,target.components,rich,fields))return false;
  }
  if(t.value.name!==name){
    if(!await current())return false;
    const result=await discord(env,'PATCH',path,{name});
    if(result.status!==200||!currentThread375(result.value,id)||result.value.name!==name)return false;
  }
  const [channel,message]=await Promise.all([discord(env,'GET',path),discord(env,'GET',msg)]);
  return channel.status===200&&currentThread375(channel.value,id)&&channel.value.name===name&&
    message.status===200&&starter(message.value,id,target.content,target.components,rich,fields);
}
