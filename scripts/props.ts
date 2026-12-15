/**
 * Reads a component's props out of its frontmatter: every prop in the order
 * it is written, its tooltip, each type its union branches give it, and the
 * default it is unpacked with. The audit and the docs props tables both call
 * this one reader, so they can never tell two stories about a component. The
 * fields of its item types are read apart, as `items`.
 *
 * It matches text rather than parsing TypeScript. The frontmatter follows one
 * house style, and a reader with no compiler behind it can be bundled into
 * the docs build as it is.
 */

import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

export type Prop = {
  name: string;
  /** The type as the earliest branch declaring the prop writes it. */
  type: string;
  /** Every distinct type the branches give it, earliest first. */
  types: string[];
  optional: boolean;
  doc: string | null;
  default?: string;
};

/**
 * An object type a prop line names (`X`, `X[]`, `Array<X>`, `X | undefined`),
 * such as the type of a list's items: its fields are its own, never props.
 * No fields means the reader could not read it: written on one line, written
 * inline on the prop line (named `prop: { … }`), or imported from a path it
 * could not follow.
 */
export type Item = { name: string; fields: Prop[] };

type Reading = {
  props: Prop[];
  destructured: string[];
  multiBlock: boolean;
  items: Item[];
};

// A `type` or `interface` that starts a line opens a declaration: its name
// follows, then `=`, `<`, `{` or `extends`. An import's inline `type`, wrapped
// onto a line of its own or not, and the word in a string open nothing, and
// object literals such as icon maps are not API.
const opener =
  /^[ \t]*(?:export[ \t]+)?(type|interface)[ \t]+(\w+)(?=\s*(?:[<={]|extends\b))/gm;

// An optional `/** … */` tooltip, then the prop line: indent, name, `?`, `:`,
// the first line of its type, and any `|` lines that carry a union on.
const propLine =
  /(?:\/\*\*([\s\S]*?)\*\/\s*)?^\s{2,8}([A-Za-z_]\w*)(\??):\s*([^\n]+)((?:\n\s*\|[^\n]*)*)/gm;

const identifier = /^\s*([A-Za-z_]\w*)/;

/** The declaration starting at `from`, up to where it closes. */
function declaration(fm: string, from: number, isInterface: boolean) {
  let depth = 0;
  let opened = false;
  for (let i = from; i < fm.length; i++) {
    const c = fm[i];
    if (c === "{" || c === "(") {
      depth++;
      opened = true;
    } else if (c === "}" || c === ")") {
      depth--;
      // A type alias goes on past its brace: `& { … }` and union branches
      // follow it, and only the `;` closes it.
      if (isInterface && opened && depth === 0) return fm.slice(from, i + 2);
    } else if (c === ";" && depth === 0) {
      return fm.slice(from, i + 1);
    }
  }
  return fm.slice(from);
}

const typeText = (first: string, rest: string) => {
  let text = `${first} ${rest}`.replace(/\s+/g, " ").trim();
  if (text.endsWith(";")) text = text.slice(0, -1);
  return text.replace(/^\|\s*/, "");
};

const tooltip = (raw: string | undefined) =>
  raw
    ? raw
        .split("\n")
        .map((line) => line.replace(/^\s*\*\s?/, ""))
        .join("\n")
        .replace(/\s+/g, " ")
        .trim()
    : null;

/**
 * One line of a destructure, cut into its entries at the commas that sit
 * outside brackets and strings, so a one-line `const { a = 1, b }` gives each
 * name its own default. A `//` ends the line's entries.
 */
function entries(line: string): string[] {
  const found: string[] = [];
  let depth = 0;
  let quote = "";
  let from = 0;
  let i = 0;
  for (; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'" || c === "`") quote = c;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    else if (c === "/" && line[i + 1] === "/") break;
    else if (c === "," && depth <= 0) {
      found.push(line.slice(from, i).trim());
      from = i + 1;
    }
  }
  found.push(line.slice(from, i).trim());
  return found;
}

// A `never` line hands the prop to another branch of the union, and a quoted
// `type` only tells the branches apart: neither declares anything here.
const skipped = (name: string, type: string) =>
  type === "never" || (name === "type" && /^"[^"]*"$/.test(type));

// An object type written on the prop line itself, as `{ … }[]` or
// `Array<{ … }>`, not named.
const inline = /^(?:Array<\s*)?\{/;

/** Adds a declaration's prop lines to `byName`; true if one was new. */
function addTo(byName: Map<string, Prop>, text: string) {
  let added = false;
  let skipTo = 0;
  for (const m of text.matchAll(propLine)) {
    if (m.index < skipTo) continue;
    const [, raw, name, mark, first, rest] = m;
    let type = typeText(first, rest);
    // An inline type's own lines are its fields, never props: the type runs to
    // the end of the line its brace closes on, tooltips left out.
    if (inline.test(type)) {
      const from = m.index + m[0].length - first.length - rest.length;
      const brace = text.indexOf("{", from);
      const close = brace + declaration(text, brace, true).length - 2;
      const end = text.indexOf("\n", close);
      skipTo = end < 0 ? text.length : end;
      type = typeText(
        text.slice(from, skipTo).replace(/\/\*\*[\s\S]*?\*\//g, ""),
        "",
      );
    }
    if (skipped(name, type)) continue;
    const doc = tooltip(raw);
    const known = byName.get(name);
    if (!known) {
      byName.set(name, {
        name,
        type,
        types: [type],
        optional: mark === "?",
        doc,
      });
      added = true;
      continue;
    }
    if (!known.types.includes(type)) known.types.push(type);
    if (mark === "?") known.optional = true;
    if (known.doc === null) known.doc = doc;
  }
  return added;
}

// A type some schema or collection gives: `z.infer<typeof schema>`,
// `CollectionEntry<"blog">["data"]`, bare or as the item of a list.
const schema =
  /(?:=|^(?:readonly\s+|(?:Readonly)?Array<\s*|Set<\s*)?)\s*(?:z\.(?:infer|input|output)|CollectionEntry)</;

/**
 * The fields of the declaration `open` starts: none from an object type
 * written on one line, and undefined for a type that is no object, such as an
 * alias of literals.
 */
function fieldsAt(text: string, open: RegExpExecArray) {
  const body = declaration(text, open.index, open[1] === "interface");
  const fields = new Map<string, Prop>();
  addTo(fields, body);
  // A template literal's `${` is no object brace, and a schema's type holds
  // an object whose fields this reader can't see.
  return fields.size ||
    body.replace(/`[^`]*`/g, "").includes("{") ||
    schema.test(body)
    ? [...fields.values()]
    : undefined;
}

// An inline type has no name of its own, so it goes by its prop's.
const unnamed = (p: Prop) => `${p.name}: { … }`;

// `X`, `X[]`, `readonly X[]`, `Array<X>`, `ReadonlyArray<X>`, `Set<X>`,
// `Record<K, X>`.
const listed =
  /^(?:readonly\s+)?(?:(?:Readonly)?Array<(\w+)>|Set<(\w+)>|Record<[^,]+,\s*(\w+)>|(\w+)(?:\[\])?)$/;
const pointsAt = (type: string) =>
  type.split("|").flatMap((branch) => {
    const m = listed.exec(branch.trim());
    return m ? [m[1] ?? m[2] ?? m[3] ?? m[4]] : [];
  });

/**
 * The type names a prop's type points at: `X`, `X[]`, `Array<X>` and the
 * other list forms, per branch, or the name an inline type, or one a schema
 * gives, goes by.
 */
const named = (p: Prop) =>
  inline.test(p.type) || p.types.some((t) => schema.test(t.trim()))
    ? [unnamed(p)]
    : p.types.flatMap(pointsAt);

/**
 * Reads one source. `outside` gives the fields of a type declared elsewhere,
 * for an item type the source imports.
 */
export function parseProps(
  src: string,
  inherited: Prop[] = [],
  outside: (name: string) => Prop[] | undefined = () => undefined,
): Reading {
  if (!src.startsWith("---")) {
    return { props: [], destructured: [], multiBlock: false, items: [] };
  }
  const close = src.indexOf("---", 3);
  const fm = close < 0 ? "" : src.slice(3, close);

  // An object type some prop line names is an item type, its fields its own.
  // The other declarations merge into the props, those composed into `Props`
  // (`A & B & { … }`) among them.
  const declared = new Map(
    [...fm.matchAll(opener)].flatMap((m) => {
      const fields = fieldsAt(fm, m);
      return fields ? [[m[2], fields] as const] : [];
    }),
  );
  // An alias of a list (`type Tips = readonly Tip[]`) points where its type does.
  const aliases = new Map(
    [
      ...fm.matchAll(
        /^[ \t]*(?:export[ \t]+)?type[ \t]+(\w+)[ \t]*=\s*([^;{]+?)\s*;/gm,
      ),
    ]
      .filter(([, , rhs]) => /[[<]/.test(rhs) && pointsAt(rhs).length)
      .map(([, name, rhs]) => [name, pointsAt(rhs)] as const),
  );
  const pointedAt = new Set(
    [...declared.values()]
      .flat()
      .flatMap(named)
      .flatMap((n) => [n, ...(aliases.get(n) ?? [])]),
  );
  const itemTypes = new Map(
    [...declared].filter(([name]) => pointedAt.has(name)),
  );

  const byName = new Map<string, Prop>(
    inherited.map((p) => [p.name, { ...p, types: [...p.types] }]),
  );
  let introducing = 0;
  for (const open of fm.matchAll(opener)) {
    if (itemTypes.has(open[2])) continue;
    // Aliases of literals name values, not prop shapes, so they never count.
    if (addTo(byName, declaration(fm, open.index, open[1] === "interface")))
      introducing++;
  }

  // The item types the props point at, then those their fields point at. An
  // inline type has no name to export it by: its fields are not read.
  const items: Item[] = [];
  const queue = [...byName.values()].flatMap(named);
  for (const name of queue) {
    if (items.some((i) => i.name === name)) continue;
    if (aliases.has(name)) {
      queue.push(...aliases.get(name)!);
      continue;
    }
    const fields =
      itemTypes.get(name) ??
      outside(name) ??
      (name.endsWith("{ … }") ? [] : undefined);
    if (!fields) continue;
    items.push({ name, fields });
    queue.push(...fields.flatMap(named));
  }

  const destructured: string[] = [];
  const start = fm.indexOf("const {");
  const end = start < 0 ? -1 : fm.indexOf("} = Astro.props", start);
  if (end >= 0) {
    const body = fm.slice(start + "const {".length, end);
    for (const entry of body.split("\n").flatMap(entries)) {
      const name = identifier.exec(entry)?.[1];
      if (!name) continue;
      destructured.push(name);
      // `key: local = x` sets nothing: the default belongs to the local name.
      const value = /^\w+\s*=\s*(.+)$/.exec(entry)?.[1];
      const prop = byName.get(name);
      if (prop && value) prop.default = value;
    }
  }

  return {
    props: [...byName.values()],
    destructured,
    multiBlock: introducing > 1,
    items,
  };
}

// TRIX.md's `Pick<ComponentProps<typeof Section>, "render" | …>` takes props
// from the component it is built on: read them there, in the order picked.
const picked = /Pick<\s*ComponentProps<typeof (\w+)>,\s*((?:"\w+"\s*\|?\s*)+)>/;

// `@/` is the src folder the file sits in.
const resolve = (file: string, spec: string) =>
  spec.startsWith("@/")
    ? join(file.slice(0, file.lastIndexOf("/src/") + 5), spec.slice(2))
    : join(dirname(file), spec);

// `import type { A, B as C } from "…"`, or `import { type A, b } from '…'`.
const typeImport =
  /^import\s+(type\s+)?\{([^}]*)\}\s*from\s*["']((?:@\/|\.)[^"']+)["']/gm;

// `export * from "./x"` or `export type { A, B as C } from "./x"`.
const reexport =
  /^export\s+(?:type\s+)?(?:\*|\{([^}]*)\})\s*from\s*["']((?:@\/|\.)[^"']+)["']/gm;

const locate = (base: string) =>
  [base, `${base}.ts`, join(base, "index.ts")].find(
    (p) => existsSync(p) && statSync(p).isFile(),
  );

/**
 * The fields of the type `name` in `file`, or in a file it re-exports it
 * from; null if it is nowhere along the way. `seen` stops a cycle.
 */
function declaredIn(
  file: string,
  name: string,
  seen = new Set<string>(),
): Prop[] | undefined | null {
  if (seen.has(`${file}:${name}`)) return null;
  seen.add(`${file}:${name}`);
  const text = readFileSync(file, "utf8");
  const open = [...text.matchAll(opener)].find((m) => m[2] === name);
  if (open) return fieldsAt(text, open);
  for (const [, list, spec] of text.matchAll(reexport)) {
    let want = name;
    if (list !== undefined) {
      const hit = list
        .split(",")
        .map((e) =>
          e
            .trim()
            .replace(/^type\s+/, "")
            .split(/\s+as\s+/),
        )
        .find(([source, local = source]) => local === name);
      if (!hit) continue;
      want = hit[0];
    }
    const path = locate(resolve(file, spec));
    const found = path ? declaredIn(path, want, seen) : null;
    if (found !== null) return found;
  }
  return null;
}

/**
 * The fields of a type `file` imports from another file of the site, read
 * from the file, or else `.ts` or `index.ts`, or the file that file
 * re-exports it from: none if it can't be read there.
 */
const imported = (file: string, src: string) => (name: string) => {
  for (const [, all, list, spec] of src.matchAll(typeImport))
    for (const entry of list.split(",").map((e) => e.trim())) {
      const [source, local = source] = entry
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/);
      if (local !== name || !(all || entry.startsWith("type "))) continue;
      const path = locate(resolve(file, spec));
      const found = path ? declaredIn(path, source) : null;
      return found === null ? [] : found;
    }
  return undefined;
};

export function readComponent(file: string): Reading {
  file = file.split("\\").join("/");
  const src = readFileSync(file, "utf8");
  const pick = picked.exec(src);
  const from =
    pick && new RegExp(`import ${pick[1]} from "((?:@/|\\.).+?)"`).exec(src);
  if (!pick || !from) return parseProps(src, [], imported(file, src));
  const theirs = readComponent(resolve(file, from[1])).props;
  const names = [...pick[2].matchAll(/"(\w+)"/g)].map((m) => m[1]);
  return parseProps(
    src,
    names.flatMap((name) => theirs.filter((p) => p.name === name)),
    imported(file, src),
  );
}
