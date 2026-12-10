import {consumeAddressRateLimit280} from './soft-rate-limit280';
import {formErrorResponse280} from './policy-form-core';
/** Fresh identify-only privacy access (owner takeover, 2026-10-10). No membership or ordinary session authority. */
import {privacyAccountIncarnation,privacyAccountIncarnationLiteralFenceSql} from './privacy-serving-authority';
import type { Env } from './env';
import { accountDataCoverageHtml } from './privacy-account-coverage';
import { PRIVACY_ALL_HISTORY_COLLECTIONS, type PrivacyHistoryCollection } from './privacy-access-history';
import { API, credentialFetch } from './discord';
import { b64u, sign, siteHost, rateLimited } from './site-core';
import { htmlResponse, policyHeaders } from './policy-render';
import { FormError, readForm, hidden, formNonce, formCookie, formToken, requireFormToken } from './policy-form-core';
import { discardPrivacyProvider, fetchPrivacyProvider, readPrivacyProviderJson, PRIVACY_PROVIDER_DEADLINE_MS } from './privacy-provider-body';

export const PRIVACY_ACCESS_COOKIE='__Host-olg_privacy_access';
export const PRIVACY_ACCESS_FLOW_COOKIE='__Host-olg_privacy_access_flow';
export const PRIVACY_ACCESS_SECONDS=720;
export const PRIVACY_ACCESS_NOW="CAST(strftime('%s','now') AS INTEGER)";
const TOKEN=/^[A-Za-z0-9_-]{43}$/,HEX32=/^[0-9a-f]{32}$/,HEX64=/^[0-9a-f]{64}$/,ID=/^\d{17,20}$/;
export type PrivacyAccessPurpose='own_export'|'own_erasure';
export type PrivacyAccessCapture={subject:string;generation:string|null;state:'active'|'retiring'|'retired'|null;revision:number|null};
export type PrivacyAccessGrant=PrivacyAccessCapture&{sessionHash:string;purpose:PrivacyAccessPurpose;grantId:string;csrfHash:string;createdAt:number;expiresAt:number;consumedAt:number|null;erasureOperation:string|null;targetSitePresent:0|1;targetAccountIncarnation:string|null};
const random=()=>b64u(crypto.getRandomValues(new Uint8Array(32)));
export const privacyAccessRandomId=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function privacyAccessHash(value:string):Promise<string>{return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
const browserCookie=(name:string,value:string,age:number)=>`${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
function cookieValue(request:Request,name:string):string|null{
 const hits=(request.headers.get('Cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
 const value=hits.length===1?hits[0]!.slice(name.length+1):'';return TOKEN.test(value)?value:null;
}
function origin(env:Env,request:Request):string{
 const url=new URL(request.url),host=siteHost(env);
 if(!host||url.protocol!=='https:'||url.hostname!==host||url.port)throw new FormError('privacy_origin_refused',403);
 return url.origin;
}
function validCapture(c:PrivacyAccessCapture):boolean{
 return ID.test(c.subject)&&(c.generation===null?c.state===null&&c.revision===null:HEX32.test(c.generation)&&['active','retiring','retired'].includes(c.state??'')&&Number.isSafeInteger(c.revision)&&c.revision!>=0);
}
/** Compile-time columns/parameter positions. Captured absence never adopts an account created during an await. */
export const PRIVACY_ACCESS_CAPTURE_SQL=`(CASE WHEN ?2 IS NULL THEN NOT EXISTS(SELECT 1 FROM privacy_subjects WHERE subject_id=?1)
 ELSE EXISTS(SELECT 1 FROM privacy_subjects WHERE subject_id=?1 AND generation=?2 AND state=?3 AND revision=?4) END)`;
const captureValues=(c:PrivacyAccessCapture)=>[c.subject,c.generation,c.state,c.revision];
async function captureSubject(env:Env,subject:string):Promise<PrivacyAccessCapture>{
 const row=await env.DB.prepare('SELECT generation,state,revision FROM privacy_subjects WHERE subject_id=?1').bind(subject).first<{generation:string;state:PrivacyAccessCapture['state'];revision:number}>();
 const capture=Object.freeze({subject,generation:row?.generation??null,state:row?.state??null,revision:row?.revision??null});
 if(!validCapture(capture))throw new FormError('privacy_authority_refused',503);return capture;
}
const csrfFor=(env:Env,rawCookie:string,purpose:PrivacyAccessPurpose)=>sign(env.COOKIE_SECRET,'privacy-access-form-v1',JSON.stringify([rawCookie,purpose]));
// Closed support markers identify the failed step without retaining or reflecting
// provider errors, response bodies, callback URLs or any identity/credential.
const CALLBACK_SUPPORT = new Map<string,string>([
 ['identity_exchange_transport_unconfirmed','PA-T1'],['identity_exchange_unconfirmed','PA-T2'],
 ['identity_exchange_body_unconfirmed','PA-T3'],['identity_exchange_refused','PA-T4'],
 ['identity_exchange_type_refused','PA-T5'],['identity_exchange_scope_refused','PA-T6'],
 ['identity_scope_nonstring_refused','PA-T6A'],['identity_scope_empty_refused','PA-T6B'],
 ['identity_scope_identify_format_refused','PA-T6C'],['identity_scope_broader_refused','PA-T6D'],
 ['identity_scope_missing_identify_refused','PA-T6E'],
 ['identity_scope_known_role_refused','PA-T6F'],['identity_scope_known_member_role_refused','PA-T6G'],
 ['identity_scope_known_guild_refused','PA-T6H'],['identity_scope_known_member_guild_refused','PA-T6J'],
 ['identity_scope_known_role_guild_refused','PA-T6K'],['identity_scope_known_member_role_guild_refused','PA-T6L'],
  ['identity_scope_known_email_refused','PA-T6M'],
  ['identity_scope_duplicate_refused','PA-T6N'],['identity_scope_known_combination_refused','PA-T6P'],
 ['identity_read_transport_unconfirmed','PA-I1'],['identity_read_unconfirmed','PA-I2'],
 ['identity_read_body_unconfirmed','PA-I3'],['identity_read_refused','PA-I4'],
 ['identity_subject_unconfirmed','PA-S1'],['identity_grant_material_unconfirmed','PA-G1'],
 ['identity_grant_batch_unconfirmed','PA-G2'],['identity_capture_unconfirmed','PA-G3'],
]);
// Diagnostic dictionary only: Discord's public API OAuth table plus the Social SDK
// scopes page (reviewed 2026-10-10). Membership never authorizes a permission.
// https://docs.discord.com/developers/topics/oauth2#oauth2-scopes
// https://docs.discord.com/developers/discord-social-sdk/core-concepts/oauth2-scopes
const PUBLIC_DISCORD_SCOPE_NAMES=Object.freeze([
 'activities.read','activities.write','applications.builds.read','applications.builds.upload',
 'applications.commands','applications.commands.update','applications.commands.permissions.update',
 'applications.entitlements','applications.store.update','bot','connections','dm_channels.read',
 'email','gdm.join','guilds','guilds.join','guilds.members.read','identify','identify.premium',
 'messages.read','relationships.read','role_connections.write','rpc','rpc.activities.write',
 'rpc.notifications.read','rpc.voice.read','rpc.voice.write','voice','webhook.incoming',
 'openid','sdk.social_layer_presence','sdk.social_layer',
]);
type ScopeDiagnostic=Readonly<{known:string;repeatedKnown:string;unknown:boolean;repeatedUnknown:boolean;duplicate:boolean}>;
const scopeDiagnostics=new WeakMap<FormError,Readonly<{request:Request;diagnostic:ScopeDiagnostic}>>();
function scopeDiagnostic(scope:unknown):ScopeDiagnostic|null{
 if(typeof scope!=='string'||!/^[\x21\x23-\x5B\x5D-\x7E]+(?: [\x21\x23-\x5B\x5D-\x7E]+)*(?![\s\S])/.test(scope))return null;
 const seen=new Set<string>(),repeatedKnown=new Set<string>();let known=0,unknown=false,repeatedUnknown=false,duplicate=false;
 for(const token of scope.split(' ')){
  const index=PUBLIC_DISCORD_SCOPE_NAMES.indexOf(token);
  if(seen.has(token)){duplicate=true;if(index<0)repeatedUnknown=true;else repeatedKnown.add(token);}
  else{seen.add(token);if(index<0)unknown=true;else known+=2**index;}
 }
 // Arithmetic keeps bit31 unsigned; both masks are bounded public enum membership,
 // not digests, token counts, ordering or a representation of an unknown name.
 const repeated=[...repeatedKnown].reduce((mask,name)=>mask+2**PUBLIC_DISCORD_SCOPE_NAMES.indexOf(name),0);
 return Object.freeze({known:known.toString(16).padStart(8,'0'),repeatedKnown:repeated.toString(16).padStart(8,'0'),unknown,repeatedUnknown,duplicate});
}
function refusedScope(request:Request,scope:unknown):FormError{
 const diagnostic=scopeDiagnostic(scope),error=new FormError(scopeRefusal(scope,diagnostic),503);
 // This call is reached only after the original browser/state was consumed. Retain
 // no provider value, and expose metadata only once to that exact request's page.
 if(diagnostic)scopeDiagnostics.set(error,Object.freeze({request,diagnostic}));return error;
}
function scopeSupport(request:Request,error:unknown):Readonly<{attributes:string;body:string}>|null{
 if(!(error instanceof FormError)||new URL(request.url).pathname!=='/privacy/callback')return null;
 const bound=scopeDiagnostics.get(error);if(!bound||bound.request!==request)return null;
 scopeDiagnostics.delete(error);const d=bound.diagnostic,mask=parseInt(d.known,16);
 const labels=PUBLIC_DISCORD_SCOPE_NAMES.filter((_,i)=>Math.floor(mask/2**i)%2===1);
 const attributes=` data-privacy-scope-schema="discord-public-scope-v1" data-privacy-scope-known="${d.known}" data-privacy-scope-repeated-known="${d.repeatedKnown}" data-privacy-scope-unknown="${d.unknown}" data-privacy-scope-repeated-unknown="${d.repeatedUnknown}"`;
 // Every label comes from the closed source dictionary, never the provider string.
 const body='<p>Support details: '+(d.duplicate?'Repeated permission entries. ':'Unique permission entries. ')+(d.unknown?'An unrecognized permission is present. ':'Only recognized permission labels are present. ')+'These details do not grant access.</p><p>Recognized permission labels: '+(labels.join(', ')||'none')+'.</p>';
 return Object.freeze({attributes,body});
}
async function callbackStep<T>(reason:string,work:()=>Promise<T>):Promise<T>{
 try{return await work();}catch{throw new FormError(reason,503);}
}
/** Scope grammar classifies only an already refused value (.140); it never admits one. */
function scopeRefusal(scope:unknown,diagnostic:ScopeDiagnostic|null):string{
 if(typeof scope!=='string')return 'identity_scope_nonstring_refused';
 if(scope.length===0)return 'identity_scope_empty_refused';
 // Only ASCII spaces around/repeating the exact token receive this category.
 // Tabs, newlines and Unicode whitespace remain malformed, never normalized.
 if(/^ *(?:identify +)*identify *(?![\s\S])/.test(scope))return 'identity_scope_identify_format_refused';
 // RFC 6749 §3.3 excludes quote/backslash and uses one ASCII SP separator.
 // The absolute end assertion also excludes JavaScript's final-newline match.
 if(!/^[\x21\x23-\x5B\x5D-\x7E]+(?: [\x21\x23-\x5B\x5D-\x7E]+)*(?![\s\S])/.test(scope))return 'identity_exchange_scope_refused';
 // Reject-only diagnostics: these exact unique permission sets do not gain admission.
 // guilds/email are known permission names, not a claim that this app requested them.
 const tokens=scope.split(' ');
 if(new Set(tokens).size===tokens.length){
  switch([...tokens].sort().join(' ')){
   case 'identify role_connections.write':return 'identity_scope_known_role_refused';
   case 'guilds.members.read identify role_connections.write':return 'identity_scope_known_member_role_refused';
   case 'guilds identify':return 'identity_scope_known_guild_refused';
   case 'guilds guilds.members.read identify':return 'identity_scope_known_member_guild_refused';
   case 'guilds identify role_connections.write':return 'identity_scope_known_role_guild_refused';
   case 'guilds guilds.members.read identify role_connections.write':return 'identity_scope_known_member_role_guild_refused';
   case 'email identify':return 'identity_scope_known_email_refused';
  }
 }
  if(!tokens.includes('identify'))return 'identity_scope_missing_identify_refused';
  if(diagnostic?.duplicate)return 'identity_scope_duplicate_refused';
  return diagnostic?.unknown?'identity_scope_broader_refused':'identity_scope_known_combination_refused';
}

/** Two statements, each deleting at most 100 original expired rows. Composed with the counted retention job. */
export function privacyAccessPurgeStatements(env:Env):D1PreparedStatement[]{return [
 env.DB.prepare(`DELETE FROM privacy_access_oauth WHERE state_hash IN(SELECT state_hash FROM privacy_access_oauth WHERE expires_at<=${PRIVACY_ACCESS_NOW} ORDER BY expires_at,state_hash LIMIT 100)`),
 env.DB.prepare(`DELETE FROM privacy_access_grants WHERE rowid IN(SELECT a.rowid FROM privacy_access_grants a WHERE a.expires_at<=${PRIVACY_ACCESS_NOW} AND NOT(a.purpose='own_erasure' AND a.consumed_at IS NOT NULL AND EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.operation_id=a.grant_id AND j.subject_id=a.subject_id AND j.original_session_version=0 AND j.original_session_expires=a.expires_at AND (a.subject_generation IS NULL OR a.subject_generation=j.subject_generation) AND j.state IN('waiting_role','held','erasing') AND j.retain_until>${PRIVACY_ACCESS_NOW})) ORDER BY expires_at,session_hash,purpose LIMIT 100)`),
 ];}
export async function beginPrivacyAccess(request:Request,env:Env):Promise<Response>{
 const base=origin(env,request),u=new URL(request.url);
 if(request.method!=='POST'||u.pathname!=='/privacy/signin'||u.search)throw new FormError('invalid_identity_flow');
 if(!env.DISCORD_APP_ID||!env.DISCORD_CLIENT_SECRET||!env.COOKIE_SECRET)throw new FormError('privacy_unavailable',503);
 const form=await readForm(request,['csrf']);
 await requireFormToken(env,request,form.csrf??'','privacy-signin');
 const limit=await consumeAddressRateLimit280('privacy-access',request.headers.get('CF-Connecting-IP')??'',10,60);
 if(limit.limited)throw new FormError('slow_down',429,limit.retryAfterSeconds);
 const state=random(),browser=random(),stateHash=await privacyAccessHash(state),browserHash=await privacyAccessHash(browser);
 await env.DB.batch(privacyAccessPurgeStatements(env));
 const result=await env.DB.prepare(`INSERT INTO privacy_access_oauth(state_hash,browser_hash,purpose,created_at,expires_at)
 SELECT ?1,?2,'privacy_identify',${PRIVACY_ACCESS_NOW},${PRIVACY_ACCESS_NOW}+300
 WHERE (SELECT COUNT(*) FROM privacy_access_oauth WHERE expires_at>${PRIVACY_ACCESS_NOW})<1000`).bind(stateHash,browserHash).run();
 if(result.meta.changes!==1)throw new FormError('privacy_busy',503);
 const authorize=new URL('https://discord.com/oauth2/authorize');
 authorize.searchParams.set('client_id',env.DISCORD_APP_ID);authorize.searchParams.set('response_type','code');
 authorize.searchParams.set('redirect_uri',base+'/privacy/callback');authorize.searchParams.set('scope','identify');
 authorize.searchParams.set('state',state);authorize.searchParams.set('prompt','consent');
 const h=policyHeaders();h.set('Location',authorize.href);h.append('Set-Cookie',browserCookie(PRIVACY_ACCESS_FLOW_COOKIE,browser,300));
 return new Response(null,{status:303,headers:h});
}
/** A closed returned capability set, not a dictionary-based superset admission. */
function closedFourPrivacyScope(scope:unknown):boolean{
 if(typeof scope!=='string')return false;
 const tokens=scope.split(' ');
 return tokens.length===4&&new Set(tokens).size===4&&tokens.every(token=>['connections','guilds.members.read','identify','role_connections.write'].includes(token));
}
/** Callback state is consumed before any exchange. A spent callback cannot repeat a provider call. */
export async function finishPrivacyAccess(request:Request,env:Env):Promise<Response>{
 const base=origin(env,request),u=new URL(request.url),params=u.searchParams;
 if(!env.DISCORD_APP_ID||!env.DISCORD_CLIENT_SECRET||!env.COOKIE_SECRET)throw new FormError('privacy_unavailable',503);
 // Discord's real authorization response supplies RFC 9207's issuer. Compare the
 // decoded value exactly before consuming state or exchanging a code; never derive
 // a token endpoint from it. This lane accepts only our fixed Discord issuer.
 if(request.method!=='GET'||u.pathname!=='/privacy/callback'||[...params.keys()].some(k=>!['state','code','error','iss'].includes(k)||params.getAll(k).length!==1)||params.get('iss')!=='https://discord.com')throw new FormError('invalid_identity_callback');
 const state=params.get('state')??'',code=params.get('code')??'',browser=cookieValue(request,PRIVACY_ACCESS_FLOW_COOKIE);
 if(!TOKEN.test(state)||!browser||!/^[A-Za-z0-9_-]{1,256}$/.test(code)||params.has('error'))throw new FormError('invalid_identity_callback');
 const stateHash=await privacyAccessHash(state),browserHash=await privacyAccessHash(browser);
 const flow=await env.DB.prepare(`UPDATE privacy_access_oauth SET consumed_at=${PRIVACY_ACCESS_NOW}
 WHERE state_hash=?1 AND browser_hash=?2 AND purpose='privacy_identify' AND consumed_at IS NULL AND expires_at>${PRIVACY_ACCESS_NOW}
 RETURNING expires_at`).bind(stateHash,browserHash).first<{expires_at:number}>();
 if(!flow)throw new FormError('identity_state_expired',403);
 const controller=new AbortController(),until=Date.now()+PRIVACY_PROVIDER_DEADLINE_MS;
 const exchange=await callbackStep('identity_exchange_transport_unconfirmed',()=>fetchPrivacyProvider(credentialFetch('https://discord.com/api/oauth2/token',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/x-www-form-urlencoded'},
 body:new URLSearchParams({client_id:env.DISCORD_APP_ID,client_secret:env.DISCORD_CLIENT_SECRET,grant_type:'authorization_code',code,redirect_uri:base+'/privacy/callback'})}),until,controller));
 if(!exchange.ok){discardPrivacyProvider(exchange);throw new FormError('identity_exchange_unconfirmed',503);}
 const tokenResult=await callbackStep('identity_exchange_body_unconfirmed',()=>readPrivacyProviderJson(exchange,until,controller));
 if(!tokenResult||typeof tokenResult!=='object'||Array.isArray(tokenResult))throw new FormError('identity_exchange_refused',503);
 const t=tokenResult as {access_token?:unknown;token_type?:unknown;scope?:unknown};
 if(typeof t.access_token!=='string'||t.access_token.length<1||t.access_token.length>2048)throw new FormError('identity_exchange_refused',503);
 // RFC 6749 §5.1: token_type is case-insensitive; an omitted scope means the
 // original requested scope. Every flow in this lane requests only identify.
 if(typeof t.token_type!=='string'||t.token_type.toLowerCase()!=='bearer')throw new FormError('identity_exchange_type_refused',503);
 // Closed compatibility: retain .142's exact pair and accept only the four
 // unique permissions established by .144's safe diagnostic (2026-10-10).
 // All extra capabilities are unused; the token is not downscoped. Exact literal
 // tokens/separators refuse subsets, additions, duplicates and normalization.
 if(Object.hasOwn(t,'scope')&&t.scope!=='identify'&&t.scope!=='identify guilds.members.read'&&t.scope!=='guilds.members.read identify'&&!closedFourPrivacyScope(t.scope))throw refusedScope(request,t.scope);
 const response=await callbackStep('identity_read_transport_unconfirmed',()=>fetchPrivacyProvider(credentialFetch(API+'/users/@me',{signal:controller.signal,headers:{Authorization:'Bearer '+t.access_token}}),until,controller));
 if(!response.ok){discardPrivacyProvider(response);throw new FormError('identity_read_unconfirmed',503);}
 const identity=await callbackStep('identity_read_body_unconfirmed',()=>readPrivacyProviderJson(response,until,controller));
 if(!identity||typeof identity!=='object'||Array.isArray(identity)||typeof (identity as {id?:unknown}).id!=='string'||!ID.test((identity as {id:string}).id))throw new FormError('identity_read_refused',503);
 const captured=await callbackStep('identity_subject_unconfirmed',()=>captureSubject(env,(identity as {id:string}).id));
 const session=random();
 const [sessionHash,exportCsrf,eraseCsrf]=await callbackStep('identity_grant_material_unconfirmed',async()=>[
  await privacyAccessHash(session),await privacyAccessHash(await csrfFor(env,session,'own_export')),await privacyAccessHash(await csrfFor(env,session,'own_erasure')),
 ] as const);
 const guard=env.DB.prepare(`SELECT CASE WHEN ${PRIVACY_ACCESS_CAPTURE_SQL}
 AND EXISTS(SELECT 1 FROM privacy_access_oauth WHERE state_hash=?5 AND browser_hash=?6 AND purpose='privacy_identify' AND consumed_at IS NOT NULL AND expires_at=?7 AND expires_at>${PRIVACY_ACCESS_NOW})
 AND (SELECT COUNT(*) FROM privacy_access_grants WHERE expires_at>${PRIVACY_ACCESS_NOW})<2000
 THEN 1 ELSE json_extract('privacy_identity_capture_refused','$') END AS admitted`).bind(...captureValues(captured),stateHash,browserHash,flow.expires_at);
 const insert=(purpose:PrivacyAccessPurpose,csrfHash:string)=>env.DB.prepare(`INSERT INTO privacy_access_grants(session_hash,purpose,grant_id,csrf_hash,subject_id,subject_generation,state,revision,created_at,expires_at)
 VALUES(?1,?2,?3,?4,?5,?6,?7,?8,${PRIVACY_ACCESS_NOW},${PRIVACY_ACCESS_NOW}+720)`).bind(sessionHash,purpose,privacyAccessRandomId(),csrfHash,...captureValues(captured));
 const result=await callbackStep('identity_grant_batch_unconfirmed',()=>env.DB.batch([guard,insert('own_export',exportCsrf),insert('own_erasure',eraseCsrf),env.DB.prepare(`SELECT CASE WHEN ${PRIVACY_ACCESS_CAPTURE_SQL}
 AND EXISTS(SELECT 1 FROM privacy_access_oauth WHERE state_hash=?5 AND browser_hash=?6 AND purpose='privacy_identify' AND consumed_at IS NOT NULL AND expires_at=?7 AND expires_at>${PRIVACY_ACCESS_NOW})
 AND (SELECT COUNT(*) FROM privacy_access_grants WHERE session_hash=?8 AND subject_id=?1 AND subject_generation IS ?2 AND state IS ?3 AND revision IS ?4 AND consumed_at IS NULL AND expires_at>${PRIVACY_ACCESS_NOW})=2
 THEN 1 ELSE json_extract('privacy_grants_unconfirmed','$') END AS admitted`).bind(...captureValues(captured),stateHash,browserHash,flow.expires_at,sessionHash)]));
 if(result.length!==4||(result[0]?.results[0] as {admitted?:number}|undefined)?.admitted!==1||(result[3]?.results[0] as {admitted?:number}|undefined)?.admitted!==1)throw new FormError('identity_capture_unconfirmed',503);
 const h=policyHeaders();h.set('Location','/privacy/access');h.append('Set-Cookie',browserCookie(PRIVACY_ACCESS_FLOW_COOKIE,'',0));h.append('Set-Cookie',browserCookie(PRIVACY_ACCESS_COOKIE,session,720));
 return new Response(null,{status:303,headers:h});
}
/** Identity-only target evidence from this grant read; no cookie fallback, generic tuple branding or late n lookup. */
export function privacyAccessTargetBirthSql(g:PrivacyAccessGrant,id:string):string{
 const presence=Object.getOwnPropertyDescriptor(g,'targetSitePresent'),birth=Object.getOwnPropertyDescriptor(g,'targetAccountIncarnation');if(!presence||!birth||!Object.hasOwn(presence,'value')||!Object.hasOwn(birth,'value'))throw new FormError('privacy_grant_target_held',503);
 if(presence.value===0&&birth.value===null)return `NOT EXISTS(SELECT 1 FROM site_users WHERE discord_id=${id})`;
 if(presence.value!==1)throw new FormError('privacy_grant_target_held',503);const n=privacyAccountIncarnation(birth.value);return `EXISTS(SELECT 1 FROM site_users WHERE discord_id=${id} AND ${privacyAccountIncarnationLiteralFenceSql('account_incarnation',n)})`;
}
export async function readPrivacyAccessGrant(request:Request,env:Env,purpose:PrivacyAccessPurpose):Promise<PrivacyAccessGrant|null>{
 origin(env,request);const session=cookieValue(request,PRIVACY_ACCESS_COOKIE);if(!session)return null;
 const nativeRow=await env.DB.prepare(`SELECT session_hash AS sessionHash,purpose,grant_id AS grantId,csrf_hash AS csrfHash,subject_id AS subject,
 subject_generation AS generation,state,revision,created_at AS createdAt,expires_at AS expiresAt,consumed_at AS consumedAt,erasure_operation AS erasureOperation,EXISTS(SELECT 1 FROM site_users u WHERE u.discord_id=a.subject_id) AS targetSitePresent,(SELECT account_incarnation FROM site_users u WHERE u.discord_id=a.subject_id) AS targetAccountIncarnation
 FROM privacy_access_grants a WHERE session_hash=?1 AND purpose=?2 AND expires_at>${PRIVACY_ACCESS_NOW}`).bind(await privacyAccessHash(session),purpose).first<PrivacyAccessGrant>();
 if(!nativeRow)return null;
 const keys=['subject','generation','state','revision','sessionHash','purpose','grantId','csrfHash','createdAt','expiresAt','consumedAt','erasureOperation','targetSitePresent','targetAccountIncarnation'] as const,copy:Record<string,unknown>={};for(const k of keys){const d=Object.getOwnPropertyDescriptor(nativeRow,k);if(!d||!Object.hasOwn(d,'value')||d.get||d.set)throw new FormError('privacy_grant_refused',503);copy[k]=d.value;}const row=Object.freeze(copy) as unknown as PrivacyAccessGrant;
 if(!validCapture(row)||row.purpose!==purpose||!HEX64.test(row.sessionHash)||!HEX32.test(row.grantId)||!HEX64.test(row.csrfHash)||!Number.isSafeInteger(row.createdAt)||row.expiresAt!==row.createdAt+720||row.consumedAt!==null&&!Number.isSafeInteger(row.consumedAt)||row.erasureOperation!==null&&!HEX32.test(row.erasureOperation))throw new FormError('privacy_grant_refused',503);
 privacyAccessTargetBirthSql(row,'subject_id');return row;
}
/** Native atomic action guard and consume are composed with the payload, never executed on their own. */
export function privacyAccessActionStatements(env:Env,g:PrivacyAccessGrant):D1PreparedStatement[]{
 if(!validCapture(g)||!HEX64.test(g.sessionHash)||!HEX32.test(g.grantId)||!HEX64.test(g.csrfHash)||!['own_export','own_erasure'].includes(g.purpose)||g.expiresAt!==g.createdAt+720||g.consumedAt!==null)throw new FormError('privacy_grant_refused',403);
 return [env.DB.prepare(`SELECT CASE WHEN ${PRIVACY_ACCESS_CAPTURE_SQL} AND ${privacyAccessTargetBirthSql(g,'?1')} AND EXISTS(SELECT 1 FROM privacy_access_grants
 WHERE session_hash=?5 AND purpose=?6 AND grant_id=?7 AND csrf_hash=?8 AND subject_id=?1 AND subject_generation IS ?2 AND state IS ?3 AND revision IS ?4
 AND created_at=?9 AND expires_at=?10 AND expires_at>${PRIVACY_ACCESS_NOW} AND consumed_at IS NULL)
 THEN 1 ELSE json_extract('privacy_access_action_refused','$') END AS admitted`).bind(...captureValues(g),g.sessionHash,g.purpose,g.grantId,g.csrfHash,g.createdAt,g.expiresAt),
 env.DB.prepare(`UPDATE privacy_access_grants SET consumed_at=${PRIVACY_ACCESS_NOW} WHERE session_hash=?1 AND purpose=?2 AND grant_id=?3 AND consumed_at IS NULL AND expires_at>${PRIVACY_ACCESS_NOW}`).bind(g.sessionHash,g.purpose,g.grantId),
 env.DB.prepare(`SELECT CASE WHEN changes()=1 AND EXISTS(SELECT 1 FROM privacy_access_grants WHERE session_hash=?1 AND purpose=?2 AND grant_id=?3
 AND consumed_at IS NOT NULL AND expires_at>${PRIVACY_ACCESS_NOW}) THEN 1 ELSE json_extract('privacy_access_consume_refused','$') END AS consumed`).bind(g.sessionHash,g.purpose,g.grantId)];
}
/** Read payloads finish under the same original capture and absolute deadline; this never renews a grant. */
export function privacyAccessConsumedReadFence(env:Env,g:PrivacyAccessGrant,historyExpires:number|null=null):D1PreparedStatement{
 return env.DB.prepare(`SELECT CASE WHEN ${PRIVACY_ACCESS_CAPTURE_SQL} AND ${privacyAccessTargetBirthSql(g,'?1')} AND EXISTS(SELECT 1 FROM privacy_access_grants
 WHERE session_hash=?5 AND purpose=?6 AND grant_id=?7 AND csrf_hash=?8 AND subject_id=?1 AND subject_generation IS ?2 AND state IS ?3 AND revision IS ?4
 AND created_at=?9 AND expires_at=?10 AND expires_at>${PRIVACY_ACCESS_NOW} AND consumed_at IS NOT NULL)
 AND (?11 IS NULL OR ${PRIVACY_ACCESS_NOW}<?11)
 THEN 1 ELSE json_extract('privacy_access_read_refused','$') END AS admitted`).bind(...captureValues(g),g.sessionHash,g.purpose,g.grantId,g.csrfHash,g.createdAt,g.expiresAt,historyExpires);
}
async function actionForm(request:Request,env:Env,purpose:PrivacyAccessPurpose,allowConsumed=false):Promise<{grant:PrivacyAccessGrant;form:Readonly<Record<string,string>>}>{
 const g=await readPrivacyAccessGrant(request,env,purpose);if(!g||g.consumedAt!==null&&!allowConsumed)throw new FormError('privacy_access_expired',403);
 const form=await readForm(request,purpose==='own_erasure'?['csrf','grant','confirm']:['csrf','grant','collection','cursor']);
 if(request.method!=='POST'||form.grant!==g.grantId||!TOKEN.test(form.csrf??'')||await privacyAccessHash(form.csrf!)!==g.csrfHash||purpose==='own_erasure'&&form.confirm!=='yes')throw new FormError('privacy_form_refused',403);
 return {grant:g,form};
}
export async function privacyAccessFormAction(request:Request,env:Env,purpose:PrivacyAccessPurpose,allowConsumed=false):Promise<PrivacyAccessGrant>{
 const out=await actionForm(request,env,purpose,allowConsumed);
 if(purpose==='own_export'&&('collection'in out.form||'cursor'in out.form))throw new FormError('privacy_purpose_refused',403);
 return out.grant;
}
export async function privacyAccessExportFormAction(request:Request,env:Env):Promise<{grant:PrivacyAccessGrant;collection:'copy'|PrivacyHistoryCollection;cursor:string|null}>{
 if(new URL(request.url).search)throw new FormError('invalid_history_cursor');
 const {grant,form}=await actionForm(request,env,'own_export'),collection=form.collection??'copy',cursor=form.cursor??'';
 if(!(collection==='copy'||PRIVACY_ALL_HISTORY_COLLECTIONS.includes(collection as PrivacyHistoryCollection))||cursor.length>140||/[\r\n\t ]/.test(cursor)||(collection==='copy'&&cursor))throw new FormError('invalid_history_cursor');
 return {grant,collection:collection as 'copy'|PrivacyHistoryCollection,cursor:cursor||null};
}
export async function privacyAccessPage(request:Request,env:Env):Promise<Response>{
 const erasureEnabled=env.PRIVACY_ERASURE_ENABLED==='true';
 const grants=await Promise.all([readPrivacyAccessGrant(request,env,'own_export'),readPrivacyAccessGrant(request,env,'own_erasure')]);
 const session=cookieValue(request,PRIVACY_ACCESS_COOKIE);
 let body=erasureEnabled?'<p>Connect your Discord account to read a curated copy of your own retained records or request serving-account erasure. You can use this connection after leaving the server or without a website account. The connection lasts twelve minutes and each form can be used once.</p>':'<p>Connect your Discord account to read a curated copy of your own retained records. You can use this connection after leaving the server or without a website account. The connection lasts twelve minutes and each download form can be used once.</p>'+erasurePaused;
 body+='<details class="privacy-connection-scope"><summary>About this Discord connection</summary><p>This connection asks Discord only to identify your account. A returned token may also permit reading linked accounts or guild membership, or updating this app&#39;s connection metadata. This privacy connection uses none of those permissions: it uses only your account ID, keeps no Discord token, and does not sign you in to the ordinary website or grant guild or staff roles.</p></details>';
 body+=accountDataCoverageHtml();
 const existingNonce=formNonce(request),nonce=existingNonce??random(),signin=await formToken(env,nonce,'privacy-signin');
 const connectLabel=session&&grants.some(Boolean)?`Reconnect Discord for a fresh ${erasureEnabled?'page':'download'} grant`:'Connect Discord for privacy requests';
 body+=`<form method="post" action="/privacy/signin">${hidden('csrf',signin)}<button type="submit">${connectLabel}</button></form>`;
 for(const g of grants){if(!session||!g||g.consumedAt!==null||!erasureEnabled&&g.purpose==='own_erasure')continue;
 const csrf=await csrfFor(env,session,g.purpose),erase=g.purpose==='own_erasure';
 body+=`<section><h2>${erase?'Request serving-account erasure':'Download my retained records'}</h2><p>${erase?'Erasure is held while the bot-managed Guild Member role or Discord outcome is unresolved. Active bans and safety cases can be retained under policy exceptions. Staff permissions require human handling, and private recovery copies have separate custody.':'The copy includes selected account, verification and community records, with a preview of up to 25 entries per history and an exact count. Larger histories can be continued separately. The file states selected fields and omissions. A record that cannot safely fit holds the download and can require attended help from an officer. The account copy previews 38 selected histories. There are 42 individual history download options. Four histories have separate downloads: fresh historical Battle.net character labels, roster processing intents attributable to your original account link, current setting keys/times while you remain their last updater, and your virtual raid point transactions. The account-copy file includes a preview of your points ledger. The Battle.net connector stays off. Roster rows missing the original linkage require attended review; processing records do not confirm provider success. Settings values and edit history are not included. To continue a history, save nextCursor from its file, reconnect Discord, select the same history and paste it below. Leave the cursor empty to start a new capture. Each history page holds at most 1,000 entries, and its original traversal deadline is twenty-four hours.'}</p><form method="post" action="/privacy/access/${erase?'erasure':'export'}">${hidden('grant',g.grantId)}${hidden('csrf',csrf)}${erase?'<label><input type="checkbox" name="confirm" value="yes" required> Request erasure of my own serving account records.</label>':historyControls()}<button type="submit">${erase?'Request my erasure':'Download my data'}</button></form></section>`;
 }
 body+='<p>This connection grants only these privacy actions. <a href="/privacy/account">Check an erasure request with its private status code</a> · <a href="/privacy/contact">Account help</a></p>';
 return htmlResponse(request,'Privacy account connection',body,200,existingNonce?undefined:formCookie(nonce));
}
export function privacyAccessRefusal(request:Request,error:unknown):Response{
  if(error instanceof FormError&&error.code==='privacy_history_generation_unavailable'&&error.status===409&&new URL(request.url).pathname==='/privacy/access/export')return htmlResponse(request,'Roster history needs review','<p>This roster-history download needs attended review because the original account link required for attribution was unavailable when you connected Discord. A fresh Discord sign-in alone does not create that link. Ask an Olympus officer for help with this download.</p><p><a href="/privacy/access">Other account downloads</a> &middot; <a href="/privacy/contact">Account help</a></p>',error.status);
 if(error instanceof FormError&&error.code==='privacy_erasure_unavailable')return htmlResponse(request,'Erasure temporarily unavailable',erasurePaused+'<p>No new erasure request was submitted by this attempt. Deletion was not performed.</p><p><a href="/privacy/access">Download my retained records</a> · <a href="/privacy/account">Check an existing erasure request</a> · <a href="/privacy/contact">Account help</a></p>',503);
 const status=error instanceof FormError?error.status:503;
  const support=new URL(request.url).pathname==='/privacy/callback'&&error instanceof FormError?CALLBACK_SUPPORT.get(error.code):undefined;
  const diagnostic=scopeSupport(request,error);
  return formErrorResponse280(htmlResponse(request,'Privacy connection unavailable',`<div data-privacy-refusal="${support??'PA-U0'}"${diagnostic?.attributes??''}><p>The connection or form could not be confirmed. Reconnect Discord for a fresh twelve-minute privacy connection. If an erasure response was lost, keep its request ID and use its private status code at Account data controls. Unresolved outcomes need attended help from an Olympus officer.</p><p><a href="/privacy/access">Privacy account connection</a> · <a href="/privacy/contact">Account help</a></p>${diagnostic?.body??''}</div>`,status),error);
}

const erasurePaused='<p>Automatic serving-account erasure is temporarily paused while Olympus checks older account records. Downloads and checks of existing erasure requests remain available. Ask an Olympus officer for attended help. Reconnecting Discord does not enable erasure.</p>';

function historyControls():string { return '<label>Download <select name="collection"><option value="copy">Selected account copy</option>'+PRIVACY_ALL_HISTORY_COLLECTIONS.map(c=>'<option value="'+c+'">'+c.split('.').map(p=>{const s=p.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/_/g,' ');return s.charAt(0).toUpperCase()+s.slice(1);}).join(' · ')+'</option>').join('')+'</select></label><label>History cursor from a previous file (optional)<textarea name="cursor" maxlength="140" rows="3" spellcheck="false" autocomplete="off"></textarea></label>'; }
