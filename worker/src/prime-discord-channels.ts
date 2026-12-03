import { DiscordError, rest } from './discord';
import { officerRoles, type Env } from './env';
import { now } from './db';

const GUILD = '236932545793490944';
const ANNOUNCEMENTS = '1554265182379839669';
const LOBBY = '1554264786055987200';
const VIEW = 1n << 10n, SEND = 1n << 11n, HISTORY = 1n << 16n, PIN = 1n << 51n;
const THREAD_WRITES = (1n << 35n) | (1n << 36n) | (1n << 38n);
const names = { applicant: 'prime-applications', review: 'prime-application-review' } as const;
// The owner approved these names for the two original Discord channels (3 December 2026).
const decorated = {
  applicant: { id:'1578158756397719562', name:'📋prime-applications' },
  review: { id:'1578158761640468621', name:'🔍prime-application-review' },
} as const;
// Stable Asmongold role IDs, documented in member-experience154-integration-review.txt.
const moderationRoles = new Map([
  ['1313930158406766674', 'Muted'],
  ['1399774654893133864', 'Quarantine'],
]);
type Lane = keyof typeof names;
type Overwrite = { id: string; type: number; allow: string; deny: string };
type Channel = { id: string; guild_id: string; type: number; name: string; parent_id: string | null; topic?: string | null; permission_overwrites: Overwrite[] };
type Button = { type: number; style: number; label: string; custom_id: string };
type Message = { id: string; channel_id: string; author: {id:string;bot?:boolean}; webhook_id?: string; pinned: boolean; content: string; components?: {type:number;components?:Button[]}[] };
type Binding = { intro_key: string; parent_id: string; channel_id: string; message_id: string; hash: string };
type DiscordApi = <T>(method: string, path: string, body?: unknown) => Promise<T>;
/** Contains operator-facing setup guidance only. Raw provider messages never enter the owner response. */
export class PrimeChannelSetupError extends Error {}
function setupError(error: unknown, action: string) {
  if (error instanceof DiscordError && [401,403].includes(error.status)) {
    return new PrimeChannelSetupError('Discord refused permission to ' + action + '. Check the bot’s channel and pin permissions, then rerun setup.');
  }
  if (error instanceof DiscordError && error.status === 429) {
    return new PrimeChannelSetupError('Discord rate-limited the request to ' + action + '. Wait briefly and rerun setup to check the saved progress.');
  }
  return new PrimeChannelSetupError('Could not confirm the request to ' + action + '. Rerun setup to reconcile the saved progress with Discord.');
}
const snow = (id: unknown): id is string => typeof id === 'string' && /^\d{17,20}$/.test(id);
const lanes: Lane[] = ['applicant', 'review'];
function exactConfiguredChannel(config:string|undefined, key:string, id:string) {
  const entries = (config ?? '').split(',').map(entry => entry.split('=').map(value => value.trim())).filter(([name]) => name === key);
  return entries.length === 1 && entries[0].length === 2 && entries[0][1] === id;
}
const reviewText = 'Review applications to join OLYMPUS PRIME. Open the private queue, read an application, and record your decision. You can also review applications on the officer site: <https://olympus.roachcouncil.com/#/prime-applications>.';
const applicantText = 'Apply to join OLYMPUS PRIME. Choose **Apply to OLYMPUS PRIME** and enter your character details in the private form. Choose **My application** to see the decision. Please keep personal details out of channel chat.';
const buttons: Record<Lane, Button[]> = {
  applicant: [
    {type:2, style:1, label:'Apply to OLYMPUS PRIME', custom_id:'primeapp:apply'},
    {type:2, style:2, label:'My application', custom_id:'primeapp:status'},
  ],
  review: [{type:2, style:1, label:'Review applications', custom_id:'primeapp:queue'}],
};

export function primeReviewRoles(env: Env): string[] {
  const roles = [...new Set([env.ROLE_MODERATOR, ...officerRoles(env)])];
  if (env.GUILD_ID !== GUILD || !snow(env.ROLE_MODERATOR) || roles.some(id => !snow(id) || id === GUILD)) return [];
  return roles;
}

async function bindings(env: Env): Promise<Binding[]> {
  const result = await env.DB.prepare('SELECT intro_key,parent_id,channel_id,message_id,hash FROM intro_posts WHERE guild_id=?1 AND intro_key IN (?2,?3)')
    .bind(GUILD, names.applicant, names.review).all<Binding>();
  return result.results;
}

export async function readPrimeDiscordChannels(env: Env): Promise<{applicant:string;review:string} | null> {
  if (env.GUILD_ID !== GUILD) return null;
  const stored = await bindings(env);
  const channel = (lane: Lane) => stored.find(row => row.intro_key === names[lane] && snow(row.channel_id) && snow(row.message_id) && /^pinned:[a-f0-9]{24}$/.test(row.hash))?.channel_id;
  const applicant = channel('applicant'), review = channel('review');
  return applicant && review && applicant !== review ? {applicant, review} : null;
}

function permissions(env: Env, lane: Lane): Overwrite[] {
  const row = (id:string, type:number, allow:bigint, deny=0n) => ({id,type,allow:String(allow),deny:String(deny)});
  return [
    lane === 'applicant' ? row(GUILD, 0, VIEW | HISTORY, SEND | THREAD_WRITES) : row(GUILD, 0, 0n, VIEW),
    ...(lane === 'review' ? primeReviewRoles(env).map(id => row(id, 0, VIEW | HISTORY | SEND)) : []),
    row(env.DISCORD_APP_ID, 1, VIEW | HISTORY | SEND | PIN),
  ];
}

function overwriteKey(rows: Overwrite[]): string {
  if (!Array.isArray(rows)) throw new PrimeChannelSetupError('Discord omitted channel permissions.');
  return JSON.stringify(rows.map(r => [r.id,r.type,r.allow,r.deny]).sort((a,b) => String(a[0]).localeCompare(String(b[0]))));
}

function topic(lane: Lane, key: string) {
  const label = lane === 'applicant' ? 'Apply to join OLYMPUS PRIME or check your application.' : 'Private OLYMPUS PRIME application review.';
  return label + ' • Olympus panel ' + key;
}

function validMask(value: unknown): value is string {
  return typeof value === 'string' && /^(0|[1-9]\d{0,19})$/.test(value) && BigInt(value) <= 0xffffffffffffffffn;
}

function matchingChannels(channels: Channel[], lane: Lane) {
  return channels.filter(channel => channel.name === names[lane] || channel.name === decorated[lane].name);
}

function checkChannel(env: Env, lane: Lane, channel: Channel, parent: string, binding: Binding, liveModeration: ReadonlyMap<string,string>) {
  function fail(reason: string): never {
    throw new PrimeChannelSetupError('#' + names[lane] + ': ' + reason + '. Inspect the channel before continuing.');
  }
  const original = decorated[lane];
  const approvedName = channel.name === names[lane] ||
    (channel.name === original.name && channel.id === original.id && binding.channel_id === original.id);
  if (!snow(channel.id) || channel.guild_id !== GUILD || channel.type !== 0 || !approvedName) fail('unexpected channel identity or type');
  if (channel.parent_id !== parent) fail('parent category changed');
  if (channel.topic !== topic(lane,bindingKey(binding))) fail('topic or saved panel marker changed');
  if (!Array.isArray(channel.permission_overwrites)) fail('Discord omitted the permission overwrites');

  const required = new Map(permissions(env,lane).map(row => [row.id,row]));
  const describe = (id:string) => id === GUILD ? '@everyone' : id === env.DISCORD_APP_ID ? 'the bot' : 'reviewer role ' + id;
  const seen = new Set<string>();
  for (const row of channel.permission_overwrites) {
    if (!row || !snow(row.id) || (row.type !== 0 && row.type !== 1) || !validMask(row.allow) || !validMask(row.deny)) fail('malformed permission overwrite');
    if (seen.has(row.id)) fail('duplicate permission overwrite');
    seen.add(row.id);
    const expected = required.get(row.id);
    if (expected) {
      if (row.type !== expected.type || row.allow !== expected.allow || row.deny !== expected.deny) fail('required permissions changed for ' + describe(row.id));
      required.delete(row.id);
      continue;
    }
    if (row.type !== 0) fail('unexpected member-specific permission overwrite');
    const role = liveModeration.get(row.id);
    if (!role) fail('unexpected role overwrite for ' + row.id);
    if (row.allow !== '0') fail(role + ' overwrite grants a permission');
    if (row.deny === '0') fail(role + ' overwrite has no restriction');
  }
  for (const id of required.keys()) fail('missing required permissions for ' + describe(id));
}

function ownsPanel(env: Env, lane: Lane, channel: string, msg: Message): boolean {
  const actionRow = msg.components?.[0], actual = actionRow?.components;
  return snow(msg.id) && msg.channel_id === channel && msg.author?.id === env.DISCORD_APP_ID && msg.author.bot === true && !msg.webhook_id &&
    msg.content === (lane === 'applicant' ? applicantText : reviewText) && msg.components?.length === 1 && actionRow?.type === 1 &&
    actual?.length === buttons[lane].length && actual.every((b,i) => b.type === 2 && b.custom_id === buttons[lane][i].custom_id &&
      b.style === buttons[lane][i].style && b.label === buttons[lane][i].label && !(b as Button & {disabled?:boolean}).disabled);
}

function confirmedRefusal(error: unknown) {
  if (!(error instanceof DiscordError) || ![400,401,403,404,429].includes(error.status)) return false;
  try {
    const body = JSON.parse(error.body);
    return typeof body.message === 'string' && (error.status === 429 ? Number.isFinite(body.retry_after) : Number.isInteger(body.code));
  } catch { return false; }
}

function bindingKey(row: Binding) {
  const match = /^(?:setup|pinned):([a-f0-9]{24})$/.exec(row.hash);
  if (!match) throw new PrimeChannelSetupError('This application channel binding requires inspection.');
  return match[1];
}

type PanelReadback = {channelId:string|null; messageId:string|null; pinned:boolean};
async function panel(env: Env, api: DiscordApi, lane: Lane, parent: string, existing: Channel | undefined,
  previous: Binding | undefined, apply: boolean, liveModeration: ReadonlyMap<string,string>): Promise<PanelReadback> {
  let record = previous;
  if (!record) {
    if (!apply) return {channelId:null,messageId:null,pinned:false};
    const token = crypto.randomUUID().replace(/-/g,'').slice(0,24);
    const claim = await env.DB.prepare("INSERT INTO intro_posts(guild_id,intro_key,parent_id,channel_id,message_id,hash,posted_at,updated_at) VALUES(?1,?2,?3,'','',?4,?5,?5) ON CONFLICT(guild_id,intro_key) DO NOTHING")
      .bind(GUILD,names[lane],parent,'setup:'+token,now()).run();
    if (claim.meta.changes !== 1) throw new PrimeChannelSetupError('Another request started this application channel. Run the readback again.');
    record = {intro_key:names[lane],parent_id:parent,channel_id:'',message_id:'',hash:'setup:'+token};
    try {
      existing = await api<Channel>('POST','/guilds/'+GUILD+'/channels',{
        type:0, name:names[lane], parent_id:parent, topic:topic(lane,token), permission_overwrites:permissions(env,lane),
      });
    } catch (error) {
      if (confirmedRefusal(error)) await env.DB.prepare("DELETE FROM intro_posts WHERE guild_id=?1 AND intro_key=?2 AND hash=?3 AND channel_id='' AND message_id=''").bind(GUILD,names[lane],record.hash).run();
      throw setupError(error,'create #' + names[lane]);
    }
  }
  if (!existing) throw new PrimeChannelSetupError('Discord has no matching #' + names[lane] + ' for its saved creation request. Check the original request before retrying.');
  const key = bindingKey(record);
  checkChannel(env,lane,existing,parent,record,liveModeration);
  const channelId = existing.id;
  if (record.channel_id && record.channel_id !== channelId) throw new PrimeChannelSetupError('The original channel ID differs from the channel found.');
  if (!record.channel_id && apply) {
    await env.DB.prepare("UPDATE intro_posts SET channel_id=?1,updated_at=?2 WHERE guild_id=?3 AND intro_key=?4 AND hash=?5 AND channel_id=''")
      .bind(channelId,now(),GUILD,names[lane],record.hash).run();
  }

  let msg: Message;
  if (snow(record.message_id)) {
    msg = await api<Message>('GET','/channels/'+channelId+'/messages/'+record.message_id);
    if (msg.id !== record.message_id) throw new PrimeChannelSetupError('Unexpected Discord panel message ID.');
  } else if (!apply && record.message_id === '') {
    return {channelId,messageId:null,pinned:false};
  } else {
    const claim = apply && record.message_id === '' && await env.DB.prepare("UPDATE intro_posts SET message_id='posting',updated_at=?1 WHERE guild_id=?2 AND intro_key=?3 AND channel_id=?4 AND message_id='' AND hash=?5")
      .bind(now(),GUILD,names[lane],channelId,record.hash).run();
    if (claim && claim.meta.changes === 1) {
      try {
        msg = await api<Message>('POST','/channels/'+channelId+'/messages',{
          content:lane === 'applicant' ? applicantText : reviewText, components:[{type:1,components:buttons[lane]}],
          allowed_mentions:{parse:[]}, nonce:key, enforce_nonce:true,
        });
      } catch (error) {
        if (confirmedRefusal(error)) await env.DB.prepare("UPDATE intro_posts SET message_id='' WHERE guild_id=?1 AND intro_key=?2 AND channel_id=?3 AND hash=?4 AND message_id='posting'").bind(GUILD,names[lane],channelId,record.hash).run();
        throw setupError(error,'post the panel in #' + names[lane]);
      }
    } else {
      const latest = await api<Message[]>('GET','/channels/'+channelId+'/messages?limit=100');
      const found = latest.filter(m => ownsPanel(env,lane,channelId,m));
      if (found.length !== 1) throw new PrimeChannelSetupError('No unique bot panel was recovered from Discord. Check previous delivery before posting again.');
      msg = found[0];
    }
  }
  if (!ownsPanel(env,lane,channelId,msg)) throw new PrimeChannelSetupError('The application panel author, channel, content or buttons do not match.');
  if (apply && !msg.pinned) {
    try { await api('PUT','/channels/'+channelId+'/messages/pins/'+msg.id); }
    catch (error) { throw setupError(error,'pin the panel in #' + names[lane]); }
  }
  if (apply) {
    const fresh = await api<Message>('GET','/channels/'+channelId+'/messages/'+msg.id);
    if (fresh.id !== msg.id || !fresh.pinned || !ownsPanel(env,lane,channelId,fresh)) throw new PrimeChannelSetupError('Discord did not confirm the pinned application panel.');
    await env.DB.prepare("UPDATE intro_posts SET message_id=?1,hash=?2,updated_at=?3 WHERE guild_id=?4 AND intro_key=?5 AND channel_id=?6 AND hash=?7 AND (message_id='posting' OR message_id=?1)")
      .bind(fresh.id,'pinned:'+key,now(),GUILD,names[lane],channelId,record.hash).run();
    msg = fresh;
  }
  return {channelId,messageId:msg.id,pinned:msg.pinned};
}

/** Configure only the two PRIME intake rooms and the existing guild announcement channel. */
export async function setupPrimeDiscordChannels(env: Env, apply: boolean, api: DiscordApi = (method,path,body) =>
  rest(env,method,path,body,1,'OLYMPUS PRIME application channel setup')) {
  if (env.GUILD_ID !== GUILD || env.INTROS_GUILD_ID !== GUILD || !exactConfiguredChannel(env.INTROS_CHANNELS,'guild-announcements',ANNOUNCEMENTS) ||
      !exactConfiguredChannel(env.INTROS_CHANNELS,'join-olympus',LOBBY) || !snow(env.DISCORD_APP_ID) || !primeReviewRoles(env).length) throw new PrimeChannelSetupError('PRIME channel and moderator settings do not match the configured server.');
  const [guild,channels,roles,stored,bot] = await Promise.all([
    api<{id:string;features:string[]}>('GET','/guilds/'+GUILD), api<Channel[]>('GET','/guilds/'+GUILD+'/channels'),
    api<{id:string}[]>('GET','/guilds/'+GUILD+'/roles'), bindings(env), api<{id:string;bot:boolean}>('GET','/users/@me'),
  ]);
  if (guild.id !== GUILD || !guild.features.includes('COMMUNITY') || bot.id !== env.DISCORD_APP_ID || !bot.bot ||
      primeReviewRoles(env).some(id => !roles.some(role => role.id === id))) throw new PrimeChannelSetupError('The server, Community feature, bot identity or reviewer roles could not be verified.');
  const liveModeration = new Map([...moderationRoles].filter(([id]) => roles.some(role => role.id === id)));
  const announcement = channels.find(c => c.id === ANNOUNCEMENTS);
  const lobby = channels.find(c => c.id === LOBBY);
  const parent = channels.find(c => c.id === lobby?.parent_id);
  if (!announcement || announcement.guild_id !== GUILD || ![0,5].includes(announcement.type) || !lobby || lobby.guild_id !== GUILD ||
      ![0,5].includes(lobby.type) || !parent || parent.guild_id !== GUILD || parent.type !== 4) throw new PrimeChannelSetupError('Could not verify the configured announcement channel or the join lobby category.');

  const candidates = lanes.map(lane => {
    const matches = matchingChannels(channels,lane);
    const row = stored.find(r => r.intro_key === names[lane]);
    if (matches.length > 1 || matches.length && !row || row && row.parent_id !== parent.id)
      throw new PrimeChannelSetupError('Ambiguous or unmanaged #' + names[lane] + '. Inspect the channels before changing anything.');
    if (row) {
      if (!matches.length || row.channel_id && row.channel_id !== matches[0].id) throw new PrimeChannelSetupError('The original #' + names[lane] + ' could not be identified.');
      checkChannel(env,lane,matches[0],parent.id,row,liveModeration);
    }
    return {lane,channel:matches[0],row};
  });
  if (apply && announcement.type === 0) {
    try { await api('PATCH','/channels/'+ANNOUNCEMENTS,{type:5}); }
    catch (error) { throw setupError(error,'convert the guild announcement channel'); }
  }
  const verified = await api<Channel>('GET','/channels/'+ANNOUNCEMENTS);
  if (verified.id !== ANNOUNCEMENTS || verified.guild_id !== GUILD || verified.type !== (apply ? 5 : announcement.type) || verified.name !== announcement.name ||
      verified.parent_id !== announcement.parent_id || verified.topic !== announcement.topic || overwriteKey(verified.permission_overwrites) !== overwriteKey(announcement.permission_overwrites)) {
    throw new PrimeChannelSetupError('The announcement channel identity, settings or permissions changed during readback.');
  }
  const results = {} as Record<Lane,PanelReadback>;
  for (const {lane,channel,row} of candidates) results[lane] = await panel(env,api,lane,parent.id,channel,row,apply,liveModeration);
  if (apply) {
    const bound = await readPrimeDiscordChannels(env);
    if (!bound || lanes.some(lane => bound[lane] !== results[lane].channelId)) throw new PrimeChannelSetupError('Both application panels have not yet been recorded.');
    const final = await api<Channel[]>('GET','/guilds/'+GUILD+'/channels'), saved = await bindings(env);
    for (const lane of lanes) {
      const match = matchingChannels(final,lane);
      const row = saved.find(item => item.intro_key === names[lane]);
      if (!row || match.length !== 1 || match[0].id !== bound[lane]) throw new PrimeChannelSetupError('Final application channel inventory changed.');
      checkChannel(env,lane,match[0],parent.id,row,liveModeration);
    }
  }
  return {guildId:GUILD,categoryId:parent.id,announcement:{id:ANNOUNCEMENTS,type:verified.type},...results};
}
