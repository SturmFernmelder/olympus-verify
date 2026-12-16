# Olympus Verify officer addon download

Current package **Olympus Verify 0.6.67** pairs with **Watcher 0.6.60**.

Open **Veteran review** to see ready recommendations first, then verified Knight+ candidates who still need a valid check, then Veterans who currently hold Knight+ in Asmongold’s Discord. Click again to return to Members. The Watcher checks verified Initiates, Members and Veterans automatically while a complete roster is fresh. Results refresh on the desktop and load in WoW at login or UI reload. If the roster reaches ten minutes, use Sync for fresh evidence. Current standing does not establish the reason for an older promotion. An officer must still click each promotion and confirm the correct target rank. No automatic demotions occur.

The unified addon setup page links to `/static/olympus-verify/olympus-verify-0.6.67.zip` and `/static/olympus-verify/version.json`. These are the only two files the Worker serves under `/static/olympus-verify/` (`worker/src/verify-addon-download.ts`). They accept public GET and HEAD on the site host only, need no cookie and never query the database. Any other path under that folder, and either file on another host, answers 404; a method other than GET or HEAD on either file answers 405. The earlier ZIPs still in the folder are kept in Git but never served. Other static files keep their own access rules.

When WoW returns an empty realm, the enrolled PRIME guild master can export a complete roster. Open the guild roster, let it populate including offline members, then run `/olv sync`. The Watcher forwards the observed empty realm and the guild-master evidence. The Worker checks that evidence against the trusted PRIME roster. If the check succeeds, the Watcher downloads the new verification list. WoW imports that file at its next UI load. `/olv roster` reports why a capture was held.

## Checking a character who previously held a higher rank

Version 0.6.62 includes returning Initiates and Members in the next complete roster check when their earlier promotion finished and its authority expired. **New rank check needed** means to sync the complete roster and load the new result at login or reload. Check **Guild activity** for a possible intentional demotion before using **Promote**. The earlier command cannot be replayed. Each rank change still requires a separate officer click.

**Waiting for WoW rank** means the client is still waiting for the original roster update. **Review rank history** means an officer needs to investigate the earlier record. A new Sync cannot clear an unknown outcome, a storage conflict or a staff hold. Keep all SavedVariables intact.

## Seeing a verified Discord handle

On Fern's Watcher PC, open **Olympus Initiates.pyw** in the Watcher folder. Choose the installed `Interface/AddOns/OlympusVerify` folder if prompted. Set **Show** to **Verified members** and search by character name or Discord handle. The viewer updates every two seconds from the latest Worker list and shows names and handles while the enrolled PRIME roster is under ten minutes old. A dash in the Discord column means the Worker has confirmed the link and the handle is still pending. The handle appears when the Watcher receives it, even while promotion checks are running.

When a fresh Worker response supplies a newly available handle for a character observed on Fern's trusted roster, Windows can show an anonymous notification while WoW is open. Open the local viewer to see the handle. Windows can suppress the notification. If WoW has buffered the original whisper, click **Sync** once while safely idle to export it. The Windows viewer needs no second reload. The verification and Initiate filters hide names and handles when the verification roster expires. A stale promotion decision can still show a handle if the separate verification roster is current. WoW imports the updated list at the next login or UI reload.

Choose **Show → Veteran standing** for a Member’s latest recorded Discord standing, or **Show → Veteran candidates** for Members who met the Knight requirement. The Watcher can check a verified Member’s Discord rejoin or role change for up to 24 hours from the roster export. For each verified Member missing from the current signed checklist, the Watcher checks their Discord standing using their verified account on the current roster. You can search by character after the ten-minute handle display expires. **Reload to review** means a signed recommendation is ready to load in WoW. **Sync when idle** means the Watcher needs a fresh native roster before it can stage a promotion. Each promotion requires an officer click.

A fresh complete export also starts background promotion checks for eligible PRIME Initiates. A changed native roster starts a new check against that roster. When Windows reports a ready recommendation, use `/olv ready sync` while safely idle to import it and open the list, or `/olv ready` to return to the loaded list. Each promotion requires an officer click in WoW.

Verification preserves the character name as WoW supplied it, including accents. Members use **Get my code** in Discord and whisper from their own character. A roster entry alone cannot link a Discord account. A transfer of guild leadership requires a reviewed change to the enrolled identity before the new guild master can use the blank-realm path.

Olympus Verify is the officer verification addon. The separate **Olympus Guild** CurseForge connection and its optional site aggregate exporter are unchanged. The retired standalone Army addon remains unavailable.

## Installing an update

Exit the game before updating. Extract the `OlympusVerify` folder into `Interface/AddOns`, merging the public files. Keep your existing private `Config.lua`, the generated exchange files (`OlympusQueue.lua`, `OlympusLaunchQueue.lua`, `OlympusLaunchSelected.lua`, `OlympusInitiateChecks.lua`, `OlympusMemberChecks.lua`, `OlympusVerifyLists.lua`) and your SavedVariables: the ZIP never contains them. A new officer installation still needs its separately authorized private configuration and Watcher setup; `Config.example.lua` is an example, not an active configuration. Downloading the addon grants no membership, invite or role authority.

Olympus Verify supports the exact observed Steward ten-rank profile, where Alt is native index 7 and Member is index 8, while retaining the earlier Directive profile and its original sealed receipts. The Guild column and `/olv ranks` distinguish the observed profile from the historical preset. Under the serving canonical v1 policy, a verified Initiate can qualify for Member or, with the required Knight entitlement, for the existing Veteran plan. On the enrolled PRIME guild master, blank-realm checks cover Initiate to Member and an eligible Knight’s Member to Veteran path. Choose **Veteran via Guild** to review eligible Members. When Alt or Raider sits between Member and Veteran, the addon blocks the one-rank promotion. Verify the character and choose Veteran directly in WoW’s Guild roster. Cancel any prompt naming another rank. A previously approved adjacent final step still requires its original recommendation and an officer click. Unknown attempts and source holds remain held; this update does not reset them. The new promotion check uses the existing Watcher protocol. The current discovery reader uses `officer-operations-v235`; an older addon cannot load those pages. Selected promotion checks keep their separate protocol. A loaded projection reports the evidence it loaded, not a live bridge or permission to act after its source expires.

## How the package is built

`scripts/build-verify-addon.cjs` builds the ZIP and `version.json` from the public source in `addon/OlympusVerify/`. Run it from the repository root: `--write` rebuilds both files, `--check` (the default) rebuilds them in memory and fails on any difference from the tracked copies.

- **Version.** The package version is the single `## Version:` line of `addon/OlympusVerify/OlympusVerify.toc` (0.6.57). The ZIP name follows it. `VERIFY_ADDON_VERSION` in `worker/src/verify-addon-download.ts` names the served file and must be raised in the same change; the download test fails if the setup page and the package disagree.
- **Contents.** The builder lists 25 public files in a fixed order, including `Bindings.xml`, `Config.example.lua`, `Libs/OlympusHmac.lua`, `Libs/OlympusQr.lua`, the `OlympusVerify.toc` and 20 `OlympusVerify*.lua` modules. A file that is not on the list never enters the package, whatever else is in the folder. A missing, empty, linked or oversized (over 1 MiB) source file stops the build, so a partial package cannot be written.
- **Private files.** The builder reads only the allow-listed files and its own source. It never opens a local game installation, `Config.lua`, the generated exchange files or SavedVariables. `version.json` lists these exclusions under `localFilesExcluded`: `Config.lua`, `OlympusQueue.lua`, `OlympusLaunchQueue.lua`, `OlympusLaunchSelected.lua`, `OlympusInitiateChecks.lua`, `OlympusMemberChecks.lua`, `OlympusVerifyLists.lua` and `SavedVariables`.
- **Reproducibility.** Entries are stored uncompressed with UTF-8 names, Unix mode 0644 and the fixed date 1980-01-01, so two builds of the same source are byte-identical. `version.json` records each entry's size and SHA-256, the whole ZIP's size and SHA-256, and the builder's own size and SHA-256.

## Checks

- `node scripts/build-verify-addon.cjs --check` runs in the `worker` CI job.
- `node scripts/tests/verify-addon-package.test.cjs` checks that two builds are identical, that the tracked ZIP and manifest equal a fresh build, the exact 22-file allow-list, every ZIP record against its source and manifest entry (using Node's own CRC), that the builder never asks for a private or generated file, and that a missing or oversized source file cannot produce a package.
- `node scripts/tests/verify-addon-download.test.cjs` sends requests through the actual Worker entry with a fixed asset binding and database and provider traps: the exact bytes and headers, HEAD, refusal on the bot and unknown hosts, refusal of other methods and path aliases, that an earlier package path answers 404, and the setup page links.

Hosted release qualification, deployment and native-client acceptance remain separate from these local checks.

## Historical

Until 12 November 2026 this page described the 0.6.21 package of build .235 (6 November 2026): 17 listed source files, and a builder that pinned the three reviewed 0.6.21 performance-repair files by digest and copied the rest byte for byte. The owner retired source pins as build admission gates; the package digests in `version.json` now describe the current bytes, and the old pins remain only in Git history.
