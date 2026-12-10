// review_clone: measure the source page and the built clone the same way, at the same widths, and
// say what differs — per element id of the clone, so the agent can fix exactly that element with
// update_page_element and look again. The measure is the scoreboard of scripts/fidelity.mjs
// (text found, left edge, width, order, page height) plus type (size, weight, colour) and the
// height of each clone section against the stretch of the source its texts come from, the background
// behind each text and the large pictures of each section. The same measure also finds layout
// breakage on any page (overflow, clipped/overlapping text, broken/stretched images, empty
// sections, small text and tap targets on a phone): audit_page scores a page on that alone.

export const REVIEW_WIDTHS = [1440, 768, 390];

// Browser globals for measureInPage (the project compiles without the DOM lib).
declare const document: any, innerWidth: number, scrollX: number, scrollY: number;
declare function getComputedStyle(el: any): any;
declare function scrollTo(x: number, y: number): void;
type Element = any;
type HTMLElement = any;

/** Runs in the page (serialised): scroll through for lazy content, hide overlays, then every text
 *  block with its box, type, background and — on a WebCake page — the id of the builder element
 *  holding it; the sections, the large pictures and the layout problems found. */
export async function measureInPage(): Promise<any> {
  for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
  scrollTo(0, 0);
  const wait = [...document.images].filter((i: any) => !i.complete).map((i) => new Promise((r) => { i.onload = i.onerror = r; }));
  await Promise.race([Promise.all(wait), new Promise((r) => setTimeout(r, 4000))]);
  // Overlays (cookie card, chat bubble, consent backdrop) out of the picture; a pinned header bar stays.
  for (const e of document.querySelectorAll("body *")) {
    const st = getComputedStyle(e);
    if (st.position !== "fixed") continue;
    const r = e.getBoundingClientRect();
    if (!(r.top <= 8 && r.height < 200 && r.width > innerWidth * 0.9)) (e as HTMLElement).style.setProperty("visibility", "hidden", "important");
  }
  await new Promise((r) => setTimeout(r, 300));
  const PRICE = /\d[\d.,]*\s?(₫|đ|vnđ|vnd)|(₫|\$|€)\s?\d/i;
  // Text in a product card is the store's own data on the clone, the source's on the source: not compared.
  const card = (el: Element) => {
    for (let a: Element | null = el, i = 0; a && a !== document.body && i < 8; a = a.parentElement, i++) {
      if (a.getBoundingClientRect().width > innerWidth * 0.6) return false;
      if (a.querySelector("img") && PRICE.test((a as HTMLElement).innerText || "")) return true;
    }
    return false;
  };
  const owner = (el: Element) => (el.closest("[id].x-element, [id].x-section") as HTMLElement | null)?.id || undefined;
  const blocks: any[] = [];
  const els: [Element, boolean][] = [];
  const clear = (c: string) => !c || c === "transparent" || /rgba\([^)]*,\s*0\)$/.test(c);
  // The box painting behind a text: its colour, whether it is a picture/gradient, its builder id.
  const behind = (el: Element) => {
    for (let a: Element | null = el; a && a !== document.documentElement; a = a.parentElement) {
      const st = getComputedStyle(a);
      const bgi = /url\(|gradient/.test(st.backgroundImage) ? 1 : 0;
      if (bgi || !clear(st.backgroundColor)) return { bg: st.backgroundColor, bgi, bgid: owner(a) };
    }
    return { bg: "rgb(255, 255, 255)", bgi: 0 };
  };
  const walk = (el: Element) => {
    const s = getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden" || s.position === "fixed") return;
    const b0 = el.getBoundingClientRect();
    if ((s.overflow !== "visible" && (b0.width <= 2 || b0.height <= 2)) || /^rect/.test(s.clip) || s.clipPath === "inset(50%)") return;
    // A run of text with inline pieces (a bold word, a counter) is one block, however it is split.
    const inline = [...el.children].every((c: any) => /^inline/.test(getComputedStyle(c).display) && !c.querySelector("div,p,li,img,h1,h2,h3,h4,h5,h6"));
    const hasText = [...el.childNodes].some((n: any) => n.nodeType === 3 && n.textContent!.trim());
    const own = (hasText && inline ? (el as HTMLElement).innerText : [...el.childNodes].filter((n: any) => n.nodeType === 3).map((n: any) => n.textContent).join(" "))
      .replace(/\s+/g, " ").trim().toLowerCase();
    const r = el.getBoundingClientRect();
    if (own && r.width > 2 && r.height > 2 && r.right > 0 && r.left < innerWidth && !card(el))
      blocks.push({ t: own.slice(0, 160), x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height),
        fs: parseFloat(s.fontSize), fw: +s.fontWeight || 400, c: s.color, id: owner(el), ...behind(el) }) && els.push([el, hasText && inline]);
    if (!(hasText && inline)) for (const c of el.children) walk(c);
  };
  walk(document.body);
  let secEls = [...document.querySelectorAll("[id].x-section")];
  if (!secEls.length) secEls = [...document.querySelectorAll("section")];
  const sections = secEls.map((e: any) => {
    const r = e.getBoundingClientRect();
    return { id: e.id || undefined, y: Math.round(r.top + scrollY), h: Math.round(r.height) };
  }).filter((s: any) => s.h > 0);

  // Layout breakage, on whatever page this is. Raw facts only (review code words the fix); capped.
  const W = innerWidth;
  const problems: any[] = [];
  const tally: Record<string, number> = {};
  const desc = (e: Element) => e.tagName.toLowerCase() + (e.id ? `#${e.id}` : "") + (typeof e.className === "string" && e.className.trim() ? `.${e.className.trim().split(/\s+/)[0]}` : "");
  const add = (kind: string, e: Element, r: any, extra: any = {}) => {
    if ((tally[kind] = (tally[kind] || 0) + 1) > 8) return;
    problems.push({ kind, id: owner(e), el: desc(e), x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), ...extra });
  };
  const txt = (e: Element) => ((e as HTMLElement).innerText || "").replace(/\s+/g, " ").trim().slice(0, 60);
  // Sideways: the outermost element past an edge (its parent is not), not inside a box that clips it.
  // Does the page really scroll sideways? html's overflow-x, or body's carried to the screen, may clip it instead.
  const htmlOx = getComputedStyle(document.documentElement).overflowX;
  const wide = document.documentElement.scrollWidth > W + 1 && !/hidden|clip/.test(htmlOx !== "visible" ? htmlOx : getComputedStyle(document.body).overflowX);
  const out: [number, Element, any, string][] = [];
  for (const e of document.querySelectorAll("body *")) {
    const r = e.getBoundingClientRect();
    const by = Math.max(r.right - W, -r.left);
    if (by <= 2 || r.width <= 2 || r.height <= 2) continue;
    const pr = e.parentElement.getBoundingClientRect();
    if ((r.right > W + 2 && pr.right > W + 2) || (r.left < -2 && pr.left < -2)) continue;
    const st = getComputedStyle(e);
    if (st.visibility === "hidden" || st.position === "fixed" || st.opacity === "0") continue;
    let clipped = false;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflowX === "visible") continue;
      const ar = a.getBoundingClientRect();
      if (ar.left >= -2 && ar.right <= W + 2) { clipped = true; break; }
    }
    if (!clipped) out.push([by, e, r, r.right > W + 2 ? "right" : "left"]);
  }
  out.sort((a, b) => b[0] - a[0]).forEach(([by, e, r, side]) => add(wide ? "overflow_x" : "off_screen", e, r, { by: Math.round(by), side, text: txt(e) }));
  if (wide) problems.unshift({ kind: "page_overflow", by: document.documentElement.scrollWidth - W });
  // Text: cut by its own box (ellipsis / line clamp / fixed height) or by a clipping ancestor; overlapping texts.
  const ink = (el: Element, inl: boolean) => {
    const rg = document.createRange();
    let u: any = null;
    for (const n of inl ? [el] : [...el.childNodes].filter((n: any) => n.nodeType === 3 && n.textContent.trim())) {
      rg.selectNodeContents(n);
      const q = rg.getBoundingClientRect();
      if (!q.width || !q.height) continue;
      u = u ? { l: Math.min(u.l, q.left), t: Math.min(u.t, q.top), r: Math.max(u.r, q.right), b: Math.max(u.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom };
    }
    return u;
  };
  const shown = (e: Element) => { for (let a = e; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).opacity === "0") return false; return true; };
  const inks: any[] = [];
  for (const [el, inl] of els.slice(0, 600)) {
    const st = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const k = ink(el, inl);
    inks.push(k);
    if (!k) continue;
    if (/hidden|clip/.test(st.overflowX + st.overflowY)) {
      if ((st.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) || (st.webkitLineClamp && st.webkitLineClamp !== "none" && el.scrollHeight > el.clientHeight + 1)) { add("text_ellipsis", el, r, { text: txt(el) }); continue; }
      const cut = Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth);
      if (cut > 4 && el.clientHeight > 0) { add("text_clipped", el, r, { by: cut, text: txt(el) }); continue; }
    }
    for (let a = el.parentElement, i = 0; a && a !== document.body && i < 8; a = a.parentElement, i++) {
      if (!/hidden|clip/.test(getComputedStyle(a).overflowY)) continue;
      const ar = a.getBoundingClientRect();
      if (k.t >= ar.bottom || k.b <= ar.top || k.l >= ar.right || k.r <= ar.left) break; // wholly out: a closed panel / another slide
      const cut = Math.max(0, k.b - ar.bottom) + Math.max(0, ar.top - k.t);
      if (cut > 4 && cut > 0.2 * (k.b - k.t)) { add("text_clipped", a, ar, { by: Math.round(cut), text: txt(el) }); break; }
    }
  }
  for (let i = 0; i < inks.length; i++)
    for (let j = i + 1; j < inks.length; j++) {
      const a = inks[i], b = inks[j];
      if (!a || !b) continue;
      const ix = Math.min(a.r, b.r) - Math.max(a.l, b.l), iy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (ix <= 2 || iy <= 2 || ix * iy < 0.2 * Math.min((a.r - a.l) * (a.b - a.t), (b.r - b.l) * (b.b - b.t))) continue;
      const [ea, eb] = [els[i][0], els[j][0]];
      if (ea.contains(eb) || eb.contains(ea) || !shown(ea) || !shown(eb)) continue;
      add("text_overlap", eb, eb.getBoundingClientRect(), { text: txt(eb), other: blocks[i].t.slice(0, 60), other_id: blocks[i].id });
    }
  // Phones: tap targets under 32px (a link inside a sentence is exempt).
  if (W <= 480)
    for (const e of document.querySelectorAll("a[href], button, [role=button], input[type=submit], input[type=button]")) {
      const r = e.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || (r.width >= 32 && r.height >= 32) || r.right < 0 || r.left > W) continue;
      const st = getComputedStyle(e);
      if (st.visibility === "hidden" || (st.display === "inline" && txt(e.parentElement).length > txt(e).length + 10)) continue;
      add("tap_target", e, r, { text: txt(e) });
    }
  // Images: broken, or stretched out of their own shape.
  for (const i of document.images) {
    const r = i.getBoundingClientRect();
    const src = i.currentSrc || i.src || "";
    if (r.width < 24 || r.height < 24 || !src || /\.svg(\?|#|$)|^data:image\/svg/i.test(src) || getComputedStyle(i).visibility === "hidden") continue;
    if (i.complete && !i.naturalWidth) add("image_broken", i, r, { src: src.slice(0, 160) });
    else if (i.naturalWidth && i.naturalHeight && getComputedStyle(i).objectFit === "fill" && Math.abs((r.width / r.height) / (i.naturalWidth / i.naturalHeight) - 1) > 0.15)
      add("image_distorted", i, r, { natural: [i.naturalWidth, i.naturalHeight] });
  }
  // Sections that show nothing yet stand tall.
  for (const e of secEls) {
    const r = e.getBoundingClientRect();
    if (r.height < 200 || txt(e) || e.querySelector("img,video,iframe,svg,canvas,picture,input,textarea,select,embed,object")) continue;
    if (![e, ...e.querySelectorAll("*")].slice(0, 300).some((a: any) => /url\(|gradient/.test(getComputedStyle(a).backgroundImage))) add("empty_section", e, r);
  }
  // Large pictures (img or css background), for the clone's image comparison.
  const images: any[] = [];
  for (const e of document.querySelectorAll("body *")) {
    if (images.length >= 80) break;
    const r = e.getBoundingClientRect();
    if (r.width < 120 || r.height < 80 || r.right <= 0 || r.left >= W) continue;
    const st = getComputedStyle(e);
    const src = e.tagName === "IMG" ? e.currentSrc || e.src : (/url\(["']?([^"')]+)/.exec(st.backgroundImage) || [])[1];
    if (src && st.visibility !== "hidden") images.push({ x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), id: owner(e), src: String(src).slice(0, 160) });
  }
  return { width: innerWidth, height: document.documentElement.scrollHeight, blocks, sections, problems, images };
}

/** For an app's own browser: load the page at each width of REVIEW_WIDTHS, evaluate this, send the results. */
export const REVIEW_SCRIPT = `(${measureInPage.toString()})()`;

type Block = { t: string; x: number; y: number; w: number; h: number; fs: number; fw: number; c: string; id?: string; bg?: string; bgi?: number; bgid?: string };
type Img = { x: number; y: number; w: number; h: number; id?: string; src?: string };
type Problem = { kind: string; id?: string; el?: string; x?: number; y?: number; w?: number; h?: number; text?: string; by?: number; side?: string; other?: string; other_id?: string; src?: string; natural?: number[] };
type Measure = { width: number; height: number; blocks: Block[]; sections?: { id?: string; y: number; h: number }[]; problems?: Problem[]; images?: Img[] };

const rgb = (c: string) => (/rgba?\(([^)]+)\)/.exec(c || "")?.[1].split(",").slice(0, 3).map(Number) ?? [0, 0, 0]);
const colourGap = (a: string, b: string) => Math.max(...rgb(a).map((v, i) => Math.abs(v - rgb(b)[i])));
const median = (xs: number[]) => (xs.length ? [...xs].sort((p, q) => p - q)[Math.floor(xs.length / 2)] : 0);
const short = (t: string) => (t.length > 60 ? `${t.slice(0, 57)}…` : t);

/** Source block ↔ clone block: the same text, else (long copy rewrapped or cut) the same first 40 characters. */
function pair(src: Block[], clone: Block[]) {
  const pool = [...clone];
  const pairs: [Block, Block][] = [];
  const missing: Block[] = [];
  for (const s of src) {
    let i = pool.findIndex((c) => c.t === s.t);
    if (i < 0 && s.t.length >= 40) i = pool.findIndex((c) => c.t.slice(0, 40) === s.t.slice(0, 40));
    if (i >= 0) pairs.push([s, pool.splice(i, 1)[0]]);
    else missing.push(s);
  }
  return { pairs, missing };
}

/** One width: the scoreboard numbers and what to fix, worst first. */
export function compareWidth(src: Measure, clone: Measure) {
  const W = src.width || clone.width || 1440;
  const { pairs, missing } = pair(src.blocks || [], clone.blocks || []);
  let kept = 0;
  for (let i = 1; i < pairs.length; i++)
    if (Math.sign(pairs[i][0].y - pairs[i - 1][0].y) === Math.sign(pairs[i][1].y - pairs[i - 1][1].y) || Math.abs(pairs[i][0].y - pairs[i - 1][0].y) < 4) kept++;
  const m = {
    text: src.blocks?.length ? pairs.length / src.blocks.length : 1,
    x: median(pairs.map(([s, c]) => Math.abs(s.x - c.x) / W)),
    w: median(pairs.map(([s, c]) => Math.abs(s.w - c.w) / W)),
    order: pairs.length > 1 ? kept / (pairs.length - 1) : 1,
    height: clone.height / Math.max(1, src.height),
    bg: NaN, // NaN: not measured (older script / no pictures) — left out of the score
    images: NaN,
  };
  const issues: any[] = [];
  // Placement and type, one issue per clone element (its worst block).
  const byId = new Map<string, any>();
  const keep = (id: string | undefined, issue: any) => {
    if (!id) return;
    const had = byId.get(`${issue.kind}:${id}`);
    if (!had || had.weight < issue.weight) byId.set(`${issue.kind}:${id}`, issue);
  };
  for (const [s, c] of pairs) {
    const dx = c.x - s.x, dw = c.w - s.w;
    if (Math.abs(dx) > W * 0.04 || Math.abs(dw) > W * 0.08)
      keep(c.id, { kind: "position", width: W, element_id: c.id, text: short(s.t), source: { x: s.x, w: s.w }, clone: { x: c.x, w: c.w },
        fix: `${Math.abs(dx) > W * 0.04 ? `left edge ${dx > 0 ? `${dx}px too far right` : `${-dx}px too far left`}` : ""}${Math.abs(dx) > W * 0.04 && Math.abs(dw) > W * 0.08 ? "; " : ""}${Math.abs(dw) > W * 0.08 ? `width ${c.w}px → ${s.w}px` : ""} at ${W}px`,
        weight: (Math.abs(dx) + Math.abs(dw)) / W });
    const fsOff = s.fs && c.fs ? Math.abs(c.fs - s.fs) / s.fs : 0;
    const fwOff = Math.abs((c.fw || 400) - (s.fw || 400)) >= 200;
    const cOff = colourGap(s.c, c.c) > 60;
    if (fsOff > 0.15 || fwOff || cOff)
      keep(c.id, { kind: "type", width: W, element_id: c.id, text: short(s.t),
        source: { font_size: s.fs, font_weight: s.fw, color: s.c }, clone: { font_size: c.fs, font_weight: c.fw, color: c.c },
        fix: [fsOff > 0.15 && `font-size ${c.fs}px → ${s.fs}px`, fwOff && `font-weight ${c.fw} → ${s.fw}`, cOff && `color ${c.c} → ${s.c}`].filter(Boolean).join("; ") + ` at ${W}px`,
        weight: fsOff + (fwOff ? 0.3 : 0) + (cOff ? 0.3 : 0) });
  }
  for (let i = 1; i < pairs.length; i++) {
    const [s0, c0] = pairs[i - 1], [s1, c1] = pairs[i];
    if (Math.abs(s1.y - s0.y) >= 4 && Math.sign(s1.y - s0.y) !== Math.sign(c1.y - c0.y))
      keep(c1.id, { kind: "order", width: W, element_id: c1.id, text: short(s1.t), fix: `"${short(s1.t)}" sits ${s1.y > s0.y ? "below" : "above"} "${short(s0.t)}" on the source but not on the clone at ${W}px (row order, or a column that should stack)`, weight: 0.5 });
  }
  // Section heights: a clone section against the stretch of the source between its first matched
  // text and the next section's first matched text (same stretch on the clone).
  const secs = (clone.sections || []).slice().sort((a, b) => a.y - b.y);
  const firstIn = secs.map((sec) => pairs.filter(([, c]) => c.y >= sec.y && c.y < sec.y + sec.h).sort((a, b) => a[1].y - b[1].y)[0]);
  for (let i = 0; i < secs.length - 1; i++) {
    const a = firstIn[i], b = firstIn.slice(i + 1).find(Boolean);
    if (!a || !b) continue;
    const srcSpan = b[0].y - a[0].y, cloneSpan = b[1].y - a[1].y;
    if (srcSpan <= 0) continue;
    const off = cloneSpan - srcSpan;
    if (Math.abs(off) > 60 && Math.abs(off) / srcSpan > 0.25)
      issues.push({ kind: "section_height", width: W, element_id: secs[i].id, source: { span: srcSpan }, clone: { span: cloneSpan },
        fix: `section ${off > 0 ? `${off}px taller` : `${-off}px shorter`} than the source at ${W}px (padding, gaps, a row that should stay a row, or an image height)`, weight: Math.abs(off) / srcSpan });
  }
  // Background behind each matched text: the clone element painting it, its colour or picture.
  let bgSeen = 0, bgOk = 0;
  for (const [s, c] of pairs) {
    if (s.bg === undefined || c.bg === undefined) continue;
    bgSeen++;
    const gap = s.bgi && c.bgi ? 0 : colourGap(s.bg, c.bg);
    if (s.bgi === c.bgi && gap <= 40) { bgOk++; continue; }
    keep(c.bgid || c.id, { kind: "background", width: W, element_id: c.bgid || c.id, text: short(s.t), source: { color: s.bg, picture: !!s.bgi }, clone: { color: c.bg, picture: !!c.bgi },
      fix: `${s.bgi && !c.bgi ? `background picture/gradient missing behind "${short(s.t)}" (source has one over ${s.bg})` : !s.bgi && c.bgi ? `background picture/gradient the source does not have: use background-color ${s.bg}` : `background-color ${c.bg} → ${s.bg}`} at ${W}px`,
      weight: 0.35 + (s.bgi !== c.bgi ? 0.3 : (gap / 255) * 0.4) });
  }
  if (bgSeen) m.bg = bgOk / bgSeen;
  // Large pictures per section: the clone section ↔ the stretch of the source its texts come from.
  if (src.images && clone.images) {
    const anchors = secs.map((sec, i) => ({ sec, p: firstIn[i] })).filter((a) => a.p);
    const cut = anchors.map((a, i) => ({ id: a.sec.id, c0: i ? a.sec.y : 0, s0: i ? a.p![0].y - (a.p![1].y - a.sec.y) : 0 }));
    if (!cut.length) cut.push({ id: undefined as any, c0: 0, s0: 0 });
    const region = (y: number, k: "c0" | "s0") => cut.reduce((n, r, i) => (y >= r[k] ? i : n), 0);
    const mid = (i: Img) => i.y + i.h / 2;
    let found = 0;
    const pool = [...clone.images];
    for (let r = 0; r < cut.length; r++) {
      const lost: Img[] = [];
      for (const si of src.images.filter((i) => region(mid(i), "s0") === r)) {
        const at = (i: Img, k: "c0" | "s0") => i.y - cut[r][k];
        let best = -1, cost = Infinity;
        pool.forEach((ci, k) => {
          if (region(mid(ci), "c0") !== r) return;
          const d = Math.abs(ci.w - si.w) + Math.abs(ci.h - si.h) + 0.5 * Math.abs(at(ci, "c0") - at(si, "s0"));
          if (d < cost) { cost = d; best = k; }
        });
        if (best < 0) { lost.push(si); continue; }
        const ci = pool.splice(best, 1)[0];
        const off = Math.max(Math.abs(ci.w - si.w) / si.w, Math.abs(ci.h - si.h) / si.h);
        found += off > 0.25 ? 0.5 : 1;
        if (off > 0.25)
          keep(ci.id, { kind: "image_size", width: W, element_id: ci.id, source: { w: si.w, h: si.h, src: si.src }, clone: { w: ci.w, h: ci.h },
            fix: `image ${ci.w}×${ci.h}px → ${si.w}×${si.h}px at ${W}px`, weight: 0.3 + Math.min(0.4, off / 2) });
      }
      if (lost.length)
        issues.push({ kind: "missing_image", width: W, element_id: cut[r].id, count: lost.length, source: lost.slice(0, 3).map((i) => ({ w: i.w, h: i.h, y: i.y, src: i.src })),
          fix: `${lost.length} large picture(s) of the source missing in this ${cut[r].id ? "section" : "page"} at ${W}px (${lost.slice(0, 3).map((i) => `${i.w}×${i.h}`).join(", ")}): add an image element or a section background with that src`,
          weight: 0.5 + Math.min(0.4, lost.length * 0.1) });
    }
    if (src.images.length) m.images = found / src.images.length;
  }
  const parts: [number, number][] = [[0.34, m.text], [0.16, Math.max(0, 1 - m.x * 5)], [0.1, Math.max(0, 1 - m.w * 5)], [0.16, m.order], [0.1, Math.max(0, 1 - Math.abs(1 - m.height))], [0.07, m.bg], [0.07, m.images]];
  const counted = parts.filter(([, v]) => !Number.isNaN(v));
  const score = Math.round((100 * counted.reduce((n, [k, v]) => n + k * v, 0)) / counted.reduce((n, [k]) => n + k, 0));
  issues.push(...byId.values());
  if (Math.abs(1 - m.height) > 0.15)
    issues.push({ kind: "page_height", width: W, fix: `page is ${Math.round(m.height * 100)}% of the source height at ${W}px`, weight: Math.abs(1 - m.height) });
  // Texts the clone lost: the longer ones first (a heading or paragraph, not a stray label).
  const lost = missing.filter((b) => b.t.length > 2).sort((a, b) => b.t.length - a.t.length).slice(0, 12)
    .map((b) => ({ kind: "missing_text", width: W, text: short(b.t), source: { x: b.x, y: b.y }, fix: `text not on the clone at ${W}px`, weight: 0.4 + Math.min(0.6, b.t.length / 100) }));
  issues.push(...lost);
  issues.sort((a, b) => b.weight - a.weight);
  return { metrics: Object.fromEntries(Object.entries(m).filter(([, v]) => !Number.isNaN(v)).map(([k, v]) => [k, +v.toFixed(3)])), score, issues, missing_count: missing.length };
}

// Breakage on one page: points off a width's 100 per problem, capped per kind.
const POINTS: Record<string, number> = { page_overflow: 20, overflow_x: 4, off_screen: 5, text_clipped: 6, text_overlap: 6, image_broken: 6, image_distorted: 4, empty_section: 4, text_ellipsis: 2, small_text: 1, tap_target: 1 };
const SEVERITY: Record<string, number> = { page_overflow: 1.2, overflow_x: 1, off_screen: 0.6, text_clipped: 0.8, text_overlap: 0.8, image_broken: 0.8, image_distorted: 0.5, empty_section: 0.5, text_ellipsis: 0.3, small_text: 0.2, tap_target: 0.2 };

/** A measured problem → an issue with the fix in words and px. */
export function problemIssue(p: Problem, W: number) {
  const at = `at ${W}px`;
  const fix: Record<string, string> = {
    page_overflow: `the page scrolls sideways ${p.by}px ${at}: fix the overflow_x elements below`,
    overflow_x: `reaches ${p.by}px past the ${p.side} edge and makes the page scroll sideways ${at}: max-width 100% / a width ≤ ${W}px, no negative ${p.side} margin, or let its row wrap at this breakpoint`,
    off_screen: `cut off ${p.by}px at the ${p.side} edge ${at}: fit its width / ${p.side} offset inside the screen at this breakpoint`,
    text_clipped: `text cut off by ${p.by}px (box ${p.w}×${p.h}px) ${at}: height auto (no fixed height / overflow hidden), or a smaller font or shorter text`,
    text_ellipsis: `text shortened with "…" ${at}: let it wrap (no ellipsis / line clamp) or shorten it`,
    text_overlap: `text overlaps "${p.other}"${p.other_id && p.other_id !== p.id ? ` (${p.other_id})` : ""} ${at}: give them room — no negative margin / absolute offset, a taller row, or stack them`,
    small_text: `font-size ${p.by}px is hard to read on a ${W}px screen: use ≥ 12px (14-16px for body text)`,
    tap_target: `tap target ${p.w}×${p.h}px ${at}: make it at least 32×32px (padding / min-height)`,
    image_broken: `image does not load (${p.src}): upload it again or fix its src`,
    image_distorted: `image stretched: shown ${p.w}×${p.h}px, file ${p.natural?.join("×")} ${at}: object-fit cover, or height ${p.natural && p.w ? Math.round((p.w * p.natural[1]) / p.natural[0]) : "auto"}px`,
    empty_section: `empty section ${p.h}px tall ${at}: remove it, or show the content hidden at this breakpoint`,
  };
  return { kind: p.kind, width: W, element_id: p.id, ...(p.el && !p.id ? { where: p.el } : {}), ...(p.text ? { text: short(p.text) } : {}), ...(p.y !== undefined ? { box: { x: p.x, y: p.y, w: p.w, h: p.h } } : {}),
    fix: fix[p.kind] || `${p.kind} ${at}`, weight: SEVERITY[p.kind] ?? 0.3 };
}

/** One page at one width: what is broken (the page's own problems + small text on a phone) and a score. */
export function auditWidth(m: Measure) {
  const W = m.width || 1440;
  const problems = [...(m.problems || [])];
  if (W <= 480) {
    const small = (m.blocks || []).filter((b) => b.fs < 12 && b.t.length > 2).sort((a, b) => a.fs - b.fs).slice(0, 8);
    problems.push(...small.map((b) => ({ kind: "small_text", id: b.id, text: b.t, x: b.x, y: b.y, w: b.w, h: b.h, by: b.fs })));
  }
  const count: Record<string, number> = {};
  for (const p of problems) count[p.kind] = (count[p.kind] || 0) + 1;
  const lost = Object.entries(count).reduce((n, [k, c]) => n + Math.min(20, c * (POINTS[k] ?? 2)), 0);
  return { score: Math.max(0, 100 - lost), count, issues: problems.map((p) => problemIssue(p, W)) };
}

/** Design consistency on the widest measure: hints, not errors. */
export function designHints(m: Measure) {
  const W = m.width || 1440;
  const blocks = (m.blocks || []).filter((b) => b.t.length > 2);
  const hints: any[] = [];
  const tally = <T>(xs: T[]) => [...xs.reduce((mp, x) => mp.set(x, (mp.get(x) || 0) + 1), new Map<T, number>())].sort((a, b) => b[1] - a[1]);
  const idsOf = (pred: (b: Block) => boolean) => [...new Set(blocks.filter(pred).map((b) => b.id).filter(Boolean))].slice(0, 8);
  // Font sizes: many, or two almost the same.
  const sizes = tally(blocks.map((b) => Math.round(b.fs)));
  const nearSize = sizes.flatMap(([a, na]) => sizes.filter(([b, nb]) => b !== a && Math.abs(a - b) / Math.max(a, b) <= 0.1 && (nb > na || (nb === na && b > a))).map(([b]) => [a, b]));
  if (sizes.length > 7 || nearSize.length)
    hints.push({ kind: "type_scale", sizes: sizes.map(([s, n]) => `${s}px×${n}`), element_ids: idsOf((b) => nearSize.some(([a]) => a === Math.round(b.fs))),
      fix: `${sizes.length} font sizes${nearSize.length ? `; merge the near ones (${nearSize.map(([a, b]) => `${a}px → ${b}px`).join(", ")})` : ""}: keep a scale of ~5-6 sizes` });
  // Text colours: many, or two almost the same.
  const colours = tally(blocks.map((b) => (rgb(b.c).join(","))));
  const nearCol = colours.flatMap(([a, na]) => colours.filter(([b, nb]) => b !== a && colourGap(`rgb(${a})`, `rgb(${b})`) <= 24 && (nb > na || (nb === na && b > a))).map(([b]) => [a, b]));
  if (colours.length > 6 || nearCol.length)
    hints.push({ kind: "text_colours", colours: colours.map(([c, n]) => `rgb(${c})×${n}`), element_ids: idsOf((b) => nearCol.some(([a]) => a === rgb(b.c).join(","))),
      fix: `${colours.length} text colours${nearCol.length ? `; merge the near ones (${nearCol.map(([a, b]) => `rgb(${a}) → rgb(${b})`).join(", ")})` : ""}: keep ~3-4 (text, muted, accent, on-dark)` });
  // Side padding: the left edge of wide content, section by section.
  const insets = (m.sections || []).map((sec) => {
    const inside = blocks.filter((b) => b.y >= sec.y && b.y < sec.y + sec.h && b.x >= 0 && b.x + b.w <= W);
    const l = Math.min(...inside.map((b) => b.x)), r = Math.max(...inside.map((b) => b.x + b.w));
    return { id: sec.id, l, wide: inside.length >= 2 && r - l > W * 0.5 };
  }).filter((x) => x.wide);
  const mid = median(insets.map((x) => x.l));
  const odd = insets.filter((x) => Math.abs(x.l - mid) > 32);
  if (insets.length >= 3 && odd.length)
    hints.push({ kind: "section_padding", element_ids: odd.map((x) => x.id).filter(Boolean).slice(0, 8), fix: `content starts at ${odd.map((x) => `${x.l}px`).join(", ")} from the left while most sections start at ${mid}px at ${W}px: use the same side padding / container width` });
  // Lines too long to read (about 0.5em a character).
  if (W >= 1200) {
    const long = blocks.filter((b) => b.h >= b.fs * 2.5 && b.w / (b.fs * 0.5) > 95);
    if (long.length)
      hints.push({ kind: "long_lines", element_ids: [...new Set(long.map((b) => b.id).filter(Boolean))].slice(0, 8), text: short(long[0].t),
        fix: `${long.length} paragraph(s) run over ~90 characters a line at ${W}px: max-width about ${Math.round(long[0].fs * 0.5 * 70)}px` });
  }
  return hints;
}

/** The same element at several widths is one fix: keep its worst, say where else. Worst first. */
function merge(all: any[], maxIssues: number) {
  const seen = new Map<string, any>();
  for (const i of all) {
    const key = i.element_id ? `${i.kind}:${i.element_id}` : `${i.kind}:${i.text ?? i.where ?? ""}:${i.width}`;
    const had = seen.get(key);
    if (!had) seen.set(key, { ...i, widths: [i.width] });
    else { had.widths.push(i.width); if (i.weight > had.weight) Object.assign(had, { ...i, widths: had.widths }); }
  }
  return { issues: [...seen.values()].sort((a, b) => b.weight - a.weight).slice(0, maxIssues).map(({ weight, width, ...i }) => i), issue_count: seen.size };
}

/** Every width measured on both sides → score per width, overall score and the issues to fix (worst first).
 *  Breakage the clone has beyond the source's own (more of a kind) is listed and costs up to 15 points. */
export function reviewClone(source: Record<string, Measure>, clone: Record<string, Measure>, maxIssues = 25) {
  const widths = Object.keys(source).filter((w) => clone[w]).sort((a, b) => +b - +a);
  if (!widths.length) throw new Error("No width measured on both pages.");
  const per: Record<string, any> = {};
  const all: any[] = [];
  for (const w of widths) {
    const r = compareWidth(source[w], clone[w]);
    const sa = auditWidth(source[w]), ca = auditWidth(clone[w]);
    const extra = ca.issues.filter((i) => (ca.count[i.kind] || 0) > (sa.count[i.kind] || 0));
    const lost = Math.min(15, Object.keys(ca.count).reduce((n, k) => n + Math.max(0, ca.count[k] - (sa.count[k] || 0)) * (POINTS[k] ?? 2), 0));
    per[w] = { score: Math.max(0, r.score - lost), ...r.metrics, missing_texts: r.missing_count, ...(extra.length ? { broken: extra.length } : {}) };
    all.push(...r.issues, ...extra);
  }
  const { issues, issue_count } = merge(all, maxIssues);
  const score = Math.round(widths.reduce((n, w) => n + per[w].score, 0) / widths.length);
  return { score, widths: per, issues, issue_count };
}

/** A page on its own (no source): breakage per width, a score, and design-consistency hints. */
export function auditPage(page: Record<string, Measure>, maxIssues = 25) {
  const widths = Object.keys(page).filter((w) => page[w]?.blocks).sort((a, b) => +b - +a);
  if (!widths.length) throw new Error("No width measured.");
  const per: Record<string, any> = {};
  const all: any[] = [];
  for (const w of widths) {
    const a = auditWidth(page[w]);
    per[w] = { score: a.score, problems: a.issues.length };
    all.push(...a.issues);
  }
  const hints = designHints(page[widths[0]]);
  const { issues, issue_count } = merge(all, maxIssues);
  const score = Math.max(0, Math.round(widths.reduce((n, w) => n + per[w].score, 0) / widths.length) - Math.min(8, 2 * hints.length));
  return { score, widths: per, issues, issue_count, hints };
}
