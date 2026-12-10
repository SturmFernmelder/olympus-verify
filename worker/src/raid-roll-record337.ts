/** Shared by the Discord receipt and both authenticated account exports. */
export type OwnRaidRoll337={round:number;sample:number;result:number;receipt:string};
export const sampleLimit337=4294967200; // largest multiple of 100 below 2^32
export function ownRaidRoll337(raw:unknown):OwnRaidRoll337|null{
 if(typeof raw!=='string'||raw.length>256)return null;
 let v:unknown;try{v=JSON.parse(raw);}catch{return null;}
 if(!Array.isArray(v)||v.length!==4||v[0]!=='participantRoll337')return null;
 const [,round,sample,receipt]=v;
 if(!Number.isSafeInteger(round)||round<1||round>20||!Number.isSafeInteger(sample)||sample<0||sample>=sampleLimit337||
    typeof receipt!=='string'||!/^[A-Za-z0-9_-]{22}$/.test(receipt))return null;
 return {round,sample,result:1+sample%100,receipt};
}
