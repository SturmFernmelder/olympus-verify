// Anonymized Forever 1.60.1 combat log aggregates. Require a complete pair
// of encounter boundaries and a matching creature source name. Each row
// counts one first SPELL_CAST_SUCCESS per pull and spell ID. Times in
// seconds from ENCOUNTER_START, rounded to one decimal after aggregation.
// Columns are spell and ID, contributing pulls, median, minimum, maximum.
const encounters = {
  "Onyxia": {
    pulls: 6,
    notes: [
      "The earliest Cleave was 4.9 seconds into the pull. Pick a flank before the tank moves and let the head turn away from you before closing. The first Wing Buffet came as early as 11.9 seconds. Check that the tank’s back is toward the wall on approach, while there is still room to adjust.",
      "Distinguish Flame Breath #18435 from Breath #1297517. The first recorded Breath varied by 178 seconds across four pulls. Use her position in the air to call the lane. A countdown based on the median could leave you standing in the wrong place."
    ],
    spells: [
      ["Cleave #19983", 6, 6.1, 4.9, 6.2],
      ["Flame Breath #18435", 6, 17.2, 15.4, 22.7],
      ["Tail Sweep #15847", 6, 18.7, 17.0, 20.6],
      ["Wing Buffet #18500", 6, 19.2, 11.9, 20.4],
      ["Summon Player #20311", 1, 116.9, 116.9, 116.9],
      ["Fireball #18392", 5, 194.8, 170.9, 209.4],
      ["Breath #1297517", 4, 352.5, 287.9, 465.9],
      ["Heated Ground #22191", 4, 353.6, 289.0, 467.0],
      ["Bellowing Roar #22686", 4, 431.3, 400.2, 598.7],
      ["Knock Away #19633", 4, 453.9, 412.0, 616.6],
      ["Summon Player #20279", 2, 507.6, 455.2, 560.1]
    ]
  },
  "Bandalar": {
    pulls: 6,
    notes: [
      "Use the first Wild Slash as a check on the pickup team. In these pulls it registered before either Force of Nature entry. Be ready to collect the treants while the main healer stays on the boss tank. The two spell IDs share a name. Counting the rows as two separate waves would overstate what the log shows.",
      "Entangling Roots and Heaven’s Wrath both appeared in every pull. The first Roots entries clustered just before the first Wrath entries. Open space around melee before the root lands and have the dispeller watch for a trapped runner. Waiting for the Wrath call to locate the player costs much of that short gap."
    ],
    spells: [
      ["Wild Slash #1250494", 6, 15.2, 13.4, 16.8],
      ["Force of Nature #1250316", 6, 20.7, 20.1, 21.0],
      ["Force of Nature #1250320", 6, 21.9, 21.3, 22.2],
      ["Entangling Roots #1250381", 6, 48.7, 48.2, 48.9],
      ["Heaven's Wrath #1250387", 6, 51.3, 50.9, 51.8]
    ]
  },
  "Ancient of Decay": {
    pulls: 5,
    notes: [
      "Choose the mushroom side before engaging. Putrid Strike appeared as early as 6.4 seconds and Mycosis as early as 11.2. Assign someone other than the tank healer to check the path behind the group so the first hit does not interrupt the placement call.",
      "With first Rotting Breath entries clustered near 16 seconds, rehearse moving to the drop side and back without crossing the boss’s front. Wait for the affected player to report clear ground before removing the disease. The timing alone cannot tell you where they are."
    ],
    spells: [
      ["Putrid Strike #1258277", 4, 7.3, 6.4, 9.5],
      ["Mycosis #1258747", 4, 11.9, 11.2, 13.0],
      ["Rotting Breath #1258572", 4, 15.5, 15.4, 16.0]
    ]
  },
  "Chillhowl": {
    pulls: 6,
    notes: [
      "Across six pulls, the latest first Rime Slam was at 9.4 seconds and the earliest first Stalagmite Upheaval at 10.8. Agree on opposite tank exits before the pull. As soon as the slam resolves, look for new obstructions and switch lanes if necessary.",
      "The first Frigid Squall varied by over eleven seconds. Move on the pull inward and keep running until clear of the smash. A first Snowdrift was recorded on three pulls, as early as 43.3 seconds and as late as 225.4. Use the actual ice to choose the next route."
    ],
    spells: [
      ["Rime Slam #1302623", 6, 9.3, 9.1, 9.4],
      ["Stalagmite Upheaval #1302987", 6, 11.7, 10.8, 12.0],
      ["Snowlder Toss #1302766", 6, 15.5, 15.4, 15.7],
      ["Snowlder Toss #1302770", 6, 17.1, 16.8, 17.2],
      ["Frigid Squall #1302882", 6, 36.0, 32.3, 43.5],
      ["Snowdrift #1305338", 3, 45.9, 43.3, 225.4],
      ["Furious Smash #1304936", 6, 47.0, 43.3, 54.5]
    ]
  },
  "Khalith the Dreadspinner": {
    pulls: 5,
    notes: [
      "Fixate appeared one second after the start on every recorded pull. Before engaging, have the group point out the outside escape lane and put the first slow in reach. Leave the inside lane open for anyone who must switch targets.",
      "The first Coiled Gallows entry ranged from 11.6 to 95.9 seconds. Nominate a rescuer before the pull and keep a backup free when the first rescuer is chased. Watch for the cocoon itself. A player waiting for the median could miss an early rescue."
    ],
    spells: [
      ["Fixate #1308207", 5, 1.0, 1.0, 1.0],
      ["Coiled Gallows #1308194", 4, 46.4, 11.6, 95.9]
    ]
  },
  "Amethrax": {
    pulls: 3,
    notes: [
      "Geode Pulse appeared before eight seconds in both pulls where it registered. Establish healing range while the tank backs toward the wall. Agree on which way to move around a crystal before anyone has to leave formation.",
      "The first Amethyst Attunement entries preceded the first Crystal Breaker entries in this small sample. Use Attunement to check the wall, the backup tank’s position and the route behind the boss. Respond to the actual knockback. With only two observations per spell, a narrow spread is weak evidence for the next pull."
    ],
    spells: [
      ["Geode Pulse #1305867", 2, 7.7, 7.7, 7.8],
      ["Amethyst Attunement #1304518", 2, 34.3, 33.0, 35.5],
      ["Crystal Breaker #1322304", 2, 42.7, 41.9, 43.5],
      ["Amethyst Expulsion #1305127", 2, 63.5, 63.3, 63.6]
    ]
  },
  "Elder Tangleclaw": {
    pulls: 3,
    notes: [
      "Chain Lightning preceded Summon Totem in all three openings. Set the ranged spread on the way in. After the first lightning, have one caller watch for the totem while the rest hold their spacing. This avoids collapsing onto an unmarked target.",
      "Totemic Resurgence appeared once, more than five minutes into that pull. One entry cannot establish when to spend a cooldown. Reserve burst for the visible overlap of totems and keep one player ready to break a healer’s prison."
    ],
    spells: [
      ["Chain Lightning #1302131", 3, 9.0, 7.8, 9.0],
      ["Summon Totem #1298801", 3, 14.1, 13.3, 14.5],
      ["Totemic Resurgence #1302496", 1, 314.5, 314.5, 314.5]
    ]
  }
};

export const timingSource = "Olympus · anonymized Forever 1.60.1 raid combat logs. The sample includes attempts regardless of outcome. Only successful cast events attributed to a creature matching the encounter name are counted. Each spell uses its own sample of pulls. Timing is rounded to the nearest tenth of a second.";

export function castChapter(boss) {
  if (!Object.hasOwn(encounters,boss)) return;
  const {pulls,notes,spells}=encounters[boss];
  return {
    title: boss+" · first successful casts",
    steps: [
      "In "+pulls+" recorded pulls on Forever 1.60.1, we measured seconds from encounter start to each spell’s first recorded success. Only pulls with that spell contribute to its median and range. These observations cannot tell you when the warning appears, how long the cooldown lasts or when the next cast will land.",
      ...notes
    ],
    columns: ["Spell and ID","Pulls with a cast","Median","Earliest to latest"],
    rows: spells.map(([spell,n,median,min,max])=>[
      spell, n+" of "+pulls, median.toFixed(1)+" s",
      n===1 ? min.toFixed(1)+" s · one observation" : min.toFixed(1)+"–"+max.toFixed(1)+" s"
    ])
  };
}
