import type { Env } from './env';
import { officerRoles } from './env';
import { rest } from './discord';
import { admittedRead, FENCE_REFUSED, refusal, type CommunityContext } from './community-context';
import { apiJson } from './site-core';
import { captureLaunchVerification } from './launch-verification227';
import { nativeMembershipSourceMatches } from './native-rank-schemes';
import { canonicalOlympusGuildName, FLAGSHIP_GUILD_NAME, OLYMPUS_GUILD_NAMES } from './guild-affiliation229';
import { directoryOptOutsSql } from './community-discord-directory';
import { normalizeCharacter } from './codes';
import { likeArg, linksNotBefore, now } from './db';
import { captureRosterLineage275, rosterVerificationSql275, type RosterLineageCapture275 } from './roster-verification275';

type Snapshot = {exported_at:number; source:string; complete:number; trusted:number; member_count:number; stored:number};
type RosterRow = {name:string; rank:string|null; level?:number|null; class?:string|null;
  firstSeen?:number|null; awaySeconds?:number|null; verification?:string};
type DirectoryQuery = {sort:string; rank:string; className:string; at:number; cutoff:number; lineage:RosterLineageCapture275};
export const ROSTER_PAGE_SIZE = 50;
const latest = 'SELECT MAX(id) FROM roster_snapshots';
export const guildReaderUnavailableSql = (subject:string) => `
  EXISTS(SELECT 1 FROM members m WHERE m.discord_id=${subject} AND m.banned=1)
  OR EXISTS(SELECT 1 FROM site_users u WHERE u.discord_id=${subject} AND u.denied=1)
  OR EXISTS(SELECT 1 FROM privacy_subjects p WHERE p.subject_id=${subject} AND p.state<>'active')
  OR EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=${subject} AND j.state<>'complete' AND j.state IN ('held','erasing','waiting_role'))`;

export function rosterReaderProbe(env:Env, viewer:string) {
  return env.DB.prepare(`SELECT NOT (${guildReaderUnavailableSql('?1')}) AS allowed`).bind(viewer);
}

export function rosterReaderAllowed(result:D1Result|undefined):boolean {
  return (result?.results[0] as {allowed?:number} | undefined)?.allowed===1;
}

/** Project permitted columns at the database boundary. A hidden account follows its
 * native character GUID across a rename, including while the name link catches up. */
export function guildRosterRowsSql(officer:boolean,account:boolean,sort='name'):string {
  const fields = officer ? 'r.name,r.rank,r.level,r.class' : 'r.name,r.rank';
  const hidden = `WITH hidden AS MATERIALIZED (${directoryOptOutsSql()}),
      withheld AS MATERIALIZED (
        SELECT c.name_key,c.guid FROM characters c WHERE ${guildReaderUnavailableSql('c.discord_id')}
          OR json_extract((SELECT value FROM hidden),'$."'||c.discord_id||'"') IN
             ('discord-only-optout-v1',(SELECT u.account_incarnation FROM site_users u WHERE u.discord_id=c.discord_id)))`;
  const visible = `FROM roster_members r WHERE r.snapshot_id=(${latest})
        AND r.name_key NOT IN (SELECT name_key FROM withheld WHERE name_key IS NOT NULL)
        AND (r.guid IS NULL OR r.guid NOT IN (SELECT guid FROM withheld WHERE guid IS NOT NULL))`;
  // Discord profile lookups remain a separate minimal account-scoped projection.
  if (account) return `${hidden} SELECT ${fields} ${visible}
    AND EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=?1 AND c.name_key=r.name_key AND c.guid=r.guid AND c.status='member')
    ORDER BY r.name_key LIMIT ?2 OFFSET ?3`;

  // Counts, rank choices and paging all derive from the same privacy-filtered
  // snapshot. A filter or a summary must never reveal a withheld character.
  const order = sort==='rank' ? 'rank_index NULLS LAST,rank COLLATE NOCASE,name_key'
    : sort==='reverse' ? 'name_key DESC' : officer && sort==='level' ? 'level DESC,name_key'
    : officer && sort==='away' ? 'last_online DESC,name_key' : 'name_key';
  const common = `${hidden}, directory AS MATERIALIZED (
      SELECT ${fields},r.name_key,r.rank_index${officer?',r.guid,r.last_online':''} ${visible}
    ), matches AS MATERIALIZED (
      SELECT * FROM directory WHERE name_key LIKE ?1 ESCAPE '\\'
        AND (?4='' OR rank=?4) ${officer?"AND (?5='' OR upper(class)=?5)":""}
    ), totals AS (
      SELECT (SELECT COUNT(*) FROM matches) AS matched,
        (SELECT json_group_array(json_object('rank',rank,'count',n)) FROM
          (SELECT rank,COUNT(*) AS n FROM directory GROUP BY rank ORDER BY MIN(rank_index) NULLS LAST,rank)) AS ranks
    ), page AS MATERIALIZED (
      SELECT *,ROW_NUMBER() OVER(ORDER BY ${order}) AS position FROM matches ORDER BY ${order} LIMIT ?2 OFFSET ?3
    )`;
  if (!officer) return `${common} SELECT totals.*,rm.name,rm.rank FROM totals LEFT JOIN page rm ON 1 ORDER BY rm.position`;
  // Use the same classification as the native officer display. Restrict the
  // expensive receipt lookup to this page. Count duplicate GUIDs across the
  // entire original snapshot, including rows outside this filter.
  const verification=rosterVerificationSql275('?6','?7','?8','?9');
  return `${common}, linked_guids AS MATERIALIZED (
      SELECT guid,COUNT(*) AS links FROM characters WHERE guid IS NOT NULL GROUP BY guid
    ), native_guids AS MATERIALIZED (
      SELECT guid,COUNT(*) AS links FROM roster_members WHERE snapshot_id=(${latest}) AND guid IS NOT NULL GROUP BY guid
    )
    SELECT totals.*,rm.name,rm.rank,rm.class,rm.level,rm.last_online AS awaySeconds,fs.first_seen AS firstSeen,
      CASE WHEN rm.guid IS NOT NULL AND length(rm.guid)<=40 AND rm.guid GLOB 'Player-[0-9]*-[A-Fa-f0-9]*'
        AND substr(rm.guid,8,instr(substr(rm.guid,8),'-')-1) NOT GLOB '*[^0-9]*'
        AND substr(rm.guid,instr(substr(rm.guid,8),'-')+8) NOT GLOB '*[^0-9A-Fa-f]*'
        THEN ${verification.status} ELSE 'unknown' END AS verification
    FROM totals LEFT JOIN page rm ON 1
      LEFT JOIN roster_first_seen fs ON fs.name_key=rm.name_key
      LEFT JOIN characters c ON c.name_key=rm.name_key
      LEFT JOIN linked_guids g ON g.guid=rm.guid
      LEFT JOIN native_guids ng ON ng.guid=rm.guid
      LEFT JOIN members m ON m.discord_id=c.discord_id
      LEFT JOIN site_users u ON u.discord_id=c.discord_id
      LEFT JOIN privacy_subjects p ON p.subject_id=c.discord_id
    ORDER BY rm.position`;
}

function rosterSnapshotStatement(env:Env) {
  return env.DB.prepare(`SELECT exported_at,source,complete,trusted,member_count,
    (SELECT COUNT(*) FROM roster_members WHERE snapshot_id=s.id) AS stored FROM roster_snapshots s WHERE s.id=(${latest})`);
}

export function guildRosterStatements(env:Env, options:{officer:boolean; search?:string; offset?:number; account?:string; directory?:DirectoryQuery}) {
  const d=options.directory, account=options.account!==undefined;
  const args:(string|number)[]=[options.account ?? likeArg(normalizeCharacter(options.search ?? ''), true), ROSTER_PAGE_SIZE+1, options.offset ?? 0];
  if (!account) {
    if (!d) throw Error('directory filters missing');
    args.push(d.rank);
    if (options.officer) args.push(d.className,d.at,d.cutoff,d.lineage.nativePolicy,d.lineage.canonicalPolicy);
  }
  return [rosterSnapshotStatement(env),env.DB.prepare(guildRosterRowsSql(options.officer,account,d?.sort)).bind(...args)];
}

function readRosterSource(launch:ReturnType<typeof captureLaunchVerification>, result:D1Result|undefined) {
  const snapshot=result?.results[0] as Snapshot|undefined;
  if (launch.mode!=='members-only'||!launch.scope||!launch.current()||!snapshot||snapshot.complete!==1||snapshot.trusted!==1||
      !Number.isSafeInteger(snapshot.exported_at)||snapshot.exported_at<=0||snapshot.exported_at>now()+5||
      !Number.isSafeInteger(snapshot.stored)||snapshot.stored<1||snapshot.stored!==snapshot.member_count||
      !nativeMembershipSourceMatches(snapshot.source,launch.scope.guild,launch.scope.realm)) return null;
  return {guild:canonicalOlympusGuildName(launch.scope.guild), realm:launch.scope.realm, asOf:snapshot.exported_at};
}

export function readRosterResult(launch:ReturnType<typeof captureLaunchVerification>, results:D1Result[], linksCutoff=0) {
  const source=readRosterSource(launch,results[0]);
  if (!source) return null;
  const rows=results[1]!.results as (RosterRow & {matched?:number; ranks?:string})[];
  const summary=rows[0];
  const stale=source.asOf<Math.max(linksCutoff,now()-3600) || source.asOf>now();
  const members=rows.slice(0,ROSTER_PAGE_SIZE).filter(row=>row.name!=null).map(({matched,ranks,...member})=>{
    if (stale && member.verification) member.verification='unknown';
    if (member.firstSeen!=null && (member.firstSeen<1 || member.firstSeen>source.asOf)) member.firstSeen=null;
    return member;
  });
  return {...source,members,more:rows.length>ROSTER_PAGE_SIZE,
    ...(summary?.ranks ? {ranks:JSON.parse(summary.ranks),matched:summary.matched,pageSize:ROSTER_PAGE_SIZE} : {})};
}

/** Current membership is independently checked for Discord profiles and for any
 * elevated site response. A departed or screening-pending user has no reader role. */
export async function liveRosterReader(env:Env,viewer:string):Promise<'basic'|'officer'|null> {
  if (!/^\d{17,20}$/.test(viewer)||!env.DISCORD_BOT_TOKEN||!env.GUILD_ID||env.GUILD_ID!==env.SITE_GUILD_ID) return null;
  try {
    const member=await rest<{user?:{id?:string;bot?:boolean};pending?:boolean;roles?:unknown}>(env,'GET',`/guilds/${env.GUILD_ID}/members/${viewer}`,undefined,1);
    if (member?.user?.id!==viewer || (member.user.bot!==undefined && member.user.bot!==false) ||
      (member.pending!==undefined && member.pending!==false) || !Array.isArray(member.roles) ||
      !member.roles.every(role=>typeof role==='string' && /^\d{17,20}$/.test(role))) return null;
    return member.roles.some(role=>officerRoles(env).includes(role)) ? 'officer' : 'basic';
  } catch { return null; }
}

export async function guildRosterDirectory(request:Request,env:Env,ctx:CommunityContext):Promise<Response> {
  if (!ctx.capabilities.applicantWrite || !ctx.subject) return refusal(env,request,'applicantWrite');
  const denied=()=>apiJson({error:'roster_unavailable'},403);
  if (ctx.facts.banned) return denied();
  const params=new URL(request.url).searchParams;
  const guild=canonicalOlympusGuildName(params.get('guild') ?? 'OLYMPUS PRIME');
  const search=params.get('search') ?? '', page=params.get('page') ?? '1';
  if (!guild || search.length>80 || !/^[1-9]\d{0,2}$/.test(page)) return apiJson({error:'invalid_roster_filter'},400);
  const launch=captureLaunchVerification(env), viewer=ctx.subject.discordId;
  const wantsDetail=params.get('detail')==='officer';
  const role=wantsDetail ? await liveRosterReader(env,viewer) : 'basic';
  if (!role) return denied();
  const officer=role==='officer';
  const sort=params.get('sort')??'name',rank=params.get('rank')??'', className=officer?(params.get('class')??'').toUpperCase():'';
  if (rank.length>80 || className.length>40 || !['name','reverse','rank','level','away'].includes(sort))
    return apiJson({error:'invalid_roster_filter'},400);
  const directory={sort,rank,className,at:now(),cutoff:linksNotBefore(env),lineage:captureRosterLineage275(env,launch)};
  const primeConfigured=launch.mode==='members-only' && !!launch.scope && canonicalOlympusGuildName(launch.scope.guild)===FLAGSHIP_GUILD_NAME;
  const scoped=primeConfigured && guild===FLAGSHIP_GUILD_NAME;
  // The native installation authenticates a single flagship scope. Branch
  // labels and aggregate counts cannot supply named roster rows.
  const statements=[rosterReaderProbe(env,viewer),...(scoped ? guildRosterStatements(env,{officer,search,directory,offset:(Number(page)-1)*ROSTER_PAGE_SIZE})
    : primeConfigured ? [rosterSnapshotStatement(env)] : [])];
  const read=await admittedRead(env,ctx,'applicantWrite',statements);
  if (read===FENCE_REFUSED) return refusal(env,request,'applicantWrite');
  if (!launch.current() || !rosterReaderAllowed(read[0])) return denied();
  // Repeat the D1 read after the officer lookup to include concurrent privacy changes.
  let final=read;
  if (officer) {
    if (await liveRosterReader(env,viewer)!=='officer') return denied();
    const refreshed=await admittedRead(env,ctx,'applicantWrite',statements);
    if (refreshed===FENCE_REFUSED || !launch.current() || !rosterReaderAllowed(refreshed[0])) return denied();
    final=refreshed;
  }
  if (officer && (!directory.lineage.current() || linksNotBefore(env)!==directory.cutoff || now()<directory.at)) return denied();
  const roster=scoped ? readRosterResult(launch,final.slice(1),directory.cutoff) : null;
  const primeAvailable=scoped ? !!roster : primeConfigured && !!readRosterSource(launch,final[1]);
  const sources=OLYMPUS_GUILD_NAMES.map(name=>({guild:name,status:name===FLAGSHIP_GUILD_NAME
    ? (primeAvailable ? 'available' : 'awaiting-roster') : 'pending-source'}));
  return apiJson({guilds:OLYMPUS_GUILD_NAMES,guild,officer,sources,roster});
}
