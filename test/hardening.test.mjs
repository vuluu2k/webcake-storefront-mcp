// Security hardening: SSRF guard, per-session result cache, draft ↔ site, login state, config file mode.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer as createHttp } from "node:http";
import { mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.WEBCAKE_CONFIG_DIR = join(mkdtempSync(join(tmpdir(), "wc-hard-")), "cfg");
const { isPrivateIp, assertPublicUrl, fetchPublic, enableSsrfGuard } = await import("../dist/ssrf.js");
const { cacheLarge, cachePut, getCached } = await import("../dist/tools/result-cache.js");
const { createDraft, getDraft, listDrafts, delDraft } = await import("../dist/persistence/draft-cache.js");
const { runLogin } = await import("../dist/auth/login.js");
const { createServer } = await import("../dist/server.js");
const { toolsOf } = await import("./tools-of.mjs");

test("isPrivateIp: loopback/private/link-local/CGNAT/ULA/site-local/multicast + IPv4 nhúng trong IPv6 (mapped, compatible, SIIT, NAT64, 6to4) bị chặn, địa chỉ public thì không", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255",
    "::", "::1", "fe80::1", "fc00::1", "fd12:3456::1", "ff02::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe", "not-an-ip",
    "::127.0.0.1", "::a00:1", "::ffff:0:10.0.0.1", "64:ff9b::a9fe:a9fe", "64:ff9b::127.0.0.1", "2002:c0a8:101::1", "2002:7f00:1::", "fec0::1", "fe80::1%en0"])
    assert.equal(isPrivateIp(ip), true, ip);
  for (const ip of ["93.184.216.34", "8.8.8.8", "172.32.0.1", "100.128.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8", "::8.8.8.8", "64:ff9b::808:808", "2002:808:808::1"])
    assert.equal(isPrivateIp(ip), false, ip);
});

test("fetchPublic: chỉ http(s), mỗi bước redirect kiểm lại, tối đa 5 bước", async () => {
  const srv = createHttp((req, res) => {
    if (req.url === "/file") return res.writeHead(302, { location: "file:///etc/passwd" }).end();
    if (req.url === "/ok") return res.end("ok");
    if (req.url === "/to-ok") return res.writeHead(302, { location: "/ok" }).end();
    res.writeHead(302, { location: "/loop" }).end();
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    await assert.rejects(assertPublicUrl("file:///etc/passwd"), /http\(s\)/);
    assert.equal(await (await fetchPublic(`${base}/to-ok`)).text(), "ok"); // stdio: localhost allowed
    await assert.rejects(fetchPublic(`${base}/file`), /http\(s\)/);
    await assert.rejects(fetchPublic(`${base}/loop`), /Too many redirects/);
    // hosted (serve): internal addresses refused, literal or by name
    enableSsrfGuard();
    for (const u of [`${base}/ok`, "http://localhost/", "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://169.254.169.254/latest/meta-data/", "http://0x7f.1/"])
      await assert.rejects(assertPublicUrl(u), /private|internal/, u);
    // a public host redirecting inward is caught at the hop (fetch stubbed: no network)
    const realFetch = globalThis.fetch;
    const seen = [];
    globalThis.fetch = async (u) => (seen.push(u), new Response(null, { status: 302, headers: { location: "http://127.0.0.1:8789/health" } }));
    try {
      await assert.rejects(fetchPublic("http://8.8.8.8/r"), /private|internal/);
      assert.deepEqual(seen, ["http://8.8.8.8/r"]);
    } finally {
      globalThis.fetch = realFetch;
    }
  } finally {
    srv.close();
  }
});

test("result cache: id ngẫu nhiên, phiên khác không đọc được", async () => {
  const a = {}, b = {};
  const big = "x".repeat(30000);
  const h1 = cacheLarge(a, "one", big), h2 = cacheLarge(a, "two", big);
  assert.match(h1.cache_id, /^cache-[0-9a-f-]{36}$/);
  assert.notEqual(h1.cache_id, h2.cache_id);
  const ref = cachePut(a, "clone", "{}");
  assert.match(ref, /^clone-[0-9a-f-]{36}$/);
  assert.equal(getCached(a, ref).text, "{}");
  assert.equal(getCached(b, ref), undefined);
  // through the tools, as another session would call them
  const api = (site) => new Proxy({}, { get: (_, k) => (k === "siteId" ? site : async () => null) });
  const tb = toolsOf(createServer(api("S"), { tools: "all" }));
  const read = JSON.parse((await tb.read_cached_result.handler({ cache_id: h1.cache_id, offset: 0, length: 10 }, {})).content[0].text);
  assert.match(read.error, /not found/);
  const list = JSON.parse((await tb.list_cached_results.handler({}, {})).content[0].text);
  assert.equal(list.count, 0);
});

test("draft: chỉ đọc/sửa/xoá được draft của đúng site; site phải được backend xác nhận", async () => {
  const d = await createDraft("SITE-A", { name: "P", slug: "p" });
  await assert.rejects(getDraft(d.draft_id, "SITE-B"), /belongs to another site — switch_site back to it/);
  assert.equal(await getDraft("DRAFT-nope", "SITE-A"), null);
  assert.equal((await getDraft(d.draft_id, "SITE-A")).draft_id, d.draft_id);
  assert.deepEqual(await listDrafts("SITE-B"), []);
  await assert.rejects(delDraft(d.draft_id, "SITE-B"), /another site/);
  assert.ok(await getDraft(d.draft_id, "SITE-A"), "another site can't delete it");

  // A session claiming SITE-A (?site_id=) without access: getSiteInfo fails → every draft tool refuses.
  const fake = (site, owns) =>
    new Proxy({}, { get: (_, k) => (k === "siteId" ? site : k === "token" ? "t" : k === "getSiteInfo" ? async () => (owns ? { data: { id: site } } : Promise.reject(new Error("API 403"))) : k === "listPages" ? async () => ({ data: [] }) : async () => null) });
  const intruder = toolsOf(createServer(fake("SITE-A", false), { tools: "all" }));
  for (const [tool, args] of [["get_page_draft", { draft_id: d.draft_id }], ["list_page_drafts", {}], ["add_draft_section", { draft_id: d.draft_id, section: { type: "section" } }], ["clear_page_draft", { draft_id: d.draft_id }]]) {
    const r = await intruder[tool].handler(args, {});
    assert.match(r.content[0].text, /Cannot access site/, tool);
  }
  assert.ok(await getDraft(d.draft_id, "SITE-A"), "still there");
  // The owner of SITE-B is told the draft is another site's (never shown its content).
  const other = toolsOf(createServer(fake("SITE-B", true), { tools: "all" }));
  assert.match((await other.get_page_draft.handler({ draft_id: d.draft_id }, {})).content[0].text, /belongs to another site — switch_site back to it/);
  // The owner of SITE-A does.
  const owner = toolsOf(createServer(fake("SITE-A", true), { tools: "all" }));
  assert.equal(JSON.parse((await owner.get_page_draft.handler({ draft_id: d.draft_id }, {})).content[0].text).draft_id, d.draft_id);
});

test("login: state thiếu hoặc sai → 400, đúng state mới lưu token; file config chỉ chủ đọc được", async () => {
  const logs = [];
  const orig = console.error;
  console.error = (...a) => logs.push(a.join(" "));
  const done = runLogin(["--no-open", "--port", "0"]);
  try {
    let url;
    for (let i = 0; i < 100 && !url; i++) {
      await new Promise((r) => setTimeout(r, 50));
      url = logs.map((l) => l.match(/https?:\/\/\S+mcp-storefront\S+/)?.[0]).find(Boolean);
    }
    const consent = new URL(url);
    const cb = consent.searchParams.get("redirect_uri");
    const state = consent.searchParams.get("state");
    assert.equal((await fetch(`${cb}?token=evil`)).status, 400);
    assert.equal((await fetch(`${cb}?token=evil&state=nope`)).status, 400);
    assert.equal((await fetch(`${cb}?token=good&wsid=w&state=${state}`)).status, 200);
    await done;
  } finally {
    console.error = orig;
  }
  const { getConfig } = await import("../dist/db.js");
  assert.equal(getConfig("token"), "good");
  const dir = process.env.WEBCAKE_CONFIG_DIR;
  assert.equal(statSync(dir).mode & 0o777, 0o700);
  assert.equal(statSync(join(dir, "config.json")).mode & 0o777, 0o600);
});

test("global source: cache theo phiên + site, phiên/site khác không đọc được qua id", async () => {
  const gs = { id: "GS-1", component: "popup", type: "default", source: JSON.stringify({ id: "POPUP", type: "popup" }) };
  // a fake session api whose backend answers `backend[siteId]`
  const backend = { "SITE-A": [gs] };
  const api = (site) => {
    const state = { siteId: site };
    const list = async () => ({ data: backend[state.siteId] ?? [] });
    return new Proxy(state, {
      get: (t, k) => (k in t ? t[k] : k === "getAllGlobalSources" || k === "getGlobalSources" ? list : k === "getSourceCart" ? async () => ({ data: [] }) : async () => null),
    });
  };
  const detail = (t) => t.get_global_source_detail.handler({ global_source_id: "GS-1" }, {}).then((r) => r.content[0].text);
  const owner = api("SITE-A");
  const a = toolsOf(createServer(owner, { tools: "all" }));
  assert.match(await detail(a), /"id": ?"GS-1"/); // fetched + cached for this session, SITE-A
  // another session (its backend has no GS-1) must not get it from A's cache
  const b = toolsOf(createServer(api("SITE-B"), { tools: "all" }));
  assert.match(await detail(b), /not found/);
  // the same session after switching site doesn't serve SITE-A's entry either
  owner.siteId = "SITE-C";
  assert.match(await detail(a), /not found/);
});

test("switch_site giữa chừng không làm lệch site: draft và cache global source theo site lúc bắt đầu", async () => {
  // draftSite verifies SITE-A; the site flips to SITE-B while getSiteInfo is in flight
  const other = await createDraft("SITE-B", { name: "B", slug: "b" });
  const state = { siteId: "SITE-A", token: "t" };
  const racing = new Proxy(state, {
    get: (t, k) => (k in t ? t[k] : k === "getSiteInfo" ? async () => ((t.siteId = "SITE-B"), { data: { id: "SITE-A" } }) : async () => null),
  });
  const r = JSON.parse((await toolsOf(createServer(racing, { tools: "all" })).list_page_drafts.handler({}, {})).content[0].text);
  assert.ok(!r.drafts.some((x) => x.draft_id === other.draft_id), "SITE-B was never verified");

  // a global-source list fetched for SITE-A lands under SITE-A even if the site flipped meanwhile
  const gs = { id: "GS-R", component: "popup", type: "default", source: JSON.stringify({ id: "POPUP", type: "popup" }) };
  const st = { siteId: "SITE-A" };
  const flip = new Proxy(st, {
    get: (t, k) => (k in t ? t[k] : k === "getAllGlobalSources" ? async () => (t.siteId === "SITE-A" ? ((t.siteId = "SITE-B"), { data: [gs] }) : { data: [] }) : async () => ({ data: [] })),
  });
  const t = toolsOf(createServer(flip, { tools: "all" }));
  // first call: fetched for SITE-A (site flips during it) — B must not be served A's entry
  await t.get_global_source_detail.handler({ global_source_id: "GS-R" }, {});
  assert.match((await t.get_global_source_detail.handler({ global_source_id: "GS-R" }, {})).content[0].text, /not found/);
});

test("set_image_alts: alt_path đi qua __proto__/constructor/prototype bị từ chối, không làm bẩn Object.prototype", async () => {
  const source = JSON.stringify({ id: "ROOT", type: "page", children: [{ id: "IMG-1", type: "image", specials: {}, bp1: { config: {} } }] });
  const fake = new Proxy({ siteId: "S" }, {
    get: (t, k) => (k in t ? t[k] : k === "listPages" ? async () => ({ data: [{ id: "P1", source: { source } }] }) : async () => null),
  });
  const t = toolsOf(createServer(fake, { tools: "all" }));
  for (const alt_path of ["__proto__.alt", "constructor.prototype.alt", "specials.__proto__.image_alt"]) {
    const r = await t.set_image_alts.handler({ items: [{ source_type: "page", source_id: "P1", element_id: "IMG-1", alt: "x", alt_path }], dry_run: true }, {});
    assert.match(r.content[0].text, /not an alt field/, alt_path);
  }
  assert.equal({}.alt, undefined);
  assert.equal({}.image_alt, undefined);
});
