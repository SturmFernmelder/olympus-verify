// Original practice routes for the consolidated class books. The November
// calculator remains an archive. Apply the December changes to lesson text
// only, leaving the historical rank descriptions and import codes intact.
// Hotfixes: worldofwarcraft.blizzard.com/en-us/news/24315281, through Dec 11.
export function currentClassStep(slug, text) {
  if (typeof text !== "string" || typeof slug !== "string") return text;
  if (slug === "class/priest/shadow" || slug === "class/priest") {
    return text
      .replace("Shadow Weaving now boosts only your own Shadow damage: 2% per stack, up to 5 stacks, with a 33% chance per spell at rank 1 and every time at rank 3.",
        "Shadow Weaving increases your own Shadow damage by 3% per stack, up to 15% with five stacks. Shadow damage spells apply a stack with a 33%, 67% or 100% chance at ranks 1, 2 or 3.")
      .replace("the Shadow damage the target takes from you by 2% for 15 sec", "the Shadow damage the target takes from you by 3% for 15 sec")
      .replace("Each stack adds 2% to the Shadow damage the target takes from you", "Each stack adds 3% to the Shadow damage the target takes from you");
  }
  if (slug !== "class/paladin" && !slug.startsWith("class/paladin/")) return text;
  if (text.startsWith("Spiritual Focus keeps ")) {
    return "At 5/5, Spiritual Focus gives Flash of Light, Holy Light and Light’s Vigil a 70% chance to avoid cast pushback when you take damage. Leave time for a delayed heal if enemies are hitting you.";
  }
  if (text.includes("Seal of Fury") && text.includes("absorb worth half")) {
    return "Learn Seal of Fury and Righteous Fury at level 10. The Seal absorbs damage equal to 100% of the damage it deals. Judging it taunts from 10 yards.";
  }
  if (text.includes("Oath of Light") && text.includes("up to 400")) {
    return "Put Oath of Light on your assigned tank. It lasts 60 minutes and improves your Holy Light, Flash of Light and Holy Shock on that ally. The December update increased the bonuses by roughly half.";
  }
  if (text.includes("Improved Righteous Fury") && text.includes("by 9%")) {
    return "With Righteous Fury active, Improved Righteous Fury reduces damage taken by 4%, 8% or 12% at ranks 1, 2 and 3.";
  }
  return text.replace("raises all threat by 33% and adds a further 90% threat bonus to Holy damage", "raises all threat by 80%");
}

function holyPaladin() {
  return [
    {
      title: "Your first healing assignment",
      steps: [
        "Ask who takes the first hit, who covers that player when you move and which party takes the next group hit. Put the tank and the second healer where you can see both health bars. Show missing health, incoming heals, dispellable effects and group numbers.",
        "At level 60, put Oath of Light on your tank. Keep Flash of Light, Holy Light and Holy Shock on distinct keys. Bind Light’s Vigil next to Holy Shock so you can find both during movement. Give Cleanse and Lay on Hands separate keys you can reach without opening the spellbook.",
        "Check Righteous Fury is off before you heal. If you just tanked, also change away from Seal of Fury. Judging it can pull the enemy off the new tank. Pick Seal of Light for group recovery or Seal of Wisdom for a sustained fight when your assignment allows safe attacks.",
        "Before the first pull, agree on Blessing of Kings for general stats, Blessing of Wisdom for mana users or Blessing of Might for melee. Coordinate with the other Paladins so you cover different needs. Check that any player who died has their blessing back."
      ]
    },
    {
      title: "Choose a heal before the next swing",
      steps: [
        "Use the next damage event as your deadline. Compare the health missing when your heal will land with your recent ordinary, noncritical heals on that same player. An Oath target and another player can give you very different answers.",
        "For example, suppose a tank has 900 health and the next hit for 1,200 is due in two seconds. A 1.5-second Flash of Light that normally restores 500 leaves roughly 200 health after the hit. With travel, pushback or a second enemy in play, that margin can disappear. Move the cast earlier, use an instant or call for help."
      ],
      columns: ["What you see", "Cast or prepare", "When to change course"],
      rows: [
        ["Small regular losses", "Flash of Light. Keep the tank in sight while watching the next target.", "If the deficit grows after two casts, time Holy Light for the next swing."],
        ["Large predictable hit", "Begin Holy Light before impact so it finishes just after damage.", "If the hit misses and no further damage is due, move to cancel an unnecessary cast."],
        ["Infusion of Light appears", "At 2/2 your next Holy Light casts one second faster within 15 seconds. Read the cast time on your bar.", "Spend it on a meaningful deficit. The shorter cast still costs mana."],
        ["Moving or too late for a cast", "Holy Shock on the ally. Its friendly range is 40 yards. Use the instant to reach a safe casting spot.", "If Shock is unavailable, call the player’s name for backup immediately."],
        ["An incoming heal would already cover the tank", "Check its arrival time, then heal the next person at risk.", "Keep your cast if the other healer is moving, interrupted or out of range."],
        ["The next hit would kill the target", "Use Lay on Hands if available and ordinary heals cannot arrive. Call for someone to take over.", "Recheck your own mana immediately and tell the tank before another pull."]
      ]
    },
    {
      title: "From the first Holy Light to a dungeon healing kit",
      steps: [
        "Keep two outfits while leveling. For solo quests, keep a strong weapon and use Holy Strike and Judgement between swings. For a healing run, bring Intellect and healing pieces, drinking water and a shield if you are taking physical hits.",
        "Before a boss, heal the tank through one ordinary pack. Learn how much each spell restores and how long you can cast before drinking. If you spend most of your mana on that pack, postpone offensive spells and tell the tank when to pause."
      ],
      columns: ["Level", "Visit or skill", "Practice on the next pull"],
      rows: [
        ["1–9", "Holy Light, Judgement at 4, Holy Strike at 6 and Purify at 8", "Finish a solo fight with enough mana to heal. Use Purify on a poison or disease you can remove."],
        ["10–19", "Lay on Hands at 10, The Tome of Divinity for Redemption at 12, Blessing of Wisdom at 14", "Finish the resurrection quest before offering to heal a dungeon. Put Redemption somewhere accessible after a wipe."],
        ["20–29", "Flash of Light, Blessing of Kings and Consecration at 20, Concentration Aura at 22", "Heal a pack with Flash first. Use Holy Light when the tank falls behind. Keep Consecration away from controlled enemies."],
        ["30–39", "With 21 Holy points take Holy Shock. Train Seal of Light at 30, Divine Shield at 34, Fire Resistance Aura at 36 and Seal of Wisdom at 38.", "Keep a friendly target inside 40 yards. The hostile Shock range is only 20 yards. Avoid moving toward an enemy at the cost of tank coverage."],
        ["40–49", "Light’s Vigil with 31 Holy points, Cleanse at 42", "Pick a group member before a party hit. Practice triggering Vigil and returning to the tank. Use Cleanse when a removable magic effect needs attention."],
        ["50–60", "Check Holy Light at 54, Holy Shock at 56 and Flash of Light at 58. Check Fire Resistance Aura at 60.", "Refresh your action bars after training. Compare actual casts against the same wounded ally before setting your raid healing thresholds."]
      ]
    },
    {
      title: "A continuous talent path from 10 to 60",
      steps: [
        "This route matches the 21/0/0 dungeon preset at level 30 and finishes at the 32/14/5 raid preset. Spend ranks from left to right within each row. The final preset can suggest a different purchase order because its job is to describe the finished build.",
        "The first point arrives at 10. At 30 you have 21 points, so this route deliberately waits until 31 for Oath of Light. The trainer’s level 40 entry for Holy Shock is a later rank. The talent provides the first one."
      ],
      columns: ["Levels", "Spend in this order", "Result"],
      rows: [
        ["10–19", "Spiritual Focus 5, Healing Light 3, Reverence 2", "10 Holy. Gain a 70% chance to avoid pushback on Flash of Light, Holy Light and Light’s Vigil, 12% healing on your three direct heals and 30% mana regeneration while casting."],
        ["20–25", "Divine Favor 1, Illumination 5", "16 Holy. Use Divine Favor on a planned critical heal. Watch the mana gained."],
        ["26–30", "Divine Precision 2, Infusion of Light 2, Holy Shock 1", "21 Holy. Flash of Light and Holy Shock criticals open a faster Holy Light."],
        ["31–34", "Oath of Light 1, Boundless Light 2, Purifying Power 1", "25 Holy. Mark one ally and use the extra Shock critical chance on others."],
        ["35–41", "Holy Power 5, Light’s Vigil 1, Purifying Power 1 more", "32 Holy. Take Vigil at 40. At 41, Cleanse and Purify will cost 20% less when learned."],
        ["42–51", "Protection · Divine Intellect 5, Precision 1, Guardian’s Favor 2, Sacred Duty 2", "10 Protection. Gain 10% total Intellect and earlier access to key protective cooldowns."],
        ["52–55", "Protection · Templar’s Bulwark 1, Improved Hammer of Justice 3", "14 Protection. Gain an emergency personal absorb and more frequent stuns."],
        ["56–60", "Retribution · Benediction 5", "5 Retribution. Save 10% on instant abilities. Hard-cast Holy Light still needs its own budget."]
      ]
    },
    {
      title: "When to trade personal protection for critical heals",
      steps: [
        "Stay 32/14/5 when physical adds, stuns and personal survival cost you casts. Templar’s Bulwark absorbs up to your maximum health for eight seconds and applies Forbearance. Check that debuff before relying on another protective cooldown.",
        "For a 33/5/13 hybrid, keep the 32 Holy points above and add one point in Improved Seals. Keep Divine Intellect 5 in Protection. Spend 5 in Benediction, 3 in Conviction, 3 in Sanctified Judgement and 2 in Pursuit of Justice. This is a complete alternative at 60. Reassign points before your next group.",
        "Conviction gives six percentage points of critical chance to spells and attacks. Pursuit of Justice gives 15% movement speed and does not stack with other speed increases. The extra Holy point helps your solo damage. If you seldom judge, value this route mainly for criticals and movement.",
        "Test both choices against the same kind of boss. Record deaths while moving, unused mana at the kill and how often a protective cooldown would have saved a cast. A long fight with safe positioning can reward criticals. Repeated deaths before the last phase favor the defensive build."
      ]
    },
    {
      title: "Oath, critical heals and the December changes",
      steps: [
        "Oath of Light lasts 60 minutes. One Paladin can maintain it on one ally. It improves Holy Light, Flash of Light and Holy Shock on that ally. The 7 December 2026 changes increased the bonuses by about half and raised Holy Shock’s base healing by 20% before modifiers. Use current tooltips when setting health thresholds.",
        "Boundless Light at 2/2 adds 30 percentage points of Holy Shock critical chance on allies outside your Oath. Keep the Oath on the player under steady pressure. If that player is safe and a second ally is about to die, the off-target instant has extra value. Never budget a random critical as guaranteed healing.",
        "Divine Favor has a two-minute cooldown and guarantees the next eligible Flash of Light, Holy Light or Holy Shock critical. Choose the spell before activating it. A damage cast or a small top-up can waste the effect. Holy Power at 5/5 increases the healing bonus of a critical by 50%. It does not add 50% to every heal.",
        "At 5/5 Illumination, an eligible critical heal returns half the spell’s base mana cost. A critical on a spell with a base cost of 300 returns 150 mana. Four such criticals return 600. Compare this with actual mana gained in your log, especially when an item reduces the price you pay."
      ]
    },
    {
      title: "Time Light’s Vigil around a party hit",
      steps: [
        "Suppose the raid takes damage in eight seconds. Choose an ally in the party likely to take the most damage. Confirm their group number and where they plan to stand. If they will run out of range, choose a second player in that party.",
        "Cast Light’s Vigil while the tank is stable. It takes 1.5 seconds to prepare and lasts 30 seconds. Each Paladin can maintain one Vigil per party. Leave Holy Shock ready as the damage approaches. If you need Shock for an emergency, tell the other healer your group response may be late.",
        "As the bars drop, cast Holy Shock on the marked ally. The party heal follows that player’s party, even when other injured players stand closer to you. Check which bars rose and whether Holy Shock is available again. The triggering Shock incurs no cooldown. Reassess the tank before spending another instant.",
        "The six-second Vigil cooldown can invite an expensive habit. At the listed 730 mana, three preparations cost 2,190 before any Shock or refunds. If the next wave hits just one player, spend a direct heal and preserve the next group cast."
      ]
    },
    {
      title: "Budget mana for the last minute",
      steps: [
        "Before the pull, add the cost of one Light’s Vigil, one Holy Shock and two emergency Holy Lights from your spellbook. Mark that total as your reserve for a dangerous wave. Work backward from the last phase to decide how much you can spend early.",
        "For example, with 3,000 mana left and a reserve of 1,400, you can spend 1,600 before the wave without relying on regeneration. Over 40 seconds that is 200 every five seconds. If your last ten seconds already cost 650, tell the other healer and cut optional damage first.",
        "If you have enough time, compare effective healing per mana. A heal for 1,200 into a 450 deficit gives 450 useful healing. At 300 mana that is 1.5 per mana. A smaller cast covering 400 at a cost of 100 gives 4 per mana. Choose the larger heal if those last 50 health determine survival.",
        "Use a Major Mana Potion once the missing mana can absorb its return and the next danger justifies spending it. Check the item cooldown before planning a second use. In a short final phase, spend the reserve if it prevents a death."
      ]
    },
    {
      title: "Pick a pre-raid helm and a dungeon route",
      steps: [
        "Price a finished Whitesoul Helm from a blacksmith before commissioning a Living Crown from a leatherworker. The first is plate usable at 55 with 35 healing, 15 Intellect, 15 Spirit and 629 armor. The second is leather usable at 56 with 73 healing, 18 Intellect, 14 Spirit and 152 armor.",
        "The Crown adds 38 healing and 3 Intellect while giving up 1 Spirit and 477 armor. It is a strong throughput option when your tank keeps melee attackers away. Keep the plate helm if physical damage is killing you, or spend the price difference on another weak slot. Added healing scales with the spell. It does not restore a flat 38 extra health per cast.",
        "Choose a run by the slots you still need. These are possible rewards. Ask which bosses the group plans to visit before committing."
      ],
      columns: ["Destination", "Target and drop", "Why go"],
      rows: [
        ["Eastern Plaguelands", "Finish the chain ending in In Dreams for Fordring’s Seal.", "37 healing, 6 Intellect and 5 Stamina in a ring. Check the other quest rewards before choosing."],
        ["Dire Maul East", "Alzzin the Wildshaper · Whipvine Cord", "29 healing and 6 mana every five seconds. Good when a belt offers little regeneration."],
        ["Dire Maul West", "Illyanna Ravenoak · Padre’s Trousers", "37 healing, 20 Intellect and 7 mana every five seconds. A separate wing from Alzzin."],
        ["Scholomance", "Kirtonos the Herald · Loomguard Armbraces", "29 healing, 7 Intellect, 6 Stamina and 3 mana every five seconds."],
        ["Stratholme", "Ramstein the Gorger · Animated Chain Necklace. Check for Stonespine for Verdant Footpads.", "The necklace adds 33 healing. The boots add 38 healing and 5 mana every five seconds. Treat Stonespine as a bonus."]
      ]
    },
    {
      title: "Spend your first 125 Tarnished Undermine Reals",
      steps: [
        "Visit Pix Xizzix in Booty Bay near 28.5, 75.8. Compare the net gain after removing your old equipment. A weak trinket makes Serenity Field a good first purchase. A poor cloak and frequent Holy Light casts can favor two purchases at the same total price.",
        "The comparison below assumes three minutes of combat. Four mana every five seconds gives at most about 144 mana in that window. A 5% Holy Light discount reaches the same 144 mana after 2,880 mana of eligible casts. If your cloak already gives the same regeneration, buying a new one adds none.",
        "A dispel-heavy assignment changes the calculation. Libram of Truth from Magmus in Blackrock Depths cuts Cleanse and Purify costs by 10%. Libram of Holy Alacrity shortens the next Holy Light by 0.2 seconds when you cast it within ten seconds of Holy Shock. Check actual costs with your talents equipped."
      ],
      columns: ["Cost", "Item", "Use it when"],
      rows: [
        ["125", "Serenity Field · 42 healing", "A trinket slot is weak. Use the 72 Spirit increase for 15 seconds when you have room to regain mana. Watch how much you regain while casting."],
        ["75", "Drape of Recovery · 31 healing, 8 Stamina, 4 mana every five seconds", "You need reliable regeneration while repeatedly casting Flash of Light."],
        ["50", "Libram of Economy · Holy Light costs 5% less", "You regularly cast costly Holy Lights. A 4,000 mana Holy Light budget would save about 200 before rounding or other effects."]
      ]
    },
    {
      title: "Equip Justice Armor without breaking your healing set",
      steps: [
        "Inspect the token reward before turning it in. Justice Armor is the healing set. Look for Justice Headpiece, Justice Epaulets, Justice Tunic, Justice Gloves, Justice Legplates and Justice Treads. The similarly named Battlegear and Battleplate serve different roles.",
        "Count matching pieces after each swap. Two add 10 Spirit. Three shorten Blessing of Protection recovery by 30 seconds. Four add up to 26 healing and 9 spell damage. Five shorten Holy Shock’s cooldown by one second.",
        "If you have three pieces equipped, replacing a 73-healing Living Crown with a fourth piece carrying 47 healing breaks even on listed healing alone. Account separately for Intellect, mana regeneration and any enchant. If your fourth piece is already equipped elsewhere, the helm cannot earn the 26 again.",
        "Time the fifth piece against a real mechanic. Two single-target emergencies 9.5 seconds apart can fit a nine-second Shock cooldown. If damage waves arrive every 15 seconds, the ordinary ten-second cooldown already covers them. Exclude Shocks used to trigger Light’s Vigil from that estimate."
      ]
    },
    {
      title: "Prepare a dungeon run, a raid night or a solo route",
      steps: [
        "Before paying for permanent enchants, try the outfit through one complete run. For equipment you expect to keep, compare Enchant Weapon – Healing Power and Enchant Shield – Critical Strike. A shield enchant contributes only while that shield is equipped.",
        "Bring water and a mana potion to the first run. For longer progression pulls, price Flask of Distilled Wisdom and Sunrise Omelette against the cost of repeated attempts. Read the buff icons after eating and receiving a party buff so you know which effects are active.",
        "For an Onyxia attempt, carry your own Drakefire Amulet. If assigned Fire Resistance Aura, position within 30 yards of the players depending on it. Move with the party and keep the tank in healing range. Agree on who covers the tank if you must reposition."
      ],
      columns: ["Setting", "Opening decision", "Stop and reassess"],
      rows: [
        ["Solo", "Open with a damage Seal and Judgement. Add Holy Strike in melee. Use Holy Shock on the enemy only if you can safely finish the fight.", "A second pull arrives. Switch to survival, leave enough mana for a heal and reposition before casting."],
        ["Five players", "Check whether the biggest risk is physical hits, pushback or elemental damage. Select Devotion Aura, Concentration Aura or the matching resistance aura.", "Another group joins. Stay in the tank’s line of sight and use Hammer of Justice on a susceptible attacker if it buys a cast."],
        ["Raid tank duty", "Confirm the active tank’s Oath and the first handoff. Start a large heal before a predicted hit.", "Both tanks are injured. Name a second healer for the previous tank before changing your Oath."],
        ["Raid party duty", "Mark the party most likely to take the next burst. Keep Holy Shock available.", "The damage hits only one person. Use a direct heal and save the next Vigil preparation."],
        ["After a wipe", "Reapply blessings, confirm aura range and inspect Oath. Ask what killed the first player.", "Separate late healing, missed dispels, blocked line of sight and an empty mana bar. Change one thing before the next pull."]
      ]
    },
    {
      title: "Set up a healing mouseover and prove it works",
      steps: [
        "In the macro editor, put the following command on its own line. It first looks for a living friendly mouseover and then a living friendly target. If neither is valid, it has no fallback cast.",
        "/cast [@mouseover,help,nodead][help,nodead] Flash of Light",
        "Test it out of combat with a friendly character targeted and the pointer over a different friendly frame. Check the spell recipient. Move the pointer off the frame and confirm the selected friendly target receives the next cast.",
        "For Holy Shock, use a separate healing-only command with the same conditions. Keep your damage version on a different key so a lost mouseover cannot turn an intended rescue into an attack.",
        "/cast [@mouseover,help,nodead][help,nodead] Holy Shock",
        "Use the exact spellbook names for your client language. A valid mouseover can still be out of range or out of sight. Move the pointer to the intended frame instead of relying on a second target after a failed cast."
      ]
    }
  ];
}

function otherAssignments() {
  return {
    "class/druid/balance": {
      title: "Count Starfires before the next move",
      steps: [
        "At full Eclipse, Wrath shortens each of the next two Starfires by half a second. You can store four charges for 15 seconds. Two charges can save a full second across a pair of casts, provided both land.",
        "If you have three charges already, another Wrath can only fit one new charge. Spend a Starfire first when you have a clear cast. With movement imminent, check whether you can finish even one shortened cast before spending mana to build more."
      ]
    },
    "class/druid/feral-combat": {
      title: "Choose the right resource test for your form",
      steps: [
        "Bear duty changed on 7 December. At maximum rank Natural Reaction adds 10% dodge. Lacerate now uses 20% weapon damage per existing application. Three applications give a nominal 60% component on the next use. Maul’s threat multiplier fell to 1.2. Watch the first few swings instead of relying on older threat estimates.",
        "At 3/3 Shredding Attacks, four Lacerates save 12 Rage. In Cat Form, four Shreds save 72 Energy. On the same boss, count how many casts you can actually fit from a safe angle. If you keep losing the flank, track the cost of the builders you use instead.",
        "For a Cat with maximum Blood Frenzy, a qualifying builder critical adds another combo point. At four points, compare finishing now against the risk of wasting the extra point. Check the remaining bleed time before refreshing."
      ]
    },
    "class/druid/restoration": {
      title: "Pick a center for Wild Growth",
      steps: [
        "Look for several injured players in the same party. Wild Growth heals over seven seconds, with the strongest ticks early. Your anchor should be in range of the others. A cluster of players from different raid groups can be a poor choice even when they stand together.",
        "If one player needs immediate help, look for your own Rejuvenation or Regrowth on that player. Swiftmend converts a full periodic effect’s worth of healing into an instant response. Check the remaining effects before deciding to refresh."
      ]
    },
    "class/hunter/beast-mastery": {
      title: "Choose the right target for the next hawk",
      steps: [
        "Summon Hawk shares its cooldown with Arcane Shot. A hawk can attack for 18 seconds and two can be active. If the next add lasts four seconds, decide whether the initial strike warrants spending that shared cooldown.",
        "Hawks follow your active target and a passive pet can still leave the summoned hawk attacking the selected enemy. Before a controlled target takes priority, dismiss the hawk from its buff icon if needed and verify the pet’s path separately."
      ]
    },
    "class/hunter/marksmanship": {
      title: "Use Sniper Shot to handle a range change",
      steps: [
        "Sniper Shot gives your next three Shots ten extra yards for ten seconds. Suppose the group must retreat eight yards. Finish Sniper Shot before the move and count the Shots that benefit while you return to normal range.",
        "Move back inside your usual range before the third Shot or the timer expires, whichever comes first. Check Auto Shot on its own. An extended special Shot can reach a target while your ordinary attacks are idle."
      ]
    },
    "class/hunter/survival": {
      title: "Spend a short speed bonus on positioning",
      steps: [
        "Strider Kick grants 30% movement speed for three seconds. Plan where the moving target will be when the buff ends. Connect on the safe side and use that window to follow the tank’s route.",
        "If the route crosses another pack, let the speed expire and reposition safely. Check the cooldown before switching to a ranged shot. Losing a Kick just as a target begins moving can cost more contact time than the shot gains."
      ]
    },
    "class/mage/arcane": {
      title: "Fit a Missile Barrage into a short standstill",
      steps: [
        "At 2/2 Missile Barrage, Arcane Blast has a 40% chance to grant the faster, free Arcane Missiles channel. Even with two independent Blasts the chance of neither triggering it is 36%. Keep enough mana for a fallback cast.",
        "The proc halves the channel duration. Compare the shortened bar to the next movement timer. If you have the proc and enough time, complete the channel before moving. If you lose it to movement repeatedly, shift your first Blast earlier."
      ]
    },
    "class/mage/fire": {
      title: "Count critical hits during Combustion",
      steps: [
        "Have the target in view with a clear stretch of casting before pressing Combustion. Each Fire damage spell hit raises your Fire critical chance by ten percentage points. The ordinary effect ends after three non-periodic Fire critical strikes.",
        "If the target must disappear, count the remaining direct criticals and decide whether a second legal target can use them. With five pieces of Manaflare, check the extra critical allowance before ending your burst plan."
      ]
    },
    "class/mage/frost": {
      title: "Protect a cast with Ice Barrier",
      steps: [
        "Put Ice Barrier up before unavoidable damage. The talent gives 15% Frost damage for a minute, with another 5% and protection from cast pushback while the shield holds. Track the shield separately from the longer damage effect.",
        "On 11 December the base absorb rose 20% for ranks 1 and 2 and 10% for rank 3. Rank 4 stayed unchanged. Check the trained rank before choosing whether a hit will break the shield during your next Frostbolt."
      ]
    },
    "class/priest/discipline": {
      title: "Decide whether you can finish Penance",
      steps: [
        "Penance applies an immediate pulse followed by one each second for two seconds. If you move after one second, you can give up the last pulse. Check whether that last heal arrives before the next hit.",
        "For an expected tank spike, start from a position where all three pulses can land. For an urgent rescue, the first pulse may justify a partial channel. Confirm the friendly frame before casting because Penance can also target an enemy."
      ]
    },
    "class/priest/holy": {
      title: "Plan the first two Prayer of Mending jumps",
      steps: [
        "The next damage or direct healing event can trigger Prayer of Mending. Pick a first recipient who will take damage soon and has another party or raid member within 20 yards. The effect can jump up to five times.",
        "The timer lasts 30 seconds after each jump. When it stalls on an isolated player, check whether they are returning to the group. A direct heal can trigger the effect, but spending that mana on a healthy player is rarely worthwhile."
      ]
    },
    "class/rogue/assassination": {
      title: "Choose what consumes Cold Blood",
      steps: [
        "Choose a qualifying attack before activation. Sinister Strike, Backstab, Ambush, Eviscerate and Mutilate can all use the critical bonus. If the plan is a critical Eviscerate, build the points first.",
        "When using Cold Blood on a builder with Seal Fate, leave space for additional points. At four combo points the extra point can be lost. Check the target’s remaining health before committing to another full cycle."
      ]
    },
    "class/rogue/combat": {
      title: "Get useful attacks from a 15-second window",
      steps: [
        "Blade Flurry adds 20% melee speed and strikes a nearby second enemy. Adrenaline Rush doubles Energy regeneration. Both last 15 seconds. Spend some Energy before activating Rush so the opening regeneration fits.",
        "A second target present for five seconds gives only one third of the possible two-target window. Delay Flurry if another pair arrives soon. Keep it off beside an enemy that must remain controlled, even if Rush is already active."
      ]
    },
    "class/rogue/subtlety": {
      title: "Give Death Mark six seconds of bleeds",
      steps: [
        "Hemorrhage strengthens your Garrote and Rupture damage by 15% for 15 seconds. Death Mark stores that bleed damage at twice the usual rate for its six-second window. Check both bleed timers and the enemy’s remaining life before pressing the finisher.",
        "With only two seconds left on Rupture, four seconds of that overlap are at risk. On a durable boss, prepare the bleed first and rebuild points. If the target will die before the mark pays out, choose immediate damage."
      ]
    },
    "class/shaman/elemental": {
      title: "Set aside mana for Lightning Mastery",
      steps: [
        "Lightning Mastery shortens Lightning Bolt by half a second and removes the Chain Lightning cooldown for 15 seconds. Time it for a stationary pack with multiple safe targets. Reserve enough mana for the next assigned interrupt first.",
        "When Elemental Focus grants Clearcasting, the next damage spell costs no mana. Check that the proc is active before budgeting a free Chain Lightning. If a bounce risks breaking control, take the free single-target cast."
      ]
    },
    "class/shaman/restoration": {
      title: "Pick the first Chain Heal recipient",
      steps: [
        "Riptide improves Chain Heal cast directly on its target by 25%. A normal first heal of 800 could become 1,000 before other effects. If that target is missing only 300, most of the first heal is wasted.",
        "Choose a wounded Riptide target with injured neighbors. If everyone has spread out, heal the most threatened player directly. Check the health actually restored by each bounce before spending another Chain Heal."
      ]
    },
    "class/warlock/affliction": {
      title: "Set up a full Wrack channel",
      steps: [
        "Check Siphon Life, Corruption and Bane of Agony together before starting Wrack. Their periodic damage runs twice as fast while the six-second channel is active. A missing effect gains no extra ticks.",
        "If you must move in two seconds, use that time to refresh an expiring effect and move into position. On a priority enemy near death, compare a direct cast with the time it would take to apply all three effects and begin the channel."
      ]
    },
    "class/warlock/destruction": {
      title: "Place Conflagrate after your last boosted Incinerate",
      steps: [
        "Incinerate gains 25% damage against a target with Immolate. An otherwise identical hit of 400 would become 500. Conflagrate consumes Immolate, so check the debuff when the preceding cast reaches the target.",
        "When a boss stays available, reapply Immolate after Conflagrate before returning to Incinerate. If the target will die in one cast, compare immediate damage with the time required for another setup."
      ]
    },
    "class/warrior/fury": {
      title: "Separate attack power gains from lost contact",
      steps: [
        "Bloodthirst uses 45% of attack power in its damage calculation. An extra 100 attack power contributes 45 before modifiers. Compare complete Bloodthirst casts over the same stretch of melee time.",
        "The hit grants 10% movement speed for ten seconds. If the tank is about to move, land it first when safe, then stay on the flank. Check whether positioning recovered an extra attack before paying for a small stat increase."
      ]
    },
    "class/warrior/protection": {
      title: "Plan the end of Last Stand",
      steps: [
        "Last Stand temporarily grants 30% of maximum health for 20 seconds. At 6,000 maximum health that adds 1,800. Call the activation so healers know the larger health bar is temporary.",
        "At 15 seconds, check how much health will remain when the bonus disappears. Ask for a heal before the next swing if necessary. Avoid scheduling a tank handoff exactly at expiry when both tanks are taking damage."
      ]
    },
    "class/paladin/protection": {
      title: "Recheck threat after the December tuning",
      steps: [
        "With Righteous Fury active, the general threat bonus is 80%. Improved Righteous Fury reduces incoming damage by 4%, 8% or 12%. Verify the buff before every pull, especially after switching from healing.",
        "Seal of Fury converts all the damage it deals into an absorb. A Seal hit for 80 supplies 80 absorb before it is used. On 7 December, damage from Seal of Fury, Judgement of Fury and Holy Shield fell by about 18%. Base your estimate on today’s combat log.",
        "When one caster stays out of range, ask for an interrupt or break line of sight to draw it in. Save Judgement of Fury for the enemy that needs the taunt. Keep the pack in front so you can block while the caster moves."
      ]
    },
    "class/paladin/retribution": {
      title: "Track Judgement separately from melee swings",
      steps: [
        "Judgement uses ranged hit in Forever. Separate its misses from those of Holy Strike when checking a gear swap. Leave it out of the attack count for effects requiring a melee attack.",
        "If Sanctified Judgement is fully ranked, compare the return with 60% of the cost of the Seal you judged. Benediction cuts instant costs and a December fix addressed excess returns. Check the mana actually gained before deciding whether to judge for mana.",
        "If the boss will disappear during your stored Seal window, move into position for the next target. Check which Judgements that target already carries before choosing the next Seal."
      ]
    },
    "class/warrior/arms": {
      title: "Compare a hit helm with a survival helm",
      steps: [
        "Use 8% melee hit, commonly given as 80 rating at level 60, as a raid planning target. Read the character sheet with your intended weapon equipped. Include racial and talent effects once. A target’s level and your attack type matter.",
        "Lionheart Helm and Warbear Helm both give 18 Strength. Lionheart adds 2% hit, 2% critical chance and 413 more armor. Warbear adds 33 Stamina and 14 Agility. With 6% hit elsewhere, Lionheart reaches the example target. With 8% already covered, compare the remaining stats against actual survival needs.",
        "Count misses separately from dodges, parries and time spent away from the boss. If the problem was being out of reach, a new helm cannot recover those lost swings."
      ]
    },
    "class/shaman/enhancement": {
      title: "Balance attack power and two hit checks",
      steps: [
        "At 3/3 Mental Dexterity each additional point of Intellect contributes one attack power. A 10 Intellect increase is 10 attack power before other modifiers. If your build has only one or two ranks, use 33% or 66% instead. Do not add the conversion twice to a character-sheet total.",
        "For a raid estimate, compare melee attacks with an 8% hit target and spells with 17%. At 5/5 Maelstrom Weapon, the 7 December update adds nine percentage points of spell hit. Eight points that actually apply to both attacks would then make 17 for spells. Inspect each line before buying extra hit.",
        "Maelstrom Weapon at rank 5 also grants 15% Lightning Bolt damage per stack. Five stacks supply a nominal 75% bonus. Spend them before moving out of range or losing the target. If the group needs an interrupt, keep the relevant Shock available."
      ]
    },
    "class/warlock/demonology": {
      title: "Choose a school after testing your demon",
      steps: [
        "Use Searing Pain on a durable target after the tank has control. With Demonic Brand at rank 3, the demon has ten seconds to spend up to six attacks. Check whether the extra damage is Fire or Shadow for the demon you actually bring. The Shadow effect carries high threat.",
        "If the demon lands only two attacks before a target dies, four opportunities are wasted. Send it toward the next durable target early and check its path before refreshing. For a brief add, finish with your own damage instead.",
        "Compare Fire and Shadow bonuses with the school that dominates your eligible damage. Verify whether the pet effect itself scales before counting it. Spell piercing loses value once effective resistance is zero. A spell miss and a resisted hit call for different gear."
      ]
    },
    "class/priest/shadow": {
      title: "Build your own Shadow Weaving stacks",
      steps: [
        "The 7 December change raises your Shadow damage by 3% per stack. Five stacks give 15%. Only your own Shadow damage benefits. A second caster needs their own plan.",
        "On a boss, track your first five applications and how often you let them expire during movement. On a nearly defeated add, check whether enough casts remain to benefit before changing targets."
      ]
    }
  };
}

// First-ten milestones follow the local class training and quest records.
// The exercise uses the starting kit. The right column previews later talents.
function firstTenPlan(slug) {
  const route = (title, start, training, practice, rows) => [{
    title,
    steps: [start, training, practice],
    columns: ["Specialization", "Choose it if you enjoy", "What to practice as you unlock talents"],
    rows
  }];
  switch (slug) {
    case "class/warrior":
      return route("Warrior • Make the next swing count",
        "Start in Battle Stance. Watch the Rage bar rise during ordinary swings. Use Battle Shout when you have the Rage, then try Heroic Strike and watch how much is left for the next ability.",
        "Train Charge and Rend at 4. Open from a clear lane and apply Rend early on an enemy that will survive the bleed. Thunder Clap arrives at 6 and Hamstring at 8. Check for extra enemies before using an area attack. At 10, ask your class trainer about Defensive Stance, Sunder Armor and Taunt.",
        "At 8, choose two similar enemies that flee when wounded. Spend freely on the first. On the second, save enough Rage for Hamstring. Compare where each enemy dies and whether either reaches the next pack. If you run short, skip the last optional Heroic Strike.",
        [
          ["Arms", "Timing heavy attacks and saving Rage for a priority strike", "Leave enough Rage for Mortal Strike and watch for Overpower opportunities."],
          ["Fury", "Keeping contact through a sustained attack", "Fit Bloodthirst into each safe stretch of melee time and plan movement around the next use."],
          ["Protection", "Facing a pack and protecting the party", "Practice holding a second enemy while keeping the first in front. Save Taunt for a loose target."]
        ]);
    case "class/paladin":
      return route("Paladin • Change jobs without surprising your tank",
        "Put up Devotion Aura, activate Seal of Righteousness and fight one enemy with ordinary swings. Leave enough mana to cast Holy Light. At 4, add Blessing of Might and Judgement. In Forever, Judgement leaves the Seal active.",
        "At 6, add Holy Strike to a safe melee opening and train the next Holy Light. At 8, keep Hammer of Justice for an enemy you need to stop and Purify for a removable poison or disease. At 10, put Righteous Fury and Seal of Fury on separate keys from your damage and healing tools.",
        "At 10, practice changing roles before combat. For a tank pull, check Righteous Fury and identify what Judgement will taunt. For a healing pull, turn Righteous Fury off and switch away from Seal of Fury before judging. Ask a partner to check that the same player keeps the enemy’s attention.",
        [
          ["Holy", "Planning the heal that must land before the next hit", "Compare Flash of Light with Holy Light, then keep Holy Shock ready for a rescue on the move."],
          ["Protection", "Controlling the pull and timing defensive abilities", "Track the absorb from Seal of Fury and choose which enemy needs your Judgement taunt."],
          ["Retribution", "Melee damage and maintaining effects for the group", "Watch Judgement timers as you use Holy Strike and learn when to switch Seals."]
        ]);
    case "class/hunter":
      return route("Hunter • Learn the space between you and the target",
        "Use Track Beasts to find a clear approach. Begin with Auto Shot and watch how far the enemy moves between shots. Keep Raptor Strike ready when it reaches you. At 4, try Serpent Sting on an enemy likely to survive several ticks.",
        "At 6, train Hunter’s Mark and Arcane Shot. At 8, use Concussive Shot to make room for another ranged attack. At 10, visit your Hunter trainer for the local taming chain. Finish the pet care lessons and put Call Pet, Feed Pet and Dismiss Pet within reach.",
        "At 8, start two pulls from the same landmark. Use Concussive Shot early on one and later on the other. Count Auto Shots completed before melee range. Once you have a pet, repeat with the pet engaging first and practice calling it back before the target flees into another pack.",
        [
          ["Beast Mastery", "Directing a companion while attacking from range", "Keep the pet attacking safely and budget the cooldown shared by Summon Hawk and Arcane Shot."],
          ["Marksmanship", "Finding time and distance for aimed shots", "Use the extra reach after Sniper Shot to cover a planned reposition."],
          ["Survival", "Fighting close to enemies and setting traps", "Plan the tank’s path through a trap and use Strider Kick to keep up."]
        ]);
    case "class/rogue":
      return route("Rogue • Decide when to spend combo points",
        "Approach from Stealth and use Sinister Strike to build combo points. Watch Energy recover between presses. Spend your points with Eviscerate while the enemy still has enough health to make the damage useful.",
        "At 4, test Backstab with a dagger from behind. At 6, practice Gouge on a susceptible enemy and stop attacking while you reposition. Learn Evasion at 8. At 10, put Sap, Sprint and Slice and Dice on separate keys before attempting a group pull.",
        "At 10, fight one ordinary enemy with an early Eviscerate. Against a sturdier enemy, spend the first points on Slice and Dice and count swings before the buff or the fight ends. If the target dies in the opening exchange, use direct damage next time.",
        [
          ["Assassination", "Turning critical hits into fast finishers", "Leave space for extra points from Seal Fate. Choose the intended attack before using Cold Blood."],
          ["Combat", "Sustained melee and handling a second target", "Spend Energy before Adrenaline Rush and check for controlled enemies before Blade Flurry."],
          ["Subtlety", "Setting up a short burst from an advantageous position", "Plan Garrote and Rupture so both deal damage during Death Mark."]
        ]);
    case "class/priest":
      return route("Priest • Learn when healing can wait",
        "Apply Power Word: Fortitude and pull with Smite. Heal with Lesser Heal after the fight and note the amount restored. At 4, add Shadow Word: Pain early on a durable enemy. Skip it on a target about to die.",
        "Train Power Word: Shield at 6 and Renew and Fade at 8. Place the instant heal-over-time spell near Lesser Heal so you can decide quickly whether a target can wait for the ticks. At 10, check Mind Blast, Resurrection and any local class quest.",
        "At 8, pair with a friend on an easy pull. Try Renew after the first hit and watch the health bar through the next swing. If damage is overtaking the ticks, start Lesser Heal early. On the next pull, compare the same sequence with a shield before the heavy hit. Record both players’ remaining health and your mana.",
        [
          ["Discipline", "Preventing damage and timing short channels", "Shield a predictable hit and leave room to finish Penance."],
          ["Holy", "Reacting to several injured allies", "Choose a Prayer of Mending recipient near other players who will take damage."],
          ["Shadow", "Sustaining damage over a longer fight", "Build Shadow Weaving on the durable target and watch your own periodic effects during movement."]
        ]);
    case "class/shaman":
      return route("Shaman • Balance a weapon, a cast and an interrupt",
        "Apply Rockbiter Weapon and start a pull with Lightning Bolt. Let ordinary swings finish the enemy and keep enough mana for Healing Wave. At 4, train Earth Shock and ask about the Earth Totem quest.",
        "Once you can place Earthbind Totem at 6, learn where to stand so an approaching enemy crosses its area. Add Lightning Shield at 8. At 10, learn Flame Shock, Flametongue Weapon and Strength of Earth Totem. Check which weapon effect is active before moving on.",
        "At 10, find an enemy with an interruptible spell. Hold Earth Shock for that cast on your first pull. On the next, watch the shared Shock cooldown after using Flame Shock. If you would miss the interrupt, delay Flame Shock or arrange another interrupt before spending it.",
        [
          ["Elemental", "Choosing between single-target and multi-target casts", "Check every possible Chain Lightning bounce and keep mana for an interrupt."],
          ["Enhancement", "Combining weapon swings with spell damage", "Watch Stormstrike and Maelstrom Weapon together. Spend stacks while the target is in range."],
          ["Restoration", "Healing players who move in and out of a group", "Choose a wounded Riptide target with nearby injured allies for Chain Heal."]
        ]);
    case "class/mage":
      return route("Mage • Earn one more uninterrupted cast",
        "Apply Arcane Intellect and Frost Armor before pulling. Open with Fireball from range and watch where the enemy reaches you. At 4, train Frostbolt and Conjure Water. Put water on the bar so you can recover between pulls.",
        "At 6, add Fire Blast for a moving finish and learn Conjure Food. At 8, train Arcane Missiles and Polymorph. At 10, add Frost Nova. Keep the area around your intended escape route clear before rooting a group.",
        "At 8, compare a Fireball opening with a Frostbolt opening against similar enemies. Count casts completed before the first melee hit. If another susceptible enemy joins, Polymorph it and move the fight away. Save the Arcane Missiles channel for a position you can hold.",
        [
          ["Arcane", "Trading mana for short windows of heavy damage", "Compare the mana cost of consecutive Arcane Blasts with a free Missile Barrage channel."],
          ["Fire", "Maintaining pressure and planning critical strikes", "Build your own Scorch effect before committing Combustion on a long target."],
          ["Frost", "Controlling movement and casting under pressure", "Use Ice Barrier before unavoidable hits and spend Fingers of Frost while repositioning."]
        ]);
    case "class/warlock":
      return route("Warlock • Give your spells time to work",
        "Apply Demon Skin and ask your trainer about Summon Imp. Start with Immolate and Shadow Bolt. At 4, add Corruption and learn Curse of Weakness. Put the demon’s attack and return controls where you can reach them without changing targets.",
        "At 6, use Life Tap only with enough health left for the next hit. At 8, train Bane of Agony and Fear. Check the nearby packs before sending a frightened enemy running. At 10, learn Drain Soul and Create Healthstone and follow the Voidwalker quest.",
        "On an ordinary enemy, count Corruption ticks before it dies. On a sturdier one, add Bane of Agony early and compare mana spent per kill. At 10, practice finishing a suitable enemy with Drain Soul, check your Soul Shards and make a Healthstone before the next difficult pull.",
        [
          ["Affliction", "Maintaining several effects over time", "Line up Siphon Life, Corruption and Bane of Agony before a full Wrack channel."],
          ["Demonology", "Managing a demon and its threat", "Use Searing Pain once your demon can reach the target and count attacks during Demonic Brand."],
          ["Destruction", "Planning direct damage around a short debuff", "Fit Incinerate into the active Immolate window before consuming it with Conflagrate."]
        ]);
    case "class/druid":
      return route("Druid • Try casting, healing and holding an enemy",
        "Start with Mark of the Wild, Wrath and Healing Touch. Learn Moonfire and Rejuvenation at 4. Watch how much health Rejuvenation restores before you cast another heal. At 6, add Thorns and train the next Wrath.",
        "At 8, practice Entangling Roots outdoors on a susceptible enemy. Find a safe place to stand while it is rooted. At 10, ask the local trainer for the Bear Form chain, then check Maul, Growl and Demoralizing Roar. Cat Form comes later.",
        "At 10, try a caster pull with Wrath and Moonfire. On a second enemy, apply Rejuvenation before changing to Bear Form and watch Rage appear as you fight. Move Healing Touch somewhere easy to find on the caster bar. Practice returning to it safely before offering to heal or tank a group.",
        [
          ["Balance", "Choosing the right cast before movement", "Watch how many Starfires your Eclipse charges can shorten before spending another Wrath."],
          ["Feral Combat", "Tanking as a Bear or dealing melee damage as a Cat", "In Bear, protect the healer and face incoming enemies. In Cat, find the flank and time your bleeds."],
          ["Restoration", "Preparing healing before damage arrives", "Identify which ally already has a periodic heal that can support an emergency Swiftmend."]
        ]);
    default:
      return [];
  }
}

export function classPlan(slug) {
  if (slug === "class/paladin/holy") return holyPaladin();
  const routes = otherAssignments();
  return Object.hasOwn(routes, slug) ? [routes[slug]] : firstTenPlan(slug);
}
