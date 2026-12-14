// Original Olympus practice drills. Talent references use the 10 November
// Talents Forever snapshot, revision 02e1e101d1a5. See docs/guide-specs359.md.
const section = (title, ...steps) => ({ title, steps });

export const specNotes359 = {
  "Balance Druid": [
    section("Read Eclipse through a forced move",
      "Use a long, stationary pull to learn the display. Cast Wrath once and look for the change to Starfire on your cast bar. The calculator shows two uses from one Wrath, with room for four charges.",
      "Spend one charge, then move as if a ground effect had appeared. Watch the remaining time while you reposition. Resume with Starfire if you still have a charge and enough time to finish safely.",
      "Try the same sequence with a second Wrath before the move. If you reach the destination with unused charges about to expire, start spending earlier on the next pull."),
    section("Cover a healing gap",
      "Moonkin Form prevents healing casts in the calculator snapshot. Practice leaving form and selecting your emergency heal on a friendly target before you need the sequence in combat.",
      "Ask the healer for a clear handoff cue. After covering the gap, check your mana, return to the intended form and look for your own periodic effects on the original enemy.",
      "If a new target has taken priority, read its health before rebuilding your entire opener. A quick cast may finish the job while you still have time to reposition.")
  ],
  "Feral Druid · Bear": [
    section("Keep a stack while collecting an add",
      "Start on the marked enemy. Once Lacerate is established, put its remaining duration where you can see it even when selecting a different enemy. Check whether your frames distinguish your bleed from another Bear’s.",
      "Estimate the time you need to reach the add, hit it and return. When that leaves very little margin, refresh before switching if the add is still safely controlled.",
      "When an add is already attacking the healer, collect it first. Losing a stack is recoverable. Keep the add in front of you and turn its attacks away from the group before rebuilding."),
    section("Plan for a low Rage pull",
      "Natural Reaction can supply Rage on a dodge. Look at your first few swings on two similar pulls. Work out which attack you can still afford if the early dodge never happens.",
      "Tell the group which target to attack until you have landed something on the second one. Watch for a miss on Primal Bite before moving your attention elsewhere.",
      "If you ran short after a target swap, replay the last Maul decision. Try holding that one spend and compare how quickly you can secure the next enemy.")
  ],
  "Feral Druid · Cat": [
    section("Budget the last few seconds of Rip",
      "Choose a target that will survive two full bleeds. Time yourself from spending your points to having enough for the next Rip. Repeat with one forced move away from the target.",
      "Use the slower result when deciding whether a Ferocious Bite will fit. Include the time it takes to return behind the target. Keep your last builder available if the enemy is about to turn.",
      "If you took Predatory Discipline, watch your Energy immediately before and after Bite. The talent changes how excess Energy is used, so a rule learned with another build can give the wrong answer."),
    section("Keep a reserve for changing forms",
      "Shifting Power trades mana for Energy. Check how much mana remains after one use and compare it with the cost of the form change or emergency spell you might need next.",
      "Practice an agreed backup tank handoff on an easy pull. Call the switch, enter Bear Form and check the target’s facing. Wait for the tank to reclaim it before returning to Cat.",
      "For a dedicated damage assignment, mark the moments you used Shifting Power with almost full Energy. Delay the next use until you can receive the full gain.")
  ],
  "Restoration Druid": [
    section("Choose between refreshing and letting Bloom land",
      "On a steady pull, watch a Rejuvenation run to its natural end on an injured ally. With Bloom talented, look for a separate heal at expiration. Check how much of it actually reached missing health.",
      "Compare with a pull where you refresh early because another heavy swing is coming. Track whether the new application kept the target safe while you handled a second player.",
      "Keep the two decisions separate. When a death is possible before expiry, use the response that can land in time. Investigate lost Bloom healing later, once the group is safe."),
    section("Aim Wild Growth in a split raid",
      "Set your frames to show party numbers. Before the next wave, identify one reachable anchor in each party and check whether that party is still standing together.",
      "Use the anchor in the injured party. The calculator describes a party heal weighted toward the early ticks. Check the first recipients in your healing log while the group is still in position.",
      "If a player missed the effect, compare party membership and distance from the anchor. Decide who will handle an isolated player on the next wave so two healers do not spend the same emergency cast.")
  ],
  "Beast Mastery Hunter": [
    section("Give each hawk time to attack",
      "Track the two hawks separately on a durable enemy. Note when the first one appears, when the second joins it and when the first disappears. Count how much of that time the target was actually attackable.",
      "The November calculator pairs Summon Hawk with Arcane Shot on a shared cooldown. Check that pairing in your spellbook. If it still applies, leave the cooldown free just before a hawk needs replacing.",
      "For a short add wave, compare sending the hawk there with keeping the summon on a longer target. Follow the group’s kill order whenever the add is urgent."),
    section("Protect the permanent pet’s damage window",
      "Before using Bestial Wrath, confirm the pet is at the correct enemy and has a clear path through the next movement. Check its health and any harmful effects that could require a recall.",
      "If your pet is taking damage, start Mend Pet early enough to see its first heal. Improved Mend Pet offers a chance to cleanse an effect. Watch the debuff itself before assuming it cleared.",
      "After a recall, give the attack command again and look for the next pet swing. A missing swing is a useful clue when the pet looks active from a distance.")
  ],
  "Marksmanship Hunter": [
    section("Practice the edge of your firing range",
      "Start where your ordinary shots are usable and put a marker on that position. The calculator gives Sniper Shot a temporary range extension for the next three shots. Check the number and timer in your current build.",
      "On a safe practice pull, step back after Sniper Shot. Watch when your normal buttons become unavailable as the bonus runs out. Return to the original marker before the next required shot.",
      "For a real encounter, choose a second firing position that remains in healing range. If a movement mechanic sends you farther away, use the extension to cover the return trip."),
    section("Spend a kill bonus on the right target",
      "With Rapid Killing selected, watch for the effect when a marked kill target with your Serpent Sting dies. Check how long you have to spend it on another shot.",
      "Choose the next enemy before the first falls. If that enemy is still controlled, wait for the release call or use an already active target. Keep the bonus secondary to safe targeting.",
      "Review the first shot after each add died. If you repeatedly spent the effect on an almost defeated target, change the point at which you switch targets.")
  ],
  "Survival Hunter": [
    section("Read the mark during an add switch",
      "Expose Prey can enable Mongoose Bite against a marked target. Show Hunter’s Mark on enemy frames and the resulting opportunity near your melee buttons. Check your active target when the indicator appears.",
      "Practice switching between two approved enemies. If the second one will live long enough, arrange for the mark to move with the group’s focus. Avoid competing with a Hunter assigned to maintain it on the boss.",
      "With Lacerating Strikes, look for the bleed from Mongoose Bite. Tally the ticks that actually landed before the add died when comparing that talent across encounters."),
    section("Leave a clear route to the trap",
      "Ask the tank where the pack will stop. Place your trap along that path and stand where you can reach the chosen enemy without stepping through the front of the pack.",
      "Entrapment can hold enemies where the trap triggers. When the plan calls for dragging a pack around a corner, wait until enemies pass the corner before trying to pin them.",
      "If an enemy stops outside the group’s attacks, record which trap fired and where. Move the next placement closer to the final tank position or keep the trap for a planned control assignment.")
  ],
  "Arcane Mage": [
    section("Find the true end of a Blast window",
      "Begin with full mana and watch the Arcane Blast timer from your first successful cast. The November snapshot measures the window from its first application. Check whether another cast actually resets it on your client.",
      "Watch the next Blast cost after each stack. At the fourth stack, compare the mana left with the amount you need for the next mechanic. Include the extra expense of Arcane Power if you plan to activate it.",
      "Repeat with a short movement break. If the buff expires just as you stop moving, try saving mana before the move and starting a clean window afterward."),
    section("Choose a safe channel",
      "Missile Barrage can shorten Arcane Missiles and remove its mana cost. Identify the effect on your bar and check the channel duration before starting it near a movement cue.",
      "When an interruption is likely, decide whether you can stand somewhere else first. A free channel still costs time when the last missiles never leave your hands.",
      "Compare the number of completed channels and your mana at the next burn phase. If mana is comfortable but you missed an interrupt assignment, adjust the channel timing before changing talents.")
  ],
  "Fire Mage": [
    section("Prepare Pyroblast for a short opening",
      "Watch Heating Up after a direct Fire Blast hit and again after a critical hit. The snapshot allows Fire Blast to contribute an extra stack. A critical hit can move you through the last part of the sequence quickly.",
      "Read the remaining cast time on Pyroblast with three stacks. Plan enough stationary time for that cast and room to step clear before the next mechanic. Treat a shortened cast as a cast you still need to finish.",
      "If the opportunity disappears, check how long the stacks will last. Move to the next safe spot before choosing which enemy can take the full hit."),
    section("Keep your own debuff assignment visible",
      "Set the target frame to show Improved Scorch and its expiry. With another Fire Mage present, check whose application appears and whether your next Scorch refreshes the timer you are watching.",
      "When you return from an add, inspect the boss before spending several globals rebuilding stacks. Have a backup caster cover a planned absence if the group relies on that effect.",
      "For Combustion, note the direct critical hits in the combat log. Compare the end of the buff with those hits. Periodic damage can make the log look busier than the actual sequence.")
  ],
  "Frost Mage": [
    section("Separate a root from a damage opportunity",
      "Fingers of Frost can make the next spells behave as though their target were frozen. An enemy can still be moving toward you. Watch its feet as well as the effect on your frame.",
      "Practice with an enemy in open ground. When the effect appears, note which cast consumes the first charge and whether a spell already in progress changes the number available for Ice Lance.",
      "Use the result to plan a short movement sequence. Turn toward clear ground, take the available instant cast and recheck the enemy’s actual position before starting another Frostbolt."),
    section("Decide what Cold Snap must cover",
      "Before a difficult pull, identify the Frost ability you may need twice. If your group depends on a second defensive or control spell, keep Cold Snap available for that job.",
      "Track both the remaining shield and the damage buff from Ice Barrier. The calculator lists a benefit tied to the intact shield. Check which part remains after a hit breaks it.",
      "After a dangerous pull, inspect the last time Barrier broke. If the cause was avoidable ground damage, change your position first. If it was unavoidable, try a later application before the next hit.")
  ],
  "Holy Paladin": [
    section("Move your Oath at a tank handoff",
      "Choose the first Oath of Light recipient before the pull. The snapshot allows one active Oath per Paladin. Show its icon beside the tank’s name so a target switch does not hide the assignment.",
      "Identify the last heavy hit on the departing tank and the first on the incoming one. Keep the first player covered through any lingering damage and ask for help if both will need a large heal at once.",
      "Check the new recipient immediately after changing Oath. When Infusion of Light appears, read the shortened Holy Light cast and decide whether it can arrive before the next swing."),
    section("Prepare a second Holy Shock",
      "Select a member of the party expected to take damage and apply Light’s Vigil. Keep the chosen player in range and watch for a group health drop before using Holy Shock on that same character.",
      "Check whether Holy Shock is available again. The calculator describes a cooldown exception when Vigil triggers. Choose the next target from current deficits and the timing of incoming damage.",
      "Review both casts together. If the party heal arrived early and the second cast landed on a healthy target, move the trigger later or choose a more exposed party for the next wave.")
  ],
  "Protection Paladin": [
    section("Watch charges through a pack pull",
      "Place the Holy Shield charge count next to its timer. The calculator shows four charges, each spent by a block. On a pack of fast attackers the last charge can disappear while considerable time still shows on the clock.",
      "Try one small pull and a comparable pull with an extra controlled enemy released later. Watch when the charges run out and compare the healer’s workload in the following seconds.",
      "If the charge gap is dangerous, stagger the release or pull fewer enemies together. Keep your back clear when moving so you can face the next attacker immediately."),
    section("Reserve your pickup tools",
      "With Swift Judgement learned, put both Judgement buttons where you can see them. Check which one leaves your seal active and verify their separate cooldowns on an ordinary enemy.",
      "Practice the agreed pickup sequence with the seal you intend to use. Confirm that the enemy actually turns and stays with you after the next ally attack before relying on it for a boss.",
      "If you have Shieldsworn, track the spell block window after Holy Strike against an ordinary caster. Ask another player to keep covering required interrupts regardless of whether you have that effect.")
  ],
  "Retribution Paladin": [
    section("Recover after a missed seal transition",
      "Watch Unsealed Wrath on a target that can take several weapon swings. Count stored copies of the active seal, then switch and check the stack display when the next attack lands.",
      "Try the transition again during a brief reposition. The calculator ties consumption to landing an attack with a different seal. If you had to step out of reach, inspect the stored effect before switching a second time.",
      "When the effect expires during a longer absence, start from the seal currently active. Rebuild deliberately instead of spending mana trying to catch up to the old swing schedule."),
    section("Make support fit the swing plan",
      "If you have Sacred Arbiter, watch Judgement timers before and after Holy Strike. Identify which effects actually refresh on your current target. Repeat the check after switching to an add.",
      "Choose an ally who might need an emergency blessing and practice selecting them, casting and returning to your original enemy. Verify that auto attack has resumed and that you are still behind it.",
      "Review the gap between your last two weapon hits around the support cast. If the gap was spent searching for the ally, put their frame closer to the seal display.")
  ],
  "Discipline Priest": [
    section("Plan the next shield before the first one breaks",
      "Display Power Word: Shield on the recipient, Weakened Soul on the same frame and the spell cooldown on your own bar. A ready button alone cannot tell you whether that particular player can receive another shield.",
      "After a shielded ally takes damage, check the Weakened Soul timer before and after an appropriate direct heal. Renewed Hope can shorten it. Compare that timing with the next dangerous hit.",
      "If the next shield will be late, call for coverage early. Use a timed heal or Penance on the injured player while another healer covers the next target."),
    section("Check the first and last Penance ticks",
      "Practice Penance on a friendly target with an enemy still in view. Confirm the ally receives the first heal. The spell can also damage an enemy, so an accidental target switch changes the result completely.",
      "Watch the later ticks as the tank rounds a corner. If you lose the channel midway through the pull, move to the inside of the turn before casting on the next attempt.",
      "With Divine Aegis talented, inspect the short absorb after a direct critical heal. Note whether incoming damage used it before deciding that another immediate shield was necessary.")
  ],
  "Holy Priest": [
    section("Follow Prayer of Mending between players",
      "Start the effect on an ally likely to take the first hit. The calculator also lists direct healing as a trigger. Tell the other healer which player carries it so you can both follow the first jump.",
      "Track the next recipient on raid frames. Check the distance to nearby allies when a jump fails to reach the group you expected. The snapshot lists a twenty yard search around the carrier.",
      "You can maintain one Prayer of Mending at a time. Before recasting, consider whether the current carrier is about to take damage and whether a new placement will reach a better cluster."),
    section("Use the spell that fits each wound",
      "With Litany of Light, compare mana after two similar pulls. On one, use your normal choices. On the other, alternate between two appropriate heals when both can meet the next deadline.",
      "Look for mana returned when you change spells. Subtract the expense of any larger cast you added to obtain it. Keep the change only when the group stayed safe and the total cost improved.",
      "If you and a nearby ally are both hurt, watch Holy Binding during a Flash Heal on that ally. Recheck your own health before committing to a second cast.")
  ],
  "Shadow Priest": [
    section("Protect the end of Mind Flay",
      "Find one complete channel in the combat log. With Improved Mind Flay, compare the first and last ticks against the same target. A late interruption can sacrifice the most valuable part of that cast.",
      "If a movement cue is approaching, check whether you have time for the entire channel. Use that gap for a needed refresh or reposition early when a full channel would force you into danger.",
      "Dark Inspiration can come from Mind Blast or a completed Mind Flay. Watch the party buff after an interrupted cast and decide whether a safe Mind Blast can cover the gap."),
    section("Choose where a periodic effect can travel",
      "With Devouring Contagion, inspect nearby enemies before putting Devouring Plague on a dying target. The remaining effect can spread after a kill. Leave it off when that could reach a controlled enemy or a separate pack.",
      "If your party needs support during a predictable wave, prepare Vampiric Embrace on a durable target you can keep attacking. Confirm which party members actually received healing.",
      "When asked for direct emergency healing, leave Shadowform in time to cast. Budget for another shift afterward and check that the intended target is still safe to damage.")
  ],
  "Assassination Rogue": [
    section("Check the poison state before each builder",
      "Separate the Venom effect on your own character from the poison effects on the enemy. Shank can improve poison application through Venom. Mutilate checks whether the enemy is already poisoned for its damage bonus.",
      "On two similar targets, watch how many attacks it takes to establish the first poison. Record when Shank became available and whether your first Mutilate landed before the poison appeared.",
      "For a resistant target, inspect actual applications in the log. If attempts repeatedly fail, stop planning your entire opening around the bonus and check your weapon setup before the next pull."),
    section("Handle an unexpected extra point",
      "Mutilate supplies two combo points in the calculator. Seal Fate can add another on a builder critical strike. At three points, look at the counter immediately after Mutilate before pressing a second builder.",
      "If Slice and Dice is close to expiring, check whether the points already available will cover the next movement. Use a damage finisher when the upkeep is secure and the target will stay in reach.",
      "Relentless Strikes can return Energy on a finisher. Leave room to receive it, but keep enough for your assigned Kick even if the refund never appears.")
  ],
  "Combat Rogue": [
    section("Set a boundary for Blade Flurry",
      "Before the pull, identify the two enemies your group wants damaged together. Ask where the controlled enemy will remain and watch for a patrol that might enter the same area.",
      "Wait for the enemies to settle. Activate Blade Flurry and look for the second recipient in the log. If it differs from the plan, move with the tank or stop attacking until the danger has passed.",
      "Check when the second enemy died compared with the end of the buff. If most of the window was spent on one target, start earlier on the next safe pair or save the cooldown for a larger wave."),
    section("Clear space for Energy gains",
      "Read your actual Shank gain with Flash of Steel selected. Spend enough Energy to receive it without reaching the cap, accounting for normal recovery during the next action.",
      "During Adrenaline Rush, watch the bar for each full second spent at maximum Energy. If a planned Shank would overflow, move a useful attack ahead of it.",
      "With Flawless Execution, check Eviscerate’s cost again. Work out how much you need to use it and still cover Kick. Practice that exact pair on an ordinary caster with a backup available.")
  ],
  "Subtlety Rogue": [
    section("Count points before breaking stealth",
      "Choose a target that will still be available when the tank finishes positioning. Premeditation supplies two points with a deadline to add or spend them. Wait for a reliable pull cue before starting that clock.",
      "With Initiative selected, inspect the total after your opener. Compare it with the number your next builder can generate. Boot Knife can allow Shank to add two points, making the choice at four points especially important.",
      "If the opener leaves you near the cap, decide which finisher the next few seconds require before pressing a familiar builder out of habit."),
    section("Give Death Mark a full window",
      "The calculator describes a six second delay before stored damage lands. Choose a target that can take damage for that entire interval. Check the next phase transition and whether you will need to leave melee.",
      "Look for Garrote and Rupture ticks during the mark. They contribute at a higher rate in the snapshot. Try arranging one bleed before the mark and compare the stored hit with a similar attempt.",
      "Record the points spent, swings landed and the moment the target died. If it repeatedly dies before release, move the mark earlier or choose a direct finisher on that add.")
  ],
  "Elemental Shaman": [
    section("Choose a Lightning Mastery window",
      "Locate a part of the encounter where you can stay still and see the next target. The calculator gives Lightning Mastery a shorter Lightning Bolt cast and temporarily removes the cooldown on Chain Lightning.",
      "Count valid enemies before starting. If a nearby enemy must stay untouched, continue with single target casts. Check the next pack’s position again after the tank moves.",
      "On a safe group, compare your mana at the end of the window with the cost of the next totem set. If back to back chains leave you short, spend part of the next window on Lightning Bolt."),
    section("Read the extras in a spell log",
      "With Lightning Overload selected, find a second lightning hit attached to one cast. Separate those extra hits from the spells you deliberately started when counting how many casts fit between movement cues.",
      "Watch for Clearcasting from Elemental Focus. Check the cost of the next appropriate damage spell while the effect is active. Do not spend an assigned interrupt or risk a chain simply to save more mana.",
      "After the pull, count the casts you abandoned because the tank moved. Try placing the next set of totems from a point with sight of both positions.")
  ],
  "Enhancement Shaman": [
    section("Choose which spell follows Stormstrike",
      "The snapshot associates Stormstrike with a bonus to your next Lightning Bolt, Chain Lightning or Earth Shock on that enemy. Watch the target effect and identify which spell consumes it in your current build.",
      "On a stable opponent, reach five Maelstrom Weapon stacks and follow an available Stormstrike with Lightning Bolt. Compare that sequence with one where an assigned Earth Shock had to come first.",
      "Keep the interrupt assignment intact. If the bonus regularly goes to Earth Shock, use that observation when comparing builds instead of assuming every empowered cast will be a bolt."),
    section("Practice a movement-heavy melee phase",
      "Check how many Maelstrom stacks you have as you leave melee range. Five stacks can make Lightning Bolt immediate in the calculator. With fewer stacks, check the remaining cast time before trying to move.",
      "On the return, confirm the weapon imbue is active, auto attack has resumed and the enemy is still in reach of your offensive totem. Reposition the totem if the group has relocated.",
      "If you have Rage of the Farseer, use its attack speed window during a long stretch of melee contact. Track actual swings between movement cues to judge whether an earlier start would help.")
  ],
  "Restoration Shaman": [
    section("Pick the first link in Chain Heal",
      "Select an injured ally in the middle of a cluster. Apply Riptide if that player needs the periodic healing and check its remaining duration. The snapshot gives a bonus to Chain Heal cast directly on that recipient.",
      "Compare the first heal and the subsequent jumps in your log. Check where each ally was standing. A strong initial heal can still leave two people behind if the first player has already moved away.",
      "During the next wave, try a different central target while the group is together. When only an isolated player is hurt, compare the time and mana needed for Healing Wave instead."),
    section("Make the whole Mana Tide count",
      "Identify party members who depend on mana and agree where they will stand. The calculator lists a thirty yard reach around the totem and a twelve second duration. Check current values before choosing a spot.",
      "Place the totem when the party has room for the return and can stay nearby. Watch the first mana gain on your own bar and ask one distant player to confirm theirs.",
      "If the group moves before the last pulse, use the next stop as your reference point. Tell the other healers when you expect the resource window to start.")
  ],
  "Affliction Warlock": [
    section("Set up a complete Wrack channel",
      "Group your own Corruption, Siphon Life and Bane of Agony timers together. Soul Siphon scales with these effects in the calculator. Check which will still be active when you begin the next channel.",
      "Watch one clean Wrack in the combat log. The November snapshot accelerates periodic damage from those three effects while channeling. Compare their tick spacing during and outside the channel.",
      "If an effect repeatedly expires early, try moving that application closer to the channel. Let the valuable final ticks of an existing Bane of Agony land when the target will survive them."),
    section("Respond to Nightfall during a switch",
      "Keep Shadow Trance visible beside your channel bar. When it appears, check the next forced move, how long the effect will remain and whether your current enemy will survive another tick.",
      "If the group calls for immediate damage on an add, use the available instant Shadow Bolt on the assigned target. For a planned switch, try finishing the channel first when the timing allows.",
      "When you return, compare your own remaining timers before recasting. If only the Bane expired, restore that effect and use the available channel time while the other two are still working.")
  ],
  "Demonology Warlock": [
    section("Count the pet hits inside a Brand",
      "Order the demon onto the intended target and wait until it can connect before casting Searing Pain. The calculator describes Demonic Brand as a limited number of pet attacks within a short duration.",
      "Record the first Brand and the next six pet attacks. Check whether the effect expired while charges remained or ran out because the demon attacked quickly. Use that distinction to decide when the next cast is useful.",
      "If several charges disappear unused during a target switch, move the demon sooner. Apply the next Brand after confirming that both of you are attacking the same enemy."),
    section("Keep the demon alive through shared damage",
      "With Soul Link active, check both health bars before a raid hit. The demon can receive damage through the link even when you have moved it away from a ground effect.",
      "Practice recalling the demon to a safe spot where you can use Health Funnel. Check your own health before starting and stop early enough to move if the next mechanic is approaching.",
      "For a Demonic Pact build, note which demon you sacrificed. The snapshot distinguishes summoning a different demon from summoning the sacrificed one. Verify the surviving effect after changing pets for a utility assignment.")
  ],
  "Destruction Warlock": [
    section("Check what remains after Conflagrate",
      "Apply Immolate on a durable enemy and watch its timer as Conflagrate lands. The base talent consumes Immolate in the calculator, while Shadow and Flame can preserve it. Check your current talent rank before planning the next cast.",
      "If the effect is gone, reapply it before the next sustained Incinerate sequence. If it remains, compare its timer with the next movement window and avoid immediately overwriting it.",
      "Track the two school bonuses independently. In the snapshot Conflagrate supports Shadow damage and Shadowburn supports Fire damage. Confirm the icon you actually gained before evaluating a string of follow-up casts."),
    section("Plan a safe second target",
      "For Bane of Havoc, identify the secondary enemy the group wants damaged while you attack the primary one. Check whether the secondary target must later stop taking damage at a health threshold.",
      "If a stop is planned, ask how the group will handle the remaining effect before applying it. Leave the Bane off when you cannot guarantee a safe stop.",
      "After an approved two-target phase, look for the damage copied to the second enemy. Compare its contribution with the time both were attackable and check that no copied hit landed after a stop call.")
  ],
  "Arms Warrior": [
    section("Read Overpower opportunities from Rend",
      "With Bloodthrill selected, track your own Rend on a durable enemy. The talent gives main hand attacks against that target a chance to open Overpower. Check the indicator after each landed swing for one full bleed.",
      "Record which opportunities you could take and which were lost to range or another attack. If you regularly have no Rage when the indicator appears, hold back one optional spender before the next swing.",
      "When an add is about to die, estimate the number of main hand hits you can still land. Compare the cost of setting up Rend there with saving the Rage for a fresh target."),
    section("Retest the rhythm after changing weapons",
      "Inspect Weaponmaster with the new weapon equipped. The snapshot gives different benefits to swords, axes and maces. Check the relevant combat result when comparing two weapons of different types.",
      "If you have Improved Slam, observe a pair of ordinary swings and then use Slam between them. Compare the spacing with the basic rhythm. The snapshot changes how this attack interacts with your swing timer.",
      "Repeat the comparison while following a moving tank. If Slam cannot finish safely before you need to move, preserve contact with the target and try again at the next stop.")
  ],
  "Fury Warrior": [
    section("Time a Rage refill around contact",
      "With Reckless Swings learned, find a stretch of uninterrupted melee. The calculator gives you a limited time to land four attacks for extra Rage. Check that you have space for the gain before starting.",
      "Compare the first few swings with and without an active Flurry. A run of critical strikes changes how quickly you spend the available attacks. Watch the resource bar before queuing another costly swing.",
      "If a new enemy is about to spawn away from your current position, check whether you can reach it within the remaining time. A refill used after the move can deliver more of its benefit."),
    section("Choose a safe Death Wish phase",
      "Mark the windows when the boss hits the entire raid. The calculator pairs greater physical output with increased incoming damage during Death Wish. Pick a stretch where you can stay in melee and survive the next hit.",
      "If the plan relies on the Fear protection, confirm the relevant effect with your organizer and hold the cooldown for that cue. Keep a fallback route clear if the control still lands.",
      "With Gore Drinker, look for health restored on actual melee hits. Count only healing that filled missing health when discussing the extra risk with your healer.")
  ],
  "Protection Warrior": [
    section("Rehearse a caster pickup",
      "Find a corner that blocks the caster’s view without cutting you off from the healer. Show the group where to wait. If Vanguard is selected, check Charge availability in Defensive Stance before choosing your approach.",
      "If the caster lingers outside the pack, interrupt the agreed spell and watch whether the enemy starts moving. Improved Shield Bash can add a silence. Have a second plan for an enemy that resists it.",
      "When Shield Slam lands, check the enemy’s beneficial effects. The calculator gives the attack a chance to remove one magic effect. Keep the assigned dispeller ready until the actual effect disappears."),
    section("Plan the end of Last Stand",
      "Tell the healer when Last Stand begins and track its remaining time. The added health is temporary. Check the timing of the next heavy hit relative to the point when your maximum health drops again.",
      "Call for the next heal or defensive early if that hit overlaps the end of the effect. Confirm the healer can still see you before moving around another corner.",
      "On review, mark health just before activation, immediately before expiry and after the next swing. Decide whether earlier coverage could have prevented the emergency or later coverage would have bridged the dangerous moment.")
  ]
};
