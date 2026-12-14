// Existing site art from the WoW client and the talent archive. These pairings
// are visual themes, not location photos or claims about an event's instance.
// The registry is also the complete source of Discord thumbnail paths (.357).
const themes=[
  ["HYJAL","Mount Hyjal","hyjal summit,hyjal,mh","spell_nature_forceofnature",282],
  ["BD","Barrow Deeps","barrows deep,barrows deeps,barrow deep,barrows","spell_shadow_grimward",203],
  ["MC","Molten Core","","spell_fire_lavaspawn",0],
  ["ONY","Onyxia's Lair","onyxia,onyxias lair","inv_misc_head_dragon_black",301],
  ["BWL","Blackwing Lair","black wing lair","spell_fire_volcano",41],
  ["ZG","Zul'Gurub","zulgurub","racial_troll_berserk",362],
  ["AQ20","Ruins of Ahn'Qiraj","aq 20,ruins of ahnqiraj","spell_nature_insectswarm",261],
  ["AQ40","Temple of Ahn'Qiraj","aq 40,temple of ahnqiraj,aq","spell_shadow_shadetruesight",303],
  ["NAXX","Naxxramas","","spell_shadow_callofbone",61],
  ["KARA","Karazhan","","spell_arcane_starfire",81],
  ["GRUUL","Gruul's Lair","gruuls lair","ability_golemthunderclap",164],
  ["MAG","Magtheridon's Lair","magtheridon,magtheridons lair","spell_shadow_demonicfortitude",301],
  ["SSC","Serpentshrine Cavern","serpentshrine","spell_frost_summonwaterelemental",262],
  ["TK","Tempest Keep","the eye","spell_arcane_arcane03",81],
  ["BT","Black Temple","","spell_shadow_metamorphosis",303],
  ["ZA","Zul'Aman","zulaman","ability_hunter_pet_bear",281],
  ["SWP","Sunwell Plateau","sunwell","spell_holy_divineillumination",382],
  ["UBRS","Upper Blackrock Spire","blackrock spire upper","inv_sword_48",163],
  ["LBRS","Lower Blackrock Spire","blackrock spire lower","inv_axe_09",164],
  ["HOT","Hall of Thanes","halls of thanes","inv_hammer_04",163],
  ["WC","Wailing Caverns","","spell_nature_sleep",282],
  ["ROL","Ruins of Lordaeron","","spell_shadow_blackplague",302],
  ["VC","The Deadmines","deadmines,dead mines","ability_rogue_slicedice",181],
  ["BFD","Blackfathom Deeps","blackfathom depths","spell_nature_riptide",262],
  ["RFC","Ragefire Chasm","","spell_fire_fireball",41],
  ["SFK","Shadowfang Keep","","ability_mount_whitedirewolf",183],
  ["STOCKS","The Stockade","stockade,stockades","ability_townwatch",161],
  ["ESW","Excavation Site Wetlands","excavation site","ability_shockwave",361],
  ["COD","City of Dalaran","dalaran","inv_enchant_essenceeternallarge",81],
  ["GNOMER","Gnomeregan","gnome","ability_golemstormbolt",263],
  ["RFK","Razorfen Kraul","","inv_spear_01",362],
  ["SMGY","Scarlet Monastery Graveyard","sm gy,sm graveyard","spell_shadow_haunting",203],
  ["SMLIB","Scarlet Monastery Library","sm lib,sm library","inv_scroll_07",201],
  ["SMARM","Scarlet Monastery Armory","sm arm,sm armory,scarlet monastery armoury","inv_sword_27",161],
  ["SMCATH","Scarlet Monastery Cathedral","sm cath,sm cathedral","spell_holy_holynova",202],
  ["SM","Scarlet Monastery","","spell_holy_retributionaura",381],
  ["RFD","Razorfen Downs","","spell_shadow_chilltouch",302],
  ["ULDA","Uldaman","","ability_racial_avatar",261],
  ["TDC","The Drowned City","drowned city","ability_shaman_watershield",262],
  ["KDS","Krol'dok Stronghold","kroldok stronghold,kroldok","inv_shield_05",164],
  ["AP","Alcaz Prison","","ability_warrior_shieldbash",163],
  ["BMH","Blackmaw Hold","","ability_druid_demoralizingroar",281],
  ["TST","Shaper's Terrace","shapers terrace,the shapers terrace","spell_nature_timestop",283],
  ["ST","Sunken Temple","temple of atal hakkar,atal hakkar","spell_nature_stranglevines",282],
  ["SCHOLO","Scholomance","","spell_shadow_curse",203],
  ["MARA","Maraudon","","inv_misc_herb_15",282],
  ["DME","Dire Maul East","dm east","spell_nature_naturetouchgrow",282],
  ["DMW","Dire Maul West","dm west","spell_arcane_blink",81],
  ["DMN","Dire Maul North","dm north,dire maul tribute","ability_hunter_pet_hyena",362],
  ["DIRE","Dire Maul","","spell_nature_ancestralguardian",283],
  ["STRATL","Stratholme Living","strat live,strat living,stratholme live","spell_fire_burnout",41],
  ["STRATUD","Stratholme Undead","strat undead,strat ud,stratholme ud","ability_ghoulfrenzy",203],
  ["STRAT","Stratholme","","spell_shadow_deathpact",302],
  ["BRD","Blackrock Depths","","spell_fire_flameshock",0],
];
const words = s => " "+s.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim()+" ";
export const raidThemes357=themes.map(([key,label,aliases,icon,background])=>({
  key,label,icon:"/static/wow/talents/icon-"+icon+".jpg",
  backdrop:background?"/static/wow/talents/bg-"+background+".jpg":"/static/wow/molten-core.jpg",
  names:[label,...aliases.split(","),key].filter(Boolean).map(words)
}));
const fallback={key:"raid",label:"Guild raid",icon:"/static/wow/pos-raid_leader.png",backdrop:"/static/wow/molten-core.jpg"};
export function raidArt357(title) {
  const text=words(String(title||""));
  // Prefer the full instance name over short codes elsewhere in a title.
  let best=fallback,longest=0;
  for(const theme of raidThemes357)for(const name of theme.names){
    if(name.length>longest && text.includes(name)){best=theme;longest=name.length;}
  }
  return best;
}

// This addition belongs to the guide library only. It must not expand the
// list of Discord raid thumbnails or change existing event title matching.
const zfGuide = {
  key:"ZF", label:"Zul'Farrak", icon:"/static/wow/talents/icon-racial_troll_berserk.jpg",
  backdrop:"/static/wow/talents/bg-262.jpg"
};
export function guideArt359(title) {
  return /\bzul['’ ]?farrak\b/i.test(title) ? zfGuide : raidArt357(title);
}
