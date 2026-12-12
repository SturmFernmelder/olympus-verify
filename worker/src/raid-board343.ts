/** One opted-in overview in Forever's announcement room. Only public receipts
 * supply titles. The setting keeps hashes and an owned message pointer, never
 * a copy of the calendar or participants. Privacy erase clears updated_by. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {b64u,sign} from './site-core';
import {randomToken} from './community-context';
import {contentOf,discord,exactPayload,knownRefusal,ownMessage} from './community-event-delivery';
import {guildActorFence219,guildOrganizerMemberNow219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {discordCommandOwner225} from './discord-command-owner225';
import {discordMemberFenceSql} from './discord-member-fence219';
import {currentRaidParticipant338} from './forever-raid-account';
import {FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID,VERIFY_APP_ID,holdsForeverQuarantine338} from './forever-discord';
import {memberAllows,raidViewerAllows341} from './raid-poll-audience340';
import {forumEnabled342,forumPayload342} from './raid-forum342';
import type {ForumEvent342} from './raid-forum-provider342';
import {cutoffSql332} from './raid-signup-deadline332';
import {OpsInput343,type OpsView343,type OpsForm343} from './raid-ops-types343';

const key='raid-board343';
const venue={guild:OLYMPUS_FOREVER_ID,channel:FOREVER_RAID_CHANNEL,host:''};
const room='/channels/'+venue.channel;
const messages=room+'/messages';
const snow=(s:unknown):s is string=>typeof s==='string'&&/^[1-9]\d{16,19}$/.test(s);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const hash=async(text:string)=>b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))));
const changed=()=>new OpsInput343('The board or your access changed. Reopen the current board to review it.');
export const boardDue343="key='raid-board343' AND CASE WHEN json_valid(value) THEN json_extract(value,'$.state')='live' END";
export const boardForm343:OpsForm343={title:'Check the original raid board',fields:[['message','Discord message ID in #raid-announcements',20,true]]};

type State='live'|'paused'|'held'|'sending'|'unknown';
type Board={state:State;mark:string;id:string|null;digest:string;target:string;nonce:string;authority:string;at:number};
type Saved={raw:string|null;owner:string|null;board:Board|null};
type Identity=Pick<GuildActor219,'id'|'version'|'birth'|'generation'>;
type PublicEvent=ForumEvent342&{cutoff:number;retain:number;message:string|null;frozen:string|null;thread:string|null;proof:string|null};

async function settings(env:Env):Promise<Saved>{
  const row=await env.DB.prepare('SELECT value AS raw,updated_by AS owner FROM site_settings WHERE key=?').bind(key).first<{raw:string;owner:string|null}>();
  if(!row)return {raw:null,owner:null,board:null};
  const b=JSON.parse(row.raw) as Board;
  const digest=(v:unknown)=>typeof v==='string'&&/^[\w-]{43}$/.test(v);
  if(!b||!['live','paused','held','sending','unknown'].includes(b.state)||
    !/^[\w-]{10}$/.test(b.mark)||!/^[\w-]{22}$/.test(b.nonce)||!Number.isSafeInteger(b.at)||
    (b.id!==null?!snow(b.id)||!digest(b.digest):b.digest!==''||b.state==='live')||
    (b.state==='live'&&!digest(b.authority))||(['sending','unknown'].includes(b.state)&&!digest(b.target)))
    throw new OpsInput343('The original board receipt needs moderator review. No post was made.');
  return {...row,board:b};
}

// A calendar entry is insufficient. Match the current version, venue, receipt
// and published title. The signup forum has its own signed content proof.
async function render(env:Env,mark:string):Promise<string>{
  const rows=await env.DB.prepare(`WITH posted AS (
    SELECT e.id,e.title,e.starts_at,e.revision,e.duration_min,e.retain_until AS retain,${cutoffSql332()} AS cutoff,
      d.message_id AS message,d.frozen_content AS frozen,
      CASE WHEN json_valid(f.value) THEN json_extract(f.value,'$.threadId') END AS thread,
      CASE WHEN json_valid(f.value) THEN json_extract(f.value,'$.token') END AS proof
    FROM community_events e LEFT JOIN community_event_deliveries d ON d.event_id=e.id AND d.purpose='publication'
      AND d.guild_id=?1 AND d.channel_id=?2 AND d.state='posted' AND d.event_revision=e.revision
      AND d.starts_at=e.starts_at AND d.cleanup_requested=0 AND d.retain_until>unixepoch()
    LEFT JOIN site_settings f ON f.key='raid-forum342:'||e.id AND CASE WHEN json_valid(f.value) THEN
      json_extract(f.value,'$.state')='posted' AND json_extract(f.value,'$.revision')=e.revision
      AND json_extract(f.value,'$.threadId')=json_extract(f.value,'$.messageId')
      AND json_extract(f.value,'$.retain')=e.retain_until END
    WHERE e.op_id NOT LIKE 'team316:%' AND e.created_by IS NOT NULL AND e.publication_closed=0
      AND e.status='scheduled' AND e.starts_at>unixepoch() AND e.retain_until>unixepoch()
      AND (d.message_id IS NOT NULL OR f.key IS NOT NULL)
    ORDER BY e.starts_at,e.id LIMIT 8)
    SELECT * FROM posted ORDER BY starts_at,id`).bind(venue.guild,venue.channel).all<PublicEvent>();
  const items:string[]=[];
  for(const e of rows.results){
    let link='';
    if(snow(e.message)&&e.frozen===contentOf(e,venue))link=venue.channel+'/'+e.message;
    else if(snow(e.thread)){
      let proof;
      try{proof=await forumPayload342(env,e);}catch{continue;}
      if(proof===e.proof)link=e.thread+'/'+e.thread;
    }
    if(!link)continue;
    const title=e.title.replace(/[^\p{L}\p{M}\p{N} '\-:’]/gu,' ').replace(/\s+/g,' ').trim().slice(0,56).replace(/[\uD800-\uDBFF]$/,'')||'Guild raid';
    items.push('<t:'+e.starts_at+':f> · ['+title+'](https://discord.com/channels/'+venue.guild+'/'+link+')'+(e.cutoff<=now()?' · Closed':''));
  }
  return ['**Olympus Forever · Upcoming guild raids**',...(items.length?items:['No published raids are coming up.']),
    'Open /raid hub for the full calendar. · Board '+mark].join('\n');
}
const paused=(mark:string)=>'**Olympus Forever · Guild raid board paused**\nOpen /raid hub for the current calendar. · Board '+mark;

async function permissions(env:Env,actor:string){
  const guild='/guilds/'+venue.guild;
  const [bot,g,m,c,v]=await Promise.all(['/users/@me',guild,guild+'/members/'+VERIFY_APP_ID,room,guild+'/members/'+actor]
    .map(async path=>{const r=await discord(env,'GET',path);return r.status===200?r.value:null;}));
  const read=(1n<<10n)|(1n<<16n);
  return record(bot)&&bot.id===VERIFY_APP_ID&&bot.bot===true&&record(c)&&c.id===venue.channel&&c.guild_id===venue.guild&&
    (c.type===0||c.type===5)&&record(m)&&record(m.user)&&m.user.bot===true&&m.communication_disabled_until==null&&
    Array.isArray(m.roles)&&!holdsForeverQuarantine338(m.roles)&&memberAllows(VERIFY_APP_ID,g,m,c,read|(1n<<11n))&&
    raidViewerAllows341(actor,g,v,c,read);
}

async function readMessage(env:Env,id:string){
  const {status,value:m}=await discord(env,'GET',messages+'/'+id);
  const empty=(v:unknown)=>Array.isArray(v)&&v.length===0;
  if(status!==200||!record(m)||m.id!==id||!ownMessage(m,venue,VERIFY_APP_ID)||
    (m.guild_id!==undefined&&m.guild_id!==venue.guild)||(m.application_id!=null&&m.application_id!==VERIFY_APP_ID)||
    typeof m.content!=='string'||m.content.length>2000||m.mention_everyone!==false||!empty(m.mentions)||!empty(m.mention_roles)||
    (m.components!==undefined&&!empty(m.components))||(m.mention_channels!==undefined&&!empty(m.mention_channels))||
    (m.sticker_items!==undefined&&!empty(m.sticker_items))||m.message_reference!=null||m.poll!=null||!exactPayload(m,m.content,[]))return null;
  return hash(m.content);
}

const consent=(env:Env,a:Identity,mark:string)=>sign(env.COOKIE_SECRET,key,
  JSON.stringify([venue.guild,venue.channel,a.id,a.birth,a.generation,a.version,mark]));
const empty=(mark:string):Board=>({state:'paused',mark,id:null,digest:'',target:'',nonce:randomToken(),at:now(),authority:''});

// Automatic updates preserve the original approval identity and timestamp.
// Any change in the actor, privacy generation, account or role blocks editing.
async function approval(env:Env,s:Saved,a?:GuildActor219){
  if(a)return {id:a.id,sql:guildActorFence219(env,a,1)};
  if(!s.owner||!s.board)return null;
  const owner=await env.DB.prepare(`SELECT u.discord_id id,u.account_incarnation birth,
      u.session_version version,p.generation FROM site_users u
      LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id WHERE u.discord_id=?`).bind(s.owner).first<Identity>();
  if(!owner?.birth||s.board.authority!==await consent(env,owner,s.board.mark))return null;
  const member=discordMemberFenceSql(1,owner.generation,owner.birth,discordCommandOwner225(env,owner.id,env.GUILD_ID));
  return {id:owner.id,sql:`(${member} AND EXISTS(SELECT 1 FROM site_users u WHERE u.discord_id=?1 AND u.session_version=${owner.version}))`};
}

type Grant={id:string;sql:string};
async function replace(env:Env,s:Saved,b:Board,by?:Grant,interactive=false):Promise<Saved|null>{
  const raw=JSON.stringify(b);
  const save=by?env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at,updated_by)
     SELECT ?2,?3,unixepoch(),?1 WHERE ${by.sql}
       AND (SELECT value FROM site_settings WHERE key=?2) IS ?4
       AND (SELECT updated_by FROM site_settings WHERE key=?2) IS ?5
     ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_by=excluded.updated_by,
       updated_at=${interactive?'excluded.updated_at':'site_settings.updated_at'}
       WHERE site_settings.value=?4 AND site_settings.updated_by IS ?5`).bind(by.id,key,raw,s.raw,s.owner)
    :env.DB.prepare('UPDATE site_settings SET value=? WHERE key=? AND value=? AND updated_by IS ?').bind(raw,key,s.raw,s.owner);
  const r=await save.run();
  return r.meta.changes===1?{board:b,raw,owner:by?.id??s.owner}:null;
}

async function permitted(env:Env,g:Grant){
  return forumEnabled342(env)&&await currentRaidParticipant338(env,g.id)&&await guildOrganizerMemberNow219(env,g.id,venue.guild)&&
    !!await env.DB.prepare('SELECT 1 WHERE '+g.sql).bind(g.id).first();
}

async function publish(env:Env,s:Saved,mark:string,text:string,stop:boolean,a?:GuildActor219){
  const b=s.board??empty(mark),g=await approval(env,s,a);
  if(!g||!await permitted(env,g)){
    if(!a){await replace(env,s,{...b,state:'held'});return 'held';}
    throw changed();
  }
  const target=await hash(text);
  const id=b.id;
  const valid=await permissions(env,g.id)&&(!id||await readMessage(env,id)===b.digest);
  if(!valid){
    if(!a||stop)await replace(env,s,{...b,state:'held'});
    if(a&&!stop)throw new OpsInput343('Check the original message, room access and Olympus Verify permissions. No new message was sent.');
    return 'held';
  }
  const authority=stop?'':a?await consent(env,a,mark):b.authority;
  const next:Board={...b,state:'sending',target,nonce:randomToken(),authority,at:now()};
  // A resume with the identical approved text changes only the receipt.
  if(id&&target===b.digest){
    const state=stop?'paused':'live';
    return await replace(env,s,{...next,state,target:''},g,!!a)?state:'raced';
  }
  const claim=await replace(env,s,next,g,!!a);
  if(!claim)return 'raced';
  let state:State='held',message=id,digest=b.digest;
  try{
    const stillCurrent=async()=>await permitted(env,g)&&!!await env.DB.prepare(
      'SELECT 1 FROM site_settings WHERE key=? AND value=? AND updated_by=?').bind(key,claim.raw,g.id).first();
    if((stop||text===await render(env,mark))&&await stillCurrent()){
      // A lost write or response is never grounds for a second POST. Require
      // an attended, exact readback even if the original response looked good.
      state='unknown';
      const body={content:text,allowed_mentions:{parse:[]},flags:4};
      const r=id?await discord(env,'PATCH',messages+'/'+id,body):
        await discord(env,'POST',messages,{...body,nonce:next.nonce,enforce_nonce:true});
      if(knownRefusal(r.status))state='held';
      else if(r.status===200&&ownMessage(r.value,venue,VERIFY_APP_ID)&&(!id||r.value.id===id)&&
        exactPayload(r.value,text,[])&&await readMessage(env,r.value.id)===target&&await stillCurrent()){
        message=r.value.id;digest=target;state=stop?'paused':'live';
      }
    }
  }catch{/* A failure before dispatch can be reviewed. After dispatch it is uncertain. */}
  const result:Board={...next,state,id:message,digest,target:state==='unknown'?target:'',authority:state==='live'?authority:''};
  return await replace(env,claim,result)?state:'raced';
}

export async function advanceBoard343(env:Env){
  if(!forumEnabled342(env))return 'disabled';
  const saved=await settings(env),b=saved.board;
  if(b?.state!=='live')return 'idle';
  if(!saved.owner){await replace(env,saved,{...b,state:'held',authority:''});return 'held';}
  const text=await render(env,b.mark);
  if(b.digest===await hash(text))return 'unchanged';
  return publish(env,saved,b.mark,text,false);
}

// A receipt can be recovered by reading one exact message ID, never by matching
// titles or looking for the most recent bot post. Recovery leaves updates off.
async function reconcile(env:Env,a:GuildActor219,s:Saved,id:string){
  const b=s.board;
  if(!b||!(b.state==='unknown'||(b.state==='sending'&&b.at<=now()-180))||
     !snow(id)||(b.id!==null&&id!==b.id)||!await permissions(env,a.id))throw changed();
  const observed=await readMessage(env,id);
  if(!observed||!(observed===b.target||b.id===id&&observed===b.digest))
    throw new OpsInput343('This message does not match the original Olympus board. Keep publication paused.');
  const g=await approval(env,s,a);
  if(!g||!await permitted(env,g)||!await replace(env,s,{...empty(b.mark),id,digest:observed},g,true))throw changed();
}

export async function board343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(a.guild!==venue.guild||!await guildStaffNow219(env,a))throw changed();
  const s=await settings(env),b=s.board;
  const title='Forever · Guild raid board';
  const actions:NonNullable<OpsView343['actions']>=[];
  const refresh={label:'Refresh board status',value:'view'};
  const result=(line:string):OpsView343=>({title,lines:[line],actions:[refresh]});
  if(value==='form'){
    await reconcile(env,a,s,fields.message?.trim()??'');
    return result('The original message was verified. Updates remain off. Refresh to preview and resume.');
  }
  if(b?.state==='sending'||b?.state==='unknown'){
    if(value!=='view')throw changed();
    const check=b.state==='unknown'||b.at<=now()-180;
    return {title,lines:['The delivery has no confirmed receipt. No second post will be sent.',
      check?'Find the original in #raid-announcements and enter its message ID. This check leaves updates off.':
        'A delivery may still be in progress. Refresh after three minutes.',
      'Board '+b.mark+(b.id?' · Message '+b.id:'')],actions:[refresh],form:check};
  }
  const mark=b?.mark??(await sign(env.COOKIE_SECRET,'raid-board-mark343',JSON.stringify([a.birth,e.id]))).slice(0,10);
  const text=await render(env,mark);
  const lines:string[]=[];
  const live=b?.state==='live';
  lines.push(live?'Automatic updates are on.':b?.state==='held'?
    'Updates are held. Check room permissions, organizer access and the original message. Existing text may be out of date.':'Automatic updates are off.');
  if(b?.id)lines.push('https://discord.com/channels/'+venue.guild+'/'+venue.channel+'/'+b.id);
  const stop=!!(b?.id&&(live||b.state==='held'));
  const validUntil=value==='view'?now()+180:Number(value.slice(2,12));
  const token=async(off:boolean)=>(off?'of':'on')+validUntil+await sign(env.COOKIE_SECRET,'raid-board-confirm343',
    JSON.stringify([a.id,a.version,a.birth,a.generation,e.id,e.revision,s.raw,s.owner,off,validUntil,off?paused(mark):text]));
  if(value!=='view'){
    const off=value.startsWith('of');
    if(!Number.isSafeInteger(validUntil)||validUntil<=now()||validUntil>now()+180||
      !(off?stop:!live&&forumEnabled342(env))||value!==await token(off))throw changed();
    const outcome=await publish(env,s,mark,off?paused(mark):text,off,a);
    if(outcome==='raced')throw changed();
    if(outcome==='held')return result('Updates are held. Check the room and original message. Its last text may still be visible.');
    if(outcome==='live')return result('The board was verified in #raid-announcements. Olympus will edit that same message when the list changes.');
    if(outcome==='paused')return result('Automatic updates stopped. The message now points members to /raid hub.');
    return result('Delivery could not be verified. Refresh and check the original message. Do not repost.');
  }
  if(stop)actions.push({label:'Stop updates and replace the board with a pause notice',value:await token(true)});
  if(!live&&forumEnabled342(env))actions.push({label:b?.id?'Resume updates on the original message':'Publish one board and enable automatic updates',value:await token(false)});
  lines.push('Only published guild raids appear. Olympus checks the next eight dates every five minutes and edits one message in #raid-announcements.',
    'Board preview',...text.split('\n'));
  if(stop)lines.push('If you stop updates, members see',paused(mark));
  if(!forumEnabled342(env))lines.push('Discord publication is switched off.');
  actions.push(refresh);
  return {title,lines,actions};
}
