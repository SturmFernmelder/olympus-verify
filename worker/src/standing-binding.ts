/** Binds one verified character and account to one native snapshot for private standing reads. */
import type { Env } from './env';

export interface StandingBindingRow {
  snapshotId: number; snapshotAt: number; nativeNameKey: string; guid: string | null;
  discordId: string | null; boundAt: unknown; verifiedAt: unknown; linkSource: string | null;
  privacyGeneration: string | null; privacyRevision: number | null;
}

export function captureStandingBindings(env: Env, guild: string, realm: string) {
  const token = env.DISCORD_BOT_TOKEN, server = env.SITE_GUILD_ID;
  if (!token || typeof server !== 'string' || !/^\d{17,20}$/.test(server)) return null;
  const encoder = new TextEncoder();
  const key = crypto.subtle.importKey('raw',encoder.encode(token),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  function payload(row: StandingBindingRow) {
    if (!row.guid || !row.nativeNameKey || !row.discordId || !/^\d{17,20}$/.test(row.discordId)) return undefined;
    const data = ['olympus-private-standing-binding',1,server,guild,realm,row.snapshotId,row.snapshotAt,
      row.nativeNameKey,row.guid,row.discordId,row.boundAt,row.verifiedAt,row.linkSource,row.privacyGeneration,row.privacyRevision];
    return encoder.encode(JSON.stringify(data));
  }
  return {
    current: () => env.DISCORD_BOT_TOKEN === token && env.SITE_GUILD_ID === server,
    async witness(row: StandingBindingRow): Promise<string | undefined> {
      const data = payload(row);
      if (!data) return undefined;
      const signature = await crypto.subtle.sign('HMAC',await key,data);
      return Array.from(new Uint8Array(signature), n => n.toString(16).padStart(2,'0')).join('');
    },
    async matches(row: StandingBindingRow, signature: string): Promise<boolean> {
      const data = payload(row);
      if (!data || !/^[0-9a-f]{64}$/.test(signature)) return false;
      const bytes = Uint8Array.from(signature.match(/../g)!, pair => parseInt(pair,16));
      return crypto.subtle.verify('HMAC',await key,bytes,data);
    }
  };
}
