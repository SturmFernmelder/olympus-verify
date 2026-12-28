import { discordCommandOwner225 } from './discord-command-owner225';
import { discordMemberFenceSql as commandMemberFenceSql } from './discord-member-fence219';
/**
 * Owner item 3, stage 1 (14 Oct 2026): the sign-up buttons under a raid announcement in #raid-signups.
 *
 * A click is one Ed25519-signed, ledgered interaction: index.ts claims the interaction id before this runs and stores
 * the answer with the claim, so a repeat of the id gets the first answer and never runs this again. The click runs the
 * calendar's own RSVP statements (community-events.ts rsvpStatements) in ONE batch whose first statement is a Discord
 * member fence: the live site account (in the server, not denied) under the account incarnation and the privacy
 * generation captured just before the batch, a roster-confirmed character, no ban, no open erasure job. No session is
 * minted and the signed member.roles snapshot only decides the ephemeral text; the character and the raid role stay as
 * the member last set them on the site. A member without a site account is pointed to the site (community data stays
 * keyed by the site identity). Every answer is ephemeral with no mentions. No DM, no public message, no role.
 */
import type { Env } from "./env";
import { now } from "./db";
import { reply, userOf, type Interaction } from "./discord";
import { rateLimited } from "./site-core";
import { communityFeatures, DB_NOW, randomToken } from "./community-context";
import { scanLimit } from "./community-directory";
import { destination } from "./community-event-delivery";
import { foreverRaidMode, FOREVER_RAID_SIGNUPS, OLYMPUS_FOREVER_ID, VERIFY_APP_ID } from "./forever-discord";
import { forumButton342 } from "./raid-forum342";
import { rsvpRefusalState, rsvpStatements, type RsvpStatus } from "./community-events";
import {carryReminderRole417} from './guild-calendar-metadata219';
import {automaticSeatSql335} from './raid-seat-policy335';
import { privacyAccountIncarnation, readPrivacySubject } from "./privacy-serving-authority";
import { captureLaneConfig } from "./full-release-roles";
import { siteMemberLink } from "./site-return";
import {captureCanonicalRankConfig233,hasCanonicalMemberAccess233} from './canonical-ranks233';

const BUTTON = /^raid:(rsvp|remind):([A-Za-z0-9_-]{22}):([1-9]\d{0,8})(?::(yes|tentative|no))?$/; // stage 2: raid:remind:<event>:<revision> has no status
const SNOWFLAKE = /^\d{17,20}$/;
const SAID: Record<RsvpStatus, string> = { yes: "Signed up for this raid. Confirm your seat separately when offered.", tentative: "Marked tentative for this raid.", no: "Marked as not coming to this raid." };
const ROSTER_SAID: Record<string, string> = { accepted: "The organizer has you on the roster.", bench: "The organizer has you on the bench.", declined: "The organizer has declined your sign-up for this raid." };

/** SQL true when the account at ?id may answer now: the same facts as the site's confirmedGuildData fence, without a session. */
export function discordMemberFenceSql(id: number, generation: string | null, incarnation: string, ownerAccess = false): string {
  return commandMemberFenceSql(id, generation, incarnation, ownerAccess);
}

/** Forever forum buttons have a distinct destination. A signed interaction
 * must name the exact thread and starter recorded for this event revision. */
export async function recordedForumButton342(env: Env, i: Interaction, eventId: string, revision: number): Promise<boolean> {
  const channel = i.channel_id, message = i.message;
  if (i.guild_id !== OLYMPUS_FOREVER_ID || i.type !== 3 || i.data?.component_type !== 2 ||
      (i.application_id !== undefined && i.application_id !== VERIFY_APP_ID) ||
      typeof channel !== "string" || !/^[1-9]\d{16,19}$/.test(channel) || channel === FOREVER_RAID_SIGNUPS ||
      !message || message.channel_id !== channel || message.id !== channel || ((message.flags ?? 0) & 64) !== 0) return false;
  try { return await forumButton342(env, eventId, revision, channel, message.id); }
  catch { return false; }
}

export async function handleRaidComponent(env: Env, i: Interaction): Promise<Response> {
  // Revision 4 (A6): captured here, before any await, for the read-only member-role check below; absent configuration has no cfg.
  const freshMember = captureLaneConfig(env).cfg?.membership ?? null;
  const canonical = captureCanonicalRankConfig233(env);
  const m = BUTTON.exec(i.data?.custom_id ?? "");
  if (!m || (m[1] === "rsvp") !== (m[4] !== undefined)) return reply("Unknown component.");
  const kind = m[1] as "rsvp" | "remind", eventId = m[2]!, revision = Number(m[3]), status = (m[4] ?? "yes") as RsvpStatus;
  const d = destination(env);
  const forever = foreverRaidMode(env);
  const eventsEnabled = communityFeatures(env).has("events");
  if (env.EVENT_DISCORD_DELIVERY !== "on" || !eventsEnabled || !d) {
    if (forever && i.guild_id === OLYMPUS_FOREVER_ID) {
      return reply(eventsEnabled && d
        ? "Sign-ups on this notice are switched off. Use /raid hub in Olympus Forever to find the event and sign up."
        : "Raid sign-ups are currently unavailable in Olympus Forever. Ask a raid organizer to check the raid setup.");
    }
    return reply("Raid sign-ups by button are switched off. Use the calendar on the guild site.");
  }
  const site = forever ? 'Use /raid hub in Olympus Forever.' : siteMemberLink(d.host, `community/calendar/${eventId}`);
  if (i.guild_id !== d.guild || (forever ? i.channel_id !== d.channel && !await recordedForumButton342(env, i, eventId, revision) :
      typeof i.channel_id === "string" && i.channel_id !== d.channel)) return reply("These buttons only work under the configured Olympus raid notice. Open the calendar or ask an Olympus officer for the current notice.");
  const user = userOf(i);
  if (!user || !SNOWFLAKE.test(user.id)) return reply("Unknown member.");
  let original:import('./forever-raid-account').RaidAccount330|null=null;
  if(forever){
    try{original=await (await import('./forever-raid-account')).ensureRaidParticipant(env,i);}
    catch{return reply("Verify your PRIME character in Asmongold before using this raid notice.");}
  }
  const ownerGuild=forever?env.GUILD_ID:i.guild_id??"";
  const ownerAtEntry = discordCommandOwner225(env, user.id, ownerGuild);
  const ownerDeadline = now() + 180;
  // In configured mode the fresh member role (FULL_RELEASE_ROLES membership) is accepted too.
  if (!forever && !ownerAtEntry && (canonical.present
    ? !canonical.current() || !hasCanonicalMemberAccess233(env, i.member?.roles)
    : env.ROLE_GUILD_MEMBER && !(i.member?.roles ?? []).includes(env.ROLE_GUILD_MEMBER) && !(freshMember && (i.member?.roles ?? []).includes(freshMember)))) return reply(`Raid sign-ups are for verified guild members. Verify a character first, or open the calendar: ${site}`);
  if (rateLimited(`cr:${user.id}`, 30, 60)) return reply("Too many answers in one minute. Wait a moment, then try again.");
  // The capture: the live account and its incarnation, then the privacy generation, before the batch; the fence inside
  // the batch holds them, so anything that changes in between refuses the write instead of adopting a newer fact.
  const account = await env.DB.prepare("SELECT account_incarnation,session_version FROM site_users WHERE discord_id=?1 AND in_server=1 AND denied=0").bind(user.id).first<{ account_incarnation: unknown; session_version: number }>();
  if (!account && forever) return reply("Your verified account could not be confirmed. Check My status in Asmongold, then reopen /raid in Olympus Forever.");
  if (!account) return reply(`Sign in on the guild site once with Discord; after that the buttons work for you. ${site}`);
  let incarnation: string;
  try { incarnation = privacyAccountIncarnation(account.account_incarnation); } catch { return reply(`Your site account could not be confirmed. Open the calendar: ${site}`); }
  const subject = await readPrivacySubject(env, user.id);
  if (subject && subject.state !== "active") return reply(`Your account is being closed, so no sign-up is recorded. ${site}`);
  const generation = subject?.subjectGeneration ?? null;
  if (ownerAtEntry && !Number.isSafeInteger(account.session_version)) return reply(`Your site account could not be confirmed. Open the calendar: ${site}`);
  if(original && (original.birth!==incarnation || original.generation!==generation || original.version!==account.session_version))return reply('Your verification changed while opening this notice. Reopen /raid in Olympus Forever.');
  const fence = (parameter: number) => {
    if (ownerAtEntry && !discordCommandOwner225(env, user.id, ownerGuild)) return `(?${parameter} IS NULL AND 0)`;
    const base = discordMemberFenceSql(parameter, generation, incarnation, ownerAtEntry);
    return ownerAtEntry || original ? `(${base} AND EXISTS(SELECT 1 FROM site_users ov226 WHERE ov226.discord_id=?${parameter} AND ov226.session_version=${account.session_version}) AND ${DB_NOW}<${ownerDeadline})` : base;
  };
  const limit = scanLimit(env), nonce = randomToken(), newRef = randomToken(), t = now();
  const probe = env.DB.prepare(`SELECT CASE WHEN ${fence(1)} THEN 1 ELSE json_extract('privacy_discord_request_refused','$') END AS admitted`).bind(user.id);
  if (kind === "remind") {
    // Stage 2: flip the reminder-mention choice of an existing sign-up under the same fence; the event must be open and the button current.
    const previous=await env.DB.prepare('SELECT write_nonce FROM community_event_signups WHERE event_id=?1 AND discord_id=?2').bind(eventId,user.id).first<string>('write_nonce');
    const flip = env.DB.prepare(`UPDATE community_event_signups SET remind_mention = 1 - remind_mention, revision = revision + 1, updated_at = ?3, write_nonce = ?4
      WHERE event_id = ?1 AND discord_id = ?2 AND EXISTS (SELECT 1 FROM community_events e WHERE e.id = ?1 AND e.op_id NOT LIKE 'team316:%' AND e.status = 'scheduled' AND e.starts_at > ${DB_NOW} AND e.revision = ?5) AND ${fence(2)} AND write_nonce IS ?6 RETURNING remind_mention`).bind(eventId, user.id, t, nonce, revision, previous);
    const note = env.DB.prepare("INSERT INTO audit (ts, actor, action, subject, details) SELECT ?3, ?2, 'community.rsvp', ?1, NULL WHERE EXISTS (SELECT 1 FROM community_event_signups WHERE event_id = ?1 AND discord_id = ?2 AND write_nonce = ?4)").bind(eventId, user.id, t, nonce);
    let flipped: D1Result[];
    try { flipped = (await env.DB.batch([probe, flip, note, carryReminderRole417(env,eventId,user.id,previous,nonce)])).slice(1); } catch { return reply(`Your account could not be confirmed. Open the calendar: ${site}`); }
    const after = (flipped[0]?.results[0] as { remind_mention: number } | undefined)?.remind_mention;
    if (after === 1) return reply(`You will be mentioned in the raid reminder the organizer may send an hour before the start, while your answer is yes. Press again to stop that. ${site}`);
    if (after === 0) return reply(`You will not be mentioned in the raid reminder. ${site}`);
    const state = await rsvpRefusalState(env, eventId, user.id, limit);
    if (!state) return reply(`This raid is no longer on the calendar. ${site}`);
    if (state.status === "cancelled") return reply("This raid was cancelled.");
    if (state.started === 1) return reply("This raid has already started.");
    if (state.revision !== revision) return reply(`This raid changed since these buttons were posted. Use the newest notice or the calendar: ${site}`);
    if (state.mine_status === null) return reply(`Sign up first (Sign up or Tentative), then press Remind me. ${site}`);
    return reply(`Your choice could not be confirmed (your site account or roster standing changed). Open the calendar: ${site}`);
  }
  if(forever&&status!=='no'){
    try{
      const {captureGuildActor219}=await import('./guild-command-authority219');
      const a=await captureGuildActor219(env,i,t,t);
      if(original&&(a.birth!==original.birth||a.generation!==original.generation||a.version!==original.version))return reply('Your account changed. Open /raid hub.');
      const [event]=await (await import('./guild-calendar219')).readCalendar219(env,a,eventId,1,false,true);
      if(event?.guild_raid&&event.revision===revision&&event.status==='scheduled'&&event.signup_cutoff>now()){
        const app=await (await import('./raid-application-ui417')).startApplication417(env,a,event,status);
        return reply(app.content!,{components:app.components});
      }
    }catch{return reply('Open /raid hub to check the current application. Nothing was changed.');}
  }
  const statements = rsvpStatements(env, { eventId, me: user.id, status, character: null, raidRole: null, keepChar: true, keepRole: true, revision: 0, anyRevision: true, eventRevision: revision, nonce, newRef, at: t, limit,
    fence: fence(2), sessionVersion: 0, expiresAt: 0, remindMention: null });
  let results: D1Result[];
  try { results = (await env.DB.batch([probe, ...statements])).slice(1); } catch { return reply(`Your account could not be confirmed for this sign-up. Open the calendar: ${site}`); }
  if ((results[0]?.meta?.changes ?? 0) > 0) {
    const visibility=forever&&status!=='no'?' Signups on Forever raid cards are visible by default. To hide your name, open /raid hub → this date → Hide me from card. Previous hide choices stay in place.':'';
    // stage 2: the organizer's standing decision for this sign-up, if any (a 'no' just cleared it)
    const d = status === "no" ? null : await env.DB.prepare(`SELECT s.status,s.decision,${automaticSeatSql335('s')} AS automatic FROM community_event_signups s
      WHERE s.event_id=?1 AND s.discord_id=?2 AND s.decision IS NOT NULL AND ${fence(2)}`).bind(eventId, user.id).first<{status:string;decision:string;automatic:number}>();
    if(d?.decision==='accepted'&&d.status!=='yes')return reply("Your seat is unconfirmed. Open this date in /raid hub to check the offer and deadline."+visibility);
    if(d?.automatic===1)return reply((d.decision==='accepted'?'Your raid seat is confirmed.':'You are on the waitlist. Check your class and specialization in the event’s signup details.')+' '+(visibility||site));
    if(status==='yes'&&!d)return reply(`Signed up for this raid. Leaders choose the roster regardless of signup order. Confirm your seat separately when offered. ${visibility||site}`);
    return reply(`${SAID[status]}${d && ROSTER_SAID[d.decision] ? ` ${ROSTER_SAID[d.decision]}` : ""} Change your answer with these buttons. ${visibility||site}`);
  }
  // Refused: the same questions the site asks, from fresh facts, in the site's order; nothing private of anyone else.
  const state = await rsvpRefusalState(env, eventId, user.id, limit);
  if (!state) return reply(`This raid is no longer on the calendar. ${site}`);
  if (state.status === "cancelled") return reply("This raid was cancelled.");
  if (state.started === 1) return reply("This raid has already started; sign-ups are closed.");
  if (status!=="no" && state.offer_pending===1) return reply("You have a seat offer. Open this date in /raid hub to confirm your seat or withdraw before changing your signup.");
  if (status!=="no" && state.deadline_passed) return reply("The signup deadline has passed. You can still withdraw before the raid starts.");
  if (state.revision !== revision) return reply(`This raid changed since these buttons were posted. Use the newest notice or the calendar: ${site}`);
  if(status!=="no"&&state.raid)return reply("Open /raid hub or the calendar to enter your in-game name, class, specialization and role and answer all raid questions. "+site);
  if (status === "yes" && state.capacity !== null && state.mine_status !== "yes" && state.yes >= state.capacity) return reply(`This raid is full. You can still answer Tentative, or open the calendar: ${site}`);
  if (state.in_calendar !== 1 && state.calendar_room !== 1) return reply(`The calendar cannot take more members right now. Try again later. ${site}`);
  return reply(`Your sign-up could not be confirmed (your site account or roster standing changed). Open the calendar: ${site}`);
}
