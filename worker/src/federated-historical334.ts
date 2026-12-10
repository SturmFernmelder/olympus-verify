import {DiscordError,discordRetryDeadline334,reply} from './discord';
import type {Env} from './env';
import {now} from './db';
import {ASMONGOLD_ID,quarantineMessage338,validForeverInstall} from './forever-discord';
import {discordCommandOwner225,DISCORD_BOT_OWNER_225} from './discord-command-owner225';
import {copyHistoricalCase334,ensureHistoricalUnbanCursor336,hasFederatedBanAccess,HistoricalAuthority334,probeHistoricalCase337,requireUnrestrictedForever338,retryDelay334,type HistoricalOutcome334} from './federated-bans';
import {readMatched334,captureNext334,readSnapshotRow334,verifyFinal334,resetFinal334,purgeSnapshot334,type Snapshot334} from './federated-ban-snapshot334';
import {clearRetainedAppeals334,retainedAppealsPage334,validAppealPage334,type AppealPage334} from './federated-ban-appeals334';
import {describeAuthority337,HistoricalReads336,HistoricalWait336,validAuthority337,validPacing336,type HistoricalAuthority337,type HistoricalGet336,type HistoricalPacing336} from './federated-ban-reads336';

const slot='federation334:historical-job',limit=2,leaseSeconds=120;
const idleRetention335=7*86400;
const receiptPattern=/^[A-Za-z0-9_-]{16}$/;
type Phase='capturing'|'ready'|'running'|'paused'|'changed'|'verifying'|'review'|'complete'|'held'|'cancelled';
type Reason='owner'|'authority'|'capture'|'lease'|'provider'|'final_drift'|'exceptions'|'idle_expired';
const freshCounts=()=>({confirmed:0,already:0,sourceChanged:0,protected:0,appeal:0,uncertain:0,refused:0});
type Counts=ReturnType<typeof freshCounts>;
type Job={v:1;phase:Phase;snapshot:Snapshot334;receipt:string;next:number;counts:Counts;waitUntil:number;
  appeals:AppealPage334;cleanupPending:boolean;resetFinal?:boolean;disabledSince?:number;pacing?:HistoricalPacing336;authority?:HistoricalAuthority337;
  lease:string|null;until:number;reason?:Reason;resume?:'capturing'|'running'|'verifying';completed?:number;final?:{a:number;f:number;both:number;finished:number;digest:string}};
export type HistoricalStatus334={phase:Phase|'absent';receipt?:string;next:number;total:number;counts:Counts;waitUntil:number;reason?:Reason;cleanupPending?:boolean;
  directions?:{a:number;f:number;both:number};final?:Job['final'];pacing?:HistoricalPacing336;authority?:HistoricalAuthority337;probeAvailable?:true;continue:boolean};
const initial=():HistoricalStatus334=>({phase:'absent',next:0,total:0,counts:freshCounts(),waitUntil:0,continue:false});
const snapshotOK=(s:Snapshot334)=>s&&/^[a-f0-9]{32}$/.test(s.job)&&/^[A-Za-z0-9_-]{43}$/.test(s.digest)&&Number.isSafeInteger(s.finished)&&
  s.counts&&[s.counts.a,s.counts.f,s.counts.both].every(v=>Number.isSafeInteger(v)&&v>=0);
const enabled=(env:Env)=>validForeverInstall(env)&&env.FEDERATED_BANS_ENABLED==='true';
async function allowed(env:Env,actor:string,read?:HistoricalGet336){
  return enabled(env)&&discordCommandOwner225(env,actor,ASMONGOLD_ID)&&await hasFederatedBanAccess(env,actor,read);
}
async function load(env:Env):Promise<{raw:string;j:Job;updated:number}|null>{
  const r=await env.DB.prepare('SELECT value,updated_at FROM site_settings WHERE key=?1').bind(slot).first<{value:string;updated_at:number}>();
  if(!r)return null;
  const j=JSON.parse(r.value) as Job;
  if(j.v!==1||!snapshotOK(j.snapshot)||!receiptPattern.test(j.receipt)||j.receipt!==j.snapshot.digest.slice(0,16)||
    !['capturing','ready','running','paused','changed','verifying','review','complete','held','cancelled'].includes(j.phase)||
    !validAppealPage334(j.appeals)||typeof j.cleanupPending!=='boolean'||
    j.cleanupPending&&!['changed','review','complete','cancelled'].includes(j.phase)||
    j.resetFinal!==undefined&&(j.resetFinal!==true||j.phase!=='verifying'&&j.phase!=='paused')||
    !Number.isSafeInteger(j.next)||j.next<0||j.next>j.snapshot.counts.a+j.snapshot.counts.f||
    !Number.isSafeInteger(j.waitUntil)||!Number.isSafeInteger(j.until)||
    !(j.lease===null||typeof j.lease==='string'&&/^[a-f0-9-]{36}$/.test(j.lease))||
    !j.counts||Object.keys(j.counts).length!==Object.keys(freshCounts()).length||
    !Object.keys(freshCounts()).every(k=>Number.isSafeInteger(j.counts[k as HistoricalOutcome334])&&j.counts[k as HistoricalOutcome334]>=0)||
    Object.values(j.counts).reduce((a,b)=>a+b,0)!==j.next||
    !Number.isSafeInteger(r.updated_at)||r.updated_at<=0||
    j.disabledSince!==undefined&&(!Number.isSafeInteger(j.disabledSince)||j.disabledSince<=0)||
    j.pacing!==undefined&&!validPacing336(j.pacing)||
    j.authority!==undefined&&!validAuthority337(j.authority)||
    j.reason!==undefined&&!['owner','authority','capture','lease','provider','final_drift','exceptions','idle_expired'].includes(j.reason))throw Error('historical_state_held');
  return {raw:r.value,j,updated:r.updated_at};
}
async function store(env:Env,raw:string|null,j:Job):Promise<string|null>{
  const value=JSON.stringify(j),s=raw===null?env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())').bind(slot,value):
    env.DB.prepare('UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value=?3').bind(slot,value,raw);
  return (await s.run()).meta.changes===1?value:null;
}
function view(j?:Job):HistoricalStatus334{
  if(!j)return initial();
  return {phase:j.phase,receipt:j.receipt,next:j.next,total:j.snapshot.counts.a+j.snapshot.counts.f,counts:{...j.counts},waitUntil:j.waitUntil,
    ...(j.reason?{reason:j.reason}:{}),directions:{...j.snapshot.counts},...(j.final?{final:{...j.final}}:{}),...(j.pacing?{pacing:{...j.pacing}}:{}),
    ...(j.authority?{authority:{...j.authority}}:{}),...(j.phase==='paused'&&j.resume==='running'&&j.next<j.snapshot.counts.a+j.snapshot.counts.f?{probeAvailable:true}:{}),
    cleanupPending:j.cleanupPending,continue:(j.cleanupPending||['capturing','running','verifying'].includes(j.phase))&&j.waitUntil<=now()&&(!j.lease||j.until<=now())};
}
async function latest(env:Env){return view((await load(env))?.j);}
type Loaded335=NonNullable<Awaited<ReturnType<typeof load>>>;
const idleExpired335=(s:Loaded335)=>['ready','paused'].includes(s.j.phase)&&s.updated+idleRetention335<=now()&&(!s.j.lease||s.j.until<=now());
async function expire335(env:Env,s:Loaded335){
  const j=s.j;
  j.phase='cancelled';j.reason='idle_expired';j.completed=now();j.cleanupPending=true;
  j.lease=null;j.until=0;j.waitUntil=0;delete j.resume;delete j.resetFinal;
  delete j.disabledSince;return store(env,s.raw,j);
}
/** D1 housekeeping only. Runs independently of the cross-ban switch and
 * provider availability. Idle time starts when a job enters ready/paused;
 * opening its status does not extend it. Per-account appeal holds survive. */
export async function expireAbandonedHistorical335(env:Env):Promise<void>{
  if(!validForeverInstall(env))return;
  const enabledNow=enabled(env);
  const due=await env.DB.prepare(`SELECT 1 FROM site_settings WHERE key=?1 AND
    ((updated_at<=unixepoch()-?2 AND json_extract(value,'$.phase') IN ('ready','paused')) OR
     (json_extract(value,'$.cleanupPending')=1 AND json_extract(value,'$.waitUntil')<=unixepoch()) OR
     (json_extract(value,'$.phase') IN ('capturing','running','verifying') AND
        ((?3=0 AND (json_type(value,'$.disabledSince') IS NULL OR json_extract(value,'$.disabledSince')<=unixepoch()-?2)) OR
         (?3=1 AND json_type(value,'$.disabledSince')='integer'))))`)
    .bind(slot,idleRetention335,enabledNow?1:0).first();
  if(!due)return;
  const s=await load(env);if(!s)return;
  let raw=s.raw;
  const active=['capturing','running','verifying'].includes(s.j.phase);
  if(active&&s.j.lease&&s.j.until>now())return;
  if(active&&enabledNow&&s.j.disabledSince){
    delete s.j.disabledSince;await store(env,raw,s.j);return;
  }
  if(active&&!enabledNow&&!s.j.disabledSince){
    // Give a pre-upgrade or rate-limited active job a full disabled grace
    // period. The clock starts at observation, never its old progress time.
    s.j.disabledSince=now();await store(env,raw,s.j);return;
  }
  const disabledExpired=active&&!enabledNow&&s.j.disabledSince!==undefined&&s.j.disabledSince+idleRetention335<=now();
  if(idleExpired335(s)||disabledExpired){
    const expired=await expire335(env,s);if(!expired)return;
    raw=expired;
  }
  const j=s.j;
  if(!j.cleanupPending||j.waitUntil>now()||j.lease&&j.until>now())return;
  if(await purgeSnapshot334(env,j.snapshot)&&await clearRetainedAppeals334(env,j.snapshot.job))j.cleanupPending=false;
  else j.waitUntil=now()+60;
  await store(env,raw,j);
}
export async function historicalWorkDue334(env:Env){return enabled(env)&&(await latest(env)).continue;}
export async function statusHistorical334(env:Env,actor:string){
  if(!await allowed(env,actor))throw Error('historical_owner_required');
  return latest(env);
}
export async function prepareHistorical334(env:Env,actor:string,receipt:string):Promise<HistoricalStatus334>{
  if(!receiptPattern.test(receipt)||!await allowed(env,actor))throw Error('historical_owner_required');
  const current=await load(env);
  if(current?.j.receipt===receipt)return view(current.j);
  if(current&&(current.j.cleanupPending||!['complete','review','changed','cancelled'].includes(current.j.phase)))return view(current.j);
  const snap=await readMatched334(env,receipt);
  if(!snap||!snapshotOK(snap)||snap.digest.slice(0,16)!==receipt)throw Error('historical_receipt_unavailable');
  const j:Job={v:1,phase:'capturing',snapshot:snap,receipt,next:0,counts:freshCounts(),waitUntil:0,lease:null,until:0,
    appeals:{side:0,before:'0'},cleanupPending:false};
  await store(env,current?.raw??null,j);return latest(env);
}
export async function activateHistorical334(env:Env,actor:string,receipt:string):Promise<HistoricalStatus334>{
  if(!receiptPattern.test(receipt)||!await allowed(env,actor))throw Error('historical_owner_required');
  const s=await load(env);
  if(!s||s.j.receipt!==receipt||s.j.phase!=='ready'||s.j.appeals.side!==2)return view(s?.j);
  if(idleExpired335(s)){await expire335(env,s);return latest(env);}
  await requireUnrestrictedForever338(env);
  const j=s.j;j.phase='running';j.waitUntil=0;delete j.reason;
  await store(env,s.raw,j);return latest(env);
}
async function pauseResume(env:Env,actor:string,receipt:string,pause:boolean){
  if(!receiptPattern.test(receipt)||!await allowed(env,actor))throw Error('historical_owner_required');
  const s=await load(env);if(!s||s.j.receipt!==receipt)return view(s?.j);
  if(idleExpired335(s)){await expire335(env,s);return latest(env);}
  const j=s.j;
  if(pause&&(j.phase==='running'||j.phase==='capturing'||j.phase==='verifying')){
    j.resume=j.phase;j.phase='paused';j.reason='owner';
  }else if(!pause&&j.phase==='paused'&&j.resume){
    await requireUnrestrictedForever338(env);
    if(j.reason==='final_drift')j.resetFinal=true;
    j.phase=j.resume;delete j.resume;delete j.reason;
  }
  else return view(j);
  // A paused invocation may have reached Discord before observing the new
  // controller revision. Let its lease drain before resume or local cleanup.
  j.waitUntil=Math.max(j.waitUntil,j.until);j.lease=null;j.until=0;
  await store(env,s.raw,j);return latest(env);
}
async function cancelHistorical334(env:Env,actor:string,receipt:string){
  if(!receiptPattern.test(receipt)||!await allowed(env,actor))throw Error('historical_owner_required');
  const s=await load(env);
  if(!s||s.j.receipt!==receipt||!['paused','ready'].includes(s.j.phase))return view(s?.j);
  const j=s.j;j.phase='cancelled';j.reason='owner';j.cleanupPending=true;delete j.resume;delete j.resetFinal;
  await store(env,s.raw,j);return latest(env);
}
/** A fresh signed scheduler signal can only resume the previously activated
 * job. No account, guild, receipt or moderation authority comes from that signal. */
export async function advanceHistorical334(env:Env):Promise<HistoricalStatus334>{
  if(!enabled(env))return initial();
  const prior=await load(env);if(!prior||!view(prior.j).continue)return view(prior?.j);
  const j=prior.j,base=j.phase as 'capturing'|'running'|'verifying',token=crypto.randomUUID();
  j.lease=token;j.until=now()+leaseSeconds;delete j.disabledSince;
  let raw=await store(env,prior.raw,j);if(!raw)return latest(env);
  const leaseCurrent=()=>now()<j.until&&enabled(env);
  const reads=base==='running'&&!j.cleanupPending?new HistoricalReads336(j.until,leaseCurrent):undefined;
  const active=async(caseKey?:string,caseClaim?:string)=>{
    if(!raw||!leaseCurrent())return false;
    const stmt=caseKey===undefined?env.DB.prepare('SELECT 1 FROM site_settings WHERE key=?1 AND value=?2').bind(slot,raw):
      env.DB.prepare('SELECT 1 FROM site_settings WHERE key=?1 AND value=?2 AND EXISTS(SELECT 1 FROM site_settings WHERE key=?3 AND value=?4)').bind(slot,raw,caseKey,caseClaim);
    return !!await stmt.first()&&leaseCurrent();
  };
  const pause=(reason:Reason)=>{j.resume=base;j.phase='paused';j.reason=reason;if(reason==='authority')delete j.authority;};
  try{
    // Complete persisted cleanup even when the former moderator lost access.
    // This only removes our own encrypted cohort and keyed appeal markers.
    if(j.cleanupPending){
      if(await purgeSnapshot334(env,j.snapshot)&&await clearRetainedAppeals334(env,j.snapshot.job))j.cleanupPending=false;
      else j.waitUntil=now()+60;
    }else if(!await allowed(env,DISCORD_BOT_OWNER_225,reads?.at('owner'))){pause('authority');}
    else if(base==='capturing'){
      const r=await captureNext334(env,j.snapshot);
      if(r.state==='ready'){
        await ensureHistoricalUnbanCursor336(env,j.snapshot.finished,j.appeals.side===0&&j.appeals.before==='0');
        j.appeals=await retainedAppealsPage334(env,j.snapshot.job,j.appeals,slot,raw);
        if(j.appeals.side===2)j.phase='ready';
      }else if(r.state==='changed'){j.phase='changed';j.reason='capture';j.cleanupPending=true;}
      else if(r.state==='waiting')j.waitUntil=r.waitUntil??now()+60;
      else if(r.state==='held')pause('capture');
    }else if(base==='verifying'){
      if(j.resetFinal){
        // If the prior isolate reset the checkpoint and lost its job CAS,
        // verifyFinal resumes from the new/absent checkpoint. A changed one
        // can never become an accepted receipt through this operation.
        await resetFinal334(env,j.snapshot);delete j.resetFinal;
      }
      const r=await verifyFinal334(env,j.snapshot);
      if(r.state==='ready'&&r.counts&&r.digest&&r.finished){
        j.final={...r.counts,finished:r.finished,digest:r.digest};
        const exceptions=j.counts.appeal+j.counts.protected+j.counts.sourceChanged+j.counts.uncertain+j.counts.refused;
        j.phase=(exceptions||r.counts.a||r.counts.f)?'review':'complete';
        if(j.phase==='review')j.reason='exceptions';j.completed=now();j.cleanupPending=true;
      }else if(r.state==='changed')pause('final_drift');
      else if(r.state==='waiting')j.waitUntil=r.waitUntil??now()+60;
      else if(r.state==='held')pause('provider');
    }else{
      await requireUnrestrictedForever338(env,reads!.at('admission'));
      await ensureHistoricalUnbanCursor336(env,j.snapshot.finished);
      for(let i=0;i<limit&&j.next<j.snapshot.counts.a+j.snapshot.counts.f;i++){
        const entry=await readSnapshotRow334(env,j.snapshot,j.next);
        if(!entry){pause('capture');break;}
        const result=await copyHistoricalCase334(env,DISCORD_BOT_OWNER_225,entry.id,entry.from,j.snapshot.job,j.receipt,active,leaseCurrent,reads!);
        if('waitUntil'in result){j.waitUntil=result.waitUntil;break;}
        if('halt'in result){if(result.halt!=='lease')pause(result.halt);break;}
        j.counts[result.outcome]++;j.next++;
        const saved=await store(env,raw,j);if(!saved)return latest(env);raw=saved;
      }
      if(j.phase==='running'&&j.next===j.snapshot.counts.a+j.snapshot.counts.f)j.phase='verifying';
    }
  }catch(error){
    if(error instanceof HistoricalWait336)j.waitUntil=error.until;
    else if(error instanceof DiscordError&&error.status===429)j.waitUntil=discordRetryDeadline334(error)??retryDelay334(error.body);
    else if(error instanceof HistoricalAuthority334){reads?.missingBot(error.guild,error.cause);pause('authority');}
    else if(error instanceof DiscordError&&(error.status===401||error.status===403))pause('authority');
    else j.waitUntil=now()+60;
  }finally{
    reads?.close();
    if(reads?.observed)j.pacing=reads.observed;
    if(reads?.authority)j.authority=reads.authority;
  }
  j.lease=null;j.until=0;
  if(!await store(env,raw,j))return latest(env);
  return view(j);
}

const button=(label:string,action:string,style=2)=>({type:2,style,label,custom_id:'primeapp:bans:historical:'+action});
function authorityGuidance337(d?:HistoricalAuthority337){
  if(d?.cause==='bot_quarantined')return quarantineMessage338+' The historical job requires a separate owner decision to resume.';
  const where=d?(d.server==='asmongold'?'the Asmongold server audit log':'the Olympus Forever server audit log'):'both servers’ audit logs';
  return 'Review '+where+' for a role change or quarantine before resuming.';
}
function summary(r:HistoricalStatus334){
  return ['Historical ban comparison · '+r.phase,'Receipt '+r.receipt+' · '+r.next+' of '+r.total+' differences processed.',
    'Confirmed '+r.counts.confirmed+' · already present '+r.counts.already+' · source changed '+r.counts.sourceChanged+
    ' · protected '+r.counts.protected+' · appeal '+r.counts.appeal+' · uncertain '+r.counts.uncertain+' · refused '+r.counts.refused,
    ...(r.directions?['Approved list: Asmongold only '+r.directions.a+', Forever only '+r.directions.f+', both '+r.directions.both+'.']:[]),
    ...(r.cleanupPending?['Private cohort cleanup is pending.']:[]),
    ...(r.pacing?['Last Discord rate limit · '+r.pacing.stage+' / '+r.pacing.family+' · '+r.pacing.retries+' read retries · '+(r.pacing.recovered?'read recovered':'deferred')+'.']:[]),
    ...(r.authority?['Last access observation · '+describeAuthority337(r.authority)+'.']:[]),
    ...(r.phase==='paused'&&r.reason==='authority'?[authorityGuidance337(r.authority)]:[]),
    ...(r.reason?['Hold or review: '+r.reason+'.']:[]),...(r.waitUntil>now()?['Next eligible check <t:'+r.waitUntil+':R>.']:[]),
    ...(r.final?['Final stable comparison: Asmongold only '+r.final.a+', Forever only '+r.final.f+', both '+r.final.both+'.']:[])].join('\n');
}
export async function historicalPanel334(env:Env,actor:string,action:string){
  const probe=/^probe:([A-Za-z0-9_-]{16})$/.exec(action);
  if(probe)return probePaused337(env,actor,probe[1]!);
  if(!await allowed(env,actor))return reply('Only the configured owner with Ban Members in both servers can manage a historical comparison.');
  const p=/^(prepare|activate|pause|resume|cancel):([A-Za-z0-9_-]{16})$/.exec(action);
  if(action!=='status'&&!p)return reply('Open the current historical comparison.');
  let r:HistoricalStatus334;
  try{
    r=p?(p[1]==='prepare'?await prepareHistorical334(env,actor,p[2]!):p[1]==='activate'?await activateHistorical334(env,actor,p[2]!):p[1]==='cancel'?await cancelHistorical334(env,actor,p[2]!):
      await pauseResume(env,actor,p[2]!,p[1]==='pause')):await latest(env);
  }catch(e){
    if(e instanceof HistoricalAuthority334&&e.cause==='bot_quarantined')return reply(quarantineMessage338+' The historical job was left unchanged.');
    throw e;
  }
  const controls=[button('Refresh status','status')];
  let message=r.phase==='absent'?'There is no historical catch-up in progress.':summary(r);
  if(!r.cleanupPending&&(r.phase==='absent'||['complete','review','changed','cancelled'].includes(r.phase))){
    const s=await readMatched334(env);
    if(s&&s.digest.slice(0,16)!==r.receipt){
      const receipt=s.digest.slice(0,16);
      message+='\nReviewed '+receipt+': Asmongold only '+s.counts.a+', Forever only '+s.counts.f+', both '+s.counts.both+'.';
      controls.push(button('Prepare exact two-way list','prepare:'+receipt));
    }
  }
  if(r.phase==='ready'){
    message+='\nActivate only if you approve copying both directions for these exact accounts. No messages will be deleted. Paused appeals will be preserved.';
    controls.push(button('Activate both directions','activate:'+r.receipt,4));
  }
  if(['capturing','running','verifying'].includes(r.phase))controls.push(button('Pause catch-up','pause:'+r.receipt));
  if(r.probeAvailable)controls.push(button('Check current access','probe:'+r.receipt));
  if(r.phase==='paused')controls.push(button('Resume this receipt','resume:'+r.receipt));
  if(['paused','ready'].includes(r.phase)){
    message+='\nSeven days in this state ends this job and clears its private work list. Individual appeal holds remain open.';
    controls.push(button('End and clear private list','cancel:'+r.receipt,4));
  }
  return reply(message,{components:[{type:1,components:controls}]});
}

/** GET-only checks of the same held cohort. No status change, case reservation or audit cursor update. */
async function probePaused337(env:Env,actor:string,receipt:string){
  const owner=()=>enabled(env)&&discordCommandOwner225(env,actor,ASMONGOLD_ID);
  if(!owner())return reply('Only the configured owner can check this paused comparison.');
  const reads=new HistoricalReads336(now()+22,owner);
  const missing=()=>reply('Current access could not be confirmed.'+(reads.authority?' '+describeAuthority337(reads.authority)+'.':'')+' '+authorityGuidance337(reads.authority));
  try{
    if(!await hasFederatedBanAccess(env,actor,reads.at('owner')))return missing();
    const s=await load(env);
    if(!s||s.j.phase!=='paused'||s.j.resume!=='running'||s.j.receipt!==receipt)return reply('Open the current paused historical comparison.');
    await requireUnrestrictedForever338(env,reads.at('admission'));
    const entry=await readSnapshotRow334(env,s.j.snapshot,s.j.next);
    if(!entry)return reply('The paused comparison has no available candidate to check.');
    const result=await probeHistoricalCase337(env,actor,entry,reads);
    if(!await hasFederatedBanAccess(env,actor,reads.at('owner')))return missing();
    if(!reads.permitted()||(await load(env))?.raw!==s.raw)return reply('The comparison changed during this check. Open its current status.');
    return reply(result+' The historical job is still paused.');
  }catch(error){
    if(error instanceof HistoricalAuthority334)reads.missingBot(error.guild,error.cause);
    if(reads.authority)return missing();
    if(reads.observed)return reply('The read-only check reached a Discord rate limit on '+reads.observed.stage+' / '+reads.observed.family+'.');
    return reply('The requested read checks are unavailable.');
  }finally{reads.close();}
}
