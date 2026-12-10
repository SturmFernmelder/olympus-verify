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
