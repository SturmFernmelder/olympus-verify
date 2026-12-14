// Compare quest handoffs and rewards from the installed ForeverAtlas and
// RecipeLedger with the published routes. Preserve disagreements explicitly.
const chapter=(title,...steps)=>({title,steps});
const early=[
  chapter("Before level 10 · compare three early rewards",
    "For a character who can use wands, the Novice’s Practice Wand #247789 is usable from level 1. Look for an enchanter with recipe #1245321 and bring one Simple Wood and one Mote of Magic. Try the wand when a target has a sliver of health left. Compare the time until you are ready for the next pull with the mana you would have spent on a finishing spell.",
    "The two early staff rewards below come from separate faction routes. The level beside an item in a list can mean its wear requirement, the quest’s suggested level or a practical pickup point. Check those separately. Verify staff proficiency before selecting the reward."),
  chapter("Alliance · reconstruct the book trail",
    "Open the Nibbled-On Book #247834 to start #91741. It has the same name as the quest copy #247857. Turn in to Brother Paxton in Elwynn Forest near 49.6, 40.4 and look for Book Inventory #92124. Visit Daniel nearby before the return to Paxton. Rascally Rodents #91743 leads toward kobolds north of the abbey.",
    "Follow Mining Consultant #91745 to Kelsey Fargo near 47.2, 32.2. Find Shinyfinder Narf near 49.2, 28.0 for The Big Picture #91752. Report to Marshal McBride and pick up Follow That Kobold! #91758. Check Tordrin Sternblade east of the abbey before heading out to follow the tracks for #91772.",
    "After delivering to Marshal Dughan in Goldshire near 42.1, 65.9, take Book Return #91775. Look for Nimsy near 41.6, 79.9 and check the miners around the southern mine. Return to Dughan for Rare Books #91777. The two missing books point east, toward Geosculptor Yip and Mother Fang near 61–62, 48–49. Kobold Geomancers are another lead for both.",
    "Take those books back to Paxton. Check the preview for Apprentice’s Spellstaff #248008. Method lists this stop at level 7, matching the quest level. The Atlas item record has a lower wear minimum. Finishing the route is the practical gate."),
  chapter("Horde · turn the storm orb into a staff",
    "In Durotar, inspect the Dull Storm Orb for A Simmering Storm #97281. Its recorded minimum is 7. Deliver it to Rezlak at 46.4, 22.9 and check for Stormy Potential #97282. The follow-up has a lower listed minimum but appears after the orb in the chain.",
    "Look for the Charged Thunder Lizard Organ around Thunder Lizards at 40.5, 29.8 or Lightning Hides near 42.0, 24.4. The task is rated level 10. Ask for help if two enemies together exhaust your resources. Return to Rezlak and inspect Makeshift Stormcaller #281274. Its level 7 wear requirement permits early use even if you completed a higher-level quest.")
];
const sets=[
  chapter("Trade the corrupted piece",
    "Find Loren Ravenlock in Mount Hyjal beside the mailbox at the tower. If you are standing outside the inn, try the other mailbox. Bring the token on the intended character. Confirm the quest appears for that slot before assembling a dungeon group. Inspect the reward variant for your role before the final exchange.",
    "For shoulders, reserve time for both Stratholme wings. For the head, confirm the group will go all the way to Drakkisath. If combining two token quests, inspect each objective separately before resetting or leaving."),
  {title:"Dungeon stops for each slot",steps:[
    "The four documented pairs are useful even if your group is running a different raid next week. Gloves and legs are still marked as speculative in the class reference. Check for an offered quest before committing time to Dire Maul. Neither route identifies a confirmed raid drop for those tokens."
  ],columns:["Slot","Quest lead","Location","First check","Second check"],rows:[
    ["Head","The Eyes of the Spire","Upper Blackrock Spire","Rend Blackhand · Eye of Blackhand","General Drakkisath · Eye of Drakkisath"],
    ["Shoulders","The Weight of the World","Stratholme · both sides","Balnazzar · Mantle of the Grand Crusader","Baron Rivendare · Shattered Pauldron of Rivendare"],
    ["Chest","Heart of Flesh, Heart of Stone","Shaper’s Terrace","Direhorn Matriarch · Direhorn Matriarch’s Heart","Nanaya · Stone Heart of the Watcher"],
    ["Boots","The Path of Frost","Scholomance","Ras Frostwhisper · Everfrost Sample","Darkmaster Gandling · Gandling’s Signet Ring"],
    ["Hands · provisional","Blood Pact","Dire Maul West","Inspect the offered quest","Confirm both objectives in game"],
    ["Legs · provisional","A Kingly Tribute","Dire Maul North","Check whether a tribute run is needed","Agree on the kill list before the first pull"]
  ]}
];
const consumables=[
  chapter("Keep the location restriction in your gear plan",
    "The four Natural flasks below share a listed 60 Stamina bonus with an additional offensive effect in Mount Hyjal, Hyjal Summit or the Barrow Deeps. Build a separate plan for Onyxia and unlisted zones. At the entrance check the actual stat change while wearing your raid gear. Do not remove a hit piece for a bonus that disappears when you travel.",
    "For an interruption assignment, count misses first. With a melee assignment behind the target, distinguish misses from dodges. For a healer running out of mana, measure how an extra cast changes the remaining resource budget. Select a flask after you know which problem you want it to solve."),
  {title:"Compare one flask at a time",steps:["Treat these as alternative purchases. Record the effect still active after moving zones and compare it against the same equipment without the flask."],columns:["Flask","Listed effect","Use case"],rows:[
    ["Natural Accuracy","5% hit and 60 Stamina · area restricted","Misses on priority actions"],
    ["Natural Precision","5% less chance of dodge or parry and 60 Stamina · area restricted","Avoided attacks, especially from the front"],
    ["Natural Aggression","4% critical strike and 60 Stamina · area restricted","Damage or healing that can critically strike"],
    ["Natural Swiftness","5% haste and 60 Stamina · area restricted","Fitting an additional action into a short window"],
    ["Distilled Wisdom","2,000 maximum mana","Compare with the mana cost of the last required casts"],
    ["Chromatic Resistance","25 resistance to each magic school","Repeated damage from more than one resistible school"]
  ]}
];

export function updateEquipment(book,g){
  if (!book)return book;
  const append=(extra,basis)=>({...book,sections:[...extra,...book.sections],basis:[...book.basis,...basis]});
  if (book.title.startsWith("Weapons for the first")){
    const {title,sections,basis}=append(early,["ForeverAtlas 1.36.1 · AtlasQuestIndex and AtlasLedgerData · quest #91741 through #91777 and #97281–97282","RecipeLedger · recipe #1245321","https://www.method.gg/wow-forever/the-best-weapons-in-wow-forever-from-levels-1-30"]);
    return {title,sections,basis};
  }
  if (book.title.startsWith("Tier 1 ·"))return {...append(sets,["https://www.icy-veins.com/wow-forever/tier-1-sets","https://mobalytics.gg/wow-forever/classes/warlock-tier-1-set"]),gap:"The hand and leg token sources remain speculative. Confirm the role variant, set effects and appearance at the exchange."};
  if (book.title.startsWith("Raid supplies"))return append(consumables,["https://www.method.gg/wow-forever/list-of-all-consumables-and-enchants-in-wow-forever"]);
  if (book.title.startsWith("Item stats"))return append([
    chapter("Price healing gear for solo play",
      "Read the separate damage contribution on a healing upgrade. A line adding healing cannot be counted again at full value on a solo damage spell. Compare only the stated damage bonus with your questing set, then swap back and check the actual heal tooltip. If both sets hit a target with the same number of casts, extra damage may save less time than reducing the number of drinks.",
      "For example, a hypothetical caster item with 24 healing and 8 spell damage gives up 4 damage against a 12 spell damage item. If the extra healing covers a dangerous pull without a second cast, the hybrid item can still save resources. The example describes two tooltips, never a fixed conversion rate."),
    chapter("Measure a cap for one attack",
      "Record target level, facing, weapon type and buffs. With 200 eligible attempts, 12 misses and 8 dodges mean 6% missed and 4% were dodged. Another point of hit addresses only the first category. Repeat against the same target after changing one stat. Exclude immune phases and interrupted casts from the sample.",
      "No misses across twenty attacks is weak evidence. At a true 5% miss chance the chance of twenty clean attempts is about 36%. Over a hundred attempts it falls below 1%. Compare long samples and separate ordinary swings from specials. Do not transfer the result to a different spell school or a raid opponent of another level.")
  ],["https://www.method.gg/wow-forever/itemization-updates-in-world-of-warcraft-forever-expertise-spell-damage-more"]);
  return book;
}
