// One invitation asks for availability. Only the invitee can submit an RSVP,
// and the existing seat offer remains a separate organizer decision.
const roles = { tank:"Tank", healer:"Healer", melee:"Melee", ranged:"Ranged" };
const delivery = { sent:"Mention sent", held:"Discord delivery unconfirmed", private:"Website only" };
const text = v => typeof v === "string" && v.trim().length > 0;
const future = (iso, now) => text(iso) && Date.parse(iso) > now * 1000;
const idFrom = value => value.trim().match(/^<@!?([1-9]\d{16,19})>$/)?.[1] || value.trim();

export function mountRaidInvites395(host, content, { h, api, live, account, event, picker, eventHref, nowSec, format, server, uncertain }) {
  const status = h("p", { role:"status", class:"inv395-status" });
  const body = h("div", { class:"inv395-body" });
  const button = (label, fn, small = false) => h("button", {
    type:"button", class:small ? "btn small" : "btn", text:label,
    onclick:e => { if (live() && e.currentTarget.isConnected && !e.currentTarget.disabled) fn(); },
  });
  const rolePicker = (label, value, prompt) => h("select", { "aria-label":label },
    h("option", { value:"", text:prompt }), Object.entries(roles).map(([key,name]) =>
      h("option", { value:key, text:name, selected:value === key })));
  const when = iso => h("div", { class:"inv395-when" },
    h("time", { datetime:iso, text:format(iso) }), h("span", { class:"muted", text:server(iso) }));
  content.replaceChildren(status, body);
  const request = (op, fields = {}) => api("POST", "/api/community/raid-planning",
    { action:"invite395", op, ...fields }, {live});
  const valid = result => result?.ok === true && result.account === account;
  const reason = (error, fallback) => ["invite_changed","invite_leader","reload"].includes(error?.data?.error) &&
    text(error.data.message) ? error.data.message : fallback;
  const refresh = () => button("Check current invitations", () => load(), true);
  function hold(message) {
    host.hidden = false;
    status.textContent = message;
    body.replaceChildren(refresh());
  }
  async function load(receipt = "") {
    if (!live()) return;
    body.replaceChildren();
    status.textContent = receipt || "Checking invitations…";
    try {
      const result = await request(event ? "list" : "inbox", event ? {event:event.id} : {});
      if (!live()) return;
      if (!valid(result) || !text(result.viewer)) throw Error();
      status.textContent = receipt;
      if (event) manager(result);
      else inbox(result);
    } catch (error) {
      if (!live()) return;
      if (!event && error?.status === 403) { host.hidden = true; return; }
      hold([receipt, reason(error, error?.status === 403 ? "You can’t manage invitations for this raid." :
        "Raid invitations are unavailable. Check again in a moment.")].filter(Boolean).join(" "));
    }
  }

  function inbox({ viewer, invitations }) {
    if (!Array.isArray(invitations)) throw Error();
    const now = nowSec();
    const rows = invitations.filter(inv => future(inv.startsAt, now) && future(inv.expiresAt, now));
    if (!rows.length) { host.hidden = true; return; }
    const cards = rows.map(inv => {
      const { id, title, key, startsAt, expiresAt, durationMin, suggestedRole } = inv;
      if (!/^[\w-]{22}$/.test(id) || !text(key) || !text(title) || !Number.isSafeInteger(durationMin) ||
        (suggestedRole !== "" && !Object.hasOwn(roles, suggestedRole))) throw Error();
      const role = rolePicker("Your role for " + title, suggestedRole, "Choose your role");
      const note = h("p", { class:"inv395-status", role:"status" });
      const controls = h("div", { class:"btn-row" }, role, button("Confirm participation", () => reply(role.value)),
        button("Decline", () => reply("absent"), true));
      const card = h("article", { class:"card" },
        h("h3", null, h("a", {href:eventHref(id), text:title})), when(startsAt),
        h("p", { text:durationMin + " minutes · Reply by " + format(expiresAt) }),
        suggestedRole ? h("p", {text:(inv.group ? "Proposed group " + inv.group + " · " : "Suggested role · ") + roles[suggestedRole] + ". Pick the role you can play."}) : null,
        controls, note);
      async function reply(choice) {
        if (!choice) { note.textContent = "Choose your role first."; role.focus(); return; }
        controls.remove();
        if (!future(expiresAt, nowSec()) || !future(startsAt, nowSec())) {
          note.textContent = "This invitation has closed. Open the raid to check your current answer.";
          return;
        }
        note.textContent = "Saving your answer…";
        try {
          const result = await request("reply", { viewer, event:id, key, choice });
          if (!live() || !card.isConnected) return;
          if (!valid(result) || result.choice !== choice) throw Error();
          note.textContent = choice === "absent" ? "Invitation declined." :
            "Signed up as " + roles[choice] + ". The raid leader will offer seats separately.";
        } catch (error) {
          if (!live() || !card.isConnected) return;
          if (error?.status === 403) return hold("Your access changed. Check the current invitations.");
          note.textContent = "We couldn’t confirm your reply. Open the raid to check your answer before trying again.";
        }
      }
      return card;
    });
    body.replaceChildren(h("div", {class:"card-head"}, h("img", {src:"/static/wow/pos-raid_leader.png",width:36,height:36,alt:""}),
      h("h2", {text:"Your raid invitations"})),
      h("p", {text:"A raid leader invited you. Confirm to sign up or decline to answer No. A signup doesn’t reserve a seat."}),
      h("p", {class:"muted small", text:"Guild members see your answer. Your Discord name and role appear on raid cards by default. To hide your name, open the raid and answer there."}),
      ...cards);
    host.hidden = false;
  }

  function manager({ viewer, revision, pending, canInvite, selfTestOnly, canSelfTest }) {
    if (!Array.isArray(pending) || typeof canInvite !== "boolean" || !Number.isSafeInteger(revision)) throw Error();
    if (revision !== event.revision) return hold("This raid changed. Reload the page to review the new schedule before inviting anyone.");
    const pendingList = h("div", {class:"inv395-list"},
      h("div", {class:"btn-row"}, h("strong", {text:"Awaiting a reply · " + pending.length}), refresh()),
      pending.length ? h("ul", null, pending.map(p => {
        if (!text(p.name) || !Object.hasOwn(delivery, p.delivery)) throw Error();
        return h("li", null, h("span", {text:p.name + (p.team ? " · Group " + p.team + " · " + roles[p.role] + " proposed" : "")}), h("span", {class:"muted", text:delivery[p.delivery]}));
      })) : null);
    if (selfTestOnly && canSelfTest !== true) {
      body.replaceChildren(h("p", {text:"Only the server owner can test invitations. Create an empty, one-off TEST ONLY raid with the #raid-leads staff preview. Each test raid allows one invitation."}), pendingList);
      return;
    }
    if (!canInvite) {
      body.replaceChildren(h("p", {text:"Invitations are closed for this raid."}), pendingList);
      return;
    }
    const test = canSelfTest === true;
    const recipient = test ? h("select", {"aria-label":"Test delivery"},
      h("option", {value:"silent", text:"Website only"}),
      h("option", {value:"mention", text:"Website + one Discord mention"})) :
      h("input", {type:"text", autocomplete:"off", maxlength:24, placeholder:"Discord ID or <@mention>"});
    const quiet = h("input", { type:"checkbox" });
    const picked = h("span", {class:"muted small", role:"status"});
    const role = rolePicker("Suggested role", "", "Let them choose");
    const search = test ? null : picker({ allowTyped:false, placeholder:"Search Discord by name…", label:"Find a Discord member",
      isCurrent:() => live() && search.isConnected && !editor.hidden,
      onPick:person => {
        recipient.value = person.key;
        picked.textContent = "Selected · " + person.label;
      } });
    recipient.addEventListener("input", () => { picked.textContent = ""; });
    search?.addEventListener("input", () => { recipient.value = ""; picked.textContent = ""; });
    const editor = h("div", {class:"inv395-body"},
      h("p", {text:test ? "Server owner self-test · Only you can receive this invitation. Choose how to test delivery." :
        "Invite one verified player in Olympus Forever. They answer for themselves. You assign seats separately."}),
      h("div", {class:"inv395-fields"},
        test ? h("label", null, "Test delivery", recipient) : [
          h("div", null, h("span", {text:"Find a Discord member"}), search),
          h("label", null, "Or paste their ID or mention", recipient)],
        h("label", null, "Suggested role", role)),
      test ? null : h("label", null, quiet, " Website only · Skip the Discord mention"),
      picked, h("div", {class:"btn-row"}, button("Preview invitation", preview)));
    body.replaceChildren(editor, pendingList);
    async function preview() {
      const user = test ? account : idFrom(recipient.value);
      if (!/^[1-9]\d{16,19}$/.test(user) || (!test && user === account)) {
        status.textContent = "Select another player or paste their numeric Discord ID or mention.";
        recipient.focus();
        return;
      }
      const fields = {viewer, event:event.id, revision, user, role:role.value};
      if (test) fields.selfTest = recipient.value;
      else if (quiet.checked) fields.privateOnly = true;
      const silent = fields.selfTest === "silent" || fields.privateOnly === true;
      body.replaceChildren();
      status.textContent = "Checking the player and raid…";
      try {
        const answer = await request("preview", fields);
        if (!live()) return;
        if (!valid(answer) || answer.viewer !== viewer || !text(answer.name) || !text(answer.title) ||
          answer.selfTest !== fields.selfTest || answer.channel !== (silent ? null : "#raid-announcements") ||
          !text(answer.token) || !future(answer.startsAt, nowSec()) ||
          Date.parse(answer.startsAt) !== Date.parse(event.startsAt) || answer.title !== event.title)
          return hold("We couldn’t verify the raid, recipient and account together. Check your invitations before continuing.");
        const cancel = button("Cancel", () => {
          body.replaceChildren(editor, pendingList);
          recipient.focus();
        }, true);
        status.textContent = "";
        body.replaceChildren(h("div", {class:"card gold inv395-review"},
          h("h3", {text:answer.title}), when(answer.startsAt),
          h("strong", {text:answer.name + " · " + user}),
          h("p", {text:fields.role ? "Suggested role · " + roles[fields.role] : test ? "Choose your role when you reply." : "They choose their role."}),
          h("p", {text:fields.privateOnly ? "Website only. The player will see the invitation on their Olympus home page. No Discord message will be sent." :
            silent ? "Website only. Your invitation will appear on your Olympus home page. No Discord message will be sent." :
            test ? "This posts one public TEST ONLY message in #raid-announcements, mentions only you and adds an invitation to your Olympus home page." :
            "This mentions only this player in " + answer.channel + " and adds a request on their Olympus home page. Others in the channel can see the invitation."}),
          h("div", {class:"btn-row"}, button("Send invitation", () => send(fields, answer.token)), cancel)));
        cancel.focus();
      } catch (error) {
        if (!live()) return;
        if (error?.status === 403) return hold(reason(error,"Your access changed or this player isn’t eligible. Check current invitations."));
        status.textContent = reason(error,"Preview unavailable. Check the player’s membership and existing replies. No invitation was sent.");
        body.replaceChildren(editor, pendingList);
      }
    }
    async function send(fields, token) {
      body.replaceChildren();
      status.textContent = "Sending one invitation…";
      try {
        const result = await request("send", {...fields, token});
        if (!live()) return;
        const silent = fields.selfTest === "silent" || fields.privateOnly === true;
        if (!valid(result) || !(silent ? result.delivery === "private" : ["sent","held"].includes(result.delivery))) throw Error();
        await load(fields.privateOnly ? "Invitation saved on the player’s Olympus home page. No Discord message sent." :
          silent ? "Test invitation saved on your Olympus home page. No Discord message sent." :
          result.delivery === "sent" ? "Invitation saved. Discord mention sent." :
          "The website invitation is active. Discord delivery is unconfirmed. Don’t send it again.");
      } catch (error) {
        if (live()) hold(!error?.status || uncertain(error) ?
          "Delivery is uncertain. Don’t resend. Check the invitations and Discord first." :
          reason(error,"The invitation was refused. Check current access, raid details and pending invitations."));
      }
    }
  }
  void load();
}
