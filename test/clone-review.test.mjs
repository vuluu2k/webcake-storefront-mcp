// review_clone: the comparison on given measurements, and REVIEW_SCRIPT in a real Chrome (skipped where none runs).
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { REVIEW_SCRIPT, reviewClone, compareWidth, auditWidth, auditPage, designHints, problemIssue } from "../dist/builder/clone-review.js";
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

const P = (kind, id, extra = {}) => ({ kind, id, el: "div", x: 10, y: 10, w: 200, h: 40, text: "some text", ...extra });

test("auditWidth: mỗi loại lỗi bố cục → việc cần sửa có id phần tử, bề rộng và cách sửa; điểm giảm", () => {
  const m = { width: 1440, height: 2000, blocks: [], problems: [
    { kind: "page_overflow", by: 260 }, P("overflow_x", "WIDE", { by: 260, side: "right" }), P("off_screen", "LOGO", { by: 30, side: "left" }),
    P("text_clipped", "CLIP", { by: 48 }), P("text_ellipsis", "ELL"), P("text_overlap", "B", { other: "headline one", other_id: "A" }),
    P("image_broken", "BROKEN", { src: "https://x/y.png" }), P("image_distorted", "IMG", { w: 300, h: 100, natural: [600, 600] }), P("empty_section", "EMPTY", { h: 400 }),
  ] };
  const r = auditWidth(m);
  const by = (k) => r.issues.find((i) => i.kind === k);
  assert.match(by("overflow_x").fix, /260px past the right edge .*scroll sideways at 1440px/);
  assert.equal(by("overflow_x").element_id, "WIDE");
  assert.match(by("off_screen").fix, /cut off 30px at the left edge/);
  assert.match(by("text_clipped").fix, /cut off by 48px .*height auto/);
  assert.match(by("text_ellipsis").fix, /"…"/);
  assert.match(by("text_overlap").fix, /overlaps "headline one" \(A\)/);
  assert.match(by("image_broken").fix, /https:\/\/x\/y.png/);
  assert.match(by("image_distorted").fix, /shown 300×100px, file 600×600 .*object-fit cover, or height 300px/);
  assert.match(by("empty_section").fix, /empty section 400px tall/);
  assert.ok(r.score < 50, `score ${r.score}`);
  assert.equal(auditWidth({ width: 1440, blocks: [] }).score, 100);
  // a page without builder ids says where instead
  assert.equal(problemIssue({ kind: "text_clipped", el: "div.card", by: 10, w: 1, h: 1 }, 768).where, "div.card");
});

test("auditWidth trên điện thoại: chữ dưới 12px và vùng bấm nhỏ", () => {
  const r = auditWidth({ width: 390, blocks: [b("điều khoản sử dụng", 10, 10, 200, { fs: 10, id: "LEGAL" }), b("ok text", 10, 40, 200, { id: "OK" })], problems: [P("tap_target", "TINY", { w: 20, h: 20 })] });
  assert.deepEqual(r.issues.map((i) => [i.kind, i.element_id]).sort(), [["small_text", "LEGAL"], ["tap_target", "TINY"]]);
  assert.match(r.issues.find((i) => i.kind === "small_text").fix, /font-size 10px .*≥ 12px/);
  assert.match(r.issues.find((i) => i.kind === "tap_target").fix, /20×20px .*32×32px/);
  assert.equal(auditWidth({ width: 1440, blocks: [b("điều khoản", 10, 10, 200, { fs: 10 })] }).issues.length, 0, "small text only counts on a phone");
});

test("designHints: nhiều cỡ chữ / màu gần giống, lề section lệch, dòng quá dài", () => {
  const sec = (id, y) => ({ id, y, h: 300 });
  const m = { width: 1440, height: 1500, sections: [sec("S1", 0), sec("S2", 300), sec("S3", 600), sec("S4", 900)], blocks: [
    b("heading one", 120, 20, 1200, { fs: 40, id: "H1" }), b("body copy a", 120, 80, 400, { id: "T1" }),
    b("heading two", 120, 320, 1200, { fs: 40, id: "H2" }), b("body copy b", 120, 380, 400, { id: "T2" }),
    b("heading three", 120, 620, 1200, { fs: 40, id: "H3" }), b("body copy c", 120, 680, 400, { fs: 17, c: "rgb(10, 10, 10)", id: "T3" }),
    b("heading four", 40, 920, 1360, { fs: 40, id: "H4" }), b("a long paragraph that runs the full width of the page and keeps going", 40, 980, 1300, { h: 60, id: "LONG" }),
  ] };
  const h = designHints(m);
  const k = (x) => h.find((i) => i.kind === x);
  assert.match(k("type_scale").fix, /17px → 16px/);
  assert.deepEqual(k("type_scale").element_ids, ["T3"]);
  assert.match(k("text_colours").fix, /rgb\(10,10,10\) → rgb\(0,0,0\)/);
  assert.deepEqual(k("text_colours").element_ids, ["T3"]);
  assert.deepEqual(k("section_padding").element_ids, ["S4"]);
  assert.match(k("section_padding").fix, /40px .*120px/);
  assert.deepEqual(k("long_lines").element_ids, ["LONG"]);
  const a = auditPage({ 1440: m });
  assert.ok(a.score < 100 && a.score >= 90, `hints cost a little: ${a.score}`);
  assert.equal(a.hints.length, 4);
});

test("compareWidth: nền sau chữ và ảnh lớn theo từng section (thiếu ảnh, sai cỡ ảnh, sai màu nền)", () => {
  const S = { width: 1440, height: 1200, blocks: [b("hero title", 100, 100, 600, { bg: "rgb(20, 30, 40)", bgi: 1 }), b("story", 100, 700, 600, { bg: "rgb(250, 240, 230)", bgi: 0 })],
    images: [{ x: 800, y: 80, w: 500, h: 400, src: "https://src/hero.jpg" }, { x: 800, y: 650, w: 400, h: 300, src: "https://src/story.jpg" }, { x: 100, y: 800, w: 300, h: 200, src: "https://src/extra.jpg" }] };
  const C = { width: 1440, height: 1200, sections: [{ id: "SEC1", y: 0, h: 600 }, { id: "SEC2", y: 600, h: 600 }],
    blocks: [b("hero title", 100, 100, 600, { id: "T", bg: "rgb(20, 30, 40)", bgi: 0, bgid: "SEC1" }), b("story", 100, 700, 600, { id: "S", bg: "rgb(255, 255, 255)", bgi: 0, bgid: "SEC2" })],
    images: [{ x: 800, y: 80, w: 500, h: 400, id: "IMG1" }, { x: 800, y: 650, w: 200, h: 150, id: "IMG2" }] };
  const r = compareWidth(S, C);
  const k = (x) => r.issues.filter((i) => i.kind === x);
  assert.equal(k("background").length, 1, "a near-white is not a different background");
  assert.equal(k("background")[0].element_id, "SEC1");
  assert.match(k("background")[0].fix, /background picture\/gradient missing/);
  assert.deepEqual(k("image_size").map((i) => [i.element_id, i.fix]), [["IMG2", "image 200×150px → 400×300px at 1440px"]]);
  assert.deepEqual(k("missing_image").map((i) => [i.element_id, i.count]), [["SEC2", 1]]);
  assert.match(k("missing_image")[0].fix, /300×200/);
  assert.equal(r.metrics.bg, 0.5);
  assert.equal(r.metrics.images, 0.5);
  // the same page on both sides: full marks
  const same = compareWidth(S, { ...S, sections: C.sections });
  assert.equal(same.score, 100);
  assert.equal(same.issues.length, 0);
});

test("reviewClone: lỗi bố cục bản clone có mà trang gốc không có thì được liệt kê và trừ điểm", () => {
  const SRCP = { ...SRC, problems: [P("text_ellipsis", undefined)] };
  const ok = reviewClone({ 1440: SRCP }, { 1440: { ...SRCP, blocks: SRC.blocks.map((x) => ({ ...x, id: "X" })) } });
  assert.equal(ok.score, 100, "the source's own problems are not the clone's fault");
  const bad = reviewClone({ 1440: SRCP }, { 1440: { ...SRCP, blocks: SRC.blocks.map((x) => ({ ...x, id: "X" })), problems: [P("text_ellipsis"), { kind: "page_overflow", by: 80 }, P("overflow_x", "ROW", { by: 80, side: "right" })] } });
  assert.ok(bad.score <= 85, `score ${bad.score}`);
  assert.deepEqual(bad.issues.map((i) => i.kind), ["page_overflow", "overflow_x"]);
  assert.equal(bad.issues[1].element_id, "ROW");
  assert.equal(bad.widths["1440"].broken, 2);
});

test("audit_page tool: đo sẵn → điểm, lỗi, gợi ý và bước tiếp theo", async () => {
  const api = new Proxy({}, { get: (_, k) => (k === "siteId" ? "S1" : async () => null) });
  const t = toolsOf(createServer(api, { tools: "all" }));
  const page = { 1440: { width: 1440, height: 900, blocks: [b("hello", 0, 0, 100)], problems: [P("text_overlap", "B", { other: "a", other_id: "A" })] }, 390: { width: 390, height: 900, blocks: [b("hello", 0, 0, 100)] } };
  const r = JSON.parse((await t.audit_page.handler({ url: "https://preview.example/p", page: JSON.stringify(page) }, {})).content[0].text);
  assert.equal(r.widths["390"].score, 100);
  assert.equal(r.widths["1440"].score, 94);
  assert.deepEqual(r.issues.map((i) => [i.kind, i.element_id, i.widths]), [["text_overlap", "B", [1440]]]);
  assert.match(r.next, /update_page_elements/);
});

let chromium;
try { ({ chromium } = await import("playwright-core")); } catch {}
const browser = chromium && (await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }).catch(() => null));
after(() => browser?.close());

test("REVIEW_SCRIPT trong Chrome: khối chữ, cỡ chữ, id phần tử và section", { skip: !browser && "no Chrome" }, async () => {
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
  assert.deepEqual(m.problems, []);
});

const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
test("REVIEW_SCRIPT trong Chrome: tràn ngang, chữ đè, chữ bị cắt, dấu …, ảnh méo / hỏng, section rỗng — đúng id phần tử", { skip: !browser && "no Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.setContent(`<body style="margin:0;font:16px sans-serif">
    <div class="x-section" id="S1" style="padding:20px"><div class="x-element" id="WIDE" style="width:1700px;height:40px">wide bar</div></div>
    <div class="x-section" id="S2" style="position:relative;height:320px;background:rgb(10, 20, 30);color:#fff">
      <p class="x-element" id="A" style="position:absolute;top:20px;left:20px;margin:0;font-size:24px">Overlapping headline one</p>
      <p class="x-element" id="B" style="position:absolute;top:26px;left:30px;margin:0;font-size:24px">Overlapping headline two</p>
      <div class="x-element" id="CLIP" style="position:absolute;top:100px;left:20px;width:200px;height:30px;overflow:hidden"><p style="margin:0">a paragraph long enough to wrap over several lines inside a box that is far too short for it</p></div>
      <div class="x-element" id="ELL" style="position:absolute;top:200px;left:20px;width:100px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">a very long single line of text</div>
      <img class="x-element" id="IMG" src="${PNG}" style="position:absolute;top:100px;left:400px;width:300px;height:100px">
      <img class="x-element" id="BROKEN" src="data:image/png;base64,AAAA" style="position:absolute;top:100px;left:800px;width:100px;height:100px">
      <p class="x-element" id="FINE" style="position:absolute;top:260px;left:400px;margin:0">nothing wrong here</p>
    </div>
    <div class="x-section" id="EMPTY" style="height:400px"></div></body>`);
  const m = await page.evaluate(REVIEW_SCRIPT);
  const ids = (k) => m.problems.filter((p) => p.kind === k).map((p) => p.id);
  assert.ok(m.problems.some((p) => p.kind === "page_overflow" && p.by === 280));
  assert.deepEqual(ids("overflow_x"), ["WIDE"]);
  assert.deepEqual(ids("text_overlap"), ["B"]);
  assert.equal(m.problems.find((p) => p.kind === "text_overlap").other_id, "A");
  assert.deepEqual(ids("text_clipped"), ["CLIP"]);
  assert.deepEqual(ids("text_ellipsis"), ["ELL"]);
  assert.deepEqual(ids("image_distorted"), ["IMG"]);
  assert.deepEqual(ids("image_broken"), ["BROKEN"]);
  assert.deepEqual(ids("empty_section"), ["EMPTY"]);
  assert.ok(!m.problems.some((p) => p.id === "FINE" || p.id === "A"), JSON.stringify(m.problems));
  assert.deepEqual(m.images.map((i) => i.id), ["IMG"]);
  const a = m.blocks.find((x) => x.id === "A");
  assert.deepEqual([a.bg, a.bgi, a.bgid], ["rgb(10, 20, 30)", 0, "S2"]);
  const audit = auditPage({ 1440: m });
  assert.ok(audit.score < 50, `score ${audit.score}`);
  assert.equal(audit.issues[0].kind, "page_overflow");
  await page.close();
});

test("REVIEW_SCRIPT trong Chrome ở 390px: vùng bấm nhỏ (link trong câu được miễn), chữ bị khung cắt khỏi màn hình", { skip: !browser && "no Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  await page.setContent(`<body style="margin:0;overflow-x:hidden"><div class="x-section" id="S1" style="padding:10px">
    <a class="x-element" id="TINY" href="#" style="display:inline-block;width:20px;height:20px">x</a>
    <p class="x-element" id="P">Read the <a href="#">terms</a> before you buy anything from this shop.</p>
    <div class="x-element" id="SIDE" style="margin-left:300px;width:200px">sticks out of the phone screen</div>
    <p class="x-element" id="SMALL" style="font-size:10px">tiny legal text</p></div></body>`);
  const m = await page.evaluate(REVIEW_SCRIPT);
  const ids = (k) => m.problems.filter((p) => p.kind === k).map((p) => p.id);
  assert.deepEqual(ids("tap_target"), ["TINY"]);
  assert.deepEqual(ids("off_screen"), ["SIDE"], "body clips it: cut off, no sideways scroll");
  assert.deepEqual(ids("overflow_x"), []);
  assert.ok(auditWidth(m).issues.some((i) => i.kind === "small_text" && i.element_id === "SMALL"));
  await page.close();
});
