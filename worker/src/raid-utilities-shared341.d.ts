declare module '*/static/raid-utilities341.js' {
  export type Tool341 = 'stamp'|'timer'|'dice';
  export const raidTools341: Record<Tool341,{button:string;fields:Array<{key:string;label:string;example:string;max:number}>}>;
  export function calculateRaidTool341(tool:Tool341,input:Record<string,string>,now:number):
    {at:number;absolute:string;relative:string}|{values:number[];total:number;sides:number};
}
