#!/usr/bin/env node
/**
 * Writes a site's own CMS import guide: each route, its sections in order,
 * and each section's props with their docs. Whoever wires the site to a CMS
 * starts from `docs/cms-import.md`.
 *
 * Usage
 *   npm run cms:guide
 *   options: --root .  --out docs/cms-import.md   (--out is relative to --root)
 *
 * Everything above `## Notes` is rewritten on each run, formatted by the site's
 * Prettier; Notes is kept as it is.
 * It reads page templates as text: the layout's direct children are the
 * sections, and any other child is reported as a known limit.
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { format, resolveConfig } from "prettier";
import { args } from "../measure/browser.ts";
import { pickedNames, readComponent, type Prop } from "../props.ts";

const opts = args();
const root = resolve(String(opts.root ?? "."));
const outFile = resolve(root, String(opts.out ?? "docs/cms-import.md"));

/* ---------------- reading a template ---------------- */

type Child = { label: string; component?: string; slotted?: boolean };
type Item =
  | { kind: "section"; file: string }
  | { kind: "view"; file: string; items: Item[] }
  | { kind: "stray"; label: string };

const VOID = new Set(
  "area base br col embed hr img input link meta source track wbr".split(" "),
);

// A quote opens a string only where a JS value can start: after `=`, `(`, `,`,
// `:`, `[`, `{`, `?`, `&`, `|`, `+`, `!` or `=>`, never in JSX text such as
// `<p>Don't</p>`.
const startsValue = (text: string, at: number) => {
  let j = at - 1;
  while (j >= 0 && /\s/.test(text[j])) j--;
  return (
    j < 0 || "=(,:[{?&|+!".includes(text[j]) || text.startsWith("=>", j - 1)
  );
};

// The index after the brace that closes an expression opened just before
// `from`. Braces inside a string don't count; a ' or " string ends at its line,
// a backtick string may run on.
const exprEnd = (text: string, from: number) => {
  let depth = 1;
  let quote = "";
  let end = from;
  for (; end < text.length && depth; end++) {
    const c = text[end];
    if (quote) {
      if (c === "\\") end++;
      else if (c === quote || (c === "\n" && quote !== "`")) quote = "";
    } else if ((c === '"' || c === "'" || c === "`") && startsValue(text, end))
      quote = c;
    else depth += c === "{" ? 1 : c === "}" ? -1 : 0;
  }
  return end;
};

// The tag opening at `i`. A `>` inside quotes or braces is code, not the end.
function tag(m: string, i: number) {
  let depth = 0;
  let quote = "";
  let j = i + 1;
  for (; j < m.length; j++) {
    const c = m[j];
    if (quote) {
      if (c === "\\" && depth) j++;
      else if (c === quote || (depth && c === "\n" && quote !== "`"))
        quote = "";
    } else if ((c === '"' || c === "'" || c === "`") && startsValue(m, j))
      quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && !depth) break;
  }
  const raw = m.slice(i + 1, j);
  return {
    name: /^\/?\s*([\w.:-]*)/.exec(raw)![1],
    closing: raw.startsWith("/"),
    selfClosing: raw.endsWith("/"),
    attrs: raw,
    end: j + 1,
  };
}

/** The direct children from `from` up to the closing tag of their parent. */
function children(m: string, from: number): { list: Child[]; end: number } {
  const list: Child[] = [];
  let i = from;
  while (i < m.length) {
    const c = m[i];
    if (c === "{") {
      const end = exprEnd(m, i + 1);
      // A comment, `{/* … */}` or a `{// …` line, renders nothing.
      if (
        !/^\s*((\/\*[\s\S]*?\*\/|\/\/.*(\n|$))\s*)*$/.test(
          m.slice(i + 1, end - 1),
        )
      )
        list.push({ label: "a `{…}` expression" });
      i = end;
    } else if (m.startsWith("<!--", i)) {
      const close = m.indexOf("-->", i);
      i = close < 0 ? m.length : close + 3;
    } else if (c === "<") {
      const t = tag(m, i);
      if (t.closing) return { list, end: t.end };
      i = t.end;
      if (!t.selfClosing && (t.name === "script" || t.name === "style")) {
        const close = m.indexOf(`</${t.name}>`, i);
        i = close < 0 ? m.length : close + t.name.length + 3;
      } else if (!t.selfClosing && !VOID.has(t.name)) i = children(m, i).end;
      list.push({
        label: `\`<${t.name}>\``,
        component: /^[A-Z]/.test(t.name) ? t.name : undefined,
        slotted: /\sslot=/.test(t.attrs),
      });
    } else if (/\s/.test(c)) i++;
    else {
      list.push({ label: "loose text" });
      while (i < m.length && m[i] !== "<" && m[i] !== "{") i++;
    }
  }
  return { list, end: m.length };
}

const importsOf = (frontmatter: string) =>
  [
    ...frontmatter.matchAll(
      /\bimport\s+(\w+)\s*(?:,\s*\{[^}]*\})?\s+from\s+["']([^"']+)["']/g,
    ),
  ].map((m) => ({ name: m[1], spec: m[2] }));

const resolveSpec = (file: string, spec: string) =>
  spec.startsWith("@/")
    ? join(root, "src", spec.slice(2))
    : spec.startsWith(".")
      ? resolve(dirname(file), spec)
      : null;

const rel = (file: string) => relative(root, file).split("\\").join("/");
const name = (file: string) => basename(file, ".astro");
const isSection = (path: string) =>
  /^src\/components\/(content|section)\//.test(path);

/**
 * What a template draws: the layout's direct children, or the markup's own
 * when it has no layout (a view). A view is a component, outside the library
 * folders, whose own top level holds a section; it is read one level down.
 */
function read(file: string, depth = 0): Item[] {
  const src = readFileSync(file, "utf8");
  const [, fm = "", markup = src] =
    /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(src) ?? [];
  const imports = importsOf(fm);
  const layouts = imports
    .filter((i) => i.spec.includes("/layouts/"))
    .map((i) => i.name);
  const open = layouts.length
    ? new RegExp(`<(?:${layouts.join("|")})(?=[\\s/>])`).exec(markup)
    : null;
  const { list } = open
    ? children(markup, tag(markup, open.index).end)
    : children(markup, 0);

  return list.map((child): Item => {
    const spec =
      child.component && imports.find((i) => i.name === child.component)?.spec;
    const path = spec ? resolveSpec(file, spec) : null;
    const stray = {
      kind: "stray",
      label: child.slotted ? `${child.label} with a slot` : child.label,
    } as const;
    if (!path || child.slotted || !rel(path).startsWith("src/")) return stray;
    if (isSection(rel(path))) return { kind: "section", file: rel(path) };
    if (
      depth ||
      rel(path).startsWith("src/components/global/") ||
      !existsSync(path)
    )
      return stray;
    const inner = read(path, 1);
    return inner.some((i) => i.kind === "section")
      ? { kind: "view", file: rel(path), items: inner }
      : stray;
  });
}

/* ---------------- the guide ---------------- */

const cell = (s: string) => s.replace(/\|/g, "\\|");

// Prettier pads the columns when the guide is written.
const table = (head: string[], rows: string[][]) =>
  [head, head.map(() => "---"), ...rows]
    .map((r) => `| ${r.map(cell).join(" | ")} |`)
    .join("\n");

// A component's own props: what it unpacks from `Astro.props`, plus what it
// picks from another component (those pass through `...rest`). A type's
// fields, such as an item's, are unpacked inside a map, so they get a table of
// their own. With no unpacking to go by, every prop is its own. `render` and
// `class` are not content.
const propsTable = (file: string) => {
  const { props, destructured } = readComponent(file);
  const unpacked = new Set([
    ...destructured,
    ...pickedNames(readFileSync(file, "utf8")),
  ]);
  const isOwn = (p: Prop) => !destructured.length || unpacked.has(p.name);
  const content = props.filter(
    (p) => p.name !== "render" && p.name !== "class",
  );
  const own = content.filter(isOwn);
  // ponytail: one Item fields table, however many item types the fields come
  // from; split it by type if a section with two item types needs it.
  const fields = content.filter((p) => !isOwn(p));
  const rows = (list: Prop[]) =>
    list.map((p) => [`\`${p.name}\``, `\`${p.type}\``, p.doc ?? "—"]);
  return [
    own.length
      ? table(["Prop", "Type", "Description"], rows(own))
      : "No props.",
    ...(fields.length
      ? [
          "#### Item fields",
          table(["Field", "Type", "Description"], rows(fields)),
        ]
      : []),
  ].join("\n\n");
};

const route = (file: string) => {
  const r = file.replace(/\.astro$/, "").replace(/(^|\/)index$/, "");
  return /^[45]\d\d$/.test(r) ? r : `/${r}`;
};
const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const pagesDir = join(root, "src/pages");
const files = existsSync(pagesDir)
  ? readdirSync(pagesDir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) =>
        relative(pagesDir, join(e.parentPath, e.name)).split("\\").join("/"),
      )
      // Astro routes nothing whose path has a segment starting with `_`.
      .filter((f) => !f.split("/").some((part) => part.startsWith("_")))
      .sort()
  : [];

const pages = files
  .filter((f) => f.endsWith(".astro"))
  .map((f) => ({
    route: route(f),
    file: `src/pages/${f}`,
    items: read(join(pagesDir, f)),
  }))
  .sort((a, b) => byText(a.route, b.route));

const sections = new Map<string, string>(); // file → name
for (const p of pages)
  for (const i of p.items) {
    if (i.kind === "section") sections.set(i.file, name(i.file));
    if (i.kind === "view")
      for (const s of i.items)
        if (s.kind === "section") sections.set(s.file, name(s.file));
  }
const sorted = [...sections].sort((a, b) => byText(a[1], b[1]));

const pageRows = pages.map((p) => [
  `\`${p.route}\``,
  `\`${p.file}\``,
  p.items
    .flatMap((i) =>
      i.kind === "section"
        ? [name(i.file)]
        : i.kind === "view"
          ? [
              `View → \`${i.file}\`: ${i.items.flatMap((s) => (s.kind === "section" ? [name(s.file)] : [])).join(" · ")}`,
            ]
          : [],
    )
    .join(" · ") || "—",
]);

// A library component a section imports, with the props typed as a union of
// string literals. `tag` and `type` choose an HTML element or its behaviour,
// not a look, so they are no variant.
const literals = /^("[^"]*"|'[^']*')(\s*\|\s*("[^"]*"|'[^']*'))+$/;
const shared = new Map<string, { variants: string[]; usedIn: Set<string> }>();
for (const [file, section] of sorted)
  for (const { spec } of importsOf(readFileSync(join(root, file), "utf8"))) {
    const path = resolveSpec(join(root, file), spec);
    const at = path && rel(path);
    if (
      !at ||
      !/^src\/components\/.+\.astro$/.test(at) ||
      /^src\/components\/(content|section|global)\//.test(at) ||
      !existsSync(path)
    )
      continue;
    if (!shared.has(at)) {
      const variants = readComponent(path)
        .props.filter(
          (p) => p.name !== "tag" && p.name !== "type" && literals.test(p.type),
        )
        .map(
          (p) =>
            `${p.name}: ${p.type
              .split("|")
              .map((v) => v.trim().slice(1, -1))
              .join(", ")}`,
        );
      shared.set(at, { variants, usedIn: new Set() });
    }
    shared.get(at)!.usedIn.add(section);
  }
const sharedRows = [...shared]
  .filter(([, s]) => s.variants.length)
  .map(([file, s]) => [
    `\`${name(file)}\``,
    s.variants.join("; "),
    [...s.usedIn].sort().join(", "),
  ])
  .sort((a, b) => byText(a[0], b[0]));

// What the guide can't model.
const limits: string[] = [];
const drawnBy = new Map<string, string[]>();
for (const p of pages)
  for (const i of p.items)
    if (i.kind === "view")
      drawnBy.set(i.file, [
        ...new Set([...(drawnBy.get(i.file) ?? []), p.route]),
      ]);
for (const [file, routes] of drawnBy)
  if (routes.length > 1)
    limits.push(
      `${routes.map((r) => `\`${r}\``).join(", ")} draw one shared view, \`${file}\`. Each route passes its own page id down to it (rule 11).`,
    );
for (const p of pages)
  if (p.file.includes("["))
    limits.push(
      `\`${p.route}\` (\`${p.file}\`) is one page per collection entry, and its fields are the collection's.`,
    );
for (const p of pages)
  for (const i of p.items)
    for (const [stray, where] of i.kind === "view"
      ? i.items.map((s) => [s, ` in \`${name(i.file)}\``] as const)
      : [[i, ""] as const])
      if (stray.kind === "stray")
        limits.push(
          `\`${p.route}\` has ${stray.label}${where} among its sections, and a CMS has no section for it (rule 5).`,
        );
for (const f of files.filter((f) => /\.(md|mdx|html)$/.test(f)))
  limits.push(
    `\`src/pages/${f}\` is not read: a Markdown or HTML page has no sections to list.`,
  );

const chrome = ["Nav", "Footer"]
  .map((n) => `src/components/global/${n}.astro`)
  .filter((f) => existsSync(join(root, f)));

const head = `# CMS import

Generated by \`npm run cms:guide\`. Everything above Notes is rewritten on each run.

## Pages

${table(["Route", "File", "Sections, in order"], pageRows)}

## Page SEO

A page's title, description, canonical URL, share image and robots belong to the page itself in the CMS; no section carries them.

## Structure rules

These come from \`TRIX.md\` → CMS-ready.

- A page is a run of section components inside the layout, with nothing between them (rule 5).
- A section renders one root element (rule 4).
- Nav and Footer belong to the layout, never to a page: a CMS fills them once for the whole site (rule 7).
- JSON-LD goes through the layout's \`schema\`, never through a section (rule 6).

## Sections

${sorted.length ? sorted.map(([file, n]) => `### ${n}\n\n\`${file}\`\n\n${propsTable(join(root, file))}`).join("\n\n") : "None found."}

${chrome.length ? `## Chrome\n\n${chrome.map((f) => `### ${name(f)}\n\n\`${f}\`\n\n${propsTable(join(root, f))}`).join("\n\n")}\n\n` : ""}${sharedRows.length ? `## Shared parts\n\n${table(["Component", "Variants", "Used in"], sharedRows)}\n\n` : ""}## Not content

Anything \`aria-hidden\`, anything inside \`role="img"\`, and decoration stay in code with no field. A mock-up's label prop is a field.

## Known limits

${limits.length ? limits.map((l) => `- ${l}`).join("\n") : "None found."}

`;

const existing = existsSync(outFile) ? readFileSync(outFile, "utf8") : "";
const at = existing.search(/^## Notes$/m);
// A guide written by hand has no Notes heading: rewriting it would lose it.
if (existing.trim() && at < 0) {
  console.error(
    `${rel(outFile)} exists without a "## Notes" heading, so nothing was written. Move what should stay under a "## Notes" heading at its end, or delete the file, then run again.`,
  );
  process.exit(1);
}
const notes =
  at < 0
    ? "## Notes\n\nWhat the generator can't see, such as text a script writes or a form's fixed fields, goes here. The next run keeps it.\n"
    : existing.slice(at);

// Written as the site's own Prettier writes Markdown, so its `format:check`
// passes. Notes stay as they are.
const formatted = await format(head, {
  ...(await resolveConfig(outFile)),
  parser: "markdown",
});
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${formatted}\n${notes}`);
console.log(
  `Wrote ${rel(outFile)}: ${pages.length} routes, ${sections.size} sections.`,
);
