import { captureCanonicalRankConfig233, CANONICAL_GUILD233 } from './canonical-ranks233';
import { DiscordError, rest } from './discord';
import type { Env } from './env';
import { SCHEDULED_CAPS } from './scheduled-budget';
import { heldBlockingRole } from './roles';
import {validForeverInstall} from './forever-discord';
import {
  assertRoutineMembership232, captureRoutineMembership232, closeRoutineMembership232,
  routineMembership232Facts, routineMembership232Predicate,
} from './routine-membership-authority232';

export const FOREVER_GUILD_ID = '1578862258392408185';
const PRIME_ROLE_ID = '1579487172858486814';
const GUILD_CHAT_ID = '1578862260355596352';
const GUILD_OFFICER_ROLE_ID = '1578862258501460035';
const PAGE = SCHEDULED_CAPS.foreverAccessMembers;
const LEASE_SECONDS = 150;
const CURSOR_KEY = 'forever:prime-access:v1';
const VIEW = 1024n, ADMIN = 8n;
const snowflake = (id: unknown): id is string => typeof id === 'string' && id===id.trim() && /^[1-9][0-9]{0,19}$/.test(id) && BigInt(id) <= 18446744073709551615n;
const bits = (value: unknown): value is string => typeof value === 'string' && /^(0|[1-9][0-9]{0,19})$/.test(value);
const held = (): never => { throw Error('forever_guild_access_held'); };
type Member = {user:{id:string;bot?:boolean};roles:string[];pending?:boolean};
type Role = {id:string;name:string;permissions:string;managed:boolean};
type Overwrite = {id:string;type:number;allow:string;deny:string};
type Venue = {role:string;channel:string;verified:Set<string>;current:()=>boolean};
type ChatAccess = {owner:string; admins:Set<string>; entries:Overwrite[]};
type Lease = {token:string;until:number;after:string};
type Result = {state:'off'|'busy'|'ok'|'held';scanned:number;granted:number;removed:number;held:number;
  independentAccess:number;officerAccess:number;administratorAccess:number;passComplete:boolean};

function validMember(row: unknown): row is Member {
  if (!row || typeof row !== 'object') return false;
  const m = row as Member;
  return snowflake(m.user?.id) && (m.user.bot === undefined || typeof m.user.bot === 'boolean') &&
    (m.pending === undefined || typeof m.pending === 'boolean') && Array.isArray(m.roles) && m.roles.length <= 250 &&
    m.roles.every(snowflake) && new Set(m.roles).size === m.roles.length;
}

async function member(env: Env, guild: string, id: string): Promise<Member|null> {
  try {
    const row = await rest<unknown>(env,'GET',`/guilds/${guild}/members/${id}`,undefined,1);
    if (!validMember(row) || row.user.id !== id) return held();
    return row;
  } catch (e) {
    if (e instanceof DiscordError && e.status === 404 && JSON.parse(e.body)?.code === 10007) return null;
    throw e;
  }
}

// A role ID is an operator binding. Check its current Discord definition before
// every write. A reused name or a new privilege on that role must stop grants.
async function validateVenue(env: Env, v: Venue): Promise<ChatAccess> {
  const [guild,roles,channel] = await Promise.all([
    rest<{id:string;owner_id:string}>(env,'GET',`/guilds/${FOREVER_GUILD_ID}`,undefined,1),
    rest<Role[]>(env,'GET',`/guilds/${FOREVER_GUILD_ID}/roles`,undefined,1),
    rest<{id:string;guild_id:string;type:number;permission_overwrites:Overwrite[]}>(env,'GET',`/channels/${v.channel}`,undefined,1),
  ]);
  if (!guild || guild.id!==FOREVER_GUILD_ID || !snowflake(guild.owner_id) ||
      !Array.isArray(roles) || !roles.every(r=>r && snowflake(r.id) && bits(r.permissions)) ||
      new Set(roles.map(r=>r.id)).size !== roles.length) return held();
  const role = roles.find(r=>r.id === v.role);
  if (!role || role.id !== PRIME_ROLE_ID || role.name !== 'OLYMPUS PRIME Member' || role.managed !== false || role.permissions !== '0') return held();
  if (!channel || channel.id !== v.channel || channel.guild_id !== FOREVER_GUILD_ID || channel.type !== 0) return held();
  const entries = channel.permission_overwrites;
  if (!Array.isArray(entries) || !entries.every(o=>o && snowflake(o.id) && [0,1].includes(o.type) && bits(o.allow) && bits(o.deny)) ||
      new Set(entries.map(o=>o.id)).size !== entries.length) return held();
  const everyone = entries.find(o=>o.type === 0 && o.id === FOREVER_GUILD_ID);
  const grant = entries.find(o=>o.type === 0 && o.id === role.id);
  if (!everyone || !(BigInt(everyone.deny)&VIEW) || BigInt(everyone.allow)&VIEW ||
      !grant || !(BigInt(grant.allow)&VIEW) || BigInt(grant.deny)&VIEW) return held();
  if (entries.some(o=>o.type===0&&!roles.some(r=>r.id===o.id))) return held();
  return {owner:guild.owner_id,admins:new Set(roles.filter(r=>(BigInt(r.permissions)&ADMIN)!==0n).map(r=>r.id)),entries};
}

// Discord applies owner/admin bypass before channel overwrites, combines role
// allows, then applies the member-specific overwrite. Inspect access apart from
// the PRIME role without changing a human's separately assigned officer role.
function otherView(chat:ChatAccess,member:Member,primeRole:string): 'administratorAccess'|'independentAccess'|'officerAccess'|null {
  if (member.user.id===chat.owner || member.roles.some(r=>chat.admins.has(r))) return 'administratorAccess';
  const rolesAllow=chat.entries.some(o=>o.type===0 && o.id!==primeRole && member.roles.includes(o.id) && (BigInt(o.allow)&VIEW)!==0n);
  const personal=chat.entries.find(o=>o.type===1 && o.id===member.user.id);
  if (personal && (BigInt(personal.allow)&VIEW)) return 'independentAccess';
  if (personal && (BigInt(personal.deny)&VIEW)) return null;
  if (member.roles.includes(GUILD_OFFICER_ROLE_ID)&&chat.entries.some(o=>o.type===0&&o.id===GUILD_OFFICER_ROLE_ID&&(BigInt(o.allow)&VIEW)!==0n))return 'officerAccess';
  return rolesAllow?'independentAccess':null;
}

function sourceEligible(env: Env, v: Venue, m: Member|null): boolean {
  return !!m && !m.pending && !m.user.bot && !heldBlockingRole(env,m.roles) && m.roles.some(role=>v.verified.has(role));
}

// Keep only the current pagination cursor between ticks; membership and
// entitlements are derived again from Discord and the current native roster.
async function claim(env: Env): Promise<Lease|null> {
  const token = crypto.randomUUID();
  const r = await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    VALUES(?1,json_object('after','0','token',?2,'until',unixepoch()+${LEASE_SECONDS}),unixepoch())
    ON CONFLICT(key) DO UPDATE SET value=json_set(site_settings.value,'$.token',?2,'$.until',unixepoch()+${LEASE_SECONDS}),updated_at=unixepoch()
    WHERE json_extract(site_settings.value,'$.until')<=unixepoch()
    RETURNING json_extract(value,'$.after') AS after,json_extract(value,'$.until') AS until`).bind(CURSOR_KEY,token).first<{after:string;until:number}>();
  if (!r) return null;
  if (r.after !== '0' && !snowflake(r.after) || !Number.isSafeInteger(r.until)) return held();
  return {...r,token};
}
const LEASE_CURRENT = `EXISTS(SELECT 1 FROM site_settings WHERE key='${CURSOR_KEY}' AND json_extract(value,'$.token')=?1 AND json_extract(value,'$.until')>unixepoch())`;

async function reconcile(env: Env, v: Venue, lease: Lease, id: string, chat:ChatAccess, out:Result): Promise<'granted'|'removed'|'held'|'current'> {
  const target = await member(env,FOREVER_GUILD_ID,id);
  if (!target || target.user.bot) return 'current';
  const has = target.roles.includes(v.role);
  const firstStanding = sourceEligible(env,v,await member(env,CANONICAL_GUILD233,id));
  const reportOtherView=(current:Member,access:ChatAccess)=>{
    const reason=otherView(access,current,v.role);
    if (reason) out[reason]++;
  };
  if (!firstStanding && !has) {reportOtherView(target,chat);return 'current';}
  const native = firstStanding ? await captureRoutineMembership232(env,id) : null;
  try {
    // Expired/incomplete exports, an unmatched GUID and a first missing roster
    // observation are all unknown. Only the issuer can confirm a guild departure.
    if (firstStanding && !native) return 'held';
    const cause = native && routineMembership232Facts(native).cause;
    if (cause === 'rename_hold') return 'held';
    const desired = firstStanding && cause === 'eligible' && !target.pending;
    if (target.pending && firstStanding && cause === 'eligible') return 'held';
    if (has === desired) {if(!desired) reportOtherView(target,chat);return 'current';}
    const freshChat=await validateVenue(env,v);
    const [currentTarget,currentSource] = await Promise.all([member(env,FOREVER_GUILD_ID,id),member(env,CANONICAL_GUILD233,id)]);
    if (!currentTarget || currentTarget.user.bot) return 'current';
    if (sourceEligible(env,v,currentSource) !== firstStanding || currentTarget.pending !== target.pending) return 'held';
    if (currentTarget.roles.includes(v.role) === desired) {if(!desired) reportOtherView(currentTarget,freshChat);return 'current';}
    const condition = native && routineMembership232Predicate(env,native,2);
    const admitted = await env.DB.prepare('SELECT 1 WHERE '+LEASE_CURRENT+(condition?' AND ('+condition.sql+')':''))
      .bind(lease.token,...(condition?.values??[])).first();
    if (!admitted) return 'held';
    const check = () => {
      if (Date.now() >= lease.until*1000 || !validForeverInstall(env) || !v.current() ||
          env.FOREVER_PRIME_ROLE_ID !== v.role || env.FOREVER_GUILD_CHAT_ID !== v.channel) return held();
      if (native) assertRoutineMembership232(env,native);
    };
    check();
    await rest(env,desired?'PUT':'DELETE',`/guilds/${FOREVER_GUILD_ID}/members/${id}/roles/${v.role}`,undefined,1,
      desired?'Verified OLYMPUS PRIME guild membership':'OLYMPUS PRIME membership or verified Discord standing ended',undefined,false,check);
    const observed = await member(env,FOREVER_GUILD_ID,id);
    if ((!observed && desired) || (observed && observed.roles.includes(v.role) !== desired)) return 'held';
    if (observed && !desired) reportOtherView(observed,freshChat);
    return desired?'granted':'removed';
  } finally {
    if (native) closeRoutineMembership232(native);
  }
}

export async function syncForeverGuildAccess(env: Env): Promise<Result> {
  const out: Result = {state:'off',scanned:0,granted:0,removed:0,held:0,independentAccess:0,officerAccess:0,administratorAccess:0,passComplete:false};
  const role=env.FOREVER_PRIME_ROLE_ID, channel=env.FOREVER_GUILD_CHAT_ID;
  if (!role && !channel) return out;
  out.state='held';
  const canonical=captureCanonicalRankConfig233(env);
  if (!validForeverInstall(env) || canonical.mode!=='enabled' || !canonical.policy || !canonical.current() ||
      role!==PRIME_ROLE_ID || channel!==GUILD_CHAT_ID) return out;
  const venue = {role,channel,verified:new Set(canonical.policy.ranks.map(r=>r.roleId)),current:canonical.current};
  let lease:Lease|null=null;
  try {
    lease=await claim(env);
    if (!lease) {out.state='busy';return out;}
    const chat=await validateVenue(env,venue);
    const page=await rest<unknown>(env,'GET',`/guilds/${FOREVER_GUILD_ID}/members?limit=${PAGE}&after=${lease.after}`,undefined,1);
    if (!Array.isArray(page) || page.length>PAGE) return out;
    let last=BigInt(lease.after);
    for (const m of page) {
      if (!validMember(m) || BigInt(m.user.id)<=last) return out;
      last=BigInt(m.user.id);
    }
    for (const m of page) {
      if (!canonical.current()) return out;
      if (!m.user.bot) {
        // Unconfirmed effects are observed on the next pass. Never infer an ACK
        // from a timeout or resend the write within this pass.
        try {
          const result=await reconcile(env,venue,lease,m.user.id,chat,out);
          if (result!=='current') out[result]++;
        } catch (error) {
          // Global throttling or revoked bot credentials stop the page at the
          // saved cursor. A single inaccessible account cannot starve the rest.
          if (error instanceof DiscordError && (error.status===429 || error.status===401)) throw error;
          out.held++;
        }
      }
      out.scanned++;
      lease.after=m.user.id;
    }
    out.passComplete=page.length===0;
    if(out.passComplete) lease.after='0';
    out.state='ok';
  } catch {
    out.state='held';
  } finally {
    if (lease) {
      const saved=await env.DB.prepare(`UPDATE site_settings SET value=json_object('after',?2,'until',0),updated_at=unixepoch()
        WHERE key=?3 AND json_extract(value,'$.token')=?1 AND json_extract(value,'$.until')>unixepoch() RETURNING key`)
        .bind(lease.token,lease.after,CURSOR_KEY).first().catch(()=>null);
      if (!saved) {out.state='held';out.passComplete=false;}
    }
  }
  return out;
}
