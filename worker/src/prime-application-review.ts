import { portalAuthority370 } from './portal-authority370';
import type { Env } from './env';
import { postApproval358 } from './raid-approval358';
import { DiscordError, rest } from './discord';
import { primeReviewRoles } from './prime-discord-channels';
import { guildReaderUnavailableSql, rosterReaderProbe } from './guild-roster-directory';
import { APPLICATION_EDIT_FIELDS_219, ORDINARY_DECLINE_ANSWER_KEY } from './application-edit219';
import { sha256 } from './account-generation-contracts';
import { apiJson, forgetBoardCounts, isSiteAdmin, PAGE_VERSION, parseAnswers, readJson, type AppRow } from './site-core';
import { availBits, cleanTimeZone, loadSettings, CLASSES, QUESTIONS, REGIONS, ROLES, VOICE, professionOf } from './site-data';
import { consumeRateLimit280 } from './soft-rate-limit280';
import { scheduleText } from './prime-discord-intake-fields';

const snowflake = (id: unknown): id is string => typeof id === 'string' && /^\d{17,20}$/.test(id);
const terminal = (status: unknown): status is 'accepted'|'declined' => status === 'accepted' || status === 'declined';
type ReviewLane = 'member' | 'raider';
export class PrimeReviewError extends Error {
  constructor(readonly status: number, message: string, readonly retryAfterSeconds?: number) { super(message); }
}
const changed = () => new PrimeReviewError(409, 'This application changed or has already been decided. Open it again to see its current status.');

async function requireReviewer(env: Env, actor: string, lane: ReviewLane): Promise<void> {
  const allowed = primeReviewRoles(env);
  const raider = lane === 'raider';
  const authority = raider ? env.GUILD_ID === '236932545793490944' : allowed.length > 0;
  if (!snowflake(actor) || !authority || env.SITE_GUILD_ID !== env.GUILD_ID) throw new PrimeReviewError(403, raider ? 'Raider review requires an authorized application reviewer.' : 'Application review requires a current moderator or officer.');
  const limit=consumeRateLimit280('prime-application-review:'+actor,60,60);
  if(limit.limited) throw new PrimeReviewError(429,'Too many application checks. Try again in '+limit.retryAfterSeconds+' seconds.',limit.retryAfterSeconds);
  if ((await rosterReaderProbe(env,actor).first<{allowed:number}>())?.allowed !== 1) throw new PrimeReviewError(403,'Application review is unavailable for this account.');
  let member;
  try {
    member = await rest<{user?:{id?:string;bot?:boolean};roles?:string[];pending?:boolean;communication_disabled_until?:string|null}>(env, 'GET', `/guilds/${env.GUILD_ID}/members/${actor}`, undefined, 1);
  } catch (e) {
    if (e instanceof DiscordError && e.status === 404) throw new PrimeReviewError(403, raider ? 'You must still be a member of the website\'s Discord server.' : 'You must be a current server moderator or officer.');
    throw new PrimeReviewError(503, 'Discord could not confirm your reviewer access. Try again shortly.');
  }
  if (member?.user?.id !== actor || member.user.bot || member.pending || !Array.isArray(member.roles) ||
      !member.roles.every(snowflake) || (!raider && !isSiteAdmin(env, actor) && !member.roles.some(role => allowed.includes(role)))) {
    throw new PrimeReviewError(403, raider ? 'Raider review requires an authorized application reviewer.' : 'Application review requires a current moderator or officer.');
  }
  if (raider) {
    if (!(await portalAuthority370(env,actor)).officer) throw new PrimeReviewError(403,'Guild Officer or higher in Olympus Forever is required.');
    const blocked = (env.BLOCKING_ROLE_IDS ?? '').split(',').map(id => id.trim()).filter(Boolean);
    const timeout = member.communication_disabled_until;
    if (blocked.some(role => member.roles!.includes(role)) || timeout != null && (!Number.isFinite(Date.parse(timeout)) || Date.parse(timeout) > Date.now())) {
      throw new PrimeReviewError(403, 'Raider review is unavailable while this account is restricted.');
    }
  }
}

// Each delegated lane accepts a single role choice. Historical pure Member requests predate applicationTrack.
const joined = ' FROM site_applications a JOIN site_users u ON u.discord_id=a.discord_id LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id';
const commonScope = `a.class_lead IS NULL AND a.backup1 IS NULL AND a.backup2 IS NULL
 AND a.fallback IN (0,1) AND u.in_server=1 AND u.denied=0
 AND a.rejection_event_id IS NULL AND a.rejection_subject_key IS NULL AND a.rejection_scope IS NULL AND a.rejection_window_expired=0
 AND u.rejection_event_id IS NULL AND u.rejection_subject_key IS NULL AND u.rejection_scope IS NULL AND u.rejection_window_expired=0
 AND NOT (${guildReaderUnavailableSql('a.discord_id')})`;
const scoped = `a.position='member' AND ${commonScope}
 AND CASE WHEN json_valid(a.answers) THEN json_type(a.answers)='object'
   AND (json_type(a.answers,'$.applicationTrack') IS NULL OR json_extract(a.answers,'$.applicationTrack')='member')
   AND json_extract(a.answers,'$.targetOffice') IS NULL ELSE 0 END`;
// office_25 is the explicitly retained historical Core Raider intent. Other
// office targets and mixed-choice requests retain their existing admin audience.
const raiderScope = `a.position='raider' AND ${commonScope}
 AND CASE WHEN json_valid(a.answers) THEN json_type(a.answers)='object'
   AND (json_type(a.answers,'$.applicationTrack') IS NULL OR json_extract(a.answers,'$.applicationTrack')='raider')
   AND (json_extract(a.answers,'$.targetOffice') IS NULL OR
     (json_extract(a.answers,'$.applicationTrack')='raider' AND json_extract(a.answers,'$.targetOffice')='office_25')) ELSE 0 END`;
const scopeFor = (lane: ReviewLane) => lane === 'raider' ? raiderScope : scoped;
const actorFence = (param: string, lane: ReviewLane) => `NOT (${guildReaderUnavailableSql(param)}) AND a.discord_id<>${param}` + (lane === 'raider' ? `
 AND EXISTS(SELECT 1 FROM site_users reviewer WHERE reviewer.discord_id=${param} AND reviewer.in_server=1 AND reviewer.denied=0
   AND reviewer.rejection_event_id IS NULL AND reviewer.rejection_subject_key IS NULL AND reviewer.rejection_scope IS NULL AND reviewer.rejection_window_expired=0)` : '');
type Row = AppRow & {birth:string; generation:string|null};
const projection = APPLICATION_EDIT_FIELDS_219.map(key => 'a.'+key).join(',');
async function snapshot(env:Env, actor:string, id:string, lane:ReviewLane,board=false):Promise<Row|null> {
  if (!snowflake(id)) throw new PrimeReviewError(400, 'Choose an application from the queue.');
  return env.DB.prepare(`SELECT a.discord_id,${projection},u.account_incarnation AS birth,p.generation
    ${joined} WHERE a.discord_id=?1 AND ${scopeFor(lane)} AND ${actorFence('?2',board?'raider':lane)}
    AND a.status IN ('submitted','reviewing','accepted','declined')`).bind(id,actor).first<Row>();
}

const levelOf = (value:unknown) => typeof value === 'number' && Number.isInteger(value) && value>=1 && value<=60 ? value : null;
export async function listPrimeReviews(env:Env,actor:string,after='',lane:ReviewLane='member') {
  await requireReviewer(env,actor,lane);
  if(after && !snowflake(after)) throw new PrimeReviewError(400,'Invalid application queue page.');
  const rows=await env.DB.prepare(`SELECT a.discord_id AS id,a.character,a.status,json_extract(a.answers,'$.characterLevel') AS level,
       json_type(a.answers,'$.raidInterest') AS interest, json_type(a.answers,'$.raidLeading') AS leading
     ${joined} WHERE a.discord_id>?1 AND a.status IN ('submitted','reviewing') AND ${scopeFor(lane)} AND ${actorFence('?2',lane)}
     ORDER BY a.discord_id LIMIT 11`).bind(after,actor).all<{id:string;character:string|null;status:string;level:number|null;interest:string|null;leading:string|null}>();
  const items=rows.results.slice(0,10).map(({interest,leading,...row})=>({...row,level:levelOf(row.level),
    raidInterest:interest==='true'?true:interest==='false'?false:null,raidLeading:interest==='true'&&leading==='true'}));
  return {items,next:rows.results.length>10 ? items.at(-1)!.id : null};
}

const ballotRevision370=(row:Row)=>revisionOf({...row,status:'submitted'});
const revisionOf=async(row:Row)=>(await sha256(JSON.stringify(['prime-application-review/v1',row.discord_id,row.birth,row.generation,
  ...APPLICATION_EDIT_FIELDS_219.map(key=>row[key]??null)]))).slice(0,32);
export async function readPrimeReview(env:Env,actor:string,id:string,lane:ReviewLane='member',board=false) {
  await requireReviewer(env,actor,board?'raider':lane);
  const row=await snapshot(env,actor,id,lane,board);
  if(!row) return null;
  const a=parseAnswers(row.answers);
  const avail=availBits(row.avail)?row.avail:null,availTz=cleanTimeZone(row.avail_tz);
  const fields:{label:string;value:string}[]=[];
  const add=(label:string,value:unknown)=>{ if(typeof value==='string' && value.trim()) fields.push({label,value}); };
  add('Class',CLASSES.find(c=>c.key===row.class)?.label??row.class);
  if(typeof a.raidInterest==='boolean')add('Raiding',!a.raidInterest?'Guild membership only':a.raidLeading===true?'Interested in leading raids':'Interested in raiding');
  add('Play role',ROLES.find(r=>r.key===row.role)?.label??row.role);
  add('Region',REGIONS.find(r=>r.key===row.region)?.label??row.region);
  add('Specialization',a.specialization);
  add('Voice',VOICE.find(v=>v.key===a.voice)?.label);
  add('Time zone',availTz);
  // The storage week encodes local whole hours. Show the original clock in Discord,
  // including zones where UTC conversion would otherwise round away a partial hour.
  if(avail) add('Weekly availability',/^0+$/.test(avail)?'No hours selected':scheduleText(avail,availTz));
  if (Array.isArray(a.professions)) add('Professions',a.professions.map(x=>typeof x==='string'?professionOf(x)?.label:null).filter(Boolean).join(', '));
  // Project only the applicant's ordinary recruitment answers. Leadership-only attachments and
  // third-party account references retain the audience specified by the original website form.
  for(const q of QUESTIONS) if(!q.leadership && q.key!=='talentBuild') add(q.label,a[q.key]);
  return {id:row.discord_id,character:row.character,level:levelOf(a.characterLevel),status:row.status,revision:await revisionOf(row),...(board?{ballot:await ballotRevision370(row)}:{}),avail,availTz,fields};
}

export async function decidePrimeReview(env:Env,actor:string,id:string,revision:string,status:'accepted'|'declined',source:'discord'|'website',lane:ReviewLane='member',board=false) {
  if(!terminal(status)||!['discord','website'].includes(source)||!(/^[a-f0-9]{32}$/.test(revision))) throw new PrimeReviewError(400,'Choose Accept or Decline on the current application.');
  await requireReviewer(env,actor,board?'raider':lane);
  const row=await snapshot(env,actor,id,lane,board);
  if(!row||!['submitted','reviewing'].includes(row.status)||await revisionOf(row)!==revision) throw changed();
  const scope=`EXISTS(SELECT 1 FROM site_users u LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
    WHERE u.discord_id=a.discord_id AND u.account_incarnation IS ?4 AND p.generation IS ?5
    AND (${scopeFor(lane)}) AND (${actorFence('?2',board?'raider':lane)}))`;
  // A row-value IS compares nulls exactly without nesting 19 binary ANDs
  // under the request, privacy and eligibility fences (D1 depth limit 100).
  const exact=`(${APPLICATION_EDIT_FIELDS_219.map(k=>'a.'+k).join(',')}) IS (${APPLICATION_EDIT_FIELDS_219.map((_,i)=>'?'+(i+6)).join(',')})`;
  const stamp='$.'+ORDINARY_DECLINE_ANSWER_KEY;
  const update=env.DB.prepare(`UPDATE site_applications AS a SET status=?3,reviewed_by=?2,reviewed_at=unixepoch(),
    answers=CASE WHEN ?3='declined' THEN json_set(a.answers,'${stamp}',json_array(?4,a.created_at,unixepoch())) ELSE a.answers END
    WHERE a.discord_id=?1 AND a.status IN ('submitted','reviewing') AND ${scope}
    AND json_type(a.answers,'${stamp}') IS NULL AND ${exact}`).bind(id,actor,status,row.birth,row.generation,...APPLICATION_EDIT_FIELDS_219.map(k=>row[k]??null));
  const log=env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT unixepoch(),?1,'site.application_status',?2,?3 WHERE changes()=1`)
    .bind(actor,id,JSON.stringify({status,source}));
  const [saved,logged]=await env.DB.batch([update,log]);
  if(saved.meta.changes!==1) throw changed();
  if(logged.meta.changes!==1) throw new PrimeReviewError(503,'The outcome could not be confirmed. Reopen the application to check it.');
  forgetBoardCounts();
  if(lane==='raider' && status==='accepted'){
    const notice=await postApproval358(env,{type:'application',id,actor,position:row.position,birth:row.birth,
      generation:row.generation,created:row.created_at,updated:row.updated_at});
    return {id,status,notice};
  }
  const notice=await postApproval358(env,{type:'change',id,actor,status,birth:row.birth,generation:row.generation,
    created:row.created_at,updated:row.updated_at,decision:revision});
  return {id,status,notice};
}

export async function primeReviewWebsite(request:Request,env:Env,actor:string):Promise<Response> {
  return reviewWebsite(request,env,actor,'member');
}
export async function raiderReviewWebsite(request:Request,env:Env,actor:string):Promise<Response> {
  return reviewWebsite(request,env,actor,'raider');
}
async function reviewWebsite(request:Request,env:Env,actor:string,lane:ReviewLane):Promise<Response> {
  try {
    const url=new URL(request.url);
    if(lane==='raider' && url.searchParams.get('board')==='1') return await officerBoard370(request,env,actor,url.searchParams);
    if(request.method==='GET') {
      const id=url.searchParams.get('applicant');
      if(id===null) return apiJson(await listPrimeReviews(env,actor,url.searchParams.get('after')??'',lane));
      const review=await readPrimeReview(env,actor,id,lane);
      return review?apiJson(review):apiJson({error:'not_found',message:'This PRIME application is unavailable.'},404);
    }
    if(request.method!=='PUT') return apiJson({error:'method'},405,{Allow:'GET, PUT'});
    if(request.headers.get('X-Olympus')!==PAGE_VERSION) return apiJson({error:'reload',message:'Reload this page before recording a decision.'},409);
    const body=await readJson(request);
    if(!body||Object.keys(body).sort().join(',')!=='applicant,revision,status'||!snowflake(body.applicant)||typeof body.revision!=='string'||!terminal(body.status))
      throw new PrimeReviewError(400,'Choose Accept or Decline on the current application.');
    return apiJson(await decidePrimeReview(env,actor,body.applicant,body.revision,body.status,'website',lane));
  } catch(e) {
    if(e instanceof PrimeReviewError) return apiJson({error:'prime_application_review',message:e.message},e.status,
      e.retryAfterSeconds ? {'Retry-After':String(e.retryAfterSeconds)} : {});
    throw e;
  }
}

// One officer inbox. Keep existing pure membership and legacy raider review
// fences. No mixed or confidential leadership application becomes votable.
// Use the existing privacy-covered vote store. A changed application has a
// different key so a vote never silently transfers to replacement answers.
async function officerBoard370(request:Request,env:Env,actor:string,q:URLSearchParams):Promise<Response> {
  if(request.method==='PUT' && request.headers.get('X-Olympus-Reviewer')!==actor)
    throw new PrimeReviewError(409,'Your signed-in account changed. Reopen the application.');
  const id=q.get('applicant'), lane=q.get('lane');
  if (request.method==='GET' && id===null) {
    await requireReviewer(env,actor,'raider');
    const after=q.get('after')||'';
    if(after&&!snowflake(after)) throw new PrimeReviewError(400,'Invalid page.');
    const rows=await env.DB.prepare(`SELECT a.discord_id AS id,a.character,a.class,a.status,a.position AS lane,
      json_extract(a.answers,'$.characterLevel') AS level,
      CASE WHEN a.position='raider' OR json_extract(a.answers,'$.raidInterest')=1 THEN 1 ELSE 0 END AS raiding,
      json_type(a.answers,'$.raidInterest')='true' AND json_type(a.answers,'$.raidLeading')='true' AS leading
      ${joined} WHERE a.discord_id>?1 AND a.status IN ('submitted','reviewing')
      AND ((${scoped}) OR (${raiderScope})) AND ${actorFence('?2','raider')}
      ORDER BY a.discord_id LIMIT 26`).bind(after,actor).all<{id:string;level:number|null;leading:number|null}>();
    const items=rows.results.slice(0,25).map(({leading,...x})=>({...x,level:levelOf(x.level),raidLeading:leading===1}));
    return apiJson({items,next:rows.results.length>25?items.at(-1)!.id:null});
  }
  if (!snowflake(id) || (lane!=='member'&&lane!=='raider') || actor===id) throw new PrimeReviewError(400,'Choose another member from the queue.');
  if (request.method==='GET') {
    const review=await readPrimeReview(env,actor,id,lane,true);
    if (!review || !['submitted','reviewing'].includes(review.status)) throw changed();
    const {ballot,...details}=review;
    const votes=await voteCounts370(env,id,actor,ballot!);
    return apiJson({...details,...votes});
  }
  if(request.method!=='PUT') return apiJson({error:'method'},405);
  if(request.headers.get('X-Olympus')!==PAGE_VERSION) throw new PrimeReviewError(409,'Refresh this page before continuing.');
  const data=await readJson(request);
  if(!data||data.applicant!==id||typeof data.revision!=='string') throw changed();
  const keys=Object.keys(data).sort().join(',');
  if(keys==='applicant,revision,status' && terminal(data.status))
    return apiJson(await decidePrimeReview(env,actor,id,data.revision,data.status,'website',lane,true));
  if(keys!=='applicant,revision,vote'||typeof data.vote!=='number'||![0,-1,1].includes(data.vote)) throw new PrimeReviewError(400,'Choose a vote.');
  await requireReviewer(env,actor,'raider');
  const row=await snapshot(env,actor,id,lane,true);
  if(!row || !['submitted','reviewing'].includes(row.status) || await revisionOf(row)!==data.revision) throw changed();
  const ballot=await ballotRevision370(row), key='application:'+ballot;
  // A row-value IS compares nulls exactly without nesting 19 binary ANDs
  // under the request, privacy and eligibility fences (D1 depth limit 100).
  const exact=`(${APPLICATION_EDIT_FIELDS_219.map(k=>'a.'+k).join(',')}) IS (${APPLICATION_EDIT_FIELDS_219.map((_,i)=>'?'+(i+6)).join(',')})`;
  const current=`EXISTS (SELECT 1 ${joined} WHERE a.discord_id=?1 AND (${scopeFor(lane)}) AND (${actorFence('?2','raider')})
    AND u.account_incarnation IS ?4 AND p.generation IS ?5 AND ${exact})`;
  const gate=`COALESCE((SELECT value FROM site_settings WHERE key='votingOpen'),'1') IN ('1','true')`;
  const sql=data.vote===0 ? `DELETE FROM site_board_votes WHERE candidate_id=?1 AND voter_id=?2 AND role_key=?3 AND ${current}` :
    `INSERT INTO site_board_votes(voter_id,candidate_id,role_key,vote,created_at,updated_at)
     SELECT ?2,?1,?3,?${6+APPLICATION_EDIT_FIELDS_219.length},unixepoch(),unixepoch() WHERE ${current} AND ${gate}
     ON CONFLICT(voter_id,candidate_id,role_key) DO UPDATE SET vote=excluded.vote,updated_at=excluded.updated_at`;
  const saved=await env.DB.prepare(sql).bind(id,actor,key,row.birth,row.generation,...APPLICATION_EDIT_FIELDS_219.map(k=>row[k]??null),
    ...(data.vote===0?[]:[data.vote])).run();
  if(saved.meta.changes!==1) throw changed();
  return apiJson(await voteCounts370(env,id,actor,ballot));
}
async function voteCounts370(env:Env,id:string,actor:string,revision:string) {
  const count=await env.DB.prepare(`SELECT COUNT(CASE WHEN vote=1 THEN 1 END) AS support,
    COUNT(CASE WHEN vote=-1 THEN 1 END) AS oppose,
    COALESCE(MAX(CASE WHEN voter_id=?1 THEN vote END),0) AS mine
    FROM site_board_votes v JOIN site_users voter ON voter.discord_id=v.voter_id
    WHERE v.candidate_id=?2 AND v.role_key=?3 AND voter.denied=0 AND voter.in_server=1
    AND NOT (${guildReaderUnavailableSql('v.voter_id')})`).bind(actor,id,'application:'+revision).first();
  return {tally:count,votingOpen:(await loadSettings(env)).votingOpen};
}
