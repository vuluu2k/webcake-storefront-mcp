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
  ["fe80::", 10], // link-local
  ["fec0::", 10], // site-local (deprecated, still routed by some stacks)
  ["fc00::", 7], // ULA
  ["ff00::", 8], // multicast
] as const) blocked.addSubnet(net, bits, "ipv6");

/** The 8 16-bit groups of an IPv6 address (zone id dropped). */
function groups(ip: string): number[] {
  const h = new URL(`http://[${ip.split("%")[0]}]`).hostname.slice(1, -1); // normalised: a.b.c.d → hex
  const [l, r] = h.split("::");
  const L = l ? l.split(":") : [];
  const R = r ? r.split(":") : [];
  return [...L, ...Array(8 - L.length - R.length).fill("0"), ...R].map((g) => parseInt(g, 16));
}

/** The IPv4 an IPv6 address carries, for the forms a stack may route as IPv4: IPv4-compatible
 *  ::/96 (incl. :: and ::1), mapped ::ffff:0:0/96, SIIT ::ffff:0:0:0/96, NAT64 64:ff9b::/96, 6to4 2002::/16. */
function embeddedV4(g: number[]): string | undefined {
  const v4 = (a: number, b: number) => [a >> 8, a & 255, b >> 8, b & 255].join(".");
  const zero = (from: number, to: number) => g.slice(from, to).every((x) => x === 0);
  if (zero(0, 6) || (zero(0, 5) && g[5] === 0xffff) || (zero(0, 4) && g[4] === 0xffff && g[5] === 0)) return v4(g[6], g[7]);
  if (g[0] === 0x64 && g[1] === 0xff9b && zero(2, 6)) return v4(g[6], g[7]);
  if (g[0] === 0x2002) return v4(g[1], g[2]);
}

/** True for an address the hosted server must never reach (IPv4 embedded in IPv6 included). */
export function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return blocked.check(ip, "ipv4");
  if (v !== 6) return true; // not an address at all: refuse
  const g = groups(ip);
  const v4 = embeddedV4(g);
  if (v4) return blocked.check(v4, "ipv4");
  return blocked.check(g.map((x) => x.toString(16)).join(":"), "ipv6");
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
