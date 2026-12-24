import { test } from "node:test";
import assert from "node:assert/strict";
import { snapshotToSource, CLONE_SCRIPT, pageSlug } from "../dist/builder/clone.js";
import { closestGoogleFont } from "../dist/builder/google-fonts.js";
import { validatePage, walk } from "../dist/builder/page.js";
import { PRICE } from "../dist/builder/native-first.js";
import { createServer } from "../dist/server.js";
import { toolsOf } from "./tools-of.mjs";

const T = (x, y, w, h, text, extra = {}) => ({ k: "text", x, y, w, h, tag: "p", html: text, text, style: { fontSize: 16, color: "rgb(0, 0, 0)", textAlign: "start" }, ...extra });

// A captured page: header (logo + 3 links far right), dark hero (centred heading + button),
// a row of 3 cards, a contact form, a fixed chat bubble that was skipped.
const SNAP = {
  url: "https://example.com/", title: "Ex", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 120,
  skipped: { "fixed overlay (chat widget, cookie bar, sticky button)": 1 },
  sections: [
    { k: "section", role: "header", x: 0, y: 0, w: 1440, h: 60, style: { bg: "rgba(255, 255, 255, 0.8)" }, pad: { t: 16, r: 64, b: 16, l: 64 },
      content: { k: "group", dir: "row", gap: 24, x: 64, y: 16, w: 1312, h: 28, kids: [
        T(64, 16, 80, 28, "Brand", { tag: "p" }),
        { k: "group", dir: "row", gap: 24, x: 1200, y: 18, w: 176, h: 24, kids: [T(1200, 18, 40, 24, "About", { href: "https://example.com/about" }), T(1264, 18, 40, 24, "Shop", { href: "https://example.com/shop" }), T(1328, 18, 48, 24, "Call", { href: "tel:0900" })] },
      ] } },
    { k: "section", x: 0, y: 60, w: 1440, h: 420, style: { bg: "rgb(15, 23, 42)", bgImage: "https://content.pancake.vn/test/hero.jpg" }, pad: { t: 120, r: 64, b: 120, l: 64 },
      content: { k: "group", dir: "col", gap: 16, x: 64, y: 180, w: 1312, h: 180, kids: [
        T(470, 180, 500, 64, "Big headline", { tag: "h1", style: { fontSize: 56, fontWeight: "700", color: "rgb(255, 255, 255)", textAlign: "center" } }),
        { k: "button", x: 660, y: 300, w: 120, h: 46, text: "Buy now", href: "https://example.com/buy", style: { bg: "rgb(249, 115, 22)", radius: 8, color: "rgb(255, 255, 255)", fontSize: 16, fontWeight: "600", padX: 28 } },
      ] } },
    { k: "section", x: 0, y: 480, w: 1440, h: 400, style: {}, pad: { t: 96, r: 0, b: 96, l: 0 },
      content: { k: "group", dir: "row", gap: 32, x: 170, y: 576, w: 1100, h: 300, kids: [0, 1, 2].map((i) => ({
        k: "box", x: 170 + i * 378, y: 576, w: 346, h: 300, style: { bg: "rgb(248, 250, 252)", radius: 16 }, pad: { t: 24, r: 24, b: 24, l: 24 },
        content: { k: "group", dir: "col", gap: 12, x: 194 + i * 378, y: 600, w: 298, h: 250, kids: [
          { k: "image", x: 194 + i * 378, y: 600, w: 298, h: 180, src: `https://content.pancake.vn/test/${i}.jpg`, alt: "card" },
          T(194 + i * 378, 792, 298, 24, `Card ${i}`, { tag: "h3" }),
        ] },
      })) } },
    { k: "section", x: 0, y: 880, w: 1440, h: 300, style: {}, pad: { t: 80, r: 64, b: 80, l: 64 },
      content: { k: "form", x: 744, y: 960, w: 632, h: 200, fields: [
        { tag: "input", type: "text", name: "name", label: "", placeholder: "Your name", required: true, h: 41, style: { border: "1px solid rgb(204, 204, 204)", radius: 6, color: "rgb(0, 0, 0)", fontSize: 14 } },
        { tag: "input", type: "email", name: "email", label: "", placeholder: "Email", required: false, h: 41, style: {} },
        { tag: "textarea", type: "textarea", name: "msg", label: "", placeholder: "Message", required: false, h: 56, style: {} },
      ], submit: "Send", submitStyle: { bg: "rgb(17, 17, 17)", color: "rgb(255, 255, 255)", h: 46 }, style: {} } },
  ],
};

const nodes = (source) => {
  const out = [];
  walk(source, (n) => (out.push(n), true));
  return out;
};

test("clone: snapshot → section native, không lỗi validate, không embed/custom code", () => {
  const out = snapshotToSource(SNAP);
  assert.equal(out.source.sections.length, 4);
  assert.deepEqual(out.roles, ["header", "content", "content", "content"]);
  const v = validatePage(out.source);
  assert.equal(v.valid, true, JSON.stringify(v.errors));
  // hug columns (max-c) have no builder-format equivalent yet: reported, not hidden
  assert.deepEqual((v.warnings || []).filter((w) => !/^\[GRID_FORMAT\].*"max-c"/.test(w)), []);
  const all = nodes(out.source);
  assert.ok(!all.some((n) => n.type === "embed"));
  assert.ok(out.notes.some((n) => n.startsWith("skipped: fixed overlay")));
  assert.equal(out.images.length, 4); // 3 card images + the hero's background picture (rehosted too)
  assert.ok(out.images.includes("https://content.pancake.vn/test/hero.jpg"));
});

test("clone: link cả khối → text + open_link (giữ màu), tel: → phone_call; form = subscribe, khung ô trên form", () => {
  const all = nodes(snapshotToSource(SNAP).source);
  const about = all.find((n) => n.specials?.text === "About");
  assert.equal(about.events[0].action, "open_link");
  assert.equal(about.events[0].link_target, "/about"); // the source site's own page → this store's
  assert.ok(!/<a /.test(about.specials.text));
  assert.equal(all.find((n) => n.specials?.text === "Call").events[0].action, "phone_call");
  const form = all.find((n) => n.type === "form");
  assert.equal(form.specials.type, "subscribe");
  assert.equal(form.runtime.style.borderWidth, "1px");
  assert.deepEqual(form.children.map((c) => c.type), ["input", "email", "text-area", "submit-button"]);
});

test("clone: hàng giữ tỉ lệ cột + căn vị trí; nền màu nằm dưới ảnh; hàng nhỏ không gãy trên mobile", () => {
  const src = snapshotToSource(SNAP).source;
  const hero = src.sections[1];
  assert.match(hero.runtime.style.background, /^url\(https:\/\/content\.pancake\.vn\/test\/hero\.jpg\) rgb\(15, 23, 42\)$/);
  const button = nodes(src).find((n) => n.type === "button");
  assert.deepEqual(button.runtime.config.constraintX, ["centerLeft"]);
  const cards = src.sections[2].children[0];
  assert.equal(cards.runtime.config.__row.cols, 3);
  assert.deepEqual(cards.runtime.config.constraintX, ["centerLeft"]); // a 1100px row centred in the section
  const links = src.sections[0].children[0].children[1];
  assert.equal(links.runtime.config.__row.collapse.bp4, 3);
  // translucent header colour is laid over the page colour only when the page isn't white
  const dark = snapshotToSource({ ...SNAP, pageBg: "rgb(8, 9, 10)" }).source.sections[0];
  assert.match(dark.runtime.style.background, /^linear-gradient\(rgba\(255, 255, 255, 0\.8\), rgba\(255, 255, 255, 0\.8\)\), rgb\(8, 9, 10\)$/);
});

test("clone_page tool: snapshot → source_ref; build_page đọc được cache:…; thiếu url/snapshot thì báo", async () => {
  const api = new Proxy({}, { get: (_, k) => (k === "siteId" ? "S1" : k === "listPages" ? async () => ({ data: [] }) : async () => null) });
  const t = toolsOf(createServer(api, { tools: "all" }));
  const r = JSON.parse((await t.clone_page.handler({ snapshot: SNAP }, {})).content[0].text);
  assert.match(r.source_ref, /^cache:clone-[0-9a-f-]{36}$/); // random: another session can't guess it
  assert.equal(r.validation.valid, true);
  assert.equal(r.outline.length, 4);
  const dry = JSON.parse((await t.build_page.handler({ name: "Clone", slug: "clone", source: r.source_ref, dry_run: true }, {})).content[0].text);
  assert.equal(dry.validation.valid, true);
  assert.equal(dry.request.sections, 4);
  const miss = await t.clone_page.handler({}, {});
  assert.match(miss.content[0].text, /url or snapshot/);
  const script = JSON.parse((await t.get_clone_script.handler({}, {})).content[0].text);
  assert.ok(script.script.startsWith("(async function captureInPage") && script.script === CLONE_SCRIPT);
  // the multi-width contract: an async function of snapshot.probe, run at each probe width
  assert.equal(typeof new Function(`return ${script.probe_script}`)(), "function");
  assert.deepEqual(script.probe_widths, { bp2: 1100, bp3: 768, bp4: 390 });
});

test("clone: số cột đo từ trang gốc theo breakpoint; cụm nhỏ co theo nội dung; <details> → collapse; ảnh nhỏ giữ px", () => {
  const pills = { k: "group", dir: "row", key: "2/1", gap: 12, x: 48, y: 10, w: 400, h: 36, kids: ["Tất cả", "Trong nhà", "Ngoài trời", "Chậu"].map((t, i) => ({ k: "box", x: 48 + i * 100, y: 10, w: 88, h: 36, style: { border: "1px solid rgb(209, 213, 219)", radius: 999 }, pad: { t: 8, r: 16, b: 8, l: 16 }, content: T(64 + i * 100, 18, 56, 20, t) })) };
  const grid = { k: "group", dir: "row", key: "3", gap: 24, x: 48, y: 80, w: 1344, h: 300, kids: [0, 1, 2, 3].map((i) => ({ k: "image", x: 48 + i * 342, y: 80, w: 318, h: 300, src: `https://content.pancake.vn/test/${i}.jpg` })) };
  const faq = { k: "accordion", x: 48, y: 400, w: 700, h: 80, title: "Có giao hàng không?", titleStyle: { fontSize: 16, fontWeight: "700" }, style: {}, body: T(48, 440, 700, 24, "Có, trước 11 giờ.") };
  const quote = { k: "group", dir: "row", key: "4", gap: 24, x: 48, y: 500, w: 700, h: 96, kids: [{ k: "image", x: 48, y: 500, w: 96, h: 96, src: "https://content.pancake.vn/test/a.jpg" }, T(168, 530, 580, 24, "Bánh ngon nhất.")] };
  const snap = { ...SNAP, sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 700, style: {}, pad: {}, content: { k: "group", dir: "col", gap: 20, x: 48, y: 10, w: 1344, h: 690, kids: [pills, grid, faq, quote] } }], columns: { bp2: { "2/1": 4, 3: 4, 4: 2 }, bp3: { "2/1": 4, 3: 2, 4: 1 }, bp4: { "2/1": 3, 3: 2, 4: 1 } } };
  const [p, g, f, q] = snapshotToSource(snap).source.sections[0].children;
  assert.deepEqual(p.runtime.config.__row.collapse, { bp1: null, bp2: 4, bp3: 4, bp4: 3 });
  assert.equal(p.runtime.config.__row.hug, true);
  assert.ok(p.runtime.config.columns.every((col) => col.unit === "max-c"));
  assert.deepEqual([g.runtime.config.__row.collapse.bp3, g.runtime.config.__row.collapse.bp4], [2, 2]);
  assert.equal(f.type, "collapse");
  assert.equal(f.specials.name, "Có giao hàng không?");
  assert.deepEqual(f.children.map((c) => c.type), ["collapse-content"]);
  const avatar = q.children[0];
  assert.equal(avatar.runtime.config.widthUnit, "px");
  assert.deepEqual(avatar.runtime.config.constraintX, ["centerLeft"]);
  assert.equal(validatePage(snapshotToSource(snap).source).valid, true);
});

test("clone: slider → carousel giữ mọi thẻ, số thẻ hiện cùng lúc theo từng breakpoint; slide bị bỏ không tính vào coverage", async () => {
  const cards = Array.from({ length: 10 }, (_, i) => ({ k: "image", x: 60 + i * 340, y: 100, w: 320, h: 400, src: `https://content.pancake.vn/test/c${i}.jpg` }));
  const slider = { k: "group", dir: "row", key: "5/1", slider: 4, gap: 20, x: 60, y: 100, w: 1320, h: 400, kids: cards };
  const snap = { ...SNAP, textTotal: 100, offscreenText: 60, columns: { bp3: { "5/1": 6 }, bp4: { "5/1": 2 } }, slides: { bp3: { "5/1": [40, 12] } },
    sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 600, style: {}, pad: {}, content: { k: "group", dir: "col", gap: 20, x: 60, y: 40, w: 1320, h: 460, kids: [T(60, 40, 600, 40, "x".repeat(40)), slider] } }] };
  const out = snapshotToSource(snap);
  const car = out.source.sections[0].children[1];
  assert.equal(car.type, "carousel"); // a track that slides, not a grid of every card
  assert.equal(car.children.length, 10);
  assert.equal(car.runtime.config.slideItems, 10);
  assert.equal(car.runtime.config.slideWidthUnit, "%");
  assert.equal(car.runtime.config.relSlideWidth, 25); // 4 in view (no window measured)
  assert.equal(car.specials.autoplay, "off");
  // per breakpoint: the probed card width, else ~3 on a tablet / ~2 on a phone
  assert.deepEqual(car.runtime.responsive.bp3.config, { relSlideWidth: 40, columnGap: 12 });
  assert.equal(car.runtime.responsive.bp4.config.relSlideWidth, 45);
  const { finalizeForRender } = await import("../dist/builder/page.js");
  finalizeForRender(out.source);
  assert.deepEqual(["bp1", "bp3", "bp4"].map((bp) => car[bp].config.relSlideWidth), [25, 40, 45]);
  assert.deepEqual(car.children.map((k) => k.bp4.config.columnStart), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); // one track, never wrapped
  assert.equal(out.stats.text_coverage_pct, 100); // 40 of the 100 - 60 left out
  assert.ok(out.notes.some((n) => /left-out slides held 60 characters/.test(n)));
  assert.equal(validatePage(out.source).valid, true);
});

test("clone: carousel không nhận số đo khổ hẹp cho thấy mọi thẻ cùng lúc (thẻ thành sợi mảnh trên mobile)", () => {
  const cards = Array.from({ length: 12 }, (_, i) => ({ k: "image", x: 60 + i * 334, y: 100, w: 318, h: 400, src: `https://content.pancake.vn/test/c${i}.jpg` }));
  const build = (slides) => {
    const slider = { k: "group", dir: "row", key: "8/1", slider: 4, gap: 16, x: 60, y: 100, w: 1320, h: 400, clipW: 1320, kids: cards };
    const probes = Object.fromEntries(Object.entries(slides).map(([bp, m]) => [bp, { slides: { "8/1": m } }]));
    const snap = { ...SNAP, probes, sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 600, style: {}, pad: {}, content: slider }] };
    const car = snapshotToSource(snap).source.sections[0].children[0];
    assert.equal(car.type, "carousel");
    return ["bp2", "bp3", "bp4"].map((bp) => car.runtime.responsive[bp]?.config.relSlideWidth);
  };
  // Measured as the source shows it (4 → ~3 → ~2 cards): kept.
  assert.deepEqual(build({ bp2: [25.41, 0], bp3: [33.88, 0], bp4: [43.98, 0] }), [25.41, 33.88, 43.98]);
  // All 12 cards in the view at tablet/phone width (100/12 %): ~3 / ~2 cards per view instead.
  assert.deepEqual(build({ bp2: [25.41, 0], bp3: [8.33, 0], bp4: [8.33, 12] }), [25.41, 31, 45]);
});

test("clone rehost: mọi ảnh (src, nền url có/không ngoặc kép, layer bp, ảnh trong carousel) lên CDN; thử lại, bỏ query; ảnh hỏng bị bỏ và liệt kê", async () => {
  const { rehost } = await import("../dist/tools/clone.js");
  const { buildSection } = await import("../dist/builder/page.js");
  const X = "https://shop.example/img";
  const sec = buildSection([
    { type: "image", opts: { src: `${X}/flaky.jpg` } },
    { type: "image", opts: { src: `${X}/sized.jpg?w=700` } },
    { type: "image", opts: { src: `${X}/gone.jpg` } },
    { type: "container", opts: { style: { background: `url("${X}/q_(1).jpg") rgb(1, 2, 3)` } }, children: [{ type: "text", opts: { text: "x" } }] },
    { type: "container", opts: { style: { background: `linear-gradient(red, blue), url('${X}/s.jpg')` } }, children: [{ type: "text", opts: { text: "y" } }] },
    { type: "container", opts: { style: { background: `url(${X}/a_%281%29.jpg) rgb(4, 5, 6)` } }, children: [{ type: "text", opts: { text: "z" } }] },
    { type: "container", opts: { style: { background: `url(${X}/dead.jpg) rgb(7, 8, 9)` } }, children: [{ type: "text", opts: { text: "w" } }] },
    { type: "carousel", children: [{ type: "image", opts: { src: `${X}/card.jpg` } }, { type: "image", opts: { src: "data:image/svg+xml;base64,PHN2Zy8+" } }] },
  ]);
  const flat = sec.children[3];
  flat.runtime.responsive = undefined;
  flat.bp3 = { style: { backgroundImage: `url(${X}/mobile.jpg)` }, config: {} }; // a per-breakpoint layer
  const source = { sections: [sec] };
  assert.ok(validatePage(source).errors.some((e) => e.startsWith("[IMAGE_HOST]")));

  const calls = {};
  const upload = async (src) => {
    calls[src] = (calls[src] || 0) + 1;
    if (src.endsWith("/flaky.jpg") && calls[src] < 3) throw new Error("fetch failed (ECONNRESET)");
    if (src.includes("?w=700") || /gone|dead/.test(src)) throw new Error(`Fetch failed (404) for ${src}`);
    return `https://content.pancake.vn/hosted/${Object.keys(calls).length}.png`;
  };
  const r = await rehost(source, upload, { delayMs: 1 });
  assert.equal(calls[`${X}/flaky.jpg`], 3); // retried with backoff
  assert.equal(calls[`${X}/sized.jpg?w=700`], 1); // a 404 is not retried…
  assert.equal(calls[`${X}/sized.jpg`], 1); // …the url without its query is tried instead
  assert.equal(calls[`${X}/q_(1).jpg`], 1); // quoted: brackets inside kept whole
  assert.deepEqual(r.failed.map((f) => f.src).sort(), [`${X}/dead.jpg`, `${X}/gone.jpg`]);
  assert.ok(r.failed.every((f) => /404/.test(f.error) && f.elements.length === 1));
  const v = validatePage(source);
  assert.deepEqual(v.errors.filter((e) => e.startsWith("[IMAGE_HOST]")), []); // build_page takes the ref as is
  const json = JSON.stringify(source);
  assert.ok(!json.includes("shop.example"));
  assert.ok(json.includes('"background":"rgb(7, 8, 9)"')); // the dead background keeps its colour
  assert.equal(sec.children.filter((k) => k.type === "image").length, 2); // the dead picture is gone
  assert.ok(!json.includes("data:image")); // svg icons are uploaded too
});

test("clone: nội dung giữa trang theo lề đo ở từng breakpoint; ô màu nhỏ giữ px", () => {
  const swatch = { k: "box", x: 60, y: 120, w: 36, h: 22, style: { bgImage: "https://content.pancake.vn/test/sw.jpg", radius: 11 }, pad: {} };
  const card = { k: "image", x: 60, y: 160, w: 300, h: 300, src: "https://content.pancake.vn/test/p.jpg" };
  const snap = { ...SNAP, insets: { bp2: { "8/1": [60, 60] }, bp3: { "8/1": [24, 24] }, bp4: { "8/1": [5, 5] } },
    sections: [{ k: "section", key: "8/1", x: 0, y: 100, w: 1440, h: 420, style: {}, pad: {}, content: { k: "group", dir: "col", gap: 16, x: 60, y: 100, w: 1320, h: 420, kids: [T(60, 100, 1320, 24, "Title"), swatch, card] } }] };
  const sec = snapshotToSource(snap).source.sections[0];
  const [title, sw] = sec.children;
  // 1100px: 60px each side of a 1080px cell → 90.74%, centred; 768: 24px; 390: the grid's own 5px
  assert.deepEqual(title.runtime.responsive.bp2.config, { widthUnit: "%", relWidth: 90.74, constraintX: ["centerLeft"] });
  assert.equal(title.runtime.responsive.bp3.config.relWidth, 94.99); // (768 − 48) / 758
  assert.deepEqual(title.runtime.responsive.bp4.config, { widthUnit: "%", relWidth: 100, constraintX: ["left", "right"] });
  assert.equal(sw.type, "rectangle");
  assert.equal(sw.runtime.config.widthUnit, "px"); // a swatch, not a bar across the card
  assert.equal(sw.runtime.style.width, 36);
  assert.equal((validatePage({ sections: [sec] }).errors || []).filter((e) => !e.startsWith("[IMAGE_HOST]")).length, 0);
});

test("clone mobile: ẩn/hiện theo lượt đo hẹp (isHidden, phần tử chỉ có trên mobile), cỡ chữ + ảnh mobile, ô ẩn không chiếm cột", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const sw = (x) => ({ k: "box", x, y: 300, w: 36, h: 22, style: { bg: "rgb(200, 0, 0)", radius: 11 }, key: `1/1/${x}` });
  const snap = {
    viewport: { w: 1440 },
    sections: [
      { k: "section", key: "0", x: 0, y: 0, w: 1440, h: 80, role: "header", style: { bg: "rgb(255, 255, 255)" }, content: {
        k: "group", dir: "row", key: "0/0", gap: 40, x: 40, y: 10, w: 1360, h: 60, kids: [
          { k: "image", key: "0/0/0", x: 40, y: 10, w: 90, h: 50, src: "https://x.test/logo.png" },
          { k: "group", dir: "row", key: "0/0/1", gap: 32, x: 400, y: 20, w: 500, h: 40, kids: ["NAM", "NỮ", "THỂ THAO"].map((t, i) => T(400 + i * 170, 20, 120, 40, t, { key: `0/0/1/${i}` })) },
          { k: "image", key: "0/0/2", x: 1360, y: 20, w: 24, h: 24, src: "https://x.test/cart.png" },
        ] } },
      { k: "section", key: "1", x: 0, y: 80, w: 1440, h: 600, style: {}, content: { k: "group", dir: "col", gap: 16, x: 0, y: 80, w: 1440, h: 600, kids: [
        { k: "image", key: "1/0", x: 0, y: 80, w: 1440, h: 480, src: "https://x.test/hero-wide.jpg" },
        { k: "group", dir: "row", key: "1/1", gap: 8, x: 60, y: 300, w: 128, h: 22, kids: [sw(60), sw(104), sw(148)] },
        { k: "box", key: "1/2", x: 60, y: 340, w: 65, h: 19, style: { bg: "rgb(0, 0, 0)", radius: 10 }, pad: { t: 2, r: 6, b: 2, l: 6 }, content: T(66, 342, 53, 15, "BÁN CHẠY", { key: "1/2/0" }) },
        T(60, 400, 600, 48, "Mua 1 tặng 1", { key: "1/3", style: { fontSize: 40, color: "rgb(0, 0, 0)" } }),
      ] } },
    ],
    probes: {
      bp4: {
        columns: { "0/0": 3, "1/1": 3 },
        view: { "0/0/0": [60, 14, 90, 50, 16], "0/0/1": 0, "0/0/2": [350, 18, 24, 24, 16], "1/0": [0, 60, 390, 520, 16, "https://x.test/hero-tall.jpg"], "1/3": [16, 600, 358, 30, 24] },
        extra: { "0/0/3": { k: "icon", key: "0/0/3", x: 16, y: 18, w: 24, h: 24, svg: "<svg></svg>", color: "#000" } },
      },
    },
  };
  const out = snapshotToSource(snap);
  assert.ok(out.notes.some((n) => /shown only on tablet\/phone/.test(n)));
  const src = finalizeForRender(out.source);
  const [header, body] = src.sections;
  const bar = header.children[0];
  // desktop nav hidden from phone width; the burger only there, first in the row (as the phone shows it)
  const nav = bar.children.find((k) => k.type === "container");
  assert.equal(nav.bp1.config.isHidden, undefined);
  assert.equal(nav.bp4.config.isHidden, true);
  const burger = bar.children[0];
  assert.equal(burger.bp1.config.isHidden, true);
  assert.equal(burger.bp4.config.isHidden, false);
  // the hidden cells leave no empty column: desktop logo|nav|cart, phone burger|logo|cart
  assert.equal(bar.bp1.config.columns.length, 3);
  assert.equal(bar.bp4.config.columns.length, 3);
  const cell = (n, bp) => [n[bp].config.columnStart, n[bp].config.rowStart];
  assert.deepEqual(bar.children.map((k) => cell(k, "bp1")[0]), [1, 1, 2, 3]); // burger hidden, parked in slot 1
  assert.deepEqual(bar.children.map((k) => cell(k, "bp4")[0]), [1, 2, 1, 3]); // nav hidden, parked in slot 1
  // art-directed hero: the phone's own picture and height
  const hero = body.children[0];
  assert.equal(hero.bp4.config.src, "https://x.test/hero-tall.jpg");
  assert.equal(hero.bp4.style.height, 520);
  // swatches stay one row on the phone, at full width
  const swatches = body.children[1];
  assert.equal(swatches.bp4.config.columns.length, 3);
  assert.equal(swatches.bp4.config.relWidth, 100);
  // a badge keeps its pixel width and its one line
  const badge = body.children[2];
  assert.equal(badge.bp4.config.widthUnit, "px");
  assert.equal(badge.children[0].bp4.style.whiteSpace, "nowrap");
  // the phone's real font size
  assert.equal(body.children[3].bp4.style.fontSize, "24px");
  assert.ok(validatePage(out.source).errors.every((e) => e.startsWith("[IMAGE_HOST]")));
});

test("clone: danh sách sản phẩm (thẻ có ảnh + giá) → grid-product theo số cột đo được, không phải container", async () => {
  const card = (i, row) => ({ k: "box", x: 60 + i * 340, y: 160 + row * 460, w: 320, h: 440, style: { bg: "rgb(250, 250, 250)", radius: 12 }, pad: {},
    content: { k: "group", dir: "col", gap: 8, x: 60 + i * 340, y: 160 + row * 460, w: 320, h: 440, kids: [
      { k: "image", x: 60 + i * 340, y: 160 + row * 460, w: 320, h: 400, src: `https://content.pancake.vn/test/p${i}.jpg` },
      // a badge on the picture is not the product's name
      T(68 + i * 340, 168 + row * 460, 40, 16, "NEW", { style: { fontSize: 12, color: "rgb(255, 255, 255)", textAlign: "start" } }),
      T(60 + i * 340, 568 + row * 460, 320, 20, `Áo thun ${i}`, { style: { fontSize: 15, color: "rgb(17, 17, 17)", textAlign: "center" } }),
      T(60 + i * 340, 592 + row * 460, 320, 20, "199.000₫", { style: { fontSize: 16, fontWeight: "700", color: "rgb(220, 38, 38)", textAlign: "center" } }),
    ] } });
  const row = (r) => ({ k: "group", dir: "row", key: "6/1", gap: 20, x: 60, y: 160 + r * 460, w: 1340, h: 440, kids: [0, 1, 2, 3].map((i) => card(i, r)) });
  const snap = { ...SNAP, columns: { bp2: { "6/1": 4 }, bp3: { "6/1": 3 }, bp4: { "6/1": 2 } },
    sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 1100, style: {}, pad: {}, content: { k: "group", dir: "col", gap: 40, x: 60, y: 80, w: 1340, h: 1000, kids: [T(60, 80, 400, 40, "Sản phẩm mới", { tag: "h2" }), row(0), row(1)] } }] };
  const out = snapshotToSource(snap);
  const [title, grid] = out.source.sections[0].children;
  assert.equal(title.type, "text");
  assert.equal(grid.type, "grid-product");
  const cfg = grid.runtime.config;
  assert.deepEqual([cfg.responsive, cfg.columns, cfg.gap_column, cfg.gap_row, cfg.image_ratio], ["custom", 4, 20, 20, "4/5"]);
  assert.deepEqual([cfg.productNameColor, cfg.productPriceColor, cfg.productPriceFontWeight, cfg.product_info_alignment, cfg.cardBorderRadius], ["rgb(17, 17, 17)", "rgb(220, 38, 38)", "700", "center", 12]);
  assert.equal(grid.specials.products_per_load, 8);
  assert.ok(!nodes(out.source).some((n) => n.type === "container" && (n.children || []).length >= 4), "no container of copied cards");
  assert.ok(out.notes.some((n) => n.startsWith("product list → grid-product")));
  const { finalizeForRender } = await import("../dist/builder/page.js");
  finalizeForRender(out.source);
  // "custom" survives the breakpoint expansion (auto-fit would ignore the column count)
  assert.deepEqual(["bp1", "bp2", "bp3", "bp4"].map((bp) => [grid[bp].config.responsive, grid[bp].config.columns]), [["custom", 4], ["custom", 4], ["custom", 3], ["custom", 2]]);
  assert.equal(validatePage(out.source).valid, true);

  // Two cards with a price (a comparison) are not a product list
  const two = { ...SNAP, sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 500, style: {}, pad: {}, content: { k: "group", dir: "row", key: "7", gap: 20, x: 60, y: 0, w: 660, h: 440, kids: [card(0, 0), card(1, 0)] } }] };
  assert.equal(snapshotToSource(two).source.sections[0].children[0].type, "container");
});

test("validate: thẻ sản phẩm dựng tay bằng container → cảnh báo PRODUCT_LIST; grid-product thì không", async () => {
  const { buildFromSpec } = await import("../dist/builder/page.js");
  const cardSpec = (i) => ({ type: "container", children: [{ type: "image", opts: { src: `https://content.pancake.vn/test/${i}.jpg` } }, { type: "text", opts: { text: `<p>Áo ${i}</p>` } }, { type: "text", opts: { text: "<p>199.000đ</p>" } }] });
  const hand = { sections: [{ ...buildFromSpec({ type: "section", children: [{ type: "container", layout: "row", children: [0, 1, 2].map(cardSpec) }] }) }] };
  assert.ok((validatePage(hand).warnings || []).some((w) => w.startsWith("[PRODUCT_LIST]")));
  const live = { sections: [buildFromSpec({ type: "section", children: [{ type: "grid-product" }] })] };
  assert.ok(!(validatePage(live).warnings || []).some((w) => w.startsWith("[PRODUCT_LIST]")));
});

test("slider-product giữ responsive \"fixed\" + item_show qua mọi breakpoint (factory đọc nhầm opts.responsive)", async () => {
  const { buildFromSpec, finalizeForRender } = await import("../dist/builder/page.js");
  const src = { sections: [buildFromSpec({ type: "section", children: [{ type: "slider-product", opts: { config: { responsive: "fixed", item_show: 4 }, responsive: { bp4: { config: { item_show: 2 } } } } }] })] };
  finalizeForRender(src);
  const sp = src.sections[0].children[0];
  assert.deepEqual(["bp1", "bp4"].map((bp) => [sp[bp].config.responsive, sp[bp].config.item_show]), [["fixed", 4], ["fixed", 2]]);
});

test("clone: bảng giá / voucher (icon + câu có số tiền) không thành grid-product", () => {
  const plan = (i) => ({ k: "box", x: 60 + i * 440, y: 0, w: 420, h: 480, style: { border: "1px solid rgb(229, 231, 235)" }, pad: {},
    content: { k: "group", dir: "col", gap: 12, x: 60 + i * 440, y: 0, w: 420, h: 480, kids: [
      { k: "image", x: 60 + i * 440, y: 0, w: 48, h: 48, src: `https://content.pancake.vn/test/i${i}.png` },
      T(60 + i * 440, 60, 420, 30, `Gói ${i}`), T(60 + i * 440, 100, 420, 40, "99.000đ/tháng"),
    ] } });
  const voucher = (i) => ({ k: "box", x: 60 + i * 330, y: 0, w: 310, h: 90, style: { bg: "rgb(254, 242, 242)" }, pad: {},
    content: { k: "group", dir: "row", gap: 12, x: 60 + i * 330, y: 0, w: 310, h: 90, kids: [
      { k: "image", x: 60 + i * 330, y: 20, w: 48, h: 48, src: `https://content.pancake.vn/test/v${i}.png` },
      T(120 + i * 330, 20, 240, 40, "Giảm 30.000đ đơn từ 199.000đ cho khách mới"),
    ] } });
  for (const kids of [[0, 1, 2].map(plan), [0, 1, 2, 3].map(voucher)]) {
    const snap = { ...SNAP, sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 500, style: {}, pad: {}, content: { k: "group", dir: "row", key: "9", gap: 20, x: 60, y: 0, w: 1320, h: 480, kids } }] };
    assert.ok(!nodes(snapshotToSource(snap).source).some((n) => /-product$/.test(n.type)));
  }
});

test("grid-product dựng tay (không có số cột theo breakpoint) không giữ 4 cột trên phone", async () => {
  const { buildFromSpec, finalizeForRender } = await import("../dist/builder/page.js");
  const src = { sections: [buildFromSpec({ type: "section", children: [{ type: "grid-product", opts: { config: { columns: 5 } } }] })] };
  finalizeForRender(src);
  const g = src.sections[0].children[0];
  assert.deepEqual(["bp1", "bp2", "bp3", "bp4"].map((bp) => g[bp].config.columns), [5, 5, 3, 2]);
});

test("validate PRODUCT_LIST: vẫn kiểm sau một grid-product; lưới lồng nhau chỉ báo hàng trong cùng", async () => {
  const { buildFromSpec } = await import("../dist/builder/page.js");
  const cardSpec = (i) => ({ type: "container", children: [{ type: "image", opts: { src: `https://content.pancake.vn/test/${i}.jpg` } }, { type: "text", opts: { text: `<p>Áo ${i}</p>` } }, { type: "text", opts: { text: "<p>199.000đ</p>" } }] });
  const row = () => ({ type: "container", layout: "row", children: [0, 1, 2].map(cardSpec) });
  const src = { sections: [buildFromSpec({ type: "section", children: [{ type: "grid-product" }, { type: "container", children: [row(), row(), row()] }] })] };
  const ws = (validatePage(src).warnings || []).filter((w) => w.startsWith("[PRODUCT_LIST]"));
  const wrapper = src.sections[0].children[1];
  assert.equal(ws.length, 3, ws.join("\n")); // the three rows, not their wrapper
  assert.ok(!ws.some((w) => w.includes(`#${wrapper.id} `)));
});

test("clone: thẻ lẻ ở hàng cuối vào cùng grid-product; nút mua → show_button; giá '199K' vẫn là giá", () => {
  const card = (i, row) => ({ k: "box", x: 60 + i * 340, y: 160 + row * 520, w: 320, h: 500, style: {}, pad: {},
    content: { k: "group", dir: "col", gap: 8, x: 60 + i * 340, y: 160 + row * 520, w: 320, h: 500, kids: [
      { k: "image", x: 60 + i * 340, y: 160 + row * 520, w: 320, h: 400, src: `https://content.pancake.vn/test/p${row}${i}.jpg` },
      T(60 + i * 340, 568 + row * 520, 320, 20, `Áo ${row}${i}`),
      T(60 + i * 340, 592 + row * 520, 320, 20, "199K"),
      { k: "button", x: 60 + i * 340, y: 664 + row * 520, w: 36, h: 24, text: "S", style: { bg: "rgb(238, 238, 238)" } },
      { k: "button", x: 60 + i * 340, y: 620 + row * 520, w: 320, h: 40, text: "Thêm vào giỏ", style: { bg: "rgb(0, 0, 0)", color: "rgb(255, 255, 255)", radius: 6, fontSize: 14 } },
    ] } });
  const row = (r, n = 4) => ({ k: "group", dir: "row", key: "8/1", gap: 20, x: 60, y: 160 + r * 520, w: n * 340 - 20, h: 500, kids: Array.from({ length: n }, (_, i) => card(i, r)) });
  const snap = { ...SNAP, sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 1800, style: {}, pad: {}, content: { k: "group", dir: "col", gap: 20, x: 60, y: 160, w: 1340, h: 1540, kids: [row(0), row(1), card(0, 2)] } }] };
  const out = snapshotToSource(snap);
  const kids = out.source.sections[0].children;
  assert.deepEqual(kids.map((k) => k.type), ["grid-product"]);
  const [g] = kids;
  assert.equal(g.specials.products_per_load, 9);
  assert.deepEqual([g.specials.show_button, g.specials.textQuickBtn, g.specials.action_add_to_cart], [true, "Thêm vào giỏ", 2]);
  assert.deepEqual([g.runtime.config.addToCartBackground, g.runtime.config.addToCartColor, g.runtime.config.addToCartBorderRadius], ["rgb(0, 0, 0)", "rgb(255, 255, 255)", 6]);
  // A non-buy wide button still beats the size chip above it, and keeps "open product".
  const view = snapshotToSource(JSON.parse(JSON.stringify(snap).replaceAll("Thêm vào giỏ", "Xem chi tiết"))).source.sections[0].children[0];
  assert.deepEqual([view.specials.textQuickBtn, view.specials.action_add_to_cart], ["Xem chi tiết", undefined]);
  // An unpainted card is captured as its bare column group: the leftover one joins too.
  const bare = (c) => c.content;
  const snap3 = { ...snap, sections: [{ ...snap.sections[0], content: { ...snap.sections[0].content, kids: [
    { ...row(0), kids: row(0).kids.map(bare) }, { ...row(1), kids: row(1).kids.map(bare) }, bare(card(0, 2))] } }] };
  const k3 = snapshotToSource(snap3).source.sections[0].children;
  assert.deepEqual([k3.map((k) => k.type), k3[0].specials.products_per_load], [["grid-product"], 9]);
  // Race distances, gold karat, view counts are not prices.
  for (const t of ["10K", "21K", "18K", "1.2K"]) assert.ok(!PRICE.test(t), t);
  // A wider lone block after the grid (a banner) is not swallowed.
  const banner = { ...card(0, 2), w: 1340, content: { ...card(0, 2).content, w: 1340, kids: [{ ...card(0, 2).content.kids[0], w: 1340 }, ...card(0, 2).content.kids.slice(1)] } };
  const snap2 = { ...snap, sections: [{ ...snap.sections[0], content: { ...snap.sections[0].content, kids: [row(0), row(1), banner] } }] };
  assert.deepEqual(snapshotToSource(snap2).source.sections[0].children.map((k) => k.type), ["grid-product", "container"]);
});

test("clone: thẻ có link (không phải sản phẩm/danh mục/bài viết) giữ container + sự kiện mở link; thẻ không giá, không link không thành grid-product", () => {
  const card = (i, href) => ({ k: "group", dir: "col", gap: 8, x: 60 + i * 340, y: 0, w: 320, h: 360, href, kids: [
    { k: "image", x: 60 + i * 340, y: 0, w: 320, h: 300, src: `https://content.pancake.vn/test/f${i}.jpg` },
    T(60 + i * 340, 310, 320, 20, `Dịch vụ ${i}`),
  ] });
  const snapOf = (href) => ({ ...SNAP, sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 400, style: {}, pad: {}, content: { k: "group", dir: "row", key: "3", gap: 20, x: 60, y: 0, w: 1340, h: 360, kids: [0, 1, 2, 3].map((i) => card(i, href && `https://shop.test/pages/s${i}`)) } }] });
  const linked = snapshotToSource(snapOf(true)).source;
  assert.ok(!nodes(linked).some((n) => /-(product|category|post)$|post-list/.test(n.type)));
  const ev = nodes(linked).filter((n) => n.type === "container" && (n.events || []).some((e) => e.action === "open_link" && /\/pages\/s\d$/.test(e.link_target)));
  assert.equal(ev.length, 4);
  assert.ok(!nodes(snapshotToSource(snapOf(false)).source).some((n) => /-product$/.test(n.type)));
});

test("clone: link chỉ là dấu hiệu khi mỗi thẻ mở trang riêng của chính site; link chính là link lớn nhất của thẻ", () => {
  const tile = (i, { href, text = `Ưu điểm ${i}`, extra = () => [] } = {}) => ({ k: "group", dir: "col", gap: 8, x: 60 + i * 340, y: 0, w: 320, h: 380, href, kids: [
    { k: "image", x: 60 + i * 340, y: 0, w: 320, h: 300, src: `https://content.pancake.vn/test/t${i}.jpg` },
    T(60 + i * 340, 310, 320, 20, text), ...extra(i),
  ] });
  const types = (kids, url = "https://shop.test/") => nodes(snapshotToSource({ ...SNAP, url, sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 400, style: {}, pad: {}, content: { k: "group", dir: "row", key: "5", gap: 20, x: 60, y: 0, w: 1340, h: 380, kids } }] }).source).map((n) => n.type);
  const live = (ts) => ts.some((t) => /-(product|category|post)$|post-list/.test(t));
  // A single-product landing page: every tile's button and picture lead to the one product.
  assert.ok(!live(types([0, 1, 2].map((i) => tile(i, { href: "https://shop.test/products/ao-thun", extra: (i) => [{ k: "button", x: 60 + i * 340, y: 340, w: 320, h: 40, text: "Mua ngay", href: "https://shop.test/products/ao-thun" }] })))));
  // Promo tiles that all open the one sale collection.
  assert.ok(!live(types([0, 1, 2, 3].map((i) => tile(i, { href: "https://shop.test/collections/sale" })))));
  // Press cards linking to another site's articles; marketplace product links.
  assert.ok(!live(types([0, 1, 2].map((i) => tile(i, { href: `https://www.bbc.com/news/business-${i}`, text: "Báo chí nói về chúng tôi lần " + i })))));
  assert.ok(!live(types([0, 1, 2].map((i) => tile(i, { href: `https://shopee.vn/product/1/${i}` })))));
  // The same tiles on the shop's own site, each to its own page, are the live lists.
  assert.deepEqual(types([0, 1, 2].map((i) => tile(i, { href: `https://www.shop.test/collections/c${i}` }))).filter((t) => t !== "section"), ["grid-category"]);
  // A priced card whose small vendor link comes before the product link is still a product.
  const priced = (i) => tile(i, { text: `Giày ${i}`, extra: (i) => [
    T(60 + i * 340, 334, 100, 16, "Nike", { href: "https://shop.test/collections/nike" }),
    T(60 + i * 340, 352, 320, 20, "1.299.000₫", { href: `https://shop.test/products/g${i}` }),
  ] });
  assert.ok(types([0, 1, 2].map(priced)).includes("grid-product"));
  // Dates vs titles.
  assert.ok(types([0, 1, 2].map((i) => tile(i, { href: `https://shop.test/blogs/news/b${i}`, text: "Marketing 101 cho người mới bắt đầu" }))).includes("post-list"));
});

test("clone: link về chính site nguồn → đường dẫn của cửa hàng (sản phẩm/danh mục/bài/trang); link site khác giữ nguyên; danh mục Webcake /categories/ được nhận", () => {
  const out = snapshotToSource({ ...SNAP, url: "https://www.shop.test/", sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 300, style: {}, pad: {}, content: { k: "group", dir: "col", gap: 8, x: 60, y: 0, w: 600, h: 300, kids: [
    T(60, 0, 200, 20, "Áo", { href: "https://shop.test/collections/ao/products/ao-thun?variant=1" }),
    T(60, 30, 200, 20, "Sale", { href: "https://shop.test/collections/sale" }),
    T(60, 60, 200, 20, "Bài", { href: "https://www.shop.test/blogs/news/phoi-do" }),
    T(60, 90, 200, 20, "Giới thiệu", { href: "https://shop.test/pages/gioi-thieu#team" }),
    T(60, 120, 200, 20, "FB", { href: "https://facebook.com/shop.test/posts/1" }),
    T(60, 150, 400, 20, "Xem chi tiết", { html: '<p>Xem <a href="https://shop.test/products/quan?a=1&amp;b=2">quần</a> và <a href="https://other.test/x">đây</a></p>' }),
  ] } }] });
  const ts = nodes(out.source).filter((n) => n.type === "text");
  assert.deepEqual(ts.slice(0, 5).map((n) => n.events?.[0]?.link_target), ["/products/ao-thun", "/categories/sale", "/blog/post/phoi-do", "/gioi-thieu#team", "https://facebook.com/shop.test/posts/1"]);
  assert.match(ts[5].specials.text, /href="\/products\/quan" .*href="https:\/\/other\.test\/x"|href="\/products\/quan">quần<\/a> và <a href="https:\/\/other\.test\/x"/);
  assert.ok(out.notes.some((n) => /link\(s\) to the source site now open this store's own routes/.test(n)));
  // A Webcake source's category tiles (/categories/<slug>) are category tiles too.
  const tile = (i) => ({ k: "group", dir: "col", gap: 8, x: 60 + i * 340, y: 0, w: 320, h: 340, href: `https://shop.test/categories/c${i}`, kids: [
    { k: "image", x: 60 + i * 340, y: 0, w: 320, h: 300, src: `https://content.pancake.vn/test/k${i}.jpg` }, T(60 + i * 340, 310, 320, 20, `Nhóm ${i}`)] });
  const g = snapshotToSource({ ...SNAP, url: "https://shop.test/", sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 400, style: {}, pad: {}, content: { k: "group", dir: "row", key: "4", gap: 20, x: 60, y: 0, w: 1340, h: 340, kids: [0, 1, 2].map(tile) } }] });
  assert.ok(nodes(g.source).some((n) => n.type === "grid-category"));
});

test("clone link: lọc tag của collection, /blog/<danh mục> Webcake, anchor cùng trang, file, /collections/all, phần tử chỉ có trên mobile", () => {
  const links = [
    ["https://shop.test/collections/sale/red", "/categories/sale"],
    ["https://shop.test/product-category/ao/ao-thun", "/categories/ao-thun"],
    ["https://shop.test/blog/tin-tuc", "/blog/tin-tuc"],
    ["https://shop.test/blogs/news/tagged/sale", "/blogs/news/tagged/sale"],
    ["https://shop.test/trang-chu#team", "#team"],
    ["https://shop.test/cdn/shop/files/catalog.pdf", "https://shop.test/cdn/shop/files/catalog.pdf"],
    ["https://shop.test/collections/all", "https://shop.test/collections/all"],
  ];
  const kids = links.map(([href], i) => T(60, i * 30, 200, 20, `L${i}`, { href }));
  kids.push(T(60, 300, 200, 20, "JS", { href: "https://shop.test/trang-chu#" }));
  kids.push(T(60, 330, 300, 20, "Q", { html: '<p><a href="https://shop.test/tim?q=&quot;ao&quot;">tìm</a></p>' }));
  const mobile = T(60, 400, 200, 20, "Mobile", { href: "https://shop.test/products/m1", key: "1/0/9" });
  const snap = { ...SNAP, url: "https://shop.test/trang-chu", probes: { bp4: { extra: { "1/0/9": mobile } } },
    sections: [{ k: "section", key: "1", x: 0, y: 0, w: 1440, h: 500, style: {}, pad: {}, content: { k: "group", key: "1/0", dir: "col", gap: 8, x: 60, y: 0, w: 600, h: 400, kids } }] };
  const out = snapshotToSource(snap);
  const ts = nodes(out.source).filter((n) => n.type === "text");
  const byText = (t) => ts.find((n) => String(n.specials?.text || "").includes(t));
  links.forEach(([, want], i) => assert.equal(byText(`L${i}`)?.events?.[0]?.link_target, want, `L${i}`));
  assert.equal(byText("JS").events, undefined);
  assert.match(byText("tìm").specials.text, /href="\/tim\?q=%22ao%22"/);
  assert.equal(byText("Mobile")?.events?.[0]?.link_target, "/products/m1");
});

test("clone: thanh mỏng giữ chiều cao đo được, chữ menu căn giữa dọc, kính lúp vào ô tìm kiếm, dải ô nhỏ xuống dòng giữ px", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const { repairSource } = await import("../dist/builder/repair.js");
  const tile = (x) => ({ k: "box", x, y: 200, w: 64, h: 64, style: { radius: 999, bgImage: `https://example.com/${x}.jpg` }, pad: { t: 0, r: 0, b: 0, l: 0 } });
  const snap = {
    url: "https://example.com/", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 40,
    sections: [
      { k: "section", x: 0, y: 0, w: 1440, h: 32, style: { bg: "rgb(68, 68, 68)" }, pad: { t: 0, r: 0, b: 0, l: 0 },
        content: { k: "group", dir: "row", gap: 600, x: 48, y: 0, w: 1344, h: 32, kids: [
          T(48, 8, 80, 16, "Về chúng tôi"),
          { k: "group", dir: "row", gap: 16, x: 1100, y: 0, w: 292, h: 32, kids: [T(1100, 8, 60, 16, "Cửa hàng"), T(1176, 8, 70, 16, "Tin tức")] },
        ] } },
      { k: "section", x: 0, y: 32, w: 1440, h: 68, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
        content: { k: "group", dir: "row", gap: 40, x: 48, y: 32, w: 1344, h: 68, kids: [
          { k: "image", x: 48, y: 41, w: 90, h: 51, src: "https://example.com/logo.png" },
          T(400, 56, 60, 20, "NAM"),
          { k: "group", dir: "col", gap: 0, x: 1000, y: 42, w: 280, h: 48, kids: [
            { k: "search", x: 1000, y: 42, w: 280, h: 48, placeholder: "Tìm kiếm…", style: { radius: 999 } },
            { k: "icon", x: 1250, y: 56, w: 20, h: 20, svg: "<svg></svg>", color: "rgb(0, 0, 0)" },
          ] },
        ] } },
      { k: "section", x: 0, y: 180, w: 1440, h: 104, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
        content: { k: "group", dir: "row", gap: 24, x: 400, y: 200, w: 640, h: 64, kids: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => tile(400 + i * 88)) } },
    ],
  };
  const { source } = snapshotToSource(snap);
  finalizeForRender(source);
  const all = [];
  walk(source, (n) => (all.push(n), true));
  const rowsOf = (n) => n.bp1.config.rows.map((r) => r.min?.absValue);
  // The 32px bar is 32 tall (not the 50px default row), its words centred in it.
  const bar = source.sections[0].children[0];
  assert.deepEqual(rowsOf(bar), [32]);
  const nam = all.find((n) => n.specials?.text === "NAM");
  assert.deepEqual(nam.bp1.config.constraintY, ["centerTop"]);
  assert.deepEqual(all.find((n) => n.specials?.text === "Cửa hàng").bp1.config.constraintY, ["centerTop"]);
  // The magnifier is the search box's own icon, not a picture under the box.
  const search = all.find((n) => n.type === "input-search");
  assert.equal(search.specials.showIcon, true);
  assert.equal(search.bp1.config.iconAlign, "right");
  assert.equal(all.filter((n) => n.type === "image").length, 1, "only the logo is a picture");
  // The tile strip keeps 64px tiles and wraps as many as fit on a phone, not one stretched tile per line.
  const strip = source.sections[2].children[0];
  assert.equal(strip.children[0].bp4.config.widthUnit, "px");
  assert.ok(strip.bp4.config.columns.length >= 4, `phone shows ${strip.bp4.config.columns.length} tiles per line`);
  // Every node keeps a specials object (the editor shows no text in a section without one).
  for (const s of source.sections) delete s.specials;
  repairSource(source);
  assert.ok(all.every((n) => n.specials && typeof n.specials === "object"));
});

test("clone: ảnh nền banner không đo được ở tablet/phone — lấy chiều cao, ảnh và chỗ chữ của khung banner", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  // The picture's own key is not found at 768 (a slider re-renders its wrappers there); the box's is.
  const pic = { k: "image", key: "0/0/1/0", x: 0, y: 0, w: 1440, h: 510, src: "https://example.com/desktop.webp", fit: "fill" };
  const caption = { k: "group", dir: "col", gap: 16, x: 75, y: 214, w: 400, h: 146, kids: [T(75, 214, 400, 48, "Đồ mặc nhà", { key: "0/0/0/0" }), T(75, 278, 400, 82, "Mềm mại, an toàn cho cả nhà", { key: "0/0/0/1" })] };
  const snap = {
    url: "https://example.com/", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 40,
    sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 510, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
      content: { k: "box", key: "0/0", layer: true, back: pic, x: 0, y: 0, w: 1440, h: 510, style: { bgImage: pic.src }, pad: { t: 214, r: 965, b: 150, l: 75 }, content: caption } }],
    probes: { bp3: { width: 768, view: { "0/0": [0, 0, 768, 1024, 14, "https://example.com/mobile.webp"], "0/0/0/0": [20, 913, 300, 32, 24], "0/0/0/1": [20, 953, 500, 41, 14] } } },
  };
  const { source } = snapshotToSource(snap);
  finalizeForRender(source);
  const ov = source.sections[0].children[0];
  const img = ov.children.find((k) => k.type === "image");
  assert.equal(img.bp3.style.height, 1024, "the tablet banner is as tall as its box there");
  assert.equal(img.bp3.config.src, "https://example.com/mobile.webp", "the portrait picture shown there");
  const cap = ov.children.find((k) => k.type === "container");
  assert.deepEqual(cap.bp3.config.constraintY, ["bottom"], "the caption sits at the bottom there, as measured");
});

test("clone: cột xếp chồng ở desktop nhưng nằm một hàng ở tablet (danh sách bộ sưu tập → dải tab) thành hàng ở đó", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const names = ["Hunter", "Embrace", "Helio"];
  const snap = {
    url: "https://example.com/", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 30,
    sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 200, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
      content: { k: "group", dir: "col", gap: 24, x: 60, y: 0, w: 400, h: 240, kids: [T(60, 0, 400, 36, "Bộ sưu tập"),
        { k: "group", dir: "col", key: "0/0", gap: 20, x: 60, y: 60, w: 400, h: 180, kids: names.map((t, i) => T(60, 60 + i * 60, 400, 40, t, { key: `0/0/${i}` })) }] } }],
    probes: {
      bp3: { width: 768, view: Object.fromEntries(names.map((t, i) => [`0/0/${i}`, [16 + i * 120, 500, 100, 20, 16]])) },
      bp4: { width: 390, view: Object.fromEntries(names.map((t, i) => [`0/0/${i}`, [16, 500 + i * 30, 358, 20, 16]])) },
    },
  };
  const { source } = snapshotToSource(snap);
  finalizeForRender(source);
  const row = source.sections[0].children[1];
  assert.equal(row.children.length, 3);
  assert.equal(row.bp1.config.columns.length, 1, "stacked on desktop");
  assert.equal(row.bp3.config.columns.length, 3, "one line on the tablet");
  assert.equal(row.bp3.config.columnGap, 20);
  assert.equal(row.bp4.config.columns.length, 1, "stacked again on the phone");
  assert.deepEqual(row.children.map((k) => k.bp3.config.columnStart), [1, 2, 3]);
});

test("clone: hàng tab hẹp hơn hàng ở tablet (căn giữa dưới tiêu đề) giữ đúng bề rộng và chỗ đo được", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const tabs = ["Nam", "Nữ", "Trẻ em"];
  const B = (x, t, i) => ({ k: "button", key: `0/1/${i}`, x, y: 80, w: 100, h: 36, text: t, html: t, style: { fontSize: 16, color: "rgb(0, 0, 0)", bg: "rgb(240, 240, 240)", radius: 18, padX: 16 } });
  const snap = {
    url: "https://example.com/", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 30,
    sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 140, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
      content: { k: "group", dir: "col", gap: 20, x: 60, y: 0, w: 1320, h: 116, kids: [T(60, 0, 400, 60, "Sản phẩm nổi bật", { style: { fontSize: 40, color: "rgb(0, 0, 0)", textAlign: "start" } }),
        { k: "group", dir: "row", key: "0/1", gap: 16, x: 60, y: 80, w: 1320, h: 36, kids: tabs.map((t, i) => B(552 + i * 116, t, i)) }] } }],
    probes: { bp3: { width: 768, view: { "0/1": [16, 500, 736, 36, 14], ...Object.fromEntries(tabs.map((t, i) => [`0/1/${i}`, [218 + i * 116, 500, 100, 36, 16]])) } } },
  };
  const { source } = snapshotToSource(snap);
  finalizeForRender(source);
  const row = source.sections[0].children[1];
  assert.equal(row.children.length, 3);
  assert.deepEqual(row.bp3.config.constraintX, ["centerLeft"], "centred there, as measured");
  assert.ok(row.bp3.config.relWidth > 40 && row.bp3.config.relWidth < 50, `as wide as the line there: ${row.bp3.config.relWidth}%`);
});

test("clone: cột có phần bị ẩn ở phone không giữ khoảng cách desktop quanh hàng trống", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const snap = {
    url: "https://example.com/", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 30,
    sections: [{ k: "section", x: 0, y: 0, w: 1440, h: 400, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
      content: { k: "group", dir: "col", gap: 24, x: 60, y: 0, w: 400, h: 400, kids: [T(60, 0, 400, 36, "Ảnh"),
        { k: "group", dir: "col", key: "0/0", gap: 138, x: 60, y: 60, w: 400, h: 300, kids: [T(60, 60, 400, 60, "Khám phá", { key: "0/0/0" }), T(60, 258, 400, 40, "Mô tả dài", { key: "0/0/1" }), T(60, 436, 400, 24, "Xem thêm", { key: "0/0/2" })] }] } }],
    probes: {
      bp3: { width: 768, view: { "0/0/0": [16, 500, 300, 40, 28], "0/0/1": [16, 560, 300, 40, 14], "0/0/2": [16, 620, 300, 24, 14] } },
      bp4: { width: 390, view: { "0/0/0": [16, 500, 300, 36, 28], "0/0/1": 0, "0/0/2": [16, 556, 300, 24, 14] } },
    },
  };
  const { source } = snapshotToSource(snap);
  finalizeForRender(source);
  const col = source.sections[0].children[1];
  assert.equal(col.bp1.config.rowGap, 138);
  assert.equal(col.bp4.config.rowGap, 10, "the 20px the phone leaves between the shown pieces, over both gaps");
});

test("clone: lưới CSS gốc — ảnh + chữ chồng cùng ô, khoảng trống space-between thành cột fr, nhãn + mũi tên một dòng, hàng thẳng cột thành một lưới", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const pic = { k: "image", key: "0/1/0", x: 0, y: 100, w: 720, h: 448, src: "https://example.com/banner.jpg", fit: "cover" };
  const scrim = { k: "box", key: "0/1/1", x: 0, y: 100, w: 720, h: 448, style: { gradient: "linear-gradient(transparent, rgba(0, 0, 0, 0.5))" } };
  const caption = { k: "group", dir: "col", gap: 8, x: 60, y: 436, w: 111, h: 74, kids: [T(60, 436, 111, 40, "Đồ nam"), T(60, 486, 80, 24, "Mua ngay")] };
  const layer = { k: "box", layer: true, back: pic, x: 0, y: 100, w: 720, h: 448, style: { bgImage: pic.src }, pad: { t: 336, r: 549, b: 38, l: 60 },
    content: { k: "box", layer: true, back: scrim, x: 0, y: 100, w: 720, h: 448, style: scrim.style, pad: { t: 336, r: 549, b: 38, l: 60 }, content: caption } };
  const cell = (x, y) => ({ k: "image", x, y, w: 200, h: 40, src: `https://example.com/${x}-${y}.png` });
  const snap = {
    url: "https://example.com/", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 60,
    sections: [
      { k: "section", x: 0, y: 0, w: 1440, h: 76, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
        content: { k: "group", dir: "row", gap: 796, x: 60, y: 0, w: 1320, h: 76, kids: [
          T(60, 0, 300, 76, "Mới về"),
          { k: "group", dir: "col", gap: 0, x: 1239, y: 30, w: 141, h: 41, kids: [T(1239, 30, 141, 24, "Xem tất cả"), { k: "icon", x: 1340, y: 30, w: 24, h: 24, svg: "<svg></svg>" }] },
        ] } },
      { k: "section", x: 0, y: 100, w: 1440, h: 448, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 }, content: layer },
      { k: "section", x: 0, y: 600, w: 1440, h: 120, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
        content: { k: "group", dir: "col", gap: 20, x: 100, y: 600, w: 840, h: 100, kids: [0, 1].map((r) => ({ k: "group", dir: "row", gap: 120, x: 100, y: 600 + r * 60, w: 840, h: 40, kids: [100, 420, 740].map((x) => cell(x, 600 + r * 60)) })) } },
    ],
    probes: { bp4: { width: 390, view: { "0/1/0": [0, 100, 390, 300, 0], "0/1/1": [0, 100, 390, 300, 0] } } },
  };
  const { source } = snapshotToSource(snap);
  finalizeForRender(source);
  const all = [];
  walk(source, (n) => (all.push(n), true));
  const byText = (t) => all.find((n) => n.specials?.text === t);
  // Heading + "Xem tất cả ↗": the free space is an fr track, the gutter stays small, the link sits right.
  const head = source.sections[0].children[0];
  assert.ok(head.bp1.config.columnGap <= 24, `columnGap ${head.bp1.config.columnGap}`);
  const link = head.children[1];
  assert.deepEqual(link.bp1.config.constraintX, ["right"]);
  assert.equal(link.bp1.config.columns.length, 2, "label and arrow side by side");
  assert.equal(byText("Xem tất cả").bp1.config.columnStart, 1);
  // Banner: picture, scrim and caption share ONE cell; the caption is placed by constraint + margin.
  const ov = source.sections[1].children[0];
  assert.deepEqual(ov.bp1.config.columns.length, 1);
  assert.deepEqual(ov.children.map((k) => [k.type, k.bp1.config.rowStart, k.bp1.config.columnStart]), [["image", 1, 1], ["rectangle", 1, 1], ["container", 1, 1]]);
  assert.equal(ov.bp1.style.padding, undefined, "no padding pushing the caption into place");
  const cap = ov.children[2];
  assert.deepEqual(cap.bp1.config.constraintX, ["left"]);
  assert.equal(cap.bp1.config.relLeft, +(60 / 720 * 100).toFixed(2));
  assert.deepEqual(cap.bp1.config.constraintY, ["bottom"]);
  assert.equal(cap.bp1.config.absBottom, 38);
  assert.equal(ov.children[0].bp4.style.height, 300, "the picture takes the phone's measured height");
  assert.deepEqual(ov.children[1].bp1.config.constraintY, ["top", "bottom"]);
  // Two lined-up rows of three → one container: 3 columns, 2 rows, not a stack of row containers.
  const grid = source.sections[2].children[0];
  assert.equal(grid.children.length, 6);
  assert.equal(grid.bp1.config.columns.length, 3);
  assert.equal(grid.bp1.config.rows.length, 2);
  assert.deepEqual(grid.children.map((k) => k.bp1.config.rowStart), [1, 1, 1, 2, 2, 2]);
});

test("clone: dải logo space-between không bị căn giữa trên desktop, cột đo được thắng; kính lúp trong wrapper không sửa snapshot; header dính → section sticky", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const logo = (x) => ({ k: "image", key: `1/0/${x}`, x, y: 200, w: 100, h: 40, src: `https://example.com/${x}.png` });
  const search = { k: "search", x: 1000, y: 20, w: 280, h: 40, placeholder: "Tìm", style: {} };
  const snap = {
    url: "https://example.com/", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 10,
    sections: [
      { k: "section", x: 0, y: 0, w: 1440, h: 80, sticky: true, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
        content: { k: "group", dir: "row", gap: 40, x: 48, y: 20, w: 1344, h: 40, kids: [
          T(48, 28, 80, 24, "Brand"),
          { k: "group", dir: "col", gap: 0, x: 1000, y: 20, w: 280, h: 40, kids: [search] },
          { k: "icon", x: 1250, y: 30, w: 20, h: 20, svg: "<svg></svg>" },
        ] } },
      { k: "section", key: "1", x: 0, y: 180, w: 1440, h: 80, style: {}, pad: { t: 0, r: 0, b: 0, l: 0 },
        content: { k: "group", key: "1/0", dir: "row", gap: 300, x: 60, y: 200, w: 1300, h: 40, kids: [60, 460, 860, 1260].map(logo) } },
    ],
    probes: { bp3: { width: 768, columns: { "1/0": 2 } } },
  };
  const before = JSON.stringify(snap);
  const { source } = snapshotToSource(snap);
  assert.equal(JSON.stringify(snap), before, "the snapshot is not changed");
  finalizeForRender(source);
  const all = [];
  walk(source, (n) => (all.push(n), true));
  const s = all.find((n) => n.type === "input-search");
  assert.equal(s.specials.showIcon, true);
  assert.equal(all.filter((n) => n.type === "image").length, 4, "the magnifier is the search box's icon");
  assert.equal(source.sections[0].bp1.config.position, "sticky");
  const strip = source.sections[1].children[0];
  assert.notDeepEqual(strip.children[0].bp1.config.constraintX, ["centerLeft"], "desktop logos keep their place");
  assert.deepEqual(strip.children[0].bp4.config.constraintX, ["centerLeft"]);
  assert.equal(strip.bp3.config.columns.length, 2, "the measured tablet columns win");
});

test("clone: chiều cao hàng đo được chỉ giữ trên tablet/phone khi lượt đo ở đó cho cùng chiều cao", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const bar = (key, y) => ({ k: "section", x: 0, y, w: 1440, h: 32, style: { bg: "rgb(68, 68, 68)" }, pad: { t: 0, r: 0, b: 0, l: 0 },
    content: { k: "group", key, dir: "row", gap: 16, x: 48, y, w: 300, h: 32, kids: [T(48, y + 8, 80, 16, "A"), T(144, y + 8, 80, 16, "B")] } });
  const snap = { url: "https://example.com/", viewport: { w: 1440, h: 900 }, pageBg: "rgb(255, 255, 255)", textTotal: 4,
    sections: [bar("0/0", 0), bar("1/0", 100)],
    probes: { bp3: { width: 768, view: { "0/0": [48, 0, 300, 32, 16] } }, bp4: { width: 390, view: { "0/0": [48, 0, 300, 32, 16], "1/0": [48, 100, 300, 60, 16] } } } };
  const { source } = snapshotToSource(snap);
  finalizeForRender(source);
  const min = (s, bp) => s.children[0][bp].config.rows[0].min.absValue;
  assert.deepEqual(["bp1", "bp2", "bp3", "bp4"].map((bp) => min(source.sections[0], bp)), [32, 32, 32, 32]);
  assert.deepEqual(["bp1", "bp2", "bp3", "bp4"].map((bp) => min(source.sections[1], bp)), [32, 32, 0, 0]);
});

test("clone: tràn viền, khoảng cách giữa section, thẻ bo góc thụt lề, padding-tỉ-lệ, bento, tỉ lệ ảnh, dải cuộn ngang, font Google", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const { tuck } = await import("../dist/builder/clone.js");
  const tile = (x) => ({ k: "box", key: `2/0/${x}`, x, y: 1000, w: 64, h: 64, style: { bg: "rgb(9, 9, 9)", radius: 32 }, pad: { t: 2, r: 2, b: 2, l: 2 }, content: { k: "image", x: x + 2, y: 1002, w: 60, h: 60, src: `https://x.test/s${x}.jpg`, fit: "cover" } });
  const snap = {
    viewport: { w: 1440 }, pageBg: "rgb(255, 255, 255)",
    sections: [
      // a full-width banner picture held by a padding-bottom ratio box
      { k: "section", key: "0", x: 0, y: 0, w: 1440, h: 600, style: {}, content: { k: "box", key: "0/0", x: 0, y: 0, w: 1440, h: 600, style: { bg: "rgb(247, 247, 247)" }, pad: { t: 0, r: 0, b: 600, l: 0 }, content: { k: "image", key: "0/0/0", x: 0, y: 0, w: 1440, h: 600, src: "https://x.test/hero.jpg" } } },
      // 80px of page between the banner and this one
      { k: "section", key: "1", x: 0, y: 680, w: 1440, h: 100, style: {}, content: T(60, 700, 400, 40, "Mới về", { style: { fontSize: 32, color: "rgb(0, 0, 0)", fontFamily: "Inter" } }) },
      // a strip of 11 story circles, not measured on the phone
      { k: "section", key: "2", x: 0, y: 1000, w: 1440, h: 64, style: {}, content: { k: "group", dir: "row", key: "2/0", gap: 24, x: 248, y: 1000, w: 944, h: 64, kids: Array.from({ length: 11 }, (_, i) => tile(248 + i * 88)) } },
      // a grey rounded panel narrower than the page
      { k: "section", key: "3", x: 60, y: 1100, w: 1320, h: 200, style: { bg: "rgb(242, 242, 242)", radius: 16 }, pad: { t: 40, r: 40, b: 40, l: 40 }, content: T(100, 1140, 600, 40, "Đặc quyền thành viên") },
    ],
  };
  const out = snapshotToSource(snap);
  const src = finalizeForRender(out.source);
  const [hero, title, strip, panel] = src.sections;
  // edge to edge: the banner spans the section's margin columns; the ratio padding is not kept
  assert.deepEqual([hero.children[0].bp1.config.columnStart, hero.children[0].bp1.config.columnEnd], [1, 4]);
  assert.ok(!/600px/.test(String(hero.children[0].bp1.style.padding || "")));
  // the 80px page gap lands on the plain banner section's bottom spacer row
  assert.equal(hero.bp1.config.rows.at(-1).min.absValue, 80);
  // the source's Google font, which the renderer can load
  assert.equal(title.children[0].bp1.style.fontFamily, "Inter");
  // the strip keeps one line on the phone and scrolls sideways (element CSS); tiles keep 64px, circles stay round
  const row = strip.children[0];
  assert.match(row.specials.custom_css, /overflow-x: auto/);
  assert.equal(row.bp4.config.columns.length, 11);
  assert.equal(row.children[0].bp4.config.widthUnit, "px");
  assert.equal(row.children[0].children[0].bp1.style.aspectRatio, "60 / 60");
  // the panel: plain full-width section, the paint and corners on a box inside it
  assert.equal(panel.bp1.style.background, undefined);
  assert.equal(panel.children[0].bp1.style.background, "rgb(242, 242, 242)");
  assert.match(panel.children[0].bp1.style.borderRadius, /^16px/);
  // bento: the tile under the short middle one joins its column
  const t = (x, y, h, key) => ({ k: "box", key, x, y, w: 400, h, style: { bgImage: `https://x.test/${key}.jpg` } });
  const bento = tuck({ k: "group", dir: "col", x: 0, y: 0, w: 1224, h: 560, kids: [{ k: "group", dir: "row", x: 0, y: 0, w: 1224, h: 560, kids: [t(0, 0, 560, "a"), t(412, 0, 274, "b"), t(824, 0, 560, "d")] }, t(412, 286, 274, "c")] });
  assert.equal(bento.kids.length, 1);
  assert.deepEqual(bento.kids[0].kids[1].kids.map((k) => k.key), ["b", "c"]);
});

test("clone: font không phải Google → font Google gần nhất; menu space-between giữ chỗ; lề hàng cộng vào padding thanh; thẻ vuốt ngang trên điện thoại", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  // Coolmate's Pangea / Criteria CF measured in Chrome
  assert.equal(closestGoogleFont([0.448, 0.466, 0.505]), "Barlow");
  assert.equal(closestGoogleFont([0.542, 0.552, 0.52]), "Montserrat");
  assert.equal(closestGoogleFont([0.7, 0.7, 0.7]), undefined);
  const icon = (x, key) => ({ k: "image", key, x, y: 73, w: 20, h: 20, src: `https://x.test/${key}.svg` });
  const link = (x, w, t, key) => T(x, 73, w, 19, t, { key, style: { fontSize: 16, color: "rgb(0, 0, 0)", fontFamily: "pangea" } });
  const card = (x, key) => ({ k: "box", key, x, y: 300, w: 437, h: 560, style: { bgImage: `https://x.test/${key}.jpg` }, content: T(x + 24, 800, 100, 40, key, { key: `${key}/0` }) });
  const snap = {
    viewport: { w: 1440 }, pageBg: "rgb(255, 255, 255)", fontMetrics: { pangea: [0.448, 0.466, 0.505] },
    sections: [
      // a full-width bar whose row starts 48px in: logo · menu · icons, equal 215px gaps
      { k: "section", key: "0", x: 0, y: 44, w: 1440, h: 78, style: {}, content: { k: "box", key: "0/0", x: 0, y: 44, w: 1440, h: 78, style: { bg: "rgb(255, 255, 255)" }, pad: { t: 0, r: 5, b: 0, l: 5 },
        content: { k: "group", dir: "row", key: "0/0/0", x: 5, y: 44, w: 1430, h: 77, kids: [
          icon(53, "logo"),
          { k: "group", dir: "row", key: "0/0/0/1", x: 368, y: 73, w: 636, h: 19, kids: [link(368, 67, "Giảm giá", "m0"), link(467, 36, "Nam", "m1"), link(534, 22, "Nữ", "m2"), link(941, 63, "Về Biti's", "m3")] },
          { k: "group", dir: "row", key: "0/0/0/2", x: 1219, y: 65, w: 168, h: 36, kids: [icon(1227, "i0"), icon(1271, "i1"), icon(1315, "i2"), icon(1359, "i3")] },
        ] } } },
      // three cards the phone lines up past the row's edge (a swipe row there)
      { k: "section", key: "1", x: 53, y: 300, w: 1334, h: 560, style: {}, content: { k: "group", dir: "row", key: "1/0", gap: 12, x: 53, y: 300, w: 1334, h: 560, kids: [card(53, "1/0/0"), card(502, "1/0/1"), card(950, "1/0/2")] } },
    ],
    probes: { bp4: { view: { "1/0": [16, 351, 374, 400, 14], "1/0/0": [16, 351, 329, 400, 14], "1/0/1": [353, 351, 329, 400, 14], "1/0/2": [690, 351, 329, 400, 14] } } },
  };
  const out = snapshotToSource(snap);
  assert.ok(out.fonts.includes("Barlow"));
  const src = finalizeForRender(out.source);
  const [head, cards] = src.sections;
  const bar = head.children[0];
  // the row's 48px inset adds to the bar's own 5px padding
  assert.equal(bar.bp1.style.padding, "0px 53px 0px 53px");
  // space-between with equal wide gaps: every column keeps its measured share (fr), the menu its words
  assert.deepEqual(bar.bp1.config.columns.map((c) => c.unit), ["fr", "fr", "fr"]);
  const menu = bar.children[1];
  assert.equal(menu.bp1.config.widthUnit, "auto");
  assert.equal(menu.children[0].bp1.style.fontFamily, "Barlow");
  // the phone swipes the cards sideways: one line, each card 329px, its picture scaled to 400px
  const row = cards.children[0];
  assert.match(row.specials.custom_css, /max-width: 640px[\s\S]*overflow-x: auto/);
  assert.equal(row.bp4.config.columns.length, 3);
  assert.equal(row.children[0].bp4.style.width, 329);
  assert.equal(row.children[0].bp4.config.widthUnit, "px");
  // a swiped card of buttons doesn't write into the shared phone layer of later conversions
  const btn = (x, key, t) => ({ k: "button", key, x, y: 300, w: 200, h: 40, text: t, style: { fontSize: 14 } });
  snapshotToSource({ ...snap, sections: [{ k: "section", key: "1", x: 53, y: 300, w: 1334, h: 40, style: {}, content: { k: "group", dir: "row", key: "1/0", gap: 12, x: 53, y: 300, w: 1334, h: 40, kids: [btn(53, "1/0/0", "Một nút rất dài để xuống dòng"), btn(502, "1/0/1", "Hai nút rất dài để xuống dòng"), btn(950, "1/0/2", "Ba nút rất dài để xuống dòng")] } }] });
  const later = snapshotToSource({ viewport: { w: 1440 }, sections: [{ k: "section", key: "0", x: 0, y: 0, w: 1440, h: 40, style: {}, content: btn(60, "0/0", "Nút khác cũng dài để xuống dòng") }] });
  const b = later.source.sections[0].children[0];
  assert.notEqual((b.runtime?.responsive?.bp4?.config || {}).widthUnit, "px");
});

test("clone: hàng đo được trên điện thoại — tiêu đề + 'xem tất cả' chia cột theo bề rộng đo ở đó; dải tab tràn màn hình → cuộn ngang; slider đủ thẻ trong khung vuốt trên điện thoại; nút thu gọn theo đo; chữ ôm nội dung bám trái", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const tab = (x, key, t) => ({ k: "box", key, x, y: 400, w: 103, h: 44, style: { bg: "rgb(255, 255, 255)", border: "1px solid rgb(51, 63, 72)" }, content: T(x + 20, 412, 63, 20, t, { key: `${key}/0` }) });
  const bell = (x, key) => ({ k: "image", key, x, y: 600, w: 331, h: 497, src: `https://x.test/${key}.png` });
  const snap = {
    viewport: { w: 1440 }, pageBg: "rgb(255, 255, 255)",
    sections: [
      // heading 503px … "see all" 141px, 676px apart
      { k: "section", key: "0", x: 60, y: 100, w: 1320, h: 76, style: {}, content: { k: "group", dir: "row", key: "0/0", x: 60, y: 100, w: 1320, h: 76, kids: [
        T(60, 100, 503, 76, "Bộ sưu tập nổi bật", { key: "0/0/0", style: { fontSize: 55, color: "rgb(0, 0, 0)", textAlign: "start" } }),
        { k: "group", dir: "row", key: "0/0/1", x: 1239, y: 131, w: 141, h: 24, kids: [T(1239, 131, 100, 24, "Xem tất cả", { key: "0/0/1/0" }), { k: "button", key: "0/0/1/1", x: 1349, y: 131, w: 31, h: 24, text: "→", style: { fontSize: 14, padX: 0 } }] },
      ] } },
      // five tabs; on the phone they slim down and run off the screen
      { k: "section", key: "1", x: 60, y: 400, w: 1320, h: 44, style: {}, content: { k: "group", dir: "row", key: "1/0", gap: 8, x: 60, y: 400, w: 555, h: 44, kids: [0, 1, 2, 3, 4].map((i) => tab(60 + i * 111, `1/0/${i}`, ["Tất cả", "Nữ", "Nam", "Bé gái", "Bé trai"][i])) } },
      // three vouchers that all show on desktop (slider 3 of 3), one + a peek on the phone;
      // the capture folded each slide's wrappers away (only a deep key is left)
      { k: "section", key: "2", x: 400, y: 600, w: 1000, h: 497, style: {}, content: { k: "group", dir: "row", key: "2/0", slider: 3, gap: 12, x: 400, y: 600, w: 1017, h: 497, kids: [bell(400, "2/0/0/0/0"), bell(743, "2/0/1/0/0"), bell(1086, "2/0/2/0/0")] } },
      // a heading and its tabs, close together (a content-sized cluster)
      { k: "section", key: "4", x: 60, y: 1300, w: 1320, h: 40, style: {}, content: { k: "group", dir: "row", key: "4/0", x: 60, y: 1300, w: 300, h: 40, kids: [T(60, 1300, 182, 40, "Mới về"), T(282, 1310, 77, 20, "Nam")] } },
      // a pill button the phone slims from 160px to 90px
      { k: "section", key: "3", x: 60, y: 1200, w: 1320, h: 48, style: {}, content: { k: "button", key: "3/0", x: 60, y: 1200, w: 160, h: 48, text: "Mua ngay", style: { fontSize: 14, padX: 40, bg: "rgb(0, 0, 0)" } } },
    ],
    probes: { bp4: {
      columns: { "0/0": 2, "1/0": 5 },
      view: {
        "0/0": [20, 1597, 370, 37, 16], "0/0/0": [20, 1599, 221, 35, 24], "0/0/1": [288, 1597, 86, 33, 14],
        "1/0": [0, 1622, 390, 44, 14], "1/0/0": [16, 1622, 86, 44, 14], "1/0/1": [108, 1622, 57, 44, 14], "1/0/2": [170, 1622, 69, 44, 14], "1/0/3": [246, 1622, 84, 44, 14], "1/0/4": [336, 1622, 92, 44, 14],
        "2/0": [-521, 913, 350, 436, 14], "2/0/0/0/0": [-521, 913, 291, 436, 14], "2/0/1/0/0": [-221, 913, 291, 436, 14], "2/0/2/0/0": [80, 913, 291, 436, 14],
        "3/0": [16, 2000, 90, 40, 14],
      },
    } },
  };
  const src = finalizeForRender(snapshotToSource(snap).source);
  const [head, tabs, bells, cluster, buy] = src.sections;
  // the heading keeps its one line on the phone: the columns share 370px as measured there (221 : 86)
  const hr = head.children[0];
  assert.deepEqual(hr.bp4.config.columns.map((c) => c.value), [221, 86]);
  // a content-sized heading sits on its own side of the cell, not centred in it (a wrapped line is the whole width)
  assert.deepEqual(cluster.children[0].children[0].bp1.config.constraintX, ["left"]);
  // the tab strip scrolls sideways on the phone, each tab at its measured width
  const strip = tabs.children[0];
  assert.match(strip.specials.custom_css, /max-width: 640px[\s\S]*overflow-x: auto/);
  assert.equal(strip.children[4].bp4.style.width, 92);
  // the vouchers swipe on the phone (not three stacked pictures)
  const vr = bells.children[0];
  assert.match(vr.specials?.custom_css || "", /overflow-x: auto/);
  assert.equal(vr.bp4.config.columns.length, 3);
  assert.equal(vr.children[0].bp4.style.width, 291);
  // the pill keeps its words centred in the width the phone gives it
  const b = buy.children[0];
  assert.equal(b.bp4.style.width, 90);
  assert.equal(b.bp4.config.widthUnit, "px");
  assert.equal(b.bp4.style.paddingLeft, "5px");
  // a button the phone stretches wider stays fluid (no px width that a smaller phone can't hold)
  const wide = finalizeForRender(snapshotToSource({ viewport: { w: 1440 }, sections: [snap.sections[4]], probes: { bp4: { view: { "3/0": [16, 2000, 358, 40, 14] } } } }).source);
  assert.notEqual(wide.sections[0].children[0].bp4.config.widthUnit, "px");
});

test("clone: hàng rộng hơn màn hình tablet (2 khối 587px) → vuốt ngang, không xếp chồng", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const pic = (x, key) => ({ k: "image", key, x, y: 100, w: 587, h: 616, src: `https://x.test/${key}.jpg` });
  const snap = { viewport: { w: 1440 }, sections: [{ k: "section", key: "0", x: 68, y: 100, w: 1190, h: 616, style: {}, content: { k: "group", dir: "row", key: "0/0", gap: 16, x: 68, y: 100, w: 1190, h: 616, kids: [pic(68, "0/0/0"), pic(671, "0/0/1")] } }],
    probes: { bp3: { columns: { "0/0": 1 }, view: { "0/0": [28, 2822, 1190, 616, 16], "0/0/0": [28, 2822, 587, 616, 16], "0/0/1": [631, 2822, 587, 616, 16] } } } };
  const row = finalizeForRender(snapshotToSource(snap).source).sections[0].children[0];
  assert.match(row.specials?.custom_css || "", /max-width: 992px[\s\S]*overflow-x: auto/);
  assert.equal(row.bp3.config.columns.length, 2);
  assert.equal(row.children[1].bp3.style.width, 587);
});

test("clone: lề trên/dưới của section trên tablet/điện thoại lấy theo đo ở đó (không còn ¾ / ½ cố định)", async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const sec = (key, y, h, t) => ({ k: "section", key, x: 0, y, w: 1440, h, style: {}, pad: { t: 80, b: 80 }, content: { k: "group", dir: "col", gap: 16, x: 60, y: y + 80, w: 1320, h: h - 160, kids: [T(60, y + 80, 600, 40, t, { key: `${key}/0` }), T(60, y + 136, 600, 24, t + " mô tả", { key: `${key}/1` })] } });
  const snap = { viewport: { w: 1440 }, pageBg: "rgb(255, 255, 255)", sections: [sec("0", 0, 240, "Một"), sec("1", 240, 240, "Hai")],
    probes: { bp4: { view: { "0": [0, 0, 390, 150], "0/0": [16, 24, 358, 30, 24], "0/1": [16, 62, 358, 40, 14], "1": [0, 150, 390, 150], "1/0": [16, 174, 358, 30, 24], "1/1": [16, 212, 358, 40, 14] } } } };
  const src = finalizeForRender(snapshotToSource(snap).source);
  const rows = src.sections[0].bp4.config.rows;
  // measured on the phone: 24px above the heading, 48px below the text (150 - 102)
  assert.equal(rows[0].min.absValue, 24);
  assert.equal(rows[rows.length - 1].min.absValue, 48);
  // tablet unmeasured: the old ¾ rule
  assert.equal(src.sections[0].bp3.config.rows[0].min.absValue, 60);
  // the gap between the heading and its text: 16px on desktop, 8px measured on the phone
  assert.equal(src.sections[0].bp4.config.rowGap, 8);
});

test("clone cả site: trang lấy slug một đoạn khớp link của các trang khác; header/footer trả về chrome cho global section; danh mục giữ slug", async () => {
  assert.deepEqual(["/", "/pages/gioi-thieu", "/page/coolmate-story", "/policies/refund-policy", "/nam", "/lp/Hè-2025", "/pages/V%E1%BB%81-Ch%C3%BAng-T%C3%B4i/"].map(pageSlug),
    ["", "gioi-thieu", "coolmate-story", "refund-policy", "nam", "lp-he-2025", "ve-chung-toi"]);
  const hrefs = ["https://shop.test/page/coolmate-story", "https://shop.test/policies/refund-policy#x", "https://shop.test/Nam"];
  const kids = hrefs.map((href, i) => T(60, 100 + i * 30, 200, 20, `P${i}`, { href }));
  const body = { k: "section", key: "1", x: 0, y: 100, w: 1440, h: 200, style: {}, pad: {}, content: { k: "group", key: "1/0", dir: "col", gap: 8, x: 60, y: 100, w: 600, h: 100, kids } };
  const out = snapshotToSource({ ...SNAP, url: "https://shop.test/pages/gioi-thieu", sections: [SNAP.sections[0], body] }, { skipChrome: true });
  assert.equal(out.slug, "gioi-thieu");
  assert.equal(out.source.sections.length, 1, "the header is left out of the page");
  assert.equal(out.chrome.header?.type, "section", "and returned for the global header");
  const ts = nodes(out.source).filter((n) => n.type === "text");
  assert.deepEqual(["P0", "P1", "P2"].map((t) => ts.find((n) => String(n.specials?.text || "").includes(t))?.events?.[0]?.link_target), ["/coolmate-story", "/refund-policy#x", "/nam"]);

  const commands = [];
  const page = { id: "p1", name: "Trang chủ", source: { source: JSON.stringify({ sections: [] }) } };
  const api = new Proxy({}, { get: (_, k) => (k === "siteId" ? "S1" : k === "listPages" ? async () => ({ data: [page] })
    : k === "createProductCategory" ? async (c) => (commands.push(...c), { success: true }) : async () => null) });
  const t = toolsOf(createServer(api, { tools: "all" }));
  const r = JSON.parse((await t.clone_page.handler({ snapshot: SNAP, skip_chrome: true }, {})).content[0].text);
  assert.equal(r.slug, "");
  assert.equal(r.is_home, true);
  assert.match(r.chrome.header, /^cache:clone-/);
  const g = JSON.parse((await t.create_global_section.handler({ type: "header", name: "Header", section: r.chrome.header, dry_run: true }, {})).content[0].text);
  assert.deepEqual(g.embeds_into_pages, [{ id: "p1", name: "Trang chủ" }]);
  const gone = JSON.parse((await t.create_global_section.handler({ type: "header", name: "Header", section: "cache:clone-nope", dry_run: true }, {})).content[0].text);
  assert.match(gone.error, /expired or unknown/);
  process.env.WEBCAKE_CONFIRM_MODE = "auto_apply"; // not about the user-confirmation gate
  const cat = JSON.parse((await t.create_product_category.handler({ name: "Áo nam", slug: "ao-nam" }, {})).content[0].text);
  delete process.env.WEBCAKE_CONFIRM_MODE;
  assert.equal(cat.slug, "ao-nam");
  assert.deepEqual(commands.find((c) => c.name === "set_category_custom_slug")?.data, { id: cat.category_id, custom_slug: "ao-nam" });
});
