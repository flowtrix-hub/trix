#!/usr/bin/env node
/**
 * The prop reader (scripts/props.ts), shared by the docs' props tables and
 * `trix-audit-props`: a component built on `Section` takes `render`, `theme`
 * and the paddings through `Pick<ComponentProps<typeof Section>, …>`, as
 * TRIX.md asks, and the reader finds them there, in the order picked, with
 * this component's own defaults.
 *
 * Usage
 *   npm run test:props
 */

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { pickedNames, readComponent } from "../scripts/props.ts";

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

console.log("The prop reader follows Pick to the component it is built on.");
