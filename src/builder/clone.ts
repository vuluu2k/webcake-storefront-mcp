// Clone a rendered web page into native BuilderX sections.
//
// 1. captureInPage() runs INSIDE the source page (Playwright page.evaluate, or the agent's own
//    browser via the script from get_clone_script): computed styles + real boxes, reduced to a
//    small tree — section → group(row|col) / box → text | image | button | form | video | …
//    Layout is read from geometry (who sits beside whom), not from flex/grid/float CSS, so it
//    works the same for any framework.
// 2. snapshotToSource() maps that tree onto the builder's own layout helpers (buildSection,
//    rowChildren/stackChildren via buildFromSpec): a row → `layout:"row"` container with
//    column widths from the measured boxes (collapses on tablet/mobile), a column → stack.
//    Nothing becomes custom code; what can't be mapped is counted in `notes`.
import { buildSection, walk } from "./page.js";
import { RENDER_GOOGLE_FONTS, closestGoogleFont } from "./google-fonts.js";
import { PRICE } from "./native-first.js";

// Browser globals for captureInPage (the project compiles without the DOM lib).
declare const window: any, document: any, location: any, CSS: any;
declare function getComputedStyle(el: any): any;

// ── 1. In-page capture (self-contained: it is serialized with Function#toString) ──────────
export async function captureInPage(opts: any = {}): Promise<any> {
  const arr = (x: any): any[] => Array.from(x);
  const MAX = opts.maxNodes || 2500;
  const W = window.innerWidth;
  let count = 0;
  const skipped: Record<string, number> = {};
  const skip = (r: string) => {
    skipped[r] = (skipped[r] || 0) + 1;
  };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const cs = (el: any) => getComputedStyle(el);
  /** The pinned layer an element sits in (itself or a fixed ancestor). */
  const fixedOf = (el: any) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) if (cs(e).position === "fixed") return e;
    return null;
  };
  // Consent bars, newsletter/promo popups: accept or close them first so they neither hide nor
  // replace content (a modal's backdrop would otherwise be captured as a band).
  if (opts.dismiss !== false) {
    const ACCEPT = /^(chấp nhận|đồng ý|tôi đồng ý|accept|allow|agree|i agree|got it|đã hiểu|tôi đã hiểu)( tất cả| all| all cookies| cookies)?$/i;
    const CLOSE = /^(close|đóng|×|✕|✖|x|no,? thanks|không,? cảm ơn|để sau|bỏ qua|later|maybe later|skip)$/i;
    for (let round = 0; round < 2; round++) {
      let hit = 0;
      for (const el of arr(document.querySelectorAll("button,a,[role=button],[aria-label]"))) {
        const layer = fixedOf(el) || el.closest("[role=dialog],[aria-modal=true],dialog");
        if (!layer || !el.isConnected || el.tagName === "A" && /^(https?:|\/[^/#]|\.)/.test(el.getAttribute("href") || "")) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4 || cs(el).visibility === "hidden") continue;
        const t = (el.innerText || "").trim();
        const label = el.getAttribute("aria-label") || el.getAttribute("title") || "";
        const lr = layer.getBoundingClientRect();
        // A pinned header bar is navigation: only an explicit accept is clicked there.
        const bar = lr.width >= window.innerWidth * 0.9 && lr.top <= 8 && lr.height < window.innerHeight * 0.5;
        if (ACCEPT.test(t) || !bar && (CLOSE.test(t) || !t && /^(close|đóng|dismiss|tắt)\b/i.test(label))) {
          el.click();
          hit++;
        }
      }
      document.dispatchEvent(new (window as any).KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      if (!hit) break;
      skip("dismissed overlay (consent / popup)");
      await sleep(400);
    }
  }
  // Lazy content: walk the page once so images/sections that load on scroll exist. Instant
  // jumps: with `scroll-behavior: smooth` a plain scrollTo is still animating when we measure.
  const jump = (y: number) => window.scrollTo({ top: y, left: 0, behavior: "instant" });
  if (opts.scroll !== false) {
    const step = Math.max(400, window.innerHeight * 0.8);
    // To the very bottom, then until the page settles (its height and text stop changing), and once
    // more from the top while a pass changed it: sections that fill in only after they came into view
    // (a 100vh skeleton until loaded) and a footer that loads only once the window rests at the end.
    const end = () => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    const size = () => `${end()}:${(document.body.innerText || "").length}`;
    let last = "";
    for (let tries = 0; tries < 3; tries++) {
      for (let y = 0; y < end() && y < 40000; y += step) {
        jump(y);
        await sleep(120);
      }
      jump(end());
      // (Settled = unchanged for a whole second.)
      let s = size();
      for (let t = 0, quiet = 0; t < 10 && quiet < 2; t++) {
        await sleep(500);
        const n = size();
        if (n === s) quiet++;
        else (s = n), (quiet = 0);
      }
      if (s === last) break;
      last = s;
    }
    jump(0);
    await sleep(300);
  }
  document.querySelectorAll("details").forEach((d: any) => (d.open = true));
  // A marquee (an endless CSS slide of a strip) caught mid-run sits shifted and spills past the
  // page: hold each endless moving animation at its start, where its first item is in view.
  // (Entrance animations run once and end visible: left alone.)
  if (opts.scroll !== false && (document as any).getAnimations) {
    for (const a of (document as any).getAnimations()) {
      const fx = a.effect;
      if (fx?.getTiming?.().iterations !== Infinity || !(fx.getKeyframes?.() || []).some((f: any) => /translate/.test(f.transform || f.translate || ""))) continue;
      // Held where the strip is least shifted (from translateX(100%) to -100%: the middle),
      // not at time 0, which can sit wholly outside the view. (A scroll-driven one throws: skipped.)
      try {
        const kf = fx.getKeyframes();
        const shift = (f: any) => parseFloat((/-?[\d.]+/.exec(String(f.transform || f.translate || "").replace(/^none$/, "0")) || ["0"])[0]);
        const off = (f: any) => f?.computedOffset ?? f?.offset ?? 0;
        // The least-shifted keyframe, or where the shift crosses zero between two of them
        // (translateX(100%) → translateX(-100%): halfway).
        let at = off(kf.reduce((b: any, f: any) => (Math.abs(shift(f)) < Math.abs(shift(b)) ? f : b), kf[0]));
        for (let i = 1; i < kf.length; i++) {
          const s0 = shift(kf[i - 1]), s1 = shift(kf[i]);
          if (s0 * s1 < 0) at = off(kf[i - 1]) + ((off(kf[i]) - off(kf[i - 1])) * s0) / (s0 - s1);
        }
        const t = fx.getTiming();
        a.pause();
        a.currentTime = (Number(t.delay) || 0) + at * (Number(t.duration) || 0);
      } catch {}
    }
    await sleep(50);
  }

  const box = (el: any) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + window.scrollX), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const visible = (el: any) => {
    const s = cs(el);
    if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const clear = (c: string) => !c || c === "transparent" || /rgba\([^)]*,\s*0\)$/.test(c);
  const abs = (u: string) => {
    try {
      return new URL(u, location.href).href;
    } catch {
      return u;
    }
  };
  const px = (v: string) => Math.round(parseFloat(v) || 0);
  const bgUrl = (s: any) => {
    // Computed style quotes the url: read up to the closing quote, a ")" in the name (a_(1).jpg) included.
    const m = /url\((["']?)(.*?)\1\)/.exec(s.backgroundImage || "");
    return m && m[2] ? abs(m[2]) : undefined;
  };
  const fams: Record<string, number> = {};
  const textStyle = (s: any) => {
    const o: any = { fontSize: px(s.fontSize), fontWeight: s.fontWeight, color: s.color, textAlign: s.textAlign };
    if (s.lineHeight !== "normal") o.lineHeight = +(parseFloat(s.lineHeight) / parseFloat(s.fontSize)).toFixed(2);
    if (s.letterSpacing !== "normal") o.letterSpacing = s.letterSpacing;
    if (s.textTransform !== "none") o.textTransform = s.textTransform;
    if (s.fontStyle !== "normal") o.fontStyle = s.fontStyle;
    if (+s.webkitLineClamp > 0) o.clamp = +s.webkitLineClamp;
    if (/text/.test(s.webkitBackgroundClip || s.backgroundClip || "") && /gradient/.test(s.backgroundImage)) o.textGradient = s.backgroundImage;
    if (s.textDecorationLine && s.textDecorationLine !== "none") o.textDecoration = s.textDecorationLine; // a struck old price
    o.fontFamily = s.fontFamily.split(",")[0].replace(/["']/g, "").trim();
    fams[o.fontFamily] = (fams[o.fontFamily] || 0) + 1;
    return o;
  };
  const boxStyle = (s: any) => {
    const o: any = {};
    if (!clear(s.backgroundColor)) o.bg = s.backgroundColor;
    const u = bgUrl(s);
    if (u) o.bgImage = u;
    if (/gradient\(/.test(s.backgroundImage)) o.gradient = s.backgroundImage.replace(/,?\s*url\([^)]*\)/g, "");
    if (px(s.borderTopWidth) > 0 && s.borderTopStyle !== "none" && !clear(s.borderTopColor)) o.border = `${px(s.borderTopWidth)}px ${s.borderTopStyle} ${s.borderTopColor}`;
    if (px(s.borderTopLeftRadius) > 0) o.radius = px(s.borderTopLeftRadius);
    if (s.boxShadow && s.boxShadow !== "none") o.shadow = s.boxShadow;
    return o;
  };
  const painted = (b: any) => !!(b.bg || b.bgImage || b.gradient || b.border || b.shadow);
  /** Pinned widgets (chat bubble, cookie bar, back-to-top, a modal and its backdrop) — not a
   *  pinned full-width header bar. */
  const overlay = (s: any, r: any) => s.position === "fixed" && !(r.w >= W * 0.9 && r.y - window.scrollY <= 8 && r.h < window.innerHeight * 0.5);
  /** The box that clips el's children: el or the nearest ancestor hiding overflow, else the viewport. */
  const clipOf = (el: any) => {
    for (let e = el; e && e !== document.body; e = e.parentElement)
      if (cs(e).overflowX !== "visible") {
        const r = box(e);
        return { x: r.x, w: r.w };
      }
    return { x: 0, w: W };
  };
  // A slider: some children sit wholly outside the box that clips them. One slide per view →
  // keep the slide on screen; several per view → keep them all, `slider` per row as shown.
  // What changes on :hover (the target's own rule: `a:hover`, `.btn:hover`): colour, background,
  // border colour, scale, lift. Variables resolved on the element, colours normalised.
  const hovers = new Map<any, any>();
  {
    const cx0 = document.createElement("canvas").getContext("2d");
    const color = (v: string, el: any) => {
      const r = v.replace(/var\((--[\w-]+)(?:,\s*([^)]+))?\)/g, (_, n, f) => cs(el).getPropertyValue(n).trim() || f || "");
      if (!cx0 || !r || /inherit|initial|unset|currentcolor|transparent/i.test(r)) return undefined;
      cx0.fillStyle = "#010203";
      cx0.fillStyle = r;
      return cx0.fillStyle === "#010203" && !/^#010203$/i.test(r) ? undefined : String(cx0.fillStyle);
    };
    let budget = 3000;
    const take = (rule: any) => {
      for (const sel of String(rule.selectorText || "").split(",")) {
        if (!/:hover\s*$/.test(sel) || budget <= 0) continue;
        let els: any[] = [];
        try {
          els = arr(document.querySelectorAll(sel.replace(/:hover\s*$/, "") || "*"));
        } catch {
          continue;
        }
        // (A rule matching more than this is applied to none rather than to the first few.)
        if (els.length > 1000) continue;
        budget -= els.length;
        // Rough specificity (ids, then classes/attributes/pseudo-classes, then types): a later
        // `a:hover` doesn't override an earlier `.btn:hover` on the same button.
        const plain = sel.replace(/\\./g, "_"); // (Tailwind's escaped `.hover\:bg-x` is one class)
        const spec = (plain.match(/#[\w-]+/g) || []).length * 100 + (plain.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g) || []).length * 10 + (plain.match(/(^|[\s>+~])[a-z][\w-]*/gi) || []).length;
        const st = rule.style;
        for (const el of els) {
          const h: any = { ...(hovers.get(el) || { at: {} }) };
          h.at = { ...h.at };
          // (A stronger rule that keeps the colour still claims it: no change on hover.)
          const put = (k: string, v: any, now?: any) => {
            if (v === undefined || (h.at[k] ?? -1) > spec) return;
            if (v === now) delete h[k];
            else h[k] = v;
            h.at[k] = spec;
          };
          const c = st.color && color(st.color, el);
          if (c) put("color", c, color(cs(el).color, el));
          const bg = (st.backgroundColor || (/^(#|rgb|hsl|var)/.test(st.background || "") ? st.background : "")) && color(st.backgroundColor || st.background, el);
          if (bg) put("bg", bg, color(cs(el).backgroundColor, el));
          put("border", st.borderColor ? color(st.borderColor.split(" ")[0], el) : undefined);
          const sc = /scale\(([\d.]+)/.exec(st.transform || "") || /^([\d.]+)$/.exec(st.scale || "");
          if (sc && +sc[1] !== 1) put("scale", +sc[1]);
          const ty = /translateY\((-?[\d.]+)px\)/.exec(st.transform || "");
          if (ty && +ty[1]) put("y", +ty[1]);
          hovers.set(el, h);
        }
      }
    };
    const walk = (rules: any) => {
      for (const r of arr(rules || [])) {
        if (r.selectorText) take(r);
        else if (r.cssRules && (!r.media || window.matchMedia(r.media.mediaText || "all").matches)) walk(r.cssRules);
      }
    };
    for (const sh of arr(document.styleSheets)) {
      try {
        walk((sh as any).cssRules);
      } catch {} // a cross-origin sheet without CORS can't be read
    }
  }
  /** The element box a captured child came from: a text node shrinks to its words, the slide holding it doesn't. */
  const slot = new WeakMap<any, { x: number; w: number }>();
  const slides = (el: any, kids: any[]): { kids: any[]; slider: number; clip: { x: number; w: number } } => {
    let slider = 0;
    const clip = clipOf(el);
    const at = (k: any) => {
      const b = slot.get(k);
      return b && b.w > 0 ? b : k; // (display: contents has no box)
    };
    // "Outside" by its middle: a slide parked a few px into the view (a 5px gutter) still counts.
    // (Only slide-sized children: an Owl/Slick track N slides wide straddles the view, it is not a slide.)
    const out = (n: any) => {
      const k = at(n);
      return k.x >= clip.x + clip.w - 2 || k.x + k.w <= clip.x + 2 || (k.w <= clip.w * 1.05 && (k.x + k.w / 2 >= clip.x + clip.w || k.x + k.w / 2 <= clip.x));
    };
    // (A lone off-screen piece unlike any on-screen one is a decoration hanging off the edge, not a slide.)
    const outs = kids.filter(out);
    if (outs.length >= 2 || (outs.length === 1 && kids.some((o) => !out(o) && Math.abs(at(o).w - at(outs[0]).w) <= Math.max(8, at(outs[0]).w * 0.1)))) {
      // (Where its content sits: a strip track's own box runs far past the view.)
      const mid = (n: any) => n.x + n.w / 2;
      const on = kids.filter((n) => mid(n) > clip.x && mid(n) < clip.x + clip.w);
      if (on.length === 1 && at(on[0]).w >= clip.w * 0.8) {
        for (const k of kids) if (k !== on[0]) (offText += textOf(k), skip("off-screen slide of a one-per-view carousel / marquee (the shown one is kept)"));
        kids = on;
      } else if (on.length) {
        slider = on.length;
        // A looping slider parks slides before the view: they go after the last one, so the grid
        // starts with the cards the visitor saw first.
        const before = kids.filter((n) => mid(n) <= clip.x);
        const ks = [...kids].sort((a, b) => a.x - b.x);
        const gap = ks.length > 1 ? Math.max(0, ks[1].x - ks[0].x - ks[0].w) : 0;
        const dx = Math.max(...kids.map((k) => k.x + k.w)) + gap - Math.min(...kids.map((k) => k.x));
        for (const k of before) shift(k, dx);
      }
    }
    return { kids, slider, clip };
  };
  const pads = (s: any) => ({ t: px(s.paddingTop), r: px(s.paddingRight), b: px(s.paddingBottom), l: px(s.paddingLeft) });
  const INLINE = new Set(["A", "SPAN", "STRONG", "B", "EM", "I", "U", "SMALL", "BR", "SUP", "SUB", "MARK", "CODE", "S", "DEL", "LABEL", "ABBR", "TIME", "FONT", "Q", "CITE"]);
  // Text-only subtree laid out inline. A flex/grid row of spans, or a painted inline-block
  // (a pill button inside a line), is layout, not text.
  const textLeaf = (el: any): boolean => {
    if (/flex|grid/.test(cs(el).display) && el.children.length > 1) return false;
    const links = arr(el.children).filter((c) => c.tagName === "A");
    if (links.length >= 2 && links.length === el.children.length && !arr(el.childNodes).some((n) => n.nodeType === 3 && /[^\s|·•/-]/.test(n.textContent || ""))) return false;
    for (const c of arr(el.children)) {
      const d = cs(c).display;
      if (!INLINE.has(c.tagName) || /block|flex|grid|table/.test(d) && (d !== "inline-block" || painted(boxStyle(cs(c)))) || !textLeaf(c)) return false;
    }
    return ((el as any).innerText || "").trim().length > 0;
  };
  const esc = (t: string) => t.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" } as any)[c]);
  const richText = (el: any) => {
    const walk = (n: any): string => {
      if (n.nodeType === 3) return esc(n.textContent || "");
      if (n.nodeType !== 1) return "";
      const e = n as any;
      // Inline pieces kept apart by a margin (no space in the markup) keep a space between them.
      const inner = (px(cs(e).marginLeft) >= 4 ? " " : "") + arr(e.childNodes).map(walk).join("");
      const t = e.tagName;
      if (t === "BR") return "<br>";
      if (t === "B" || t === "STRONG" || (t === "SPAN" && +cs(e).fontWeight >= 600 && +cs(el).fontWeight < 600)) return `<b>${inner}</b>`;
      if (t === "I" || t === "EM") return `<i>${inner}</i>`;
      if (t === "U") return `<u>${inner}</u>`;
      if (t === "S" || t === "DEL" || t === "STRIKE") return `<s>${inner}</s>`;
      // A link keeps the colour (and underline or not) it shows: the store's text styles every link
      // blue + underlined with !important (.ql-editor a), which only an inline !important beats.
      if (t === "A" && e.getAttribute("href")) {
        const ls = cs(e);
        // (Inherit when the link is the whole text or wears its colour: the text's hover colour then reaches it.)
        const whole = el.querySelectorAll("a[href]").length === 1 && (e.textContent || "").trim() === (el.textContent || "").trim();
        const look = `color: ${whole || ls.color === cs(el).color ? "inherit" : ls.color} !important; text-decoration: ${/underline/.test(ls.textDecorationLine) ? "underline" : "none"} !important`;
        return `<a href="${abs(e.getAttribute("href")!).replace(/"/g, "&quot;")}" style="${look}">${inner}</a>`;
      }
      return inner;
    };
    return arr(el.childNodes).map(walk).join("").replace(/\s+/g, " ").trim();
  };
  const headingOf = (el: any) => {
    if (/^H[1-6]$/.test(el.tagName)) return el.tagName.toLowerCase();
    const h = el.closest("h1,h2,h3,h4,h5,h6");
    return h ? h.tagName.toLowerCase() : "p";
  };
  const isButton = (el: any, s: any) => {
    // A <button value="…"> (a radio/checkbox control) has no label: its value is data, not text.
    if (/^(radio|checkbox|switch)$/.test(el.getAttribute("role") || "")) return false;
    const t = (el.innerText || (el.tagName === "INPUT" ? el.value : "") || "").trim();
    if (!t || t.length > 60 || t.includes("\n")) return false;
    if (el.tagName === "BUTTON" || el.getAttribute("role") === "button") return true;
    const b = boxStyle(s);
    return el.tagName !== "BUTTON" && (!!b.bg || !!b.gradient || !!b.border) && px(s.paddingLeft) + px(s.paddingRight) >= 12;
  };

  // An icon drawn by ::before / ::after (a background picture on the pseudo element: the store,
  // account and cart icons above their labels) → a picture where the pseudo box sits.
  const pseudoIcons = (el: any, r: any, s: any): any[] => {
    const out: any[] = [];
    for (const which of ["::before", "::after"]) {
      const ps = (window as any).getComputedStyle(el, which);
      if (!ps || ps.content === "none" || ps.display === "none" || ps.visibility === "hidden") continue;
      const m = /url\(["']?([^"')]+)/.exec(ps.backgroundImage) || /url\(["']?([^"')]+)/.exec(ps.content);
      const w = px(ps.width), h = px(ps.height);
      if (!m || !(w >= 8 && h >= 8 && w <= 64 && h <= 64)) continue;
      let x: number, y: number;
      if (ps.position === "absolute" && s.position !== "static" && ps.left !== "auto" && ps.top !== "auto") (x = r.x + px(ps.left)), (y = r.y + px(ps.top));
      else {
        y = which === "::before" ? r.y + px(s.paddingTop) + px(ps.marginTop) : r.y + r.h - px(s.paddingBottom) - h;
        const ta = s.textAlign;
        x = ta === "center" || /flex/.test(s.display) && s.alignItems === "center" && s.flexDirection === "column" ? r.x + (r.w - w) / 2 : /right|end/.test(ta) ? r.x + r.w - px(s.paddingRight) - w : r.x + px(s.paddingLeft) + px(ps.marginLeft);
      }
      out.push({ k: "image", x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), src: abs(m[1]), alt: "" });
    }
    return out;
  };

  const form = (el: any, r: any, s: any) => {
    const fields: any[] = [];
    let submit = "";
    let submitStyle: any;
    for (const f of arr(el.querySelectorAll("input,select,textarea,button")) as any[]) {
      if (!visible(f)) continue;
      const type = String(f.type || "").toLowerCase();
      if (f.tagName === "BUTTON" || type === "submit") {
        if (!submit) {
          submit = (f.innerText || f.value || "").trim();
          const fs = cs(f);
          submitStyle = { ...boxStyle(fs), ...textStyle(fs), h: box(f).h };
        }
        continue;
      }
      if (type === "hidden") continue;
      if (type === "checkbox" || type === "radio") {
        skip(`form ${type}`);
        continue;
      }
      const lab = (f.id && (document.querySelector(`label[for="${CSS.escape(f.id)}"]`) as any)?.innerText) || (f.closest("label") as any)?.innerText || f.getAttribute("aria-label") || "";
      fields.push({
        tag: f.tagName.toLowerCase(), type, name: f.name || "", label: lab.trim(), placeholder: f.placeholder || "", required: !!f.required, h: box(f).h,
        style: { ...boxStyle(cs(f)), color: cs(f).color, fontSize: px(cs(f).fontSize) },
        ...(f.tagName === "SELECT" ? { options: arr(f.options).map((o: any) => o.text).slice(0, 30) } : {}),
      });
    }
    return { k: "form", ...r, fields, submit: submit || "Submit", submitStyle, style: boxStyle(s) };
  };

  // Lay children out the way they SIT: bands of vertically overlapping boxes → rows.
  // Path of child indexes from <body>: names the same container at another viewport width.
  const keyOf = (el: any) => {
    const p: number[] = [];
    for (let e = el; e && e !== document.body && e.parentElement; e = e.parentElement) p.unshift(arr(e.parentElement.children).indexOf(e));
    return p.join("/");
  };
  const arrange = (kids: any[], r: any, key?: string): any => {
    // A placeholder painted UNDER a picture (a loading skeleton, a tint) is never seen: drop it,
    // or it would be laid over the picture below. Paint order: z (positioned) first, then DOM order.
    const zv = (k: any) => k.z ?? -1;
    const within = (k: any, b: any) => k.x >= b.x - 2 && k.y >= b.y - 2 && k.x + k.w <= b.x + b.w + 2 && k.y + k.h <= b.y + b.h + 2;
    kids = kids.filter((k, i) => !(k.k === "box" && !k.content && kids.some((b, j) => b.k === "image" && within(k, b) && (zv(b) > zv(k) || (zv(b) === zv(k) && j > i)))));
    if (kids.length === 1) return kids[0];
    // Layers: a picture (or an empty painted box) with siblings laid ON it — a banner and its
    // caption, a card image and its badge — becomes a box painted with that picture holding the
    // siblings, instead of the caption stacked under the picture.
    const area = (k: any) => k.w * k.h;
    // (A scrim as big as the picture — a gradient over a banner — lies on it too.)
    const on = (k: any, b: any) => k !== b && (area(k) < area(b) || (area(k) === area(b) && b.k === "image" && k.k !== "image")) && k.x + k.w / 2 > b.x && k.x + k.w / 2 < b.x + b.w && k.y + k.h / 2 > b.y && k.y + k.h / 2 < b.y + b.h;
    const back = kids.filter((b) => b.k === "image" || (b.k === "box" && !b.content)).sort((a, b) => area(b) - area(a) || (b.k === "image" ? 1 : 0) - (a.k === "image" ? 1 : 0)).find((b) => kids.some((k) => on(k, b)));
    if (back) {
      const top = kids.filter((k) => on(k, back));
      const x = Math.min(...top.map((k) => k.x));
      const y = Math.min(...top.map((k) => k.y));
      const x2 = Math.max(...top.map((k) => k.x + k.w));
      const y2 = Math.max(...top.map((k) => k.y + k.h));
      // `layer` + `back`: the converter lays the picture and what sits on it in ONE grid cell.
      const layer = {
        k: "box", layer: true, back, x: back.x, y: back.y, w: back.w, h: back.h,
        style: back.k === "image" ? { bgImage: back.src, radius: back.radius } : back.style,
        pad: { t: Math.max(0, y - back.y), r: Math.max(0, back.x + back.w - x2), b: Math.max(0, back.y + back.h - y2), l: Math.max(0, x - back.x) },
        content: top.length === 1 ? top[0] : arrange(top, { x, y, w: x2 - x, h: y2 - y }),
      };
      const rest = kids.filter((k) => k !== back && !top.includes(k));
      return rest.length ? arrange([layer, ...rest], r, key) : layer;
    }
    const sorted = [...kids].sort((a, b) => a.y - b.y || a.x - b.x);
    const bands: any[][] = [];
    for (const k of sorted) {
      const band = bands[bands.length - 1];
      const bottom = band ? Math.max(...band.map((b) => b.y + b.h)) : -1;
      if (band && k.y < bottom - 4 && !band.some((b) => k.x < b.x + b.w - 4 && b.x < k.x + k.w - 4)) band.push(k);
      else bands.push([k]);
    }
    const rows = bands.map((b) => {
      if (b.length === 1) return b[0];
      b.sort((p, q) => p.x - q.x);
      const gaps = b.slice(1).map((k, i) => k.x - (b[i].x + b[i].w));
      const x = Math.min(...b.map((k) => k.x));
      const y = Math.min(...b.map((k) => k.y));
      return { k: "group", dir: "row", key, gap: Math.max(0, Math.round(gaps.reduce((n, g) => n + g, 0) / gaps.length)), x, y, w: Math.max(...b.map((k) => k.x + k.w)) - x, h: Math.max(...b.map((k) => k.y + k.h)) - y, kids: b };
    });
    if (rows.length === 1) return rows[0].k === "group" ? { ...rows[0], ...r } : rows[0];
    const vg = rows.slice(1).map((k, i) => k.y - (rows[i].y + rows[i].h));
    return { k: "group", dir: "col", gap: Math.max(0, Math.round(vg.reduce((n, g) => n + g, 0) / vg.length)), ...r, kids: rows };
  };

  /** Characters of text a captured node holds (left-out slides are not counted against coverage). */
  const textOf = (n: any): number => (n ? String(n.text || "").replace(/\s+/g, "").length + [n.content, n.body, ...(n.kids || [])].reduce((a, k) => a + textOf(k), 0) : 0);
  let offText = 0;
  const shift = (n: any, dx: number) => {
    if (!n) return;
    n.x += dx;
    for (const k of [n.content, n.body, ...(n.kids || [])]) shift(k, dx);
  };
  /** Stacking among siblings: positioned boxes paint over static ones, higher z-index on top. */
  // Every node names its element (DOM path, innermost wins) so a pass at another width can say
  // whether it shows there (probeView) — `tags` guards against a re-rendered, different tree.
  const tags: Record<string, string> = {};
  const hiddenKeys: string[] = [];
  // A link around a block (a whole card, a picture) → its target on the node: a click event, and what
  // the converter reads a card's kind from (/products/…, /collections/…, /blogs/…).
  const linked = (el: any, n: any) => {
    const h = el.tagName.toUpperCase() === "A" ? el.getAttribute("href") || "" : "";
    if (n && !n.href && h && !/^(#|javascript:)/i.test(h)) n.href = abs(h);
    return n;
  };
  const node = (el: any): any => {
    const n = nodeOf(el);
    if (n) {
      const s = cs(el);
      n.z = s.position === "static" ? undefined : parseInt(s.zIndex) || 0;
      const k = keyOf(el);
      if (!n.key) n.key = k;
      if (n.key === k) tags[k] = el.tagName;
      // (A text set in one link: the link's hover is the text's.)
      // (A text that is one link: the link's hover and colour are the text's.)
      const links = n.k === "text" ? arr(el.querySelectorAll("a[href]")) : [];
      const one = links.length === 1 && (links[0].textContent || "").trim() === (el.textContent || "").trim() ? links[0] : null;
      const fx = (h: any) => {
        const { at: _, ...v } = h || {};
        return Object.keys(v).length ? v : undefined;
      };
      const hv = fx(hovers.get(el)) || (one && fx(hovers.get(one)));
      if (hv && !n.hover) n.hover = hv;
      if (one && n.style) n.style.color = cs(one).color;
    }
    return n;
  };
  const nodeOf = (el: any): any => {
    if (++count > MAX) {
      skip("node limit");
      return null;
    }
    const t = el.tagName.toUpperCase();
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|LINK|META|HEAD)$/.test(t)) return null;
    if (!visible(el)) {
      // A 0×0 wrapper that doesn't clip (an inline <a> around absolutely placed content) still
      // shows its children; sr-only boxes clip, hidden ones are hidden.
      const s0 = cs(el);
      if (s0.display === "none" && hiddenKeys.length < 400 && ((el.textContent || "").trim() || el.querySelector("img,svg,picture"))) hiddenKeys.push(keyOf(el));
      if (s0.display === "none" || s0.visibility === "hidden" || Number(s0.opacity) === 0 || s0.overflow !== "visible" || s0.clip !== "auto") return null;
      const kids = arr(el.children).map(node).filter(Boolean);
      if (kids.length < 2) return linked(el, kids[0] || null);
      const x = Math.min(...kids.map((k) => k.x));
      const y = Math.min(...kids.map((k) => k.y));
      return linked(el, arrange(kids, { x, y, w: Math.max(...kids.map((k) => k.x + k.w)) - x, h: Math.max(...kids.map((k) => k.y + k.h)) - y }, keyOf(el)));
    }
    const s = cs(el);
    const r = box(el);
    if (overlay(s, r)) {
      skip("fixed overlay (chat widget, cookie bar, sticky button)");
      return null;
    }
    const he = el as any;
    // Carousel arrows: the slides are laid out as a grid (or the shown slide alone), nothing to page.
    if (r.w <= 64 && r.h <= 64 && (/^(go to )?(prev(ious)?|next|trước|sau|tiếp)( slide| item)?$/i.test((el.getAttribute("aria-label") || he.innerText || "").trim()) || /\b(prev|next)\b/i.test(String(el.className?.baseVal ?? el.className ?? "")))) {
      skip("carousel arrow");
      return null;
    }
    if (t === "IMG" || t === "PICTURE") {
      const img: any = t === "IMG" ? el : el.querySelector("img");
      // Lazy loaders park the real URL in data-* / srcset behind a placeholder (data: gif/svg).
      const set = (v: any) => String(v || "").split(",").map((p) => p.trim().split(/\s+/)[0]).filter(Boolean).pop();
      const cands = img ? [img.currentSrc, img.getAttribute("src"), img.dataset.src, img.dataset.lazySrc, img.dataset.original, set(img.getAttribute("srcset") || img.dataset.srcset), set(el.querySelector?.("source")?.getAttribute("srcset"))] : [];
      const src = cands.find((u) => u && !/^data:/.test(u)) || cands.find(Boolean);
      if (!src) return (skip("image without src"), null);
      return { k: "image", ...r, src: abs(src), alt: img.alt || "", radius: px(s.borderTopLeftRadius) || undefined, fit: s.objectFit, ...(s.objectPosition && s.objectPosition !== "50% 50%" ? { pos: s.objectPosition } : {}) };
    }
    if (t === "SVG") {
      const html = el.outerHTML;
      // A detailed logo can run to 100k+ characters: a logo-sized one is kept (it goes up as a PNG),
      // a big illustration is not.
      const logo = r.w <= 320 && r.h <= 160;
      if (html.length > (logo ? 200000 : 12000)) return (skip("large svg"), null);
      return { k: "icon", ...r, svg: html, color: s.color };
    }
    if (t === "VIDEO") {
      const v: any = el;
      const src = v.currentSrc || (el.querySelector("source") as any)?.src;
      return src ? { k: "video", ...r, src: abs(src), poster: v.poster || undefined } : (skip("video without src"), null);
    }
    if (t === "IFRAME") {
      const src = (el as any).src || "";
      const yt = /youtube(?:-nocookie)?\.com\/embed\/([\w-]{6,})|youtu\.be\/([\w-]{6,})/.exec(src);
      if (yt) return { k: "video", ...r, provider: "youtube", id: yt[1] || yt[2] };
      if (/google\.[^/]+\/maps|maps\.google\./.test(src)) return { k: "map", ...r, src };
      skip("iframe (third-party widget)");
      return null;
    }
    if (t === "HR") return { k: "line", ...r, color: s.borderTopColor };
    if (t === "DETAILS") {
      const sum = el.querySelector(":scope > summary");
      const kids = arr(el.children).filter((c) => c !== sum).map(node).filter(Boolean);
      return {
        k: "accordion", ...r, title: sum ? (sum.innerText || "").trim() : "", titleStyle: sum ? textStyle(cs(sum)) : undefined,
        style: boxStyle(s), body: kids.length === 1 ? kids[0] : kids.length ? arrange(kids, r) : null,
      };
    }
    if (t === "FORM") return form(el, r, s);
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(t)) {
      if (/^(submit|button)$/.test((el as any).type)) return { k: "button", ...r, text: (el as any).value, style: { ...boxStyle(s), ...textStyle(s) } };
      const f: any = el;
      // A site search box (header) → the storefront's own search input.
      if (f.type === "search" || /search|tìm/i.test(`${f.name} ${f.placeholder} ${f.getAttribute("aria-label") || ""}`))
        return { k: "search", ...r, placeholder: f.placeholder || "", style: { ...boxStyle(s), color: s.color, fontSize: px(s.fontSize), padL: px(s.paddingLeft) } };
      skip("field outside a form");
      return null;
    }
    // (Or a painted <div class="btn"> that holds just its label: a button the site wires up in script.)
    const btnClass = /(^|\s)(btn|button)(-(?!wrap|group|row|list|container|box|area)[\w-]+)?(\s|$)/i.test(String(el.className || "")) && el.children.length <= 2 && !el.querySelector("a,button,input,img");
    if ((t === "A" || t === "BUTTON" || el.getAttribute("role") === "button" || btnClass) && isButton(he, s)) {
      const href = el.getAttribute("href");
      return { k: "button", ...r, text: he.innerText.trim(), href: href ? abs(href) : undefined, style: { ...boxStyle(s), ...textStyle(s), padX: px(s.paddingLeft) } };
    }
    const b = boxStyle(s);
    if (textLeaf(el)) {
      // Outline-only decoration (no fill, a stroke at a few % opacity) is invisible, yet its box
      // (often rotated, thousands of px tall) would push the real content aside.
      const faint = (c: string) => clear(c) || +(/rgba\([^)]*,\s*([\d.]+)\)$/.exec(c)?.[1] ?? 1) < 0.15;
      if (!painted(b) && clear((s as any).webkitTextFillColor || s.color) && !/text/.test((s as any).webkitBackgroundClip || s.backgroundClip || "")
        && (!(parseFloat((s as any).webkitTextStrokeWidth) > 0) || faint((s as any).webkitTextStrokeColor))) {
        skip("invisible decorative text (no fill, faint outline)");
        return null;
      }
      const href = t === "A" ? el.getAttribute("href") : null;
      // A whole-text link (menu item, footer link) → plain text + a click event, so it keeps
      // its own colour (rich-text <a> is forced blue/underlined by the storefront's .ql-editor a).
      const n = { k: "text", ...r, tag: headingOf(el), html: richText(el), text: he.innerText.trim(), href: href ? abs(href) : undefined, style: textStyle(s) };
      // The words, not the box: padding around a link is spacing between links (a row of them
      // would otherwise be glued together), and text spilling out of a short box is still shown.
      const rg = document.createRange();
      rg.selectNodeContents(el);
      const tr = rg.getBoundingClientRect();
      if (tr.width > 0) {
        const tx = Math.round(tr.left + window.scrollX);
        if (!painted(b) && tr.width < r.w - 4 && tx >= r.x - 1) Object.assign(n, { x: tx, w: Math.round(tr.width) });
        const ty = Math.round(tr.top + window.scrollY);
        const bottom = Math.round(tr.bottom + window.scrollY);
        // A menu link as tall as its bar: where the words sit (centred, at the bottom…) is the layout.
        // The glyph box is shorter than the line box by the leading: only a box taller than its
        // line boxes moves, and it keeps whole line boxes (half-leading added back).
        const lh = parseFloat(s.lineHeight) || px(s.fontSize) * 1.2;
        const lines = Math.max(1, Math.round(tr.height / lh));
        if (!painted(b) && tr.height > 0 && r.h - lines * lh > 4 && ty >= r.y - 1) {
          const h = Math.round(lines * lh);
          Object.assign(n, { y: Math.round(ty + tr.height / 2 - h / 2), h });
        }
        else if (s.overflow === "visible" && bottom > r.y + r.h + 2) n.h = bottom - r.y;
      }
      const pi = pseudoIcons(el, r, s);
      const body = pi.length ? arrange([...pi, n], r, keyOf(el)) : n;
      return painted(b) ? { k: "box", ...r, style: b, pad: pads(s), content: body } : body;
    }
    let kids: any[] = [];
    for (const c of arr(el.children)) {
      const n = node(c);
      if (n) (kids.push(n), slot.set(n, box(c)));
    }
    kids.unshift(...pseudoIcons(el, r, s));
    const sl = slides(el, kids);
    kids = sl.kids;
    const { slider, clip } = sl;
    const loose = arr(el.childNodes).filter((n) => n.nodeType === 3 && (n.textContent || "").trim()).map((n) => (n.textContent || "").trim()).join(" ");
    if (loose) kids.unshift({ k: "text", ...r, h: Math.max(16, px(s.lineHeight) || px(s.fontSize) * 1.4), tag: "p", html: esc(loose), text: loose, style: textStyle(s) });
    if (!kids.length) return painted(b) && r.h > 3 ? { k: "box", ...r, style: b, pad: pads(s) } : null;
    const content = kids.length === 1 ? kids[0] : arrange(kids, r, keyOf(el));
    if (slider && content.k === "group" && content.dir === "row") Object.assign(content, { slider, clipW: clip.w });
    return linked(el, painted(b) ? { k: "box", ...r, style: b, pad: pads(s), content } : content);
  };

  // A pass at a narrower width (PROBE_SCRIPT): capture just these elements if they show now and
  // sit on screen (an off-canvas drawer does not) — the mobile-only ones (a burger, a mobile banner).
  if (opts.only) {
    const nodes: Record<string, any> = {};
    for (const key of opts.only) {
      let el: any = document.body;
      for (const i of key.split("/").filter(Boolean)) el = el && el.children[+i];
      if (!el || !visible(el)) continue;
      const rr = el.getBoundingClientRect();
      if (rr.right <= 0 || rr.left >= W || fixedOf(el)) continue;
      const n = node(el);
      if (n) nodes[key] = n;
    }
    return { nodes };
  }

  // Sections: split the page into its vertical bands. A tall block whose children sit one
  // under the other (app root, <main>, a page wrapper) is replaced by those children; a
  // painted wrapper hands its background down to the bands that have none.
  const inherited = new Map<any, any>();
  const stacked = (kids: any[]) => {
    const rs = kids.map((k) => k.getBoundingClientRect()).sort((a: any, b: any) => a.top - b.top);
    return rs.every((r: any, i: number) => i === 0 || r.top >= rs[i - 1].bottom - 4);
  };
  // A zero-height wrapper (often around a fixed header) is see-through: take its children.
  const expand = (k: any, d = 0): any[] => {
    const h = k.getBoundingClientRect().height;
    // (A band hidden here — a phone-only footer — is still probed: the narrower passes may show it.)
    if (cs(k).display === "none" && hiddenKeys.length < 400 && ((k.textContent || "").trim() || k.querySelector("img,svg,picture")) && !hiddenKeys.includes(keyOf(k))) hiddenKeys.push(keyOf(k));
    if (h >= 8) return visible(k) ? [k] : [];
    return d < 4 && cs(k).display !== "none" ? arr(k.children).flatMap((c) => expand(c, d + 1)) : [];
  };
  let blocks = arr(document.body.children).flatMap((k) => expand(k));
  for (let i = 0; i < 12; i++) {
    let changed = false;
    const next: any[] = [];
    for (const b of blocks) {
      const rb = b.getBoundingClientRect();
      // Rails: empty decorative strips (gutter lines, borders) — not content, not layout.
      const rail = (k: any) => !(k.innerText || "").trim() && !k.querySelector("img,svg,video,iframe,picture") && k.getBoundingClientRect().width < rb.width * 0.1;
      const kids = arr(b.children).flatMap((k) => expand(k)).filter((k) => !rail(k));
      const bs = boxStyle(cs(b));
      const leaf = /^(IMG|PICTURE|SVG|VIDEO|IFRAME|FORM|HR)$/i.test(b.tagName) || textLeaf(b);
      // Fixed bars (a pinned header) overlap the flow: they are their own band, not layout. So does
      // whatever sits in a fixed layer (a cookie card inside a zero-height fixed wrapper).
      const flow = kids.filter((k) => !fixedOf(k) || fixedOf(k) === fixedOf(b));
      // (A short band around one narrow piece — a "see the collection" button below a block — stays
      // the band: the piece alone would become a section painted edge to edge in its colour.)
      const narrow = (k: any) => k.getBoundingClientRect().width < rb.width * 0.6 && painted(boxStyle(cs(k)));
      const wrapper = !leaf && (kids.length === 1 ? (!painted(bs) && !narrow(kids[0])) || rb.height > window.innerHeight * 1.5 : kids.length > 1 && rb.height > window.innerHeight * 1.2 && stacked(flow));
      if (wrapper) {
        const bg = painted(bs) ? bs : inherited.get(b);
        for (const k of kids) if (bg && !inherited.has(k)) inherited.set(k, bg);
        next.push(...kids);
        changed = true;
      } else next.push(b);
    }
    blocks = next;
    if (!changed) break;
  }
  const sections: any[] = [];
  for (const b of blocks) {
    const s = cs(b);
    const r = box(b);
    if (r.h < 8) continue;
    // A band can be the child of a zero-height pinned wrapper: judge the layer it sits in.
    const pin = fixedOf(b);
    if (pin && overlay(cs(pin), box(pin))) {
      skip("fixed overlay (chat widget, cookie bar, sticky button)");
      continue;
    }
    const kids: any[] = [];
    const self = /^(IMG|PICTURE|SVG|VIDEO|IFRAME|FORM|HR)$/i.test(b.tagName) || textLeaf(b);
    if (self) kids.push(node(b));
    else for (const c of arr(b.children)) {
      const n = node(c);
      if (n) (kids.push(n), slot.set(n, box(c)));
    }
    // The site header is a short band at the top: a <header> inside a product block lower down
    // (title/price/variants) is content.
    const atTop = r.y < 300 && r.h < 400;
    const role = atTop && (b.tagName === "HEADER" || b.querySelector(":scope > nav, header") || (s.position === "fixed" && r.y <= 8)) ? "header" : b.tagName === "FOOTER" ? "footer" : b.tagName === "NAV" ? "nav" : undefined;
    const sl = self ? { kids: kids.filter(Boolean), slider: 0, clip: { x: 0, w: W } } : slides(b, kids.filter(Boolean));
    const content = sl.kids;
    if (!content.length && !painted(boxStyle(s))) continue;
    const own = self ? {} : boxStyle(s);
    const style = own.bg || own.bgImage || own.gradient ? own : { ...(inherited.get(b) || {}), ...own };
    sections.push({ k: "section", ...r, key: keyOf(b), tag: b.tagName, role, style, pad: pads(s), sticky: s.position === "sticky" || s.position === "fixed" || undefined, content: content.length === 1 ? content[0] : content.length ? arrange(content, r, keyOf(b)) : null });
    const last = sections[sections.length - 1].content;
    if (sl.slider && last?.k === "group" && last.dir === "row") Object.assign(last, { slider: sl.slider, clipW: sl.clip.w });
  }
  // Thin bands with the same background as their neighbour (a section title above its grid)
  // belong to one section.
  const merged: any[] = [];
  for (const s of sections) {
    const prev = merged[merged.length - 1];
    if (prev && !prev.role && !s.role && JSON.stringify(prev.style) === JSON.stringify(s.style) && (s.h < 240 || prev.h < 240) && s.content && prev.content) {
      const kids = [...(prev.content.k === "group" && prev.content.dir === "col" ? prev.content.kids : [prev.content]), s.content];
      const y = prev.y;
      const h = s.y + s.h - prev.y;
      Object.assign(prev, { h, w: Math.max(prev.w, s.w), content: { k: "group", dir: "col", gap: Math.max(0, s.y - (prev.y + prev.h)) || 16, x: Math.min(prev.x, s.x), y, w: Math.max(prev.w, s.w), h, kids } });
    } else merged.push(s);
  }
  sections.length = 0;
  sections.push(...merged);
  // The text a visitor sees: innerText still holds visually-hidden subtrees (sr-only: 1px,
  // clipped), which no clone should show — leave them out of the coverage base. (Transparent
  // ones stay in: a reveal-on-scroll block that faded out again is content the capture lost.)
  const len = (e: any) => (e.innerText || "").replace(/\s+/g, "").length;
  const hidden = arr(document.body.querySelectorAll("*")).filter((e) => {
    if (!e.getClientRects().length) return false; // not rendered: innerText already skips it
    const r = e.getBoundingClientRect();
    const s = cs(e);
    return (r.width <= 1 || r.height <= 1) && (s.overflow !== "visible" || s.clip !== "auto");
  });
  const textTotal = len(document.body) - hidden.filter((e) => !hidden.some((h) => h !== e && h.contains(e))).reduce((n, e) => n + len(e), 0);
  // The page colour: body/html, else the colour most of the page's height is painted with
  // (an app root wrapper), so translucent bars and unpainted bands sit on the right colour.
  const weight: Record<string, number> = {};
  for (const s of sections) if (s.style?.bg && !/rgba\([^)]*,\s*0?\.\d+\)$/.test(s.style.bg)) weight[s.style.bg] = (weight[s.style.bg] || 0) + s.h;
  const dominant = Object.entries(weight).sort((a, b) => b[1] - a[1])[0];
  const pageBg = [document.body, document.documentElement].map((e) => cs(e).backgroundColor).find((c) => !clear(c))
    || (dominant && dominant[1] > sections.reduce((n, s) => n + s.h, 0) * 0.5 ? dominant[0] : "rgb(255, 255, 255)");
  // What a pass at another width needs (PROBE_SCRIPT input): row containers, sliders, bands, every
  // keyed node (with its tag) and the elements hidden here.
  const probe: any = { keys: [], sliders: [], bands: sections.map((s) => s.key).filter(Boolean), nodes: {}, hidden: hiddenKeys };
  const walkKeys = (n: any) => {
    if (!n || typeof n !== "object") return;
    if (n.key) {
      if (n.k === "group" && n.dir === "row") probe.keys.push(n.key);
      if (tags[n.key]) probe.nodes[n.key] = tags[n.key];
      if (n.slider) probe.sliders.push(n.key);
    }
    for (const k of [n.content, n.body, ...(n.kids || [])]) walkKeys(k);
  };
  sections.forEach(walkKeys);
  for (const s of sections) if (s.key && tags[s.key] === undefined) probe.nodes[s.key] = s.tag;
  // Each text face's shape (FONT_METRICS units: width per char at 400 and 700, x-height), so a
  // face the storefront can't load maps to the closest Google Font. A face the page never got
  // (two fallbacks measure differently) is left out.
  const fontMetrics: Record<string, number[]> = {};
  const S = "The quick brown fox jumps over the lazy dog 0123456789";
  const cx = document.createElement("canvas").getContext("2d");
  for (const f of Object.keys(fams).sort((a, b) => fams[b] - fams[a]).slice(0, 8)) {
    if (!cx) break;
    if (!f) continue;
    await Promise.all([400, 700].map((wt) => document.fonts.load(`${wt} 100px "${f}"`).catch(() => null)));
    const m = (wt: number, fb: string) => ((cx.font = `${wt} 100px "${f}", ${fb}`), cx.measureText(S).width);
    if (Math.abs(m(400, "monospace") - m(400, "serif")) > 1) continue;
    cx.font = `400 100px "${f}", serif`;
    const xh = cx.measureText("x").actualBoundingBoxAscent;
    fontMetrics[f] = [m(400, "serif") / S.length, m(700, "serif") / S.length, xh].map((v) => +(v / 100).toFixed(3));
  }
  return { url: location.href, title: document.title, viewport: { w: W, h: window.innerHeight }, pageBg, sections, skipped, textTotal, offscreenText: offText, probe, fontMetrics };
}

/** The capture as a script an agent can run in any browser tool (evaluate_script / javascript). */
export const CLONE_SCRIPT = `(${captureInPage.toString()})({})`;

/** In-page, at another viewport width: how many columns the first band of each keyed container
 *  shows now (its children side by side at the top). Self-contained, like captureInPage. */
export function probeColumns(keys: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of keys) {
    let el: any = document.body;
    for (const i of key.split("/").filter(Boolean)) el = el && el.children[+i];
    if (!el) continue;
    // Only what shows: a slider's off-screen slides are not columns.
    let clip = { left: 0, right: window.innerWidth };
    for (let e = el; e && e !== document.body; e = e.parentElement)
      if (getComputedStyle(e).overflowX !== "visible") {
        clip = e.getBoundingClientRect();
        break;
      }
    const rs = Array.from(el.children as any[]).map((c: any) => c.getBoundingClientRect()).filter((r: any) => r.width > 1 && r.height > 1 && r.left + r.width / 2 > clip.left && r.left + r.width / 2 < clip.right);
    if (!rs.length) continue;
    // The first band = boxes that overlap the topmost one vertically (centred items included).
    const first = rs.reduce((a: any, b: any) => (b.top < a.top ? b : a));
    out[key] = rs.filter((r: any) => r.top < first.bottom - 4).length;
  }
  return out;
}

/** In-page: for each keyed slider track, the width of one card as % of the window that clips it,
 *  and the gap between cards — how many cards a visitor sees at this width. Self-contained. */
export function probeSlides(keys: string[]): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  for (const key of keys) {
    let el: any = document.body;
    for (const i of key.split("/").filter(Boolean)) el = el && el.children[+i];
    if (!el) continue;
    let clip: any = { width: window.innerWidth };
    for (let e = el; e && e !== document.body; e = e.parentElement)
      if (getComputedStyle(e).overflowX !== "visible") {
        clip = e.getBoundingClientRect();
        break;
      }
    const rs = Array.from(el.children as any[]).map((c: any) => c.getBoundingClientRect()).filter((r: any) => r.width > 1 && r.height > 1).sort((a: any, b: any) => a.left - b.left);
    if (rs.length < 2 || !clip.width) continue;
    const w = rs.map((r: any) => r.width).sort((a: number, b: number) => a - b)[rs.length >> 1];
    out[key] = [+((w / clip.width) * 100).toFixed(2), Math.max(0, Math.round(rs[1].left - rs[0].right))];
  }
  return out;
}

/** In-page: how far each keyed section's content sits from its left/right edge at this width (a
 *  centred max-width container, side padding) — measured on what shows: pictures and text. */
export function probeInsets(keys: string[]): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  const W = window.innerWidth;
  for (const key of keys) {
    let el: any = document.body;
    for (const i of key.split("/").filter(Boolean)) el = el && el.children[+i];
    if (!el) continue;
    const box = el.getBoundingClientRect();
    let l = Infinity;
    let r = -Infinity;
    for (const e of Array.from(el.querySelectorAll("*")) as any[]) {
      const leaf = /^(IMG|SVG|VIDEO|PICTURE|INPUT|BUTTON)$/i.test(e.tagName) || Array.from(e.childNodes as any[]).some((n: any) => n.nodeType === 3 && n.textContent.trim());
      if (!leaf) continue;
      const b = e.getBoundingClientRect();
      if (b.width < 2 || b.height < 2 || b.left < -1 || b.right > W + 1) continue;
      l = Math.min(l, b.left);
      r = Math.max(r, b.right);
    }
    if (l < r) out[key] = [Math.round(l - box.left), Math.round(box.right - r)];
  }
  return out;
}

/** In-page: for each keyed node ({ key: tagName }), 0 when it is not rendered at this width
 *  (display:none on it or an ancestor, visibility:hidden), else [x, y, w, h, fontSize, img src?]. A key that
 *  now names another tag (a re-rendered tree) is left out. Self-contained. */
export function probeView(nodes: Record<string, string>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, tag] of Object.entries(nodes)) {
    let el: any = document.body;
    for (const i of key.split("/").filter(Boolean)) el = el && el.children[+i];
    if (!el || (tag && el.tagName !== tag)) continue;
    const s = getComputedStyle(el);
    if (!el.getClientRects().length || s.visibility === "hidden") {
      out[key] = 0;
      continue;
    }
    const r = el.getBoundingClientRect();
    out[key] = [Math.round(r.left + window.scrollX), Math.round(r.top + window.scrollY), Math.round(r.width), Math.round(r.height), Math.round(parseFloat(s.fontSize) || 0)];
    // The picture the browser chose here (<picture> / srcset art direction: a portrait mobile crop).
    // (A banner box's own picture too, when it fills the box: its key may not be found here — a
    // slider re-renders the picture's wrappers at this width — while the box's still is.)
    let img = el.tagName === "IMG" ? el : el.querySelector("img");
    const ir = img && img !== el && el.tagName !== "PICTURE" ? img.getBoundingClientRect() : null;
    if (ir && (Math.abs(ir.width - r.width) > 4 || Math.abs(ir.height - r.height) > 4)) img = null;
    if (img && /^https?:/.test(img.currentSrc || "")) out[key].push(img.currentSrc);
  }
  return out;
}

/** borderRadius the way real pages store it: four corners (value-formats: 99% "Npx Npx Npx Npx"). */
const corners = (r: number) => `${r}px ${r}px ${r}px ${r}px`;
export const PROBE_WIDTHS: Record<string, number> = { bp2: 1100, bp3: 768, bp4: 390 };

/** One pass at another viewport width, run in the page after the 1440 capture with its
 *  `snap.probe` as input: `${PROBE_SCRIPT}(${JSON.stringify(snap.probe)})` → snap.probes[bp].
 *  Self-contained (an app runs it in its own browser at each of PROBE_WIDTHS, like CLONE_SCRIPT). */
export const PROBE_SCRIPT = `(async (p) => ({
  width: window.innerWidth,
  columns: (${probeColumns.toString()})(p.keys || []),
  slides: (${probeSlides.toString()})(p.sliders || []),
  insets: (${probeInsets.toString()})(p.bands || []),
  view: (${probeView.toString()})(p.nodes || {}),
  extra: window.innerWidth < 993 && (p.hidden || []).length ? (await (${captureInPage.toString()})({ only: p.hidden, dismiss: false, scroll: false })).nodes : undefined,
}))`;

/** Capture with a Playwright page: the 1440 snapshot plus one PROBE_SCRIPT pass per breakpoint
 *  (snap.probes) — the source's own responsive layout (columns, what is hidden, font sizes), not a guess. */
export async function capturePage(page: any, width = 1440): Promise<any> {
  await page.setViewportSize({ width, height: 900 });
  const snap = await page.evaluate(captureInPage, {});
  snap.probes = {};
  for (const [bp, w] of Object.entries(PROBE_WIDTHS)) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    snap.probes[bp] = await page.evaluate(`${PROBE_SCRIPT}(${JSON.stringify(snap.probe || {})})`);
  }
  delete snap.probe;
  await page.setViewportSize({ width, height: 900 });
  return snap;
}

// ── 2. Snapshot → native page source ─────────────────────────────────────────────────────
interface Ctx {
  pageBg?: string;
  /** bp → container key → columns the source shows at that width. */
  columns?: Record<string, Record<string, number>>;
  /** bp → slider key → [card width % of its window, gap px] at that width. */
  slides?: Record<string, Record<string, [number, number]>>;
  /** bp → node key → 0 (not shown there) | [x, y, w, h, fontSize] (probeView). */
  view?: Record<string, Record<string, any>>;
  notes: Record<string, number>;
  text: number;
  fonts: Record<string, number>;
  /** Source face → the Google Font standing in for it (one the storefront can't load). */
  fontMap?: Record<string, string>;
  images: string[];
  W: number;
  /** Speccing a section child that runs edge to edge (not inside the centred content column). */
  bleed?: boolean;
}
const note = (c: Ctx, k: string) => (c.notes[k] = (c.notes[k] || 0) + 1);

/** rgba(…, a<1) can't be shown over the storefront's white page: lay it over `base` instead. */
const over = (color: string, base?: string) => (base && /rgba\([^)]*,\s*0?\.\d+\)$/.test(color) ? `linear-gradient(${color}, ${color}), ${base}` : color);

/** A url as an unquoted CSS url(): brackets, quotes and spaces escaped (a_(1).jpg would end the url). */
export const cssUrl = (u: string) => u.replace(/[()'"\s]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);

/** Every image a source points at: element src (specials / config, any layer) and url(…) in any
 *  style string. rehost rewrites the same places, so whatever validatePage's IMAGE_HOST can see. */
const URL_RE = /url\(\s*(["']?)(.*?)\1\s*\)/g;
function eachImage(source: any, fn: (url: string, node: any) => string | void) {
  let node: any;
  const visit = (o: any, key?: string): any => {
    if (typeof o === "string") {
      if (key === "src" && /^(https?:|data:image\/|\/\/)/.test(o)) return fn(o, node) ?? o;
      if (key === "text" || !o.includes("url(")) return o;
      let cut = false;
      const v = o.replace(URL_RE, (m, q, u) => {
        if (!u) return m;
        const to = fn(u, node);
        if (to === "") return (cut = true), "";
        return `url(${q}${to ?? u}${q})`;
      });
      // A removed layer leaves no stray comma behind ("…, url(x) #fff" → "…, #fff").
      return cut ? v.replace(/(^|,)\s*(?=,|$)/g, "$1").replace(/^\s*,\s*|\s*,\s*$/g, "").trim() || "transparent" : v;
    }
    if (!o || typeof o !== "object") return o;
    for (const k of Object.keys(o)) if (k !== "children") o[k] = visit(o[k], k);
    return o;
  };
  walk(source, (n: any) => {
    node = n;
    for (const k of Object.keys(n)) if (k !== "children" && k !== "id" && k !== "type") n[k] = visit(n[k], k);
    return n;
  });
}
export function imageRefs(source: any): string[] {
  const out = new Set<string>();
  eachImage(source, (u) => void out.add(u));
  return [...out];
}
/** Point every reference to a key of `map` at its value (in place); "" takes a url(…) layer out.
 *  `seen` hears which element held each url. */
export function rewriteImages(source: any, map: Map<string, string>, seen?: (url: string, node: any) => void) {
  eachImage(source, (u, n) => {
    if (map.has(u)) seen?.(u, n);
    return map.get(u);
  });
}

const bgStyle = (st: any = {}, base?: string) => {
  const o: any = {};
  if (st.bgImage) {
    // The colour stays under the image: if the image can't load the text keeps its contrast.
    o.background = `${st.gradient ? `${st.gradient}, ` : ""}url(${cssUrl(st.bgImage)})${st.bg ? ` ${st.bg}` : ""}`;
    o["background-size"] = "cover";
    o["background-position-x"] = "center";
    o["background-position-y"] = "center";
    o["background-repeat"] = "no-repeat";
  } else if (st.gradient) o.background = base ? `${st.gradient}, ${base}` : st.gradient;
  else if (st.bg) o.background = over(st.bg, base);
  // Split keys: element CSS reads borderWidth/borderStyle/borderColor (real pages use them).
  const b = st.border && /^(\d+)px (\w+) (.+)$/.exec(st.border);
  if (b) Object.assign(o, { borderWidth: `${b[1]}px`, borderStyle: b[2], borderColor: b[3] });
  if (st.radius) o.borderRadius = corners(st.radius);
  if (st.shadow) o.boxShadow = st.shadow;
  return o;
};

const fontStyle = (c: Ctx, st: any = {}) => {
  const o: any = {};
  if (st.fontSize) o.fontSize = `${st.fontSize}px`;
  if (st.fontWeight && st.fontWeight !== "400") o.fontWeight = String(st.fontWeight);
  if (st.color) o.color = st.color;
  if (st.lineHeight) o.lineHeight = String(st.lineHeight);
  if (st.textAlign && st.textAlign !== "start") o.textAlign = st.textAlign === "end" ? "right" : st.textAlign;
  if (st.letterSpacing) o.letterSpacing = st.letterSpacing;
  if (st.textTransform) o.textTransform = st.textTransform;
  if (st.fontStyle) o.fontStyle = st.fontStyle;
  if (st.textDecoration) o.textDecoration = st.textDecoration;
  if (st.fontFamily) c.fonts[st.fontFamily] = (c.fonts[st.fontFamily] || 0) + 1;
  // The source's own face when the storefront can load it (a Google Font it knows by name):
  // otherwise text set in the site font runs wider or narrower and breaks one-line labels.
  // A face it can't load: the Google Font measured closest to it (fontMap).
  const ff = st.fontFamily && (RENDER_GOOGLE_FONTS.has(st.fontFamily) ? st.fontFamily : c.fontMap?.[st.fontFamily]);
  if (ff) o.fontFamily = ff;
  return o;
};

const painted = (st: any = {}) => !!(st.bg || st.bgImage || st.gradient || st.border || st.shadow);

const link = (href?: string) => {
  if (!href || /^javascript:/i.test(href)) return undefined;
  if (/^tel:/i.test(href)) return [{ action: "phone_call", trigger: "click", phone_call_number: href.slice(4) }];
  return [{ action: "open_link", trigger: "click", link_target: href, link_target_url: "_self" }];
};

const FIELD: Record<string, string> = { email: "email", tel: "phone-number", textarea: "text-area", select: "select", date: "input-date", number: "input-number" };

/** The area a node sits in (its column / its parent's content box). */
type Area = { x: number; w: number };
const inner = (n: any): Area => ({ x: n.x + (n.pad?.l || 0), w: Math.max(1, n.w - (n.pad?.l || 0) - (n.pad?.r || 0)) });
/** Where a box sits inside its area: fill | center | right | left. */
function alignIn(n: any, p?: Area): string | undefined {
  if (!p || !n.w) return undefined;
  if (n.w >= p.w * 0.92) return "fill";
  const off = n.x + n.w / 2 - (p.x + p.w / 2);
  if (Math.abs(off) <= p.w * 0.06) return "center";
  if (n.x + n.w >= p.x + p.w * 0.94 && n.x - p.x > p.w * 0.2) return "right";
  return "left";
}
/** A narrower-than-its-area block keeps its share of the width. */
const share = (n: any, p?: Area) => (p && n.w && n.w < p.w * 0.92 ? { widthUnit: "%", relWidth: Math.max(5, Math.round((n.w / p.w) * 100)) } : undefined);

/** Small pictures (avatars, logos, icons) keep their pixel width when the row collapses;
 *  larger ones keep their share of the column. */
const small = (n: any, area?: Area) => !!n.w && ((n.w <= 48 && n.h <= 48) || (n.w <= 240 && (!area || n.w < area.w * 0.6 || n.w >= area.w * 0.92)));
const fixedOrShare = (n: any, area?: Area) => (small(n, area) ? { widthUnit: "px" } : share(n, area));
/** A fixed-width picture can't "fill": centre it when it filled its own column. */
const placeOf = (n: any, area?: Area) => {
  const a = alignIn(n, area);
  return small(n, area) && a === "fill" ? "center" : a;
};

/** One-line labels stay on one line on desktop/laptop; on tablet/phone they may wrap (as the
 *  source's own responsive CSS usually lets them) rather than push the page wider than the screen. */
const WRAP_SMALL = { bp3: { style: { whiteSpace: "normal" } }, bp4: { style: { whiteSpace: "normal" } } };
/** A badge, a pill, a menu word: short enough that wrapping it never helps (it would only break
 *  "BÁN CHẠY" into one letter per line in a narrow cell). */
const wraps = (t: any) => String(t || "").length > 16;

/** What the source does at laptop/tablet/phone width (the PROBE_SCRIPT passes), as builder
 *  responsive layers: isHidden where it disappears (or base-hidden for a mobile-only element),
 *  the font size it really uses, and a full-width picture's real height. */
const VIEW_BPS = ["bp2", "bp3", "bp4"];
function viewLayers(n: any, c: Ctx) {
  const out: Record<string, any> = {};
  const set = (bp: string, part: "style" | "config", k: string, v: any) => (((out[bp] ??= {})[part] ??= {})[k] = v);
  let hidden = !!n.mobileOnly;
  let fs = n.style?.fontSize;
  let h = n.h;
  let w = n.w;
  let ar = n.w / Math.max(1, n.h);
  let src = n.src;
  for (const bp of VIEW_BPS) {
    const v = n.mobileOnly ? (n.mobileOnly.includes(bp) ? [] : 0) : n.key ? c.view?.[bp]?.[n.key] : undefined;
    const now = v === 0 ? true : v ? false : hidden;
    if (now !== hidden) set(bp, "config", "isHidden", (hidden = now));
    if (!Array.isArray(v) || v.length < 5) continue;
    if ((n.k === "text" || n.k === "button") && fs && v[4] && v[4] !== fs) set(bp, "style", "fontSize", `${(fs = v[4])}px`);
    // A tab / pill the source slims down there (less padding): its width there, the words centred.
    // (Only narrower: a button the phone stretches full width stays fluid, never a px wider than a small phone.)
    if (n.k === "button" && v[2] > 0 && w - v[2] > Math.max(8, w * 0.2)) {
      const pad = Math.max(0, Math.round((v[2] - (n.w - 2 * (n.style?.padX || 0))) / 2));
      set(bp, "config", "widthUnit", "px");
      set(bp, "style", "width", (w = v[2]));
      set(bp, "style", "paddingLeft", `${pad}px`);
      set(bp, "style", "paddingRight", `${pad}px`);
    }
    // Cascades down like every layer: compared with the ratio the wider breakpoint left in force.
    if (n.k === "image" && v[2] > 0 && v[3] > 0 && Math.abs(v[2] / v[3] - ar) > ar * 0.05) set(bp, "style", "aspectRatio", `${v[2]} / ${v[3]}`), (ar = v[2] / v[3]);
    if (n.k === "image" && (n.cover || v[2] >= PROBE_WIDTHS[bp] * 0.9) && v[3] > 0 && Math.abs(v[3] - h) > 4) set(bp, "style", "height", (h = v[3]));
    // A small fixed-size picture (logo, badge, icon) the source shrinks on narrower screens: its size there.
    else if (n.k === "image" && n.w <= 240 && v[2] > 0 && v[3] > 0 && Math.abs(v[2] - w) > Math.max(4, w * 0.1)) {
      set(bp, "style", "width", (w = v[2]));
      set(bp, "style", "height", (h = v[3]));
    }
    // Art direction: another picture with another shape here (config.src per breakpoint = the
    // storefront's <picture> sources). A mere resolution variant (same shape) is not worth a copy.
    const ratio = n.w / Math.max(1, n.h);
    if (n.k === "image" && typeof v[5] === "string" && v[5] !== src && v[3] > 0 && Math.abs(v[2] / v[3] - ratio) > ratio * 0.15) set(bp, "config", "src", (src = v[5]));
  }
  return out;
}
/** Merge responsive layers into a spec's opts.responsive (and base-hide a mobile-only one). */
function withView(sp: any, n: any, c: Ctx) {
  if (!sp || (!n.key && !n.mobileOnly)) return sp;
  const layers = viewLayers(n, c);
  const o = (sp.opts = sp.opts || {});
  if (n.mobileOnly) o.config = { ...(o.config || {}), isHidden: true };
  if (!Object.keys(layers).length) return sp;
  const rs = (o.responsive = { ...(o.responsive || {}) });
  for (const [bp, l] of Object.entries(layers)) {
    const cur = rs[bp] || {};
    rs[bp] = { ...cur, ...(l.style ? { style: { ...(cur.style || {}), ...l.style } } : {}), ...(l.config ? { config: { ...(cur.config || {}), ...l.config } } : {}) };
  }
  return sp;
}

// ── Product lists ────────────────────────────────────────────────────────────────────────
// Repeated cards that each hold a picture and a price are the shop's products: the storefront's
// own grid-product / slider-product (live products, cart, quick view), not a container of copies.
const parts = (n: any): any[] => (n ? [n, ...[n.content, n.body, ...(n.kids || [])].flatMap(parts)] : []);
const struck = (t: any) => /line-through/.test(t.style?.textDecoration || "") || /^<s>.*<\/s>$/.test(t.html || "");
/** What a link opens, read from the common shop URL shapes (Shopify, Haravan, WooCommerce): a product,
 *  a post, a product category (not a brand/type filter, not WordPress's blog /category/). A Webcake
 *  source links by bare slug: no kind, the price decides. */
const LINK_KINDS: [string, RegExp][] = [
  ["product", /\/(products?|san-pham)\/[^/]+/i],
  ["post", /\/blogs\/[^/]+\/(?!tagged\/)[^/]+|(?<!\/blogs)\/(blog|news|tin-tuc|posts?|bai-viet|articles?)\/(?!tagged\/)[^/]+/i],
  ["category", /\/(collections?|categories|product-category|danh-muc)\/(?!(vendors|types)\b)[^/]+/i],
];
/** The slug a cloned page gets, and the path its own links use (/<slug>): one segment, as a store page
 *  slug is. The source's page prefix goes (/pages/about, /page/about, /policies/refund → about, refund);
 *  deeper paths join their parts (/lp/summer → lp-summer); the home page is "". */
export function pageSlug(path: string): string {
  const parts = path.split("/").filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  if (parts.length > 1 && /^(pages?|policies)$/i.test(parts[0])) parts.shift();
  return parts.join("-").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64).replace(/-+$/, "");
}
/** Where a link to the source's own site goes on the clone: the store's own routes (Webcake:
 *  /products/<slug>, /categories/<slug>, /blog/post/<slug>, a page at /<slug>), not back to the source. */
function localPath(u: URL, kind?: string): string {
  const path = u.pathname;
  // A file the source serves (a catalog PDF under /cdn/…) and Shopify's all-products page have no
  // counterpart here: they keep opening the source.
  if (/\.[a-z0-9]{2,5}$/i.test(path) || /^\/cdn\//.test(path) || /^\/collections\/all\/?$/.test(path)) return u.href;
  const last = path.split("/").filter(Boolean).pop() || "";
  if (kind === "product") return `/products/${last}`;
  // The collection itself, not a tag filter under it (/collections/sale/red); WooCommerce nests children.
  if (kind === "category") return `/categories/${/product-category/.test(path) ? last : /\/(?:collections?|categories|danh-muc)\/([^/]+)/i.exec(path)?.[1] || last}`;
  // Webcake's own /blog/<category> stays a path; a post elsewhere (/blogs/news/x, /tin-tuc/x) is /blog/post/x.
  if (kind === "post" && !/^\/blog\/[^/]+\/?$/.test(path)) return `/blog/post/${last}`;
  // A page (/pages/x, /page/x, /policies/x, /x): the slug clone_page gives it when cloned (pageSlug), so the
  // link opens it here. A deeper path or a query (/blog/<category>, /search?q=) is a store route: kept.
  if (/^\/(pages?|policies)\/[^/]+\/?$/i.test(path) || (/^\/[^/]+\/?$/.test(path) && !u.search)) return `/${pageSlug(path)}${u.hash}`;
  return path + u.search + u.hash;
}
/** Tags every link to the source's own site with what it opens and points it at the clone's own route
 *  (snapshotToSource, once). A link to another site (press, a marketplace, social posts) names nothing
 *  of this shop's and stays as it is. Returns how many links were moved. */
function tagLinks(n: any, host: string, page = ""): number {
  if (!n || typeof n !== "object") return 0;
  let moved = 0;
  const own = (u: URL) => u.host === "x" || (!!host && u.host.replace(/^www\./, "") === host);
  const kindOf = (u: URL) => LINK_KINDS.find(([, re]) => re.test(u.pathname))?.[0];
  // A link to this very page is an anchor on it (#team), or nothing (a script's href="#").
  const target = (u: URL, kind?: string) => (!kind && u.pathname === page ? u.hash || undefined : localPath(u, kind));
  if (n.href) {
    try {
      const u = new URL(n.href, "http://x");
      const kind = ((!host || own(u)) && kindOf(u)) || undefined;
      if (kind) n.hrefKind = kind;
      const to = host && own(u) ? target(u, kind) : n.href;
      if (to !== n.href) (n.href = to), moved++;
    } catch {}
  }
  if (host && typeof n.html === "string")
    n.html = n.html.replace(/href="([^"]+)"/g, (m: string, h: string) => {
      try {
        const u = new URL(h.replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
        const to = own(u) ? target(u, kindOf(u)) || "#" : u.href;
        return to !== u.href ? (moved++, `href="${to.replace(/&/g, "&amp;")}"`) : m;
      } catch {
        return m;
      }
    });
  for (const k of [n.content, n.body, ...(n.kids || [])]) moved += tagLinks(k, host, page);
  return moved;
}
/** A card's own link: the largest linked part (the card itself, its picture, then its title), not a
 *  small vendor/tag link or a button. */
const mainLink = (n: any) => parts(n).filter((p) => p.href && p.k !== "button").sort((a, b) => b.w * b.h - a.w * a.h)[0];
const linkKind = (n: any): string | undefined => mainLink(n)?.hrefKind;
/** A card's main visual is a picture (not an icon — a pricing plan, a voucher, a feature). */
const picCard = (n: any) => !!n && n.k !== "image" && n.w > 0 && n.h > 0 && parts(n).some((p) => (p.k === "image" || p.style?.bgImage) && p.w >= n.w * 0.6 && p.w * p.h >= n.w * n.h * 0.25);
const textLen = (n: any) => parts(n).reduce((s, p) => s + (p.k === "text" || p.k === "button" ? String(p.text || "").length : 0), 0);
const priced = (n: any) => parts(n).some((t) => t.k === "text" && String(t.text || "").trim().length <= 40 && PRICE.test(t.text || ""));
/** A captured product card: a picture, little text, and a short price (not a sentence holding an amount)
 *  or a link to a product page ("Liên hệ" instead of a price). */
export function productCard(n: any): boolean {
  if (!picCard(n) || textLen(n) > 400) return false;
  const kind = linkKind(n);
  return kind === "product" || (kind !== "post" && kind !== "category" && priced(n));
}
/** A category tile: a picture and its name (a short label), linking to a category. */
const categoryCard = (n: any) => picCard(n) && textLen(n) >= 2 && textLen(n) <= 60 && !priced(n) && linkKind(n) === "category";
/** A blog card: a picture, a title (maybe a date, an excerpt), linking to a post. */
const postCard = (n: any) => picCard(n) && textLen(n) >= 10 && textLen(n) <= 600 && !priced(n) && linkKind(n) === "post";
const CARDS: Record<string, (n: any) => boolean> = { products: productCard, categories: categoryCard, posts: postCard };
/** The cards of a row of one kind of card of about the same width (desktop ones), else none. */
const rowCards = (n: any, is: (n: any) => boolean = productCard): any[] => {
  if (n?.k !== "group" || n.dir !== "row" || n.mobileOnly) return [];
  const ks = (n.kids || []).filter((k: any) => k && !k.mobileOnly);
  if (ks.length < 2 || !ks.every(is)) return [];
  // A stack of two picture tiles (a bento column) is two cards, not one.
  if (ks.some((k: any) => k.k === "group" && (k.kids || []).filter(picCard).length > 1)) return [];
  // Cards known by their link only must each open their own page: feature tiles that all lead to
  // the one product (a single-product landing page) or to one sale collection are not a list.
  if ((is !== productCard || !ks.every(priced)) && new Set(ks.map((k: any) => mainLink(k)?.href)).size < ks.length) return [];
  const ws = ks.map((k: any) => k.w);
  // A list's cards are one size; a bento of tall and short tiles is a designed layout (kept as is).
  const hs = ks.map((k: any) => k.h);
  // (Tiles only: post cards with longer excerpts and cards with lazy pictures differ in height.)
  return Math.max(...ws) <= Math.min(...ws) * 1.3 && (is !== categoryCard || Math.max(...hs) <= Math.min(...hs) * 1.3) ? ks : [];
};
/** Which list a row of cards is (products, categories, posts), if any. */
const rowKind = (n: any) => Object.keys(CARDS).find((k) => rowCards(n, CARDS[k]).length > 0);
/** Consecutive rows of cards (a wrapped grid) → one `products` node. A lone row stays a row (the row
 *  branch takes it when it holds 3+ cards or is a slider). The last row's one leftover card (9 products
 *  in rows of 4) is a band of its own, not a row: it joins the list instead of staying a copied card. */
function withLists(kids: any[]): any[] {
  const out: any[] = [];
  for (let k of kids) {
    const prev = out[out.length - 1];
    const kind = prev?.k === "list" ? prev.kind : rowKind(prev);
    const w = kind && rowCards(prev.k === "list" ? prev.rows[0] : prev, CARDS[kind])[0]?.w;
    if (k && !(k.k === "group" && k.dir === "row") && !k.mobileOnly && w && Math.max(k.w, w) <= Math.min(k.w, w) * 1.3 && CARDS[kind](k))
      k = { k: "group", dir: "row", lone: true, gap: prev.gap, x: k.x, y: k.y, w: k.w, h: k.h, kids: [k] };
    if (kind && (k?.lone || rowKind(k) === kind)) {
      const rows = prev.k === "list" ? [...prev.rows, k] : [prev, k];
      const x = Math.min(...rows.map((r) => r.x));
      const y = rows[0].y;
      out[out.length - 1] = { k: "list", kind, key: rows[0].key, gap: rows[0].gap, x, y, w: Math.max(...rows.map((r) => r.x + r.w)) - x, h: k.y + k.h - y, rows };
    } else out.push(k);
  }
  return out;
}
/** A buy label: the renderer's button then adds to the cart (action_add_to_cart 2) instead of opening the product. */
const CART = /giỏ|cart|\bmua\b|\bbuy\b|đặt hàng|order/i;
const RATIOS = ["1/1", "4/5", "3/4", "2/3", "9/16", "5/4", "4/3", "3/2", "16/9"];
const ratio = (r: string) => { const [a, b] = r.split("/").map(Number); return a / b; };
const ratioOf = (w: number, h: number) => RATIOS.reduce((a, b) => (Math.abs(ratio(b) - w / h) < Math.abs(ratio(a) - w / h) ? b : a));

/** A list's cards row by row (left to right), its count per row (or per view), counted as cloned text. */
function listCards(n: any, c: Ctx, is: (n: any) => boolean) {
  const rows: any[][] = (n.rows || [n]).map((r: any) => (r.lone ? r.kids : rowCards(r, is)).sort((a: any, b: any) => a.x - b.x));
  const cards = rows.flat();
  c.text += cards.reduce((s, k) => s + parts(k).reduce((t, p) => t + (p.k === "text" || p.k === "button" ? String(p.text || "").replace(/\s+/g, "").length : 0), 0), 0);
  const per = n.slider || rows[0].length;
  const gx = Math.max(0, Math.min(n.gap ?? n.rows?.[0]?.gap ?? 24, 80));
  const gy = n.rows?.length > 1 ? Math.max(0, Math.min(n.rows[1].y - (n.rows[0].y + n.rows[0].h), 80)) : gx;
  const slide = !!n.slider && n.slider < cards.length;
  return { rows, cards, per, gx, gy, slide };
}
/** Cards per row (grid) / in view (slider) at each width: measured, else ~3 on a tablet, 2 on a phone. */
function countByBp(n: any, c: Ctx, per: number, slide: boolean, key: string) {
  const guess: Record<string, number> = { bp2: per, bp3: Math.min(per, 3), bp4: Math.min(per, 2) };
  const responsive: any = {};
  for (const bp of ["bp2", "bp3", "bp4"]) {
    const s = n.key && c.slides?.[bp]?.[n.key];
    const m = slide ? (s && s[0] > 0 ? Math.round(100 / s[0]) : undefined) : n.key ? c.columns?.[bp]?.[n.key] : undefined;
    responsive[bp] = { config: { [key]: Math.max(1, Math.min(per, m || guess[bp])) } };
  }
  return responsive;
}
/** A card's picture (the largest), its texts top to bottom, its own box paint. */
function cardLook(card: any) {
  const ps = parts(card).sort((a, b) => a.y - b.y || a.x - b.x);
  const pic = ps.filter((p) => p.k === "image" || p.style?.bgImage).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const cs = card.k === "box" ? card.style || {} : {};
  return { ps, pic, texts: ps.filter((p) => p.k === "text" && String(p.text || "").trim()), cs };
}
const fontKeys = (st: any, pre: string, size = "FontSize") => ({
  ...(st?.color ? { [`${pre}Color`]: st.color } : {}),
  ...(st?.fontSize ? { [`${pre}${size}`]: st.fontSize } : {}),
  ...(st?.fontWeight && st.fontWeight !== "400" ? { [`${pre}FontWeight`]: String(st.fontWeight) } : {}),
});

/** Category tiles → grid-category / slider-category: the store's own top-level categories. */
function categoryList(n: any, c: Ctx): any {
  const { cards, per, gx, gy, slide } = listCards(n, c, categoryCard);
  const { pic, texts, cs } = cardLook(cards[0]);
  const { color, fontSize, fontWeight, textAlign } = fontStyle(c, texts[0]?.style);
  const config: any = {
    responsive: "fixed", columns: per, gap_column: gx, gap_row: gy,
    ...(pic?.w && pic?.h ? { image_ratio: ratioOf(pic.w, pic.h) } : {}),
    ...(pic?.radius || pic?.style?.radius ? { imageBorderRadius: pic.radius || pic.style.radius } : {}),
    ...(cs.bg ? { cardBackground: cs.bg } : {}),
    ...(cs.radius ? { cardBorderRadius: cs.radius } : {}),
  };
  note(c, `category tiles → ${slide ? "slider-category" : "grid-category"}: it shows THIS store's top-level categories (create them, or pick some in specials.showCategories)`);
  return {
    type: slide ? "slider-category" : "grid-category",
    opts: {
      width: n.w, align: "fill", config,
      // The name inherits the element's own text style (no name keys).
      style: Object.fromEntries(Object.entries({ color, fontSize, fontWeight, textAlign }).filter(([, v]) => v)),
      // The renderer adds the store's default "All" category as a tile unless told not to.
      specials: { isDisabelCategoryAll: true },
      responsive: countByBp(n, c, per, slide, "columns"),
    },
  };
}

const DATE = /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\s+tháng\s*\d{1,2}|\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)\.?\s+\d{1,2}\b/i;
/** Blog cards → post-list / slider-post: the blog's own newest articles. */
function postList(n: any, c: Ctx): any {
  const { cards, per, gx, slide } = listCards(n, c, postCard);
  const card = cards[0];
  const { pic, texts, cs } = cardLook(card);
  const date = texts.find((t) => DATE.test(t.text) && t.text.length <= 40);
  const rest = texts.filter((t) => t !== date && !(t.k === "button"));
  const title = rest.find((t) => t.text.trim().length >= 10) || rest[0];
  const excerpt = rest.find((t) => t !== title && t.y > (title?.y ?? 0) && t.text.trim().length >= 40);
  const read = parts(card).find((p) => p.k === "button" && String(p.text || "").trim().length <= 30);
  // The text block's inset: from the picture to the first text under it; a centred caption has no side one.
  const first = pic ? texts.find((t) => t.y >= pic.y + pic.h - 2) : undefined;
  const below = pic && first ? Math.max(0, first.y - (pic.y + pic.h)) : 24;
  const side = /center|right/.test(title?.style?.textAlign || "") ? 0 : title ? Math.max(0, Math.min(title.x - card.x, 48)) : 24;
  const config: any = {
    responsive: "fixed", posts_per_row: per, spacing_between_posts: gx,
    image_align: "top", layout: 1,
    ...(pic?.w && pic?.h ? { image_ratio: ratioOf(pic.w, pic.h) } : {}),
    ...(pic?.radius || pic?.style?.radius ? { imageBorderRadius: pic.radius || pic.style.radius } : {}),
    ...(cs.radius ? { cardBorderRadius: cs.radius } : {}),
    ...(cs.bg ? { background_post: cs.bg } : {}),
    // The text block's inset as the source has it (the default 24px pads a flush caption).
    text_padding: side, text_padding_y: Math.min(below, 48),
    ...fontKeys(title?.style, "title"),
    ...(title?.style?.textAlign ? { text_align: title.style.textAlign } : {}),
    // Show flags are the integers 0/1 (the renderer compares `== 1`).
    showPublishDate: date ? 1 : 0, ...fontKeys(date?.style, "date"),
    showDescription: excerpt ? 1 : 0, ...fontKeys(excerpt?.style, "description"),
    showCategory: 0, showReadButton: read ? 1 : 0,
  };
  note(c, `blog cards → ${slide ? "slider-post" : "post-list"}: it shows THIS site's newest articles (write some, or set specials.category_id)`);
  return {
    type: slide ? "slider-post" : "post-list",
    opts: {
      width: n.w, align: "fill", config,
      specials: { numbers_posts_to_show: Math.max(per, Math.min(24, cards.length)), ...(slide ? {} : { posts_display_by: 1 }), ...(read ? { readButtonText: String(read.text).trim() } : {}) },
      responsive: countByBp(n, c, per, slide, "posts_per_row"),
    },
  };
}
function productList(n: any, c: Ctx): any {
  const { cards, per, gx, gy, slide } = listCards(n, c, productCard);
  // The first card's look: its picture, its name (first plain text), its price.
  const card = cards[0];
  const ps = parts(card).sort((a, b) => a.y - b.y || a.x - b.x);
  const pic = ps.filter((p) => p.k === "image" || p.style?.bgImage).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const price = ps.find((p) => p.k === "text" && PRICE.test(p.text || "") && !struck(p));
  // A text laid over the picture is a badge ("NEW", a voucher strip), not the name.
  const named = (p: any) => p.k === "text" && p !== price && !PRICE.test(p.text || "") && String(p.text || "").trim().length >= 3;
  const over = (p: any) => !!pic && p.x >= pic.x - 2 && p.y >= pic.y - 2 && p.x + p.w <= pic.x + pic.w + 2 && p.y + p.h <= pic.y + pic.h + 2;
  const name = ps.find((p) => named(p) && !over(p)) || ps.find(named);
  const font = (st: any, pre: string) => ({
    ...(st?.color ? { [`${pre}Color`]: st.color } : {}),
    ...(st?.fontSize ? { [`${pre}FontSize`]: st.fontSize } : {}),
    ...(st?.fontWeight && st.fontWeight !== "400" ? { [`${pre}FontWeight`]: String(st.fontWeight) } : {}),
  });
  // A buy button on the card → the list's own add-to-cart button, with its label and look.
  // Size chips / a wishlist heart are small buttons: the buy button is a wide one, the lowest of them.
  const btns = ps.filter((p) => p.k === "button" && p.w >= card.w * 0.3 && String(p.text || "").trim().length <= 30);
  const btn = btns.find((p) => CART.test(p.text)) || btns[btns.length - 1];
  const bs = btn?.style || {};
  const bb = bs.border && /^(\d+)px \w+ (.+)$/.exec(bs.border);
  const align = name?.style?.textAlign;
  const cs = card.k === "box" ? card.style || {} : {};
  const bd = cs.border && /^(\d+)px \w+ (.+)$/.exec(cs.border);
  const config: any = {
    gap_column: gx, gap_row: gy,
    ...(pic?.w && pic?.h ? { image_ratio: ratioOf(pic.w, pic.h) } : {}),
    ...(pic?.fit === "contain" ? { img_object_fit: "contain" } : {}),
    ...(pic?.radius || pic?.style?.radius ? { image_border_radius: pic.radius || pic.style.radius } : {}),
    ...(align === "center" || align === "right" ? { product_info_alignment: align } : {}),
    ...font(name?.style, "productName"),
    ...font(price?.style, "productPrice"),
    ...(cs.bg ? { cardBackground: cs.bg } : {}),
    ...(cs.radius ? { cardBorderRadius: cs.radius } : {}),
    ...(cs.shadow ? { cardBoxShadow: cs.shadow } : {}),
    ...(bd ? { cardBorderWidth: +bd[1], cardBorderColor: bd[2] } : {}),
    ...(btn ? {
      ...(bs.bg ? { addToCartBackground: bs.bg } : {}),
      ...font(bs, "addToCart"),
      ...(bs.radius ? { addToCartBorderRadius: bs.radius } : {}),
      ...(bs.padX ? { addToCartPaddingX: bs.padX } : {}),
      ...(bb ? { addToCartBorderWidth: +bb[1], addToCartBorderColor: bb[2] } : {}),
    } : {}),
  };
  const responsive = countByBp(n, c, per, slide, slide ? "item_show" : "columns");
  note(c, `product list → ${slide ? "slider-product" : "grid-product"}: it shows THIS store's products (add products if the store has none); the source's cards are not copied`);
  return {
    type: slide ? "slider-product" : "grid-product",
    opts: {
      width: n.w, align: "fill",
      config: slide ? { ...config, responsive: "fixed", item_show: per } : { ...config, responsive: "custom", columns: per },
      specials: { products_per_load: Math.max(4, Math.min(36, cards.length)), ...(btn ? { show_button: true, textQuickBtn: String(btn.text).trim(), ...(CART.test(btn.text) ? { action_add_to_cart: 2 } : {}) } : {}) },
      responsive,
    },
  };
}

const LISTS: Record<string, (n: any, c: Ctx) => any> = { products: productList, categories: categoryList, posts: postList };

/** Rows up to this tall (bars, menus, a heading beside its link) keep their measured height; taller
 *  ones (split heroes, cards) size by their content, which may differ from the source's. */
const ROW_MIN_MAX = 160;
/** The measured row height holds on tablet/phone only where the probe there measured the same
 *  height; elsewhere the row sizes by its content (0 = no floor). */
function rowMinAt(n: any, c: Ctx, h: number): Record<string, number> | undefined {
  const out: Record<string, number> = {};
  for (const bp of ["bp3", "bp4"]) {
    const v = n.key ? c.view?.[bp]?.[n.key] : undefined;
    if (!Array.isArray(v) || Math.abs(v[3] - h) > 4) out[bp] = 0;
  }
  return Object.keys(out).length ? out : undefined;
}
/** Where a row's child sits vertically in the row (its top `top`, height `h`): centred or at the
 *  bottom as constraintY; undefined = at the top (the builder default) or filling the row. */
export function vAlign(k: any, top: number, h: number): string[] | undefined {
  const above = k.y - top;
  const below = top + h - (k.y + k.h);
  if (above + below <= 4) return undefined;
  if (Math.abs(above - below) <= Math.max(3, (above + below) * 0.25)) return ["centerTop"];
  return below < above && below <= 4 ? ["bottom"] : undefined;
}
/** A small icon drawn over a search box is the box's own magnifier: the input-search shows it
 *  (showIcon, on the side it sat), instead of a loose picture stacked under the box. The box may sit
 *  in a sibling wrapper; the snapshot is not changed (copies along the path to the box). */
function foldSearchIcons(kids: any[]): any[] {
  const found = (k: any) => (k?.k === "search" ? k : k ? parts(k).find((p) => p.k === "search") : undefined);
  const boxes = kids.map(found).filter(Boolean);
  if (!boxes.length) return kids;
  const icons = new Map<any, any>();
  const rest = kids.filter((k) => {
    // (A bare box painted with a picture — a CSS background magnifier — counts as one.)
    const pic = k && (k.k === "icon" || k.k === "image" || (k.k === "box" && k.style?.bgImage && !k.content));
    if (!pic || k.w > 40 || k.h > 40) return true;
    const cx = k.x + k.w / 2;
    const cy = k.y + k.h / 2;
    const s = boxes.find((b) => cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h);
    if (!s || icons.has(s)) return true;
    icons.set(s, { align: cx > s.x + s.w / 2 ? "right" : "left", size: Math.max(k.w, k.h), ...(k.color ? { color: k.color } : {}) });
    return false;
  });
  if (!icons.size) return kids;
  const swap = (n: any): any => {
    if (!n || typeof n !== "object") return n;
    if (icons.has(n)) return { ...n, icon: icons.get(n) };
    const out = { ...n };
    if (n.content) out.content = swap(n.content);
    if (n.body) out.body = swap(n.body);
    if (n.kids) out.kids = n.kids.map(swap);
    return out;
  };
  return rest.map((k) => (found(k) && icons.has(found(k)) ? swap(k) : k));
}
/** Rows whose items line up in columns (an icon grid, a logo wall, a link grid built row by row)
 *  → ONE row group that wraps every `wrap` items: the grid's own columns and rows, not a stack of
 *  row containers. Undefined when the column is not such a grid. */
function lineUp(n: any): any {
  const rs = n?.k === "group" && n.dir === "col" ? n.kids || [] : [];
  const k0 = rs[0]?.kids || [];
  const lined = (r: any, i: number) => r?.k === "group" && r.dir === "row" && !r.slider && !r.mobileOnly && r.kids?.length >= 1 && (i === rs.length - 1 ? r.kids.length <= k0.length : r.kids.length === k0.length) && r.kids.every((k: any, j: number) => !k.mobileOnly && k.k === k0[j].k && Math.abs(k.x - k0[j].x) <= 4 && Math.abs(k.w - k0[j].w) <= 8 && Math.abs(k.h - k0[j].h) <= Math.max(8, k0[j].h * 0.25));
  // Alike rows only: product cards above a feature row of the same widths are two things.
  if (rs.length < 2 || k0.length < 2 || !rs.every(lined) || !rs.every((r: any) => rowKind(r) === rowKind(rs[0]))) return undefined;
  return { ...rs[0], x: n.x, y: n.y, w: n.w, h: n.h, wrap: k0.length, rowGap: n.gap, kids: rs.flatMap((r: any) => r.kids) };
}
/** A label with its arrow drawn inside the label's box ("Xem tất cả ↗"), captured as a column
 *  because the boxes overlap, is one line: a row of the two. */
function labelRow(n: any): any {
  const [lt, li] = n?.k === "group" && n.dir === "col" && n.kids?.length === 2 ? n.kids : [];
  if (lt?.k !== "text" || (li.k !== "icon" && li.k !== "image") || li.w > 32 || li.h > 32 || li.x <= lt.x + lt.w * 0.3 || li.y + li.h / 2 <= lt.y || li.y + li.h / 2 >= lt.y + lt.h) return undefined;
  return { ...n, dir: "row", gap: 8, kids: [{ ...lt, w: Math.max(1, Math.min(lt.w, li.x - 8 - lt.x)) }, li] };
}
/** Where a layer sits in its grid cell, the builder's way: an edge (or the centre) per axis and a
 *  margin from it — % of the cell's width across (it scales with the cell), px down. */
export function placeIn(b: any, cell: any): { config: any; style: any } {
  const L = b.x - cell.x;
  const R = cell.x + cell.w - (b.x + b.w);
  const T = b.y - cell.y;
  const B = cell.y + cell.h - (b.y + b.h);
  const pct = (v: number) => +((Math.max(0, v) / Math.max(1, cell.w)) * 100).toFixed(2);
  const near = (a: number, z: number) => Math.abs(a - z) <= Math.max(8, (Math.abs(a) + Math.abs(z)) * 0.1);
  const config: any = {};
  const style: any = {};
  if (b.w >= cell.w * 0.92) Object.assign(config, { constraintX: ["left", "right"], leftUnit: "%", relLeft: pct(L), rightUnit: "%", relRight: pct(R) });
  else {
    Object.assign(config, { widthUnit: "%", relWidth: Math.max(5, Math.min(100, pct(b.w))) });
    if (near(L, R)) Object.assign(config, { constraintX: ["centerLeft"], leftCenterXUnit: "%", relLeftCenterX: 0 });
    else if (R < L) Object.assign(config, { constraintX: ["right"], rightUnit: "%", relRight: pct(R) });
    else Object.assign(config, { constraintX: ["left"], leftUnit: "%", relLeft: pct(L) });
  }
  if (near(T, B)) Object.assign(config, { constraintY: ["centerTop"], topCenterYUnit: "px", absTopCenterY: 0 });
  else if (B < T) Object.assign(config, { constraintY: ["bottom"], bottomUnit: "px", absBottom: Math.max(0, Math.round(B)) });
  else {
    Object.assign(config, { constraintY: ["top"], topUnit: "px" });
    style.top = Math.max(0, Math.round(T));
  }
  return { config, style };
}
const LEAF = new Set(["text", "button", "image", "icon", "search"]);
/** The box a node's keyed leaves cover at a probed width (its own probe rect when it has none). */
function probedBox(n: any, c: Ctx, bp: string): any {
  const rs = parts(n).filter((p) => p.key && LEAF.has(p.k)).map((p) => c.view?.[bp]?.[p.key]).filter((v) => Array.isArray(v) && v[2] > 0);
  if (!rs.length) return undefined;
  const x = Math.min(...rs.map((v) => v[0]));
  const y = Math.min(...rs.map((v) => v[1]));
  return { x, y, w: Math.max(...rs.map((v) => v[0] + v[2])) - x, h: Math.max(...rs.map((v) => v[1] + v[3])) - y };
}
/** A picture (or a painted box) with things laid ON it — a banner and its caption, a card and its
 *  badge — is one grid cell holding them all, in paint order (grid-area overlap = layering): the
 *  picture fills the cell, a scrim stretches over it, the caption is placed by placeIn — as measured
 *  at every probed width — so it stays where it was when the cell's width changes. */
function overlay(n: any, c: Ctx, area?: Area): any {
  const cell = { x: n.x, w: n.w };
  const same = (a: any) => Math.abs(a.x - n.x) <= 2 && Math.abs(a.y - n.y) <= 2 && Math.abs(a.w - n.w) <= 2 && Math.abs(a.h - n.h) <= 2;
  const under: any[] = [];
  const stretch = (sp: any) => ({ ...sp, opts: { ...sp.opts, align: undefined, config: { ...(sp.opts?.config || {}), constraintX: ["left", "right"], constraintY: ["top", "bottom"], leftUnit: "%", relLeft: 0, rightUnit: "%", relRight: 0, absBottom: 0 }, style: { ...(sp.opts?.style || {}), top: 0 } } });
  // The picture keeps the cell's measured height (per probed width), cropped like the source.
  // A picture whose own key went unmeasured at the narrower widths (re-rendered there) takes its
  // box's: the box it fills is as tall there, and holds the picture shown there.
  const probed = (k: any) => k && VIEW_BPS.some((bp) => c.view?.[bp]?.[k] !== undefined);
  const own = (b: any, box: any) => (probed(b.key) || !probed(box.key) ? b : { ...b, key: box.key });
  const cover = (b: any) => {
    const sp = spec({ ...b, cover: true }, c, cell);
    if (!sp) return sp;
    const o = (sp.opts = { ...sp.opts, align: "fill" });
    o.config = { ...(o.config || {}), heightUnit: "px", widthUnit: "%", relWidth: 100 };
    o.style = { ...(o.style || {}), height: b.h, objectFit: b.fit && b.fit !== "fill" ? b.fit : "cover" };
    return sp;
  };
  const back = n.back ? own(n.back, n) : n.back;
  const pic = back?.k === "image" ? cover(back) : null;
  if (pic) under.push(pic);
  let top = n.content;
  for (; top?.layer && same(top); top = top.content) {
    // A scrim / a second picture as big as the cell: one more layer of the same cell.
    if (top.back?.k === "image") under.push(cover(own(top.back, top)));
    else under.push(stretch({ type: "rectangle", opts: { style: { ...bgStyle(top.style), height: top.h } } }));
  }
  const cap = top ? spec(top, c, cell) : null;
  if (cap) {
    const at = placeIn(top, n);
    const keep = cap.opts?.config?.widthUnit === "px" || cap.opts?.config?.widthUnit === "auto" || cap.type === "button";
    const fit = (p: any) => (keep ? { ...p, config: { ...p.config, widthUnit: undefined, relWidth: undefined } } : p);
    const o = (cap.opts = { ...(cap.opts || {}), align: undefined });
    const base = fit(at);
    // A pill / button keeps its own width (fit() blanked the cell's): only set keys are applied.
    o.config = { ...(o.config || {}), ...Object.fromEntries(Object.entries(base.config).filter(([, x]) => x !== undefined)) };
    o.style = { ...(o.style || {}), ...base.style };
    // At tablet/phone width the source may move or widen the caption (a full-width block on phones).
    const ref = back?.key || n.key;
    for (const bp of VIEW_BPS) {
      const v = ref ? c.view?.[bp]?.[ref] : undefined;
      const b = probedBox(top, c, bp);
      if (!Array.isArray(v) || !v[2] || !b) continue;
      const p = fit(placeIn(b, { x: v[0], y: v[1], w: v[2], h: v[3] }));
      const rs = (o.responsive = { ...(o.responsive || {}) });
      rs[bp] = { ...(rs[bp] || {}), config: { ...(rs[bp]?.config || {}), ...Object.fromEntries(Object.entries(p.config).filter(([, x]) => x !== undefined)) }, style: { ...(rs[bp]?.style || {}), ...p.style } };
    }
  }
  const kids = [...under, cap].filter(Boolean);
  if (kids.length === 1 && pic) return pic;
  note(c, "picture with a caption/badge on it → one grid cell (layers placed by constraint + margin)");
  const style = pic ? { ...(n.back.radius ? { borderRadius: corners(n.back.radius), overflow: "hidden" } : {}) } : { ...bgStyle(n.style) };
  return { type: "container", layer: true, rowMin: pic ? 0 : n.h, children: kids, opts: { style, align: alignIn(n, area), config: share(n, area) } };
}
/** How far a box's one inner block sits in from the box's left/right edges, when that is more than
 *  the box's own padding: at 1440 and at each probed width (where both were measured). */
function sideInsets(n: any, ct: any, c: Ctx): { base: { l: number; r: number }; per?: Record<string, [number, number]> } | undefined {
  const l = Math.round(ct.x - n.x), r = Math.round(n.x + n.w - ct.x - ct.w);
  const ok = (a: number, b: number, w: number) => a >= 0 && b >= 0 && a <= w * 0.2 && b <= w * 0.2;
  if (!ok(l, r, n.w) || (l <= (n.pad?.l || 0) + 2 && r <= (n.pad?.r || 0) + 2)) return undefined;
  const per: Record<string, [number, number]> = {};
  let [nl, nr] = [l, r]; // what the wider breakpoint left in force (layers cascade down)
  for (const bp of VIEW_BPS) {
    const vb = n.key && c.view?.[bp]?.[n.key], vc = ct.key && c.view?.[bp]?.[ct.key];
    if (!Array.isArray(vb) || !Array.isArray(vc)) continue;
    const pl = vc[0] - vb[0], pr = vb[0] + vb[2] - vc[0] - vc[2];
    if (ok(pl, pr, vb[2]) && (pl !== nl || pr !== nr)) (per[bp] = [pl, pr]), ([nl, nr] = [pl, pr]);
  }
  return { base: { l, r }, ...(Object.keys(per).length ? { per } : {}) };
}

/** A bento grid (one tile spanning two rows beside two stacked ones) comes out of the capture as a
 *  row plus the tiles that sit under its shorter members: each of those goes into a column with the
 *  tile above it, so the grid keeps its shape instead of growing a row of leftovers. */
export function tuck(n: any): any {
  if (n?.k !== "group" || n.dir !== "col" || !Array.isArray(n.kids) || n.kids.length < 2) return n;
  const kids = [...n.kids];
  for (let i = 0; i < kids.length; i++) {
    const row = kids[i];
    if (row?.k !== "group" || row.dir !== "row" || !Array.isArray(row.kids)) continue;
    const bottom = row.y + row.h;
    let rk = [...row.kids];
    for (let j = i + 1; j < kids.length; j++) {
      const e = kids[j];
      if (!e || e.mobileOnly || e.y >= bottom - 2) break;
      const at = rk.findIndex((k: any) => Math.abs(k.x - e.x) <= 4 && Math.abs(k.w - e.w) <= 8 && e.y >= k.y + k.h - 2);
      if (at < 0) break;
      const k = rk[at];
      rk[at] = { k: "group", dir: "col", x: k.x, y: k.y, w: k.w, h: e.y + e.h - k.y, gap: Math.max(0, e.y - k.y - k.h), kids: [k, e] };
      kids.splice(j--, 1);
    }
    if (rk.some((k: any, x: number) => k !== row.kids[x])) kids[i] = { ...row, kids: rk };
  }
  return kids.length === n.kids.length && kids.every((k, i) => k === n.kids[i]) ? n : { ...n, kids };
}

/** The source's :hover look as the builder's native hover events (one per property). */
function hoverEvents(h: any): any[] {
  if (!h) return [];
  const ev = (action: string, v: any) => ({ eventName: "hover", action, ...v, duration: 0.2 });
  return [
    ...(h.color ? [ev("change_text_color", { change_text_color: h.color })] : []),
    ...(h.bg ? [ev("change_background", { change_background: h.bg })] : []),
    ...(h.border ? [ev("change_border_color", { change_border_color: h.border })] : []),
    ...(h.scale && h.scale > 0.5 && h.scale < 2 ? [ev("scale", { scale_value: h.scale })] : []),
    ...(h.y && Math.abs(h.y) <= 40 ? [ev("transform_y", { transform_y: h.y })] : []),
  ];
}
function spec(n: any, c: Ctx, area?: Area): any {
  if (!n) return null;
  let sp = withView(specOf(n, c, area), n, c);
  // A linked card / picture opens its target like the source (text and buttons carry their own).
  const events = (sp?.type === "container" || sp?.type === "image") && !sp.opts?.events && link(n.href);
  if (events) sp = { ...sp, opts: { ...sp.opts, events, style: { ...(sp.opts?.style || {}), cursor: "pointer" } } };
  // (Not on containers: every hover event also gives the element will-change: transform — a new
  // stacking context that can bury a dropdown inside it.)
  const hv = sp && ["text", "button", "image"].includes(sp.type) ? hoverEvents(n.hover) : [];
  if (hv.length) {
    sp = { ...sp, opts: { ...sp.opts, events: [...(sp.opts?.events || []), ...hv] } };
    c.notes["hover effects → native hover events (text colour, background, border, scale, lift)"] = (c.notes["hover effects → native hover events (text colour, background, border, scale, lift)"] || 0) + 1;
  }
  return sp;
}
function specOf(n: any, c: Ctx, area?: Area): any {
  if (!n) return null;
  switch (n.k) {
    case "text":
      c.text += String(n.text || "").replace(/\s+/g, "").length;
      const style = { ...fontStyle(c, n.style), height: n.h };
      const at = area && n.w < area.w * 0.7 ? alignIn(n, area) : undefined;
      // A short label on one line in the source stays on one line (fonts differ in width).
      const oneLine = n.style?.fontSize && n.h <= n.style.fontSize * (n.style.lineHeight || 1.4) * 1.3;
      const keepLine = oneLine && String(n.text || "").length <= 40;
      const wrap = keepLine && wraps(n.text);
      if (keepLine) style.whiteSpace = "nowrap";
      // Clamped to N lines: the text's own lineClamp (native).
      if (n.style?.clamp && !keepLine) style.lineClamp = n.style.clamp;
      // Gradient-filled words: no style property paints text with a gradient → element-scoped CSS.
      const custom = n.style?.textGradient ? `background: ${n.style.textGradient};\n-webkit-background-clip: text;\nbackground-clip: text;\n-webkit-text-fill-color: transparent;` : "";
      if (custom) note(c, "CSS fallback (specials.custom_css): gradient-filled text — no native style paints words with a gradient");
      if ((at === "right" || at === "center") && (!style.textAlign || style.textAlign === "left")) style.textAlign = at;
      if (/<a href/.test(n.html || "")) note(c, "links inside a sentence keep their own colour and underline (inline style)");
      const events = link(n.href);
      if (events) style.cursor = "pointer";
      return { type: "text", opts: { text: n.html || n.text, specials: { tag: n.tag || "p", ...(custom ? { custom_css: custom } : {}) }, style, ...(events ? { events } : {}), ...(wrap ? { responsive: WRAP_SMALL } : {}) } };
    case "image": {
      // A crop anchored off-centre (object-position): no image setting for it → element-scoped CSS.
      const custom = n.pos ? `object-position: ${n.pos};\n& img { object-position: ${n.pos}; }` : "";
      if (custom) note(c, "CSS fallback (specials.custom_css): picture crop anchored off-centre (object-position) — no native image setting");
      const specials = { ...(n.alt ? { image_alt: n.alt } : {}), ...(custom ? { custom_css: custom } : {}) };
      // The box's measured shape: an image's height follows its file's own ratio otherwise
      // (heightUnit auto), so a portrait photo cropped to a circle / square card would stretch.
      const shape = n.w > 0 && n.h > 0 ? { aspectRatio: `${Math.round(n.w)} / ${Math.round(n.h)}` } : {};
      return { type: "image", opts: { src: n.src, width: n.w, height: n.h, align: placeOf(n, area), config: fixedOrShare(n, area), specials: Object.keys(specials).length ? specials : undefined, style: { ...shape, ...(n.radius ? { borderRadius: corners(n.radius) } : {}), ...(n.fit && n.fit !== "fill" ? { objectFit: n.fit } : {}) } } };
    }
    case "icon": {
      note(c, "svg icon → image (data URI; rehost_images uploads it as PNG)");
      const svg = /xmlns=/.test(n.svg) ? n.svg : n.svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
      const src = `data:image/svg+xml;base64,${Buffer.from(svg.replace(/currentColor/g, n.color || "#000")).toString("base64")}`;
      return { type: "image", opts: { src, width: n.w, height: n.h, align: placeOf(n, area) ?? "left", config: fixedOrShare(n, area) } };
    }
    case "button": {
      c.text += String(n.text || "").replace(/\s+/g, "").length;
      const st = n.style || {};
      const events = link(n.href);
      if (n.href && /#/.test(n.href) && n.href.split("#")[0] === "") note(c, "anchor link kept as a URL — retarget it with scroll_to");
      return {
        type: "button",
        opts: {
          text: n.text,
          ...(String(n.text || "").length <= 40 && wraps(n.text) ? { responsive: WRAP_SMALL } : {}),
          style: { ...bgStyle(st, c.pageBg), ...fontStyle(c, st), height: n.h, ...(String(n.text || "").length <= 40 ? { whiteSpace: "nowrap" } : {}), ...(st.padX ? { paddingLeft: `${st.padX}px`, paddingRight: `${st.padX}px` } : {}) },
          ...(events ? { events } : {}),
          align: alignIn(n, area) ?? "left",
        },
      };
    }
    case "line":
      return { type: "line", opts: { style: { borderColor: n.color } } };
    case "search": {
      // The page's own magnifier is captured beside it: no second icon. The box (border, radius,
      // fill) is the input-search's input* config — the same on hover/focus as at rest.
      const st = n.style || {};
      const bd = st.border && /^(\d+)px \w+ (.+)$/.exec(st.border);
      const frame = {
        ...(bd ? { inputBorderWidth: +bd[1], inputBorderColor: bd[2], inputBorderColorHover: bd[2], inputBorderColorFocus: bd[2], inputBorderType: "all", inputBorderTypeHover: "all", inputBorderTypeFocus: "all" } : {}),
        ...(st.radius ? { inputBorderRadius: st.radius } : {}),
        ...(st.bg ? { inputBackground: st.bg, inputBackgroundHover: st.bg, inputBackgroundFocus: st.bg } : {}),
        ...(st.padL ? { inputPadding: st.padL } : {}),
      };
      const icon = n.icon ? { iconAlign: n.icon.align, iconSize: n.icon.size, ...(n.icon.color ? { iconColor: n.icon.color } : {}) } : {};
      return { type: "input-search", opts: { specials: { placeholder: n.placeholder, showIcon: !!n.icon }, style: { height: n.h, ...(st.fontSize ? { fontSize: `${st.fontSize}px` } : {}), ...(st.color ? { color: st.color } : {}) }, align: alignIn(n, area), config: { ...(share(n, area) || {}), ...frame, ...icon } } };
    }
    case "accordion": {
      // <details> = the storefront's collapse: <details> + summary from specials.name, body in a
      // collapse-content grid (builderx_api build_collapse; the editor's collapse picker).
      c.text += String(n.title || "").replace(/\s+/g, "").length;
      const body = n.body ? spec(n.body, c, area) : null;
      return {
        type: "collapse",
        opts: { specials: { name: n.title }, style: { ...fontStyle(c, n.titleStyle), ...bgStyle(n.style) } },
        children: [{ type: "collapse-content", autoRows: true, opts: { config: { heightUnit: "auto" } }, children: body ? [body] : [] }],
      };
    }
    case "video":
      const place = { align: alignIn(n, area), config: share(n, area), style: { height: n.h } };
      if (n.provider === "youtube") return { type: "video", opts: { ...place, specials: { type: "youtube", id: n.id, src: `https://www.youtube.com/watch?v=${n.id}` } } };
      return { type: "video", opts: { ...place, src: n.src, thumbnail: n.poster } };
    case "map":
      note(c, "google map: embed iframe kept — set the address in the googlemap element if it differs");
      return { type: "googlemap", opts: { iframe: `<iframe src="${n.src}" width="100%" height="${n.h}" style="border:0" loading="lazy"></iframe>`, width: n.w, height: n.h } };
    case "form": {
      note(c, "form rebuilt natively as a subscribe (lead) form — check its type and field names before going live");
      const children = (n.fields || []).map((f: any) => {
        const type = FIELD[f.tag === "input" ? f.type : f.tag] || "input";
        const label = f.label || f.placeholder || f.name;
        const fs = f.style || {};
        return { type, opts: { specials: { field_name: f.name || label, label, placeholder: f.placeholder || label, required: !!f.required, show_label: !!f.label }, style: { height: f.h } } };
      });
      const sst = n.submitStyle || {};
      children.push({ type: "submit-button", opts: { specials: { text: n.submit }, style: { ...bgStyle(sst), ...fontStyle(c, sst), ...(sst.h ? { height: sst.h } : {}) } } });
      c.text += String(n.submit || "").length;
      // A lead/contact/newsletter form = "subscribe" (customer_data is a logged-in profile form,
      // hidden for visitors; form_order is a checkout).
      // The renderer styles every field from the FORM's style (+ config.backgroundInput), so the
      // first field's frame goes on the form.
      const f0 = (n.fields || [])[0]?.style || {};
      const { background, ...frame } = bgStyle(f0);
      if (painted(n.style)) note(c, "form box background/border dropped (the form's style styles its fields)");
      return {
        type: "form",
        opts: { specials: { type: "subscribe" }, style: { ...frame, ...(f0.color ? { color: f0.color } : {}), ...(f0.fontSize ? { fontSize: `${f0.fontSize}px` } : {}) }, ...(background ? { config: { backgroundInput: background } } : {}) },
        children, rowGap: 12,
      };
    }
    case "box": {
      if (n.layer && n.back) return overlay(n, c, area);
      // A group that took this box's own frame sits inside its padding (the container pads it).
      const ct = n.content?.k === "group" && n.content.y === n.y && n.content.h === n.h && (n.pad?.t || n.pad?.b)
        ? { ...n.content, y: n.y + (n.pad.t || 0), h: Math.max(1, n.h - (n.pad.t || 0) - (n.pad.b || 0)) }
        : n.content;
      const inside = ct ? spec(ct, c, inner(n)) : null;
      // A stack inside measured its own insets from this box's edge (padding + offsets): they win.
      const ins = (inside?.type === "container" && !inside.opts?.style?.background && inside.pad) || {};
      // Padding the content doesn't actually sit inside (padding-bottom:50% holding an absolutely
      // placed picture's shape): only the space really left around the content counts.
      const room: any = ct ? { t: ct.y - n.y, r: n.x + n.w - ct.x - ct.w, b: n.y + n.h - ct.y - ct.h, l: ct.x - n.x } : {};
      const real = (k: string) => (n.pad?.[k] && room[k] != null && n.pad[k] > room[k] + 2 ? Math.max(0, Math.round(room[k])) : n.pad?.[k]);
      const pad: any = Object.fromEntries(["t", "r", "b", "l"].map((k) => [k, ins[k] ?? real(k) ?? 0]));
      // One block filling the box but inset from its edges (a centred max-width wrapper inside a
      // full-width bar): that inset is the box's side padding, at each width as the source has it.
      const sides = ct && !inside?.pad && inside?.opts?.config?.relWidth == null ? sideInsets(n, ct, c) : undefined;
      if (sides) Object.assign(pad, sides.base);
      const style = { ...bgStyle(n.style), ...(pad.t || pad.l || pad.r || pad.b ? { padding: `${pad.t}px ${pad.r}px ${pad.b}px ${pad.l}px` } : {}), height: n.h };
      // A swatch / dot / divider keeps its size (and place) instead of stretching across its cell.
      if (!inside) return { type: "rectangle", opts: { style: { ...bgStyle(n.style), height: n.h, width: n.w }, align: placeOf(n, area) ?? "left", config: fixedOrShare(n, area) } };
      // A painted wrapper around one group → the group's own container gets the paint.
      // A badge/pill (a short label in a small painted box) keeps its pixel width: a share of a
      // phone-width card would squeeze its label onto several lines.
      const badge = n.content?.k === "text" && n.w <= 200 && n.h <= 48 && !wraps(n.content.text);
      if (badge) style.width = n.w;
      const own = { align: alignIn(n, area), config: badge ? { widthUnit: "px" } : share(n, area) };
      // Merged into the inner block's own layers (its gaps, hidden-on-phone, font sizes), not over them.
      const layers = inside?.opts?.responsive || {};
      const per = sides?.per ? { responsive: { ...layers, ...Object.fromEntries(Object.entries(sides.per).map(([bp, [l, r]]) => [bp, { ...(layers[bp] || {}), style: { ...(layers[bp]?.style || {}), padding: `${pad.t}px ${r}px ${pad.b}px ${l}px` } }])) } } : {};
      if (inside.type === "container" && !inside.opts?.style?.background) {
        // The inner row's own inset (logo 48px in from a full-width bar) adds to this box's padding.
        const a = (String(style.padding || "0px 0px 0px 0px").match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
        const padding = inside.inset && a.length === 4 ? `${a[0]}px ${a[1] + inside.inset.r}px ${a[2]}px ${a[3] + inside.inset.l}px` : style.padding;
        return { ...inside, opts: { ...(inside.opts || {}), ...own, ...per, style: { ...(inside.opts?.style || {}), ...style, ...(padding ? { padding } : {}) } } };
      }
      return { type: "container", autoRows: true, opts: { style, ...own, ...per }, children: [inside] };
    }
    case "list":
      return LISTS[n.kind](n, c);
    case "group": {
      n = tuck({ ...n, kids: foldSearchIcons(n.kids || []) });
      const kind = rowKind(n);
      if (kind && rowCards(n, CARDS[kind]).length >= (n.slider ? 2 : 3)) return LISTS[kind](n, c);
      if (n.dir === "row" && n.wrap) {
        const first = n.kids.slice(0, n.wrap);
        const gap = Math.max(0, Math.min(n.gap ?? 24, 120));
        const areas: Area[] = first.map((k: any, i: number) => ({ x: k.x, w: Math.max(1, (i < first.length - 1 ? first[i + 1].x - gap : k.x + k.w) - k.x) }));
        const children = n.kids.map((k: any, i: number) => spec(k, c, areas[i % n.wrap])).filter(Boolean);
        // Small tiles (icons, logos) keep their columns on a phone; wider items wrap 2 → 1 unless measured.
        const tiny = n.kids.every((k: any) => k.w <= 120 && k.h <= 120);
        const collapse: Record<string, number> = { bp1: n.wrap };
        for (const bp of ["bp2", "bp3", "bp4"]) collapse[bp] = Math.max(1, Math.min(n.wrap, (n.key && c.columns?.[bp]?.[n.key]) || (tiny || bp === "bp2" ? n.wrap : bp === "bp3" ? 2 : 1)));
        const last = first[first.length - 1];
        const span = { x: first[0].x, w: last.x + last.w - first[0].x };
        return { type: "container", layout: "row", columnGap: gap, rowGap: Math.max(0, Math.min(n.rowGap ?? 16, 120)), collapse, children, opts: { align: alignIn(span, area), config: share(span, area) } };
      }
      // [[heading, tabs], "see all"] → [heading, tabs, "see all"]: one row the phone can wrap as the
      // source does (heading on its own line, tabs and link below). Its measured columns were for
      // the old nesting, so they are dropped.
      const hd = n.dir === "row" && n.kids?.length === 2 ? n.kids[0] : undefined;
      if (hd?.k === "group" && hd.dir === "row" && !hd.mobileOnly && hd.kids?.length >= 2 && hd.kids[0]?.k === "text" && (hd.kids[0].style?.fontSize || 0) >= 20)
        n = { ...n, key: undefined, kids: [...hd.kids, n.kids[1]] };
      if (n.dir === "row") {
        // Each column runs from its child's left edge to the next child's (the last one to the
        // row's right edge), so space-between / offsets survive; the child is aligned inside it.
        // Mobile-only kids (measured at phone width) take no part in the desktop geometry.
        const ks = (n.kids || []).filter((k: any) => !k.mobileOnly).sort((a: any, b: any) => a.x - b.x);
        if (!ks.length) return spec({ k: "group", dir: "col", gap: n.gap, x: n.x, y: n.y, w: n.w, h: n.h, kids: n.kids }, c, area);
        const left = ks[0].x;
        const right = Math.max(...ks.map((k: any) => k.x + k.w));
        // A row of small pieces (menu links, icons, footer bits) stays a row on phones; real
        // columns (cards, split hero) collapse 2 → 1 as usual.
        // (A swatch / dot — a small empty painted box — is a piece too: a row of them stays a row.)
        const piece = (k: any) => k.w <= 240 && (["text", "button", "icon", "image"].includes(k.k) || (k.k === "box" && k.content?.k === "text") || (k.k === "box" && !k.content && k.w <= 64 && k.h <= 64));
        const hugs = (k: any): boolean => piece(k) || (k.k === "group" && k.dir === "row" && (k.kids || []).every(piece)) || (!!labelRow(k) && hugs(labelRow(k)));
        // Space-between (logo · menu · icons, a heading and its "Xem tất cả"): a gap far wider than
        // the others is free space, not a gutter. The column beside it takes it as an fr track —
        // the one before it when the gap is left of the row's middle, else the one after (its
        // child aligned right) — and columnGap is the real gutter, so nothing rides on a 700px gap.
        const gs = ks.slice(1).map((k: any, i: number) => k.x - (ks[i].x + ks[i].w));
        const minG = Math.max(8, Math.min(...gs));
        const free = gs.map((g: number) => g > 48 && (gs.length === 1 ? hugs(ks[0]) || hugs(ks[1]) : g >= 2 * minG));
        const rest = gs.filter((_: number, i: number) => !free[i]);
        const gap = rest.length ? Math.max(0, Math.min(Math.round(rest.reduce((a: number, g: number) => a + g, 0) / rest.length), 120)) : Math.max(0, Math.min(n.gap ?? 24, 16));
        const mid = (left + right) / 2;
        const toNext = gs.map((g: number, i: number) => free[i] && ks[i].x + ks[i].w + g / 2 > mid);
        const cols: Area[] = ks.map((k: any, i: number) => {
          const start = i === 0 ? left : toNext[i - 1] ? ks[i - 1].x + ks[i - 1].w + gap : k.x;
          const end = i === ks.length - 1 ? right : toNext[i] ? k.x + k.w : ks[i + 1].x - gap;
          return { x: start, w: Math.max(1, end - start) };
        });
        const absorbs = ks.map((_: any, i: number) => (i < gs.length && free[i] && !toNext[i]) || (i > 0 && toNext[i - 1]));
        const kids: any[] = ks.map((k: any, i: number) => spec(k, c, cols[i]));
        const keep: [any, Area | undefined, any][] = kids.map((k, i): [any, Area | undefined, any] => [k, cols[i], ks[i]]).filter(([k]) => k);
        // A mobile-only kid goes where the phone shows it (snapshotToSource put it in kid order).
        const extra = (n.kids || []).filter((k: any) => k.mobileOnly);
        for (const e of extra) {
          const sp = spec(e, c);
          if (!sp) continue;
          const at = keep.filter(([, , k]) => k && n.kids.indexOf(k) < n.kids.indexOf(e)).length;
          keep.splice(at, 0, [sp, undefined, e]);
        }
        if (!keep.length) return null;
        if (keep.length === 1) return keep[0][0];
        const span = { x: left, w: right - left };
        // Height and vertical place as measured: a 32px bar stays 32px (not the 50px default row),
        // and a menu word / icon centred (or sitting at the bottom) beside a taller logo stays so.
        // The row's own box (a link cluster as tall as its bar), else the band its children span.
        const top = Math.min(n.y ?? Infinity, ...ks.map((k: any) => k.y));
        const rowH = Math.max(n.y + n.h || 0, ...ks.map((k: any) => k.y + k.h)) - top;
        for (const [sp, , k] of keep) {
          const cy = k && !k.mobileOnly ? vAlign(k, top, rowH) : undefined;
          if (cy) sp.opts = { ...(sp.opts || {}), config: { ...(sp.opts?.config || {}), constraintY: cy } };
        }
        const small = ks.every(piece) && (span.w <= 900 || ks.length <= 4);
        // Hug only a cluster (pills, a menu): pieces spread apart (space-between) keep
        // position-based columns, or the measured gap alone would overflow a phone.
        const cluster = small && gap <= 48 && !free.some(Boolean);
        // Columns: a small piece or a cluster of them sizes to its content (max-c); real content
        // shares the rest by its measured width (fr). With no fr column left, the column before the
        // widest gap absorbs the free space — that is what space-between looked like.
        const total = keep.reduce((s, [, a]) => s + (a ? a.w : 0), 0) || 1;
        const takes = (k: any) => !k.mobileOnly && absorbs[ks.indexOf(k)];
        const colWidths: any[] = keep.map(([, a, k]) => (!a || (!cluster && hugs(k) && !takes(k)) ? { unit: "max-c" } : { unit: "fr", value: Math.max(1, Math.round((a.w / total) * 24)) }));
        // A content-sized piece in a column that holds free space keeps its own width, at its edge.
        for (const [sp, , k] of keep) {
          if (!takes(k) || !hugs(k)) continue;
          const { relWidth, ...cfg } = sp.opts?.config || {};
          sp.opts = { ...(sp.opts || {}), config: { ...cfg, widthUnit: sp.opts?.config?.widthUnit === "px" ? "px" : "auto" } };
        }
        // Three or more pieces spread apart by equal wide gaps (space-between: logo · menu · icons):
        // every column keeps its measured share as fr, so each piece lands where the source has it.
        const spread = !cluster && keep.length >= 3 && gs.length >= 2 && Math.min(...gs) > 48 && colWidths.every((w) => w.unit === "max-c") && keep.every(([, a, k]) => a && !k.mobileOnly);
        if (spread) keep.forEach(([, a], i) => (colWidths[i] = { unit: "fr", value: Math.max(1, Math.round(a!.w)) }));
        else if (!cluster && colWidths.every((w) => w.unit === "max-c")) {
          let at = 0;
          let widest = -1;
          for (let i = 0; i < keep.length - 1; i++) {
            const g = keep[i + 1][2].x - (keep[i][2].x + keep[i][2].w);
            if (g > widest && !keep[i][2].mobileOnly && !keep[i + 1][2].mobileOnly) [widest, at] = [g, i];
          }
          colWidths[at] = { unit: "fr", value: 1 };
        }
        // In a content-sized column a piece sizes to its content: a text to its words (the factory
        // default is 230px), a group without its % share (a % of a max-content track shrinks the
        // box below its content, which then spills out of the row).
        keep.forEach(([k, , src], i) => {
          if (!(cluster || spread || colWidths[i].unit === "max-c")) return;
          // (On its own side of the cell, as its words were: where the row wraps on a phone the cell
          // is the whole line, and a content-sized text would otherwise centre in it.)
          const ta = src?.style?.textAlign;
          // (Only a row that sits at the left of its area: a centred cluster — a footer line — stays centred.)
          const side = ta === "center" || alignIn(span, area) !== "left" ? undefined : /right|end/.test(ta || "") ? ["right"] : ["left"];
          if (k.type === "text") k.opts = { ...k.opts, config: { ...(side && !k.opts.config?.constraintX ? { constraintX: side } : {}), ...(k.opts.config || {}), widthUnit: "auto" } };
          else if (k.opts?.config?.widthUnit === "%") {
            const { relWidth, ...cfg } = k.opts.config;
            k.opts = { ...k.opts, config: { ...cfg, widthUnit: "auto" } };
          }
        });
        const n2 = keep.length;
        if (n.slider && n.slider < n2) return carousel(n, c, keep.map(([k]) => k), ks, gap);
        // A slider shows `slider` cards per view: all of them are kept, wrapped that many per row.
        const view = n.slider ? Math.min(n2, n.slider) : n2;
        // Measured: the columns the source really shows at laptop/tablet/phone width.
        const measured: Record<string, number> = view < n2 ? { bp1: view, bp2: view } : {};
        for (const bp of ["bp2", "bp3", "bp4"]) {
          const v = n.key ? c.columns?.[bp]?.[n.key] : undefined;
          if (v) measured[bp] = Math.max(1, Math.min(view, v));
        }
        // A strip of small tiles (story circles, logos, swatches): each keeps its pixel size and the
        // strip wraps as many per line as fit, instead of one stretched tile per line on a phone.
        const tiles = !n.slider && ks.length >= 4 && ks.every((k: any) => k.w <= 120 && k.h <= 120 && (k.k === "box" || k.k === "image"));
        let scroll = false;
        if (tiles) {
          const tw = Math.max(...ks.map((k: any) => k.w));
          // The gap each breakpoint really uses (the row's responsive columnGap below); measured columns win.
          const bpGap: Record<string, number> = { bp2: gap, bp3: Math.min(gap, 24), bp4: Math.min(gap, 16) };
          for (const bp of ["bp2", "bp3", "bp4"]) measured[bp] ??= Math.max(1, Math.min(n2, Math.floor((PROBE_WIDTHS[bp] - 2 * GRID_MARGIN[bp] + bpGap[bp]) / (tw + bpGap[bp]))));
          // Not found on a phone (the source swaps in a scroller there) and it would stack three
          // lines deep or more: one swipeable line instead, like a story strip. No native setting
          // scrolls a container sideways → element-scoped CSS on tablet/phone only.
          if (!n.key || !c.columns?.bp4?.[n.key]) {
            if (Math.ceil(n2 / measured.bp4) >= 3) {
              measured.bp3 = measured.bp4 = n2;
              scroll = true;
              note(c, "CSS fallback (specials.custom_css): a strip of small tiles scrolls sideways on tablet/phone — no native container setting does");
            }
          }
          // Centred in its cell only where the strip wraps (a space-between logo row keeps its places on desktop).
          const centre = { bp2: { config: { constraintX: ["centerLeft"] } }, bp3: { config: { constraintX: ["centerLeft"] } }, bp4: { config: { constraintX: ["centerLeft"] } } };
          for (const [sp, , k] of keep) {
            if (!k) continue;
            const o = (sp.opts = { ...(sp.opts || {}), config: { ...(sp.opts?.config || {}), widthUnit: "px", relWidth: undefined }, style: { ...(sp.opts?.style || {}), width: k.w } });
            // "fill" would stretch the tile back to its cell (widthUnit %), undoing its pixel size.
            if (cluster) o.align = "center";
            else if (o.align === "fill") o.align = "left";
            if (!cluster) o.responsive = Object.fromEntries(Object.entries(centre).map(([bp, l]) => [bp, { ...(o.responsive?.[bp] || {}), config: { ...(o.responsive?.[bp]?.config || {}), ...l.config } }]));
          }
        }
        // Cards the source lines up past the row's right edge on tablet/phone (a swipe row there):
        // one sideways-scrolling line at those widths, each card at its measured size, instead of
        // one card per line (four cards stacked a phone screen tall each).
        const swipe = scroll ? [] : (["bp3", "bp4"] as const).filter((bp) => swipeAt(n, c, bp));
        for (const bp of swipe) {
          measured[bp] = n2;
          for (const [sp, , k] of keep) swipeCard(sp, k, c, bp);
        }
        if (swipe.length) note(c, "CSS fallback (specials.custom_css): cards that swipe sideways on tablet/phone — no native container setting scrolls a row");
        const scrollCss = scroll || swipe.includes("bp3") ? SCROLL_X : swipe.length ? SCROLL_X_PHONE : undefined;
        // Unmeasured small pieces stay one row only as far as they fit the screen, then wrap
        // (a strip of certificate logos would push a phone page sideways).
        const fit = (bp: string) => {
          let used = -Math.min(gap, 16);
          let k = 0;
          for (const x of ks) if ((used += x.w + Math.min(gap, 16)) <= PROBE_WIDTHS[bp] - 40) k++;
          return Math.max(1, Math.min(n2, k + (n2 - ks.length)));
        };
        let collapse: Record<string, number> | undefined = Object.keys(measured).length ? measured : small ? { bp3: fit("bp3"), bp4: fit("bp4") } : undefined;
        // A section heading with its tabs and "see all" link: on a phone the heading takes its own
        // line and the rest share the next one (not one line each), unless the phone was measured.
        const lead = keep.length >= 3 && keep[0][2]?.k === "text" && (keep[0][2].style?.fontSize || 0) >= 20 && keep.slice(1).every(([, , k]) => k && hugs(k)) && !(n.key && c.columns?.bp4?.[n.key]);
        // (Two per line below the heading: the phone may show a link of its own beside the tabs.)
        if (lead) collapse = { ...(collapse || {}), bp4: 2 };
        // Where the source keeps every piece on one line at a narrower width, the pieces share it as
        // measured there (a heading beside "see all": the desktop's free space no longer goes to the link).
        const colWidthsBp: Record<string, any[]> = {};
        const spanBp: Record<string, any> = {};
        if (!tiles)
          for (const bp of ["bp2", "bp3", "bp4"]) {
            if (swipe.includes(bp as any) || ((bp === "bp2" ? collapse?.bp2 ?? n2 : collapse?.[bp]) ?? 0) < n2) continue;
            // (The cell's own box only: a part inside it — an icon — is not the cell's width.)
            const vs = keep.map(([, , k]) => k && !k.mobileOnly && k.key && (c.view?.[bp]?.[k.key] as number[] | undefined));
            if (!vs.every((v) => v && v[2] > 0) || Math.max(...vs.map((v) => v![1])) >= Math.min(...vs.map((v) => v![1] + v![3]))) continue;
            if (!cluster) colWidthsBp[bp] = vs.map((v) => ({ unit: "fr", value: Math.max(1, Math.round(v![2])) }));
            // A line narrower than its row there (tabs centred under a heading): the row is as wide
            // as the line, placed where it sits — not spread over (fr) or packed left of (hug) the row.
            const rv = n.key && (c.view?.[bp]?.[n.key] as number[] | undefined);
            const l = Math.min(...vs.map((v) => v![0])), r = Math.max(...vs.map((v) => v![0] + v![2]));
            if (Array.isArray(rv) && rv[2] > 0 && r - l < rv[2] * 0.9) {
              const inL = l - rv[0], inR = rv[0] + rv[2] - r;
              spanBp[bp] = { widthUnit: "%", relWidth: +Math.min(100, (100 * (r - l + 2)) / rv[2]).toFixed(2), constraintX: Math.abs(inL - inR) <= 8 ? ["centerLeft"] : inL < inR ? ["left"] : ["right"] };
            }
          }
        // Small pieces hug their content; their row keeps its desktop share only on desktop.
        const rowShare = share(span, area);
        const bp = (g: number) => ({ ...((small || tiles) && rowShare ? { relWidth: 100 } : {}), ...(gap > g ? { columnGap: g } : {}) });
        // A desktop gutter (space-between can measure 100px+) shrinks on tablet/phone.
        let responsive: any = Object.keys(bp(24)).length ? { bp3: { config: bp(24) }, bp4: { config: bp(16) } } : undefined;
        for (const [b, cfg] of Object.entries(spanBp)) (responsive ??= {})[b] = { ...(responsive[b] || {}), config: { ...(responsive[b]?.config || {}), ...cfg } };
        // A full-width row whose pieces start in from its edges (a logo 48px from the bar's edge):
        // that inset is the row's side padding — 16px at most on tablet/phone.
        const inL = Math.round(left - n.x), inR = Math.round(n.x + n.w - right);
        // (Only edge to edge: in the centred content column the column's margin already is that inset.)
        const insetPad = c.bleed && !rowShare && inL > 4 && inR > 4 && Math.max(inL, inR) <= n.w * 0.2 ? { l: inL, r: inR } : undefined;
        return {
          type: "container", layout: "row", ...(insetPad ? { inset: insetPad } : {}), columnGap: gap, colWidths, ...(cluster ? { hug: true } : {}), ...(lead ? { lead: true } : {}), ...(collapse ? { collapse } : {}), ...(Object.keys(colWidthsBp).length ? { colWidthsBp } : {}),
          ...(rowH > 0 && rowH <= ROW_MIN_MAX ? { rowMin: rowH, rowMinBp: rowMinAt(n, c, rowH) } : {}),
          children: keep.map(([k]) => k), opts: {
            align: alignIn(span, area), config: rowShare, ...(scrollCss ? { specials: { custom_css: scrollCss } } : {}),
            ...(insetPad ? { style: { padding: `0px ${insetPad.r}px 0px ${insetPad.l}px` } } : {}),
            ...(responsive || insetPad ? { responsive: insetPad ? Object.fromEntries(["bp3", "bp4"].map((b) => [b, { ...(responsive?.[b] || {}), style: { padding: `0px ${Math.min(16, insetPad.r)}px 0px ${Math.min(16, insetPad.l)}px` } }])) : responsive } : {}),
          },
        };
      }
      const lr = labelRow(n);
      if (lr) return spec(lr, c, area);
      const grid = lineUp(n);
      if (grid) return spec(grid, c, area);
      // Insets of the stack's content from its box: padding (and offsets such as a vertically
      // centred caption on a banner). Small side insets and any top/bottom one are kept as padding;
      // a wide side inset is a narrower column, placed by alignment instead.
      const ks = withLists(n.kids || []);
      const geo = ks.some((k: any) => !k.mobileOnly) ? ks.filter((k: any) => !k.mobileOnly) : ks;
      const x0 = Math.min(...geo.map((k: any) => k.x));
      const x1 = Math.max(...geo.map((k: any) => k.x + k.w));
      const y0 = Math.min(...geo.map((k: any) => k.y));
      const y1 = Math.max(...geo.map((k: any) => k.y + k.h));
      const side = (v: number) => (v >= 4 && v <= 64 ? Math.round(v) : undefined);
      const end = (v: number) => (v >= 4 && v <= 160 ? Math.round(v) : undefined);
      const ins: any = { t: end(y0 - n.y), r: side(n.x + n.w - x1), b: end(n.y + n.h - y1), l: side(x0 - n.x) };
      const box = { x: n.x + (ins.l || 0), w: Math.max(1, n.w - (ins.l || 0) - (ins.r || 0)) };
      const kids = ks.map((k: any) => spec(k, c, k.mobileOnly ? undefined : box)).filter(Boolean);
      if (!kids.length) return null;
      if (kids.length === 1) return kids[0];
      const padded = Object.values(ins).some((v) => v);
      const css = (p: any) => `${p.t || 0}px ${p.r || 0}px ${p.b || 0}px ${p.l || 0}px`;
      // A stack the narrower widths lay out on one line (a list of collections → a tab strip):
      // a row that is one column on desktop and every piece side by side where measured so.
      const flip = kids.length === ks.length && !ks.some((k: any) => k.mobileOnly) ? lineAt(ks, c) : undefined;
      if (flip)
        return { type: "container", layout: "row", hug: true, columnGap: flip.gap, rowGap: Math.min(n.gap ?? 16, 160), collapse: flip.collapse, children: kids, ...(padded ? { opts: { style: { padding: css(ins) } } } : {}) };
      const gaps = kids.length === ks.length ? hiddenGaps(ks, c, Math.min(n.gap ?? 16, 160)) : undefined;
      const opts = { ...(padded ? { style: { padding: css(ins) } } : {}), ...(gaps ? { responsive: gaps } : {}) };
      return { type: "container", rowGap: Math.min(n.gap ?? 16, 160), autoRows: true, children: kids, ...(padded ? { pad: ins } : {}), ...(Object.keys(opts).length ? { opts } : {}) };
    }
    default:
      note(c, `unmapped ${n.k}`);
      return null;
  }
}

/** A stack whose pieces some width hides (display:none) keeps their empty grid rows there, and
 *  every gap between them: the gap there is what the shown pieces leave, spread over all the gaps
 *  (none when one piece shows). */
function hiddenGaps(ks: any[], c: Ctx, base: number): Record<string, any> | undefined {
  const out: Record<string, any> = {};
  for (const bp of VIEW_BPS) {
    const vw = c.view?.[bp] || {};
    const vs = ks.map((k) => (k.key ? vw[k.key] : undefined));
    const shown = vs.filter((v) => Array.isArray(v) && v[3] > 0) as number[][];
    // (Layers cascade: a width that shows them all again takes the gap back.)
    if (!vs.some((v) => v === 0) || shown.length !== vs.filter((v) => v !== 0).length) {
      if (Object.keys(out).length) out[bp] = { config: { rowGap: base } };
      continue;
    }
    const free = shown.length < 2 ? 0 : shown[shown.length - 1][1] + shown[shown.length - 1][3] - shown[0][1] - shown.reduce((t, v) => t + v[3], 0);
    out[bp] = { config: { rowGap: Math.max(0, Math.min(160, Math.round(free / (ks.length - 1)))) } };
  }
  return Object.keys(out).length ? out : undefined;
}

/** The pieces of a stack, measured side by side on one line (same top, left to right, within
 *  the screen) at some narrower width: how many per line at each width (1 = stacked) and the gap. */
function lineAt(ks: any[], c: Ctx): { collapse: Record<string, number>; gap: number } | undefined {
  const collapse: Record<string, number> = { bp1: 1 };
  let gap: number | undefined;
  let prev = 1;
  for (const bp of VIEW_BPS) {
    const vw = c.view?.[bp] || {};
    const vs = ks.map((k) => (k.key && vw[k.key] === 0 ? 0 : parts(k).map((p) => p.key && vw[p.key]).find(Array.isArray))) as any[];
    const shown = vs.filter((v) => v !== 0);
    if (vs.some((v) => v === undefined) || shown.length < 2) {
      collapse[bp] = prev;
      continue;
    }
    const one = shown.every((v, i) => v[2] > 0 && Math.abs(v[1] - shown[0][1]) <= 4 && v[0] + v[2] <= PROBE_WIDTHS[bp] * 1.1 && (i === 0 || v[0] >= shown[i - 1][0] + shown[i - 1][2] - 1));
    prev = collapse[bp] = one ? ks.length : 1;
    if (one) gap ??= Math.max(0, Math.min(...shown.slice(1).map((v, i) => v[0] - (shown[i][0] + shown[i][2]))));
  }
  return gap === undefined ? undefined : { collapse, gap: Math.min(gap, 80) };
}

/** A band's top/bottom space at bp as measured there: from its edge to its content's first/last
 *  edge (every measured part), plus the gap to the band above/below when that gap is this band's. */
function bandPads(srcs: any[], si: number, geo: any[], c: Ctx, bp: string, withAbove: boolean, withBelow: boolean): { t: number; b: number } | undefined {
  const vw = c.view?.[bp] || {};
  const at = (s: any) => (s?.key && Array.isArray(vw[s.key]) && vw[s.key][3] > 0 ? (vw[s.key] as number[]) : undefined);
  const sv = at(srcs[si]);
  if (!sv) return undefined;
  const vs = geo.flatMap(parts).map((p: any) => p.key && vw[p.key]).filter((v: any) => Array.isArray(v) && v[3] > 0 && v[2] > 0) as number[][];
  if (!vs.length) return undefined;
  const top = Math.min(...vs.map((v) => v[1])), bot = Math.max(...vs.map((v) => v[1] + v[3]));
  const gap = (a: any, b: any) => (a && b ? Math.max(0, Math.min(200, b[1] - (a[1] + a[3]))) : 0);
  return {
    t: Math.max(0, top - sv[1]) + (withAbove ? gap(at(srcs[si - 1]), sv) : 0),
    b: Math.max(0, sv[1] + sv[3] - bot) + (withBelow ? gap(sv, at(srcs[si + 1])) : 0),
  };
}

/** A multi-card slider → the builder's carousel (a track of cards that slides by arrows/swipe):
 *  every card kept, each `relSlideWidth` % of the window wide per breakpoint as measured, so the
 *  same number of cards shows on desktop, tablet and phone. */
/** Tablet/phone (the builder's bp3/bp4, ≤992px): the row scrolls sideways instead of widening the page. */
const SCROLL_X = "@media (max-width: 992px) {\noverflow-x: auto;\nscrollbar-width: none;\n}";
const SCROLL_X_PHONE = "@media (max-width: 640px) {\noverflow-x: auto;\nscrollbar-width: none;\n}";

/** At bp the row's children (measured there) sit on one line and some start past its right edge. */
function swipeAt(n: any, c: Ctx, bp: string): boolean {
  const vw = c.view?.[bp] || {};
  const row = n.key && vw?.[n.key];
  if (!Array.isArray(row)) return false;
  // Each child's own box there (a wrapper the capture folded away leaves only a deeper key).
  const kids = (n.kids || []).map((k: any) => parts(k).map((p) => p.key && vw[p.key]).find(Array.isArray)).filter(Boolean) as number[][];
  if (kids.length < 2) return false;
  const top = Math.min(...kids.map((v) => v[1]));
  // (Past the row's edge, or past the screen's: the row may be the whole scrolled track; a tab
  // strip that runs off the screen scrolls there too, as does any row wider than the screen.)
  const edge = Math.min(row[0] + row[2], PROBE_WIDTHS[bp]);
  return kids.every((v) => Math.abs(v[1] - top) <= 4) && (kids.some((v) => v[0] >= edge - 2) || ((kids.length >= 3 || row[0] + row[2] > PROBE_WIDTHS[bp] + 2) && kids.some((v) => v[0] + v[2] > PROBE_WIDTHS[bp] + 2)));
}
/** A swiped card at bp: its measured width (px), and its fixed heights scaled to its measured height. */
function swipeCard(sp: any, k: any, c: Ctx, bp: string) {
  const vw = c.view?.[bp] || {};
  const v = parts(k).map((p) => p.key && vw[p.key]).find(Array.isArray) as number[] | undefined;
  if (!v || !(v[2] > 0)) return;
  // Copy on write: a layer can be a shared constant (WRAP_SMALL).
  const at = (o: any, l: any) => {
    const rs = (o.responsive = { ...(o.responsive || {}) });
    const r = (rs[bp] = { ...(rs[bp] || {}) });
    if (l.style) r.style = { ...(r.style || {}), ...l.style };
    if (l.config) r.config = { ...(r.config || {}), ...l.config };
  };
  sp.opts ??= {};
  // (Pinned to the left edge: a left+right stretch ignores the width.)
  at(sp.opts, { style: { width: v[2] }, config: { widthUnit: "px", relWidth: undefined, constraintX: ["left"] } });
  // The card's own measured height when it has a key; a group of stacked cards shares the tallest's.
  const f = (k.key && Array.isArray(vw[k.key]) ? vw[k.key][3] : v[3]) / Math.max(1, k.h);
  const walk = (s: any) => {
    if (!s) return;
    // (Pictures only: a caption pill keeps the height its words need.)
    const pic = s.type === "image" || /url\(/.test(String(s.opts?.style?.background || s.opts?.style?.backgroundImage || ""));
    if (pic && typeof s.opts?.style?.height === "number") at(s.opts, { style: { height: Math.round(s.opts.style.height * f) } });
    (s.children || []).forEach(walk);
  };
  walk(sp);
}

function carousel(n: any, c: Ctx, children: any[], ks: any[], gap: number) {
  const ws = ks.map((k: any) => k.w).sort((a: number, b: number) => a - b);
  const cw = ws[ws.length >> 1];
  const pct = (v: number) => Math.max(5, Math.min(100, +v.toFixed(2)));
  const desk = pct(n.clipW ? (cw / n.clipW) * 100 : 100 / n.slider);
  const responsive: any = {};
  let prev = desk;
  for (const bp of ["bp2", "bp3", "bp4"]) {
    // Not probed (a snapshot from get_clone_script): ~3 cards on a tablet, ~2 on a phone. Nor when the
    // probe says a narrower screen shows far more cards at once than a wider one (every card squeezed
    // into the view, or the path names another element there): taken as is, each card would be a
    // sliver a few px wide with its text one letter per line.
    const guess = ({ bp3: [Math.max(prev, 31), Math.min(gap, 16)], bp4: [Math.max(prev, 45), Math.min(gap, 12)] } as Record<string, [number, number]>)[bp];
    const probed = n.key && c.slides?.[bp]?.[n.key];
    const m = probed && probed[0] >= prev * 0.75 ? probed : guess;
    if (!m) continue;
    prev = pct(m[0]);
    responsive[bp] = { config: { relSlideWidth: prev, columnGap: Math.min(m[1], 120) } };
  }
  note(c, "slider → native carousel (every card kept, cards per view as measured; arrows + swipe)");
  return {
    type: "carousel", columnGap: gap, children,
    opts: {
      width: n.w, height: n.h, align: "fill",
      config: { slideItems: children.length, slideWidth: cw, slideWidthUnit: "%", relSlideWidth: desk, columnGap: gap },
      specials: { type: "controls", autoplay: "off", arrowColor: "rgba(0, 0, 0, 0.75)" },
      responsive,
    },
  };
}

/** The section grid's side margins per breakpoint (genGridByBp: 10px laptop, 5px tablet/phone)
 *  would put content 5px from the edge where the source keeps a centred max-width container or
 *  side padding. Each full-width child of a section takes the measured content share of the
 *  width at that breakpoint, centred — so 1000–1319px desktops/laptops look like the source. */
const GRID_MARGIN: Record<string, number> = { bp2: 10, bp3: 5, bp4: 5 };
function inset(children: any[], key: string | undefined, insets?: Record<string, Record<string, [number, number]>>) {
  if (!key || !insets) return;
  const per: Record<string, any> = {};
  for (const [bp, W] of Object.entries(PROBE_WIDTHS)) {
    const m = insets[bp]?.[key];
    if (!m) continue;
    const [l, r] = m;
    const cell = W - 2 * GRID_MARGIN[bp];
    const wide = (l > GRID_MARGIN[bp] + 8 || r > GRID_MARGIN[bp] + 8) && Math.abs(l - r) <= 24;
    per[bp] = wide
      ? { widthUnit: "%", relWidth: Math.max(50, Math.min(100, +(((W - l - r) / cell) * 100).toFixed(2))), constraintX: ["centerLeft"] }
      : { widthUnit: "%", relWidth: 100, constraintX: ["left", "right"] };
  }
  if (!Object.values(per).some((p) => p.relWidth < 100)) return;
  for (const ch of children) {
    if (ch.bleed) continue; // edge to edge: the content column's measured share is not its width
    const o = (ch.opts = ch.opts || {});
    // Only what fills the column: a block that already keeps its own share is placed by it.
    if (o.config?.relWidth != null || (o.align && o.align !== "fill")) continue;
    const rs = (o.responsive = { ...(o.responsive || {}) });
    for (const [bp, cfg] of Object.entries(per)) rs[bp] = { ...(rs[bp] || {}), config: { ...(rs[bp]?.config || {}), ...cfg } };
  }
}

/** Elements hidden at 1440 but shown at tablet/phone width (probes[bp].extra: a burger, a mobile
 *  banner) go into the desktop tree under their nearest captured ancestor, where the phone shows
 *  them among its kids, flagged `mobileOnly` (hidden on desktop). Returns how many. */
function mobileOnly(sections: any[], pr: Record<string, any>, c: Ctx): number {
  const found = new Map<string, { n: any; at: string[] }>();
  for (const bp of ["bp3", "bp4"])
    for (const [key, n] of Object.entries(pr[bp]?.extra || {})) {
      const e = found.get(key);
      if (e) (e.at.push(bp), bp === "bp4" && (e.n = n));
      else found.set(key, { n, at: [bp] });
    }
  if (!found.size) return 0;
  const hosts: [string, any][] = [];
  const visit = (n: any) => {
    if (!n || typeof n !== "object") return;
    if (n.key && (n.k === "section" || n.k === "group" || n.k === "box")) hosts.push([n.key, n]);
    for (const k of [n.content, n.body, ...(n.kids || [])]) visit(k);
  };
  sections.forEach(visit);
  const pos = (n: any, i: number) => {
    const v = c.view?.bp4?.[n.key];
    return Array.isArray(v) ? v[i] : undefined;
  };
  let count = 0;
  for (const [key, { n, at }] of found) {
    const host = hosts.filter(([k]) => key.startsWith(`${k}/`)).sort((a, b) => b[0].length - a[0].length)[0]?.[1];
    n.mobileOnly = at;
    // A band of its own (no captured ancestor: a phone-only footer beside the desktop one): a
    // section of its own, between the bands the phone shows above and below it.
    if (!host) {
      const prev = sections.filter((s) => !s.mobileOnly && (pos(s, 1) ?? Infinity) < n.y).pop() || sections[0];
      const i = prev ? sections.indexOf(prev) + 1 : 0;
      // (Painted like the band beside it in the same wrapper: a dark footer's colour is the wrapper's.)
      const up = key.slice(0, key.lastIndexOf("/"));
      const st = prev?.key?.startsWith(`${up}/`) ? prev.style || {} : {};
      const style = st.bg || st.gradient ? { ...(st.bg ? { bg: st.bg } : {}), ...(st.gradient ? { gradient: st.gradient } : {}) } : {};
      sections.splice(i, 0, { k: "section", x: 0, y: prev ? prev.y + prev.h : 0, w: c.W, h: 0, style, pad: {}, content: n, mobileOnly: at });
      count++;
      continue;
    }
    // Into a group: a box/section holding one node gets a column around it first.
    const slot = host.k === "group" ? host : host.content?.k === "group" ? host.content : null;
    const g = slot || (host.content = { k: "group", dir: "col", gap: 0, x: host.x, y: host.y, w: host.w, h: host.h, kids: host.content ? [host.content] : [] });
    const axis = g.dir === "row" ? 0 : 1;
    const me = axis ? n.y : n.x;
    const i = g.kids.findIndex((k: any) => !k.mobileOnly && (pos(k, axis) ?? -Infinity) > me);
    g.kids.splice(i < 0 ? g.kids.length : i, 0, n);
    count++;
  }
  return count;
}

/** A captured page → { sections } built with the builder's own layout helpers. */
/** Spans the whole viewport in the source and paints it there (a banner picture, a coloured bar,
 *  side-by-side pictures): the clone runs it edge to edge too, not inside the centred content column. */
export const edgeToEdge = (n: any, W: number) =>
  !!n && n.w >= W - 16 && parts(n).some((p) => (p.k === "image" || painted(p.style)) && p.w >= W * 0.3);

export function snapshotToSource(snap: any, opts: { skipChrome?: boolean } = {}) {
  // Per-width passes: snap.probes[bp] (PROBE_SCRIPT) — or the older split columns/slides/insets.
  const pr: Record<string, any> = snap?.probes || {};
  const per = (f: string) => (Object.keys(pr).length ? Object.fromEntries(Object.entries(pr).map(([bp, r]) => [bp, r?.[f] || {}])) : undefined);
  const insets = snap?.insets || per("insets");
  const c: Ctx = { pageBg: snap?.pageBg, columns: snap?.columns || per("columns"), slides: snap?.slides || per("slides"), view: per("view"), notes: {}, text: 0, fonts: {}, images: [], W: snap?.viewport?.w || 1440 };
  c.fontMap = {};
  for (const [f, m] of Object.entries(snap?.fontMetrics || {})) {
    const g = RENDER_GOOGLE_FONTS.has(f) ? undefined : closestGoogleFont(m as number[]);
    if (g) {
      c.fontMap[f] = g;
      c.notes[`font "${f}" isn't a Google Font the store loads → "${g}", the closest in letter width and height`] = 1;
    }
  }
  let host = "", page = "";
  try { ({ host, pathname: page } = snap?.url ? new URL(snap.url) : { host: "", pathname: "" }); host = host.replace(/^www\./, ""); } catch {}
  let moved = 0;
  // The page and what only a narrower width shows (probes[bp].extra, merged in by mobileOnly below).
  for (const n of [...(snap?.sections || []), ...Object.values(pr).flatMap((r: any) => Object.values(r?.extra || {}))]) moved += tagLinks(n, host, page);
  if (moved) note(c, `${moved} link(s) to the source site now open this store's own routes (/products/<slug>, /categories/<slug>, /blog/post/<slug>, /<page-slug>): they work once those products, categories, posts and pages exist here — give cloned pages the same slugs`);
  const extras = mobileOnly(snap?.sections || [], pr, c);
  if (extras) note(c, `${extras} element(s) shown only on tablet/phone (hidden on desktop) kept, hidden on desktop`);
  const white = (col?: string) => !col || /^rgba?\(255, 255, 255(, 1)?\)$/.test(col);
  const sections: any[] = [];
  const roles: string[] = [];
  // Where each built section sits on the source (desktop px): section-shots pictures them.
  const bands: { y: number; h: number; label: string }[] = [];
  const chrome: Record<string, any> = {};
  // Space between two sections (a margin in the source) is padding in the builder: the plain
  // section of the two takes it — the one above at its bottom, else the one below at its top —
  // so a coloured band never paints the page's white gap.
  const srcs: any[] = snap?.sections || [];
  const own = (x: any) => {
    const st = x?.style || {};
    return !!(st.bgImage || st.gradient || st.border || st.shadow || (painted({ bg: st.bg }) && st.bg !== c.pageBg && !(white(st.bg) && white(c.pageBg))));
  };
  const gapTop = srcs.map(() => 0), gapBot = srcs.map(() => 0);
  srcs.forEach((x, i) => {
    // (Between the bands the desktop shows: a phone-only band takes no desktop gap.)
    let j = i - 1;
    while (j >= 0 && srcs[j].mobileOnly) j--;
    const g = j >= 0 && !x.mobileOnly ? Math.round(x.y - (srcs[j].y + srcs[j].h)) : 0;
    if (g < 4 || g > 200) return;
    if (!own(srcs[j]) || own(x)) gapBot[j] += g; else gapTop[i] += g;
  });
  for (let si = 0; si < srcs.length; si++) {
    let s = srcs[si];
    // A painted card narrower than the page (a rounded grey panel with margins): the section stays
    // plain and full width, the card is a box inside it with the paint, corners and padding.
    if (own(s) && s.x >= 8 && s.x + s.w <= c.W - 8 && s.content)
      s = { ...s, x: 0, w: c.W, style: {}, pad: {}, content: { k: "box", frame: true, x: s.x, y: s.y, w: s.w, h: s.h, style: s.style, pad: s.pad, content: s.content } };
    const chromeRole = s.role === "header" || s.role === "footer" || s.role === "nav" ? s.role : "";
    if (opts.skipChrome && chromeRole) note(c, `${s.role} left out of the page (returned in chrome for a global header/footer)`);
    // A group that took the section's own frame sits inside its padding (the section pads it with
    // spacer rows): measured with the padding, its row would be taller by it.
    let content = s.content?.k === "group" && s.content.y === s.y && s.content.h === s.h && (s.pad?.t || s.pad?.b)
      ? { ...s.content, y: s.y + (s.pad.t || 0), h: Math.max(1, s.h - (s.pad.t || 0) - (s.pad.b || 0)) }
      : s.content;
    // The section's children: a column group stacks; anything else is one child.
    content = tuck(content);
    const grid = lineUp(content);
    const childNodes = grid ? [grid] : content?.k === "group" && content.dir === "col" ? withLists(content.kids) : content ? [content] : [];
    const children = childNodes.map((n: any) => {
      c.bleed = edgeToEdge(n, c.W);
      const sp = spec(n, c, n.mobileOnly ? undefined : n.frame ? { x: n.x, w: n.w } : inner(s));
      const out = sp && c.bleed ? { ...sp, bleed: true } : sp;
      c.bleed = false;
      return out;
    }).filter(Boolean);
    inset(children, s.key, insets);
    const pad = s.pad || {};
    const geo = childNodes.filter((n: any) => !n.mobileOnly);
    const firstY = geo.length ? Math.min(...geo.map((n: any) => n.y)) : s.y;
    const lastY = geo.length ? Math.max(...geo.map((n: any) => n.y + n.h)) : s.y + s.h;
    const clampPad = (v: number) => Math.max(0, Math.min(200, Math.round(v)));
    const padTop = clampPad((geo.length ? firstY - s.y : pad.t || 0) + gapTop[si]);
    const padBottom = clampPad((geo.length ? s.y + s.h - lastY : pad.b || 0) + gapBot[si]);
    // A section with no paint of its own shows the source page's background (dark sites).
    const st = s.style?.bg || s.style?.bgImage || s.style?.gradient || white(c.pageBg) ? s.style : { ...s.style, bg: c.pageBg };
    const layers = viewLayers({ k: "section", key: s.key, mobileOnly: s.mobileOnly }, c);
    const section = buildSection(children, {
      ...(Object.keys(layers).length ? { responsive: layers } : {}),
      style: bgStyle(st, white(c.pageBg) ? undefined : c.pageBg),
      padTop,
      padBottom,
      rowGap: content?.k === "group" && content.dir === "col" ? Math.min(content.gap ?? 16, 160) : undefined,
      autoRows: true,
    });
    // A phone-only band: hidden on desktop (its responsive layers show it where it shows).
    if (s.mobileOnly && section.runtime) section.runtime.config = { ...(section.runtime.config || {}), isHidden: true };
    // Desktop spacing is roomier than a phone's: the spacer rows take the space the source measured
    // there (its content's first/last edge in the band, plus the gap to the next band); unmeasured,
    // they shrink to ¾ on tablet, ½ on phone.
    const rows = section.runtime?.config?.rows;
    const spacers = [padTop > 0 ? 0 : -1, padBottom > 0 ? (rows?.length ?? 0) - 1 : -1].filter((i) => i >= 0);
    if (Array.isArray(rows) && spacers.length) {
      const rs = (section.runtime.responsive = { ...(section.runtime.responsive || {}) });
      for (const [bp, f] of [["bp2", 1], ["bp3", 0.75], ["bp4", 0.5]] as const) {
        const m = bandPads(srcs, si, geo, c, bp, gapTop[si] > 0, gapBot[si] > 0);
        if (!m && (bp === "bp2" || Math.max(padTop, padBottom) <= 24)) continue;
        const at = (i: number) => (m ? clampPad(i === 0 ? m.t : m.b) : Math.round(rows[i].min.absValue * f));
        const scaled = rows.map((r: any, i: number) => (spacers.includes(i) ? { ...r, min: { ...r.min, absValue: at(i) } } : r));
        rs[bp] = { ...(rs[bp] || {}), config: { ...(rs[bp]?.config || {}), rows: scaled } };
      }
    }
    // The gap between the band's stacked blocks as measured there (the median of neighbours').
    const baseGap = section.runtime?.config?.rowGap;
    if (typeof baseGap === "number" && geo.length >= 2)
      for (const bp of ["bp2", "bp3", "bp4"]) {
        const vw = c.view?.[bp] || {};
        const vs = geo.map((n: any) => parts(n).map((p: any) => p.key && vw[p.key]).find((v: any) => Array.isArray(v) && v[3] > 0)).filter(Boolean).sort((a: any, b: any) => a[1] - b[1]);
        if (vs.length !== geo.length) continue;
        const gs = vs.slice(1).map((v: any, i: number) => v[1] - (vs[i][1] + vs[i][3])).filter((g: number) => g >= 0).sort((a: number, b: number) => a - b);
        if (gs.length < geo.length - 1) continue;
        const g = Math.min(160, Math.round(gs[Math.floor(gs.length / 2)]));
        if (Math.abs(g - baseGap) <= 4) continue;
        const rs = (section.runtime.responsive = { ...(section.runtime.responsive || {}) });
        rs[bp] = { ...(rs[bp] || {}), config: { ...(rs[bp]?.config || {}), rowGap: g } };
      }
    // A header pinned to the top in the source: the section's own sticky position (native setting).
    if (s.sticky && s.y <= 8 && !sections.some((x: any) => x.runtime?.config?.position === "sticky")) {
      section.runtime.config = { ...(section.runtime.config || {}), position: "sticky", stickyPosition: "autotop", stickyTop: 0 };
      note(c, "sticky header → the section's own sticky position (autotop)");
    } else if (s.sticky) note(c, "sticky/fixed bar below the top captured as a normal section — set it sticky in the editor if needed");
    // The header, nav bar and footer, built either way: the site's global ones are made from them.
    if (chromeRole && !chrome[chromeRole]) chrome[chromeRole] = section;
    if (opts.skipChrome && chromeRole) continue;
    sections.push(section);
    roles.push(s.role || "content");
    if (!srcs[si].mobileOnly) bands.push({ y: srcs[si].y, h: srcs[si].h, label: `#${sections.length} ${s.role || "content"}` });
  }
  // Every picture the source points at (src, background url(…) in any layer): rehost_images uploads them.
  c.images = imageRefs({ sections: [...sections, ...Object.values(chrome)] });
  for (const [k, n] of Object.entries(snap?.skipped || {})) c.notes[`skipped: ${k}`] = n as number;
  // Base: the text a visitor sees, minus the slides deliberately left out (noted above).
  const base = (snap?.textTotal || 0) - (snap?.offscreenText || 0);
  const coverage = base > 0 ? Math.min(100, Math.round((c.text / base) * 100)) : undefined;
  if (snap?.offscreenText) c.notes[`left-out slides held ${snap.offscreenText} characters of text (not counted in text_coverage_pct)`] = 1;
  const fonts = [...new Set(Object.entries(c.fonts).sort((a, b) => b[1] - a[1]).map(([f]) => c.fontMap?.[f] || f))].slice(0, 4);
  return {
    source: { sections },
    roles,
    bands,
    chrome,
    slug: pageSlug(page),
    stats: { sections: sections.length, text_coverage_pct: coverage, images: c.images.length },
    fonts,
    images: c.images,
    notes: Object.entries(c.notes).map(([k, n]) => `${k}${n > 1 ? ` ×${n}` : ""}`),
  };
}
