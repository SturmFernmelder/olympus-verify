/** A standing website preference, separate from application answers, Discord
 * polls, and commitments to particular raids. All hours are local wall time. */
import type {Env} from './env';
import {admitted,admittedRead,captureCommunitySubject,fenceSql,FENCE_REFUSED,type CommunityContext} from './community-context';
import {apiJson} from './site-core';
import {cleanTimeZone} from './site-data';
import {FOREVER_RAID_CHANNEL,validForeverInstall} from './forever-discord';
import {portalAuthority370} from './portal-authority370';
import {captureWebRaidPlanner340,weeklyViewer394,titanViewer404} from './raid-web-authority340';
import {guildActorFence219,guildCalendarRolesNow219} from './guild-command-authority219';
import {eventParticipantNameSql226} from './guild-event-owner226';
import {zoneList380} from './raid-zones380';
import {weeklyPrefix394,weeklySource394,titanPrefix400,titanSource400,titanPrefix404,titanSource404,titanEvidencePrefix409,titanLogPrefix410,titanArchivePrefix410,titanSourcePrefix411} from './raid-weekly-data394';
import {invited400,titanAnswer400,titanAnswer404,titanProfile404,character400,person400} from './raid-titan400';
import {APPLICATION_SPECS_219} from './application-specs219';
import {sharedLineups402,lineupRead402,lineupView402,verified402,standing402 as standing} from './raid-titan-lineups402';
import {weeklyHistorySql394} from './raid-weekly-history394';
import {evidenceSql409,readAnalysis409} from './raid-insights409';
import {seedTitan409} from './raid-evidence409';

const denied=()=>apiJson({error:'weekly_access',message:'Sign in with your current Discord server account.'},403);
const invalid=()=>apiJson({error:'weekly_input',message:'Check the time zone, weekly hours and raid sizes on this form.'},400);
const changed=()=>apiJson({error:'weekly_changed',message:'Your vote or account changed. Reload your weekly availability before editing again.'},409);


// Use the current scheduling roles. A Forever-only organizer can plan from
// the poll but gains no access to attendance. A failed role check does not
// stop a website member from seeing or changing their own response.
async function organizer(env:Env,ctx:CommunityContext,titan:boolean,analysis:boolean) {
  if(!validForeverInstall(env)||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL)return null;
  const none={sql:"'[]'",values:[]};
  if(!ctx.capabilities.confirmedGuildData){
    const r=await portalAuthority370(env,ctx.subject!.discordId);
    return r.officer||r.council||r.raidLeader?{actor:null,history:none}:null;
  }
  try{
    const actor=await captureWebRaidPlanner340(env,ctx);
    const roles=await guildCalendarRolesNow219(env,actor.id,actor.guild);
    if(!roles.scheduleRaid&&!ctx.facts.organizerListed)return null;
    const history=ctx.features.has('attendance')?await weeklyHistorySql394(env,actor,roles,titan,analysis):none;
    return {actor,history};
  }catch{return null;}
}

type Vote={zone:string;hours:string;sizes:number[]};
function selection(b:Record<string,unknown>):Vote|null {
  const zone=cleanTimeZone(b.zone),{hours,sizes}=b;
  if(!zone||zone!==b.zone||typeof hours!=='string'||!/^[01]{168}$/.test(hours)||
    !Array.isArray(sizes)||sizes.length<1||sizes.length>3||new Set(sizes).size!==sizes.length||
    sizes.some(n=>![10,20,40].includes(n)))return null;
  // Break up digit runs so even a deliberately chosen binary grid cannot be
  // mistaken for a Discord ID by the erasure check on settings documents.
  return {zone,hours:hours.match(/.{12}/g)!.join(' '),sizes};
}

// Random safe integers avoid reusing a former revision after a row expires.
function nextRevision(previous:number){
  let n=0;
  do{n=crypto.getRandomValues(new Uint8Array(6)).reduce((v,x)=>v*256+x,0);}while(!n||n===previous);
  return n;
}
const columns=`w.value->>'zone' AS zone,replace(w.value->>'hours',' ','') AS hours,
  w.value->>'sizes' AS sizes,w.updated_at AS updated`;
type Row={zone:string;hours:string;sizes:string;updated:number};
const vote=(r:Row)=>({zone:r.zone,hours:r.hours,sizes:JSON.parse(r.sizes) as number[],updated:r.updated});

export async function weeklyAvailability394(request:Request,env:Env,ctx:CommunityContext,b:Record<string,unknown>) {
  if(!ctx.subject||!ctx.capabilities.applicantWrite||ctx.facts.banned)return denied();
  const publicPoll=b.action==='titan404',pilot=b.action==='titan400'||publicPoll,mode=b.mode;
  const analysis=publicPoll&&mode==='analysis',write=mode!=='read'&&!analysis;
  const {subject:s,check}=captureCommunitySubject(ctx.subject);
  const id=s.discordId,titanPilot=await invited400(id);
  check();
  if(((pilot&&!publicPoll)||analysis)&&!titanPilot)return denied();
  if(publicPoll&&(mode==='importLogSummary'||mode==='extendLogSummary')&&!new URL(request.url).search){
    if(!titanPilot)return denied();
    return seedTitan409(env,ctx,b);
  }
  if(pilot&&!new URL(request.url).search&&(mode==='listLineups'||mode==='saveLineup')){
    if(!titanPilot)return denied();
    try{return await sharedLineups402(env,ctx,b);}catch{return apiJson({error:'lineup_unavailable'},503);}
  }
  const keys=mode==='read'?'action,mode':analysis?'action,mode,viewer':mode==='withdraw'?'action,mode,revision,viewer':
    mode==='save'?(pilot?'action,answer,mode,revision,viewer':'action,hours,mode,revision,sizes,viewer,zone'):null;
  if(new URL(request.url).search||!keys||Object.keys(b).sort().join(',')!==keys)return invalid();
  const parseTitan=publicPoll?titanAnswer404:titanAnswer400;
  const titan=pilot&&mode==='save'?parseTitan(b.answer):null;
  const choice=pilot?titan:mode==='save'?selection(b):null;
  if(mode==='save'&&!choice)return pilot?apiJson({error:'titan_input',message:publicPoll?
    'Choose usual hours or confirm you have none. For each holiday week that hasn’t ended, choose hours or mark yourself unavailable. For each Yes, select cleared bosses or None yet. Check your character, build and leadership choices.':
    'Check your character, build, hours and leadership choices.'},400):invalid();
  const rev=b.revision;
  if(write&&(typeof rev!=='number'||!Number.isSafeInteger(rev)||rev<0))return invalid();
  const key=(publicPoll?titanPrefix404:pilot?titanPrefix400:weeklyPrefix394)+s.accountIncarnation+':'+(s.privacyGeneration??'-');
  const viewer=publicPoll?await titanViewer404(ctx):await weeklyViewer394(ctx);
  if((write||analysis)&&viewer!==b.viewer)return apiJson({error:'raid_account_changed',message:'Your signed-in account changed. Reopen the poll.'},403);
  try{
    // All three invited accounts plan together. Wider calendar access and
    // attendance history still require their own current authority.
    const authority=pilot&&!titanPilot?null:await organizer(env,ctx,pilot,analysis);
    const access=pilot?(titanPilot?{actor:null,history:{sql:"'[]'",values:[]}}:null):authority;
    const history=pilot&&authority?.actor?{sql:`CASE WHEN ${guildActorFence219(env,authority.actor,1)} THEN ${authority.history.sql} ELSE '[]' END`,values:authority.history.values}:access?.history;
    check();
    const gate=access?.actor?guildActorFence219(env,access.actor,1):access?'1':'0';
    // A missing respondent membership withholds private attendance. It does
    // not erase independent participation already reviewed for this poll.
    const logAccess=analysis&&authority?.actor&&'logs' in authority.history&&authority.history.logs
      ?guildActorFence219(env,authority.actor,1):'0';
    const archiveAccess=authority&&'archive' in authority.history&&authority.history.archive;
    let people:D1PreparedStatement|undefined;
    if(access){
      // One snapshot for the entire poll. Recheck account incarnation, active
      // privacy generation and website eligibility for every respondent.
      const extra=pilot?`w.key,w.value->>'ref402' AS ref402,w.value->>'profile' AS profile,${verified402} AS verified,`:'';
      people=env.DB.prepare(`SELECT ${eventParticipantNameSql226(env,'u')} AS name,${analysis?evidenceSql409(logAccess,!!archiveAccess):''}
        ${extra}${columns},${history!.sql} AS history ${publicPoll?titanSource404:pilot?titanSource400:weeklySource394}
        AND (${gate}) AND ${standing('?1')}
        AND u.in_server=1 AND u.denied=0 AND (ps394.subject_id IS NULL OR ps394.state='active')
        AND ${standing('u.discord_id')} ORDER BY w.key`).bind(id,...history!.values);
    }
    // .409 uses the same poll and attendance fences but never reads the
    // saved lineups or enters the form's write path, even on refresh.
    if(analysis){
      if(!titanPilot||!people)return denied();
      const result=await readAnalysis409(env,ctx,id,viewer,people,logAccess);
      check();
      return result===FENCE_REFUSED?denied():apiJson(result);
    }
    const reads=[
      env.DB.prepare(`SELECT (${gate}) AS organizer WHERE ${standing('?1')}`).bind(id),
      env.DB.prepare(`SELECT ${columns},w.value->>'revision' AS revision,w.value->>'profile' AS profile FROM site_settings w
        WHERE w.key=?1 AND w.updated_by=?2 AND w.value->>'retain'>unixepoch()`).bind(key,id)
    ];
    if(people)reads.push(people);
    if(pilot&&titanPilot)reads.push(lineupRead402(env,id,publicPoll));
    if(pilot)reads.push(env.DB.prepare(`SELECT DISTINCT c.name FROM characters c
      WHERE ${character400('?1')} AND ${standing('?1')} ORDER BY c.name`).bind(id));
    let result;
    if(write){
      // Withdrawal removes the vote immediately. A version-only record stops
      // an older, still-open initial form from restoring the withdrawn vote.
      const revision=nextRevision(rev as number);
      const value=JSON.stringify({...choice,revision});
      const fence=fenceSql('applicantWrite',1,2,3,s.privacyGeneration,s.accountIncarnation);
      const linked=titan?.profile.linked;
      const match=linked?`AND EXISTS(SELECT 1 FROM characters c WHERE ${character400('?1')} AND c.name=?8)`:'';
      // A new answer after withdrawal must never recover a seat from the
      // old answer. Existing active .400 replies have a stable empty salt.
      const data=titan?`json_set(?5,'$.ref402',coalesce((SELECT coalesce(value->>'ref402','')
        FROM site_settings WHERE key=?4 AND updated_by=?1 AND value->>'retain'>unixepoch()
        AND value->>'hours' IS NOT NULL),lower(hex(randomblob(16)))))`:'?5';
      // A replayed log must never follow an account across a withdrawal.
      // An ordinary edit retains the first known continuous answer boundary.
      const withSince=publicPoll&&choice?`json_set(${data},'$.since410',coalesce((
        SELECT coalesce(value->>'since410',0) FROM site_settings WHERE key=?4
          AND updated_by=?1 AND value->>'retain'>unixepoch() AND value->>'hours' IS NOT NULL),unixepoch()))`:data;
      const save=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
        SELECT ?4,json_set(${withSince},'$.retain',unixepoch()+31536000),?1,unixepoch()
        WHERE ${fence} AND ${standing('?1')} ${match} AND coalesce((
          SELECT value->>'revision' FROM site_settings WHERE key=?4 AND updated_by=?1
          AND value->>'retain'>unixepoch()),0)=?6
          AND (?7=1 OR EXISTS(SELECT 1 FROM site_settings WHERE key=?4 AND updated_by=?1
            AND value->>'retain'>unixepoch() AND value->>'hours' IS NOT NULL))
        ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
        WHERE site_settings.updated_by=excluded.updated_by`)
        .bind(id,s.sessionVersion,s.expiresAt,key,value,rev,choice?1:0,...(linked?[titan.profile.first+' '+titan.profile.last]:[]));
      const writes=[save];
      // A successful withdrawal retires its log supplement too. Require
      // the preceding compare-and-set and this exact withdrawal marker.
      if(publicPoll&&mode==='withdraw')writes.push(env.DB.prepare(`DELETE FROM site_settings
        WHERE changes()=1 AND (key=?1 OR (key>=?5 AND key<?5||'~') OR (key>=?6 AND key<?6||'~') OR (key>=?7 AND key<?7||'~'))
          AND updated_by=?2 AND EXISTS(
          SELECT 1 FROM site_settings t WHERE t.key=?3 AND t.updated_by=?2
          AND t.value->>'revision'=?4 AND t.value->>'hours' IS NULL)`)
        .bind(titanEvidencePrefix409+key.slice(titanPrefix404.length),id,key,revision,
          titanLogPrefix410+key.slice(titanPrefix404.length)+':',titanArchivePrefix410+key.slice(titanPrefix404.length)+':',
          titanSourcePrefix411+key.slice(titanPrefix404.length)+':'));
      const written=await admitted(env,ctx,[...writes,...reads]);
      if(written===FENCE_REFUSED)return changed();
      result=written.slice(writes.length);
    }else{
      const read=await admittedRead(env,ctx,'applicantWrite',reads);
      if(read===FENCE_REFUSED)return denied();
      result=read;
    }
    check();
    const allowed=result[0]!.results[0] as {organizer:number}|undefined;
    if(!allowed)return denied();
    const mine=result[1]!.results[0] as (Row&{revision:number;profile:string})|undefined;
    if(pilot){
      const responses=allowed.organizer===1?await Promise.all((result[2]!.results as Parameters<typeof person400>[0][]).map(row=>person400(row,viewer))):undefined;
      const shared=allowed.organizer===1?await lineupView402(result[result.length-2]!.results[0] as Parameters<typeof lineupView402>[0]):undefined;
      check();
      return apiJson({ok:true,account:id,viewer,shared,zones:zoneList380(),specs:APPLICATION_SPECS_219,revision:mine?.revision??0,
        characters:(result[result.length-1]!.results as {name:string}[]).map(r=>r.name),
        mine:mine?.hours?{...vote(mine),...titanProfile404(mine.profile)}:null,organizer:allowed.organizer===1,responses});
    }
    const responses=allowed.organizer===1?(result[2]!.results as (Row&{name:string;history:string})[])
      .map(r=>({name:r.name,...vote(r),history:JSON.parse(r.history) as number[]})):undefined;
    return apiJson({ok:true,account:id,viewer,zones:zoneList380(),titanPilot,revision:mine?.revision??0,
      mine:mine?.hours?{...vote(mine),revision:mine.revision}:null,organizer:allowed.organizer===1,responses});
  }catch{
    return apiJson({error:'weekly_unavailable',message:'Reload the poll to check your current vote.'},503);
  }
}
