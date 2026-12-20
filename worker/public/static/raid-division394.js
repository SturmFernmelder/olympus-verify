// A claim authorizes a bounded sequence of setup steps for this one division.
// Never follow a lost or unrecognized answer with another Discord operation.
const groups = ["A1","A2","B1","B2"];
const assistants = ["B","A2","B1","B2"];
const roomURL = /^https:\/\/discord\.com\/channels\/1578862258392408185\/[1-9]\d{16,19}$/;
const nameOK = value => /^[\p{L}\p{N}][\p{L}\p{N} ’'-]{2,31}$/u.test(value) && !/[0-9]{16}/.test(value);
const refOK = value => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
const userID = value => /^(?:([1-9]\d{16,19})|<@!?([1-9]\d{16,19})>)$/.exec(value.trim())?.slice(1).find(Boolean);

function checked(info, account, prior, op, fields) {
  if (info?.ok !== true || info.account !== account || typeof info.viewer !== "string" || !info.viewer ||
      typeof info.revision !== "string" || !info.revision || !["new","building","held","ready"].includes(info.phase) ||
      !Number.isInteger(info.steps) || info.total !== 15 || info.steps < 0 || info.steps > info.total ||
      typeof info.name !== "string" || (info.phase !== "new" && !nameOK(info.name)) ||
      !Array.isArray(info.rooms) || info.rooms.length !== Math.max(0, info.steps - 8) ||
      new Set(info.rooms.map(r => r?.link)).size !== info.rooms.length ||
      !info.rooms.every(r => typeof r?.label === "string" && typeof r.link === "string" && roomURL.test(r.link))) return false;
  if ((info.phase === "ready" && info.steps !== 15) || (info.phase === "new" && info.steps !== 0) ||
      (info.phase === "building" && info.steps >= 15)) return false;
  if (info.choices !== undefined && (!Array.isArray(info.choices) ||
      !info.choices.every(c => typeof c?.name === "string" && nameOK(c.name) && refOK(c.revision)) ||
      new Set(info.choices.map(c => c.revision)).size !== info.choices.length)) return false;
  const delegated = op === "read" ? !!fields.division : prior.delegated === true;
  if ((info.delegated === true) !== delegated || (delegated && (!info.choices?.some(c =>
      c.revision === info.revision && c.name === info.name) || info.phase === "new"))) return false;
  if (op === "read") return !delegated || info.revision === fields.division;
  if (op === "pilot") return info.pilot===true && !delegated && info.viewer===prior.viewer &&
    info.phase==="building" && info.steps===0 && refOK(info.revision) && /^Owner Test [a-f0-9]{8}$/.test(info.name);
  if (op === "retirePilot") return prior.pilot===true && !delegated && info.viewer===prior.viewer &&
    (prior.steps<=1 ? info.phase==="new" && !info.pilot && !info.name :
      info.name===prior.name && info.pilot===true && info.retiring===true && info.phase==="building" &&
      refOK(info.revision) && info.revision!==prior.revision && info.steps===prior.steps-1);
  if (info.viewer !== prior.viewer || info.revision === prior.revision ||
      info.name !== (op === "claim" ? fields.name : prior.name)) return false;
  if (info.phase === "held") return true;
  if (op === "claim") return info.phase === "building" && info.steps === 0;
  if (op === "advance") return info.steps === prior.steps + 1 &&
    (info.phase === "building" || info.phase === "ready");
  return info.phase === "ready";
}

export async function mountDivision394(body, { h, api, live, account }) {
  const status = h("p", { role:"status", tabindex:"-1", class:"dv-status" });
  const content = h("div", { class:"dv-body" });
  const progress = h("progress", { max:"15", value:"0", "aria-label":"Discord setup", hidden:true });
  const panel = h("section", { class:"division394 frame" },
    h("div", { class:"dv-banner" }, h("img", { src:"/static/wow/pos-raid_leader.png", alt:"", width:40, height:40 }),
      h("div", null, h("h2", { text:"Discord divisions" }), "Olympus Forever · 40-player Raid Leaders and server owner"),
      h("a", { href:"#/community/raid-planner", text:"Back to raid planner" })),
    h("p", { text:"A division gives your team private voice rooms and access roles. For a quick group, use Hub – Join to create in Discord." }),
    h("div", { class:"dv-layout" }, [["40 players","Full raid","43"],["20 players","A · B","23"],["10 players","A1 · A2 · B1 · B2","13"]].map(([size,label,cap]) =>
      h("div", null, h("strong", { text:size }), h("span", { text:label }), h("small", { text:cap + " spaces per room" })))),
    progress, status, content);
  body.append(panel);
  let current = null, busy = false;
  const button = (text, onclick) => h("button", { type:"button", class:"btn small", text, onclick });
  const read = () => request("read", null, current?.delegated ? { division:current.revision } : {});
  const refresh = () => button("Check current division", read);

  function render(info) {
    content.replaceChildren();
    if (info.choices) {
      const picker = h("select", { "aria-label":"Manage division" },
        h("option", { value:"", text:"My division" }),
        info.choices.map(c => h("option", { text:c.name, value:c.revision })));
      picker.value = info.delegated ? info.revision : "";
      picker.addEventListener("change", () => {
        if (current === info) request("read", null, picker.value ? { division:picker.value } : {});
      });
      content.append(h("label", null, "Manage division", picker),
        h("p", { text:info.delegated ? "Managing " + info.name + " as server owner. Its original Raid Leader keeps control." :
          "As server owner you can claim your own division or select another leader’s division here." }));
    }
    if (info.phase === "held") {
      content.append(h("p", { text:"Setup or access needs an officer’s review. Check the existing Discord rooms before continuing." }), refresh());
      return;
    }
    if (info.phase === "building" && !info.pilot) {
      content.append(h("p", { text:"Resume to finish the remaining setup steps for " + info.name + "." }),
        h("div", { class:"btn-row" }, button("Resume setup", () => request("advance", info)), refresh()));
      return;
    }
    const review = h("div", { class:"dv-confirm", hidden:true });
    const editor = h("div", { class:"dv-body" });
    function confirm(op, fields, question, action) {
      if (busy || !live() || current !== info) return;
      const cancel = button("Cancel", () => {
        review.hidden = true;
        editor.hidden = false;
        editor.querySelector("input")?.focus();
      });
      const approve = button(action, () => {
        if (!review.hidden && review.contains(approve)) request(op, info, fields);
      });
      review.replaceChildren(h("p", { text:question }), h("div", { class:"btn-row" }, approve, cancel));
      editor.hidden = true;
      review.hidden = false;
      cancel.focus();
    }
    if (info.pilot) {
      const cleanup = button("Review test cleanup", () => confirm("retirePilot", {},
        "Check in Discord that nobody is in any voice room under “" + info.name + "”. If every room is empty, remove this test’s rooms, category and unassigned roles? This cannot be undone.",
        "Remove test division"));
      editor.append(h("h3", {text:info.name}), h("p", {text:info.retiring ?
        "Test cleanup is in progress. Review the remaining resources to resume." :
        "Owner-only test. Player assignments are disabled. Remove this test after checking each room."}),
        h("div", {class:"dv-rooms"},info.rooms.map(r => h("a", {href:r.link,target:"_blank",rel:"noopener noreferrer",text:r.label}))),
        h("div",{class:"btn-row"},info.phase==="building"&&!info.retiring ? button("Resume setup",()=>request("advance",info)) : null,
          cleanup,refresh()));
    } else if (info.phase === "new") {
      const field = h("input", { type:"text", minlength:"3", maxlength:"32", autocomplete:"off", placeholder:"Team name" });
      editor.append(h("label", null, "Division name", field), h("p", { text:"Use 3–32 letters, digits, spaces, hyphens or apostrophes. Start with a letter or digit and leave out Discord IDs." }),
        h("div", { class:"btn-row" }, button("Review claim", () => {
          const name = field.value.trim().normalize("NFC");
          if (!nameOK(name)) {
            status.textContent = "Enter a valid division name, including a letter or digit.";
            field.focus();
            return;
          }
          confirm("claim", { name }, "Claim “" + name + "” in Olympus Forever? This creates seven roles, one category and seven private voice rooms in Discord.", "Claim division");
        }), refresh()));
      if (info.choices && !info.delegated) editor.append(h("details", null,
        h("summary",{text:"Server owner · Test division setup"}),
        h("p",{text:"Check the room hierarchy and role permissions without assigning any players. Remove the empty test afterward."}),
        button("Review owner test", () => confirm("pilot", {},
          "Create seven temporary roles and a private category with seven test voice rooms in Olympus Forever? Only your account can run this check. No member will be assigned or notified.",
          "Create test division"))));
    } else {
      const id = h("input", { type:"text", autocomplete:"off", maxlength:"24", placeholder:"Discord ID or <@mention>" });
      const select = (items, title) => h("select", { "aria-label":title }, items.map(k => h("option", { text:k, value:k })));
      const group = select(groups,"Raider group");
      const room = select([],"Assistant room");
      const assistant = h("input", { type:"checkbox", autocomplete:"off", onchange:() => { room.disabled = !assistant.checked; } });
      function syncRooms() {
        const allowed = assistants.filter(k => group.value.startsWith(k));
        room.replaceChildren(...allowed.map(k => h("option", { value:k, text:(k === "B" ? "20 " : "10 ") + k })));
        if (!allowed.length) room.append(h("option", { text:"Leader only", value:"" }));
        assistant.disabled = !allowed.length;
        assistant.checked = false;
        room.disabled = true;
      }
      group.addEventListener("change",syncRooms);
      syncRooms();
      function reviewChange(op) {
        const user = userID(id.value);
        if (!user || user === account) {
          status.textContent = "Paste the Discord user ID or mention of another player in Olympus Forever.";
          id.focus();
          return;
        }
        const fields = { user, group:group.value };
        if (op === "assign" && assistant.checked) fields.assistant = room.value;
        const path = "40-player raid, 20-player " + fields.group[0] + " and 10-player " + fields.group;
        const question = op === "remove" ?
          "Remove " + user + " from " + info.name + "? This removes all three roles for the " + path + " and delegated assistant access." :
          "Assign " + user + " to " + info.name + " for the " + path + "?" +
            (fields.assistant ? " They can also mute members in room " + fields.assistant + "." : "");
        confirm(op, fields, question, op === "remove" ? "Confirm removal" : "Confirm assignment");
      }
      content.append(h("h3", { text:info.name }), h("div", { class:"dv-rooms" }, info.rooms.map(r =>
        h("a", { href:r.link, target:"_blank", rel:"noopener noreferrer", text:r.label }))));
      editor.append(h("p", { text:"Assign one existing Olympus Forever player. Their group grants roles for all three raid sizes. Each eligible room allows one assistant to mute members. To switch groups, remove the old assignment first." }),
        h("div", { class:"dv-fields" }, h("label", null, "Discord player", id), h("label", null, "Raider group", group),
          h("div", null, h("label", null, assistant, " Assistant room"), room)),
        h("div", { class:"btn-row" }, button("Review assignment", () => reviewChange("assign")),
          button("Review removal", () => reviewChange("remove")), refresh()));
    }
    content.append(editor, review);
  }

  async function request(op, prior = null, fields = {}) {
    if (busy || !live() || (op !== "read" && prior !== current)) return;
    busy = true;
    content.replaceChildren();
    panel.setAttribute("aria-busy", "true");
    status.textContent = op === "read" ? "Checking division access…" : "Waiting for Discord…";
    try {
      while (live()) {
        const payload = op === "read" ? fields : { viewer:prior.viewer, revision:prior.revision, ...fields };
        if (op !== "read" && prior.delegated) payload.division = prior.revision;
        const info = await api("POST", "/api/community/raid-planning", { action:"division394", op, ...payload }, { live });
        if (!live()) return;
        if (!checked(info, account, prior, op, fields)) throw Error("Unexpected division result");
        current = info;
        progress.value = info.steps;
        progress.hidden = info.phase !== "building";
        if (op==="retirePilot" && info.phase==="building") {
          status.textContent = info.name + " · " + info.steps + " test resources left to remove.";
          prior=info;
          await new Promise(resolve=>setTimeout(resolve,1800));
          continue;
        } else if (info.phase === "building") {
          status.textContent = info.name + " · " + info.steps + " / 15 setup steps complete.";
          if (op === "claim" || op === "pilot" || op === "advance") {
            if (op === "advance") await new Promise(resolve => setTimeout(resolve,900));
            prior = info;
            op = "advance";
            fields = {};
            continue;
          }
        } else {
          status.textContent = info.phase === "new" ? (op==="retirePilot" ? "Test division removed." : "No division claimed.") : info.phase === "held" ? "Changes paused." :
            op === "assign" ? "Assignment confirmed." : op === "remove" ? "Removal confirmed." : "Division ready.";
        }
        render(info);
        return;
      }
    } catch (error) {
      if (!live()) return;
      current = null;
      progress.hidden = true;
      status.textContent = error.status === 403 ? "Access requires confirmed guild membership and either the 40-player Raid Leader role or ownership of the Olympus Forever Discord server." :
        error.status === 409 && error.data?.error === "division_held" && error.data.message?.includes("rate limit") ?
          "Discord is limiting requests. Wait a minute, then check the current division to resume." :
        error.status === 409 ? "Could not confirm the change. Check your division and ask an officer to review any unfinished Discord changes." :
        op === "read" ? "Could not read your division. Check your connection or current access." :
        "The change could not be confirmed. Check Discord and the current division before continuing. No request was repeated.";
      content.replaceChildren(refresh());
    } finally {
      busy = false;
      panel.removeAttribute("aria-busy");
      if (live() && op !== "read") status.focus();
    }
  }
  await read();
}
