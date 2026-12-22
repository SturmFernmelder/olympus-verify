// Read-only Titan Vanguard planning. Every returned player is an input row.
// No draft store, votes or attendance records are written by the planner.
import { assignment, arrangeParties400 } from "./titan-analysis400.js";
import { holidays404 } from "./titan-week402.js";
import { flexFor402, rolesFor402 } from "./titan-roles402.js";
import { weekMonday, weekShift, weeklyIntervals402, weeklyMap } from "./weekly-time394.js";

const zone = "America/Chicago";
const hour = 3600;
export const goals409 = {
  10: { tank:2, healer:3, melee:2, ranged:3 },
  20: { tank:2, healer:5, melee:6, ranged:7 },
  40: { tank:4, healer:8, melee:14, ranged:14 }
};
const roles = Object.keys(goals409[10]);
const minimumRanged = {10:2,20:5,40:0};
const volunteer = (p, size) => p.lead?.includes(size) ?? false;
const previous = (p, size) => p.history?.includes(size) || p.evidence?.[size] > 0 || p.evidence?.archived?.[size] > 0 ||
  p.attendance?.[size]?.attended > 0;
const count = (a, test) => a.filter(test).length;

// Two sources can describe the same kill. A prior is one person, and the
// larger sample (never their sum) is only a tie-break between returners.
function experience(p, size) {
  const visits = p.evidence?.unique?.[size] ?? Math.max((p.attendance?.[size]?.attended || 0) + (p.evidence?.archived?.[size] || 0), p.evidence?.[size] || 0);
  return previous(p,size) ? 1000 + Math.min(visits,5) * 10 : 0;
}

// Each row gets exactly one seat or a dummy. A single assignment across
// both rosters lets a flex player resolve a chain of missing duties without
// ever counting the same player twice. Tank and healer caps are strict.
// Melee/ranged can trade seats inside the same damage budget.
function match(pool, size, copies) {
  const n = size * copies;
  const seats = roles.flatMap(role => Array(goals409[size][role] * copies).fill(role));
  const preferred = pool.map(p => (p.organizer ? 150000 : 0) + experience(p,size) +
    Number(volunteer(p,size)) * 30 + (p.verified ? 5 : 0));
  const offers = pool.map(p => [p.role,...flexFor402(p.cls,p.role).filter(r => p.flex?.includes(r))]);
  // Seats with the same duty and preference share one cost row. The
  // matching solver treats the matrix as immutable.
  const byDuty = new Map();
  const candidates = seats.map((target,i) => {
    const alternative = target === "melee" ? "ranged" : target === "ranged" ? "melee" : null;
    const coreRanged = i >= n - copies * minimumRanged[size];
    const key = coreRanged ? "coreRanged" : target;
    if (!byDuty.has(key)) byDuty.set(key,pool.map((person,j) => {
      const cost = role => (person.role === role ? 0 : 20000) +
        (role === target ? 0 : coreRanged ? 1000000 : 1500) - preferred[j];
      const role = offers[j].includes(alternative) && (!offers[j].includes(target) || cost(alternative) < cost(target))
        ? alternative : target;
      return offers[j].includes(role) ? { person, role, cost:cost(role) } : null;
    }));
    return byDuty.get(key);
  });
  const choose = leadBonus => {
    const misses = Math.max(0,n - pool.length);
    const memo = new Map();
    const costs = candidates.map((row,i) => {
      if (memo.has(row)) return memo.get(row);
      const miss = seats[i] === "tank" || seats[i] === "healer" ? 1100000000 : 1000000000;
      // An incompatible match is a blank just like a dummy. Only pad
      // enough to give the solver at least as many columns as seats.
      const values = row.map(option => option ? option.cost - (volunteer(option.person,size) ? leadBonus : 0)
        : miss).concat(Array(misses).fill(miss));
      memo.set(row,values);
      return values;
    });
    return assignment(costs).flatMap((j,i) => {
      const pick = candidates[i][j];
      return pick ? [{person:pick.person,role:pick.role}] : [];
    });
  };
  // Leadership is explicitly offered only for the 10 and 20. Try the
  // ordinary, low-flex match first. If a volunteer would be left out, test
  // the strongest lead coverage without sacrificing a filled seat.
  const leads = picks => count(picks,x => volunteer(x.person,size));
  let picks = choose(0);
  if (size !== 40 && leads(picks) < Math.min(copies,count(pool,p => volunteer(p,size)))) {
    const alternative = choose(5000000);
    if (leads(alternative) > leads(picks)) picks = alternative;
  }
  return picks;
}

// Each split gets half the tanks and healers and five damage players.
// Seed opposite leaders first, then improve class and experience balance
// by trading equal duties only. No leaderless team may result.
function split(picks) {
  const leaders = picks.filter(s => volunteer(s.person,10));
  const quota = {tank:2,healer:3,ranged:Math.ceil(count(picks,s => s.role === "ranged") / 2)};
  quota.melee = 5 - quota.ranged;
  // Only one player may have a particular damage duty. The extra
  // ranged seat belongs to A, the extra melee seat to B.
  if (quota[leaders[0].role] === 0 ||
      (leaders[1].role === "ranged" && count(picks,s => s.role === "ranged") === 1)) {
    [leaders[0],leaders[1]] = [leaders[1],leaders[0]];
  }
  const teams = [[leaders[0]], [leaders[1]]];
  quota[leaders[0].role]--;
  for (const s of picks) {
    if (s === leaders[0] || s === leaders[1]) continue;
    teams[quota[s.role]-- > 0 ? 0 : 1].push(s);
  }
  const quality = team => {
    if (!team.some(s => volunteer(s.person,10))) return -Infinity;
    const classes = new Set(team.map(s => s.person.cls));
    const coverage = count([["paladin","priest"],["druid","mage"],["mage","hunter","warrior"]],
      list => list.some(c => classes.has(c)));
    return coverage * 500 + classes.size * 60 + count(team,s => s.person.organizer) ** 2 * 200 -
      Math.abs(count(team,s => previous(s.person,10)) * 2 - count(picks,s => previous(s.person,10))) * 12;
  };
  const [a,b] = teams;
  let value = quality(a) + quality(b);
  for (let pass = 0; pass < 5; pass++) {
    const before = value;
    for (const i of a.keys()) for (const j of b.keys()) {
      if (a[i].role !== b[j].role) continue;
      [a[i],b[j]] = [b[j],a[i]];
      const next = quality(a) + quality(b);
      if (next > value) value = next;
      else [a[i],b[j]] = [b[j],a[i]];
    }
    if (value === before) break;
  }
  return teams;
}

function fitPool(pool, size) {
  const two = size === 10 && pool.length >= 20 && count(pool,p => volunteer(p,10)) >= 2
    ? match(pool,10,2) : [];
  const paired = two.length === 20 && count(two,s => volunteer(s.person,10)) >= 2;
  const picks = paired ? two : match(pool,size,1);
  const seats = paired ? 20 : size;
  const leads = count(picks,s => volunteer(s.person,size));
  const prior = count(picks,s => previous(s.person,size));
  const planners = count(picks,s => s.person.organizer);
  const flex = count(picks,s => s.role !== s.person.role);
  const ranged = count(picks,s => s.role === "ranged" && s.person.role === "ranged");
  const lack = Math.max(0, minimumRanged[size] * (paired ? 2 : 1) - ranged);
  const ready = picks.length === seats && (size === 40 || leads > 0);
  // A full independent run is worth more than any number of alternates.
  // Prefer the planners together, main-role ranged cover, and past raiders.
  const value = Number(ready) * 100000 + picks.length * 10000 + planners * 500 + 1000 -
    lack * 160 - flex * 26 + prior * 10 + Math.min(pool.length, seats + 10) * 6;
  return {pool,picks,paired,value,planners,prior,ready};
}

function details(slot, lineups) {
  if (!slot) return null;
  const {size,start,duration,pool,picks,paired} = slot;
  // Identical pools reuse the same assignment. Arrange those parties once
  // even when several daily peaks share the same players or duration.
  if (lineups.has(picks)) return {size,start,duration,pool,...lineups.get(picks)};
  const selected = new Set(picks.map(s => s.person));
  const alternates = pool.filter(p => !selected.has(p));
  const teams = (paired ? split(picks) : [picks]).map(group => {
    const leads = group.map(s => s.person).filter(p => volunteer(p,size));
    const lead = leads.find(p => p.organizer) || leads[0] || null;
    const ordered = group.slice().sort((a,b) => roles.indexOf(a.role) - roles.indexOf(b.role));
    return {lead,slots:arrangeParties400(ordered,size,[])};
  });
  lineups.set(picks,{teams,alternates});
  return {size,start,duration,pool,teams,alternates};
}

function peak(a,b) {
  return b.pool.length - a.pool.length || b.value - a.value || a.start - b.start;
}

// The first unequal component decides. Preserve candidate order on a tie.
function better(rating, current) {
  if (!current) return true;
  for (let i = 0; i < rating.length; i++) {
    if (rating[i] !== current[i]) return rating[i] > current[i];
  }
  return false;
}

function schedule(candidates, inspect) {
  // Hyjal and Barrow cannot share a date under the four-hour cap. Compare
  // dates jointly rather than always awarding their best shared day to one.
  const fits = (other,ony) => !ony || other.day !== ony.day ||
    (other.duration + ony.duration <= 4 && (ony.end <= other.start || ony.start >= other.end));
  const best = (size,ony) => {
    const byDay = new Map();
    for (const slot of candidates.get(size)) {
      if (!fits(slot,ony)) continue;
      const prior = byDay.get(slot.day);
      if (!prior || prior.score < slot.score) byDay.set(slot.day,slot);
    }
    return [null,...byDay.values()];
  };
  // Give a full Onyxia a chance to share a four-hour block in either
  // order. Picking the best standalone three/four-hour raid first can
  // accidentally use all four hours. Among viable combinations maximize
  // independent full runs first, then their seats, then lineup quality.
  const large = candidates.get(40);
  const rank = s => s.picks.length * 100 + s.planners * 115 + s.prior * 2 + s.duration * 10;
  const order = (a,b) => rank(b) - rank(a) || peak(a,b);
  const runs = s => s?.ready ? (s.paired ? 2 : 1) : 0;
  const strength = (ony,hyjal,barrow) => [
    runs(ony) + runs(hyjal) + runs(barrow),
    runs(ony) * 40 + runs(hyjal) * 20 + runs(barrow) * 10,
    (hyjal?.picks.length || 0) + (barrow?.picks.length || 0), hyjal?.picks.length || 0
  ];
  let choice = [], maximum, baseline;
  for (const ony of [null,...large.filter(s => s.ready).sort(order)]) {
    const small = best(10,ony);
    for (const a of best(20,ony)) for (const b of small) {
      if (a && b && a.day === b.day) continue;
      const capacity = strength(ony,a,b);
      // Preserve the independent ranking, including partial rosters
      // competing for one date. Pairing gets its own comparison below.
      const rating = [capacity[0],capacity[1],(a?.score || 0) + (b?.score || 0)];
      if (better(rating,maximum)) {
        maximum = rating;
        baseline = [...capacity,0];
        choice = [a,b,ony].filter(Boolean);
      }
    }
  }
  if (!choice.some(s => s.size === 40)) {
    const recruit = large.filter(s => choice.every(other => fits(other,s))).sort(order)[0];
    if (recruit) choice.push(recruit);
  }

  // A peak for either raid alone can miss the evening when people could
  // attend both. Test every quarter-hour handoff, including short Onyxia
  // lineups. A raider needs the right opt-in and availability for each leg.
  const openers = new Map(large.filter(s => s.duration === 1).map(s => [s.end,s]));
  const barrows = best(10,null);
  let option, pair = null;
  for (const hyjal of candidates.get(20)) {
    const ony = openers.get(hyjal.start);
    if (hyjal.duration !== 3 || !ony || ony.day !== hyjal.day) continue;
    const first = new Set(ony.picks.map(s => s.person));
    const overlap = count(hyjal.picks,s => first.has(s.person));
    for (const barrow of barrows) {
      if (barrow?.day === ony.day) continue;
      // Keep complete, led runs and smaller-raid coverage. Then prefer
      // one evening over a larger standalone recruiting pool. A continuing
      // raider breaks close ties without taking priority over a filled seat.
      const rating = [...strength(ony,hyjal,barrow),1,
        ony.score + hyjal.score + (barrow?.score || 0) + overlap * 200];
      if (better(rating,option?.rating)) option = {rating,ony,hyjal,barrow,overlap};
    }
  }
  if (option) {
    const {rating,ony,hyjal,barrow,overlap} = option;
    const selected = better(rating,baseline);
    if (selected) choice = [ony,hyjal,barrow].filter(Boolean);
    const tank = goals409[40].tank - count(ony.picks,s => s.role === "tank");
    const healer = goals409[40].healer - count(ony.picks,s => s.role === "healer");
    const dps = 40 - ony.picks.length - tank - healer;
    pair = {ony:inspect(ony),hyjal:inspect(hyjal),overlap,gaps:{tank,healer,dps},selected};
  }
  return {choices:choice.sort((a,b) => a.start - b.start).map(inspect),pair};
}

// A custom comparison can include zero turnout and occupied calendar times.
// Keep these windows out of the recommendation search. Materialize parties
// for the time being inspected only, using the same role and lead rules.
export function preview415(row, start) {
  const time = row?.times.find(t => t.start === start);
  if (!time) return null;
  const {size,duration} = row;
  const peak = row.days[time.day]?.run;
  const run = peak?.start === start ? peak :
    details({size,duration,start,...fitPool(time.pool,size)},new Map());
  return {...run,conflict:time.conflict};
}

function analyzeWeek(people, week, now, blocked) {
  const {monday} = week;
  const intervals = weeklyIntervals402(zone,monday);
  const dates = new Map();
  // Clip each run at the next Chicago midnight, including 23/25-hour
  // transition dates. Players elsewhere can cross local midnight or weeks.
  for (let day = 0; day < 7; day++) {
    const hours = intervals.slice(day * 24,(day + 1) * 24)
      .flatMap((spans,h) => spans.map(s => ({...s,h})));
    const midnight = Math.max(...hours.map(h => h.end));
    for (const {start,end,h} of hours) {
      for (let at = start; at < end; at += hour / 4) {
        dates.set(at,{day,midnight,minute:h*60 + (at-start)/60});
      }
    }
  }

  const comparisons = [], candidates = new Map();
  const lineups = new Map(), inspected = new Map();
  function inspect(slot) {
    if (!slot) return null;
    if (!inspected.has(slot)) inspected.set(slot,details(slot,lineups));
    return inspected.get(slot);
  }
  const eligible = people.filter(p => rolesFor402(p.cls,p.spec).includes(p.role));
  const ids = new Map(eligible.map((p,i) => [p,i]));
  for (const size of [40,20,10]) {
    const cache = new Map(), all = [];
    candidates.set(size,all);
    for (const duration of size === 40 ? [1,2] : [3,4]) {
      const days = Array(7).fill(null), times = [];
      const {slots,skipped} = weeklyMap(eligible,zone,monday,size,duration,true);
      for (const {start,people:pool} of slots) {
        if (start < now) continue;
        const end = start + duration * hour;
        const {day,midnight,minute} = dates.get(start);
        if (end > midnight) continue;
        const conflict = blocked?.some(b => start < b.end && end > b.start) ?? null;
        const time = {day,minute,start,conflict,pool};
        times.push(time);
        if (!pool.length || conflict) continue;
        const key = pool.map(p => ids.get(p)).join(",");
        if (!cache.has(key)) cache.set(key,fitPool(pool,size));
        const fit = cache.get(key);
        time.pool = fit.pool; // Share identical pools across quarter hours.
        const slot = {size,start,end,day,duration,...fit,score:fit.value + duration * 54};
        all.push(slot);
        if (!days[day] || peak(slot,days[day]) < 0) days[day] = slot;
      }
      const best = inspect(days.filter(Boolean).sort(peak)[0]);
      // Wall-clock order interleaves the two copies of a fall-back hour.
      times.sort((a,b) => a.start - b.start);
      comparisons.push({size,duration,best,times,skipped:skipped + count(people,p => p.sizes.includes(size) && !ids.has(p)),
        days:days.map(s => s && {start:s.start,count:s.pool.length,run:inspect(s)})});
    }
  }
  return {...week,...schedule(candidates,inspect),comparisons};
}

export function plan409(people, {now = Math.floor(Date.now()/1000),blocked = []} = {}) {
  if (new Set(people.map(p => p.id)).size !== people.length) throw new RangeError("duplicate_person");
  const current = weekMonday(zone,now);
  const weeks = holidays404.filter(h => h.monday >= current)
    .map(({monday,label}) => ({monday,label,regular:false}));
  // A reference week must have ordinary weeks on either side too. An Asian
  // Sunday-night answer or Pacific Monday start can use that neighboring mask.
  let monday = weekShift(current,1);
  while (holidays404.some(h => [-1,0,1].some(n => h.monday === weekShift(monday,n)))) {
    monday = weekShift(monday,1);
  }
  weeks.push({label:"Regular week",monday,regular:true});
  // null represents a missing calendar read. The caller flags these
  // suggestions as unchecked instead of claiming the dates are clear.
  return weeks.map(w => analyzeWeek(people,w,now,blocked));
}
