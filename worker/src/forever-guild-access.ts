import { captureCanonicalRankConfig233, CANONICAL_GUILD233 } from './canonical-ranks233';
import { DiscordError, discordRetryDeadline334, rest } from './discord';
import {linksNotBefore} from './db';
import type { Env } from './env';
import { SCHEDULED_CAPS } from './scheduled-budget';
import { heldBlockingRole } from './roles';
import {VERIFY_APP_ID, holdsForeverQuarantine338, validForeverInstall} from './forever-discord';
import {
  assertRoutineMembership232, captureRoutineMembershipAudit285, closeRoutineMembership232,
  routineMembership232Facts, routineMembership232Predicate,
} from './routine-membership-authority232';
import {addCounts333,completePass333,completeRange333,deferRange333,freshCounts333,insideRange333,pending333,
  readProgress333,retryCursor333,saveRetryCursor333,expireCursor333,recoveringRetry333,retrySkip333,visitRetryRow333,type CensusProgress333,type CensusReceipt333} from './forever-role-census333';

export const FOREVER_GUILD_ID = '1578862258392408185';
const PRIME_ROLE_ID = '1579487172858486814';
const GUILD_CHAT_ID = '1578862260355596352';
const GUILD_OFFICER_ROLE_ID = '1578862258501460035';
const VERIFY_INSTALL_ROLE_ID = '1580569808502792376';
const PAGE = SCHEDULED_CAPS.foreverAccessPageSize;
const LEASE_SECONDS = 150;
const MAX_READBACK_WAIT_MS = 5_000;
const CURSOR_KEY = 'forever:prime-access:v1';
const VIEW = 1024n, ADMIN = 8n, MANAGE_ROLES = 1n<<28n;
const snowflake = (id: unknown): id is string => typeof id === 'string' && id===id.trim() && /^[1-9][0-9]{0,19}$/.test(id) && BigInt(id) <= 18446744073709551615n;
const bits = (value: unknown): value is string => typeof value === 'string' && /^(0|[1-9][0-9]{0,19})$/.test(value);
const held = (): never => { throw Error('forever_guild_access_held'); };
type Member = {user:{id:string;bot?:boolean};roles:string[];pending?:boolean};
type Role = {id:string;name:string;permissions:string;managed:boolean;position:number;tags?:{bot_id?:string}};
type Overwrite = {id:string;type:number;allow:string;deny:string};
type Venue = {role:string;channel:string;verified:Set<string>;current:()=>boolean};
type RoleAccess = {owner:string; admins:Set<string>; roles:Set<string>};
type ChatAccess = RoleAccess & {entries:Overwrite[]|null};
type Lease = {token:string;until:number;after:string;progress:CensusProgress333};
type Stage = 'configuration'|'lease'|'guild'|'roles'|'prime_role'|'bot_hierarchy'|'bot_quarantine'|'guild_channels'|'private_channel'|
  'channel_overwrites'|'members_page'|'member_page_order'|'candidate_index'|'source_member'|'destination_member'|'membership_proof'|'member_recheck'|'role_write'|'lease_save';
type Diagnostic = {stage:Stage; httpStatus?:number; discordCode?:number};
class CensusHold extends Error {
  constructor(readonly diagnostic:Diagnostic,readonly retryAt?:number) {super('forever_guild_access_held');}
}
const censusError=(stage:Stage,error:unknown)=>error instanceof CensusHold?error:new CensusHold(diagnostic(stage,error),discordRetryDeadline334(error));
function diagnostic(stage:Stage, error?:unknown):Diagnostic {
  if (error instanceof CensusHold) return error.diagnostic;
  const fault:Diagnostic={stage};
  if (error instanceof DiscordError) {
    if (Number.isInteger(error.status) && error.status>=400 && error.status<=599) fault.httpStatus=error.status;
    try {
      const code=JSON.parse(error.body)?.code;
      if ([10003,10004,10007,10011,20001,40001,50001,50013,50035].includes(code)) fault.discordCode=code;
    } catch { /* Discord may supply no JSON error body. */ }
  }
  return fault;
}
async function observe<T>(stage:Stage, request:Promise<T>):Promise<T> {
  try {return await request;} catch (error) {throw censusError(stage,error);}
}
function stop(stage:Stage):never {throw new CensusHold({stage});}
function blocksPage(fault:Diagnostic):boolean {
  return fault.httpStatus===429 || fault.httpStatus===401 ||
    ['guild','roles','prime_role','bot_hierarchy','bot_quarantine','configuration'].includes(fault.stage);
}
type Visibility = {state:'confirmed'|'unknown'|'changed';diagnostic?:Diagnostic};
type Result = {state:'off'|'busy'|'ok'|'held';scanned:number;checksAttempted:number;current:number;granted:number;removed:number;held:number;
  independentAccess:number;officerAccess:number;administratorAccess:number;passComplete:boolean;diagnostic?:Diagnostic;visibility?:Visibility;
  lane:'census'|'retry';pendingRetryRanges:number;retryWaitingFor?:'cursor_key'|'fresh_roster';metadataPrefixReplayed?:number;
  lastCompletedPass?:CensusReceipt333;lastCompletedRetry?:CensusReceipt333;retryAt?:number;uncertainEffect?:true;closedRetryRange?:true;
  readbackRetried?:true;readbackConfirmed?:true;readbackHeld?:true};

function validMember(row: unknown): row is Member {
  if (!row || typeof row !== 'object') return false;
  const m = row as Member;
  return snowflake(m.user?.id) && (m.user.bot === undefined || typeof m.user.bot === 'boolean') &&
    (m.pending === undefined || typeof m.pending === 'boolean') && Array.isArray(m.roles) && m.roles.length <= 250 &&
    m.roles.every(snowflake) && new Set(m.roles).size === m.roles.length;
}

async function member(env: Env, guild: string, id: string,beforeDispatch?:()=>void): Promise<Member|null> {
  const stage=guild===FOREVER_GUILD_ID?'destination_member':'source_member';
  try {
    const row = await rest<unknown>(env,'GET',`/guilds/${guild}/members/${id}`,undefined,1,undefined,undefined,false,beforeDispatch);
    if (!validMember(row) || row.user.id !== id) return stop(stage);
    return row;
  } catch (e) {
    const fault=diagnostic(stage,e);
    if (fault.httpStatus===404 && fault.discordCode===10007) return null;
    throw censusError(stage,e);
  }
}

// A role ID is an operator binding. Check its current Discord definition before
// every write. A reused name or a new privilege on that role must stop grants.
async function validateRole(env: Env, v: Venue): Promise<RoleAccess> {
  const [guild,roles,bot] = await Promise.all([
    observe('guild',rest<{id:string;owner_id:string}>(env,'GET',`/guilds/${FOREVER_GUILD_ID}`,undefined,1)),
    observe('roles',rest<Role[]>(env,'GET',`/guilds/${FOREVER_GUILD_ID}/roles`,undefined,1)),
    observe('bot_hierarchy',rest<Member>(env,'GET',`/guilds/${FOREVER_GUILD_ID}/members/${VERIFY_APP_ID}`,undefined,1)),
  ]);
  if (!guild || guild.id!==FOREVER_GUILD_ID || !snowflake(guild.owner_id)) return stop('guild');
  if (!Array.isArray(roles) || !roles.every(r=>r && snowflake(r.id) && bits(r.permissions)) ||
      new Set(roles.map(r=>r.id)).size !== roles.length) return stop('roles');
  const role = roles.find(r=>r.id === v.role);
  if (!role || role.id !== PRIME_ROLE_ID || role.name !== 'OLYMPUS PRIME Member' || role.managed !== false || role.permissions !== '0') return stop('prime_role');
  const managed=roles.find(r=>r.id===VERIFY_INSTALL_ROLE_ID);
  if(validMember(bot)&&bot.user.id===VERIFY_APP_ID&&bot.user.bot&&holdsForeverQuarantine338(bot.roles))return stop('bot_quarantine');
  if (!validMember(bot) || bot.user.id!==VERIFY_APP_ID || !bot.user.bot || bot.pending || !bot.roles.includes(VERIFY_INSTALL_ROLE_ID) ||
      !managed || managed.managed!==true || managed.tags?.bot_id!==VERIFY_APP_ID || !(BigInt(managed.permissions)&MANAGE_ROLES) ||
      !Number.isSafeInteger(role.position) || role.position<=0 || !Number.isSafeInteger(managed.position) || managed.position<=role.position) return stop('bot_hierarchy');
  return {owner:guild.owner_id,admins:new Set(roles.filter(r=>(BigInt(r.permissions)&ADMIN)!==0n).map(r=>r.id)),
    roles:new Set(roles.map(r=>r.id))};
}

// This observation can qualify a channel access report. It never authorizes
// a role change. Discord omits private channels when this bot lacks View Channel.
async function inspectChat(env:Env,v:Venue,roleAccess:RoleAccess):Promise<{chat:ChatAccess;visibility:Visibility}> {
  type Channel={id:string;guild_id:string;type:number;permission_overwrites:Overwrite[]};
  let channels:Channel[];
  const unavailable=(state:'unknown'|'changed',fault:Diagnostic)=>({chat:{...roleAccess,entries:null},visibility:{state,diagnostic:fault}});
  try {
    channels=await rest<Channel[]>(env,'GET',`/guilds/${FOREVER_GUILD_ID}/channels`,undefined,1);
  } catch(error) {
    const fault=diagnostic('guild_channels',error);
    if (fault.httpStatus===401 || fault.httpStatus===429) throw censusError('guild_channels',error);
    return unavailable('unknown',fault);
  }
  // Get Guild Channels returns metadata visible to this installation. Never request
  // channel messages or use a different identity when the private room is omitted.
  if (!Array.isArray(channels)) return unavailable('unknown',{stage:'guild_channels'});
  const selected=channels.filter(c=>c?.id===v.channel);
  const channel=selected[0];
  if (!selected.length) return unavailable('unknown',{stage:'private_channel'});
  if (selected.length!==1 || !channel || channel.guild_id!==FOREVER_GUILD_ID || channel.type!==0) return unavailable('changed',{stage:'private_channel'});
  const entries = channel.permission_overwrites;
  if (!Array.isArray(entries) || !entries.every(o=>o && snowflake(o.id) && [0,1].includes(o.type) && bits(o.allow) && bits(o.deny)) ||
      new Set(entries.map(o=>o.id)).size !== entries.length) return unavailable('changed',{stage:'channel_overwrites'});
  const everyone = entries.find(o=>o.type === 0 && o.id === FOREVER_GUILD_ID);
  const grant = entries.find(o=>o.type === 0 && o.id === v.role);
  if (!everyone || !(BigInt(everyone.deny)&VIEW) || BigInt(everyone.allow)&VIEW ||
      !grant || !(BigInt(grant.allow)&VIEW) || BigInt(grant.deny)&VIEW) return unavailable('changed',{stage:'channel_overwrites'});
  if (entries.some(o=>o.type===0&&!roleAccess.roles.has(o.id))) return unavailable('changed',{stage:'channel_overwrites'});
  return {chat:{...roleAccess,entries},visibility:{state:'confirmed'}};
}

// Discord applies owner/admin bypass before channel overwrites, combines role
// allows, then applies the member-specific overwrite. Inspect access apart from
// the PRIME role without changing a human's separately assigned officer role.
function otherView(chat:ChatAccess,member:Member,primeRole:string): 'administratorAccess'|'independentAccess'|'officerAccess'|null {
  if (member.user.id===chat.owner || member.roles.some(r=>chat.admins.has(r))) return 'administratorAccess';
  if (!chat.entries) return null;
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

// Eligibility requires a linked "member" GUID. This indexed lookup only
// discovers possible grants. Existing role holders always go through reconcile,
// including holders with no D1 character or with a recorded departure.
async function discoverCandidates(env:Env,page:Member[],role:string):Promise<Set<string>> {
  const ids=page.filter(m=>!m.user.bot&&!m.roles.includes(role)).map(m=>m.user.id);
  if (!ids.length) return new Set();
  const query=env.DB.prepare(`SELECT j.value AS id FROM json_each(?1) j
    WHERE EXISTS (SELECT 1 FROM characters c WHERE c.discord_id=j.value AND c.status='member' AND c.guid IS NOT NULL)`);
  const rows=await observe('candidate_index',query.bind(JSON.stringify(ids)).all<{id:string}>());
  if (!rows.success || !Array.isArray(rows.results)) return stop('candidate_index');
  const requested=new Set(ids), candidates=new Set<string>();
  for (const row of rows.results) {
    if (!row || !requested.has(row.id) || candidates.has(row.id)) return stop('candidate_index');
    candidates.add(row.id);
  }
  return candidates;
}

// The cursor and last aggregate result survive ticks. Every membership
// decision is derived again from Discord and the current native roster.
async function claim(env: Env): Promise<Lease|null> {
  const token = crypto.randomUUID();
  const r = await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    VALUES(?1,json_object('after','0','token',?2,'until',unixepoch()+${LEASE_SECONDS}),unixepoch())
    ON CONFLICT(key) DO UPDATE SET value=json_set(site_settings.value,'$.token',?2,'$.until',unixepoch()+${LEASE_SECONDS}),updated_at=unixepoch()
    WHERE json_extract(site_settings.value,'$.until')<=unixepoch()
    RETURNING json_extract(value,'$.after') AS after,json_extract(value,'$.until') AS until,json_extract(value,'$.progress') AS progress`)
    .bind(CURSOR_KEY,token).first<{after:string;until:number;progress:string|null}>();
  if (!r) return null;
  if (r.after !== '0' && !snowflake(r.after) || !Number.isSafeInteger(r.until)) return held();
  // A preceding build captured no cumulative counts. Start complete coverage
  // at zero rather than calling the remainder of its cursor a full pass.
  const time=Math.floor(Date.now()/1000),progress=readProgress333(r.progress,time);
  expireCursor333(progress,time);
  return {after:r.progress?r.after:'0',until:r.until,token,progress};
}
const LEASE_CURRENT = `EXISTS(SELECT 1 FROM site_settings WHERE key='${CURSOR_KEY}' AND json_extract(value,'$.token')=?1 AND json_extract(value,'$.until')>unixepoch())`;

export type ForeverRoster334=Readonly<{id:number;exported:number}>;
async function reconcile(env: Env, v: Venue, lease: Lease, listed: Member, chat:ChatAccess, out:Result,window?:ForeverRoster334): Promise<'granted'|'removed'|'held'|'current'|'deferred'> {
  const id=listed.user.id;
  const target = await member(env,FOREVER_GUILD_ID,id);
  if (!target || target.user.bot) return 'current';
  const has = target.roles.includes(v.role);
  const firstStanding = sourceEligible(env,v,await member(env,CANONICAL_GUILD233,id));
  const reportOtherView=(current:Member,access:ChatAccess)=>{
    const reason=otherView(access,current,v.role);
    if (reason) out[reason]++;
  };
  if (!firstStanding && !has) {reportOtherView(target,chat);return 'current';}
  const evidence=firstStanding?await captureRoutineMembershipAudit285(env,id):null;
  const native=evidence?.cap??null;
  try {
    // Expired/incomplete exports, an unmatched GUID and a first missing roster
    // observation are all unknown. Only the issuer can confirm a guild departure.
    if (firstStanding && !native) {
      if(evidence?.holdReason==='source_stale'||evidence?.holdReason==='source_missing'||evidence?.holdReason==='source_incomplete')return 'deferred';
      return stop('membership_proof');
    }
    const facts=native?routineMembership232Facts(native):null;
    const cause = facts?.cause;
    if (cause === 'rename_hold') return stop('membership_proof');
    const desired = firstStanding && cause === 'eligible' && !target.pending;
    if (target.pending && firstStanding && cause === 'eligible') return 'held';
    // .422: Wick can strip a member's roles independently of source standing.
    // A destination hold blocks restoration for this pass without authorizing
    // new removals or preventing a separately proven revocation.
    if (desired && (holdsForeverQuarantine338(listed.roles) || holdsForeverQuarantine338(target.roles))) return 'held';
    if (has === desired) {if(!desired) reportOtherView(target,chat);return 'current';}
    const [currentTarget,currentSource] = await Promise.all([member(env,FOREVER_GUILD_ID,id),member(env,CANONICAL_GUILD233,id)]);
    if (!currentTarget || currentTarget.user.bot) return 'current';
    if (sourceEligible(env,v,currentSource) !== firstStanding || currentTarget.pending !== target.pending) return 'held';
    if (desired && holdsForeverQuarantine338(currentTarget.roles)) return 'held';
    // The last Discord read before D1 write admission checks the bot itself.
    // A concurrent Wick quarantine takes precedence over restored permissions.
    const freshRoles=await validateRole(env,v);
    const freshChat={...freshRoles,entries:chat.entries};
    if (currentTarget.roles.includes(v.role) === desired) {if(!desired) reportOtherView(currentTarget,freshChat);return 'current';}
    const current=()=>Date.now()<lease.until*1000&&validForeverInstall(env)&&v.current()&&
      env.FOREVER_PRIME_ROLE_ID===v.role&&env.FOREVER_GUILD_CHAT_ID===v.channel;
    const clockExpired=()=>!!facts&&Math.floor(Date.now()/1000)>=facts.snapshotExportedAt+600;
    const staleBeforeWrite=async()=>{
      if(!clockExpired()||!current()||!await env.DB.prepare('SELECT 1 WHERE '+LEASE_CURRENT).bind(lease.token).first())return false;
      const audit=await captureRoutineMembershipAudit285(env,id);
      if(audit.cap)closeRoutineMembership232(audit.cap);
      return audit.holdReason==='source_stale'&&current();
    };
    let expiredCheck=false,invoked=false,checkingNative=true;
    let admission:D1PreparedStatement;
    const check=()=>{
      if(!current())return held();
      if(clockExpired()||window&&Date.now()>=(window.exported+600)*1000){expiredCheck=true;return held();}
      if(native)try{assertRoutineMembership232(env,native);}catch(error){expiredCheck=clockExpired();throw error;}
    };
    try{
      check();
      const condition=native&&routineMembership232Predicate(env,native,2);
      checkingNative=false;
      // The aggregate scheduler may only spend this accepted export's window.
      // The independent native predicate above still owns every grant.
      const expected=window?' AND EXISTS(SELECT 1 FROM roster_snapshots WHERE id=(SELECT MAX(id) FROM roster_snapshots) AND id=? AND exported_at=? AND complete=1 AND trusted=1 AND exported_at>unixepoch()-600)':'';
      admission=env.DB.prepare('SELECT 1 WHERE '+LEASE_CURRENT+(condition?' AND ('+condition.sql+')':'')+expected)
        .bind(lease.token,...(condition?.values??[]),...(window?[window.id,window.exported]:[]));
      if(!await admission.first())return await staleBeforeWrite()?'deferred':'held';
      check();
      await rest(env,desired?'PUT':'DELETE',`/guilds/${FOREVER_GUILD_ID}/members/${id}/roles/${v.role}`,undefined,1,
        desired?'Verified OLYMPUS PRIME guild membership':'OLYMPUS PRIME membership or verified Discord standing ended',undefined,false,()=>{check();invoked=true;});
    }catch(error){
      if((expiredCheck||checkingNative)&&!invoked&&await staleBeforeWrite())return 'deferred';
      if(invoked&&(!(error instanceof DiscordError)||error.status>=500))out.uncertainEffect=true;
      throw censusError('role_write',error);
    }
    let observed:Member|null, retried=false;
    try {
      try { observed=await member(env,FOREVER_GUILD_ID,id,check); }
      catch (error) {
        if (!(error instanceof CensusHold) || error.diagnostic.httpStatus!==429 || !error.retryAt || out.readbackRetried) throw error;
        const waitMs=Math.max(0,error.retryAt*1000-Date.now());
        const cutoff=Math.min(lease.until,facts?.deadline??Infinity,window?window.exported+600:Infinity);
        if(waitMs>MAX_READBACK_WAIT_MS || error.retryAt>=cutoff)throw error;
        // Only one throttled post-write GET may be retried per census page.
        // A lost mutation response never reaches this path.
        out.readbackRetried=true;retried=true;
        await new Promise(resolve=>setTimeout(resolve,waitMs));
        if(Date.now()<error.retryAt*1000 || !await admission.first())throw error;
        observed=await member(env,FOREVER_GUILD_ID,id,check);
        if(!await admission.first())throw error;
      }
      check();
    } catch (error) {
      out.readbackHeld=true;out.uncertainEffect=true;
      throw censusError('destination_member',error);
    }
    // Discord's PUT is not conditional. A hold first seen on readback must not
    // produce a grant receipt or any compensating write.
    if ((!observed && desired) || (observed && (observed.roles.includes(v.role) !== desired ||
        (desired && holdsForeverQuarantine338(observed.roles))))){
      out.readbackHeld=true;out.uncertainEffect=true;return 'held';
    }
    if(retried)out.readbackConfirmed=true;
    if (observed && !desired) reportOtherView(observed,freshChat);
    return desired?'granted':'removed';
  } finally {
    if (native) closeRoutineMembership232(native);
  }
}

export async function syncForeverGuildAccess(env: Env,window?:ForeverRoster334): Promise<Result> {
  const out: Result = {state:'off',scanned:0,checksAttempted:0,current:0,granted:0,removed:0,held:0,independentAccess:0,officerAccess:0,administratorAccess:0,passComplete:false,
    lane:'census',pendingRetryRanges:0};
  const role=env.FOREVER_PRIME_ROLE_ID, channel=env.FOREVER_GUILD_CHAT_ID;
  if (!role && !channel) return out;
  out.state='held';
  const canonical=captureCanonicalRankConfig233(env);
  if (!validForeverInstall(env) || canonical.mode!=='enabled' || !canonical.policy || !canonical.current() ||
      role!==PRIME_ROLE_ID || channel!==GUILD_CHAT_ID) {out.diagnostic={stage:'configuration'};return out;}
  const venue = {role,channel,verified:new Set(canonical.policy.ranks.map(r=>r.roleId)),current:canonical.current};
  let lease:Lease|null=null;
  const counts=freshCounts333();
  const time=()=>Math.floor(Date.now()/1000);
  let retryAfter:string|null=null,retryComplete=false,retrySkipped=0,warmRetry=false;
  try {
    lease=await observe('lease',claim(env));
    if (!lease) {out.state='busy';return out;}
    const roleAccess=await validateRole(env,venue);
    const {chat,visibility}=await inspectChat(env,venue,roleAccess);
    out.visibility=visibility;
    const progress=lease.progress;
    if(pending333(progress)&&!env.COOKIE_SECRET)out.retryWaitingFor='cursor_key';
    if(progress.retryTurn&&pending333(progress)&&env.COOKIE_SECRET){
      // Only a scheduling hint; every candidate still needs the original native
      // and Discord admission immediately before any effect.
      const fresh=await observe('membership_proof',env.DB.prepare('SELECT 1 AS available FROM roster_snapshots WHERE id=(SELECT MAX(id) FROM roster_snapshots) AND complete=1 AND trusted=1 AND exported_at>unixepoch()-600 AND exported_at>=?1 AND exported_at<=unixepoch()').bind(linksNotBefore(env)).first());
      if(fresh)retryAfter=await retryCursor333(progress,env.COOKIE_SECRET,time());
      else{
        out.retryWaitingFor='fresh_roster';
        if(recoveringRetry333(progress)){
          retryAfter=await retryCursor333(progress,env.COOKIE_SECRET,time(),true);
          warmRetry=retryAfter!==null;
        }
      }
    }
    out.lane=retryAfter===null?'census':'retry';
    progress.retryTurn=out.lane==='census';
    const start=retryAfter??lease.after;
    const page=await observe('members_page',rest<unknown>(env,'GET',`/guilds/${FOREVER_GUILD_ID}/members?limit=${PAGE}&after=${start}`,undefined,1));
    if (!Array.isArray(page) || page.length>PAGE) return stop('members_page');
    let last=BigInt(start);
    for (const m of page) {
      if (!validMember(m) || BigInt(m.user.id)<=last) return stop('member_page_order');
      last=BigInt(m.user.id);
    }
    const inRange=out.lane==='retry'?page.filter(m=>insideRange333(progress,m.user.id)):page;
    retrySkipped=out.lane==='retry'?retrySkip333(progress,inRange.map(m=>m.user.id),inRange.length<page.length||page.length===0):0;
    // Before there is fresh proof, re-locate only the anonymous covered
    // prefix. No individual member check or role operation runs on this lane.
    if(warmRetry)out.metadataPrefixReplayed=retrySkipped;
    const slice=warmRetry?[]:inRange.slice(retrySkipped);
    if(retrySkipped)retryAfter=inRange[retrySkipped-1]!.user.id;
    const candidates=await discoverCandidates(env,slice,role);
    let consumed=0;
    for (const m of slice) {
      if (!canonical.current()) return stop('configuration');
      if (!m.user.bot && (m.roles.includes(role) || candidates.has(m.user.id))) {
        // Stop on this candidate, even halfway through a Discord page. Only
        // fully consumed IDs are checkpointed. Remaining rows will be listed again.
        if (out.checksAttempted>=SCHEDULED_CAPS.foreverAccessMemberChecks) break;
        out.checksAttempted++;
        // Unconfirmed effects are observed on the next pass. Never infer an ACK
        // from a timeout or resend the write within this pass.
        try {
          const result=await reconcile(env,venue,lease,m,chat,out,window);
          if(result==='deferred'){
            out.held++;out.diagnostic??={stage:'membership_proof'};
            // The retry resumes immediately before the first unfinished account
            // when an otherwise fresh snapshot expires in this request.
            if(out.lane==='retry')break;
            deferRange333(progress,m.user.id,time());counts.deferred++;counts.held++;
          }else{
            out[result]++;counts[result]++;
            if(result==='held')out.diagnostic??={stage:'member_recheck'};
          }
        } catch (error) {
          // Global venue drift, throttling and revoked credentials stop before
          // this account. An individual proof hold can resume on a later pass.
          const fault=diagnostic('membership_proof',error);
          if (blocksPage(fault)||window&&fault.httpStatus===403) throw censusError('membership_proof',error);
          out.diagnostic??=fault;
          out.held++;counts.held++;
        }
      } else if (!m.user.bot) {
        const reason=otherView(chat,m,role);
        if (reason) out[reason]++;
      }
      counts.metadata++;consumed++;out.scanned++;
      if(m.user.bot)counts.bots++;
      else if(m.roles.includes(role)||candidates.has(m.user.id))counts.candidates++;
      else counts.otherMembers++;
      if(out.lane==='census')lease.after=m.user.id;
      else{visitRetryRow333(progress,m.user.id);retryAfter=m.user.id;}
    }
    retryComplete=out.lane==='retry'&&!warmRetry&&consumed===slice.length&&(page.length===0||inRange.length<page.length);
    out.passComplete=out.lane==='census'&&page.length===0;
    if(out.passComplete) lease.after='0';
    out.state='ok';
  } catch (error) {
    out.state='held';
    out.diagnostic=diagnostic('member_recheck',error);
    if(error instanceof CensusHold&&error.retryAt)out.retryAt=error.retryAt;
  } finally {
    if (lease) {
      const progress=lease.progress;
      addCounts333(out.lane==='retry'?progress.retried:progress.pass,counts);
      let ready=true;
      if(out.lane==='retry'){
        if(retryComplete){completeRange333(progress,time());out.closedRetryRange=true;}
        else if((counts.metadata>0||retrySkipped>0)&&retryAfter!==null){
          try{await saveRetryCursor333(progress,env.COOKIE_SECRET!,retryAfter,time());}
          catch{out.state='held';out.diagnostic={stage:'lease_save'};ready=false;}
        }
      }
      if(out.passComplete)completePass333(progress,time());
      out.pendingRetryRanges=pending333(progress);
      if(progress.completed)out.lastCompletedPass=progress.completed;
      if(progress.retryReceipt)out.lastCompletedRetry=progress.retryReceipt;
      const saved=ready&&await env.DB.prepare(`UPDATE site_settings SET value=json_object('after',?2,'until',0,'last',json(?4),'progress',json(?5)),updated_at=unixepoch()
        WHERE key=?3 AND json_extract(value,'$.token')=?1 AND json_extract(value,'$.until')>unixepoch() RETURNING key`)
        .bind(lease.token,lease.after,CURSOR_KEY,JSON.stringify(out),JSON.stringify(progress)).first().catch(()=>null);
      if (!saved) {out.state='held';out.passComplete=false;out.diagnostic={stage:'lease_save'};delete out.lastCompletedPass;delete out.lastCompletedRetry;}
    }
  }
  return out;
}
