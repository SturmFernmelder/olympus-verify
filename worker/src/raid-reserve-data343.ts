// Privacy copies contain the member's choice. The scope proof is internal.
export function ownReserve343(raw:unknown){
  if(typeof raw!=='string'||raw.length>256)return null;
  let v:unknown;
  try{v=JSON.parse(raw);}catch{return null;}
  if(!Array.isArray(v)||v.length!==6||v[0]!=='reserve343')return null;
  const [,intent,startsAt,cls,itemId,proof]=v;
  if(typeof intent!=='string'||!/^[-\w]{43}$/.test(intent)||!Number.isSafeInteger(startsAt)||startsAt<1||startsAt>253402300799||
    typeof cls!=='string'||!['warrior','paladin','hunter','rogue','priest','shaman','mage','warlock','druid'].includes(cls)||
    !Number.isSafeInteger(itemId)||itemId<1||itemId>9999999||typeof proof!=='string'||!/^[\w-]{43}$/.test(proof))return null;
  return {startsAt:Number(startsAt),className:cls,itemId:Number(itemId)};
}
