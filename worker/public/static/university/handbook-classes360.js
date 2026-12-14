// Original Olympus handbook, 13 December 2026. This builds the relevant parts
// of a class manual from our reviewed courses, practice notes and local facts.
// Visible rank totals are credited separately. Spend orders and prose are Olympus’s own.
import {training,bands,equipment,tier,firstTen,reference,rankIndex,materials,trees,candidates,armory} from "./handbook-classes360-data.js";
import {allocation,panelEvidence} from "./handbook-builds361.js";
import {effects} from "./handbook-effects361.js";
import {currentClassStep} from "./guide-class363.js";
import {updateEquipment} from "./handbook-instances360-equipment-updates.js";
import {guideClasses358} from "../guide-classes358.js";
import {specNotes359} from "../guide-specs359.js";

const section = (title,...steps) => ({title, steps});
const field = new Map(guideClasses358.filter(g=>g.category==="Classes").map(g=>[g.title,g]));
const raceNames = {
  "high-order-skyborne":"High Order Skyborne","windshaper-skyborne":"Windshaper Skyborne",
  human:"Human",dwarf:"Dwarf","night-elf":"Night Elf",gnome:"Gnome",orc:"Orc",troll:"Troll",tauren:"Tauren",undead:"Undead"
};
const starts = {
  warrior:["Rend","Charge","Battle Shout","In a short fight, try dropping Rend on the second enemy. Compare the bleed ticks you gave up with the damage and Rage you have available for the next pull.","Mining and Blacksmithing","ask for a weapon upgrade first, then price shield and armor replacements separately"],
  druid:["Wrath","Rejuvenation","Bear Form","Time the move between two targets with and without a form change. Include the mana you must keep to heal after the second kill.","Skinning and Leatherworking","compare leather for your current form with a second piece for healing or spell damage"],
  hunter:["Auto Shot","Hunter's Mark","Feed Pet","Try an approach that sends your pet around a corner and then one that keeps it on follow until the pack is in view. Choose the route with the shorter return and no extra pull.","Skinning and Leatherworking","check which armor types you can wear now before paying for a chest or leg upgrade"],
  mage:["Frostbolt","Fireball","Frost Nova","Measure the whole pull from the opening cast to the first moment you can repeat it. A slower opening that saves a drink or a second root often wins across the camp.","Tailoring and Enchanting","compare a crafted cloth upgrade with the cost of replacing an enchant on your current robe"],
  paladin:["Judgement","Holy Light","Holy Strike","Choose a Seal before you move in. Watch the Seal after Judgement and check how much mana remains if you heal before the next pull.","Mining and Blacksmithing","price a shield for tanking separately from a weapon for leveling and save Intellect pieces for healing"],
  priest:["Smite","Power Word: Shield","Renew","Try shielding before the pull and again only when you expect pushback. Count the uninterrupted casts and check the mana saved when a shield would have expired unused.","Tailoring and Enchanting","keep a healing outfit alongside your damage pieces before disenchanting spare cloth"],
  rogue:["Sinister Strike","Eviscerate","Stealth","Open from Stealth, count how many builders a normal target survives and compare a smaller finisher with waiting for one more point. Include the time spent creeping into position.","Skinning and Leatherworking","target a long-lived armor slot while you search for an appropriate main hand"],
  shaman:["Lightning Bolt","Earth Shock","Lightning Shield","Pull two enemies one after another into the same safe space. Count how often you reposition a totem and whether a different opening position would have saved the mana.","Herbalism and Alchemy","price mana support for healing or casting separately from the physical buffs for Enhancement"],
  warlock:["Corruption","Shadow Bolt","Life Tap","Finish one pull with a direct cast and the next by letting Corruption run. Check health and mana together before using Life Tap in a respawn area.","Tailoring and Enchanting","compare the robe you can make now against a dungeon alternative before committing rare cloth"]
};

// A separate decision for every role. The recovery action is the part to
// practice when ordinary target uptime, resource flow or positioning breaks.
const decisions = {
  "Balance Druid":["A forced move interrupts a Starfire","Read Eclipse as you land. With charge time remaining, finish the next safe Starfire. If the effect fell off, rebuild with Wrath. Casting Wrath twice by habit can waste an existing charge.","Compare Wrath casts with Starfires completed before each move."],
  "Feral Druid · Bear":["A second pack reaches the healer","Stay in bear form while you turn the first group away. Pick up the nearest loose enemy, call for control on the furthest and let it approach before you turn to build more threat.","Check which enemy first left you, what hit it and whether you had Rage for the pickup."],
  "Feral Druid · Cat":["The tank rotates your target","Follow the safe flank and use a builder that works from your new angle. Leave an existing bleed running while you move. Save the long finisher for a target with time to take its ticks.","Count failed positional attacks and ticks remaining when each enemy died."],
  "Restoration Druid":["Two allies drop as you start to move","Find the one who already has your Regrowth or Rejuvenation. If Swiftmend can cover them, use it on the move. Check the other ally’s next incoming hit before settling into a long cast.","Compare healing landed before the second hit with healing lost to overheal."],
  "Beast Mastery Hunter":["The target runs beyond your pet","Call the pet back before the chase crosses another pack. Stay planted for an Auto Shot when safe. Delay Summon Hawk if the target is about to disappear and keep its shared cooldown in mind.","Compare pet contact time with total time in combat and check how long each hawk could attack."],
  "Marksmanship Hunter":["Movement is due during Sniper Shot","Take a shot you can finish, move early and begin the long cast only from your next position. If extra range lets you finish the next sequence, move less on the return trip.","Count completed long casts and Auto Shots between identical movement calls."],
  "Survival Hunter":["A target steps out of your trap","Follow along the safe side, stay within the group’s assigned lane and use the mobility from Strider Kick when it connects. Spend a ready Mongoose Bite before chasing ranged damage.","Compare actual trap hits with traps laid and count ranged shots that locked out Strider Kick."],
  "Arcane Mage":["Your mana is low before a long stationary phase","Stop adding expensive Arcane Blast casts until the phase is close. Watch for a Missile Barrage opportunity and plan a channel where you can stand still. Save enough mana to keep casting through the final target.","Measure mana entering and leaving that phase, then vary the number of early Blast casts."],
  "Fire Mage":["A short add interrupts your Scorch upkeep","Read your remaining debuff time before switching. If the add will die in a few globals, finish it with direct damage. Return early enough to refresh your own stack on the boss.","Check how many full stacks expired while your target was still alive."],
  "Frost Mage":["A proc appears during an emergency move","Use an available Fingers of Frost opportunity with Ice Lance on the move. If the next pack needs control, keep Frost Nova available until the tank calls for it.","Count procs spent on a valid target and whether the root was available for the add."],
  "Holy Paladin":["The tank is safe while another party takes a burst","If the burst is predictable, place Light’s Vigil before it lands. Aim Holy Shock at the selected ally after damage, then turn back to the tank. If your instant is down, call for coverage before moving.","Look at how many injured party members received useful healing and when tank coverage resumed."],
  "Protection Paladin":["A caster stays outside Consecration","Keep your other targets facing away. Use cover to draw the caster in or request an interrupt. When the target enters range, check your Seal before Judgement to avoid spending the wrong effect.","Check the first target to lose threat and whether you had Seal of Fury active."],
  "Retribution Paladin":["A Seal switch overlaps a target change","Read the remaining Unsealed Wrath time. If you can reach your new target safely, switch and land the hit. Otherwise rebuild on the new target and avoid wasting several globals trying to preserve one short buff.","Count stored stacks spent before expiry and note Judgement refreshes on the primary target."],
  "Discipline Priest":["The first shield goes to the wrong target","Check whether the next player can be shielded. If a lethal hit is already landing, choose a heal that reaches them in time and ask the other healer to cover movement. Resume prevention on the next predictable hit.","Separate effective absorbs from unused shields and look at the timing of your first direct heal."],
  "Holy Priest":["The party splits after Prayer of Mending","Place the next Prayer on a player in the cluster about to take repeated hits. Cover a distant player directly instead of assuming the jump will reach. Return to a position with sight of the tank.","Count useful jumps and who had moved out of range before the next hit."],
  "Shadow Priest":["A mechanic arrives during Mind Flay","Move when required. Check Pain on the destination target before committing to a new channel. Resume from a position where the full channel can finish, especially with Improved Mind Flay.","Compare complete channels before and after moving the first cast earlier in the phase."],
  "Assassination Rogue":["Your second builder could waste a point","Check poison coverage, current points and whether an extra Seal Fate point would fit. If you can already finish the target, spend now. Carry spare Energy into the next approach.","Count extra points lost at the cap and how often Mutilate landed before poison applied."],
  "Combat Rogue":["A controlled enemy enters cleave range","Hold Blade Flurry until the tank has separated it or releases control. Keep Slice and Dice active on the primary target while you wait and leave Energy to interrupt.","Compare useful cleave time against the time two legal targets were actually adjacent."],
  "Subtlety Rogue":["The target is about to become immune","Check remaining bleed durations before spending on Rupture. Spend existing opportunities while damage can land, then save a clean opener for the next available enemy.","Inspect the overlap of Hemorrhage, Garrote, Rupture and Death Mark on the intended target."],
  "Elemental Shaman":["A controlled enemy approaches your chain target","Return to Lightning Bolt until the group separates. Save the extra mana for a pack where each bounce is safe. Check Flame Shock on the target you expect to survive longest.","Compare targets struck per Chain Lightning with the number of eligible enemies."],
  "Enhancement Shaman":["A Stormstrike window overlaps an interrupt","Keep your assigned interrupt available. Check Maelstrom Weapon stacks before standing still to cast, then choose the safe Lightning spell for the number of targets left.","Look for unused stacks that expired and Shock casts that left you without the assigned interrupt."],
  "Restoration Shaman":["A Riptide target takes immediate burst damage","Start a direct heal if the next tick would arrive too late. If several allies are hurt and close enough, start Chain Heal on an injured Riptide target. Communicate a low-mana call before the next burst.","Identify the first useful heal after the hit and how many Chain Heal bounces actually landed."],
  "Affliction Warlock":["A new target appears halfway through Wrack","Check the priority call. If you must switch, end the channel, use a direct cast for a short target and inspect Corruption and your Bane on return. Rebuild anything that expired before the next Wrack.","Compare full Wrack ticks while all intended effects were active with time spent refreshing early."],
  "Demonology Warlock":["A pet swap leaves a new target unmarked","Send the demon only after checking the path. Apply Demonic Brand if talented when it can spend the attacks. If the enemy is nearly dead, finish it yourself and position the demon for the next one.","Count marked attacks consumed before the mark fell off, plus pet travel time."],
  "Destruction Warlock":["Conflagrate removes Immolate","Read the target debuff before queuing Incinerate. Refresh Immolate if the enemy will live long enough. Use direct damage on a dying target, and avoid transferring damage to a controlled enemy.","Check each Incinerate against the actual Immolate window at impact."],
  "Arms Warrior":["Rage is low as Mortal Strike becomes ready","Skip an optional Heroic Strike. Check for Overpower while the next swing lands and resume the core attack before committing to another Rage dump.","Count delayed Mortal Strikes after a queued swing and check whether Rend was running."],
  "Fury Warrior":["A burst window overlaps incoming damage","Confirm melee can stay in and healers can cover the increased risk before Death Wish. If you must move, save the cooldown for the next sustained contact window and spend conservatively on the approach.","Compare Bloodthirst uses during uninterrupted contact and extra damage taken under Death Wish."],
  "Protection Warrior":["An add enters behind your shield","Move to face it while keeping the boss pointed away from the party. Pick the loose enemy up and spread threat before spending on the main target again. Ask for an interrupt if the add stays back.","Check how long each add targeted someone else and which available ability could have reached it."]
};


const slotLabel = {Back:"Cloak", MainHand:"Main hand", SecondaryHand:"Off hand", TwoHand:"Two-handed", Finger:"Ring"};
const statLabel = {sta:"Stamina",str:"Strength",int:"Intellect",spi:"Spirit",agi:"Agility",ap:"attack power",
  dps:"weapon DPS",damageDone:"spell damage",mp5:"mana per 5 sec",heal:"healing",armor:"armor",rap:"ranged attack power",defense:"Defense",dodge:"dodge"};
function describe(id) {
  const [name,req,source,who,where,stats] = equipment[id];
  const craft=armory[id]?.[2]==="profession"&&armory[id][7];
  const path = source==="profession" ? "crafted with "+who :
    (source==="questName" ? "reward from "+who : who)+(where ? " in "+where : "");
  const values=Object.entries(stats).filter(([k])=>statLabel[k]).map(([k,v])=>v+" "+statLabel[k]);
  return name+" (#"+id+(req ? ", req. "+req : "")+") · "+path+(craft?" "+craft[1]+" (spell #"+craft[2]+")"+
    (craft[3].length?" using "+craft[3].map(([n,label])=>n+" × "+label).join(", "):""):"")+" · "+values.join(", ");
}
const phases={
  20:"Prioritize a reliable attack or a resource upgrade. Compare the time to complete one local reward quest with the walk back to an earlier dungeon. A higher required level can make a good find a bank item for several sessions.",
  30:"Buy the next core spell or ability ranks before committing to expensive materials. Fill the largest gap with a quest or dungeon reward. If upgrading changes your weapon type, test your usual abilities on a safe enemy first.",
  40:"Check armor training before comparing a new armor type. Measure a full pack and recovery, then a longer boss fight with the same group. Keep an older mana or stamina piece if the newer item only wins on short pulls.",
  50:"Put the longest quests in a separate group from quick drops. Take the quest path when its instance objectives overlap, then reassess the remaining slots before paying for a craft. Reserve bag space for an alternate role.",
  60:"Build one dependable set with reachable drops, quests and crafts before chasing small gains. Keep alternate pieces for fights where survival, resource supply or accuracy changes your priorities. Compare any raid drops against the entire outfit."
};
function kit(s,level,full) {
  const options=bands[s.classId+"-"+s.gear+"-"+level];
  const slots=["MainHand","SecondaryHand","TwoHand","Ranged","Head","Shoulder","Chest","Legs","Hands","Feet",
    "Back","Waist","Wrist","Finger","Neck","Trinket"];
  const steps=slots.filter(k=>options[k]).slice(0,full?slots.length:4).map(k=>
    (slotLabel[k]||k)+" — "+options[k].slice(0,full?2:1).map(describe).join(". Alternative · ")+".");
  return section(s.name+" · level "+level+" equipment",phases[level],...steps);
}
function compareKits(s,level) {
  const picks=bands[s.classId+"-"+s.gear+"-"+level];
  const pairs=Object.entries(picks).filter(([,ids])=>ids.length===2);
  const lines=[];
  for(const [slot,[a,b]] of pairs) {
    const [left,,,,,l]=equipment[a], [right,,,,,r]=equipment[b];
    const delta=Object.keys(statLabel).filter(k=>Number.isFinite(l[k]) && Number.isFinite(r[k]) && l[k]!==r[k])
      .map(k=>{ const d=Number((r[k]-l[k]).toFixed(2)); return (d>0?"+":"")+d+" "+statLabel[k]; });
    if(delta.length) lines.push((slotLabel[slot]||slot)+" · switching from "+left+" to "+right+" changes "+delta.join(", ")+".");
    if(lines.length>=4) break;
  }
  return section(s.name+" · compare two drops",
    "These differences cover only stats recorded on both items. Inspect each tooltip for missing attributes, effects, set requirements and sockets before making a trade.",
    ...lines, ...s.field.sections[2].steps);
}

function model(classId,raw,bear=false,tank=false) {
  const id=raw==="feral"?"feral-combat":raw;
  const ref=training[classId].specs[id];
  const gear=bear?"bear":tank?"enhancement_tank":id==="feral-combat"?"feral":id.replaceAll("-","_");
  const name=ref.name.replace(" Combat","")+" "+classId[0].toUpperCase()+classId.slice(1)+
    (bear?" · Bear":id==="feral-combat"?" · Cat":"");
  const page=field.get(name);
  return {name,gear,classId,ref,field:page,id,role:tank?"Tank":page.tags.find(t=>/DPS|Tank|Healer/.test(t))};
}

function plans(s,maxLevel,pvp) {
  const profiles=training[s.classId].plans.filter(p=>p.spec===s.id);
  const levelProfile=profiles.find(p=>p.level===30);
  const finalProfile=profiles.find(p=>p.context==="pvp"&&pvp) ||
    profiles.find(p=>p.context==="dungeon"&&s.gear==="bear"&&p.level===60) ||
    profiles.find(p=>p.context==="raid");
  const selected=maxLevel<=30&&levelProfile?levelProfile:finalProfile;
  const list=[];
  let level=10, current="", points=[];
  const flush=()=>{if(points.length) list.push(current+" · "+points.join(", ")+".");points=[];};
  for(const [tree,name,rank,cap] of selected.order) {
    if(level>maxLevel) break;
    const spend=Math.min(rank,maxLevel-level+1);
    if(tree!==current||points.length===4) flush();
    current=tree;
    points.push((spend===1?"Level "+level:"Levels "+level+"–"+(level+spend-1))+" "+name+" "+spend+"/"+cap);
    level+=spend;
  }
  flush();
  const title=s.name+" · "+(maxLevel-9)+" points by level "+maxLevel;
  const intro=(selected.level===maxLevel ?
    "Olympus "+selected.context+" preset · "+selected.split.join("/")+" in calculator tree order.":
    "A partial spending path toward the Olympus level "+selected.level+" "+selected.context+" preset.")+
    " Each range spends one point per level. Ranks show the result after that range, independently of other examples. If following an earlier plan, compare your current ranks before changing paths.";
  return section(title,intro,...list);
}

function dress(s) {
  const caster=s.role==="Ranged DPS"&&s.classId!=="hunter", healer=s.role==="Healer";
  const band=s.role==="Tank" ? [
    "Compare Enchant Bracer – Deflection (+7 Defense) with Greater Stamina (+7 Stamina). For a shield set, Enchant Shield – Greater Stamina adds 9 Stamina.",
    "Enchant Chest – Major Stamina adds 10 Stamina. On boots compare Greater Stamina (+7) against Agility (+5). Track the lowest health just before a large heal and check your threat after the pull."
  ]:caster||healer ? [
    "For a larger mana pool, price Greater Intellect on bracers (+7 Intellect) and Superior Intellect on chest (+8). The same two slots can instead carry Superior Spirit (+9) and Stats (+3 to all stats).",
    healer?"Consider Spirit (+5) on boots if regeneration matters, or Greater Stamina (+7) if movement damage often forces self-heals. Measure mana at the final required heal.":"Try Minor Haste on gloves (+1% attack and casting speed). Compare casts completed between mechanics. If a defensive upgrade keeps you alive for another cycle, take it first."
  ]:[
    "Compare Greater Agility (+7) and Greater Strength (+7) on bracers. Use the attack type you actually spend time on. For a ranged Hunter start with Agility.",
    "Compare Greater Agility on gloves (+10) with Minor Haste (+1% attack and casting speed). For boots, Agility adds 5 and Greater Stamina adds 7 Stamina. Recheck all bonuses after swapping to the set you plan to raid in."
  ];
  return section(s.name+" · enchant decisions",
    "These are alternatives from the local formula list. Check the minimum item level, usable slots, bind rules and available formula with your enchanter. Keep an inexpensive piece unenchanted if the next quest will replace it.",
    ...band,"Use a cheap run to check your regular weapon effect, temporary coating and permanent enchant together. Re-open the equipment panel after death and after changing weapons before consuming a second application.");
}

function workshop(cls,s) {
  const [attack,second,third,,pair,reason]=starts[cls];
  return section("Trade choices for "+(s?.name||cls[0].toUpperCase()+cls.slice(1)),
    "For self-supply, try "+pair+" and "+reason+". Check for a suitable recipe at your next trainer stop, then reserve the ingredients for that one craft before grinding skill.",
    "If your group already makes those pieces, compare Herbalism and Alchemy for repeat consumables. Put the cost of a complete night beside the value of the herbs you gather in that time. Count a camp setup and travel as part of the batch.",
    "For utility, consider Mining with Engineering. Review the device’s restrictions in your chosen content and test a failure on a harmless pull. Keep the ordinary response to a bad pull accessible when a device is unavailable.",
    "Take three comparable pulls with your current supplies. Record the first time you had to stop to recover after using "+attack+", "+second+" or "+third+". Choose the trade that fixes that recurring expense first.");
}

function mageThirty361(s){
  const actions={
    arcane:[
      "The 21-point path takes Arcane Blast at 25 and Arcane Wrath at 30. Check Arcane Blast #1239696 at 30 after the talent. Budget 62 silver for it plus 43 silver for Counterspell #2139 if still missing. The pair costs 1 gold 5 silver before discounts.",
      "Start with room to finish a long cast. Build one Blast stack, compare the cost of the next cast with your reserve and fit Arcane Wrath into a stationary window. On a short add, use a cheaper learned spell instead of committing to four stacks. Recheck mana before channeling Arcane Missiles.",
      "Practice once with the next wave arriving early. Stop adding stacks while you can still afford a control spell. Measure the time until you are ready for the next wave, including Evocation or drinking."
    ],
    fire:[
      "The 21-point path takes Pyroblast at 24 and Heating Up at 27. Fireball #8401 and Pyroblast #12522 cost 62 silver each at 30. Set aside 1 gold 24 silver for both after learning #8400 and #12505. The Pyroblast rank also requires its talent.",
      "When starting from safety, open with Pyroblast if the target will live long enough. Follow with Fireball. Watch Heating Up before deciding whether to spend Fire Blast. Keep a quick cast for movement and avoid leaving damage on a target your group must control.",
      "This preset spends no points in Improved Scorch. Do not spend five casts chasing that debuff. If your own path includes it, check the actual stacks and remaining target lifetime before refreshing."
    ],
    frost:[
      "The 21-point path takes Ice Lance at 26, Ice Block at 27 and finishes Shatter at 30. Check Frostbolt #8406 at 26 after #7322 and Ice Lance #400640 at 28 after the talent. Their 48 and 55 silver list prices total 1 gold 3 silver.",
      "Pull with Frostbolt. Check whether Frostbite actually rooted the enemy before choosing Ice Lance. For a resistant target keep casting Frostbolt while there is room. Save Frost Nova for a safe position away from allies who could be hit by the rooted enemy.",
      "This path has one point in Improved Blizzard. Try it on a small grouped pack with a clear escape lane. Keep single-target spells ready for an enemy that escapes the slow. Do not assume Fingers of Frost or Cold Snap is available from this preset."
    ]
  };
  return section(s.name+" · play the level 30 preset",...actions[s.id],
    "For an interrupt assignment, check Counterspell at 24 before the run. Test range on the first caster and keep the button separate from damage. If you miss, call for backup immediately. Check Polymorph again before placing any area spell.");
}

function interfaceGuide(s) {
  const [a,b,c]=starts[s.classId], [cue,action]=decisions[s.name];
  const [ability,aim]={
    mage:["Polymorph","harm"],warrior:["Charge","harm"],hunter:["Hunter's Mark","harm"],
    warlock:["Fear","harm"],rogue:["Kick","harm"],priest:["Renew","help"],
    shaman:["Healing Wave","help"],druid:["Rejuvenation","help"],paladin:["Holy Light","help"]
  }[s.classId];
  return section("Set up "+s.name+" controls",
    "Put "+a+" and "+b+" on reachable keys, then bind "+c+" separately. Place your main resource directly under the cast bar and the target’s important effects beside it. Keep each frequently used response reachable while strafing in both directions.",
    "Create a character-specific macro for one learned ability. Use the first line “#showtooltip "+a+"” and a separate second line “/cast "+a+"”. Use the localized spellbook name and a compatible target. Try it beside the regular action button before replacing a binding.",
    "If the button stays dark, verify the spell is learned and usable in this form, stance or equipment set. Return the original button to the bar to isolate the problem. Avoid automatic spell sequences when the next action depends on a proc, a target change or an interrupt.",
    "To keep your current target while acting on another unit, make a separate mouseover button. First line “#showtooltip "+ability+"”. Second line “/cast [@mouseover,"+aim+",nodead] "+ability+"”. Only use it after learning the spell. This version deliberately has no target fallback.",
    (aim==="help"?"Hover an injured ally’s party frame while keeping an enemy selected. Check that the heal reaches the intended ally.":"Choose a safe practice target away from other players. Check target type, range and stance."+(s.classId==="warlock"?" Fear can send a target into another pack.":""))+" Then move the pointer off the unit. A second press over empty space should do nothing. If it fires at the current target, check for an extra empty bracket pair.",
    ...(s.classId==="mage"?["For a fixed control assignment, set the marked enemy as focus and use “/cast [@focus,harm,nodead] Polymorph” on a separate key. A missing focus should leave your damage target alone. Check the focus debuff and whether a nearby area spell could break it before refreshing."]:[]),
    "Add one cue for this problem — "+cue.toLowerCase()+". "+action,
    "Keep the default combat log available. After a short pull, compare the actions it records with the alerts you saw. Hide duplicate alerts and keep the clearest cue for the next attempt.");
}


const firstPull = {
  druid:"Cast Wrath from a clear approach and watch the target close. Leave enough mana for Healing Touch after the kill. Once Moonfire is trained, try a long target where it has time to tick. At ten, check for the form quest before assuming the bear buttons are ready.",
  warrior:"Start with Battle Shout and an ordinary swing. Watch your Rage before queuing Heroic Strike. Once you learn Charge, sight the patrol first, then try a pull with and without spending Rage on that first swing.",
  mage:"Check your armor buff, cast Fireball at range and move before a second target can join. After learning Frostbolt, try opening with its slow. Use a quiet moment between packs to prepare water and put it on a spare key.",
  hunter:"Pick a lane long enough for Auto Shot to fire before the enemy closes. Use Raptor Strike if it reaches melee. Check your ammunition supply on each trip through town. The pet controls come later in your class training.",
  rogue:"Stay away from the second enemy and alternate a builder with Eviscerate. Spend early if one more builder would kill the target. Once you can approach in Stealth, use the extra time to see where the next patrol turns.",
  priest:"Open with Smite on a target clear of the camp. Heal yourself between fights. Once Shadow Word: Pain is trained, compare a target that dies after one tick with a tougher enemy where the effect runs its course.",
  shaman:"Start at range with Lightning Bolt, finish with the attack your equipped weapon supports and keep mana for a heal. When your trainer opens the first totem quest, keep the resulting item in your bag and test one placement before moving on.",
  warlock:"Check Demon Skin before the first cast. Apply Immolate on a durable target and follow with Shadow Bolt. Once you have your imp, give it a return key and practice calling it back before it reaches a second camp.",
  paladin:"Confirm the active Seal, let your weapon connect and use a direct heal between pulls. As soon as Judgement appears in the spellbook, check that the intended Seal is active before testing it. Keep enough mana for one emergency heal."
};
const racial = {
  human:"Inspect Ruthless and The Human Spirit in the spellbook. Record critical events over several pulls. Keep Spirit and out-of-combat recovery separate from burst comparisons.",
  dwarf:"Read Artisan’s Precision before comparing gear for hit. Keep the target level fixed so a higher-level enemy does not distort the test.",
  "night-elf":"Use the route from the trainer to the first camp to learn the movement and avoidance effects currently listed under Quickness. Keep a safe retreat available even if the character panel shows extra avoidance.",
  gnome:"Time Eureka! with a sequence of direct abilities. Resist opening it while you travel or while only periodic effects are running.",
  "high-order-skyborne":"Read Wind-Blessed before comparing your timings with a different race. Keep the racial effect separate from any temporary bonus visible on the island.",
  "windshaper-skyborne":"Check Wind Blessed in your current spellbook. Record your attack or cast speed before any outside buffs, then repeat the same sequence after the next trainer visit.",
  orc:"Check Savage before deciding how much critical strike the first gear swap actually gives you. Compare the character panel on both outfits with the same buffs.",
  tauren:"Check Endurance against your current health total. Compare the size of an ordinary enemy hit with your remaining health before pulling another.",
  troll:"Watch the health bar between pulls to see how much recovery Regeneration gives you. Separate beasts from other targets when comparing damage in a camp.",
  undead:"Check the active racial abilities on your own action bar before leaving the first camp. Keep the usual class recovery ready while testing any target or corpse requirement."
};
function early(cls,race) {
  const name=raceNames[race]+" "+cls[0].toUpperCase()+cls.slice(1);
  const levels=firstTen[race+"-"+cls];
  return [
    section(name+" · opening route",
      "Accept the starting camp’s nearby objectives together. Find your class trainer before leaving the first settlement, then finish a short loop close enough to return with your first training money.",
      firstPull[cls],racial[race],
      "Set your return point where banking, training and the next quest turn-ins meet. Leave room for a class quest reward. If a spell is missing after a turn-in, check both trainer tabs and the active spell rank before walking back."),
    section("Trainer and quest milestones",
      "The indexed level marks a training stop. Repeated names can represent later ranks. A local class quest label marks an unlock to confirm with your own trainer. Follow the offer for your race and faction.",
      ...Object.entries(levels).map(([level,names])=>"Level "+level+" · "+names.join(", ")+"."),
      "At level 10, check the character’s class quest before spending the first talent point. Practice the new buttons at the edge of the camp before committing to a group role.")
  ];
}

function raidSets(cls) {
  const db=tier[cls], by=["Onyxia","Kathris the Haunted","The Wild King",null,null,"Tracker Stillwind"];
  return [
    section("Tier 1 · collect the right token",
      "Read the last word of the token name first. Match the slot and the role you actually plan to play before spending it. Confirm the current loot allocation in the Olympus raid channel.",
      ...db.tokens.map(([id,name],n)=>name+" (#"+id+") · "+(by[n]?"DungeonJournal lists "+by[n]+".":"This slot has no confirmed boss in the local raid table.")),
      "Plan the helm separately from the Hyjal pieces. On the lake route, check the Kathris stop for shoulders. On the snow route, check Tracker Stillwind for boots. Confirm your raid ID and intended route with the organizer."),
    ...db.sets.map(([name,role,pieces])=>section(name+(role?" · "+role:""),
      ...pieces.map((piece,k)=>db.tokens[k][1]+" → "+piece+"."),
      "Keep the old item until you can compare your full equipped set. If one replacement drops a bonus, try changing a second slot before evaluating either piece. Read the current set counter on the equipped tooltip before enchanting."))];
}

function raidWork(s) {
  const role=s.role;
  const moves=role==="Healer" ?
    ["At Bandalar, position so the marked runner stays in range without crossing the raid. Confirm who can remove roots and which healer keeps the tank covered if that player has to move.",
     "At the Wild King, move early for the rhino lane, then keep an instant available for a displaced ally. Tell the other healer when you lose sight of the active tank."] :
    role==="Tank" ?
    ["At Bandalar, choose a pickup location where incoming treants do not pass through the healers. Call the moment threat settles so the group can start area damage.",
     "At the Wild King, identify a second tank before the raven fear. During a handoff, hold your direction until the incoming tank has control. Leave the charge lane open on rhino."] :
    role==="Melee DPS" ?
    ["At Bandalar, keep an exit from the melee group. If a treant turns to a healer, help bring it toward the pickup point before starting cleave.",
     "At the Wild King, check the next form before committing to a long burst. Leave the charge lane first. Switch to a reachable spirit when called and resume from the safe flank."] :
    ["At Bandalar, spread far enough to keep the marked runner’s route clear. Move with the group before starting another long attack. Hold area damage until the treants are together.",
     "At the Wild King, watch the far side for an unclaimed spirit. Call it early, switch immediately when assigned and leave enough room to move off the rhino lane."];
  return section(s.name+" · Hyjal practice",...moves,"At Kathris, confirm the Shriek interrupt order. If your role covers a gap, mark the next player in the order and call a miss immediately. These exercises leave actual assignments with the raid lead.");
}

function extra(g) {
  if(/shexing/.test(g.url)) return section("Snake appearance · assemble the five Fang pieces",
    "In Wailing Caverns, check the party’s interest in the Embrace of the Viper set before starting. Reserve separate bag slots for Armor of the Fang (#6473), Leggings (#10410), Footpads (#10411), Belt (#10412) and Gloves (#10413).",
    "Compare each piece against the set counter, then equip the complete set outside combat. Check available forms and the appearance list before banking anything. Keep your normal combat gear ready and distinguish an appearance change from a learned form.");
  if(/zhandou-fashi/.test(g.url)) return section("Coldflame Saber · Shadowfang Keep",
    "The ForeverAtlas entry for Baron Silverlaine names Blade of Silverlaine (#273637). Look for the base sword first. The local table pairs it with Scroll of the Saber (#277490).",
    "Read the scroll’s target and binding restrictions before using it on the blade. Check for Coldflame Saber (#276631), item level 29 and required level 21 in the atlas. Keep the unmodified blade until the scroll and result match.",
    "Check your character for Comprehension and sword proficiency. On an isolated enemy, compare a spell-only sequence with one that keeps the weapon in contact, including damage taken and interrupted casts.");
  if(/shaman-tank/.test(g.url)) return section("Holding the pack as a Shaman",
    "Read Spirit Weapons first. Its threat modifier changes direction when Rockbiter is active. Verify the main-hand imbue and shield before approaching, and have another player cover a distant interrupt.",
    "Bring one enemy behind a corner, watch who it targets after the first heal and add enemies only once that opening is steady. Keep the pack in front and protect your mana supply. A damage setup can leave you short of resources for a pickup.",
    "Call a retreat if an enemy ignores you and no safe pickup remains. Confirm current taunt and mitigation options before accepting a main tank assignment.");
  if(/hunter-pet|lieren-chongwu/.test(g.url)) return section("Select and train a companion",
    "After your taming quest, keep a stable slot free before trying another family. Check each target’s tame eligibility and food type before the trip. Leave an existing pet safely stabled while testing another.",
    "Clear a path between you and the tame target. Ask the party to stop attacking and avoid damage over time on it. After the tame, check happiness, feeding and which family ability appears on the pet bar.",
    "For solo play, compare how reliably each companion holds one enemy through your second shot. For a dungeon, practice turning off unwanted threat actions, returning the pet before a jump and waiting on passive until the tank has reached the next group.",
    "Try both pets on the same target. Count time in contact, failed movement, extra pulls, food used and the number of times the family ability changed the outcome.");
  return null;
}


const numberFrom=(g)=>Number(g.url.match(/(?:\/|level-)(20|30|40|50|60)(?:\/|$|-)/i)?.[1]||60);
const sourceSnapshot="Olympus class courses and presets · Talents Forever snapshot 1.60.1.70755, 10 November 2026 · CC BY 4.0, allocation order adapted by Olympus";
const gearNote="GearQuest Forever 1.4.8 · local item, stat and enchant records · Olympus selection";
const atlasNote="ForeverAtlas 1.36.1 · item index and instance tables";
const tiersNote="DungeonJournal 3.0.8 · TierSets.lua and Raids.lua";
const roleCaption={Healer:"healing", Tank:"tanking", "Ranged DPS":"ranged damage", "Melee DPS":"melee damage"};
function header(s) {
  const [cue,answer,measure]=decisions[s.name];
  return section(s.name+" · "+roleCaption[s.role],s.field.summary,...s.field.sections[1].steps,
    cue+". "+answer,measure);
}
function practice(s){
  const [cue,answer,measure]=decisions[s.name];
  return section(s.name+" · "+cue,answer,measure);
}

export function classGuide(g,detail) {
  const cls=g.character_class?.toLowerCase();
  if(!Object.hasOwn(training,cls)||g.url.includes("/dungeon-quest-chains/")||g.url.includes("/roguesdiary/tier-lists/")) return null;
  const course=training[cls], name=g.character_class;
  const path=g.url.toLowerCase().split("?")[0];
  // Editions of the same class page were variously indexed as gear or class.
  // Give each edition the full leveling, talent and item route.
  const topic=/^https:\/\/theforeverera\.com\/[^/]+\/guides\/classes\/[a-z-]+\/?$/.test(path)?
    "Talents | Leveling | Gear":g.content_type;
  const race=Object.keys(raceNames).find(k=>path.endsWith("/guide/"+k+"-"+cls));
  const raceChoice=/\/guides\/race\/|-races\/|races-and-professions/.test(path)||topic.includes("Races");
  const tierOne=path.includes("-tier-1-set");
  const raid=topic==="Raids" || path.includes("/raids/class/");
  const equipmentFocus=/Best in slot|Gear|Stat priority/.test(topic)||/\/bis[/-]/.test(path);
  const short=/\/level-[23]0-|\/bis\/.+\/[2345]0\/|lvl-30$/.test(path);
  const target=path.endsWith("lvl-30")?30:numberFrom(g);
  const profession=topic.includes("Professions"), enchants=topic.includes("Enchants");
  const pvp=topic.includes("PvP")||path.includes("pvp");
  const macros=topic.includes("Interface")||path.includes("macro");
  const leveling=topic.includes("Leveling")||topic.startsWith("Level ")||/levell?ing|1-60|lvl-30$/.test(path);
  const classQuest=/Quests|quests|forms|quest-chain|maoxing|shexing/.test(topic+" "+path);
  const tank=path.includes("shaman-tank");
  const hybrid=path.includes("hybrid-guide")||/shockadin/i.test(g.title||"");
  const loose=path.includes("/profile/")||g.url.includes("activeVariantId")||hybrid||tank;
  let keys=g.specialization?.split(/ ?[|/] ?/).map(t=>t.toLowerCase().replaceAll(" ","-").replace(/^feral$/,"feral-combat"))||[];
  if(tank)keys=["enhancement"];
  if(path.includes("moonglow-druid"))keys=["balance","restoration"];
  if(path.includes("stormcaller-shaman"))keys=["elemental","enhancement"];
  if(path.includes("wavebreaker-shaman"))keys=["enhancement","restoration"];
  if(/shexing|maoxing/.test(path))keys=["feral-combat"];
  if(/lieren-chongwu|hunter-pet/.test(path))keys=["beast-mastery"];
  keys=keys.filter(key=>Object.hasOwn(course.specs,key));
  const whole=!keys.length;
  if(whole)keys=Object.keys(course.specs);
  const specs=keys.flatMap(key=>{
    if(key!=="feral-combat") return [model(cls,key,false,tank)];
    if(!path.includes("dps-and-tank")){
      if(/bear|tank/.test(path)) return [model(cls,key,true)];
      if(/dps|cat-|maoxing|shexing/.test(path)) return [model(cls,key)];
    }
    return [model(cls,key),model(cls,key,true)];
  });
  const sections=[],basis=[sourceSnapshot],gaps=[];
  if(raceChoice||topic.includes("Races"))basis.push("https://www.method.gg/wow-forever/all-new-racial-abilities-in-world-of-warcraft-forever");
  if(cls==="mage"&&macros)basis.push("https://www.method.gg/wow-forever/class-guides/arcane-mage/interface-addons-and-macros");
  const lesson=(lines,where,prefix="",specId="")=>{
    for(const [key,title,steps] of lines) if(where(key,title)) {
      const slug="class/"+cls+"/"+specId;
      sections.push(section(prefix+title,...steps.map(text=>currentClassStep(slug,text))));
    }
  };
  const classLesson=pattern=>lesson(course.lessons,(_,title)=>pattern.test(title));
  const specLesson=(s,pattern)=>lesson(s.ref.lessons,(key,title)=>pattern.test(key+" "+title),s.name+" · ",s.id);
  const first=specs[0];
  const category= (race ? raceNames[race]+" "+name+" · first ten levels" :
    (whole?name:tank?"Shaman tank":specs.map(s=>s.name).join(" / "))+" · "+
    (tierOne?"Tier 1 token route":raceChoice?"race and trade choices":raid?"raid assignments and equipment":
      path.includes("/quest-chain/")?path.split("/").at(-1).replaceAll("-"," "):
      path.includes("-pvp-gear")?"Premier PvP purchases and upgrades":equipmentFocus?"equipment and stats at "+target:topic.replaceAll(" | "," and ")));
  if(race){
    sections.push(...early(cls,race));
    basis.push("ForeverDB · indexed trainer and class quest milestones for "+raceNames[race]+" "+name,
      "Olympus character calculator · racial identifiers in 1.60.1.70450, check current effects in your spellbook");
    sections.push(section("Choose your first point",...specs.map(s=>{
      const path=plans(s,10,false).steps[1];
      return s.field.summary+" "+path;
    })));
  }
  if(raceChoice){
    classLesson(/race|Racials|Dwarf/);
    const options=Object.keys(raceNames).filter(k=>firstTen[k+"-"+cls]);
    sections.push(section(name+" · compare starting choices",
      "Choose a faction and starting party before specializing. These entries use the local race and class combinations. Check the current creation screen for any unlock requirements.",
      ...options.map(k=>raceNames[k]+" — "+racial[k]+" The opening trainer list includes "+firstTen[k+"-"+cls]["1"].join(", ")+".")
    ));
    sections.push(grid360("Starting spells and class quest differences",[
      "Compare the level 10 column before planning a shared leveling route. A local class quest label marks a stop to investigate with that race’s starting trainer. Different quest IDs for the same skill can send party members to different places. Resolve those stops before grouping for a longer trip.",
      "If your trainer does not offer a listed spell, compare the exact race on this row, the skill already in your book and the previous quest in your log. The first ten levels include starting abilities, trainer purchases and class rewards. A name repeated across races can hide a different quest requirement."
    ],["Race","Levels 2–5","Levels 6–9","Level 10 and quests"],
      options.map(k=>[raceNames[k],...[ [2,5],[6,9],[10,10] ].map(([lo,hi])=>Object.entries(firstTen[k+"-"+cls])
        .filter(([lvl])=>Number(lvl)>=lo&&Number(lvl)<=hi)
        .map(([lvl,labels])=>"Level "+lvl+" · "+labels.join(", ")).join(" / ")||"Check class trainer")])));
    basis.push("ForeverDB · indexed class milestones","Olympus character calculator · racial identifiers in 1.60.1.70450");
  }
  const specific=extra(g);
  if(specific){
    sections.push(specific);
    if(/shexing|zhandou-fashi/.test(path)){
      basis.push(atlasNote);
      gaps.push("The item references are available. The final appearance or ability unlock still needs a client check.");
    }
    if(cls==="hunter"){
      sections.push(...pets361());
      basis.push("https://www.icy-veins.com/wow-forever/hunter-pets-guide");
      gaps.push("The family and training tables cover nineteen companions. Exact tame locations for each rank still require confirmation.");
    }
  }
  if(classQuest||race||leveling||specific){
    classLesson(/quest|totem|Your pet|Spells you learn/i);
  }
  if(profession||raceChoice){
    sections.push(workshop(cls,whole?null:first));
    sections.push(...craftTargets360(specs));
    basis.push(gearNote);
  }
  if(raceChoice){
    sections.push(travel360(name));
    basis.push(trainingBasis);
  }
  if(tierOne||raid) {
    sections.push(...raidSets(cls));
    basis.push(tiersNote,atlasNote);
    if(tierOne){
      sections.unshift(...tierRoute361(cls));
      basis.push("https://www.icy-veins.com/wow-forever/tier-1-sets");
      basis.push(g.url);
      gaps.push("The hand and leg quests are known. No confirmed boss drops for those two tokens were found. The bonus table covers the named set variant.");
    }
  }
  if(whole||raid||hybrid||leveling)classLesson(/What Forever changes|Mana economy/);
  if(!race&&(!whole||(!tierOne&&!classQuest&&!raceChoice&&!profession))){
    sections.push(section(name+" · before you train",firstPull[cls],starts[cls][3],
      "Use only the actions you have learned. The later examples assume access to the named talents and spells. Where a current tooltip differs from this snapshot, follow the current spellbook."));
  }
  const indexed=new Set([...(detail.games||[]).filter(row=>row[0]==="item").map(row=>Number(row[1])),
    ...(g.matches||[]).filter(row=>row[1]==="item").map(row=>Number(row[2]))]);
  const pre=/pre[ -]?raid/i.test(path+" "+(g.title||""));
  const variants=loose?hybrids361(g,cls):[];
  const observed=allocation(g);
  if(observed){
    sections.unshift(...observed,...variants);
    basis.push(g.url);
    if(panelEvidence(g)==="uncertain")gaps.push("The requested talent tab could not be matched to the displayed build. The default allocation is shown for comparison.");
  }else if(loose){
    sections.unshift(...variants);
    const conflict={
      c7d5862a2a01:"The 31/16/4 grid spends only eight points before the third Beast Mastery row. Ten are needed. Use the legal Olympus order below before investing in pet movement or damage.",
      bfdce5927184:"The displayed 31/20/0 build reaches the third Beast Mastery row two points early. Spend at least ten in the first two rows before copying a later rank.",
      ea156d57f912:"One Affliction slot shows three points with a two-point limit. The 31/7/13 total alone cannot tell you where the extra point belongs. Use the checked order below.",
      "9f0d6a66090d":"Two Arms ranks exceed the displayed caps in the 39/10/2 profile. Check the early rows before planning around a late Arms talent. Use the legal route below.",
      "4375f9687657":"The 13/38/0 profile exceeds two displayed rank limits. Rebuild the early rows from the Olympus order and check the next row unlocks before buying later ranks.",
      a6d60a69121c:"The profile reports 0/13/38, but the visible ranks add to 48 and include five points in a three-point Frost slot. Use the checked Olympus order for a reset.",
      "2c61fd8a8e9f":"The reported 13/0/33 split needs 46 points. The visible grid adds to 43 and exceeds several caps. Check the level budget first and use the Olympus route below."
    }[g.id];
    gaps.push(conflict||(variants.length?"The alternative point path is checked against the Olympus calculator. The original player’s individual ranks have not been verified.":
      "Olympus builds below use our own point orders. The exact ranks of the referenced player build are unavailable."));
  }
  if(equipmentFocus||leveling||enchants||tierOne||tank||(!whole&&!race&& !classQuest)){
    basis.push(gearNote);
    if(equipmentFocus||leveling||tierOne||tank){
      sections.push(section("How to use the equipment choices",
        "Start with your weakest slot. These examples pair quest, craft and boss sources with selected stats. The local index excludes flagged unconfirmed items, random suffixes and known faction-exclusive rewards. It may omit a stronger proc or a newer drop.",
        "Each slot stands on its own. Compare a two-handed option against both pieces of the one-handed setup together. Confirm armor proficiency, weapon compatibility, quest prerequisites and required level before committing. A listed source can still require a group, a reputation or a lengthy chain.",
        "Check the live tooltip for procs, set bonuses and special restrictions. Take an attainable alternative when the first item would interrupt your leveling route. A raid assignment or loot rule always comes from Olympus channels."));
      if(equipmentFocus){
        if(path.includes("-pvp-gear")){
          sections.unshift(...honor361(cls));
          basis.push(g.url);
          if(["paladin","shaman","druid","priest"].includes(cls))gaps.push("All eight prices and upgrades are included. The bonus example covers one role variant. Check your role before buying.");
        }
        else if(target===60&&(!pre||path.endsWith("/bis-gear-and-stats"))&&
          (topic.includes("Best in slot")||topic==="Gear"||path.includes("/bis/"))){
          gaps.push("The level 60 comparison models selected effects and Tier 1 thresholds. A full raid ranking still needs verified uptime and all item interactions for the encounter.");
        }else if(short||pre){
          const missed=specs.flatMap(s=>slotChoices361(s,target).filter(x=>!x.left.length&&x.ids.some(id=>!effects[id])).map(x=>place361(s,x.slot)));
          if(missed.length)gaps.push("The stat index cannot rank every item. Inspect the effect before replacing these slots · "+[...new Set(missed)].join(", ")+".");
        }
      }
    }
  }
  const compare=specs.length>1;
  if(cls==="warlock"&&topic.includes("Stat priority")){
    sections.unshift(coefficients361());
    basis.push("https://www.icy-veins.com/wow-forever/affliction-warlock-ranged-dps-pve-stat-priority");
  }
  const seenTrees=new Set();
  const raidRoles=new Set();
  for(const s of specs){
    if(whole && (classQuest||race||profession||raceChoice)){
      sections.push(header(s));
      continue;
    }
    if(macros) sections.push(interfaceGuide(s));
    if(cls==="mage"&&target===30&&short)sections.push(mageThirty361(s));
    const focus=tank?null:attention(s,topic);
    if(focus)sections.push(focus);
    if(equipmentFocus||tank||loose&&(pre||short)) {
      sections.push(...upgrade361(s,target,indexed,pre,basis));
      if(equipmentFocus&&target===60&&!pvp&&!tierOne){
        basis.push(tiersNote,"https://www.icy-veins.com/wow-forever/tier-1-sets",
          "https://mobalytics.gg/wow-forever/classes/"+cls+"-tier-1-set");
        sections.push(setTrade361(s));
      }
      basis.push(gearNote,"Olympus per-slot weights · GearQuest Forever 1.4.8 item audit, quest chains, vendor and recipe records",
        "DungeonJournal 3.0.8 · UndermineReals.lua vendor and corroborated currency prices",
        "Profession requirements and ingredients use RecipeLedger 1.60.1.71091 with the December 8 update where matched. When the ledger has no specific skill above one, the skill estimate follows GearQuest.",
        "https://mobalytics.gg/wow-forever/guides/crafting-cost-changes");
    }
    if(!tierOne&&!classQuest&&!raceChoice){
      if(variants.length){
        if(!seenTrees.size)sections.push(hybridTraining361(variants[0],cls,tank));
      }else if(!tank)sections.push(checkpoints361(s,target,pvp));
      basis.push(trainingBasis);
    }
    if(raid&&!raidRoles.has(s.role)){
      raidRoles.add(s.role);
      sections.push(raidWork(s));
    }
    if(tierOne)sections.push(kit(s,60,false));
    if(pvp&&!seenTrees.has(s.id))specLesson(s,/praxis PvP/);
    if(tank){
      sections.push(kit(s,target,true));
      specLesson(s,/Threat, shields/);
      continue;
    }
    if(!compare||equipmentFocus||leveling||tank||enchants) {
      if(enchants){
        sections.push(dress(s));
        if(!seenTrees.has(s.id))specLesson(s,/^consumables/);
      }
      if(equipmentFocus||tank){
        sections.push(kit(s,target,true),compareKits(s,target));
        if(!seenTrees.has(s.id))specLesson(s,/^stat-caps/);
      }
    }
    if(compare)sections.push(header(s));
    else sections.push(section(s.name+" · prepare for the pull",s.field.summary,...s.field.sections[0].steps,...s.field.sections[1].steps));
    if(!seenTrees.has(s.id)) {
      if(leveling||topic.includes("Talents")){
        sections.push(plans(s,short?target:30,pvp));
        if(!short)specLesson(s,/talents Leveling/);
      }
      if(!short&&!race&&!classQuest){
        if(!equipmentFocus && !enchants && !leveling && !topic.includes("Talents")){
          specLesson(s,/^rotation/);
        }
        if(!enchants&&(!equipmentFocus||!compare)){
          sections.push(plans(s,60,pvp));
          if(!pvp)specLesson(s,/talents Level-60/);
        }
      }
      if(!compare){
        if(!short&&(equipmentFocus||enchants||leveling||topic.includes("Talents")))specLesson(s,/^rotation/);
        sections.push(practice(s),...specNotes359[s.name]);
        if(!equipmentFocus)specLesson(s,/^stat-caps/);
        if(!enchants&&!short) specLesson(s,/^consumables/);
        if(!short)specLesson(s,/praxis In the raid/);
      }
      if(raid&&compare)specLesson(s,/praxis In the raid/);
      if(!compare&&!equipmentFocus&&!leveling&&!classQuest)sections.push(kit(s,target,false));
    } else if(s.gear==="bear"&&!short) {
      sections.push(plans(s,60,pvp));
    }
    if(leveling&&!equipmentFocus){
      for(const l of (short?[target]:[20,30,40,50,60]))sections.push(kit(s,l,short));
    }
    seenTrees.add(s.id);
  }
  if(!race&&!classQuest&&!profession){
    classLesson(/bring to/);
  }
  if(compare&&leveling&&!short){
    sections.push(section("Changing trees while leveling",
      "Each path uses its own point budget. To continue from a level 30 build, compare its ranks with the long path at the same level before buying a reset. Pick the version that keeps the ability you actually use on your current route.",
      "If a dungeon group needs a different role, carry the second set in your bags first. Verify the new buttons, resource display and emergency response before queuing together."));
  }
  extendClass360({cls,name,specs,course,path,topic,leveling,equipmentFocus,short,enchants,raceChoice,race,tierOne,
    classQuest,sections,basis,target});
  const used=new Set();
  return {title:category,sections:sections.filter(x=>!used.has(x.title)&&used.add(x.title)),
    basis:[...new Set(basis)],...(gaps.length?{partial:true,gap:gaps.join(" ")}:{})};
}


// Sequence anchors are different from a macro. Each arrow represents a decision
// the player revisits after checking available talents, targeting and movement.
const landmarks = {
  "Balance Druid":["Wrath","Eclipse","Starfire","Insect Swarm","a target with too little life for the next full cast"],
  "Feral Druid · Bear":["Maul","Rage","Lacerate","Growl","a second enemy heading toward the healer"],
  "Feral Druid · Cat":["Rake","combo points","Rip","Shred","a forced move away from the target’s back"],
  "Restoration Druid":["Rejuvenation","the remaining heal over time","Swiftmend","Wild Growth","a whole party about to take damage"],
  "Beast Mastery Hunter":["Auto Shot","the shared Arcane Shot cooldown","Summon Hawk","Bestial Wrath","a pet still traveling to the next enemy"],
  "Marksmanship Hunter":["Sniper Shot","the next movement call","Aimed Shot","Multi-Shot","a second enemy that must stay controlled"],
  "Survival Hunter":["Hunter’s Mark","Expose Prey","Mongoose Bite","Strider Kick","a target leaving melee range"],
  "Arcane Mage":["Arcane Blast","Missile Barrage","Arcane Missiles","Arcane Wrath","a mana pool too small to sustain the next Blast"],
  "Fire Mage":["Scorch","your personal Scorch stacks","Fireball","Fire Blast","a stack close to falling off during the cast"],
  "Frost Mage":["Frostbolt","Fingers of Frost","Ice Lance","Frost Nova","a proc appearing just before a forced move"],
  "Holy Paladin":["Flash of Light","Infusion of Light","Holy Light","Holy Shock","a target that cannot survive a long cast"],
  "Protection Paladin":["Seal of Fury","the enemy’s current target","Judgement","Consecration","an enemy still safe on the other tank"],
  "Retribution Paladin":["Seal of Command","your Judgement cooldown","Judgement","Holy Strike","a priority target change before the next melee swing"],
  "Discipline Priest":["Power Word: Shield","incoming damage after the absorb","Penance","Inner Focus","an ally who will move out of line of sight"],
  "Holy Priest":["Prayer of Mending","the next party member likely to take damage","Heal","Renew","a party that has split out of jump range"],
  "Shadow Priest":["Shadow Word: Pain","time until Mind Blast is ready","Mind Flay","Shadow Word: Death","a channel that would delay the next priority spell"],
  "Assassination Rogue":["the chosen poisons","poison coverage and points remaining","Mutilate","Shank","a target that would waste an extra point"],
  "Combat Rogue":["Sinister Strike","remaining Slice and Dice time","Eviscerate","Blade Flurry","a buff about to expire with plenty of contact time left"],
  "Subtlety Rogue":["Garrote","remaining bleed time","Hemorrhage","Death Mark","a target about to die before a long bleed pays off"],
  "Elemental Shaman":["Flame Shock","the spacing of nearby enemies","Chain Lightning","Lightning Bolt","a bounce that could break control"],
  "Enhancement Shaman":["Stormstrike","Maelstrom Weapon stacks","Lightning Bolt","Earth Shock","a cast that would cost an assigned interrupt"],
  "Restoration Shaman":["Riptide","the next hit and injury spread","Chain Heal","Healing Wave","a lone target who needs immediate care"],
  "Affliction Warlock":["Corruption","the remaining durations of your Bane and Siphon Life","Wrack","Shadow Bolt","a periodic effect about to expire during the channel"],
  "Demonology Warlock":["Searing Pain","the demon’s reach and the remaining brand","Shadow Bolt","Soul Fire","an enemy entering the Decimation health range"],
  "Destruction Warlock":["Immolate","the effect remaining after Conflagrate","Incinerate","Shadow Bolt","an Immolate that was consumed"],
  "Arms Warrior":["Rend","Overpower availability","Mortal Strike","Slam","an opportunity about to expire"],
  "Fury Warrior":["Bloodthirst","remaining Rage and nearby enemies","Whirlwind","Heroic Strike","a swing that would leave too little Rage for Bloodthirst"],
  "Protection Warrior":["Shield Slam","the next enemy approaching the group","Thunder Clap","Revenge","a loose target outside the area"]
};
function attention(s,topic) {
  const [start,signal,next,alternate,caution]=landmarks[s.name];
  if(topic.includes("Rotation")) return section(s.name+" · a working sequence",
    "Try this on a safe pull with the named abilities learned. Start with "+start+", then check "+signal+". When the window is clear, use "+next+". Pause to reassess if you see "+caution+".",
    "Track "+alternate+" independently. On the first pull, note when you can use it without delaying "+next+". On the second, make a deliberate move after "+start+" and see which effect or target has changed when you arrive.",
    "In the combat log, find the last successful "+next+" before the disruption. Work backwards to "+start+" and identify the first signal you could have seen. Change one binding, alert or starting position and repeat the same section.");
  if(topic.includes("Abilities"))return section(s.name+" · spellbook exercise",
    "Locate "+start+", "+next+" and "+alternate+" in the spellbook or talent tree. Put their learned ranks on separate buttons. Check the target requirements and read the cost after changing forms, stances or equipment.",
    "Use "+start+" on an appropriate target and watch "+signal+". Check the state of "+next+" before using it. If it is unavailable, compare the tooltip with your range, resource bar and active effects.",
    "Test "+alternate+" on its own. Watch which other buttons become unavailable and distinguish its own cooldown from the short interval after a normal action. Repeat with "+caution+" in mind.");
  if(topic.includes("Talents"))return section(s.name+" · decide where to spend",
    "Build toward the suggested point totals in a calculator before paying for training. Check which investments affect "+start+" and "+next+" and whether you can use both in the content you play.",
    "Keep a record of "+signal+" during an ordinary pull. Compare the time spent waiting with the number of times "+alternate+" actually solved the problem. Move optional points only after checking the next row and every dependent talent.");
  if(topic.includes("Stat priority"))return section(s.name+" · test an upgrade",
    "Keep your weapon setup and buffs constant while swapping one item. Compare the same target level and repeat the same opening with "+start+". Keep a separate count for missed actions, critical effects, movement and unavoidable downtime.",
    "Check "+signal+" before comparing the next "+next+". If the new piece changes when you can act, count useful actions over the entire phase. A single high number in the log can hide a lost cast or delayed response.");
  return null;
}


const weapons360={196:"One-handed axes",197:"Two-handed axes",198:"One-handed maces",199:"Two-handed maces",
  200:"Polearms",201:"One-handed swords",202:"Two-handed swords",227:"Staves",264:"Bows",266:"Guns",
  1180:"Daggers",2567:"Thrown",5011:"Crossbows",15590:"Fist weapons"};
const cities360={1537:"Ironforge",1637:"Orgrimmar",1519:"Stormwind",1497:"Undercity",1657:"Darnassus",1638:"Thunder Bluff"};
function trainers360(){
  const visits=new Map();
  const table=Object.entries(reference.trainers).map(([id,[classes,places]])=>{
    return section(weapons360[id]+" · skill #"+id,
      "Classes in the training index · "+classes.join(", ")+".",
      ...(id==="200"?["The polearm record specifies level 20 and a training fee of 1 gold."]:[]),
      ...places.map(([faction,name,npc,x,y,zone])=>{
        const stop=faction+" · "+cities360[zone]+" · "+name+" (#"+npc+") at "+x+", "+y;
        if(!visits.has(stop))visits.set(stop,[]);
        visits.get(stop).push(weapons360[id].toLowerCase());
        return stop+".";
      }));
  });
  return [section("Before you make the trip",
    "Open the item tooltip and check its type, hand restriction and required level. A one-handed axe and a two-handed axe have separate entries. Look for the exact proficiency in your skills before spending travel money.",
    "Pick a trainer below who covers two of your upgrades. A Warrior moving from a two-handed leveling weapon to a shield set can check both axe skills at a single stop in Ironforge.",
    "At the trainer, show unavailable entries too. Read the unmet requirement before buying a different skill. If you can equip a weapon but cannot use an attack, check that ability’s stance, form and weapon requirements separately.",
      "If you are planning for two roles, mark which proficiencies each one uses. A Hunter replacing a bow with a gun should also check ammunition and the corresponding bag. A tank moving from a large leveling weapon to a one-handed setup needs a usable shield and the correct weapon skill before starting a dungeon.",
      "For a shared training trip, match the class list to each character first. Two party members can need the same trainer while only one has access to the weapon subtype they planned to buy. Compare the exact item tooltip with the entries below before leaving your current quest hub.",
    "Keep the old weapon until you have tried the new one against a safe target. Check the combat log, your ability bar and the shield or off-hand slot before bringing it to a dungeon."),
    section("Plan by city",...[...visits].sort(([a],[b])=>a.localeCompare(b)).map(([npc,skills])=>npc+" · "+skills.join(", ")+".")),...table];
}
function levelingArms360(){
  const jobs=[["warrior-arms","Arms Warrior","TwoHand"],["rogue-combat","Combat Rogue","MainHand"],
    ["hunter-marksmanship","Marksmanship Hunter","Ranged"],["paladin-protection","Protection Paladin","MainHand"],
    ["warlock-affliction","Affliction Warlock","TwoHand"],["priest-holy","Holy Priest","MainHand"],
    ["druid-bear","Bear Druid","TwoHand"],["mage-frost","Frost Mage","TwoHand"],["shaman-enhancement","Enhancement Shaman","MainHand"]];
  return [section("Levels 1–9 · keep questing",
    "Compare the first weapon reward you can use against the starter weapon. If the required level is still ahead, check how many pulls you have left before leaving the starting zone. Keep a usable upgrade in your bag and put training ahead of buying another item for the same slot.",
    "With a melee weapon, read damage per second and then the damage range. If you spend most of a fight casting, compare the attributes that affect the spells you cast and the time between drinks. A Hunter should price ammunition and a matching pouch before changing ranged type.",
    "A two-handed upgrade must beat both occupied slots. For example, if the new staff adds 6 Intellect and the current main hand gives 3 with another 4 on the off-hand, the change costs 1 Intellect. Repeat the comparison for Stamina and any spell bonuses."),
    section("Levels 10–30 · following the upgrade route",
    "At each checkpoint pick a row for your job. Each pair offers a comparison from the local class tables. The quoted level is an equipment check. A quest chain, boss or crafting pattern can require a separate trip or a higher level.",
    "The list favors fixed stats, includes weapon DPS for attacking roles and omits random rolls and faction-specific rewards. Keep a crafted alternative if repeated dungeon runs would outlast the gear. Check the trainer list below before changing proficiencies."),
    ...[10,15,20,25,30].map(n=>section("Level "+n+" · compare these weapons",...jobs.flatMap(([job,label,slot])=>{
      const ids=bands[job+"-"+n][slot]||[];
      return ids.map(id=>label+" · "+(slotLabel[slot]||slot)+" · "+describe(id));
    })))];
}
function statBook360(){
  return [section("Read the result that cost you the most",
    "Start with a log from your actual assignment. Separate misses, dodges and parries from ordinary hits, absorbs and resists. Count opportunities as well as failures. Comparing five misses across 100 casts to three across 40 casts gives 5% versus 7.5%, despite the smaller second count.",
    "For melee attacks, Hit addresses misses. Expertise addresses attacks dodged or parried. A tank attacking from the front and a Rogue behind the same target can see different returns. Keep the target, facing and attack type the same when comparing two builds.",
    "For Combat Rogue, count the hit you already have from Precision, up to 3% at three ranks. Weapon Expertise works on the avoidance side. If you also change weapon family, check the applicable Hack and Slash effect before crediting the entire difference to your new stats.",
    "For Fire Mage, Precision can supply up to 6% hit. For Affliction Warlock, Suppression can supply up to 5%. Use the ranks you actually took. An old raid cap from Classic can misprice a ring in Forever."),
    section("Match the bonus to your spellbook",
    "Write down the three spells you actually use on the encounter. Put each into a damage school or healing category. For a specialized bonus, tally only the spells it covers. A Shadow bonus cannot justify a Fire damage purchase by itself.",
    "For a healer, track casts that saved someone and the mana left before the hardest damage window. More healing on a spell already landing as overheal may buy less than an extra cast. For a tank, check the largest burst you survived before trading Stamina for average avoidance.",
    "Compare full outfits after talents and enchants. If two alternatives have a different enchant, subtract its effect first. If you will immediately replace the new item’s enchant, add the cost to your comparison."),
    section("Read random suffixes",
      "The same suffix can roll different amounts on different items. Each line below shows one recorded example. Use the seller’s actual tooltip for the amount and compare the total price per useful point. Random-roll examples are separate from the fixed-stat pairs below.",
      "For a Rogue choosing between the Monkey and the Tiger, compare the Agility on both first. Ask whether the next encounter rewards extra health or Strength. A caster buying the Eagle instead of the Owl trades the second attribute toward surviving a hit.",
      ...Object.entries(reference.suffixes).sort(([a],[b])=>a.localeCompare(b)).map(([name,value])=>name+" · "+value.replace(/sp([A-Z]\w+)/,"$1 spell damage").replace("damageDone","spell damage")+".")),
    grid360("Translate the character sheet into a gear decision",[
      "Pick the problem first. Then filter by the stat you are considering. These checks compare two complete outfits on the same character. Different classes and forms can convert the same attribute into different results. Record the class, level, talents and active form alongside the numbers."
    ],["Attribute","Inspect","Practical comparison"],[
      ["Strength","Attack power and melee output","Check attack power in your combat stance. Repeat with the weapon you intend to use. A different weapon can disguise how much of the increase came from Strength."],
      ["Agility","Crit, avoidance and attack power where applicable","Compare the physical and ranged portions of the sheet separately. A Hunter spending most of a fight at range should include the ranged line in the decision."],
      ["Stamina","Maximum health","Check the health remaining after a predictable burst. If the largest ordinary hit already leaves ample room for the next heal, examine mitigation or throughput alternatives."],
      ["Intellect","Maximum mana and spell statistics","Divide the extra mana by the cost of the spell you most often need at the end of a fight. Check how much mana you usually finish with before counting a whole extra cast."],
      ["Spirit","Recovery between casts or pulls","Time a fixed recovery window with the same food, buffs and casting pattern. If you normally chain casts, compare how much of the measured gain actually appears in combat."],
      ["Mana per five seconds","Steady recovery","An extra 5 mana per five seconds over two minutes represents 120 mana across 24 intervals. Time at full mana can waste part of that return."],
      ["Physical hit","Misses on eligible attacks","Separate special attacks from ordinary swings. Count attempts for each category and keep the target level identical when swapping items."],
      ["Spell hit","Spell results by school and spell","Check the talents that affect the particular spell. Separate a complete miss from reduced damage or an immune target before deciding you need another hit item."],
      ["Expertise","Avoided melee actions","Compare dodge and parry events in the position your role requires. Moving behind a target can change those results without changing the equipment at all."],
      ["Critical strike","Critical events and effects they activate","Count the spells or attacks that can trigger the bonus. Pay attention to procs that go unused because the target disappears or a mechanic forces you to move."],
      ["Haste","Action timing","Compare how many full casts or attacks fit between two movement calls. A shorter action can improve flexibility even if the total number of casts stays the same."],
      ["Spell damage","Repeated casts of one rank","Keep the target and debuffs constant. Compare ordinary hits separately from criticals and identify bonuses that only apply to one damage school."],
      ["Healing","Useful healing and overhealing","A heal landing for 900 against a 600-point deficit can restore only 600 missing health. Check whether extra healing lets you choose a cheaper rank on the same assignment."],
      ["Armor","Physical damage taken","Compare the same physical attack before and after the swap. A pull dominated by spell damage needs a separate review before you trade health for armor."],
      ["Dodge and parry","Avoidance","A short lucky streak can conceal the risk of taking consecutive hits. Compare several pulls and check how the healer responds to the worst sequence."],
      ["Block","Shield use","First confirm that you have a shield equipped and can block the incoming attacks. Compare the frequency of blocks separately from the amount each one prevents."],
      ["Resistance","Incoming school","Identify the damaging school in the combat log, then test the matching gear. Record what the swap cost in health or useful output before committing a permanent enchant."]
    ]),
    section("Compare a two-slot swap",
      "Suppose a new ring gains 6 Intellect and loses 4 Stamina. A second replacement gains 5 Stamina but costs 3 Intellect. Wearing both together yields 3 extra Intellect and 1 extra Stamina compared with the original outfit. Carry the arithmetic through every affected stat before deciding which piece to replace.",
      "Now add an enchant to the old item and leave the new one unenchanted. If the enchant contributed 4 Intellect, the same pair leaves you 1 Intellect behind until you restore it. Include the cost of that replacement in your budget. Compare effects and set bonuses separately because those cannot be added as raw attributes."),
    ...[["rogue","combat"],["warrior","protection"],["mage","fire"],["priest","holy"]].map(([c,s])=>compareKits(model(c,s),60))];
}


function consumables360(){
  const parts={wrist:"Bracers",chest:"Chest",hands:"Gloves",feet:"Boots",cloak:"Cloak",neck:"Necklace",shield:"Shield",two:"Two-handed weapon"};
  return [section("Pack for the pulls, including the ones you wipe on",
    "Start with the duration of the raid, then write down the slots for food, longer buffs, weapon treatments, recovery and encounter protection. Budget one primary option per slot until you have checked the actual combination. Keep a separate bag row for effects that vanish on death.",
    "For a two-hour raid, a 30-minute elixir needs four uninterrupted uses. Two early wipes that each cost the buff can push the requirement to six. Check the timer after entering the instance. Wait for the pull countdown before consuming anything expensive.",
    "For Arms, compare Elixir of the Grizzly’s 25 Strength and 2% crit with the stats you need on the encounter. Marksmanship can use Elixir of Cunning for 25 Agility and Intellect. Both examples have a 30-minute duration in our Forever courses. Compare one buff at a time before buying a stack.",
    "Choose food for the job. Smoked Desert Dumplings add 20 Strength, Tender Wolf Steak gives 15 Agility, Mightfish Steak offers 40 Attack Power and Dirge’s Chops bring 25 Stamina. Grilled Squid gives 1% crit in the Forever notes. Budget time to eat after a death."),
    section("Work out what stacks",
    "Read your unbuffed character sheet. Apply one effect, reopen the sheet and check the relevant stat and duration. Apply the second effect. If the first icon vanishes or its stat disappears, plan to use one at a time. If only duration changes, count it as a refresh. A proc requires checking the combat log during an eligible action.",
    "A camp can cover a missing class buff during a long stop. Allow at least a minute sitting at the camp. Count the stronger class buff once when its caster returns. Avoid counting a weaker camp copy as an additional bonus.",
    "For a Rogue, compare a stone appropriate to the weapon alongside a poison. For a Shaman, try the class imbue with Wizard Oil. For a Warlock, check the Spellstone with Wizard Oil. Those combinations appear in the respective Forever courses. Recheck each occupied weapon slot after changing gear.",
    "Check a potion’s shared cooldown before drinking it for damage. If you need a recovery potion on the next mechanic, hold the slot. Ask a First Aid crafter for healing potions and an Alchemist with a portable Alchemy Laboratory about flasks.",
    "Reserve a bag slot for a Healthstone and check that your own recovery tools are bound. Test dungeon and raid entry restrictions separately. In particular, leave Rallying Cry of the Dragonslayer out of your projected raid stats."),
    section("Order an enchant",
    "Link the actual item to your enchanter. Confirm which slot is occupied, whether you will keep the piece and whether the recipe can target it. Ask for the materials and fee before handing anything over.",
    "Compare the following local recipe examples by slot. The number beside each enchant is the recorded crafting skill. Your equipment level and the crafter’s learned recipes can impose other conditions. If a recipe is unavailable, compare the next smaller bonus in the same slot."),
    ...Object.entries(reference.enchants).map(([slot,rows])=>section(parts[slot]+" · enchant options",
      ...rows.map(([skill,name,effect])=>name+" · "+effect+" · skill "+skill+".")))];
}
function raidReference360(loot){
  const sections=[section("Build a route for your next upgrade",
    "Start from the pieces you already own. Mark your main role, the first empty set slot and one useful off-set alternative. Find the matching token family below. A Corrupted shard from the Barrow Deeps is a different item from the named armor tokens.",
    "For example, a Mage missing shoulders can look for the Warden pauldrons at Kathris the Haunted. A Priest in that same raid wants the Sentinel version. Before locking in, check that the planned route reaches Kathris. For a helm, check the separate Onyxia run.",
    "If your next upgrade breaks a set, make two comparisons. Equip the proposed item on its own, then compare it alongside the cheapest replacement that restores the old bonus. Test the action the bonus actually changes. Compare the result before paying for a permanent enchant.",
    "Ask the organizer which token, quest items and off-spec requests are covered by the current Olympus loot rules. Before spending a token, inspect the exact reward for your class and role. Check that the piece’s item name and set counter match the other pieces in your outfit.")];
  for(const group of [["hunter","mage","druid"],["paladin","rogue","priest"],["warrior","shaman","warlock"]]){
    const routes=group.map(cls=>raidSets(cls));
    const names=group.map(cls=>cls[0].toUpperCase()+cls.slice(1));
    sections.push(section(names.join(" · "),...routes[0][0].steps.slice(1,7)));
    routes.forEach((records,i)=>{
      for(const part of records.slice(1))sections.push(section(names[i]+" · "+part.title,...part.steps.slice(0,6)));
    });
  }
  if(loot) {
    const entries=Object.entries(reference.raids);
    const drops=entries.map(([name,items])=>section(name+" · "+items.length+" item records",
      ...items.map(([id,piece,slot])=>piece+" (#"+id+")"+(slot?" · "+slot:"")+".")));
    sections.splice(1,0,section("Find the encounter",
      "Use the item number for items with similar names. Some records lack a slot and some entries are quest or crafting items. The list follows the journal index. Your raid route can skip encounters.",
      ...entries.map(([boss,items])=>boss+" · "+[...new Set(items.map(i=>i[2].split(",")[0]).filter(Boolean))].join(", ")+".")
    ),...drops);
  }
  return sections;
}

// Use the same original class material for gear topics without class tags.
export function equipmentGuide(g,detail){
  return updateEquipment(legacyEquipment(g,detail),g);
}
function legacyEquipment(g,detail){
  const path=g.url.toLowerCase().split(/[?#]/)[0].replace(/\/$/,"").split("/").pop();
  if(path==="enhance-pre-raid-bis")
    return classGuide({...g,character_class:"Shaman",specialization:"Enhancement",content_type:"Best in slot"},detail);
  const handbook=(title,sections,basis,gap)=>({title,sections,basis,...(gap?{partial:true,gap}:{})});
  const atlasTrainers="ForeverAtlas 1.36.1 · AtlasTrainingIndex.lua";
  if(["weapon-trainer-skill-locations","weapon-trainers"].includes(path))
    return handbook("Learn a weapon skill · trainers in six capitals",trainers360(),[atlasTrainers]);
  if(path==="the-best-weapons-in-wow-forever-from-levels-1-30")
    return handbook("Weapons for the first 30 levels",[...levelingArms360(),...trainers360()],[gearNote,atlasTrainers],
      "The comparison covers selected upgrades from level 10 onward. Levels 1–9 have selection advice only.");
  if(["consumables-elixirs-stacking-overview-guide","list-of-all-consumables-and-enchants-in-wow-forever"].includes(path))
    return handbook("Raid supplies, stacking and enchant choices",[...consumables360(),...supply360()],[sourceSnapshot,gearNote,recipeBasis],
      "These examples cover selected combinations and recorded enchants. Some recipes and interactions still need in-game confirmation.");
  if(["item-suffixes-in-wow-forever","stats","itemization-updates-in-world-of-warcraft-forever-expertise-spell-damage-more"].includes(path))
    return handbook("Item stats, Expertise and random suffixes",statBook360(),[sourceSnapshot,gearNote],
      "The suffix examples cover the local class tables. The available data cannot establish universal Forever raid hit caps.");
  const loot=path==="all-wow-forever-phase-1-raid-loot-hyjal-summit-the-barrow-deeps-and-onyxias-lair";
  if(loot||["season-1-tier-set-bonus-appearance-overview","tier-1-sets","all-wow-forever-tier-one-raid-sets-sources-and-quests"].includes(path))
    return handbook(loot?"Phase 1 · raid drops and set tokens":"Tier 1 · tokens and pieces for nine classes",[...raidReference360(loot),...tierGroups360()],[tiersNote,atlasNote],
      "The journal lacks confirmed hand and leg sources, complete set effects, appearances and exchange steps. Check the reward preview before turning anything in.");
  return null;
}


const recipeBasis="RecipeLedger 1.8.1 · build 1.60.1.71139 · crafting ingredients joined to the ForeverAtlas item index";
const trainingBasis="ForeverAtlas 1.36.1 · AtlasTrainingIndex.lua · copper amounts and rank gates joined to Olympus spell IDs";
const grid360=(title,steps,columns,rows)=>({title,steps,columns,rows});
const coin360=n=>[Math.floor(n/10000)+"g",Math.floor(n/100)%100+"s",n%100+"c"].filter(s=>s[0]!=="0").join(" ")||"0c";
const pretty360=t=>t.replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix)\b/g,roman=>roman.toUpperCase())
  .replace(/\b(Of|The|And|To|For)\b/g,(word,pos)=>pos?word.toLowerCase():word);
const itemLabel=([,id,name])=>(name?pretty360(name)+" ":"")+"#"+id;
function trainer360(cls,full){
  const raw=rankIndex[cls];
  const lookup=new Map(raw.map(row=>[row[1],row]));
  const visits=new Map(), schools=new Map();
  for(const row of raw){
    const [level,,name]=row;
    if(!visits.has(level))visits.set(level,[]);
    visits.get(level).push(row);
    if(!name)continue;
    if(!schools.has(name))schools.set(name,[]);
    schools.get(name).push(row);
  }
  const climb=([level,id,name,cost,gate])=>{
    const before=Array.from(gate.matchAll(/(?:^|, )#([0-9]+)/g),m=>lookup.get(Number(m[1]))).filter(Boolean);
    return [String(level),itemLabel([level,id,name])+(name?"":" · name unresolved"),coin360(cost),
      gate||"No extra gate listed",before.length?before.map(b=>(b[2]?pretty360(b[2]):"#"+b[1])+" at "+b[0]).join(", "):"Check spellbook"];
  };
  const sections=[];
  const [at,example]=[...visits].find(([level,list])=>level>=20&&list.filter(x=>x[2]&&!x[4].includes("talent")).length>=2);
  const [a,b]=example.filter(x=>x[2]&&!x[4].includes("talent"));
  const restricted=/talent|skill|Human|Orc|Dwarf|Night Elf|Undead|Tauren|Gnome|Troll|Horde|Alliance/;
  if(full){
    sections.push(grid360("Plan the next trainer visit",[
      "Use the two price columns as shopping lists. The first covers offers without a listed talent, trade, race or faction gate. The second totals conditional offers separately. Mutually exclusive spells can appear together. Earlier ranks may still be needed on either list.",
      "For example, at level "+at+" the index lists "+itemLabel(a)+" for "+coin360(a[3])+" and "+itemLabel(b)+" for "+coin360(b[3])+". If both are available, set aside "+coin360(a[3]+b[3])+" before any discounts. Buy the one that changes your next pull first, then check what remains for travel.",
      "Look for a new button before assuming a cheap trainer visit is safe to skip. The last column lists offers without a recorded previous spell or special condition. Use the exact spell ID in the rank table to follow a later prerequisite."
    ],["Level","Offers","General list","Conditional list","No prerequisite recorded"],
    [...visits].map(([lvl,items])=>{
      const priced=conditional=>coin360(items.filter(x=>restricted.test(x[4])===conditional).reduce((n,x)=>n+x[3],0));
      return [String(lvl),String(items.length),priced(false),priced(true),items.filter(x=>!x[4]).map(itemLabel).join(", ")||"Check earlier ranks"];
    })));
  }
  sections.push(grid360("Find a spell rank, cost or prerequisite",[
    "Search by level, spell name or ID. Read the required spell numbers from the right and look those up before travelling. A previous spell may come from a quest, talent or earlier trainer. The table shows a prior level only when that ID also appears in this price list.",
    "The amounts use the recorded copper price. Check your trainer for discounts, current rank requirements and the exact spell name in your language. An ID without a name remains searchable. A route published for another race or faction may include abilities you cannot learn."
  ],["Level","Spell and ID","Price","Requirements","Earlier listing"],raw.map(climb)));
  if(full){
    const progress=[...schools].filter(([,list])=>list.length>=2).sort(([a],[b])=>a.localeCompare(b));
    sections.push(grid360("Budget a single ability across levels",[
      "Choose a spell that appears on your regular bar and follow its training levels across the row. The cost adds the listed offers with that name. Skip purchases you already know and check requirements for upgrades learned between visits.",
      "A long gap can make the last rank expensive relative to its use. Take a short fight, a moving target and a longer encounter. Count how often the ability actually lands. A utility spell can justify its full cost by stopping one dangerous pull even when it appears only once."
    ],["Ability","Listed levels","Final offer","Sum of offers","Last upgrade price"],
    progress.map(([label,list])=>[pretty360(label),list.map(x=>x[0]).join(" → "),"#"+list.at(-1)[1]+" at "+list.at(-1)[0],
      coin360(list.reduce((n,x)=>n+x[3],0)),coin360(list.at(-1)[3])])));
  }
  return sections;
}
function talentBook360(cls,specs){
  const paths=training[cls].plans.filter(p=>specs.some(s=>s.id===p.spec));
  const tables=Object.entries(trees[cls]);
  const keys=(tree,name)=>tree+" · "+name;
  const charts=paths.map(p=>{
    let level=10;
    const chart=new Map();
    for(const [tree,name,n] of p.order){
      chart.set(keys(tree,name),[n,level,level+n-1]);
      level+=n;
    }
    return {chart,p,label:training[cls].specs[p.spec].name+" "+p.context+" "+p.level};
  });
  const sections=[grid360("Compare point budgets before you reset",[
    "Each profile spends its points independently. Read the split in the column order below. The last column marks the first point outside the chosen tree in the Olympus order. Spending there sooner can delay a deeper talent.",
    "Find the preset closest to your job, then compare your current point total. A level 30 build has 21 standard points. At level 60 you have 51. The examples exclude extra Legacy points. If you intend to keep the earlier spending path, check every changed rank below before planning the next thirty."
  ],["Profile",...tables.map(([tree])=>tree),"First outside point"],
  charts.map(({label,p,chart})=>{
    const tree=training[cls].specs[p.spec].name;
    const other=p.order.find(o=>o[0]!==tree);
    return [label,...p.split.map(String),other?other[1]+" at level "+chart.get(keys(other[0],other[1]))[1]:"Single tree"];
  }))];
  const revisions={new:"Added in Forever",same:"Same entry",moved:"Moved in tree",changed:"Revised in Forever"};
  for(const [name,nodes] of tables){
    const reverse=new Map(nodes.map(([talent])=>[talent,nodes.filter(x=>x[4]===talent).map(x=>x[0])]));
    const active=nodes.filter(n=>!n[6]);
    const keyTalent=nodes.find(n=>n[4]);
    const spendRows=nodes.map(([talent,row,column,cap,req,status,passive,cost,related])=>{
      const next=reverse.get(talent);
      const taken=charts.flatMap(({label,chart})=>{
        const t=chart.get(keys(name,talent));
        return t?[label+" · "+t[0]+"/"+cap+" at "+(t[1]===t[2]?t[1]:t[1]+"–"+t[2])]:[];
      });
      return [talent+" · "+cap+" rank"+(cap>1?"s":""),"Row "+row+", column "+column+" · "+(row-1)*5+" points below"+(req?", finish "+req:""),
        passive?"Passive":cost||"Active · check spellbook",taken.join(" / ")||"Outside these presets",
        [revisions[status],...(next.length?["Leads to "+next.join(", ")]:[]),...(related.length?["Mentions "+related.join(", ")]:[])].join(" · ")];
    });
    const hints=[];
    if(keyTalent)hints.push("Trace "+keyTalent[0]+" back to "+keyTalent[4]+". Its row requires "+(keyTalent[1]-1)*5+" points in earlier rows. Finish the prerequisite before investing here. Count its points in the row budget when they are already below that row.");
    if(active.length)hints.push("Look for active choices such as "+active.map(x=>x[0]).join(", ")+". If you take one, reserve a key for it and check the resource, equipment and targeting conditions in your spellbook. A listed change refers to the calculator’s Classic comparison.");
    if(!hints.length)hints.push("Check each passive rank against the spells you actually use. A move between rows changes the earliest point you can afford it.");
    sections.push(grid360(name+" · talent choices and requirements",hints,
      ["Talent","Position and gate","Action or effect","Olympus allocations by level","Changes and links"],spendRows));
  }
  const costs=charts.filter(c=>c.p.level===60).map(({p,label,chart})=>{
    const earlier=charts.find(c=>c.p.spec===p.spec&&c.p.level===30);
    if(!earlier)return null;
    const rows=[];
    for(const [tree,nodes] of tables)for(const [name,,,cap] of nodes){
      const a=earlier.chart.get(keys(tree,name)),b=chart.get(keys(tree,name));
      if(!a&&!b)continue;
      const initial=a?.[0]||0,last=b?.[0]||0;
      const at30=b?Math.min(b[0],Math.max(0,31-b[1])):0;
      rows.push([tree+" · "+name,initial+"/"+cap,at30+"/"+cap,last+"/"+cap,
        last<initial?"Move "+(initial-last)+" point"+(initial-last>1?"s":"")+" elsewhere":
          initial===last?"Retain all ranks":"Add "+(last-initial)+" · finish at level "+b[2]+" on the long route"]);
    }
    const moved=rows.reduce((sum,r)=>sum+Math.max(0,parseInt(r[1],10)-parseInt(r[3],10)),0);
    return grid360(label+" · transition from "+earlier.label,[
      "Compare the two level 30 columns before interpreting the final column. The second shows the first 21 points of the longer plan. Different early choices can still reach the same level 60 allocation.",
      moved?"Matching the final profile would move at least "+moved+" existing point"+(moved>1?"s":"")+". If you keep those choices, identify which later ranks you would have to give up. Recheck the prerequisite chain before resetting.":
        "All earlier ranks fit the final allocation. If your path diverges at level 30, resume with the first missing rank whose prerequisites you meet. Recheck later rows as you go."
    ],["Tree and talent","Level 30 plan","Long route at 30","Level 60","If following the early plan"],rows);
  }).filter(Boolean);
  return [...sections,...costs];
}


function supply360(){
  const focus={
    "First Aid":"Price the base vial and the herbs together. A lower healing potion can waste a recovery opportunity if its effect is too small for the incoming hit. Check the required character level before ordering.",
    "Weapon stones":"Check the weapon type and your planned temporary effects. Ask the crafter which stone fits the weapon you actually equip in the encounter. A backup shield set may need different supplies.",
    "Potions":"Sort your list into recovery and planned encounter use. If both share a cooldown, reserve the first use for the highest-risk point. Take enough for a repeat pull and compare the unit price to the crafting materials.",
    "Elixirs":"For example, four crafts of Elixir of the Grizzly require 12 Gromsblood, 4 Blindweed and 4 Crystal Vials in this ledger. Subtract the herbs you already have before pricing the remainder. Confirm the current effect and duration with the crafter.",
    "Weapon oils":"Check the usable weapon, effect and number of applications before buying a batch. One craft and one application can represent different amounts.",
    "Flasks":"Arrange access to a laboratory before carrying the expensive ingredients across zones. Confirm the exact recipe name and how the flask interacts with the buffs you planned for the rest of your group."
  };
  return Object.entries(materials).map(([family,recipes])=>grid360(family+" · ingredients per craft",[
    focus[family],"The skill column is the recipe’s recorded starting skill. Check the pattern and trainer separately. Quantities cover one craft. Confirm the actual yield before converting a shopping list into finished items."
  ],["Result","Skill","Recipe ID","Materials"],
  recipes.slice().sort((a,b)=>a[2]-b[2]||a[0].localeCompare(b[0])).map(([label,spell,skill,item,inputs])=>
    [label+" #"+item,String(skill),"#"+spell,inputs.map(([material,n])=>n+" × "+material).join(", ")])));
}
function tierGroups360(){
  const groups=new Map();
  for(const [name,items] of Object.entries(reference.raids))for(const [id] of items)groups.set(id,name);
  const records=Object.entries(tier).flatMap(([key,data])=>data.sets.map(([name,role,pieces])=>[
    key[0].toUpperCase()+key.slice(1),name+(role?" · "+role:""),data.tokens[0][1].split(" ").pop(),pieces.join(", ")
  ]));
  const tokens=["hunter","paladin","warrior"].flatMap(c=>tier[c].tokens.map(([id,name])=>{
    const classes=Object.keys(tier).filter(k=>tier[k].tokens.some(t=>t[0]===id)).map(k=>k[0].toUpperCase()+k.slice(1));
    return [name,"#"+id,groups.get(id)||"Confirm before planning a run",classes.join(", ")];
  }));
  return [section("Decide which piece to replace first",
    "Take a screenshot of the equipped set counter. Write down the next threshold the tooltip actually shows. Count the matching pieces in your bank separately. A duplicate helm can improve a secondary outfit while doing nothing for the number of distinct equipped slots.",
    "Consider a character who has matching shoulders and boots and who can exchange either a new chest or a second pair of boots. Equipping the chest raises the distinct-piece count from two to three. If the tooltip rewards a different threshold, the extra piece alone may be less useful than an off-set chest with the stats you need.",
    "A hybrid can use the same token family for different jobs. Compare the proposed piece with the exact set name already equipped in your healing, tanking or damage outfit. Switch outfits and read the set count again before making an irreversible choice.",
    "Plan the exchange separately from the drop. A missing reward can reflect an uncompleted prerequisite, the wrong token variant, a full inventory or a role-specific reward list. Record the token ID and the offered item name when asking an organizer to check a mismatch."),
  grid360("Check a token while loot is open",[
    "Use a boss name to see the token variants available from that encounter, then filter by your class. Read the item number beside the actual drop. A shared slot can have three distinct IDs. A search by shoulder or boot alone can hide which family your character can exchange.",
    "Keep the quest log and inventory available before a turn-in. A token found in the bags confirms possession. The turn-in panel is where you can check required quests and preview the final reward. Stop if the piece lists a different specialization or set."
  ],["Token","ID","Encounter","Classes"],tokens),
  grid360("Identify a set from its individual pieces",[
    "Paste a distinctive word from a piece into the table filter. Match its set and role to the other pieces in your outfit. This reverse lookup is useful for classes whose tokens offer several sets. If the search leaves two rows, compare the full item name and the set title in the tooltip."
  ],["Class","Set","Family","Six pieces"],records)];
}

function routes360(specs,level,earlier=false){
  const destinations=new Map();
  for(const s of specs) {
    const options=bands[s.classId+"-"+s.gear+"-"+level];
    for(const [slot,ids] of Object.entries(options)){
      for(const id of ids){
        const [item,req,kind,source,zone,stats]=equipment[id];
        const note=Object.entries(stats).filter(([k])=>statLabel[k]).map(([k,n])=>n+" "+statLabel[k]).join(", ");
        if(!destinations.has(id))destinations.set(id,[zone||"Crafting",(kind==="profession"?"Craft with ":kind==="questName"?"Quest · ":"Drop · ")+source,
          (slotLabel[slot]||slot)+" · "+item+" #"+id+(req?" · requires "+req:""),note,[]]);
        destinations.get(id)[4].push(s.name);
      }
    }
  }
  const records=[...destinations.values()].sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));
  const counts=new Map();
  for(const row of records)counts.set(row[0],(counts.get(row[0])||0)+1);
  const route=[...counts].filter(x=>x[0]!=="Crafting").sort((a,b)=>b[1]-a[1])[0];
  return grid360((earlier?"While leveling":"Plan a group run")+" · sources around level "+level,[
    route?"Start with "+route[0]+" if several slots are weak. The table includes "+route[1]+" candidates there. Filter by location and look for two different sources along the same route. Check dungeon access before deciding that the closer upgrade is also the faster one.":
      "Filter the table by the profession available in your group. Price a crafted substitute before planning an extra run.",
    "The rows group comparable fixed-stat pieces by destination. A listed role identifies the example that included it. Confirm every quest chain, profession requirement and boss route separately. Higher required levels and different hand restrictions can change which combination works."
  ],["Destination","Source","Slot and item","Recorded stats","Example builds"],records.map(([a,b,c,d,e])=>[a,b,c,d,e.join(", ")]));
}
function extendClass360({cls,name,specs,path,topic,leveling,equipmentFocus,short,enchants,raceChoice,race,tierOne,
    classQuest,sections,basis,target}){
  if(race)return;
  const overview=topic==="Class guide",endgame=path.includes("-endgame-guide"),talents=topic.includes("Talents");
  const action=/Rotation|Abilities/.test(topic),stats=topic.includes("Stat priority"), progress=leveling&&!short;
  if(enchants){
    sections.push(...supply360());
    basis.push(recipeBasis);
  }
  if(tierOne){
    sections.push(...tierGroups360());
    basis.push(tiersNote,atlasNote);
  }
  if(endgame){
    sections.push(...raidSets(cls));
    for(const spec of specs){
      sections.push(raidWork(spec),dress(spec));
      for(const [key,title,steps] of spec.ref.lessons)if(/stat-caps|consumables/.test(key))
        sections.push(section(spec.name+" · "+title,...steps));
    }
    basis.push(tiersNote,atlasNote,gearNote);
  }
  if(progress||equipmentFocus||endgame||stats||overview&&!raceChoice&&!classQuest){
    sections.push(routes360(specs,target));
    if(progress||stats||equipmentFocus&&target===60){
      sections.push(routes360(specs,target===60?50:Math.max(10,target-10),true));
    }
    basis.push(gearNote);
  }
  if(progress||talents||overview&&!classQuest&&!raceChoice||stats){
    sections.push(...talentBook360(cls,specs));
  }
  if((talents||progress||stats||equipmentFocus&&target===60||overview&&!raceChoice&&!classQuest)&&!short&&specs.length===1&&!path.includes("shaman-tank")){
    sections.push(...alternate360(specs[0]));
  }
  if((progress||action||overview&&!raceChoice&&!classQuest)&&specs.length===1)sections.push(timing360(specs[0]));
  if(equipmentFocus&&target===60&&!short){
    sections.push(...raidSets(cls),...specs.map(dress));
    basis.push(tiersNote,atlasNote);
  }
  if(raceChoice||classQuest||progress||action||endgame||talents){
    sections.push(...trainer360(cls,!action));
    basis.push(trainingBasis);
  }
}


function alternate360(main){
  const {classId:cls}=main;
  const presets=training[cls].plans.filter(p=>p.context==="raid");
  const current=presets.find(p=>p.spec===main.id);
  if(!current)return [];
  return presets.filter(p=>p.spec!==main.id).map(p=>{
    const alternate=model(cls,p.spec);
    const [start,watch]=landmarks[main.name];
    const [next,signal]=landmarks[alternate.name];
    const opportunities=[];
    let refund=0;
    const purchased=(preset,tree,name)=>preset.order.find(x=>x[0]===tree&&x[1]===name)?.[2]||0;
    for(const [tree,talents] of Object.entries(trees[cls])){
      for(const [name,row,,cap,requires,,passive,cost] of talents){
        const left=purchased(current,tree,name),right=purchased(p,tree,name);
        if(left===right)continue;
        refund+=Math.max(0,left-right);
        opportunities.push([tree+" · "+name,left+"/"+cap,right+"/"+cap,
          (left>right?"Release "+(left-right):"Invest "+(right-left))+" · row "+row+(requires?", requires "+requires:""),
          passive?"Passive change":cost||"Check spellbook for active ability"]);
      }
    }
    const guidance=main.role===alternate.role?
      "Use the same assignment for a fair comparison. Track both your best uninterrupted window and the first window after movement. A change that only helps the stationary attempt can lose value on a fight with repeated target switches.":
      "This alternative changes your job from "+roleCaption[main.role]+" to "+roleCaption[alternate.role]+". Confirm a group is expecting the new role before joining. Keep two complete equipment sets until you have tested both jobs.";
    return grid360(main.name+" or "+alternate.name+" · compare raid talents",[
      "Moving from "+current.split.join("/")+" to "+p.split.join("/")+" changes "+refund+" of the 51 standard points. Unchanged ranks are omitted. Use the table to compare completed profiles. Buy talents in prerequisite order if you choose to rebuild.",
      "Practice with "+start+" while watching "+watch+". Then inspect how the alternate build uses "+next+" and track "+signal+". Mark the active buttons you would lose or gain before spending gold. "+guidance
    ],["Talent",main.name,alternate.name,"Point change","Type or cast requirements"],opportunities);
  });
}

function timing360(s){
  const [start,signal,follow,counter,risk]=landmarks[s.name];
  const drills={
    Tank:[
      "Open against one enemy and ask a group member to wait for your first confirmed hit. Watch its target after the first heal. If it turns, identify whether the opener missed, control broke or another enemy entered the pull. Correct the earliest cause before changing your gear.",
      "Repeat on a small pack with the same group. Compare the delay before the second enemy is under control with the time until the first dangerous cast. Keep a response for the enemy you are facing away from. Tell the group when it can start hitting the entire pack.",
      "Review the largest two consecutive hits rather than averaging damage across the whole pull. Compare the time to the next heal with the duration of your protection. Shift one defensive earlier if the damage arrived before it was active."],
    Healer:[
      "Use a familiar tank and agree on a safe first pull. Record mana before the pull, at the first large hit and at the end. Count how many spells landed with little missing health. Reduce one early heal only if it leaves the tank comfortably protected.",
      "Repeat with a move behind cover. Note how long it takes to restore line of sight and whether you can keep a spell available for that moment. Practice the recovery before attempting a larger pull.",
      "When evaluating the result, compare the tank’s lowest health and your mana before the next pull. Include the time required to drink. A high healing total can conceal a missed dispel or an unsafe delay while moving."],
    "Ranged DPS":[
      "Choose one durable target and one shorter target. Begin from the same range. Record the first attack that lands, the first effect you have to renew and the last spell or shot that failed to reach the dying enemy.",
      "Repeat while moving out of an imagined hazard. Mark the exact moment you interrupted an action or lost range. Start the move one action earlier and compare how soon damage resumes. Keep a control option available until your route is clear.",
      "For an add switch, separate movement time from the interval between selecting the new target and landing useful damage. An earlier target call can recover more time than shaving part of a second from a cast."],
    "Melee DPS":[
      "Begin behind a stable target after the tank has control. Count the opening actions before you lack the resource for your next priority skill. Save one spend on the second pull and compare the timing of the following attack.",
      "Repeat with a short move away from the target. Check how many swings and active attacks you lose, then try leaving immediately after a useful action. If a mechanic threatens other players, move on the call even if that costs an attack.",
      "For a target swap, account for the travel time and any setup that cannot carry over. Keep a direct option ready for a fragile add. Save long effects for a target that survives enough of their duration."]
  };
  return section(s.name+" · practice a disrupted pull",
    "Start with "+start+" available. Watch "+signal+" before committing to "+follow+". Make a separate plan for "+risk+". Check whether "+counter+" is usable under those conditions and decide on a fallback in case it is unavailable.",
    ...drills[s.role],"Record the build, specialization, pull size and one thing you changed. If the second attempt used another party buff or a different enemy level, keep the observation but repeat the comparison before changing your priority.");
}


function craftTargets360(specs){
  const rows=new Map();
  for(const level of [10,15,20,25,30,40,50,60]){
    for(const s of specs){
      const choices=bands[s.classId+"-"+s.gear+"-"+level];
      for(const [slot,ids] of Object.entries(choices)){
        for(const id of ids){
          const [item,req,kind,trade,,stats]=equipment[id];
          if(kind!=="profession")continue;
          if(!rows.has(id)){
            const attrs=Object.entries(stats).map(([k,n])=>n+" "+statLabel[k]).join(", ");
            rows.set(id,[trade, (slotLabel[slot]||slot)+" · "+item+" #"+id,req?"Requires "+req:"Inspect tooltip",attrs,new Set()]);
          }
          rows.get(id)[4].add(s.name);
        }
      }
    }
  }
  if(!rows.size)return [];
  return [grid360("Which trades can make useful gear?",[
    "Choose one item near your current level and a second item you would still wear after the next ten levels. Compare the materials and skill needed for both with a commission from a guild crafter. A useful item made by a profession can be cheaper to order than to learn from scratch.",
    "The table combines fixed-stat examples from the level 10 to 60 equipment lists. Use the role column to separate different outfits. The required level refers to the wearer. Ask for the recipe’s skill, pattern source and binding rules before buying raw materials.",
    "For a simple price check, add the cost of buying every missing reagent to the sale value of those you already own. If a finished piece costs less than that total, consider buying it outright. If making it also earns a needed skill point, compare that saving with the cheapest alternative recipe."
  ],["Trade","Slot and item","Character level","Selected stats","Example builds"],
  [...rows.values()].sort((a,b)=>a[0].localeCompare(b[0])).map(([a,b,c,d,e])=>[a,b,c,d,[...e].join(", ")]))];
}
function travel360(name){
  const rows=Object.entries(reference.trainers).filter(([,entry])=>entry[0].includes(name)).flatMap(([id,[,locations]])=>
    locations.map(([side,npc,number,x,y,zone])=>[side,cities360[zone],npc+" #"+number,x+", "+y,weapons360[id]+" · #"+id]));
  return grid360(name+" · plan your first weapon-training trip",[
    "A starting character can already know some of the proficiencies below. Open your skills and check the exact weapon type on the next quest reward. Distinguish one-handed and two-handed choices. Filter by your faction, then search for the type you are missing.",
    "Group purchases by capital. If one trainer covers two skills, compare the total training price with the time and travel cost of coming back. A class trainer may know your next attack while the weapon trainer in the same city teaches the proficiency it requires.",
    "For polearms the reference lists level 20 and one gold. Check the actual trainer window for prices on other skills. Some proficiencies are irrelevant to the role you chose. Learn the type you will use on the next route before collecting alternatives.",
    "Once you arrive, use the first number for the horizontal map position and the second for the vertical position. Check the district and building if the NPC is missing at the point. Keep the old weapon until you have tested that your ordinary skills work with the new one."
  ],["Faction","City","Trainer","Map position","Proficiency"],rows);
}

// Olympus scoring is deliberately visible and reproducible. An objective ranks
// a bounded set of fixed stats, and never estimates an unknown proc or set bonus.
const labels361={...statLabel,hit:"hit",rangedHit:"ranged hit",crit:"crit",expertise:"expertise",blockValue:"block value",
  blockPct:"block",parry:"parry",feralAp:"feral attack power",spellPen:"spell penetration",sp:"spell power",
  spFire:"Fire power",spNature:"Nature power",spShadow:"Shadow power",spHoly:"Holy power",
  spFrost:"Frost power",spArcane:"Arcane power",spd:"swing time"};
const roles361={
  healer:[{heal:1,mp5:3,int:1,spi:0.5,crit:5,sta:0.2},"healing","sustain",
    "Repeat the same healing assignment. If a larger heal only adds overheal while you run out of mana, move toward sustain. Spend the extra mana on a cast that lands before the next damage spike."],
  shield:[{sta:2,defense:3,dodge:10,parry:10,blockPct:6,blockValue:0.4,armor:0.025,agi:0.6,str:0.4},"survival","pickup",
    "Keep your shield. Use the pickup column when a fresh add keeps running past you despite an on-time opener. Return to survival if the healer must break their normal cast sequence to keep you up."],
  bear:[{sta:2,defense:3,dodge:10,agi:1,armor:0.06,str:0.4},"Bear survival","pickup",
    "Compare armor in Bear Form. When you regularly survive the burst but lose an add, test the pickup set. Form attacks make weapon DPS a poor stand-alone measure."],
  cat:[{agi:2,str:1.5,ap:1,feralAp:1,hit:12,crit:10,expertise:8,sta:0.25},"Cat offense","hit covered",
    "Check the form on the character sheet. Recheck your finisher timing after the swap. Lost time away from the back of the target can outweigh small gains in a static comparison."],
  close:[{str:2,agi:1,ap:1,hit:12,crit:10,expertise:8,sta:0.25},"melee offense","hit covered",
    "Equip the intended weapon type and verify your main strike is available. Check the swing speed and ability damage before swapping. A faster weapon can change how you handle a proc or resource window."],
  bow:[{agi:2,ap:1,rap:1,hit:12,crit:10,sta:0.25,int:0.3},"ranged offense","hit covered",
    "Test Auto Shot with the new weapon before changing other gear. Inspect the interval between shots when moving. Compare the ranged attack values on the character sheet after changing your melee items."],
  spell:[{damageDone:1,sp:1,int:0.5,hit:10,crit:6,mp5:1.5,spi:0.2,sta:0.2},"spell offense","hit covered",
    "Use one spell school at a time when a piece boosts only that school. Check which spells actually dealt the most damage before spending gold. A school bonus earns nothing on a cast of a different school."]
};
function priorities361(s,slot) {
  const role=s.gear==="bear"?"bear":s.gear==="feral"?"cat":s.role==="Tank"?"shield":s.role==="Healer"?"healer":
    s.role==="Melee DPS"?"close":s.classId==="hunter"?"bow":"spell";
  const [base,left,right,why]=roles361[role], w={...base};
  // The melee leveling preset spends points 9–11 on Mental Dexterity, so
  // the conversion applies from the first worksheet at 20. Tanks score separately.
  const dexterity=s.classId==="shaman"&&s.gear==="enhancement"&&role==="close";
  if(dexterity)w.int=w.ap;
  if(role==="close"&&(s.classId==="rogue"||s.classId==="hunter"))Object.assign(w,{agi:2,str:1});
  const magic={fire:"Fire",frost:"Frost",arcane:"Arcane",shadow:"Shadow",affliction:"Shadow",elemental:"Nature"};
  if(role==="spell"&&magic[s.gear]) w["sp"+magic[s.gear]]=0.7;
  if(role==="bow"&&slot==="Ranged" || role==="close"&&["MainHand","SecondaryHand","TwoHand"].includes(slot)) w.dps=6;
  if(role==="shield"&&slot==="MainHand") w.dps=1;
  const v=role==="healer"?{...w,heal:0.4,mp5:6,int:2,spi:1}:
    role==="shield"||role==="bear"?{...w,sta:0.6,defense:1,agi:1,str:1,hit:10,expertise:6,ap:0.6,
      ...(role==="bear"?{feralAp:0.6}:slot==="MainHand"?{dps:4}:{})}:{...w,hit:0};
  // Stoneshatter only helps ranged attacks. Use the same hit cap in both
  // ranged columns and leave melee builds (including Survival) untouched.
  if(role==="bow"){
    w.rangedHit=w.hit;
    v.rangedHit=v.hit;
  }
  return {role,left,right,why:dexterity?why+" Both columns assume Mental Dexterity 3/3 for melee, giving each point of Intellect the weight of one attack power. Without that talent reduce the Intellect weight to zero. At ranks 1 and 2 use 33% and 66% of that weight.":why,w,v};
}
const round361=x=>Number(x.toFixed(2));
const place361=(s,key)=>key==="Ranged"&&["druid","shaman","paladin"].includes(s.classId)?"Relic":slotLabel[key]||key;
const stats361=stats=>Object.entries(stats).filter(([k])=>labels361[k]).map(([k,v])=>v+(k==="rangedHit"?"% ":" ")+labels361[k]).join(", ");
const method361={npc:"Boss",rare:"Rare",world:"Drop lead",profession:"Craft",questName:"Quest",vendor:"Vendor"};
function obtain361(id){
  const [name,req,kind,where,zone,,effect,more]=armory[id];
  let via=method361[kind]+" · "+where+(zone?" in "+zone:"");
  if(kind==="profession"&&more)via+=" "+more[1]+" · spell #"+more[2]+(more[4]?" · recipe item #"+more[4]:"");
  if(kind==="profession"&&more?.[5]?.gearQuestSkill)via+=more[5].ledgerSkill>1?
    " · GearQuest also lists skill "+more[5].gearQuestSkill+". Check your profession window.":
    " · Skill from GearQuest. The ledger has no specific threshold.";
  if(kind==="vendor")via+=more?.reals?" · "+more.reals+" Tarnished Undermine Reals · Booty Bay 28.5, 75.8":
    more?" · "+coin360(more):" · check tokens and reputation";
  return via;
}
function slotChoices361(s,level){
  const profile=candidates[s.classId+"-"+s.gear+"-"+level];
  const groups=[];
  for(const [slot,ids] of Object.entries(profile)){
    const {w,v}=priorities361(s,slot);
    const value=(id,weights)=>Object.entries(weights).reduce((n,[stat,weight])=>n+(armory[id][5][stat]||0)*weight,0);
    const rank=weights=>ids.map(id=>({id,score:round361(value(id,weights))})).filter(x=>x.score>0)
      .sort((a,b)=>b.score-a.score||a.id-b.id);
    const left=rank(w), right=rank(v);
    groups.push({slot,left,right,ids});
  }
  return groups;
}
function upgrade361(s,level,referenceIds,pre,basis){
  const groups=slotChoices361(s,level);
  const {left,right,w,v,why,role}=priorities361(s);
  const feat={healer:"sustain",shield:"threat",bear:"threat",cat:"hit",close:"hit",bow:"hit",spell:"hit"}[role];
  const caption=p=>p?armory[p.id][0]+" · "+p.score:"Read the effect";
  const choices=new Set(), tracks=[],before=[];
  const scoreRows=Object.entries({...w,...v}).map(([key])=>[labels361[key],w[key]||0,v[key]||0]);
  for(const k of ["MainHand","Ranged","SecondaryHand","TwoHand"]){
    const x=priorities361(s,k);
    if(x.w.dps)scoreRows.push([(slotLabel[k]||k)+" DPS",x.w.dps,x.v.dps]);
  }
  for(const {slot,left:a,right:b,ids} of groups){
    const top=a[0],other=b[0];
    const spare=a.find(p=>armory[p.id][2]!==armory[top.id][2]&&p.score>=0.65*top.score)||a[1];
    for(const p of [top,other,spare]) if(p)choices.add(p.id);
    if(slot==="Finger"||slot==="Trinket")for(const p of [...a.slice(1,3),...b.slice(1,3)])choices.add(p.id);
    const effectIds=ids.filter(id=>effects[id]);
    const backup=spare?caption(spare):top?"Only one positive score":armory[ids[0]][0]+" · "+(effects[ids[0]]?.[0]||"inspect");
    if(!top&&effectIds.length===ids.length&&ids.length){
      for(const id of ids)choices.add(id);
      tracks.push([place361(s,slot)+" · "+ids.length,"Choose by effect",effectIds.map(id=>effects[id][0]).join(" / "),"See the conditional choices below"]);
      continue;
    }
    if(!top)for(const id of ids)choices.add(id);
    tracks.push([place361(s,slot)+" · "+ids.length,caption(top),caption(other),backup]);
  }
  const index=new Map(groups.flatMap(x=>x.ids.map(id=>[id,x.slot])));
  const matching=[...referenceIds].filter(id=>index.has(id));
  const paths=[...new Set([...choices,...matching])].map(id=>{
    const [name,req,kind,src,region,stats,proc,info]=armory[id];
    let infoText="";
    if(kind==="profession"&&info?.[3].length)infoText=info[3].map(([n,key])=>n+" × "+key).join(", ");
    if(kind==="questName"&&info?.length)infoText=info.map(([i,name])=>name+" #"+i).join(" → ");
    const slot=index.get(id);
    return [place361(s,slot)+" · "+name+" #"+id+(req?" · level "+req:""),obtain361(id),
      stats361(stats)||effects[id]?.[1]||"Inspect the item effect",infoText||(proc?"Check the full effect on equip or use":"Check binding and access")];
  });
  const headline=s.name+" · "+(pre?"pre-raid":"level "+level);
  const hitLine=feat==="hit"?"Switch to the hit-covered column only when your intended attack against that target already meets its hit goal without this slot. If a swap loses essential hit, fix it elsewhere before accepting the change.":"Compare both columns against the same incoming damage pattern. Keep both pieces when you switch between assignments.";
  const diff=groups.find(x=>x.left.length&&x.right.length&&x.left[0].id!==x.right[0].id);
  const pivot=diff?"For "+(slotLabel[diff.slot]||diff.slot)+", the choice changes from "+armory[diff.left[0].id][0]+" to "+armory[diff.right[0].id][0]+" when you prioritize "+right+". Compare the source cost and stats below before committing.":"The same item can lead in both columns. Compare its backup before you repeat a long run.";
  const tables=[grid360(headline+" picks by slot",[
    "These are the leading fixed-stat options in "+index.size+" local item records for this build. The number next to a slot counts candidates. Each item score uses the weights below. Ties break by lower item ID for display only. The spare favors a different source within 35% of the lead, then the next score.",
    why+" "+hitLine,pivot,
    "Each row is an independent choice. The spare uses the first column’s weights. Compare a two-handed item against the combined score of a compatible main hand and off hand. Check unique limits before pairing rings or trinkets and take only one reward from a quest. Effects, sets, suffix rolls and restricted drops may change the choice. Check the acquisition table before buying or farming."
  ],["Slot · options",left,right,"Spare"],tracks),
  grid360(headline+" acquisition list",[
    "Find the slot winner or spare by name. Check the item number, required level and your faction’s route. A listed vendor or quest is one lead. Some rewards have different start points for each faction.",
    "Read the ingredient quantities as a single craft. Before buying a pattern, check whether the finished item can be traded. A quest chain is listed in the recorded order. Start at your first unfinished quest and skip any steps already credited.",
    ...(groups.some(x=>!x.left.length)?["For each unscored slot the table includes every sourced option. Read its effect and count qualifying events in a normal fight. For a bonus per cast, multiply the benefit by successful casts. For a timed effect, track how much of the duration you can actually use. Keep the current piece when the replacement depends on an ability absent from your build."]:[]),
    ...(matching.length?["The reference also mentions "+matching.length+" item IDs in this candidate pool. The table includes those options alongside the Olympus picks. An item mention can be an alternative or an ingredient."]:[])
  ],["Piece","Source","Recorded attributes","Materials or quest path"],paths),
  grid360(headline+" scoring worksheet",[
    "Multiply each recorded value by its column weight and sum the products for a single item. Enter 1 for a one-percentage-point bonus. Give unlisted stats zero for this comparison. These are Olympus planning weights. The scores do not predict DPS, healing or survival odds.",
    "Example from the first scored row. "+worked361(groups,s),
    "If your strongest contribution comes from a proc or a set, inspect the trigger, cooldown and uptime outside this calculation. A blank stat or missing slot means the fixed-stat method cannot decide it. The displayed route excludes known unconfirmed items, faction-exclusive records and random suffixes."
  ],["Attribute",left,right],scoreRows)];
  const special=[...index.keys()].filter(id=>effects[id]);
  if(special.length){
    for(const id of special)basis.push("https://www.wowhead.com/forever/item="+id);
    tables.push(grid360(headline+" conditional choices",[
      "Choose the effect that matches the assignment. A fixed-stat score cannot rank a silence against an extra heal. Compare uses over one whole encounter, then price the source against the easiest acceptable alternative.",
      "Use the trigger in the second column as your first filter. A tool with no eligible target does nothing for that mechanic. Recheck level, conditions and any shared cooldown in the client before exchanging a currency or rolling on loot."
    ],["Item and source","Take it for","Effect","How to decide"],special.map(id=>[
      armory[id][0]+" #"+id+" · "+obtain361(id),...effects[id]
    ])));
  }
  if(level>=30){
    const prior=slotChoices361(s,level-10);
    for(const x of groups){
      const past=prior.find(y=>y.slot===x.slot)?.left[0],now=x.left[0];
      if(!past||!now||past.id===now.id||now.score<=past.score)continue;
      before.push([slotLabel[x.slot]||x.slot,caption(past),caption(now),"+"+round361(now.score-past.score),obtain361(now.id)]);
    }
    if(before.length)tables.push(grid360(headline+" upgrades from level "+(level-10),[
      "If you already own the earlier pick, take the largest useful improvement you can reach on your route. The list compares positive score gains in the first column. Old items outside the newer candidate pool can still be equipped.",
      "Group shared destinations before you travel. Recheck the second column whenever a swap changes your hit needs, mana budget or threat."
    ],["Slot","Earlier choice","New target","Gain","Next stop"],before));
  }
  return tables;
}
// Use the role-specific set in TierSets.lua. Compare one threshold at a time
// with an actual item in the pool. No assumptions about the set item's stats.
function setTrade361(s){
  const {role,w,v,left,right}=priorities361(s);
  const cls=s.classId;
  const variant=s.gear==="enhancement_tank"?"melee":role==="healer"?"healer":
    ["shield","bear"].includes(role)?"tank":role==="spell"?"caster":"melee";
  const [name]=tier[cls].sets.find(([,r])=>!r||r===variant);
  const [threshold,detail]={
    "Grovekeeper Eclipse":["Demons","Compare Insect Swarm refreshes on a sustained target. Icy Veins reports three extra seconds at five pieces and Mobalytics reports four. Check the timer before planning your next Starfire."],
    "Grovekeeper Ferocity":["Demons","Five pieces shorten Shifting Power recovery by one second. If movement already delays every use by two seconds, test the standalone piece first."],
    "Grovekeeper Rage":["Defense","At three pieces Challenging Roar returns five minutes earlier. Keep it for planned pickup waves. At four, check dodges and parries on your opener separately from damage taken."],
    "Grovekeeper Raiment":["Healing","Three pieces halve the mana cost of Rebirth. Five shorten Swiftmend recovery by three seconds. Compare emergency casts you could actually land before a second hit."],
    "Wildstalker Armor":["Beasts","Three pieces shorten trap recovery by three seconds. At five, check whether the one-second reduction for Aimed Shot or Multi-Shot fits another shot before the next movement."],
    "Manaflare Regalia":["Elementals",s.gear==="frost"?"At five, sample Fingers of Frost triggers across several pulls. Count only charges you could spend.":s.gear==="fire"?"At five, count critical strikes before the target dies. The fourth Combustion critical matters only if the window lasts that long.":"At five, Arcane Power returns a minute earlier. Place the second use against the next vulnerability window and check the mana left to spend."],
    "Justice Armor":["Healing","At five, Holy Shock returns one second earlier. Compare the timing of the next damaging cast against the original cooldown before taking a weaker fifth item."],
    "Justice Battleplate":["Defense","Four pieces reduce enemy dodge and parry against your swings. At five, Forbearance ends ten seconds earlier. Check whether another defensive action is available inside those ten seconds."],
    "Justice Battlegear":["Undead","At five pieces Judgement returns half a second earlier. If four intervals are fully cooldown limited, the fourth repeat could arrive two seconds earlier. Check for competing actions."],
    "Vestments of Conviction":["Healing","Three pieces shorten Fear Ward recovery by a minute. At five, track whether one second off Penance or Prayer of Mending allows a useful repeat on the next spike."],
    "Raiments of Conviction":["Undead","At five, Devouring Plague returns one minute earlier. Count completed ticks before a swap. Extra casts on dying adds can overstate the gain."],
    "Grimstitch Armor":["Humanoids","At five, six Eviscerate or Death Mark uses save 30 Energy. Count only those finishers and subtract Energy wasted at the cap."],
    "The Spiritcaller":["Healing","Three pieces extend helpful Fire and Water totems by ten yards. Check distant parties before moving your totems. Five pieces shorten Riptide recovery by one second."],
    "The Spiritcaller's Rage":["Elementals","Three pieces extend helpful Air and Earth totems by ten yards. At five, Stormstrike recovers half a second sooner. Compare actual uses after movement."],
    "The Spiritcaller's Storm":["Elementals","Three pieces bring Earthbind Totem back two seconds sooner. At five, test the thirty seconds saved on Lightning Mastery against your next burst window."],
    "Demonheart Raiment":["Demons","At five, a Life Tap normally restoring 500 mana would return 600 at the same health cost. Only count the extra 100 if the mana bar has room."],
    "Battlegear of Glory":["Humanoids","At five, Bloodrage returns thirty seconds earlier. Check whether it covers the next pull and how much Rage is wasted near the cap."],
    "Battleplate of Glory":["Defense","Three pieces shorten Challenging Shout recovery by five minutes. At five, Last Stand returns a minute earlier. Mark the two dangerous hits before committing either cooldown."]
  }[name];
  const defense=threshold==="Defense", healing=threshold==="Healing", spell=role==="spell";
  const attr=defense?"defense":healing?"heal":spell?"sp":"ap";
  const amount=defense?7:healing?26:spell?21:36;
  const conditional=!defense&&!healing;
  const points=round361(amount*(w[attr]||0)),other=round361(amount*(v[attr]||0));
  const item=slotChoices361(s,60).find(g=>g.slot==="Head").left[0];
  const need=n=>round361(Math.max(0,item.score-n));
  return section(s.name+" · "+name+" or a standalone helm?",
    "Compare "+armory[item.id][0]+" (#"+item.id+", "+obtain361(item.id)+") at "+item.score+" points for "+left+" against a helm from "+name+". Keep all other equipment unchanged. Score the set helm’s own stats from its tooltip with the same weights.",
    "Start with "+(defense?"one matching piece":"three matching pieces")+" outside the head slot. Piece "+(defense?"two":"four")+" adds "+(healing?"up to 26 healing plus 9 spell damage. Count only the healing here":defense?"7 Defense":(spell?"up to 21 spell damage":"36 attack power")+" against "+threshold)+". That gives "+points+" points from the set for "+left+" and "+other+" for "+right+(conditional?" when every eligible attack lands on that creature type":"")+". The helm itself needs "+need(points)+" points to match or beat the standalone choice in the first column.",
    conditional?"If only half your relevant attacks target "+threshold+", budget "+round361(points/2)+" points instead. The helm then needs "+need(points/2)+". Against other creatures it needs the full "+item.score+". Weight by eligible attacks, excluding time spent waiting or moving.":healing?"The healing bonus feeds a spell coefficient. It does not add a flat 26 health to every cast. Compare effective healing after overheal and mana remaining at the end of the pull.":"Defense and Stamina cover different risks. Check that the trade still leaves enough health for the largest unavoidable hit before spending a token.",
    (s.gear==="enhancement_tank"?"This is the Enhancement melee set. The survival column gives attack power zero weight. Use the pickup column only after checking survival. ":"")+detail,
    "If you already have the same bonus without the new helm, add zero for that threshold. Replace a second slot on paper if it would recover a lost set bonus. Recheck the equipped counter before enchanting.");
}
function worked361(groups,s){
  const g=groups.find(x=>x.left.length);
  const {id,score}=g.left[0], weights=priorities361(s,g.slot).w;
  const factors=Object.entries(weights).filter(([k])=>armory[id][5][k]).map(([k,v])=>armory[id][5][k]+" "+labels361[k]+" × "+v);
  return armory[id][0]+" earns "+score+" points after rounding from "+factors.join(" + ")+".";
}

function hybridTraining361(plan,cls,tank) {
  const rows=plan.rows.map(([range,tree,name,action,gate])=>{
    const [lo,hi=lo]=String(range).split("–").map(Number);
    const offers=rankIndex[cls].filter(([level,,label])=>level>=lo&&level<=hi&&label)
      .map(([level,id,label,cost,needs])=>level+" · "+label+" #"+id+" ("+coin360(cost)+(needs?", "+needs:"")+")");
    return [range,tree+" · "+name,action+" · "+gate,offers.join(" / ")||"Check trainer for unindexed ranks"];
  });
  return grid360("Trainer visits for "+plan.title,[
    "Follow the same hybrid order as the opening table. Each row groups trainer offers between the first and last point shown. Purchases can require a spell outside the planned tree. Leave that purchase out and check the trainer again after reaching the necessary rank.",
    tank?"Equip the shield and verify Rockbiter before gathering a pack. Start with the nearest target, pick up the second before damage spreads, and keep enough mana for Earth Shock. Stop to recover if the next pull would leave you unable to cover an interrupt.":
    "When a trainer lists a talent-dependent rank, check whether the named ability is actually in this point plan. Use the first tree as your main role. At the first point spent elsewhere, compare how much mana the secondary role needs with the amount you keep available after a normal pull.",
    "Check active unlocks in the spellbook and key bindings. For a passive, compare the named effect before and after the point. Test a new healing rank on a damaged ally and a defensive rank during a predictable hit before relying on either in a dangerous pull."
  ],["Level","Hybrid order","Action and gate","Class training offers"],rows);
}
function checkpoints361(s,max,pvp){
  const {id,classId:cls,gear}=s;
  const available=training[cls].plans.filter(p=>p.spec===id);
  const selected=available.find(p=>max<=30&&p.level===30)||
    available.find(p=>pvp&&p.context==="pvp")||available.find(p=>p.level===60&&gear==="bear"&&p.context==="dungeon")||
    available.find(p=>p.context==="raid");
  const [lead,signal,follow,fallback]=landmarks[s.name];
  const rows=[];
  let spent=0;
  for(const [tree,name,n,cap] of selected.order){
    if(spent+10>max)break;
    const points=Math.min(n,max-9-spent),lo=spent+10,hi=lo+points-1;
    const record=trees[cls][tree].find(r=>r[0]===name);
    const buys=rankIndex[cls].filter(([level,sid,label])=>level>=lo&&level<=hi&&label);
    const summary=buys.map(([level,sid,label,cost,gate])=>level+" · "+label+" #"+sid+" ("+coin360(cost)+(gate?", "+gate:"")+")");
    rows.push([lo===hi?lo:lo+"–"+hi,tree+" · "+name+" "+points+"/"+cap,
      record[6]?"Passive":record[7]||"Check the active ability",
      summary.join(" / ")||"Check trainer for unindexed ranks"]);
    spent+=points;
  }
  return grid360(s.name+" · trainer stops alongside a level "+max+" build",[
    "Follow this "+selected.context+" path from a clean tree. At each stop, compare the new points against the next trainer visit. The trainer column includes named class ranks in that level interval across specializations. Check the spell ID, gated ranks and prices before buying. Skip any purchase you cannot use.",
    "Once you have "+lead+" and "+follow+", watch "+signal+" each time you change rank. Practice "+fallback+" separately so you know which ability remains available during movement or a target change. Compare your new resource cost with the next pull before putting every spell on its highest rank.",
    "When switching from another build, read down the talent column to the first different rank. A later matching rank does not guarantee that the earlier row still unlocks it. If the table shows a passive, test the affected ability rather than looking for a new action button."
  ],["Level","Point order","Talent type or cost","Class training offers"],rows);
}
function hybrids361(g,cls){
  const selected=[
    ["moonglow-druid","Moonglow",[31,0,20],
      "Lead with Balance for a caster leveling route. Switch out of Moonkin when healing demands it. For an urgent Swiftmend, select an ally carrying your own active Rejuvenation or Regrowth. Moonglow reduces damage-spell costs. Do not budget that discount into your healing spells."],
    ["stormcaller-shaman","Stormcaller",[31,20,0],
      "Prepare a lightning window at casting range. Commit Lightning Mastery when you can stand still, keeping enough mana for repeated Chain Lightning casts. Against one dangerous target, keep damage focused instead of allowing an uncontrolled bounce. Stormstrike needs melee contact."],
    ["wavebreaker-shaman","Wavebreaker",[0,20,31],
      "Give the threatened ally Riptide first. If a second nearby player also needs healing, aim Chain Heal at that same initial target to use the bonus. Save Stormstrike for a stable interval. This split stops below Spirit Weapons in Enhancement."],
    ["shaman-tank","Shield and Rockbiter",[17,23,11],
      "Build Enhancement first to reach Spirit Weapons. Check Rockbiter and a shield before taking threat. Water Shield arrives through the eleven Restoration points. The other indexed 0/20/31 split cannot reach Spirit Weapons, which needs twenty points spent before you can buy it. Do not assume the two splits handle threat identically."],
    ["shockadin","Holy Shock leveling",[33,5,13],
      "Start in Holy to reach Holy Shock early. Use an enemy target during a safe opening and preserve the next cast for an ally when healing is uncertain. Confirm your target before using Divine Favor. This leveling path takes melee tools later."],
    ["holy-paladin-guide-talents-rotations-races-and-more","Holy with Retribution support",[33,5,13],
      "Spend the first healing points before reaching into Retribution. Compare the mana left after each heal with your earlier raid preset. Save your instant Holy Shock until it covers a movement gap."],
    ["restoration-shaman-guide?","Restoration with Ancestral Knowledge",[0,5,46],
      "Learn Riptide and practice its direct-target interaction with Chain Heal before switching trees. The remaining points go to Ancestral Knowledge. Keep enough mana to replace a critical totem while healing."]
  ].find(([path,,split])=>(g.url.toLowerCase().includes(path)||path==="shockadin"&&/shockadin/i.test(g.title||""))&&
    ((g.point_splits||"").split(" | ").includes(split.join("/"))||path==="shockadin"));
  if(!selected)return [];
  const [,title,split,usage]=selected;
  const intent={
    "Moonglow":[[5,5,3,2,2,2,0,1,1,5,0,1,1,2,0,1],[],[5,0,5,3,0,0,3,0,0,3,1]],
    "Stormcaller":[[5,5,0,1,3,0,1,3,0,2,0,1,1,3,5,1],[0,5,5,2,3,0,3,1,0,0,0,1],[]],
    "Wavebreaker":[[],[0,5,5,2,3,0,3,1,0,0,0,1],[5,5,3,0,0,0,0,3,1,3,0,1,3,1,5,1]],
    "Shield and Rockbiter":[[5,5,0,3,0,0,1,3],[0,5,5,2,0,0,0,1,3,5,0,1,0,1],[5,5,0,0,0,0,0,0,1]]
  }[title];
  const treeNames=Object.keys(trees[cls]),choices=training[cls].plans.filter(p=>p.context==="raid");
  const order=split.map((n,i)=>i).sort((i,j)=>split[j]-split[i]);
  let level=10;
  const rows=[];
  for(const idx of order){
    const tree=treeNames[idx],talents=trees[cls][tree];
    const ranks=new Map();
    if(intent){for(const [k,n] of intent[idx].entries())if(n)ranks.set(talents[k][0],n);}
    if(!intent){
      if(cls==="shaman"){
        for(const [t,name,rank] of choices.find(p=>p.spec==="restoration").order)if(tree===t)ranks.set(name,rank);
      }else{
        // Keep the existing Holy order and add one rank of Divine Strength.
        for(const [t,name,rank] of choices.find(p=>p.spec==="holy").order)if(tree===t&&idx===0)ranks.set(name,rank);
        if(idx===0)ranks.set("Divine Strength",1);
        if(idx===1)ranks.set("Divine Intellect",5);
        if(idx===2)for(const [key,n]of [["Benediction",5],["Improved Judgement",2],["Conviction",3],["Seal of Command",1],["Pursuit of Justice",2]])ranks.set(key,n);
      }
    }
    let points=0;
    for(const [key,row,,cap,needs,,passive] of talents){
      const n=ranks.get(key);
      if(!n)continue;
      const lower=talents.filter(x=>x[1]<row).reduce((sum,x)=>sum+(ranks.get(x[0])||0),0);
      if(n>cap||lower<5*(row-1)||needs&&ranks.get(needs)!==talents.find(x=>x[0]===needs)[3])throw Error("Invalid "+title+" choice "+key);
      rows.push([n===1?level:level+"–"+(level+n-1),tree,key+" "+n+"/"+cap,passive?"Passive":"Check new action",needs||"Row "+row]);
      level+=n;
      points+=n;
    }
    if(points!==split[idx])throw Error("Invalid "+title+" budget in "+tree+" "+points);
  }
  return [grid360(title+" · Olympus hybrid "+split.join("/"),[
    "The totals follow "+treeNames.join(", ")+" in that order. This independent 51-point route spends the deepest tree first. It replaces the single-specialization spending paths below. Never add the two budgets together.",usage
  ],["Level","Tree","Ranks","Action","Gate"],rows)];
}

function tierRoute361(cls){
  const [example,two,three,four,five]={
    druid:["Grovekeeper · caster","1% hit","Nature’s Grasp refreshes 15 seconds earlier","Up to 21 spell damage against demons","Insect Swarm duration · Mobalytics lists +4 seconds, Icy Veins lists +3. Check the live timer."],
    hunter:["Wildstalker","1% attack and cast speed","Trap recovery shortened by 3 seconds","36 attack power against beasts","Aimed Shot, Multi-Shot and Strider Kick each return 1 second earlier"],
    mage:["Manaflare","1% hit","Counterspell returns 5 seconds earlier","Up to 21 spell damage against elementals","Arcane Power recovery −60 seconds, Combustion through 4 criticals, Fingers of Frost chance +5%"],
    paladin:["Justice · healing","10 Spirit","Blessing of Protection returns 30 seconds earlier","Up to 26 healing and 9 spell damage","Holy Shock returns 1 second earlier"],
    priest:["Conviction · healing","10 Spirit","Fear Ward returns 60 seconds earlier","Up to 26 healing and 9 spell damage","Penance and Prayer of Mending return 1 second earlier"],
    rogue:["Grimstitch","1% hit","Kidney Shot returns 3 seconds earlier","36 attack power against humanoids","Pay 5 less Energy for Eviscerate or Death Mark"],
    shaman:["Spiritcaller · melee","1% attack and cast speed","Friendly Air and Earth totem radius +10 yards","36 attack power against elementals","Stormstrike returns 0.5 seconds earlier"],
    warlock:["Demonheart","1% hit","Banish cast shortened by 1.5 seconds","Up to 21 spell damage against demons","Life Tap restores 20% more mana for the same health"],
    warrior:["Glory · melee","1% attack and cast speed","Intimidating Shout returns 30 seconds earlier","36 attack power against humanoids","Bloodrage returns 30 seconds earlier"]
  }[cls];
  const paths=[["Head","The Eyes of the Spire","Upper Blackrock Spire"],["Shoulders","The Weight of the World","Stratholme · both Live and Undead"],
    ["Chest","Heart of Flesh, Heart of Stone","Shaper’s Terrace"],["Hands","Blood Pact","Dire Maul West"],
    ["Legs","A Kingly Tribute","Dire Maul North"],["Feet","The Path of Frost","Scholomance"]];
  return [
    grid360("Trade a Corrupted token for your armor",[
      "After a token drops, go to Mount Hyjal and look beside the tower mailbox for Loren Ravenlock. The inn mailbox is a separate location. Take the slot quest before traveling and check your log for the exact objective.",
      "A dungeon in the last column is a quest destination. Running it before you have the token does not establish a source for the token. Treat the reported Barrow Deeps connection for hands and legs as speculative.",
      "Return to Loren with the completed objective. Compare the reward name and role with the table for your class below. Check what happens to your equipped set counter before accepting."
    ],["Slot","Bring","Quest","Dungeon"],paths.map(([slot,q,zone],i)=>[slot,tier[cls].tokens[i][1],q,zone])),
    grid360(example+" · bonus thresholds",[
      "Use the named variant for this calculation. Count matching equipped pieces after the proposed swap. Four pieces supply the first three effects. Replacing one with a stronger standalone item can be sensible when the fourth bonus has no target in the next encounter.",
      "Compare each cooldown change with the timing of actual mechanics. A shorter cooldown has little value when a different action already covers every occurrence."
    ],["Pieces","Additional effect"],[[2,two],[3,three],[4,four],[5,five]])
  ];
}

// Numeric costs, vendor locations and set breakpoints checked against all nine
// Mobalytics class PvP pages. The role-specific bonus is the displayed set.
function honor361(cls){
  const [variant,power,utility]={
    druid:["Feral","40 attack power","15% more outdoor movement speed in Bear, Cat or Travel Form"],
    hunter:["Hunter","20 Agility","Concussive Shot returns 1 second sooner"],
    mage:["Mage","up to 23 spell damage and healing","Blink returns 2 seconds sooner"],
    paladin:["Holy","up to 44 healing and 15 spell damage","Hammer of Justice returns 10 seconds sooner"],
    priest:["Healing","up to 44 healing and 15 spell damage","Psychic Scream gains 1 second of duration"],
    rogue:["Rogue","40 attack power","Gouge returns 1 second sooner"],
    shaman:["Enhancement","40 attack power","Shock critical strike chance rises by 2%"],
    warlock:["Warlock","up to 23 spell damage and healing","Immolate takes 0.2 seconds less to cast"],
    warrior:["Warrior","40 attack power","Intercept returns 5 seconds sooner"]
  }[cls];
  const costs=[
    ["Shoulders",6350,"Arathi Basin",10,12,2250],["Hands",7500,"Warsong Gulch",10,10,2250],
    ["Feet",7500,"Darkspear Islands",10,9,1500],["Head",9000,"Alterac Valley",15,13,2650],
    ["Legs",9000,"Warsong Gulch",15,12,2650],["Chest",9350,"Arathi Basin",15,13,2650],
    ["Wrist",4500,"Warsong Gulch",10,8,1200],["Waist",6000,"Arathi Basin",10,8,1500]
  ];
  return [
    grid360("Buy a Premier PvP set by breakpoint",[
      "In Stormwind go to Old Town near 75.8, 67 for Captain Dirgehammer. In Orgrimmar look for Lady Palanseer around 37, 65 in the Valley of Strength. Select the correct role before checking the prices. The comparison below uses the listed rare pieces for both factions.",
      "If you start with nothing, shoulders and hands activate two pieces for 13,850 Honor and ten marks each from Arathi Basin and Warsong Gulch. Buy feet and head next for 16,500 more. Substitute legs for head at the same Honor cost if you have spare Gulch marks.",
      "The six bonus slots need 48,700 Honor. Wrist and waist bring that to 59,200 without advancing the set counter. Budget 35 marks each from the Basin and Gulch, 15 from Alterac Valley and 10 from Darkspear Islands for all eight. Spend before reaching 25,000 Honor.",
      "At level 60 check the rank column for each Premier Emboldened Seal. Match the seal to the rare slot in your bag before using it. The combined seal bill is 16,650 Honor. All eight rare pieces plus their upgrades total 75,850 Honor."
    ],["Slot","Rare Honor","Marks","Rank for seal","Seal Honor","Combined Honor"],
      costs.map(([slot,cost,bg,n,rank,seal])=>[slot,cost,n+" · "+bg,rank,seal,cost+seal])),
    grid360(variant+" · protect the set bonus during upgrades",[
      "Count rare and epic pieces separately. With six rare slots, converting two leaves four rare and two epic. Converting a third changes both counters to three and moves the utility effect to the epic set. Check each equipped counter before spending a seal.",
      "Upgrade wrist and waist independently at rank eight if the base stats help. For the first three bonus upgrades, feet, hands and shoulders cost 6,000 Honor in seals and require reaching rank twelve. If buying for a different role, check its specific bonus on the vendor tooltip."
    ],["Effect","Rare pieces","Epic pieces"],[[utility,4,3],[power,2,6],["20 Stamina",6,2]])
  ];
}
function pets361(){
  const families=[
    ["Bear","Swipe","Try a two-enemy pull with no nearby crowd control."],
    ["Gorilla","Thunderstomp","Wait until the tank has positioned every nearby enemy."],
    ["Carrion Bird","Demoralizing Screech","Check whether another player already applies the reduction."],
    ["Turtle","Shell Shield","Keep the defensive button for a predictable burst."],
    ["Boar","Charge","Delay your opener until the pet reaches the target."],
    ["Spider","Web","Practice pinning a runner before a second pack."],
    ["Crab","Pinch","Reserve for the enemy you must keep close."],
    ["Hyena","Tendon Rip","Check the target for movement immunity before committing."],
    ["Bat","Sonic Blast","Keep a second answer ready if the target resists."],
    ["Cat","Prowl","Compare time to first contact with and without stealth."],
    ["Wolf","Furious Howl","Check which allies are in range before the burst."],
    ["Wind Serpent","Lightning Breath","Compare a moving opponent against a stationary target."],
    ["Core Hound","Lava Breath","Confirm tame eligibility and a safe path before traveling."],
    ["Scorpid","Scorpid Poison","Allow the effect to finish before applying breakable control."],
    ["Raptor","Savage Rend","Use a durable target to measure the whole effect."],
    ["Bird of Prey","Mine!","Verify the available target type and range in the spellbook."],
    ["Crocolisk","Dismember","Inspect the combat log before issuing a second command."],
    ["Fox","Trickster’s Dance","Practice recall after the ability before taking it into a group."],
    ["Tallstrider","Dust Cloud","Check the area for controlled enemies first."]
  ];
  return [
    grid360("Compare nineteen companion families",[
      "Check Beast Lore before investing in food. Keep your primary pet stabled and tame a candidate that already knows the ability rank you want. Let it use that rank in combat until you learn it, then return to the stable. Open Beast Training with your original companion active. Check its level, family and available points before teaching.",
      "A pet with idle Focus may benefit from a second attack. If the special you need is constantly unavailable, disable automatic spending on a lower priority attack. Watch the happiness icon after combat and feed a compatible meal. Loyalty affects the training budget.",
      "For an attack-speed comparison, scout Feral Mountain Lion in Hillsbrad and check its 1.2-second interval against your current companion. Record time in contact and interruption attempts on the same kind of caster. A fast animal that cannot reach the target gives little pressure."
    ],["Family","Ability","Practice"],families)
  ];
}
function coefficients361(){
  const entries=[
    ["Bane of Doom",400,1,0],["Shadow Bolt",85.7,1,0],["Shadowburn",42.9,1,0],
    ["Immolate",20,5,13],["Wrack",0,6,28.6],["Corruption",0,6,20],["Bane of Agony",0,12,13.3],
    ["Drain Soul",0,5,10],["Drain Life",0,5,10],["Siphon Life",0,10,5],["Hellfire per target",0,15,2.2]
  ];
  return grid360("Estimate the gain from 50 more spell power",[
    "Use the full column for a completed spell on one target. The early column includes the direct component and at most two ticks. A delayed single hit still has to land. If the enemy dies before Doom resolves, that extra spell power contributed nothing through Doom.",
    "For example, two Wrack ticks use 57.2% together and add 28.6 damage with this swap. Six ticks add 85.8. Separate the direct portion of Immolate from its periodic portion. Agony uses an averaged coefficient for planning because its damage builds over time.",
    "These are arithmetic estimates before talents, crits and mitigation. Compare only trained spells and include your actual hit chance and cast time when choosing between two spells."
  ],["Spell","Direct %","Per tick %","Ticks","Gain through tick 2","Full gain"],
    entries.map(([name,d,n,p])=>[name,d,p,p?n:0,round361((d+Math.min(2,n)*p)/2),round361((d+n*p)/2)]));
}
