/**
 * Reads a component's props out of its frontmatter: every prop in the order
 * it is written, its tooltip, each type its union branches give it, and the
 * default it is unpacked with. The audit and the docs props tables both call
 * this one reader, so they can never tell two stories about a component.
 *
 * It matches text rather than parsing TypeScript. The frontmatter follows one
 * house style, and a reader with no compiler behind it can be bundled into
 * the docs build as it is.
 */

import { readFileSync } from "node:fs";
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

type Reading = { props: Prop[]; destructured: string[]; multiBlock: boolean };

// Each `type` or `interface` opens a declaration, an import's inline `type`
// included. Only declarations are read: object literals such as icon maps are
// not API.
const opener = /\b(type|interface)(?=\s+\w)/g;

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

export function parseProps(src: string, inherited: Prop[] = []): Reading {
  if (!src.startsWith("---")) {
    return { props: [], destructured: [], multiBlock: false };
  }
  const close = src.indexOf("---", 3);
  const fm = close < 0 ? "" : src.slice(3, close);

  const byName = new Map<string, Prop>(
    inherited.map((p) => [p.name, { ...p, types: [...p.types] }]),
  );
  let introducing = 0;
  for (const open of fm.matchAll(opener)) {
    const text = declaration(fm, open.index, open[1] === "interface");
    let added = false;
    for (const m of text.matchAll(propLine)) {
      const [, raw, name, mark, first, rest] = m;
      const type = typeText(first, rest);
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
    // Aliases of literals name values, not prop shapes, so they never count.
    if (added) introducing++;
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
  };
}

// TRIX.md's `Pick<ComponentProps<typeof Section>, "render" | …>` takes props
// from the component it is built on: read them there, in the order picked.
const picked = /Pick<\s*ComponentProps<typeof (\w+)>,\s*((?:"\w+"\s*\|?\s*)+)>/;

/** The prop names a component's `Pick<ComponentProps<…>, …>` takes, in order. */
export const pickedNames = (src: string) =>
  [...(picked.exec(src)?.[2].matchAll(/"(\w+)"/g) ?? [])].map((m) => m[1]);

export function readComponent(file: string): Reading {
  const src = readFileSync(file, "utf8");
  const pick = picked.exec(src);
  const from =
    pick && new RegExp(`import ${pick[1]} from "(@/|\\.)(.+?)"`).exec(src);
  if (!pick || !from) return parseProps(src);
  // `@/` is the src folder the file sits in.
  const base =
    from[1] === "@/"
      ? join(file.slice(0, file.lastIndexOf("/src/") + 5), from[2])
      : join(dirname(file), `.${from[2]}`);
  const theirs = readComponent(base).props;
  const names = [...pick[2].matchAll(/"(\w+)"/g)].map((m) => m[1]);
  return parseProps(
    src,
    names.flatMap((name) => theirs.filter((p) => p.name === name)),
  );
}
