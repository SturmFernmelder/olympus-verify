// Titan Vanguard (.401). The private organizer read supplies the viewer scope
// and a current pool for this exact start. Keep labels and answers off disk.
const prefix = "olympus.titan401.";
const retention = 35 * 86400;
const maxChanges = 100;
const role = r => ["tank", "healer", "melee", "ranged"].includes(r);
const opaque = id => typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
const offered = (p, r) => role(r) && (p.role === r || p.flex.includes(r));
const unavailable = "Autosave is unavailable in this browser. Copy the lineup before leaving.";
const unreadable = "A saved draft could not be read. Check your lineup before making changes.";
const conflict = "Another tab changed this draft. Copy your changes, then reload to see the saved version.";

export function windowInfo(key) {
  const match = typeof key === "string" && /^(10|20|40)\/([1-9]\d{0,9})\/([1-5])$/.exec(key);
  if (!match || Number(match[2]) % 900) return null;
  return { size:Number(match[1]), start:Number(match[2]), duration:Number(match[3]) };
}

function pack(draft, size) {
  if (!Array.isArray(draft?.slots) || draft.slots.length !== size || !Array.isArray(draft.replacements)) return null;
  const seen = new Set();
  const slots = [], replacements = [];
  for (const seat of draft.slots) {
    if (seat === null) { slots.push(null); continue; }
    const p = seat?.person;
    if (!opaque(p?.id) || seen.has(p.id) || !p.sizes.includes(size) || !offered(p, seat.role)) return null;
    seen.add(p.id);
    slots.push([p.id, seat.role]);
  }
  for (const {from,to,group} of draft.replacements.slice(-maxChanges)) {
    if (!opaque(from.id) || !opaque(to.id) || from.id === to.id ||
        !Number.isInteger(group) || group < 1 || group > size / 5) return null;
    replacements.push([from.id, to.id, group]);
  }
  return { slots, replacements };
}

export function restore(row, pool, identity = p => p.id) {
  const eligible = new Map(pool.filter(p => opaque(p.id) && p.sizes.includes(row.slots.length)).map(p => [identity(p),p]));
  const seen = new Set();
  let changed = false;
  const slots = row.slots.map(s => {
    if (s === null) return null;
    const person = Array.isArray(s) && eligible.get(s[0]);
    if (!person || seen.has(person.id) || !offered(person, s[1])) {
      changed = true;
      return null;
    }
    seen.add(person.id);
    return { person, role:s[1] };
  });
  const replacements = [];
  for (const entry of row.replacements) {
    const [a,b,group] = Array.isArray(entry) ? entry : [];
    if (eligible.has(a) && eligible.has(b) && a !== b && Number.isInteger(group) && group >= 1 && group <= slots.length / 5) {
      replacements.push({ from:eligible.get(a), to:eligible.get(b), group });
    } else changed = true;
  }
  return { draft:{slots, replacements}, warning:changed
    ? "Some saved players, roles or replacements are no longer available. Review the open seats." : "" };
}

export function openDrafts401(viewer, storage, now = () => Math.floor(Date.now() / 1000)) {
  const valid = typeof viewer === "string" && /^[A-Za-z0-9_-]{22}$/.test(viewer);
  if (!valid) storage = null;
  else if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  const scope = prefix + viewer + ".";
  const baseline = new Map();
  let warning = storage ? "" : unavailable;
  let sequence = 0;

  function inspect(key, remember) {
    const info = windowInfo(key);
    if (!info) throw Error();
    const path = scope + key;
    const raw = storage.getItem(path);
    if (remember || !baseline.has(key)) baseline.set(key, raw);
    if (raw === null) return null;
    const row = JSON.parse(raw);
    // A damaged tie-breaker must never overflow the sequence of later saves.
    if (!Number.isSafeInteger(row?.updated) || row.updated < 0 || row.updated > now() + 300 ||
        !Number.isSafeInteger(row.sequence) || row.sequence < 1 || row.sequence >= 1e12) throw Error();
    if (now() - row.updated >= retention) {
      if (storage.getItem(path) === raw) storage.removeItem(path);
      if (baseline.get(key) === raw) baseline.set(key, null);
      return null;
    }
    sequence = Math.max(sequence, row.sequence);
    if (row.deleted === true) return null;
    if (!Array.isArray(row.slots) || row.slots.length !== info.size ||
        !Array.isArray(row.replacements) || row.replacements.length > maxChanges) throw Error();
    return row;
  }

  function list() {
    if (!storage) return [];
    const items = [];
    warning = "";
    try {
      // Snapshot keys first, since expiry can remove an entry during inspection.
      const keys = Array.from({length:storage.length}, (_,i) => storage.key(i));
      for (const path of keys) {
        if (!path?.startsWith(scope)) continue;
        const key = path.slice(scope.length);
        try {
          const row = inspect(key, false);
          if (row) items.push({ ...windowInfo(key), updated:row.updated, sequence:row.sequence, count:row.slots.filter(Boolean).length });
        } catch { warning = unreadable; }
      }
    } catch { warning = unavailable; }
    return items.sort((a,b) => b.updated - a.updated || b.sequence - a.sequence)
      .map(({sequence, ...info}) => info);
  }

  function read(key, pool) {
    if (!storage) return { draft:null, warning:unavailable };
    try {
      const row = inspect(key, true);
      return row ? restore(row, pool) : { draft:null, warning:"" };
    } catch { return { draft:null, warning:unreadable }; }
  }

  // Separate keys keep unrelated starts independent. Compare the last read
  // before each edit. A deletion keeps just its revision so older tabs cannot
  // accidentally recreate a cleared lineup.
  function write(key, draft, remove) {
    const info = windowInfo(key);
    if (!storage || !info) return {ok:false, warning:unavailable};
    try {
      const data = remove ? { deleted:true } : pack(draft, info.size);
      if (!data) return {ok:false, warning:"Check your lineup before saving it."};
      const path = scope + key;
      sequence = sequence % (1e12 - 1) + 1;
      const raw = JSON.stringify({updated:now(), sequence, ...data});
      if (storage.getItem(path) !== (baseline.get(key) ?? null)) return {ok:false, warning:conflict};
      storage.setItem(path, raw);
      if (storage.getItem(path) !== raw) return {ok:false, warning:conflict};
      baseline.set(key, raw);
      return {ok:true, warning:""};
    } catch { return {ok:false, warning:"Couldn’t save in this browser. Copy your changes before leaving."}; }
  }
  return {
    list, read, get warning() { return warning; },
    save:(key, draft) => write(key, draft, false),
    remove:key => write(key, null, true)
  };
}
