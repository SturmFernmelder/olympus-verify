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
