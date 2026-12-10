// captureInPage in a real Chrome (playwright-core, optional dependency): skipped where none runs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { capturePage, snapshotToSource } from "../dist/builder/clone.js";
import { finalizeForRender } from "../dist/builder/page.js";

let chromium;
try {
  ({ chromium } = await import("playwright-core"));
} catch {}
const launch = async () => {
  try {
    return await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: true } : { channel: "chrome", headless: true });
  } catch {
    return null;
  }
};
const browser = chromium && (await launch());

const IMG = (c) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="${c}"/></svg>`)}`;
const card = (i) => `<div class="card" style="width:300px;flex:none"><img src="${IMG("#" + (i % 9) + "88")}" style="width:300px;height:200px;display:block"><h3>Card ${i}</h3><p>${(i + 1) * 100}.000đ <s>999.000đ</s></p><p style="text-decoration:line-through">${i}99.000đ</p></div>`;
const PAGE = `<!doctype html><html style="scroll-behavior:smooth"><body style="margin:0;font:16px sans-serif">
<nav class="sr-only" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)">${"Hidden menu link ".repeat(40)}</nav>
<header style="height:60px;background:#111;color:#fff;display:flex;gap:40px"><a href="/">Brand</a><input type="search" placeholder="Tìm kiếm..." style="width:300px;height:36px"></header>
<div style="position:relative;height:30px;overflow:hidden;background:#cf0"><a href="/ship"><div style="position:absolute;left:600px;top:6px">Free shipping</div></a></div>
<section style="position:relative;height:400px;overflow:hidden">
  <div style="display:flex;transform:translateX(-1200px)">${[0, 1, 2].map((i) => `<img src="${IMG(["red", "green", "blue"][i])}" style="width:1200px;height:400px;flex:none">`).join("")}</div>
  <button aria-label="Previous slide" style="position:absolute;left:8px;top:180px;width:32px;height:32px">‹</button>
</section>
<section style="padding:40px 60px"><h2>Best sellers</h2>
  <div style="overflow:hidden"><div style="display:flex;gap:20px">${Array.from({ length: 8 }, (_, i) => card(i)).join("")}</div></div>
</section>
<section style="position:relative;height:360px">
  <img src="${IMG("navy")}" style="width:100%;height:360px;display:block">
  <div style="position:absolute;left:60px;top:120px;color:#fff"><h2 style="margin:0">Gift shop</h2><p>Pick any gift</p></div>
</section>
<section style="padding:40px"><header><h1>Product title</h1></header><p>399.000đ</p>
  <div style="display:flex;gap:8px"><button type="button" role="radio" value="mac-ra-duong" style="width:20px;height:20px;border:1px solid #333;border-radius:50%;padding:0"></button><label>Mặc ra đường</label></div>
</section>
<section style="padding:20px"><nav style="display:flex"><a href="/a" style="padding:0 16px">About</a><a href="/b" style="padding:0 16px">Blog</a></nav>
  <div style="position:relative;width:60px;height:60px;margin-top:20px"><div style="position:absolute;inset:0;background:#ccc"></div><img src="${IMG("teal")}" style="position:relative;z-index:1;width:60px;height:60px;display:block"></div>
  <div style="width:200px;height:20px;font-size:16px;line-height:20px;margin-top:20px">Long text that wraps onto several lines in this short box</div>
  <div style="width:100px;height:100px;margin-top:20px;background:url('https://example.com/a_(1).jpg') #eee"></div>
</section>
<div style="height:1600px;padding:60px"><p>Lots of content below the fold</p></div>
<div style="position:fixed;inset:0;background:rgba(0,0,0,.5)" id="backdrop"></div>
<div style="position:fixed;left:0;right:0;bottom:0;height:80px;background:#fff" id="consent">We use cookies <button onclick="document.getElementById('consent').remove();document.getElementById('backdrop').remove()">Chấp nhận tất cả</button></div>
<div style="position:fixed;right:16px;bottom:16px;height:0"><div style="width:56px;height:56px;background:#0a0">Chat</div></div>
</body></html>`;

test("clone capture: consent closed, smooth scroll, sr-only out of the base, sliders, layered banner", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.setContent(PAGE);
    const snap = await capturePage(page, 1440);
    const json = JSON.stringify(snap);
    // consent accepted (its backdrop went with it); the chat bubble inside a 0-height pinned wrapper is skipped
    assert.equal(snap.skipped["dismissed overlay (consent / popup)"], 1);
    assert.ok(!json.includes("We use cookies") && !json.includes('"Chat"'), "no consent bar / chat bubble in the snapshot");
    assert.ok(!snap.sections.some((s) => s.h >= 900 && !s.content), "no empty full-screen backdrop band");
    // smooth scroll did not leave the page mid-way: the header is measured at the top
    assert.equal(snap.sections[0].y, 0);
    // sr-only text is not part of what a visitor sees
    assert.ok(snap.textTotal < 400, `textTotal ${snap.textTotal}`);
    // one-per-view hero: the shown slide alone, its arrow dropped
    assert.equal(snap.skipped["off-screen slide of a one-per-view carousel / marquee (the shown one is kept)"], 2);
    assert.ok(snap.skipped["carousel arrow"] >= 1);
    // several per view: every card kept, tagged with how many show at once
    const rows = [];
    const walk = (n) => n && typeof n === "object" && (n.slider && rows.push(n), Object.values(n).forEach(walk));
    walk(snap.sections);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].kids.length, 8);
    assert.equal(rows[0].slider, 4);
    // the caption laid on the banner picture is inside a box painted with it, not stacked under it
    const banner = [];
    const find = (n) => n && typeof n === "object" && (n.k === "box" && n.style?.bgImage && JSON.stringify(n.content || {}).includes("Gift shop") && banner.push(n), Object.values(n).forEach(find));
    find(snap.sections);
    assert.equal(banner.length, 1);
    assert.deepEqual([banner[0].pad.l, banner[0].pad.t], [60, 120]);

    // a 0×0 inline link around an absolutely placed label still shows the label
    assert.ok(json.includes('"text":"Free shipping"'));
    // struck old prices keep their line
    assert.ok(json.includes("<s>999.000đ</s>") && json.includes('"textDecoration":"line-through"'));

    // padding around a link is spacing between links: the words are measured, not the box
    const texts = {};
    const t = (n) => n && typeof n === "object" && (n.k === "text" && (texts[n.text] = n), Object.values(n).forEach(t));
    t(snap.sections);
    assert.equal(texts.Blog.x - (texts.About.x + texts.About.w), 32);
    // text spilling out of its short box keeps its real height
    assert.ok(texts["Long text that wraps onto several lines in this short box"].h >= 50); // 3 lines, box 20px
    // the grey skeleton under the picture is gone; a url with brackets is read whole
    assert.ok(json.includes(IMG("teal")) && !json.includes('"bg":"rgb(204, 204, 204)"'));
    assert.ok(json.includes("https://example.com/a_(1).jpg"));
    // the slider's card width at every probed width (% of its window)
    assert.equal(snap.probes.bp4.slides[rows[0].key][0] > snap.probes.bp2.slides[rows[0].key][0], true);

    // only the band at the top is the site header; a product block's own <header> is content
    assert.deepEqual(snap.sections.filter((x) => x.role === "header").map((x) => x.y), [0]);
    // a radio control's value is not a label: no "button" with it
    assert.ok(!json.includes('"text":"mac-ra-duong"'));
    // content insets per probed width (the 60px side padding of "Best sellers")
    const best = snap.sections.find((x) => JSON.stringify(x).includes("Best sellers"));
    assert.deepEqual(snap.probes.bp2.insets[best.key], [60, 60]);
    const out = snapshotToSource(snap);
    assert.ok(JSON.stringify(out.source).includes("url(https://example.com/a_%281%29.jpg)"));
    assert.ok(JSON.stringify(out.source).includes('"type":"input-search"'), "header search box → input-search");
    assert.ok(out.stats.text_coverage_pct >= 90, `coverage ${out.stats.text_coverage_pct}`);
    // 8 product cards (picture + price), 4 in view → the store's own slider-product, 4 per view,
    // fewer on a phone as measured; not a carousel of copied cards
    const found = [];
    const g = (n) => (/carousel|-product$/.test(n.type) && found.push(n), (n.children || []).forEach(g));
    out.source.sections.forEach(g);
    assert.deepEqual(found.map((n) => n.type), ["slider-product"]);
    const sp = found[0];
    finalizeForRender(out.source);
    assert.deepEqual([sp.bp1.config.responsive, sp.bp1.config.item_show], ["fixed", 4]);
    assert.ok(sp.bp4.config.item_show < 4, `bp4 item_show ${sp.bp4.config.item_show}`);
    assert.ok(out.notes.some((n) => n.startsWith("product list → slider-product")));
  } finally {
    await page.close();
  }
});

const MOBILE = `<!doctype html><html><head><style>
.burger { display: none } .nav { display: flex; gap: 32px }
@media (max-width: 640px) { .nav { display: none } .burger { display: block } h1 { font-size: 24px !important } .hero { aspect-ratio: 3 / 4 !important } }
</style></head><body style="margin:0;font:16px sans-serif">
<header style="display:flex;justify-content:space-between;align-items:center;height:60px;padding:0 40px;background:#fff">
  <button class="burger" aria-label="Menu" style="width:32px;height:32px">☰</button>
  <a href="/"><img src="${IMG("navy")}" style="width:90px;height:40px;display:block"></a>
  <nav class="nav"><a href="/a">NAM</a><a href="/b">NỮ</a><a href="/c">THỂ THAO</a></nav>
  <a href="/cart"><img src="${IMG("red")}" style="width:24px;height:24px;display:block"></a>
</header>
<section style="padding:40px"><h1 style="font-size:48px;margin:0 0 20px">Mua 1 tặng 1</h1>
  <picture><source media="(max-width: 640px)" srcset="https://img.test/tall.svg"><img class="hero" src="https://img.test/wide.svg" style="width:100%;aspect-ratio:3/1;display:block"></picture>
  <div style="display:flex;gap:8px;margin-top:20px">${["red", "#fff", "#000"].map((c) => `<span style="display:block;width:36px;height:22px;border-radius:11px;border:1px solid #333;background:${c}"></span>`).join("")}</div>
</section></body></html>`;

test("clone capture mobile: what the phone hides / only shows, its font size and picture, measured in narrower passes", { skip: !browser && "no local Chrome" }, async () => {
  const { finalizeForRender } = await import("../dist/builder/page.js");
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.route("https://img.test/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="10"/>' }));
    await page.setContent(MOBILE);
    const snap = await capturePage(page, 1440);
    assert.deepEqual(Object.keys(snap.probes), ["bp2", "bp3", "bp4"]);
    assert.equal(snap.probe, undefined);
    const src = finalizeForRender(snapshotToSource(snap).source);
    const all = [];
    const g = (n) => (all.push(n), (n.children || []).forEach(g));
    src.sections.forEach(g);
    const text = (t) => all.find((n) => String(n.specials?.text || "").includes(t));
    const navRow = all.find((n) => n.type === "container" && (n.children || []).some((k) => String(k.specials?.text).includes("NAM")));
    assert.equal(navRow.bp1.config.isHidden, undefined);
    assert.equal(navRow.bp4.config.isHidden, true);
    const burger = text("☰");
    assert.equal(burger.bp1.config.isHidden, true);
    assert.equal(burger.bp4.config.isHidden, false);
    assert.equal(text("Mua 1").bp4.style.fontSize, "24px");
    const hero = all.find((n) => n.type === "image" && /wide/.test(n.bp1.config.src));
    assert.equal(hero.bp4.config.src, "https://img.test/tall.svg");
    const swatches = all.find((n) => (n.children || []).length === 3 && n.children.every((k) => k.type === "rectangle"));
    assert.equal(swatches.bp4.config.columns.length, 3);
  } finally {
    await page.close();
  }
});

test.after(() => browser?.close());

test("clone capture: thẻ link tới danh mục / bài viết / sản phẩm (không giá) → grid-category / post-list / grid-product; thẻ tính năng giữ container", { skip: !browser && "no local Chrome" }, async () => {
  const pic = (i, h = 300) => `<img src="${IMG("#" + (i % 9) + "4" + (i % 7))}" style="width:300px;height:${h}px;display:block;border-radius:8px">`;
  const row = (cards) => `<div style="display:flex;gap:24px">${cards}</div>`;
  const cat = (i) => `<a href="/collections/c${i}" style="display:block;width:300px;text-decoration:none;color:#222">${pic(i)}<div style="text-align:center;font-size:18px">Danh mục ${i}</div></a>`;
  const post = (i) => `<a href="/blogs/news/bai-${i}" style="display:block;width:300px;color:#111">${pic(i, 200)}<div style="font-size:13px;color:#888">12/0${i + 1}/2026</div><h3 style="margin:4px 0">Cách phối đồ mùa hè số ${i}</h3><p style="margin:0">Một đoạn tóm tắt ngắn về bài viết này, đủ dài để là một đoạn trích dẫn.</p></a>`;
  const prod = (i) => `<div style="width:300px"><a href="/products/p${i}">${pic(i, 360)}</a><a href="/products/p${i}" style="display:block">Sản phẩm ${i}</a><div>Liên hệ</div></div>`;
  const feat = (i) => `<div style="width:300px">${pic(i, 160)}<h4 style="margin:4px 0">Giao nhanh ${i}</h4></div>`;
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.setContent(`<!doctype html><body style="margin:0;font:16px sans-serif">
<section style="padding:40px 60px">${row([0, 1, 2, 3].map(cat).join(""))}</section>
<section style="padding:40px 60px">${row([0, 1, 2].map(post).join(""))}</section>
<section style="padding:40px 60px">${row([0, 1, 2, 3].map(prod).join(""))}</section>
<section style="padding:40px 60px">${row([0, 1, 2, 3].map(feat).join(""))}</section></body>`);
    const snap = await capturePage(page, 1440);
    const out = snapshotToSource(snap);
    finalizeForRender(out.source);
    const types = out.source.sections.map((s) => s.children.map((k) => k.type));
    // The feature row shares the products' band (same background): it stays a plain container.
    assert.deepEqual(types.flat(), ["grid-category", "post-list", "grid-product", "container"]);
    const [cg] = out.source.sections[0].children;
    assert.deepEqual([cg.bp1.config.responsive, cg.bp1.config.columns, cg.bp1.config.gap_column, cg.bp4.config.responsive], ["fixed", 4, 24, "fixed"]);
    assert.ok(cg.bp4.config.columns <= 2);
    assert.equal(cg.bp1.config.imageBorderRadius, 8);
    const [pl] = out.source.sections[1].children;
    const pc = pl.bp1.config;
    assert.deepEqual([pc.responsive, pc.posts_per_row, pc.showPublishDate, pc.showDescription, pc.showReadButton, pc.image_align], ["fixed", 3, 1, 1, 0, "top"]);
    assert.ok(pl.bp4.config.posts_per_row <= 2);
    assert.ok(out.notes.some((n) => n.startsWith("blog cards → post-list")) && out.notes.some((n) => n.startsWith("category tiles → grid-category")));
  } finally {
    await page.close();
  }
});

test("clone capture: chữ thường giữ hộp dòng (không lấy hộp glyph), link cao như thanh giữ vị trí chữ; chữ gradient / ảnh lệch tâm → custom_css; line-clamp native", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.setContent(`<!doctype html><body style="margin:0;font:16px/24px sans-serif">
<section style="padding:40px"><p id="plain" style="margin:0;width:400px">Một đoạn chữ thường một dòng</p>
<a href="/x" style="display:block;height:80px;line-height:80px;width:200px">Menu cao</a>
<h2 style="background-image:linear-gradient(90deg,red,blue);-webkit-background-clip:text;background-clip:text;color:transparent;width:600px">Chữ gradient</h2>
<p style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;width:200px">${"Một câu rất dài sẽ bị cắt sau hai dòng. ".repeat(6)}</p>
<img src="${IMG("red")}" style="width:400px;height:200px;object-fit:cover;object-position:50% 0%;display:block"></section></body>`);
    const snap = await capturePage(page, 1440);
    const leaves = [];
    const walk = (n) => n && (leaves.push(n), [n.content, n.body, ...(n.kids || [])].forEach(walk));
    snap.sections.forEach(walk);
    const t = (s) => leaves.find((n) => n.k === "text" && n.text.startsWith(s));
    // An ordinary line keeps its 24px line box (the glyph box is shorter by the leading).
    assert.equal(t("Một đoạn").h, 24);
    // A link whose box is 80px tall but holds one 80px line is still that line, not moved.
    assert.equal(t("Menu cao").h, 80);
    assert.match(t("Chữ gradient").style.textGradient, /linear-gradient/);
    assert.equal(t("Một câu").style.clamp, 2);
    const img = leaves.find((n) => n.k === "image" && n.w === 400);
    assert.equal(img.pos, "50% 0%");
    const { source, notes } = snapshotToSource(snap);
    const all = [];
    const w2 = (n) => n && (all.push(n), (n.children || []).forEach(w2));
    source.sections.forEach(w2);
    assert.match(all.find((n) => n.specials?.custom_css?.includes("background-clip: text")).specials.custom_css, /linear-gradient/);
    assert.match(all.find((n) => n.type === "image" && n.specials?.custom_css).specials.custom_css, /object-position: 50% 0%/);
    assert.equal(all.find((n) => /Một câu/.test(n.specials?.text || "")).runtime.style.lineClamp, 2);
    assert.ok((Array.isArray(notes) ? notes : Object.keys(notes)).some((k) => /CSS fallback/.test(k)), "what went to CSS is in the notes");
  } finally {
    await page.close();
  }
});

test("clone capture: section chính là slider 1 slide/khung (slide lệch 5px vẫn ngoài khung); track Owl rộng N slide không bị coi là slide ngoài khung", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const slide = (c) => `<div style="flex:0 0 1430px;height:400px"><img src="${IMG(c)}" style="width:1430px;height:400px;display:block"></div>`;
    const card = (i) => `<div style="flex:0 0 330px;margin-right:20px"><img src="${IMG("green")}" style="width:330px;height:300px;display:block"><p style="margin:0">Card ${i}</p></div>`;
    await page.setContent(`<!doctype html><body style="margin:0;overflow-x:hidden;font:16px sans-serif">
<section style="display:flex;padding:0 5px">${slide("red")}${slide("blue")}${slide("green")}</section>
<section style="padding:40px 60px"><h2 style="margin:0 0 20px;width:1320px">Sản phẩm mới</h2>
<div style="overflow:hidden;width:1320px"><div style="display:flex;width:${12 * 350}px;transform:translateX(-700px)">${Array.from({ length: 12 }, (_, i) => card(i)).join("")}</div></div></section></body>`);
    const snap = await capturePage(page);
    // the banner section keeps the one slide on screen; the slide parked 5px into the view is dropped
    const hero = snap.sections[0].content;
    assert.equal(hero.k, "image");
    // the 4200px track straddling the view is not read as an off-screen slide: the cards stay
    const text = JSON.stringify(snap.sections[1]);
    assert.ok(/Card 5/.test(text), "the product track survives");
  } finally {
    await page.close();
  }
});

test("clone capture: thanh chữ chạy (chữ hẹp hơn slide) giữ 1 slide và nằm cùng hàng hotline; đo hình dạng font của trang", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const slide = (t) => `<div style="flex:0 0 420px;text-align:center"><span>${t}</span></div>`;
    await page.setContent(`<!doctype html><body style="margin:0;font:14px Arial">
<div style="position:relative;height:44px;background:#000;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:0 53px">
  <div style="display:flex;gap:20px"><span>Hotline: 0966158666</span><span>Liên hệ hợp tác</span></div>
  <div style="position:absolute;left:510px;top:13px;width:420px;overflow:hidden"><div style="display:flex;transform:translateX(-420px)">${slide("HÀNG MỚI VỀ")}${slide("NHẬP MÃ GIẢM 50K")}${slide("FREESHIP")}</div></div>
  <div style="display:flex;gap:24px"><span>Hệ thống cửa hàng</span><span>Kiểm tra đơn hàng</span></div>
</div><p style="height:400px">Nội dung</p></body>`);
    const snap = await capturePage(page);
    const text = JSON.stringify(snap.sections[0]);
    assert.ok(/NHẬP MÃ/.test(text) && !/HÀNG MỚI VỀ|FREESHIP/.test(text), "only the shown slide");
    // the ticker sits in the same row as the hotline and the links, not a line of its own
    const bar = snap.sections[0].content.content || snap.sections[0].content;
    assert.equal(bar.dir, "row");
    assert.equal(bar.kids.length, 3);
    // Arial measured: Arimo is its metric twin
    const [w, , xh] = snap.fontMetrics.Arial;
    assert.ok(Math.abs(w - 0.475) < 0.02 && xh > 0.4, JSON.stringify(snap.fontMetrics));
  } finally {
    await page.close();
  }
});

test("clone capture: hover — .btn:hover thắng a:hover sau nó; link là cả dòng chữ nhận hover (màu inherit), link giữa câu không đẩy hover sang cả câu; marquee giữ chỗ ít lệch nhất", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.setContent(`<!doctype html><style>.btn:hover{color:#fff;background:#000} a:hover{color:#f60} @keyframes mq{from{transform:translateX(100%)}to{transform:translateX(-100%)}}</style><body style="margin:0;font:16px Arial">
<ul style="list-style:none;display:flex;gap:40px"><li><a href="/a" style="color:#333">Menu A</a></li><li><a href="/b" style="color:#333">Menu B</a></li></ul>
<p>Gọi ngay: <a href="tel:1" style="color:#333">0909</a></p>
<a class="btn" href="/buy" style="display:inline-block;padding:10px 20px;background:#e00;color:#fff">Mua ngay</a>
<div style="overflow:hidden;width:600px;margin-top:40px"><div style="display:flex;gap:20px;animation:mq 10s linear infinite"><span>Một</span><span>Hai</span><span>Ba</span></div></div></body>`);
    const snap = await capturePage(page);
    const all = [];
    const w = (n) => { if (!n || typeof n !== "object") return; all.push(n); for (const k of [n.content, n.body, ...(n.kids || [])]) w(k); };
    snap.sections.forEach(w);
    const menu = all.find((n) => n.text === "Menu A");
    assert.equal(menu.hover?.color, "#ff6600");
    assert.match(menu.html, /color: inherit !important/);
    assert.equal(all.find((n) => /Gọi ngay/.test(n.text || "")).hover, undefined);
    const buy = all.find((n) => /Mua ngay/.test(n.text || ""));
    // .btn:hover keeps the white words (a later a:hover doesn't turn them orange) and darkens the button
    assert.deepEqual(buy.hover, { bg: "#000000" });
    // translateX(100%) → (-100%): held halfway, where the strip sits in its 600px box
    const mot = all.find((n) => n.text === "Một");
    assert.ok(mot && mot.x >= 0 && mot.x < 600, JSON.stringify(mot));
  } finally {
    await page.close();
  }
});

test("clone capture: chữ viền mờ trang trí bị bỏ; thẻ cookie trong lớp fixed không chặn tách section; div.btn là nút; dải bao một nút hẹp vẫn là dải", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.setContent(`<!doctype html><body style="margin:0;font:16px Arial"><div class="app">
<div style="height:80px;background:#fff"><b>Logo</b></div>
<div style="position:fixed;bottom:0;left:0;height:0"><div style="width:460px;padding:20px;background:#fff">Trải nghiệm tốt hơn với cookie</div></div>
<section style="position:relative;height:700px;background:#eee"><p style="margin:0;padding:40px">Khối một</p>
  <span style="position:absolute;left:-100px;top:-600px;font-size:140px;color:transparent;-webkit-text-stroke:1px rgba(0,0,0,.06);transform:rotate(-90deg)">SHOES SHOES</span></section>
<div style="padding:20px 0"><div class="btn" style="width:253px;margin:0 auto;padding:12px 24px;background:#333f48;color:#fff">KHÁM PHÁ BỘ SƯU TẬP</div></div>
<section style="height:700px;background:#ddd"><p style="margin:0;padding:40px">Khối hai</p><span style="display:inline-block;width:40px;height:40px;background:#f00;color:transparent">Đỏ</span></section>
</div></body>`);
    const snap = await capturePage(page);
    const text = JSON.stringify(snap);
    assert.ok(!/SHOES/.test(text), "the faint outline decoration is left out");
    assert.ok(snap.sections.length >= 3, `bands split despite the fixed cookie card: ${snap.sections.length}`);
    const all = [];
    const w = (n) => { if (!n || typeof n !== "object") return; all.push(n); for (const k of [n.content, n.body, ...(n.kids || [])]) w(k); };
    snap.sections.forEach(w);
    assert.equal(all.find((n) => /KHÁM PHÁ/.test(n.text || ""))?.k, "button");
    // a painted swatch with see-through words is still a box (only unpainted outline text is decoration)
    assert.ok(all.some((n) => n.k === "box" && n.style?.bg === "rgb(255, 0, 0)"));
    // the band around the narrow button is not painted in the button's colour
    assert.ok(!snap.sections.some((s) => s.style?.bg === "rgb(51, 63, 72)"));
  } finally {
    await page.close();
  }
});

test("clone capture: icon vẽ bằng ::before (ảnh nền) thành ảnh trên nhãn; kính lúp là hộp ảnh nền trong ô tìm kiếm", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const svg = "data:image/svg+xml;base64," + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="8"/></svg>').toString("base64");
    await page.setContent(`<!doctype html><style>.ic::before{content:"";display:block;width:24px;height:24px;margin:0 auto 4px;background:url(${svg})}</style><body style="margin:0;font:12px Arial">
<header style="display:flex;justify-content:space-between;align-items:center;height:70px;padding:0 75px;background:#fff">
  <b>Logo</b>
  <div style="position:relative;width:378px"><input type="search" placeholder="Tìm kiếm" style="width:100%;height:45px;padding-left:40px"><span style="position:absolute;left:16px;top:12px;width:20px;height:20px;background:url(${svg})"></span></div>
  <div style="display:flex;gap:30px"><div class="ic" style="text-align:center"><span>Cửa hàng</span></div><div class="ic" style="text-align:center"><span>Giỏ hàng</span></div></div>
</header><p style="height:600px">Nội dung</p></body>`);
    const snap = await capturePage(page);
    const all = [];
    const w = (n) => { if (!n || typeof n !== "object") return; all.push(n); for (const k of [n.content, n.body, ...(n.kids || [])]) w(k); };
    snap.sections.forEach(w);
    const label = all.find((n) => n.text === "Cửa hàng");
    const icon = all.find((n) => n.k === "image" && n.w === 24 && n.y < label.y && Math.abs(n.x + 12 - (label.x + label.w / 2)) < 8);
    assert.ok(icon, "the ::before picture above the label");
    const out = snapshotToSource(snap);
    const found = [];
    const v = (n) => { if (!n) return; found.push(n); (n.children || []).forEach(v); };
    out.source.sections.forEach(v);
    assert.equal(found.find((n) => n.type === "input-search")?.specials?.showIcon, true);
  } finally {
    await page.close();
  }
});

test("clone capture: chân trang chỉ nạp khi cuộn tới đúng đáy trang vẫn được chụp", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    // The footer comes 300ms after the window rests at the very bottom (an infinite-load sentinel).
    await page.setContent(`<!doctype html><html><body style="margin:0;font:16px sans-serif">
<div style="height:2000px;padding:20px"><p>Body text</p></div>
<script>let t; addEventListener("scroll", () => { clearTimeout(t); if (scrollY + innerHeight >= document.documentElement.scrollHeight - 1) t = setTimeout(() => { if (document.querySelector("footer")) return; const f = document.createElement("footer"); f.style.cssText = "height:300px;padding:20px;background:#222;color:#fff"; f.innerHTML = "<p>Lazy footer text</p>"; document.body.appendChild(f); }, 300); });</script>
</body></html>`);
    const snap = await capturePage(page, 1440);
    assert.ok(JSON.stringify(snap.sections).includes("Lazy footer text"), "footer loaded at the very bottom is captured");
  } finally {
    await page.close();
  }
});

test("clone capture: chân trang chỉ hiện trên điện thoại (dải riêng, ẩn ở desktop) thành section riêng, ẩn ở desktop", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.setContent(`<!doctype html><html><head><style>.m{display:none}@media (max-width:992px){.d{display:none}.m{display:block}}</style></head><body style="margin:0;font:16px sans-serif">
<section style="height:600px;padding:40px"><h1>Trang chủ</h1></section>
<div style="background:rgb(34, 34, 34);color:#fff"><div class="d" style="height:1200px;padding:20px"><h2>Footer desktop</h2></div>
<div class="m" style="padding:20px"><h2>Chính sách</h2><p>Hệ thống cửa hàng</p></div>
<div style="height:60px;padding:20px">© Công ty</div></div></body></html>`);
    const snap = await capturePage(page, 1440);
    assert.ok(JSON.stringify(snap.probes.bp4.extra || {}).includes("Chính sách"), "the phone-only band is captured in the phone pass");
    const src = finalizeForRender(snapshotToSource(snap).source);
    const i = src.sections.findIndex((s) => JSON.stringify(s).includes("Chính sách"));
    assert.ok(i > 0, "a section of its own");
    const s = src.sections[i];
    assert.equal(s.bp1.config.isHidden, true, "hidden on desktop");
    assert.equal(s.bp4.config.isHidden, false, "shown on the phone");
    assert.match(JSON.stringify(s.bp4.style), /rgb\(34, 34, 34\)/, "painted like the wrapper it sits in");
    assert.ok(src.sections.findIndex((x) => JSON.stringify(x).includes("Công ty")) > i, "above the band the phone shows below it");
  } finally {
    await page.close();
  }
});

test("clone capture: dải trống (khung chờ) chỉ đổ nội dung sau khi đã vào khung nhìn một lúc vẫn được chụp đủ", { skip: !browser && "no local Chrome" }, async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    // A 900px skeleton that fills in 1.5s after it first came into view (slow lazy section).
    await page.setContent(`<!doctype html><html><body style="margin:0;font:16px sans-serif">
<div style="height:1200px;padding:20px"><p>Top text</p></div>
<div id="lazy" style="min-height:900px"></div>
<script>new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); setTimeout(() => { lazy.style.minHeight = "0"; lazy.innerHTML = "<h2>Slow section text</h2><p>Loaded late</p>"; }, 1500); } }).observe(lazy);</script>
</body></html>`);
    const snap = await capturePage(page, 1440);
    assert.ok(JSON.stringify(snap.sections).includes("Slow section text"), "late-filled section captured");
  } finally {
    await page.close();
  }
});
