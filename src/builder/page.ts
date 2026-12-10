// Page-level helpers: skeleton, grid composition, id hygiene, and validation.
//
// A BuilderX page source is `{ sections: [ <section node>, ... ] }`. Sections lay out
// their children in a CSS grid driven by runtime.config (grid / columns / rows) and each
// child's runtime.config (columnStart/End, rowStart/End, constraintX/Y). The helpers here
// produce that structure the same way the builder does, so generated pages render.

import { blockedImageHost, checkElementKeys, checkParent, collapseByCode, countByCode, formatFinding, FORM_FIELDS, suggestType, withCode, type Finding } from "./element-schema.js";
import { buildElement, isKnownType, ELEMENT_TYPES } from "./catalog.js";
import { randomString } from "./factory.js";
import { validateEvents, normalizeEvents, type EventContext } from "./events.js";
import { validateBindings, normalizeBindings, BINDING_DATASETS } from "./bindings.js";
import { OBSERVED } from "./attributes.js";
import { NODE_CODE_BUDGET, PRICE } from "./native-first.js";
import { checkShape, contentRow, editorTrackIssue, GRID_TYPES, layoutProblems, trackProblem } from "./shape.js";
import {
  BREAKPOINTS,
  BREAKPOINT_KEYS,
  STYLE_ASYNC,
  CONFIG_ASYNC,
  genGridByBp,
  SECTION_CONTENT_COL_START,
  SECTION_CONTENT_COL_END,
} from "./grid.js";

const clone = (o: any) => structuredClone(o);

/** Parse a CSS px length ("52px") or a bare number (52) → number, else null. */
function pxToNum(v: any): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const m = /^(-?\d+(?:\.\d+)?)px$/.exec(String(v ?? "").trim());
  return m ? parseFloat(m[1]) : null;
}

/** AUTO-RESPONSIVE down-scaling per breakpoint. Headings/large text and very tall media
 *  keep their desktop size on phones unless the author hand-writes a responsive diff —
 *  which makes generated pages look broken on mobile. These factors shrink oversized
 *  typography (and tall images) on tablet/mobile by DEFAULT. Applied only when the author
 *  did NOT already override the property at this breakpoint (resolved value === base). */
const AUTO_FONT_FACTOR: Record<string, number> = { bp1: 1, bp2: 1, bp3: 0.86, bp4: 0.72 };
const AUTO_IMG_HEIGHT_FACTOR: Record<string, number> = { bp1: 1, bp2: 1, bp3: 0.82, bp4: 0.58 };

/** Mutate a resolved per-breakpoint `style` in place: shrink big fonts (≥22px) and tall
 *  images (>320px) for smaller breakpoints. `baseStyle` is the bp1/authored style — we only
 *  auto-scale a property the author left untouched at this bp (resolved === base). */
function applyAutoResponsive(node: any, bp: string, baseStyle: any, style: any) {
  const ff = AUTO_FONT_FACTOR[bp];
  if (ff != null && ff < 1) {
    const baseF = pxToNum(baseStyle.fontSize);
    const curF = pxToNum(style.fontSize);
    if (baseF != null && curF != null && curF === baseF && baseF >= 22) {
      style.fontSize = Math.max(15, Math.round(baseF * ff)) + "px";
    }
  }
  const hf = AUTO_IMG_HEIGHT_FACTOR[bp];
  if (hf != null && hf < 1 && (node.type === "image" || node.type === "image-dataset")) {
    const baseH = pxToNum(baseStyle.height);
    const curH = pxToNum(style.height);
    if (baseH != null && curH != null && curH === baseH && baseH > 320) {
      const nh = Math.round(baseH * hf);
      style.height = typeof baseStyle.height === "number" ? nh : nh + "px";
    }
  }
}

/** Walk every node in a source tree (depth-first). Return false from fn to stop. */
export function walk(source: any, fn: (node: any) => any) {
  const sections = source && Array.isArray(source.sections) ? source.sections : [];
  const visit = (node: any) => {
    if (!node) return true;
    if (fn(node) === false) return false;
    // Not `|| []`: a non-array children (an object, a string) must not crash the validator itself.
    for (const child of Array.isArray(node.children) ? node.children : []) {
      if (visit(child) === false) return false;
    }
    return true;
  };
  for (const s of sections) {
    if (visit(s) === false) return;
  }
}

/** Empty but valid page source. */
export function newPageSkeleton(): { sections: any[] } {
  return { sections: [] };
}

/** The id prefix the factory itself gives a type (TEXT-, PAYPAL-BTN-…): the editor recognises
 *  some elements by id prefix, so re-ided nodes must keep the factory's, not type.toUpperCase(). */
const prefixCache = new Map<string, string>();
const typePrefix = (type: string): string => {
  if (!prefixCache.has(type)) {
    // Two fresh ids share exactly the factory's fixed part: some factories add "-" before the
    // random suffix (TEXT-x1y2…), some don't (INPUT-NUMBERx1y2…), one has none (PD-IMG-CAROUSEL-).
    let p = "";
    try {
      const a = String(buildElement(type).id || ""), b = String(buildElement(type).id || "");
      p = a === b ? a : a.slice(0, a.length - 8);
    } catch { /* unknown type */ }
    prefixCache.set(type, p.replace(/-+$/, "") || type.toUpperCase());
  }
  return prefixCache.get(type)!;
};

/** Re-id every node in a subtree so a cloned/template node can't collide with existing ids. */
export function reassignIds(node: any) {
  if (!node || typeof node !== "object") return node;
  if (node.type) node.id = `${typePrefix(node.type)}-${randomString(8)}`;
  for (const child of node.children || []) reassignIds(child);
  return node;
}

interface StackOpts {
  /** Number of grid columns the container declares (default 1). */
  gridCols?: number;
  /** Column unit objects for the container grid (default single fr). */
  columns?: any[];
  /** 1-based grid line where each child starts horizontally (default 1). */
  contentColStart?: number;
  /** 1-based grid line where each child ends horizontally (default 2). */
  contentColEnd?: number;
  /** Vertical gap (px) between stacked children (default 16). */
  rowGap?: number;
  /** Rows sized by their content ("auto") instead of a px minimum from each child's height —
   *  no gaps when a child renders shorter than the height it was measured at (fonts, mobile). */
  autoRows?: boolean;
}

/**
 * Lay children out vertically inside a section/container — one grid row per child,
 * top-to-bottom — the same shape the builder emits. Values are written to `runtime`;
 * finalizeForRender() later expands `runtime` into the per-breakpoint keys the
 * storefront actually reads (bp1..bp4).
 */
/**
 * Element types that must FILL their grid cell's width to lay out correctly — the
 * storefront renderer turns a single-value `constraintX` ("centerLeft") into
 * `justify-self: center`, which shrinks the element to its content width. For repeaters
 * (a grid-product then computes `repeat(auto-fit, minmax(min, 1fr))` against that width)
 * that collapses the whole grid to ONE column. Giving them `["left","right"]` makes the
 * renderer emit `justify-self: stretch` so they span the full content column.
 */
/** A live list's per-row (or per-view) count key: its config.responsive string is kept for it. */
const LIST_COUNT: Record<string, string> = {
  "grid-product": "columns", "slider-product": "item_show", "grid-category": "columns",
  "slider-category": "columns", "post-list": "posts_per_row", "slider-post": "posts_per_row",
};
const FILL_WIDTH_TYPES = new Set([
  "grid-product", "slider-product", "cart-items", "order-items", "post-list",
  "grid-category", "grid-blog", "product-gallery", "product-image-carousel",
  "custom-layout", "layout-dataset", "form",
]);

/**
 * Default horizontal constraint for a child in its grid cell. THE ALIGNMENT RULE:
 * an element that FILLS its cell width (widthUnit "%", relWidth 100 — the default for
 * text/image/container/repeaters) must STRETCH (`["left","right"]` → justify-self:stretch),
 * NOT centre. The old default `["centerLeft"]` (justify-self:center) snapped such elements
 * to their content width and floated them — so sibling columns/cards/images did NOT line up
 * (the "cắn left-top / không thẳng hàng" bug). Stretch makes every full-width child span its
 * cell edge-to-edge, so its OWN textAlign / inner stacking controls layout and rows align.
 * Only a genuinely CONTENT-WIDTH element (widthUnit "auto", e.g. a button) gets a point
 * constraint, defaulting to centre. An explicit constraintX (e.g. set by opts.align) always wins.
 */
function defaultConstraintX(child: any): string[] {
  const cfg = (child.runtime && child.runtime.config) || {};
  if (cfg.constraintX) return cfg.constraintX; // explicit / from opts.align
  if (FILL_WIDTH_TYPES.has(child.type)) return ["left", "right"];
  // Content-sized elements (a button opts into widthUnit:"auto") centre by default; everything
  // else fills its cell, so it must stretch to line up with its neighbours.
  if (cfg.widthUnit === "auto") return ["centerLeft"];
  return ["left", "right"];
}

export function stackChildren(container: any, children: any[], opts: StackOpts = {}) {
  const gridCols = opts.gridCols || 1;
  const colStart = opts.contentColStart || 1;
  const colEnd = opts.contentColEnd || 2;

  const rows = children.map((child: any) => {
    if (opts.autoRows) return contentRow(); // the editor's auto row (it has no bare "auto" row)
    const h = (child.runtime && child.runtime.style && child.runtime.style.height) || 50;
    return { unit: "min/max", min: { unit: "px", absValue: h }, max: { unit: "max-c" } };
  });

  container.runtime = container.runtime || {};
  container.runtime.config = {
    ...(container.runtime.config || {}),
    grid: `${gridCols}x${children.length || 1}`,
    columns: opts.columns || [{ unit: "fr", value: 1 }],
    rows: rows.length ? rows : [{ unit: "min/max", min: { unit: "px", absValue: 50 }, max: { unit: "max-c" } }],
    rowGap: opts.rowGap ?? 16, // breathing room between stacked children
    heightUnit: "auto",
  };

  children.forEach((child: any, i: number) => {
    child.runtime = child.runtime || {};
    const cc = child.runtime.config || {};
    child.runtime.config = {
      ...cc,
      columnStart: colStart,
      columnEnd: colEnd,
      rowStart: i + 1,
      rowEnd: i + 2,
      constraintX: defaultConstraintX(child),
      constraintY: cc.constraintY || ["top"],
      // Width the template-native way: every element declares a width % of its cell
      // (config.widthUnit + relWidth). Without these the renderer emits an invalid
      // `width: %;` (the "width is 0" bug). Default to filling the cell; respect an
      // element that opted into "auto" (content-sized, e.g. buttons) or "px".
      ...sizeDefaults(cc),
      loaded: true,
    };
  });

  container.children = children;
  return container;
}

/** Template-native width defaults: fill the grid cell (widthUnit "%", relWidth 100) unless
 *  the element already chose a unit. The storefront's build_position reads these (NOT
 *  style.width, except when widthUnit==="px"). */
function sizeDefaults(cfg: any): any {
  const widthUnit = cfg.widthUnit || "%";
  const out: any = { widthUnit };
  if (widthUnit !== "auto") out.relWidth = cfg.relWidth != null ? cfg.relWidth : 100;
  return out;
}

const ROW_PLACEHOLDER_ROW = () => ({ unit: "min/max", min: { unit: "px", absValue: 50 }, max: { unit: "max-c" } });

/** Default responsive collapse for a multi-column row: full columns on desktop/laptop,
 *  2 columns on tablet, 1 column on mobile. `null` = keep the full column count. */
const ROW_COLLAPSE_DEFAULT: Record<string, number | null> = { bp1: null, bp2: null, bp3: 2, bp4: 1 };

interface RowOpts {
  /** Horizontal gap (px) between columns (default 24). */
  columnGap?: number;
  /** Vertical gap (px) between wrapped rows (default 24). */
  rowGap?: number;
  /** Explicit per-column unit objects (length must equal child count). Default: equal `fr`. */
  colWidths?: any[];
  /** Columns to show per breakpoint, e.g. { bp3: 2, bp4: 1 }. Merged over the default. */
  collapse?: Record<string, number>;
  /** Content-sized columns (max-content) at every breakpoint — menus, pills, button groups. */
  hug?: boolean;
  /** Minimum height (px) of the row while it stays one row (default 50): a 32px bar keeps 32px. */
  rowMin?: number;
  /** Per-breakpoint column widths where the row still shows every cell on one line (as measured there). */
  colWidthsBp?: Record<string, any[]>;
  /** Per-breakpoint override of rowMin (e.g. { bp3: 0, bp4: 0 } where the phone didn't measure the same height). */
  rowMinBp?: Record<string, number>;
  /** The first cell (a section heading before its tabs / "see all" link) takes a line of its own
   *  wherever the row wraps; the others share the lines below. */
  lead?: boolean;
}
const rowTrack = (meta: any) => (meta?.rowMin != null ? { unit: "min/max", min: { unit: "px", absValue: meta.rowMin }, max: { unit: "max-c" } } : ROW_PLACEHOLDER_ROW());

/**
 * Lay children out HORIZONTALLY — side by side in one grid row — the way real BuilderX
 * pages build feature cards, category tiles, footer columns, 2-col hero, etc. The grid is
 * `Nx1` with N equal `fr` columns and each child placed in its own column. Values go to
 * `runtime` plus `__row`/`__cell` markers that finalizeForRender() reads to emit a
 * RESPONSIVE grid per breakpoint (it auto-collapses to fewer columns on tablet/mobile so
 * the row never renders as cramped slivers).
 */
export function rowChildren(container: any, children: any[], opts: RowOpts = {}) {
  const cols = children.length || 1;
  const colWidths = opts.hug
    ? Array.from({ length: cols }, () => ({ unit: "max-c" }))
    : opts.colWidths && opts.colWidths.length === cols
    ? opts.colWidths
    : Array.from({ length: cols }, () => ({ unit: "fr", value: 1 }));
  const collapse = { ...ROW_COLLAPSE_DEFAULT, ...(opts.collapse || {}) };
  const columnGap = opts.columnGap ?? 24;
  const rowGap = opts.rowGap ?? 24;
  const meta = { cols, count: children.length, collapse, columnGap, rowGap, ...(opts.hug ? { hug: true } : {}), ...(opts.rowMin != null ? { rowMin: Math.max(0, Math.round(opts.rowMin)) } : {}), ...(opts.rowMinBp ? { rowMinBp: opts.rowMinBp } : {}), ...(opts.lead ? { lead: true } : {}), ...(opts.colWidthsBp ? { colWidthsBp: opts.colWidthsBp } : {}) };

  container.runtime = container.runtime || {};
  container.runtime.config = {
    ...(container.runtime.config || {}),
    grid: `${cols}x1`,
    columns: colWidths,
    rows: [rowTrack(meta)],
    columnGap,
    rowGap,
    heightUnit: "auto",
    __row: meta,
  };

  children.forEach((child: any, i: number) => {
    child.runtime = child.runtime || {};
    const cc = child.runtime.config || {};
    child.runtime.config = {
      ...cc,
      columnStart: i + 1,
      columnEnd: i + 2,
      rowStart: 1,
      rowEnd: 2,
      constraintX: defaultConstraintX(child),
      constraintY: cc.constraintY || ["top"],
      ...sizeDefaults(cc),
      loaded: true,
      __cell: { index: i, ...meta },
    };
  });

  container.children = children;
  return container;
}

/** Lay children OVER each other in one grid cell (a picture and the caption on it): each keeps
 *  its own constraintX/Y + margins; later children paint on top. The row sizes by its content. */
export function layerChildren(container: any, children: any[], rowMin = 0) {
  container.runtime = container.runtime || {};
  container.runtime.config = {
    ...(container.runtime.config || {}),
    grid: "1x1",
    columns: [{ unit: "fr", value: 1 }],
    rows: [{ unit: "min/max", min: { unit: "px", absValue: Math.max(0, Math.round(rowMin)) }, max: { unit: "max-c" } }],
    rowGap: 0,
    columnGap: 0,
    heightUnit: "auto",
  };
  for (const child of children) {
    child.runtime = child.runtime || {};
    const cc = child.runtime.config || {};
    child.runtime.config = { ...cc, columnStart: 1, columnEnd: 2, rowStart: 1, rowEnd: 2, constraintX: defaultConstraintX(child), constraintY: cc.constraintY || ["top"], ...sizeDefaults(cc), loaded: true };
  }
  container.children = children;
  return container;
}

/** Build a standalone multi-column ROW container from child specs (each laid side by side).
 *  Used by the new_row tool; inside new_section pass `layout:"row"` on a container spec. */
export function buildRow(childSpecs: any[] = [], opts: RowOpts & { containerOpts?: any } = {}) {
  const container = buildElement("container", opts.containerOpts || {});
  const children = childSpecs.map((spec: any) => buildFromSpec(spec));
  return rowChildren(container, children, opts);
}

/** Whether a not-yet-expanded node is hidden at `bp` (config.isHidden cascading bp1→bp). */
function hiddenAt(node: any, bp: string): boolean {
  const rt = node?.runtime || {};
  let h = !!rt.config?.isHidden;
  for (const b of BREAKPOINT_KEYS) {
    const v = rt.responsive?.[b]?.config?.isHidden;
    if (v != null) h = !!v;
    if (b === bp) break;
  }
  return h;
}

/** How many columns a row shows at a given breakpoint (clamped to its real column count). */
function colsForBp(meta: any, bp: string): number {
  const c = meta.collapse ? meta.collapse[bp] : null;
  const k = c == null ? meta.cols : Math.min(c, meta.cols);
  return Math.max(1, k);
}

/**
 * Build a ready-to-place section from a list of child specs.
 * Each spec: { type, opts?, children? } where children is a nested array of specs.
 * A section uses the builder's centred 3-column grid (margin · content · margin); the
 * children live in the centre content column. finalizeForRender() sets the correct
 * per-breakpoint column widths via genGridByBp.
 */
export function buildSection(childSpecs: any[] = [], sectionOpts: any = {}) {
  const section = buildElement("section", sectionOpts);
  const children = childSpecs.map((spec: any) => buildFromSpec(spec));
  stackChildren(section, children, {
    gridCols: 3,
    columns: genGridByBp(BREAKPOINTS.bp1[0]).columns,
    contentColStart: SECTION_CONTENT_COL_START,
    contentColEnd: SECTION_CONTENT_COL_END,
    rowGap: sectionOpts.rowGap,
    autoRows: sectionOpts.autoRows,
  });
  // spec.bleed: edge to edge — across the margin columns too (a full-width banner, a painted bar).
  childSpecs.forEach((sp: any, i: number) => {
    if (sp?.bleed && children[i]?.runtime?.config) Object.assign(children[i].runtime.config, { columnStart: 1, columnEnd: 4 });
  });
  // Section vertical padding the TEMPLATE-NATIVE way: a fixed-height spacer GRID ROW at the
  // top and bottom, content rows in between (real templates do exactly this — the storefront
  // ignores CSS `padding` on a section, build_section only emits the grid). Default 64px;
  // pass sectionOpts.padY (0 disables, e.g. a full-bleed hero).
  // padTop / padBottom set each side on its own (a clone keeps the source's uneven spacing).
  const padY = sectionOpts.padY != null ? sectionOpts.padY : 64;
  const top = sectionOpts.padTop ?? padY;
  const bottom = sectionOpts.padBottom ?? padY;
  section.runtime = section.runtime || {};
  const cfg = section.runtime.config || (section.runtime.config = {});
  if (Array.isArray(cfg.rows)) {
    const spacer = (h: number) => ({ unit: "min/max", min: { unit: "px", absValue: h }, max: { unit: "max-c" } });
    if (top > 0) {
      cfg.rows = [spacer(top), ...cfg.rows];
      for (const c of children) {
        const cc = c.runtime && c.runtime.config;
        if (cc) { cc.rowStart = (cc.rowStart || 1) + 1; cc.rowEnd = (cc.rowEnd || 2) + 1; }
      }
    }
    if (bottom > 0) cfg.rows = [...cfg.rows, spacer(bottom)];
    cfg.grid = `3x${cfg.rows.length}`;
  }
  // Section style carries background only (padding is done via the spacer rows above).
  section.runtime.style = { ...(sectionOpts.style || {}) };
  return section;
}

export function buildFromSpec(spec: any) {
  if (!spec || !spec.type) {
    throw new Error("Each element spec must have a 'type'.");
  }
  const node = buildElement(spec.type, spec.opts || {});
  if (Array.isArray(spec.children) && spec.children.length) {
    const kids = spec.children.map((c: any) => buildFromSpec(c));
    // `layout:"row"` lays the children out side by side (responsive); default is a
    // top-to-bottom vertical stack. rowGap/columnGap/colWidths/collapse tune the layout.
    if (spec.type === "carousel") {
      const n = kids.length;
      rowChildren(node, kids, { columnGap: spec.columnGap, rowGap: spec.rowGap, colWidths: spec.colWidths, collapse: { bp2: n, bp3: n, bp4: n } });
    } else if (spec.layer) {
      layerChildren(node, kids, spec.rowMin);
    } else if (spec.layout === "row") {
      rowChildren(node, kids, {
        columnGap: spec.columnGap,
        rowGap: spec.rowGap,
        colWidths: spec.colWidths,
        collapse: spec.collapse,
        hug: spec.hug,
        rowMin: spec.rowMin,
        rowMinBp: spec.rowMinBp,
        lead: spec.lead,
        colWidthsBp: spec.colWidthsBp,
      });
    } else {
      stackChildren(node, kids, { rowGap: spec.rowGap, autoRows: spec.autoRows });
    }
  }
  return node;
}

/** Validate a page source. Errors block a save; warnings are fixable design issues. */
/** Embeds render as a sandboxed, fixed-height `<iframe src="blob:…">` (builderx_api
 *  assets/render/embed.js): invisible to SEO, links can't navigate the site, forms never reach
 *  WebCake. A whole exported page (Google Stitch / Figma / Tailwind-CDN HTML) dumped into one is
 *  therefore a broken page, not a shortcut. Errors block the save; warnings are a fix list. */
export function checkEmbeds(source: any) {
  const errors: string[] = [];
  const warnings: string[] = [];
  walk(source, (node) => {
    // googlemap counts too: the renderer inlines its specials.iframe as raw HTML.
    if (node.type !== "embed" && node.type !== "googlemap") return;
    const s = node.specials || {};
    const code = String(s.htmlCode || "") + String(s.iframe || "");
    if (/<!doctype\s|<html[\s>]|<body[\s>]/i.test(code)) {
      errors.push(
        `Embed "${node.id}" holds a whole HTML document (${code.length} chars). Embed is a last resort: build natively everything ` +
          `native elements can (text/image/button/form/container… via ingest_html → new_section), and embed ONLY the one piece no element ` +
          `can do (third-party widget, tracking snippet, custom animation). Embeds render as a sandboxed fixed-height iframe — ` +
          `not indexed by Google, links can't open site pages, forms submit nowhere.`
      );
      return;
    }
    if (/<form[\s>]/i.test(code))
      warnings.push(`Embed "${node.id}" contains a <form> — native form elements can do this: its submissions never reach WebCake from the sandboxed iframe. Rebuild it as a native form.`);
    if (/href\s*=\s*["']\/(?!\/)/i.test(code))
      warnings.push(`Embed "${node.id}" has site links (href="/…") — native buttons/menus can do this: inside the embed's blob iframe they don't open your site. Rebuild them natively.`);
  });
  return { errors, warnings };
}

/** A text element holding only a JSON object is a slot for a script to fill, not content: that's how
 *  a page ends up empty on the canvas with its real UI in custom code. */
const isDataPlaceholder = (text: string) => {
  const plain = text.replace(/<[^>]+>/g, "").replace(/&quot;|&#0*34;|&#x0*22;/gi, '"').trim();
  if (!/^[{[]/.test(plain)) return false;
  try {
    const value = JSON.parse(plain);
    const first = Array.isArray(value) ? value[0] : value;
    return !!first && typeof first === "object" && Object.keys(first).length > 0;
  } catch {
    return false;
  }
};

function scanCode(source: any) {
  const { errors, warnings } = checkEmbeds(source);
  let code = 0;
  walk(source, (node) => {
    const s = node.specials || {};
    code += String(s.custom_css || "").length + String(s.htmlCode || "").length + String(s.iframe || "").length;
    if (typeof s.text === "string" && isDataPlaceholder(s.text))
      errors.push(`"${node.id}" holds placeholder JSON for a script to fill (${s.text.slice(0, 60)}). Put the real content in native elements. See get_build_guide → NATIVE FIRST. If visitors should really read this JSON, add words around it.`);
  });
  return { errors, warnings, code };
}

const codeVolumeError = (code: number) =>
  `${code} chars of custom_css + embed code (limit ${NODE_CODE_BUDGET.hard}). Build this with native elements. See get_build_guide → NATIVE FIRST.`;

/** Everything validatePage refuses about code inside a source: embeds, placeholders, code volume.
 *  Pass the `previous` source when saving over one: only what this save ADDS is refused, so an old
 *  page can still be edited and moved to native elements section by section. */
export function checkNativeContent(source: any, previous?: any) {
  const { errors, warnings, code } = scanCode(source);
  const old = previous ? scanCode(previous) : null;
  const added = old ? errors.filter((e) => !old.errors.includes(e)) : errors;
  if (code > NODE_CODE_BUDGET.hard && (!old || code > old.code)) added.push(codeVolumeError(code));
  else if (code > NODE_CODE_BUDGET.soft)
    warnings.push(`${code} chars of custom_css + embed code (budget ${NODE_CODE_BUDGET.soft}): check whether native elements or their settings can replace it.`);
  return { errors: added, warnings };
}

/** For element edits, after the patch is applied to `node` inside `source`: what the patch added to
 *  this element, plus the code total across the page, so batches can't add up past the limit. */
export function checkElementPatch(source: any, node: any, before: any, specials: unknown): string[] {
  if (!specials) return [];
  const alone = (n: any) => scanCode({ sections: [{ ...n, children: undefined }] });
  const now = alone(node);
  const old = alone(before);
  const errors = now.errors.filter((e) => !old.errors.includes(e));
  const total = scanCode(source).code;
  if (now.code > old.code && total > NODE_CODE_BUDGET.hard) errors.push(codeVolumeError(total));
  return errors;
}

/** Translations are per-element text overrides, so they can hold placeholders too. Keyed by element id. */
export function checkContentPlaceholders(content: any, previous?: any): string[] {
  return Object.entries(content || {})
    .filter(([id, v]: [string, any]) => typeof v?.text === "string" && isDataPlaceholder(v.text) && previous?.[id]?.text !== v.text)
    .map(([id]) => `"${id}" translation holds placeholder JSON for a script to fill. Translate real text. See get_build_guide → NATIVE FIRST.`);
}

/** What a page needs to be judged across sources: its kind (main/store/blog/member/custom…) and the
 *  site's global sources (popups, cart drawer). Given, checks that depend on them become errors. */
export interface PageContext extends EventContext {
  kind?: string;
}
/** Datasets that need ONE record from the page itself (a product/post/order detail page) when the
 *  node is not inside their repeater: on any other kind of page they render empty. */
const RECORD_DATASETS: Record<string, string[]> = { product: ["store"], post: ["blog"], blog: ["blog"], order: ["store"] }; // search_result: the header search box shows it on any page

export function validatePage(source: any, previous?: any, ctx: PageContext = {}) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const add = (f: Finding) => (f.severity === "error" ? errors : warnings).push(formatFinding(f));

  // editor_v2 pages ({ nodes, root_node_id, schema_version }) are a different model this server
  // doesn't author; judging them by v1 rules would block publishing every V2 site.
  if (source && typeof source === "object" && source.nodes && source.root_node_id) {
    return { valid: true, skipped: "editor_v2 source (nodes/root_node_id): not checked by the v1 validator" };
  }
  if (!source || typeof source !== "object" || !Array.isArray(source.sections)) {
    return { valid: false, errors: ["[BAD_SOURCE] Source must be an object shaped { sections: [...] }."] };
  }

  const ids = new Set<string>();
  const allIds = new Set<string>();
  let total = 0;
  const typeCounts: Record<string, number> = {};

  // First pass: collect ids + flag duplicates / unknown types / missing fields / unknown keys.
  walk(source, (node) => {
    total++;
    const type = node.type || "(missing)";
    typeCounts[type] = (typeCounts[type] || 0) + 1;

    if (!node.id) add({ code: "MISSING_ID", severity: "error", type, message: "node has no id", fix: "build it with new_element" });
    else if (ids.has(node.id)) add({ code: "DUP_ID", severity: "error", id: node.id, type, message: `Duplicate element id "${node.id}"`, fix: "re-id the copy (new_element mints fresh ids)" });
    else ids.add(node.id);
    if (node.id) allIds.add(node.id);

    if (!node.type) add({ code: "MISSING_TYPE", severity: "error", id: node.id || "?", message: "node has no type" });
    else if (!isKnownType(node.type)) {
      const guess = suggestType(node.type);
      const legacy = !!OBSERVED[node.type];
      add({
        code: "UNKNOWN_TYPE", severity: "error", id: node.id, type: node.type,
        message: legacy ? `"${node.type}" is a legacy type found on old pages — the renderer has no branch for it, it renders nothing` : `Unknown element type "${node.type}" — it renders nothing`,
        fix: legacy ? "remove it (copying an old section brings it along)" : guess ? `did you mean "${guess}"?` : "see list_elements",
      });
    }

    // Form fields should carry a field_name so submissions map to data.
    if (FORM_FIELDS.has(node.type || "") && !(node.specials && node.specials.field_name))
      add({ code: "FIELD_NAME", severity: "warning", id: node.id, type: node.type, at: "specials.field_name", message: `Form field has no specials.field_name — its value is not submitted`, fix: "set e.g. full_name / email / phone_number" });

    for (const f of checkElementKeys(node)) add(f);

    // Images from a host the storefront's CSP doesn't allow never load on the published page.
    const layers = ["runtime", ...Object.keys(node).filter((k) => /^bp\d+$/.test(k))].map((k) => node[k]).filter((l) => l && typeof l === "object");
    // Pictures only: a video/audio src is not under img-src.
    const isPicture = /image|gallery|logo|icon/.test(String(node.type));
    const srcs = new Set<string>(isPicture ? [node.specials?.src, ...layers.map((l: any) => l.config?.src)].filter((s) => typeof s === "string") : []);
    for (const s of srcs) {
      const host = blockedImageHost(s);
      if (host) add({ code: "IMAGE_HOST", severity: "error", id: node.id, type, at: "src", message: `image from ${host} is blocked by the storefront (CSP img-src) — it shows broken`, fix: "upload it first: upload_images (or clone_page rehost_images:true) and use the CDN url" });
    }
    for (const l of layers) {
      const bg = l.style?.background ?? l.style?.backgroundImage;
      for (const m of typeof bg === "string" ? bg.matchAll(/url\(\s*["']?([^"')]+)/g) : []) {
        const host = blockedImageHost(m[1]);
        if (host) add({ code: "IMAGE_HOST", severity: "error", id: node.id, type, at: "style.background", message: `background image from ${host} is blocked by the storefront (CSP img-src)`, fix: "upload it with upload_images and use the CDN url" });
      }
    }
    // text renders specials.tag as the HTML tag itself: an invented one is broken markup.
    const tag = node.specials?.tag;
    if (type === "text" && typeof tag === "string" && tag && !/^(h[1-6]|p|span|div|a|li|ul|ol|blockquote|strong|em|small|label|pre|code|section|article|header|footer|nav)$/i.test(tag))
      add({ code: "BAD_VALUE", severity: "error", id: node.id, type, at: "specials.tag", message: `"${tag}" is not an HTML tag the text renders`, fix: "use h1|h2|h3|h4|h5|h6|p (or span)" });
    const text = typeof node.specials?.text === "string" ? node.specials.text : "";
    if (/<a\s[^>]*href/i.test(text) && type === "text")
      add({ code: "LINK_STYLE", severity: "warning", id: node.id, type, at: "specials.text", message: "a link inside text renders blue + underlined (.ql-editor a !important)", fix: "fine inside a sentence; for a menu/footer link use plain text + an open_link click event" });
    if (/lorem ipsum|dolor sit amet|^add a heading$|your (text|title|heading) here|placeholder text|sample text/i.test(text.replace(/<[^>]+>/g, "").trim()))
      add({ code: "PLACEHOLDER", severity: "warning", id: node.id, type, at: "specials.text", message: `placeholder copy "${text.replace(/<[^>]+>/g, "").slice(0, 40)}"`, fix: "write the real text (ask the user for it)" });
  });

  // Second pass: events + bindings against the authoritative catalogs (unknown
  // trigger/action/dataset, missing required fields, dangling in-page event targets,
  // unknown binding fields).
  walk(source, (node) => {
    if (node.events && node.events.length) {
      const r = validateEvents(node, allIds, ctx);
      errors.push(...r.errors.map((m) => withCode("EVENT", m)));
      warnings.push(...r.warnings.map((m) => withCode("EVENT", m)));
    }
    if (node.bindings && node.bindings.length) {
      const r = validateBindings(node);
      errors.push(...r.errors.map((m) => withCode("BINDING", m)));
      warnings.push(...r.warnings.map((m) => withCode("BINDING", m)));
    }
  });

  // Third pass (needs ancestry): structures the renderer mishandles (errors where nothing works).
  // Child check uses LEAF_TYPES, not "factory has no children": swiper, grid-product, post-list,
  // member-bar… render children even though their factories create none.
  const checkTree = (node: any, ancestors: string[], parentNode?: any) => {
    if (!node || typeof node !== "object") return;
    const type = node.type;
    const kids: any[] = Array.isArray(node.children) ? node.children : [];
    const w = (code: string, message: string, fix?: string) => add({ code, severity: "warning", id: node.id, type, message, fix });
    if (!ancestors.length && type && type !== "section" && type !== "popup")
      w("TOP_LEVEL", `Top-level node "${node.id}" is a ${type}: pages render only sections at the top level`, "wrap it in a section");
    if (kids.length && LEAF_TYPES.has(type))
      w("LEAF_CHILDREN", `"${node.id}" (${type}) has ${kids.length} child node(s), but ${type} is not a container — they won't render`, "move them into a container");
    const e = (code: string, message: string, fix?: string) => add({ code, severity: "error", id: node.id, type, message, fix });
    if (type === "submit-button" && !ancestors.some((t) => /form/.test(t)))
      e("OUTSIDE_FORM", `Submit button "${node.id}" is not inside a form — it has nothing to submit`, "put it inside the form");
    else if (FORM_FIELDS.has(type) && ancestors.length && !ancestors.some((t) => /form/.test(t)))
      e("OUTSIDE_FORM", "form field is not inside a form — nothing submits it", "put it inside a form");
    // A child placed past its parent's last column/row lands in an implicit track (off-layout).
    if (parentNode) {
      const pc = parentNode.runtime?.config || parentNode.bp1?.config || {};
      const cc = node.runtime?.config || node.bp1?.config || {};
      const [gc, gr] = typeof pc.grid === "string" ? pc.grid.split("x").map(Number) : [];
      const cols = Array.isArray(pc.columns) ? pc.columns.length : gc;
      const rows = Array.isArray(pc.rows) ? pc.rows.length : gr;
      if (cols && (cc.columnEnd > cols + 1 || cc.columnStart > cols))
        w("GRID_RANGE", `placed in column ${cc.columnStart}–${cc.columnEnd} but its ${parentNode.type} has ${cols} column(s) — it falls outside the layout`, "use new_section / new_row layouts, or fix columnStart/columnEnd");
      else if (rows && (cc.rowEnd > rows + 1 || cc.rowStart > rows))
        w("GRID_RANGE", `placed in row ${cc.rowStart}–${cc.rowEnd} but its ${parentNode.type} has ${rows} row(s)`, "use new_section / new_row layouts, or fix rowStart/rowEnd");
    }
    // Layout values (LAYOUT_FORMATS): a fractional/backwards cell, an unknown heightUnit or a "16px"
    // gap prints invalid CSS (the renderer interpolates them raw) and the editor computes NaN.
    for (const l of Object.keys(node).filter((k) => /^bp\d+$/.test(k) || k === "runtime"))
      for (const p of layoutProblems(node[l]?.config))
        e("LAYOUT_VALUE", `${l}.config.${p}`, "see get_element(type).keys.layout for the exact format");
    // Grid boxes: the renderer prints grid-template-columns/rows from config.columns/rows per
    // breakpoint (no fallback) and the editor draws its cells from config.grid. Saves fill a
    // missing grid and fix a stale grid string (repairSource); what is left here is broken.
    if (GRID_TYPES.has(type)) {
      const bps = Object.keys(node).filter((k) => /^bp\d+$/.test(k) && node[k] && typeof node[k] === "object");
      // An unsaved section gets its grid from finalizeForRender.
      for (const l of bps.length ? bps : type === "section" ? [] : ["runtime"]) {
        const cfg = node[l]?.config || {};
        const { columns: cols, rows } = cfg;
        const none = [cols, rows].map((t) => t == null || (Array.isArray(t) && !t.length));
        if (none[0] || none[1]) {
          e("GRID_EMPTY", `${l}.config has no ${none[0] && none[1] ? "columns/rows" : none[0] ? "columns" : "rows"}: the renderer prints an empty grid-template (the children pile up, height 0) and the editor can't drop into it`, "rebuild it with new_element / new_section, or give it columns [{unit:\"fr\",value:1}] + rows [{unit:\"min/max\",min:{unit:\"px\",absValue:50},max:{unit:\"max-c\"}}]");
          continue;
        }
        if (!Array.isArray(cols) || !Array.isArray(rows)) continue; // SHAPE reports it
        const want = `${cols.length}x${rows.length}`;
        if ((cfg.grid ?? "1x1") !== want)
          w("GRID_MISMATCH", `${l}.config.grid "${cfg.grid ?? "(none = 1x1)"}" but it has ${want} tracks: the editor draws its cells from grid and throws when a row has no cell`, `set grid "${want}" (saves do this)`);
        for (const [key, list] of [["columns", cols], ["rows", rows]] as const)
          list.forEach((tr: any, i: number) => {
            const p = trackProblem(tr);
            if (p) return e("GRID_TRACK", `${l}.config.${key}[${i}] ${p}: the browser drops the whole grid-template-${key} and the children pile up`, `give the track its value, e.g. {unit:"px",absValue:24} or {unit:"fr",value:1}`);
            const q = editorTrackIssue(tr, key);
            const fmt = `use the builder format: columns {unit:"fr",value} | {unit:"px",absValue} | {unit:"%",relValue}; rows {unit:"min/max",min:{unit:"px",absValue},max:{unit:"max-c"}}`;
            if (q) (key === "rows" ? e : w)("GRID_FORMAT", `${l}.config.${key}[${i}] ${q}`, fmt);
          });
        const st = node[l]?.style || {};
        if (type !== "section" && l !== "runtime" && hasPadding(st))
          w("PADDING", `${l}.style.padding on a ${type}: the storefront prints it but the editor ignores it (ElementWrapper.vue style whitelist), so the builder shows another layout and nobody can edit it`, "use spacer tracks: a px column left/right and a px row top/bottom (saves convert px padding)");
      }
    }
    // Renderer crashes / silent drops found by rendering every type (scripts/render-smoke.mjs).
    if (type === "checkbox-group") {
      // build_checkbox_group enumerates specials.options: nil there blanks the page (verified by rendering).
      if (!Array.isArray(node.specials?.options)) e("PAGE_CRASH", "checkbox-group without specials.options blanks the page", "set specials.options (saves set [] for you)");
    }
    if (type === "text") {
      const layers = ["runtime", "bp1", "bp2", "bp3", "bp4"].map((k) => node[k]?.style).filter((s) => s && typeof s === "object");
      // style.font = theme typography (var(--font_N)) and carries a size too.
      if (layers.length && !layers.some((s: any) => s.fontSize || s.font))
        e("INVISIBLE", "text without style.fontSize (or a theme style.font) renders at font-size 0 — invisible on the published page", "set style.fontSize or style.font: \"var(--font_N)\" (saves set 16px)");
    }
    if (type === "number-step") {
      const layers = ["runtime", "bp1", "bp2", "bp3", "bp4"].map((k) => node[k]?.config).filter(Boolean);
      if (layers.length && layers.some((c: any) => !(Number(c.buttons_in_row) > 0)))
        e("PAGE_CRASH", "number-step with buttons_in_row 0/missing fails the page's whole CSS build (the renderer divides by it) — every element loses its style", "set config.buttons_in_row ≥ 1 (saves set 3)");
    }
    // Shown only with data the renderer reads (element-presets.json "needs", from lib/qwik): an
    // element missing it publishes as an empty box — say so at build time, with the fix.
    const sp = node.specials || {};
    const noBind = !(Array.isArray(node.bindings) && node.bindings.length);
    const empty = (msg: string, fix: string) => w("EMPTY_RENDER", msg, fix);
    if (type === "flash-sale" && !sp.promotion_advance_id) empty("flash-sale is display:none until specials.promotion_advance_id names an active promotion (element.ex:791)", "set promotion_advance_id (list promotions with the promotion tools)");
    if ((type === "text-dataset" || type === "video-dataset" || type === "layout-dataset") && noBind) empty(`${type} shows only what its binding fills — it has none`, "add bindings (list_bindings), e.g. product::product_name / product::video_lesson");
    if (type === "notify" && !sp.datagrid_id) empty("notify stays hidden until it loads rows from specials.datagrid_id (assets/render/notify.js)", "set datagrid_id to a CMS collection with the notifications");
    if (type === "agency" && !sp.datagrid_id && !(Array.isArray(sp.agencies) && sp.agencies.length)) empty("agency lists rows from specials.agencies or specials.datagrid_id — both empty", "set datagrid_id (a store-locator collection) or agencies");
    if (type === "rating-input" && sp.auto_hide_without_star !== false && ctx.kind && ctx.kind !== "store") empty(`rating-input hides when the product rating is 0 — on a "${ctx.kind}" page there is no product`, "set specials.auto_hide_without_star:false to always show it");
    if (type === "wishlist" && typeof node.specials?.svg !== "string") e("PAGE_CRASH", "wishlist without specials.svg blanks the whole page", "set specials.svg (saves fill the default heart)");
    if (type === "custom-layout" && parentNode && /^(grid|slider)-product$/.test(parentNode.type) && !(parentNode.specials?.plugins || []).some((p: any) => p?.name === "store_show_extra_info"))
      e("NOT_RENDERED", `custom-layout renders only when its ${parentNode.type} has the plugin store_show_extra_info`, `add { name:"store_show_extra_info" } to the ${parentNode.type}'s specials.plugins (saves do this for you)`);
    if (type === "cart-droppable" && ancestors.length)
      w("WRONG_SOURCE", "cart-droppable is the cart drawer: it lives in the site's cart source, not in a page section", "edit it with the global source tools (component cart-droppable)");
    // A record binding outside its repeater only resolves on a page of the matching kind.
    if (ctx.kind)
      for (const b of node.bindings || []) {
        const ds = b?.name || String(b?.target || "").split("::")[0];
        const kinds = RECORD_DATASETS[ds];
        const reps = BINDING_DATASETS[ds]?.repeater_parents || [];
        if (kinds && !kinds.includes(ctx.kind) && !ancestors.some((a) => reps.includes(a)))
          e("BINDING_SCOPE", `binds ${ds}::… on a "${ctx.kind}" page outside a ${reps.join("/") || "matching"} list — it renders empty`, `put it inside a ${reps[0] || "list"} or on a ${kinds.join("/")} page`);
      }
    if ((node.bindings || []).some((b: any) => b?.name === "wishlist_item") && !ancestors.includes("wishlist-item"))
      w("BINDING_SCOPE", `"${node.id}" binds wishlist_item::… outside a wishlist-item — those fields only resolve per saved product`);
    const parent = ancestors.length ? checkParent(node, ancestors) : undefined;
    if (parent) add(parent);
    for (const c of kids) checkTree(c, [...ancestors, type], node);
  };
  for (const s of source.sections) checkTree(s, []);

  // A product list hand-built from containers (3+ cards, each a picture and a price): the store's
  // grid-product / slider-product shows real products (cart, quick view, filters) and stays editable.
  const LIVE = new Set(["grid-product", "slider-product", "custom-layout", "layout-dataset", "product-overlay", "cart-items", "order-items", "wishlist"]);
  const styleText = (n: any) => JSON.stringify([n.runtime?.style, n.bp1?.style]);
  // A card is small (≤ 15 nodes) and its price is a short text of its own, not a sentence.
  const productLike = (n: any) => {
    let pic = false, price = false, size = 0;
    walk({ sections: [n] }, (k) => {
      if (LIVE.has(k.type) || (k.bindings || []).length || ++size > 15) return (pic = price = false), false;
      if (k.type === "image" || /url\(/.test(styleText(k))) pic = true;
      const t = String(k.specials?.text || "").replace(/<[^>]*>/g, " ").trim();
      if (k.type === "text" && t.length <= 40 && PRICE.test(t)) price = true;
    });
    return pic && price;
  };
  // Bottom-up, skipping live lists: only the innermost container of the cards is reported.
  const lists = (n: any): boolean => {
    if (!n || LIVE.has(n.type)) return false;
    const kids = Array.isArray(n.children) ? n.children : [];
    const inner = kids.map(lists).some(Boolean);
    const cards = kids.filter(productLike).length;
    if (inner || n.type === "section" || cards < 3) return inner;
    add({ code: "PRODUCT_LIST", severity: "warning", id: n.id, type: n.type, message: `${cards} hand-built product cards (picture + price) — a copy that never shows the store's real products, prices or stock`, fix: "replace them with one grid-product (slider-product for a slider): columns, gap_column, image_ratio, productName*/productPrice* in config" });
    return true;
  };
  source.sections.forEach(lists);

  // Crash-level shapes for the renderer and the editor (null children, non-object specials/bp,
  // bad widthUnit/constraints/grid…). See shape.ts.
  const shape = checkShape(source);
  const shapeFix = (m: string) => (m.includes("→") ? m : `${m} → rebuild that node with new_element / new_section instead of hand-writing it`);
  errors.push(...shape.errors.map((m) => withCode("SHAPE", shapeFix(m))));
  warnings.push(...shape.warnings.map((m) => withCode("SHAPE", m)));

  const code = checkNativeContent(source, previous);
  errors.push(...code.errors.map((m) => withCode("NATIVE", m)));
  warnings.push(...code.warnings.map((m) => withCode("NATIVE", m)));

  return {
    valid: errors.length === 0,
    ...(errors.length ? { errors } : {}),
    ...(warnings.length ? { warnings: collapseByCode(warnings) } : {}),
    ...(errors.length || warnings.length
      ? { summary: { errors: errors.length, warnings: warnings.length, by_code: countByCode([...errors, ...warnings]), read: "[CODE] #id (type) where: problem → fix. Errors block the save; warnings render wrong." } }
      : {}),
    stats: { sections: source.sections.length, total_elements: total, element_types: typeCounts },
  };
}

/** Saved nodes missing one of the site's breakpoint keys: the renderer reads node[bp] with no
 *  fallback, so at that screen width the node renders unstyled and off-grid. An empty `{}` counts as
 *  missing, and so does a node left in `runtime` (both consumers ignore runtime). `keys` = the
 *  site's breakpoint names (default bp1..bp4). */
const isFilled = (v: any) => !!v && typeof v === "object" && Object.keys(v).length > 0;
export function missingBreakpoints(source: any, keys: string[] = BREAKPOINT_KEYS) {
  let total = 0;
  const ids: string[] = [];
  walk(source, (node) => {
    total++;
    if (!keys.every((k) => isFilled(node[k]))) ids.push(node.id);
  });
  return { total, missing: ids.length, sample: ids.slice(0, 5) };
}

/** validatePage errors that a write ADDS over `before` (the source as saved). An old defect never
 *  blocks an unrelated save, so a broken page can still be edited and repaired. */
export function addedErrors(after: any, before?: any, ctx: PageContext = {}): string[] {
  const now: string[] = (validatePage(after, before, ctx) as any).errors || [];
  if (!before) return now;
  // Compare without the tree path (sections[2]>0…): inserting a section shifts every index, and an
  // old defect must not read as new. Messages still carry the node id, so distinct nodes stay distinct.
  const key = (e: string) => e.replace(/sections\[\d+\](>\d+)*/g, "");
  const old = new Set(((validatePage(before, undefined, ctx) as any).errors || []).map(key));
  return now.filter((e) => !old.has(key(e)));
}

/** What a patch changed on one node, key by key (style/config per breakpoint), or null. */
export function computeNodeDiff(before: any, after: any): any {
  const diff: Record<string, any> = {};
  const keys = (b: any, a: any) => {
    const out: Record<string, any> = {};
    for (const k of new Set([...Object.keys(b || {}), ...Object.keys(a || {})]))
      if (JSON.stringify(b?.[k]) !== JSON.stringify(a?.[k])) out[k] = { before: b?.[k] ?? null, after: a?.[k] ?? null };
    return Object.keys(out).length ? out : null;
  };
  for (const f of ["specials", "style", "config"]) {
    const d = keys(before[f], after[f]);
    if (d) diff[f] = d;
  }
  for (const f of ["events", "bindings"])
    if (JSON.stringify(before[f] || null) !== JSON.stringify(after[f] || null))
      diff[f] = { before: before[f] || null, after: after[f] || null };
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!/^(bp\d+|runtime)$/.test(k)) continue;
    const layer: Record<string, any> = {};
    for (const f of ["style", "config"]) {
      const d = keys(before[k]?.[f], after[k]?.[f]);
      if (d) layer[f] = d;
    }
    if (Object.keys(layer).length) (diff.responsive ??= {})[k] = layer;
  }
  return Object.keys(diff).length ? diff : null;
}

/** Editor style keys are camelCase (fontSize); accept CSS spelling (font-size) too. */
const camelKeys = (o: any) =>
  Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k.replace(/-([a-z])/g, (_, c) => c.toUpperCase()), v]));

/** Apply an element patch (update_page_element & co.) where the renderer reads it. Style/config
 *  live per breakpoint (node.bp1..bpN); a top-level node.style is never rendered. Like the editor's
 *  breakpoint sync: size/position keys (STYLE_ASYNC/CONFIG_ASYNC) land on the base breakpoint
 *  only, everything else (colour, font, border…) on every breakpoint. `responsive` targets one. */
export function applyNodeUpdates(node: any, updates: any): void {
  const style = updates.style ? camelKeys(updates.style) : null;
  const config = updates.config || null;
  if (style || config) {
    const bps = Object.keys(node).filter((k) => /^bp\d+$/.test(k) && node[k] && typeof node[k] === "object");
    if (!bps.length && node.runtime && typeof node.runtime === "object") {
      if (style) node.runtime.style = { ...(node.runtime.style || {}), ...style };
      if (config) node.runtime.config = { ...(node.runtime.config || {}), ...config };
    } else {
      const targets = bps.length ? bps : ["bp1"];
      const base = targets.includes("bp1") ? "bp1" : [...targets].sort()[0];
      const only = (o: any, async: string[], bp: string) =>
        bp === base ? o : Object.fromEntries(Object.entries(o).filter(([k]) => !async.includes(k)));
      for (const bp of targets) {
        const cur = node[bp] || {};
        node[bp] = {
          ...cur,
          style: { ...(cur.style || {}), ...(style ? only(style, STYLE_ASYNC, bp) : {}) },
          config: { ...(cur.config || {}), ...(config ? only(config, CONFIG_ASYNC, bp) : {}) },
        };
      }
    }
  }
  if (updates.specials) node.specials = { ...(node.specials || {}), ...updates.specials };
  // Normalize so events/bindings carry a valid id + eventName (the renderer won't dispatch without).
  if (updates.events !== undefined) node.events = normalizeEvents(updates.events, node.type);
  if (updates.bindings !== undefined) node.bindings = normalizeBindings(updates.bindings);
  if (updates.responsive) {
    for (const [bp, val] of Object.entries(updates.responsive) as [string, any][]) {
      if (!/^bp\d+$/.test(bp) || !val || typeof val !== "object") continue;
      const cur = node[bp] || {};
      // Always both keys: a bp layer missing config/style crashes the renderer's CSS builders.
      node[bp] = { ...cur, style: { ...(cur.style || {}), ...camelKeys(val.style) }, config: { ...(cur.config || {}), ...(val.config || {}) } };
    }
    markAsyncIfDiverged(node);
  }
}

/**
 * Expand one node's `runtime.{style,config}` into the per-breakpoint keys the storefront
 * renderer reads (bp1..bp4). Mirrors builderx_spa's syncBreakpoint: the authored
 * (desktop) values are copied onto every breakpoint. Sections additionally get their
 * centred 3-column grid recomputed per breakpoint via genGridByBp (the side-margin
 * widths shrink on smaller screens). Nodes already in breakpoint shape are left as-is,
 * so this is safe to run over a mixed source (e.g. add_section onto an existing page).
 */
/** Renderer builders that never draw children (builderx_api lib/qwik/html) — deliberately short. */
const LEAF_TYPES = new Set([
  "text", "image", "button", "line", "video", "input", "email", "password", "text-area", "select",
  "text-dataset", "image-dataset", "submit-button",
  "calendar-content", // build_calendar_content never renders its children
]);

/** A site's own breakpoints ({ bpN: [minW, maxW] }) when they differ from the standard four. */
export type SiteBreakpoints = Record<string, [number, number]> | null | undefined;

/** The site's breakpoints if they're a usable map that differs from the standard four, else null. */
function customBreakpoints(site: SiteBreakpoints): Record<string, [number, number]> | null {
  if (!site || typeof site !== "object") return null;
  const entries = Object.entries(site);
  if (!entries.length || !entries.every(([, r]) => Array.isArray(r) && typeof r[0] === "number" && typeof r[1] === "number")) return null;
  const standard = entries.length === BREAKPOINT_KEYS.length &&
    entries.every(([k, [lo, hi]]) => BREAKPOINTS[k] && BREAKPOINTS[k][0] === lo && BREAKPOINTS[k][1] === hi);
  return standard ? null : site;
}

/** Re-key a freshly expanded node from bp1..bp4 onto the site's breakpoints. The renderer emits
 *  CSS only for the site's keys, and users can split/delete breakpoints in the editor (a split
 *  of bp1 at 1600 gives bp1:[1320,1600] + bp5:[1601,1e9]; a deleted name can be reused for a
 *  different range) — so match by WIDTH, never by name: each site breakpoint takes the standard
 *  breakpoint containing its min width; sections regenerate their grid for that width. */
function remapToSiteBreakpoints(node: any, site: Record<string, [number, number]>) {
  const std = Object.entries(BREAKPOINTS);
  const out: Record<string, any> = {};
  for (const [key, [minW, maxW]] of Object.entries(site)) {
    // The open-ended (widest) breakpoint is the desktop view: a site cut down to one breakpoint
    // ({bp1:[320,1e9]}) must not get the phone layout everywhere.
    const openEnded = maxW >= BREAKPOINTS.bp1[1];
    const src = openEnded ? "bp1" : (std.find(([, [lo, hi]]) => minW >= lo && minW <= hi) || std[std.length - 1])[0];
    const from = node[src];
    if (!from) continue;
    out[key] = clone(from);
    const gridWidth = openEnded ? Math.max(minW, BREAKPOINTS.bp1[0]) : minW;
    if (node.type === "section") out[key].config.columns = sectionColumns(key, gridWidth);
  }
  for (const k of BREAKPOINT_KEYS) delete node[k];
  Object.assign(node, out);
}

/** Grid boxes left with no rows: the editor's useFindGridArea throws (nothing can be dropped in)
 *  and the renderer emits an empty grid-template with a zero height, so every grid type (not
 *  only container/form/popup) gets the editor's 1x1 grid (ContainerPicker.vue / popupBPSample). */
const needsEmptyGrid = (type: string) => GRID_TYPES.has(type) && type !== "section";
/** Margin offsets the editor writes on every drop (setDimensionUnit, editor.js). Missing, the
 *  renderer prints `margin-left: %;` and the constraint/align panels compute NaN. */
const OFFSET_ZEROS = {
  relLeft: 0, relRight: 0, absRight: 0, relTop: 0, relBottom: 0, absBottom: 0,
  absLeftCenterX: 0, relLeftCenterX: 0, absRightCenterX: 0, relRightCenterX: 0,
  absTopCenterY: 0, relTopCenterY: 0, absBottomCenterY: 0, relBottomCenterY: 0,
};

/** The editor's breakpoint sync (arrange.js syncElement) copies every non-size/position key
 *  from the active breakpoint onto the others on each save, UNLESS specials.element_async is set
 *  (its "this breakpoint only" toggle). So a node whose breakpoints differ on such a key needs
 *  the flag, or the editor's first save wipes its mobile/tablet overrides. */
export function markAsyncIfDiverged(node: any) {
  const bps = Object.keys(node).filter((k) => BP_KEY_RE.test(k) && node[k] && typeof node[k] === "object");
  const base = node.bp1;
  if (!base || bps.length < 2) return;
  const differs = (a: any = {}, b: any = {}, async: string[]) =>
    [...new Set([...Object.keys(a), ...Object.keys(b)])].some(
      (k) => k !== "loaded" && !async.includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]),
    );
  if (bps.some((bp) => bp !== "bp1" && (differs(base.style, node[bp].style, STYLE_ASYNC) || differs(base.config, node[bp].config, CONFIG_ASYNC))))
    node.specials = { ...(node.specials || {}), element_async: true };
}
const BP_KEY_RE = /^bp\d+$/;

function expandNodeToBreakpoints(node: any, site: Record<string, [number, number]> | null): any {
  const rt = node && node.runtime;
  // The editor merges runtime.specials into specials on drop (ElementDrag.vue); 26 factories
  // (tabs, tags, coupon…) keep their defaults and the caller's opts.specials there.
  if (rt && rt.specials && typeof rt.specials === "object") node.specials = { ...(node.specials || {}), ...rt.specials };
  if (rt && (rt.style || rt.config || rt.responsive)) {
    let baseConfig: any = { ...(rt.config || {}), loaded: true };
    if (node.type !== "section") baseConfig = { ...OFFSET_ZEROS, ...baseConfig };
    if (node.type === "popup" && !baseConfig.widthUnit) baseConfig.widthUnit = "px"; // editor popupBPSample
    if (needsEmptyGrid(node.type) && !(node.children || []).length && !(Array.isArray(baseConfig.rows) && baseConfig.rows.length))
      baseConfig = {
        ...baseConfig,
        grid: "1x1",
        columns: [{ unit: "fr", value: 1 }],
        rows: [{ unit: "min/max", min: { unit: "px", absValue: pxToNum(rt.style?.height) || 280 }, max: { unit: "max-c" } }],
        heightUnit: baseConfig.heightUnit || "auto",
      };
    const isSection = node.type === "section";
    const rowMeta = baseConfig.__row; // this node is a multi-column row container
    const cellMeta = baseConfig.__cell; // this node is a cell inside a row
    // Per-breakpoint sparse overrides the AI supplied (opts.responsive → runtime.responsive):
    // { bp2?:{style?,config?}, bp3?:{...}, bp4?:{...} }. bp1 is the base (runtime.style/config).
    const overrides = rt.responsive && typeof rt.responsive === "object" ? rt.responsive : {};

    // CASCADE (waterfall) bp1→bp4: each breakpoint starts from the RESOLVED larger one, then
    // applies its own diff. So the AI only writes what CHANGES at each breakpoint and the rest
    // inherits downward — proper AI-reasoned responsive instead of a flat copy.
    let accStyle: any = rt.style || {};
    let accConfig: any = baseConfig;
    const countKey = LIST_COUNT[node.type];
    let colsSet = false;
    for (const [bp, [minW]] of Object.entries(BREAKPOINTS)) {
      const ov = (overrides as any)[bp];
      if (ov && typeof ov === "object") {
        if (ov.style) accStyle = { ...accStyle, ...ov.style };
        if (ov.config) accConfig = { ...accConfig, ...ov.config };
        if (ov.config && countKey && countKey in ov.config) colsSet = true;
      }
      const style = clone(accStyle);
      const config = clone(accConfig);
      // Internal build-time markers never get persisted.
      delete config.__row;
      delete config.__cell;
      // A list's string is its own setting: grid-product "custom" reads `columns`, slider-product
      // "fixed" reads `item_show`, post-list "fixed" `posts_per_row`; dropped, it fell back to
      // auto-fit and ignored them.
      if (typeof config.responsive !== "string" || !countKey) delete config.responsive;
      else {
        // The posts lists spell it "auto_fit", the others "autofit"; the wrong one prints no columns.
        if (/^auto_?fit$/.test(config.responsive)) config.responsive = countKey === "posts_per_row" ? "auto_fit" : "autofit";
        // A fixed count with no per-breakpoint one would keep 4–6 cards across a phone: ≤3 on a
        // tablet, ≤2 on a phone unless the author set them.
        else if (!colsSet && (bp === "bp3" || bp === "bp4") && Number(config[countKey]) > 0)
          config[countKey] = Math.min(Number(config[countKey]), bp === "bp3" ? 3 : 2);
      }
      // Shrink oversized fonts / tall images on tablet & mobile by default (author diffs win).
      applyAutoResponsive(node, bp, rt.style || {}, style);
      if (isSection) {
        const g = genGridByBp(minW);
        // Rows a breakpoint set for itself (same count: smaller spacer rows on a phone) cascade like the rest.
        const rowsAt = Array.isArray(accConfig.rows) && accConfig.rows.length === baseConfig.rows?.length ? accConfig.rows : baseConfig.rows;
        const sectionRows = rowsAt && rowsAt.length ? clone(rowsAt) : clone(g.rows);
        config.columns = sectionColumns(bp, minW);
        config.rows = sectionRows;
        config.grid = `3x${sectionRows.length}`;
        config.heightUnit = config.heightUnit || "auto";
      }
      // A multi-column row collapses to fewer columns on smaller screens so cards never
      // shrink to slivers: recompute the grid + this container's columns per breakpoint.
      if (rowMeta) {
        // A cell hidden at this breakpoint (isHidden → display:none) leaves no empty column: the
        // shown cells take the slots in order (each cell reads its slot from __cell.slot).
        const kids = node.children || [];
        const shown = kids.map((_: any, i: number) => i).filter((i: number) => !hiddenAt(kids[i], bp));
        const count = shown.length === kids.length ? rowMeta.count : Math.max(1, shown.length);
        kids.forEach((ch: any) => {
          const cm = ch.runtime?.config?.__cell;
          if (cm) (cm.slot ??= {})[bp] = [Math.max(0, shown.indexOf(kids.indexOf(ch))), count];
        });
        const k = Math.min(colsForBp(rowMeta, bp), count);
        const leads = rowMeta.lead && k < count && count > 1;
        const nrows = leads ? 1 + Math.ceil((count - 1) / k) : Math.ceil(count / k);
        const base = Array.isArray(baseConfig.columns) && baseConfig.columns.length === rowMeta.cols ? baseConfig.columns : null;
        // One per line: the line is the column (a max-content track would let a carousel or a
        // %-wide box grow to all its content and push the page sideways).
        // (Only where a shown piece takes a share of its track: content-sized texts in a hug row
        // keep the max-content track, which holds them at the left instead of centred.)
        const shares = shown.some((i: number) => {
          const rt = kids[i].runtime || {};
          return kids[i].type === "carousel" || (rt.responsive?.[bp]?.config?.widthUnit ?? rt.config?.widthUnit ?? "%") === "%";
        });
        config.columns =
          k === 1 && (!rowMeta.hug || shares)
            ? [{ unit: "fr", value: 1 }]
            : k === count && count === rowMeta.cols && rowMeta.colWidthsBp?.[bp]?.length === count
            ? clone(rowMeta.colWidthsBp[bp])
            : k === count && base
            ? clone(count === rowMeta.cols ? base : shown.map((i: number) => base[i]))
            : Array.from({ length: k }, () => (rowMeta.hug ? { unit: "max-c" } : { unit: "fr", value: 1 }));
        // A measured row wraps into content-sized rows (no 50px floor under a 20px link).
        config.rows = Array.from({ length: nrows }, () => (nrows === 1 ? rowTrack(rowMeta.rowMin != null ? { rowMin: rowMeta.rowMinBp?.[bp] ?? rowMeta.rowMin } : undefined) : rowTrack(rowMeta.rowMin != null ? { rowMin: 0 } : undefined)));
        config.grid = `${k}x${nrows}`;
        config.heightUnit = config.heightUnit || "auto";
      }
      // A cell repositions itself into the collapsed grid (wraps to a new row as needed).
      if (cellMeta) {
        const [idx, count] = cellMeta.slot?.[bp] ?? [cellMeta.index, cellMeta.count];
        const k = Math.max(1, Math.min(colsForBp(cellMeta, bp), count));
        // A lead cell spans the first line; the rest flow from the second.
        const leads = cellMeta.lead && k < count && count > 1;
        const at = leads ? idx - 1 : idx;
        const c = leads && idx === 0 ? 0 : ((at % k) + k) % k;
        const r = leads ? (idx === 0 ? 0 : 1 + Math.floor(at / k)) : Math.floor(idx / k);
        config.columnStart = c + 1;
        config.columnEnd = leads && idx === 0 ? k + 1 : c + 2;
        config.rowStart = r + 1;
        config.rowEnd = r + 2;
      }
      node[bp] = { style, config };
    }
    // Grid-placed nodes only: a fixed/absolute node anchored by right/bottom (a floating chat or
    // back-to-top button) must not gain a left/top that overrides its anchor.
    if (node.type !== "section")
      for (const bp of BREAKPOINT_KEYS) {
        const { style: st, config: cf } = node[bp];
        if ((cf.position || "default") !== "default") continue;
        if (st.top == null && st.bottom == null) st.top = 0;
        if (st.left == null && st.right == null) st.left = 0;
      }
    // A button the factory sizes to its content (widthUnit "auto") still needs a width and
    // relWidth: the editor's W field reads style.width ("undefinedauto") and a unit switch
    // computes parent*relWidth/100 (NaN).
    if (baseConfig.widthUnit === "auto")
      for (const bp of BREAKPOINT_KEYS) {
        const st = node[bp].style;
        if (st.width == null) st.width = Math.round(String(node.specials?.text || "").replace(/<[^>]*>/g, "").length * 9 + 56);
        if (node[bp].config.relWidth == null) node[bp].config.relWidth = 100;
      }
    markAsyncIfDiverged(node);
    delete node.runtime;
    if (site) remapToSiteBreakpoints(node, site);
  }

  for (const child of node.children || []) expandNodeToBreakpoints(child, site);
  return node;
}

/**
 * Convert a freshly-built page source (whose nodes carry `runtime`) into the shape the
 * storefront actually renders: every node gets bp1..bp4 `{style,config}` and `runtime`
 * is removed. MUST be called before saving a page built with new_section/new_element —
 * otherwise the page renders with no styling or grid placement.
 */
export function finalizeForRender(source: any, siteBreakpoints?: SiteBreakpoints, defaultGrid?: Record<string, any> | null): any {
  const sections = source && Array.isArray(source.sections) ? source.sections : [];
  const custom = customBreakpoints(siteBreakpoints);
  siteGrid = defaultGrid && typeof defaultGrid === "object" ? defaultGrid : null;
  try {
    for (const s of sections) expandNodeToBreakpoints(s, custom);
  } finally {
    siteGrid = null;
  }
  walk(source, nameLikeEditor);
  // Children have their bp layers only now: padding on a grid box → spacer tracks.
  walk(source, (n) => {
    if (GRID_TYPES.has(n?.type)) for (const k of Object.keys(n)) if (/^bp\d+$/.test(k)) padToTracks(n, k);
  });
  return source;
}

const PAD_KEYS = ["padding", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft"];
const hasPadding = (st: any) => !!st && PAD_KEYS.some((k) => st[k] != null && st[k] !== "");
/** style.padding (px) on a saved grid box → a px column left/right and a px row top/bottom, the
 *  children moved one cell in. The storefront prints padding (build_style) but the editor never
 *  applies it (ElementWrapper.vue style whitelist): converted, both show the same box. A spacer
 *  track also gets the column/row gap, so it is padding − gap. Left alone (PADDING warns) when it
 *  isn't px, is smaller than the gap, or a child has no cell in this layer. */
export function padToTracks(node: any, l: string): boolean {
  const st = node[l]?.style, cfg = node[l]?.config;
  if (node.type === "section" || !hasPadding(st) || !cfg || !Array.isArray(cfg.columns) || !Array.isArray(cfg.rows)) return false;
  const px = (v: any) => (v == null || v === "" ? undefined : /^-?\d+(\.\d+)?(px)?$/.test(String(v).trim()) ? parseFloat(v) : NaN);
  const parts = String(st.padding ?? "").trim().split(/\s+/).filter(Boolean).map(px) as number[];
  if (parts.length > 4) return false;
  const [t = 0, r = t, b = t, lf = r] = parts;
  const side = (k: string, d: number) => px(st[k]) ?? d;
  const [pt, pr, pb, pl] = [side("paddingTop", t), side("paddingRight", r), side("paddingBottom", b), side("paddingLeft", lf)];
  const cg = Number(cfg.columnGap) || 0, rg = Number(cfg.rowGap) || 0;
  const ok = (v: number, gap: number) => Number.isFinite(v) && (v === 0 || v >= gap);
  if (!ok(pt, rg) || !ok(pb, rg) || !ok(pl, cg) || !ok(pr, cg)) return false;
  const kids = (Array.isArray(node.children) ? node.children : []).map((c: any) => c?.[l]?.config);
  if (kids.some((kc: any) => !kc || ((kc.position || "default") === "default" && kc.columnStart == null))) return false;
  for (const kc of kids) {
    if (kc.columnStart == null) continue;
    if (pl > 0) { kc.columnStart += 1; kc.columnEnd += 1; }
    if (pt > 0) { kc.rowStart += 1; kc.rowEnd += 1; }
    if (kc.lockCellGrid) kc.lockCellGrid = { columnStart: kc.columnStart, columnEnd: kc.columnEnd, rowStart: kc.rowStart, rowEnd: kc.rowEnd };
  }
  const row = (h: number) => ({ unit: "min/max", min: { unit: "px", absValue: h }, max: { unit: "px", absValue: h } });
  if (pl > 0) cfg.columns.unshift({ unit: "px", absValue: pl - cg });
  if (pr > 0) cfg.columns.push({ unit: "px", absValue: pr - cg });
  if (pt > 0) cfg.rows.unshift(row(pt - rg));
  if (pb > 0) cfg.rows.push(row(pb - rg));
  cfg.grid = `${cfg.columns.length}x${cfg.rows.length}`;
  for (const k of PAD_KEYS) delete st[k];
  return true;
}

/** The site's section grid (settings.defaultGrid, set by the editor per breakpoint), for the
 *  duration of one synchronous finalizeForRender. */
let siteGrid: Record<string, any> | null = null;
/** A section's columns at a breakpoint: the site's defaultGrid (what the editor's addBlankSection
 *  uses) when it is the usual 3-track centred grid, else the standard one for that width. */
function sectionColumns(bp: string, width: number) {
  const own = siteGrid?.[bp]?.columns;
  return clone(Array.isArray(own) && own.length === 3 && own.every((c: any) => c && typeof c === "object") ? own : genGridByBp(width).columns);
}

const FORM_PREFIX: Record<string, string> = {
  form_order: "ORDER", subscribe: "SUB", order_tracking: "TRACK", form_discount: "DISC", customer_data: "MEM",
  form_search_agency: "SAG", forgot_password: "FORGOT", reset_password: "RESET", reward_points: "POINTS",
  form_booking: "BOOKING", question_form: "QUESTION", course_form_submit: "COURSE-SUBMIT",
};
const MENU_PREFIX: Record<string, string> = { horizontal: "HOR", vertical: "VER", collapse: "COL", hamburger: "HAM" };
/** Names the editor gives forms and menus on drop (ElementDrag.vue handleNameForm): its form and
 *  menu pickers list elements by these names. */
function nameLikeEditor(node: any) {
  if (node.name || !node.id || (node.type !== "form" && node.type !== "menu")) return;
  const pre = (node.type === "form" ? FORM_PREFIX : MENU_PREFIX)[node.specials?.type];
  node.name = pre ? `${pre}-${node.id}` : node.id;
}

export { ELEMENT_TYPES };
