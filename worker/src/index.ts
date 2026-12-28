import {consumeAddressRateLimit280,rateLimitHeaders280} from './soft-rate-limit280';
// Optional .242 features are lazy boundaries: preserve the original Core/QR initialization order.
async function handleRoleContinuation242(...args:Parameters<typeof import('./role-reconcile242').handleRoleContinuation242>){return (await import('./role-reconcile242')).handleRoleContinuation242(...args);}
async function kickRoleWork242(...args:Parameters<typeof import('./role-reconcile242').kickRoleWork242>){return (await import('./role-reconcile242')).kickRoleWork242(...args);}
async function kickRoleWorkGroups266(...args:Parameters<typeof import('./role-reconcile242').kickRoleWorkGroups266>){return (await import('./role-reconcile242')).kickRoleWorkGroups266(...args);}
async function postIntake242(...args:Parameters<typeof import('./intake242').postIntake242>){return (await import('./intake242')).postIntake242(...args);}
async function intakeCreatedRoleRequest280(response:Response){return (await import('./intake242')).intakeCreatedRoleRequest280(response);}
async function purgeReceipt242(...args:Parameters<typeof import('./intake242').purgeReceipt242>){return (await import('./intake242')).purgeReceipt242(...args);}
import './treasury-data242';
import { interactionVenueAllowed, validForeverInstall, isForeverNickname392 } from './forever-discord';
import { raidRead418, raidSessionScope418 } from './raid-read418';
import { capturePrivateMenu418, isGuildCommand219, guildCommandReadOnly219, handleGuildCommand219 } from './guild-commands219';
/**
 * olympus-verify Worker — routes
 *   POST /interactions          Discord HTTP interactions (slash commands, buttons)
 *   GET  /linked-role           start the Discord Linked Role flow
 *   GET  /oauth/callback        Discord OAuth2 callback
 *   GET  /bnet/link             Battle.net login callback (fallback when Discord hides the connection; needs BNET_CLIENT_ID/SECRET)
 *   POST /ingest/verify         watcher: a code arrived in game (whisper/mail)
 *   POST /ingest/roster         watcher: full roster export from SavedVariables
 *   POST /ingest/events         watcher: addon events (invite fired, note set)
 *   GET  /queue                 watcher: invites to write into OlympusQueue.lua; also carries its relay presence (relays.ts)
 *   POST /queue/written         watcher: ids it wrote to the queue file
 *   GET  /health
 *   OPTIONS/POST /proof         .186 Olympus Link: the Link page's preflight and proofs (bot host only; 404 while Link is off)
 *   POST /api/link/keys         .186 Olympus Link: confirmer keys, LINK_ADMIN_TOKEN bearer (bot host only; 404 while Link is off)
 *
 * On SITE_HOST (guild.roachcouncil.com, build .41) the guild site answers instead: site.ts. Its stylesheet, script and
 * images are static assets (public/static, [assets] in wrangler.toml); since .51 every request runs this code first
 * (run_worker_first), which hands /static/* on the site host to the assets binding and lets no other host have them.
 *
 * This module's named exports are functions only: workerd refuses an entry that exports a scalar (.51).
 */
import { armyAfterMemberGate, armyGateReply } from "./site-army";
import { TREASURY_PLAN_ASSETS, treasuryAfterMemberGate } from "./site-treasury-access";
import { captureLaunchVerification,launchVerificationEnv } from './launch-verification227';
import type { Env } from "./env";
import {nativeErasureMode,nativeServingEnvironment} from './privacy-native-mode';
import { STRICT_ROSTER_DISPLAY_PROTOCOL, STRICT_ROSTER_DISPLAY_PROTOCOL_V2, STRICT_ROSTER_DISPLAY_PROTOCOL_V3, STRICT_ROSTER_DISPLAY_PROTOCOL_V4, strictRosterDisplay, unverifiedReport } from "./unverified";
import { handleLaunchOperations229,handleDiscoveryOperations235 } from './site-launch229';
import { handleInteraction, isVerificationCodeRequest, USER_MENU_LOOKUP } from "./interactions";
import { DiscordError, INTERACTION_FAILED, json, readInteractionBody, reply, verifyInteraction, type Interaction } from "./discord";
import { errorRef, idNamespace, heldCause, readUnavailable, routeClass } from "./log";
import { audit, now } from "./db";
import { getQueue, postEvents, postQueueWritten, postRoster, postVerify, isRetainedForwardVerificationReply285, sweepInviteQueue, watcherAuthorized } from "./ingest";
import { PrivacySiteRequestHeld, privacySiteFailure, readPrivacySubject, privacyBoundSubjectEnv } from './privacy-serving-authority';
import { guildMap } from "./guildmap";
import { backfillOptions, backfillRoles } from "./backfill";
import { sweepMemberRoles } from "./restore";
import { continueRosterEffects } from "./roster";
import {runServingErasureJob} from './privacy-serving-jobs';
import {captureServingRetentionSchedule,sweepServingRetention} from './privacy-retention';
import {captureMembershipDecisionOrigin,captureRejectionExpiryInvocation,sweepRejectionExpiry,MembershipDecisionSignedOut} from './privacy-rejection-decision';
import { bnetLinkCallback, linkedRoleCallback, startLinkedRole } from "./oauth";
import { bnetLoginState } from "./bnet-switch";
import { sweepRenameHolds } from "./rename-review";
import { policyResponse } from "./policies";
import { memberLegalNavigation } from "./member-legal-navigation";
import { CAMERA_PAGE_PATH, fetchCanonicalHtmlAsset, memberSiteGate, privateCameraPageAsset, privateSiteAsset } from './site-access';
import { memberApiTransport, memberSiteAsset } from './member-transport';
import { forwardPrivateProductionControl } from './privacy-private-control-adapter';
import { LOGIN_ASSETS, POLICY_ASSETS, policyHeaders } from "./policy-render";
import { verifyAddonDownload } from './verify-addon-download';
import { immutablePolicyAsset, POLICY_ASSET_DIGEST_PREFIX } from "./policy-asset-cache";
import { ensureSchema } from "./schema";
import { recordRelay, relayReportFromQuery, relayStatus, ticketsReady } from "./relays";
import { handleIntros, INTROS, INTROS_COMMAND, parseChannels } from "./intros";
import { handlePrimeInteraction, isPrimeInteraction } from "./prime-discord";
import {raidFeed348} from './raid-feeds348';
import { handleSite } from "./site";
import { apiJson, rateLimited, siteAdmins, siteHost, siteLegacyHosts, securityHeaders } from "./site-core";
import {botResponse280} from "./bot-response280";
import { handleLookup, handleMemberProfile, isAsmongoldLookup, LOOKUP_COMMAND, PROFILE_COMMAND } from "./lookup";
import { recordNames, refreshNames, verifiedOnRoster } from "./names";
import {captureSiteOAuthOrigin,type SiteOAuthOrigin} from './privacy-serving-site-oauth';
import {captureServingSiteMeOrigin,dispatchServingSiteMe,siteMeServingMode,type SiteMeOrigin} from './privacy-serving-site-me';
import { autoQueueReserved } from "./site-queue";
import { bnetRetentionStatus, legacyApiCounts, purgeBattleNetData } from "./bnet-retention";
import { callBudget, rolesStatus, type CallBudget } from "./roles";
import { sweepCommunityProfiles } from "./community-directory";
import { sweepCommunityEvents } from "./community-events";
import { runEventReminders } from "./community-event-reminders";
import { sweepCommunityTrials } from "./community-trials";
import { sweepCommunityRestrictions } from "./community-restrictions";
import { departureIntake, sweepCommunityDepartures } from "./community-departures";
import { sweepCommunityContributions } from "./community-contributions";
import { sweepCommunityPrivacy } from "./community-privacy-intake";
import { runOfficerDigest } from "./community-digest";
import { communityFeatures } from "./community-context";
import { guildSeats } from "./guild-seats";
import { newsCron } from "./site-news";
import {BETA_RESET_CRON,BETA_RESET_SCHEDULE_QUALIFIED,runBetaResetSlice} from './beta-reset';
import {resetGuardEnabled,captureBetaRoleDispatch,type BetaRoleDispatch} from './beta-reset-policy';
import {createPrivacyWriteAdmissionDatabase,isPrivacyWriteAdmissionDatabase,PrivacyWriteAdmissionHeld} from './privacy-write-admission';
import {captureHandlerServingOrigin,registerHandlerInteractionNames,type HandlerServingOrigin} from './privacy-serving-production-origin';
import {EPOCH2_SCHEDULE_QUALIFIED,CANONICAL_RANK_SCHEDULE_QUALIFIED,CANONICAL_RANK_CHILD_STATEMENTS,CANONICAL_RANK_SCHEDULE_HTTP,captureOriginalRosterSchedule,originalRosterScheduleFacts,roleSweepLane1112,type OriginalRosterSchedule,type RoleSweepLane1112} from './scheduled-budget';
import {captureCanonicalRankConfig233} from './canonical-ranks233';
import {RecoveryFloorHeld} from './privacy-recovery-floor';
import { beginCharterAccess, finishCharterAccess, noteCharterError } from './charter-access-log';
import {originalRecoveryClockMilliseconds} from './privacy-recovery-original-clock';
import {recoveryScalarArrayJSON} from './privacy-recovery-data-json';
import {captureGlobalServingEntry,dispatchGlobalServingEntry,deferOriginalServing,assertGlobalServingDispatch,globalServingMode,preflightOriginalServingRequest,originalGlobalScheduledPhysicalCostObservation} from './privacy-global-serving-origin';
import {postOfficerInvite233} from './officer-invites233';
import { captureLaneConfig, FRESH_AUDIT, type LaneCapture } from './full-release-roles';
import { countStatements, type Admission } from './roster-effects';
import { linkPreflight, routeLink } from './link';
import { expireTreasuryCosmeticRoles, TREASURY_EXPIRY_SQL_MAX, TREASURY_EXPIRY_HTTP_MAX } from './role-settlements';
import { newsWebhookMetadataExpiryPlan, NEWS_WEBHOOK_METADATA_EXPIRY_PHYSICAL_BOUND } from './site-news-webhook';

/** No installer runs here. An enabled but absent/unknown current-source installation refuses at ensureSchema. */
function writeAdmissionEnv(env:Env):Env{
  if(env.PRIVACY_WRITE_ADMISSION_LAYOUT==='recorded-live-pre-seal-20261017'&&globalServingMode(env)!=='off')throw new PrivacyWriteAdmissionHeld('pre_seal_compatibility_requires_off');
  return env.PRIVACY_WRITE_ADMISSION_ENABLED==='true'&&!isPrivacyWriteAdmissionDatabase(env.DB)
    ?{...env,DB:createPrivacyWriteAdmissionDatabase(env.DB,'writer',env.PRIVACY_WRITE_ADMISSION_LAYOUT??'canonical',env.PRIVACY_WRITE_ADMISSION_EPOCH??'')}:env;
}

/** Sole mint is the real exported scheduled callback below; no tuple/capability registrar is exported. */
declare const originalScheduledCallbackBrand:unique symbol;
type OriginalScheduledCallback=Readonly<{[originalScheduledCallbackBrand]:true}>;
type ScheduledCapture=Readonly<{controller:object;ctx:ExecutionContext;cron:string;scheduledTime:number;createdAt:number;expiresAt:number;serial:number;binding:string;check:()=>void}>;
type ScheduledNode=Readonly<{ref:object;prototype:object|null;keys:readonly PropertyKey[];descriptors:readonly PropertyDescriptor[]}>;
const scheduledCaptures=new WeakMap<OriginalScheduledCallback,ScheduledCapture>(),scheduledControllers=new WeakMap<object,OriginalScheduledCallback>(),scheduledContexts=new WeakMap<object,OriginalScheduledCallback>();
let scheduledSerial=0;
const scheduledCostConstraints=new WeakMap<OriginalScheduledCallback,Readonly<{binding:string;check:()=>void}>>();
const scheduledDescriptor=Object.getOwnPropertyDescriptor,scheduledPrototype=Object.getPrototypeOf,scheduledKeys=Reflect.ownKeys,scheduledApply=Reflect.apply,scheduledFreeze=Object.freeze,scheduledSafeInteger=Number.isSafeInteger,scheduledHasOwn=Object.hasOwn,scheduledFloor=Math.floor,scheduledPromise=Promise,scheduledResolve=Promise.resolve;
const scheduledPins=[{owner:Object,key:'getOwnPropertyDescriptor',fn:scheduledDescriptor},{owner:Object,key:'getPrototypeOf',fn:scheduledPrototype},{owner:Reflect,key:'ownKeys',fn:scheduledKeys},{owner:Reflect,key:'apply',fn:scheduledApply},{owner:Object,key:'freeze',fn:scheduledFreeze},{owner:Number,key:'isSafeInteger',fn:scheduledSafeInteger},{owner:Object,key:'hasOwn',fn:scheduledHasOwn},{owner:Math,key:'floor',fn:scheduledFloor},{owner:scheduledPromise,key:'resolve',fn:scheduledResolve}].map(p=>({...p,descriptor:scheduledDescriptor(p.owner,p.key)!}));
function scheduledHeld():never{throw new RecoveryFloorHeld();}
function scheduledSame(a:PropertyDescriptor|undefined,b:PropertyDescriptor):boolean{return !!a&&a.value===b.value&&a.get===b.get&&a.set===b.set&&a.writable===b.writable&&a.enumerable===b.enumerable&&a.configurable===b.configurable;}
function scheduledIntrinsics():void{for(let n=0;n<scheduledPins.length;n++){const p=scheduledPins[n]!;if(!scheduledSame(scheduledDescriptor(p.owner,p.key),p.descriptor)||p.descriptor.value!==p.fn)return scheduledHeld();}}
function scheduledGraph(receiver:object):()=>void{
 scheduledIntrinsics();const nodes:ScheduledNode[]=[];let ref:object|null=receiver;
 for(let depth=0;ref!==null;depth++){if(depth>=8)return scheduledHeld();const keys=scheduledKeys(ref),descriptors:PropertyDescriptor[]=[];if(keys.length>64)return scheduledHeld();for(let n=0;n<keys.length;n++){const d=scheduledDescriptor(ref,keys[n]!);if(!d)return scheduledHeld();descriptors[descriptors.length]=scheduledFreeze({...d});}const prototype=scheduledPrototype(ref);nodes[nodes.length]=scheduledFreeze({ref,prototype,keys:scheduledFreeze(keys),descriptors:scheduledFreeze(descriptors)});ref=prototype;}
 return()=>{scheduledIntrinsics();let current:object|null=receiver;for(let n=0;n<nodes.length;n++){const node=nodes[n]!,keys=scheduledKeys(node.ref);if(current!==node.ref||scheduledPrototype(node.ref)!==node.prototype||keys.length!==node.keys.length)return scheduledHeld();for(let k=0;k<keys.length;k++)if(keys[k]!==node.keys[k]||!scheduledSame(scheduledDescriptor(node.ref,keys[k]!),node.descriptors[k]!))return scheduledHeld();current=node.prototype;}if(current!==null)return scheduledHeld();scheduledIntrinsics();};
}
function captureOriginalScheduledCallback(controller:unknown,ctx:ExecutionContext):OriginalScheduledCallback{
 scheduledIntrinsics();if(!controller||typeof controller!=='object'||!ctx||typeof ctx!=='object'||scheduledControllers.has(controller)||scheduledContexts.has(ctx))return scheduledHeld();
 const keys=scheduledKeys(controller),time=scheduledDescriptor(controller,'scheduledTime'),cron=scheduledDescriptor(controller,'cron'),prototype=scheduledPrototype(controller),contextPrototype=scheduledPrototype(ctx);
 if(keys.length!==2||!(keys[0]==='scheduledTime'&&keys[1]==='cron'||keys[0]==='cron'&&keys[1]==='scheduledTime')||!time||!cron||!scheduledHasOwn(time,'value')||!scheduledHasOwn(cron,'value')||time.writable!==false||cron.writable!==false||time.enumerable!==true||cron.enumerable!==true||time.configurable!==true||cron.configurable!==true||typeof time.value!=='number'||!scheduledSafeInteger(time.value)||time.value<0||time.value>253402300799999||(cron.value!=='*/15 * * * *'&&cron.value!==BETA_RESET_CRON)||!prototype||!contextPrototype)return scheduledHeld();
 if(scheduledDescriptor(ctx,'waitUntil'))return scheduledHeld();const retry=scheduledDescriptor(prototype,'noRetry'),wait=scheduledDescriptor(contextPrototype,'waitUntil'),ctor=scheduledDescriptor(prototype,'constructor');
 if(!retry||!wait||!ctor||!scheduledHasOwn(retry,'value')||!scheduledHasOwn(wait,'value')||!scheduledHasOwn(ctor,'value')||typeof retry.value!=='function'||typeof wait.value!=='function'||typeof ctor.value!=='function')return scheduledHeld();
 const ctorPrototype=scheduledDescriptor(ctor.value,'prototype');if(!ctorPrototype||!scheduledHasOwn(ctorPrototype,'value')||ctorPrototype.value!==prototype)return scheduledHeld();
 const controllerCheck=scheduledGraph(controller),contextCheck=scheduledGraph(ctx),retryCheck=scheduledGraph(retry.value),waitCheck=scheduledGraph(wait.value),createdMs=originalRecoveryClockMilliseconds(),createdAt=(createdMs-createdMs%1000)/1000;
 if(!scheduledSafeInteger(createdAt)||createdAt<1||createdAt>253402300499||!scheduledSafeInteger(scheduledSerial+1))return scheduledHeld();
 let valid=true,last=createdMs;const expiresAt=createdAt+300;
 const check=()=>{if(!valid)return scheduledHeld();try{scheduledIntrinsics();controllerCheck();contextCheck();retryCheck();waitCheck();if(!scheduledSame(scheduledDescriptor(ctor.value,'prototype'),ctorPrototype))return scheduledHeld();const now=originalRecoveryClockMilliseconds();if(now<last||now<createdMs||now>=expiresAt*1000)return scheduledHeld();last=now;}catch(error){valid=false;throw error;}};
 check();if(scheduledApply(retry.value,controller,[])!==undefined)return scheduledHeld();check();const resolved=scheduledApply(scheduledResolve,scheduledPromise,[]);if(scheduledApply(wait.value,ctx,[resolved])!==undefined)return scheduledHeld();check();
 const serial=++scheduledSerial,binding=recoveryScalarArrayJSON(['original-scheduled-callback-v1',cron.value,time.value,createdAt,expiresAt,serial]),cap=scheduledFreeze({}) as OriginalScheduledCallback;
 const state=scheduledFreeze({controller,ctx,cron:cron.value as string,scheduledTime:time.value as number,createdAt,expiresAt,serial,binding,check});scheduledCaptures.set(cap,state);scheduledControllers.set(controller,cap);scheduledContexts.set(ctx,cap);return cap;
}
function originalScheduledCallback(cap:OriginalScheduledCallback,controller:unknown,ctx:ExecutionContext):ScheduledCapture{const s=scheduledCaptures.get(cap);if(!s||s.controller!==controller||s.ctx!==ctx||scheduledControllers.get(s.controller)!==cap||scheduledContexts.get(ctx)!==cap)return scheduledHeld();s.check();return s;}
/** Read-only same-object lookup for original local callback custody; copied facts cannot mint an entry. */
export function originalScheduledCallbackObservation(controller:object,ctx:ExecutionContext):Readonly<{scope:'original_scheduled_callback';cron:string;scheduledTime:number;createdAt:number;expiresAt:number;serial:number;normalScheduledEntryQualified:false;providerOrDeploymentQualified:false}>{const cap=scheduledControllers.get(controller);if(!cap)return scheduledHeld();const s=originalScheduledCallback(cap,controller,ctx);return scheduledFreeze({scope:'original_scheduled_callback' as const,cron:s.cron,scheduledTime:s.scheduledTime,createdAt:s.createdAt,expiresAt:s.expiresAt,serial:s.serial,normalScheduledEntryQualified:false as const,providerOrDeploymentQualified:false as const});}
/** Readonly costs require this exact callback's private cap and exact retained entry restriction. */
export function originalScheduledCallbackPhysicalCostObservation(controller:object,ctx:ExecutionContext){const cap=scheduledControllers.get(controller);if(!cap)return scheduledHeld();const s=originalScheduledCallback(cap,controller,ctx),constraint=scheduledCostConstraints.get(cap);if(!constraint)return scheduledHeld();const facts=originalGlobalScheduledPhysicalCostObservation(ctx,constraint);if(facts.binding!==s.binding)return scheduledHeld();return scheduledFreeze({...facts,scope:'original_scheduled_callback_physical_cost' as const,createdAt:s.createdAt,expiresAt:s.expiresAt,serial:s.serial});}

// Unknown thrown values may be hostile Proxies; class testing must not replace their 500 response.
function caughtErrorIs(e:unknown,kind:typeof RecoveryFloorHeld|typeof PrivacyWriteAdmissionHeld|typeof PrivacySiteRequestHeld):boolean{
 try{return e instanceof kind;}catch{return false;}
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    env=nativeServingEnvironment(env);
    const roleDispatch=captureBetaRoleDispatch(env);
    let originalRequest:ReturnType<typeof preflightOriginalServingRequest>|undefined;
    try{if(globalServingMode(env)==='configured')originalRequest=preflightOriginalServingRequest(request);}catch{return json({error:'original_serving_held'},503); }
    const url = new URL(originalRequest?.url??request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    // Build .49: which host this request came in on is decided first, before the database is touched, so a request on
    // an unknown host (the Worker is reachable on every hostname Cloudflare routes to it) costs nothing and gets nothing.
    const host = classifyHost(env, url.hostname);
    if (host === "misconfigured") return json({ error: "misconfigured" }, 503);
    if (host === "unknown") return new Response("unknown host", { status: 404 });
    // Private subscriptions are authenticated by their own revocable key.
    // Do not redirect it across origins or attach a browser session.
    const raidFeedPath = path === '/api/raid-calendar.ics' || path === '/api/raid-rsvps';
    if (!raidFeedPath && url.searchParams.getAll('key').some(v=>/^[\w-]{43}$/.test(v)))
      return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
    if (raidFeedPath && (host !== 'site' || url.protocol !== 'https:' || url.pathname !== path))
      return new Response(null,{status:404,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
    if (host === "legacy") {
      // .51: a sign-in or OAuth path is never forwarded (Codex's review of .49, 1 Oct 00:04 UTC): the state cookie it
      // depends on belongs to the old host, and its query carries ?code= and ?state=. The browser is sent to start
      // again at the site's front page, with nothing from the old request and nothing a cache may keep.
      if (AUTH_PATHS.test(path)) return new Response(null, { status: 302, headers: { Location: `https://${siteHost(env)}/`, "Cache-Control": "no-store, no-transform", "Referrer-Policy": "no-referrer" } });
      // A former site host: a browser GET is sent to the same page on the current host (path and query kept; the
      // fragment never leaves the browser, so #/roles/<key> links survive); anything else is refused. Cacheable a day.
      if (request.method === "GET" || request.method === "HEAD") {
        return new Response(null, { status: 301, headers: { Location: `https://${siteHost(env)}${url.pathname}${url.search}`, "Cache-Control": "public, max-age=86400" } });
      }
      return new Response("not found", { status: 404 });
    }
    if (host === 'site' && url.protocol === 'http:' && url.hostname !== 'localhost') {
      url.protocol = 'https:';
      return new Response(null, { status: 301, headers: securityHeaders(new Headers({ Location: url.toString() })) });
    }
    // Fixed private control transport remains reachable during a CLOSED business floor. The separate operator
    // authenticates the original command before DO/D1 effects; its secret never belongs to this public Worker.
    if (host === 'bot' && path.startsWith('/private-production-control/')) return forwardPrivateProductionControl(request, env, path);
    // .186 Olympus Link: the page's preflight, answered synchronously with no database and no await. Off: null, and the
    // request continues exactly as in .185 (to the final 404).
    if (host === 'bot' && path === '/proof' && request.method === 'OPTIONS') { const preflight = linkPreflight(request, env); if (preflight) return preflight; }
    // Fixed member navigation is separate from the no-credential public policy responder.
    if (host === "site") { const navigation = await memberLegalNavigation(request, env, path); if (navigation) return navigation; }
    // Public policies and their exact finite official-art closure are the login-wall exceptions.
    const policy = policyResponse(request, path);
    if (policy) {
      // the site's HTTP-to-HTTPS upgrade (site.ts), kept for these paths too
      if (host === "site" && url.protocol === "http:" && url.hostname !== "localhost") {
        url.protocol = "https:";
        const headers = policyHeaders(); headers.set("Location", url.toString()); return new Response(null, { status: 301, headers });
      }
      return policy;
    }
    if (url.pathname.startsWith(POLICY_ASSET_DIGEST_PREFIX)) return immutablePolicyAsset(request, url, env.ASSETS, host === "site");
    if ((POLICY_ASSETS as readonly string[]).includes(path)) {
      if (request.method === "GET" || request.method === "HEAD") return privateSiteAsset(await env.ASSETS.fetch(request));
      const headers = policyHeaders(); headers.set("Allow", "GET, HEAD"); return new Response("method not allowed", { status: 405, headers });
    }
    // .173: only the two exact owner-approved fullscreen login variants are public on SITE_HOST.
    if (host === 'site' && (LOGIN_ASSETS as readonly string[]).includes(path)) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        const headers = policyHeaders(); headers.set('Allow', 'GET, HEAD');
        return new Response('method not allowed', { status: 405, headers });
      }
      const asset = privateSiteAsset(await env.ASSETS.fetch(request));
      return new Response(request.method === 'HEAD' ? null : asset.body, { status: asset.status, statusText: asset.statusText, headers: asset.headers });
    }
    const verifyDownload = await verifyAddonDownload(request, env, host === 'site');
    if (verifyDownload) return verifyDownload;
    // Existing browser-only privacy controls remain available after the site account is gone.
    // This exact page/module pair has no server-data fetch, form submission or serving authority.
    if (host === 'site' && url.pathname === path && (path === '/static/qr-beta-window-data.html' || path === '/static/qr-beta-window.mjs')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('method not allowed', { status: 405, headers: securityHeaders(new Headers({ Allow: 'GET, HEAD' })) });
      const source = path === '/static/qr-beta-window-data.html'
        ? await fetchCanonicalHtmlAsset(request, env.ASSETS, path)
        : await env.ASSETS.fetch(request);
      const asset = privateSiteAsset(source);
      const headers = new Headers(asset.headers);
      headers.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
      return new Response(request.method === 'HEAD' ? null : asset.body, { status: asset.status, statusText: asset.statusText, headers });
    }
    // Private files are delivered below inside the same original serving root and admitted membership read.
    // Capture the global original transport before narrow OAuth/Names/Me factories and before any await.
    if(globalServingMode(env)==='configured'&&request.method==='GET'&&path==='/health')return json({ok:true,build:BUILD,d1:'not_checked',...(await watcherAuthorized(env,request)?{verification:launchVerificationHealth(env)}:{})});
    let globalEntry:ReturnType<typeof captureGlobalServingEntry>;
    try { globalEntry=captureGlobalServingEntry(env,ctx,'fetch',request); }
    catch (e) {
      const trace = beginCharterAccess(request, host === 'site', url.pathname);
      if (trace) { trace.detail = 'serving_held'; trace.failureRef = errorRef(e); }
      return finishCharterAccess(trace, json({error:'original_serving_held'},503));
    }
    env=globalEntry.env;request=globalEntry.request!;
    const charter = beginCharterAccess(request, host === 'site', url.pathname);
    // Capture native/host/version/method custody before any facade substitution or await.
    // Only this Names boundary is managed; missing bindings hold Names without a legacy fallback.
    try{captureMembershipDecisionOrigin(request,env);}catch(e){
      if (charter) charter.failureRef = errorRef(e);
      const response = e instanceof MembershipDecisionSignedOut ? apiJson({error:'signed_out',message:'Sign in with Discord before using staff decisions.'},401)
        : new Response(JSON.stringify({error:'original_membership_decision_held'}),{status:409,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}});
      return finishCharterAccess(charter, response);
    }
    let namesOrigin:HandlerServingOrigin|undefined;
    if(host==="bot"&&request.method==="POST"&&path==="/interactions"){try{namesOrigin=captureHandlerServingOrigin(request,env,ctx);}catch{}}
    let siteOAuthOrigin:SiteOAuthOrigin|undefined;
    if(host==="site"&&request.method==="GET"&&path==="/auth/callback"){try{siteOAuthOrigin=captureSiteOAuthOrigin(request,env);}catch{}}
    const siteMe=host==="site"&&request.method==="GET"&&path==="/api/me"&&url.protocol==="https:";
    const siteMeMode=siteMe?siteMeServingMode(env):'off';
    let siteMeOrigin:SiteMeOrigin|undefined;
    if(siteMeMode==='configured'){try{siteMeOrigin=captureServingSiteMeOrigin(request,env);}catch{}}
    try{const response = await dispatchGlobalServingEntry(globalEntry,async()=>{
    try {
      if(siteMe&&siteMeMode!=='off')return await dispatchServingSiteMe(siteMeOrigin);
      env=writeAdmissionEnv(env);
      // Private delivery consumes the same original serving root and admitted Native read as application work.
      // A CLOSED floor must not release guild source through an earlier raw-binding session lookup.
      if (host === 'site' && !raidFeedPath) {
        const gate = await memberSiteGate(request, env, path);
        if (gate) return armyGateReply(request, path, gate);
        // The Worker checks exact routes before ASSETS can decode or collapse an alternate spelling.
        const assetPath = path.toLowerCase();
        if (assetPath.startsWith('/static/') && (
          url.pathname !== path || path.includes('%') || path.includes('//') ||
          assetPath !== path && (assetPath.startsWith('/static/army-live/') ||
            (TREASURY_PLAN_ASSETS as readonly string[]).includes(assetPath) ||
            assetPath === CAMERA_PAGE_PATH || assetPath === '/static/qr-beta-window-data.html')
        )) return privateSiteAsset(new Response(null, { status: 404 }));
        const armyPrivate = await armyAfterMemberGate(request, env, path);
        if (armyPrivate) return armyPrivate;
        // .218: the Treasury plan's files and its access check are for officers and above (site-treasury-access.ts).
        const treasuryPrivate = await treasuryAfterMemberGate(request, env, path);
        if (treasuryPrivate) return treasuryPrivate;
        if ((request.method === 'GET' || request.method === 'HEAD') && path.startsWith('/static/')) {
          if (path === CAMERA_PAGE_PATH) return privateCameraPageAsset(await fetchCanonicalHtmlAsset(request, env.ASSETS, path));
          // CL2-076 (owner ruling of 13 Nov 2026): app.js and app.css of this build are kept in the member's browser.
          return memberSiteAsset(request, await env.ASSETS.fetch(request), BUILD);
        }
      }
      let authenticated: AuthenticatedInteraction418 | undefined;
      if (host === 'bot' && request.method === 'POST' && path === '/interactions') {
        const verified = await signedInteraction418(request, env);
        if (verified instanceof Response) return botResponse280(verified);
        authenticated = verified;
        const { i } = verified;
        const menu = ctx && capturePrivateMenu418(env, i, Number(request.headers.get('X-Signature-Timestamp')));
        if (menu) {
          deferOriginalServing(ctx, 'raid_private_menu', () => runPrivateMenu418(env, i, menu));
          return botResponse280(menu.ack);
        }
      }
      // This is a read of the admitted schema. Recheck the proof only,
      // before dispatch, never the handler or an uncertain transaction.
      if (charter) charter.stage = 'schema';
      const proof = host === 'site' && raidSessionScope418(path)
        ? raidSchema418(env, request.signal)
        : ensureSchema(env);
      const schemaReady = await proof.then(
        () => true,
        (e) => {
          noteCharterError(charter, e);
          try { console.error("schema check failed", errorRef(e), heldCause(e)); } catch {} // 14 Nov 2026: the line never changes the hold
          if(isPrivacyWriteAdmissionDatabase(env.DB))throw new PrivacyWriteAdmissionHeld('current_schema_unconfirmed');
          return false;
        },
      );
      // The guild site has its own host. Anything it does not answer there is a 404, unless that host is also the bot's
      // public one (a site run on the workers.dev address), in which case the bot's routes below still apply.
      if (host === "site") {
        if(raidFeedPath)return schemaReady?await raidFeed348(request,env):new Response(null,{status:503,headers:{'Cache-Control':'no-store'}});
        if (charter && schemaReady) charter.stage = 'directory';
        const r = await handleSite(request, env, path, schemaReady, BUILD, (work) => deferOriginalServing(ctx,'site_callback',work),siteOAuthOrigin,roleDispatch);
        if (r) return memberApiTransport(path, r); // CL2-076: member JSON may be compressed by the edge
        if (siteHost(env) !== hostOf(env.PUBLIC_BASE_URL)) return new Response("not found", { status: 404 });
      }
      const res = await route(request, env, path, schemaReady, ctx, namesOrigin,roleDispatch,authenticated);
      if(request.method==='POST'&&res.ok&&['/ingest/verify','/ingest/roster','/ingest/intake242'].includes(path)
        &&(path!=='/ingest/verify'||!isRetainedForwardVerificationReply285(res))
        &&(path!=='/ingest/intake242'||await intakeCreatedRoleRequest280(res))){
       const verification242=captureLaunchVerification(env);
       if(verification242.mode==='members-only'&&verification242.scope&&verification242.current()){
        deferOriginalServing(ctx,'roles242_requests',()=>kickRoleWork242(env,'requests'));
       }
      }
      // The watcher polls /queue every 30 seconds while an officer is online, which is exactly when promotions happen.
      // The Guild Member sweep rides on those polls (throttled to one per five minutes inside), after the response.
      if (request.method === "GET" && path === "/queue" && res.ok && !url.searchParams.getAll('presenceOnly').includes('1') && !url.searchParams.has('cacheOnly242')) {
        // Revision 4 (A1, A4 entry 1): the lane configuration is captured here, synchronously. Unconfigured keeps the
        // original statement exactly; configured shares one Discord-call allowance between the sweep and the fresh pass.
        const lane = captureLaneConfig(env);
        // Ban lane successor (12 Nov 2026): one role-sweep lane from this request's own quarter-hour phase, captured here
        // before any await; a held clock leaves no lane, and a canonical sweep then holds. Codex replaces this wiring.
        let roleLane: RoleSweepLane1112 | undefined; try { roleLane = roleSweepLane1112(originalRosterScheduleFacts(captureOriginalRosterSchedule()).phase); } catch { roleLane = undefined; }
        if (!lane.configured) deferOriginalServing(ctx,'queue_member_roles',()=>sweepMemberRoles(env, "watcher",undefined,roleDispatch,roleLane));
        // A refused registration is audited, then propagates exactly as .160's did: the legacy sweep rides on this deferral.
        else { const parent = callBudget(env); try { deferOriginalServing(ctx,'queue_member_roles',()=>queueFreshRoles(env,lane,parent,roleDispatch,roleLane)); } catch (e) { await freshRegistrationRefused(env,'watcher'); throw e; } }
      }
      return botResponse280(res);
    } catch (e) {
      if(caughtErrorIs(e,RecoveryFloorHeld))throw e;
      if (charter) noteCharterError(charter, e, privacySiteFailure(e)?.cause);
      // 14 Nov 2026: one line of fixed labels per held request (log.ts); the line cannot change the answer.
      if(caughtErrorIs(e,PrivacyWriteAdmissionHeld)){try{console.error('request held','write_admission',errorRef(e),heldCause(e),routeClass(path));}catch{}return json({error:'write_admission_held',message:'The current source installation or transaction outcome is not confirmed.'},503);}
      if(caughtErrorIs(e,PrivacySiteRequestHeld)){
        const failure=privacySiteFailure(e),label=failure?.cause??'authority',group=failure?.group??'unknown';try{console.error('request held','site',errorRef(e),label,group,routeClass(path));}catch{}
        // Only a GET or HEAD whose failed group was a read, refused by a storage class Cloudflare lists as retryable, is
        // said to be a read failure; every other hold, every group that wrote and every other method answers as before.
        if(readUnavailable(label,group,request.method))return json({error:'read_unavailable',message:'The site could not read its data for a moment. Please try again.'},503);
        return json({error:'erasure_held',message:'The original request is no longer admitted or its database outcome was not confirmed. Refresh the account state before proceeding.'},503);
      }
      // .49: the message goes to the log with a short id; the caller gets the id and nothing else (a D1 or upstream
      // error text can name tables, hosts or codes).
      const requestId = crypto.randomUUID().slice(0, 8);
      try { console.error("unhandled", requestId, routeClass(path), errorRef(e), heldCause(e)); } catch {} // .51: class, never the message; 14 Nov 2026: route family, never a path segment, and the line never changes the answer
      return json({ error: "internal", requestId }, 500);
    }
    });
      return finishCharterAccess(charter, response);
    }catch(e){
      if(caughtErrorIs(e,RecoveryFloorHeld)){
        if (charter && charter.detail === 'none') { charter.stage = 'admission'; charter.detail = 'serving_held'; }
        if (charter) charter.failureRef ??= errorRef(e);
        return finishCharterAccess(charter, json({error:'original_serving_held'},503));
      }
      throw e;
    }
  },

  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    env=nativeServingEnvironment(env);
    const roleDispatch=captureBetaRoleDispatch(env);
    try {
      scheduledIntrinsics();const admission=scheduledDescriptor(env,'PRIVACY_WRITE_ADMISSION_ENABLED');
      if(!admission&&'PRIVACY_WRITE_ADMISSION_ENABLED'in env||admission&&!scheduledHasOwn(admission,'value'))return scheduledHeld();
      const original=captureOriginalScheduledCallback(event,ctx),scheduled=originalScheduledCallback(original,event,ctx);
      const resetMinute=scheduled.cron===BETA_RESET_CRON,canonical=resetMinute?captureCanonicalRankConfig233(env):null;
      const canonicalMinute=resetMinute&&canonical!.present;
      const beta=canonicalMinute?scheduledDescriptor(env,'BETA_RESET_REMOVALS_ENABLED'):undefined,native=canonicalMinute?scheduledDescriptor(env,'PRIVACY_NATIVE_ERASURE_ENABLED'):undefined,layout=canonicalMinute?scheduledDescriptor(env,'PRIVACY_WRITE_ADMISSION_LAYOUT'):undefined;
      const canonicalCheck=()=>{if(!canonicalMinute)return;const currentBeta=scheduledDescriptor(env,'BETA_RESET_REMOVALS_ENABLED');
        if(!layout||!scheduledHasOwn(layout,'value')||layout.value!=='recorded-live-pre-seal-20261017'||!scheduledSame(scheduledDescriptor(env,'PRIVACY_WRITE_ADMISSION_LAYOUT'),layout))throw new PrivacyWriteAdmissionHeld('canonical_rank_minute_layout_unqualified_or_drift');
        if(!canonical||canonical.mode!=='enabled'||!canonical.current()||!native||!scheduledHasOwn(native,'value')||native.value!=='true'||!scheduledSame(scheduledDescriptor(env,'PRIVACY_NATIVE_ERASURE_ENABLED'),native)||!admission||admission.value!=='true'||!scheduledSame(scheduledDescriptor(env,'PRIVACY_WRITE_ADMISSION_ENABLED'),admission))throw new PrivacyWriteAdmissionHeld('canonical_rank_minute_native_configuration_held');
        if(beta?!scheduledHasOwn(beta,'value')||!scheduledSame(currentBeta,beta)||beta.value!==undefined&&beta.value!=='false':currentBeta!==undefined||'BETA_RESET_REMOVALS_ENABLED'in env)throw new PrivacyWriteAdmissionHeld('canonical_rank_minute_beta_collision_or_drift');
      };
      // Inactive historical minute remains zero-work; two selected producer purposes never override each other.
      if(resetMinute&&!canonicalMinute&&!resetGuardEnabled(env))return;
      canonicalCheck();
      if(canonicalMinute&&!CANONICAL_RANK_SCHEDULE_QUALIFIED)throw new PrivacyWriteAdmissionHeld('canonical_rank_minute_requires_current_native_qualification');
      if(admission?.value==='true'&&!EPOCH2_SCHEDULE_QUALIFIED)throw new PrivacyWriteAdmissionHeld('epoch2_schedule_700_requires_current_native_qualification');
      if(resetMinute&&!canonicalMinute&&!BETA_RESET_SCHEDULE_QUALIFIED)throw new PrivacyWriteAdmissionHeld('beta_reset_minute_requires_current_native_qualification');
      const check=()=>{originalScheduledCallback(original,event,ctx);canonicalCheck();};
      const constraint=canonicalMinute?scheduledFreeze({binding:scheduled.binding,check,costMode:'canonical_rank' as const}):resetMinute?scheduledFreeze({binding:scheduled.binding,check,costMode:'beta_reset' as const}):scheduledFreeze({binding:scheduled.binding,check});
      originalScheduledCallback(original,event,ctx);
      const globalEntry=captureGlobalServingEntry(env,ctx,'scheduled',undefined,constraint);scheduledCostConstraints.set(original,constraint);
      const roleSliceCost = (): OriginalScheduledSliceCost | null => {
        const facts = originalScheduledCallbackPhysicalCostObservation(event, ctx);
        const row = facts.jobs.find(job => job.job === 'sweepMemberRoles');
        return row ? Object.freeze({ state: row.state, statements: row.statements, pendingGroups: row.pendingGroups, failedGroups: row.failedGroups }) : null;
      };
      const newsSliceCost = (): OriginalScheduledSliceCost | null => {
        const facts=originalScheduledCallbackPhysicalCostObservation(event,ctx),row=facts.jobs.find(job=>job.job==='newsCron');
        return row?Object.freeze({state:row.state,statements:row.statements,pendingGroups:row.pendingGroups,failedGroups:row.failedGroups}):null;
      };
      const retentionSliceCost = (): OriginalScheduledSliceCost | null => {
        const facts=originalScheduledCallbackPhysicalCostObservation(event,ctx),row=facts.jobs.find(job=>job.job==='sweepServingRetention');
        return row?Object.freeze({state:row.state,statements:row.statements,pendingGroups:row.pendingGroups,failedGroups:row.failedGroups}):null;
      };
      await dispatchGlobalServingEntry(globalEntry,()=>{originalScheduledCallback(original,event,ctx);return canonicalMinute?runSourceCanonicalRankScheduledBody(globalEntry.env,ctx,check,scheduled.scheduledTime):resetMinute?runSourceBetaResetScheduledBody(globalEntry.env,ctx,roleDispatch):runSourceEpoch2ScheduledBody(globalEntry.env,ctx,undefined,roleDispatch,roleSliceCost,newsSliceCost,retentionSliceCost);});
    } catch(e) {
      console.error("cron entry held; skipping this run",errorRef(e));
    }
  },
};

/** .238 canonical-only minute. Same original callback/cost context and Native issuer;
 * its own390 child budget cannot borrow from the unchanged ordinary700/role120 slice. */
async function runSourceCanonicalRankScheduledBody(env:Env,ctx:ExecutionContext,check:()=>void,scheduledTime:number):Promise<void>{
 check();assertGlobalServingDispatch(env);env=writeAdmissionEnv(env);
 if(!nativeErasureMode(env)||!isPrivacyWriteAdmissionDatabase(env.DB))throw new PrivacyWriteAdmissionHeld('canonical_rank_minute_native_required');
 const lane=captureLaneConfig(env);if(lane.native232?.mode!=='enabled'||!lane.current())throw new PrivacyWriteAdmissionHeld('canonical_rank_minute_lane_held');
 await ensureSchema(env);check();if(!lane.current())throw new PrivacyWriteAdmissionHeld('canonical_rank_minute_lane_changed');
 deferOriginalServing(ctx,'runCanonicalRankPass',async()=>{check();
  const count={used:0},counted=countStatements(env,count);
  // Optional signals fail independently from the rank pass and its native freshness window.
  const signals:Promise<void>[]=[];
  // Offset from publication minutes. The signed child has its own statement
  // budget and does not depend on an online officer or fresh roster export.
  const minute=Math.floor(scheduledTime/60000)%15;
  const wakeLogs=!!env.TITAN_WCL_CLIENT&&communityFeatures(env).has('attendance')&&(minute===2||minute===9);
  if(wakeLogs)signals.push(kickRoleWork242(env,minute===2?'titan-logs':'titan-history'));
  let calendarCalls=0;
  if(env.FOREVER_RAID_CHANNEL_ID&&communityFeatures(env).has('events')){
    signals.push(import('./raid-series336').then(m=>m.calendarSignals384(counted,Math.floor(now()/60)%5===0)).then(async due=>{
      const work:Promise<void>[]=[];
      if(due?.series)work.push(kickRoleWork242(env,'raid-series'));
      if(due?.calendar)work.push(kickRoleWork242(env,'calendar384'));
      if(due?.nickname)work.push(kickRoleWork242(env,'forever-nickname'));
      calendarCalls=work.length;
      for(const result of await Promise.allSettled(work))if(result.status==='rejected')throw result.reason;
    }));
  }
  if(env.FOREVER_PRIME_ROLE_ID)signals.push(kickRoleWork242(env,'forever-access'));
  if(env.FEDERATED_BANS_ENABLED==='true')signals.push(kickRoleWork242(env,'forever-bans'));
  for(const result of await Promise.allSettled(signals)) {
    if(result.status==='rejected')console.error('forever_work_signal_failed',errorRef(result.reason));
  }
  check();
  // Scheduling hint only: never stamp an attempt against expired Native evidence.
  const latest=await counted.DB.prepare("SELECT CAST(strftime('%s','now') AS INTEGER) AS at,exported_at,complete,trusted FROM roster_snapshots WHERE id=(SELECT MAX(id) FROM roster_snapshots)").first<{at:number;exported_at:number;complete:number;trusted:number}>();check();
  if(!latest||!Number.isSafeInteger(latest.at)||latest.at<1||!Number.isSafeInteger(latest.exported_at)||latest.exported_at<1||latest.exported_at>latest.at||latest.at-latest.exported_at>=600||latest.complete!==1||latest.trusted!==1)return;
  const pass=await import('./full-release-pass');check();
  const calls=callBudget(counted);calls.limit=Math.min(calls.limit,CANONICAL_RANK_SCHEDULE_HTTP-calendarCalls-(wakeLogs?1:0));
  const result=await pass.runFreshPass(counted,{calls,adm:pass.nativeAdmission232(count,CANONICAL_RANK_CHILD_STATEMENTS)},'scheduled',lane);check();
  // A signed new request owns its own statement/subrequest budget.
  await kickRoleWorkGroups266(env,result.continuation?result.nativeSweep:undefined);check();
 });
}

/** Original minute body only; the exported callback retains each schedule's qualification guard.
 * No extra scheduler or trigger is installed. Global dispatch and the same Native admission remain mandatory. */
async function runSourceBetaResetScheduledBody(env:Env,ctx:ExecutionContext,originalDispatch?:BetaRoleDispatch):Promise<void>{
  const roleDispatch=originalDispatch??captureBetaRoleDispatch(env);
  assertGlobalServingDispatch(env);
  if(!resetGuardEnabled(env))return;
  try{env=writeAdmissionEnv(env);await ensureSchema(env);}
  catch(e){try{console.error('beta reset schema check held',errorRef(e),heldCause(e));}catch{}return;}
  deferOriginalServing(ctx,'runBetaResetSlice',()=>runBetaResetSlice(env,roleDispatch).catch(e=>console.error('beta reset continuation held',errorRef(e))));
}

/** Source-owned whole-schedule measurement seam. The real handler checks the installed Epoch2 qualification guard.
 * Native fixture calls this same schema and complete dispatch body; no source loader replacement or activation proof. */
type OriginalScheduledSliceCost = Readonly<{state:string;statements:number;pendingGroups:number;failedGroups:number}>;
// The installed retention slice is25 physical statements; the existing Native
// receipt purge costs5. It may use only their difference, never another job's reserve.
const RETENTION_SLICE_STATEMENTS280=25,RECEIPT_PURGE_STATEMENTS280=5;
export async function runSourceEpoch2ScheduledBody(env: Env, ctx: ExecutionContext,originalSchedule?:OriginalRosterSchedule,originalDispatch?:BetaRoleDispatch,readOriginalRoleCost?:()=>OriginalScheduledSliceCost|null,readOriginalNewsCost?:()=>OriginalScheduledSliceCost|null,readOriginalRetentionCost?:()=>OriginalScheduledSliceCost|null): Promise<void> {
    const roleDispatch=originalDispatch??captureBetaRoleDispatch(env);
    const originalRetentionSchedule=captureServingRetentionSchedule(),rosterSchedule=originalSchedule??captureOriginalRosterSchedule();
    const rosterCadence=originalRosterScheduleFacts(rosterSchedule);
    assertGlobalServingDispatch(env);
    try {
      env=writeAdmissionEnv(env);
      await ensureSchema(env);
    } catch (e) {
      try { console.error("schema check failed; skipping this run", errorRef(e), heldCause(e)); } catch {} // the sweeps read the new columns too; logging cannot change the hold
      return;
    }
    deferOriginalServing(ctx,'sweepInviteQueue',()=>sweepInviteQueue(env)); // re-queues invites nobody accepted, retires the hopeless ones
    deferOriginalServing(ctx,'sweepMemberRoles',async()=>{
      const calls=callBudget(env);
      await sweepMemberRoles(env,"cron",calls,roleDispatch,roleSweepLane1112(rosterCadence.phase)); // ban lane successor, 12 Nov 2026
      // Cosmetic expiry may use only the unused part of this original 120-statement
      // role slice. Its numeric observation is not account or dispatch authority.
      // Missing/failed Native observation means no cleanup, never an assumed reserve.
      let cost:OriginalScheduledSliceCost|null=null;
      try{cost=readOriginalRoleCost?.()??null;}catch{return;}
      if(!cost||cost.state!=='running'||cost.pendingGroups!==0||cost.failedGroups!==0||!Number.isSafeInteger(cost.statements)||cost.statements<0||cost.statements>120)return;
      const remaining=120-cost.statements;
      if(remaining<TREASURY_EXPIRY_SQL_MAX||calls.limit-calls.attempts<TREASURY_EXPIRY_HTTP_MAX)return;
      try{await expireTreasuryCosmeticRoles(env,{sqlRemaining:remaining,calls});}
      catch(e){console.error('cosmetic expiry held',errorRef(e));}
    });
    // .115, third review round (Codex, 3 Oct 2026 16:48 UTC, finding A): a slice of the roster's pending member effects, so a
    // backlog an export could not finish in its own invocation is worked off between exports too (roster.ts, roster-effects.ts)
    deferOriginalServing(ctx,'continueRosterEffects',()=>continueRosterEffects(env,rosterSchedule,roleDispatch));
    deferOriginalServing(ctx,'refreshNames',()=>refreshNames(env)); // a few linked members' Discord names for the officers' roster window (names.ts)
    deferOriginalServing(ctx,'autoQueueReserved',()=>autoQueueReserved(env)); // from launch: approved reserved names to the top of the invite queue
    deferOriginalServing(ctx,'purgeSeenInteractions',()=>purgeSeenInteractions(env)); // .47: the replay ledger keeps an hour
    // .48: Battle.net-derived data not refreshed within 29 days goes (Blizzard's 30-day limit); counts only in the log.
    deferOriginalServing(ctx,'purgeBattleNetData',()=>purgeBattleNetData(env).catch((e) => console.error("bnet retention failed", errorRef(e))));
    deferOriginalServing(ctx,'sweepRenameHolds',()=>sweepRenameHolds(env).catch((e) => console.error("rename holds sweep failed", errorRef(e)))); // .114: closed reapply holds thirty days after closing
    // .57: community profiles whose owner stopped qualifying start a 30-day clock and go when it runs out; runs with the feature off too.
    deferOriginalServing(ctx,'sweepCommunityProfiles',()=>sweepCommunityProfiles(env).catch((e) => console.error("community sweep failed", errorRef(e))));
    deferOriginalServing(ctx,'sweepCommunityEvents',()=>sweepCommunityEvents(env).catch((e) => console.error("community events sweep failed", errorRef(e)))); // .59: events 30 days past their end
    deferOriginalServing(ctx,'runEventReminders',()=>runEventReminders(env).catch((e) => console.error("event reminder failed", errorRef(e)))); // at most one due opted event; unknown delivery holds
    deferOriginalServing(ctx,'sweepCommunityTrials',()=>sweepCommunityTrials(env).catch((e) => console.error("community trials sweep failed", errorRef(e)))); // .61: trials past their deadline
    deferOriginalServing(ctx,'sweepCommunityRestrictions',()=>sweepCommunityRestrictions(env).catch((e) => console.error("community restrictions sweep failed", errorRef(e)))); // .69: expired watch-list rows, resolved cases, orphan periods
    // .70: departure review items: the intake only while the flag is on, the purge always
    if (communityFeatures(env).has("departures")) deferOriginalServing(ctx,'departureIntake',()=>departureIntake(env).catch((e) => console.error("community departures intake failed", errorRef(e))));
    deferOriginalServing(ctx,'sweepCommunityDepartures',()=>sweepCommunityDepartures(env).catch((e) => console.error("community departures sweep failed", errorRef(e))));
    // Voluntary contributions retain the existing historical-record expiry sweep.
    deferOriginalServing(ctx,'sweepCommunityContributions',()=>sweepCommunityContributions(env).catch((e) => console.error("community contributions sweep failed", errorRef(e))));
    deferOriginalServing(ctx,'sweepCommunityPrivacy',()=>sweepCommunityPrivacy(env).catch((e) => console.error("community privacy intake sweep failed", errorRef(e)))); // .82: expired private cases, always
    // .115: notices and their operation records past their time, always, whatever the switch says; then the News counts, at
    // most every 3 h, only while News is switched on, from the switch and cache the cleanup's batch read (site-news.ts newsCron)
    deferOriginalServing(ctx,'newsCron',async()=>{
      if(!rosterCadence.newsEnabled)return;
      await newsCron(env);
      let cost:OriginalScheduledSliceCost|null=null;
      try{cost=readOriginalNewsCost?.()??null;}catch{return;}
      if(!cost||cost.state!=='running'||cost.pendingGroups!==0||cost.failedGroups!==0||!Number.isSafeInteger(cost.statements)||cost.statements<0||cost.statements>31)return;
      if(31-cost.statements<NEWS_WEBHOOK_METADATA_EXPIRY_PHYSICAL_BOUND)return;
      try{await newsWebhookMetadataExpiryPlan(env).run();}
      catch(e){console.error('news webhook metadata expiry held',errorRef(e));}
    });
    // Dispatch separately from the ordinary cron's D1 statement envelope.
    // The child performs local cleanup even while cross-server bans are off.
    if(validForeverInstall(env))deferOriginalServing(ctx,'expireHistoricalBanCohorts',()=>kickRoleWork242(env,'forever-ban-retention'));
    deferOriginalServing(ctx,'runOfficerDigest',()=>runOfficerDigest(env).catch((e) => console.error("officer digest failed", errorRef(e)))); // .85: the daily officer digest (counts only) behind its own switch; off, it only removes what it posted
    deferOriginalServing(ctx,'runServingErasureJob',()=>runServingErasureJob(env).then(out=>{if(nativeErasureMode(env))console.log('native erasure tick',{attempted:out.attempted,completed:out.completed,held:out.held});}).catch(e=>console.error('serving erasure continuation failed',errorRef(e))));
    deferOriginalServing(ctx,'sweepServingRetention',async()=>{
      try{await sweepServingRetention(env,originalRetentionSchedule);}
      catch(e){console.error('serving retention failed',errorRef(e));return;}
      // Receipt expiry shares only observed spare in this original25-statement
      // slice. A saturated/failed/unknown observation defers; it never borrows
      // another job's budget or supplies identity/deletion authority.
      let cost:OriginalScheduledSliceCost|null=null;
      try{cost=readOriginalRetentionCost?.()??null;}catch{return;}
      if(!cost||cost.state!=='running'||cost.pendingGroups!==0||cost.failedGroups!==0||!Number.isSafeInteger(cost.statements)||cost.statements<0||cost.statements>RETENTION_SLICE_STATEMENTS280-RECEIPT_PURGE_STATEMENTS280)return;
      try{await purgeReceipt242(env);}
      catch(e){console.error('receipt retention held',errorRef(e));}
    });
  const rejectionExpiry=captureRejectionExpiryInvocation(env);
  deferOriginalServing(ctx,'sweepRejectionExpiry',()=>sweepRejectionExpiry(env,rejectionExpiry).catch(e=>console.error('rejection expiry held',errorRef(e))));
}

/** A stored answer is replayed only when it is JSON and no larger than this; a bigger one makes a repeat answer 409. */
const STORED_RESPONSE_MAX = 32 * 1024;

/** Commands with nothing to protect from a repeat: they read and answer. `/olympus-admin lookup` is the one read-only subcommand. */
const READ_ONLY_COMMANDS: ReadonlySet<string> = new Set(["verify-status", "olympus-status", "olympus-unlink", "olympus-privacy", LOOKUP_COMMAND, PROFILE_COMMAND, USER_MENU_LOOKUP]);
const READ_ONLY_ADMIN: ReadonlySet<string> = new Set(["lookup"]);
export function isReadOnly(i: Interaction): boolean {
  if (i.type !== 2) return false;
  const name = i.data?.name ?? "";
  if (READ_ONLY_COMMANDS.has(name) || guildCommandReadOnly219(i)) return true;
  const sub = i.data?.options?.[0];
  return name === "olympus-admin" && sub?.type === 1 && READ_ONLY_ADMIN.has(sub.name);
}

type Claim = { state: "new" } | { state: "inflight" } | { state: "done"; response: Response };

/** Claim an interaction id: new, still running elsewhere, or already answered (with the stored answer to replay). */
async function claimInteraction(env: Env, id: string): Promise<Claim> {
  const ins = await env.DB.prepare("INSERT INTO seen_interactions (id, seen_at) VALUES (?1, ?2) ON CONFLICT(id) DO NOTHING").bind(id, now()).run();
  if ((ins.meta?.changes ?? 0) > 0) return { state: "new" };
  const row = await env.DB.prepare("SELECT response FROM seen_interactions WHERE id = ?1").bind(id).first<{ response: string | null }>();
  if (!row) return { state: "new" }; // released between the insert and the read: treat as fresh (the retry inserts it again)
  if (row.response === null) return { state: "inflight" };
  try {
    const stored = JSON.parse(row.response) as { status: number; body: string | null };
    if (typeof stored.body !== "string") return { state: "inflight" }; // answered, but too large to replay: 409
    return { state: "done", response: new Response(stored.body, { status: stored.status, headers: { "Content-Type": "application/json" } }) };
  } catch {
    return { state: "inflight" };
  }
}

/** Keep the handler's answer with the claim, so a repeat of the id can be answered without running anything. */
async function storeInteractionResponse(env: Env, id: string, res: Response): Promise<void> {
  let body: string | null = null;
  const type = res.headers.get("Content-Type") ?? "";
  if (type.startsWith("application/json")) {
    const text = await res.clone().text();
    if (text.length <= STORED_RESPONSE_MAX) body = text;
  }
  await env.DB.prepare("UPDATE seen_interactions SET response = ?2 WHERE id = ?1").bind(id, JSON.stringify({ status: res.status, body })).run();
}

/**
 * Build .47: forget interaction ids older than an hour. Discord's own signature window is five minutes (verifyInteraction),
 * so an id this old could not pass the timestamp check anyway; the hour is margin between cron runs.
 */
export async function purgeSeenInteractions(env: Env, at = now()): Promise<void> {
  try {
    await env.DB.prepare("DELETE FROM seen_interactions WHERE seen_at <= ?1").bind(at - 3600).run();
  } catch (e) {
    console.error("seen_interactions purge failed", errorRef(e));
  }
}

/** .51: paths a legacy host answers with a restart on the site rather than a forward (see fetch). */
const AUTH_PATHS = /^\/(auth|oauth|bnet|linked-role|privacy)(\/|$)/;

const hostOf = (u: string | undefined) => {
  try {
    return new URL(u ?? "").hostname.toLowerCase();
  } catch {
    return "";
  }
};

type HostClass = "site" | "legacy" | "bot" | "unknown" | "misconfigured";

/**
 * Build .49. The bot's own host is PUBLIC_BASE_URL (the workers.dev address: Discord's interactions endpoint, the
 * OAuth callbacks and the watcher all use it); SITE_HOST is the site; SITE_LEGACY_HOSTS are former site hosts kept as
 * redirects; localhost is wrangler dev. Anything else is a hostname Cloudflare happens to route here and is refused.
 * PUBLIC_BASE_URL must be a bare https origin, or nothing is served: a wrong value would put callbacks on the wrong host.
 */
export function classifyHost(env: Env, hostname: string): HostClass {
  let base: URL | null = null;
  try {
    base = new URL(env.PUBLIC_BASE_URL ?? "");
  } catch {
    base = null;
  }
  if (!base || base.protocol !== "https:" || base.pathname !== "/" || base.search || base.hash || base.username || base.password) return "misconfigured";
  const h = hostname.toLowerCase();
  const site = siteHost(env);
  if (site && h === site) return "site";
  if (h === base.hostname.toLowerCase() || h === "localhost" || h === "127.0.0.1") return "bot";
  if (site && siteLegacyHosts(env).has(h)) return "legacy";
  return "unknown";
}

// Full guild exports include notes and escaped Unicode. Keep their body budget separate from signed Discord requests.
const MAX_WATCHER_POST_BYTES = 1024 * 1024;

function raidSchema418(env: Env, signal?: AbortSignal): Promise<void> {
  return isPrivacyWriteAdmissionDatabase(env.DB)
    ? raidRead418(() => ensureSchema(env), 'schema', signal)
    : ensureSchema(env);
}

type AuthenticatedInteraction418 = { i: Interaction; body: string };

async function signedInteraction418(request: Request, env: Env): Promise<Response | AuthenticatedInteraction418> {
  // Build .47: the body is capped before anything decodes it, the signature's timestamp must be recent, the payload
  // must name this application, and an id already seen in the last hour is refused (seen_interactions): a captured
  // request cannot be replayed. Ping and autocomplete are not ledgered: no side effects, and autocomplete fires per key.
  const body = await readInteractionBody(request);
  if (body === null) return new Response("payload too large", { status: 413 });
  if (!(await verifyInteraction(env, request, body))) return new Response("bad signature", { status: 401 });
  const i = JSON.parse(body) as Interaction;
  if (typeof env.DISCORD_APP_ID !== 'string' || !/^[0-9]{17,20}$/.test(env.DISCORD_APP_ID))
    return json({error:'interaction_application_unconfigured'},503);
  if (i.application_id !== env.DISCORD_APP_ID) return new Response("wrong application", { status: 400 });
  if (!interactionVenueAllowed(env,i)) return new Response(null, { status: 204 });
  return { i, body };
}

// Discord's 3s deadline is shorter than D1's overload window. Only a valid
// private read-only control gets a content-free acknowledgement up front.
// All data, authorization and effects remain behind the original checks.
async function runPrivateMenu418(env: Env, i: Interaction, menu: NonNullable<ReturnType<typeof capturePrivateMenu418>>): Promise<void> {
  let phase = 'schema';
  try {
    if (!menu.current()) return;
    await raidSchema418(env);
    if (!menu.current()) return;
    phase = 'privacy';
    const actor = i.member?.user?.id;
    if (!actor) return;
    const subject = await raidRead418(() => readPrivacySubject(env, actor), 'privacy');
    if (!menu.current()) return;
    const bound = privacyBoundSubjectEnv(env, actor, subject);
    phase = 'claim';
    // The reply is already fixed. Claim it atomically, without storing the
    // private menu content. Duplicate deliveries never execute or edit twice.
    const result = await bound.DB.prepare(
      'INSERT INTO seen_interactions (id, seen_at, response) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO NOTHING'
    ).bind(i.id, now(), JSON.stringify({ status: 200, body: '{"type":6}' })).run();
    if (result.meta.changes !== 1 || !menu.current()) return;
    phase = 'menu';
    await menu.run(bound);
  } catch (e) {
    console.error('raid_menu_preflight_held', phase, errorRef(e), heldCause(e));
    // A duplicate may already have edited the original message. Never
    // dispatch from an unclaimed, expired or uncertain continuation.
  }
}

/** Every handler is awaited here so a rejected promise lands in the catch above instead of surfacing as a 1101. */
async function route(request: Request, env: Env, path: string, schemaReady = true, ctx?: ExecutionContext,namesOrigin?:HandlerServingOrigin,originalDispatch?:BetaRoleDispatch,authenticated?:AuthenticatedInteraction418): Promise<Response> {
  const roleDispatch=originalDispatch??captureBetaRoleDispatch(env);
  const query = new URL(request.url).searchParams;
  if(path==='/internal/roles242/continue')return handleRoleContinuation242(request,env,ctx?(label,work)=>deferOriginalServing(ctx,label,work):undefined);
  if (request.method === "POST" && path === "/interactions") {
    const verified = authenticated ?? await signedInteraction418(request, env);
    if (verified instanceof Response) return verified;
    const { i, body } = verified;
    if (!schemaReady && i.type !== 1) return reply("The bot is updating its database \u2014 please try again in a minute.");
    const privacyActor=i.member?.user??i.user;
    const privacyCapture=privacyActor&&/^\d{17,20}$/.test(privacyActor.id)?await readPrivacySubject(env,privacyActor.id):undefined;
    if(privacyCapture!==undefined)env=privacyBoundSubjectEnv(env,privacyActor!.id,privacyCapture);
    const run = async (): Promise<Response> => {
      // Build .41: every command, button and form carries the member's current Discord names; keep a linked member's
      // copy fresh for the roster window (one read, and a write at most daily). Not on autocomplete: that fires per key.
      if(i.guild_id===env.GUILD_ID&&ctx&&namesOrigin&&privacyActor&&privacyCapture!==undefined&&(i.type===2||i.type===3||i.type===5)){
        try{deferOriginalServing(ctx,'interaction_names',()=>registerHandlerInteractionNames(namesOrigin,privacyActor,privacyCapture,body).catch(()=>{}));}catch{}
      }
      // Lookups in Asmongold's server, routed ahead of the "only serves Olympus" guard like the intros (lookup.ts).
      if (i.type===2 && i.data?.name===PROFILE_COMMAND) return handleMemberProfile(env,i,Number(request.headers.get('X-Signature-Timestamp')),ctx?work=>deferOriginalServing(ctx,'interaction_member_profile',work):undefined);
      if(i.type===3 && i.data?.custom_id?.startsWith('raid:') && env.FOREVER_RAID_CHANNEL_ID!==undefined){
        return (await import('./community-event-buttons')).handleRaidComponent(env,i);
      }
      if (isPrimeInteraction(i)) return handlePrimeInteraction(env, i, ctx ? work => deferOriginalServing(ctx, "prime_application", work) : undefined);
      if (isAsmongoldLookup(env, i)) return await handleLookup(env, i);
      // Build .39: the channel intros live in INTROS_GUILD_ID (Asmongold's server) while verification still serves
      // GUILD_ID, so this is routed ahead of handleInteraction's "only serves Olympus" guard; intros.ts checks the guild.
      if (i.type === 2 && i.data?.name === INTROS_COMMAND) {
        return await handleIntros(env, i, (work) => {
          if (ctx) deferOriginalServing(ctx,'interaction_intros',work);
        });
      }
      if(i.type===2&&i.data?.name==='olympus-qr'){
        const {createInteractionRequest,QrHeld}=await import('./qr-phase1');
        try{const r=await createInteractionRequest(env,request,body);return reply(`Whisper !olympus ${r.code} to an online qualified High Councillor. This code expires in ten minutes. You need no AddOn or website account.`);}
        catch(e){return reply(e instanceof QrHeld?`Councillor verification is held: ${e.code}.`:'Councillor verification is currently held.');}
      }
      const accessCheck242=await import('./access-check242');
      if(accessCheck242.isAccessCheck242(i))return accessCheck242.handleAccessCheck242(env,i,Number(request.headers.get('X-Signature-Timestamp')),ctx?(label,work)=>deferOriginalServing(ctx,label,work):undefined);
      if(isGuildCommand219(i))return handleGuildCommand219(env,i,Number(request.headers.get("X-Signature-Timestamp")),ctx?work=>deferOriginalServing(ctx,"interaction_guild219",work):undefined);
      return await handleInteraction(env, i, ctx ? (label, work) => deferOriginalServing(ctx, label, work) : undefined,roleDispatch);
    };
    // .50 (Codex's second review, 1 Oct 00:05 UTC): a command that only reads is answered afresh every time instead of
    // from the ledger. It has no effect for the ledger to protect, and a stored answer could hand a Battle.net line
    // back after the record behind it expired (a repeat three seconds past the 29-day mark replayed the tag).
    if ((i.type !== 2 && i.type !== 3 && i.type !== 5) || isReadOnly(i)) return await run();
    // The replay ledger (Codex review of d326709, 23:28 and 23:33 UTC): the id is claimed before the handler runs and
    // the handler's answer is stored with the claim afterwards, so a repeat of the id gets that answer back and never
    // runs the handler again; a duplicate that arrives while the first run is still in flight gets 409. A handler that
    // throws is answered, and its claim filled, with one fixed ephemeral reply asking the person to run the command
    // again: a fresh command is a new id, while a captured copy of the failed one can only ever get that reply. The
    // claim is never released, so a command that half-completed before failing cannot be made to run twice.
    if (typeof i.id !== "string" || !/^\d{17,20}$/.test(i.id)) return new Response("bad interaction", { status: 400 });
    const claim = await claimInteraction(env, i.id);
    // Never persist verification codes in the replay ledger or replay an older
    // build's cached code after the ticket was consumed or access changed.
    const codeReplay = isVerificationCodeRequest(i)
      ? reply("This request was already received. Use **My status** in the verification guide to check your progress.")
      : null;
    if (claim.state === "done") return codeReplay ?? claim.response;
    if (claim.state === "inflight") return new Response("duplicate interaction", { status: 409 });
    let res: Response;
    try {
      res = await run();
    } catch (e) {
      console.error("interaction failed", i.type, i.data?.name ?? idNamespace(i.data?.custom_id), errorRef(e));
      res = reply(INTERACTION_FAILED);
    }
    // A private form or review can contain applicant answers. Keep the replay
    // claim, but do not copy those answers into the general interaction ledger.
    // Zone changes and setup copies can prefill private notes and preferences.
    const raidPrefill=i.type===3&&/^r222:\d+:\d+:(?:zu:|x330:use(?:event)?:)/.test(i.data?.custom_id??'');
    const replayResponse = isForeverNickname392(i) ? reply("This request was already received. Check your server nickname before opening a fresh form.") :
      isPrimeInteraction(i) ? reply("This interaction was already received. Use the current application buttons.") :
      raidPrefill ? reply("This interaction was already received. Open a fresh form in /raid hub.") : codeReplay ?? res;
    await storeInteractionResponse(env, i.id, replayResponse).catch((e) => console.error("seen_interactions store failed", errorRef(e)));
    return res;
  }
  // .90 (P-17): the OAuth entry points on the bot host, limited per client address, in memory (a first filter)
  if (path === "/linked-role" || path === "/oauth/callback" || path === "/bnet/link") {
    const limit=await consumeAddressRateLimit280('oauth:'+path,request.headers.get('CF-Connecting-IP')??'',20,60);
    if(limit.limited)return new Response(JSON.stringify({error:'rate_limited'}),{status:429,headers:{'Content-Type':'application/json; charset=utf-8',...rateLimitHeaders280(limit),'Cache-Control':'no-store'}});
  }
  if (request.method === "GET" && path === "/linked-role") return await startLinkedRole(env);
  if (request.method === "GET" && path === "/oauth/callback") return await linkedRoleCallback(env, request);
  if (request.method === "GET" && path === "/bnet/link") return await bnetLinkCallback(env, request);
  // .50: /bnet/start, /bnet/callback and /verify-bnet (the dormant Phase 3 profile-API path) are gone; see design.md.
  // .49: the public answer says only whether the Worker is up and which build it is; the inventory (secrets present,
  // config, who is online) needs the watcher's bearer, which the watcher's --check already sends.
  if (request.method === "GET" && path === "/health") return json(await health(env, await watcherAuthorized(env, request)));
  if (path.startsWith("/ingest/") || path.startsWith("/queue")) {
    if (!(await watcherAuthorized(env, request))) return new Response("unauthorized", { status: 401 });
    if (!schemaReady) return json({ error: "database schema not ready; retry shortly" }, 503);
    let legacyIntakeBody285:Readonly<{body:unknown}>|null=null;
    // The original versioned intake request is read by its native origin
    // issuer. A caller-supplied parsed body cannot mint future-proof authority.
    if(request.method==='POST'&&path==='/ingest/intake242'&&query.size===1&&query.get('keyVersion')==='launch-membership-v1'){
      const launch=captureLaunchVerification(env);
      if(launch.mode==='members-only'&&launch.scope&&launch.current()){
        const native=launchVerificationEnv(env,launch),originModule=await import('./watcher-late-origin285');
        const origin=await originModule.captureOriginalWatcherIntake285(request,native);
        if(origin){const facts=originModule.originalWatcherIntake285(origin);facts.check();return postIntake242(native,{entries:facts.entries},origin);}
        // Optional historical-proof authority failing must not reject valid
        // ordinary rows. Retain only parsed native data, never an origin.
        legacyIntakeBody285=originModule.takeLegacyWatcherIntakeBody285(request);
      }
    }
    // Older sources reject every keyVersion before queue/ingest effects. The exact
    // .227 query marker gives the strict host that same fail-closed rollback fence.
    // It is not a secret/key rotation or permission for other versioned routes.
    let body: any = null; // each handler validates its own body, exactly as before .66
    if (request.method === "POST") {
      // .210: a body that is not a JSON object is a final 400; it was a 500, which the watcher retries forever.
      if(legacyIntakeBody285)body=legacyIntakeBody285.body;
      else try {
        const raw = await readInteractionBody(request, MAX_WATCHER_POST_BYTES);
        if (raw === null) return json({ error: "body_too_large", message: "The request body exceeds 1 MiB." }, 413);
        body = JSON.parse(raw);
      } catch { return json({ error: "bad_json", message: "The request body is not valid JSON." }, 400); }
      if (body === null || typeof body !== "object" || Array.isArray(body)) return json({ error: "bad_body", message: "The request body must be a JSON object." }, 400);
    }
    if (query.has("cacheOnly242") || query.has("keyVersion") || (body !== null && typeof body === "object" && "keyVersion" in body)) {
      const versions=query.getAll('keyVersion');
      const standingBindings = versions[0]==='promotion-observations-v2' && query.get('standingBindings')==='1' && query.size===2;
      if(request.method==='POST' && path==='/ingest/raid-participation' && query.size===1 &&
        versions.length===1 && versions[0]==='raid-log-v1' && body!==null && !('keyVersion' in body)){
        if(body.mode==='sheet'||body.mode==='wcl'||body.mode==='reviewed'){
          const {receiveSources411}=await import('./raid-sources411');
          return receiveSources411(env,body);
        }
        const {receiveRaidLogs410}=await import('./raid-logs410');
        return receiveRaidLogs410(env,body);
      }
      if(request.method==='POST' && path==='/queue/desktop-standing' && query.size===1 && versions[0]==='desktop-standing-v1'){
        const {desktopStanding}=await import('./promotion-observations');
        return desktopStanding(env,body);
      }
      if(request.method==='POST' && path==='/queue/promotion-observations' && versions.length===1 && (query.size===1||standingBindings) && (versions[0]==='promotion-observations-v1'||versions[0]==='promotion-observations-v2')){
        const {promotionObservations}=await import('./promotion-observations');
        return promotionObservations(env,body,versions[0]==='promotion-observations-v2',standingBindings);
      }
      if(request.method==='POST'&&path==='/ingest/roster'&&versions.length===1&&versions[0]==='native-roster-v2'&&query.size===1&&body!==null&&!('keyVersion'in body)){
        const launch=captureLaunchVerification(env);
        if(launch.mode!=='members-only'||!launch.scope||!launch.current())return json({error:'unsupported_protocol',message:'The native roster protocol requires the current members-only configuration.'},400);
        return await postRoster(launchVerificationEnv(env,launch),body,ctx?(label,work)=>deferOriginalServing(ctx,label,work):undefined,roleDispatch,true);
      }
      if(request.method==='GET'&&path==='/queue/launch-operations'&&versions.length===1&&versions[0]==='officer-operations-v234')return handleLaunchOperations229(request,env,true);
      if(request.method==='GET'&&path==='/queue/launch-operations'&&versions.length===1&&versions[0]==='officer-operations-v235')return handleDiscoveryOperations235(request,env,true);
      if(request.method==='POST'&&path==='/ingest/officer-invite'&&versions.length===1&&versions[0]==='officer-operations-v233'&&query.size===1&&body!==null&&!('keyVersion'in body))return postOfficerInvite233(env,body);
      if (versions.length === 1 && (versions[0] === STRICT_ROSTER_DISPLAY_PROTOCOL || versions[0] === STRICT_ROSTER_DISPLAY_PROTOCOL_V2 || versions[0] === STRICT_ROSTER_DISPLAY_PROTOCOL_V3 || versions[0] === STRICT_ROSTER_DISPLAY_PROTOCOL_V4)
          && request.method === "GET" && path === "/queue/unverified" && query.size === 1) {
        const report = await strictRosterDisplay(env, captureLaunchVerification(env), versions[0]);
        return new Response(JSON.stringify(report ?? { error: "strict_roster_display_unavailable" }), {
          status: report ? 200 : 409,
          headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store, no-transform" },
        });
      }
      const presenceOnly=request.method==='GET'&&path==='/queue'&&query.getAll('presenceOnly').includes('1');
      const launch=captureLaunchVerification(env),ingest=request.method==='POST'&&['/ingest/verify','/ingest/roster','/ingest/events','/ingest/intake242'].includes(path)&&launch.mode==='members-only'&&!!launch.scope&&launch.current();
      const cacheOnly242=request.method==='GET'&&path==='/queue'&&query.size===2&&query.getAll('cacheOnly242').length===1&&query.get('cacheOnly242')==='1';
      if(cacheOnly242&&versions.length===1&&versions[0]==='launch-membership-v1'&&launch.mode==='members-only'&&!!launch.scope&&launch.current())return getQueue(env,'',false,true);
      if(query.has('cacheOnly242')||versions.length!==1||versions[0]!=='launch-membership-v1'||body!==null&&typeof body==='object'&&'keyVersion'in body||!presenceOnly&&!ingest)
        return json({ error: "unsupported_protocol", message: "This Worker serves the unversioned protocol only; a keyVersion is not supported." }, 400);
      if(ingest)env=launchVerificationEnv(env,launch);
    }
    if(request.method==='POST'&&path==='/ingest/intake242')return postIntake242(env,body);
    if (request.method === "POST" && path === "/ingest/verify") return await postVerify(env, body,roleDispatch);
    if (request.method === "POST" && path === "/ingest/roster") return await postRoster(env, body, ctx ? (label, work) => deferOriginalServing(ctx, label, work) : undefined,roleDispatch);
    if (request.method === "POST" && path === "/ingest/events") return await postEvents(env, body,roleDispatch);
    if (request.method === "GET" && path === "/queue") {
      // Presence rides on the poll the watcher makes anyway: whether its game client is in the world. Never allowed
      // to cost the queue itself.
      const report = relayReportFromQuery(query);
      if (report) {
        try {
          await recordRelay(env, report);
        } catch (e) {
          console.error("relay presence not recorded", errorRef(e));
        }
      }
      return await getQueue(env, query.get("officer") ?? "", query.getAll('presenceOnly').includes('1'));
    }
    // Who is in the guild but not verified, and when each may be offered for removal. Pulled by the watcher on a slow
    // cadence and carried into the addon's queue file; the addon only reads that file at login or /reload anyway.
    if (request.method === "GET" && path === "/queue/unverified") {
      const rep = await unverifiedReport(env);
      // Build .41: the linked members on the same roster, with their Discord names, for the addon's roster window.
      const verified = rep.snapshot ? await verifiedOnRoster(env, rep.snapshot.id) : [];
      return json({ build: BUILD, ...rep, verified });
    }
    if (request.method === "POST" && path === "/queue/written") return await postQueueWritten(env, body);
  }
  // Trusted-operator inspection and an explicit POST-only backfill apply. GET
  // remains read-only, including old bookmarked apply URLs.
  if (path.startsWith("/admin/")) {
    if (!(await watcherAuthorized(env, request))) return new Response("unauthorized", { status: 401 });
    // The build is stamped into the map itself. A deploy is live at Cloudflare before every edge is serving it, so
    // a map pulled seconds after `npm run deploy` can be generated by the PREVIOUS version and look like a bug in
    // the current one. An artifact used to rebuild a server elsewhere must say which code produced it.
    if (request.method === "GET" && path === "/admin/guild-map") {
      try { return json({ build: BUILD, ...(await guildMap(env, query.get("guild") ?? "")) }); }
      catch (error) {
        // Authorized operator contract only: no upstream body, reason, URL or credential is returned.
        if (error instanceof DiscordError && (error.status === 401 || error.status === 403))
          return json({ error: error.status === 401 ? 'discord_authentication' : 'discord_permissions' }, 502);
        throw error;
      }
    }
    if (path === '/admin/backfill-roles') {
      if (!['GET','POST'].includes(request.method) || request.method === 'GET' && query.get('apply') === '1')
        return new Response('Use an explicit POST to apply a backfill.',{status:405,headers:{Allow:'GET, POST'}});
      if (request.method === 'POST' && (query.getAll('apply').length !== 1 || query.get('apply') !== '1'))
        return json({error:'explicit_apply_required'},400);
      return json(await backfillRoles(env,backfillOptions(query),roleDispatch));
    }
  }
  // .186 Olympus Link (link.ts): POST /proof and POST /api/link/keys on the bot host only, never under /admin/ (that
  // prefix takes WATCHER_TOKEN). While Link is off routeLink answers null and these reach the 404 below unchanged.
  if ((path === "/proof" || path === "/api/link/keys") && classifyHost(env, new URL(request.url).hostname) === "bot") {
    const linked = await routeLink(request, env, path, schemaReady);
    if (linked) return linked;
  }

  return new Response("not found", { status: 404 });
}

/** Revision 4 (fresh roles): the /queue route's own statement attempts before its deferral, in the counted units of the pass's
 * Admission (write admission included: 5 per write, 2 per read): getQueue's three claim updates and two reads (19),
 * recordRelay's read and upsert (7). A cold schema check and the legacy sweep's 120 are already outside FRESH_SWEEP_STATEMENTS. */
const QUEUE_ROUTE_STATEMENTS = 26;
/** Configured mode only, inside the /queue deferral: the legacy sweep (it never throws, and the pass runs whether it was
 * throttled, had no ROLE_GUILD_MEMBER or failed), then one fresh-role pass on the same Discord-call allowance. Its statements
 * are admitted against what this invocation counts when the env can count them; otherwise the pass reserves its own bounds,
 * less this route's QUEUE_ROUTE_STATEMENTS. */
async function queueFreshRoles(env: Env, lane: LaneCapture, parent: CallBudget,roleDispatch:BetaRoleDispatch,roleLane?:RoleSweepLane1112): Promise<void> {
  try { await sweepMemberRoles(env, "watcher", parent,roleDispatch,roleLane); } catch { /* never thrown; the pass still runs */ }
  const pass = await import('./full-release-pass');
  let counted = env, adm: Admission | undefined;
  try { const count = { used: 0 }; counted = countStatements(env, count); adm = lane.native232?.present ? pass.nativeAdmission232(count, pass.FRESH_SWEEP_STATEMENTS - QUEUE_ROUTE_STATEMENTS) : pass.freshAdmission(count, pass.FRESH_SWEEP_STATEMENTS - QUEUE_ROUTE_STATEMENTS); }
  catch { counted = env; adm = undefined; }
  const result=await pass.runFreshPass(counted, { calls: parent, adm, reserve: QUEUE_ROUTE_STATEMENTS }, 'watcher', lane);
  if(result.continuation&&result.nativeSweep)await kickRoleWork242(env,'sweep',result.nativeSweep);
}
/** A refused fresh-role registration is audited when D1 still answers. Only the /queue caller rethrows (.160's response);
 * the new ingest and ban deferrals never change a response. */
async function freshRegistrationRefused(env: Env, trigger: string): Promise<void> {
  try { await audit(env, 'system', FRESH_AUDIT.failed, trigger, { error: 'registration_refused' }); } catch { /* nothing left to tell */ }
}

/** Bumped with every change that needs a redeploy, so GET /health shows which build is live. */
const BUILD = "2026-12-28.418 reliability";

/**
 * Presence of each secret (never the value) and a D1 round trip — enough to tell a missing `wrangler secret put` from a
 * bug. Since .49 the inventory is returned only to the watcher's bearer; anyone else gets ok, build and d1.
 */
function launchVerificationHealth(env: Env) {
  const verification = captureLaunchVerification(env);
  return { mode: verification.mode, nativeScopePinned: !!verification.scope, nativeMembershipProofVersion: 1, nativeRosterProtocolVersion: 2 };
}

async function health(env: Env, full: boolean) {
  const secrets = ["DISCORD_PUBLIC_KEY", "DISCORD_BOT_TOKEN", "DISCORD_CLIENT_SECRET", "VERIFY_SECRET", "WATCHER_TOKEN", "COOKIE_SECRET"] as const;
  const present: Record<string, boolean> = {};
  for (const s of secrets) present[s] = typeof env[s] === "string" && env[s].length > 0;
  let d1 = "ok";
  try {
    await env.DB.prepare("SELECT COUNT(*) AS n FROM members").first();
  } catch (e) {
    d1 = full ? `error: ${errorRef(e)}` : "error"; // .55: bounded for the watcher too (Codex's .51 report)
  }
  if (!full) return { ok: true, build: BUILD, d1 };
  // Who can take a whisper right now: names only, which /verify shows to everyone anyway.
  let relays: { online: string[]; reporting: boolean; requestCodes: boolean } | string = { online: [], reporting: false, requestCodes: false };
  try {
    const st = await relayStatus(env);
    // requestCodes: whether Get my code hands out request codes right now (REQUEST_CODES, and an upgraded officer PC)
    relays = { online: st.online.map((r) => r.character), reporting: st.known, requestCodes: await ticketsReady(env) };
  } catch (e) {
    relays = `error: ${errorRef(e)}`;
  }
  // .48: whether the Battle.net purge keeps up (counts only); .51: and whether the retired Phase 3 path ever wrote a row
  let bnetRetention: { overdue: number; oldestAgeDays: number | null } | string;
  let legacyApi: Awaited<ReturnType<typeof legacyApiCounts>> | string;
  try {
    bnetRetention = await bnetRetentionStatus(env);
  } catch (e) {
    bnetRetention = `error: ${errorRef(e)}`;
  }
  try {
    legacyApi = await legacyApiCounts(env);
  } catch (e) {
    legacyApi = `error: ${errorRef(e)}`;
  }
  // .114: the Battle.net sign-in switch (bnet-switch.ts): whether it is configured, whether the policy allows it, the admin's setting, the result
  let bnetSwitch: { policyReady: boolean; adminOn: boolean; effective: boolean } | string;
  try {
    const st = await bnetLoginState(env);
    bnetSwitch = { policyReady: st.policyReady, adminOn: st.adminOn, effective: st.effective };
  } catch (e) {
    bnetSwitch = `error: ${errorRef(e)}`;
  }
  // .115 (item B): whether Olympus I has room, as the staff commands see it (exact times: this view is the watcher's).
  let seats: { state: string; source: string | null; reason: string | null; members: number | null; cap: number; capConfigured: string; rosterAt: number | null; refusedAt: number | null } | string;
  try {
    const s = (await guildSeats(env)).seats;
    seats = { state: s.state, source: s.source, reason: s.reason, members: s.members, cap: s.cap, capConfigured: s.capConfigured, rosterAt: s.rosterAt, refusedAt: s.refusedAt };
  } catch (e) {
    seats = `error: ${errorRef(e)}`;
  }
  // .55: the configured roles against the guild (ids and booleans only); null when Discord could not be asked.
  let roles: Awaited<ReturnType<typeof rolesStatus>> | string;
  try {
    roles = await rolesStatus(env);
  } catch (e) {
    roles = `error: ${errorRef(e)}`;
  }
  return { ok: true, build: BUILD, mode: env.ADMISSION_MODE, verification: launchVerificationHealth(env), bnetRetention, legacyApi, roles, rosterGuard: { minMembers: env.ROSTER_MIN_MEMBERS, maxShrinkPct: env.ROSTER_MAX_SHRINK_PCT }, linksNotBefore: env.LINKS_NOT_BEFORE || null, seats, relays, appId: env.DISCORD_APP_ID, baseUrl: env.PUBLIC_BASE_URL, secrets: present, d1, bnetLogin: !!(env.BNET_CLIENT_ID && env.BNET_CLIENT_SECRET), bnetSwitch, intros: { guild: env.INTROS_GUILD_ID || null, channels: Object.keys(parseChannels(env.INTROS_CHANNELS)).length, intros: INTROS.length }, site: { host: siteHost(env) || null, guild: env.SITE_GUILD_ID || null, admins: siteAdmins(env).size } };
}
