/** Current launch recommendations only. No D1/provider/native writes or role authority. */
import { FLAGSHIP_GUILD_NAME, canonicalOlympusGuildName, isApprovedNativeGuildName } from './guild-affiliation229';
import type { OfficerInvite233 } from './officer-invites233';
import { NATIVE_RANK_SCHEMES, nativeRankScheme } from './native-rank-schemes';
import type { PromotionIntent } from './promotion-intent-directive';
// The owner's .233 live ladder targets supersede the launch draft's historical slots.
export const LAUNCH_OPERATIONS_PROTOCOL229 = 'officer-operations-v234' as const;
export const LAUNCH_ROLE_TTL229 = 60;
// Owner-authorized .274 policy: only a new selected promotion observation may
// remain usable for ten minutes. Discovery, invites, risk and MOTD stay at60s.
export const SELECTED_PROMOTION_TTL274 = 600;
export const LAUNCH_SCAN_TTL229 = 600;
export const LAUNCH_ROLE_PAGE229 = 20;
/** Exact current curated Asmongold ladder; position, administrator and names grant nothing. */
export const KNIGHT_ROLE_IDS229 = Object.freeze([
  '1299841745550311535', '1299841829620945037', '1301930729629814864',
  '1301932500251312138', '1301938975052795966', '1301939231362515026',
  '1301939685316104275', '1301939929995149344', '1301940236695240825',
] as const);
export type KnightState229 = 'knight' | 'non-knight' | 'unknown' | 'absent';
/** This classifier accepts only a fresh server response supplied by its caller, never user claims. */
export function classifyKnightRoles229(roles: unknown): 'knight' | 'non-knight' | 'unknown' {
  if (!Array.isArray(roles) || roles.length > 250 || roles.some(id => typeof id !== 'string' || !/^\d{17,20}$/.test(id)) || new Set(roles).size !== roles.length) return 'unknown';
  return roles.some(id => (KNIGHT_ROLE_IDS229 as readonly string[]).includes(id)) ? 'knight' : 'non-knight';
}
export interface LaunchRosterRow229 {
  name: string; guid: string; currentSlot: number | null; rank: string | null;
  verification: 'verified' | 'unverified' | 'pending' | 'unknown';
  level: number | null; lastOnlineSeconds: number | null;
}
export interface LaunchRosterSource229 {
  snapshotId: number; snapshotAt: number; memberCount: number;
  guild: string; realm: string; scopeHash: string;
  nativeRankTable?: unknown;
}
export function launchMotd229() {
  const short = 'olympus.roachcouncil.com: link Discord, then use /verify-status in Discord. Ask an officer about guild ranks.';
  const bytes = new TextEncoder().encode(short).byteLength;
  if (bytes > 128 || !/^[\x20-\x7e]+$/.test(short)) throw Error('launch_motd_limit');
  const bulletin = [
    'OLYMPUS PRIME is the flagship; OLYMPUS and Olympus I are its aliases.',
    'Link Discord on olympus.roachcouncil.com or ask an Olympus officer. Current Knight-or-higher entitlement is checked from the exact Discord role ladder.',
    'A Knight invite requires a fresh native observation that the same whispering GUID is actually unguilded. Missing or ambiguous guild information is unknown and stays held.',
    'Linked Knights below Veteran are recommended for Veteran. Other verified Initiates are recommended for Member using the current reviewed guild ladder. Each rank step needs a separate confirmed in-game button press. The full current guild rank list, character, guild, realm and your permission are checked again for each step.',
    'Unverified Initiates are shown separately for human space review, longest offline and then lowest level first. Pending and unknown verification stay held. No automatic purge, role grant or rank change is performed.',
  ].join('\n\n');
  return Object.freeze({short, bulletin, characters: short.length, bytes, maxBytes: 128 as const});
}
export interface LaunchPromotion229 { name: string; guid: string; currentSlot: number; targetSlot: number; targetName: 'Veteran' | 'Member'; reason: 'knight-veteran' | 'verified-initiate'; intent?:PromotionIntent; intentToken?:string }
export interface LaunchRisk229 { name: string; guid: string; currentSlot: 9; level: number | null; lastOnlineDays: number | null; reason: 'unverified-initiate'; reviewOnly: true }
export interface LaunchHeld229 { name: string; guid: string; reason: string }
/** Already-at/above Veteran rows cannot produce a promotion; don't spend Discord reads on them. */
export function needsLaunchRole229(row: LaunchRosterRow229,table?:unknown): boolean {
  const scheme=table===undefined?NATIVE_RANK_SCHEMES[0]:nativeRankScheme(table);
  return row.verification === 'verified' && Number.isInteger(row.currentSlot) && row.currentSlot !== null
    && !!scheme && row.currentSlot > scheme.veteran && row.currentSlot <= scheme.initiate && scheme.names[row.currentSlot] === row.rank;
}
export function projectLaunchOperations229(source: LaunchRosterSource229 | null, rows: readonly LaunchRosterRow229[], knightByGuid: ReadonlyMap<string, KnightState229>, at: number, expiresAt: number) {
  return projectOperations229(source, rows, knightByGuid, at, expiresAt, false);
}
export function projectSelectedPromotions274(source: LaunchRosterSource229 | null, rows: readonly LaunchRosterRow229[], knightByGuid: ReadonlyMap<string, KnightState229>, at: number, expiresAt: number) {
  return projectOperations229(source, rows, knightByGuid, at, expiresAt, true);
}
function projectOperations229(source: LaunchRosterSource229 | null, rows: readonly LaunchRosterRow229[], knightByGuid: ReadonlyMap<string, KnightState229>, at: number, expiresAt: number, selectedPromotion: boolean) {
  const heldReasons: string[] = ['native-unguilded-proof-required'];
  const promotions: LaunchPromotion229[] = [], riskBuffer: LaunchRisk229[] = [], held: LaunchHeld229[] = [];
  const scheme=nativeRankScheme(source?.nativeRankTable),observed=scheme?{names:scheme.names}:null;
  const envelope = {
    protocol: LAUNCH_OPERATIONS_PROTOCOL229, fetchedAt: at, expiresAt,
    status: 'held' as 'held' | 'ready' | 'partial',
    snapshotId: source?.snapshotId ?? null, snapshotAt: source?.snapshotAt ?? null, memberCount: source?.memberCount ?? null,
    guild: source?.guild ?? null, canonicalGuild: source ? canonicalOlympusGuildName(source.guild) : null,
    realm: source?.realm ?? null, scopeHash: source?.scopeHash ?? null,
    rankProfile: scheme?.profile ?? null, rankSchemeDigest: scheme?.digest ?? null, rankNames: observed?.names ?? null,
    entitlements: {offset: 0, pageSize: LAUNCH_ROLE_PAGE229, scanned: knightByGuid.size, total: rows.filter(r => r.verification === 'verified').length, unscanned: 0, retryAfterSeconds: null as number | null},
    scan: {id: null as string | null, startedAt: null as number | null, expiresAt: null as number | null},
    pageCursor: null as string | null, nextCursor: null as string | null, invites: [] as OfficerInvite233[], promotions, riskBuffer, held, heldReasons, motd: launchMotd229(),
    actions: {automatic: false, roleGrants: false, removals: false, requiresNativeRecheck: true},
  };
  if (!Number.isSafeInteger(at) || !Number.isSafeInteger(expiresAt) || expiresAt <= at || expiresAt > at + (selectedPromotion ? SELECTED_PROMOTION_TTL274 : LAUNCH_ROLE_TTL229)) heldReasons.push('entitlement-expired');
  if (!source || !Number.isSafeInteger(source.snapshotId) || source.snapshotId < 1 || !Number.isSafeInteger(source.snapshotAt) || source.snapshotAt > at || source.snapshotAt <= at - 600
    || !Number.isSafeInteger(source.memberCount) || source.memberCount < 1 || source.memberCount > 1000 || rows.length !== source.memberCount
    || !isApprovedNativeGuildName(source.guild) || canonicalOlympusGuildName(source.guild) !== FLAGSHIP_GUILD_NAME || !source.realm || source.realm.length > 96 || /[\x00-\x1f\x7f]/.test(source.realm) || !/^[a-f0-9]{16}$/.test(source.scopeHash)) heldReasons.push('native-snapshot-unavailable');
  if(!observed || rows.some(row=>!Number.isInteger(row.currentSlot)||row.currentSlot===null||row.currentSlot<0||row.currentSlot>9||row.rank!==observed.names[row.currentSlot]))heldReasons.push('native-rank-scheme-unconfirmed');
  const names = new Set<string>(), guids = new Set<string>();
  for (const row of rows) {
    const name = typeof row.name === 'string' ? row.name.toLowerCase() : '';
    if (!name || row.name.length > 96 || /[\x00-\x1f\x7f]/.test(row.name) || !/^Player-\d{1,6}-[0-9A-Fa-f]{4,16}$/.test(row.guid) || names.has(name) || guids.has(row.guid)) heldReasons.push('native-identity-ambiguous');
    names.add(name); guids.add(row.guid);
  }
  if (heldReasons.length > 1 || !scheme) return envelope;
  for (const row of rows) {
    const slot = row.currentSlot, identity = {name: row.name, guid: row.guid};
    if (!Number.isInteger(slot) || slot === null || slot < 0 || slot > 9 || scheme.names[slot] !== row.rank) { held.push({...identity, reason: 'native-rank-unconfirmed'}); continue; }
    if (row.verification === 'pending' || row.verification === 'unknown') { held.push({...identity, reason: row.verification === 'pending' ? 'pending-verification' : 'verification-unknown'}); continue; }
    if (row.verification === 'unverified') {
      if (!selectedPromotion && slot === 9 && row.rank === 'Initiate') riskBuffer.push({...identity, currentSlot: 9, level: Number.isInteger(row.level) && row.level! >= 1 && row.level! <= 255 ? row.level : null, lastOnlineDays: typeof row.lastOnlineSeconds === 'number' && Number.isFinite(row.lastOnlineSeconds) && row.lastOnlineSeconds > 0 && row.lastOnlineSeconds <= 10 * 366 * 86400 ? row.lastOnlineSeconds / 86400 : null, reason: 'unverified-initiate', reviewOnly: true});
      continue;
    }
    if (slot <= scheme.veteran) continue;
    const knight = knightByGuid.get(row.guid) ?? 'unknown';
    if (knight === 'absent') { held.push({...identity, reason: 'not-in-discord-server'}); continue; }
    if (knight === 'unknown') { held.push({...identity, reason: 'discord-entitlement-unknown'}); continue; }
    if (knight === 'knight' && slot > scheme.veteran) promotions.push({...identity, currentSlot: slot, targetSlot: scheme.veteran, targetName: 'Veteran', reason: 'knight-veteran'});
    else if (knight === 'non-knight' && slot === scheme.initiate && row.rank === 'Initiate') promotions.push({...identity, currentSlot: slot, targetSlot: scheme.member, targetName: 'Member', reason: 'verified-initiate'});
  }
  promotions.sort((a, b) => a.targetSlot - b.targetSlot || a.name.localeCompare(b.name, 'en'));
  riskBuffer.sort((a, b) => (b.lastOnlineDays ?? -1) - (a.lastOnlineDays ?? -1) || (a.level ?? Infinity) - (b.level ?? Infinity) || a.name.localeCompare(b.name, 'en'));
  envelope.entitlements.unscanned = held.filter(r => r.reason === 'discord-entitlement-unknown').length;
  envelope.status = envelope.entitlements.unscanned ? 'partial' : 'ready';
  return envelope;
}

/** New discovery purpose only. Selected234 and its rank authority stay unchanged. */
export const DISCOVERY_OPERATIONS_PROTOCOL235 = 'officer-operations-v235' as const;
export type DiscoveryRankHold235 = 'directive-rank-policy-held' | 'native-rank-scheme-unconfirmed';
export function projectRankHeldDiscovery235(source:LaunchRosterSource229|null,rows:readonly LaunchRosterRow229[],at:number,expiresAt:number,reason:DiscoveryRankHold235){
  const prior=projectLaunchOperations229(source,rows,new Map(),at,expiresAt);
  const invalid=prior.heldReasons.filter(value=>value!=='native-unguilded-proof-required'&&value!=='native-rank-scheme-unconfirmed');
  const allowed=reason==='directive-rank-policy-held'||reason==='native-rank-scheme-unconfirmed';
  return {...prior,protocol:DISCOVERY_OPERATIONS_PROTOCOL235,status:(!invalid.length&&allowed?'partial':'held') as 'partial'|'held',
    rankProfile:null,rankSchemeDigest:null,rankNames:null,
    promotions:[] as LaunchPromotion229[],riskBuffer:[] as LaunchRisk229[],
    held:!invalid.length&&allowed?rows.map(row=>({guid:row.guid,name:row.name,reason})):[] as LaunchHeld229[],
    heldReasons:[...invalid,...(allowed?[reason]:['discovery-rank-hold-invalid']),'native-unguilded-proof-required']};
}
