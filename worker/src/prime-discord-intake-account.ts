import { now } from './db';
import type { Interaction } from './discord';
import type { Env } from './env';
import { privacyGenerationFenceSql, privacySubjectKey } from './privacy-serving-authority';
import { applicationEditToken219, APPLICATION_EDIT_FIELDS_219 } from './application-edit219';
import type { AppRow } from './site-core';
import { snowflakeTime } from './site-data';
import { guildReaderUnavailableSql } from './guild-roster-directory';
import type { ApplicationWriteReceipt } from './site-api';

export interface PrimeApplicant {
  id: string;
  generation: string | null;
  incarnation: string | null;
  marker: string;
  editToken: string | null;
  application: AppRow | null;
  open: boolean;
}

// A guild interaction proves present membership. Discord supplies pending=true until screening is finished.
// Read the application and its originating account in the same D1 snapshot without projecting any moderator note.
export async function primeApplicant(env: Env, i: Interaction): Promise<PrimeApplicant | null> {
  const member = i.member as (Interaction['member'] & {pending?: boolean}) | undefined;
  const id = member?.user?.id;
  if (i.guild_id !== env.GUILD_ID || i.guild_id !== env.SITE_GUILD_ID || !id || !/^\d{17,20}$/.test(id) ||
      (member?.pending !== undefined && member.pending !== false) || (member?.user as {bot?: boolean}).bot ||
      !member?.user.username || !env.COOKIE_SECRET) return null;
  const marker = await privacySubjectKey(env,id);
  const row = await env.DB.prepare(`SELECT u.account_incarnation AS incarnation, s.generation, a.discord_id,
    ${APPLICATION_EDIT_FIELDS_219.map(key=>'a.'+key).join(',')},
    COALESCE((SELECT value FROM site_settings WHERE key='applicationsOpen'),'1') IN ('1','true') AS applications_open
    FROM (SELECT ?1 AS id) actor LEFT JOIN site_users u ON u.discord_id=actor.id
    LEFT JOIN privacy_subjects s ON s.subject_id=actor.id LEFT JOIN site_applications a ON a.discord_id=actor.id
    WHERE NOT (${guildReaderUnavailableSql('actor.id')})
      AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key=?2 AND retain_until>unixepoch())`)
    .bind(id,marker).first<AppRow & {incarnation:string|null;generation:string|null;applications_open:number}>();
  if (!row || row.discord_id && !row.incarnation) return null;
  const application = row.discord_id ? row : null;
  return {id,marker,generation:row.generation,incarnation:row.incarnation,application,open:row.applications_open === 1,
    editToken:application ? await applicationEditToken219(application) : null};
}

/** The shared website save supplies its precise, original application CAS. The Discord account and privacy guards,
 * optional first enrollment, original application write and audit form one transaction. Any miss rolls back all of it.
 * This creates neither a site session nor a verification link. Retired subjects must use the normal OAuth lifecycle. */
export function primeApplicationReceipt(env:Env,i:Interaction,original:PrimeApplicant): ApplicationWriteReceipt {
  const member = i.member!;
  return {async commit(statement,action) {
    const time = now();
    const guard = env.DB.prepare(`SELECT CASE WHEN ${privacyGenerationFenceSql(1,2)}
      AND ((?3 IS NULL AND NOT EXISTS(SELECT 1 FROM site_users WHERE discord_id=?1))
        OR EXISTS(SELECT 1 FROM site_users WHERE discord_id=?1 AND account_incarnation=?3 AND denied=0))
      AND NOT (${guildReaderUnavailableSql('?1')})
      AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key=?4 AND retain_until>unixepoch())
      THEN 1 ELSE json_extract('original_prime_application_changed','$') END`)
      .bind(original.id,original.generation,original.incarnation,original.marker);
    const plan = [guard];
    if (!original.generation) {
      plan.push(env.DB.prepare(`INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)
        VALUES(?1,lower(hex(randomblob(16))),'active',1,?2,?2)`).bind(original.id,time));
    }
    if (!original.incarnation) {
      const joinedAt = Date.parse((member as {joined_at?:string}).joined_at ?? '');
      const sessionVersion = 2 + crypto.getRandomValues(new Uint32Array(1))[0]!;
      plan.push(env.DB.prepare(`INSERT INTO site_users(discord_id,username,global_name,nick,account_created,server_joined,
        first_login,last_login,checked_at,in_server,session_version) VALUES(?1,?2,?3,?4,?5,?6,?7,?7,?7,1,?8)`)
        .bind(original.id,member.user.username.slice(0,64),member.user.global_name?.slice(0,64)??null,
          member.nick?.slice(0,64)??null,snowflakeTime(original.id),Number.isFinite(joinedAt)?Math.floor(joinedAt/1000):null,time,sessionVersion));
    } else {
      plan.push(env.DB.prepare('UPDATE site_users SET checked_at=?2,in_server=1 WHERE discord_id=?1 AND account_incarnation=?3 AND denied=0')
        .bind(original.id,time,original.incarnation));
    }
    const resultIndex = plan.length;
    plan.push(statement, env.DB.prepare("SELECT CASE WHEN changes()=1 THEN 1 ELSE json_extract('original_prime_application_changed','$') END"),
      env.DB.prepare("INSERT INTO audit(ts,actor,action,details) VALUES(?1,?2,?3,?4)").bind(time,original.id,action,'{"position":"member","source":"discord"}'));
    const result = await env.DB.batch(plan);
    return result[resultIndex]!;
  }};
}
