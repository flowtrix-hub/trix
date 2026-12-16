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
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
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
  // What the docs' props tables list under a component's own table.
  for (const [file, name, fields] of [
    ["global/Breadcrumbs", "Crumb", ["label", "href"]],
    ["global/Footer", "NavItem", ["label", "href"]],
  ])
    assert.deepEqual(
      readComponent(`src/components/${file}.astro`).items.map(shape),
      [{ name, fields }],
      `${file}: the docs show ${name} and its fields`,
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
    // A checkout with a BOM and CRLF line endings reads as the LF one does.
    for (const part of ["components/global/Nav.astro", "utils/nav.ts"]) {
      const to = join(nested, "src", part);
      mkdirSync(dirname(to), { recursive: true });
      cpSync(`src/${part}`, to);
    }
    const nav = join(nested, "src/components/global/Nav.astro");
    const lf = readComponent(nav);
    assert.ok(lf.props.length && lf.items.length, "Nav has props and items");
    writeFileSync(
      nav,
      "\uFEFF" + readFileSync(nav, "utf8").replaceAll("\n", "\r\n"),
    );
    assert.deepEqual(
      readComponent(nav),
      lf,
      "Nav with a BOM and CRLF reads the same",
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

// An alias that leads back to itself ends the walk, it doesn't crash it.
for (const alias of ["type A = A[];", "type A = string | number | A[];"])
  assert.doesNotThrow(
    () => parseProps(`---\n${alias}\ninterface Props {\n  a?: A;\n}\n---\n`),
    `an alias cycle: ${alias}`,
  );
assert.deepEqual(
  parseProps(
    `---\n${tip}type A = B[];\ntype B = A[] | Tip;\ninterface Props {\n  a?: A;\n}\n---\n`,
  ).items.map(shape),
  [{ name: "Tip", fields: ["text"] }],
  "two aliases that lead to each other still reach the item type",
);

// A wrapper unwraps to its element, whatever it nests in; a wrapper it has no
// rule for, around an object type, is an item it could not read, never a leak
// of the fields into the props.
for (const type of [
  "Map<string, Tip>",
  "ReadonlyMap<string, Tip>",
  "Record<string, Tip[]>",
  "Record<string, readonly Tip[]>",
  "Tip[][]",
  "Array<Tip[]>",
  "Readonly<Record<string, Tip>>",
  "Readonly<Tip>[]",
  "Partial<Tip>[]",
  "Required<Tip>[]",
  "Iterable<Tip>",
  "ReadonlySet<Tip>",
  "readonly [Tip, Tip]",
  "(Tip | undefined)[]",
]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  tips?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["tips"],
    `${type}: the prop, and no item field among them`,
  );
  assert.deepEqual(
    read.items.map(shape),
    [{ name: "Tip", fields: ["text"] }],
    type,
  );
}
for (const type of [
  'Pick<Tip, "text">[]',
  'Omit<Tip, "text">[]',
  "(Tip & { more: string })[]",
  'Pick<Tip, "text">',
  "Promise<Tip>",
  "Promise<Tip[]>",
]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  tips?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["tips"],
    `${type}: no item field among the props`,
  );
  assert.deepEqual(
    read.items.map((i) => [i.name, i.fields.length, i.unreadable]),
    [["tips: { … }", 0, "form"]],
    `${type}: an item it could not read`,
  );
}
assert.deepEqual(
  parseProps(
    "---\ninterface Props {\n  onPick?: (tip: Tip) => void;\n  tips?: Record<string, string>;\n}\n---\n",
  ).items,
  [],
  "a function type or a map of strings names no item",
);
// A generic object type is an item of its own, its arguments referenced; a
// `NonNullable` around an object type is that type.
const responsive =
  "export type Responsive<T> = {\n  /** Small. */\n  sm?: T;\n  /** Large. */\n  lg?: T;\n};\ntype Cols = 1 | 2;\n";
for (const [type, item] of [
  ["Responsive<Cols>", ["Responsive", ["sm", "lg"], undefined]],
  ["Responsive<Tip>", ["Responsive", ["sm", "lg"], undefined]],
  ["NonNullable<Tip>", ["Tip", ["text"], undefined]],
  ["NonNullable<Tip>[]", ["Tip", ["text"], undefined]],
] as const) {
  const read = parseProps(
    `---\n${type.includes("Tip") ? tip : ""}${type.includes("Responsive") ? responsive : ""}interface Props {\n  x?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["x"],
    `${type}: no field among the props`,
  );
  assert.deepEqual(
    read.items.map((i) => [i.name, i.fields.map((f) => f.name), i.unreadable]),
    [item],
    `${type}: read as ${item[0]}`,
  );
}

// A type the props are built from stays among them, whatever a prop's wrapper
// names: `Pick<Props, "a">` and `Omit<Base, "a">` are no items.
const own = (src: string) =>
  parseProps(`---\n${src}\n---\n`).props.map((p) => p.name);
for (const wrapper of [
  "Pick<Props, 'a'>",
  "Partial<Props>",
  'Omit<Props, "b">',
])
  assert.deepEqual(
    own(`interface Props {\n  a?: string;\n  b?: ${wrapper};\n}`),
    ["a", "b"],
    `${wrapper} leaves Props' own props alone`,
  );
assert.deepEqual(
  own(
    'interface Base {\n  a?: string;\n}\ninterface Props extends Base {\n  c?: Omit<Base, "a">;\n}',
  ),
  ["a", "c"],
  "an extended type's props stay when a prop names it in a wrapper",
);
assert.deepEqual(
  parseProps(
    `---\ninterface Base {\n  a?: string;\n}\ntype Props = Base & {\n  c?: Partial<Base>;\n};\n---\n`,
  ).items,
  [],
  "a composed type named in a wrapper is no unreadable item",
);

// An indexed access, `keyof`, `typeof` and a conditional type are a field's
// type, not a list or map of Tip: a plain prop, no item.
for (const type of [
  "keyof Tip",
  "Tip['text']",
  'Tip["text"][]',
  "typeof Tip",
  "Tip extends string ? 1 : 2",
  "Readonly<Tip['text']>",
]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  items?: Tip[];\n  op?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["items", "op"],
    `${type}: a plain prop`,
  );
  assert.deepEqual(read.items.map(shape), [{ name: "Tip", fields: ["text"] }]);
}

assert.deepEqual(
  parseProps(
    '---\nexport type Card = {\n  /** The picture. */\n  src: ComponentProps<typeof Img>["src"];\n};\ninterface Props {\n  cards?: Card[];\n}\n---\n',
  ).items.map((i) => [i.name, i.fields.map((f) => f.name), i.unreadable]),
  [["Card", ["src"], undefined]],
  "an indexed access on a component's props is a plain field",
);
// A tuple's rest element is the element type; a map's key is no item, but it
// names a type the reader can't see into, and an object written inline is
// read as inline wherever it sits, its names kept out of the props.
const rest = parseProps(
  `---\n${tip}interface Props {\n  tips?: [Tip, ...Tip[]];\n}\n---\n`,
);
assert.deepEqual(
  rest.items.map((i) => [i.name, i.fields.length, i.unreadable]),
  [["Tip", 1, undefined]],
  "a tuple's rest element is Tip, not an unreadable wrapper",
);
for (const type of ["Map<Tip, string>"]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  tips?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["tips"],
    `${type}: no leak`,
  );
  assert.deepEqual(
    read.items.map((i) => [i.name, i.fields.length, i.unreadable]),
    [["tips: { … }", 0, "form"]],
    `${type}: the key is no item; the prop is one it could not read`,
  );
}
// A Record's key extends PropertyKey, so it is never an item, however it is
// built: its words count as referenced, and no unreadable item comes of it.
for (const key of [
  "Tip",
  "Exclude<keyof Tip, 'a'>",
  "Extract<keyof Tip, string>",
  "Lowercase<keyof Tip & string>",
]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  x?: Record<${key}, string>;\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["x"],
    `Record<${key}, string>: Tip stays out of the props`,
  );
  assert.deepEqual(read.items, [], `Record<${key}, string>: a plain key`);
}
// An alias of plain values and one object is an item that also takes a plain
// value: its fields are the object's. Two objects, or no plain value, are not.
const plainAlias = (alias: string, extra = "") =>
  parseProps(
    `---\n${extra}${alias}\ninterface Props {\n  options?: Opt[];\n}\n---\n`,
  ).items.map((i) => [i.name, i.fields.map((f) => f.name), i.plain]);
assert.deepEqual(
  plainAlias("type Opt = string | { value: string; label: string };"),
  [["Opt", ["value", "label"], true]],
  "a one-line object beside a plain value gives its fields",
);
assert.deepEqual(
  plainAlias(
    "type Opt =\n  | string\n  | number\n  | {\n      /** The value. */\n      value: string;\n      label?: string;\n    };",
  ),
  [["Opt", ["value", "label"], true]],
  "a multi-line object beside several plain values gives its fields",
);
assert.deepEqual(
  plainAlias("type Opt = string | Tip;", tip),
  [["Opt", ["text"], true]],
  "a named object type beside a plain value gives its fields",
);
for (const alias of [
  "export type Opt = string | { value: string; label: string };",
  "export type Opt =\n  | string\n  | {\n      /** The value. */\n      value: string;\n      label?: string;\n    };",
])
  assert.deepEqual(
    plainAlias(alias),
    [["Opt", ["value", "label"], true]],
    `an exported alias is plain too: ${alias.split("\n")[0]}`,
  );
// A nullish member is no plain value; a literal is. A comma inside a generic
// or a function type is no divider between fields.
assert.deepEqual(
  plainAlias("type Opt = Tip | null;", tip),
  [["Opt", ["text"], undefined]],
  "`Tip | null` is Tip, not a plain value",
);
assert.deepEqual(
  plainAlias("type Opt = Tip | undefined;", tip),
  [["Opt", ["text"], undefined]],
  "`Tip | undefined` is Tip, not a plain value",
);
assert.deepEqual(
  plainAlias("type Opt = string | Tip | null;", tip),
  [["Opt", ["text"], true]],
  "a string beside Tip and null is still a plain value",
);
assert.deepEqual(
  plainAlias('type Opt = "a" | "b" | { value: string };'),
  [["Opt", ["value"], true]],
  "string literals are plain values",
);
assert.deepEqual(
  plainAlias(
    "type Opt = string | { a: Record<string, number>, b: (x: string, y: number) => void; c?: string };",
  ).map(([name, , plain]) => [name, plain]),
  [["Opt", true]],
  "commas in a generic or a function type don't cut the fields",
);
const generic = parseProps(
  "---\ntype Opt = string | { a: Record<string, number>, b: (x: string, y: number) => void; c?: string };\ninterface Props {\n  options?: Opt[];\n}\n---\n",
).items[0];
assert.deepEqual(
  generic.fields.map((f) => [f.name, f.type, f.optional]),
  [
    ["a", "Record<string, number>", false],
    ["b", "(x: string, y: number) => void", false],
    ["c", "string", true],
  ],
  "one-line fields are split at top-level commas and semicolons only",
);
// A type an item alias is made of is referenced, so it stays out of the props.
const named = parseProps(
  `---\n${tip}type Opt = string | Tip;\ninterface Props {\n  options?: Opt[];\n}\n---\n`,
);
assert.deepEqual(
  named.props.map((p) => p.name),
  ["options"],
  "Tip, named by an alias that is an item, doesn't leak into the props",
);
assert.deepEqual(
  plainAlias("type Opt = { a: string } | { b: string };"),
  [["Opt", [], undefined]],
  "two object members stay as they were",
);
assert.deepEqual(
  plainAlias("type Opt = { a: string; b: string };"),
  [["Opt", [], undefined]],
  "a plain object alias is no union",
);
for (const type of [
  "{ a: Tip }",
  "{ a: Tip }[]",
  "Array<{ a: string }>",
  "Readonly<{\n    /** A. */\n    a: string;\n  }>[]",
  "({ a: string } | string)[]",
]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  other?: Tip[];\n  tips?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["other", "tips"],
    `${type}: no inline field among the props`,
  );
  assert.deepEqual(
    read.items.map((i) => [i.name, i.fields.length, i.unreadable]),
    [
      ["Tip", 1, undefined],
      ["tips: { … }", 0, undefined],
    ],
    `${type}: an item written inline`,
  );
}

// A type named only inside an inline object is no props' either.
for (const type of ["{ a: Tip }", "{ a: Tip }[]", "Array<{ a: Tip }>"]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  tips?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["tips"],
    `${type}: no leak`,
  );
  assert.deepEqual(
    read.items.map((i) => [i.name, i.fields.length, i.unreadable]),
    [["tips: { … }", 0, undefined]],
    `${type}: an item written inline`,
  );
}

// A key that is an operator names no item either; a tuple's labelled rest is
// still its element; a type named only through an operator is referenced, so
// it is no props and no item.
for (const type of [
  "Record<keyof Tip, string>",
  "Partial<Record<keyof Tip, string>>",
  "Record<Tip['text'], string>",
]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  items?: Tip[];\n  op?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["items", "op"],
    `${type}: a plain prop`,
  );
  assert.deepEqual(read.items.map(shape), [{ name: "Tip", fields: ["text"] }]);
}
assert.deepEqual(
  parseProps(
    `---\n${tip}interface Props {\n  tips?: [first: Tip, ...rest: Tip[]];\n}\n---\n`,
  ).items.map((i) => [i.name, i.fields.length, i.unreadable]),
  [["Tip", 1, undefined]],
  "a labelled rest member is the element type",
);
for (const type of [
  "keyof Tip",
  "typeof Tip",
  "Tip['text']",
  'Tip["text"][]',
  "Tip extends string ? 1 : 2",
  "Record<keyof Tip, string>",
]) {
  const read = parseProps(
    `---\n${tip}interface Props {\n  x?: ${type};\n}\n---\n`,
  );
  assert.deepEqual(
    read.props.map((p) => p.name),
    ["x"],
    `${type}: Tip, named through an operator, is not among the props`,
  );
  assert.deepEqual(read.items, [], `${type}: and is no item`);
}

// A schema's type is an item it could not read, bare, in a list or in a map;
// a scalar prop of that type is one too, as any scalar object prop is.
const schemaItems = parseProps(`---
interface Props {
  post?: CollectionEntry<"blog">;
  entry: z.infer<typeof s>;
  byId?: Record<string, z.infer<typeof s>>;
  list?: readonly CollectionEntry<"blog">[];
  Item?: Items;
}
type Items = Set<z.infer<typeof s>>;
---
`);
assert.deepEqual(
  schemaItems.items.map((i) => [i.name, i.fields.length, i.unreadable]),
  [
    ["post: { … }", 0, "schema"],
    ["entry: { … }", 0, "schema"],
    ["byId: { … }", 0, "schema"],
    ["list: { … }", 0, "schema"],
    ["Items", 0, "schema"],
  ],
);
assert.equal(
  parseProps(
    '---\ntype Size =\n  // = z.infer<typeof s>\n  | "a"\n  | "b";\ninterface Props {\n  sizes?: Size[];\n}\n---\n',
  ).items.length,
  0,
  "a comment that says `= z.infer<` doesn't make a literal alias a schema",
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
  // A types file saved with a BOM and CRLF: its first line still declares,
  // and still re-exports.
  const bom = (text: string) => "\uFEFF" + text.replaceAll("\n", "\r\n");
  put("src/bom/tip.ts", bom(tip));
  put("src/bom/index.ts", bom('export * from "./tip.ts";\n'));
  for (const spec of ["@/bom/tip.ts", "@/bom"])
    assert.deepEqual(
      component(
        "Bom",
        `import type { Tip } from "${spec}";`,
        "  tips?: Tip[];\n",
      ).items.map(shape),
      [{ name: "Tip", fields: ["text"] }],
      `a BOM file is read from its first line: ${spec}`,
    );
  // On Windows `path.join` answers with backslashes, so a barrel is reached
  // by a backslashed path: its own `@/` re-exports still find `src/`.
  put(
    "src/win/index.ts",
    'export * from "@/win/other.ts";\nexport * from "@/win/tip.ts";\n',
  );
  put("src/win/other.ts", tip.replace("Tip", "Other"));
  put("src/win/tip.ts", tip);
  const win = component(
    "Win",
    'import type { Tip } from "@/win/index.ts";',
    "  tips?: Tip[];\n",
  );
  assert.deepEqual(win.items.map(shape), [{ name: "Tip", fields: ["text"] }]);
  const shim = `import path from "node:path";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
path.join = path.win32.join;
path.dirname = path.win32.dirname;
for (const f of ["existsSync", "statSync", "readFileSync"]) {
  const real = fs[f];
  fs[f] = (p, ...a) => real(typeof p === "string" ? p.replaceAll("\\\\", "/") : p, ...a);
}
syncBuiltinESMExports();`;
  const windows = spawnSync(
    "node",
    [
      "--import",
      `data:text/javascript,${encodeURIComponent(shim)}`,
      "--input-type=module",
      "-e",
      `import { readComponent } from ${JSON.stringify(pathToFileURL(resolve("scripts/props.ts")).href)};
console.log(JSON.stringify(readComponent(${JSON.stringify(join(site, "src/components/content/Win.astro"))})));`,
    ],
    { encoding: "utf8" },
  );
  assert.equal(windows.status, 0, windows.stderr);
  assert.deepEqual(
    JSON.parse(windows.stdout),
    JSON.parse(JSON.stringify(win)),
    "a barrel reached by a Windows path follows its `@/` re-exports",
  );
  put("src/types/tip.ts", tip);
  for (const type of ["Map<string, Tip>", "Record<string, readonly Tip[]>"])
    assert.deepEqual(
      component(
        "ImportedWrapped",
        'import type { Tip } from "@/types/tip.ts";',
        `  tips?: ${type};\n`,
      ).items.map(shape),
      [{ name: "Tip", fields: ["text"] }],
      `an imported item type behind ${type} is read`,
    );
  assert.deepEqual(
    component(
      "ImportedPick",
      'import type { Tip } from "@/types/tip.ts";',
      '  tips?: Pick<Tip, "text">[];\n',
    ).items.map((i) => [i.name, i.fields.length, i.unreadable]),
    [["tips: { … }", 0, "form"]],
    "an imported item type in a wrapper it can't follow is an item it could not read",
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

// The audit script finds src/components from its own place, not from the
// folder it is run in, and prints the same report from either.
const audit = resolve(".agents/skills/trix-audit-props/audit-props.mjs");
const elsewhere = mkdtempSync(join(tmpdir(), "trix-audit-"));
try {
  const run = (cwd: string) =>
    spawnSync("node", [audit], { cwd, encoding: "utf8" });
  const here = run(resolve("."));
  const away = run(elsewhere);
  assert.equal(
    away.status,
    here.status,
    `audit-props exits as it does at the root:\n${away.stderr}`,
  );
  assert.equal(
    away.stdout,
    here.stdout,
    "audit-props prints the same from another folder",
  );
  assert.match(away.stdout, /^\d+ components in src\/components\n/);
  assert.ok(
    !away.stdout.includes("\\"),
    "audit-props labels use forward slashes",
  );
  // A folder that is given is the working folder's, even when it is named
  // src/components: only no argument at all means the repo's.
  mkdirSync(join(elsewhere, "src/components"), { recursive: true });
  writeFileSync(
    join(elsewhere, "src/components/Tiny.astro"),
    "---\ninterface Props {\n  /** Set `false` to output nothing. */\n  render?: boolean;\n}\n---\n",
  );
  for (const arg of ["src/components", "./src/components"]) {
    const given = spawnSync("node", [audit, arg], {
      cwd: elsewhere,
      encoding: "utf8",
    });
    assert.match(
      given.stdout,
      new RegExp(`^1 components in ${arg.replace(/[./]/g, "\\$&")}\n`),
      `audit-props reads the working folder's ${arg}`,
    );
  }
} finally {
  rmSync(elsewhere, { recursive: true, force: true });
}

console.log(
  "The prop reader follows Pick to the component it is built on, and keeps item fields apart.",
);
