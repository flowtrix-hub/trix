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
export type Item = {
  name: string;
  fields: Prop[];
  /**
   * Why there are no fields, where it isn't plain that the type is written on
   * one line: it comes from a schema (`z.infer<…>`, `CollectionEntry<…>`), or
   * it sits in a wrapper the reader can't see through.
   */
  unreadable?: "schema" | "form";
  /**
   * The type is an alias of plain values and this one object
   * (`string | { value: string; label: string }`): a plain value is allowed
   * in its place, and `fields` are the object's.
   */
  plain?: true;
};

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
// A brace anywhere in the type (as in `Readonly<{ … }>[]`) opens one; a brace
// inside a string or a template literal does not.
const inline = {
  test: (type: string) =>
    type.replace(/`[^`]*`|"[^"]*"|'[^']*'/g, "").includes("{"),
};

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

// An alias of a schema's type: `type Item = z.infer<typeof schema>;`, its own
// right-hand side and nothing a comment or a field says.
const schemaAlias =
  /^[ \t]*(?:export[ \t]+)?type[ \t]+\w+[ \t]*=\s*(?:z\.(?:infer|input|output)|CollectionEntry)</;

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
    schemaAlias.test(body)
    ? [...fields.values()]
    : undefined;
}

// An inline type has no name of its own, so it goes by its prop's.
const unnamed = (p: Prop) => `${p.name}: { … }`;

/** `text` cut at the top-level `sep`: brackets, strings and `=>` kept whole. */
function splitTop(text: string, sep: string): string[] {
  const found: string[] = [];
  let depth = 0;
  let quote = "";
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'" || c === "`") quote = c;
    else if ("<([{".includes(c)) depth++;
    else if (c === ">" && text[i - 1] === "=") continue;
    else if (">)]}".includes(c)) depth--;
    else if (c === sep && depth === 0) {
      found.push(text.slice(from, i));
      from = i + 1;
    }
  }
  found.push(text.slice(from));
  return found;
}

/**
 * What a type points at: the names it holds items of, the names inside a
 * wrapper the reader has no rule for (`opaque`), and whether a schema gives
 * it. Wrappers are unwrapped to their element: `X[]`, `readonly X[]`,
 * `Array`, `ReadonlyArray`, `Set`, `ReadonlySet`, `Iterable`, `Readonly`,
 * `Partial`, `Required` and `NonNullable` to X; `Record`, `Map` and
 * `ReadonlyMap` to their value; a tuple to its members. A generic object type
 * (`Responsive<Cols>`, where `isObject` knows `Responsive`) is an item, its
 * arguments referenced.
 */
type Shape = {
  names: string[];
  /** Names inside a wrapper the reader has no rule for, or a map's key. */
  opaque: string[];
  /** Names inside an inline object: no item, but not props either. */
  inside: string[];
  schema: boolean;
  inline: boolean;
};
const element: Record<string, number> = {
  Array: 0,
  ReadonlyArray: 0,
  Set: 0,
  ReadonlySet: 0,
  Iterable: 0,
  Readonly: 0,
  Partial: 0,
  Required: 0,
  NonNullable: 0,
  Record: 1,
  Map: 1,
  ReadonlyMap: 1,
};
const schemaType = /^(?:z\.(?:infer|input|output)|CollectionEntry)</;
const words = (text: string) => text.match(/[A-Za-z_]\w*/g) ?? [];
const nothing = (): Shape => ({
  names: [],
  opaque: [],
  inside: [],
  schema: false,
  inline: false,
});
const merge = (all: Shape, s: Shape): Shape => ({
  names: [...all.names, ...s.names],
  opaque: [...all.opaque, ...s.opaque],
  inside: [...all.inside, ...s.inside],
  schema: all.schema || s.schema,
  inline: all.inline || s.inline,
});

/** `text` with everything inside brackets taken out. */
function topLevel(text: string) {
  let depth = 0;
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if ("<([{".includes(c)) depth++;
    else if (">)]}".includes(c) && text[i - 1] !== "=") depth--;
    else if (!depth) out += c;
  }
  return out;
}

function shapeOf(
  type: string,
  isObject: (name: string) => boolean = () => false,
): Shape {
  let out = nothing();
  const add = (s: Shape) => (out = merge(out, s));
  const of = (t: string) => shapeOf(t, isObject);
  // A conditional type is a rule, not a list of anything.
  // It names types all the same: they are referenced, not read.
  if (/\sextends\s/.test(type) && splitTop(type, "?").length > 1)
    return { ...out, inside: words(type) };
  for (const part of splitTop(type, "|")) {
    const branch = part
      .trim()
      .replace(/^readonly\s+/, "")
      .replace(/^\.\.\./, "");
    let m: RegExpExecArray | null;
    // An object written inline: its fields are its own, never an item's.
    if (/^\{[^]*\}$/.test(branch))
      add({ ...nothing(), inline: true, inside: words(branch) });
    // A literal or a function: no item.
    else if (
      !branch ||
      /^["'`\d-]/.test(branch) ||
      topLevel(branch).includes("=>")
    )
      continue;
    // An operator (`keyof X`, `typeof x`) holds no item, but names X.
    else if (/^(?:keyof|typeof|unique)\s/.test(branch))
      out.inside.push(...words(branch));
    else if (schemaType.test(branch)) out.schema = true;
    else if ((m = /^(.*)\[\]$/s.exec(branch))) add(of(m[1]));
    else if ((m = /^\((.*)\)$/s.exec(branch))) add(of(m[1]));
    else if ((m = /^\[(.*)\]$/s.exec(branch)))
      for (const member of splitTop(m[1], ","))
        add(
          of(
            member
              .replace(/^\s*(?:\.\.\.)?\s*\w+\??:/, "")
              .replace(/\?\s*$/, ""),
          ),
        );
    // An indexed access, `X["a"]`, is a field's type, not a list of X.
    else if (branch.endsWith("]")) out.inside.push(...words(branch));
    else if (/^\w+$/.test(branch)) out.names.push(branch);
    else if (
      (m = /^(\w+)<(.*)>$/s.exec(branch)) &&
      m[1] in element &&
      splitTop(m[2], ",")[element[m[1]]]
    ) {
      const args = splitTop(m[2], ",");
      // The element is the item; a map's key is no item, but names a type.
      // A Record's key extends PropertyKey, so it can never be an object:
      // plain, however it is built.
      for (const key of args.slice(0, element[m[1]])) {
        if (m[1] === "Record") {
          add({ ...nothing(), inside: words(key) });
          continue;
        }
        const k = of(key);
        add({
          ...nothing(),
          opaque: [...k.names, ...k.opaque],
          inside: k.inside,
        });
      }
      add(of(args[element[m[1]]]));
    } else if ((m = /^(\w+)<(.*)>$/s.exec(branch)) && isObject(m[1]))
      add({ ...nothing(), names: [m[1]], inside: words(m[2]) });
    else out.opaque.push(...words(branch));
  }
  return out;
}

const scalar =
  /^(?:string|number|boolean|bigint|symbol|null|undefined|never|["'`\d-].*)$/s;
// Nothing is not a value a prop takes in the object's place.
const nullish = /^(?:null|undefined|never)$/;

/** The fields of an object written on one line: `{ a: string; b?: number }`. */
function oneLine(object: string): Prop[] {
  const inner = object.trim().slice(1, -1);
  // Fields end at a top-level `;` or `,`: a comma in a generic or a function
  // type belongs to it.
  const entries = splitTop(inner, ";").flatMap((e) => splitTop(e, ","));
  return entries.flatMap((entry) => {
    const m = /^\s*(\w+)(\??):\s*([^]+?)\s*$/.exec(entry);
    return m
      ? [
          {
            name: m[1],
            type: m[3],
            types: [m[3]],
            optional: m[2] === "?",
            doc: null,
          },
        ]
      : [];
  });
}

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
  // An alias of plain values and one object (`string | { value: string; … }`)
  // is an item that also takes a plain value; its fields are the object's.
  const plain = new Set<string>();
  // A type the alias is made of is referenced: it stays out of the props.
  const madeOf: string[] = [];
  for (const open of fm.matchAll(opener)) {
    if (open[1] !== "type") continue;
    const body = declaration(fm, open.index, false).replace(/;\s*$/, "");
    const rhs = /^(?:export\s+)?type\s+\w+\s*=\s*([^]*)$/.exec(
      body.trim(),
    )?.[1];
    if (!rhs) continue;
    const members = splitTop(rhs, "|")
      .map((m) => m.trim())
      .filter(Boolean);
    const objects = members.filter((m) => !scalar.test(m));
    if (objects.length !== 1 || members.length < 2) continue;
    const [object] = objects;
    const fields = /^\{[^]*\}$/.test(object)
      ? object.includes("\n")
        ? (() => {
            const found = new Map<string, Prop>();
            addTo(found, object);
            return [...found.values()];
          })()
        : oneLine(object)
      : /^\w+$/.test(object)
        ? declared.get(object)
        : undefined;
    if (!fields) continue;
    declared.set(open[2], fields);
    if (members.some((m) => scalar.test(m) && !nullish.test(m)))
      plain.add(open[2]);
    if (/^\w+$/.test(object)) madeOf.push(object);
  }
  // An alias of a list or a schema (`type Tips = readonly Tip[]`) points
  // where its type does.
  const aliases = new Map<string, Shape>();
  for (const [, name, rhs] of fm.matchAll(
    /^[ \t]*(?:export[ \t]+)?type[ \t]+(\w+)[ \t]*=\s*([^;{]+?)\s*;/gm,
  )) {
    const shape = shapeOf(rhs);
    if (/[[<]/.test(rhs) && (shape.names.length || shape.schema))
      aliases.set(name, shape);
  }
  // The types composed into the props (`extends A`, `A & { … }`) merge into
  // them, whatever else names them: `Pick<Props, "a">` is no item.
  const composed = new Set(["Props"]);
  for (const open of fm.matchAll(opener)) {
    const body = declaration(fm, open.index, open[1] === "interface");
    const head = body.slice(
      0,
      body.indexOf("{") < 0 ? undefined : body.indexOf("{"),
    );
    if (open[1] === "interface")
      words(head.split(/\bextends\b/)[1] ?? "").forEach((n) => composed.add(n));
    else if (splitTop(head.slice(head.indexOf("=") + 1), "&").length > 1)
      words(head.slice(head.indexOf("=") + 1)).forEach((n) => composed.add(n));
  }
  const isObject = (name: string) =>
    !composed.has(name) && (declared.has(name) || outside(name) !== undefined);
  // What a prop's type points at: the item types, and a marker, named after
  // the prop, for a type the reader can't see into: one a schema gives, an
  // object inside a wrapper it has no rule for, or an inline object.
  const unreadable = new Map<string, "schema" | "form">();
  const reach = (p: Prop) => {
    const shape = p.types
      .map((t) => shapeOf(t, isObject))
      .reduce(merge, nothing());
    const why = shape.schema
      ? "schema"
      : shape.opaque.some(isObject)
        ? "form"
        : undefined;
    if (why) unreadable.set(unnamed(p), why);
    return {
      names: why || shape.inline ? [...shape.names, unnamed(p)] : shape.names,
      // A type the props are built from stays among them.
      pointed: [...shape.names, ...shape.opaque, ...shape.inside].filter(
        (n) => !composed.has(n),
      ),
    };
  };
  const named = (p: Prop) => reach(p).names;
  // Every name an alias leads to, aliases of aliases and cycles included.
  const pointedAt = new Set<string>();
  const follow = (name: string) => {
    if (pointedAt.has(name)) return;
    pointedAt.add(name);
    aliases.get(name)?.names.forEach(follow);
  };
  madeOf.forEach(follow);
  for (const fields of declared.values())
    for (const f of fields) reach(f).pointed.forEach(follow);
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
  const expanded = new Set<string>();
  for (const name of queue) {
    if (items.some((i) => i.name === name) || expanded.has(name)) continue;
    const alias = aliases.get(name);
    if (alias) {
      expanded.add(name);
      queue.push(...alias.names);
      if (alias.schema) items.push({ name, fields: [], unreadable: "schema" });
      continue;
    }
    const fields =
      itemTypes.get(name) ??
      outside(name) ??
      (name.endsWith("{ … }") ? [] : undefined);
    if (!fields) continue;
    items.push({
      name,
      fields,
      ...(unreadable.has(name) && { unreadable: unreadable.get(name) }),
      ...(plain.has(name) && { plain: true as const }),
    });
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

// `@/` is the src folder the file sits in. On Windows `join` answers with
// backslashes, and a file reached through it comes back here.
const resolve = (file: string, spec: string) => {
  file = file.split("\\").join("/");
  return spec.startsWith("@/")
    ? join(file.slice(0, file.lastIndexOf("/src/") + 5), spec.slice(2))
    : join(dirname(file), spec);
};

// A file as text, less the BOM an editor may have saved at its start.
const readText = (file: string) =>
  readFileSync(file, "utf8").replace(/^\uFEFF/, "");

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
  const text = readText(file);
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
  const src = readText(file);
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
