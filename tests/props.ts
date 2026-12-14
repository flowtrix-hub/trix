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
import { existsSync, readFileSync } from "node:fs";
import { parseProps, pickedNames, readComponent } from "../scripts/props.ts";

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
    pickedNames(readFileSync(file, "utf8")),
    ["render", "theme", "paddingTop", "paddingBottom"],
    "the names a Pick takes, in order",
  );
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
assert.deepEqual(
  pickedNames("const { a } = Astro.props;"),
  [],
  "no Pick, none",
);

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

console.log(
  "The prop reader follows Pick to the component it is built on, and keeps item fields apart.",
);
