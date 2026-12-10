// review_clone: measure the source page and the built clone the same way, at the same widths, and
// say what differs — per element id of the clone, so the agent can fix exactly that element with
// update_page_element and look again. The measure is the scoreboard of scripts/fidelity.mjs
// (text found, left edge, width, order, page height) plus type (size, weight, colour) and the
// height of each clone section against the stretch of the source its texts come from.

export const REVIEW_WIDTHS = [1440, 768, 390];

// Browser globals for measureInPage (the project compiles without the DOM lib).
declare const document: any, innerWidth: number, scrollX: number, scrollY: number;
declare function getComputedStyle(el: any): any;
declare function scrollTo(x: number, y: number): void;
type Element = any;
type HTMLElement = any;

/** Runs in the page (serialised): scroll through for lazy content, hide overlays, then every text
 *  block with its box, type and — on the clone — the id of the builder element holding it. */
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
        fs: parseFloat(s.fontSize), fw: +s.fontWeight || 400, c: s.color, id: owner(el) });
    if (!(hasText && inline)) for (const c of el.children) walk(c);
  };
  walk(document.body);
  const sections = [...document.querySelectorAll("[id].x-section")].map((e: any) => {
    const r = e.getBoundingClientRect();
    return { id: e.id, y: Math.round(r.top + scrollY), h: Math.round(r.height) };
  }).filter((s: any) => s.h > 0);
  return { width: innerWidth, height: document.documentElement.scrollHeight, blocks, sections };
}

/** For an app's own browser: load the page at each width of REVIEW_WIDTHS, evaluate this, send the results. */
export const REVIEW_SCRIPT = `(${measureInPage.toString()})()`;

type Block = { t: string; x: number; y: number; w: number; h: number; fs: number; fw: number; c: string; id?: string };
type Measure = { width: number; height: number; blocks: Block[]; sections?: { id: string; y: number; h: number }[] };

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
  };
  const score = Math.round(100 * (0.4 * m.text + 0.18 * Math.max(0, 1 - m.x * 5) + 0.12 * Math.max(0, 1 - m.w * 5) + 0.18 * m.order + 0.12 * Math.max(0, 1 - Math.abs(1 - m.height))));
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
  issues.push(...byId.values());
  if (Math.abs(1 - m.height) > 0.15)
    issues.push({ kind: "page_height", width: W, fix: `page is ${Math.round(m.height * 100)}% of the source height at ${W}px`, weight: Math.abs(1 - m.height) });
  // Texts the clone lost: the longer ones first (a heading or paragraph, not a stray label).
  const lost = missing.filter((b) => b.t.length > 2).sort((a, b) => b.t.length - a.t.length).slice(0, 12)
    .map((b) => ({ kind: "missing_text", width: W, text: short(b.t), source: { x: b.x, y: b.y }, fix: `text not on the clone at ${W}px`, weight: 0.4 + Math.min(0.6, b.t.length / 100) }));
  issues.push(...lost);
  issues.sort((a, b) => b.weight - a.weight);
  return { metrics: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, +v.toFixed(3)])), score, issues, missing_count: missing.length };
}

/** Every width measured on both sides → score per width, overall score and the issues to fix (worst first). */
export function reviewClone(source: Record<string, Measure>, clone: Record<string, Measure>, maxIssues = 25) {
  const widths = Object.keys(source).filter((w) => clone[w]).sort((a, b) => +b - +a);
  if (!widths.length) throw new Error("No width measured on both pages.");
  const per: Record<string, any> = {};
  const all: any[] = [];
  for (const w of widths) {
    const r = compareWidth(source[w], clone[w]);
    per[w] = { score: r.score, ...r.metrics, missing_texts: r.missing_count };
    all.push(...r.issues);
  }
  // The same element off at several widths is one fix to look at: keep its worst, say where else.
  const seen = new Map<string, any>();
  for (const i of all) {
    const key = i.element_id ? `${i.kind}:${i.element_id}` : `${i.kind}:${i.text ?? ""}:${i.width}`;
    const had = seen.get(key);
    if (!had) seen.set(key, { ...i, widths: [i.width] });
    else { had.widths.push(i.width); if (i.weight > had.weight) Object.assign(had, { ...i, widths: had.widths }); }
  }
  const issues = [...seen.values()].sort((a, b) => b.weight - a.weight).slice(0, maxIssues).map(({ weight, width, ...i }) => i);
  const score = Math.round(widths.reduce((n, w) => n + per[w].score, 0) / widths.length);
  return { score, widths: per, issues, issue_count: seen.size };
}
