// Olympus exercises for the native Forever interface. The tables are reference
// material, with no access to the client, character state or addon settings.
const chapter=(title,...steps)=>({title,steps});
const table=(title,text,columns,rows)=>({title,steps:[text],columns,rows});
const page=(title,sections,...basis)=>({title,sections,basis});
const wh="https://www.wowhead.com/forever/guide/";
const uiSource="https://www.method.gg/wow-forever/understanding-wow-forevers-ui";
const layoutSource=wh+"ui/ui-hud-edit-mode-guide";
const lookSource="https://www.icy-veins.com/wow-forever/graphics-options-and-mode";
const fashionSource="https://www.method.gg/wow-forever/how-transmog-works-in-wow-forever-transmogrifier-locations-situations-and-more";
const padSource="https://worldofwarcraft.blizzard.com/en-gb/news/24316974";
const addonSource="https://mobalytics.gg/wow-forever/profile/broog/guides/how-to-install-addons-wow-forever";
const manifest="Olympus file check · Forever Interface 16001 · public addon manifests · 13 December 2026";

const controls=[
  chapter("Plan the layout around your hands",
    "Start with an empty sketch of the buttons you can reach comfortably. Draw a second copy for the left trigger, a third for the right and a fourth for the combined layer. Fill only the positions you can use while running. Put anything that requires careful reading, such as changing equipment or casting a long buff, on the sketch last.",
    "Pick one consistent meaning for each modifier. For example, the base layer can hold attacks or routine heals, the left layer can handle targets and control, and the right layer can hold personal recovery. Reserve the combined layer for low-pressure tasks. If a button is hard to reach, leave its most demanding combinations empty. You can always expand the layout later.",
    "Test a deliberate mistake before leaving town. Hold the wrong trigger, notice what appears on the bar, then release it without activating anything. Practise returning to the base bar by feel. If an accidental modifier would turn a familiar defensive action into an expensive cooldown, move that cooldown to a different position."),
  table("A first layout for each class",
    "These are assignments to try with learned abilities. Choose the exact spell in your active specialization. Keep the emergency response accessible without changing sets. Look away from the bars during the field test, then review what actually happened.",
    ["Class","Main actions","Modifier choice","Test the layout"],[
      ["Druid","Keep a commonly used form and a reliable recovery spell on separate reachable buttons.","Group movement and rescue actions by purpose across forms.","Leave a form, help a friendly target, and return to your preferred form. Check whether a different stance page replaced a familiar button."],
      ["Hunter","Place a normal shot near the instant you use while moving.","Group pet attack, follow and control where you can recognize the difference at a glance.","Recall the pet halfway through a turn. Aim the camera down the retreat path and check for the pet beside you before moving on."],
      ["Mage","Use a direct cast and an instant action you can alternate without releasing a trigger.","Keep a movement escape clear of your routine area spells.","Stop a cast to move through a doorway. Turn and reacquire the original target while keeping an escape available."],
      ["Paladin","Pair your usual single-target action with an accessible heal.","Put deliberate blessings away from a frequently used combat key. Keep personal protection close.","Change targets, help a friendly character and switch back. Check which character actually received the effect before adjusting the key."],
      ["Priest","Give the fastest rescue and efficient direct heal distinct tactile positions.","Keep removal of harmful effects near friendly targeting and separate from offensive dispels.","Select a party member, face away and reselect them. Check the frame highlight before attempting an emergency cast."],
      ["Rogue","Use neighboring keys for the attack that builds points and your common finisher.","Give interruption and escape separate positions. Check both normal and stealth bars.","Approach from stealth, open and try the next action as soon as the page changes. Confirm the controls you rely on survive that transition."],
      ["Shaman","Use your main spell and an instant shock in positions you can distinguish when looking at the ground.","Group totems by purpose. Keep the action for stopping a cast separate from routine damage.","Move out of range of your original totem, reposition it and target an enemy again. Verify your interrupt is still accessible."],
      ["Warlock","Separate the long effect you apply once from the repeatable filler.","Keep pet recall in a reachable place and reserve another position for control.","Apply one effect, change targets and command the pet back. Check that the command didn’t send the pet to the newly selected pack."],
      ["Warrior","Put your core attack and a defensive response in reliable positions across stances.","Reserve a comfortable key for the fast control or return tool you use most often.","Switch stances and check that a missing shield or the wrong equipped weapon cannot leave the planned response unusable."]
    ]),
  chapter("Verify targeting before a dungeon",
    "Invite a willing practice partner or use a quiet area with several friendly and hostile targets in view. Choose a landmark as the center of your camera. Start with the nearest unit selected, then find the farthest one without moving your character. Repeat after rotating the camera. This tells you which direction the targeting control actually searches on your current layout.",
    "Next, choose a friendly unit with an enemy directly behind it. Check the selected name and frame color before trying a harmless friendly action. Turn the camera about a quarter turn and repeat. If selection is unpredictable, separate friendly and enemy cycling before adding a modifier for a specific party role.",
    "For a ground-targeted spell, bring up the placement marker at a safe location. Identify how you cancel it before practising placement. Aim near a wall and then on open terrain. If the marker disappears behind nameplates, adjust their stacking or your camera angle. Try the spell in combat only once you can place or cancel it reliably.",
    "Finally open a bag, a map and the quest log in turn. Close each one before practising a target change. Check that focus actually returned to the world. When a visible cursor is still moving between menu entries, dismiss the active panel before deciding that a combat bind failed."),
  chapter("Recover from interrupted input",
    "Keep the keyboard within reach for the first group. If the controller loses its connection, finish or leave the immediate danger using familiar controls. Tell your group you need a pause before troubleshooting. Reconnect the same device, then check whether the game still shows the original controller layout.",
    "Test a single movement direction, a camera turn and one trigger layer before attempting an action. If movement works but every label changed, compare the device selected in the gamepad options. If only one action changed, inspect the active action set and any stance or vehicle bar first.",
    "After reconnecting, repeat a short walking test and select a friendly target. Move to the next pull only when your emergency action appears on the expected layer. Keep a note of the last working device and settings so a future change can be reversed one option at a time."),
  chapter("Get the gamepad talking to Forever",
    "Bring a keyboard to the first session. Blizzard describes the gamepad interface as a beta, and chat entry still needs keys. Connect an XInput-compatible pad before launching. An Xbox or PlayStation button symbol on the HUD tells you which legend you are reading. It cannot tell you whether your particular device is sending input.",
    "Pick a quiet courtyard where walking a few yards cannot pull an enemy. Open Esc → Options → Gameplay → Gamepad and select gamepad controls. Compare the icon on the first button you press with the upper-left legend. The examples below use Xbox labels.",
    "Start with the camera. Walk a small circle around a post using the left stick. Use the right stick to keep the post in view. If you overshoot it, adjust Camera before you start changing your targeting preferences. Repeat once while walking backwards."),
  table("Keep the four layers straight",
    "Press a button only after checking the current panel. A face button can perform an interaction in one context and use a spell in another. The footer on a supported panel shows its available actions.",
    ["Control","Default job","Try it here"],[
      ["Left stick","Move","Circle a landmark"],
      ["Right stick","Look","Track a door while walking"],
      ["LB","Select a friendly unit","Check the name beside the portrait"],
      ["RB","Select a hostile unit","Check its level before taking an action"],
      ["X","Interact","Talk to a nearby vendor"],
      ["A","Jump","Clear a small step"],
      ["B","Back","Leave a panel"],
      ["Y","Inspect","Check what the current panel offers"],
      ["Menu","Main menu","Find the gamepad options again"],
      ["View","Change frame focus","Move between open panels"],
      ["Neither trigger","Base bar","Keep frequent actions here"],
      ["LT","Left layer","Hold and inspect the HUD"],
      ["RT","Right layer","Release to return to base"],
      ["LT + RT","Combined layer","Check both triggers are fully down"],
      ["LB + RB + Left or Right","Change bar set","Check which set you return to"],
      ["LB + RB + right stick forward or back","Zoom","Fit a doorway and the floor in view"],
      ["LB + RB + B","Backpack","Check room for loot"],
      ["LB + RB + Up","Quest tracker","Find one objective"],
      ["LB + RB + Down","Chat","Type with the keyboard"],
      ["LB + RB + Y","Buff display","Inspect remaining time"]
    ]),
  chapter("Build one working set before using all 84 slots",
    "Each of the three sets holds 28 slots across the base bar and three trigger layers. Start with a single set. Put the spells you use while moving where you can reach them without letting go of the movement stick. Save actions you usually take at rest for the directional pad.",
    "For a leveling Priest, try a direct heal in an easy position, Renew on its left-trigger counterpart and a shield on the right. Put a between-fights buff on the combined layer. Choose spells you have learned. Keep your emergency heal reachable without a double hold.",
    "For a Warrior, try a frequently used attack on the base layer, a short control tool on the left and a defensive action on the right. Check the bar in each stance. If one action needs a shield, confirm the equipment requirement before diagnosing a missing bind.",
    "Release both triggers before switching sets. Reserve a second set for travel and professions, then deliberately switch back before you leave town. If an ability vanishes, inspect the selected set, held triggers and current form in that order."),
  chapter("Target a party, then a raid",
    "Ask a party member to stand near a friendly NPC. Use LB, watch the portrait and move sideways. Compare the available Targeting options until the selection stays predictable. Repeat with two visible enemies at a safe distance using RB. Selecting a target is enough for this test.",
    "Open Raid Targeting Options separately. Before a pull, practice finding the tank, moving to another friendly frame and returning. Choose a Frame Focus Style that makes it obvious whether you are navigating a frame or controlling your character. Check the HUD Modifier if a shortcut keeps selecting a spell.",
    "Finish with an ordinary quest. Interact with the giver, check the objective, loot one target and find the reward in your bags. If only an addon window fails, try the corresponding native panel before rebuilding the whole layout. Keep the keyboard available for any panel missing a usable footer."),
  chapter("Design a layout around your role",
    "For a tank, place a pickup tool and a defensive action where you can reach them while backing up. Reserve one consistent position for the interrupt. When another enemy arrives, use RB to inspect the selection and look at the target’s victim before acting. Practice rotating the camera without turning your character away from the pack.",
    "For a healer, keep one direct heal and a fast response accessible while moving. Try selecting a nearby party member, then an ally standing behind you. Practice returning to the tank after each selection. If several presses are needed, compare the friendly targeting and frame settings before replacing the heal bindings.",
    "For melee damage, place your usual builder and spender under the same thumb. Keep a movement tool off the combined layer if you tend to release one trigger early. Practice a short retreat and a return to the flank. Check whether the camera can stay on the enemy while your thumb reaches the button.",
    "For ranged damage, position instant actions where you can move during their use. Try a long cast first, move sideways, then continue with a shorter action. For a pet class include a way to bring the companion back before you learn a more elaborate attack sequence.",
    "For a hybrid, choose which functions should survive a role change. A good first experiment keeps movement, defensive actions and emergency targeting in the same physical positions across sets. Only then fill the other slots with role-specific spells."),
  table("Recover from a missed input",
    "Repeat each problem in a quiet area. Look for the first visible change on the HUD. A highlighted action, an unexpected target and a highlighted menu element lead to three different fixes.",
    ["Symptom","Look at","Try next"],[
      ["The wrong spell lights up","Active trigger layer","Release both triggers. Hold only LT and watch the layer change before choosing a spell."],
      ["Every spell seems different","Selected action bar set","Cycle one set at a time using both bumpers and a horizontal direction. Stop at the familiar base bar."],
      ["The icon is correct but the action fails","Selected unit","Check whether the action expects an ally or enemy, then check range and line of sight."],
      ["A face button closes a panel","Current frame focus","Read the panel footer and use View to check which frame is active."],
      ["The backpack shortcut changes targets","Timing of the two bumpers","Hold both together before pressing B. Release the shortcut fully before choosing another unit."],
      ["The camera gets too close","Zoom controls","Check for both bumpers being held during a right-stick adjustment."],
      ["A raid frame is difficult to reach","Raid Targeting Options","Compare the route to the tank from the first and last frames in a group."],
      ["The legend is missing on one panel","The corresponding native window","Try a standard game panel. Keep keyboard and mouse access for unsupported screens."],
      ["Chat opens but text does not appear","Text entry focus","Select the chat field and type on the keyboard. Back out before resuming movement."]
    ]),
  chapter("Run a five-minute check before a dungeon",
    "First walk, turn and interact with an NPC. Next select an ally, check the target and return to the intended portrait. Open a bag, inspect an item and close every panel. Move the camera while changing one trigger layer, then release the triggers and check that your starting bar returns.",
    "During a normal solo fight, notice the first action that makes you stop moving or look down at the controller. Move just that binding and repeat on a similar enemy. Keep the old position written down until you can recover from an accidental set change without opening Options.",
    "Before forming a party, tell the organizer if a keyboard will be needed for text calls. Test your own raid-frame navigation before the first difficult pull. If the layout still causes unintended targets, return to your familiar controls for the run and continue testing later.")
];

const baseKeys=table("Find the panel you need",
  "These are starting bindings. When a key opens a different panel, search for the action in Keybindings. Check whether the character has a separate binding profile before changing a shared one.",
  ["Key","Panel","Useful first check"],[
    ["C","Character","Equipment and current stats"],["P","Spellbook","Action name and learned rank"],
    ["K","Professions and Tradeskills","Drag a profession icon from here"],["L","Quest Log","Quest tracking options"],
    ["M","Map","Objective location"],["N","Talents","Active allocation"],
    ["J","Guild and Communities","Roster"],["O","Social","Friends and raid"],
    ["I","Looking for Group","Group finder"],["H","Honor","PvP panel"],
    ["U","Reputations","Standing"],["B","Bags","Free slots"],
    ["V","Enemy nameplates","Caster visibility"],["Shift + V","Friendly nameplates","Crowding in groups"]
  ]);
const usability=chapter("Decide which information deserves a permanent place",
  "In Options → Controls, try turning the camera around to check a patrol while you keep walking. Set camera following to Never if automatic recentering fights this movement. Adjust maximum distance so you can still see the floor just behind your character.",
  "Use Combat for the personal resource display and Target of Target. A healer can watch who the enemy is targeting while keeping friendly frames nearby. A tank should check that a sudden change of victim is visible without opening the meter.",
  "In Nameplates, compare the available threat styles on a small pack. Keep the cast name and health bar readable when two enemies overlap. Use a different shape or position for important cues when a change of color is hard to distinguish.",
  "Use the raid-frame settings for class colors and power bars. Add power when you need to judge a healer’s mana. If the extra strip leaves no room for debuffs, enlarge the cell before adding more icons. Use the Quest Log for tracking options that are absent from Interface.");
const hud=[
  chapter("Build a layout you can undo",
    "Stand near a training area with the quest tracker open. Note the current window size and UI scale. Open Esc → Edit Mode. Start with the closer of the two presets, or choose your current layout. In Layout, create a New Layout called Practice. Save a separate copy before editing the one you play with.",
    "Decide whether this layout belongs to one character. Shared layouts suit characters with similar bars. A character-specific layout is useful when a pet bar or form controls change how much space the bottom of the screen needs.",
    "The blue outlines identify movable elements. Select one and check for the yellow outline. Its panel controls that element. Drag the panel itself away if it covers your work. Enable Advanced Options to expose less frequent controls such as the stance bar and extra action button."),
  chapter("Arrange the screen in three passes",
    "First, leave the ground beneath your character and the path ahead clear. Put the player and target frames at the two edges of that space. Place the cast bar close enough that finishing a spell and moving out of danger require a single glance.",
    "Second, line up the frequently used action buttons with Snap to Elements enabled. Temporarily turn snapping off for a fine adjustment if a large nearby frame keeps catching the bar. Use each element’s settings to size it before moving its neighbors.",
    "Third, put chat and long lists against opposite edges. Expand the tracker and the largest bag you regularly carry. Make sure a loot or quest window cannot cover your interrupt or the one party frame you rely on to see the tank.",
    "Enable a meter in Options if it is missing. Open Edit Mode again and place the meter at the outside edge. Reduce padding before shrinking the type. A number you have to stop moving to read is better left for after the pull."),
  chapter("Test what changes between solo and group play",
    "For a healer, place raid frames where short pointer travel still leaves a clear view of the boss. Test a mouseover heal on a willing friendly target in town. Check the recipient before and after using the self-cast modifier. Keep the normal spell button while learning.",
    "For a tank, watch the target’s victim, your health, enemy casts and your defensive cooldowns together. For damage, check whether your resource indicator still fits when the target has a full row of effects. Pet classes should display the pet bar throughout this test.",
    "Save and exit Edit Mode. Open the map, loot an object and talk to a quest giver. Change form or stance if available. Switch back to your original layout if a control disappears. Reapply just the most valuable change to find which adjustment caused it."),
  chapter("Move a layout to another character",
    "Use Share on the saved layout and keep its export under a name that includes the display size and role. On the receiving character, choose Import and use a new name. Compare the result on that screen before replacing any existing layout.",
    "Check bindings and addon panels separately. A layout can put a button where you want it while that slot still contains a different spell. If a frame has no blue outline, check whether an addon owns it and use its own placement control."),
  usability,baseKeys
];

const meter=[
  chapter("Set up a useful pair of meters",
    "Search Options for Damage Meter. Look under Advanced Options or Controls if the search result is absent. Enable the built-in meter and decide whether to reset on instance entry. Leave automatic reset off when you need to compare data across a return to the entrance.",
    "In Esc → Edit Mode select the meter, adjust text size, bar height and space between rows, then move it away from the ground around your character. Save. Outside Edit Mode, use the small arrow at the left of the header to select a metric.",
    "Open the cog and create a second window if you need two measures at once. Try Enemy Damage Taken beside Interrupts. Set the same combat segment on both before comparing them. The noninteractive option helps prevent an accidental click in combat. Restore interaction to inspect a row."),
  table("Choose a question before reading the bars",
    "Click a player or enemy row for detail. Read the header and segment every time you switch windows. A second-place result can mean something entirely different in another view.",
    ["Question","View","Check before concluding"],[
      ["Did we focus the priority add?","Enemy Damage Taken","When the add appeared and died"],
      ["Who contributed across the run?","Damage Done","Deaths and time away from targets"],
      ["How intense was this pull?","DPS","Fight length and enemy count"],
      ["Who needed protection?","Damage Taken","Tank duty and planned soaks"],
      ["What can we dodge next time?","Avoidable Damage Taken","Spell name and position"],
      ["Where did healing land?","Healing Done","Who was assigned to the injured target"],
      ["When was pressure highest?","HPS","Comparable lengths and incoming damage"],
      ["Who stopped a cast?","Interrupts","Hard interrupts count separately from stuns"],
      ["Did anyone remove the effect?","Dispels","Who could remove that type"],
      ["Where did the pull fall apart?","Deaths","First fatal event and what preceded it"]
    ]),
  chapter("Read a failed pull",
    "Use the segment button next to the cog to switch from Overall to the fight you want. Overall mixes encounters. Confirm that combat actually ended between attempts before treating two pulls as separate segments.",
    "Start with the first death. Open that player’s row and identify the last damaging ability you can see. Check the same segment for avoidable damage and interrupts. A zero interrupt count can still accompany a successful stun. Ask who used control before changing the rotation.",
    "Next, examine damage to the priority target. For example, if the group did 90,000 damage and 9,000 reached an add that lived too long, only one tenth of the total went there. Choose a faster switch call and compare that add’s survival time on the next attempt.",
    "Treat healing as a response to incoming damage. A lower HPS result with fewer deaths and less avoidable damage can reflect a better pull. Compare the same job on two similar attempts before suggesting a different build."),
  chapter("Keep a fair comparison",
    "For an upgrade test, record the patch, specialization, enemy, role, duration and one change. A 30-second burst window and a three-minute fight measure different things. If you died or spent a phase carrying an objective, record that too.",
    "Choose Reset Data only after saving the figures you need. Delete Window removes an extra display. If a meter seems empty, check the selected segment, metric and instance reset setting before changing addons. Share a specific improvement with the group and leave private player details out of public screenshots.")
];


const pings=[
  chapter("Bind one signal you can reach while moving",
    "Open Esc → Options → Ping System and enable pings. In Keybindings open the Ping System category and bind the basic Ping action. Pick a key you can press while strafing. If the game reports it already controls another action, check that assignment before choosing a replacement.",
    "In Quick Ping mode point at the exact spot first. Tap for a plain mark. Hold the same binding to open the wheel, move toward one of the four choices and release. The original point is where the mark goes. Aiming the wheel at a doorway after you opened it on the tank can leave the mark on the tank.",
    "Relaxed Ping keeps the marker visible longer and removes the wheel. If you prefer this mode, bind the individual signals you use most. Choose one way to communicate a retreat before entering a dungeon."),
  table("Agree on five calls",
    "These are Olympus practice examples. Agree with your group on the meaning before the first pull. An icon is brief enough that players can come away with different interpretations.",
    ["Signal","Place it on","Example meaning"],[
      ["Plain ping","Ground at a corner","Wait here for line of sight"],
      ["Attack","The chosen enemy","Focus this add when the tank engages"],
      ["Warning","A hazard or patrol","Keep away from this area"],
      ["Assist","An ally under pressure","Help this player"],
      ["On My Way","An open lane","I can reach this side"]
    ]),
  chapter("Point through a crowded pack",
    "Use Environment to mark the floor even if a player is standing on it. Use Units to select a creature or ally when the floor behind it would send people the wrong way. Show All accepts both. The Ping Target toggle can switch between Show All and Environment.",
    "For a line-of-sight pull choose Environment, signal the safe side of the corner and return to Show All before marking the caster. For a patrol, place one Warning on the dangerous path. Several rapid pings can put further signals on cooldown just when the group needs a correction.",
    "Adjust the sound slider while normal effects are playing. For a persistent record, enable Show Pings in Chat. In chat settings choose the tab, then Other → Ping. Pick a color distinct from loot and whispers. If you use raid frames, enable the raid-frame display there too. The same indicator is absent from party frames."),
  chapter("Share readiness without typing",
    "With your party’s agreement, ping a real spell button when it is ready. After normal use, ping the same button again. The second message should report time remaining. A macro or replacement action bar may hide the information needed for this check. Compare the same spell on a native button.",
    "Ping your health bar to communicate your percentage if the healer is watching another group. For a planned defensive, decide beforehand whether the ping means ready or already used. Read the time beside the icon before assuming someone has coverage.",
    "If your teammate never sees the call, compare the chat tab filter and the target mode first. Test once with no unit under the cursor. If that works, repeat with a friendly unit. Do this between pulls so a trial marker cannot send anyone into a live pack.")
];

const guildChat=[
  chapter("Identify which connection you need",
    "There are three separate decisions. Your personal Battle.net connection tells the game which Discord account belongs to you. The guild’s channel connection tells the game where guild conversation goes. Olympus verification determines the Discord access associated with your character.",
    "If you can see guild chat in WoW and someone else can read it on Discord, the guild already has a working route. Check your own account and channel visibility first. If the missing piece is an Olympus role, use My status in the verification guide. Changing the guild’s chat destination cannot verify your character."),
  chapter("Choose the right Discord identity",
    "Open the Discord app or browser session you intend to use. Compare the account handle with the one you use in your guild server. A matching display name alone is easy to mistake for the right account.",
    "In WoW open Esc → Options → Social. Find Enable Discord Functionality and choose Sign In. In the account window verify which account the request names and read what you are authorizing. Stop if the account differs from the one you just checked. Complete your own sign-in in the provider window.",
    "Back in Social, choose how you want your name to appear. Compare the last active guild character with your Discord global name. Consider which identity your guildmates already recognize before you start chatting on an alt.",
    "On a connected channel, look for the Discord symbol on messages arriving in game. If Discord reports that someone spoke without showing the message, check whether that sender has connected their own account. Relinking another player’s account will not repair the missing sender mapping."),
  chapter("Guild leadership · choose a channel deliberately",
    "First confirm who is meant to read the conversation. A channel that includes visitors, bots or former members can have a wider audience than the in-game guild. Agree on the audience before linking. Keep officer discussion, application notes, private reminders and verification codes out of the shared chat.",
    "The person performing the setup needs the appropriate guild authority and Discord access to manage channels, view the intended room and send messages in it. If the selector omits your destination, check the server and these permissions with the administrator.",
    "In Guild and Communities, normally J, open Roster → Guild Settings. In Guild Control choose Discord Settings. Read the selected server and channel back to another organizer. Use Link only for the authorized destination. Preserve an existing production route during troubleshooting."),
  chapter("Diagnose one direction at a time",
    "Use an ordinary, non-sensitive conversation with a willing guildmate. Ask whether a line sent in guild chat reached the expected Discord channel, then check for their reply in game. Compare the times and sender labels. Avoid copying private messages into a ticket.",
    "If only one player fails, compare the account connection, server membership and access to the channel. If everyone fails in one direction, an officer can inspect the guild connection and the destination’s current permissions. If no one can verify membership, inspect the Olympus verification status separately.",
    "To disconnect just your account, review the Discord entry under Connections in Battle.net account settings. To retire a guild route, an authorized guild leader can return to Discord Settings in Guild Control, select the option to separate the chats and choose Unlink. That second action affects the entire guild.")
];

const macros=[
  chapter("Start with a tooltip and an empty slot",
    "Open the spellbook and find a learned ability. Note its exact name, whether it has ranks, its target type and its cost. Pick a spell you already know how to use manually. Keep the original button visible throughout the exercise.",
    "Enter /macro in chat while out of combat. Select the character-specific tab for this test, choose New, enter a short name and pick the question-mark icon. A character-specific entry keeps a class example off the other characters’ macro lists.",
    "Enter the next line by itself. Replace Renew with the exact name of your own learned spell. A tooltip-only macro gives you a way to check spelling without casting anything.",
    "#showtooltip Renew",
    "Save and drag the icon to an empty action slot. Hover over it. Compare the tooltip with the spellbook entry. If the icon remains a question mark, use the spelling and language in your own client and make sure the character knows that spell."),
  chapter("Make a single self-heal button",
    "For a Priest who has learned Renew, replace the test text with the next two lines, in order. Each line starts at the left edge of the macro box. Keep the plain spell nearby. This example targets only your character and requires your own press.",
    "#showtooltip Renew",
    "/cast [@player,help,nodead] Renew",
    "The first line supplies the visible spell. The second asks to cast on the player if the target is friendly and alive. All three conditions inside one pair of brackets apply together. If you have a different heal, use its exact name on both lines and make sure the spell supports self-casting.",
    "Try it while standing safely away from combat, with a friendly NPC selected. Watch your own buff display and the selected portrait. Renew should apply to you while your selection stays where it was. A spell that cannot heal a full-health target may require a different test."),
  chapter("Move from fixed ranks to a leveling button",
    "When editing the cast line, shift-click a spell in the book to insert its localized name. Check whether the client added a rank. An unqualified name lets the macro follow the highest learned rank. A deliberately selected lower rank belongs on a separately labeled button.",
    "After visiting a trainer, compare the mana cost and effect shown by the macro with the new spellbook rank. If you depend on a cheaper heal, check it separately. A high-rank tooltip on a button intended for a cheap cast is a useful warning before entering a dungeon.",
    "Keep the action text and displayed spell in agreement. A tooltip can describe one ability while the next line requests another. For a simple single-spell button, a bare #showtooltip can allow the game to infer the icon."),
  chapter("Use the native controls where they fit",
    "If the goal is healing under the pointer, compare the Combat options for mouseover and self-cast before maintaining several macros. Test with the pointer over your own frame, then over empty ground. Check every modifier against the keys already bound on your other action bars.",
    "For a Druid, inspect the button after changing form. For a Warrior, repeat the check in each stance. A different action bar, an unavailable ability and a macro that failed to save need different fixes. Avoid relying on a form number copied from another character."),
  chapter("Find the simplest failing step",
    "Use the original spell first. If both buttons fail, read the error and check resources, cooldown, range and current form. If only the macro fails, return to the tooltip example, reinsert the spell and add one condition at a time.",
    "Keep macro text to commands you can explain. No custom scripts, automatic messages, inventory actions or guild commands are needed for this exercise. When you share a working example, include the client language, class, form and rank behavior you tested.")
];

const models=chapter("Separate model style from wardrobe",
  "SD gives the older character style and HD the higher-detail version. The choice affects the characters and NPCs on your own screen. Two players can stand beside the same vendor and see different models. A screenshot from a friend cannot prove your settings failed.",
  "Preview both presentations in character creation. In game, compare the same character facing the same direction, then turn the camera to check the side profile. Look at the face, shoulder fit, cloak and silhouette in motion. Forever’s animation choices can look familiar even after the model changes.",
  "If the body looks right but the armor differs, check the outfit and your transmog visibility setting. If armor and body look right but the hair differs, visit a barber. Changing a model option is a poor test of whether an appearance entered your collection.");
const graphics=[models,
  chapter("Compare the world in three places",
    "Choose a route you can repeat with the same camera angle. Start under trees, continue to open water and finish at a ridge with a distant landmark. Take one reference image at each location. Keep the time and weather as similar as possible.",
    "In a forest such as Ashenvale, look between the branches toward the light. Volumetric fog can make a shaft of light visible where it crosses the canopy. Compare the shadow on the ground as well as the bright area above it. Check that you can still distinguish a creature standing in the shade.",
    "At the shore, compare the edge of a submerged path, ripples and reflections. Turn around and look toward the bank from the water. A view that looks clear from above can obscure the route back to dry land.",
    "At the ridge, use a tree or tower as a fixed point. Compare distant terrain with the range at which small details become visible. Haze and terrain distance describe different parts of the image. Do not infer the range of a spell from how far you can see."),
  chapter("Choose for the content you play",
    "For questing, compare how easily you can spot a path through grass and find a distant objective. Change one available graphics option at a time. Keep the original value written down and repeat the short route after applying each change.",
    "For group play, keep the floor around your feet visible. Have a party member stand near a doorway and look for their nameplate, a nearby cast and the edges of a ground effect during normal play. If the nameplate covers the cast, fix the layout before reducing scene detail.",
    "For screenshots, record the area, time, camera distance and model choice. Dynamic light moves shadows as the day advances. Compare the same scene close together in time if you are judging model changes. Deliberately return later if the lighting itself is what you want to study."),
  chapter("Keep a repeatable setup",
    "Save the graphics values you liked separately from your Edit Mode layout. A compact HUD and a wider view of the landscape solve different problems. Switching a layout alone may leave the camera or model style unchanged.",
    "Before settling on a configuration, revisit a crowded city, a shaded path and an indoor doorway. Keep the version that makes important targets and ground effects consistently recognizable. An option that only improves a still image may be worth reserving for screenshots.")
];


const barber=[
  table("Find a working chair",
    "Look for the striped pole and interact with a chair inside. A named barber is optional. Use the city map for these approximate percentages, except for the Dalaran entry which uses the surrounding zone. The first number runs west to east and the second north to south.",
    ["City","District or shop","Landmark","Map position"],[
      ["Stormwind","Trade District","Jelinek Sharpshear","61, 65"],
      ["Ironforge","The Commons","Donovan Steelbeard","27, 50"],
      ["Darnassus","Tradesmen’s Terrace","Teuren Vineshade","58, 50"],
      ["Dalaran","Eclipse with Shears","Look for chairs inside","20, 67 on Alterac Mountains"],
      ["Orgrimmar","Cleft of Shadow","Look for chairs inside","48, 55"],
      ["Thunder Bluff","Lower Rise","Edine Sharphorn","36, 54"],
      ["Undercity","Trade Quarter","Glix Xizzix","70, 47"]
    ]),
  chapter("Choose a stop on your current route",
    "Alliance characters doing business in Stormwind can visit the Trade District before heading to the Mage Quarter for an outfit. Ironforge is convenient on a Commons shopping trip. In Darnassus use Tradesmen’s Terrace as the landmark before comparing coordinates.",
    "For Horde characters, the Cleft of Shadow can combine a haircut and a transmog visit. In Thunder Bluff check the level of the rise as well as the map point. In Undercity follow the Trade Quarter signs. A dot on a different floor can still look close.",
    "If the chair does nothing, move next to it, leave combat and try a different chair. Check that you are selecting the furniture. If the panel shows armor slots, you have reached a transmogrifier instead."),
  chapter("Change one feature at a time",
    "Take a reference screenshot in decent light with the face visible. Sit down and inspect the available character creation options. Try body type before face and hair so you can evaluate the proportions in the order you will see them.",
    "Compare a short and long hairstyle from the front, side and back. Look at ears, collars and the rear of the shoulders. If you often wear a helmet, test how the finished look reads once you put it back on.",
    "Druids should inspect the available form appearances separately. Choose an unlocked appearance and verify it in the corresponding form outside the shop. If a form is missing, check the form and appearance unlocks on that character first.",
    "The reference lists these services as free. Read the confirmation before accepting, then check the result in daylight. Race and class remain fixed. A different armor silhouette requires an outfit or different equipment."),
  models
];

const wardrobe=[
  table("Visit a transmogrifier",
    "Pick a stop you can reach on your faction. Use the character customization shop for hair and facial features. An outfit belongs at one of the contacts below.",
    ["Faction","City","Where to look","Contact"],[
      ["Horde","Orgrimmar","Cleft of Shadow","Mon’ye"],
      ["Alliance","Stormwind","Mage Quarter","Fyrenz Vishonar"],
      ["Alliance","Dalaran","Talismanic Textiles","Spellweaver Thaldris"]
    ]),
  chapter("Choose whose outfits you see",
    "At the transmogrifier inspect the visibility option. Players who began with the Classic presentation may find it disabled. Check the game settings for an option to disable illusions as well. The references disagree about what happens to your own outfit when you opt out. Read the current client warning before trying to edit an outfit.",
    "Ask a friend wearing a familiar outfit to stand nearby. Compare the visible shoulders before and after changing your viewing preference. Your friend has an independent setting. If they see your actual gear instead of your saved outfit, check that setting before buying another slot."),
  table("Build an appearance collection without wasting loot",
    "Check the collection first. Search for the item by name and preview it on the intended character. These acquisition rules distinguish having a look in the account collection from being allowed to wear it.",
    ["Source","When to check","Practical choice"],[
      ["Ordinary grey or white item","After looting","Check before trading it away"],
      ["Quest with several rewards","After completing the quest","Pick the useful reward and check the other appearances too"],
      ["Bind on equip","After binding or selling to a vendor","Compare trade value before committing"],
      ["Green or blue dungeon pickup","After the party receives the drop","Check the shared appearance before requesting it"],
      ["Epic or personal raid pickup","After the recipient binds it","Use the current organizer’s loot procedure"]
    ]),
  chapter("Find the restriction behind a greyed-out look",
    "Start with the armor category in the item tooltip. Match cloth to cloth, leather to leather, mail to mail and plate to plate. A character able to wear two types can still need a separate look for each type in the outfit.",
    "Check the source item’s required level. If an alt cannot use a piece collected at a higher level, try again after reaching the requirement. Next check for a class restriction. A shared collection does not transfer another class’s identity.",
    "For weapons, compare one-handed and two-handed categories first. Preview an axe against a sword of the same handedness and check the actual preview before spending gold. If a second weapon changes the result, inspect both occupied slots separately."),
  chapter("Save a working outfit before buying space",
    "Start with one everyday look and a second experiment. Pick the most distinctive item first, often shoulders or a chest, then match the rest in daylight. Use the individual hide option on an obstructing slot before deciding an appearance failed to load.",
    "Check the displayed cost for setting up the outfit. Switch between existing looks to compare them before paying to change either. An equipped-item upgrade can leave your outfit looking the same. Confirm the actual new item on the character sheet.",
    "The referenced system starts with two slots and supports up to 50. Additional account slots rise in price. Read the next quoted cost before purchase. There is little reason to pay for a third while the second still contains a discarded experiment."),
  chapter("Give each Situation a clear trigger",
    "Try an outdoor look and a riding look. Set only the mounted condition on the second outfit. Mount and dismount in a safe area, then check whether the first outfit returns. A successful pair of transitions is more informative than saving several rules together.",
    "Test a swimming condition separately at the waterline. For a weather, location or time rule, note where and when the change should happen. If two looks keep alternating, temporarily remove one overlapping condition and repeat the route. Keep a manually selectable fallback for screenshots and events.")
];

const install=chapter("Install into the live edition",
  "Exit Forever first. Use the game launcher to open the installation folder for the live Forever client. On the Windows installation checked by Olympus, addon directories sit inside World of Warcraft → _forever_ → Interface → AddOns. A similarly named Classic, Retail or beta folder belongs to a different client.",
  "With an addon manager, select Forever in its game list before looking for a release. Verify the install location, game flavor and required dependencies. If Forever is missing, scan for installed games or point the manager at the correct installation. Install one package and check where its files landed.",
  "For a manual install, inspect the contents of the published archive. Copy the addon folders into AddOns, preserving separate modules. For example, a valid location for the journal manifest is AddOns/ForeverDungeonJournal/ForeverDungeonJournal.toc. An extra download wrapper above the journal folder can hide it from the game.",
  "Reopen the game, find AddOns at character selection and check the entry for the character you will play. Enable the needed modules. Log in somewhere quiet and exercise one feature before bringing the new addon into a dungeon.");
const maintain=chapter("Fix a missing or broken addon without losing settings",
  "If the name never appears in AddOns, check edition, folder depth and the manifest. A ZIP by itself is insufficient. Some packages ship more than one manifest. For instance, Questie’s Forever manifest and base manifest list different interfaces. Keep the published names intact.",
  "If the entry appears with a dependency warning, expand the listed requirement. ForeverQuestItems 1.0.1 depends on QuestieDB. DBM-Party-Forever r275 requires DBM-Core. A missing dependency can make a correctly placed module appear unusable.",
  "If the addon loads but its pane is absent, check whether it is enabled on this character and which profile is selected. Try the native panel. Disable one overlapping replacement on a test character and compare the same action. A shared library should stay enabled while a dependent module needs it.",
  "Before a major update, exit the game and keep a private copy of your working addon folders and settings outside the live directories. Avoid publishing SavedVariables or account folders. If a regression appears, record the client build, addon version, dependency versions and the smallest action that reproduces it. Restore only the affected package from a known working copy.");
const catalog=table("Choose one tool for the job",
  "The versions below come from local public manifests that list interface 16001. They identify the examples inspected for this guide. Check for a release matching your own client before installing. Start with the built-in features and compare a single change.",
  ["Addon","Version","An exercise to try"],[
    ["ForeverAtlas","1.36.1","Look up a missing objective and compare its source with your current route."],
    ["ForeverDungeonJournal","3.0.8","Check a boss reward and a quest before travelling to the instance."],
    ["ForeverMapNotes","1.23.0","Show one gathering resource and the nearest travel stop."],
    ["ForeverQuestItems","1.0.1","Inspect the quest and completion line on a bag item with QuestieDB available."],
    ["GearQuestForever","1.4.8","Select one weak slot and compare the trip for two replacements."],
    ["HappyCamper","1.3.1","Find a camp with a particular object before packing materials."],
    ["Auctionator","359","Compare unit prices for two stack sizes without placing an order."],
    ["Questie","12.20.0","Follow one objective from the quest log to a map marker."],
    ["TomTom","v4.5.0-release","Point to a known landmark and compare the direction with your map."],
    ["DBM-Party-Forever","r275","Check that DBM-Core recognizes the dungeon module before grouping."],
    ["RecipeLedger","v1.8.1","Compare a missing recipe with the source for one you know."],
    ["WhatsTraining","12.0.0","Check the next spell you want before travelling back to a trainer."],
    ["ForeverCore","1.18.10","Keep this support package with tools that use its shared tracker."],
  ]);
const starter=chapter("Ten beginner choices in five pairs",
  "For the first zone, compare Questie for current objectives with ForeverAtlas for longer-term completion. Choose the one that answers the question you keep opening the map to ask. Turn off repeated tracker rows.",
  "For travel, compare ForeverMapNotes for points of interest with TomTom for a chosen destination. A waypoint can point across an impassable ridge. Use the road or the nearest known flight stop to plan the route.",
  "For your first trainer visit, compare WhatsTraining for upcoming spells with GearQuestForever for a weak slot. Set aside the spell cost before deciding whether a weapon trip is worthwhile.",
  "For crafting, compare RecipeLedger for the source of a missing pattern with Auctionator for material prices. Estimate the price of one finished item from the required quantities. A cheap stack can have a worse unit price than an expensive one.",
  "For dungeons, compare ForeverDungeonJournal for preparation with DBM-Party-Forever and its required core for encounter cues. Keep warnings clear of the area where your character stands. A local data entry can cover a different patch, so check the actual objective before starting a run.");
const addonTrial=chapter("Keep the improvement you can demonstrate",
  "Choose one repeating task. For example, find the next trainer, locate one cave or check a quest item before clearing your bags. Do it once using the native UI and again with the addon. Count the panels opened and any detours.",
  "Test a crowded map, a full bag and a party frame layout. Hide unnecessary map layers and duplicate trackers. Revisit the same objective after changing zones to check whether the settings were saved to the character you intended.",
  "If the task is no easier, keep the simpler setup. For an officer, keep operational addons separate from experiments and avoid testing while a guild action is pending.");

export function settingsGuide(g,detail) {
  if(g.character_class)return null;
  const path=g.url.toLowerCase().split(/[?#]/)[0];
  if(path.includes("controller"))return page("Play Forever on a gamepad",controls,padSource);
  if(path.includes("discord-guild"))return page("Connect guild chat to Discord",guildChat,wh+"ui/discord-guild-chat-integration-guide");
  if(path.includes("damage-meter"))return page("Review a pull with the native damage meter",meter,wh+"ui/damage-meter-guide",uiSource);
  if(path.includes("ping-system"))return page("Use pings for movement, targets and cooldowns",pings,wh+"ui/ping-system-guide");
  if(path.includes("macros"))return page("Build and test your first spell macro",macros,wh+"beginners-guide-to-writing-macros-in-wow-forever-34950",uiSource);
  if(path.includes("graphics-options"))return page("Compare character models, distance and light",[...graphics,usability],lookSource,fashionSource,uiSource);
  if(path.includes("barbershops"))return page("Find a barber and preview a new look",barber,"https://wowforever.be/guides/barbershops/",lookSource,fashionSource);
  if(/transmog|huanhua/.test(path))return page("Collect appearances and automate outfit changes",[...wardrobe,...outfits],fashionSource,
    "https://wowforever.wclbox.com/en/huanhua","https://www.icy-veins.com/wow-forever/transmog-system",lookSource);
  if(/hud-edit|ui-settings-guide|forevers-ui/.test(path)) {
    const edit=path.includes("hud-edit");
    return page(edit?"Create and share a custom HUD":"Set up controls, panels and a clear HUD",
      edit?hud:[baseKeys,usability,...hud.slice(0,4),meter[0],pings[0],pings[2]],uiSource,layoutSource,wh+"ui/damage-meter-guide",wh+"ui/ping-system-guide");
  }
  if(/chajian|addons/.test(path)) {
    const begin=path.includes("top-10"), preferences=path.includes("addons-and-settings");
    return page(begin?"Ten addons to compare as you level":preferences?"Combine native settings and useful addons":"Install, choose and maintain Forever addons",
      [...(begin?[starter]:[]),...(preferences?[usability]:[]),install,catalog,addonTrial,maintain],
      manifest,addonSource,...(preferences?[uiSource]:[]));
  }
  return null;
}


const outfits=[
  chapter("Read the slot before committing gold",
    "In Stormwind try the Mage Quarter around 48.0, 84.5. In Orgrimmar try the Cleft of Shadow around 46.2, 53.5. The December database uses different spellings for the NPCs and lists those two stops. Treat the additional Dalaran stop as a lead if you are already there.",
    "Select an existing outfit first. Compare the equipped-item preview with the proposed look. Click a slot on the model to narrow the list to choices for that position. If the icon carries a warning, read it before changing any other piece. An empty equipment slot can leave a valid saved look invisible.",
    "Decide what should happen when you acquire an upgrade. Leave a slot unassigned if that outfit should ignore it. Choose the equipped appearance to display the actual item. Use the hide option for a slot you want to disappear, and choose an explicit saved appearance for one that should stay recognizable.",
    "Check shoulders from the side as well as the front. If the interface offers separate shoulders, try one larger shoulder on the side opposite a shield. Inspect the back while the weapon is put away. Compare the available back, side and hidden positions with the cloak visible. A long weapon can cut across a detail that looked clear in the combat pose.",
    "Read the total beside Save after changing a single slot. Add the remaining changes and read the total again before accepting. Previewing alternatives gives you a way to compare the cost of one change with a full outfit. An introductory discount on one character can make the next change more expensive than you expected."),
  table("Check why one slot looks wrong",
    "Reproduce the mismatch on one character with the same outfit active. Work down from the equipped slot to the item restriction. The outfit preview, collection entry and visible player model answer different questions.",
    ["Symptom","First check","Try next"],[
      ["A cloth look vanished after an upgrade","Read the armor type on the new item","Select the corresponding type within this outfit."],
      ["A cloak will not use a mail appearance","Check the back slot","Use a back appearance. Shirt and tabard also have their own slots."],
      ["A weapon appearance disappears when tanking","Compare one-handed and two-handed main hands","Save a main-hand option compatible with the shield set."],
      ["A shield looks different from your off-hand item","Check the off-hand category","Use the shield entry, then check the separate held-item entry."],
      ["The ranged weapon is missing in preview","Check ranged display and the selected slot","Compare the ranged option with the melee preview turned off."],
      ["One shoulder still has the old look","Read the separate shoulder option","Compare the left and right choices independently."],
      ["A new item is still tradable","Check its binding status","Decide whether to keep it before committing to a bind."],
      ["A high-level look fails on an alt","Check both character and equipped item requirements","Read the slot warning with a compatible piece equipped."],
      ["The appearance is already known","Look for another item with the same appearance","Preview the existing collection entry before buying a duplicate."],
      ["The appearance panel rejects a legendary","Check for a legendary at either end","Use a permitted nonlegendary pair."],
      ["An outfit changes at a zone entrance","Inspect the location rule","Try a manually selected outfit without a location trigger."],
      ["Another player sees something different","Compare visibility and model settings","Ask which item slot differs before changing the outfit."]
    ]),
  chapter("Plan a cosmetic route around reputation",
    "Start in the reputation panel. Check the town you actually need before buying materials or running quests. The five hats below are vendor leads at Revered. Verify your standing and the price on that character before making a special trip. Their listed prices together come to 52 gold before any vendor adjustments.",
    "In the Barrens, look for the Barrens Headband at Ratchet through Winklespark. The listed price is 2 gold. In Stranglethorn Vale, check Booty Bay for Gerzy Dirty Teeth and the Tough Guy’s Eyepatch at 5 gold. A fishing trip is a useful time to check the nearby rewards as well.",
    "In Tanaris, check Rettrick in Gadgetzan for the Stolen Wastewander Cowl at 10 gold. In Winterspring, look for Zippie Fizzbolt at Everlook for Fizzbolt’s Fashionable Fedora at 25 gold. In Riverglades, check Powderfuse Port for Fritz Frazspach and the Haughty Fellow’s Monocle at 10 gold.",
    "For alternatives outside the reputation route, ask a tailor about Red Winter Clothes or Green Winter Clothes at skill 250 and a leatherworker about Hibernal Boots. For the Master Angler’s Fishing Hat, ask Jang in Stranglethorn Vale about the fishing-event currency before you go shopping with gold. Check Wayne Mooneyes on Zephras Isle for the Nightclaw Mantle."),
  chapter("Create an everyday set and a travel variant",
    "Make the first outfit recognizable in a group. Keep the cloak and shoulders consistent with the class silhouette and set the main hand for both of the weapon types you actually use. Check the result from the distance at which you normally play.",
    "Use a second outfit for riding. Leave the armor you want to carry over unassigned, then choose a travel cloak and compare the stowed weapon position. Add just a ground-mount trigger. If you also specify a place or weather condition, test with all the requested conditions present.",
    "For a troubleshooting pass, enter town on foot, mount, leave town and dismount. Note where the look first differs from your plan. A failure only after leaving town points to a location condition. An unexpected change on dismount points to the movement rule. Clear one condition, repeat and save the version that changes where you expect.",
    "Keep a custom combination available as a reference if your interface offers saved sets. Compare what the receiving character can actually preview before counting on a shared look. An outfit link can communicate the design without transferring its source items."),
  models
];
