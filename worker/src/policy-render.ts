/** Shared script-free policy/login shell; local policy art and exact approved entry asset, escaped text/attributes. */
import { securityHeaders } from "./site-core";
import { olympusSocialMetadata } from "./site-brand";
import { renderImmutablePolicyAssets } from "./policy-asset-cache";
import type { EventPreview393 } from "./event-preview393";
export { LOGIN_ASSETS, POLICY_ASSETS } from "./policy-asset-cache";

export const STATIC_POLICY_CSP = "default-src 'none'; script-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
export const FORM_POLICY_CSP = STATIC_POLICY_CSP.replace("form-action 'none'", "form-action 'self'");
export const LOGIN_POLICY_CSP = STATIC_POLICY_CSP + "; media-src 'self'";
export const heldErasureGuidance = "<p>Keep this request ID and ask an Olympus officer privately for attended review. Keep your status code private and use the same request ID when you check again.</p>";
export const escapeText = (s: unknown): string => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
function eventMetadata(preview:EventPreview393):string {
  const title=escapeText(preview.title),when=escapeText(preview.when),image=escapeText(preview.image);
  return [
    `<meta name="description" content="${when}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Olympus Forever">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${when}">`,
    `<meta property="og:url" content="${escapeText(preview.url)}">`,
    `<meta property="og:image" content="${image}">`,
    '<meta name="twitter:card" content="summary">',
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${when}">`,
    `<meta name="twitter:image" content="${image}">`
  ].join('\n');
}
/** body is composed by finite server templates, never arbitrary caller HTML. */
export function policyShell(title: string, body: string, { policyNavigation = false, loginPresentation = false, preview }:
  {policyNavigation?:boolean;loginPresentation?:boolean;preview?:EventPreview393} = {}): string {
  const nav = policyNavigation ? '<nav aria-label="Policies"><a href="/legal/privacy">Privacy Policy</a><a href="/legal/terms">Terms of Service</a></nav>' : '';
  const metadata = loginPresentation && preview ? eventMetadata(preview) : olympusSocialMetadata();
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="robots" content="noindex,nofollow"><title>Olympus — ${escapeText(title)}</title>${metadata}<link rel="icon" href="/static/olympus-icon.png"><link rel="stylesheet" href="/static/policies.css"><link rel="stylesheet" href="/static/wow-cursor.css"></head><body class="olympus-policy"><a class="skip-link" href="#policy-content">Skip to content</a><header class="policy-header"><a class="brand" href="/"><img src="/static/olympus-icon.png" alt="" width="40" height="40">Olympus</a>${nav}</header><main id="policy-content" tabindex="-1">${loginPresentation ? '' : `<h1>${escapeText(title)}</h1>`}${body}</main></body></html>`;
  return loginPresentation ? renderImmutablePolicyAssets(html) : html;
}
export function policyHeaders(forms = false): Headers {
  const h = securityHeaders(new Headers({ "Content-Type": "text/html; charset=utf-8" }));
  h.set("Content-Security-Policy", forms ? FORM_POLICY_CSP : STATIC_POLICY_CSP);
  h.set("Referrer-Policy", forms ? "same-origin" : "no-referrer");
  return h;
}
/** Only the login adds same-origin media permission; script-free policy/form headers retain their directives. */
export function loginHeaders(): Headers {
  const h = policyHeaders();
  h.set("Content-Security-Policy", LOGIN_POLICY_CSP);
  h.set("Vary", "Cookie, Save-Data");
  return h;
}
export function htmlResponse(request: Request, title: string, body: string, status = 200, cookie?: string): Response {
  const h = policyHeaders(true);
  if (cookie) h.append("Set-Cookie", cookie);
  return new Response(request.method === "HEAD" ? null : policyShell(title, body), { status, headers: h });
}
export function policyRedirect(location: string, status = 303): Response {
  if (!/^\/(?!\/)[A-Za-z0-9/#?=&_.-]*$/.test(location)) throw new Error("invalid_policy_redirect");
  const h = policyHeaders(); h.set("Location", location);
  return new Response(null, { status, headers: h });
}
