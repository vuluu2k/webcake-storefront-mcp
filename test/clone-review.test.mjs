// review_clone: the comparison on given measurements, and REVIEW_SCRIPT in a real Chrome (skipped where none runs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { REVIEW_SCRIPT, reviewClone, compareWidth } from "../dist/builder/clone-review.js";
import { createServer } from "../dist/server.js";
import { toolsOf } from "./tools-of.mjs";

const b = (t, x, y, w, extra = {}) => ({ t, x, y, w, h: 20, fs: 16, fw: 400, c: "rgb(0, 0, 0)", ...extra });
const SRC = {
  width: 1440, height: 2000,
  blocks: [b("welcome to the shop", 100, 100, 600, { fs: 40, fw: 700 }), b("fresh shirts every week", 100, 160, 600), b("about us", 100, 900, 300), b("we sew in hanoi since 2010", 800, 900, 400), b("contact", 100, 1500, 200)],
};
const CLONE = {
  width: 1440, height: 2600,
  sections: [{ id: "SEC1", y: 0, h: 400 }, { id: "SEC2", y: 400, h: 1100 }, { id: "SEC3", y: 1500, h: 300 }],
  blocks: [
    b("welcome to the shop", 100, 100, 600, { fs: 24, fw: 400, id: "TITLE" }),
    b("fresh shirts every week", 100, 160, 600, { id: "SUB" }),
    // the two columns stacked instead of side by side, and the section much taller
    b("about us", 100, 500, 300, { id: "ABOUT" }),
    b("we sew in hanoi since 2010", 100, 560, 1200, { id: "STORY" }),
  ],
};

test("compareWidth: chữ mất, sai cỡ chữ, lệch vị trí, section cao hơn — theo id phần tử của bản clone", () => {
  const r = compareWidth(SRC, CLONE);
  assert.equal(r.metrics.text, 0.8);
  const kinds = (k) => r.issues.filter((i) => i.kind === k);
  assert.deepEqual(kinds("type").map((i) => i.element_id), ["TITLE"]);
  assert.match(kinds("type")[0].fix, /font-size 24px → 40px; font-weight 400 → 700/);
  assert.deepEqual(kinds("position").map((i) => i.element_id), ["STORY"]);
  assert.match(kinds("position")[0].fix, /700px too far left; width 1200px → 400px/);
  assert.deepEqual(kinds("missing_text").map((i) => i.text), ["contact"]);
  assert.equal(kinds("page_height").length, 1);
  assert.ok(r.score < 90);
});

test("reviewClone: gộp một phần tử lệch ở nhiều màn hình thành một việc, điểm theo từng màn hình", () => {
  const narrow = (m, w) => ({ ...m, width: w });
  const r = reviewClone({ 1440: SRC, 390: narrow(SRC, 390) }, { 1440: CLONE, 390: narrow(CLONE, 390) });
  assert.deepEqual(Object.keys(r.widths).sort(), ["1440", "390"]);
  const title = r.issues.filter((i) => i.kind === "type" && i.element_id === "TITLE");
  assert.equal(title.length, 1);
  assert.deepEqual(title[0].widths.sort(), [1440, 390]);
  assert.ok(!("weight" in title[0]));
  // identical pages: full marks, nothing to fix
  const same = reviewClone({ 1440: SRC }, { 1440: { ...SRC, blocks: SRC.blocks.map((x) => ({ ...x, id: "X" })) } });
  assert.equal(same.score, 100);
  assert.equal(same.issues.length, 0);
});

test("review_clone tool: đo sẵn → điểm, việc cần sửa và bước tiếp theo", async () => {
  const api = new Proxy({}, { get: (_, k) => (k === "siteId" ? "S1" : async () => null) });
  const t = toolsOf(createServer(api, { tools: "all" }));
  const r = JSON.parse((await t.review_clone.handler({ source_url: "https://shop.example/", clone_url: "https://preview.example/p", source: { 1440: SRC }, clone: JSON.stringify({ 1440: CLONE }) }, {})).content[0].text);
  assert.ok(r.score < 90);
  assert.ok(r.issues.length >= 4);
  assert.match(r.next, /update_page_elements/);
});

let chromium;
try { ({ chromium } = await import("playwright-core")); } catch {}
const browser = chromium && (await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }).catch(() => null));

test("REVIEW_SCRIPT trong Chrome: khối chữ, cỡ chữ, id phần tử và section", { skip: !browser && "no Chrome" }, async (t) => {
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.setContent(`<body style="margin:0"><div class="x-section" id="S1" style="padding:40px"><h1 class="x-element" id="H" style="font-size:40px">Hello <b>shop</b></h1>
    <p class="x-element" id="P">Fresh shirts</p><div style="position:fixed;bottom:0;left:0;width:200px;height:50px">Chat with us</div></div></body>`);
  const m = await page.evaluate(REVIEW_SCRIPT);
  assert.equal(m.width, 1440);
  assert.deepEqual(m.sections.map((s) => s.id), ["S1"]);
  const hello = m.blocks.find((x) => x.t === "hello shop");
  assert.equal(hello.id, "H");
  assert.equal(hello.fs, 40);
  assert.ok(m.blocks.some((x) => x.t === "fresh shirts" && x.id === "P"));
  assert.ok(!m.blocks.some((x) => /chat/.test(x.t)), "a fixed overlay is not measured");
});
