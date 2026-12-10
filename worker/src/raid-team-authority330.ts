/** Both entry points run the same team ledger. A Discord interaction carries its own
 * original witness. Only the website branch accepts a signed browser session. */
import type { Env } from './env';
import { originalWebRaidPlanner340 } from './raid-web-authority340';
import { admitted, admittedRead, communityFeatures, fenceSql, FENCE_REFUSED, refusal, type CommunityContext, type CommunitySubject } from './community-context';
import { currentGuildActor219,guildActorBatch219, type GuildActor219 } from './guild-command-authority219';
import { apiJson } from './site-core';

interface DiscordRaidContext {
  readonly actor: GuildActor219;
  readonly subject: Readonly<Omit<CommunitySubject, 'originalSession'>>;
  readonly capabilities: {readonly confirmedGuildData: true};
  readonly features: ReturnType<typeof communityFeatures>;
}
export type RaidTeamContext = CommunityContext | DiscordRaidContext;
const originalDiscordContexts=new WeakMap<DiscordRaidContext,Env>();
export async function originalRaidControl330(env:Env,ctx:RaidTeamContext) {
  return 'actor' in ctx && originalDiscordContexts.get(ctx)===env && ctx.subject.expiresAt>Math.floor(Date.now()/1000) && await currentGuildActor219(env,ctx.actor);
}

export function discordRaidContext(env: Env, actor: GuildActor219, until: number): DiscordRaidContext {
  if (originalWebRaidPlanner340(env,actor) || !Number.isSafeInteger(until) || until > actor.deadline) throw Error('Open the raid hub again.');
  const ctx=Object.freeze({actor, subject: Object.freeze({discordId:actor.id, privacyGeneration:actor.generation,
    accountIncarnation:actor.birth, sessionVersion:actor.version, expiresAt:until}),
    capabilities: Object.freeze({confirmedGuildData:true as const}), features:communityFeatures(env)});
  originalDiscordContexts.set(ctx,env);
  return ctx;
}

async function discordBatch(env:Env, ctx:DiscordRaidContext, statements:D1PreparedStatement[]) {
  if(originalDiscordContexts.get(ctx)!==env)throw Error('Open the original raid control again.');
  const s=ctx.subject;
  const guard=fenceSql('confirmedGuildData',1,2,3,s.privacyGeneration,s.accountIncarnation);
  // The guild witness may admit an owner without a character for other commands.
  // Private team data always needs an actual current guild character as on the website.
  const probe=env.DB.prepare(`SELECT CASE WHEN ${guard} THEN 1 ELSE json_extract('raid_access_expired','$') END admitted`)
    .bind(s.discordId,s.sessionVersion,s.expiresAt);
  return (await guildActorBatch219(env,ctx.actor,[probe,...statements])).slice(1);
}

export function teamRead(env:Env,ctx:RaidTeamContext,cap:'confirmedGuildData',statements:D1PreparedStatement[]) {
  return 'actor' in ctx ? discordBatch(env,ctx,statements) : admittedRead(env,ctx,cap,statements);
}
export async function teamWrite(env:Env,ctx:RaidTeamContext,statements:D1PreparedStatement[]) {
  if (!('actor' in ctx)) return admitted(env,ctx,statements);
  const result=await discordBatch(env,ctx,statements);
  return result[0]?.meta.changes ? result : FENCE_REFUSED;
}
export function teamRefusal(env:Env,request:Request,cap:'confirmedGuildData',ctx:RaidTeamContext) {
  return 'actor' in ctx ? apiJson({error:'team_changed', message:'Open this team again to check its current details.'},409) : refusal(env,request,cap);
}
