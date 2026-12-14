// A short, source-neutral description keeps uncertainty visible without
// advertising an edition. The underlying editorial records retain provenance.
export function advice(text){
  return text.replace(/Warcraft Tavern['’]s beta leveling guide/g,"An early leveling route")
    .replace(/Warcraft Tavern['’]s beta guide/g,"One beta comparison")
    .replace(/Warcraft Tavern['’]s PvE pick/g,"one suggested PvE option")
    .replace(/per Warcraft Tavern/g,"according to community testing")
    .replace(/Wowhead['’]s Forever data/g,"The recorded game data")
    .replace(/Mobalytics lists \+4 seconds/g,"One estimate gives +4 seconds")
    .replace(/Icy Veins lists \+3/g,"Another gives +3")
    .replace(/\bMethod['’]s Forever racial guide/g,"the racial reference")
    .replace(/\bMethod['’]s class and race table/g,"The class and race table")
    .replace(/\bMethod['’]s reported benchmarks/g,"reported benchmarks")
    .replace(/\bMethod['’]s beta account/g,"A beta test")
    .replace(/\bMethod['’]s effect table/g,"the recorded effects")
    .replace(/\bMethod (?=reports|lists|observed)/g,"A community report ")
    .replace(/warcraft\.wiki\.gg/g,"The quest archive")
    .replace(/ForeverDB/g,"The database")
    .replace(/Icy Veins|Mobalytics|Warcraft Tavern|WoW-Professions|Maxroll|The Forever Era|WCLBox|Wowhead/g,"A community reference")
    .replace(/([a-z],? )A community (reference|report)/g,"$1a community $2")
    .replace(/A community report reports/g,"A community account describes")
    .replace(/A community reference['’]s/g,"The recorded")
    .replace(/A community reference’ /g,"The recorded ");
}
