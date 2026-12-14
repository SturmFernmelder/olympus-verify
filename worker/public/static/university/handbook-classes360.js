// Original Olympus handbook, 13 December 2026. This builds the relevant parts
// of a class manual from our reviewed courses, practice notes and local facts.
// It never imports a publisher's talent choices, rotations or guide prose.
import {training,bands,equipment,tier,firstTen,reference,rankIndex,materials,trees} from "./handbook-classes360-data.js";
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
  const path = source==="profession" ? "crafted with "+who :
    (source==="questName" ? "reward from "+who : who)+(where ? " in "+where : "");
  const values=Object.entries(stats).filter(([k])=>statLabel[k]).map(([k,v])=>v+" "+statLabel[k]);
  return name+" (#"+id+(req ? ", req. "+req : "")+") · "+path+" · "+values.join(", ");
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

function interfaceGuide(s) {
  const [a,b,c]=starts[s.classId], [cue,action]=decisions[s.name];
  return section("Set up "+s.name+" controls",
    "Put "+a+" and "+b+" on reachable keys, then bind "+c+" separately. Place your main resource directly under the cast bar and the target’s important effects beside it. Keep each frequently used response reachable while strafing in both directions.",
    "Create a character-specific macro for one learned ability. Use the first line “#showtooltip "+a+"” and a separate second line “/cast "+a+"”. Use the localized spellbook name and a compatible target. Try it beside the regular action button before replacing a binding.",
    "If the button stays dark, verify the spell is learned and usable in this form, stance or equipment set. Return the original button to the bar to isolate the problem. Avoid automatic spell sequences when the next action depends on a proc, a target change or an interrupt.",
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
      "The indexed level marks a training stop. Repeated names can represent later ranks. Quest numbers distinguish unlocks from ordinary purchases. Confirm the exact route with your own trainer.",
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
  const short=/\/level-[23]0-|\/bis\/.+\/[2345]0\//.test(path);
  const target=numberFrom(g);
  const profession=topic.includes("Professions"), enchants=topic.includes("Enchants");
  const pvp=topic.includes("PvP")||path.includes("pvp");
  const macros=topic.includes("Interface")||path.includes("macro");
  const leveling=topic.includes("Leveling")||topic.startsWith("Level ")||path.includes("leveling");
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
  const lesson=(lines,where,prefix="")=>{
    for(const [key,title,steps] of lines) if(where(key,title)) sections.push(section(prefix+title,...steps));
  };
  const classLesson=pattern=>lesson(course.lessons,(_,title)=>pattern.test(title));
  const specLesson=(s,pattern)=>lesson(s.ref.lessons,(key,title)=>pattern.test(key+" "+title),s.name+" · ");
  const first=specs[0];
  const category= (race ? raceNames[race]+" "+name+" · first ten levels" :
    (whole?name:tank?"Shaman tank":specs.map(s=>s.name).join(" / "))+" · "+
    (tierOne?"Tier 1 token route":raceChoice?"race and trade choices":raid?"raid assignments and equipment":
      path.includes("/quest-chain/")?path.split("/").at(-1).replaceAll("-"," "):
      equipmentFocus?"equipment and stats at "+target:topic.replaceAll(" | "," and ")));
  if(race){
    sections.push(...early(cls,race));
    basis.push("ForeverDB · indexed trainer and quest IDs for "+raceNames[race]+" "+name,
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
      "Compare the level 10 column before planning a shared leveling route. A quest number marks a stop to investigate with that race’s starting trainer. Different quest IDs for the same skill can send party members to different places. Resolve those stops before grouping for a longer trip.",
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
    if(cls==="hunter")gaps.push("This covers pet training and comparison. The local files do not verify every family ability or tame location.");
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
    if(tierOne)gaps.push("Two token sources and the current set bonus values need confirmation. Verify the role variant at the exchange before spending a token.");
  }
  if(whole||raid||hybrid||leveling)classLesson(/What Forever changes|Mana economy/);
  if(!race&&(!whole||(!tierOne&&!classQuest&&!raceChoice&&!profession))){
    sections.push(section(name+" · before you train",firstPull[cls],starts[cls][3],
      "Use only the actions you have learned. The later examples assume access to the named talents and spells. Where a current tooltip differs from this snapshot, follow the current spellbook."));
  }
  if(loose)gaps.push("This is an Olympus approach to the topic. The exact player build, custom variant or hybrid point allocation is unverified.");
  if(equipmentFocus||leveling||enchants||tierOne||tank||(!whole&&!race&& !classQuest)){
    basis.push(gearNote);
    if(equipmentFocus||leveling||tierOne||tank){
      sections.push(section("How to use the equipment choices",
        "Start with your weakest slot. These examples pair attainable quest, craft and boss sources with selected stats. The local index excludes unconfirmed items, random suffixes and faction-exclusive rewards. It may omit a stronger proc or a newer drop.",
        "Each slot stands on its own. Compare a two-handed option against both pieces of the one-handed setup together. Confirm armor proficiency, weapon compatibility, quest prerequisites and required level before committing. A listed source can still require a group, a reputation or a lengthy chain.",
        "Check the live tooltip for procs, set bonuses and special restrictions. Take an attainable alternative when the first item would interrupt your leveling route. A raid assignment or loot rule always comes from Olympus channels."));
      if(equipmentFocus)gaps.push("These are item comparisons using recorded stats. A complete best-in-slot ranking across all drops, procs and phases has not been validated.");
    }
  }
  const compare=specs.length>1;
  const seenTrees=new Set();
  const raidRoles=new Set();
  for(const s of specs){
    if(whole && (classQuest||race||profession||raceChoice)){
      sections.push(header(s));
      continue;
    }
    if(macros) sections.push(interfaceGuide(s));
    const focus=attention(s,topic);
    if(focus)sections.push(focus);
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
