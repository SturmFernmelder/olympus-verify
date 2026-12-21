// The private poll and the Worker share one list of raid duties. These are
// planning choices, not claims about a character's gear, talents or training.
// Keep the spec keys aligned with APPLICATION_SPECS_219. In Forever a Feral
// build can tank or play cat and Survival Hunters can melee or shoot.
const byClass = {
  warrior: { arms:["melee"], fury:["melee"], protection:["tank"] },
  paladin: { holy:["healer"], protection:["tank"], retribution:["melee"] },
  hunter: { "beast-mastery":["ranged"], marksmanship:["ranged"], survival:["melee","ranged"] },
  rogue: { assassination:["melee"], combat:["melee"], subtlety:["melee"] },
  priest: { discipline:["healer"], holy:["healer"], shadow:["ranged"] },
  shaman: { elemental:["ranged"], enhancement:["melee"], restoration:["healer"] },
  mage: { arcane:["ranged"], fire:["ranged"], frost:["ranged"] },
  warlock: { affliction:["ranged"], demonology:["ranged"], destruction:["ranged"] },
  druid: { balance:["ranged"], "feral-combat":["tank","melee"], restoration:["healer"] }
};

export function rolesFor402(cls,spec) {
  const specs = Object.hasOwn(byClass,cls) && byClass[cls];
  return specs && Object.hasOwn(specs,spec) ? [...specs[spec]] : [];
}

// A flex choice can use an off-spec of the same class.
export function flexFor402(cls,role) {
  if (!Object.hasOwn(byClass,cls)) return [];
  const all = new Set(Object.values(byClass[cls]).flat());
  return all.has(role) ? [...all].filter(other => other !== role) : [];
}
