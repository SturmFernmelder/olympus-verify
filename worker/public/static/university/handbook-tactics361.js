// Olympus practice pulls. Names, trainer stops and race combinations follow the
// installed training tables. Never turn a talent choice into a baseline ability.
import {firstTen,rankIndex} from "./handbook-classes360-data.js";

const races=[
  ["human","Human","Will to Survive · stun break","Use it when a stun would cost you an interrupt, a heal or the escape itself. Perception is the advance choice when you expect a stealth opener. Ruthless adds one point of critical chance."],
  ["dwarf","Dwarf","Stoneform · physical pressure","Check the debuff type. Save the cleanse for a dangerous bleed, disease or poison. With Artisan’s Precision, include the extra point of hit before paying for a second hit piece."],
  ["night-elf","Night Elf","Elune’s Light · critical window","Plan for a 15-second stretch of uninterrupted work. If the pull starts with movement, keep the critical bonus for the first stable position. Quickness helps reach it."],
  ["gnome","Gnome","Escape Artist · remove a root or slow","Pick a path before breaking free. Use the short immunity to get beyond the snare. When comparing Eureka with a passive option, count direct casts separately from periodic ticks."],
  ["high-order-skyborne","High Order Skyborne","Read Ley Line · route recovery","Check whether your loop crosses an accessible ley line. Without a suitable stop, judge the race on Wind Blessed and the ten-second descent from Walk On Air."],
  ["orc","Orc","Blood Fury · power window","Wait for stable threat and a target that will live through the next 15 seconds. Hunter and Warlock companions can also benefit from Command. Keep Shatter Curse for curses or banes."],
  ["tauren","Tauren","War Stomp · short local stop","Check enemy proximity. A two-second stun on up to five susceptible enemies can buy time for a reposition. Keep a separate answer for stun-immune targets."],
  ["troll","Troll","Berserking · attack or casting speed","Start the 15-second window with enough resources to keep acting. For solo recovery, plan where you can safely spend six seconds benefiting from Rapid Regeneration."],
  ["undead","Undead","Will of the Forsaken · escape control","Watch for charm, sleep or fear. Against other control types, keep your class answer ready. A nearby humanoid or undead corpse can give Cannibalize a recovery window."],
  ["windshaper-skyborne","Windshaper Skyborne","Skysight · sustained movement","Save the speed increase for a long crossing or a reposition between packs. For a drop, study the landing first and allow for the limited duration of Walk On Air."]
];
const packs={
  warrior:["Thunder Clap","Cleave","Whirlwind",
    "Hold rage for the next dangerous cast. Face the pack away from the healer. If a second target turns, switch to that target before queuing another attack against the first.",
    "For damage, wait for the tank to group the enemies, then use Cleave on a safe pair. Check your stance and whether another group or a controlled enemy is close enough to be struck before using Whirlwind.",
    "When the second target falls, cancel any needless rage spending and check Execute range on the survivor. A tank should first confirm who will hold the next arrival."],
  mage:["Frost Nova","Arcane Explosion","Blizzard","Flamestrike",
    "Use a single spell such as Frostbolt while the tank gathers. Confirm the group’s control mark. Separate the Polymorph target from the intended area before the first damaging pulse.",
    "Place Blizzard across the pack’s expected path. Use Flamestrike on a pack that will stay on the ground effect. Arcane Explosion costs proximity, so keep a route out before stepping forward.",
    "If enemies split, end the channel early and use the single-target rotation on the dangerous caster. A rooted melee enemy beside a healer can still hit them. Make room before Frost Nova."],
  rogue:["Kick","Gouge","Vanish",
    "Pick the caster whose spell you plan to interrupt. Position the other enemy near the tank. Spend a moment checking patrols and any mark reserved for a fresh control effect.",
    "With Blade Flurry talented, wait for two attackable enemies close together. Keep energy for Kick. If a nearby enemy must stay controlled, hold the extra strikes and work on one target.",
    "As the first target gets low, compare a finisher now with the remaining lifetime of a bleed. Keep your escape available until the last patrol is accounted for."],
  hunter:["Multi Shot","Freezing Trap","Volley",
    "Recall the pet for a corner pull. Lead the group around the corner before sending the pet back. Check whether a shot can reach the marked trap target.",
    "Use Multi-Shot on an uncontested cluster. Save Volley for a stable pack. When the tank is still running, keep attacking the priority target and reserve your ground effect.",
    "If an add runs toward you, lead it toward the pickup point. Recall a chasing pet before a fleeing enemy crosses into the next group. Verify the trap assignment again before resuming area damage."],
  paladin:["Consecration","Holy Light","Blessing Of Protection",
    "Choose a stopping point with an exit. Bring ranged enemies around a corner with line of sight. Check whether your chosen seal and aura fit the job you are doing now.",
    "If you have Consecration, place it where enemies will stand. Keep a moving pull on one target until the pack stops. Check your remaining mana before refreshing an area effect over a nearly dead pack.",
    "For healing duty, look at the tank’s next incoming hit before spending mana on damage. If you used an emergency blessing, check the enemy’s new target immediately."],
  priest:["Fade","Prayer Of Healing","Holy Nova",
    "Keep the tank in sight and check the party frames before the pull. Decide which players can benefit from the same group heal and which may need a separate cast.",
    "On several hurt allies compare Prayer of Healing with individual casts. A learned Holy Nova needs proximity. Never step into a frontal attack just to reach an extra target.",
    "In a damage role, spread Shadow Word: Pain only to enemies likely to live for its ticks. When an add turns to you, move it toward the tank and use Fade as needed. Check again when the effect ends."],
  warlock:["Rain Of Fire","Hellfire","Banish",
    "Keep your pet on the priority target. Count enemies with enough health to justify Corruption. Exclude the control mark. Check the tank’s first pickup before spreading effects.",
    "For a stationary group, place Rain of Fire after the tank stops. Compare the remaining channel with the time until movement. Hellfire adds personal danger, so settle your health and your escape route first.",
    "If a second wave arrives, drop the channel, call its direction and switch to the assigned target. Check available health before Life Tap and use a fresh target for long effects."],
  shaman:["Earthbind Totem","Magma Totem","Chain Lightning","Chain Heal",
    "Set the totem line where your group will finish the pull. Check that a damaging totem or a bouncing spell will leave the control target alone. Keep enough mana for your assigned stop or heal.",
    "Use Chain Lightning against a safe cluster. When the pack moves, compare the cost of replacing a totem with the remaining time in range. For healing, aim Chain Heal through hurt allies near one another.",
    "If one player is isolated, cover them directly. Recall or replace unsafe totems before leaving a corner. An active damage pulse can spoil control on the return trip."],
  druid:["Swipe","Hurricane","Tranquility",
    "In Bear Form, bring the enemies together before Swipe. Watch each target’s attention and keep the next pickup in view. A Cat attacking beside the tank should pick a single priority target if a control mark is nearby.",
    "With Hurricane learned, allow the pack to settle and place the ground effect clear of controlled enemies. Stop the channel to cover an emergency heal or avoid a moving hazard.",
    "If multiple allies are hurt, choose between early Rejuvenation on a moving player and a stationary group recovery. Before Tranquility check group coverage and whether you can stand still for the channel."]
};
export function tactics(g,book){
  const cls=g.character_class?.toLowerCase();
  if(!Object.hasOwn(packs,cls)||book.kind!=="class")return [];
  const path=g.url.toLowerCase(), type=g.content_type||"";
  if(/(?:^|[\/-])(?:bis|best-in-slot|professions|addons|tier-1|pvp-gear|stat-priority|class-quest|weapons?|enchants?|consumables?)(?:[/?-]|$)/.test(path))return [];
  const sections=[],raceChoice=/race|overview|class guide|leveling|talent|build/i.test(type)||path.includes("/classes/");
  if(raceChoice&&!book.sections.some(s=>s.columns?.includes("Race"))){
    const rows=races.filter(([id])=>Object.hasOwn(firstTen,id+"-"+cls)).map(([id,name,ability,use])=>{
      const starts=firstTen[id+"-"+cls];
      return [name,ability,use,starts["10"]?.join(", ")||"Check your class trainer"];
    });
    if(rows.length)sections.push({title:"Race choices for a "+g.character_class,steps:[
      "Start with the faction your group plays. Compare a control break you can use under pressure with a burst window you have to plan. Check character creation before committing to a faction. The last column is a training lead for your class, including quest unlocks where recorded.",
      "For a repeatable test, choose the same enemy and route on two pulls. On the second, delay the racial until the target is stable. Record the extra casts or attacks you actually finish, the damage you avoid and how long recovery takes. An immunity that prevents a death can save more time than a faster first pull."
    ],columns:["Race","When it helps","Play the window","Level 10 leads"],rows});
  }
  if(!/rotation|abilities|leveling|class guide|overview|playstyle|talents?|build/i.test(type)&&!path.includes("/classes/"))return sections;
  const line=packs[cls],spells=line.slice(0,-3);
  const rows=spells.map(name=>rankIndex[cls].find(r=>r[2]===name)).filter(Boolean)
    .map(([level,id,name,,gate])=>[name,level+" · #"+id,gate||"Check the trainer and spellbook"]);
  sections.push({title:"AoE rotation · when a second pack arrives",steps:[...line.slice(-3),
    "These are the earliest offers in the trainer index for the tools below. Talents, forms and quests can affect availability. Until a tool is available, work one marked enemy at a time and assign a separate player to stop the next dangerous cast."
  ],columns:["Tool","Level and spell ID","Training check"],rows});
  return sections;
}
