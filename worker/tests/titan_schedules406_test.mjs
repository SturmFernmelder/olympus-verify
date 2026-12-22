// node --test tests/titan_schedules406_test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {applicantSchedules406, usualMonday406} from "../public/static/titan-schedules406.js";

const h = (tag, props, ...children) => ({tag, text:props?.text, children:children.flat()});
const text = node => typeof node === "string" ? node : node.text ?? node.children.map(text).join(" ");
const mask = (...bits) => Array.from({length:168}, (_,i) => Number(bits.includes(i))).join("");
const noon = date => Date.parse(date + "T12:00:00Z") / 1000;
const cards = (player, date = "2026-12-21") => applicantSchedules406(h, player, noon(date)).children.map(text);

test("shows three local schedules without applying a holiday answer to the usual week", () => {
  const p = Object.freeze({zone:"America/Chicago", hours:mask(20,21),
    holidays:Object.freeze({"2026-12-21":mask()})});
  assert.equal(usualMonday406(noon("2026-12-17")), "2027-01-04");
  assert.equal(usualMonday406(noon("2026-12-21")), "2027-01-04");
  assert.equal(usualMonday406(noon("2026-12-28")), "2027-01-04");
  const [usual, christmas, newYear] = cards(p);
  assert.match(usual, /Usual week 2 h Preview.*Mon Jan 4 · 8 pm – 10 pm CST/);
  assert.match(christmas, /Christmas week Unavailable/);
  assert.match(newYear, /New Year’s week Unanswered/);
  assert.doesNotMatch(christmas + newYear, /8 pm/);
});

test("converts each local day independently, preserving overnight and quarter-hour boundaries", () => {
  const [usual, christmas, newYear] = cards({zone:"Asia/Kathmandu", hours:mask(11,12,20),
    holidays:{"2026-12-21":mask(22,23,24,25), "2026-12-28":mask(0)}});
  assert.match(usual, /Sun Jan 3 · 11:15 pm – Mon Jan 4 · 1:15 am CST/);
  assert.match(usual, /Mon Jan 4 · 8:15 am – 9:15 am CST/);
  assert.match(christmas, /Mon Local time · 10 pm – midnight GMT\+5:45 Server time · Mon Dec 21 · 10:15 am – 12:15 pm CST/);
  assert.match(christmas, /Tue Local time · 12 am – 2 am GMT\+5:45 Server time · Mon Dec 21 · 12:15 pm – 2:15 pm CST/);
  assert.match(newYear, /Mon Local time · 12 am – 1 am GMT\+5:45 Server time · Sun Dec 27 · 12:15 pm – 1:15 pm CST/);
});

test("keeps Chicago spillovers on both sides of the local week, even across the year boundary", () => {
  const early = cards({zone:"Pacific/Kiritimati",hours:mask(),holidays:{"2026-12-21":mask(0)}});
  assert.match(early[1], /Sun Dec 20 · 4 am – 5 am CST/);
  const late = cards({zone:"Pacific/Honolulu",hours:mask(167),holidays:{"2026-12-28":mask(167)}}, "2027-08-09");
  assert.match(late[0], /Mon Aug 23 · 4 am – 5 am CDT/);
  assert.match(late[2], /Mon Jan 4 · 3 am – 4 am CST/);
});

test("handles a spring gap and both copies of a repeated hour", () => {
  const zone = "America/Chicago";
  assert.match(cards({zone,hours:mask(146)}, "2027-03-02")[0], /2 am – 3 am Clocks skip/);
  assert.match(cards({zone,hours:mask(145)}, "2027-10-31")[0], /Sun Nov 7 · 1 am CDT – 2 am CST/);
});

test("an unsupported time zone preserves local hours and never guesses Chicago time", () => {
  const p = {zone:"Invalid/Zone",hours:mask(0,1,24),holidays:{"2026-12-21":"1"}};
  const [usual, christmas] = cards(p);
  assert.match(usual, /Mon Local time · 12 am – 2 am Chicago conversion unavailable/);
  assert.match(usual, /Tue Local time · 12 am – 1 am Chicago conversion unavailable/);
  assert.doesNotMatch(usual, /CST|CDT/);
  assert.match(christmas, /Could not read this schedule/);
});
