import { reply, rest } from './discord';
import type { Env } from './env';
import { ASMONGOLD_ID, OLYMPUS_FOREVER_ID, validForeverInstall } from './forever-discord';

const pageSize = 1000;
const maxRequests = 40;
const snowflake = /^[1-9][0-9]{0,19}$/;
type BanRow = { user?: { id?: unknown } };
type Access = (env: Env, actor: string) => Promise<boolean>;

/** Reasons, usernames and account identifiers never enter an inventory receipt. */
export async function inventoryPanel(env: Env, actor: string, access: Access): Promise<Response> {
  if (!validForeverInstall(env) || !await access(env, actor)) return reply('Ban Members is required in both servers.');
  let remaining = maxRequests;
  async function read(guild: string): Promise<string[]> {
    const ids: string[] = [];
    let after: string | undefined;
    for (;;) {
      if (remaining-- <= 0) throw Error('inventory_limit');
      const rows = await rest<BanRow[]>(env, 'GET', `/guilds/${guild}/bans?limit=${pageSize}${after ? '&after='+after : ''}`, undefined, 1);
      if (!Array.isArray(rows) || rows.length > pageSize) throw Error('inventory_invalid');
      for (const row of rows) {
        const id = row?.user?.id;
        if (typeof id !== 'string' || !snowflake.test(id) || BigInt(id)>18446744073709551615n ||
            (after && BigInt(id) <= BigInt(after))) throw Error('inventory_invalid');
        ids.push(id);
        after = id;
      }
      if (rows.length === 0) return ids;
    }
  }

  try {
    const readPair = () => Promise.all([read(ASMONGOLD_ID), read(OLYMPUS_FOREVER_ID)]);
    const [firstA, firstF] = await readPair();
    const [secondA, secondF] = await readPair();
    const equal = (a:string[],b:string[]) => a.length === b.length && a.every((id,index)=>id === b[index]);
    if (!equal(firstA,secondA) || !equal(firstF,secondF)) return reply('The ban lists changed between reads. Run the comparison again for current totals.');
    if (!await access(env,actor)) return reply('Ban Members is required in both servers.');
    const forever = new Set(secondF);
    const shared = secondA.filter(id=>forever.has(id)).length;
    return reply([
      '**Complete ban comparison**',
      `Asmongold only: **${secondA.length-shared}**`,
      `Olympus Forever only: **${secondF.length-shared}**`,
      `Banned in both: **${shared}**`,
      `Checked <t:${Math.floor(Date.now()/1000)}:f>. Two complete reads of both servers matched.`
    ].join('\n'), {components:[{type:1,components:[{type:2,style:2,label:'Inspect individual accounts',custom_id:'primeapp:bans:page:0'}]}]});
  } catch {
    return reply('A complete comparison could not be confirmed within this request. Inspect individual pages or use the private paginated audit.');
  }
}
