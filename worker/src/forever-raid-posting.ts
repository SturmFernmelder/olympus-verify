import type { Env } from './env';
import { DiscordError, rest } from './discord';
import { discordCommandOwner225 } from './discord-command-owner225';
import { FOREVER_RAID_CHANNEL, OLYMPUS_FOREVER_ID, VERIFY_APP_ID, validForeverInstall } from './forever-discord';

const botRole = '1580569808502792376';
const send = 2048n;
const view = 1024n;
const key = 'forever:announcement-posting:one-time:v1';
const roomPath = '/channels/' + FOREVER_RAID_CHANNEL;
type Overwrite = { id: string; type: number; allow: string; deny: string };

async function readOverwrites(env: Env): Promise<Overwrite[]> {
  const room = await rest<{id:string; guild_id:string; type:number; permission_overwrites:Overwrite[]}>(env,'GET',roomPath,undefined,1);
  if (room?.id !== FOREVER_RAID_CHANNEL || room.guild_id !== OLYMPUS_FOREVER_ID || room.type !== 5 ||
      !Array.isArray(room.permission_overwrites)) throw Error('unexpected channel');
  const rows = room.permission_overwrites;
  if (!rows.every(r => r && /^\d{17,20}$/.test(r.id) && (r.type === 0 || r.type === 1) &&
      typeof r.allow === 'string' && typeof r.deny === 'string' && /^\d{1,20}$/.test(r.allow) && /^\d{1,20}$/.test(r.deny)) ||
      new Set(rows.map(r=>r.id)).size !== rows.length) throw Error('invalid overwrites');
  const everyone=rows.find(r=>r.id === OLYMPUS_FOREVER_ID && r.type === 0);
  if (!everyone || !(BigInt(everyone.allow)&view) || (BigInt(everyone.deny)&view) ||
      !(BigInt(everyone.deny)&send) || (BigInt(everyone.allow)&send)) throw Error('unexpected channel defaults');
  return rows;
}
function others(rows:Overwrite[]) {
  return rows.filter(r=>r.id !== botRole).map(r=>[r.id,r.type,r.allow,r.deny].join('/')).sort().join(',');
}
function current(rows:Overwrite[]) {
  const mine = rows.find(r=>r.id === botRole);
  if (!mine) return 'absent';
  if (mine.type !== 0 || mine.deny !== '0') return 'changed';
  return mine.allow === '2048' ? 'allowed' : mine.allow === '0' ? 'neutral' : 'changed';
}
/** The installation's one-time channel grant. No caller supplies a role, channel or bit mask.
 * A later moderator edit takes precedence. An uncertain sent write is observed, never redispatched. */
export async function enableRaidPosting(env:Env, actor:string, guild:string):Promise<string> {
  if (!discordCommandOwner225(env,actor,guild) || !validForeverInstall(env) || env.FOREVER_RAID_CHANNEL_ID !== FOREVER_RAID_CHANNEL)
    return 'Only the installed Olympus owner can set up this channel.';
  const ready = 'Discord confirms Send Messages is allowed for the Olympus Verify role in #raid-announcements.';
  const held = 'Posting setup is held. Check the Olympus Verify role in #raid-announcements → Edit Channel → Permissions.';
  try {
    const [member,roles,rows]=await Promise.all([
      rest<{user:{id:string;bot:boolean};roles:string[];pending?:boolean}>(env,'GET','/guilds/'+OLYMPUS_FOREVER_ID+'/members/'+VERIFY_APP_ID,undefined,1),
      rest<{id:string;managed:boolean;tags?:{bot_id?:string}}[]>(env,'GET','/guilds/'+OLYMPUS_FOREVER_ID+'/roles',undefined,1),
      readOverwrites(env)
    ]);
    if (member?.user?.id !== VERIFY_APP_ID || member.user.bot !== true || member.pending || !Array.isArray(member.roles) || !member.roles.includes(botRole) ||
        !Array.isArray(roles) || !roles.some(r=>r.id === botRole && r.managed === true && r.tags?.bot_id === VERIFY_APP_ID)) return held;
    const state=current(rows);
    if (state === 'changed') return held;
    if (state === 'allowed') {
      await env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())').bind(key,'observed').run();
      return ready;
    }
    const ticket=crypto.randomUUID();
    const claim=await env.DB.prepare('INSERT OR IGNORE INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch()) RETURNING key').bind(key,ticket).first();
    if (!claim) return 'A posting setup was already attempted. Inspect the current channel overwrite before making another change.';
    const release=()=>env.DB.prepare('DELETE FROM site_settings WHERE key=? AND value=?').bind(key,ticket).run();
    let fresh:Overwrite[];
    try { fresh=await readOverwrites(env); }
    catch { await release();return held; }
    if(current(fresh)!==state || others(fresh)!==others(rows)){await release();return held;}
    try {
      await rest(env,'PUT',roomPath+'/permissions/'+botRole,{type:0,allow:'2048',deny:'0'},1,'Owner-approved raid announcement posting');
    } catch(error) {
      if(error instanceof DiscordError && [400,401,403,429].includes(error.status)){
        await release();
        return error.status===403?'Discord refused the role overwrite. A Forever moderator can allow Send Messages for Olympus Verify in #raid-announcements.':held;
      }
      // A missing reply may follow an accepted update. Inspect Discord below.
    }
    const confirmed=await readOverwrites(env);
    return current(confirmed)==='allowed' && others(confirmed)===others(rows) ? ready : held;
  } catch { return held; }
}
