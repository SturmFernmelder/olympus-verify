// Compile the website's inventory cards from the local Item, ItemSparse and
// GearQuest projection. This module is never fetched by the reader.
import fs from "node:fs";
const {items}=JSON.parse(fs.readFileSync(new URL("guide-evidence366.json",import.meta.url)));
const observed=JSON.parse(fs.readFileSync(new URL("guide-observed368.json",import.meta.url))).items;
const slots=["","Head","Neck","Shoulder","Shirt","Chest","Waist","Legs","Feet","Wrist",
  "Hands","Finger","Trinket","One-Hand","Off Hand","Ranged","Back","Two-Hand","Bag",
  "Tabard","Chest","Main Hand","Off Hand","Held In Off-hand","Projectile","Thrown",
  "Ranged","Quiver","Relic"];
const bindings=["","Binds when picked up","Binds when equipped","Binds when used","Quest Item","Quest Item"];
const weapons=["Axe","Axe","Bow","Gun","Mace","Mace","Polearm","Sword","Sword","","Staff",
  "","","Fist Weapon","","Dagger","Thrown","","Crossbow","Wand","Fishing Pole"];
const armor=["","Cloth","Leather","Mail","Plate","","Shield","Libram","Idol","Totem"];
const classes={1:"Warrior",2:"Paladin",4:"Hunter",8:"Rogue",16:"Priest",64:"Shaman",
  128:"Mage",256:"Warlock",1024:"Druid"};
const skills={129:"First Aid",164:"Blacksmithing",165:"Leatherworking",171:"Alchemy",182:"Herbalism",
  185:"Cooking",186:"Mining",197:"Tailoring",202:"Engineering",333:"Enchanting",356:"Fishing",393:"Skinning"};
const trades={1:"Parts",5:"Cloth",6:"Leather",7:"Metal & Stone",8:"Cooking",9:"Herb",
  10:"Elemental",12:"Enchanting"};
const books=["Book","Leatherworking","Tailoring","Engineering","Blacksmithing","Cooking",
  "Alchemy","First Aid","Enchanting","Fishing"];
const reagents={
  238786:"SAF-T Teleport",238787:"SAF-T Nitro Boosts",238788:"EZ-Thro Magnetic Displacer"
};
function describe([group,sub,slot]){
  if(group===2)return weapons[sub];
  // Cloaks have the cloth subclass in Item but no armor type on the card.
  if(group===4)return slot===16?"":armor[sub];
  if(group===6)return sub===2?"Arrow":sub===3?"Bullet":"";
  if(group===7)return trades[sub]||"Trade Goods";
  if(group===9)return books[sub];
  if(group===11)return sub===2?"Quiver":sub===3?"Ammo Pouch":"";
  return ({0:"Consumable",12:"Quest Item",13:"Key"})[group];
}

const base={str:"Strength",agi:"Agility",sta:"Stamina",int:"Intellect",spi:"Spirit"};
const bonuses={ap:"Attack Power",rap:"Ranged Attack Power",sp:"Spell Power",damageDone:"Spell Damage",
  heal:"Healing",mp5:"Mana per 5 sec",hp5:"Health per 5 sec",crit:"Critical Strike",hit:"Hit",
  defense:"Defense",dodge:"Dodge",parry:"Parry",blockValue:"Block Value",blockRating:"Block",
  spellPen:"Spell Penetration",expertise:"Expertise",spFire:"Fire Spell Power",spShadow:"Shadow Spell Power",
  spFrost:"Frost Spell Power",spNature:"Nature Spell Power",spHoly:"Holy Spell Power",spArcane:"Arcane Spell Power"};
const percent=new Set(["crit","hit","dodge","parry"]);
const signed=n=>n>0?"+"+n:String(n);
function statLines(row){
  const v=row.stats||{};
  const lines=[];
  if(v.dps)lines.push("("+v.dps.toFixed(1)+" damage per second)");
  if(v.armor)lines.push(v.armor+" Armor");
  if(row.bag)lines.push(row.bag+" Slot Bag");
  for(const [key,name] of Object.entries(base))if(v[key])lines.push(signed(v[key])+" "+name);
  for(const [key,name] of Object.entries(bonuses)){
    if(v[key])lines.push("Equip: "+signed(v[key])+(percent.has(key)?"% ":" ")+name);
  }
  return lines;
}

export function enrichGear(card){
  const row=items[card.id];
  if(!row?.type||row.deprecated||row.unreleased)return card;
  const gear={};
  const slot=slots[row.type[2]],type=describe(row.type),bind=bindings[row.bind];
  if(bind)gear.bind=bind;
  if(slot)gear.slot=slot;
  if(type&&type!==bind&&type!==slot)gear.type=type;
  if(row.level)gear.level=row.level;
  if(row.min)gear.min=row.min;
  if(row.delay)gear.speed="Speed "+(row.delay/1000).toFixed(2);
  if(row.classes){
    const allowed=Object.keys(classes).filter(bit=>bit&row.classes).map(bit=>classes[bit]);
    if(allowed.length&&allowed.length<Object.keys(classes).length)gear.classes=allowed.join(", ");
  }
  const read=row.observed&&observed[card.id];
  const stats=read?read.lines.filter(t=>!/^(?:Binds |Requires Level |Classes: |Crafted$|Unique\b)/.test(t)):statLines(row);
  if(read){
    gear.slot=read.slot;
    if(read.type)gear.type=read.type;
    const unique=read.lines.find(t=>t.startsWith("Unique"));
    if(unique)gear.unique=unique;
    if(read.lines.includes("Crafted"))gear.crafted=true;
    const set=stats.findIndex(t=>/^\(\d+\) Set:/.test(t));
    if(set>0)gear.set=stats.splice(set-1);
  }
  if(stats.length)gear.stats=stats;
  if(row.tier1)card.tier1=true;
  if(Object.keys(gear).length)card.gear=gear;

  // guide-items364 used to include a combined stat row. Keep acquisition,
  // material, profession and quest information, and avoid showing stats from
  // a different item level when the game and GearQuest disagree.
  if(stats.length){
    card.lines=card.lines.filter(line=>!/^[-\d.]+ (?:Stamina|Strength|Agility|Intellect|Spirit|armor|Defense|weapon DPS|sec per swing|hit|crit|dodge|parry|block value|attack power|ranged attack power|expertise|spell power|spell damage|healing|mana per 5 sec|spell penetration|\w+ power)(?:, |$)/.test(line));
  }
  if(reagents[card.id])card.lines=["Engineering reagent for "+reagents[card.id]+".","Name from the Forever Atlas item index."];
  if(row.skill&&skills[row.skill[0]]){
    const [skill,rank]=row.skill;
    const required=skills[skill]+(rank?" ("+rank+")":"");
    card.lines.unshift("Requires "+required);
  }
  if(!card.lines.length)card.lines.push(card.subtitle||slot||type||"Equipment");
  return card;
}
