// Run with node --test tests/raid_composition394_test.mjs from worker/.
import test from "node:test";
import assert from "node:assert/strict";
import { createDraft394, rateDraft394 } from "../public/static/raid-composition394.js";

const firm = { status:"yes", decision:"accepted" };
test("explicit raid targets and grouped seats precede placeholders, unsaved decisions and earlier replies", () => {
  const roleTargets = { tank:1, healer:1, damage:5 };
  const rows = [
    { ...firm, displayName:"Unassigned", signupClass:"hidden", signupSpec:"frost", ref:"omit" },
    ...Array.from({ length:5 }, (_, i) => ({ ...firm, character:"Mage " + i, groupNumber:1, raidRole:"damage", signupClass:"mage", signupSpec:"frost" })),
    { ...firm, status:"tentative" }, { ...firm, offer:{} }, { ...firm, decision:"bench" }, { ...firm, changedSinceRsvp:true },
    { ...firm, decision:"declined" }, { ...firm, status:"no" }
  ];
  const source = structuredClone(rows);
  const draft = createDraft394({ capacity:10, roleTargets }, rows);
  assert.deepEqual(draft.targets, roleTargets);
  assert.equal(draft.slots[0].name, "Mage 0");
  assert.deepEqual(draft.slots[5], { name:"Unassigned", cls:"", spec:"", role:"", originalGroup:null });
  assert.equal(draft.slots[0].spec, "frost");
  const result = rateDraft394(draft);
  assert.equal(result.total, 6);
  assert.equal(result.rating, 44);
  assert.equal(result.unknown, 1);
  assert.equal(result.undecided, 1);
  assert.deepEqual(result.needs, ["1 tank", "1 healer"]);
  assert.equal(result.utility.find(u => u.title === "Curse removal").matches, 5);
  draft.slots[0].name = "New name";
  draft.targets.damage = 0;
  assert.deepEqual(rows, source);
  assert.equal(roleTargets.damage, 5);
});

test("a full damage lineup cannot earn credit for tanks or healing, and no hidden classes are inferred", () => {
  for (const [size,tank,healer] of [[10,2,2],[20,2,4],[40,4,8]]) {
    const draft = createDraft394({ capacity:size });
    assert.equal(rateDraft394(draft).rating, 0);
    assert.deepEqual(draft.targets, { tank, healer, damage:size - tank - healer });
    draft.slots.fill({ role:"damage", cls:"" });
    assert.equal(rateDraft394(draft).rating, 60);
    draft.slots.fill({ role:"tank", cls:"" }, 0, tank);
    draft.slots.fill({ role:"healer", cls:"" }, tank, tank + healer);
    const rated = rateDraft394(draft);
    assert.equal(rated.rating, 100);
    assert.equal(rated.total, size);
    assert.equal(rated.unknown, size);
    assert.ok(rated.utility.every(u => u.matches === 0));
  }
});

test("unlimited and partial groups, overflow and all-flexible scoring use only the selected seats", () => {
  const seats = Array.from({ length:42 }, () => ({ ...firm, raidRole:"healer" }));
  const draft = createDraft394({ capacity:null }, seats);
  assert.equal(draft.slots.filter(Boolean).length, 42);
  assert.equal(rateDraft394(draft).count.healer, 40);
  const smaller = createDraft394({ capacity:12 }, seats.slice(0,6));
  smaller.targets = { tank:0, healer:0, damage:0 };
  assert.equal(rateDraft394(smaller).rating, 50);
  assert.deepEqual(rateDraft394(smaller).needs, []);
});
