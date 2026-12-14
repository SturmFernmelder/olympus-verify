// Compact descriptions of the client effects whose numeric amounts depend
// on the caster. Keep resource and pet variants separate from class spells.
const petEffects={
  Swipe:"Strikes several nearby enemies.",
  Thunderstomp:"Deals Nature damage to enemies around the pet.",
  "Demoralizing Screech":"Hits one target and reduces the melee attack power of nearby enemies.",
  "Shell Shield":"Reduces incoming damage. Attacks come more slowly but hit harder.",
  Charge:"Immobilizes the target and boosts the boar’s next melee attack.",
  Web:"Roots an enemy in place and deals Nature damage over time.",
  Pinch:"Damages an enemy and slows its movement.",
  "Tendon Rip":"Slows movement and deals damage over time.",
  "Sonic Blast":"Deals Nature damage and makes enemy spells take longer to cast.",
  Prowl:"Slows the pet while stealthed and increases the damage of its opening attack.",
  "Furious Howl":"Increases melee attack power for nearby party or raid members.",
  "Lightning Breath":"Deals instant Nature damage to one enemy.",
  "Lava Breath":"Hits nearby enemies with Fire damage and slows their casting.",
  "Scorpid Poison":"Deals Nature damage over time. Stacks up to five times on one target.",
  "Savage Rend":"Inflicts a bleed with a talon strike.",
  "Mine!":"Damages and disarms the target.",
  Dismember:"Bites the target and reduces the healing it receives.",
  "Trickster’s Dance":"Increases the pet’s dodge chance and attack speed.",
  "Dust Cloud":"Lowers the target’s armor."
};
const traits={
  "Find Treasure":"Shows nearby treasure on the minimap.",
  "Escape Artist":"Breaks movement impairing effects.",
  "Will of the Forsaken":"Breaks charm, fear and sleep.",
  "Will to Survive":"Removes stun effects.",
  Perception:"Improves stealth detection for a short time.",
  Ruthless:"Increases critical strike chance with attacks and spells.",
  "The Human Spirit":"Increases Spirit.",
  "Blood Fury":"Temporarily increases attack power and spell power.",
  Hardiness:"Shortens stuns against you.",
  "Shatter Curse":"Removes curses and banes and temporarily reduces magic damage taken.",
  Command:"Increases damage dealt by Hunter and Warlock pets.",
  Stoneform:"Clears bleeds, poisons and diseases, grants brief immunity to them and reduces physical damage taken.",
  "Artisan's Precision":"Improves hit chance with spells and attacks.",
  "Big Game Hunter":"Increases damage against beasts.",
  Shadowmeld:"Conceals you in the shadows while stationary.",
  Quickness:"Increases movement speed and dodge chance.",
  "Wisp Spirit":"Travel faster as a wisp after death.",
  "Elune's Light":"Temporarily increases critical strike chance with attacks and spells.",
  "Underwater Breathing":"Increases the time you can hold your breath.",
  Cannibalize:"Restores health by feeding on a nearby corpse.",
  "Touch of the Grave":"Attacks and spells can drain health from the target.",
  "War Stomp":"Stuns nearby enemies.",
  Endurance:"Increases maximum health.",
  Cultivation:"Grows a second copy of a nearby herb for harvesting.",
  Plainsrunning:"Builds speed as you move. Stopping or taking damage reduces the bonus.",
  "Engineering Specialization":"Reduces the risk of engineering devices failing or backfiring.",
  Berserking:"Temporarily increases casting and attack speed.",
  Regeneration:"Increases health regeneration and allows some regeneration in combat.",
  "Beast Slaying":"Increases damage against beasts.",
  "Rapid Regeneration":"Restores health over time until you move, act or take damage.",
  "Read Leyline":"Uses a nearby leyline to increase health and mana regeneration.",
  "Walk on Air":"Glide during your descent.",
  "Elemental Insight":"Increases damage against elementals.",
  "Wind Blessed":"Increases melee, ranged and spell haste.",
  Skysight:"Draws on an elemental convergence to increase movement and mounted speed."
};
function racialEffect(id,rec){
  if(rec.effect)return rec.effect;
  if(rec.name==="Expansive Mind")return "Increases maximum "+({20591:"mana",1259803:"energy",1259802:"rage"})[id]+".";
  if(rec.name==="Eureka!"){
    const resource=id===1259813?"rage":id===1259812?"energy":"mana";
    const effect=id===1259823?"damage and healing":"damage";
    return "Increases "+effect+" and reduces "+resource+" costs for "+(id===1259817?"damaging":"non-periodic "+(id===1259823?"healing and damaging":"damaging"))+" abilities.";
  }
  return traits[rec.name];
}
const racialAliases={"Read Leyline":["Read Ley Line"],"Walk on Air":["Walk On Air"],"Eureka!":["Eureka"]};
export function extraAbilities(db){
  const list=[];
  for(const [race,groups] of Object.entries(db.racials)){
    for(const [label,variants] of Object.entries(groups))for(const {id,name,classes} of variants){
      const rec=db.spells[id],effect=racialEffect(id,rec);
      if(!effect)throw Error("Missing racial effect "+name);
      const title=race.replace(/(^|-)[a-z]/g,t=>" "+t.at(-1).toUpperCase()).trim();
      list.push({kind:"spell",id,name,race:title,subtitle:[title,rec.rank,classes.join(", ")].filter(Boolean).join(" · "),
        aliases:racialAliases[name],eligible:classes,lines:[effect]});
    }
  }
  for(const [label,ids] of Object.entries(db.pets)){
    const id=ids[0],rec=db.spells[id];
    if(!petEffects[label])throw Error("Missing pet effect "+label);
    list.push({kind:"spell",scope:"class/hunter",id,name:rec.name,pet:true,subtitle:"Hunter pet · "+rec.rank,
      lines:[petEffects[label],...(ids.length>1?["Later ranks · "+ids.slice(1).map(x=>"#"+x).join(", ")]:[])]});
  }
  return list;
}
