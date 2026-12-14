// Build-time only. See public/static/talents/LICENSE-DATA.txt for the
// calculator credit and license. Retain the class as part of the lookup key.
// Trainer costs, prerequisites and racial starts come from the local game
// indexes used by handbook-classes360.py. No remote lookups or image guesses.
import { readFileSync, existsSync } from 'node:fs';
import { firstTen, rankIndex } from '../public/static/university/handbook-classes360-data.js';

const read = file => JSON.parse(readFileSync(new URL('../public/static/talents/' + file, import.meta.url), 'utf8'));
const key = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
const normalize = text => text.replace(/\s+/g, ' ').trim();
const label = name => name.replace(/\b(Of|And|The|On)\b/g, w => w.toLowerCase())
  .replace(/^(Power Word|Shadow Word|Teleport|Portal) /, '$1: ')
  .replace(/^(Hunter|Nature)s /, "$1's ").replace(/^Multi Shot$/, 'Multi-Shot')
  .replace(/^Mind Numbing/, 'Mind-numbing').replace(/ Poison ([IViv]+)$/, (_, n) => ' Poison ' + n.toUpperCase());

// Gameplay notes for common buttons. Trainer prices must never be displayed as
// mana costs. December tuning is applied below before showing calculator text.
const advice = {
  paladin: {
    'Blessing of Protection': 'Protect an ally from physical attacks. Check whether they need to keep attacking or holding enemies before using it.',
    'Blessing of Freedom': 'Use against movement restrictions when an ally needs to leave danger or reach the next target.',
    'Blessing of Sacrifice': 'Redirect part of an ally’s incoming damage to yourself. Watch both health bars during repeated hits.',
    'Blessing of Wisdom': 'Restore mana over time. Check that the recipient uses mana before choosing this blessing.',
    'Blessing of Might': 'Increase melee attack power. Coordinate with the other Paladins before replacing a blessing.',
    'Concentration Aura': 'Helps casters resist pushback from damage. Keep your casting group close during repeated incoming hits.',
    'Divine Shield': 'Use immunity to survive a dangerous mechanic. If you are tanking, arrange cover before activating it.',
    'Hammer of Justice': 'Stun a susceptible enemy. Use it to buy casting time or stop a dangerous attack.',
    'Seal of Wisdom': 'Use sustained melee contact to recover mana. Check that it is safe to stand close before relying on it.',
    'Seal of Light': 'Choose this Seal when sustained attacks can help recover health. Keep direct healing ready for sudden damage.',
    'Seal of Righteousness': 'Add Holy damage to melee hits. Judgement leaves the Seal active, so keep swinging after judging.',
    'Holy Light': 'Larger direct heal. Start it before the next heavy hit. Infusion of Light at 2/2 lets a Flash of Light or Holy Shock critical shorten the next Holy Light by 1 second within 15 seconds.',
    'Flash of Light': '1.5 sec cast. Use it for steady losses. If the next hit will outpace a small heal, prepare Holy Light instead. Both benefit from Oath of Light on the sworn ally.',
    'Holy Strike': 'Instant Holy weapon strike on a 10 second cooldown. Use it between swings while leveling.',
    'Devotion Aura': 'Armor for physical hits. Check which aura the other Paladin is supplying before choosing yours.',
    'Purify': 'Remove a poison and a disease. For a removable magic effect, use Cleanse once trained.',
    'Cleanse': 'Removes a poison, a disease and a harmful magic effect. Prioritize effects that stop healing or threaten the next cast.',
    'Blessing of Kings': 'Raises attributes. Available to every Paladin at level 20, regardless of talents.',
    'Lay on Hands': 'Emergency heal with a 20 minute cooldown. Save a player who cannot survive until your next cast lands.',
    'Consecration': 'Ground damage. The first four enemies take full damage. Keep controlled targets outside the area.',
    'Judgement': 'Apply the effect of your active Seal without consuming it. Check which Seal you have before judging.',
    'Seal of Fury': 'Adds Holy damage to swings and absorbs an amount equal to that Seal damage. Judge from within 10 yards to taunt.',
    'Righteous Fury': 'Increases all threat you generate by 80%. Use it for tanking and check that it is off before healing.',
    'Redemption': 'Resurrect an ally after combat. Start with The Tome of Divinity at level 12. Later ranks come from the trainer.'
  },
  druid: {
    'Cat Form': 'Ask about The Great Cat Spirit and the relics in Moonglade. Check for Claw, Rip and Prowl after the class quest.',
    'Innervate': 'Coordinate a mana recovery target before the pull. Use it early enough for regeneration to matter.',
    'Remove Curse': 'Remove a curse from an ally. Prioritize effects that stop healing, movement or survival.',
    'Maul': 'Generates threat with a 1.2 multiplier. Keep enough Rage available for your next defensive action.',
    'Bear Form': 'Start the local class quest at level 10. Practice switching before a pull so that you can begin building Rage.',
    'Healing Touch': 'Time this direct heal to land after a heavy hit. Use Rejuvenation earlier if you expect sustained damage.',
    'Rejuvenation': 'Heal over time. Allow the remaining ticks to land before refreshing on a stable ally.',
    'Rebirth': 'Combat resurrection. Agree on the priority target before you spend it. Use Revive after combat.'
  },
  warrior: {
    'Berserker Stance': 'Ask about The Affray. Check for Intercept after completing the quest and before leaving the trainer.',
    'Pummel': 'Interrupt a cast in melee range. Plan your stance change and keep Rage available before the cast begins.',
    'Taunt': 'Recover an enemy attacking a teammate. Follow with threat abilities before it turns away again.',
    'Defensive Stance': 'Start the local class quest at level 10. Switch before taking the lead on a pull.',
    'Tactical Mastery': 'Retain up to 10 Rage when changing stances. Spend excess Rage before switching if the situation allows.',
    'Victory Rush': 'Use within 20 seconds of a qualifying kill for a heal worth 10% of maximum health.',
    'Shield Bash': 'Interrupt a dangerous cast with your shield. Save the interrupt until the priority spell starts.'
  },
  hunter: {
    'Scorpid Sting': 'Lower the target’s chance to hit by 2%. Choose this when reducing incoming hits matters more than damage.',
    'Disengage': 'Reduce threat on your target. Do not count on this ability to move you away from the enemy.',
    'Flare': 'Reveal hidden enemies in an area. Cover an approach or a vulnerable ally before an ambush.',
    'Tame Beast': 'Begin the level 10 class quest with your local trainer. Finish pet care training before traveling.',
    'Mend Pet': 'Heal your pet before it loses control of the pull. The December change increased healing by 25%.',
    "Hunter's Mark": 'Mark the target you intend to focus before committing your pet.',
    'Freezing Trap': 'Hold one enemy away from the pack. Keep pet attacks and area damage off the trapped target.'
  },
  rogue: {
    'Sap': 'Disable a susceptible enemy from Stealth before combat. Mark the target so the group can avoid breaking control.',
    'Feint': 'Reduce your threat before you overtake the tank. Keep enough Energy for an interrupt if needed.',
    'Kick': 'Interrupt a cast in melee range. Reserve Energy when the next dangerous spell is due.',
    'Slice and Dice': 'Spend combo points on attack speed when the target will live long enough for sustained attacks.',
    'Rupture': 'Bleed finisher. Check for bleed immunity and enough time for the damage to land.',
    'Eviscerate': 'Direct damage finisher. Use it when the target will die before a bleed can run its course.'
  },
  shaman: {
    'Tremor Totem': 'Place near the group before a fear effect. Check that your party stays within range.',
    'Cure Poison': 'Remove poison from a friendly target. Compare the immediate need with the value of a cleansing totem on repeated applications.',
    'Chain Heal': 'Use when several injured allies are close enough for the jumps. Check the first target before casting.',
    'Lightning Bolt': 'For Enhancement, watch for Maelstrom Weapon stacks before committing to a cast in melee.',
    'Purge': 'Remove a beneficial magic effect from an enemy. Check that the target has an effect you can remove.',
    'Windfury Totem': 'Coordinate your party buff before the pull. Melee abilities can activate the effect even without a main-hand hit.'
  },
  priest: {
    'Devouring Plague': 'Available to all Priest races at level 20. Apply while enough time remains for periodic damage.',
    'Fear Ward': 'All Priest races can train this at level 20. Protect the ally whose next action matters most during a fear.',
    'Dispel Magic': 'Check whether a harmful effect on an ally or a beneficial effect on an enemy needs dispelling first.',
    'Divine Spirit': 'A baseline Spirit buff at level 30. Save your talent points for other choices.',
    'Power Word: Shield': 'Place the absorb before an incoming hit. Check for Weakened Soul before attempting another shield.',
    'Renew': 'Heal over time. Apply before moving if the target can survive until the ticks arrive.',
    'Flash Heal': 'Use the fast heal when a slower cast would miss the next damage deadline.',
    'Fade': 'Temporarily reduce your threat. Move toward the tank so they can recover enemies before it expires.'
  },
  mage: {
    'Blink': 'Check the landing area before moving forward. Keep a clear escape route while kiting.',
    'Evocation': 'Channel for mana when the next mechanic leaves time to stand still. Check the tank before beginning.',
    'Remove Lesser Curse': 'Remove a curse from an ally. Compare the damage it will cause with the cost of stopping your current cast.',
    'Frost Nova': 'Root nearby enemies to create distance. Blizzard and damage from triggered effects can break the root.',
    'Counterspell': 'Interrupt the dangerous school of magic. Keep the enemy in sight as the cast starts.',
    'Polymorph': 'Call the controlled target before the pull. Keep area damage away from it.',
    'Frostbolt': 'Use the slow to gain another cast before enemies reach you. Leave a clear route behind you.'
  },
  warlock: {
    'Banish': 'Control a demon or elemental. Mark it for the group and watch the duration before it becomes dangerous again.',
    'Fear': 'Send the target fleeing. Avoid casting where the fleeing target could reach another pack.',
    'Life Tap': 'Trade health for mana between damage spikes. Leave enough health to survive the next hit.',
    'Drain Life': 'Channel while you need healing and can stand still. Moving ends the channel.',
    'Health Funnel': 'Trade your health to heal your pet. Watch your own health while channeling.',
    'Corruption': 'Apply early on a target that will live through its damage ticks. With Wrack, apply before channeling.'
  }
};

// Targeted changes to the 10 November calculator snapshot. Blizzard, WoW
// Forever hotfixes through 11 December 2026 (news article 24315281) and the
// local class guides. Avoid deriving exact spell values from rounded changes.
const effects = {
  'paladin-holy-spiritual-focus': 'Each point adds a 14% chance to avoid damage pushback on Flash of Light, Holy Light and Light’s Vigil. At 5/5 the chance is 70%. Allow time for a delayed cast.',
  'paladin-holy-oath-of-light': 'Swear to one ally for 60 minutes. Your Holy Light, Flash of Light and Holy Shock heal that ally for more. The December increase to these bonuses was about 50%.',
  'paladin-holy-holy-shock': 'Instantly heal an ally or damage an enemy. Base healing rose 20% before modifiers in December. On a target with your Light’s Vigil, trigger the party heal without starting the Shock cooldown.',
  'paladin-holy-light-s-vigil': 'Mark an ally for 30 seconds. Your next Holy Shock on that ally heals them and their party without starting the Shock cooldown. Each Paladin can maintain one Vigil per party.',
  'paladin-protection-improved-righteous-fury': 'While Righteous Fury is active, reduce incoming damage by 4%, 8% or 12% at ranks 1, 2 or 3.',
  'paladin-protection-holy-shield': 'Gain 30% block chance for 10 seconds. Each block spends one of four charges and deals Holy damage with 20% extra threat.',
  'paladin-retribution-seal-of-command': 'Your swings can deal 70% of normal weapon damage as extra Holy damage. Judgement of Command counts as a melee attack, triggers on-hit effects and hits harder against stunned or incapacitated enemies.',
  'druid-feral-combat-natural-reaction': 'At 5/5, gain 10% dodge and 5 Rage on a dodge. Each talent point adds 2% dodge.',
  'druid-feral-combat-lacerate': 'Bleed the target for 15 seconds and generate high threat. Each existing application adds 20% weapon damage. Stack up to five applications.',
  'priest-shadow-shadow-weaving': 'Your Shadow damage has a 33%, 67% or 100% chance by rank to build a stack for 15 seconds. Each stack increases your own Shadow damage on that target by 3%, up to 15% at five stacks.',
  'priest-shadow-improved-mind-flay': 'Each successive tick of Mind Flay increases damage over the previous tick by 18% at rank 1 or 25% at rank 2.',
  'priest-shadow-vampiric-embrace': 'For 30 seconds your Shadow spell damage on the afflicted target heals your party for 10% of that damage. You receive twice that healing.',
  'rogue-assassination-mutilate': 'Strike with both weapons at 100% weapon damage plus the rank bonus. Poisoned targets take 50% extra damage. Gain two combo points.',
  'rogue-combat-aggression': 'Increase damage from Eviscerate and Sinister Strike by 10%, 20% or 30% by rank.',
  'rogue-subtlety-hemorrhage': 'Deal 145% weapon damage, or 210% with a dagger. Increase your Garrote and Rupture damage against that target by 40% for 15 seconds. Gain one combo point.',
  'rogue-subtlety-boot-knife': 'At 5/5, Shank has a 100% chance to add two combo points. A trigger also reduces the cost of your next finisher by 10 Energy.',
  'rogue-subtlety-death-mark': 'Store 12% of attack damage per combo point for 6 seconds. Garrote and Rupture count twice. The storage cap scales with Attack Power and critical chance and rose 50% in December.',
  'shaman-elemental-call-of-thunder': 'Lightning Bolt and Chain Lightning gain 5% critical chance and cost 50% less mana.',
  'shaman-enhancement-maelstrom-weapon': 'Melee hits can build up to five stacks for 30 seconds. Each stack cuts the cast time and mana cost of your next Lightning Bolt by 20%. At 5/5 gain 9% spell hit and 15% Lightning Bolt damage per stack.',
  'mage-frost-ice-barrier': 'Absorb damage and increase Frost damage by 15% for 1 minute. While the shield holds, gain a further 5% Frost damage and avoid cast pushback from damage.'
};

// Only explicit matches to art already present in the calculator. Flash of
// Light's icon is absent, so leave it unset rather than using a similar heal.
const extraIcons = {
  'Holy Light': 'spell_holy_holybolt', 'Devotion Aura': 'spell_holy_devotionaura',
  'Purify': 'spell_holy_purify', 'Lay on Hands': 'spell_holy_layonhands',
  'Retribution Aura': 'spell_holy_retributionaura', 'Bear Form': 'ability_racial_bearform',
  'Healing Touch': 'spell_nature_healingtouch', 'Tame Beast': 'ability_hunter_beasttaming',
  'Power Word: Fortitude': 'spell_holy_wordfortitude', 'Dispel Magic': 'spell_holy_dispelmagic',
  'Prayer of Healing': 'spell_holy_prayerofhealing', 'Fireball': 'spell_fire_firebolt02',
  'Stealth': 'ability_stealth', 'Backstab': 'ability_backstab', 'Eviscerate': 'ability_rogue_eviscerate',
  'Death Coil': 'spell_shadow_deathcoil', 'Rain of Fire': 'spell_shadow_rainoffire'
};
function withIcon(path) {
  if (!path) return {};
  if (!/^\/static\/wow\/talents\/icon-[a-z0-9_-]+\.(?:jpg|png)$/.test(path) ||
      !existsSync(new URL('../public' + path, import.meta.url))) throw new Error('Missing spell art ' + path);
  return { icon: path };
}
function money(copper) {
  return [[10000,'g'], [100,'s'], [1,'c']].map(([size, unit]) => {
    const units = Math.floor(copper / size);
    copper %= size;
    return units ? units + unit : '';
  }).filter(Boolean).join(' ');
}
function trainerLines(rows) {
  if (!rows.length) return [];
  const entries = rows.map(([level,,,cost]) => 'L' + level + ' · ' + money(cost));
  const gates = [...new Set(rows.flatMap(row => row[4].split(', ').filter(g => g && !g.includes('#'))))];
  return [
    ...(gates.length ? ['Training requirement · ' + gates.join(' / ')] : []),
    'Trainer listings · ' + entries.slice(0, 4).join('   /   '),
    ...entries.slice(4).filter((_, i) => i % 4 === 0).map((_, i) => entries.slice(i*4 + 4, i*4 + 8).join('   /   '))
  ];
}
function collectTraining(cls) {
  const map = new Map();
  const entry = raw => {
    const id = key(raw);
    if (!map.has(id)) map.set(id, {name:label(raw), rows:[]});
    return map.get(id);
  };
  for (const row of rankIndex[cls]) {
    if (row[2]) entry(row[2]).rows.push(row);
  }
  // Local class quest records in facts/class-druid and facts/class-warrior.
  if (cls === 'druid') entry('Cat Form').quest = 20;
  if (cls === 'warrior') entry('Berserker Stance').quest = 30;
  for (const [race, milestones] of Object.entries(firstTen)) {
    if (!race.endsWith('-' + cls)) continue;
    for (const [level, names] of Object.entries(milestones)) {
      for (const n of names) {
        if (n.endsWith(' (local class quest)')) entry(n.split(' (')[0]).quest = Number(level);
        else if (level === '1' && !/^spell \d+$/i.test(n)) entry(n).initial = true;
      }
    }
  }
  return map;
}

export function spells() {
  const data = read('data.json');
  const art = read('art.json');
  if (data.revision !== art.revision || data.source.upstreamGenerated !== '2026-11-10') {
    throw new Error('Reconcile the tooltip tuning and icons with the updated talent snapshot.');
  }
  const out = [];
  for (const cls of data.classes) {
    const scope = 'class/' + cls.id;
    const trained = collectTraining(cls.id);
    const talents = cls.trees.flatMap(t => t.talents);
    const talentNames = new Map(talents.map(t => [t.id, t.name]));
    for (const tree of cls.trees) {
      for (const t of tree.talents) {
        const slug = key(t.name);
        const rows = trained.get(slug)?.rows || [];
        // The required talent ID identifies the initial spell. A trainer
        // upgrade is never the spell's unlock level.
        const id = Number(/talent #(\d+)/.exec(rows[0]?.[4])?.[1]);
        trained.delete(slug);
        const points = (t.row - 1) * 5;
        const requirements = [points ? points + ' points in ' + tree.name : 'Level 10'];
        if (t.requires) requirements.push(talentNames.get(t.requires));
        const cost = t.id === 'shaman-elemental-lightning-mastery'
          ? 'Instant | 2 min cooldown' : t.cost;
        const rank = t.maxRank > 1 ? t.maxRank + '/' + t.maxRank : 'Rank 1';
        const description = effects[t.id] || normalize(t.descriptions[t.maxRank - 1]);
        out.push({
          kind:'talent', scope, name:t.name, ...(id ? {id} : {}), ...withIcon(art.talentIcons[t.id]),
          subtitle: [cls.name, tree.name, t.passive ? 'Passive' : 'Active', rank].join(' · '),
          lines: [
            ...(cost ? [cost.replaceAll(' | ', ' · ')] : []),
            description,
            'Requires ' + requirements.join(' and ') + '.',
            ...trainerLines(rows)
          ]
        });
      }
    }
    for (const {name, rows, initial, quest} of trained.values()) {
      const first = rows[0];
      // Generic prerequisites can identify a different spell (e.g. Bear
      // Form), so only use a prior ID for a known base rank.
      const base = initial || quest || name === 'Redemption';
      const id = base && first?.[0] > (quest || 1)
        ? Number(/^#(\d+)/.exec(first[4])?.[1]) : first?.[1];
      const tip = advice[cls.id]?.[name] ||
        (cls.id === 'paladin' && name.endsWith(' Resistance Aura')
          ? 'Covers raid members within 30 yards. Check the incoming damage school and your position before the pull.' : '');
      const improved = talents.find(t => t.name.startsWith('Improved ') && key(t.name.slice(9)) === key(name));
      const matches = name.length < 5 ? [] : talents.filter(t => {
        const text = ' ' + (effects[t.id] || t.descriptions.at(-1)).toLowerCase().replace(/[^a-z0-9]+/g,' ') + ' ';
        return text.includes(' ' + name.toLowerCase().replace(/[^a-z0-9]+/g,' ') + ' ');
      });
      const related = [...new Set([...(improved ? [improved] : []), ...matches].map(t => t.name))].slice(0,3);
      const icon = extraIcons[name] ? '/static/wow/talents/icon-' + extraIcons[name] + '.jpg'
        : improved && art.talentIcons[improved.id];
      out.push({
        kind:'spell', name, scope, ...(id ? {id} : {}), ...withIcon(icon),
        subtitle: cls.name + (initial ? ' · Level 1' : quest ? ' · Class quest' : ' · Ability'),
        lines: [
          ...(tip ? [tip] : []),
          ...(quest ? ['Ask your local class trainer about the level ' + quest + ' quest.'] : []),
          ...(initial && !rows.length ? ['Starting ability. Check the spellbook before visiting a trainer.'] : []),
          ...trainerLines(rows),
          ...(related.length ? ['Related talents · ' + related.join(', ')] : [])
        ]
      });
    }
  }
  return out;
}
