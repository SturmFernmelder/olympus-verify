-- olympus-verify D1 schema. Apply with: wrangler d1 execute olympus-verify --file=schema.sql
-- Names are stored normalized (ASCII-lowercased, realm stripped) in *_key columns; display forms are kept alongside.

CREATE TABLE IF NOT EXISTS members (
  discord_id     TEXT PRIMARY KEY,
  discord_name   TEXT,            -- written by the Battle.net link only (oauth.ts); see username/global_name below
  battletag      TEXT,            -- from the Discord `connections` scope (type battlenet, verified)
  bnet_conn_id   TEXT,            -- Discord's id for that connection
  linked_at      INTEGER,         -- unix seconds
  banned         INTEGER NOT NULL DEFAULT 0,   -- 1 = refuse re-link and admission
  ban_reason     TEXT,
  bnet_account_id TEXT,           -- Phase 3: Battle.net OAuth account id (wow.profile)
  bnet_linked_at INTEGER,
  username       TEXT,            -- build .41: Discord username (the unique handle), for the officers' roster window
  global_name    TEXT,            --   Discord display name, when the account has one
  names_at       INTEGER,         --   when those two were last read (names.ts: interactions, site sign-ins, the cron)
  activity_at    INTEGER          -- genuine account activity time; no provider identifier; never refreshed by cron
);
CREATE UNIQUE INDEX IF NOT EXISTS members_battletag ON members(battletag) WHERE battletag IS NOT NULL;
-- Retention (build .48, bnet-retention.ts): battletag, bnet_conn_id and linked_at are cleared 29 days after the last
-- Battle.net login (linked_at is refreshed by every login), bnet_account_id/bnet_linked_at and bnet_characters likewise;
-- Blizzard's terms allow API data to be kept for 30 days at most. Every reader treats a stale row as absent.

-- One character name binds to at most one Discord identity (Phase 4 rule). Rebinding needs an officer unbind.
CREATE TABLE IF NOT EXISTS characters (
  name_key       TEXT PRIMARY KEY,   -- normalized
  name           TEXT NOT NULL,      -- as first seen in game / as typed
  discord_id     TEXT NOT NULL REFERENCES members(discord_id),
  status         TEXT NOT NULL,      -- pending | verified | queued | member | left | unbound
  bound_at       INTEGER NOT NULL,
  verified_at    INTEGER,
  member_since   INTEGER,
  left_at        INTEGER,
  source         TEXT,               -- whisper | mail | api
  guid           TEXT                -- the character's in-game GUID, pinned when the link first meets a roster export
                                     -- (migrations/2026-09-27-tickets-guid-relays.sql): a namesake or a recreated
                                     -- character never inherits the link, and a rename keeps it
);
CREATE INDEX IF NOT EXISTS characters_discord ON characters(discord_id);

-- /verify requests. The code itself is never stored: it is recomputed from VERIFY_SECRET + name (or nonce) + day.
-- A request code ("ticket") has no character until someone whispers it: name_key and name stay '' until then, and
-- nonce holds its three random symbols (see src/codes.ts).
CREATE TABLE IF NOT EXISTS pending (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id     TEXT NOT NULL,
  name_key       TEXT NOT NULL,
  name           TEXT NOT NULL,
  created_at     INTEGER NOT NULL,
  expires_at     INTEGER NOT NULL,
  consumed_at    INTEGER,
  consumed_source TEXT,
  nonce          TEXT
);
CREATE INDEX IF NOT EXISTS pending_name ON pending(name_key, consumed_at);
CREATE INDEX IF NOT EXISTS pending_nonce ON pending(nonce, consumed_at);

-- Invites the addon should fire on its next flush (written to OlympusQueue.lua by the watcher).
CREATE TABLE IF NOT EXISTS invite_queue (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name_key       TEXT NOT NULL,
  name           TEXT NOT NULL,
  discord_id     TEXT NOT NULL,
  note           TEXT,               -- public note text the addon sets after they join (Discord ID)
  status         TEXT NOT NULL,      -- queued | written | invited | joined | expired | cancelled | declined
                                     -- 'declined' is terminal on purpose: only re-running /verify makes a new row
  created_at     INTEGER NOT NULL,
  written_at     INTEGER,
  invited_at     INTEGER,
  joined_at      INTEGER,
  approved_by    TEXT,               -- Discord ID of the officer (review mode) or 'auto'
  claimed_by     TEXT,               -- which officer's watcher currently holds this row (see migrations/2026-09-18-officer-claims.sql)
  claimed_at     INTEGER,            -- refreshed on every poll; a claim older than QUEUE_CLAIM_TTL_MINUTES is up for grabs
  attempts       INTEGER NOT NULL DEFAULT 0,  -- refusals that are the applicant's to fix; a full guild does not count
  retry_after    INTEGER,            -- getQueue skips the row until this time; a hard refusal backs off instead of retrying
  last_reason    TEXT,               -- refusalCode() in ingest.ts: guild_full | in_another_guild | offline | declined | other
  last_reason_at INTEGER,            -- when that reason was recorded; /verify-status reads both back to the applicant
  priority       INTEGER NOT NULL DEFAULT 0  -- build .41: 1 = a reserved name queued from the guild site (site-queue.ts);
                                     -- served before everything else, then by id (getQueue, waitlistPosition)
);
CREATE INDEX IF NOT EXISTS invite_queue_status ON invite_queue(status);
CREATE INDEX IF NOT EXISTS invite_queue_claim ON invite_queue(status, claimed_by, claimed_at);
CREATE INDEX IF NOT EXISTS invite_queue_order ON invite_queue(status, priority, id);

-- Full roster exports from the addon's SavedVariables (or, Phase 3, the guild API). Newest wins.
CREATE TABLE IF NOT EXISTS roster_snapshots (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  exported_at    INTEGER NOT NULL,   -- addon time() at export
  received_at    INTEGER NOT NULL,
  source         TEXT NOT NULL,      -- addon | api
  member_count   INTEGER NOT NULL,
  content_hash   TEXT,               -- fingerprint of who/rank/note; an identical export reuses this row instead of rewriting every member
  -- .115 (2 Oct 2026, item B; migrations/2026-10-03-news-and-seats.sql): what the seat count (guild-seats.ts) reads
  trusted           INTEGER,         -- 1 trusted, 0 distrusted (judged against the last trusted export), NULL unchecked
  complete          INTEGER,         -- NULL before .115, 0 while its member rows are written, 1 once all are in
  first_received_at INTEGER          -- when this exact roster first arrived (received_at moves with identical re-exports)
);
CREATE INDEX IF NOT EXISTS roster_snapshots_first ON roster_snapshots(first_received_at);
CREATE TABLE IF NOT EXISTS roster_members (
  snapshot_id    INTEGER NOT NULL REFERENCES roster_snapshots(id) ON DELETE CASCADE,
  name_key       TEXT NOT NULL,
  name           TEXT NOT NULL,
  rank           TEXT,
  rank_index     INTEGER,
  level          INTEGER,
  class          TEXT,
  public_note    TEXT,
  officer_note   TEXT,
  guid           TEXT,
  last_online    INTEGER,
  PRIMARY KEY (snapshot_id, name_key)
);

-- When each character first appeared on an exported roster (see migrations/2026-09-25-first-seen.sql). The game gives
-- addons no join date; this is what the unverified-removal grace period is measured from.
CREATE TABLE IF NOT EXISTS roster_first_seen (
  name_key   TEXT PRIMARY KEY,
  first_seen INTEGER NOT NULL
);

-- .115, third review round (Codex, 3 Oct 2026 16:48 UTC, finding A; migrations/2026-10-03-roster-effects.sql): a roster
-- export's member effects as a durable worklist (src/roster-effects.ts, src/roster.ts). A run is the diff of one complete
-- snapshot: created with the snapshot's complete stamp (or after an identical export's refresh), with the snapshot its
-- departures are judged against (prev_snapshot_id) and whether it may remove (removals: the ingest's own trust decision);
-- derived_at once its pins, returns and first absences are applied and its items written; done_at once no item is left
-- (the backlog is empty; a snapshot's `complete` only says its rows are stored); superseded_at when a newer run took over
-- first. An item is one effect that needs Discord (a promotion, an officer's D: note, a confirmed departure), done when
-- claimed in the transaction of its database change, and removed once its slice ends. Unix seconds. No index beyond the
-- keys: every read is the newest run by id or one run's items by (run_id, seq).
CREATE TABLE IF NOT EXISTS roster_effect_runs (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  snapshot_id      INTEGER NOT NULL,
  prev_snapshot_id INTEGER,
  removals         INTEGER NOT NULL,
  created_at       INTEGER NOT NULL,
  derived_at       INTEGER,
  items            INTEGER,
  done_at          INTEGER,
  superseded_at    INTEGER
);
CREATE TABLE IF NOT EXISTS roster_effects (
  run_id     INTEGER NOT NULL,
  seq        INTEGER NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('promote', 'note', 'depart')),
  name_key   TEXT NOT NULL,
  name       TEXT NOT NULL,
  discord_id TEXT NOT NULL,
  guid       TEXT,
  done_at    INTEGER,
  claim      TEXT,
  subject_generation TEXT,
  PRIMARY KEY (run_id, seq)
);

-- Officers' clients that can take a whisper right now. Each watcher reports on its /queue poll whether its game
-- client is in the world; /verify then names an officer who is actually online (src/relays.ts).
CREATE TABLE IF NOT EXISTS relays (
  officer_id     TEXT PRIMARY KEY,   -- the watcher's claim identity (normalized officer character)
  character      TEXT NOT NULL,      -- display name to whisper, e.g. "Fern Melder"
  online         INTEGER NOT NULL DEFAULT 0,
  seen_at        INTEGER NOT NULL,   -- last report written (refreshed at least every few minutes while nothing changes)
  changed_at     INTEGER NOT NULL,   -- when online last flipped
  version        TEXT,               -- the watcher's version
  addon          TEXT,               -- the addon's version, from its signed login note; request codes wait for 0.6.0+
  unknown_since  INTEGER             -- .62 (1 Oct 2026): set while the watcher's latest report could not tell whether the client is in the world; NULL once a report states it
);

CREATE TABLE IF NOT EXISTS audit (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  ts             INTEGER NOT NULL,
  actor          TEXT NOT NULL,      -- discord id, 'watcher', 'system', 'cron'
  action         TEXT NOT NULL,
  subject        TEXT,               -- character name / discord id
  details        TEXT                -- JSON
);
CREATE INDEX IF NOT EXISTS audit_ts ON audit(ts);
CREATE INDEX IF NOT EXISTS audit_actor_action ON audit(actor, action); -- .50: /verify-status asks "did this account ever link?"
-- .266: optional action-leading lookup/order index, not a required admission-profile object.
CREATE INDEX IF NOT EXISTS audit_reconcile266 ON audit(action, actor, subject, ts DESC, id DESC);

-- Phase 3: characters reported by the Battle.net profile API for a linked account.
CREATE TABLE IF NOT EXISTS bnet_characters (
  discord_id     TEXT NOT NULL,
  character_id   TEXT NOT NULL,
  name           TEXT NOT NULL,
  realm_or_ruleset TEXT,
  level          INTEGER,
  fetched_at     INTEGER NOT NULL,
  PRIMARY KEY (discord_id, character_id)
);

-- Build .39 (29 Sep 2026): the bot's pinned channel intros in Asmongold's server (src/intros.ts). One row per intro:
-- where the bot posted it and a hash of the text it posted, so /olympus-intros refresh edits only what changed and
-- notices a deleted or unpinned one. For a forum intro, channel_id and message_id are both the forum post's id.
CREATE TABLE IF NOT EXISTS intro_posts (
  guild_id       TEXT NOT NULL,
  intro_key      TEXT NOT NULL,
  parent_id      TEXT NOT NULL,        -- the configured channel or forum (INTROS_CHANNELS)
  channel_id     TEXT NOT NULL,        -- where the message lives: that channel, or the forum post
  message_id     TEXT NOT NULL,
  hash           TEXT NOT NULL,
  posted_at      INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL,
  PRIMARY KEY (guild_id, intro_key)
);

-- One refresh at a time per server; a lock older than two minutes is taken over (a crashed run frees itself).
CREATE TABLE IF NOT EXISTS intro_locks (
  guild_id       TEXT PRIMARY KEY,
  holder         TEXT NOT NULL,
  until          INTEGER NOT NULL
);

-- Build .41 (29 Sep 2026): the guild site on SITE_HOST (src/site*.ts). Sign-in with Discord, members of SITE_GUILD_ID
-- (Asmongold's server) only. Same statements as migrations/2026-09-29-guild-site.sql; the Worker creates them itself.
CREATE TABLE IF NOT EXISTS site_users (
  discord_id      TEXT PRIMARY KEY,
  username        TEXT,
  global_name     TEXT,               -- Discord display name
  nick            TEXT,               -- nickname in SITE_GUILD_ID at the last check
  avatar          TEXT,               -- avatar hash on Discord's CDN (server avatar preferred)
  account_created INTEGER,            -- from the account id (a Discord snowflake)
  server_joined   INTEGER,            -- joined SITE_GUILD_ID
  first_login     INTEGER NOT NULL,
  last_login      INTEGER NOT NULL,
  checked_at      INTEGER,            -- last membership check (sign-in, or the bot's hourly re-check on a save)
  in_server       INTEGER NOT NULL DEFAULT 1,
  session_version INTEGER NOT NULL DEFAULT 1,   -- bumped on sign-out: every older session cookie stops working
  denied          INTEGER NOT NULL DEFAULT 0,   -- 1 = permanently denied (joke or abusive application)
  denied_reason   TEXT,
  denied_at       INTEGER,
  denied_by       TEXT,
  account_incarnation TEXT NOT NULL DEFAULT (lower(hex(randomblob(16)))) CHECK(typeof(account_incarnation)='text' AND length(account_incarnation)=32 AND length(CAST(account_incarnation AS BLOB))=32 AND instr(account_incarnation,char(0))=0 AND account_incarnation NOT GLOB '*[^0-9a-f]*'),
  rejection_event_id TEXT CHECK(rejection_event_id IS NULL OR (typeof(rejection_event_id)='text' AND length(rejection_event_id)=32 AND length(CAST(rejection_event_id AS BLOB))=32 AND instr(rejection_event_id,char(0))=0 AND rejection_event_id NOT GLOB '*[^0-9a-f]*')),
  rejection_subject_key TEXT CHECK(rejection_subject_key IS NULL OR (typeof(rejection_subject_key)='text' AND length(rejection_subject_key)=43 AND length(CAST(rejection_subject_key AS BLOB))=43 AND instr(rejection_subject_key,char(0))=0 AND rejection_subject_key NOT GLOB '*[^A-Za-z0-9_-]*' AND substr(rejection_subject_key,43,1) IN('A','E','I','M','Q','U','Y','c','g','k','o','s','w','0','4','8'))),
  rejection_scope TEXT CHECK(rejection_scope IS NULL OR rejection_scope IN('pure_member_including_fallback0','pure_member_including_fallback1')),
  rejection_window_expired INTEGER NOT NULL DEFAULT 0 CHECK(typeof(rejection_window_expired)='integer' AND rejection_window_expired IN(0,1)),
  CHECK(CASE WHEN rejection_event_id IS NULL AND rejection_subject_key IS NULL AND rejection_scope IS NULL AND rejection_window_expired=0 THEN 1
   WHEN rejection_event_id IS NOT NULL AND rejection_subject_key IS NOT NULL AND rejection_scope IS NOT NULL AND rejection_window_expired=0 THEN 1
   WHEN rejection_event_id IS NULL AND rejection_subject_key IS NOT NULL AND rejection_scope IS NOT NULL AND rejection_window_expired=1 THEN 1 ELSE 0 END)
);

CREATE TABLE IF NOT EXISTS site_applications (
  discord_id  TEXT PRIMARY KEY,
  position    TEXT NOT NULL,          -- site-data.ts POSITIONS (the first choice)
  class_lead  TEXT,                   -- the class, for a Class Lead application
  backup1     TEXT,                   -- .43: second and third choice, as role keys (officer, class_lead:mage, ...)
  backup2     TEXT,
  fallback    INTEGER NOT NULL DEFAULT 1,  -- still wants a place as a member if not picked for this
  character   TEXT,                   -- main character as typed ("First Last")
  char_key    TEXT,
  class       TEXT,
  role        TEXT,                   -- tank | healer | dps | flex
  region      TEXT,
  avail       TEXT,                   -- .43: when they can play, 168 UTC hours of a week as 42 hex digits
  avail_tz    TEXT,                   --      and the time zone they filled the grid in (display only)
  fit_na      INTEGER,                --      NA and EU raid evenings a week, from the grid (the board's filter)
  fit_eu      INTEGER,
  board_at    INTEGER,                -- .43: agreed to the leadership application being on the voting board
  answers     TEXT NOT NULL,          -- JSON: the free-text answers (site-data.ts QUESTIONS)
  status      TEXT NOT NULL,          -- submitted | reviewing | accepted | declined | withdrawn
  admin_note  TEXT,
  reviewed_by TEXT,
  reviewed_at INTEGER,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  rejection_event_id TEXT CHECK(rejection_event_id IS NULL OR (typeof(rejection_event_id)='text' AND length(rejection_event_id)=32 AND length(CAST(rejection_event_id AS BLOB))=32 AND instr(rejection_event_id,char(0))=0 AND rejection_event_id NOT GLOB '*[^0-9a-f]*')),
  rejection_subject_key TEXT CHECK(rejection_subject_key IS NULL OR (typeof(rejection_subject_key)='text' AND length(rejection_subject_key)=43 AND length(CAST(rejection_subject_key AS BLOB))=43 AND instr(rejection_subject_key,char(0))=0 AND rejection_subject_key NOT GLOB '*[^A-Za-z0-9_-]*' AND substr(rejection_subject_key,43,1) IN('A','E','I','M','Q','U','Y','c','g','k','o','s','w','0','4','8'))),
  rejection_scope TEXT CHECK(rejection_scope IS NULL OR rejection_scope IN('pure_member_including_fallback0','pure_member_including_fallback1')),
  rejection_window_expired INTEGER NOT NULL DEFAULT 0 CHECK(typeof(rejection_window_expired)='integer' AND rejection_window_expired IN(0,1)),
  CHECK(CASE WHEN rejection_event_id IS NULL AND rejection_subject_key IS NULL AND rejection_scope IS NULL AND rejection_window_expired=0 THEN 1
   WHEN rejection_event_id IS NOT NULL AND rejection_subject_key IS NOT NULL AND rejection_scope IS NOT NULL AND rejection_window_expired=0 THEN 1
   WHEN rejection_event_id IS NULL AND rejection_subject_key IS NOT NULL AND rejection_scope IS NOT NULL AND rejection_window_expired=1 THEN 1 ELSE 0 END)
);
CREATE INDEX IF NOT EXISTS site_applications_position ON site_applications(position, status);

-- Nominations for senior roles. Nobody but SITE_ADMINS ever sees a count.
CREATE TABLE IF NOT EXISTS site_votes (
  voter_id      TEXT NOT NULL,
  ballot        TEXT NOT NULL,        -- site-data.ts ballots(), e.g. officer or class_lead:mage
  slot          INTEGER NOT NULL,     -- 1..seats of that ballot
  nominee_kind  TEXT NOT NULL,        -- discord | name (someone not on Discord, typed by hand)
  nominee_key   TEXT NOT NULL,        -- Discord id, or the typed name normalized
  nominee_label TEXT NOT NULL,        -- as shown when chosen
  reason        TEXT,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  PRIMARY KEY (voter_id, ballot, slot)
);
CREATE INDEX IF NOT EXISTS site_votes_tally ON site_votes(ballot, nominee_kind, nominee_key);
CREATE INDEX IF NOT EXISTS site_votes_nominee ON site_votes(nominee_kind, nominee_key);

CREATE TABLE IF NOT EXISTS site_friends (
  owner_id     TEXT NOT NULL,
  friend_kind  TEXT NOT NULL,         -- discord | name
  friend_key   TEXT NOT NULL,
  friend_label TEXT NOT NULL,
  note         TEXT,
  created_at   INTEGER NOT NULL,
  PRIMARY KEY (owner_id, friend_kind, friend_key)
);
CREATE INDEX IF NOT EXISTS site_friends_friend ON site_friends(friend_kind, friend_key);

-- Character names people reserved in Blizzard's name reservation, entered on the site. An admin approves the ones
-- promised a seat; approved names go to the top of the invite queue at launch (site-queue.ts). The code whisper still
-- links Discord: a queue row never links anyone by itself.
CREATE TABLE IF NOT EXISTS site_reserved (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id    TEXT NOT NULL,
  name        TEXT NOT NULL,
  name_key    TEXT NOT NULL,          -- normalizeCharacter(name)
  status      TEXT NOT NULL,          -- claimed | approved | queued | in_guild | released
  created_at  INTEGER NOT NULL,
  approved_by TEXT,
  approved_at INTEGER,
  queue_id    INTEGER,                -- the invite_queue row carrying it
  queued_at   INTEGER,
  released_by TEXT,                   -- the owner, an admin, or 'system'
  released_at INTEGER
);
CREATE INDEX IF NOT EXISTS site_reserved_owner ON site_reserved(owner_id, status);
CREATE INDEX IF NOT EXISTS site_reserved_name ON site_reserved(name_key, status);
CREATE INDEX IF NOT EXISTS site_reserved_status ON site_reserved(status, id);

-- Admin-editable settings (reservation time, launch time, open/closed switches). Defaults live in site-data.ts.
CREATE TABLE IF NOT EXISTS site_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT
);

-- Build .43 (30 Sep 2026): the voting board. Leadership applications are listed by role on the site's Vote page and
-- members vote for (+1) or against (-1) each one; nobody but SITE_ADMINS sees a count. Same as
-- migrations/2026-09-30-board.sql; the Worker creates it itself.
CREATE TABLE IF NOT EXISTS site_board_votes (
  voter_id     TEXT NOT NULL,
  candidate_id TEXT NOT NULL,         -- the applicant's Discord id
  role_key     TEXT NOT NULL,         -- site-data.ts BALLOTS key: the role they are listed under
  vote         INTEGER NOT NULL,      -- 1 | -1
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (voter_id, candidate_id, role_key)
);
CREATE INDEX IF NOT EXISTS site_board_votes_tally ON site_board_votes(role_key, candidate_id);
CREATE INDEX IF NOT EXISTS site_board_votes_candidate ON site_board_votes(candidate_id);

-- Build .47 (30 Sep 2026): replay ledger for signed Discord interactions (src/index.ts). An interaction id is inserted
-- before the command runs and refused (409) if it is already there; the cron forgets ids older than an hour. The
-- Worker creates it itself (src/schema.ts); migrations/2026-09-30-seen-interactions.sql is the same statement.
CREATE TABLE IF NOT EXISTS seen_interactions (
  id             TEXT PRIMARY KEY,   -- Discord's interaction id (a snowflake)
  seen_at        INTEGER NOT NULL,   -- unix seconds
  response       TEXT                -- the handler's answer as JSON {status, body}; NULL while it runs (a repeat then gets 409)
);
CREATE INDEX IF NOT EXISTS seen_interactions_at ON seen_interactions(seen_at);

-- Build .56 (1 Oct 2026): the community modules ported from Olympus Forever (worker/src/community-*.ts: ). One opaque,
-- random, stable reference per member: what directory profiles, crafting results and attendance lists show to other
-- members instead of a Discord id (the donor's member_refs). Created inside a member's first admitted community write,
-- deleted with the account (site-admin.ts deleteSiteData). Same as migrations/2026-10-01-community-refs.sql.
CREATE TABLE IF NOT EXISTS community_refs (
  discord_id TEXT PRIMARY KEY,
  ref        TEXT NOT NULL UNIQUE CHECK (length(ref) = 22),   -- 16 random bytes, base64url
  created_at INTEGER NOT NULL                                  -- unix seconds
);

-- Build .57 (1 Oct 2026): the member directory and crafting offers (worker/src/community-directory.ts), ported from
-- Olympus Forever's member_profiles / member_professions / member_alt_claims / member_craft_offers. Opt-in (`listed`),
-- shown to other members only while the owner still qualifies at read time; names are labels keyed by the full name
-- (community-names.ts communityKey; a hyphen is never a cut) with `proof` saying whether the keeper's own records bound
-- that exact name to this account when it was saved ('keeper') or not ('self'); a profile whose owner stops qualifying
-- is deleted 30 days later (departed_at). All timestamps unix seconds. Same as
-- migrations/2026-10-01-community-directory.sql; the Worker creates them itself.
CREATE TABLE IF NOT EXISTS community_profiles (
  discord_id      TEXT PRIMARY KEY,
  ref             TEXT NOT NULL UNIQUE CHECK (length(ref) = 22),   -- the member's ref (community_refs holds the same value)
  revision        INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1), -- compare-and-set on every save
  listed          INTEGER NOT NULL DEFAULT 0 CHECK (listed IN (0, 1)),
  main_name       TEXT CHECK (main_name IS NULL OR length(main_name) BETWEEN 2 AND 40),
  main_key        TEXT,                                            -- communityKey(main_name)
  main_source     TEXT CHECK (main_source IN ('self', 'keeper')),
  main_updated_at INTEGER,
  raid_role       TEXT CHECK (raid_role IN ('tank', 'healer', 'damage')),
  role_updated_at INTEGER,
  departed_at     INTEGER,                                         -- set when the owner stopped qualifying; cleared on return
  write_nonce     TEXT,                                            -- random per write: the rest of the batch requires it
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  CHECK ((main_name IS NULL) = (main_key IS NULL) AND (main_name IS NULL) = (main_source IS NULL) AND (main_name IS NULL) = (main_updated_at IS NULL)),
  CHECK ((raid_role IS NULL) = (role_updated_at IS NULL))
);
CREATE INDEX IF NOT EXISTS community_profiles_listed ON community_profiles(listed);
CREATE INDEX IF NOT EXISTS community_profiles_departed ON community_profiles(departed_at);
CREATE INDEX IF NOT EXISTS community_profiles_main_key ON community_profiles(main_key);

CREATE TABLE IF NOT EXISTS community_professions (                 -- at most four per member (the save replaces the set)
  discord_id TEXT NOT NULL,
  profession TEXT NOT NULL CHECK (profession IN ('alchemy', 'blacksmithing', 'enchanting', 'engineering', 'herbalism', 'leatherworking', 'mining', 'skinning', 'tailoring', 'cooking', 'fishing', 'first_aid')),
  skill      INTEGER CHECK (skill IS NULL OR skill BETWEEN 0 AND 450),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (discord_id, profession)
);

CREATE TABLE IF NOT EXISTS community_alt_claims (                  -- at most ten per member; labels, never proof of control
  discord_id  TEXT NOT NULL,
  name        TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 40),
  name_key    TEXT NOT NULL,                                       -- communityKey(name)
  status      TEXT NOT NULL DEFAULT 'claimed' CHECK (status IN ('claimed', 'officer_confirmed', 'rejected')),
  proof       TEXT NOT NULL DEFAULT 'self' CHECK (proof IN ('self', 'keeper')),
  claimed_at  INTEGER NOT NULL,
  reviewed_by TEXT,                                                -- the reviewing admin: staff-only, cleared when that account is erased
  reviewed_at INTEGER,
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (discord_id, name_key)
);
CREATE INDEX IF NOT EXISTS community_alt_claims_key ON community_alt_claims(name_key);
CREATE INDEX IF NOT EXISTS community_alt_claims_status ON community_alt_claims(status);
CREATE INDEX IF NOT EXISTS community_alt_claims_reviewer ON community_alt_claims(reviewed_by);

CREATE TABLE IF NOT EXISTS community_craft_offers (                -- at most fifty per member; self-reported, no game check
  discord_id  TEXT NOT NULL,
  profession  TEXT NOT NULL CHECK (profession IN ('alchemy', 'blacksmithing', 'enchanting', 'engineering', 'herbalism', 'leatherworking', 'mining', 'skinning', 'tailoring', 'cooking', 'fishing', 'first_aid')),
  recipe_name TEXT NOT NULL CHECK (length(recipe_name) BETWEEN 2 AND 60),
  recipe_key  TEXT NOT NULL CHECK (length(recipe_key) BETWEEN 2 AND 60),  -- lowercased name; unique per member across professions
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (discord_id, recipe_key)
);
CREATE INDEX IF NOT EXISTS community_craft_offers_key ON community_craft_offers(recipe_key);
CREATE INDEX IF NOT EXISTS community_craft_offers_profession ON community_craft_offers(profession, recipe_key);

-- Build .59 (1 Oct 2026): the guild calendar with sign-ups, capacity and attendance (worker/src/community-events.ts),
-- ported from Olympus Forever's guild_events / guild_event_signups / guild_event_changes / event_attendance. Organizers
-- (SITE_ADMINS or COMMUNITY_ORGANIZERS, confirmed guild members) create, edit and cancel; confirmed members answer.
-- Capacity is judged inside the RSVP statement; the calendar's distinct members are bounded (COMMUNITY_DIRECTORY_LIMIT);
-- an event and everything under it go 30 days after it ends (retain_until). All timestamps unix seconds. Same as
-- migrations/2026-10-01-community-events.sql; the Worker creates them itself.
CREATE TABLE IF NOT EXISTS community_events (
  id                    TEXT PRIMARY KEY CHECK (length(id) = 22),          -- the creating operation's id (a retried create applies once)
  op_id                 TEXT NOT NULL,
  op_hash               TEXT,                                               -- what the create wrote, hashed: a replay is compared with this
  title                 TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  details               TEXT NOT NULL DEFAULT '' CHECK (length(details) <= 500),
  starts_at             INTEGER NOT NULL CHECK (starts_at > 0),
  duration_min          INTEGER NOT NULL CHECK (duration_min BETWEEN 15 AND 720),
  ends_at               INTEGER NOT NULL CHECK (ends_at = starts_at + duration_min * 60),
  capacity              INTEGER CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 100),
  role_targets          TEXT CHECK (role_targets IS NULL OR json_valid(role_targets)), -- {"tank":n,"healer":n,"damage":n}
  status                TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
  created_by            TEXT,                                               -- NULL once the creator's account is erased
  revision              INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  signup_generation     INTEGER NOT NULL DEFAULT 0 CHECK (signup_generation >= 0),     -- moves with every answer and erase
  attendance_generation INTEGER NOT NULL DEFAULT 0 CHECK (attendance_generation >= 0), -- moves with every attendance write
  nonce                 TEXT,                                               -- per organizer write: admits the rest of its batch
  attendance_nonce      TEXT,                                               -- per attendance write
  publication_closed    INTEGER NOT NULL DEFAULT 0 CHECK (publication_closed IN (0, 1)),
  reminder_closed       INTEGER NOT NULL DEFAULT 0 CHECK (reminder_closed IN (0, 1)), -- finite no-repeat disposition after reminder custody expires
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL,
  retain_until          INTEGER NOT NULL                                    -- ends_at + 30 days; a cancellation brings it forward
);
CREATE UNIQUE INDEX IF NOT EXISTS community_events_op ON community_events(created_by, op_id);
CREATE INDEX IF NOT EXISTS community_events_window ON community_events(starts_at, ends_at);
CREATE INDEX IF NOT EXISTS community_events_retain ON community_events(retain_until);

CREATE TABLE IF NOT EXISTS community_event_signups (               -- one effective answer per member and event
  event_id       TEXT NOT NULL,
  discord_id     TEXT NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('yes', 'tentative', 'no')),
  character_name TEXT CHECK (character_name IS NULL OR length(character_name) BETWEEN 2 AND 40),
  character_key  TEXT,                                             -- communityKey(character_name)
  raid_role      TEXT CHECK (raid_role IS NULL OR raid_role IN ('tank', 'healer', 'damage')),
  revision       INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  rsvp_starts_at INTEGER NOT NULL,                                 -- the start the member answered for (changedSinceRsvp)
  updated_at     INTEGER NOT NULL,
  write_nonce    TEXT, remind_mention INTEGER NOT NULL DEFAULT 0 CHECK (remind_mention IN (0, 1)), decision TEXT CHECK (decision IS NULL OR decision IN ('accepted', 'bench', 'declined')), decided_by TEXT, decided_at INTEGER, decision_revision INTEGER NOT NULL DEFAULT 0 CHECK (decision_revision >= 0),
  PRIMARY KEY (event_id, discord_id),
  CHECK ((character_name IS NULL) = (character_key IS NULL))
);
CREATE INDEX IF NOT EXISTS community_event_signups_member ON community_event_signups(discord_id);
CREATE INDEX IF NOT EXISTS community_event_signups_status ON community_event_signups(event_id, status);

CREATE TABLE IF NOT EXISTS community_event_changes (               -- edit history: action, who, when, which fields; no values
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT NOT NULL,
  action   TEXT NOT NULL CHECK (action IN ('created', 'updated', 'cancelled')),
  actor    TEXT,                                                   -- NULL once that account is erased
  at       INTEGER NOT NULL,
  fields   TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(fields))
);
CREATE INDEX IF NOT EXISTS community_event_changes_event ON community_event_changes(event_id);
CREATE INDEX IF NOT EXISTS community_event_changes_actor ON community_event_changes(actor);

CREATE TABLE IF NOT EXISTS community_event_attendance (            -- recorded by an organizer after the start; missing = unknown
  event_id    TEXT NOT NULL,
  discord_id  TEXT NOT NULL,
  state       TEXT NOT NULL CHECK (state IN ('present', 'absent', 'excused', 'unknown')),
  source      TEXT NOT NULL DEFAULT 'officer' CHECK (source IN ('officer', 'observed')), -- 'observed' reserved; no route accepts a source
  reason_code TEXT CHECK (reason_code IS NULL OR (reason_code IN ('late', 'left_early') AND state = 'present')),
  recorded_by TEXT,                                                -- NULL once the recorder's account is erased
  recorded_at INTEGER NOT NULL,
  revision    INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  write_nonce TEXT,
  PRIMARY KEY (event_id, discord_id)
);
CREATE INDEX IF NOT EXISTS community_event_attendance_member ON community_event_attendance(discord_id);
CREATE INDEX IF NOT EXISTS community_event_attendance_recorder ON community_event_attendance(recorded_by);

-- Build .61 (1 Oct 2026): trial reviews (worker/src/community-trials.ts), ported from Olympus Forever's trial_reviews.
-- A staff record about a member (start, review due, extended, passed or ended with a fixed reason); descriptive only:
-- nothing here changes a role, membership or admission. Opened only for an account that has signed in here; erasure
-- deletes the member's trials and anonymizes them as sponsor, creator or reviewer; a concluded trial goes 30 days after
-- its conclusion, an open one 30 days after its review was due (retain_until). Unix seconds. Same as
-- migrations/2026-10-01-community-trials.sql; the Worker creates it itself.
CREATE TABLE IF NOT EXISTS community_trials (
  id                 TEXT PRIMARY KEY CHECK (length(id) = 22),   -- the creating operation's id
  op_id              TEXT NOT NULL,
  op_hash            TEXT,                                        -- what the create wrote, hashed: a replay is compared with this
  discord_id         TEXT NOT NULL,                               -- the member on trial
  sponsor_discord_id TEXT,                                        -- never the member; NULL once that account is erased
  started_at         INTEGER NOT NULL,
  review_due_at      INTEGER NOT NULL CHECK (review_due_at > started_at),
  status             TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'extended', 'passed', 'ended')),
  outcome_reason     TEXT,                                        -- review_passed | withdrew | inactive | staff_decision
  concluded_at       INTEGER,
  created_by         TEXT,                                        -- the admin; NULL once erased
  updated_by         TEXT,
  created_at         INTEGER NOT NULL,
  updated_at         INTEGER NOT NULL,
  incarnation        TEXT NOT NULL,                               -- random per row: a decision never lands on a row that reused the id
  revision           INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  nonce              TEXT,                                        -- per write: admits the audit row
  retain_until       INTEGER NOT NULL,
  CHECK ((status IN ('active', 'extended') AND outcome_reason IS NULL AND concluded_at IS NULL)
      OR (status = 'passed' AND COALESCE(outcome_reason, '') = 'review_passed' AND concluded_at IS NOT NULL)
      OR (status = 'ended' AND COALESCE(outcome_reason, '') IN ('withdrew', 'inactive', 'staff_decision') AND concluded_at IS NOT NULL)),
  CHECK (sponsor_discord_id IS NULL OR sponsor_discord_id <> discord_id)
);
-- .66: one open trial per member is judged inside the insert at database time, so an open trial past its lifetime does
-- not block a new one; the .61 partial unique index community_trials_open is dropped (migrations/2026-10-01-community-trials-open.sql).
CREATE INDEX IF NOT EXISTS community_trials_member ON community_trials(discord_id);
CREATE INDEX IF NOT EXISTS community_trials_due ON community_trials(review_due_at);
CREATE INDEX IF NOT EXISTS community_trials_retain ON community_trials(retain_until);
CREATE INDEX IF NOT EXISTS community_trials_sponsor ON community_trials(sponsor_discord_id);

-- Build .69 (1 Oct 2026): restriction cases, their watch-list and the member-level retention period (worker/src/community-restrictions.ts),
-- ported from Olympus Forever's restriction_cases / restriction_case_characters on the keeper's contract: staff records and
-- review evidence only, no role, admission or site effect. A case is about a Discord id and survives the member's erasure
-- while active (like the bot's ban reason); its acknowledgement does not. Unix seconds. The Worker creates these itself
-- (src/schema.ts); migrations/2026-10-01-community-restrictions.sql holds the same statements.
CREATE TABLE IF NOT EXISTS community_restriction_cases (
  id              TEXT PRIMARY KEY CHECK (length(id) = 22),  -- the staff page's operation id: a retried create applies once
  discord_id      TEXT NOT NULL,
  category        TEXT NOT NULL CHECK (category IN ('ban', 'conduct_removal', 'tithe_removal')),
  set_by          TEXT NOT NULL,                             -- 'erased' once that staff member's account is erased
  set_at          INTEGER NOT NULL,
  review_at       INTEGER NOT NULL,
  expires_at      INTEGER,                                   -- NULL only for a ban, which has a review date instead
  appeal_status   TEXT NOT NULL DEFAULT 'none' CHECK (appeal_status IN ('none', 'requested', 'upheld', 'overturned')),
  review_outcome  TEXT CHECK (review_outcome IN ('continued', 'lifted')),
  reviewed_at     INTEGER,
  reviewed_by     TEXT,
  acknowledged_at INTEGER,                                   -- an officer recorded that the member's return was reviewed
  acknowledged_by TEXT,
  resolved_at     INTEGER,
  resolved_by     TEXT,
  updated_at      INTEGER NOT NULL,
  updated_by      TEXT,
  retain_until    INTEGER,                                   -- the expiry; a resolution sets 30 days on; NULL for an unresolved ban
  incarnation     TEXT NOT NULL,                             -- random per row: a decision never lands on a row that reused the id
  revision        INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  nonce           TEXT,
  CHECK ((category = 'ban') = (expires_at IS NULL))
);
CREATE INDEX IF NOT EXISTS community_restriction_cases_member ON community_restriction_cases(discord_id);
CREATE INDEX IF NOT EXISTS community_restriction_cases_review ON community_restriction_cases(review_at);
CREATE INDEX IF NOT EXISTS community_restriction_cases_retain ON community_restriction_cases(retain_until);

-- The watch-list: the case member's own characters as the keeper's `characters` held them at the addition (exact
-- provenance: the proof key, the full name, the pinned GUID), added only by an explicit staff action. Review at most 90
-- days after the addition or the last documented renewal; expiry at the member's period deadline, capped at the case's.
CREATE TABLE IF NOT EXISTS community_restriction_characters (
  case_id         TEXT NOT NULL,
  character_key   TEXT NOT NULL CHECK (length(character_key) BETWEEN 2 AND 160),  -- the community key (full name)
  character_name  TEXT NOT NULL CHECK (length(character_name) BETWEEN 2 AND 40),
  proof_key       TEXT NOT NULL,                             -- the keeper's characters.name_key
  guid            TEXT,                                      -- characters.guid as pinned at the addition
  added_at        INTEGER NOT NULL,
  added_by        TEXT,
  review_at       INTEGER NOT NULL,
  expires_at      INTEGER NOT NULL,
  renewed_at      INTEGER,
  renewed_by      TEXT,
  renewal_reason  TEXT CHECK (renewal_reason IN ('ongoing_risk', 'appeal_pending', 'repeat_return')),
  revision        INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  CHECK (review_at >= added_at AND review_at <= expires_at),
  CHECK ((renewed_at IS NULL) = (renewal_reason IS NULL)),
  PRIMARY KEY (case_id, character_key)
);
CREATE INDEX IF NOT EXISTS community_restriction_characters_key ON community_restriction_characters(proof_key);
CREATE INDEX IF NOT EXISTS community_restriction_characters_expiry ON community_restriction_characters(expires_at);

-- PRIV-4 in the keeper's form: ONE watch-list retention period per MEMBER (12 months from the first addition or the
-- last documented renewal), alive while any unresolved case of theirs exists. No per-row or per-case clock can restart it.
CREATE TABLE IF NOT EXISTS community_restriction_periods (
  discord_id      TEXT PRIMARY KEY,
  opened_at       INTEGER NOT NULL,
  retain_until    INTEGER NOT NULL,
  renewed_at      INTEGER,
  renewal_reason  TEXT CHECK (renewal_reason IN ('ongoing_risk', 'appeal_pending', 'repeat_return')),
  nonce           TEXT
);

-- Build .70 (1 Oct 2026): departure review items (worker/src/community-departures.ts), ported from Olympus Forever's
-- departure_reviews. One bounded staff review item per confirmed departure (the keeper's own characters.status 'left'
-- with its left_at) of an account that has signed in here; a kick or a leave as the keeper's own audit row says, else
-- unknown. Nothing here changes a role, membership or a case by itself; an admin may acknowledge the item or open a
-- restriction case from it. 30 days after the departure the item is gone (retain_until, the effective cutoff). Unix
-- seconds. The Worker creates it itself (src/schema.ts); migrations/2026-10-01-community-departures.sql is the record.
CREATE TABLE IF NOT EXISTS community_departure_reviews (
  id                  TEXT PRIMARY KEY CHECK (length(id) = 22),   -- random, never reused: also the row's incarnation
  discord_id          TEXT NOT NULL,
  character_key       TEXT NOT NULL CHECK (length(character_key) BETWEEN 2 AND 160),   -- the community key (full name)
  character_name      TEXT NOT NULL CHECK (length(character_name) BETWEEN 2 AND 40),
  proof_key           TEXT NOT NULL,                              -- the keeper's characters.name_key
  kind                TEXT NOT NULL CHECK (kind IN ('left', 'removed', 'unknown')),
  observed_at         INTEGER NOT NULL,                           -- characters.left_at
  status              TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'restriction_opened')),
  restriction_case_id TEXT,
  reviewed_by         TEXT,                                       -- NULL once that admin's account is erased
  reviewed_at         INTEGER,
  created_at          INTEGER NOT NULL,
  revision            INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  nonce               TEXT,
  retain_until        INTEGER NOT NULL,
  CHECK ((status = 'open') = (reviewed_at IS NULL)),
  CHECK ((status = 'restriction_opened') = (restriction_case_id IS NOT NULL)),
  UNIQUE (discord_id, proof_key, observed_at)
);
CREATE INDEX IF NOT EXISTS community_departure_reviews_status ON community_departure_reviews(status, observed_at);
CREATE INDEX IF NOT EXISTS community_departure_reviews_retain ON community_departure_reviews(retain_until);

-- Build .75 (1 Oct 2026): the contribution (tithe) ledger (worker/src/community-contributions.ts), ported from Olympus
-- Forever's contributions (eight tables, prefixed together). Integer copper; every amount sum the Worker forms is guarded
-- against the range a JavaScript number keeps exactly. A member row carries the random incarnation and the revision every
-- write compares; an obligation is one member's week under an immutable policy version; a receipt is one observed payment
-- (idempotent on source and source id); the allocation journal is append-only (a reversal is a negative row); horizons keep
-- purged weeks and observations from being recorded again; evidence is an officer's attestation of one week's payment
-- records; decisions are the dated staff facts about one week. Every personal row carries retain_until fixed from the
-- retention in force when it was written. Nothing here notifies, sanctions or changes a role. Unix seconds. The Worker
-- creates them itself (src/schema.ts); migrations/2026-10-01-community-contributions.sql is the record.
CREATE TABLE IF NOT EXISTS community_contribution_policies (
  version                TEXT PRIMARY KEY,
  amount_copper          INTEGER NOT NULL CHECK (amount_copper > 0),
  anchor_weekday         INTEGER NOT NULL CHECK (anchor_weekday BETWEEN 0 AND 6),
  anchor_hour_utc        INTEGER NOT NULL CHECK (anchor_hour_utc BETWEEN 0 AND 23),
  grace_hours            INTEGER NOT NULL CHECK (grace_hours >= 0),
  final_notice_days      INTEGER NOT NULL CHECK (final_notice_days >= 1),
  review_days            INTEGER NOT NULL CHECK (review_days >= 1),
  new_member_exempt_days INTEGER NOT NULL CHECK (new_member_exempt_days >= 0),
  created_at             INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS community_contribution_members (
  guild_scope  TEXT NOT NULL,
  discord_id   TEXT NOT NULL,
  incarnation  TEXT NOT NULL CHECK (length(incarnation) = 22),
  revision     INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  nonce        TEXT,
  updated_at   INTEGER NOT NULL,
  PRIMARY KEY (guild_scope, discord_id)
);
CREATE TABLE IF NOT EXISTS community_contribution_obligations (
  id                       INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_scope              TEXT NOT NULL,
  discord_id               TEXT NOT NULL,
  period_start             INTEGER NOT NULL,
  due_at                   INTEGER NOT NULL,
  policy_version           TEXT NOT NULL REFERENCES community_contribution_policies(version),
  amount_copper            INTEGER NOT NULL CHECK (amount_copper > 0),
  eligible                 INTEGER NOT NULL CHECK (eligible IN (0, 1)),
  state                    TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'exempt', 'disputed', 'resolved')),
  acknowledged_at          INTEGER,
  officer_contact_at       INTEGER,
  final_notice_at          INTEGER,
  final_acknowledged_at    INTEGER,
  final_officer_contact_at INTEGER,
  revision                 INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  facts_revision           INTEGER NOT NULL DEFAULT 1 CHECK (facts_revision >= 1),
  removal_case_id          TEXT,
  retain_until             INTEGER NOT NULL,
  op_nonce                 TEXT,
  created_at               INTEGER NOT NULL,
  updated_at               INTEGER NOT NULL,
  UNIQUE (guild_scope, discord_id, period_start)
);
CREATE INDEX IF NOT EXISTS community_contribution_obligations_retain ON community_contribution_obligations(retain_until);
CREATE TABLE IF NOT EXISTS community_contribution_receipts (
  id                  TEXT PRIMARY KEY CHECK (length(id) = 22),
  guild_scope         TEXT NOT NULL,
  source              TEXT NOT NULL CHECK (source IN ('officer_manual', 'mail', 'bank_log')),
  source_id           TEXT NOT NULL,
  payload_hash        TEXT NOT NULL,
  payer_name          TEXT,
  amount_copper       INTEGER NOT NULL CHECK (amount_copper > 0),
  retired_copper      INTEGER NOT NULL DEFAULT 0 CHECK (retired_copper >= 0),
  observed_at         INTEGER NOT NULL,
  observer_discord_id TEXT,
  matched_discord_id  TEXT,
  status              TEXT NOT NULL CHECK (status IN ('matched', 'unmatched', 'disputed', 'rejected')),
  voided_at           INTEGER,
  retain_until        INTEGER NOT NULL,
  created_at          INTEGER NOT NULL,
  UNIQUE (guild_scope, source, source_id)
);
CREATE INDEX IF NOT EXISTS community_contribution_receipts_member ON community_contribution_receipts(guild_scope, matched_discord_id);
CREATE INDEX IF NOT EXISTS community_contribution_receipts_retain ON community_contribution_receipts(retain_until);
CREATE TABLE IF NOT EXISTS community_contribution_allocation_events (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt_id      TEXT NOT NULL,
  obligation_id   INTEGER NOT NULL,
  amount_copper   INTEGER NOT NULL CHECK (amount_copper <> 0),
  member_revision INTEGER NOT NULL,
  nonce           TEXT NOT NULL,
  actor           TEXT NOT NULL,
  created_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS community_contribution_allocation_events_receipt ON community_contribution_allocation_events(receipt_id);
CREATE INDEX IF NOT EXISTS community_contribution_allocation_events_week ON community_contribution_allocation_events(obligation_id);
CREATE TABLE IF NOT EXISTS community_contribution_horizons (
  guild_scope TEXT NOT NULL,
  kind        TEXT NOT NULL,
  horizon     INTEGER NOT NULL,
  PRIMARY KEY (guild_scope, kind)
);
CREATE TABLE IF NOT EXISTS community_contribution_evidence (
  guild_scope  TEXT NOT NULL,
  period_start INTEGER NOT NULL,
  state        TEXT NOT NULL CHECK (state IN ('complete', 'partial', 'stale', 'unavailable')),
  attested_at  INTEGER NOT NULL,
  retain_until INTEGER NOT NULL,
  nonce        TEXT,
  PRIMARY KEY (guild_scope, period_start)
);
CREATE TABLE IF NOT EXISTS community_contribution_decisions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_scope     TEXT NOT NULL,
  discord_id      TEXT NOT NULL,
  obligation_id   INTEGER NOT NULL,
  action          TEXT NOT NULL,
  actor           TEXT NOT NULL,
  member_revision INTEGER NOT NULL,
  nonce           TEXT NOT NULL,
  at              INTEGER NOT NULL,
  retain_until    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS community_contribution_decisions_member ON community_contribution_decisions(guild_scope, discord_id);
CREATE INDEX IF NOT EXISTS community_contribution_decisions_retain ON community_contribution_decisions(retain_until);

-- Build .76 (1 Oct 2026): where the departure intake's bounded scan stopped (worker/src/community-departures.ts), so the
-- next cron run continues from there and a long run of candidates the site cannot record never starves a later valid
-- departure; kept when a run ends at its bounds, cleared once a run scans to the end. One row: one shared operational
-- cursor (a departure time and a character name key), no Discord account ID. The Worker creates it itself (src/schema.ts);
-- migrations/2026-10-01-community-departure-scan.sql is the record.
CREATE TABLE IF NOT EXISTS community_departure_scan (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  left_at    INTEGER NOT NULL,
  name_key   TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Build .82 (1 Oct 2026): the private request intake (worker/src/community-privacy-intake.ts), ported from Olympus
-- Forever's privacy_cases/privacy_case_messages/privacy_case_operations. A case is a manually handled private
-- conversation for someone who can no longer reach Discord: no sign-in, no email, no IP; the requester holds a
-- browser-generated case id and code (only the code's SHA-256 is stored); it never proves who owns an account and never
-- exports, deletes or changes anything by itself. Retention is fixed per case at creation (retention_days) and
-- retain_until is the effective cutoff by the database clock; the cleanup cron deletes expired cases. The operations
-- table keys each staff action by the id the admin page generates so a replay never reapplies. Unix seconds. The Worker
-- creates them itself (src/schema.ts); migrations/2026-10-01-community-privacy-intake.sql is the record.
CREATE TABLE IF NOT EXISTS community_privacy_cases (
  case_id        TEXT PRIMARY KEY CHECK (length(case_id) = 22),
  code_hash      TEXT NOT NULL CHECK (length(code_hash) = 64),
  payload_hash   TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('access', 'deletion', 'correction', 'objection', 'other')),
  subject_hint   TEXT CHECK (subject_hint IS NULL OR length(subject_hint) <= 64),
  character_hint TEXT CHECK (character_hint IS NULL OR length(character_hint) <= 64),
  status         TEXT NOT NULL CHECK (status IN ('received', 'in_review', 'needs_verification', 'completed', 'declined')),
  retention_days INTEGER NOT NULL CHECK (retention_days BETWEEN 1 AND 3650),
  retain_until   INTEGER NOT NULL,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL,
  closed_at      INTEGER
);
CREATE INDEX IF NOT EXISTS community_privacy_cases_retain ON community_privacy_cases(retain_until);
CREATE INDEX IF NOT EXISTS community_privacy_cases_created ON community_privacy_cases(created_at);
CREATE INDEX IF NOT EXISTS community_privacy_cases_open ON community_privacy_cases(closed_at);
CREATE TABLE IF NOT EXISTS community_privacy_messages (
  case_id    TEXT NOT NULL,
  message_id TEXT NOT NULL CHECK (length(message_id) = 22),
  author     TEXT NOT NULL CHECK (author IN ('requester', 'staff')),
  text       TEXT NOT NULL CHECK (length(text) BETWEEN 1 AND 2000),
  text_hash  TEXT NOT NULL,
  nonce      TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (case_id, message_id)
);
CREATE INDEX IF NOT EXISTS community_privacy_messages_order ON community_privacy_messages(case_id, created_at);
CREATE TABLE IF NOT EXISTS community_privacy_operations (
  case_id      TEXT NOT NULL,
  op_id        TEXT NOT NULL CHECK (length(op_id) = 22),
  payload_hash TEXT NOT NULL,
  nonce        TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  PRIMARY KEY (case_id, op_id)
);

-- Build .114 (2 Oct 2026, Viktor's item 9): renames Blizzard required. The roster already follows a renamed character
-- by its GUID and keeps the link (roster.ts moveBinding, audit 'roster.renamed'); nothing in the roster says WHY a
-- character was renamed. When a site administrator marks a rename as required by Blizzard (rename-review.ts), that one
-- character is unbound and verified again and the member applies again; Guild Member is removed and later grants are
-- held (roles.ts) while a row here is in state 'reapply' and no other member character of the account supports the role,
-- until an administrator approves ('approved', only after the new application was accepted and the character verified
-- again) or withdraws the decision ('cancelled'). A closed row is deleted thirty days after it was closed (the cron). Bot data: erased by
-- hand with queries/forget-member.sql, listed in the member's copy. Unix seconds. The Worker creates it itself
-- (src/schema.ts); migrations/2026-10-02-rename-holds.sql is the record.
CREATE TABLE IF NOT EXISTS rename_holds (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  discord_id  TEXT NOT NULL,
  old_name    TEXT NOT NULL,
  new_name    TEXT NOT NULL,
  char_key    TEXT NOT NULL,     -- the renamed character's name key when decided (codes.ts normalizeCharacter)
  guid        TEXT,              -- its in-game identifier, when the roster had pinned one
  nonce       TEXT NOT NULL,     -- binds the decision's batch to its own row
  audit_id    INTEGER,           -- the roster.renamed audit row the decision was made from
  state       TEXT NOT NULL CHECK (state IN ('reapply', 'approved', 'cancelled')),
  decided_by  TEXT NOT NULL,     -- the administrator's Discord id
  decided_at  INTEGER NOT NULL,
  closed_by   TEXT,
  closed_at   INTEGER
);
CREATE INDEX IF NOT EXISTS rename_holds_account ON rename_holds(discord_id, state);
CREATE UNIQUE INDEX IF NOT EXISTS rename_holds_audit ON rename_holds(audit_id) WHERE audit_id IS NOT NULL;

-- Build .115 (2 Oct 2026, Viktor's item A): News notices and their operation ledger (src/site-news.ts). A notice is plain
-- text an administrator posts for the whole guild; it lives 1 to 90 days from posting (retain_until, judged by the
-- database clock in every read and write) and the cron then deletes it. Each create is an operation whose id the page
-- chose: its site_news_ops row is kept 120 days, also after the notice is deleted or expired, so a stale retry can never
-- post it again (the tombstone); a row is never purged while its notice exists. created_by and updated_by are staff
-- Discord ids, set to NULL when that account's site data is erased (the notices stay), and listed in that account's
-- copy. No title or body ever enters the dated log. Unix seconds. The Worker creates both itself (src/schema.ts);
-- migrations/2026-10-03-news-and-seats.sql is the record.
CREATE TABLE IF NOT EXISTS site_news_notices (
  id           TEXT PRIMARY KEY CHECK (length(id) = 22),   -- the creating operation's id
  op_hash      TEXT NOT NULL,                               -- what the create wrote, hashed: a replay is compared with this
  title        TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 80),
  body         TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  revision     INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  nonce        TEXT,                                        -- per write: admits the rest of its batch
  created_by   TEXT,
  created_at   INTEGER NOT NULL,
  updated_by   TEXT,
  updated_at   INTEGER NOT NULL,
  retain_until INTEGER NOT NULL,
  CHECK (retain_until > created_at AND retain_until <= created_at + 7776000)   -- 1 to 90 days
);
CREATE INDEX IF NOT EXISTS site_news_notices_order ON site_news_notices(created_at);
CREATE INDEX IF NOT EXISTS site_news_notices_retain ON site_news_notices(retain_until);
CREATE INDEX IF NOT EXISTS site_news_notices_created_by ON site_news_notices(created_by);
CREATE INDEX IF NOT EXISTS site_news_notices_updated_by ON site_news_notices(updated_by);
CREATE TABLE IF NOT EXISTS site_news_ops (
  id          TEXT PRIMARY KEY CHECK (length(id) = 22),
  nonce       TEXT NOT NULL,
  created_by  TEXT,
  created_at  INTEGER NOT NULL,
  purge_after INTEGER NOT NULL CHECK (purge_after > created_at)
);
CREATE INDEX IF NOT EXISTS site_news_ops_purge ON site_news_ops(purge_after);
CREATE INDEX IF NOT EXISTS site_news_ops_created_by ON site_news_ops(created_by);

-- 10 Oct 2026, owner raid task 3/9: an explicit safe publication's claim and finite message custody.
-- No sign-up/member details; deadline follows its event; local expiry reports unresolved external removal.
CREATE TABLE IF NOT EXISTS community_event_deliveries (
  event_id TEXT NOT NULL REFERENCES community_events(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose = 'publication'),
  event_revision INTEGER NOT NULL CHECK (event_revision >= 1),
  starts_at INTEGER NOT NULL,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  message_id TEXT,
  frozen_content TEXT CHECK (frozen_content IS NULL OR length(frozen_content) <= 1024),
  payload_hash TEXT,
  op_id TEXT NOT NULL CHECK (length(op_id) = 22),
  claim_nonce TEXT NOT NULL CHECK (length(claim_nonce) = 22),
  state TEXT NOT NULL CHECK (state IN ('claimed','posted','refused','unknown','removed')),
  cleanup_requested INTEGER NOT NULL DEFAULT 0 CHECK (cleanup_requested IN (0,1)),
  actor TEXT,
  session_version INTEGER,
  session_expires INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  retain_until INTEGER NOT NULL,
  result_code TEXT, actor_account_incarnation TEXT CHECK(actor_account_incarnation IS NULL OR (typeof(actor_account_incarnation)='text' AND length(actor_account_incarnation)=32 AND length(CAST(actor_account_incarnation AS BLOB))=32 AND instr(actor_account_incarnation,char(0))=0 AND actor_account_incarnation NOT GLOB '*[^0-9a-f]*')),
  PRIMARY KEY (event_id,purpose)
);
CREATE INDEX IF NOT EXISTS community_event_deliveries_retain ON community_event_deliveries(retain_until);

-- Explicit organizer consent; no attendee identities or session cookies.
CREATE TABLE IF NOT EXISTS community_event_reminders (
  event_id TEXT PRIMARY KEY REFERENCES community_events(id) ON DELETE CASCADE,
  event_revision INTEGER NOT NULL CHECK (event_revision >= 1),
  starts_at INTEGER NOT NULL,
  actor TEXT,
  consent_version INTEGER,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  host TEXT NOT NULL,
  op_id TEXT NOT NULL CHECK (length(op_id) = 22),
  claim_nonce TEXT,
  state TEXT NOT NULL CHECK (state IN ('armed','claimed','posted','refused','unknown','cancelled','removed')),
  message_id TEXT,
  frozen_content TEXT CHECK (frozen_content IS NULL OR length(frozen_content) <= 1024),
  cleanup_requested INTEGER NOT NULL DEFAULT 0 CHECK (cleanup_requested IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_attempt_at INTEGER NOT NULL DEFAULT 0,
  retain_until INTEGER NOT NULL
, consent_account_incarnation TEXT CHECK(consent_account_incarnation IS NULL OR (typeof(consent_account_incarnation)='text' AND length(consent_account_incarnation)=32 AND length(CAST(consent_account_incarnation AS BLOB))=32 AND instr(consent_account_incarnation,char(0))=0 AND consent_account_incarnation NOT GLOB '*[^0-9a-f]*')), mention_ids TEXT CHECK(mention_ids IS NULL OR (json_valid(mention_ids) AND json_type(mention_ids)='array')));
CREATE INDEX IF NOT EXISTS community_event_reminders_due ON community_event_reminders(state,last_attempt_at,starts_at,event_id);

-- Councillor browser attestation and durable one-effect role outcomes. Activation remains OFF.
CREATE TABLE IF NOT EXISTS qr_beta_fern_windows (
 id TEXT PRIMARY KEY,actor TEXT NOT NULL CHECK(actor='472099715253796864'),
 account_incarnation TEXT NOT NULL,subject_generation TEXT NOT NULL,session_version INTEGER NOT NULL,session_expires INTEGER NOT NULL,
 guild_id TEXT NOT NULL CHECK(guild_id='236932545793490944'),application_id TEXT NOT NULL CHECK(application_id='1550176895671341076'),
 signer_guid TEXT NOT NULL CHECK(signer_guid='Player-4613-005A70D8'),signer_name TEXT NOT NULL CHECK(signer_name='Fern Melder'),
 guild_name TEXT NOT NULL CHECK(guild_name='OLYMPUS'),realm_name TEXT NOT NULL CHECK(realm_name='Classic Beta PvP 2'),guild_realm TEXT NOT NULL CHECK(guild_realm='ClassicBetaPvP'),
 game_build INTEGER NOT NULL CHECK(game_build=70338),game_interface INTEGER NOT NULL CHECK(game_interface=16001),
 native_rank TEXT NOT NULL CHECK(native_rank='Officer'),native_rank_index INTEGER NOT NULL CHECK(native_rank_index=1),native_rank_count INTEGER NOT NULL CHECK(native_rank_count=5),
 roster_id INTEGER NOT NULL,links_not_before INTEGER NOT NULL,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,review_digest TEXT NOT NULL,revoked_at INTEGER,
 requester_id TEXT NOT NULL CHECK(requester_id='102204162531430400'),requester_name TEXT NOT NULL CHECK(requester_name='Stavros Heuto'),requester_guid TEXT NOT NULL,requester_generation TEXT NOT NULL,requester_account_incarnation TEXT NOT NULL,request_code TEXT NOT NULL,request_created_at INTEGER NOT NULL,request_expires_at INTEGER NOT NULL,membership_role TEXT NOT NULL,
 CHECK(typeof(created_at)='integer' AND created_at BETWEEN 1 AND 9007199168340991 AND typeof(expires_at)='integer' AND expires_at>created_at AND expires_at<=created_at+86400 AND expires_at<=session_expires),
 CHECK(typeof(id)='text' AND length(id)=32 AND length(CAST(id AS BLOB))=32 AND id NOT GLOB '*[^0-9a-f]*'),
 CHECK(typeof(account_incarnation)='text' AND length(account_incarnation)=32 AND length(CAST(account_incarnation AS BLOB))=32 AND account_incarnation NOT GLOB '*[^0-9a-f]*'),
 CHECK(typeof(subject_generation)='text' AND length(subject_generation)=32 AND length(CAST(subject_generation AS BLOB))=32 AND subject_generation NOT GLOB '*[^0-9a-f]*'),
 CHECK(typeof(review_digest)='text' AND length(review_digest)=64 AND length(CAST(review_digest AS BLOB))=64 AND review_digest NOT GLOB '*[^0-9a-f]*'),
 CHECK(typeof(session_version)='integer' AND session_version BETWEEN 1 AND 9007199254740991 AND typeof(session_expires)='integer' AND session_expires BETWEEN 1 AND 9007199254740991),
 CHECK(typeof(roster_id)='integer' AND roster_id BETWEEN 1 AND 9007199254740991),
 CHECK(typeof(links_not_before)='integer' AND links_not_before BETWEEN 0 AND 9007199254740991),
 CHECK(typeof(requester_guid)='text' AND length(requester_guid) BETWEEN 17 AND 24 AND length(CAST(requester_guid AS BLOB))=length(requester_guid) AND instr(requester_guid,char(0))=0 AND requester_guid<>signer_guid),
 CHECK(typeof(requester_generation)='text' AND length(requester_generation)=32 AND length(CAST(requester_generation AS BLOB))=32 AND instr(requester_generation,char(0))=0 AND requester_generation NOT GLOB '*[^0-9a-f]*'),
 CHECK(typeof(requester_account_incarnation)='text' AND length(requester_account_incarnation)=32 AND length(CAST(requester_account_incarnation AS BLOB))=32 AND instr(requester_account_incarnation,char(0))=0 AND requester_account_incarnation NOT GLOB '*[^0-9a-f]*'),
 CHECK(typeof(request_code)='text' AND length(request_code)=32 AND length(CAST(request_code AS BLOB))=32 AND instr(request_code,char(0))=0 AND request_code NOT GLOB '*[^0-9a-f]*'),
 CHECK(typeof(request_created_at)='integer' AND request_created_at>0 AND typeof(request_expires_at)='integer' AND request_expires_at>request_created_at AND request_expires_at<=request_created_at+600 AND expires_at<=request_expires_at),
 CHECK(typeof(membership_role)='text' AND length(membership_role) BETWEEN 17 AND 20 AND length(CAST(membership_role AS BLOB))=length(membership_role) AND instr(membership_role,char(0))=0 AND membership_role NOT GLOB '*[^0-9]*'),
 CHECK(revoked_at IS NULL OR (typeof(revoked_at)='integer' AND revoked_at BETWEEN created_at AND 9007199254740991)));
CREATE INDEX IF NOT EXISTS qr_beta_fern_actor ON qr_beta_fern_windows(actor,expires_at);

CREATE TABLE IF NOT EXISTS councillor_keys (
 id TEXT PRIMARY KEY, signer TEXT NOT NULL, signer_guid TEXT NOT NULL, public_key TEXT NOT NULL,
 subject_generation TEXT NOT NULL, roster_id INTEGER NOT NULL,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, revoked_at INTEGER, signer_account_incarnation TEXT CHECK(signer_account_incarnation IS NULL OR (typeof(signer_account_incarnation)='text' AND length(signer_account_incarnation)=32 AND length(CAST(signer_account_incarnation AS BLOB))=32 AND instr(signer_account_incarnation,char(0))=0 AND signer_account_incarnation NOT GLOB '*[^0-9a-f]*')), beta_window_id TEXT REFERENCES qr_beta_fern_windows(id), UNIQUE(signer,public_key));

CREATE TABLE IF NOT EXISTS councillor_challenges (
 nonce TEXT PRIMARY KEY, key_id TEXT NOT NULL REFERENCES councillor_keys(id), signer TEXT NOT NULL,
 session_version INTEGER NOT NULL, session_expires INTEGER NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER,
 mode TEXT NOT NULL CHECK(mode IN('single','automatic')), max_proofs INTEGER NOT NULL CHECK(max_proofs IN(1,10)),
 proofs_used INTEGER NOT NULL DEFAULT 0 CHECK(proofs_used>=0 AND proofs_used<=max_proofs), signer_account_incarnation TEXT CHECK(signer_account_incarnation IS NULL OR (typeof(signer_account_incarnation)='text' AND length(signer_account_incarnation)=32 AND length(CAST(signer_account_incarnation AS BLOB))=32 AND instr(signer_account_incarnation,char(0))=0 AND signer_account_incarnation NOT GLOB '*[^0-9a-f]*')), beta_window_id TEXT REFERENCES qr_beta_fern_windows(id));

CREATE TABLE IF NOT EXISTS verification_requests (
 code TEXT PRIMARY KEY, requester TEXT NOT NULL, subject_generation TEXT,
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN('pending','proved','expired')),
 session_version INTEGER, session_expires INTEGER, requester_account_incarnation TEXT CHECK(requester_account_incarnation IS NULL OR (typeof(requester_account_incarnation)='text' AND length(requester_account_incarnation)=32 AND length(CAST(requester_account_incarnation AS BLOB))=32 AND instr(requester_account_incarnation,char(0))=0 AND requester_account_incarnation NOT GLOB '*[^0-9a-f]*')), beta_window_id TEXT REFERENCES qr_beta_fern_windows(id));

CREATE TABLE IF NOT EXISTS verification_proofs (
 id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE REFERENCES verification_requests(code),
 challenge TEXT NOT NULL REFERENCES councillor_challenges(nonce), signer TEXT NOT NULL,
 key_id TEXT NOT NULL REFERENCES councillor_keys(id), requester TEXT NOT NULL,
 requester_guid TEXT NOT NULL, requester_name TEXT NOT NULL, native_rank INTEGER NOT NULL, rank_name TEXT NOT NULL, native_profile TEXT NOT NULL,
 signer_guid TEXT NOT NULL, snapshot_id INTEGER NOT NULL, subject_generation TEXT,
 digest TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, beta_window_id TEXT REFERENCES qr_beta_fern_windows(id));

CREATE TABLE IF NOT EXISTS role_settlements (
 id TEXT PRIMARY KEY, subject TEXT NOT NULL, purpose TEXT NOT NULL,
 proof_id TEXT, guild_id TEXT NOT NULL, role_id TEXT NOT NULL, desired INTEGER NOT NULL CHECK(desired IN(0,1)),
 state TEXT NOT NULL CHECK(state IN('pending','dispatching','settled','held','unknown')),
 reason TEXT NOT NULL, claim_nonce TEXT, subject_generation TEXT, request_digest TEXT,
 roster_id INTEGER, native_guid TEXT, native_profile TEXT, native_rank INTEGER, native_rank_name TEXT,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts IN(0,1)),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, checked_at INTEGER,
 UNIQUE(proof_id,role_id,desired));

CREATE INDEX IF NOT EXISTS qr_request_subject ON verification_requests(requester,expires_at);

CREATE INDEX IF NOT EXISTS qr_key_subject ON councillor_keys(signer,revoked_at);

CREATE INDEX IF NOT EXISTS role_settlement_subject ON role_settlements(subject,state);


CREATE TRIGGER IF NOT EXISTS qr_beta_fern_window_immutable BEFORE UPDATE ON qr_beta_fern_windows WHEN
 NEW.id IS NOT OLD.id OR NEW.actor IS NOT OLD.actor OR NEW.account_incarnation IS NOT OLD.account_incarnation OR NEW.subject_generation IS NOT OLD.subject_generation OR NEW.session_version IS NOT OLD.session_version OR NEW.session_expires IS NOT OLD.session_expires OR NEW.guild_id IS NOT OLD.guild_id OR NEW.application_id IS NOT OLD.application_id OR NEW.signer_guid IS NOT OLD.signer_guid OR NEW.signer_name IS NOT OLD.signer_name OR NEW.guild_name IS NOT OLD.guild_name OR NEW.realm_name IS NOT OLD.realm_name OR NEW.guild_realm IS NOT OLD.guild_realm OR NEW.game_build IS NOT OLD.game_build OR NEW.game_interface IS NOT OLD.game_interface OR NEW.native_rank IS NOT OLD.native_rank OR NEW.native_rank_index IS NOT OLD.native_rank_index OR NEW.native_rank_count IS NOT OLD.native_rank_count OR NEW.roster_id IS NOT OLD.roster_id OR NEW.links_not_before IS NOT OLD.links_not_before OR NEW.created_at IS NOT OLD.created_at OR NEW.expires_at IS NOT OLD.expires_at OR NEW.review_digest IS NOT OLD.review_digest OR NEW.requester_id IS NOT OLD.requester_id OR NEW.requester_name IS NOT OLD.requester_name OR NEW.requester_guid IS NOT OLD.requester_guid OR NEW.requester_generation IS NOT OLD.requester_generation OR NEW.requester_account_incarnation IS NOT OLD.requester_account_incarnation OR NEW.request_code IS NOT OLD.request_code OR NEW.request_created_at IS NOT OLD.request_created_at OR NEW.request_expires_at IS NOT OLD.request_expires_at OR NEW.membership_role IS NOT OLD.membership_role OR (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS NOT OLD.revoked_at) OR (NEW.revoked_at IS NOT NULL AND (typeof(NEW.revoked_at)<>'integer' OR NEW.revoked_at<OLD.created_at OR NEW.revoked_at>CAST(strftime('%s','now') AS INTEGER)))
 BEGIN SELECT RAISE(ABORT,'beta_window_immutable'); END;
CREATE TRIGGER IF NOT EXISTS qr_beta_key_window_immutable BEFORE UPDATE OF beta_window_id ON councillor_keys WHEN NEW.beta_window_id IS NOT OLD.beta_window_id BEGIN SELECT RAISE(ABORT,'beta_key_window_immutable'); END;
CREATE TRIGGER IF NOT EXISTS qr_beta_challenge_window_immutable BEFORE UPDATE OF beta_window_id ON councillor_challenges WHEN NEW.beta_window_id IS NOT OLD.beta_window_id BEGIN SELECT RAISE(ABORT,'beta_challenge_window_immutable'); END;
CREATE TRIGGER IF NOT EXISTS qr_beta_proof_window_immutable BEFORE UPDATE OF beta_window_id ON verification_proofs WHEN NEW.beta_window_id IS NOT OLD.beta_window_id BEGIN SELECT RAISE(ABORT,'beta_proof_window_immutable'); END;
CREATE TRIGGER IF NOT EXISTS qr_beta_request_window_immutable BEFORE UPDATE OF beta_window_id ON verification_requests WHEN (OLD.beta_window_id IS NOT NULL AND NEW.beta_window_id IS NOT OLD.beta_window_id) OR (OLD.beta_window_id IS NULL AND NEW.beta_window_id IS NOT NULL AND (OLD.state<>'pending' OR NEW.state<>'proved' OR NOT EXISTS(SELECT 1 FROM verification_proofs p JOIN qr_beta_fern_windows w ON w.id=p.beta_window_id WHERE p.code=OLD.code AND p.requester=OLD.requester AND p.beta_window_id=NEW.beta_window_id AND w.request_code=OLD.code AND w.requester_id=OLD.requester))) BEGIN SELECT RAISE(ABORT,'beta_request_window_immutable'); END;

-- Serving erasure lifecycle; dormant .129 foundation is unchanged.
CREATE TABLE IF NOT EXISTS privacy_subjects (
  subject_id TEXT PRIMARY KEY CHECK(length(subject_id) BETWEEN 17 AND 20 AND subject_id NOT GLOB '*[^0-9]*'),
  generation TEXT NOT NULL CHECK(length(generation)=32 AND generation NOT GLOB '*[^0-9a-f]*'),
  state TEXT NOT NULL CHECK(state IN('active','retiring','retired')),
  revision INTEGER NOT NULL CHECK(revision>=0), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  erased_at INTEGER, retain_until INTEGER,
  CHECK((state='retired' AND erased_at IS NOT NULL AND retain_until=erased_at+31622400) OR (state<>'retired' AND retain_until IS NULL))
 );
CREATE TABLE IF NOT EXISTS privacy_serving_jobs (
  operation_id TEXT PRIMARY KEY CHECK(length(operation_id)=32 AND operation_id NOT GLOB '*[^0-9a-f]*'),
  subject_id TEXT, subject_generation TEXT NOT NULL, request_digest TEXT NOT NULL CHECK(length(request_digest)=64),
  original_session_version INTEGER NOT NULL, original_session_expires INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(state IN('waiting_role','held','erasing','complete')),
  hold_reason TEXT, role_checked_at INTEGER, staff_access TEXT NOT NULL DEFAULT 'unknown' CHECK(staff_access IN('human-managed','none','unknown')),
  created_at INTEGER NOT NULL, completed_at INTEGER, last_attempt_at INTEGER, retain_until INTEGER NOT NULL, original_account_incarnation TEXT CHECK(original_account_incarnation IS NULL OR (typeof(original_account_incarnation)='text' AND length(original_account_incarnation)=32 AND length(CAST(original_account_incarnation AS BLOB))=32 AND instr(original_account_incarnation,char(0))=0 AND original_account_incarnation NOT GLOB '*[^0-9a-f]*')),
  CHECK(retain_until=created_at+31622400), CHECK((state='complete' AND completed_at IS NOT NULL) OR (state<>'complete' AND completed_at IS NULL))
 );
CREATE UNIQUE INDEX IF NOT EXISTS privacy_serving_jobs_open ON privacy_serving_jobs(subject_id) WHERE state<>'complete';
CREATE INDEX IF NOT EXISTS privacy_serving_jobs_retain ON privacy_serving_jobs(retain_until);
CREATE TABLE IF NOT EXISTS privacy_denial_markers (
  subject_key TEXT PRIMARY KEY, denied_at INTEGER NOT NULL, retain_until INTEGER NOT NULL,
  reason TEXT NOT NULL CHECK(reason='rejected_guild_application_or_membership'),
  CHECK(retain_until=denied_at+31536000)
 );
CREATE TABLE IF NOT EXISTS privacy_restore_replay (
  operation_id TEXT PRIMARY KEY, subject_id TEXT NOT NULL, retired_generation TEXT NOT NULL,
  erased_at INTEGER NOT NULL, retain_until INTEGER NOT NULL CHECK(retain_until=erased_at+31622400),
  scope TEXT NOT NULL CHECK(scope='serving_account'), recovery_custody TEXT NOT NULL DEFAULT 'operator-held' CHECK(recovery_custody IN('operator-held','receipt-confirmed')),
  custody_receipt_digest TEXT CHECK(custody_receipt_digest IS NULL OR length(custody_receipt_digest)=64)
 );
CREATE INDEX IF NOT EXISTS privacy_restore_replay_subject ON privacy_restore_replay(subject_id,retired_generation);
CREATE TABLE IF NOT EXISTS privacy_provider_messages(
  operation_id TEXT PRIMARY KEY CHECK(length(operation_id) BETWEEN 32 AND 96),
  purpose TEXT NOT NULL CHECK(purpose IN('review','notice','guild_log','event_publication','event_reminder')),subjects TEXT NOT NULL CHECK(json_valid(subjects) AND json_type(subjects)='array'),
  channel_id TEXT NOT NULL,message_id TEXT,state TEXT NOT NULL CHECK(state IN('claimed','unknown','known','cleaning','removed','refused')),
  cleanup_requested INTEGER NOT NULL DEFAULT 0 CHECK(cleanup_requested IN(0,1)),created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,retain_until INTEGER NOT NULL,
  CHECK(retain_until=created_at+31622400)
 );
CREATE INDEX IF NOT EXISTS privacy_provider_messages_cleanup ON privacy_provider_messages(cleanup_requested,state,created_at);

-- .135: identify-only privacy credentials with fixed five/twelve-minute deadlines.
CREATE TABLE IF NOT EXISTS privacy_access_oauth(
    state_hash TEXT NOT NULL PRIMARY KEY CHECK(length(state_hash)=64 AND state_hash NOT GLOB '*[^0-9a-f]*'),
    browser_hash TEXT NOT NULL CHECK(length(browser_hash)=64 AND browser_hash NOT GLOB '*[^0-9a-f]*'),
    purpose TEXT NOT NULL CHECK(purpose='privacy_identify'),
    created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,consumed_at INTEGER,
    CHECK(expires_at=created_at+300)
  );
CREATE INDEX IF NOT EXISTS privacy_access_oauth_expiry ON privacy_access_oauth(expires_at);
CREATE TABLE IF NOT EXISTS privacy_access_grants(
    session_hash TEXT NOT NULL CHECK(length(session_hash)=64 AND session_hash NOT GLOB '*[^0-9a-f]*'),
    purpose TEXT NOT NULL CHECK(purpose IN('own_export','own_erasure')),
    grant_id TEXT NOT NULL UNIQUE CHECK(length(grant_id)=32 AND grant_id NOT GLOB '*[^0-9a-f]*'),
    csrf_hash TEXT NOT NULL CHECK(length(csrf_hash)=64 AND csrf_hash NOT GLOB '*[^0-9a-f]*'),
    subject_id TEXT NOT NULL CHECK(length(subject_id) BETWEEN 17 AND 20 AND subject_id NOT GLOB '*[^0-9]*'),
    subject_generation TEXT,state TEXT,revision INTEGER,
    erasure_operation TEXT CHECK(erasure_operation IS NULL OR (length(erasure_operation)=32 AND erasure_operation NOT GLOB '*[^0-9a-f]*')),
    created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,consumed_at INTEGER,
    PRIMARY KEY(session_hash,purpose),CHECK(expires_at=created_at+720),
    CHECK((subject_generation IS NULL AND state IS NULL AND revision IS NULL) OR
      (subject_generation IS NOT NULL AND length(subject_generation)=32 AND subject_generation NOT GLOB '*[^0-9a-f]*'
      AND state IN('active','retiring','retired') AND revision IS NOT NULL AND revision>=0))
  );
CREATE INDEX IF NOT EXISTS privacy_access_grants_expiry ON privacy_access_grants(expires_at);

-- Request-driven approved beta publication; shared guild custody, own authorizing metadata.
CREATE TABLE IF NOT EXISTS ruleset_publications (
 guild_id TEXT NOT NULL, publication_id TEXT NOT NULL, target_key TEXT NOT NULL,
 selection_revision INTEGER NOT NULL, profile_revision TEXT NOT NULL, plan_hash TEXT NOT NULL,
 actor TEXT, actor_generation TEXT, session_version INTEGER, session_expires INTEGER,
 parent_id TEXT, channel_id TEXT, message_id TEXT, frozen_payload TEXT, payload_hash TEXT, record_hash TEXT,
 claim_nonce TEXT, stage TEXT NOT NULL CHECK(stage IN('selection','pending','create','edit','pin')),
 state TEXT NOT NULL CHECK(state IN('selected','pending','claimed','unknown','known','applied','refused','superseded','held')),
 result_code TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, actor_retain_until INTEGER NOT NULL, actor_account_incarnation TEXT CHECK(actor_account_incarnation IS NULL OR (typeof(actor_account_incarnation)='text' AND length(actor_account_incarnation)=32 AND length(CAST(actor_account_incarnation AS BLOB))=32 AND instr(actor_account_incarnation,char(0))=0 AND actor_account_incarnation NOT GLOB '*[^0-9a-f]*')),
 PRIMARY KEY(guild_id,publication_id,target_key)
);

-- Transaction control only. Trigger installation is a separate qualified source operation, never cron.
CREATE TABLE IF NOT EXISTS privacy_write_admission (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), protocol TEXT NOT NULL CHECK(protocol='olympus-write-admission-epoch-2'),
 active INTEGER NOT NULL CHECK(active IN(0,1)), nonce TEXT NOT NULL, purpose TEXT NOT NULL,
 entry_changes INTEGER NOT NULL CHECK(entry_changes>=0), logical_changes INTEGER NOT NULL CHECK(logical_changes>=0),
 epoch TEXT NOT NULL CHECK(length(epoch)=32 AND epoch NOT GLOB '*[^0-9a-f]*'), mode TEXT NOT NULL CHECK(mode IN('closed','serving')),
 CHECK((active=0 AND nonce='' AND purpose='') OR (active=1 AND mode='serving' AND length(nonce)=32 AND nonce NOT GLOB '*[^0-9a-f]*' AND purpose IN('writer','lifecycle')))
);

-- Source-owned immutable guild-rejection provenance; installed semantic triggers are separate.
CREATE TABLE privacy_rejection_decisions (
 decision_id TEXT PRIMARY KEY CHECK(typeof(decision_id)='text' AND length(decision_id)=32 AND length(CAST(decision_id AS BLOB))=32 AND instr(decision_id,char(0))=0 AND decision_id NOT GLOB '*[^0-9a-f]*'),
 subject_key TEXT NOT NULL CHECK(typeof(subject_key)='text' AND length(subject_key)=43 AND length(CAST(subject_key AS BLOB))=43 AND instr(subject_key,char(0))=0 AND subject_key NOT GLOB '*[^A-Za-z0-9_-]*' AND substr(subject_key,43,1) IN('A','E','I','M','Q','U','Y','c','g','k','o','s','w','0','4','8')),
 target_account_incarnation TEXT NOT NULL CHECK(typeof(target_account_incarnation)='text' AND length(target_account_incarnation)=32 AND length(CAST(target_account_incarnation AS BLOB))=32 AND instr(target_account_incarnation,char(0))=0 AND target_account_incarnation NOT GLOB '*[^0-9a-f]*'),
 target_generation TEXT CHECK(target_generation IS NULL OR (typeof(target_generation)='text' AND length(target_generation)=32 AND length(CAST(target_generation AS BLOB))=32 AND instr(target_generation,char(0))=0 AND target_generation NOT GLOB '*[^0-9a-f]*')),
 protocol TEXT NOT NULL CHECK(protocol='original-guild-membership-rejection-v1'),
 source TEXT NOT NULL CHECK(source IN('member_application_decline','explicit_membership_deny')),
 scope TEXT NOT NULL CHECK(scope IN('pure_member_including_fallback0','pure_member_including_fallback1')),
 rejected_at INTEGER NOT NULL CHECK(typeof(rejected_at)='integer' AND rejected_at>0 AND rejected_at<=9007199223204991),
 retain_until INTEGER NOT NULL CHECK(typeof(retain_until)='integer' AND retain_until=rejected_at+31536000)
);
CREATE TABLE privacy_rejection_expiry_control (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 protocol TEXT NOT NULL CHECK(protocol='original-guild-rejection-expiry-v1'),
 observed_at INTEGER NOT NULL DEFAULT 0 CHECK(typeof(observed_at)='integer' AND observed_at BETWEEN 0 AND 253402300799),
 selected_count INTEGER NOT NULL DEFAULT 0 CHECK(typeof(selected_count)='integer' AND selected_count BETWEEN 0 AND 1000)
);
CREATE INDEX privacy_rejection_decisions_subject ON privacy_rejection_decisions(subject_key,decision_id);
CREATE INDEX privacy_rejection_decisions_expiry ON privacy_rejection_decisions(retain_until,decision_id);
CREATE UNIQUE INDEX site_users_rejection_event ON site_users(rejection_event_id) WHERE rejection_event_id IS NOT NULL;
CREATE UNIQUE INDEX site_applications_rejection_event ON site_applications(rejection_event_id) WHERE rejection_event_id IS NOT NULL;
CREATE UNIQUE INDEX site_users_account_incarnation ON site_users(account_incarnation);
INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0);

-- Raid team schema, generated from the two 2026-11-27 migrations.
-- A standing raid team is independent of native guild rank, calendar RSVPs and Discord roles.
CREATE TABLE IF NOT EXISTS raid_teams316 (
  id TEXT PRIMARY KEY NOT NULL,
  leader_id TEXT NOT NULL,
  leader_birth TEXT NOT NULL,
  leader_guid TEXT NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  philosophy TEXT NOT NULL,
  schedule TEXT NOT NULL,
  timezone TEXT NOT NULL,
  loot TEXT NOT NULL,
  expectations TEXT NOT NULL,
  needs TEXT NOT NULL,
  weekly_windows TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(weekly_windows) AND json_type(weekly_windows)='array'),
  role_needs TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(role_needs) AND json_type(role_needs)='array'),
  status TEXT NOT NULL CHECK(status IN ('forming','recruiting','full','reserves','inactive')),
  capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 100),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS raid_teams316_leader ON raid_teams316(leader_id);
CREATE TABLE IF NOT EXISTS raid_team_seats316 (
  id TEXT PRIMARY KEY NOT NULL,
  team_id TEXT NOT NULL REFERENCES raid_teams316(id) ON DELETE CASCADE,
  discord_id TEXT NOT NULL,
  account_birth TEXT NOT NULL,
  character_guid TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('tank','healer','melee','ranged','flex')),
  state TEXT NOT NULL CHECK(state IN ('submitted','waitlisted','declined','withdrawn','offered_primary','offered_reserve','primary','reserve')),
  note TEXT NOT NULL DEFAULT '',
  is_officer INTEGER NOT NULL DEFAULT 0 CHECK(is_officer IN (0,1)),
  group_number INTEGER CHECK(group_number IS NULL OR group_number BETWEEN 1 AND 8),
  charter_revision INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE (team_id,discord_id)
);
CREATE INDEX IF NOT EXISTS raid_team_seats316_subject ON raid_team_seats316(discord_id,account_birth,state);
CREATE INDEX IF NOT EXISTS raid_team_seats316_status ON raid_team_seats316(team_id,state);
CREATE TABLE IF NOT EXISTS raid_raider_profiles316 (
  discord_id TEXT PRIMARY KEY NOT NULL,
  account_birth TEXT NOT NULL,
  character_guid TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('tank','healer','melee','ranged','flex')),
  class_name TEXT NOT NULL DEFAULT '',
  spec TEXT NOT NULL,
  availability TEXT NOT NULL,
  notes TEXT NOT NULL,
  listed INTEGER NOT NULL CHECK(listed IN (0,1)),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS raid_raider_profiles316_listing ON raid_raider_profiles316(listed,role,discord_id);
CREATE INDEX IF NOT EXISTS raid_teams316_character_guid ON characters(guid,discord_id) WHERE guid IS NOT NULL;

-- The existing calendar owns times, RSVP, attendance and retention. Team-only
-- names, policy and original invitees live outside guild-wide event payloads.
CREATE TABLE IF NOT EXISTS raid_team_events316 (
  event_id TEXT PRIMARY KEY REFERENCES community_events(id) ON DELETE CASCADE,
  team_id TEXT NOT NULL REFERENCES raid_teams316(id) ON DELETE CASCADE,
  series_id TEXT NOT NULL,
  occurrence INTEGER NOT NULL CHECK(occurrence BETWEEN 0 AND 7),
  request_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  timezone TEXT NOT NULL,
  group_mask INTEGER NOT NULL CHECK(group_mask BETWEEN 0 AND 255),
  assembly_minutes INTEGER NOT NULL CHECK(assembly_minutes BETWEEN 0 AND 120),
  preparation TEXT NOT NULL,
  charter_revision INTEGER NOT NULL,
  loot TEXT NOT NULL,
  expectations TEXT NOT NULL,
  UNIQUE(team_id,series_id,occurrence)
);
CREATE INDEX IF NOT EXISTS raid_team_events316_team ON raid_team_events316(team_id,event_id);
CREATE TABLE IF NOT EXISTS raid_team_invites316 (
  event_id TEXT NOT NULL REFERENCES raid_team_events316(event_id) ON DELETE CASCADE,
  seat_id TEXT NOT NULL REFERENCES raid_team_seats316(id) ON DELETE CASCADE,
  character_guid TEXT NOT NULL,
  group_number INTEGER NOT NULL,
  answer TEXT CHECK(answer IN('confirmed','tentative','unavailable','late','substitute')),
  answer_nonce TEXT,
  PRIMARY KEY(event_id,seat_id)
);
CREATE INDEX IF NOT EXISTS raid_team_invites316_seat ON raid_team_invites316(seat_id,event_id);
-- End of generated raid team schema.
-- Raid signup details, generated from the 2026-12-10 migration.
CREATE TABLE raid_signup_details333 (
  event_id TEXT NOT NULL,
  discord_id TEXT NOT NULL,
  class_name TEXT CHECK(class_name IS NULL OR class_name IN ('warrior','paladin','hunter','rogue','priest','shaman','mage','warlock','druid')),
  spec TEXT CHECK(spec IS NULL OR (class_name IS NOT NULL AND length(spec) BETWEEN 1 AND 24)),
  note TEXT CHECK(note IS NULL OR length(note) BETWEEN 1 AND 180),
  revision INTEGER NOT NULL CHECK(revision >= 1),
  PRIMARY KEY(event_id,discord_id),
  FOREIGN KEY(event_id,discord_id) REFERENCES community_event_signups(event_id,discord_id) ON DELETE CASCADE
) WITHOUT ROWID;
CREATE TRIGGER raid_signup_details333_withdraw
AFTER UPDATE OF status,character_key ON community_event_signups
WHEN NEW.status='no' OR NEW.character_key IS NOT OLD.character_key
BEGIN
  DELETE FROM raid_signup_details333 WHERE event_id=NEW.event_id AND discord_id=NEW.discord_id;
END;
-- End of generated raid signup details.
-- Raid signup answers, generated from the 2026-12-10 migration.
CREATE TABLE raid_signup_answers338 (
  event_id TEXT NOT NULL,
  discord_id TEXT NOT NULL,
  starts_at INTEGER NOT NULL CHECK(typeof(starts_at)='integer' AND starts_at>0),
  answers_json TEXT NOT NULL CHECK(length(answers_json) BETWEEN 8 AND 2048 AND CASE WHEN json_valid(answers_json) THEN json_type(answers_json)='array' AND json_array_length(answers_json) BETWEEN 1 AND 3 ELSE 0 END),
  revision INTEGER NOT NULL CHECK(typeof(revision)='integer' AND revision>=1),
  PRIMARY KEY(event_id,discord_id),
  FOREIGN KEY(event_id,discord_id) REFERENCES community_event_signups(event_id,discord_id) ON DELETE CASCADE
) WITHOUT ROWID;
CREATE TRIGGER raid_signup_answers338_withdraw
AFTER UPDATE OF status,character_key,rsvp_starts_at ON community_event_signups
WHEN NEW.status='no' OR NEW.character_key IS NOT OLD.character_key OR NEW.rsvp_starts_at IS NOT OLD.rsvp_starts_at
BEGIN
  DELETE FROM raid_signup_answers338 WHERE event_id=NEW.event_id AND discord_id=NEW.discord_id;
END;
CREATE TRIGGER raid_signup_answers338_move
AFTER UPDATE OF starts_at,status ON community_events
WHEN NEW.starts_at IS NOT OLD.starts_at OR NEW.status='cancelled'
BEGIN
  DELETE FROM raid_signup_answers338 WHERE event_id=NEW.id;
END;
-- End of generated raid signup answers.
-- Raid points, generated from the 2026-12-10 migration.
-- Entry rows belong to the participant. Erasing an organizer anonymizes the
-- signer and preserves the participant's balance. Expiring an event never
-- changes a balance. An undo appends a separate single-use counter-entry.
CREATE TABLE raid_points339 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt TEXT NOT NULL UNIQUE CHECK(typeof(receipt)='text' AND length(CAST(receipt AS BLOB))=22 AND instr(receipt,char(0))=0 AND receipt NOT GLOB '*[^A-Za-z0-9_-]*'),
  subject TEXT NOT NULL REFERENCES site_users(discord_id) ON DELETE CASCADE,
  recorded_by TEXT REFERENCES site_users(discord_id) ON DELETE SET NULL,
  event_id TEXT NOT NULL CHECK(typeof(event_id)='text' AND length(CAST(event_id AS BLOB))=22 AND instr(event_id,char(0))=0 AND event_id NOT GLOB '*[^A-Za-z0-9_-]*'),
  starts_at INTEGER NOT NULL CHECK(typeof(starts_at)='integer' AND starts_at BETWEEN 1 AND 253402300799),
  kind TEXT NOT NULL CHECK(kind IN('award','spend','reverse')),
  lot INTEGER NOT NULL CHECK(typeof(lot)='integer' AND lot BETWEEN 0 AND 99),
  amount INTEGER NOT NULL CHECK(typeof(amount)='integer' AND abs(amount) BETWEEN 1 AND 10000),
  reversed_receipt TEXT UNIQUE CHECK(reversed_receipt IS NULL OR (typeof(reversed_receipt)='text' AND length(CAST(reversed_receipt AS BLOB))=22 AND instr(reversed_receipt,char(0))=0 AND reversed_receipt NOT GLOB '*[^A-Za-z0-9_-]*')),
  at INTEGER NOT NULL CHECK(typeof(at)='integer' AND at BETWEEN 1 AND 253402300799),
  CHECK((kind='award' AND amount>0 AND lot=0 AND reversed_receipt IS NULL)
    OR (kind='spend' AND amount<0 AND lot>0 AND reversed_receipt IS NULL)
    OR (kind='reverse' AND reversed_receipt IS NOT NULL AND ((lot=0 AND amount<0) OR (lot>0 AND amount>0))))
);
CREATE UNIQUE INDEX raid_points339_lot ON raid_points339(event_id,starts_at,subject,kind,lot) WHERE kind IN('award','spend');
CREATE INDEX raid_points339_subject ON raid_points339(subject,id);
CREATE INDEX raid_points339_recorder ON raid_points339(recorded_by,id);
CREATE INDEX raid_points339_occurrence ON raid_points339(event_id,starts_at,id);
-- End of generated raid points.
