/** .392, 18 Dec 2026. One public Forever reminder for existing members.
 * The Server Guide and private raid hub can point later arrivals to the same
 * nickname action. No member list, mention, DM or automatic nickname change. */
import type {Env} from './env';
import {discord,exactPayload,hashOf,knownRefusal,ownMessage,type Payload} from './community-event-delivery';
import {communityFeatures} from './community-context';
import {FOREVER_ANNOUNCEMENTS392 as channel,FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID as guild,
  VERIFY_APP_ID as bot,holdsForeverQuarantine338,validForeverInstall} from './forever-discord';
import {foreverNicknameButton392} from './forever-nickname392';
import {isPrivacyWriteAdmissionDatabase} from './privacy-write-admission';
import {memberAllows} from './raid-poll-audience340';

const key='forever:nickname-reminder:392',path='/channels/'+channel+'/messages';
const silent=1<<12,read=(1n<<10n)|(1n<<16n),send=1n<<11n;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const enabled=(env:Env)=>validForeverInstall(env)&&env.FOREVER_RAID_CHANNEL_ID===FOREVER_RAID_CHANNEL&&
  env.SITE_HOST==='olympus.roachcouncil.com'&&env.PUBLIC_BASE_URL==='https://olympus-verify.roach-council.workers.dev'&&
  env.EVENT_DISCORD_DELIVERY==='on'&&communityFeatures(env).has('events')&&!!env.DISCORD_BOT_TOKEN&&
  env.PRIVACY_ERASURE_ENABLED==='true'&&env.PRIVACY_NATIVE_ERASURE_ENABLED==='true'&&
  env.PRIVACY_WRITE_ADMISSION_ENABLED==='true'&&isPrivacyWriteAdmissionDatabase(env.DB);

// Only metadata reads may be repeated. A crash after the sending transition
// permanently spends this one post, even before Discord returns a message ID.
const stale=`updated_by IS NULL AND updated_at<=unixepoch()-300 AND
  CASE WHEN json_valid(value) THEN json_extract(value,'$.state') IS 'checking' ELSE 0 END`;
export const nicknameSignal392=(env:Env)=>enabled(env)?
  `NOT EXISTS(SELECT 1 FROM site_settings WHERE key='${key}' AND NOT (${stale}))`:'0';

async function allowed(env:Env){
  const base='/guilds/'+guild;
  const [self,g,m,c]=await Promise.all(['/users/@me',base,base+'/members/'+bot,'/channels/'+channel].map(async p=>{
    const r=await discord(env,'GET',p);
    return r.status===200&&record(r.value)?r.value:null;
  }));
  if(self?.id!==bot||self.bot!==true||!g||!Array.isArray(g.roles)||!m||!record(m.user)||m.user.bot!==true||
    !Array.isArray(m.roles)||holdsForeverQuarantine338(m.roles)||m.communication_disabled_until!=null||
    c?.id!==channel||c.guild_id!==guild||c.type!==5||c.name!=='announcements'||!Array.isArray(c.permission_overwrites)||
    !memberAllows(bot,g,m,c,read|send))return false;
  // The installation may see a room hidden from members who have just joined.
  // memberAllows has validated the role and overwrite sets, including bit strings.
  const everyone=BigInt(g.roles.find(r=>r.id===guild).permissions);
  const overwrite=c.permission_overwrites.find(r=>r.id===guild&&r.type===0);
  return (((everyone&~BigInt(overwrite?.deny??0))|BigInt(overwrite?.allow??0))&read)===read;
}

function verifiedId(value:unknown,body:Payload){
  if(!record(value)||!ownMessage(value,{guild,channel,host:''},bot)||!/^[1-9]\d{16,19}$/.test(value.id)||
     value.guild_id!==undefined&&value.guild_id!==guild||value.application_id!=null&&value.application_id!==bot||
     value.flags!==silent||value.mention_everyone!==false||!Array.isArray(value.mentions)||!Array.isArray(value.mention_roles)||
     value.message_reference!=null||value.poll!=null||!exactPayload(value,body.content,body.components))return null;
  return value.id;
}

export async function deliverNicknameReminder392(env:Env){
  if(!enabled(env))return 'disabled';
  const db=env.DB,attempt=crypto.randomUUID();
  const body:Payload={
    content:'**Help guildmates recognize you in Olympus Forever**\nPlease use your WoW character name as your server nickname. '+
      'Choose **Set my character name** and enter your character’s first and last names. Adding your guild is optional. '+
      'This changes only your nickname in Olympus Forever.',
    components:[{type:1,components:[foreverNicknameButton392()]}],allowed_mentions:{parse:[]},
  };
  const proof={guild,channel,attempt,digest:await hashOf(body),flags:silent};
  let prior=JSON.stringify({...proof,state:'checking'});
  const claim=await db.prepare(`INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE ${stale}`)
    .bind(key,prior).run();
  if(claim.meta.changes!==1)return 'skipped';
  const mark=async(state:'sending'|'refused'|'unknown'|'acknowledged'|'confirmed',message?:string)=>{
    const next=JSON.stringify({...proof,state,message});
    const saved=await db.prepare(`UPDATE site_settings SET value=?3,updated_at=unixepoch()
      WHERE key=?1 AND value=?2 AND updated_by IS NULL AND (?4=0 OR updated_at>unixepoch()-60)`)
      .bind(key,prior,next,state==='sending'?1:0).run();
    if(saved.meta.changes!==1)throw Error('forever_reminder_receipt_changed');
    prior=next;
    return state;
  };
  if(!await allowed(env)||!enabled(env))return 'held';
  await mark('sending');
  if(!enabled(env))return mark('refused');
  const sent=await discord(env,'POST',path,{...body,flags:silent,nonce:'olympus-nickname-392',enforce_nonce:true})
    .catch(()=>({status:0,value:null}));
  if(knownRefusal(sent.status))return mark('refused');
  const message=sent.status===200&&verifiedId(sent.value,body);
  if(!message)return mark('unknown');
  await mark('acknowledged',message);
  const observed=await discord(env,'GET',path+'/'+message).catch(()=>null);
  if(observed?.status!==200||verifiedId(observed.value,body)!==message)return 'acknowledged';
  return mark('confirmed',message);
}
