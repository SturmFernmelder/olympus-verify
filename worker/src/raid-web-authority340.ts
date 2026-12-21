import type { Env } from './env';
import type { GuildActor219 } from './guild-command-authority219';
import { captureCommunitySubject, type CommunityContext } from './community-context';
import { now } from './db';
import {b64u} from './site-core';
import { FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID,validForeverInstall } from './forever-discord';

const webWitnesses = new WeakMap<GuildActor219,{ env:Env; check:()=>void }>();

/** A domain-service witness for this website request. It grants no signed interaction authority. */
export async function captureWebRaidPlanner340(env:Env, ctx:CommunityContext):Promise<GuildActor219> {
  const subject=ctx.subject;
  if(!validForeverInstall(env)||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL||!ctx.features.has('events')||
     !ctx.capabilities.confirmedGuildData||!subject) throw Error('This raid planner requires a current verified Olympus member.');
  const captured=captureCommunitySubject(subject);
  const check=()=>{
    captured.check();
    if(ctx.subject!==subject||subject.expiresAt<=now()) throw Error('Sign in again to open the raid planner.');
  };
  check();
  const member=await (await import('./forever-raid-account')).currentRaidParticipant338(env,subject.discordId);
  if(!member) throw Error('Join Olympus Forever and confirm your guild membership before opening the raid planner.');
  check();
  const actor:GuildActor219=Object.freeze({id:subject.discordId,birth:subject.accountIncarnation,
    version:subject.sessionVersion,generation:subject.privacyGeneration,deadline:Math.min(subject.expiresAt,now()+180),
    guild:OLYMPUS_FOREVER_ID,verification:'character'});
  webWitnesses.set(actor,{env,check});
  return actor;
}
export async function webPlannerScope340(env:Env,actor:GuildActor219){
 if(!originalWebRaidPlanner340(env,actor))throw Error('Open your signed-in planner.');
 return plannerScope(actor.guild,actor.id,actor.birth,actor.generation);
}
// A form binding for the broader website audience. This cannot create a raid actor.
export function weeklyViewer394(ctx:CommunityContext){
 const {subject}=captureCommunitySubject(ctx.subject!);
 return plannerScope(OLYMPUS_FOREVER_ID,subject.discordId,subject.accountIncarnation,subject.privacyGeneration);
}
// A public poll form cannot submit or restore a private pilot draft.
export function titanViewer404(ctx:CommunityContext){
 const {subject}=captureCommunitySubject(ctx.subject!);
 return plannerScope('titan404/'+OLYMPUS_FOREVER_ID,subject.discordId,subject.accountIncarnation,subject.privacyGeneration);
}
async function plannerScope(guild:string,id:string,birth:string,generation:string|null){
 const identity=new TextEncoder().encode(JSON.stringify(['web-raid-draft-scope',guild,id,birth,generation]));
 return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',identity))).slice(0,22);
}
/** Stable per-account creation key, including across cookie signing-key rotation. */
export async function browserEventId340(env:Env,actor:GuildActor219,operation:string){
 if(!originalWebRaidPlanner340(env,actor)||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(operation))throw Error('Open the current scheduling form.');
 const bytes=new TextEncoder().encode(JSON.stringify(['web-raid-planner',actor.guild,actor.id,actor.birth,operation]));
 return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).slice(0,22);
}
export function originalWebRaidPlanner340(env:Env,actor:GuildActor219):boolean {
  const original=webWitnesses.get(actor);
  if(!original)return false;
  if(original.env!==env)throw Error('The original website raid session is unavailable.');
  original.check();
  return true;
}
