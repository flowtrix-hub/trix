import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { readComponent, type Prop } from "../../scripts/props.ts";

/**
 * Component props as the docs show them, read from the source at build, so
 * every table is the API as it is today. Used by `Props` and `Variants`.
 */

const glob = import.meta.glob<string>("@/components/**/*.astro", {
  query: "?raw",
  import: "default",
  eager: true,
});
const nameOf = (path: string) =>
  path.replace(/^.*\/components\//, "").replace(/\.astro$/, "");

/** Every component's source, by its path under src/components without `.astro`. */
export const components = Object.fromEntries(
  Object.entries(glob).map(([path, source]) => [nameOf(path), source]),
);

// The reader opens the file itself, to follow an imported type. The glob's
// keys are relative to the docs site's root, so the docs must run with the
// working directory in `site/`, as `npm run docs:dev` and `docs:build` do.
const files = Object.fromEntries(
  Object.keys(glob).map((path) => {
    const file = resolve(path);
    if (!existsSync(file))
      throw new Error(
        `Docs props: ${file} is not there. The docs run from site/ (npm run docs:dev, npm run docs:build), not from ${process.cwd()}.`,
      );
    return [nameOf(path), file];
  }),
);

const tokenTypes = Object.values(
  import.meta.glob<string>("@/styles/generated/tokens.ts", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
)[0];

/**
 * A component's props, in the order it declares them, and the fields of the
 * item types they hold.
 */
export const propsOf = (component: string) => {
  const { props, items } = readComponent(files[component]);
  return { props, items };
};

// Named unions — the component's own and the token scales — spelled out.
const aliases = new Map<string, string>();
for (const text of [tokenTypes, ...Object.values(components)])
  for (const m of text.matchAll(
    /^(?:export )?type (\w+) =\s*((?:\|?\s*(?:"[^"]*"|[A-Z]\w*)\s*)+);/gm,
  ))
    if (!aliases.has(m[1]))
      aliases.set(
        m[1],
        m[2]
          .replace(/\s+/g, " ")
          .replace(/^\|\s*/, "")
          .trim(),
      );
// Twice, for a union of unions: `HeadingStyle = TextStyle | "inherit"`.
const expand = (t: string) =>
  t
    .replace(/Exclude<(\w+),\s*("[^"]*")>/g, (_, from: string, drop: string) =>
      (aliases.get(from) ?? from)
        .split(/\s*\|\s*/)
        .filter((v) => v !== drop)
        .join(" | "),
    )
    .replace(/\b[A-Z]\w*\b/g, (name) => aliases.get(name) ?? name);

/** Each value a prop takes, named unions spelled out. */
export const valuesOf = (p: Prop) => [
  ...new Set(p.types.flatMap((t) => expand(expand(t)).split(/\s*\|\s*/))),
];

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** A doc comment as HTML: it is written in Markdown's inline code and bullets. */
export const docHtml = (doc: string | null) =>
  doc
    ? escape(doc)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/ - (?=<code>)/g, "<br>")
    : "";
