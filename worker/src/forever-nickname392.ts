/** .392, 18 Dec 2026. A self-reported display name belongs to this one Discord
 * member in Forever. It never supplies a character proof or a guild role. */
import type {Env} from './env';
import {now} from './db';
import {API, credentialFetch, DiscordError, EPHEMERAL, json, reply, rest, type Interaction} from './discord';
import {
  FOREVER_ANNOUNCEMENTS392, FOREVER_NICKNAME392, holdsForeverQuarantine338, isForeverNickname392,
  OLYMPUS_FOREVER_ID as guild, validForeverInstall, VERIFY_APP_ID as bot,
} from './forever-discord';
import {privacyActorAlreadyBound} from './privacy-serving-authority';
import {input} from './prime-discord-intake-fields';
import {rateLimited} from './soft-rate-limit280';

export const foreverNicknameButton392 = () => ({
  type:2 as const, style:1 as const, custom_id:FOREVER_NICKNAME392, label:'Set my character name',
});

const snowflake = (id:unknown):id is string => typeof id==='string' && /^[1-9][0-9]{16,19}$/.test(id);
const expired = 'Open **Set my character name** again in Olympus Forever to change your own server nickname.';
const held = 'I couldn’t check your Olympus Forever membership or my permissions. No nickname change was sent. Please try again later.';
const protectedMember = 'I can’t change your nickname here. Discord protects the server owner and roles at or above mine. I also need Manage Nicknames. You can use Edit Server Profile if available.';
const unknown = 'I couldn’t confirm your new nickname. Check your Olympus Forever profile before trying again. I won’t resend the change.';
const formLifetime = 180;

type Field = {type:number;component?:{type:number;custom_id:string;value:string}};
function readName(i:Interaction):{nick:string}|{error:string} {
  const rows:Field[]|undefined=i.data?.components;
  if (!Array.isArray(rows) || rows.length<2 || rows.length>3) return {error:expired};
  const fields = new Map<string,string>();
  for (const row of rows) {
    const c=row?.component;
    if (row?.type!==18 || c?.type!==4 || !['first','last','guild'].includes(c.custom_id) ||
        fields.has(c.custom_id) || typeof c.value!=='string' || c.value.length>32) return {error:expired};
    // Check before trimming, including invisible directional overrides and variation selectors.
    if (/[\p{C}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u.test(c.value))
      return {error:'Use visible characters on a single line for each field.'};
    fields.set(c.custom_id,c.value.normalize('NFC').trim().replace(/\p{Zs}+/gu,' '));
  }
  const first=fields.get('first'), last=fields.get('last'), tag=fields.get('guild');
  const part=/^\p{L}[\p{L}\p{M}]*(?:['’\-]\p{L}[\p{L}\p{M}]*)*$/u;
  if (!first || !last || !part.test(first) || !part.test(last))
    return {error:'Enter your character’s first and last names separately. Use letters, apostrophes or hyphens.'};
  if (tag && !/^[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[ '’\-][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*$/u.test(tag))
    return {error:'Enter the guild name without brackets. Use letters, numbers, spaces, apostrophes or hyphens.'};
  const nick=first+' '+last+(tag?' <'+tag+'>':'');
  // The .233 Discord limit counts UTF-16 units. Never truncate a name or split a glyph.
  return nick.length<=32 ? {nick} :
    {error:'Discord allows 32 characters including spaces and brackets. Shorten the name or leave the guild blank.'};
}

type Member = {user:{id:string;bot?:boolean};roles:string[];nick?:string|null;pending?:boolean;communication_disabled_until?:string|null};
type Role = {id:string;permissions:string;position:number;managed:boolean;tags?:{bot_id?:string}};
function currentMember(m:Member|undefined, id:string):boolean {
  return m?.user?.id===id && (id===bot ? m.user.bot===true : m.user.bot===undefined || m.user.bot===false) &&
    (m.pending===undefined || m.pending===false) && (m.nick==null || typeof m.nick==='string') &&
    (m.communication_disabled_until==null || typeof m.communication_disabled_until==='string' && Date.parse(m.communication_disabled_until)<=Date.now()) &&
    Array.isArray(m.roles) && m.roles.every(snowflake) && new Set(m.roles).size===m.roles.length &&
    !m.roles.includes(guild) && !holdsForeverQuarantine338(m.roles);
}

function hierarchy(roles:Role[], me:Member, target:Member):string|null {
  if (!Array.isArray(roles)) return held;
  const known = new Set<string>();
  let managed=false, highest=0, theirs=0, permissions=0n;
  for (const role of roles) {
    if (!snowflake(role?.id) || known.has(role.id) || !Number.isSafeInteger(role.position) || role.position<0 ||
        typeof role.permissions!=='string' || !/^(0|[1-9][0-9]{0,19})$/.test(role.permissions)) return held;
    known.add(role.id);
    if (role.id===guild || me.roles.includes(role.id)) permissions|=BigInt(role.permissions);
    if (me.roles.includes(role.id)) {
      if (role.managed===true && role.tags?.bot_id===bot) managed=true;
      highest=Math.max(highest,role.position);
    }
    if (target.roles.includes(role.id)) theirs=Math.max(theirs,role.position);
  }
  if (!managed || !known.has(guild) || [...me.roles,...target.roles].some(id=>!known.has(id))) return held;
  const manageNicknames=1n<<27n, administrator=8n;
  return highest>theirs && (permissions & (manageNicknames|administrator))!==0n ? null : protectedMember;
}

async function changeNickname(env:Env,actor:string,interaction:string,nick:string,deadline:number):Promise<string> {
  const base='/guilds/'+guild, path=base+'/members/'+actor;
  const check=()=>{
    if (now()>=deadline || !validForeverInstall(env) || !env.DISCORD_BOT_TOKEN || !privacyActorAlreadyBound(env,actor))
      throw Error('nickname_held');
  };
  let attempted=false;
  try {
    check();
    const get=<T>(url:string)=>rest<T>(env,'GET',url,undefined,1);
    const [identity,server,roles,me] = await Promise.all([
      get<{id:string;bot:boolean}>('/users/@me'),get<{id:string;owner_id:string}>(base),
      get<Role[]>(base+'/roles'),get<Member>(base+'/members/'+bot),
    ]);
    if (identity?.id!==bot || identity.bot!==true || server?.id!==guild || !snowflake(server.owner_id) ||
        !currentMember(me,bot)) return held;
    const target=await get<Member>(path);
    if (!currentMember(target,actor)) return held;
    if (target.nick===nick) return 'Your Olympus Forever nickname already matches. Nothing changed.';
    if (server.owner_id===actor) return protectedMember;
    const refusal=hierarchy(roles,me,target);
    if (refusal) return refusal;

    // The signed dispatcher's claim is read through its original subject-generation
    // fence after the Discord reads. No submitted text goes into D1.
    const ready=await env.DB.prepare('SELECT 1 FROM seen_interactions WHERE id=?1 AND seen_at>unixepoch()-?2')
      .bind(interaction,formLifetime).first();
    if (!ready) return held;
    const result=await rest<Member>(env,'PATCH',path,{nick},1,'Member requested their own Forever nickname',undefined,false,
      ()=>{check();attempted=true;});
    if (result?.user?.id!==actor || result.nick!==nick) return unknown;
    const after=await get<Member>(path).catch(()=>null);
    if (!after) return unknown;
    return currentMember(after,actor) && after.nick===nick ?
      'Your Olympus Forever nickname is now **'+nick+'**. This only changes your display name here.' : unknown;
  } catch (e) {
    if (e instanceof DiscordError && e.status===429) return 'Discord is busy. Wait a little and try again. I won’t retry automatically.';
    if (!attempted) return held;
    if (e instanceof DiscordError && e.status===403) return protectedMember;
    if (e instanceof DiscordError && e.status===400) return 'Discord declined that nickname. Try a different name or leave the guild blank.';
    return unknown;
  }
}

type Defer = (label:string,work:()=>Promise<unknown>)=>void;
export function handleForeverNickname392(env:Env,i:Interaction,defer?:Defer):Response {
  const actor=i.member?.user?.id, channel=i.channel_id, token=i.token, interaction=i.id;
  if (!isForeverNickname392(i) || !validForeverInstall(env) || i.guild_id!==guild || i.application_id!==bot ||
      !snowflake(actor) || actor===bot || !snowflake(channel) || !snowflake(interaction) ||
      !currentMember(i.member,actor) || !privacyActorAlreadyBound(env,actor)) return reply(expired);

  const prefix=[FOREVER_NICKNAME392,actor,channel,''].join(':');
  if (i.type===3) {
    const message=i.message as (Interaction['message'] & {author?:{id:string;bot?:boolean}})|undefined;
    if (i.data?.component_type!==2 || !snowflake(message?.id) || message?.channel_id!==channel ||
        message.author?.id!==bot || message.author.bot!==true ||
        (channel!==FOREVER_ANNOUNCEMENTS392 && !((message.flags??0)&EPHEMERAL))) return reply(expired);
    return json({type:9,data:{custom_id:prefix+(now()+formLifetime),title:'Set my Olympus Forever nickname',components:[
      input('first','Character’s first name',32,'','Submitting changes your public nickname in this server only.'),
      input('last','Character’s last name',32),
      input('guild','Guild name (optional)',32,'','Shown as First Last <Guild>. Keep the full nickname within 32 characters.',false,false),
    ]}});
  }

  const id=i.data!.custom_id!, expires=id.slice(prefix.length), deadline=Number(expires);
  if (!defer || !id.startsWith(prefix) || !/^\d{10}$/.test(expires) || deadline<=now() || deadline>now()+formLifetime ||
      typeof token!=='string' || !/^[A-Za-z0-9_.-]{20,2048}$/.test(token)) return reply(expired);
  const parsed=readName(i);
  if ('error' in parsed) return reply(parsed.error);
  if (rateLimited('nickname392:'+actor,6,60)) return reply('Please wait a minute before submitting another nickname.');
  // Only the original ephemeral interaction gets a result. Never edit the
  // reminder, repeat a mutation or fall back to a public or direct message.
  defer('interaction_nickname392',async()=>{
    const content=await changeNickname(env,actor,interaction,parsed.nick,deadline);
    try {
      const result=await credentialFetch(API+'/webhooks/'+bot+'/'+token+'/messages/@original',{
        method:'PATCH',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({content,allowed_mentions:{parse:[]}}),
      });
      await result.body?.cancel();
    } catch { /* No fallback. */ }
  });
  return json({type:5,data:{flags:EPHEMERAL}});
}
