// Tool families: one MCP tool per domain, the operation picked by `action` — the way sbuilder's
// sb_store / sb_collection keep ~40 tools for a whole platform. The action names ARE the old tool
// names, so every guide and description that says "call new_section" still reads right, and
// invoke_tool keeps accepting the old names. Members are registered exactly as before (the
// collector in registry.ts); a family only changes how they are exposed.
import { z } from "zod";
import { EXAMPLES } from "./examples.js";

export interface FamilyMember {
  name: string;
  description: string;
  shape: Record<string, any>;
  handler: (args: any, extra?: any) => any;
}

/** family tool name → [one-line purpose, member tool names]. Order = order shown to the model. */
export const FAMILIES: Record<string, [string, string[]]> = {
  page: ["Pages of the current site: CRUD, source, content text, preview", [
    "list_pages", "create_page", "update_page", "delete_page", "get_page_source", "update_page_source", "list_page_contents", "update_page_content", "preview_page",
  ]],
  page_element: ["Read and edit single elements on a saved page, or append a section", [
    "search_page_elements", "get_page_element", "update_page_element", "update_page_elements", "add_section",
  ]],
  page_draft: ["Build a page section by section in a draft, then commit it as one save", [
    "start_page_draft", "add_draft_section", "get_page_draft", "list_page_drafts", "commit_page_draft", "clear_page_draft",
  ]],
  builder_ref: ["Reference for composing pages: guides, elements, events, bindings, schema, templates", [
    "get_build_guide", "get_intake_guide", "list_elements", "get_element", "list_events", "list_bindings", "get_page_schema", "list_section_templates",
  ]],
  clone: ["Copy a web page as native sections, review the clone, audit layout, or read a page as a blueprint (ingest_*)", [
    "clone_page", "review_clone", "audit_page", "get_clone_script", "ingest_url", "ingest_html",
  ]],
  compose: ["Create element nodes from the factory (never hand-write nodes)", [
    "new_element", "new_section", "new_row", "new_page_skeleton",
  ]],
  global_source: ["Site-wide sources (popups, cart drawer, header/footer sources)", [
    "list_global_sources", "get_global_source_detail", "create_global_source", "update_global_source", "delete_global_source",
    "search_global_source_elements", "get_global_source_element", "update_global_source_element", "update_global_source_elements",
    "get_global_source_contents", "update_global_source_contents",
  ]],
  global_section: ["Global header/footer/custom sections shown on every page", [
    "list_global_sections", "get_global_section", "create_global_section", "delete_global_section", "search_global_section_elements", "get_global_section_element",
  ]],
  site_code: ["Custom code, site-wide or for ONE page (native first: refused when an element can do it)", [
    "get_site_custom_code", "update_site_custom_code", "append_site_custom_code", "get_page_custom_code", "update_page_custom_code",
  ]],
  theme: ["Site themes and templates", ["list_themes", "semantic_search_themes", "list_template_themes", "create_site_from_template"]],
  product: ["Products of the store", ["list_products", "get_product", "create_product", "update_product", "delete_product", "set_product_published"]],
  product_category: ["Product categories", ["list_categories", "create_product_category", "update_product_category", "delete_product_category"]],
  promotion: ["Promotions and combos", ["list_promotions", "search_promotions", "get_promotion", "get_promotion_items", "get_active_promotions", "list_combos", "get_combo_items"]],
  order: ["Orders and customers", ["list_orders", "get_order", "list_customers", "find_customer"]],
  blog: ["Blog articles and blog categories", ["list_articles", "get_article", "create_article", "update_article", "delete_article", "create_blog_category", "update_blog_category"]],
  collection: ["CMS collections (custom data tables) and their records", ["list_collections", "get_collection", "create_collection", "update_collection_columns", "delete_collection", "query_collection_records"]],
  cms_function: ["CMS files and HTTP functions (backend code): read, edit, version, run", [
    "get_http_function", "get_http_function_snippet", "edit_http_function", "update_http_function", "create_cms_file", "update_cms_file",
    "save_file_version", "restore_file_version", "run_function",
  ]],
  app: ["Apps of the site (install, configure, remove)", ["list_apps", "get_app", "install_app", "uninstall_app"]],
  cached_result: ["Large results kept server-side: list and page through them", ["list_cached_results", "read_cached_result"]],
};

/** First sentence of `d` (a sentence ends at ". ", not inside "e.g. " / "i.e. " / "etc. " / "vs. "),
 *  capped at `max` chars on a word boundary. */
const cutSentence = (d: string, min: number, max: number) => {
  const one = d.replace(/\s+/g, " ").trim();
  const cut = one.search(/(?<!\b(?:e\.g|i\.e|etc|vs))(?<=[a-z0-9)\]"'])\.\s/i);
  const s = cut > min ? one.slice(0, cut + 1) : one;
  if (s.length <= max) return s;
  const head = s.slice(0, max - 1);
  const sp = head.lastIndexOf(" ");
  return `${sp > max * 0.6 ? head.slice(0, sp) : head}…`;
};
/** The per-action line in the family description. */
const firstSentence = (d: string) => cutSentence(d, 20, 110);

/** Safety switches repeat across families: one short, complete wording instead of a clipped one. */
const SAFETY: Record<string, string> = {
  dry_run: "true = preview, false = apply",
  allow_shrink: "Permit shrinking >50% (only when native elements replaced bulky code)",
  native_gap: "Only if code was refused: the need, what you checked, what it lacks",
};

/** A parameter's type in words, from its JSON Schema: "boolean", "integer", "array", "object",
 *  "enum a|b|c" (short lists only). A plain string, or anything-goes, has none. */
const typeWord = (p: any): string | undefined => {
  if (p.enum) return p.enum.join("|").length <= 45 ? `enum ${p.enum.join("|")}` : undefined;
  return typeof p.type === "string" && p.type !== "string" ? p.type : undefined;
};
const shortDesc = (d: string | undefined) => (d ? cutSentence(d, 10, 70) : undefined);

/** A sample call with the tool's required arguments (else, outside a family, its first one) at typed
 *  sample values. It goes in inputSchema.examples (JSON Schema keyword) — where scanners such as
 *  verifymcp.io look for usage examples; an "Example:" line in the description is not counted. */
export function exampleArgs(shape: Record<string, any>, fixed: Record<string, unknown> = {}): Record<string, unknown> {
  const js: any = z.toJSONSchema(z.object(shape), { unrepresentable: "any", io: "input" });
  const props = js.properties ?? {};
  const keys: string[] = js.required?.length ? js.required : Object.keys(fixed).length ? [] : Object.keys(props).slice(0, 1);
  const args: Record<string, unknown> = { ...fixed };
  for (const k of keys) {
    const p = props[k] ?? {};
    args[k] = p.enum?.[0] ?? p.const ?? ({ number: 1, integer: 1, boolean: true, array: [], object: {} } as any)[p.type] ?? `<${k}>`;
  }
  return args;
}

/** A tool's sample calls: the curated ones (examples.ts), else one generated from its shape. The
 *  first goes in inputSchema.examples; help:true, an invalid call and search_tools show them all. */
export const examplesOf = (name: string, shape: Record<string, any>, fixed: Record<string, unknown> = {}, alias?: Record<string, string>): Record<string, unknown>[] =>
  Object.hasOwn(EXAMPLES, name) ? EXAMPLES[name].map((e) => ({ ...fixed, ...rename(e, alias) })) : [exampleArgs(rename(shape, alias), fixed)];

/** A member argument named like the family's own `action` / `help` cannot be passed through the
 *  family under that name (edit_http_function's `action` was unreachable): it gets another name
 *  there, and keeps its own in invoke_tool. member → { own name: name in the family }. */
const ALIAS: Record<string, Record<string, string>> = { edit_http_function: { action: "edit_action" } };
const rename = <T>(o: Record<string, T>, map: Record<string, string> = {}): Record<string, T> =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [map[k] ?? k, v]));
const flip = (map: Record<string, string>) => Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k]));

/** A member's sample calls as family calls: { action: <member>, …its arguments under their family names }. */
export const familyExamples = (m: { name: string; shape: Record<string, any> }) => examplesOf(m.name, m.shape, { action: m.name }, ALIAS[m.name]);
/** For "call it as family({ action })": the member arguments that have another name there. */
export const aliasNote = (member: string) =>
  Object.entries(ALIAS[member] ?? {}).map(([own, fam]) => ` ${member}'s own "${own}" argument is "${fam}" there.`).join("");

/** The union of the members' arguments, all optional (each action re-checks its own full shape).
 *  The schema of every argument is untyped and STAYS so: that is the surface clients have had since
 *  zod 4, and verifymcp.io scores a type added to a published parameter as a breaking change
 *  (stability, 30 days). The type is told where a change is free — at the front of the description:
 *  "integer: Capture width in px". No type word when the actions that take the name disagree. */
function unionShape(members: FamilyMember[]) {
  const desc: Record<string, string | undefined> = {};
  const types: Record<string, Set<string | undefined>> = {};
  const owners: Record<string, string[]> = {};
  for (const m of members) {
    const props: Record<string, any> = (z.toJSONSchema(z.object(m.shape), { unrepresentable: "any", io: "input" }) as any).properties ?? {};
    for (const [k, p] of Object.entries(props)) {
      (owners[k] ||= []).push(m.name);
      (types[k] ||= new Set()).add(typeWord(p));
      desc[k] ??= p.description;
    }
  }
  const shape: Record<string, any> = {};
  for (const k of Object.keys(owners)) {
    const t = [...types[k]];
    const type = t.length === 1 ? t[0] : t.every((x) => x === "integer" || x === "number") ? "number" : undefined;
    // owners are listed only when few: a long list costs more than help:true / the error message
    const who = owners[k].length <= 2 && owners[k].length < members.length ? ` [${owners[k].join(", ")}]` : "";
    shape[k] = z.any().optional().describe(`${type ? `${type}: ` : ""}${SAFETY[k] ?? shortDesc(desc[k]) ?? k.replace(/_/g, " ")}${who}`);
  }
  return shape;
}

export function familyTool(name: string, purpose: string, entries: FamilyMember[]) {
  // each member as the family sees it: a clashing argument under its family name (ALIAS)
  const members = entries.map((e) => {
    const alias = ALIAS[e.name];
    return alias ? { ...e, shape: rename(e.shape, alias), handler: (args: any, extra?: any) => e.handler(rename(args, flip(alias)), extra) } : e;
  });
  const actions = members.map((m) => m.name) as [string, ...string[]];
  const byName = new Map(members.map((m) => [m.name, m]));
  const description =
    `${purpose}.\n` +
    members.map((m) => `- ${m.name}: ${firstSentence(m.description)}`).join("\n");
  const samples = familyExamples;
  const example = samples(members[0])[0];
  const shape = {
    // cms_function went out with `action` optional and untyped (edit_http_function's own `action`
    // had taken its place). A required enum now would be a breaking change for verifymcp's stability
    // score, so there it stays loose in the schema and is checked in the handler.
    action: name === "cms_function" ? z.any().optional().describe("Operation to run: one of the actions above (required)") : z.enum(actions).describe("Operation to run"),
    help: z.boolean().optional().describe("Return the action's docs and schema instead of running it"),
    ...unionShape(members),
  };
  const handler = async (args: any, extra?: any) => {
    const { action, help, ...rest } = args || {};
    const m = byName.get(action);
    if (!m)
      return { content: [{ type: "text" as const, text: `Error: ${name} needs action, one of: ${actions.join(", ")}.${actions.map(aliasNote).join("")}` }], isError: true };
    if (help) {
      const schema = z.toJSONSchema(z.object(m.shape), { unrepresentable: "any" });
      return { content: [{ type: "text" as const, text: JSON.stringify({ action, description: m.description, examples: samples(m), input_schema: schema }) }] };
    }
    const parsed = z.object(m.shape).strict().safeParse(rest);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("; ");
      const allowed = Object.keys(m.shape);
      return {
        content: [{ type: "text" as const, text: `Error: invalid arguments for ${name}{action:"${action}"}: ${issues}. It takes: ${allowed.join(", ") || "no arguments"} (help:true for details). Example: ${JSON.stringify(samples(m)[0])}` }],
        isError: true,
      };
    }
    return m.handler(parsed.data, extra);
  };
  return { description, shape, example, handler };
}

/** Family name for a member tool (for the system prompt / search results). */
export const FAMILY_OF: Record<string, string> = Object.fromEntries(
  Object.entries(FAMILIES).flatMap(([fam, [, members]]) => members.map((m) => [m, fam]))
);
