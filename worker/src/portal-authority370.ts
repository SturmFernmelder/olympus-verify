import { rest } from './discord';
import type { Env } from './env';
import { OLYMPUS_FOREVER_ID, validForeverInstall, holdsForeverQuarantine338 } from './forever-discord';

// Named human offices in Forever, read back 14 Dec 2026. Bot hierarchy,
// quarantine and cosmetic roles above an office never confer authority.
const leadership = new Set([
  '1578862258421764271', // The King
  '1578862258421764270', // King's Steward
  '1578862258421764268', // King's Hands
  '1578862258413641928', // High Council
]);
const officers = new Set([
  '1578862258421764269', // Treasurer of Olympus
  '1578866231862100128', // Head Moderator
  '1578862258413641927', // Discord Moderator
  '1578866270017822760', // Infrastructure Admin
  '1578862258501460035', // Guild Officer
]);
const none = () => ({ officer:false, council:false, raidLeader:false });
export function portalRoles370(roles:readonly string[]) {
  if (!Array.isArray(roles) || !roles.every(r=>typeof r==='string' && /^\d{17,20}$/.test(r)) || holdsForeverQuarantine338(roles)) return none();
  const senior = roles.some(r=>leadership.has(r));
  return {
    officer: senior || roles.some(r=>officers.has(r)),
    council: senior || roles.includes('1579150288793636955'), // Sub-Guild High Council
    raidLeader: roles.includes('1578862258501460034') || roles.includes('1579626637950062642'),
  };
}

export async function portalAuthority370(env:Env,id:string) {
  if (!validForeverInstall(env) || !/^\d{17,20}$/.test(id)) return none();
  try {
    const member=await rest<{user?:{id:string;bot?:boolean};roles:string[];pending?:boolean;communication_disabled_until?:string|null}>(
      env,'GET','/guilds/'+OLYMPUS_FOREVER_ID+'/members/'+id,undefined,1);
    const until=member?.communication_disabled_until;
    if (member?.user?.id!==id || member.user.bot || member.pending ||
        (until!=null && !(Date.parse(until)<=Date.now()))) return none();
    return portalRoles370(member.roles);
  } catch { return none(); }
}
