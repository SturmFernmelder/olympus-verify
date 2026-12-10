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

