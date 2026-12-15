#!/usr/bin/env node
/**
 * The prop reader (scripts/props.ts), shared by the docs' props tables and
 * `trix-audit-props`: a component built on `Section` takes `render`, `theme`
 * and the paddings through `Pick<ComponentProps<typeof Section>, …>`, as
 * TRIX.md asks, and the reader finds them there, in the order picked, with
 * this component's own defaults. An item type's fields are read on their
 * own, never as props, an imported one from the file it comes from.
 *
 * Usage
 *   npm run test:props
 */

import assert from "node:assert/strict";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseProps, readComponent } from "../scripts/props.ts";

const shape = (i: { name: string; fields: { name: string }[] }) => ({
  name: i.name,
  fields: i.fields.map((f) => f.name),
});

// A site's HeroHome is its own to change, so its exact props are checked only
// in the framework, the one place the installer lives.
if (existsSync("packages/create-trix-astro")) {
  const file = "src/components/content/HeroHome.astro";
  const hero = readComponent(file);
  assert.deepEqual(
    hero.props.map((p) => p.name),
    ["render", "theme", "paddingTop", "paddingBottom", "heading", "eyebrow"],
    "the picked props first, in the order picked, then its own",
  );
  assert.ok(hero.props[0].doc, "render keeps Section's tooltip");
  assert.equal(
    hero.props.find((p) => p.name === "paddingTop")?.default,
    '"even"',
    "a default set here wins over Section's",
  );
  assert.equal(hero.multiBlock, false, "one block of its own");
  assert.deepEqual(
    readComponent("src/components/global/Nav.astro").items.map(shape),
    [{ name: "NavItem", fields: ["label", "href"] }],
    "an item type brought in with `type` is read from the file it comes from",
  );
}

const section = readComponent("src/components/wrapper/Section.astro");
assert.ok(
  section.props.some((p) => p.name === "render"),
  "a component without Pick reads as before",
);

// A Windows path reads the same as the POSIX one, through `Pick` and an item
// type alike; and a project kept under a folder named `src` still finds its
// own `src/`, the last one. HeroHome and Nav are the framework's own to read.
if (existsSync("packages/create-trix-astro")) {
  for (const file of [
    "src/components/content/HeroHome.astro",
    "src/components/global/Nav.astro",
  ]) {
    const abs = resolve(file);
    assert.deepEqual(
      readComponent(abs.replaceAll("/", "\\")),
      readComponent(abs),
      `a backslashed path reads the same: ${file}`,
    );
  }
  const nested = mkdtempSync(join(tmpdir(), "trix-props-src-"));
  try {
    for (const part of ["content/HeroHome", "wrapper/Section"]) {
      const to = join(nested, "src/site/src/components", `${part}.astro`);
      mkdirSync(dirname(to), { recursive: true });
      cpSync(`src/components/${part}.astro`, to);
    }
    const hero = readComponent(
      join(nested, "src/site/src/components/content/HeroHome.astro"),
    );
    assert.ok(
      hero.props.some((p) => p.name === "theme"),
      "a project inside a folder named src reads Pick from its own Section",
    );
  } finally {
    rmSync(nested, { recursive: true, force: true });
  }
}

// An item type's fields are its own: they never join the props, and a field
// named like a prop leaves that prop's doc alone. A literal alias is no item.
const reading = parseProps(`---
export type Step = {
  /** A step's title. */
  title: string;
};
export type Feature = {
  /** The feature's heading. */
  heading: string;
  steps: Step[];
};
type Size = "a" | "b";
type Props = {
  /** The section's heading. */
  heading?: string;
  items?: Feature[];
  sizes?: Size[];
  id?: string;
};
---
`);
assert.deepEqual(
  reading.props.map((p) => p.name),
  ["heading", "items", "sizes", "id"],
  "the props, and no item field among them",
);
assert.equal(reading.props[0].doc, "The section's heading.");
assert.deepEqual(
  reading.items.map(shape),
  [
    { name: "Feature", fields: ["heading", "steps"] },
    { name: "Step", fields: ["title"] },
  ],
  "each item type the props point at, then the ones its fields point at",
);
assert.equal(reading.items[0].fields[0].doc, "The feature's heading.");

// An object type written on one line can't be read: it is an item with no
// fields, for the check to name. A literal alias is still no item.
assert.deepEqual(
  parseProps(`---
export type Card = { title: string; link: string };
type Size = "a" | "b";
interface Props {
  cards?: Card[];
  sizes?: Size[];
}
---
`).items.map(shape),
  [{ name: "Card", fields: [] }],
);

// An object type written inline, over several lines or on one, has no name to
// export: it is an item with no fields, and its fields never join the props.
const inline = parseProps(`---
interface Props {
  /** The section's heading. */
  heading?: string;
  /** The items. */
  items?: {
    /** An item's title. */
    title: string;
  }[];
  /** The links. */
  links?: { label: string; href: string }[];
}
---
`);
assert.deepEqual(
  inline.props.map((p) => [p.name, p.type]),
  [
    ["heading", "string"],
    ["items", "{ title: string; }[]"],
    ["links", "{ label: string; href: string }[]"],
  ],
  "the props, and no inline field among them",
);
assert.deepEqual(inline.items.map(shape), [
  { name: "items: { … }", fields: [] },
  { name: "links: { … }", fields: [] },
]);

// An item type reached through `readonly`, `ReadonlyArray`, `Record` or `Set`
// is still an item: its fields never join the props. A template literal's
// `${` is no field brace, and a schema's type (`z.infer<…>`, written on the
// prop line or as an alias) is an item whose fields can't be seen.
const tip = "export type Tip = {\n  /** Text. */\n  text: string;\n};\n";
for (const type of [
  "readonly Tip[]",
  "ReadonlyArray<Tip>",
  "Record<string, Tip>",
  "Set<Tip>",
]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  tips?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["tips"],
    `${type}: the prop, and no item field among them`,
  );
  assert.deepEqual(read.items.map(shape), [{ name: "Tip", fields: ["text"] }]);
}
const listAlias = parseProps(
  `---\n${tip}type Tips = readonly Tip[];\ninterface Props {\n  tips?: Tips;\n}\n---\n`,
);
assert.deepEqual(
  listAlias.props.map((p) => p.name),
  ["tips"],
  "an alias of a list points where its type does",
);
assert.deepEqual(listAlias.items.map(shape), [
  { name: "Tip", fields: ["text"] },
]);
assert.deepEqual(
  parseProps(
    "---\ntype Size = `${number}px`;\ninterface Props {\n  sizes?: Size[];\n}\n---\n",
  ).items,
  [],
  "a template-literal alias is a literal, no item and no unreadable type",
);
assert.deepEqual(
  parseProps(
    "---\nexport type Item = z.infer<typeof item>;\ninterface Props {\n  items?: Item[];\n}\n---\n",
  ).items.map(shape),
  [{ name: "Item", fields: [] }],
  "a schema alias is an item it could not read",
);
assert.deepEqual(
  parseProps(
    '---\ninterface Props {\n  items?: z.infer<typeof schema>[];\n  posts?: CollectionEntry<"blog">["data"][];\n}\n---\n',
  ).items.map(shape),
  [
    { name: "items: { … }", fields: [] },
    { name: "posts: { … }", fields: [] },
  ],
  "a schema or collection type on the prop line is an item it could not read",
);

// Imports, in a site of their own: an import Prettier wrapped over several
// lines, a folder's `index.ts`, and a path that leads nowhere.
const site = mkdtempSync(join(tmpdir(), "trix-props-"));
const put = (path: string, text: string) => {
  mkdirSync(dirname(join(site, path)), { recursive: true });
  writeFileSync(join(site, path), text);
};
const component = (name: string, imports: string, props: string) => {
  put(
    `src/components/content/${name}.astro`,
    `---\n${imports}\ninterface Props {\n  /** Set \`false\` to output nothing. */\n  render?: boolean;\n${props}}\n---\n<ul></ul>\n`,
  );
  return readComponent(join(site, `src/components/content/${name}.astro`));
};
try {
  put(
    "src/utils/nav.ts",
    "export type NavItem = {\n  /** Text. */\n  label: string;\n  /** Address. */\n  href: string;\n};\nexport const links = [];\n",
  );
  put(
    "src/types/index.ts",
    'export type Card = {\n  /** Title. */\n  title: string;\n};\nexport type Size = "a" | "b";\n',
  );
  const wrapped = component(
    "Wrapped",
    'import {\n  type NavItem,\n  links,\n} from "@/utils/nav.ts";',
    "  links?: NavItem[];\n",
  );
  assert.deepEqual(
    wrapped.props.map((p) => p.name),
    ["render", "links"],
    "a wrapped import's `type` line declares nothing",
  );
  assert.deepEqual(wrapped.items.map(shape), [
    { name: "NavItem", fields: ["label", "href"] },
  ]);
  assert.deepEqual(
    component(
      "Folder",
      'import type { Card, Size } from "@/types";',
      "  cards?: Card[];\n  sizes?: Size[];\n",
    ).items.map(shape),
    [{ name: "Card", fields: ["title"] }],
    "a folder import reads its index.ts; an imported literal alias is no item",
  );
  assert.deepEqual(
    component(
      "Lost",
      'import type { Card } from "@/types/gone";',
      "  cards?: Card[];\n",
    ).items.map(shape),
    [{ name: "Card", fields: [] }],
    "an import that leads nowhere is an item with no fields",
  );
  put(
    "src/barrel/index.ts",
    'export * from "./card.ts";\nexport * from "./tip.ts";\n',
  );
  put("src/barrel/card.ts", tip.replace("Tip", "Card"));
  put("src/barrel/tip.ts", tip);
  assert.deepEqual(
    component(
      "Barrel",
      'import type { Tip } from "@/barrel";',
      "  tips?: Tip[];\n",
    ).items.map(shape),
    [{ name: "Tip", fields: ["text"] }],
    "a barrel with several `export *` lines is followed past the first miss",
  );
  put("src/named/index.ts", 'export type { Tip as Tip } from "./tip.ts";\n');
  put("src/named/tip.ts", tip);
  assert.deepEqual(
    component(
      "Named",
      'import type { Tip } from "@/named";',
      "  tips?: Tip[];\n",
    ).items.map(shape),
    [{ name: "Tip", fields: ["text"] }],
    "a named re-export is followed to the file it comes from",
  );
  put("src/loop/index.ts", 'export * from "./index.ts";\n');
  assert.deepEqual(
    component(
      "Loop",
      'import type { Tip } from "@/loop";',
      "  tips?: Tip[];\n",
    ).items.map(shape),
    [{ name: "Tip", fields: [] }],
    "a cyclic `export *` is an item it could not read, and no crash",
  );
} finally {
  rmSync(site, { recursive: true, force: true });
}

console.log(
  "The prop reader follows Pick to the component it is built on, and keeps item fields apart.",
);
