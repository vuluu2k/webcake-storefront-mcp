// SSRF guard for every fetch of a caller-supplied URL (ingest_url, upload_images, read_image,
// clone_page…). The hosted server sits on private networks (VPS 10.0.0.x, Coolify's docker
// network, cloud metadata at 169.254.169.254), so there only public addresses may be reached.
// stdio keeps localhost dev URLs working: the address check is on only after `serve` starts.
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

let hosted = false;
/** Called once by `serve` (src/http.ts). */
export function enableSsrfGuard(): void {
  hosted = true;
}
export function ssrfGuardOn(): boolean {
  return hosted;
}

const MAX_HOPS = 5;
const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], // "this network", incl. 0.0.0.0
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // CGNAT
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // link-local, cloud metadata
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved + broadcast
] as const) blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 128], // unspecified
  ["::1", 128],
  ["fe80::", 10], // link-local
  ["fc00::", 7], // ULA
  ["ff00::", 8], // multicast
] as const) blocked.addSubnet(net, bits, "ipv6");

/** True for an address the hosted server must never reach (IPv4-mapped IPv6 included). */
export function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return blocked.check(ip, "ipv4");
  if (v !== 6) return true; // not an address at all: refuse
  // ::ffff:a.b.c.d / ::ffff:7f00:1 → judge the embedded IPv4 by the v4 rules
  const m = ip.toLowerCase().match(/^::ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/);
  if (m) {
    const v4 = m[1] ?? [parseInt(m[2], 16) >> 8, parseInt(m[2], 16) & 255, parseInt(m[3], 16) >> 8, parseInt(m[3], 16) & 255].join(".");
    return blocked.check(v4, "ipv4");
  }
  return blocked.check(ip, "ipv6");
}

/** Throws unless `url` is http(s) and (hosted) every address its host resolves to is public. */
export async function assertPublicUrl(url: string | URL): Promise<URL> {
  const u = new URL(String(url));
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error(`Only http(s) URLs are allowed (got ${u.protocol}).`);
  if (!hosted) return u;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addrs = await lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new Error(`Cannot resolve ${host}.`);
  // ponytail: DNS-rebinding TOCTOU — fetch resolves the name again after this check, so a host
  // that flips to a private IP in between slips through; pin the checked address with an undici
  // Agent `connect.lookup` if that ever matters.
  const bad = addrs.find((a) => isPrivateIp(a.address));
  if (bad) throw new Error(`Blocked: ${host} resolves to a private/internal address (${bad.address}).`);
  return u;
}

/** fetch() for caller-supplied URLs: every redirect hop is re-checked, at most 5 hops. */
export async function fetchPublic(url: string | URL, init: RequestInit = {}): Promise<Response> {
  let next = String(url);
  for (let hop = 0; ; hop++) {
    await assertPublicUrl(next);
    const res = await fetch(next, { ...init, redirect: "manual" });
    const loc = res.headers.get("location");
    if (res.status < 300 || res.status > 399 || !loc) return res;
    await res.body?.cancel();
    if (hop >= MAX_HOPS) throw new Error(`Too many redirects (> ${MAX_HOPS}) for ${url}.`);
    next = new URL(loc, next).toString();
  }
}
