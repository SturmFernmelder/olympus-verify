# Raid client files

An organizer can open a Forever guild raid on the website or in Discord through `/raid hub`, then choose **Raid operations → Check client files**. In Discord, look under **More tools**. Use **Compare one file** to preview the text and submit it privately. The website also accepts local UTF-8 files. The limit is 4,000 characters per complete comparison. Do not split a file for comparison, as each comparison considers the whole raid.

Remove private notes, credentials and access links **before** submitting. Olympus reads the submitted text for this request and discards it. The check never uploads to a provider, follows a link, links an account, records attendance, changes a seat or awards loot. Discord processes text pasted into a modal. Keep downloads and Discord responses private.

## Check item reserves before the raid ends

- **Export reserve CSV** creates a SoftRes-shaped CSV of the current accepted choices. Each page contains up to 40 records. Keep only the first header if combining files. Restart if the list changes. The file has the columns `ItemId,Name,Class,Note,Plus`. Notes are empty and Plus is zero.
- For a SoftRes comparison, export those same columns, one item per row. Commas and double quotes inside quoted fields are supported. Remove private notes while retaining the Note column. Submit the CSV. Check each changed name, class or item with that raider. A missing, duplicate or additional choice cannot count as a unique exact match.
- For Gargul, use **Reserves & Gargul → Export accepted reserves for Gargul**. Join numbered parts in order without spaces. A complete block within the length limit can be checked here before loading it in **/gl sr**. Check the game’s item IDs, announcement settings and existing plus-ones before accepting the import in Gargul. The CSV is for review. Use the full Gargul block for the game.
- The checker reads standard base64 of zlib-compressed UTF-8 JSON with metadata, soft reserves and a hard-reserve array. It limits expansion to 64 KiB. It compares up to six soft items per character. Hard reserves, notes and plus-ones never affect the result. An Olympus block identifying a different raid or start time is refused. A third-party file has no trusted link to this date, so verify its source separately.

Only current accepted Yes reservations associated with a verified character and declared class qualify for export. The comparison distinguishes a matching seat label from a matching item choice. A reserve can use a verified name even when a signup has no character label. Held choices are excluded.

## Check Warcraft Logs players

Use the **masterData** object of an authorized public report or a V2 GraphQL response under `data.reportData.report.masterData`. Include only actor type and name. For example, this shortened file contains one player and one ignored pet.

```json
{"actors":[{"name":"Calendar Mage","type":"Player"},{"name":"Companion","type":"Pet"}]}
```

Keep at most 200 actors and 100 players. Compare the **entire** player list. NPCs and pets do not count. Duplicated player names or multiple accepted seats for one name require review. An exact name match cannot establish attendance or distinguish a same-name character on another realm. For a plain list, use **Compare external roster → LOGS** with one full name per line.

## Check a calendar date

**Export private calendar event** produces a one-time `.ics` snapshot with UTC start and end, a generic title and its own UID. It excludes participants, notes and subscription keys. Save it as UTF-8 and import it in a private test calendar. Compare the displayed start and end in the organizer's time zone. Replace prior snapshots when dates move.

To compare an exported calendar file, supply a single UTC event with UID, DTSTART and DTEND. Remove invitations, recurrence rules, attendees, attachments, zones and alarms. Only the times are compared. The tool rejects another Olympus event ID. For live updates or alarms, use the existing personal calendar controls separately.

## Acceptance evidence

The release runtime exercises organizer and member access, the website planner and a Discord modal with synthetic data. Independent offline checks used Python CSV quoting, zlib, UTF-8 and UTC date parsing against the production format functions. The [Gargul reader](https://github.com/papa-smurf/Gargul/blob/master/Classes/SoftRes.lua), [Warcraft Logs V2 actor definitions](https://pkg.go.dev/github.com/math280h/go-wcl@v0.1.0) and [iCalendar specification](https://www.rfc-editor.org/rfc/rfc5545) describe the formats. A successful comparison cannot confirm behavior in a particular installed addon, calendar app or external account. Confirm real imports separately before replacing the current workflow.
