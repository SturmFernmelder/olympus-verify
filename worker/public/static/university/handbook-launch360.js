// Cross-link editions of the same reference topic to an English Olympus route.
// Dates below describe the launch, never a fresh sale or a countdown.
const notes = "Olympus installation check · _forever_ · wowf · Windows client 1.60.1.71346 · 13 December 2026";
const era = topic => "https://theforeverera.com/en/guides/"+topic+"/";
const roadmap = "https://www.icy-veins.com/wow-forever/roadmap";
const changes = "https://www.wowhead.com/forever/guide/phase-one-overview-features-rewards";
const method = "https://www.method.gg/wow-forever/choosing-your-character-name-and-ruleset-in-wow-forever";
const s = (title,...steps) => ({title,steps});
const book = (title,sections,basis,gap) => ({title,sections,basis,...(gap ? {partial:true,gap} : {})});

const calendar = s("Read the dates in the right order",
  "In 2026, beta testing began September 17, early name reservation ran October 27 through November 3 Pacific time, and live adventuring began November 4. A post about getting a beta invitation or reserving a character is historical. You can create a live character directly.",
  "Launch was at 23:00 UTC on November 4. That was 3 p.m. Pacific, 5 p.m. Central and 6 p.m. Eastern in the United States. In central Europe the date had already rolled to November 5. For a guild event, use the date and time on the actual invitation. The launch clock tells you nothing about a raid reset.",
  "The next milestone was December 9, when the first raids opened. Check which raid ID your character is saved to before accepting a late invitation. The raid opening date alone cannot tell you whether a particular group has cleared a boss.");

const install = s("Find the live copy",
  "Open World of Warcraft in Battle.net. Before installing, check which WoW account and region you selected, especially if you have multiple licenses under one login. Pick Forever in the version list and let the update complete. A tile for another edition can still show a perfectly usable Play button.",
  "Open the installation location from the launcher. On the Windows copy inspected by Olympus, the game is in _forever_, the executable is Wow.exe and its file version is 1.60.1.71346. A later patch can change that number. If the launcher opens a different directory, check the edition again before adding anything to Interface.",
  "Start once with the default interface. Create or select the intended character, enter the world, then log out normally. Confirm that the same version and character return on the next start. Add one interface modification at a time so you have a working baseline.");

const first = s("Plan the first trip",
  "Agree on region, ruleset and faction before naming characters. If one person is already in the guild, have that person read back the full character name and faction. Try a party invitation before either player makes a long trip. Do not use a language preference as proof that everyone can group.",
  "Choose a meeting point everyone can reach. Two characters who start together can use the first quest giver. Friends from separate starting areas can each finish their opening errands and meet at an agreed inn or transport stop. Pick a second objective for crowded areas where a named enemy has a queue.",
  "At the first settlement, sell low-value items, learn a skill you can use immediately and check the nearest travel point. Save enough bag space to complete a quest and pick up its reward. Before leaving the area, compare actual quest names with the group. A player who missed the opening conversation can otherwise spend an entire route missing credit.");

const errors = s("Identify the screen that stopped you",
  "If the launcher shows only the beta, check the version list and the account that owns the active time. If the client starts but reports WOW51900309, record the region and check service status for that region. A realm outage and a missing installation need different remedies.",
  "If a queue counter is moving, keep the session open and tell your group where to meet after entry. If only one ruleset is unavailable, avoid creating the group on another just to enter faster. A character created there may be unable to join the people you came to play with.",
  "If the client reports an existing character on login, wait for the previous session to end. If the same words appear during character creation, test another full name. For a disconnect after selecting one character, compare another character in the same region before reinstalling.",
  "If the first error appears after entering the world, note the exact action, client build and enabled addons. Try the same action with addons disabled at character selection. Keep your saved settings. A repeatable error on the default interface is much more useful to support than a report that the game failed sometime after login.");

const rules = s("Choose the group you want to play with",
  "Forever puts the ruleset choice at character creation. Choose Normal for a PvE group, PvP for contested open-world combat, Roleplaying for in-character play under broadly Normal rules, or RP-PvP to combine roleplay and faction conflict. Ask the group to name the exact choice. Two players saying they like PvP can still mean entirely different rulesets.",
  "For dungeon and raid groups, match region, faction and ruleset. On PvP, plan around one faction. An existing character can prevent choosing the other side. Check the selection screen before organizing an alternate faction group. Meeting someone in a battleground does not establish that you can run a dungeon together.",
  "For Olympus, the operational roster label is CAMWOW US2 Realm 3 PvE. Ask an officer to confirm your intended guild and ruleset. The backend label is useful for roster troubleshooting. You do not have to find a realm button with those words during character creation.");

const language = s("Set language separately",
  "Escape opens the game menu. Under Options, check System, then Languages and Social, for Preferred Online Language. The published setting applies across characters and has a 24-hour change cooldown. Decide which language you want for regular play before changing it for a single group.",
  "For a mixed-language party, share a map pin and one concrete objective. Read out the quest number if your journal shows it. If names differ between localizations, compare the map area, the target model and the objective counter before splitting up.",
  "If you can invite each other but cannot see each other, first compare zone and nearby landmarks, then compare quest progress. If you cannot invite each other at all, check both full names, account region, faction and ruleset before adjusting language.");

const names = s("Choose a name people can find",
  "Enter both the first and second names. Plan for a unique combination across the region. A common given name may work with a more distinctive second name. Do not count on reserving the same pair again under a different ruleset.",
  "Try two to twelve letters in each field. Avoid numerals, apostrophes, hyphens, triple repeated letters, trademarks and rank titles. Some accented letters work. Let the live validation screen decide each spelling. On a roleplaying ruleset, choose words that another character could use naturally in conversation.",
  "If the combination is unavailable, vary the second name first. A scout might take a place name, a family trade or a name earned on patrol. For example, Mira Reedford and Mira Ashvale are easy to distinguish aloud. These examples make no promise of availability.",
  "A local nameplate option can hide a surname while the server still identifies the character by the full pair. For a group invitation, copy the exact name from the character or social interface. Preserve accents and the space between the two parts. Ask a friend to reply to your first whisper before committing that spelling to a roster.");

const reserve = s("Recover a character made before launch",
  "The October 2026 reservation offer allowed up to three characters with an eligible upgrade. The window is closed. A new player can skip the reservation instructions. A returning player should first check the WoW license and region that held the reservation.",
  "If your character appears, verify the faction and ruleset before playing. If it appears missing, compare your selected game edition, account and region with your purchase history. Keep the original character intact while investigating. Deleting it to test availability risks losing the name.",
  "If you need help, report the region, the edition and the approximate creation date privately to support. Never publish an account identifier, receipt or access code in a recruitment thread.");

const price = s("Separate play time from upgrade rewards",
  "An active World of Warcraft subscription or Game Time covers ordinary Forever access. Start with the WoW account selector in Battle.net. If another license holds your active time, choosing a different installation folder will not fix the mismatch.",
  "At launch the US reference prices were $29.99 for Skyborne Heroic, $59.99 for Skyborne Epic and $79.99 for the Warcraft Forever Collection. These are historical figures. Use the regional checkout for the current product, currency, tax and availability.",
  "All three upgrade editions offered Skyborne access. Epic and Collection included 30 days of game time. Collection also bundled Warcraft III content. Check the current itemized offer if one of those extras is the only reason you are considering a purchase.",
  "If your goal is to join friends with an ordinary starter race, confirm that the live client lets you create that character first. If you want Skyborne, check both faction and class availability before paying. Early name reservation has already ended, so give it no weight in a comparison today.");

const receipts = s("Check an existing entitlement",
  "Make a short list of what you expected and where each reward appears. A character creation option, extra game time and a collection appearance have different checks. Test each on the purchasing license before concluding that the whole package failed.",
  "For a missing race option, compare the live version and selected account first. For time, inspect the account status. For a cosmetic, check collection filters and character restrictions. If the completed order still disagrees with the client, keep the receipt for a private support request. Avoid buying the same upgrade again as a test.",
  "For a friend starting later, verify that any launch code still has usable terms before counting on it. A guild invitation, a Discord role and a raid seat are separate decisions. Check the current Olympus instructions for those steps.");

const territory = s("Route a character through the new areas",
  "A Skyborne character starts on Zephras Isle. Compare factions before choosing a class. Both sides have warrior, hunter, rogue and druid options. Check Alliance for mage and Horde for shaman. Before leaving, look for profession training and double-check the next travel stop with friends starting on the mainland.",
  "For a mid-level trip in the Eastern Kingdoms, the Riverglades reference range is 36–44. Approach from Redridge or the Badlands, or look for the ship between Gadgetzan and Powderfuse Port. Around level 40, check your quest log for Krol’dok Stronghold work before forming a dungeon party.",
  "From Desolace, investigate the Valley of Bones approach to Shen’dralas. If the group has been working with different centaur clans, compare the next friendly contact and the displayed reputation bars. Players standing next to each other can need different chains.",
  "For Mount Hyjal, approach through Darkwhisper Gorge. A first visit is useful even before a raid. Locate the Summit of Eternity innkeeper, inspect the Guardians quartermasters and plan the Everlook mail trip. Keep your return route to the Summit available.");

const mechanics = s("What to revisit on a familiar class",
  "Compare the current racial abilities, trainer and talent tree with the job you intend to do. A familiar class name can hide different costs, triggers and tools. Before spending points, identify one skill for ordinary enemies, one for controlling an unexpected second target and one for recovering when a pull goes badly.",
  "Take a profession recipe you already know from Classic and inspect it again. Compare its skill requirement, materials and result with current vendor or trainer offers. In the field, check what your profession can add at a campsite. When two people bring the same benefit, test which effect appears before spending more supplies.",
  "Look at Legacy progress on the character you are playing. A nearby challenge can make a detour worthwhile. Confirm its completion condition first. Walking into a zone, finishing its story and defeating a particular enemy are different achievements. Check again after the objective before assuming your account earned credit.",
  "Choose an interface that lets you see your target, nearby patrols and party status. Try the Classic and modern presentation options in the same place. For a healer, test whether a curse remains obvious while moving. For melee, check that ground effects stay visible beneath the target.");

const raids = s("Choose a December objective",
  "The first raid sizes give small groups several ways to plan. Barrow Deeps takes ten, Hyjal Summit takes twenty and Onyxia’s Lair takes forty. A full Hyjal group is numerically large enough for two Barrow teams. Before splitting, count tanks, healers, interrupts and players able to remove the relevant effects on each side.",
  "For Onyxia, check each player’s faction-specific attunement and personal access item. For Hyjal, agree which branch comes first and who handles its special objectives. For Barrow Deeps, ask who is collecting the prison components and which ones the group already has.",
  "A backup is only useful if they can enter the same save. Ask about previous kills when inviting a replacement. Record the last boss defeated and the intended next target at the end of the night. Use Olympus channels for actual raid assignments and loot rules.");

const forecast = s("Plan for announced windows",
  "The launch roadmap placed Hardcore in the winter following release. Spring 2027 planning included ten- and twenty-player raids, two dungeons, another area, quests and a PvP refresh. Summer planning included another raid, a returning raid, dungeon additions and updates to professions, Legacy and PvP. These are planning windows, with no guaranteed day or final reward list.",
  "For a ten-person group looking ahead, find a compatible second group and try an existing twenty-person instance together. Track who can fill a second role. A pair of teams with identical shortages will still have trouble when the group doubles.",
  "If you are preparing an alt, prioritize permanent improvements available now. Finish travel routes, practice the intended role and build a reserve for ordinary consumables. Wait for live vendor and recipe requirements before buying a large stack of speculative materials.");

const evidence = s("Separate test findings from live play",
  "The September discussion about limiting raid previews and data discovery makes one distinction especially useful. A name or spell in a client table gives you something to look for. It cannot tell you that a boss is enabled, what its final numbers are or whether an item can drop from it.",
  "For a claim about a spell, capture the current build, specialization, talent choices, target and location. Check the tooltip, then perform the action in a suitable encounter and compare the combat log. If the tooltip and log differ, keep both observations with the circumstances of the test.",
  "For a claim about loot, distinguish a journal listing from an observed reward. Record the encounter and the exact item number if available. A single observed drop establishes a source for that run. It gives almost no useful information about the percentage chance or whether the item is available on every difficulty.");

const beta = s("Interpret the 2026 beta archive",
  "The September 17 test opened with a level 20 cap. The October 1 build raised it to 30 and expanded dungeon access. The test ended in October, before the live game opened at a level cap of 60. If a build stops after the early talent rows, check whether it was written for one of those test limits.",
  "Old access instructions described entry to that test. An opt-in, an upgrade invitation and an early name reservation each served a separate purpose. None is a current prerequisite for ordinary live play. Check your active WoW license before troubleshooting an old test invitation.",
  "Keep the date beside any screenshot from testing. A route through a particular dungeon at level 25 may reflect beta access conditions. Recheck the live entrance and quest requirements before taking a group across the continent.");

const pastPatch = s("Compare the October 15 changes with your client",
  "The two archived patch-note links carry the October 15 beta heading. One address still says September 24. Use the heading and the build you actually run when comparing reports. These examples describe test changes.",
  "On a tauren, compare sustained movement and a short stop when testing Plainsrunning. On a dwarf, check the current racial page for Earth Fury and read the Find Treasure effect before building around an older weapon specialization. On a Skyborne character, test Skysight while moving and read the current cooldown of Walk on Air.",
  "For a hunter, watch Auto Shot in the combat log while using Aimed Shot. Separate travel time from the actual firing event. For a druid checking a passive talent, record the character sheet before and after logging back in with the same gear and buffs. These repeatable checks tell you more about the present build than a comparison with an old screenshot.");

// Compare by the action a returning player wants to complete. The ranking
// numbers identify topics in the source. They do not rank priorities for Olympus.
const returning = {
  title:"Fifty changes to check on a returning character",
  steps:["Start with the task you are doing today. The number in the last column cross-references the October 27 countdown. The checklist is organized by activity. Features described during testing may have changed by patch 1.60.1.",
    "For a first dungeon, start with the group, route and equipment rows. For a new character, check race, travel and Legacy before the first trip. Leave optional interface changes for a quiet area."],
  columns:["Task","Decision or test","Reference number"],
  rows:[
    ["Create · class access","Check both faction lists. Try the class filter before settling on a race. Old Classic restrictions can rule out combinations the new client allows.",20],
    ["Create · Skyborne","Read the starting allegiance choice and compare the first travel route from Zephras Isle with a friend’s destination.",16],
    ["Create · faction flavor","Compare spell art, class quests and race-specific equipment for a Horde Paladin or Alliance Shaman before following an older class itinerary.",9],
    ["Create · racials","Put the current active racial on a spare key. Read passive bonuses again before pricing a weapon around an old racial specialization.",6],
    ["Create · Legacy","Open the challenge list and check which points are available on the new character. Keep Hardcore progression separate.",2],
    ["Controls · layout","Save an Edit Mode layout before moving the party frames. Test a full party and a pet before copying the layout.",18],
    ["Controls · controller","Map target selection, movement and cancel first. Try looting and leaving a dialogue while the keyboard is still available.",43],
    ["Controls · nameplates","Use a distant patrol to check the enemy nameplate setting. A visible plate is no guarantee that a spell can reach the target.",44],
    ["Controls · tracker","Track a quest with two objectives. Compare its map pins and counters with the built-in tracker before enabling an overlay.",33],
    ["Controls · meter","Reset the built-in meter at a known pull. Compare a single encounter with the same segment in a combat log.",32],
    ["Controls · models","Compare the model setting in the same light with helm and cloak visible. Check the frame rate again in a city.",30],
    ["Controls · weather","Test spell visibility and ground hazards in bad weather. Adjust environmental effects before reducing raid spell detail.",29],
    ["Controls · appearance","Separate barber choices from equipment appearances. Preview both with your current race before paying for a change.",28],
    ["Travel · layers","Confirm the group can see one another at the meeting point. Matching zone names alone cannot establish that everyone is together.",23],
    ["Travel · ports","Read the destination at the pier before boarding. Follow the ship through its first transfer before marking the route complete.",15],
    ["Travel · regions","Check starting level, first flight connection and inn before going to Mount Hyjal or another unfamiliar area.",10],
    ["Travel · quest additions","At an old hub check for new follow-ups after each handoff. Use quest IDs when comparing routes with a Classic character.",11],
    ["Travel · sleeping bag","Track the Cozy Sleeping Bag quest on the intended character. Compare its cooldown and experience benefit with your next group stop.",38],
    ["Travel · camping","Compare a camp’s services with the nearest inn. Check kit materials and a legal placement spot before leaving town.",7],
    ["Travel · food","Wait until eating produces the intended buff, then check its experience and attribute effects before the first kill.",41],
    ["Bags · organization","Inspect the items marked as junk before using a bulk vendor action. Keep preparing materials separate from items for sale.",42],
    ["Bags · reagent storage","Check which ingredients move into the reagent bag and which remain in normal slots. Reserve space for quest objects.",34],
    ["Bags · stacks","Split raid supplies into expected uses per session. Check the current stack limit before buying extra storage.",46],
    ["Trade · auctions","Compare unit price, quantity and deposit for a test listing. The cheapest visible stack may cost more per unit.",5],
    ["Trade · currency","Plan expenses from earned gold. Leave token conversion and third-party gold purchases out of the budget.",24],
    ["Trade · reputation","Read the Merchant’s Favor threshold for the next pattern before consuming a scarce material on a writ.",17],
    ["Trade · bound crafts","Check whether the item binds on creation or on use. A guild crafter can help with materials even when the final result cannot be traded.",21],
    ["Trade · Engineering","Check the profession and device requirements individually. A usable device and a learnable schematic have different prerequisites.",19],
    ["Trade · recovery","Compare First Aid and Alchemy supplies. Check the active cooldown after one use before relying on a second recovery action.",25],
    ["Trade · enhancements","Compare an armor kit, enchant and temporary bonus on the intended slot. Avoid paying for a replacement before checking whether they coexist.",22],
    ["Equipment · presets","Save separate quest and raid sets. Test the switch before depositing anything in the bank and check both weapon slots.",50],
    ["Equipment · upgrades","Check exact item IDs. A familiar name or an old loot list can hide an entirely different stat allocation.",4],
    ["Equipment · dungeon rewards","Compare quest choices with boss loot before repeating a dungeon. A guaranteed choice can free a later run for another slot.",35],
    ["Equipment · healing","On a healing piece, read the damage contribution separately before dismissing it as useless for solo play.",45],
    ["Equipment · caster weapons","Compare the new staff with the combined main-hand and off-hand bonuses. Check a common spell before and after equipping it.",26],
    ["Equipment · collections","Read collection eligibility and trade restrictions before rolling. An appearance unlock and permission to claim a drop are separate decisions.",14],
    ["Combat · attack tables","Separate hit, critical strike and haste. Compare missed actions, damage per success and actions completed during the same time window.",40],
    ["Combat · talents","Use the current tree. Verify the prerequisites and rank of a defining ability before committing points to the rest of a build.",3],
    ["Combat · second build","After switching specialization, verify bars, weapon enchants and active role. Recheck group buffs before a ready check.",8],
    ["Combat · druid forms","Enter Cat, spend energy, switch and return. Compare the remaining energy and action bars with the relevant talent selected.",31],
    ["Combat · air totems","Compare Grace of Air and Windfury on one nearby ally. Check both effects, move the ally farther away and inspect coverage again.",47],
    ["Combat · raid buffs","Place two testers in different parties. Verify who receives the aura or totem effect before assigning a duplicate provider.",39],
    ["Group · directory","Use the recent-allies list to identify a previous group member. Confirm the exact character before sending a new invitation.",48],
    ["Group · inspection","Try inspection at the meeting point, then at range. Reopen the panel after a gear change to avoid relying on an earlier snapshot.",49],
    ["Group · listings","Check the stated objective, level range and ruleset in the group finder. Confirm the meeting layer after joining.",37],
    ["Group · pings","Agree on a move signal and a danger marker. Try both in an empty passage so the group knows which one to follow.",27],
    ["Group · dungeon experience","Record experience before entry and after the turn-ins. Compare the result including travel time with an outdoor quest circuit.",36],
    ["PvP · season","Check the season, rank bracket and reward requirement before converting an older honor target into a weekly plan.",13],
    ["PvP · battlegrounds","Read the current queue list and inspect the objective map on arrival. Keep announced maps separate from active queues.",12],
    ["Endgame · level 60","Plan around current level-60 content. The first three raid openings were December 9, after launch. Check the active calendar before promising a future date.",1]
  ]
};

const octoberNotes={
  title:"October 15 beta · identify the changed behavior",
  steps:["These are historical comparisons for the October patch rundown. Recheck live tooltips and the combat log before using these numbers in a current build. A change to the tooltip alone can leave damage unchanged.",
    "Pick one row for your character and record build, rank and form first. Reproduce the same action before changing gear. For a group effect compare two players’ logs so you can distinguish an absent buff from a display issue."],
  columns:["Topic","October change","Practical check"],
  rows:[
    ["Tauren","Endurance affected critical damage and healing by 2%. War Stomp moved to 90 seconds and Cultivation to 15 minutes.","Compare a sustained run with interrupted movement for Plainsrunning. Read the mounted speed line separately."],
    ["Dwarf","Earth Fury took the old mace passive’s place. Find Treasure gained another loot interaction.","Inspect the racial list before buying a mace solely for a passive."],
    ["Skyborne","Wind Blessed reached 3% haste and Walk on Air moved to 90 seconds.","Try Skysight and Read Leyline in motion. Compare the start and end of the effect."],
    ["Human","Ruthless replaced the old sword passive.","Check the critical bonus on a non-sword loadout."],
    ["Orc","Savage replaced the old axe passive. Blood Fury moved to three minutes.","Check Shatter Curse on an existing curse or bane. A removal is different from immunity."],
    ["Undead","Touch passives changed trigger behavior and Shadow scaling.","Separate the source’s proc from the target’s damage modifiers."],
    ["Gnome","Eureka moved to an eight-second duration.","Check multiple casts inside the window before relying on a charge counter."],
    ["Night Elf","Quickness gained stacking behavior and the Wisp shield display changed.","Compare movement with and without a second speed effect."],
    ["Troll","Regeneration reached a 20% bonus.","Time a fixed recovery interval instead of comparing characters with different maximum health."],
    ["Druid","Bear Faerie Fire threat, Rejuvenation coexistence, Moonkin and Leader of the Pack critical bonuses changed.","Compare spell and physical lines separately. Note energy before changing form and after returning with Furor."],
    ["Hunter","Auto Shot gained a half-second stationary check. Pet Expertise, trap scaling and Trueshot Aura coverage changed.","Test a pet separately from the owner. Watch the first shot after moving and inspect an ally in another raid party."],
    ["Mage","Frost Blast came at 24. Missile Barrage moved up the Arcane tree. Critical Mass and Fire Power changed rank budgets.","Recount points before following an old build. Compare Ice Lance on a frozen target with an ordinary cast."],
    ["Paladin","Salvation names changed. Shield Specialization restored 4% mana with a three-second interval.","Inspect old macros and watch consecutive blocks separately. Compare the Retribution Intellect conversion with the current rank."],
    ["Priest","Renew overlap, queued Inner Focus consumption and Devouring Plague bounces received corrections.","Let two healers cast Renew. Check Divine Aegis after a direct critical heal apart from periodic ticks."],
    ["Rogue","Poison activation and Cold Blood consumption changed.","Watch a successful Mutilate critical strike and confirm which buff expires."],
    ["Shaman","Grounding Totem consumption, Elemental Mastery placement, Stormstrike and Mana Tide ranks changed.","Compare a missed spell with a landed spell under Stormstrike. Check the trainer at 38 for Mana Tide."],
    ["Warlock","Grim Reach replaced Malediction. Soul Link targeting and Incubus cost received attention.","Compare Affliction range with Destruction range. Check the shard count before and after a summon."],
    ["Warrior","Battle Shout reached the raid. Weaponmaster and Lingering Rage received trigger fixes.","Check the second party’s buff and compare regeneration after combat ends."],
    ["Quest credit","Raene’s Cleansing, For Love Eternal, Sparring Match, The Attack! and Halaan’s Gift received targeted fixes.","Check event sharing, hand-in state and personal objective credit before abandoning a quest."],
    ["Supplies","Mystic Mushroom and Insight affected Spirit. Scrolls gained a global cooldown. Draught of Predatory Senses joined combat potions.","Test scroll use outside combat. Allow for the shared potion timer before planning a defensive use."],
    ["Interface","Gamepad timing and transcription controls, unit frames and minimap treatment changed.","Check the reticle during a swing, then compare chat accessibility bindings with the keyboard layout."],
    ["Legacy and PvP","Bartering’s unintended trainer and repair discounts changed. The mark stack size rose to 30.","Read the quoted price before budgeting training. Check spare bag space before queuing."]
  ]
};

const hardware = s("Check the machine before the download",
  "In Windows, open Task Manager, then Performance. Record CPU model, installed memory, GPU model and dedicated graphics memory. On a laptop with two adapters, identify which one is active during play. Check the free space on the actual installation drive, including room for the launcher to stage an update.",
  "The published graphics compatibility examples include AMD Radeon HD 7850, NVIDIA GTX 750 and Intel HD Graphics 530. Compare the architecture as well as the model. Early reference points include AMD Graphics Core Next, NVIDIA Maxwell and Intel Skylake. A compatible graphics feature set cannot predict performance in a crowded forty-player raid.",
  "An older GPU appearing in a compatibility list only tells you about the feature that particular list tested. Check the current regional product requirements before buying hardware. A desktop model and a portable version with similar names can differ in memory and sustained performance.");

const gpu = s("Identify the architecture before reading a benchmark",
  "On Windows, open Device Manager and expand Display adapters. Alternatively, use the Display tab in the DirectX Diagnostic Tool to read the model and driver together. Look up the full model, including laptop suffixes, in the manufacturer’s specification.",
  "Compare AMD Graphics Core Next 1 (2012) to the older Radeon HD 6950, which falls below the floor. NVIDIA Maxwell (2014) includes the GTX 750 Ti and 900 series. GTX 760, 770 and 780 use an earlier design despite the higher numbers. On Intel, the Skylake (2015) HD 530 qualifies but the older HD 6000 does not.",
  "The architecture check only answers whether the feature set is supported. Compare the current regional Battle.net product listing for your operating system with CPU, RAM, storage and graphics memory individually. If the listing is silent about a platform, avoid borrowing the specifications of another WoW edition.");

const linuxCompatibility = s("Check the runner, driver and edition together",
  "ForeverDB’s November 15 test paired the Windows 1.60.1.70938 client with GE-Proton 11-12 and Lutris 0.5.22. Those are historical comparison points. Olympus checked the Windows installation only. Record the precise runner version before changing it.",
  "Confirm the intended GPU exposes Vulkan 1.3 in your distribution’s graphics information or the device list from vulkaninfo --summary. Check the actual device, especially on hybrid graphics. A software renderer can expose Vulkan and still leave play painfully slow. Confirm your distribution supplies the matching driver libraries for the launcher and game.",
  "A rolling system may receive driver changes quickly. On an older long-term-support release, check the available driver version before blaming the runner. On a Flatpak install check that the selected game library is already visible in the file chooser.",
  "Find the _forever_ folder inside the installation the launcher actually opens. Addons belong in Interface/AddOns there, with the table of contents file directly in each addon folder. If using the optional ForeverDB Uploader, point it at this same installation. A different prefix can give you a usable game and an uploader watching an older copy. Check the file time after a normal logout before testing a transfer.");

const sharedProgress = s("Decide which challenges to attempt on which character",
  "No release day is established by the cited announcements. Keep your regular group’s calendar intact until the client offers Hardcore. A character on Normal cannot join a Hardcore dungeon to fill an empty spot.",
  "Plan the new character with no imported Legacy progress. For example, completing a challenge on an established PvP character cannot fund your Hardcore opening route. A challenge earned in Hardcore can count across the other rulesets. The published plan replaces the twelve unavailable PvP challenges with twelve Hardcore objectives. Check live criteria before choosing one.",
  "Hardcore permits characters of both factions. A PvP destination has faction limits, so check the character selection and transfer choices on your account after a death. The ruleset announcement does not promise a free transfer, an automatic move, or specific retention of currency, gear or character levels. Read the destination and retention preview before accepting.",
  "If a member dies, stop at a safe point and decide whether the remaining group will continue on Hardcore, restart together or meet on another ruleset. Confirm each character’s ruleset before travelling. Sharing an achievement across rulesets is separate from being able to join the same party.");

const performance = s("Tell slow frames from slow responses",
  "Turn on the client’s frame and latency indicators, then compare an empty road, a busy city and a group fight. Keep camera direction and graphics preset consistent between runs. If the camera stutters when you turn in place, begin with frame rate. If movement looks smooth but abilities wait for a response, check latency.",
  "For low frame rate, reduce render scale in one repeatable scene. A large gain points toward graphics load. Little change suggests another limit. Compare a lower view distance, then repeat without addons. Restore one group of addons at a time and repeat the same action, especially opening bags, searching the auction house or refreshing the guild roster.",
  "For delayed actions, compare another character in the same region and ask a party member whether they see the same delay. Pause competing downloads and compare a wired connection if available. Note the time and zone. Repeated problems only inside one instance deserve a different report from delays across every character.",
  "If a hitch appears on the first spell effect after an update, repeat it in the same location before timing. Compare the second and third passes. A regular pause every few seconds with the interface closed calls for checking repeated background work rather than lowering every graphics setting at once.");

const linux = s("Choose one compatibility environment",
  "The Olympus build check used the Windows client. The Linux options below are community methods. A Wine prefix is a separate Windows-style environment that holds program paths and settings. Keep the launcher and its game in one working environment. Record the runner version and prefix path before changing either.",
  "For Lutris, use your distribution’s software center to install it. Search for Battle.net in the installer catalog and choose the standard installation. Pick a location on a Linux filesystem with adequate free space. Let the setup finish. If Lutris waits at the first sign-in window, close the launcher and complete setup, then start the installed entry.",
  "For Steam, add Blizzard’s Battle.net installer as a non-Steam game. Choose a Proton compatibility tool in its properties and run the installer. Once it finishes, edit that same shortcut to target Battle.net Launcher.exe under the prefix’s drive_c and Program Files (x86) folders. A fresh shortcut can create a second prefix and make the installation look missing.",
  "Use the resulting launcher to install or locate Forever. If you are moving a Windows installation, keep the original until the copy passes a clean launch. Confirm that the selected directory contains the Forever client. A copy of the shared game data alone may still require a launcher update.");

const linuxChecks = s("Make the second launch reproducible",
  "Restart through the same shortcut and verify the selected WoW account and edition. On Steam Deck, test once in desktop mode first. Confirm text entry, an accessible menu key and the ability to close a merchant window before switching to a controller-only layout.",
  "If a launcher update breaks the shortcut, inspect the configured target and working directory before reinstalling. For a blank window, check whether the launcher is already running in the prefix. Stop the duplicate session cleanly. Compare a current supported runner with your recorded working version, one change at a time.",
  "If menus work and the world flickers or crashes, compare DirectX 11 with DirectX 12 in the advanced graphics options where available. Restart as prompted and use the same scene. Keep notes on the graphics driver, runner, client build and chosen graphics API so you can reproduce a stable configuration.");

const survival = s("Plan a Hardcore character separately",
  "The December roadmap describes a winter 2026–27 release window. Verify availability in the live client before scheduling a group start. The published plan treats Hardcore as a separate environment. Prepare a new character and leave bonuses earned on other rulesets out of your calculations.",
  "Every participant needs to start on the same ruleset. Agree in advance to stop pulling when a player disconnects, a patrol returns, a healer falls behind or an escape route becomes blocked. Choose an open retreat point before entering a cave. If another party has already cleared the path in, count how many enemies can respawn behind you.",
  "Practice the retreat while the area is quiet. A healer should know where each player will move. A pet owner should be able to recall a pet before taking a shortcut. If one person cannot return safely, abandon the objective rather than sending more characters into the same hazard.",
  "The published death-transfer plan allows a move out of Hardcore, potentially to PvP. Treat the destination, eligibility and exact retained progress as decisions to verify on the live transfer screen. Never rely on a return trip or a guaranteed copy of every item.");

function roleplay(conflict) {
  const context = conflict ? s("Run a contested escort scene",
    "Arrange a supply run between two landmarks with a scout, a courier and a rear guard. Pick a fallback inn, a maximum duration and a clear phrase for pausing the scene. Everyone needs a way to communicate urgent out-of-character information. Do a short practice trip before inviting others.",
    "Have the scout report what they actually see. A message such as ‘Two riders at the river, turning east’ gives the courier choices. It keeps the enemy’s motives open. If another player attacks, use ordinary game mechanics and call the regroup point. A player passing through has made no promise to act out your scenario.",
    "Plan three possible endings. Arrival means the next scene is a handoff. Retreat means someone has to tell the quartermaster. A group wipe can become a search for the missing supplies if everyone agrees. Do not turn a game death into a permanent story consequence for someone else.") :
    s("Start a small scene in an inn",
      "Give your character a job, a small problem and a reason to ask for help. A courier has a rain-soaked letter with half an address. Put that character near the public notice board and ask a visitor if they recognize the remaining place name. Leave the visitor free to walk past.",
      "Use a short spoken line and one observable action. For example, ‘I can still make out the word Ford. Does that mean anything to you?’ Then type /em carefully flattens a damp envelope on the table. Other players now have a clue they can react to without knowing your backstory.",
      "If someone offers a destination, ask what makes them think so. If nobody joins in, have the courier ask for directions at the next settlement. A scene can finish successfully with one new question for the next session.");
  return book(conflict ? "RP-PvP · plan a scene that can survive an ambush" : "Roleplay · meet your first travelling companion",[
    context,
    s("Keep your character grounded",
      "Choose a place your character knows well and a subject they have wrong. A dwarf who has crossed Dun Morogh often might confidently misjudge the time needed to reach the Riverglades. Play the mistake as an opening for someone else’s expertise.",
      "Separate what a character could have seen from what the interface tells the player. Ask a stranger for their name before using the nameplate. If you need to check boundaries or coordinate a pause, mark that message as out of character. Keep private character details private unless their author offers them.",
      "Use /say for nearby dialogue and /em for actions. Describe what your character attempts. Let the other player decide whether their character believes you, follows you or accepts an object. After the scene, agree on one detail that both people will remember next time."),
    names,rules
  ],[method,era("servers"),"Olympus roleplaying examples · fictional scenes"]);
}
const firstHour = s("Use the first hour well",
  "First ten minutes. Learn how to find your target, interrupt a cast if your class can do so, loot a defeated enemy and leave a fight. Set a convenient key for your most important emergency ability. Test the key on a manageable pull before you need it under pressure.",
  "Minutes ten through thirty. Work through two nearby objectives together. Read the progress after the first kill or pickup. If the counter stays at zero, inspect the required target, location or quest item before clearing the area. Turn in both objectives in one return trip when possible.",
  "Minutes thirty through fifty. Visit your class trainer, locate a vendor and compare one profession with the materials you already carry. A gathering skill can be useful even if you have no crafting plan. Keep a little coin for a useful skill instead of replacing every white-quality item.",
  "Last ten minutes. Set your return point for the next outing. Empty a few bag slots, repair where possible and note which quest leads out of the starting district. If a friend will join next time, agree on a landmark and compare unfinished quests before logging out.");
const mistakes = s("Ten early mistakes and how to recover",
  "1. Wrong character list. Recheck the license, region and game version before creating a duplicate.",
  "2. Incompatible group. Compare faction and ruleset before travelling to the same town.",
  "3. Missed prerequisite. Reopen the conversation after turning in a quest to catch a follow-up.",
  "4. Untracked objective. Compare quest names, then select the relevant entry in your log.",
  "5. No progress. Check the first target, item and location against the active objective.",
  "6. Full inventory. Keep two ordinary slots open for quest drops and turn-in rewards.",
  "7. Spending too soon. Check the next class skill and travel costs before buying a minor upgrade.",
  "8. Losing the route. Learn the nearby flight point and check the inn before moving on.",
  "9. Fighting in a respawn path. Pull toward cleared open ground and watch behind you.",
  "10. Splitting group progress. Read each player’s counter before leaving a shared objective.");

const groups = new Map();
function add(keys,create) {
  for (const key of keys.split(" ")) groups.set(key,create);
}
const launchSources = [notes,era("launch-day"),era("beta-errors")];
const nameSources = [method,era("name-reservation"),"https://www.icy-veins.com/wow-forever/surnames"];
const betaSources = [notes,era("beta"),era("beta-errors")];
const planSources = [notes,changes,roadmap];
const previewPolicy = "https://www.method.gg/wow-forever/no-ptrs-and-new-datamining-restrictions-coming-to-world-of-warcraft-forever";
add("launch wow-forever-release-date release-date",()=>book("When Forever opened · dates and returning players",[calendar,install,errors,first],launchSources));
add("launch-day launch-guide-wow-forever checklist",()=>book("Launch checklist · from Battle.net to the first party",[install,first,firstHour,errors,calendar],launchSources));
add("price price-and-editions wow-forever-pre-orders pre-order-packs-rewards wow-forever-subscription",()=>book("Play time, Skyborne and the launch editions",[price,receipts,install,calendar],[notes,era("price"),era("launch-day")]));
add("surnames names name-reservation",()=>book("Find a character by both names",[names,reserve,rules,language],[...nameSources,era("servers")]));
add("character-creation choosing-your-character-name-and-ruleset-in-wow-forever",()=>book("Before you create a character",[rules,names,first,firstHour],[...nameSources,era("servers")]));
add("rulesets-and-servers realms rulesets servers",()=>book("Find the right ruleset and group",[rules,language,names,errors],[method,era("servers"),era("beta-errors")]));
add("rp-guide",()=>roleplay(false));
add("rp-pvp-guide",()=>roleplay(true));
add("hardcore",()=>book("Hardcore · plan your group and escape route",[survival,sharedProgress,rules,firstHour],[roadmap,era("hardcore"),era("servers"),"https://worldofwarcraft.blizzard.com/en-us/news/24302070"]));
add("beta wow-forever-beta beta-content-unlock-overview how-to-get-wow-forever-beta-access-and-early-name-reservation",()=>book("From the test builds to live Forever",[beta,reserve,install,calendar],[...betaSources,era("name-reservation")]));
add("beta-errors",()=>book("When the launcher or login fails",[errors,install,beta,performance],betaSources));
add("patch-notes patch-notes-september-24",()=>book("October beta updates · checking earlier advice",[pastPatch,octoberNotes,beta,evidence,install],[...betaSources,"https://mobalytics.gg/wow-forever/guides/patch-notes",previewPolicy],"These examples cover every class and race in the October rundown. Individual fixes and subsequent live patches are not exhaustively covered."));
add("no-ptrs-and-new-datamining-restrictions-coming-to-world-of-warcraft-forever",()=>book("What a client record can tell a raid group",[evidence,beta,raids,forecast],[...planSources,previewPolicy,era("beta")]));
add("roadmap content-release-roadmap wow-forever-roadmap",()=>book("Content roadmap · preparing your next group",[calendar,raids,forecast,territory],planSources));
add("overview wow-forever-overview wow-forever-explained wow-forever classic-plus gameplay-changes overview-features-zones-raids phase-one-overview-features-rewards",()=>book("Forever phase one · from character creation to a raid",[territory,mechanics,rules,raids,calendar,forecast],[...planSources,era("servers")]));
add("top-50-wow-forever-changes-ranked",()=>book("Returning from Classic · what to check first",[returning,rules,mechanics,territory,names,raids,forecast],[...planSources,method,era("servers"),"https://mobalytics.gg/wow-forever/profile/stoyven-enbj16/guides/top-50-wow-forever-changes-ranked"]));
add("requirements",()=>book("Check your PC for Forever",[hardware,gpu,install,performance],[notes,"https://theforeverera.com/fr/guides/requirements/"]));
add("experiencing-fps-drops-or-high-ping-in-wow-forever-possible-solutions",()=>book("Frame time, network delay and repeated stutters",[performance,hardware,errors],[notes,"https://theforeverera.com/fr/guides/requirements/",era("beta-errors")]));
add("wow-forever-on-linux",()=>book("Linux · launch Forever through Lutris or Steam",[linux,linuxCompatibility,install,linuxChecks,performance],[notes,"https://foreverdb.net/guide/wow-forever-on-linux"]));
add("getting-started new-player-s-starter-guide-for-world-of-warcraft-forever-383632 the-ultimate-wow-forever-beginners-guide-rampagewow",()=>book("Your first character and group",[install,rules,names,first,firstHour,mistakes,territory],[...planSources,method,era("servers")]));
add("your-first-hour-in-wow-forever-beginner-walkthrough-rapagewow",()=>book("Your first hour · from first pull to first inn",[firstHour,first,mistakes,mechanics],[notes,changes]));
add("10-beginner-mistakes-to-avoid-in-wow-forever",()=>book("Ten fixes for a stalled first character",[mistakes,firstHour,first,errors],[notes,era("beta-errors")]));

function launchTopic(g,detail) {
  const path = g.url.split(/[?#]/,1)[0].replace(/\/+$/,"").toLowerCase();
  const key = path.split("/").at(-1);
  if (key==="overview" && !path.endsWith("/forever/guides/overview")) return null;
  if (key==="checklist" && !path.endsWith("/launch/checklist")) return null;
  return groups.get(key)?.() ?? null;
}

const homeZones=["Teldrassil","Dun Morogh","Elwynn Forest","Durotar","Mulgore","Tirisfal Glades","Zephras Isle"];
const capitals=["Darnassus","Ironforge","Stormwind City","Orgrimmar","Thunder Bluff","Undercity"];
const atlas = "Forever Atlas 1.36.1 · service roles, travel points and quest contacts · minimum levels and recorded positions";
const grid = (title,info,columns,rows)=>({title,steps:[info],columns,rows});
function directory(db,roles,areas,title,info) {
  const rows=Object.entries(db.roles).filter(([,v])=>roles.test(v[0])&&(!areas||areas.some(z=>v[1].includes(" · "+z+" ")))).map(([id,[role,contact]])=>[role,contact,"#"+id]);
  return grid(title,info,["Service","Contact and location","NPC"],rows.sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1])));
}
const earlySkills = db=>directory(db,/Trainer|Weapon Master/,homeZones,"First trainers by starting region","Search your starting region plus a class or profession. An early trainer can save a trip to a capital. Confirm the offered skill and price before travelling. A shared trainer can serve several starting races. A missing entry only means this snapshot lacks a position.");
const firstQuests = (db,areas,limit) => {
  const rows=[];
  for(const area of areas) {
    const options=Object.entries(db.quests).filter(([,q])=>q.zone===area&&q.level>0&&q.level<=10&&q.start&&q.end&&!q.group&&!q.restricted&&!q.classes)
      .sort((a,b)=>a[1].level-b[1].level).slice(0,limit);
    for (const [id,q] of options)rows.push([area,q.name+" #"+id,q.level,q.start,(q.objectives||[]).join(" · ")||"—",q.end]);
  }
  return grid("Find a low-level quest in your chosen area","These are examples for planning a character, including multiple faction paths. The level is the recorded quest level. Start at your current village and check prerequisites. Ignore an entry if the officer or resident you meet does not offer it. Some have additional class or reputation requirements. The quest tracker gives the required count.",["Area","Quest","Level","Start","Target lead","Turn in"],rows);
};
function rendezvous(db) {
  const rows=Object.entries(db.flights).flatMap(([zone,points])=>points.map(([where,faction,x,y])=>[zone,where,faction,x+", "+y]));
  return grid("Pick a meeting point by faction","When players start in different areas, compare the nearest known travel stops. Filter on your faction or destination. A location here does not mean your character has unlocked the route, that a direct flight exists or that a hostile capital is safe. For roleplay, agree on a quieter landmark a short walk from the stop.",["Region","Travel point","Faction","Map position"],rows);
}
const inns = db=>directory(db,/Innkeeper|Barber|Librarian/,null,"Find a recognizable place to meet","Use an innkeeper, a library or a barber as a public landmark when two people share a first name. Compare the town and both names in text before inviting. Where the archive has more than one spawn, check the minimap once you arrive.");
const home = s("Make the first character a useful test",
  "Before travelling too far, confirm that a friend can invite the full name you chose. Trade a greeting in party chat and follow a map ping. If the invitation worked but the ping points to another starting continent, agree on the destination and the time you will actually travel.",
  "A new character is a convenient way to practice an unfamiliar role. To test a healer, join one other player and watch what a normal pull costs. For a tank, ask the other player to attack only the marked enemy and practice collecting a second one. For damage, practice stopping at a target change and interrupting an enemy ability.",
  "Write down the skill that changed the run and find a trainer who can teach the next rank when available. If the class still feels wrong, compare one additional character using the same kind of pull and similar gear. Gear differences can easily outweigh the early differences between two classes.");

const shortScenes = s("Three ways to continue a meeting",
  "At a library, choose a place name from a map and have the character misunderstand where it is. Ask a traveller to show you the right road. An answer based on their own trip works even if the two characters know very different amounts about the world.",
  "At the inn, ask another character which seat to leave empty for a late arrival. One person may expect a friend and another a courier. Agree outside the scene whether that person will arrive, remain missing or be played by another consenting participant.",
  "At the flight stop, rehearse a short departure. One character has an urgent delivery. The other knows an obstacle along the road. End the exchange with one specific promise, such as meeting at the next inn before dusk. The promise gives you a reason to speak again the next time you log in.");
const namesPractice = s("Sort out a failed invitation",
  "Ask both players to report the two visible parts of their name from character selection. A name spoken in voice chat can hide accents, similar letters or a missing space. Replying to an existing whisper is a useful way to confirm the intended target before trying a typed invitation.",
  "If the wrong person answers, stop the exchange and compare the copied text. Avoid sending account codes in a public channel or asking someone to change their character name as a troubleshooting step. For a guild application, verify the exact character you intend to play.",
  "If an existing name works in one window but another window truncates it, use the full version in the social interface. Report the affected addon and the build to its author. Keep any screenshot cropped to the relevant wording and omit personal messages.");
const technical = s("Build a small diagnostic record",
  "Pick one character, one location and a repeatable task. Write down the game version, operating system, graphics adapter and whether the game is on mains power. A laptop running on battery may choose a different adapter or power target. Avoid changing those conditions between trials.",
  "Check what happened immediately before a fault. A launcher that never draws its window is a different case from a game crash after Play. A disconnect with working graphics differs from an unresponsive window. Use the first visible error and the time it occurred. Later lines can be consequences of the first failure.",
  "For a black screen with audio, note the monitor, display mode and whether another display shows the game. If you can reach the graphics menu, test windowed mode first. For a laptop, compare the active GPU with the one you expected. After a driver update, retest the same route before changing the interface.",
  "If you have more than one installation, compare the executable version and directory on the shortcut that fails with the one that works. An obsolete shortcut can start another game branch with its own interface settings. Check each addon’s supported interface version before carrying it over.",
  "A report for support should include the event that triggers the fault, the last successful step, the exact short error and whether it also happened on the default interface. Keep authentication codes, chat history and account identifiers out of public bug reports.");
const profile = s("Get a useful performance comparison",
  "Run a minute in a quiet area with the default interface and a second minute at a busy trading spot. Track visible hitches as well as average frame rate. A brief freeze every five seconds can be more disruptive than a steady lower average.",
  "Repeat at the same camera angle after reducing one costly option. Return it to the old value before testing another. A large difference between the first and second visit to the same location suggests loading work. A large difference when one window opens can point to repeated list updates.",
  "If you see pauses on a fixed interval, compare background downloads, addons and the unmodified client. If the whole machine stutters, record available memory and disk activity during the pause. If only the game stutters, note whether the cursor, sound and chat continue.",
  "Keep the least disruptive option that fixes the observed problem. For a raid, test a busy encounter with effects still legible. A faster setup that hides the cue to move out of danger has made the player’s job harder.");
const errorDetail=s("When a specific screen fails",
  "Character creation. Start with the same desired ruleset and a simple legal pair of names to see whether the validation message changes. Do not create an unwanted character merely to test the form. If every option is unavailable, check the account region and service notices before troubleshooting the spelling.",
  "Queue after character selection. Note whether the number changes and whether the group is already in the world. A player already connected can continue playing during a separate login problem. Repeatedly closing a progressing queue can delay entry.",
  "Barber or Legacy window. Record which control was opened, whether preview or confirmation triggered the issue and whether the UI still responds. Avoid confirming a paid service a second time before checking the character and current balance. Repeat only the harmless preview on the default interface.",
  "Mailbox. Move close enough to interact, close overlapping windows and check whether a nearby merchant or quest window opens. If the mailbox itself opens but one message is missing, check the sender, recipient and elapsed time separately. Do not repeat a transfer of items or currency just because the interface paused.",
  "One character remains unavailable. Check for another connected session. Compare a second character on the same license and ruleset without deleting the affected one. If the error is confined to the original character, report the last zone, action and timestamp through support.",
  "Wrong edition or missing install. Use Battle.net’s version selector to inspect the branch you actually selected. If the correct folder already exists, use the launcher’s locate option where available. Let it verify the files and review the resulting download size before starting another installation.");

const support = grid("Locate a failure by the last successful action","Search for the first symptom you saw, then perform the comparison in that row. Stop as soon as you have isolated the affected component. Do not repeat purchases, paid services, trades or character changes to collect evidence.",["Symptom","Compare","Interpret the result"],[
  ["Beta missing","Open the version list and find the live Forever product. Compare the date on the instructions you followed with the 2026 testing window.","An expired testing invitation explains missing test access. If the production game is also absent, check which account is selected and whether it has active play time."],
  ["Client needs an update","Wait for the launcher to finish its work and check the version of the executable it opens. Compare that with the shortcut you used.","A shortcut that points to an older directory can keep starting the wrong client even after the launcher has successfully updated its own installation."],
  ["Download starts over","Compare remaining bytes, current task and free space before and after one progress cycle. Let verification finish without interrupting it.","A change from downloading to applying or verifying can reset a progress indicator. Repeated loss of free space with no completed stage warrants a report about the installation path."],
  ["Drive fills during a patch","Check which drive holds the installation and where the launcher is writing temporary files. Record both free-space readings.","Do not remove shared data directories to make space. Other game editions may use them. Free only expendable files that you recognize or use the supported install management controls."],
  ["Play opens no window","Watch whether the process appears and then exits or remains open. Check the task switcher and every connected display before pressing Play again.","A process that disappears immediately suggests startup failure. An existing client that stays open can be waiting in the background or drawing its window on another monitor."],
  ["Launcher works, client refuses login","Compare the client build against the updated version. Record the selected region, login stage and short error identifier.","A launcher session proves only that the account reached the launcher. An expired game session, unavailable game region or insufficient play time can still prevent world entry."],
  ["Wrong license","Compare the selected WoW account with the account listed beside the active subscription. Where possible, launch through the account picker.","Several WoW licenses can share a sign-in. A visible character list on one license does not establish that another one has time or access to an upgrade."],
  ["WOW51900309","Ask whether a friend using the same ruleset and region can begin a fresh login. Check the time of any service notice.","Compare a new login with a new login. Someone who entered earlier may still be playing while the service for admitting characters is unavailable."],
  ["Queue appears frozen","Note the position and estimate at two separate times. Compare the position before relying on the estimated number of minutes.","An increasing estimate with a falling position can still mean progress. Keep the active session and put the timestamped readings in a report if the queue stops advancing."],
  ["One ruleset missing","Look at the other available choices without creating another character. Ask a player in the same region to check that exact ruleset.","Availability of the other choices helps narrow the scope. It does not establish that a particular character has been transferred or deleted."],
  ["Full name rejected","Count the letters in each part. Check repeated letters, punctuation, titles and leading or trailing spaces. Try an alternative second name in the field.","A name that validates in one language can still be unavailable. Use the exact message to distinguish a formatting problem from a combination already in use."],
  ["Character appears to be online","Verify that no previous game window remains connected. Note whether the previous play session ended normally or during a disconnect.","A server can take time to release a session. Do not delete the affected character or try to reclaim the name. Preserve the last successful login time for support."],
  ["Loading bar stops","Compare one other character on the same ruleset. Ask whether other party members entering that location see the same problem.","A single stalled zone can be obscured by a list of successful logins elsewhere. Report the destination and the travel method that led to the loading screen."],
  ["Party invitation fails","Check both full names, ruleset, faction and whether either character is already grouped. Compare the error in each player’s interface.","If the recipient can answer a whisper but cannot join, verify group compatibility and available space before diagnosing a connection fault."],
  ["Friend is invisible","Compare the closest named landmark and the active quest stage. Check whether either character is inside a separate dungeon copy.","A matching map name alone can conceal differences in progression or instance identity. Agree on an outdoor meeting point before using another travel cooldown."],
  ["Dungeon entry fails","Record the entrance message. Compare the character’s required access item, active quest stage and raid save with the organizer’s information.","Another player entering successfully shows the portal works for that character. Avoid accepting a different raid save until you understand its completed encounters."],
  ["Chat works but casting is slow","Compare time to cast an instant ability on a valid target with time to open a nearby vendor. Check whether another player has the same delay.","Chat and world actions can behave differently. A smooth camera with delayed interactions points away from a pure rendering issue."],
  ["Disconnect during a flight","Record the departure point and destination. When reconnecting, check the current map before buying another ride.","The trip may have continued after the local connection ended. Repeating the purchase before verifying your location can hide the original fault and waste currency."],
  ["Repeated disconnect after entering a city","Compare the same character outside the city if it becomes possible to leave safely. Record whether freezes precede the disconnect.","A sudden increase in visible players can expose client performance problems. A simultaneous interruption for several people in that city suggests a different investigation."],
  ["Lua error on opening Legacy","Record the character level and whether the window opened from a key binding or menu. Check the failing tab with the default interface.","Early test reports mentioned Legacy before level 25. That is historical context. A matching message today still needs a contemporary build number and reproduction."],
  ["Lua error at the barber","Check whether the issue happened opening the chair, selecting a preview or confirming the purchase. Test only the preview with addons disabled.","If a payment may have completed, verify the balance and appearance before doing anything else. Keep the last action separate from any later errors during recovery."],
  ["Mailbox opens without the expected item","Check recipient spelling, mailbox page and any delivery delay shown by the sender. Ask the sender to verify their own remaining inventory.","Collect the minimum details needed to establish the transfer. Keep the message body and unrelated recipients out of screenshots. Wait for a definitive outcome before resending."],
  ["Addon absent from the list","Check that the addon’s folder contains its table of contents directly and that you installed it in the active Forever client. Restart the client after adding files.","An archive can produce an extra wrapper folder. Move only the intended addon folder after closing the game and preserve saved settings."],
  ["Addon appears but buttons are missing","Compare the loaded addon version with its installation folder. Check whether a required dependency is enabled for the current character.","An addon available to another character may be disabled on this one. Compare per-character settings before resetting any account-wide profile."],
  ["Settings disappear after exit","Change one harmless display preference, log out normally and start from the same shortcut. Check whether that specific preference persisted.","A crash or forced termination can prevent settings from being saved. Reproduce the problem through an ordinary exit before investigating file access or replacing configuration."],
  ["Issue returns after a patch","Compare the exact before and after versions. Test the first failing action with the default interface before restoring addons in small batches.","A patch can change a game interface that several addons use. A failure returning with one batch narrows the next test to the members of that batch."]
]);

const trials=s("Work through a failed launch",
  "Example one. A returning player sees an old test installation, downloads an update and reaches an empty character list. First compare the name of the game version selected in the launcher with the title screen. Then compare the WoW license and region with those used when the character was created. If the intended character existed only during a test, check the live character list separately. An empty list on a different version is insufficient evidence that a live character went missing.",
  "Example two. The entire party reaches the entrance, but one player cannot zone in. Ask that person to read the first error before trying anything else. If the message refers to an instance, have the organizer compare the saved encounters with the player. If it refers to an item, inspect the player’s bag and check whether the quest reward is in the bank. If everybody entering the same instance disconnects instead, preserve the location and timestamp for a service report.",
  "Example three. A character freezes whenever the guild window opens. Close the window and compare the same minute with no other windows showing. Repeat once with the default interface after a normal logout. If the freeze disappears, enable only the roster addon and its declared dependencies. If it comes back, report the approximate roster size and whether loading offline characters was enabled. Remove character names and officer notes from any supporting image.",
  "Example four. A friend reports that the game has stopped responding, yet you can still see their character moving. Ask whether their camera can turn, whether a bag opens and whether their last cast appeared in the combat log. A frozen local image, delayed world response and a failed chat tab present different symptoms. Comparing both players’ observations at the same moment is more useful than comparing screenshots from separate attempts.",
  "Example five. A player coming from another game version sees old action bars after loading an interface profile. Before importing again, check which character owns the profile and whether the class and specialization match the active character. Compare a new default layout without overwriting the original. If the default layout works, rebuild one bar at a time and verify bindings before entering a group.",
  "Example six. A returning player finds mail missing after a disconnect. Compare the sender’s remaining items and the recipient’s current bags, bank and mailbox. Some transfers may have completed before the screen changed. Record the item name, quantity, time and displayed outcome privately. If the evidence disagrees, leave the disputed transfer alone and contact support. Sending another copy creates a second transaction that is harder to distinguish from the first.",
  "Example seven. Your graphics settings look correct, but the game opens on another monitor after an update. Check the active display and the window’s current dimensions. Move it back through the normal window controls, select the desired display mode and exit normally. Launch again from the same shortcut. A setting that works until restart points to a different problem from a display mode that fails immediately.");
const trace=s("Write the report once",
  "Give the report a title that names the action and result. For example, ‘Character selection succeeds, but entering the Riverglades disconnects one character.’ State the client version, approximate local time with time zone, region, ruleset and last successful action. Include the shortest sequence of steps that reliably triggers the problem.",
  "List each comparison and its outcome. ‘A second character entered another zone, the original character still failed with all addons disabled, and the party entered successfully’ narrows the investigation. ‘Tried everything’ leaves the next person repeating the same checks.",
  "After a maintenance period or update, repeat only the harmless action needed to verify recovery. If it works, note the first successful time and build. Preserve the original failed report separately. Success on a later version cannot establish the cause of an earlier problem.");
const runner = s("After the first successful Linux session",
  "Write down the name of the entry you launch, whether it is in Steam or Lutris, the selected compatibility tool, and the actual installation directory. Open the file browser at the prefix and bookmark the World of Warcraft directory that contains _forever_. It is easy to end up with two copies while switching between desktop and handheld layouts.",
  "Check which launcher shortcut you kept. An installer shortcut that opens a setup wizard each time still points to the original download. The installed shortcut should start Battle.net in the prefix that already contains your account selection. If the launcher instead offers a new installation, use its game location picker before downloading anything.",
  "For Lutris, open the entry’s configuration and inspect the executable and runner choices. Keep a record of the currently working selection. When testing another runner, change only that selection and compare the same character, area and display mode. If the launcher works but the game fails immediately, identify which process closed before treating it as a login problem.",
  "For Steam, locate the shortcut’s compatibility directory by looking for the installed Battle.net folder under pfx/drive_c. Several numbered directories may exist. Match the installed executable and its modification time with the setup you just finished. Preserve the shortcut and its prefix when testing another controller layout.",
  "If a copied game starts on Windows but the launcher cannot find it under Linux, inspect the directory that contains the shared Data folder and the edition-specific _forever_ folder. Point the launcher at the level it requests. If the directory picker cannot see the drive, check the package’s documented storage locations. A copy within the normal games directory can resolve path confusion without broadening access.",
  "Check where the live copy reads addons. Open the Forever Interface directory inside the installation you selected and inspect AddOns. A folder in a second installation will have no effect on this client. Keep the same capitalization as the working client tree, particularly when extracting files from a Windows archive on a case-sensitive filesystem.",
  "When changing an addon, test at character selection first. Look for the addon name, check dependencies, then enter the world on a low-risk character. If it fails only after changing characters, compare per-character enablement and profile choice. If the whole client fails before the addon list appears, return to the clean launcher and graphics checks.");
const deck = s("Check a handheld before joining a party",
  "Try a short practice sequence in a settlement. Open the map, set a quest tracker, target a friendly character and interact with a merchant. Close every window using the controller layout you intend to play with. Check the action you use to clear a target and the one that cancels a cast. These should be reachable even when a modifier is held.",
  "Open the on-screen keyboard in a private text field. Type a two-part character name, erase it and close the keyboard. Confirm that the next movement input reaches the game. If a cursor or button press is being interpreted twice, compare the desktop input layer with the client’s controller mapping before changing individual abilities.",
  "Move between desktop and gaming mode only after logging out of the game. Reopen the same shortcut and verify that the graphics preset, installed addons and character list match. If one mode produces a fresh login and missing settings, compare the prefix and launcher target first.",
  "After the hardware sleeps, treat the previous session as potentially disconnected. Return to a safe place before suspending. Once awake, confirm the world is responding and that the party can still see you. If the launcher is waiting behind the game, finish the normal login process before attempting to enter a dungeon.");
const recover = s("Keep the recovery reversible",
  "When a problem begins after an addon update, record which version loaded before the change. Exit normally and preserve a copy of the current addon settings before trying a different release. Character-specific options can live separately from the account-wide profile. Keep the current copy available until you have tested both login and logout.",
  "For a client that cannot reach character selection, start with the supported launcher checks. Confirm the product, region and executable path, then allow the built-in repair tool to report its result. Close the game before using repair and leave the launcher open until it finishes. If the repair finds the same damaged files repeatedly, record their names and check available drive space.",
  "For a player who can enter the world but immediately disconnects, compare a stationary minute with a minute of movement. Then compare a merchant interaction with a journey into another zone. Stop testing when you can describe a reliable trigger. A repeatable transition failure deserves a report even when every later login succeeds.",
  "If the only fault is a missing interface button, identify the window that normally owns it. Check its current visibility settings, whether it belongs to an optional addon and whether the required character condition still applies. A button available on a guild leader may be absent on a new character by design.",
  "When support asks for logs, reproduce the smallest harmless example and note its timestamp. Read the file before sharing it, then submit only the requested material through the official support channel. A public screenshot of the first short error is often enough for a guildmate to recognize the problem. Private conversations, account data and other characters’ details should stay out of it.");
const returnSession=s("Decide when to resume play",
  "A clean login only tests the first stage of recovery. If a trader disconnected during an auction, inspect the current listings, inventory and mail before posting again. If a traveller disconnected during a loading screen, check the map and position before buying another trip. If a dungeon group disconnected, compare the instance and its cleared encounters before accepting a save.",
  "For a character recovering from an interface failure, check target selection, movement, chat input and the action bar before entering combat. For a group healer, select another player by their party frame and confirm range feedback. For a tank, check the target marker controls and the location of defensive abilities. If the player relies on an addon to see a warning, verify that warning is available through an alternative before proceeding.",
  "For a delayed group, send the organizer a short status with the stage you reached and a realistic time for the next update. If login works but the world still stutters, try a short, low-risk route first. A substitute can keep a raid moving while you establish whether the recovery survives a crowded area.",
  "When a later launch succeeds after no local change, record that result honestly. If service status changed at the same time, that is useful context. It does not prove that the original error was caused by maintenance. Keep a note of the last failing and first working times in case the problem returns.");

const boundary = s("Read the last line without losing the first error",
  "A single failure can produce a sequence of messages. For instance, a queue may time out, return to character selection and then show a name conflict when you try again. Write down the first error, its time and which screen it came from. Keep the later message as a second observation. Searching only the last phrase may send you to the wrong fix.",
  "Distinguish an error the game displays from an interpretation by an addon. If an addon says an account is unknown, compare the exact character selected in the client with the account you meant to link. A missing roster snapshot can also leave an addon without enough information. Check the time of the latest successful update before creating another request.",
  "A client restart can appear to solve a problem simply because time passed. If you have to restart again, record the elapsed time and whether the launcher installed a patch between attempts. When the same behavior returns on a fixed schedule, compare that interval with addon refreshes and other activity on the machine.",
  "If a friend wants to compare results, agree on one observation and one location. Each person should use their own account. Compare whether a specific NPC responds or an entrance loads. Never exchange login details to test whether one machine works better than another.",
  "For an interface problem that begins during a flight, a loading screen or a talent change, wait until the character has returned to normal control before evaluating it. A button that stays disabled afterward is useful evidence. A button briefly unavailable during a transition may be expected behavior.");
const incident = s("Examples of reports that isolate a problem",
  "Stalled queue. Record the ruleset, region, time zone, two observed queue positions and the interval between them. Add whether an independent fresh login in the same region reached a queue or failed before it. Omit personal account details. If the queue later starts moving again, add that time rather than replacing the original report.",
  "Interface error. Record the window, button, character level and whether the error occurred during preview or after a confirmed action. Include the build number and which addons were active. If the action spends currency, report the original result. Testing a preview with a clean interface is safer than repeating a paid action.",
  "Performance regression. Record a short route, the time it took, the first point where the screen stopped moving and whether cast feedback continued. Include the graphics settings that changed, the version of the working client and the first version where the fault appeared. If the route runs smoothly on the second pass, include that comparison as well.",
  "Party problem. Name the instance and the intended entrance. Describe which members could enter by role or count, whether the group already held a save and whether a replacement joined after the original pull. Include the exact refusal message. You can usually explain the pattern without sharing any other player’s name.");

export function launchGuide(g,detail,db) {
  const base=launchTopic(g,detail);
  if(!base||!db)return base;
  const list=base.sections.slice();
  const head=list[0];
  const add=(...extra)=>{for(const item of extra)if(!list.includes(item)&&(!item.rows||item.rows.length))list.push(item);};
  if(head===beta)add(namesPractice,errors,pastPatch,evidence);
  if(head===errors)add(support,boundary,incident,recover,returnSession,runner,deck,errorDetail,trials,trace,technical,profile,hardware,linux,linuxChecks,language,rules,namesPractice,receipts,reserve);
  if(head===hardware||head===performance||head===linux)add(technical,profile,install,errors);
  if(head===linux)add(runner,deck,recover,trace,errors,errorDetail,hardware);
  if(head===price)add(namesPractice,home,territory,rules,reserve,names,firstQuests(db,["Zephras Isle"],16));
  if(head===survival)add(earlySkills(db),home);
  if(head===rules||head===returning)add(earlySkills(db),home,namesPractice,reserve,rendezvous(db));
  if(head===names)add(home,namesPractice,shortScenes,inns(db),first,rendezvous(db));
  if(base.title.startsWith("RP-")||base.title.startsWith("Roleplay"))add(shortScenes,language,inns(db),rendezvous(db));
  if(head===calendar)add(home,earlySkills(db),firstHour,rules,names,territory,raids,forecast,price);
  if(head===firstHour||head===install){
    add(home,earlySkills(db),firstQuests(db,homeZones,14));
    if(head===install)add(rendezvous(db),inns(db));
  }
  if(head===territory||head===mechanics)add(first,firstHour,home,earlySkills(db),rendezvous(db));
  const basis=new Set(base.basis);
  if(list.some(x=>x.rows?.length&&x!==support&&x!==octoberNotes&&x!==returning))basis.add(atlas);
  if(list.includes(hardware))basis.add("https://theforeverera.com/fr/guides/requirements/");
  if(list.includes(linux))basis.add("https://foreverdb.net/guide/wow-forever-on-linux");
  if(list.includes(territory))basis.add(changes);
  if(list.includes(pastPatch))basis.add("https://mobalytics.gg/wow-forever/guides/patch-notes");
  if(list.includes(evidence))basis.add(previewPolicy);
  if(list.includes(price)||list.includes(receipts))basis.add(era("price"));
  if(list.includes(rules)||list.includes(language))basis.add(era("servers"));
  if(list.includes(reserve))basis.add(era("name-reservation"));
  if(list.includes(forecast)||list.includes(raids))basis.add(roadmap);
  if(list.includes(names))basis.add(method);
  return {...base,sections:list,basis:[...basis]};
}
