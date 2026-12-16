import { EPHEMERAL, hasAnyRole, json, reply, rest, type Interaction } from "./discord";
import { discordCommandOwner225 } from "./discord-command-owner225";
import type { Env } from "./env";
import { errorRef } from "./log";
import { PrimeChannelSetupError, primeReviewRoles, readPrimeDiscordChannels, setupPrimeDiscordChannels } from "./prime-discord-channels";
import { handlePrimeDiscordIntake, isPrimeSubmitAction } from "./prime-discord-intake";
import { approvalSteps358, nextStepsButton358 } from "./raid-approval358";
import { decidePrimeReview, listPrimeReviews, readPrimeReview, PrimeReviewError } from "./prime-application-review";

type Button = {type: 2; style: number; label: string; custom_id: string};
const button = (label: string, action: string, style = 2): Button =>
  ({type: 2, style, label, custom_id: "primeapp:" + action});
const row = (...components: Button[]) => ({type: 1, components});

export const isPrimeInteraction = (i: Interaction) =>
  (i.type === 3 || i.type === 5) && i.data?.custom_id?.startsWith("primeapp:") === true;

function label(text: string, max: number): string {
  return Array.from(text.replace(/[\p{Cc}\p{Cf}]/gu, " ").trim()).slice(0, max).join("");
}

function splitAnswers(fields: {label: string; value: string}[]): string[] {
  // Embed descriptions support 4096 UTF-16 units. Reserve space for line breaks
  // and never discard the rest of a longer website answer.
  const pages: string[] = [];
  let page = "";
  for (const field of fields) {
    if (!field.value) continue;
    let section = "**" + label(field.label, 120) + "**\n" + field.value + "\n\n";
    while (section.length > 0) {
      let take = Math.min(3600 - page.length, section.length);
      if (take < section.length && /[\uD800-\uDBFF]/.test(section[take - 1] ?? "")) take--;
      page += section.slice(0, take);
      section = section.slice(take);
      if (section || page.length >= 3600) { pages.push(page); page = ""; }
    }
  }
  if (page || !pages.length) pages.push(page || "No further answers.");
  return pages;
}

async function review(env: Env, actor: string, action: string): Promise<Response> {
  const queue = /^queue(?::(\d{17,20}))?$/.exec(action);
  if (queue) {
    const {items, next} = await listPrimeReviews(env, actor, queue[1]);
    if (!items.length) return reply("There are no open PRIME Member applications on this page.", {components: [row(button("Refresh queue", "queue"))]});
    const options = items.map(item => ({
      label: label(item.character || "Unnamed character", 80),
      description: label([item.level ? "Level " + item.level : "", item.status,
        item.raidLeading ? "Raid leading" : item.raidInterest ? "Raiding" : item.raidInterest === false ? "Membership only" : ""].filter(Boolean).join(" · "), 90),
      value: item.id
    }));
    const controls: unknown[] = [{type: 1, components: [{type: 3, custom_id: "primeapp:select", placeholder: "Choose an application to review", options}]}];
    const navigation = [button("Refresh queue", "queue")];
    if (next) navigation.push(button("Next page", "queue:" + next));
    controls.push(row(...navigation));
    return reply("**Open OLYMPUS PRIME applications**", {components: controls});
  }
  const detail = /^read:(\d{17,20})(?::(\d{1,3}))?$/.exec(action);
  if (detail) {
    const app = await readPrimeReview(env, actor, detail[1]);
    if (!app) return reply("This application is no longer in the PRIME review queue.", {components:[row(button("Open queue", "queue"))]});
    const pages = splitAnswers(app.fields);
    const page = Math.min(Number(detail[2] || 0), pages.length - 1);
    const navigation = [button("Open queue", "queue")];
    if (page > 0) navigation.push(button("Previous answers", "read:" + app.id + ":" + (page - 1)));
    if (page + 1 < pages.length) navigation.push(button("More answers", "read:" + app.id + ":" + (page + 1)));
    const controls = [row(...navigation)];
    if ((app.status === "submitted" || app.status === "reviewing") && app.id !== actor) {
      controls.push(row(button("Accept application", "accepted:" + app.id + ":" + app.revision, 3),
        button("Decline application", "declined:" + app.id + ":" + app.revision, 4)));
    }
    return reply("Applicant <@" + app.id + ">", {embeds: [{title: label(app.character || "PRIME Member application", 150),
      description: pages[page], footer: {text: [app.level ? "Level " + app.level : "", app.status,
        "Page " + (page + 1) + "/" + pages.length].filter(Boolean).join(" · ")}}], components: controls});
  }
  const decision = /^(accepted|declined):(\d{17,20}):([a-f0-9]{32})$/.exec(action);
  if (decision && decision[2] !== actor) {
    const result = await decidePrimeReview(env, actor, decision[2], decision[3], decision[1] as "accepted"|"declined", "discord");
    const notice = result.notice === "posted" ? "Discord posted a private-update prompt." :
      result.notice === "unknown" ? "Discord delivery is uncertain. Check #olympus-notices before following up." :
      "No Discord ping was confirmed. The result is available in My application.";
    return reply("Application " + result.status + ". " + notice,
      {components: [row(button("Open queue", "queue"))]});
  }
  return reply("Open the moderator queue to review a current application.");
}

type Defer = (work: () => Promise<unknown>) => void;
function deferred(env: Env, i: Interaction, defer: Defer, task: () => Promise<Response>): Response {
  defer(async () => {
    let result: Response;
    try { result = await task(); }
    catch (e) {
      if (e instanceof PrimeReviewError) result = reply(e.message);
      else {
        console.error("prime application interaction", errorRef(e));
        result = reply("Discord could not confirm the result. Check the current queue before trying again.");
      }
    }
    const answer = await result.json<{data: Record<string, unknown>}>();
    const {flags: _flags, ...payload} = answer.data;
    await rest(env, "PATCH", `/webhooks/${env.DISCORD_APP_ID}/${i.token}/messages/@original`, payload);
  });
  return json({type: 5, data: {flags: EPHEMERAL}});
}

export async function handlePrimeInteraction(env: Env, i: Interaction, defer?: Defer): Promise<Response> {
  const id = i.member?.user.id;
  if (!id || !/^\d{17,20}$/.test(id) || !i.guild_id || i.guild_id !== env.GUILD_ID || !i.channel_id) {
    return reply("Use the PRIME application buttons in the Asmongold server.");
  }
  const action = i.data!.custom_id!.slice("primeapp:".length);
  if(i.type===3 && i.data?.custom_id===nextStepsButton358)
    return reply((await approvalSteps358(env,i))||"No current next steps are available for this account. Check your application on the Olympus site or ask an officer privately.");
  if(i.type===3 && (action==='setup-raids'||action==='setup-raid-time'||action==='setup-posting'||action.startsWith('bans:'))){
    if(!defer || action.startsWith('setup-')&&!discordCommandOwner225(env,id,i.guild_id))return reply("Only the configured owner can set up raid operations.");
    const guild=i.guild_id;
    return deferred(env,i,defer,async()=>{
      if(action==='setup-posting')return reply(await (await import('./forever-raid-posting')).enableRaidPosting(env,id,guild));
      if(action==='setup-raids')return reply((await (await import('./forever-raid-registration')).registerForeverRaidCommands(env,id,guild)).message);
      if(action==='setup-raid-time')return reply((await (await import('./forever-raid-registration')).updateForeverRaidTimeHints380(env,id,guild)).message);
      return (await import('./federated-bans')).moderationPanel(env,id,action.slice(5),i.data?.values);
    });
  }
  if (i.type === 3 && action === "setup") {
    if (!discordCommandOwner225(env, id, i.guild_id) || !defer) return reply("Only the configured Olympus owner can set up the application channels.");
    return deferred(env, i, defer, async () => {
      try { await setupPrimeDiscordChannels(env, true); }
      catch (err) {
        if (err instanceof PrimeChannelSetupError) return reply(err.message);
        throw err;
      }
      const ready = await readPrimeDiscordChannels(env);
      return reply(ready ? `Applicants can use <#${ready.applicant}>. Moderators can use <#${ready.review}>.`
        : "Channel setup is incomplete. Check the channel settings and run setup again.");
    });
  }
  const channels = await readPrimeDiscordChannels(env);
  if (!channels) return reply("The PRIME application channels are being set up. Please try again shortly.");
  if (action === "apply" || action === "status" || action.startsWith("form:")) {
    if (i.channel_id !== channels.applicant) return reply("Use the buttons in <#" + channels.applicant + ">.");
    // Discord requires a modal to be the initial response. Only defer stages
    // that finish with a private message, including the shared website write.
    const privateResult = i.type === 5 && (isPrimeSubmitAction(action) || /^form:(save-profile|save-builds):/.test(action))
      || i.type === 3 && (action === "status" || action.startsWith("form:confirm-withdraw:"));
    if (privateResult && defer) return deferred(env, i, defer, () => handlePrimeDiscordIntake(env, i));
    return handlePrimeDiscordIntake(env, i);
  }
  if (i.type !== 3 || i.channel_id !== channels.review || !hasAnyRole(i, primeReviewRoles(env))) {
    return reply("Use the moderator queue in the private PRIME application review channel.");
  }
  const choice = i.data?.values;
  const target = action === "select" && choice?.length === 1 ? "read:" + choice[0] : action;
  if (!defer) return review(env, id, target);
  return deferred(env, i, defer, () => review(env, id, target));
}
