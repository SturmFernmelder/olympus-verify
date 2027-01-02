import { rest, DiscordError } from './discord';
import { portalAuthority370 } from './portal-authority370';
import { OLYMPUS_FOREVER_ID, validForeverInstall } from './forever-discord';
import {consumeRateLimit280,rateLimitHeaders280} from './soft-rate-limit280';
/**
 * News: Viktor's request (2 Oct 2026, item A), build .115. A members' page under Community -> News that says what is
 * going on in the guild, and short notices the site's administrators post for the whole guild.
 *
 * - The .370 shared view returns only explicitly announced notices. Full News is for confirmed members (the community pages' `confirmedGuildData`, read behind the reader boundary `admittedRead`),
 *   and only while SiteSettings.newsOn is on. It is off by default and switched in Admin -> Settings; while it is off
 *   the page answers news_off, no notice can be posted and the figures are not computed. Nothing reaches /api/public
 *   but that one boolean.
 * - Automatic items are counts and times, never names: the seat state (guild-seats.ts memberSeats, times on the hour),
 *   joined and left counts between complete and trusted roster exports only, application counts masked below 5 and
 *   named for what they count, the next scheduled events (title and time only), when the leadership directory last
 *   changed (never its names), the beta's dates and the site's release notes. No officer-digest state: the owner's daily
 *   issue stays private (task log, 2 Oct 23:41 UTC). One exception the policy states (review of 3 Oct 2026): an event's
 *   title is free text its organizer wrote (community-events.ts, 1 to 80 characters), the same title confirmed members
 *   already see on the Calendar, so News passes it on as the organizer gave it and the policy's "never a name" covers the
 *   counts and times only.
 * - Notices are plain text (the page renders them through textContent) and live 1 to 90 days, judged by the database
 *   clock in every read and write; the cron then deletes them. A create is an operation under an id the server handed
 *   the page (adminList) with the database's time in it. Its row in site_news_ops, the tombstone, is kept 120 days from
 *   the create and never removed while the notice exists; it is not kept for ever. So the id itself expires: a create
 *   is accepted only within 30 days of the id being handed out, and the record outlives that window (Codex's finding 5,
 *   3 Oct 2026 13:15 UTC). That is the real boundary: a stale "Retry the same" either meets the record or is refused for
 *   its age, so it cannot post a deleted or expired notice again. A replay re-checks that its author is still staff.
 * - The dated log records counts only. No audit row ever holds a title or a body.
 * - A site-* module on the community primitives (the write fence, the nonce, the erasure and export registry) with site_*
 *   tables, because it is site content kept by SITE_ADMINS, like site-leadership.ts (docs/design.md, .115).
 *
 * Seconds everywhere (db.ts now()); the account copy converts to ISO-8601 at its boundary (community-time.ts).
 */
import type { Env } from "./env";
import { audit, linksNotBefore, now } from "./db";
import { apiJson, PAGE_VERSION, rateLimited, sameOrigin, type SiteUser } from "./site-core";
import { cleanText, loadSettings, settingsFrom } from "./site-data";
import { admitted, admittedRead, admittedCommunityRead, communityReadRefusal, communityContext, DB_NOW, fenceSql, FENCE_REFUSED, randomToken, refusal, registerCommunityData, type CommunityContext } from "./community-context";
import { secondsToIso } from "./community-time";
import { hourOf, memberSeats, seatsFrom, seatsPlan } from "./guild-seats";
import { leadershipStampStatement } from "./site-leadership";
import { errorRef } from "./log";
import { capturePublishedOfficeAuthority, publishedOfficeAuthorityCondition, type PublishedOfficeAuthority } from './site-appointed-identities';
import { newsWebhookMutationPlan } from './site-news-webhook';

export const NEWS_LIMITS = {
  titleMax: 80,
  bodyMax: 2000,
  liveMax: 20,
  days: [1, 3, 7, 14, 30, 60, 90],
  defaultDays: 30,
  opsKeepS: 120 * 86400, // how long an operation record (the tombstone) is kept from the create: longer than any notice lives
  // How long an operation id the server handed out may still create a notice (Codex's finding 5, 3 Oct 2026). Shorter
  // than opsKeepS: a create is never earlier than its id, so every create still accepted meets the record of an earlier
  // one, and an id whose record the cleanup could have removed is refused for its age.
  opIssueMaxAgeS: 30 * 86400,
  eventsDays: 14,
  eventsMax: 5,
  figuresEveryS: 3 * 3600, // at most eight computing runs a day, and only while News is on
  readsPerMin: 30,
  writesPerMin: 20,
} as const;
/** Later official announcement, 20 Oct 2026: a planned shutdown, not an observed server-closure receipt. */
export const BETA_ANNOUNCED_CLOSURE = Object.freeze({
  announcedClosureAt: 1792774800, // 23 Oct 2026, 10:00 PDT = 17:00 UTC
  announcementDate: "2026-10-20",
  source: "https://us.forums.blizzard.com/en/wow/t/heads-up-wow-forever-stress-test-on-october-21/2387920",
  scheduleStatus: "announced-plan-not-observed",
});
/** The cron's cached figures: counts and the snapshot ids they were computed from. The ids are never sent. */
export const FIGURES_KEY = "newsFigures";

export interface ReleaseNote {
  build: string;
  date: string;
  lines: readonly string[];
}
/**
 * What changed on the site, newest first, in plain words for members: no personal names, lines of at most 200
 * characters. site_news_test checks that the newest entry is never newer than index.ts BUILD; the entry for a build is
 * added in the commit that moves BUILD to it.
 */
export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {build: ".424", date: "2027-01-02", lines: [
    "Olympus Verify 0.6.69 recognizes PRIME’s Co-Guild Master rank list. Open the full guild roster and Sync to refresh officer checks.",
    "The addon checks the current Veteran and Member positions before offering a promotion. Officers still make every rank change.",
  ]},
  {build: ".423", date: "2026-12-30", lines: [
    "In Discord, open Roster & groups and choose Manage groups to place confirmed raiders, swap two players or clear a group assignment. The website shares the same groups.",
    "Organizers, appointed raid leaders and assistants review each change before saving. Everyone keeps their seat.",
  ]},
  {build: ".422", date: "2026-12-28", lines: [
    "The PRIME role sync pauses grants when it sees Quarantine on an Olympus Forever member. After release, a later check verifies eligibility again.",
  ]},
  {build: ".421", date: "2026-12-28", lines: [
    "On a scheduled raid, open Leader & assistants to choose a raid leader or manage assistants. They can edit that raid while the organizer keeps access.",
    "Open Invite past raiders to pick earlier dates and review names before sending a Discord mention. Start with attendees or include earlier signups. Invitations leave signups and seats unchanged.",
  ]},
  {build: ".420", date: "2026-12-28", lines: [
    "When a start time changes, the website calendar shows earlier replies separately. Availability and role counts reflect replies for the new time.",
    "Open a date in /raid hub for help checking a seat, preparing for a raid or finding a community event reservation.",
    "If Discord membership blocks sign-in, the site now shows how to ask for guild help and explains which link handles privacy requests.",
  ]},
  {build: ".419", date: "2026-12-28", lines: [
    "Olympus checks the roster, roles and site access with less database work so Discord menus and website pages stay responsive during background updates.",
  ]},
  {build: ".418", date: "2026-12-28", lines: [
    "Discord acknowledges private scheduling and assignment buttons while Olympus checks access. The website can retry a busy database check without submitting your RSVP twice.",
  ]},
  {build: ".417", date: "2026-12-27", lines: [
    "Schedule a public raid in Discord or on Olympus. Both use the same calendar, signup thread and Discord Event.",
    "Apply with your character’s first and last name, role, class, specialization and answers. When offered a seat, confirm or decline on Olympus or in Discord before the deadline. Hidden applicants can check their private inbox.",
  ]},
  {build: ".416", date: "2026-12-22", lines: [
    "If a raid moves, Olympus Verify asks the players who signed up to RSVP again. Your previous answer stays on record. Check the new time and reply even if you can still attend.",
  ]},
  {build: ".415", date: "2026-12-22", lines: [
    "Titan Vanguard organizers can try another day and time in Raid analysis, compare available players and preview groups. Trying a time leaves the calendar, invitations and saved lineups unchanged.",
  ]},
  {build: ".414", date: "2026-12-22", lines: [
    "Titan Vanguard can group proposed dates into one invitation. Open Olympus to see your suggested role and group, then accept or decline each date. Raid leaders choose seats separately.",
    "These raids and their weekly repeats skip server-wide pings. Your poll answers and the planners’ saved lineups stay private.",
  ]},
  {build: ".413", date: "2026-12-22", lines: [
    "Titan Vanguard now checks public OLYMPUS PRIME Warcraft Logs reports from Cloudflare every 15 minutes, even when the officer PC is offline. Earlier reports are rechecked separately. The planner keeps one credit per raider, raid size and Chicago raid day."
  ]},
  {build: ".412", date: "2026-12-22", lines: [
    "Titan Vanguard can now pick up public guild reports for Onyxia, Hyjal and Barrow Deeps automatically. A player who appears in multiple logs for the same raid size and night counts once. Shared lineups stay as their planners saved them."
  ]},
  {build: ".411", date: "2026-12-22", lines: [
    "Titan Vanguard planners can compare specific dates, open applicant details from a proposed group and see who can stay for Hyjal after Onyxia. Recruitment gaps are shown separately from poll replies.",
    "Raid analysis distinguishes planning checkmarks from participation and counts a raider only once per raid size and raid day across matching sources."
  ]},
  {build: ".410", date: "2026-12-22", lines: [
    "Titan Vanguard planners can distinguish verified attendance from log participation. Matched raid days and prior officer-confirmed participation can now support future lineups for up to a year while a poll response stays active."
  ]},
  {build: ".409", date: "2026-12-22", lines: [
    "Titan Vanguard planners can compare raid times and group suggestions across holiday and regular weeks. The analysis refreshes while open and leaves shared drafts alone."
  ]},
  {build: ".408", date: "2026-12-21", lines: [
    "When you save a Titan Vanguard poll reply, choose your usual hours and answer each remaining holiday week. You can say you have no regular slot or are away all week. The form takes you to the first week that needs an answer. Existing replies and shared lineups stay in place."
  ]},
  {build: ".407", date: "2026-12-21", lines: [
    "Choose Titan Vanguard hours in your local time. Each day shows the selected city and time zone. Turn on the Chicago comparison to see server time under each hour. Both clocks follow daylight saving for the dates you are viewing. Your saved hours stay the same."
  ]},
  {build: ".406", date: "2026-12-21", lines: [
    "The three Titan Vanguard planners can now open a complete submission by name, compare weekly and holiday hours, and filter applicants by raid, class, role and attendance. Viewing a submission leaves the lineup unchanged."
  ]},
  {build: ".405", date: "2026-12-21", lines: [
    "When Discord accepts a cancellation, Olympus now checks the original event on the minute calendar schedule. Temporary read failures get another check without resending the cancellation or changing signups."
  ]},
  {build: ".404", date: "2026-12-21", lines: [
    "The Titan Vanguard poll is open to website members. Choose your usual raid hours and give separate answers for Christmas and New Year’s weeks.",
    "For every raid you want to join, check the bosses you have cleared in WoW Forever or choose None yet. These answers stay separate from recorded attendance.",
    "Only the three Titan planners can see individual responses and prepare shared lineups. The original pilot stays separate."
  ]},
  {build: ".403", date: "2026-12-20", lines: [
    "Search Raid operations by familiar command names on the website and in Discord. Look up Forever items, compare reserves and plan with role totals.",
    "Organizers can review reusable templates, roster exports, private invitations and timers. Players still confirm their own raid replies."
  ]},
  {build: ".402", date: "2026-12-20", lines: [
    "Titan Vanguard’s three pilot organizers can edit a shared lineup from any device. The planner checks the saved version before applying edits and shows conflicts.",
    "Plan each day in your own time zone alongside Chicago time, identify other teams and review compatible roles. Set composition targets and see which classes and specializations might help."
  ]},
  {build: ".401", date: "2026-12-20", lines: [
    "Titan Vanguard organizers can reopen private lineup drafts in the same browser for 35 days after editing. Reopening checks each seat against current availability and offered roles."
  ]},
  {build: ".400", date: "2026-12-20", lines: [
    "Invited raid planners can compare weekly schedules, role coverage and five-player groups in a private draft. Drafts leave all actual signups and attendance unchanged."
  ]},
  {build: ".399", date: "2026-12-20", lines: [
    "Raid leaders can review completed guild raids by player or date in Raid attendance. Two or more recorded no-shows trigger a private reminder during seat review on the website and in Discord.",
    "Corrections update the count. A missing attendance record, an ordinary absence or a standby signup never counts as a no-show. Leaders still choose every seat."
  ]},
  {build: ".398", date: "2026-12-20", lines: [
    "Website administrators with a confirmed roster link can permanently delete an empty cancelled listing after its scheduled end. Check the date, Chicago times and listing ID before typing DELETE.",
    "Raid leaders can record a no-show for a confirmed seat after the raid ends. Missing attendance stays unmarked until someone reviews it."
  ]},
  {build: ".397", date: "2026-12-20", lines: [
    "Set your weekly availability on Home. Discord raid times include Chicago server time. Save a raid composition, compare encounter needs and share the plan without player names.",
    "Organizers can review completed encounters from a local combat log and record attendance for verified characters. The original log stays on your device.",
    "Access errors on Home and in raid planning include a private support reference. Olympus Verify 0.6.68 helps officers distinguish Battle.net messages from character whispers."
  ]},
  {build: ".396", date: "2026-12-19", lines: [
    "The Olympus Forever server owner can try a raid invitation on an empty staff test date. Website-only delivery is the default. An optional Discord test mentions the owner once."
  ]},
  {build: ".395", date: "2026-12-19", lines: [
    "Raid organizers can invite a verified player from a raid page. Preview the player and time before sending one Discord mention. The player can confirm a role or decline from Home.",
    "The Olympus Forever server owner can manage raid divisions without a Raid Leader role. Empty raid groups now display cleanly.",
    "Olympus can recover automatically from a temporary sign-in lookup failure."
  ]},
  {build: ".394", date: "2026-12-19", lines: [
    "Your event editor and raid planner show Chicago server time alongside local time. Open a raid roster to try a composition before assigning players.",
    "Raid managers can preview a late call for fill-ins. Approved 40-player Raid Leaders can set up private team voice rooms from the planner.",
    "Open Weekly availability from Raid planner to tell organizers when you can raid in your own time zone. Choose any combination of 40, 20 and 10 players. You can change or withdraw your answer anytime.",
    "Organizers can compare full raid windows in their local time and see returning raiders by size. Sign up separately for each date."
  ]},
  {build: ".393", date: "2026-12-18", lines: [
    "Raid leaders can plan around eligible Raid-Helper replies by role. Only you can confirm your Olympus RSVP, and leaders still choose the roster.",
    "Use Copy event link to share a date. After Olympus announces it in Discord, anyone with the link can preview the title, time, duration and artwork."
  ]},
  {build: ".392", date: "2026-12-18", lines: [
    "The two original weekend raid lists keep signup order and preferences. Leaders can protect a place while you confirm your own RSVP privately in Olympus.",
    "Use Set my character name in Olympus Forever to set your server nickname. Your Discord account and verification stay the same."
  ]},
  {build: ".391", date: "2026-12-18", lines: [
    "The December 18 and 19 raid cards show separate Raid-Helper totals. Open the raid to confirm your own reply or check the original post. An existing Olympus reply keeps priority.",
    "Organizers can review unmatched replies privately. Standby and tentative replies stay separate from assigned seats."
  ]},
  {build: ".390", date: "2026-12-17", lines: [
    "Olympus checks an existing Discord event just before editing it. If Discord delays confirmation, Olympus reads the same listing again without reposting it."
  ]},
  {build: ".389", date: "2026-12-17", lines: [
    "The original December 18, December 19 and January 1 listings in Discord Events follow the Olympus calendar. Existing signup links, replies and Discord follows stay in place."
  ]},
  {build: ".388", date: "2026-12-17", lines: [
    "Public raid cards and announcements now show the calendar itinerary. New signup threads use the Central date, and Discord shows the start in your time zone.",
    "Calendar updates edit the original posts without repeating the announcement ping. Your existing signups stay in place."
  ]},
  {build: ".387", date: "2026-12-17", lines: [
    "Open Events in Olympus Forever to see who organized a raid or guild event, what’s planned and how to sign up. Your existing RSVPs stay on the same date."
  ]},
  {build: ".386", date: "2026-12-17", lines: [
    "Guild events show who created them, with activity icons and a direct link to the matching Discord Event when available.",
    "Following a date in Discord and signing up in Olympus are separate actions. Your existing replies stay in place."
  ]},
  {build: ".385", date: "2026-12-17", lines: [
    "Olympus checks for an existing Discord event when the date is ready to publish. If the check has to wait, your signup stays in place and the original announcement stays quiet."
  ]},
  {build: ".384", date: "2026-12-17", lines: [
    "New and existing raid signups appear on Forever cards by default. Use Hide me from card for that date to keep your name, class, seat status and assigned group private. Your reply still counts toward your role.",
    "Look for public dates in Discord Events. Choose Interested to follow one. Sign up separately on Olympus to request a raid seat.",
    "New public dates get one @everyone notice in #announcements for community events or #raid-announcements for raids. Changes update the original notice quietly. Staff previews and tests stay out of automatic announcements."
  ]},
  {build: ".383", date: "2026-12-17", lines: [
    "Olympus can now recognize its own raid cards after Discord scans them. If an update was interrupted, the bot checks the existing message before trying another edit.",
    "Once a closed signup thread is reopened, its next check can run alongside routine roster updates. Your signup and sharing choice stay intact."
  ]},
  {build: ".382", date: "2026-12-17", lines: [
    "Forever signup cards now group current replies by role. Choose Show me on card for one raid to share your display name, class, seat status and group. Private replies count toward their role.",
    "Use Hide me from card to withdraw visibility without changing your signup. Existing replies stay private until you opt in."
  ]},
  {build: ".381", date: "2026-12-16", lines: [
    "In Olympus Forever, choose a role on the signup card and use Roster & groups to see the lineup. A signup records interest. Leaders offer seats separately.",
    "Schedule a raid in your local time, choose a verified co-organizer for this date and pick a meeting room. Review the destination before posting to Discord."
  ]},
  {build: ".380", date: "2026-12-16", lines: [
    "Use /raid hub in Olympus Forever to choose a city or time zone and schedule a raid in local time. You can save a personal default and preview the time Discord will show you.",
    "When the clocks change, Olympus asks which repeated hour you mean and flags times that do not exist. Each raider sees the start in their own Discord time zone."
  ]},
  {build: ".379", date: "2026-12-15", lines: [
      "Veteran review shows ready promotions first, followed by Knight+ candidates awaiting eligibility and current Veterans who have Knight+ in Discord.",
      "Watcher 0.6.60 checks standing automatically. Olympus Verify 0.6.67 loads the results at login or reload. Sync when the roster expires.",
      "Every promotion still requires a fresh recommendation and an officer click. A current Discord rank cannot establish why someone was promoted.",
  ]},
  {build: ".378", date: "2026-12-15", lines: [
      "When a character whispers the same code more than once, Olympus checks matching signed reports together and processes one eligible request at a time.",
      "Olympus Verify 0.6.66 can use the enrolled guild master's roster to check new verification mail when WoW leaves the realm blank. Expired mail now points to My status in Discord.",
      "Watcher 0.6.59 checks the verified list again while the roster is fresh. After a link is confirmed, the next login or UI reload can show the Discord handle. An uncertain submission still needs review.",
  ]},
  {build: ".377", date: "2026-12-15", lines: [
      "Olympus Verify 0.6.65 shows Verification required when an unverified Initiate has a promotion check in progress. A promotion check cannot link a Discord account.",
      "If a fresh roster confirms a character joined after their earlier whispers, the list explains how to check My status and request a new code. Uncertain in-guild attempts still require review.",
  ]},
  {build: ".376", date: "2026-12-15", lines: [
      "On leader-selected raids you can sign up even when interest exceeds the raid size. Leaders offer seats and each selected player confirms separately.",
      "Open the raid roster to see confirmed groups of five. Organizers and assigned assistants can move players between groups without changing their replies.",
      "Watcher 0.6.58 sends separate verification tickets independently. The guild list identifies requests that need officer review after an uncertain reply.",
      "Olympus Verify 0.6.64 keeps the Veteran button from moving a Member to Alt. Use Veteran via Guild for direct rank selection.",
  ]},
  {build: ".375", date: "2026-12-15", lines: [
    "When a raid changes, Olympus updates its original Discord signup card and buttons. Your existing response stays with the raid.",
    "Check /raid hub for the latest time while a change reaches Discord. If your availability changes, update your RSVP there.",
  ]},
  {build: ".374", date: "2026-12-15", lines: [
    "Application approval lets you apply for raids. Sign up for each date and confirm a leader’s new seat offer in the raid planner or /raid hub.",
    "Leaders can see offers awaiting confirmation. Unconfirmed offers move to standby a day before the raid. Late offers allow two hours, up to the start time.",
  ]},
  {build: ".373", date: "2026-12-15", lines: [
    "Raid organizers can review a verified member by Discord ID and appoint them as an assistant for one raid. Assistants can update the date, decide seats and record attendance.",
    "New weekly dates carry forward the current assistants. Manage previously scheduled dates separately. The organizer keeps control of delegation and recurring posts.",
  ]},
  {build: ".372", date: "2026-12-15", lines: [
    "Home puts your application and voluntary guild bank contributions first. Find addons, upcoming raids, guild announcements and game updates below.",
    "Tell us whether you want to join the guild, raid or lead raids. Choose your time zone beside your region so reviewers can compare play times in their local time.",
    "Community gives guild rosters, the Discord directory and raid teams distinct icons. Resources has a shorter menu.",
  ]},
  {build: ".371", date: "2026-12-15", lines: [
    "Olympus Verify 0.6.63 explains when to whisper a new code after joining the guild. The officer roster distinguishes earlier attempts from checks still in progress.",
  ]},
  {build: ".370", date: "2026-12-14", lines: [
    "Home brings together your application, the next three raids and the latest Forever headlines. Guild rosters are in Community.",
    "Apply for PRIME membership, tell us if you want to raid and choose whether to receive raid notices. Guild officers can review and vote in one place.",
    "High Council can publish guild news and schedule runs. Illustrated guide sections put game details beside the text.",
  ]},
  {build: ".369", date: "2026-12-14", lines: [
    "All 88 guides now retry delayed game details and artwork automatically. You can keep reading while they load.",
    "Your chapter search, table filters and keyboard focus stay in place when the tooltips appear."
  ]},
  {build: ".368", date: "2026-12-14", lines: [
    "Inspect Taldramir’s staff and 54 pieces of gear with stats read in WoW Forever. Crafted set bonuses are listed separately from permanent stats.",
    "Upgrade tables now distinguish ranged hit from temporary effects. Dungeon guides flag unfinished quests and explain gaps in the Gnomeregan chains."
  ]},
  {build: ".367", date: "2026-12-14", lines: [
    "Guide names now carry their game icons. Point to a name, tap it or use Tab to inspect a spell, quest, item or recipe.",
    "Equipment shows quality, requirements and available stats. Search by name or number and turn on Show game IDs to check a reference."
  ]},
  {build: ".366", date: "2026-12-14", lines: [
    "Guides now show icons from WoW Forever. Hover, tap or focus a highlighted name or number to see its details.",
    "Compare ranks, racial abilities and pet skills. Recipe cards distinguish the teaching item, crafting spell and finished product."
  ]},
  {build: ".365", date: "2026-12-14", lines: [
    "Jump to section now keeps the heading in view, even when a long gear or ability table comes before it."
  ]},
  {build: ".364", date: "2026-12-14", lines: [
    "Each guide now scrolls from start to finish. Use Find anywhere on the page, including the last row of a long table.",
    "Hover over an underlined name, focus it with the keyboard or tap it for game details. Press Escape or tap outside to close the tooltip."
  ]},
  {build: ".363", date: "2026-12-14", lines: [
    "Find one Olympus guide per topic across classes, races, professions, dungeons and raids. Search for a specialization or choose one from its class.",
    "Follow the walkthrough, then search its chapters, gear tables and exercises without leaving the guide. Older topic links open the combined edition."
  ]},
  {build: ".362", date: "2026-12-14", lines: [
    "Jump to related chapters, including class controls, leveling routes and crafting practice.",
    "See which talent tabs matched their links and where a player profile exceeds a rank limit. Compare the checked sequence before a reset.",
    "Compare first casts across observed raid attempts. Find both recipes for the Gordok Ogre Suit in the trade camp guide."
  ]},
  {build: ".361", date: "2026-12-13", lines: [
    "See which enemies and items count for a quest, compare hand-in rewards and follow related dungeon steps.",
    "Compare equipment by slot, check the prices of consecutive spell ranks and find a plan for an unexpected second pack.",
    "Look up crafting stations, see how the December material changes affect a recipe and price ingredients for one or five crafts."
  ]},
  {build: ".360", date: "2026-12-13", lines: [
    "Read Olympus advice, quest routes and equipment tables inside Forever guides. Related sources and language editions share chapters.",
    "Search inside a guide for an item, boss or contact. Jump to the matching chapter and mark your progress for this visit.",
    "Check the guide’s credits for client versions, sources and places where a current tooltip or quest offer is still needed."
  ]},
  {build: ".359", date: "2026-12-13", lines: [
    "Find courses, walkthroughs, dungeon and raid checklists, and publisher references together under Forever guides.",
    "Search for a specialization, boss, profession, author or patch. Filter the results and jump straight to a section on the publisher’s site.",
    "Open the Warcraft DB collection to look up game records by name or ID. Your course scores stay in this browser."
  ]},
  {build: ".358", date: "2026-12-13", lines: [
    "Open Field guides to search 89 guides by role, class, profession, dungeon or raid. Each guide has preparation steps and links to its sources.",
    "After a new Raider or Raid Leader approval, trial start or trial pass, look for an update in #olympus-notices on Asmongold’s server. Choose My next steps or run /verify-status for private instructions.",
    "An officer can confirm the right Discord role and help with a PRIME invitation. Sign up for each raid separately in Olympus Forever.",
    "The shared notice limit now counts attempts, including sends Discord could not confirm. If a notice is held, you can still check your own status."
  ]},
  {build: ".357", date: "2026-12-13", lines: [
    "Find raids by date, organizer, size or role. Search the roster by character or member and check who answered before a time change.",
    "Try /raid hub find in Olympus Forever. Raid cards separate signup requests, confirmed seats and the officer waitlist.",
    "Open the calendar to see instance icons, event titles and role targets. Use the instance and class filters or switch to compact view.",
    "Team managers can drag or select a raider and review the move before saving. Check Boss progression for organizer updates and confirm your instance save in WoW."
  ]},
  {build: ".356", date: "2026-12-13", lines: [
    "Save raid dates to your own lists, opt into private raid notes and check your current planning access.",
    "Owners can review optional Forever rooms, raid preparation roles and the transition from Raid-Helper."
  ]},
  {build: ".355", date: "2026-12-13", lines: [
    "Forever raid organizers can preview a live signup card, schedule reminders and draw from accepted raiders in their voice channel. Open Raid operations on the date you want to manage.",
    "Raiders can recover a temporary role request, choose signup labels and exchange reserve lists with their organizers. Existing signups stay in place."
  ]},
  {build: ".354", date: "2026-12-12", lines: [
    "Forever raid organizers can reuse setups, invite a previous roster for individual replies, review seats and absences, and plan thread cleanup. Raid operations also has temporary role choices and calendar alerts.",
    "Olympus Verify 0.6.62 rechecks returning Initiates even after a completed promotion. Each promotion still needs an officer click. To link an alt, choose Verify another character and whisper from that character."
  ]},
  {build: ".353", date: "2026-12-12", lines: [
    "Authorized Raider reviewers have a separate application queue under Guilds. Review decisions stay private, and actual Trial or Raider ranks are applied separately.",
  ]},
  {build: ".352", date: "2026-12-12", lines: [
    "When Discord accepts a raid update but the immediate check is unavailable, Olympus checks the original event again on a later pass. Open Discord Scheduled Event for the result.",
  ]},
  {build: ".351", date: "2026-12-12", lines: [
    "Olympus checks the original Discord event against the current Forever Events list before moving or cancelling it. If a move paused, open Discord Scheduled Event and compare both times before resuming.",
    "Check client files accepts a Warcraft Logs report, its masterData object or a copy wrapped in masterData.",
  ]},
  {build: ".350", date: "2026-12-12", lines: [
    "Forever organizers can compare signups and attendance, check client files, and share a reusable raid profile. Open Raid operations on a date you manage or use /raid hub.",
    "Review the time and series before stopping future dates. You can go back without changing the schedule.",
  ]},
  {build: ".349", date: "2026-12-12", lines: [
    "Forever organizers can save raid setups, check recurring signup posts, preview a Discord event and choose when to archive a signup thread. Open Raid operations on the planner or in /raid hub.",
    "You can import your first RSVP from a file and review it before confirming. For a linked Raid-Helper signup, choose Bring my Raid-Helper RSVP.",
  ]},
  {build: ".348", date: "2026-12-12", lines: [
    "Open Raid operations to manage your private calendar subscription and signup preferences. Organizers can filter the roster, customize the raid card and review raid points.",
  ]},
  {build: ".347", date: "2026-12-12", lines: [
    "Temporary raid roles now recognize expired Discord timeouts. Organizers can check their own access and see how many seats in the last batch are waiting.",
  ]},
  {build: ".346", date: "2026-12-12", lines: [
    "New Gargul exports request hidden reserves. Check your item IDs and Gargul announcement settings before importing.",
    "Temporary raid rooms now recognize Wick’s Quarantine restrictions. If something else changes, open Temporary role & voice to see what needs review.",
  ]},
  {build: ".345", date: "2026-12-12", lines: [
    "Open Raid operations on the website or in Forever’s /raid hub for timers, custom dice and a draw from eligible accepted seats. A draw never changes the roster or awards loot.",
    "Organizers can compare their retained guild raids and export attendance and role totals without member names.",
  ]},
  {build: ".344", date: "2026-12-12", lines: [
    "Organizers can open Raid operations on the website or in Olympus Forever’s /raid hub. Check raid readiness shows posting permissions, scheduled delivery, temporary access and any receipts that need review.",
    "Use Missing replies to compare your own raid dates. Bring my Raid-Helper RSVP now shows organizers how many responses still need confirmation. Your answers and seats stay under your control.",
    "Temporary role checks now explain holds, revisit interrupted Discord reads and check cancelled raids for cleanup sooner.",
  ]},
  {build: ".343", date: "2026-12-12", lines: [
    "Open a guild event and choose Raid operations here or in Olympus Forever’s /raid hub. You can confirm your own matching Raid-Helper response without changing an existing Olympus signup.",
    "Check instance lockouts, find shared SoftRes and Warcraft Logs pages, or reserve an item for the organizer’s Gargul export.",
    "Organizers can manage recurring posts, a shared upcoming raids board, temporary roles and voice rooms, and reusable templates. Publication and temporary access require separate confirmation.",
  ]},
  {build: ".342", date: "2026-12-12", lines: [
    "Raid organizers can preview a single guild raid and schedule a signup post in Olympus Forever’s #raid-signups forum from the planner or /raid hub.",
    "The organizer can cancel a queued post without cancelling the raid. Separate notices stay in #raid-announcements. Existing Raid-Helper posts stay with their organizers.",
  ]},
  {build: ".341", date: "2026-12-12", lines: [
    "Open the PRIME main raid to find your 40, 20 or 10-player group, its leads and its schedule. The same seats feed every view.",
    "Organizers can pause and reopen signups before the deadline or copy raid settings into a new event with an empty roster.",
    "Download your next seven days with optional calendar reminders. You choose the lead time and your calendar app handles the alerts.",
  ]},
  {build: ".340", date: "2026-12-10", lines: [
    "Open Raid planner from the website to browse the Olympus calendar by month, find open roster places, or go straight to Forever raid signups and the guild’s Raid-Helper calendar.",
    "Use the event page for signup and planning tools. Private team invitations, schedules and roster decisions stay in the team calendar.",
  ]},
  {build: ".339", date: "2026-12-10", lines: [
    "Raid organizers in Olympus Forever can choose event-specific names for attendance outcomes before recording attendance. Members can see their own recorded outcome in Discord.",
    "Open My raid points in the Forever raid hub to see your virtual balance and receipts. Guild raid organizers can award points for an accepted seat with observed attendance. A participant can spend their own available points on a numbered loot lot.",
  ]},
  {build: ".338", date: "2026-12-10", lines: [
    "In Olympus Forever, organizers can add optional signup questions and RSVP emoji to guild and private team raids. Each event keeps its original form. You can edit or clear your own answers, and only current event organizers can read other attendees’ responses.",
    "A private team manager can schedule weekly or fortnightly raids in a selected time zone. Each occurrence invites the eligible subgroup and starts with a fresh roster.",
    "Olympus Verify holds PRIME role changes and cross-server ban copies while the bot is quarantined in Olympus Forever. An owner can review a paused historical comparison in Discord before resuming it.",
  ]},
  {build: ".337", date: "2026-12-10", lines: [
    "In Olympus Forever, open Raid preparation in /raid hub to search 24 reviewed items. Each match shows its effect and the source of the guidance.",
    "An organizer can open a d100 roll for a guild raid. Each accepted participant can roll once per round and see a private receipt. The organizer can inspect the results.",
    "The owner can check access for a paused cross-server ban comparison. The private report identifies which server and read failed and leaves the comparison paused.",
  ]},
  {build: ".336", date: "2026-12-10", lines: [
    "Olympus Forever raid organizers can schedule a guild raid from a completed availability poll. Tied dates stay available until an organizer chooses and confirms one.",
    "A guild raid can repeat weekly or every other week in its organizer’s chosen time zone. Each occurrence has its own signup list. Organizers can change one raid or stop future scheduling in Discord.",
    "When Discord briefly delays confirmation of a verified PRIME role change in Olympus Forever, the bot can check the result again without repeating the role change.",
  ]},
  {build: ".335", date: "2026-12-10", lines: [
    "In Olympus Forever, guild raid organizers and private raid team managers can schedule from reusable class, specialization and role seat limits. Members see a confirmed seat or waitlist after signing up. Organizers can offer an open seat to a waitlisted participant.",
    "Moderators reviewing cross-server bans can see which server removed a ban when Discord’s audit record confirms it. Abandoned historical comparisons now have scheduled cleanup.",
    "An approved historical comparison can resume short Discord rate limits and recheck permissions and unbans before applying a decision. Members’ own account downloads include raid seat and waitlist changes.",
  ]},
  {build: ".334", date: "2026-12-10", lines: [
    "The owner can review historical ban differences between Asmongold and Olympus Forever. The private panel shows confirmed copies, appeals and exceptions, then checks both servers again.",
    "A fresh PRIME roster can now trigger additional membership checks in Olympus Forever while the roster is still valid.",
  ]},
  {build: ".333", date: "2026-12-10", lines: [
    "In Olympus Forever, raid attendees can choose their class and specialization and share a private note with the event organizers. Organizers can set composition targets and see how many assigned players fill each one.",
    "The Forever PRIME access census revisits deferred members after a fresh roster arrives. Officers can see separate totals for ordinary scans and these rechecks.",
  ]},
  {build: ".332", date: "2026-12-10", lines: [
    "Raid organizers can set a signup deadline in Olympus Forever. Members can withdraw until the raid starts. Organizers can open a filtered waitlist to fill a vacant seat.",
    "Authorized moderators can continue a ban-list comparison across private Discord controls. The final counts require two matching reads.",
    "The Forever raid hub links to the existing Raid-Helper signup forum. Guild officers can check PRIME role reconciliation separately from the guild chat visibility report.",
  ]},
  {build: ".331", date: "2026-12-10", lines: [
    "Forever raid organizers can poll attendees on dates and export their rosters and attendance in Discord. Members can copy their upcoming personal raid calendar.",
  ]},
  {build: ".330", date: "2026-12-10", lines: [
    "Olympus Forever has Discord raid-team and guild-access controls. The moderation comparison distinguishes original bans from mirrored bans.",
  ]},
  {
    build: ".329", date: "2026-12-03", lines: [
      "The owner can recheck 📋prime-applications and 🔍prime-application-review by their original Discord channel IDs. Setup verifies each channel’s permissions and pinned application buttons.",
    ],
  },
  {
    build: ".328", date: "2026-12-03", lines: [
      "PRIME application channel setup now recognizes the server’s Muted and Quarantine restrictions and identifies unexpected permission changes for the owner to review.",
    ],
  },
  {
    build: ".327", date: "2026-12-03", lines: [
      "Apply for OLYMPUS PRIME membership in Discord or on the website. Both show the same application and moderator decision.",
    ],
  },
  {
    build: ".326", date: "2026-11-29", lines: [
      "The Watcher checks each verified Member’s Discord standing even when WoW saves only part of the current promotion checklist. Officers can see which candidates need a fresh checklist before promotion.",
    ],
  },
  {
    build: ".325", date: "2026-11-29", lines: [
      "Officers can see a verified Member’s Discord standing in the desktop roster even when WoW saves without a promotion checklist. A promotion still requires a fresh checklist and an officer click in WoW.",
    ],
  },
  {
    build: ".324", date: "2026-11-29", lines: [
      "The Watcher rechecks Members’ Discord standing after their first Veteran check. Officers can see changes in the desktop roster between Syncs. Each promotion still takes an officer click in WoW.",
    ],
  },
  {
    build: ".323", date: "2026-11-29", lines: [
      "The officer roster shows when a Member’s Discord standing was checked and whether it meets the Knight requirement for Veteran. Interrupted lookups can resume without another Sync.",
    ],
  },
  {
    build: ".322", date: "2026-11-29", lines: [
      "The officer Watcher resumes unfinished Member and Veteran checks in the background. Discord observations show when the guild roster was last seen. Each promotion still requires an officer click.",
    ],
  },
  {
    build: ".321", date: "2026-11-29", lines: [
      "An officer can open a ready Initiate's promotion after Sync even if other members have logged in, logged out or gained a level. Each promotion still requires an officer click.",
    ],
  },
  {
    build: ".320", date: "2026-11-29", lines: [
      "The officer desk has separate queues for Member promotions, Veteran promotions and inactive removals. Each guild action requires an officer click.",
      "Sync checks eligible guild Members against current Discord Knight ranks for Veteran promotion.",
    ],
  },
  {
    build: ".319", date: "2026-11-27", lines: [
      "Raid charter diagnostics distinguish the first access check, the automatic retry and a retry you request. These diagnostics contain no member or session identifiers.",
    ],
  },
  {
    build: ".318", date: "2026-11-27", lines: [
      "When a temporary connection or server problem interrupts opening a raid charter, the form checks access again automatically. If the second check fails, choose Check current access to try again.",
    ],
  },
  {
    build: ".317", date: "2026-11-27", lines: [
      "When Check current access opens your raid charter form, the earlier warning clears immediately.",
    ],
  },
  {
    build: ".316", date: "2026-11-27", lines: [
      "Find a standing raid team, list your verified character for recruitment, and confirm a starter or reserve offer. Team leaders can schedule raids from the standing roster.",
    ],
  },
  {
    build: ".315", date: "2026-11-27", lines: [
      "After signing in, members can read the voluntary guild bank contribution instructions directly on the home page.",
    ],
  },
  {
    build: ".314", date: "2026-11-27", lines: [
      "The officer desk has shortcuts for ready Initiates and Initiates offline at least seven days. Inactive rows show the applicable threshold. Tools and View open above the roster.",
      "Officers can check all current Members for Veteran in one Sync. Each promotion still requires an officer click. The single-character button also fits inside the Guild window.",
    ],
  },
  {
    build: ".313", date: "2026-11-26", lines: [
      "Officers can filter and sort the roster from its column headings. The same desk shows members, promotion candidates and inactive members, with guild activity and operations under Tools.",
      "Officers can review names together and press the action button once per character. The desk tracks outstanding requests and explains the next step for held promotions and Sync.",
    ],
  },
  {
    build: ".312", date: "2026-11-26", lines: [
      "Officers can look up verified Discord handles in the desktop roster while WoW is open. Initiate checks restart when the exported roster changes.",
      "The guild directory shows which guilds have a roster source. Staff can see confirmed Discord guild-role removals in recruitment review.",
      "The governance book and contribution ledger now use the same voluntary contribution policy as the home page.",
    ],
  },
  {
    build: ".311", date: "2026-11-26", lines: [
      "The Inactive tab offers a Remove button for each reviewed character. One officer click requests one removal. The next name appears after the guild roster confirms the departure.",
      "Officers can check a selected Member for a Veteran promotion when WoW leaves the realm blank. Each rank change requires a fresh recommendation and an officer click.",
    ],
  },
  {
    build: ".310", date: "2026-11-26", lines: [
      "Known verified Initiates get priority in promotion checks. Officers can review the recommended in-game rank and promote each character with one click.",
      "Filter the inactive roster by one or more classes. The Initiates 7d+ option lists OLYMPUS PRIME Initiates who have been offline for at least seven days and are eligible for removal.",
    ],
  },
  {
    build: ".309", date: "2026-11-26", lines: [
      "Guild activity now shows one event per row. Officers can page through the journal, search for a character or officer, and return to their filtered member list.",
      "The roster sort button shows asc or desc for the selected column.",
    ],
  },
  {
    build: ".308", date: "2026-11-26", lines: [
      "Officers can open the roster, see when a verified Initiate is ready for a promotion, and review inactive members together using the in-game roster.",
    ],
  },
  {
    build: ".307", date: "2026-11-26", lines: [
      "Browse guild rosters and look up linked characters. Raid views show capacity and signups. Guild bank contributions are voluntary.",
      "The officer workspace brings guild activity, roster filters and verification sync together. Promotions require an officer click.",
    ],
  },
  {
    build: ".306", date: "2026-11-24", lines: [
      "Fern’s verified list can show a member’s Discord handle even when the member first requested a code before their profile existed. A missing handle can be filled after verification without another whisper.",
      "Near the ten-minute cutoff, the Watcher can carry the original signed whisper into delayed verification. Members can keep the code they already sent.",
    ],
  },
  {
    build: ".305", date: "2026-11-24", lines: [
      "A small clock difference could leave a valid verification whisper waiting for officer recovery. Olympus now uses the database clock to check the ticket and record the link. Signed whispers that arrive at the ten-minute cutoff go through the existing delayed verification checks.",
    ],
  },
  {
    build: ".304", date: "2026-11-24", lines: [
      "Fern can see all online Initiates and whisper verification instructions to an unverified character. Members can reply GOT IT. The officer’s addon records when WoW reports the send and when the character acknowledges it.",
    ],
  },
  {
    build: ".303", date: "2026-11-23", lines: [
      "PRIME officers can receive a private Windows alert when a newly verified Initiate is ready. One safe reload brings the completed checks into WoW, where the officer reviews and clicks each promotion.",
    ],
  },
  {
    build: ".301", date: "2026-11-22", lines: [
      "The roster can load a completed set of Initiate checks in one reload even when another guild member comes online while the Watcher is checking.",
    ],
  },
  {
    build: ".300", date: "2026-11-22", lines: [
      "A fresh PRIME roster now queues Initiate checks automatically. Officers can see results in the Watcher desktop window while WoW stays open, or load them together in game. Each promotion still requires its own officer click.",
    ],
  },
  {
    build: ".299", date: "2026-11-21", lines: [
      "The PRIME Guild Master can check selected Initiates against the latest trusted roster when WoW leaves the realm blank. Each promotion still needs a separate officer click.",
    ],
  },
  {
    build: ".298", date: "2026-11-21", lines: [
      "The PRIME guild master can refresh Discord verification when WoW leaves the realm blank. The Watcher checks the complete roster, and the Worker compares it with the last trusted roster.",
    ],
  },
  {
    build: ".297", date: "2026-11-17", lines: [
      "Staff can read one Discord account directly while keeping a paused scan. A fresh review and separate confirmation are still required before any role change.",
    ],
  },
  {
    build: ".293", date: "2026-11-17", lines: [
      "Eligible Knights can be reviewed for Veteran through separate current rank checks and one attended click per step. Existing uncertain history remains preserved.",
      "Verify 0.6.42 shows an observed Member rank clearly when earlier promotion history still needs review, without clearing that history or enabling another command.",
      "The Guild tab offers the next rank check after a Knight reaches Member, while incomplete or unknown promotion history stays protected.",
    ],
  },
  {
    build: ".292", date: "2026-11-17", lines: [
      "Corrected a startup issue that could prevent staff from reviewing old role operations. Reviews preserve the original records; any new grant still needs its own current confirmation.",
    ],
  },
  {
    build: ".291", date: "2026-11-17", lines: [
      "Staff can distinguish where a guarded role read stopped without exposing account or request details. Existing role-operation history stays preserved.",
    ],
  },
  {
    build: ".290", date: "2026-11-17", lines: [
      "Staff can identify the failed step of a held-role review without recording account details or response bodies. A failed review keeps the role change on hold.",
    ],
  },
  {
    build: ".289", date: "2026-11-17", lines: [
      "The staff role comparison keeps accounts already read when Discord asks it to wait. Resume continues after them; role repairs still require a separate fresh review and confirmation.",
    ],
  },
  {
    build: ".288", date: "2026-11-17", lines: [
      "Verify 0.6.41 signs accented character names consistently with the server. Existing invalid proofs stay held; a fresh in-game whisper is needed after the officer addon updates.",
    ],
  },
  {
    build: ".287", date: "2026-11-16", lines: [
      "The staff role comparison keeps completed results when Discord asks it to wait. Resume continues the same check after the confirmed wait; uncertain results stay on hold.",
    ],
  },
  {
    build: ".285", date: "2026-11-16", lines: [
      "The officers' addon (Verify 0.6.40, Watcher 0.6.41) can now run a fresh Check for verified Initiates. Promotion to Member still needs a current recommendation and a separate officer click in game. Old attempts stay recorded.",
      "The staff page compares Discord roles with current guild links and shows why checks are on hold. An old role change with an unknown result can receive a separate starting point without being replayed. After that decision, new grants need their own checks and existing rank-role removals stay manual for that account. Bans, erased accounts and undoing the bot's own new grant still follow their existing rules.",
      "Staff can now review a stored verification whisper against its original code request and a fresh guild roster. Earlier uploads are not changed. A verification mail stays on hold when the sending character cannot be confirmed.",
      "A newly recorded delayed whisper can establish a first character link using its signed send time, original code request and a fresh guild roster. Refreshing an existing link still needs a new code and a Sync within ten minutes. Earlier rejected or uncertain uploads are not sent again automatically.",
    ],
  },
  {
    build: ".283", date: "2026-11-15", lines: [
      "Verify 0.6.39 and Watcher 0.6.40 identify the Steward rank table. Promotion buttons still need the separately reviewed policy activation and fresh evidence; old attempts stay preserved.",
      "Admins can compare live Discord roles and preview the inactive Steward mapping. Activation needs reviewed effects; corrections keep holds on manual roles and unknown outcomes.",
      "A canonical routine rank removal proven never dispatched no longer blocks a fresh eligible correction. Old attempts remain recorded and uncertain outcomes stay held.",
    ],
  },
  {
    build: ".282", date: "2026-11-14", lines: [
      "Application reviews explain failed reads more clearly and offer a deliberate retry. A lost answer to a change still requires checking the current record before repeating it.",
      "Watcher 0.6.39 shows local queue capacity and held outcomes more clearly. Existing privacy, verification and promotion safeguards remain in place.",
    ],
  },
  {
    build: ".280", date: "2026-11-13", lines: [
      "Guild tools keep verification, roster checks and promotion controls consistent with the current rank rules. Promotions still require fresh evidence and a deliberate officer click.",
      "Roster discovery remains useful while rank evidence is held. The addon and Watcher must be updated together to 0.6.38.",
      "Supported older financial correspondence is blanked locally. Unsupported originals remain held, and member downloads leave out mail receipts.",
      "Roles, governance pages and calendar controls have clearer wording and improved phone layouts.",
    ],
  },
  {
    build: ".279", date: "2026-11-12", lines: [
      "Verify 0.6.37 preserves actual session promotion history at the save boundary and records current native rank observations separately from missing older receipts.",
      "Guild-tab controls distinguish a ready promotion, a needed readiness check and a held prior attempt. Each promotion still needs one deliberate click and a native rank confirmation.",
    ],
  },
  {
    build: ".278", date: "2026-11-12", lines: [
      "Verify 0.6.36 uses a secure native promotion button for one rank step per click, replacing the blocked direct addon call.",
      "Current eligibility is checked before each command. A promotion is confirmed only by a newer complete guild roster; uncertain attempts stay held.",
    ],
  },
  {
    build: ".277", date: "2026-11-12", lines: [
      "The public addon download now serves Verify 0.6.35, matching the current version manifest and setup page.",
    ],
  },
  {
    build: ".276", date: "2026-11-12", lines: [
      "The guild roster shows known Discord names beside verification status, with a promotion control for current supported recommendations.",
      "Officers can request one bounded check of up to twenty verified Initiates, then load the dated result. A check never promotes anyone.",
      "Promotion uses one deliberate rank step at a time and checks the resulting native rank. Unconfirmed attempts remain held; no promotion is automatic.",
    ],
  },
  {
    build: ".275", date: "2026-11-12", lines: [
      "Recognized verification records now appear consistently in roster status and promotion checks, without changing original link dates.",
      "Released character links show as unverified or pending. Uncertain or blocked links stay held, and promotions still require fresh checks and a separate click.",
    ],
  },
  {
    build: ".274", date: "2026-11-11", lines: [
      "Selected-character promotion recommendations remain available for up to ten minutes within their original roster deadline, giving officers time to load and review them.",
      "Promote still requires a separate click and current in-game identity, rank and permission checks. Expired or uncertain results stay held; no promotion is automatic.",
    ],
  },
  {
    build: ".273", date: "2026-11-11", lines: [
      "Officers can request fresh promotion evidence for a selected character without repeating the full roster scan. Earlier discovery keeps its original dates.",
      "A fresh result still requires current native identity, rank and permission checks. Checking a character never promotes them automatically.",
    ],
  },
  {
    build: ".272", date: "2026-11-11", lines: [
      "Normal verification updates elsewhere no longer invalidate an unchanged roster scan. Each selected page still checks current account links and privacy before returning recommendations.",
      "Watcher 0.6.31 distinguishes a changed scan source from an invalid response. Stopped scans remain held; promotions still require fresh evidence and a deliberate officer action.",
    ],
  },
  {
    build: ".271", date: "2026-11-11", lines: [
      "Promotion discovery follows Discord reset headers and preserves successful page checks during bounded retries. Already-higher native ranks avoid needless role requests.",
      "Watcher 0.6.30 keeps all 50 roster pages available by sharing the existing retry/recheck budget. Discovery and fresh promotion permission remain separate.",
    ],
  },
  {
    build: ".270", date: "2026-11-11", lines: [
      "Promotion scans can wait through temporary rate limits within their original deadlines and read budgets. Unresolved or expired evidence still holds promotions.",
      "The roster explains the last loaded scan, partial coverage and recovery state separately from the Watcher process and current verification.",
    ],
  },
  {
    build: ".269", date: "2026-11-11", lines: [
      "The roster separates verified Initiates from fresh promotion recommendations and explains incompatible promotion data.",
      "Sync shows your local request time separately from the loaded server list and roster dates. A reload request does not confirm server processing.",
    ],
  },
  {
    build: ".268", date: "2026-11-10", lines: [
      "Olympus Verify 0.6.29 separates dated linked observations from current verification status and adds filtered, attended Initiate-to-Member promotion tools.",
      "The Watcher refreshes its display lists after confirmed uploads. Discord replies point to current server status instead of the separate guild-approval screen.",
    ],
  },
  {
    build: ".267", date: "2026-11-10", lines: [
      "Olympus Verify 0.6.28 supports the documented Olympus census checkpoint for an optional local preview. It sends no census automatically.",
      "Verification messages point to Discord /verify-status. Companion displays receive delivery status without codes or proof details; current server checks still decide access.",
    ],
  },
  {
    build: ".266", date: "2026-11-10", lines: [
      "Reduced delays in guild rank synchronization and preserved pending work when a separate queue wake fails.",
    ],
  },
  {
    build: ".265", date: "2026-11-10", lines: [
      "Background guild rank checks now use narrower audit lookups while retaining the same eligibility and safety checks.",
    ],
  },
  {
    build: ".264", date: "2026-11-10", lines: [
      "The Watcher can resume pending role checks independently while guarded lease cleanup reports bounded provider failures.",
    ],
  },
  {
    build: ".263", date: "2026-11-10", lines: [
      "Role sweeps retain their own lease cleanup attempt when acquisition acknowledgement is unconfirmed.",
    ],
  },
  {
    build: ".262", date: "2026-11-10", lines: [
      "Independent sync work and saved transfer observations recover without replaying unresolved originals.",
    ],
  },
  {
    build: ".261", date: "2026-11-10", lines: [
      "Addon bridge requests now receive bounded delivery receipts from their configured guild collector.",
    ],
  },
  {
    build: ".260", date: "2026-11-10", lines: [
      "Guild rank updates now continue through the public Worker route across queued batches.",
    ],
  },
  {
    build: ".259", date: "2026-11-10", lines: [
      "Guild rank handoff diagnostics now remain visible across deferred callbacks.",
    ],
  },
  {
    build: ".258", date: "2026-11-10", lines: [
      "Guild rank reconciliation now reports bounded handoff failures for reliable operator follow-up.",
    ],
  },
  {
    build: ".257", date: "2026-11-10", lines: [
      "Guild rank updates continue reliably across bounded sync batches.",
    ],
  },
  {
    build: ".256", date: "2026-11-10", lines: [
      "Guild rank changes are reconciled after each roster sync.",
    ],
  },
  {
    build: ".255", date: "2026-11-10", lines: [
      "Guild rank changes are processed across the full roster after syncing.",
    ],
  },
  {
    build: ".254", date: "2026-11-10", lines: [
      "Guild rank updates continue across the full roster after syncing.",
    ],
  },
  {
    build: ".253", date: "2026-11-10", lines: [
      "Guild rank updates continue through bounded production batches after a roster sync.",
    ],
  },
  {
    build: ".252", date: "2026-11-10", lines: [
      "Verification delivery resumes after time away. Account updates keep moving when an older request is held.",
    ],
  },
  {
    build: ".251", date: "2026-11-10", lines: [
      "Verification mail keeps separate delivery records. Donation records expire from their original observation date.",
    ],
  },
  {
    build: ".250", date: "2026-11-10", lines: [
      "Legacy Watcher installations retain their existing verification forwarding. Membership-only verification keeps its original native-evidence checks.",
    ],
  },
  {
    build: ".249", date: "2026-11-10", lines: [
      "Account update batches finish after one complete roster traversal. Fresh verification whispers and donation receipts retain their own delivery records.",
    ],
  },
  {
    build: ".248", date: "2026-11-10", lines: [
      "Status checks do not start account updates. Inactive modes keep their original request behavior.",
    ],
  },
  {
    build: ".247", date: "2026-11-10", lines: [
      "Donation observations are included in account-copy accounting and cleanup. Sync status keeps its lightweight request path.",
    ],
  },
  {
    build: ".246", date: "2026-11-10", lines: [
      "Rank-update continuations now use the supported request mode and refuse redirects.",
    ],
  },
  {
    build: ".245", date: "2026-11-10", lines: [
      "Rank updates continue while the current request has room, with the same per-account identity and request-budget checks.",
    ],
  },
  {
    build: ".244", date: "2026-11-10", lines: [
      "Verification, access checks and donation pages preserve the core service's startup order.",
      "Donation privacy handling remains available independently of opening the ledger.",
    ],
  },
  {
    build: ".243", date: "2026-11-10", lines: [
      "Queued verification proofs keep their original ownership and receive explicit server outcomes.",
      "Watcher 0.6.21 improves mixed old-and-new verification batches without discarding pending evidence.",
      "Access diagnostics and role refreshes load the existing verification checks when needed.",
    ],
  },
  {
    build: ".242", date: "2026-11-10", lines: [
      "Verified character ranks refresh through continuing batches after a roster sync.",
      "OlympusVerify 0.6.22 adds persistent verification intake, mail handling and donation observations with Watcher 0.6.20.",
      "Use Verify my character on the site, or ask High Council to use /olympus check for access diagnostics.",
      "Character nicknames use <Guild Name>; the previous nickname can still be restored.",
    ],
  },
  {
    build: ".241", date: "2026-11-09", lines: [
      "Recent in-game rank changes get priority while older rank updates catch up.",
      "Existing verification and account-safety checks still apply.",
    ],
  },
  {
    build: ".240", date: "2026-11-08", lines: [
      "Promotions and demotions keep syncing after older cosmetic rank roles are retired.",
      "The official OlympusVerify addon stays at 0.6.21.",
    ],
  },
  {
    build: ".239", date: "2026-11-08", lines: [
      "Role cleanup coordinates with background rank checks.",
      "Verified guild ranks keep updating after legacy roles are cleaned up.",
    ],
  },
  {
    build: ".238", date: "2026-11-08", lines: [
      "New guild rank changes take priority over older role reconciliation work.",
      "Background rank checks continue while the officer roster is fresh.",
    ],
  },
  {
    build: ".237", date: "2026-11-07", lines: [
      "An unrecognized roster rank no longer blocks updates for other verified characters.",
      "Characters with uncertain rank data stay on hold until their rank is confirmed.",
    ],
  },
  {
    build: ".236", date: "2026-11-06", lines: [
      "The official verification addon download is available with the roster performance repair.",
      "The addon remains version 0.6.21 with the same roster performance repair.",
    ],
  },
  {
    build: ".235", date: "2026-11-06", lines: [
      "The verification addon reuses unchanged roster snapshots to reduce background CPU use.",
      "Manual Sync and in-game verification keep their existing checks.",
    ],
  },
  {
    build: ".234", date: "2026-11-06", lines: [
      "An old unproven character link no longer blocks a freshly verified character from using the nickname buttons.",
      "Current character proof, guild standing and Discord nickname permissions are still required.",
    ],
  },
  {
    build: ".233", date: "2026-11-06", lines: [
      "Use one Olympus rank at a time, with guild access provided by that rank. Uncertain evidence keeps changes on hold.",
      "Verified members can choose a character-and-guild nickname and restore their previous server nickname.",
      "A movable pending-sync alert lets officers flush verification with one click or key press.",
      "Officer queues use the live Veteran and Member ranks. Each invite, promotion or removal requires attended native checks.",
    ],
  },
  {
    build: ".232", date: "2026-11-05", lines: [
      "Native rank checks use the current guild ladder and keep shared guild access alongside the correct rank label.",
      "Keep verification codes pending until the exchange is acknowledged; refreshing roster evidence does not consume them.",
      "The current named ladder includes Stewart; its new rank label grants no extra staff powers.",
      "Native ranks do not create Council appointments. Uncertain roster or provider outcomes keep role changes on hold.",
    ],
  },
  {
    build: ".231", date: "2026-11-05", lines: [
      "Fix a database compatibility issue that could leave Discord membership access waiting after verification succeeded.",
      "Existing account, guild and privacy checks still apply before access can be granted.",
    ],
  },
  {
    build: ".230", date: "2026-11-05", lines: [
      "Verification reports confirmed membership separately from Guild Member access and shows when access is on hold.",
      "A fresh in-game verification can restore missing Guild Member access after the launch access checks pass.",
      "Discord verification instructions name OLYMPUS PRIME and direct members to their current account instructions or an officer for help.",
    ],
  },
  {
    build: ".229", date: "2026-11-05", lines: [
      "OLYMPUS PRIME is the flagship. Legacy Olympus and Olympus I names remain recognized without changing signed records.",
      "Staff can scan native roster recommendations for Knight promotions, verified Initiates and advisory space review. Each promotion needs a fresh check and an attended click.",
      "The launch desk offers a short guild message and expanded verification bulletin. Unknown guild state remains held for invites.",
    ],
  },
  {
    build: ".228", date: "2026-11-04", lines: [
      "The role directory and governance book link to matching ranks, offices and articles. Admin settings group related tools.",
      "The guide library includes updated Forever class advice and a raid-team planning reference.",
      "The Discord command update prepares /raid hub and direct scheduling and roster commands alongside /event.",
      "Site controls reflow at higher zoom on narrow screens. Login artwork credits identify the stills and the optional portal render.",
      "Ordinary application declines remain eligible for account erasure. Erasure requests tied to an older denial without verified decision evidence go to private staff review.",
    ],
  },
  {
    build: ".227", date: "2026-11-03", lines: [
      "Verification can require a fresh roster and matching native character identity before an account is linked.",
      "The officer addon records completed gold transfers and collected mail for local reconciliation; transfers never automatically grant benefits.",
      "The Companion aggregate feed remains off pending live producer evidence and realm mapping.",
    ],
  },
  {
    build: ".226", date: "2026-11-03", lines: [
      "The bot owner can use raid-announcement buttons, see their signup on event rosters and record their own post-start attendance without character verification.",
      "Ordinary member checks, event limits, account safety and staff permissions remain in place.",
    ],
  },
  {
    build: ".225", date: "2026-11-02", lines: [
      "The bot owner can use private Discord utilities without a verified character. Everyone else retains the existing verification requirement; account safety and staff permissions still apply.",
    ],
  },
  {
    build: ".224", date: "2026-11-02", lines: [
      "The twelve reserved High Council portfolios now share a cohesive Imperial Cabinet naming convention, with existing office keys, appointments and historical ballots preserved.",
      "The private /olympus hub brings verification, guides, talents, opted-in Workshop lookup, branches and guild roles together. Leadership seats stay reserved; Treasury offers remain paused.",
    ],
  },
  {
    build: ".223", date: "2026-11-02", lines: [
      "Applicant cards now show one class icon beside the colored class name. Discord portraits still require the applicant’s separate consent and fall back to the neutral member emblem.",
    ],
  },
  {
    build: ".222", date: "2026-11-01", lines: [
      "The private raid hub brings event selection, signup preferences, rosters and organizer forms together; existing reminder and attendance safeguards remain.",
      "Council guides distinguish the Minister of Propaganda from technical architecture, and use consistent portfolio titles without changing appointments or access.",
      "Organization connections use a tree layout with card-border ports. Resource cards use existing game artwork with readable text overlays.",
      "Site updates are owner-only. Applicant portrait consent stays intact, with a neutral fallback and one class badge. The retired external news promotion is removed.",
      "The beta-role and channel-permission audit is recorded separately; membership assignments and live-release activation remain unchanged.",
    ],
  },
  {
    build: ".221", date: "2026-11-01", lines: [
      "Role search handles regional names and punctuation; the rank crosswalk gives one clear portal-access summary.",
      "Launch guidance advances to the announced first raid date after launch, without inventing a regional raid-unlock time.",
      "Namespaced account commands open the existing private controls. Forever guides share the current catalogue, and Workshop orders prepare an explicitly unsent commission draft.",
      "Officer request release cannot unlink an existing character. Database schema, privacy safeguards and optional integration gates are unchanged.",
    ],
  },
  {
    build: ".220", date: "2026-11-01", lines: [
      "Verification and raid instructions name the renamed Discord channels. Existing channel IDs and routing remain unchanged.",
      "Raid notices support RSVP buttons or the website calendar; the raid leader confirms the roster. Reminders still require an explicit organizer opt-in.",
      "This guidance update changes no permissions, privacy rules, database schema or optional integration gates.",
    ],
  },
  {
    build: ".219", date: "2026-10-31", lines: [
      "Submitted and Under review applications can be edited in place. Original submission and review history stay on record.",
      "Main, declared alts, class, specialization, optional builds, availability, track and notes can be updated. Old or stale editors must reload before saving.",
      "Role families have one clear specification with separate regional and class duties. Leadership seats remain reserved appointments.",
      "Private /raid and /event commands share the website calendar and seven signup preferences. Authorized officers can arm one reminder and lock attendance after start.",
      "Discord guide, talent, Workshop, Treasury, Stockades, Council, branch and launch references use the existing website sources and preserve private access boundaries.",
      "No schema or external integration is activated. The relay stays unmounted pending publisher confirmation; cosmetic dispatch, Army publishing and Olympus Link remain OFF.",
    ],
  },
  {
    build: ".218", date: "2026-10-30", lines: [
      "Ten native ranks, twelve separate Council portfolios and the guild ministries share one role directory. Institutions and historical mandates are labelled separately.",
      "Role guides retain distinct duties, regional remits and collaborators. Leadership seats remain reserved appointments, with no public application shortcut.",
      "Class and profession guides, curated addons and new tools accompany an animated talent comparison. Dated sources and provisional advice stay labelled.",
      "The practical Officer Operational Guide has one home. The Treasury strategy is restricted to officers and above; public reference material stays separate.",
      "Home and Apply separate the announced global launch from website entry and guild invite scheduling. Optional writ proposals remain inactive, with no assumed revenue.",
      "Privacy and provider safeguards remain in place. Uncertain host outcomes, real game validation and optional activation are reported separately.",
    ],
  },
  {
    build: ".204", date: "2026-10-26", lines: [
      "Name-reservation defaults now use North America's announced 27 October, 20:00 UTC opening. Saved administrator settings still take precedence.",
      "Beta dates identify Blizzard's later planned shutdown, with its source and announcement date, rather than claiming the server closure was observed.",
      "Guild direction uses realmless ruleset terminology. Raid guides cover 10-, 20- and 40-player encounters; planning-name rules remain local, not a Blizzard availability check.",
      "Dated talent evidence, publisher adoption and real game acceptance remain separate from these factual-copy corrections. Optional service and provider gates stay unchanged.",
    ],
  },
  {
    build: ".197", date: "2026-10-24", lines: [
      "The owner-supplied guild tabard is the crest across the guild hall, sign-in, Army, rank planning and legal pages. Footer attribution ends at the code-licence notice.",
      "Canonical legal pages stay available without JavaScript. Optional login motion can be hidden, and reduced-motion/data-saving visits retain the approved stills.",
      "Declared talent builds need separate voting-board sharing consent. Branch links need publication consent and current account checks; neither grants a role or verifies a game character.",
      "Army import and watcher restart/custody follow-ups preserve unknown outcomes. Publisher adoption, real game checks and optional feature activation remain separate gates.",
    ],
  },
  {
    build: ".196", date: "2026-10-23", lines: [
      "Public PvE Alliance direction, an Olympus-only Discord directory with opt-out, applicant portraits beside class icons, and listings for all native ranks and extended offices.",
      "Army review, rank planning and legal pages share the guild hall. The approved local helper stays local; unified guild export still requires publisher adoption.",
      "The nine-class talent planner supports comparisons and private application build attachments. Displayed calculations do not claim verified live game statistics.",
      "Optional Town Crier, Stream Shield, Workshop and Treasury controls; Discord webhooks and cosmetic roles require operator configuration. Olympus Link remains off.",
    ],
  },
  {
    build: ".176", date: "2026-10-19", lines: [
      "Community viewing recognizes site administrators and current Guild Member Discord roles; member actions retain their existing verification checks.",
      "Appointment searches accept current Discord members by name or user ID without a website sign-in, with separate consent for published names and characters.",
      "A more compact organization chart, steady section buttons and a simpler signed-in header.",
    ],
  },
  {
    build: ".169", date: "2026-10-18", lines: [
      "A centered portal entry, grouped navigation, faster voting sections and clearer source dates.",
      "A native nine-class Forever talent planner with Classic comparison, curated addons and guides, and sourced game updates while News is enabled.",
      "Recommendation searches can show public Discord pictures. Co-GM is included in the owner-directed Council proposal; formal charter approval remains pending.",
    ],
  },
  {
    build: ".167", date: "2026-10-18", lines: [
      "Smoother page and voting-board navigation, your Discord picture on Home, and a simpler entry page.",
      "A full-window organization chart with drag-to-pan, a clearer Council overview, wrapping private status codes and optional original game cursors.",
      "Explicit officeholder account links can show current Discord names and verified characters to confirmed members after agreement. Role, launch and activation settings stay unchanged.",
    ],
  },
  {
    build: ".157", date: "2026-10-15", lines: [
      "Raid events support organizer roster decisions, capacity limits and optional reminder mentions.",
      "Guild guidance clarifies native ranks and appointed offices.",
      "The planned beta reset preserves leadership and Council roles.",
    ],
  },
  {
    build: ".154", date: "2026-10-13", lines: [
      "Guild pages and downloads require Discord sign-in. The sign-in screen and required privacy and terms pages remain public.",
      "The adopted operational charter and organization explorer share the guild hall's Warcraft theme, with chart and list views, office mandates and rank distinctions.",
      "The updated AddOn offers roster verification guidance and individual editable whisper reminders. Automatic erasure and QR signing remain paused.",
    ],
  },
  {
    build: ".153", date: "2026-10-11", lines: [
      "Browser verification can preserve a request after an interrupted connection.",
      "The feature remains unavailable until the game and browser check passes.",
    ],
  },
  {
    build: ".152", date: "2026-10-11", lines: [
      "Role backfill preserves its selected membership mode across waits and its original account link when central settlement is in use. Changed selections stay held.",
      "A configured Moderator is included in staff-access observations during erasure; staff roles are not automatically removed. These fixes enable no features.",
    ],
  },
  {
    build: ".151", date: "2026-10-11", lines: [
      "A roster-history download without its original account link now asks for attended review. A fresh Discord sign-in alone cannot create that link.",
      "Other connection and data-validation failures keep their existing response; this guidance does not activate erasure or change access.",
    ],
  },
  {
    build: ".143", date: "2026-10-10", lines: [
      "Administrators can review the current beta identity and request convergence of its approved guide and channel introductions.",
      "Uncertain publication stays held for inspection. A newer selection keeps its own authority; merging this source posts nothing.",
      "Privacy write admission has an explicit installation gate. Erasure, retention and the signing feature remain paused.",
    ],
  },
  {
    build: ".134",
    date: "2026-10-10",
    lines: [
      "Event organizers can separately opt in to one raid-signups reminder for an event revision. Existing events stay opted out.",
      "Reminders become due sixty minutes before the start. Scheduler delays or outages can prevent delivery; nothing is sent after the start.",
      "Editing cancels consent. Lost delivery answers stay held for message inspection, with no automatic resend or attendee mentions.",
    ],
  },
  {
    build: ".133",
    date: "2026-10-10",
    lines: [
      "Staff site-data deletion now finishes together with its audit record, so a failed step does not leave a partial cleanup.",
      "If completion cannot be confirmed, the site asks staff to inspect the account and audit record before trying again.",
      "This improves the existing site-only action. Complete account erasure and the proposed safety marker remain unavailable.",
    ],
  },
  {
    build: ".132",
    date: "2026-10-10",
    lines: [
      "Home and the guild guides use one checked current-beta identity. The full-release identity switch remains unavailable.",
      "Governance includes the reviewed 40-page draft PDF and its download package. These documents issue no appointments.",
      "Event organizers can preview, publish, reconcile and remove a Discord announcement. Automatic announcements and reminders remain off.",
    ],
  },
  {
    build: ".128",
    date: "2026-10-09",
    lines: [
      "The public Governance page contains the complete draft charter, search, chapter links and the adoption and appointment templates.",
      "Organization explains the proposed offices, ten guild ranks and all 95 requested role labels. Publication makes no appointments.",
    ],
  },
  {
    build: ".126",
    date: "2026-10-09",
    lines: [
      "Calendar edits keep the saved start time. At a repeated clock-change hour, choose the earlier or later occurrence for a new time.",
      "Calendar forms show the exact start in UTC and let you enter UTC directly. Times skipped by a clock change are refused.",
    ],
  },
  {
    build: ".115",
    date: "2026-10-03",
    lines: [
      "Community → News: notices from the administrators, the guild in figures and what is coming up, for confirmed members once the administrators switch it on.",
      "Home, Apply and /verify-status say plainly when Olympus I is full, from the officers' latest roster export, and show your own place in line.",
      "Administrators confirm that each person they name agreed to be named, and remove a name on request by typing Name withheld in its place.",
      "The privacy policy and terms describe News, a full guild, typed names and the backups.",
    ],
  },
  {
    build: ".114",
    date: "2026-10-02",
    lines: [
      "Community → Leadership lists the Guild Master and officers of Olympus I to Olympus X for confirmed members.",
      "The top bar shows your own Discord picture again.",
      "People search shows every name a member goes by: server nickname, display name and username.",
      "Battle.net sign-in is switched off. Verifying with the in-game whisper code works as before.",
      "A rename Blizzard requires asks the member to verify the new name and apply again; an ordinary rename keeps the link.",
    ],
  },
];

const ID = /^[A-Za-z0-9_-]{22}$/;
const DAY_S = 86400;
const LIVE = `retain_until > ${DB_NOW}`;
// The same reading of the stored switch as site-data.ts settingsFrom (bool): '1' or 'true' is on, anything else or no row is off.
export const NEWS_ON_SQL = "(SELECT value FROM site_settings WHERE key = 'newsOn') IN ('1', 'true')";
const ADMIN_COLUMNS = "SELECT id, title, body, revision, created_by, updated_by, created_at, updated_at, retain_until FROM site_news_notices";

type NoticeRow = { id: string; title: string; body: string; revision: number; created_at: number; updated_at: number; retain_until: number };
type AdminRow = NoticeRow & { created_by: string | null; updated_by: string | null };
const rowsOf = <T>(r: D1Result<unknown> | undefined): T[] => ((r?.results ?? []) as T[]);
// Members get no id (review of 3 Oct 2026): a notice's id is its operation id, whose first eight characters are the
// database second at which an administrator opened Admin -> News, and the staff-activity times members see are on the
// hour. The members' page reads only the title, the text and the three times (app.js communityNews), so nothing is lost;
// the staff views and the administrator's own copy keep the id.
const memberNotice = (r: NoticeRow) => ({ title: r.title, body: r.body, postedAt: r.created_at, editedAt: r.revision > 1 ? r.updated_at : null, until: r.retain_until });
const adminNotice = (r: AdminRow) => ({ id: r.id, ...memberNotice(r), revision: r.revision, createdBy: r.created_by, updatedBy: r.updated_by });
type NewsEditor370 = PublishedOfficeAuthority | 'forever-council';
const noticeDto = (r: AdminRow, editor?: NewsEditor370) => editor ? { id: r.id, ...memberNotice(r), revision: r.revision } : adminNotice(r);
const newsOnFrom = (env: Env, value: string | null | undefined) => settingsFrom(env, typeof value === "string" ? [{ key: "newsOn", value }] : []).newsOn;

// A new notice's operation id (Codex's finding 5, 3 Oct 2026): 22 base64url characters, the first eight the database's
// time when the server handed it out (48 bits, most significant first), then fourteen random ones. The id still matches
// ID, so the tables and every other path are unchanged.
const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function newOpId(dbNow: number): string {
  let head = "";
  for (let k = 7; k >= 0; k--) head += B64URL[Math.floor(dbNow / 64 ** k) % 64];
  return head + randomToken().slice(0, 14);
}
/**
 * The time in an operation id that matches ID. The prefix is not signed (review of 3 Oct 2026): it bounds a FIXED id, a
 * stale "Retry the same" whose form was opened more than opIssueMaxAgeS ago, and proves nothing about where an id came
 * from. A staff client that builds an id with the current time in it behaves exactly like a fresh form on this staff-only
 * route, which is harmless: such an id has no record yet, so it can only post a new notice, and its own record then guards
 * it like any other.
 */
function opIssuedAt(id: string): number {
  let t = 0;
  for (const c of id.slice(0, 8)) t = t * 64 + B64URL.indexOf(c);
  return t;
}

// ---------- the members' page ----------

type Masked = number | "few";
interface RosterWindow { joined: number; left: number }
interface AppWindow { firstSaved: Masked; decided: Masked }
interface StoredFigures {
  v: 1;
  asOf: number;
  latestId: number;
  dayBaseId: number | null;
  weekBaseId: number | null;
  countingSince: number | null;
  roster: { day: RosterWindow | null; week: RosterWindow | null };
  applications: { day: AppWindow; week: AppWindow };
}

const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const idOrNull = (v: unknown): v is number | null => v === null || (Number.isSafeInteger(v) && (v as number) > 0);
const masked = (v: unknown): v is Masked => v === "few" || (count(v) && (v === 0 || (v as number) >= 5));
const rosterWindow = (v: unknown): v is RosterWindow | null => v === null || (!!v && typeof v === "object" && count((v as RosterWindow).joined) && count((v as RosterWindow).left));
const appWindow = (v: unknown): v is AppWindow => !!v && typeof v === "object" && masked((v as AppWindow).firstSaved) && masked((v as AppWindow).decided);

/** The stored figures, only when every field has its shape; anything else reads as none (the page then shows no figures). */
function parseFigures(raw: string | null | undefined): StoredFigures | null {
  if (typeof raw !== "string") return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  const f = v as StoredFigures;
  if (!f || typeof f !== "object" || f.v !== 1 || !count(f.asOf) || !Number.isSafeInteger(f.latestId) || f.latestId <= 0) return null;
  if (!idOrNull(f.dayBaseId) || !idOrNull(f.weekBaseId) || !(f.countingSince === null || count(f.countingSince))) return null;
  if (!f.roster || !rosterWindow(f.roster.day) || !rosterWindow(f.roster.week)) return null;
  if (!f.applications || !appWindow(f.applications.day) || !appWindow(f.applications.week)) return null;
  return f;
}

/** What members see of the figures: an explicitly built object, never the stored row (no snapshot ids). The counting start is on the hour, like every roster time shown to members. */
function figuresDto(f: StoredFigures | null) {
  if (!f) return null;
  const rw = (w: RosterWindow | null) => (w === null ? null : { joined: w.joined, left: w.left });
  const aw = (w: AppWindow) => ({ firstSaved: w.firstSaved, decided: w.decided });
  return {
    asOf: f.asOf,
    countingSince: f.countingSince === null ? null : hourOf(f.countingSince),
    roster: { day: rw(f.roster.day), week: rw(f.roster.week) },
    applications: { day: aw(f.applications.day), week: aw(f.applications.week) },
  };
}

/**
 * GET /api/news: confirmed members, while News is on. One admitted batch: the switch again, the live notices, the seat
 * state, the cached figures, the directory's last change (on the hour) and (with the events feature) the next scheduled
 * events. Seconds throughout.
 */
export async function newsPage(request: Request, env: Env): Promise<Response> {
  const ctx = await communityContext(env, request, { guildRoleRead: true });
  const rateLimitAt705280=(ctx.subject)?consumeRateLimit280(`nr:${ctx.subject.discordId}`,NEWS_LIMITS.readsPerMin,60):null;
  if (rateLimitAt705280?.limited) {
    return apiJson({ error: "slow_down", message: "Too many pages in one minute. Wait a moment, then carry on." }, 429,rateLimitHeaders280(rateLimitAt705280));
  }
  const settings = await loadSettings(env);
  if (!settings.newsOn) return apiJson({ error: "news_off", message: "The News page is switched off." }, 404);
  const at = now();
  // Site announcements are separate from private guild figures and calendar data.
  if (new URL(request.url).searchParams.get('view')==='announcements') {
    if (!ctx.capabilities.applicantWrite || ctx.facts.banned) return apiJson({error:'forbidden'},403);
    const board=await admittedRead(env,ctx,'applicantWrite',[
      env.DB.prepare(`SELECT id,title,body,revision,created_at,updated_at,retain_until FROM site_news_notices
        WHERE op_hash GLOB 'forever:*' AND (${NEWS_ON_SQL}) AND ${LIVE} ORDER BY created_at DESC,id LIMIT ${NEWS_LIMITS.liveMax}`),
    ]);
    if(board===FENCE_REFUSED)return apiJson({error:'forbidden'},403);
    return apiJson({notices:rowsOf<NoticeRow>(board[0]).map(memberNotice)});
  }
  const seats = seatsPlan(env, at); // no account: the guild's state only, never anyone's place
  const withEvents = ctx.features.has("events");
  // The switch is judged again inside the admitted batch (review of 3 Oct 2026), as every write judges it inside its
  // statement: a page read racing an administrator switching News off gets news_off, never the payload. The read above
  // stays for launchAt and to spare the batch while News is off.
  const out = await admittedCommunityRead(env, ctx, [
    env.DB.prepare(`SELECT (${NEWS_ON_SQL}) AS news_on`),
    env.DB.prepare(`SELECT id, title, body, revision, created_at, updated_at, retain_until FROM site_news_notices WHERE ${LIVE} ORDER BY created_at DESC, id LIMIT ${NEWS_LIMITS.liveMax}`),
    ...seats.statements,
    env.DB.prepare("SELECT value FROM site_settings WHERE key = ?1").bind(FIGURES_KEY),
    leadershipStampStatement(env),
    // title and time only: never the creator, the details, the capacity or the sign-ups
    ...(withEvents
      ? [env.DB.prepare(`SELECT id, title, starts_at, duration_min FROM community_events WHERE op_id NOT LIKE 'team316:%' AND status = 'scheduled' AND starts_at > ?1 AND starts_at < ?2 ORDER BY starts_at, id LIMIT ${NEWS_LIMITS.eventsMax}`).bind(at, at + NEWS_LIMITS.eventsDays * DAY_S)]
      : []),
  ]);
  if (out === FENCE_REFUSED) return communityReadRefusal(env, request);
  if (rowsOf<{ news_on: number }>(out[0])[0]?.news_on !== 1) return apiJson({ error: "news_off", message: "The News page is switched off." }, 404);
  const k = seats.statements.length;
  const shaped = seats.shape(out.slice(2, 2 + k));
  const figures = rowsOf<{ value: string }>(out[2 + k])[0]?.value ?? null;
  const stamp = rowsOf<{ updated_at: number }>(out[3 + k])[0]?.updated_at ?? null;
  return apiJson({
    now: at,
    notices: rowsOf<NoticeRow>(out[1]).map(memberNotice),
    seats: memberSeats(env, shaped.seats),
    figures: figuresDto(parseFigures(figures)),
    events: withEvents ? rowsOf<{ id: string; title: string; starts_at: number; duration_min: number }>(out[4 + k]).map((e) => ({ id: e.id, title: e.title, startsAt: e.starts_at, durationMin: e.duration_min })) : null,
    // on the hour, like every staff-activity time members see (review of 3 Oct 2026): the exact second would say when an
    // administrator saved the directory; the page shows the day
    leadership: { updatedAt: typeof stamp === "number" ? hourOf(stamp) : null },
    beta: { ...BETA_ANNOUNCED_CLOSURE, launchAt: settings.launchAt },
    releases: ctx.subject?.discordId === '472099715253796864' ? RELEASE_NOTES.slice(0, 5) : [],
  });
}

// ---------- the administrators' side ----------

type Valid = { title: string; text: string; days: number };
const invalid = (field: string, message: string) => apiJson({ error: "invalid", field, message }, 400);
const exactKeys = (body: Record<string, unknown>, keys: readonly string[]) => {
  const got = Object.keys(body);
  return got.length === keys.length && keys.every((k) => Object.hasOwn(body, k));
};
const charCount = (s: string) => Array.from(s).length;

/** The fields of a notice, cleaned (control characters out, newlines kept in the body) and checked; nothing is ever cut. */
function noticeValues(body: Record<string, unknown>): Valid | Response {
  if (typeof body.title !== "string") return invalid("title", "The notice needs a title.");
  const title = cleanText(body.title, NEWS_LIMITS.titleMax + 1);
  if (!title || charCount(title) > NEWS_LIMITS.titleMax) return invalid("title", `The title needs 1 to ${NEWS_LIMITS.titleMax} characters.`);
  if (typeof body.body !== "string") return invalid("body", "The notice needs some text.");
  const text = cleanText(body.body, NEWS_LIMITS.bodyMax + 1, true);
  if (!text || charCount(text) > NEWS_LIMITS.bodyMax) return invalid("body", `The text needs 1 to ${NEWS_LIMITS.bodyMax} characters.`);
  const days = body.days;
  if (typeof days !== "number" || !Number.isInteger(days) || !(NEWS_LIMITS.days as readonly number[]).includes(days)) {
    return invalid("days", `A notice is shown for ${NEWS_LIMITS.days.join(", ")} days.`);
  }
  return { title, text, days };
}

async function opHash(v: Valid): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(["news-create-v1", v.title, v.text, v.days])));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The audit row of a notice write, applied only when the batch's first statement stored this write's nonce: the operation and how many notices are live, never a title or a body. */
const auditIfWritten = (env: Env, id: string, nonce: string, me: string, op: "created" | "edited" | "deleted") =>
  env.DB.prepare(
    `INSERT INTO audit (ts, actor, action, subject, details)
     SELECT ${DB_NOW}, ?3, 'site.news_notice', ?1, json_object('op', ?4, 'live', (SELECT COUNT(*) FROM site_news_notices WHERE ${LIVE} AND (?4 <> 'deleted' OR id <> ?1)))
      WHERE EXISTS (SELECT 1 FROM site_news_notices WHERE id = ?1 AND nonce = ?2)`,
  ).bind(id, nonce, me, op);

/**
 * /api/admin/news (SITE_ADMINS, checked by site-api.ts before site-admin.ts hands it on), then communityStaff and the
 * write fence:
 *   GET                                        the live notices, how many expired ones await the cleanup, how many operation records are kept,
 *                                              and opId, the id for this page's next new notice
 *   POST        {id, title, body, days}        create; the id is the operation's (the opId a GET handed out, accepted for 30 days)
 *   POST update {id, revision, title, body, days}
 *   POST delete {id, revision}                 allowed while News is off and after a notice expired: it is cleanup
 */
export async function handleNewsAdmin(request: Request, env: Env, parts: string[], _admin: SiteUser, body: Record<string, unknown>): Promise<Response> {
  const ctx = await communityContext(env, request);
  if (!ctx.capabilities.communityStaff) return refusal(env, request, "applicantWrite");
  const m = request.method;
  const sub = parts.join("/");
  if (m === "GET" && sub === "") return adminList(request, env, ctx);
  if (m !== "POST" || !(sub === "" || sub === "update" || sub === "delete")) return apiJson({ error: "not_found" }, 404);
  // site-api.ts lets admin calls skip the page check; a notice write keeps it, so a page older than PAGE_VERSION reloads
  // first (.115 did not move PAGE_VERSION: a .114 page has no Admin -> News to send from)
  if (request.headers.get("X-Olympus") !== PAGE_VERSION) {
    return apiJson({ error: "reload", message: "The site has been updated since this page was opened. Reload the page, then try again." }, 409);
  }
  const rateLimitAt806280=consumeRateLimit280(`nw:${ctx.subject!.discordId}`,NEWS_LIMITS.writesPerMin,60);
  if (rateLimitAt806280.limited) {
    return apiJson({ error: "slow_down", message: "Too many saves in one minute. Wait a moment, then try again." }, 429,rateLimitHeaders280(rateLimitAt806280));
  }
  if (sub === "") return createNotice(request, env, ctx, body);
  if (sub === "update") return updateNotice(request, env, ctx, body);
  return deleteNotice(request, env, ctx, body);
}

const editorForbidden = () => apiJson({ error: 'news_editor_forbidden', message: 'Your current Town Crier editor appointment could not be confirmed.' }, 403);
const editorCondition = (editor: NewsEditor370 | undefined, first: number) => editor && editor !== 'forever-council' ? publishedOfficeAuthorityCondition(editor, first) : { sql: '1', values: [] as readonly string[] };
const noticeRefusal = (request: Request, env: Env, editor?: NewsEditor370) => editor ? editorForbidden() : refusal(env, request, 'applicantWrite');
/** Each editor read, including a replay/refusal, repeats the exact original map
 * and target incarnation in the same Native transaction as its payload. */
async function newsRead(env: Env, ctx: CommunityContext, statements: D1PreparedStatement[], editor?: NewsEditor370): Promise<D1Result[] | typeof FENCE_REFUSED> {
  if (!editor) return admittedRead(env, ctx, 'applicantWrite', statements);
  if (editor === 'forever-council' && (!ctx.subject || !(await portalAuthority370(env,ctx.subject.discordId)).council)) return FENCE_REFUSED;
  const condition = editorCondition(editor, 1);
  const out = await admittedRead(env, ctx, 'applicantWrite', [env.DB.prepare(`SELECT (${condition.sql}) AS editor_ok`).bind(...condition.values), ...statements]);
  return out === FENCE_REFUSED || rowsOf<{ editor_ok: number }>(out[0])[0]?.editor_ok !== 1 ? FENCE_REFUSED : out.slice(1);
}

/** /api/news/editor[/update|delete]. The real signed actor is supplied by the
 * original site API; a boot flag, client actor or fabricated communityStaff is
 * never an editor capability. Existing administrators keep their old handler. */
export async function handleTownCrierEditor(request: Request, env: Env, parts: string[], user: SiteUser, body: Record<string, unknown>): Promise<Response> {
  const ctx = await communityContext(env, request);
  if (!ctx.subject || ctx.subject.discordId !== user.discord_id || !ctx.capabilities.applicantWrite || ctx.facts.banned) return editorForbidden();
  if (ctx.capabilities.communityStaff) return handleNewsAdmin(request, env, parts, user, body);
  const authority:NewsEditor370|null = (await portalAuthority370(env,ctx.subject.discordId)).council
    ? 'forever-council' : await capturePublishedOfficeAuthority(env, ctx.subject.discordId, ['office_50']);
  if (!authority || (authority!=='forever-council' && await newsRead(env, ctx, [env.DB.prepare('SELECT 1 AS editor_admitted')], authority) === FENCE_REFUSED)) return editorForbidden();
  const sub = parts.join('/');
  let response: Response;
  if (request.method === 'GET' && sub === '') response = await adminList(request, env, ctx, authority);
  else {
    if (request.method !== 'POST' || !['', 'update', 'delete'].includes(sub)) return apiJson({ error: 'not_found' }, 404);
    if (!sameOrigin(request)) return apiJson({ error: 'bad_origin' }, 403);
    if (request.headers.get('X-Olympus') !== PAGE_VERSION) return apiJson({ error: 'reload', message: 'Reload the page before editing News.' }, 409);
    const rateLimitAt842280=consumeRateLimit280(`nw:${ctx.subject.discordId}`,NEWS_LIMITS.writesPerMin,60);
    if (rateLimitAt842280.limited) return apiJson({ error: 'slow_down' }, 429,rateLimitHeaders280(rateLimitAt842280));
    response = sub === '' ? await createNotice(request, env, ctx, body, authority)
      : sub === 'update' ? await updateNotice(request, env, ctx, body, authority)
        : await deleteNotice(request, env, ctx, body, authority);
  }
  // A successful commit remains committed if publication is revoked afterwards;
  // its earlier content/receipt is withheld, not silently repeated or undone.
  if (request.method!=='GET' && await newsRead(env, ctx, [env.DB.prepare('SELECT 1 AS editor_response_admitted')], authority) === FENCE_REFUSED) return editorForbidden();
  return response;
}

async function adminList(request: Request, env: Env, ctx: CommunityContext, editor?: NewsEditor370): Promise<Response> {
  const out = await newsRead(env, ctx, [
    env.DB.prepare(`${ADMIN_COLUMNS} WHERE ${LIVE} ORDER BY created_at DESC, id LIMIT ${NEWS_LIMITS.liveMax}`),
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM site_news_notices WHERE retain_until <= ${DB_NOW}) AS expired, (SELECT COUNT(*) FROM site_news_ops) AS ops,
              (SELECT value FROM site_settings WHERE key = 'newsOn') AS news_on, ${DB_NOW} AS db_now`,
    ),
  ], editor);
  if (out === FENCE_REFUSED) return noticeRefusal(request, env, editor);
  const c = rowsOf<{ expired: number; ops: number; news_on: string | null; db_now: number }>(out[1])[0];
  return apiJson({
    now: now(),
    newsOn: newsOnFrom(env, c?.news_on),
    canAnnounceForever: !editor || editor==='forever-council',
    canUseWebhook: editor!=='forever-council',
    limits: NEWS_LIMITS,
    notices: rowsOf<AdminRow>(out[0]).map(row => noticeDto(row, editor)),
    awaitingCleanup: c?.expired ?? 0, // past their time: hidden from every read already, deleted by the next cron runs
    operationRecords: c?.ops ?? 0,
    // Codex's finding 5 (3 Oct 2026): the page's next create goes under this id, stamped with the database clock of this
    // read, so createNotice can refuse it once it is older than opIssueMaxAgeS. Without a time from the database there is
    // no id, and the page cannot post (fail closed).
    opId: Number.isSafeInteger(c?.db_now) && c!.db_now > 0 ? newOpId(c!.db_now) : null,
  });
}

async function createNotice(request: Request, env: Env, ctx: CommunityContext, body: Record<string, unknown>, editor?: NewsEditor370): Promise<Response> {
  const announce=body.announceForever===true;
  if (!exactKeys(body, ["id", "title", "body", "days", ...(announce?["announceForever"]:[])])) return apiJson({ error: "invalid_request", message: "That request could not be read." }, 400);
  if (typeof body.id !== "string" || !ID.test(body.id)) return invalid("id", "That operation id could not be read.");
  const id = body.id;
  const v = noticeValues(body);
  if (v instanceof Response) return v;
  // Publication scope is immutable, including on edits and retries. Older guild-only
  // posts have an unprefixed hex digest and stay out of the shared projection.
  if(announce && editor && editor!=='forever-council')return editorForbidden();
  const hash = (announce?'forever:':'') + await opHash(v);
  const issued = opIssuedAt(id);
  const me = ctx.subject!.discordId, nonce = randomToken();
  const condition = editorCondition(editor, 7);
  // The operation record first: the fence, the switch and the live count are judged inside it by the database, and an id
  // that already has a record (a replay, or a notice since deleted or expired) inserts nothing, so the notice cannot come
  // back. The record is kept opsKeepS from now, so the id's own age is judged here too, by the same clock (Codex's finding
  // 5, 3 Oct 2026): handed out no more than opIssueMaxAgeS ago and not after now. An id old enough for its record to be
  // gone therefore inserts nothing either. The lifetime is computed in SQL from the record's own time; the table's CHECK
  // bounds it.
  const out = await admitted(env, ctx, [
    env.DB.prepare(
      `INSERT INTO site_news_ops (id, nonce, created_by, created_at, purge_after)
       SELECT ?4, ?5, ?1, ${DB_NOW}, ${DB_NOW} + ${NEWS_LIMITS.opsKeepS}
        WHERE ${fenceSql("applicantWrite", 1, 2, 3,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)} AND (${condition.sql}) AND ${NEWS_ON_SQL}
          AND (SELECT COUNT(*) FROM site_news_notices WHERE ${LIVE}) < ${NEWS_LIMITS.liveMax}
          AND ?6 > ${DB_NOW} - ${NEWS_LIMITS.opIssueMaxAgeS} AND ?6 <= ${DB_NOW}
       ON CONFLICT(id) DO NOTHING`,
    ).bind(me, ctx.subject!.sessionVersion, ctx.subject!.expiresAt, id, nonce, issued, ...condition.values),
    env.DB.prepare(
      `INSERT INTO site_news_notices (id, op_hash, title, body, revision, nonce, created_by, created_at, updated_by, updated_at, retain_until)
       SELECT o.id, ?3, ?4, ?5, 1, o.nonce, ?6, o.created_at, ?6, o.created_at, o.created_at + ?7 * ${DAY_S} FROM site_news_ops o WHERE o.id = ?1 AND o.nonce = ?2`,
    ).bind(id, nonce, hash, v.title, v.text, me, v.days),
    auditIfWritten(env, id, nonce, me, "created"),
    env.DB.prepare(`${ADMIN_COLUMNS} WHERE id = ?1 AND nonce = ?2`).bind(id, nonce), // the answer, in the write's own transaction
  ]);
  if (out !== FENCE_REFUSED) {
    const row = rowsOf<AdminRow>(out[3])[0];
    if (!row) return apiJson({ error:"not_found" },404);
    // Only the winning operation nonce reaches this branch. Never notify on replay, edit or removal.
    const discord = announce ? await announceNews370(env,ctx,row,editor) : undefined;
    return apiJson({notice:noticeDto(row,editor),discord});
  }
  // Refused: explained from one read by the database clock.
  const whyStatement = env.DB.prepare(
    `SELECT EXISTS (SELECT 1 FROM site_news_ops WHERE id = ?1) AS op, EXISTS (SELECT 1 FROM site_news_notices WHERE id = ?1) AS present,
            (SELECT created_by FROM site_news_notices WHERE id = ?1) AS author, (SELECT op_hash FROM site_news_notices WHERE id = ?1) AS hash,
            EXISTS (SELECT 1 FROM site_news_notices WHERE id = ?1 AND ${LIVE}) AS live,
            (SELECT value FROM site_settings WHERE key = 'newsOn') AS news_on, (SELECT COUNT(*) FROM site_news_notices WHERE ${LIVE}) AS live_count,
            (?2 > ${DB_NOW} - ${NEWS_LIMITS.opIssueMaxAgeS} AND ?2 <= ${DB_NOW}) AS id_ok`,
  )
    .bind(id, issued);
  type Why = { op: number; present: number; author: string | null; hash: string | null; live: number; news_on: string | null; live_count: number; id_ok: number };
  let why: Why | null;
  if (editor) {
    const read = await newsRead(env, ctx, [whyStatement], editor);
    if (read === FENCE_REFUSED) return editorForbidden();
    why = rowsOf<Why>(read[0])[0] ?? null;
  } else why = await whyStatement.first<Why>();
  if (why?.op) {
    if (!why.present) return apiJson({ error: "deleted", message: "That notice was deleted or its time ran out; it is not posted again." }, 409);
    if (why.author !== me || why.hash !== hash) return apiJson({ error: "op_conflict", message: "A different notice was already posted under this operation. Reload and write it again." }, 409);
    if (!why.live) return apiJson({ error: "expired", message: "That notice's time is up; it is no longer shown." }, 409);
    // The same author and the same text: the earlier attempt stored it. A replay answers only while its author is still staff.
    const fresh = editor ? ctx : await communityContext(env, request);
    if (!editor && !fresh.capabilities.communityStaff) return refusal(env, request, "applicantWrite");
    const again = await newsRead(env, fresh, [env.DB.prepare(`${ADMIN_COLUMNS} WHERE id = ?1 AND ${LIVE}`).bind(id)], editor);
    if (again === FENCE_REFUSED) return noticeRefusal(request, env, editor);
    const row = rowsOf<AdminRow>(again[0])[0];
    return row ? apiJson({ notice: noticeDto(row, editor), replay: true }) : apiJson({ error: "deleted", message: "That notice was deleted or its time ran out; it is not posted again." }, 409);
  }
  // No record under this id, and the id is too old (or was never handed out by this server): nothing was stored under it,
  // and it can no longer store anything. The page starts again with a fresh id (app.js refusedCreate).
  if (!why?.id_ok) {
    return apiJson({ error: "stale_page", message: `This form can no longer post: a form posts only within ${NEWS_LIMITS.opIssueMaxAgeS / DAY_S} days of being opened. Nothing was posted.` }, 409);
  }
  if (!newsOnFrom(env, why?.news_on)) return apiJson({ error: "news_off", message: "News is switched off (Admin → Settings); notices cannot be posted while it is off." }, 409);
  if ((why?.live_count ?? 0) >= NEWS_LIMITS.liveMax) return apiJson({ error: "too_many", message: `At most ${NEWS_LIMITS.liveMax} notices can be shown at once. Delete one first.` }, 409);
  return noticeRefusal(request, env, editor);
}

const revisionOf = (v: unknown): number | null => (typeof v === "number" && Number.isSafeInteger(v) && v >= 1 ? v : null);

async function updateNotice(request: Request, env: Env, ctx: CommunityContext, body: Record<string, unknown>, editor?: NewsEditor370): Promise<Response> {
  if (!exactKeys(body, ["id", "revision", "title", "body", "days"])) return apiJson({ error: "invalid_request", message: "That request could not be read." }, 400);
  if (typeof body.id !== "string" || !ID.test(body.id)) return invalid("id", "That notice id could not be read.");
  const id = body.id;
  const revision = revisionOf(body.revision);
  if (revision === null) return invalid("revision", "That revision could not be read.");
  const v = noticeValues(body);
  if (v instanceof Response) return v;
  const me = ctx.subject!.discordId, nonce = randomToken();
  const condition = editorCondition(editor, 10);
  // The new lifetime counts from the original posting; whether it is still ahead, and whether the notice is still live,
  // is the database clock's decision inside the statement (no JavaScript pre-check). op_hash stays: it names the create.
  const out = await admitted(env, ctx, [
    env.DB.prepare(
      `UPDATE site_news_notices SET title = ?6, body = ?7, retain_until = created_at + ?8 * ${DAY_S}, revision = revision + 1, nonce = ?5, updated_by = ?1, updated_at = ${DB_NOW}
        WHERE id = ?4 AND revision = ?9 AND ${LIVE} AND created_at + ?8 * ${DAY_S} > ${DB_NOW} AND ${NEWS_ON_SQL} AND ${fenceSql("applicantWrite", 1, 2, 3,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)} AND (${condition.sql})`,
    ).bind(me, ctx.subject!.sessionVersion, ctx.subject!.expiresAt, id, nonce, v.title, v.text, v.days, revision, ...condition.values),
    newsWebhookMutationPlan(env, id, nonce),
    auditIfWritten(env, id, nonce, me, "edited"),
    env.DB.prepare(`${ADMIN_COLUMNS} WHERE id = ?1 AND nonce = ?2`).bind(id, nonce),
  ]);
  if (out !== FENCE_REFUSED) {
    const row = rowsOf<AdminRow>(out[3])[0];
    return row ? apiJson({ notice: noticeDto(row, editor) }) : apiJson({ error: "not_found" }, 404);
  }
  const read = await newsRead(env, ctx, [
    env.DB.prepare(
      `SELECT id, title, body, revision, created_by, updated_by, created_at, updated_at, retain_until, (${LIVE}) AS live, (created_at + ?2 * ${DAY_S} > ${DB_NOW}) AS period_ok
         FROM site_news_notices WHERE id = ?1`,
    ).bind(id, v.days),
    env.DB.prepare("SELECT value FROM site_settings WHERE key = 'newsOn'"),
  ], editor);
  if (read === FENCE_REFUSED) return noticeRefusal(request, env, editor);
  const row = rowsOf<AdminRow & { live: number; period_ok: number }>(read[0])[0];
  if (!row) return apiJson({ error: "not_found", message: "That notice no longer exists." }, 404);
  if (!newsOnFrom(env, rowsOf<{ value: string }>(read[1])[0]?.value)) return apiJson({ error: "news_off", message: "News is switched off (Admin → Settings); notices cannot be changed while it is off. They can still be deleted." }, 409);
  if (!row.live) return apiJson({ error: "expired", message: "That notice's time is up; it can no longer be changed." }, 409);
  if (!row.period_ok) return apiJson({ error: "period_passed", field: "days", message: "That period has already passed since the notice was posted. Choose a longer one." }, 400);
  if (row.revision !== revision) return apiJson({ error: "stale_revision", message: "Someone changed this notice first: reload it.", notice: noticeDto(row, editor) }, 409);
  return noticeRefusal(request, env, editor);
}

async function deleteNotice(request: Request, env: Env, ctx: CommunityContext, body: Record<string, unknown>, editor?: NewsEditor370): Promise<Response> {
  if (!exactKeys(body, ["id", "revision"])) return apiJson({ error: "invalid_request", message: "That request could not be read." }, 400);
  if (typeof body.id !== "string" || !ID.test(body.id)) return invalid("id", "That notice id could not be read.");
  const id = body.id;
  const revision = revisionOf(body.revision);
  if (revision === null) return invalid("revision", "That revision could not be read.");
  const me = ctx.subject!.discordId, nonce = randomToken();
  const condition = editorCondition(editor, 7);
  // Whatever the switch says and even after expiry: deleting is cleanup. The operation record stays as the tombstone.
  const out = await admitted(env, ctx, [
    env.DB.prepare(`UPDATE site_news_notices SET nonce = ?5 WHERE id = ?4 AND revision = ?6 AND ${fenceSql("applicantWrite", 1, 2, 3,ctx.subject!.privacyGeneration,ctx.subject!.accountIncarnation)} AND (${condition.sql})`).bind(
      me,
      ctx.subject!.sessionVersion,
      ctx.subject!.expiresAt,
      id,
      nonce,
      revision,
      ...condition.values,
    ),
    newsWebhookMutationPlan(env, id, nonce),
    auditIfWritten(env, id, nonce, me, "deleted"),
    env.DB.prepare("DELETE FROM site_news_notices WHERE id = ?1 AND nonce = ?2").bind(id, nonce),
  ]);
  if (out !== FENCE_REFUSED) return apiJson({ ok: true, id });
  // Codex's finding 3 (3 Oct 2026, 13:15 UTC): deleting stays possible after expiry, because it is cleanup, but a refusal
  // answers with the notice's title and text only while it is live, judged by the database clock inside this read. Past
  // its time a notice is gone from every read (adminList, newsPage, the update refusal), and a stale delete must not
  // bring it back: it gets the id and the current revision only, enough to delete it with the current revision.
  const read = await newsRead(env, ctx, [
    env.DB.prepare(
      `SELECT id, revision, created_by, updated_by, created_at, updated_at, retain_until, (${LIVE}) AS live,
              CASE WHEN ${LIVE} THEN title END AS title, CASE WHEN ${LIVE} THEN body END AS body
         FROM site_news_notices WHERE id = ?1`,
    ).bind(id),
  ], editor);
  if (read === FENCE_REFUSED) return noticeRefusal(request, env, editor);
  const row = rowsOf<AdminRow & { live: number }>(read[0])[0];
  if (!row) return apiJson({ error: "not_found", message: "That notice no longer exists." }, 404);
  if (row.revision !== revision) {
    if (row.live === 1) return apiJson({ error: "stale_revision", message: "Someone changed this notice first: reload it.", notice: noticeDto(row, editor) }, 409);
    return apiJson({ error: "stale_revision", message: "Someone changed this notice first, and its time is up: it is no longer shown, and the cleanup deletes it.", notice: { id: row.id, revision: row.revision } }, 409);
  }
  return noticeRefusal(request, env, editor);
}

// ---------- the cron ----------

type SettingRow = { key: string; value: string };
const FIGURE_SETTINGS = "SELECT key, value FROM site_settings WHERE key IN (?1, ?2)";

/**
 * Physical cleanup, whatever the switch says: notices past their time (already gone from every read at that moment)
 * and operation records past purge_after whose notice is gone (a record is never removed while its notice exists).
 * Bounded per run; the backlog still waiting is in the audit row, which is written only when there was something.
 * The same batch reads the switch and the figures' cache for refreshNewsFigures (review of 3 Oct 2026: newsCron), so the
 * figures cost no round trip of their own while News is off or the cache is fresh.
 */
export async function sweepSiteNews(env: Env, at: number = now(), limit = 200): Promise<{ deleted: number; opsDeleted: number; remaining: number; settings: SettingRow[] }> {
  const [n, o, left, settings] = await env.DB.batch([
    env.DB.prepare("DELETE FROM site_news_notices WHERE id IN (SELECT id FROM site_news_notices WHERE retain_until <= ?1 ORDER BY retain_until, id LIMIT ?2)").bind(at, limit),
    env.DB.prepare(
      `DELETE FROM site_news_ops WHERE id IN (SELECT o.id FROM site_news_ops o WHERE o.purge_after <= ?1 AND NOT EXISTS (SELECT 1 FROM site_news_notices n WHERE n.id = o.id)
         ORDER BY o.purge_after, o.id LIMIT ?2)`,
    ).bind(at, limit),
    env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM site_news_notices WHERE retain_until <= ?1) AS notices,
              (SELECT COUNT(*) FROM site_news_ops o WHERE o.purge_after <= ?1 AND NOT EXISTS (SELECT 1 FROM site_news_notices n WHERE n.id = o.id)) AS ops`,
    ).bind(at),
    env.DB.prepare(FIGURE_SETTINGS).bind("newsOn", FIGURES_KEY),
  ]);
  const deleted = n?.meta?.changes ?? 0;
  const opsDeleted = o?.meta?.changes ?? 0;
  const c = rowsOf<{ notices: number; ops: number }>(left)[0];
  const remaining = (c?.notices ?? 0) + (c?.ops ?? 0);
  if (deleted || opsDeleted || remaining) await audit(env, "cron", "site.news_expired", undefined, { deleted, opsDeleted, remaining });
  return { deleted, opsDeleted, remaining, settings: rowsOf<SettingRow>(settings) };
}

/**
 * The cron's News work: the cleanup, always, then the figures from the switch and the cache the cleanup's batch read.
 * Each step logs its own failure as a bounded category (log.ts errorRef); a failed cleanup leaves the figures to read the
 * settings themselves, so one cannot stop the other.
 */
export async function newsCron(env: Env): Promise<void> {
  let known: SettingRow[] | undefined;
  try {
    known = (await sweepSiteNews(env)).settings;
  } catch (e) {
    console.error("site news sweep failed", errorRef(e));
  }
  try {
    await refreshNewsFigures(env, now(), known);
  } catch (e) {
    console.error("news figures failed", errorRef(e));
  }
}

const maskCount = (n: number): Masked => (n === 0 ? 0 : n < 5 ? "few" : n); // fewer than five is never a number: it could point at a person
const LATEST_SNAPSHOT = "SELECT id, member_count, exported_at, received_at, trusted, complete, first_received_at FROM roster_snapshots ORDER BY id DESC LIMIT 1";
// The roster that was current at a moment: the newest complete, trusted export that had first arrived by then (never one
// from before LINKS_NOT_BEFORE, never a pre-.115 row: first_received_at is NULL there). The batch is one transaction, so
// every base it finds is at or below the latest id.
const BASE_SNAPSHOT =
  "SELECT id FROM roster_snapshots WHERE first_received_at <= ?1 AND complete = 1 AND trusted = 1 AND exported_at >= ?2 ORDER BY first_received_at DESC, id DESC LIMIT 1";
const COUNTING_SINCE = "SELECT MIN(first_received_at) AS t FROM roster_snapshots WHERE complete = 1 AND trusted = 1 AND exported_at >= ?1";
const NOT_IN = "SELECT COUNT(*) AS n FROM roster_members a WHERE a.snapshot_id = ?1 AND NOT EXISTS (SELECT 1 FROM roster_members b WHERE b.snapshot_id = ?2 AND b.name_key = a.name_key)";
// Applications, counted for what they are: accounts whose application was FIRST saved in the window (created_at), and
// applications whose decision (accepted or declined) was LAST saved in it (reviewed_at). A withdrawal is not a decision.
const APPLICATIONS = `SELECT COALESCE(SUM(created_at >= ?1), 0) AS od, COALESCE(SUM(created_at >= ?2), 0) AS ow,
  COALESCE(SUM(status IN ('accepted', 'declined') AND reviewed_at >= ?1), 0) AS dd, COALESCE(SUM(status IN ('accepted', 'declined') AND reviewed_at >= ?2), 0) AS dw
  FROM site_applications`;

export type FiguresOutcome = "off" | "fresh" | "unusable" | "computed" | "superseded";

/**
 * The News figures, computed at most every three hours and only while News is on (one round trip otherwise, none when
 * the caller passes the settings rows it already read: newsCron). The latest
 * snapshot must count under the seat rule (guild-seats.ts seatsFrom: complete, trusted, after LINKS_NOT_BEFORE, fresh);
 * otherwise the stored row is kept as it is and nothing is written. The anti-joins run only when the snapshot ids
 * changed since the stored row. The write is a compare-and-set on the value read and on the switch, so a concurrent run
 * changes nothing and neither does a run that News was switched off under ("superseded" in both cases).
 * A rename counts as one join and one leave; the counts are net.
 */
export async function refreshNewsFigures(env: Env, at: number = now(), known?: SettingRow[]): Promise<FiguresOutcome> {
  const rows = known ?? (await env.DB.prepare(FIGURE_SETTINGS).bind("newsOn", FIGURES_KEY).all<SettingRow>()).results;
  if (!settingsFrom(env, rows).newsOn) return "off";
  const prevRaw = rows.find((r) => r.key === FIGURES_KEY)?.value ?? null;
  const prev = parseFigures(prevRaw);
  if (prev && prev.asOf > at - NEWS_LIMITS.figuresEveryS) return "fresh";
  const cut = linksNotBefore(env);
  const ids = await env.DB.batch([
    env.DB.prepare(LATEST_SNAPSHOT),
    env.DB.prepare(BASE_SNAPSHOT).bind(at - DAY_S, cut),
    env.DB.prepare(BASE_SNAPSHOT).bind(at - 7 * DAY_S, cut),
    env.DB.prepare(COUNTING_SINCE).bind(cut),
  ]);
  const latest = rowsOf<{ id: number; member_count: number; exported_at: number; received_at: number; trusted: number | null; complete: number | null; first_received_at: number | null }>(ids[0])[0] ?? null;
  if (!latest || seatsFrom(env, at, latest, null).reason !== null) return "unusable";
  const dayBaseId = rowsOf<{ id: number }>(ids[1])[0]?.id ?? null;
  const weekBaseId = rowsOf<{ id: number }>(ids[2])[0]?.id ?? null;
  const since = rowsOf<{ t: number | null }>(ids[3])[0]?.t ?? null;
  const same = !!prev && prev.latestId === latest.id && prev.dayBaseId === dayBaseId && prev.weekBaseId === weekBaseId;
  const pairs: Array<[number, number]> = [];
  const needs = (base: number | null) => !same && base !== null && base !== latest.id;
  for (const base of [dayBaseId, weekBaseId]) if (needs(base)) pairs.push([latest.id, base!], [base!, latest.id]);
  const res = await env.DB.batch([
    ...pairs.map(([a, b]) => env.DB.prepare(NOT_IN).bind(a, b)),
    env.DB.prepare(APPLICATIONS).bind(at - DAY_S, at - 7 * DAY_S),
  ]);
  const nOf = (i: number) => Number(rowsOf<{ n: number }>(res[i])[0]?.n ?? 0);
  let i = 0;
  const windowFor = (base: number | null, kept: RosterWindow | null): RosterWindow | null => {
    if (same) return kept;
    if (base === null) return null;
    if (base === latest.id) return { joined: 0, left: 0 };
    const w = { joined: nOf(i), left: nOf(i + 1) };
    i += 2;
    return w;
  };
  const day = windowFor(dayBaseId, prev?.roster.day ?? null);
  const week = windowFor(weekBaseId, prev?.roster.week ?? null);
  const a = rowsOf<{ od: number; ow: number; dd: number; dw: number }>(res[pairs.length])[0] ?? { od: 0, ow: 0, dd: 0, dw: 0 };
  const next: StoredFigures = {
    v: 1,
    asOf: at,
    latestId: latest.id,
    dayBaseId,
    weekBaseId,
    countingSince: typeof since === "number" ? since : null,
    roster: { day, week },
    applications: {
      day: { firstSaved: maskCount(Number(a.od)), decided: maskCount(Number(a.dd)) },
      week: { firstSaved: maskCount(Number(a.ow)), decided: maskCount(Number(a.dw)) },
    },
  };
  const value = JSON.stringify(next);
  // The write reads the switch again (Codex's finding 4, 3 Oct 2026 13:15 UTC): the run read it before its other reads,
  // and an administrator may switch News off while it computes. Off at the write means nothing is written, the stored
  // row stays as it was, and the outcome is "superseded", as when another run wrote first.
  const write =
    prevRaw === null
      ? env.DB.prepare(`INSERT OR IGNORE INTO site_settings (key, value, updated_at, updated_by) SELECT ?1, ?2, ?3, NULL WHERE ${NEWS_ON_SQL}`).bind(FIGURES_KEY, value, at)
      : env.DB.prepare(`UPDATE site_settings SET value = ?3, updated_at = ?4, updated_by = NULL WHERE key = ?1 AND value = ?2 AND ${NEWS_ON_SQL}`).bind(FIGURES_KEY, prevRaw, value, at);
  const done = await write.run();
  return (done.meta?.changes ?? 0) > 0 ? "computed" : "superseded";
}

// ---------- erasure and the account copy ----------

registerCommunityData(
  "news",
  // The notices stay: they are announcements to the guild. Their author is forgotten, on the notice and on its operation record.
  (env, id) => [
    env.DB.prepare("UPDATE site_news_notices SET created_by = NULL WHERE created_by = ?1").bind(id),
    env.DB.prepare("UPDATE site_news_notices SET updated_by = NULL WHERE updated_by = ?1").bind(id),
    env.DB.prepare("UPDATE site_news_ops SET created_by = NULL WHERE created_by = ?1").bind(id),
  ],
  // Every copy carries this section; a member who never wrote a notice gets two empty lists. A notice whose time is up but
  // that the cleanup has not reached yet is still listed (keptUntil in the past): the copy shows what is held.
  (env, id) => ({
    statements: [
      env.DB.prepare("SELECT id, title, revision, created_at, updated_at, retain_until FROM site_news_notices WHERE created_by = ?1 OR updated_by = ?1 ORDER BY created_at, id").bind(id),
      env.DB.prepare("SELECT o.id, o.created_at, o.purge_after FROM site_news_ops o WHERE o.created_by = ?1 AND NOT EXISTS (SELECT 1 FROM site_news_notices n WHERE n.id = o.id) ORDER BY o.created_at, o.id").bind(id),
    ],
    shape: ([notices, gone]) => ({
      notices: rowsOf<{ id: string; title: string; revision: number; created_at: number; updated_at: number; retain_until: number }>(notices).map((r) => ({
        id: r.id,
        title: r.title,
        postedAt: secondsToIso(r.created_at),
        editedAt: r.revision > 1 ? secondsToIso(r.updated_at) : null,
        keptUntil: secondsToIso(r.retain_until),
      })),
      deletedNotices: rowsOf<{ id: string; created_at: number; purge_after: number }>(gone).map((r) => ({ id: r.id, postedAt: secondsToIso(r.created_at), keptUntil: secondsToIso(r.purge_after) })),
    }),
  }),
);

// Only an explicitly confirmed new announcement can ping. Publish its public
// headline and a stable link. The body and editor details stay behind sign-in.
const NEWS_ROOM370='1578862259348832431';
async function announceNews370(env:Env,ctx:CommunityContext,row:AdminRow,editor?:NewsEditor370) {
  if (!validForeverInstall(env) || !ctx.subject) return 'held';
  try {
    const room=await rest<{id:string;guild_id:string;type:number;name:string}>(env,'GET','/channels/'+NEWS_ROOM370,undefined,1);
    if(room?.id!==NEWS_ROOM370||room.guild_id!==OLYMPUS_FOREVER_ID||room.type!==5||room.name!=='announcements')return 'held';
    const records=await newsRead(env,ctx,[env.DB.prepare(`SELECT 1 AS ok FROM site_news_notices
      WHERE id=?1 AND revision=1 AND created_by=?2 AND ${LIVE} AND (${NEWS_ON_SQL})
      AND NOT EXISTS(SELECT 1 FROM members WHERE discord_id=?2 AND banned=1)`).bind(row.id,ctx.subject.discordId)],editor);
    if(records===FENCE_REFUSED||!records[0]?.results.length)return 'held';
    const message=await rest<{id:string;channel_id:string;mention_everyone:boolean}>(env,'POST','/channels/'+NEWS_ROOM370+'/messages',{
      content:'@everyone · **Olympus Forever**\nRead the guild update at <https://olympus.roachcouncil.com/#/news>.',
      embeds:[{title:row.title.replace(/@/g,'＠'),url:'https://olympus.roachcouncil.com/#/news',color:0xeac36b}],
      allowed_mentions:{parse:['everyone']},nonce:'news'+row.id.slice(-20),enforce_nonce:true,
    },1);
    if (message?.channel_id!==NEWS_ROOM370 || !/^\d{17,20}$/.test(message.id))return 'unknown';
    return message.mention_everyone ? 'pinged' : 'posted';
  } catch(e) {return e instanceof DiscordError && e.status>=400 && e.status<500 ? 'held' : 'unknown';}
}
