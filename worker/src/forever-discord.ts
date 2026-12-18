import type { Env } from './env';
import type { Interaction } from './discord';

export const ASMONGOLD_ID = '236932545793490944';
export const OLYMPUS_FOREVER_ID = '1578862258392408185';
export const FOREVER_RAID_CHANNEL = '1578863624179548270';
export const FOREVER_RAID_SIGNUPS = '1578862259348832438';
export const foreverRaidForumLink332=(actorGuild:string,interactionGuild:string|undefined)=>
  actorGuild===OLYMPUS_FOREVER_ID&&interactionGuild===OLYMPUS_FOREVER_ID?
    'https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+FOREVER_RAID_SIGNUPS:null;
export const VERIFY_APP_ID = '1550176895671341076';
// The Forever moderators' explicit installation hold is independent of Discord permission bits.
const FOREVER_QUARANTINE_ROLE_ID='1579159787281850475';
export const holdsForeverQuarantine338=(roles:readonly string[]):boolean=>roles.includes(FOREVER_QUARANTINE_ROLE_ID);
export const quarantineMessage338='Olympus Verify holds the Quarantine role in Olympus Forever. Ask the Forever moderators to review the incident in their server audit log.';

export function isRaidInteraction(i: Interaction): boolean {
  if (i.type === 2 || i.type === 4) return i.data?.name === 'raid' || i.data?.name === 'event';
  return /^(?:r222|raid219|raid):/.test(i.data?.custom_id ?? '');
}

export const FOREVER_ANNOUNCEMENTS392 = '1578862259348832431';
export const FOREVER_NICKNAME392 = 'forever:nickname:392';
export function isForeverNickname392(i:Interaction):boolean {
  const id=i.data?.custom_id;
  return i.type===3 && id===FOREVER_NICKNAME392 ||
    i.type===5 && typeof id==='string' && id.startsWith(FOREVER_NICKNAME392+':');
}

/** Forever's own nickname form (.392) is independent of raid enrollment.
 * Verification and officer commands retain their original guild. */
export function interactionVenueAllowed(env:Env,i:Interaction):boolean {
  if(i.type===1)return true;
  if(isForeverNickname392(i))return validForeverInstall(env) && i.guild_id===OLYMPUS_FOREVER_ID;
  const source=env.SITE_GUILD_ID||env.GUILD_ID;
  if(source && i.guild_id===source)return true;
  return validForeverInstall(env) && foreverRaidMode(env) && i.guild_id===OLYMPUS_FOREVER_ID && isRaidInteraction(i);
}

export function foreverRaidMode(env: Env): boolean {
  return env.FOREVER_RAID_CHANNEL_ID !== undefined;
}

export function validForeverInstall(env: Env): boolean {
  return env.GUILD_ID === ASMONGOLD_ID && env.SITE_GUILD_ID === ASMONGOLD_ID && env.DISCORD_APP_ID === VERIFY_APP_ID;
}
