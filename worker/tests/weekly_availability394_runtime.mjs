// Run via node scripts/qualification-workerd.cjs --group raidPlanner.
import {communityPackedExportPlan, communityScopedExportPlan} from "../src/community-data-registry";
import {clearSettingsAttribution348} from "../src/raid-feeds-data348";
import {checkWeeklyHistory394} from "./raid_weekly_history394_runtime.mjs";

export async function checkWeeklyAvailability394({env, check, api, officerCookie, regularCookie, o, r}) {
  const db = env.DB, path = "/raid-planning";
  const poll = (cookie, body = {mode: "read"}, config = env, headers) =>
    api(cookie, path, {action: "weekly394", ...body}, "POST", config, headers);
  const role = name => ({...env, DISCORD_BOT_TOKEN: "synthetic-schedule370-" + name});
  const departed = {...env, DISCORD_BOT_TOKEN: "synthetic-announcement-test"};
  const membership = async mode => (await fetch("https://discord.com/__fixture/raid-announcement375", {
    headers: {Authorization: "Bot " + departed.DISCORD_BOT_TOKEN, "fixture-mode": mode}
  })).json();
  const read = async (cookie, config) => {
    const result = await poll(cookie, undefined, config);
    if (result.status !== 200) throw Error("Weekly poll read " + result.status + " " + result.data?.error);
    return result.data;
  };
  const copy = async (id, build = communityPackedExportPlan) => {
    const plan = build(env, id, ["raid_teams"]);
    const {records} = plan.shape(await db.batch(plan.statements)).raid_teams;
    return records.find(record => record.entry === "weeklyAvailability")?.value;
  };
  const guids = (await db.prepare("SELECT guid FROM characters WHERE discord_id=? AND status='member'").bind(r.id).all()).results;
  const status = value => db.batch(guids.map(row => db.prepare("UPDATE characters SET status=? WHERE guid=?").bind(value, row.guid)));
  const ban = value => db.prepare("UPDATE members SET banned=? WHERE discord_id=?").bind(value, r.id).run();
  const all = "1".repeat(168), none = "0".repeat(168);
  const noOthers = data => data.organizer === false && !Object.hasOwn(data, "responses");
  const vote = {mode: "save", zone: "Asia/Kathmandu", sizes: [10, 20, 40], hours: all};
  const sizesMatch = row => row?.sizes?.slice().sort((a,b) => a - b).join() === "10,20,40";
  const answers = async () => (await read(officerCookie)).responses;
  const keys = "raid-tools343:weekly394:*", synthetic = "800000000000394[0-9][0-9][0-9]";
  const clearLargeFixture = () => db.batch([
    db.prepare("DELETE FROM site_settings WHERE key GLOB ? AND updated_by GLOB ?").bind(keys, synthetic),
    db.prepare("DELETE FROM site_users WHERE discord_id GLOB ?").bind(synthetic)
  ]);
  try {
    const first = await read(regularCookie);
    const save = {...vote, viewer: first.viewer, revision: first.revision};
    check("weekly poll starts private and empty, with no anonymous access",
      first.mine === null && first.revision === 0 && noOthers(first) && typeof first.viewer === "string" &&
      first.zones.includes("UTC") && Intl.supportedValuesOf("timeZone").every(zone => first.zones.includes(zone)) &&
      [401, 403].includes((await poll("")).status) && (await answers()).length === 0);
    check("weekly poll rejects a switched account, a foreign origin and an obsolete page",
      (await poll(officerCookie, save)).status === 403 &&
      (await poll(regularCookie, save, env, {Origin: "https://other.invalid"})).status === 403 &&
      (await poll(regularCookie, save, env, {"X-Olympus": "1"})).status === 409);
    for (const [label, bad] of [
      ["unknown zone", {zone: "Invalid/Zone"}], ["numeric offset", {zone: "+05:30"}],
      ["short week", {hours: all.slice(1)}], ["long week", {hours: all + "0"}], ["non-binary hours", {hours: "X" + all.slice(1)}],
      ["missing sizes", {sizes: []}], ["unsupported size", {sizes: [25]}], ["text size", {sizes: ["10"]}],
      ["duplicate sizes", {sizes: [40, 40]}], ["negative revision", {revision: -1}],
      ["forged history", {history: [10]}], ["foreign account", {account: o.id}]
    ]) {
      const response = await poll(regularCookie, {...save, ...bad});
      check("weekly poll rejects " + label, response.status === 400, response.status);
    }
    check("invalid votes never create an availability record", (await read(regularCookie)).revision === 0);

    // Only the synthetic Discord fixture receives the Forever member read.
    // The same signed-in site account can vote without an active character.
    await membership("departed");
    await status("left");
    const basic = await read(regularCookie, departed);
    const submitted = await poll(regularCookie, {...save, viewer: basic.viewer}, departed);
    check("a site member without Forever or a current character can vote without opening the private planner",
      noOthers(basic) && submitted.status === 200 && noOthers(submitted.data) &&
      (await api(regularCookie, path + "?view=templates", null, "GET", departed)).status === 403,
      submitted.status);
    const mine = await read(regularCookie, departed);
    check("weekly vote round-trips all three sizes, the local zone, all 168 hours and a fresh revision",
      mine.account === r.id && mine.mine?.zone === vote.zone && sizesMatch(mine.mine) && mine.mine.hours === all &&
      mine.mine.updated > 0 && Number.isSafeInteger(mine.revision) && mine.revision > 0 && mine.revision === submitted.data.revision);
    check("site administrators without current Forever access lose the named results", noOthers(await read(officerCookie, departed)));
    const lead = await read(regularCookie, role("lead"));
    check("a Forever-only raid lead receives names without attendance permissions",
      lead.organizer && lead.responses.length === 1 && lead.responses[0].history.length === 0);
    await status("member");
    check("a confirmed character without Forever still has only the personal poll view",
      noOthers(await read(regularCookie, departed)) &&
      (await api(regularCookie, path + "?view=templates", null, "GET", departed)).data.error === "raid_access_unavailable");
    await membership("ok");
    const rows = await answers();
    check("the verified organizer receives one named response without a participant account or private revision",
      rows.length === 1 && !!rows[0].name && rows[0].zone === vote.zone && rows[0].hours === all && sizesMatch(rows[0]) &&
      !JSON.stringify(rows).includes(r.id) && !Object.hasOwn(rows[0], "revision") && Array.isArray(rows[0].history));
    for (const grant of ["officer", "lead"]) {
      const result = await read(regularCookie, role(grant));
      check("current Forever " + grant + " can see named weekly responses", result.organizer && result.responses.length === 1);
    }
    check("ordinary users lose the named view as soon as their grant lapses", noOthers(await read(regularCookie)));
    const listed = await read(regularCookie, {...env, COMMUNITY_ORGANIZERS:r.id});
    await membership("departed");
    check("a confirmed listed organizer can review member answers with current Forever access",
      listed.organizer && listed.responses.length===1 && noOthers(await read(regularCookie,{...departed,COMMUNITY_ORGANIZERS:r.id})));
    await membership("ok");
    await checkWeeklyHistory394({env, check, api, officerCookie, regularCookie, o, r});

    const packed = await copy(r.id), scoped = await copy(r.id, communityScopedExportPlan);
    check("both privacy copies include only the subject's weekly settings with a one-year expiry",
      packed?.hours === all && packed.zone === vote.zone && sizesMatch(packed) &&
      packed.expiresAt - packed.updated === 365 * 86400 && JSON.stringify(packed) === JSON.stringify(scoped) &&
      Object.keys(packed).sort().join() === "expiresAt,hours,sizes,updated,zone" && !await copy(o.id));
    await ban(1);
    check("a ban blocks reading and changing the vote and removes it from named results",
      (await poll(regularCookie)).status === 403 &&
      (await poll(regularCookie, {...save, revision: mine.revision})).status === 403 && (await answers()).length === 0);
    await ban(0);
    const changed = {...save, revision: mine.revision, sizes: [20], zone: "UTC", hours: none};
    const stale = await poll(regularCookie, save);
    const race = await Promise.all([poll(regularCookie, changed), poll(regularCookie, changed)]);
    const edited = await read(regularCookie);
    check("competing weekly edits keep one answer, including an explicit zero-hour week",
      stale.status === 409 && race.map(res => res.status).sort().join() === "200,409" &&
      edited.revision !== mine.revision && edited.mine?.hours === none && edited.mine.zone === "UTC" &&
      edited.mine.sizes.join() === "20" && (await answers()).length === 1);
    const withdraw = revision => poll(regularCookie, {mode: "withdraw", viewer: first.viewer, revision});
    check("a stale withdrawal leaves the newer vote intact",
      (await withdraw(mine.revision)).status === 409 && (await read(regularCookie)).revision === edited.revision);
    const withdrawn = await withdraw(edited.revision);
    const after = await read(regularCookie);
    check("withdrawal removes the answer and its exports without allowing an old draft to revive it",
      withdrawn.status === 200 && after.mine === null && after.revision === withdrawn.data.revision &&
      after.revision > 0 && after.revision !== edited.revision && !await copy(r.id) &&
      (await poll(regularCookie, save)).status === 409 && (await answers()).length === 0);
    const restored = await poll(regularCookie, {...save, revision: after.revision});
    check("the respondent can submit a fresh vote after withdrawal", restored.status === 200 && !!await copy(r.id));

    // Add 999 independent site accounts and erase just one so the calendar
    // fixture's unrelated templates and preferences stay intact.
    const erase = "800000000000394001";
    await db.batch([
      db.prepare(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<999)
        INSERT INTO site_users(discord_id,username,first_login,last_login)
        SELECT '800000000000394'||printf('%03d',i),'Fixture'||i,1,1 FROM n`),
      db.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
        SELECT 'raid-tools343:weekly394:'||u.account_incarnation||':-',s.value,u.discord_id,s.updated_at
        FROM site_users u JOIN site_settings s ON s.updated_by=?1 AND s.key GLOB ?2 WHERE u.discord_id GLOB ?3`).bind(r.id, keys, synthetic)
    ]);
    const thousand = await answers();
    check("a single organizer read returns all 1,000 weekly answers without truncation or duplication",
      (await copy(erase))?.hours === all && thousand.length === 1000 && new Set(thousand.map(row => row.name)).size === 1000 &&
      thousand.every(row => row.hours === all && sizesMatch(row)));
    await clearSettingsAttribution348(env, erase).run();
    check("erasure removes just the selected account from copies and named results",
      !await copy(erase) && !await copy(erase, communityScopedExportPlan) && (await copy(r.id))?.hours === all &&
      (await answers()).length === 999);
    await clearLargeFixture();
    await db.prepare("UPDATE site_settings SET value=json_set(value,'$.retain',unixepoch()) WHERE key GLOB ? AND updated_by=?")
      .bind(keys, r.id).run();
    check("expired weekly availability disappears before scheduled cleanup",
      !await copy(r.id) && (await read(regularCookie)).mine === null && (await answers()).length === 0);
  } finally {
    await membership("ok");
    await status("member");
    await ban(0);
    await clearLargeFixture();
    await db.prepare("DELETE FROM site_settings WHERE key GLOB ? AND updated_by=?").bind(keys, r.id).run();
  }
}
