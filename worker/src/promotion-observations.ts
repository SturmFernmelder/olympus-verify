/** Background checks describe the last received roster and current account standing.
 * This route has no issuer for promotion intents and never performs a guild action. */
import type { Env } from './env';
import { apiJson } from './site-core';
import { now, linksNotBefore } from './db';
import { sha256 } from './account-generation-contracts';
import { API, credentialFetch } from './discord';
import { LaunchRolePacer271, memberLookupFailure } from './launch-discord-reads271';
import { classifyKnightRoles229 } from './launch-operations229';
import { captureLaunchVerification } from './launch-verification227';
import { captureRosterLineage275 } from './roster-verification275';
import { captureCanonicalRankConfig233, currentDirectiveCanonicalPolicy233, currentOriginalCanonicalPolicy233 } from './canonical-ranks233';
import { nativeRankSchemeFromSource, nativeRankSchemeForCanonical, qualifiedNativeSnapshotSource } from './native-rank-schemes';
import { enrolledPrimeMaster } from './prime-realm-binding';
import { roleConfiguration229, roleIdentity272, sourceRows229 } from './site-launch229';
import { captureStandingBindings } from './standing-binding';

const GUID = /^Player-\d{1,6}-[0-9a-fA-F]{4,16}$/;
const DAY = 86400;
type Kind = 'initiates' | 'members';
type Status = 'knight' | 'non-knight' | 'unverified' | 'pending-verification' | 'unavailable' | 'not-in-discord-server' | 'retry';
type NativeRow = Awaited<ReturnType<typeof sourceRows229>>[number];
type Control = {version: number; action: string; id: string; observedAt: number; scopeHash: string; guid: string; targetGuids: string[]; confirmations:'[]'; mac:string};
type SweepProof = {id:string; mac:string; pageMacs:string[]};
type Job = {kind:Kind; snapshotId:number; snapshotAt:number; control:Control; guids:string[]; sweep?:SweepProof};

const object = (value:unknown):value is Record<string,unknown> => !!value && typeof value==='object' && !Array.isArray(value);
const positive = (v:unknown):v is number => typeof v==='number' && Number.isSafeInteger(v) && v>0;
function targets(value:unknown, max:number):value is string[] {
  return Array.isArray(value) && value.length>0 && value.length<=max && value.every((g,i)=>
    typeof g==='string' && GUID.test(g) && (i===0 || value[i-1]<g));
}
function parseJob(input:unknown, at:number):Job|null {
  if (!object(input) ||
      (input.kind!=='initiates' && input.kind!=='members') || !positive(input.snapshotId) ||
      !positive(input.snapshotAt) || input.snapshotAt>at || at-input.snapshotAt>=DAY || !targets(input.guids,10)) return null;
  const c=input.control;
  if (!object(c) || Object.keys(c).sort().join(',')!=='action,confirmations,guid,id,mac,observedAt,scopeHash,targetGuids,version' ||
      !positive(c.observedAt) || c.observedAt>at || at-c.observedAt>=DAY || Math.abs(c.observedAt-input.snapshotAt)>=600 ||
      typeof c.id!=='string' || !/^\d{1,12}:[1-9]\d{0,8}$/.test(c.id) || c.id.split(':')[0]!==String(c.observedAt) ||
      typeof c.guid!=='string' || !GUID.test(c.guid) || typeof c.scopeHash!=='string' || !/^[0-9a-f]{16}$/.test(c.scopeHash) ||
      typeof c.mac!=='string' || !/^[0-9a-f]{32}$/.test(c.mac) || c.confirmations!=='[]' || !targets(c.targetGuids,20)) return null;
  const signedTargets=c.targetGuids;
  if (signedTargets.includes(c.guid) || !input.guids.every(g=>signedTargets.includes(g))) return null;
  if (!(c.version===4 && c.action==='select-directive' ||
      input.kind==='initiates' && c.version===5 && c.action==='select-prime-initiates' ||
      input.kind==='members' && c.version===7 && c.action==='select-prime-members')) return null;
  const named=c.version===4, fields='control,guids,kind,snapshotAt,snapshotId';
  if (Object.keys(input).sort().join(',')!==(named ? fields+',sweep' : fields)) return null;
  const job:Job={kind:input.kind,snapshotId:input.snapshotId,snapshotAt:input.snapshotAt,control:c as Control,guids:input.guids};
  if (named) {
    const s=input.sweep;
    if (!object(s) || Object.keys(s).sort().join(',')!=='id,mac,pageMacs' || typeof s.id!=='string' ||
        !/^\d{1,12}:[1-9]\d{0,8}$/.test(s.id) || s.id.split(':')[0]!==String(c.observedAt) ||
        typeof s.mac!=='string' || !/^[0-9a-f]{32}$/.test(s.mac) || !Array.isArray(s.pageMacs) ||
        !s.pageMacs.length || s.pageMacs.length>(input.kind==='members'?1000:50) ||
        !s.pageMacs.every(m=>typeof m==='string' && /^[0-9a-f]{32}$/.test(m)) ||
        new Set(s.pageMacs).size!==s.pageMacs.length || !s.pageMacs.includes(c.mac)) return null;
    job.sweep={id:s.id,mac:s.mac,pageMacs:s.pageMacs};
  }
  return job;
}

async function authentic(job:Job, secret:string) {
  const {control,sweep,kind}=job;
  const enc=new TextEncoder();
  const message=['launch-selected-read',control.version,control.action,control.id,control.observedAt,control.scopeHash,
    control.guid,control.targetGuids.join(','),control.confirmations].join('|');
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const matches=async (text:string, mac:string)=>{
    const digest=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(text)));
    let diff=0;
    for(let i=0;i<16;i++) diff|=digest[i]! ^ parseInt(mac.slice(2*i,2*i+2),16);
    return diff===0;
  };
  if (!await matches(message,control.mac)) return false;
  return !sweep || matches([kind==='members'?'member-promotion-checks':'prime-initiate-sweep',1,
    sweep.id,sweep.pageMacs.join(',')].join('|'),sweep.mac);
}

async function originalTargets(env:Env,job:Job,originalSource:string,slot:number,rank:string) {
  const {snapshotId,snapshotAt,guids,control}=job;
  // An identical re-export may advance exported_at on the same immutable roster contents.
  const original=await env.DB.prepare(`SELECT rm.guid,rm.rank_index AS slot,rm.rank FROM roster_snapshots s JOIN roster_members rm ON rm.snapshot_id=s.id
    WHERE s.id=?1 AND s.source=?2 AND s.complete=1 AND s.trusted=1 AND s.exported_at>=?3 AND s.first_received_at<=?3+600
      AND (?5=1 OR s.exported_at=?3)
      AND s.member_count=(SELECT count(*) FROM roster_members WHERE snapshot_id=s.id)
      AND ?5=EXISTS(SELECT 1 FROM audit a WHERE a.actor='watcher' AND a.action='roster.prime_realm_binding'
        AND a.subject=CAST(s.id AS TEXT) AND a.ts BETWEEN ?3 AND ?3+600 AND json_valid(a.details)
        AND json_extract(a.details,'$.version')=1 AND json_extract(a.details,'$.kind')='prime-guild-master'
        AND json_extract(a.details,'$.nativeRealm')='' AND json_extract(a.details,'$.exportedAt')=?3)
      AND (rm.rank_index=0 OR rm.rank='Guild Master' OR rm.guid IN (SELECT value FROM json_each(?4)))`)
    .bind(snapshotId,originalSource,snapshotAt,JSON.stringify([...guids,control.guid]),control.version===4?0:1)
    .all<{guid:string;slot:number;rank:string}>();
  const masters=original.results.filter(r=>r.slot===0 || r.rank==='Guild Master');
  if (!original.success || masters.length!==1 || masters[0]!.guid!==control.guid || masters[0]!.slot!==0 || masters[0]!.rank!=='Guild Master' ||
      original.results.filter(r=>r.guid===control.guid).length!==1) return null;
  return new Set(guids.filter(guid=>{
    const same=original.results.filter(row=>row.guid===guid);
    return same.length===1 && same[0]!.slot===slot && same[0]!.rank===rank;
  }));
}

// The Veteran lane is observation-only. It must never become a signed selection kind.
type DisplayRequest = {kind:Kind|'veterans';actorGuid:string;snapshotAt:number;witnesses:Map<string,string>};

export function desktopStanding(env:Env,input:unknown):Promise<Response> | Response {
  const invalid=()=>apiJson({error:'invalid_observation_request'},400);
  if (!object(input)) return invalid();
  const explicit=Object.hasOwn(input,'kind');
  const kind=explicit ? input.kind : 'members';
  if ((kind!=='members' && kind!=='initiates' && kind!=='veterans') ||
      Object.keys(input).sort().join(',')!==(explicit ? 'actorGuid,kind,snapshotAt,targets' : 'actorGuid,snapshotAt,targets') ||
      !positive(input.snapshotAt) || typeof input.actorGuid!=='string' || !GUID.test(input.actorGuid) ||
      !Array.isArray(input.targets) || !input.targets.length || input.targets.length>5) return invalid();
  const witnesses=new Map<string,string>();
  let previous='';
  for(const target of input.targets){
    if(!object(target) || Object.keys(target).sort().join(',')!=='bindingWitness,guid' ||
       typeof target.guid!=='string' || !GUID.test(target.guid) || target.guid===input.actorGuid || target.guid<=previous ||
       typeof target.bindingWitness!=='string' || !/^[0-9a-f]{64}$/.test(target.bindingWitness)) return invalid();
    witnesses.set(target.guid,target.bindingWitness);
    previous=target.guid;
  }
  return readStanding(env,{kind,actorGuid:input.actorGuid,snapshotAt:input.snapshotAt,witnesses},true,true);
}

export async function promotionObservations(env:Env,input:unknown,detailed=false,standingBindings=false):Promise<Response> {
  const job=parseJob(input,now());
  if (!job || standingBindings && (!detailed || job.kind!=='members')) return apiJson({error:'invalid_observation_request'},400);
  return readStanding(env,job,detailed,standingBindings);
}

async function readStanding(env:Env,source:Job|DisplayRequest,detailed:boolean,standingBindings:boolean):Promise<Response> {
  const {kind,snapshotAt}=source;
  const signedSelection='control' in source;
  const actor=signedSelection ? source.control.guid : source.actorGuid;
  const guids=signedSelection ? source.guids : [...source.witnesses.keys()];
  const issued=signedSelection ? source.control.observedAt : snapshotAt;
  const launch=captureLaunchVerification(env),policy=captureCanonicalRankConfig233(env),provider=roleConfiguration229(env);
  const profile=policy.policy?.profile;
  const sourceScheme=currentOriginalCanonicalPolicy233(policy.policy) ? 'selected-v1'
    : currentDirectiveCanonicalPolicy233(policy.policy) ? nativeRankSchemeForCanonical(profile) : null;
  const secret=env.VERIFY_SECRET;
  const denied=()=>apiJson({error:'observation_source_unavailable'},409);
  if (!secret || !sourceScheme || !policy.policy || !provider || provider.guild!==policy.policy.guildId ||
      launch.mode!=='members-only' || !launch.scope || !await enrolledPrimeMaster(env,launch.scope,actor)) return denied();
  if (signedSelection && (source.control.scopeHash!==(await sha256('native-scope|1|'+launch.scope.guild+'|'+launch.scope.realm)).slice(0,16) ||
      !await authentic(source,secret))) return denied();
  const cutoff=linksNotBefore(env),lineage=captureRosterLineage275(env,launch);
  const bindings=standingBindings ? captureStandingBindings(env,launch.scope.guild,launch.scope.realm) : null;
  if (standingBindings && !bindings || Math.min(snapshotAt,issued)<cutoff) return denied();
  const current=()=>launch.current() && policy.current() && provider.current() && lineage.current() && env.VERIFY_SECRET===secret &&
    linksNotBefore(env)===cutoff && now()>=snapshotAt && now()<Math.min(snapshotAt,issued)+DAY;
  if (!current()) return denied();
  const rows=await sourceRows229(env,launch,now(),cutoff,lineage,sourceScheme,false,false,[...guids,actor]);
  const scheme=nativeRankSchemeFromSource(rows[0]?.nativeSource);
  if (!scheme || !current()) return denied();
  const [slot,rank]=kind==='initiates' ? [scheme.initiate,'Initiate'] as const
    : kind==='veterans' ? [scheme.veteran,'Veteran'] as const : [scheme.member,'Member'] as const;
  const originalGuids=signedSelection ? await originalTargets(env,source,qualifiedNativeSnapshotSource(launch.scope.guild,launch.scope.realm,scheme),slot,rank) : null;
  if (signedSelection && !originalGuids || !current()) return denied();
  // The later trusted snapshot may have reported the real realm after the original blank-realm ACK, or vice versa.
  const read=(ids:readonly string[]=guids)=>sourceRows229(env,launch,now(),cutoff,lineage,scheme,false,false,[...ids,actor]);
  const hasMaster=(list:NativeRow[])=>{
    const masters=list.filter(r=>r.currentSlot===0 || r.rank==='Guild Master');
    return masters.length===1 && masters[0]!.guid===actor && masters[0]!.rank==='Guild Master' && masters[0]!.currentSlot===0 &&
      list.filter(row=>row.guid===actor).length===1;
  };
  if (!hasMaster(rows) || !current() || rows[0]!.snapshotAt<snapshotAt || !signedSelection && rows[0]!.snapshotAt!==snapshotAt) return denied();
  const pacer=new LaunchRolePacer271(await sha256('launch-role-scope|271|'+provider.guild+'|'+provider.token));
  const deadline=Date.now()/1000+8;
  const rosterObservedAt=rows[0]!.snapshotAt;
  let retryAfterSeconds=0, providerAccessUnavailable=false;
  const results:{guid:string;status:Status;bindingWitness?:string}[]=[];
  const selectedRow=(list:NativeRow[],guid:string)=>{const selected=list.filter(r=>r.guid===guid);return selected.length===1?selected[0]:undefined;};
  for (const guid of guids) {
    const row=selectedRow(rows,guid);
    let status:Status='unavailable';
    if (row && row.currentSlot===slot && row.rank===rank &&
        (signedSelection ? originalGuids!.has(guid) : row.verification==='verified' && await bindings!.matches(row,source.witnesses.get(guid)!))) {
      const linkedAt=row.boundAt ?? row.verifiedAt;
      if(row.verification==='unverified') status='unverified';
      else if(row.verification==='pending') status='pending-verification';
      else if(row.verification==='verified' && row.discordId && /^\d{17,20}$/.test(row.discordId) &&
          positive(linkedAt) && linkedAt<=(signedSelection ? issued : now())) {
        status='retry';
        if(providerAccessUnavailable) {results.push({guid,status});continue;}
        const guard=()=>{if(!current())throw Error('observation_source_changed');};
        try {
          if(await pacer.wait(deadline,guard)) {
            const currentRows=await read([guid]),live=selectedRow(currentRows,guid);
            if(!hasMaster(currentRows) || !live || live.snapshotId!==row.snapshotId || live.snapshotAt!==row.snapshotAt ||
                live.currentSlot!==slot || live.rank!==rank || live.nativeNameKey!==row.nativeNameKey ||
                await roleIdentity272(live)!==await roleIdentity272(row)){
              results.push({guid,status:'unavailable'});
              continue;
            }
            if(Date.now()/1000>=deadline) {results.push({guid,status:'retry'});continue;}
            const response=await credentialFetch(API+'/guilds/'+provider.guild+'/members/'+row.discordId,
              {method:'GET',headers:{Authorization:'Bot '+provider.token}},guard);
            if(response.status===429) retryAfterSeconds=Math.max(retryAfterSeconds,await pacer.limited(response));
            else if(response.ok) {
              pacer.success(response);
              const member=await response.json() as {user?:{id?:unknown};roles?:unknown};
              const standing=member?.user?.id===row.discordId ? classifyKnightRoles229(member.roles) : 'unknown';
              if(standing!=='unknown') status=standing;
            } else if(detailed) {
              const failure=await memberLookupFailure(response);
              if(failure==='not-in-discord-server') status=failure;
              if(failure==='access-unavailable') {
                providerAccessUnavailable=true;
                retryAfterSeconds=Math.max(retryAfterSeconds,900);
              }
            } else {
              await response.body?.cancel();
              if(response.status===404) status='unavailable';
            }
          } else if(pacer.cooling()) retryAfterSeconds=Math.max(retryAfterSeconds,pacer.delay());
        } catch { status='retry'; }
      }
    }
    results.push({guid,status});
  }
  // No account ID, eligibility, intent, cursor or member name leaves this reader.
  // Discard observations if a link, privacy state, native source, or officer changed during Discord I/O.
  const after=await read();
  if(!current() || !hasMaster(after) || after[0]!.snapshotId!==rows[0]!.snapshotId || after[0]!.snapshotAt!==rosterObservedAt) return denied();
  for(const result of results) {
    const before=selectedRow(rows,result.guid),later=selectedRow(after,result.guid);
    if(!before || !later || before.currentSlot!==later.currentSlot || before.rank!==later.rank || before.nativeNameKey!==later.nativeNameKey ||
       await roleIdentity272(before)!==await roleIdentity272(later)) result.status='unavailable';
    else if(signedSelection && bindings && (result.status==='knight'||result.status==='non-knight'||result.status==='not-in-discord-server')) {
      result.bindingWitness=await bindings.witness(later);
    }
  }
  if(detailed && (!current() || bindings && !bindings.current()))return denied();
  if (!signedSelection) return apiJson({snapshotAt,observedAt:now(),results:results.map(r=>r.status),
    ...(retryAfterSeconds ? {retryAfterSeconds} : {})},200,{'Cache-Control':'private, no-store, no-transform'});
  return apiJson({scopeHash:source.control.scopeHash,kind,snapshotId:source.snapshotId,snapshotAt,rosterObservedAt,observedAt:now(),results,
    ...(retryAfterSeconds ? {retryAfterSeconds} : {})});
}
