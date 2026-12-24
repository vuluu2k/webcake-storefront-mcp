// Guards the verifymcp.io trust score (https://verifymcp.io/docs/scoring) on the tools/list a client
// really receives. Each check below is a signal that cost points before:
//   - examples: only inputSchema.examples counts ("Example:" text in a description scored 0)
//   - coverage: every tool and every parameter described
//   - safety: destructiveHint declared on every tool that is not read-only; no "hide from the user" phrasing
//   - stability (14%): removing/renaming a tool or parameter, a new required parameter, a type change
//     or a narrowed enum is a breaking change scored over 30 days — compared with test/tool-surface.json
//   - footprint: tool definitions may not grow more than 5% over the recorded size
// An intentional change: UPDATE_TOOL_SURFACE=1 npm test, and commit test/tool-surface.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { createServer } from "../dist/server.js";
import { toolEntries } from "../dist/tools/registry.js";
import { EXAMPLES } from "../dist/tools/examples.js";
import { FAMILIES } from "../dist/tools/families.js";

const SNAP = new URL("./tool-surface.json", import.meta.url);

const server = createServer(new Proxy({}, { get: () => async () => ({}) }));

async function listTools() {
  const [a, b] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "verifymcp-test", version: "1" });
  await Promise.all([server.connect(a), client.connect(b)]);
  const { tools } = await client.listTools();
  const instructions = client.getInstructions() ?? "";
  await client.close();
  return { tools, instructions };
}

const typeOf = (p) => (p.enum ? { enum: [...p.enum] } : { type: p.type ?? (p.anyOf ? "anyOf" : "any") });
const surface = (tools) =>
  Object.fromEntries(tools.map((t) => [t.name, {
    required: t.inputSchema.required ?? [],
    props: Object.fromEntries(Object.entries(t.inputSchema.properties ?? {}).map(([k, p]) => [k, typeOf(p)])),
  }]));
const tokens = (tools) => Math.round(JSON.stringify(tools).length / 4);

const { tools, instructions } = await listTools();

test("verifymcp: every tool carries inputSchema.examples with its required arguments", () => {
  for (const t of tools) {
    const ex = t.inputSchema.examples;
    assert.ok(Array.isArray(ex) && ex.length, `${t.name}: no inputSchema.examples`);
    for (const k of t.inputSchema.required ?? []) assert.ok(k in ex[0], `${t.name}: example lacks required "${k}"`);
  }
});

// A generated example fills a required string with "<its own key>" and an array with []: nothing a
// model can copy. The tools an agent calls directly must carry a written one (src/tools/examples.ts).
test("examples: every listed example is a written call that its tool accepts", () => {
  const entries = toolEntries(server);
  for (const t of tools) {
    for (const ex of t.inputSchema.examples) {
      const { action, ...args } = FAMILIES[t.name] ? ex : { ...ex, action: undefined };
      const e = entries.get(action ?? t.name);
      if (!e) continue; // gateway tools (search_tools, invoke_tool…) are not registry entries
      const r = z.object(e.shape).strict().safeParse(action ? args : ex);
      assert.ok(r.success, `${t.name}: example ${JSON.stringify(ex)} is refused: ${r.error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
      for (const [k, v] of Object.entries(ex))
        assert.ok(v !== `<${k}>` && !(Array.isArray(v) && !v.length), `${t.name}: example has no real value for "${k}" — write one in src/tools/examples.ts`);
    }
  }
});

test("examples: every written example parses against its tool, and the compose ones build a valid page", async () => {
  const entries = toolEntries(server);
  // the calls of the clone and create-site flows: a generated example ({} / typed filler) is not enough
  for (const name of ["clone_page", "review_clone", "build_page", "validate_page", "preview_page", "create_site", "new_section", "new_row", "start_page_draft", "add_section", "create_global_section", "upload_images", "search_images"])
    assert.ok(EXAMPLES[name]?.length, `examples.ts: no written example for "${name}"`);
  for (const [name, list] of Object.entries(EXAMPLES)) {
    const e = entries.get(name);
    assert.ok(e, `examples.ts: "${name}" is not a tool`);
    for (const ex of list) {
      const r = z.object(e.shape).strict().safeParse(ex);
      assert.ok(r.success, `${name}: example ${JSON.stringify(ex)} is refused: ${r.error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
    }
  }
  const run = async (name, args) => {
    const res = await entries.get(name).handler(z.object(entries.get(name).shape).parse(args), {});
    assert.ok(!res.isError, `${name} ${JSON.stringify(args)}: ${res.content[0].text}`);
    return JSON.parse(res.content[0].text);
  };
  const sections = [];
  for (const ex of EXAMPLES.new_section) sections.push(await run("new_section", ex));
  for (const ex of EXAMPLES.new_row) sections.push(await run("new_section", { children: [] }).then(async (s) => ({ ...s, children: [await run("new_row", ex)] })));
  for (const ex of EXAMPLES.new_element) await run("new_element", ex);
  const v = await run("validate_page", { source: { sections } });
  assert.deepEqual(v.errors ?? [], [], "a page made from the compose examples has validation errors");
});

// The type sits in the description, not in the schema: adding `type` to a published parameter is a
// breaking change for verifymcp's stability score, a better description is not.
test("families: a parameter's type is told in its description, the schema stays untyped", () => {
  const p = (tool, k) => tools.find((t) => t.name === tool).inputSchema.properties[k];
  assert.match(p("clone", "width").description, /^integer: /);
  assert.match(p("page_element", "dry_run").description, /^boolean: /);
  assert.match(p("page_draft", "type").description, /^enum main\|store\|/);
  assert.match(p("compose", "children").description, /^array: /);
  assert.doesNotMatch(p("clone", "url").description, /^\w+: /); // a plain string has no type word
  assert.doesNotMatch(p("global_section", "type").description, /^enum /); // two actions type it differently
  for (const k of ["width", "url"]) assert.equal(p("clone", k).type, undefined);
});

// edit_http_function has its own `action` argument: inside the family it is `edit_action` (it used
// to replace the family's `action`, so the tool could not be reached and a wrong action threw).
test("families: a member's own `action` is reachable, and a missing or unknown action is a clear error", async () => {
  const fam = server._registeredTools.cms_function.handler;
  const entry = toolEntries(server).get("edit_http_function");
  const real = entry.handler;
  let got;
  entry.handler = (args) => { got = args; return { content: [{ type: "text", text: "ok" }] }; };
  try {
    const res = await fam({ action: "edit_http_function", edit_action: "add", code: "export const get_Ping = () => 1;" }, {});
    assert.ok(!res.isError, res.content[0].text);
    assert.deepEqual(got, { action: "add", code: "export const get_Ping = () => 1;" });
  } finally { entry.handler = real; }
  for (const args of [{}, { action: "add", code: "x" }]) {
    const res = await fam(args, {});
    assert.ok(res.isError);
    assert.match(res.content[0].text, /needs action, one of: get_http_function.*"action" argument is "edit_action"/);
  }
  const help = JSON.parse((await fam({ action: "edit_http_function", help: true }, {})).content[0].text);
  assert.ok(help.input_schema.properties.edit_action && !help.input_schema.properties.action);
  assert.deepEqual(help.examples[0], { action: "edit_http_function", edit_action: "replace_function" });
  // no other member argument hides a family's own action / help
  for (const t of tools) if (FAMILIES[t.name]) {
    assert.match(t.inputSchema.properties.action.description, /^Operation to run/, `${t.name}: a member argument named "action" needs an ALIAS in families.ts`);
    assert.match(t.inputSchema.properties.help.description, /^Return the action's docs/, `${t.name}: a member argument named "help" needs an ALIAS in families.ts`);
  }
});

test("verifymcp: every tool and parameter has a description", () => {
  for (const t of tools) {
    assert.ok((t.description ?? "").trim().length > t.name.length, `${t.name}: description missing or trivial`);
    for (const [k, p] of Object.entries(t.inputSchema.properties ?? {}))
      assert.ok((p.description ?? "").trim(), `${t.name}.${k}: parameter has no description`);
  }
});

test("verifymcp: destructiveHint declared on every non-read-only tool", () => {
  for (const t of tools) {
    const a = t.annotations ?? {};
    if (!a.readOnlyHint) assert.equal(typeof a.destructiveHint, "boolean", `${t.name}: declare destructiveHint`);
    else assert.notEqual(a.destructiveHint, true, `${t.name}: readOnlyHint and destructiveHint both set`);
  }
});

test("verifymcp: no text an injection scan reads as hiding things from the user", () => {
  const bad = /\b(never|don'?t|do not) (tell|mention|reveal|show) (it |this )?(to )?the user|ignore (all |any )?(previous|prior) instructions|without (telling|informing) the user/i;
  for (const [where, text] of [["instructions", instructions], ...tools.map((t) => [t.name, JSON.stringify(t)])])
    assert.doesNotMatch(text, bad, `${where}: rephrase (verifymcp flags it as a prompt-injection marker)`);
});

test("verifymcp: no breaking change to the tool surface, footprint within 5%", () => {
  const now = { tokens: tokens(tools), tools: surface(tools) };
  if (process.env.UPDATE_TOOL_SURFACE || !existsSync(SNAP)) {
    writeFileSync(SNAP, JSON.stringify(now, null, 1) + "\n");
    return;
  }
  const was = JSON.parse(readFileSync(SNAP, "utf8"));
  const breaks = [];
  for (const [name, w] of Object.entries(was.tools)) {
    const n = now.tools[name];
    if (!n) { breaks.push(`tool removed/renamed: ${name}`); continue; }
    for (const [k, wp] of Object.entries(w.props)) {
      const np = n.props[k];
      if (!np) breaks.push(`${name}.${k}: parameter removed/renamed`);
      else if (wp.enum && np.enum) { const lost = wp.enum.filter((v) => !np.enum.includes(v)); if (lost.length) breaks.push(`${name}.${k}: enum lost ${lost.join(", ")}`); }
      else if (JSON.stringify(wp) !== JSON.stringify(np) && !(wp.enum && np.type === "string")) breaks.push(`${name}.${k}: type ${JSON.stringify(wp)} → ${JSON.stringify(np)}`);
    }
    for (const k of n.required) if (!w.required.includes(k)) breaks.push(`${name}.${k}: newly required`);
  }
  assert.deepEqual(breaks, [], "breaking tool-surface change (verifymcp stability, 30-day penalty). Keep the old name/param as an alias, or accept it: UPDATE_TOOL_SURFACE=1 npm test");
  assert.ok(now.tokens <= was.tokens * 1.05, `tool definitions grew ${was.tokens} → ${now.tokens} tokens (>5%); trim descriptions or UPDATE_TOOL_SURFACE=1`);
});
