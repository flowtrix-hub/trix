#!/usr/bin/env node
/**
 * `npm run check`'s "our own code" rule (scripts/conventions.ts, rule 5):
 * a component that imports a library, loads a script from another site or
 * keeps a Finsweet attribute fails it; the framework's own imports and a
 * package the owner allowed in `trix.allow` pass. Rule 6: a table built from
 * `div`s with ARIA roles fails, a real `<table>` passes. Rules 1 and 3: a px
 * length or media query marked `kept from the source` passes. Runs on a copy
 * of src/.
 *
 * Usage
 *   npm run test:conventions
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "trix-conventions-"));
cpSync("src", join(root, "src"), { recursive: true });
mkdirSync(join(root, "scripts"));
cpSync("scripts/conventions.ts", join(root, "scripts/conventions.ts"));
for (const file of ["astro.config.mjs", "package.json"])
  cpSync(file, join(root, file));

const check = () => {
  const run = spawnSync("node", [join(root, "scripts/conventions.ts")], {
    encoding: "utf8",
  });
  return { ok: run.status === 0, out: run.stdout + run.stderr };
};

assert.ok(check().ok, "the framework passes as it is");

mkdirSync(join(root, "src/components/probe"));
writeFileSync(
  join(root, "src/components/probe/Probe.astro"),
  `---
import { mount } from "@/utils/mount.ts";
import type { HTMLAttributes } from "astro/types";
import Three from "three";
---
<div fs-list-element="list" data-note="fs-in-a-value-is-fine"></div>
<p class="card fs-lg wide">The fs-list attribute, named in prose, is fine.</p>
<script src="https://cdn.jsdelivr.net/npm/@finsweet/attributes@2/attributes.js"></script>
<script is:inline src="//unpkg.com/lenis"></script>
<script src="/local.js"></script>
<script>
  import gsap from "gsap";
  import Swiper from "swiper/bundle";
  import "@c15t/core/runtime";
  import { navigate } from "astro:transitions/client";
  const ends = [["from", "greater-equal"]];
  const letters = Array.from("abc");
</script>
<style>
  @import "./local.css";
</style>
`,
);

let { ok, out } = check();
assert.ok(!ok, "a library, a remote script or a Finsweet attribute fails");
for (const found of [
  "imports three",
  "imports gsap",
  "imports swiper",
  "loads https://cdn.jsdelivr.net",
  "loads //unpkg.com/lenis",
  "fs-list-element is a Finsweet attribute",
])
  assert.match(out, new RegExp(found.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
for (const fine of [
  "mount",
  "astro",
  "@c15t",
  "local.js",
  "local.css",
  "fs-in-a-value",
])
  assert.doesNotMatch(out, new RegExp(`(imports|loads) \\S*${fine}`));
assert.doesNotMatch(
  out,
  /fs-lg|fs-list is/,
  "a class or prose is not Finsweet",
);
assert.equal(out.match(/Probe\.astro/g)?.length, 6, "nothing else is reported");

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
pkg.trix.allow = {
  three: "3D hero on /product — approved",
  "unpkg.com": "test: a service the owner chose, allowed by host",
  "@finsweet/attributes": "test: the owner keeps Finsweet",
};
writeFileSync(join(root, "package.json"), JSON.stringify(pkg));
({ out } = check());
assert.doesNotMatch(out, /imports three/, "an allowed package passes");
assert.doesNotMatch(out, /loads \/\/unpkg\.com/, "an allowed host passes");
assert.doesNotMatch(out, /Finsweet attribute/, "allowed Finsweet passes");
assert.match(out, /imports gsap/, "and only those");
assert.match(out, /loads https:\/\/cdn\.jsdelivr\.net/, "and only those");

// Rule 6: a table built from divs and ARIA roles fails; a real table, even
// with roles of its own, and an interactive grid pass.
writeFileSync(
  join(root, "src/components/probe/Fake.astro"),
  `<div class="plans" role="table">
  <div role="row"><span role="columnheader">Plan</span></div>
  <div role="row"><span role="cell">Free</span></div>
</div>
<table aria-label="Plans"><tr role="row"><th scope="col" role="columnheader">Plan</th><td role="cell">Free</td></tr></table>
<div role="grid"><div role="gridcell">1</div></div>
`,
);
({ out } = check());
for (const role of ["table", "row", "columnheader", "cell"])
  assert.match(
    out,
    new RegExp(`Fake\\.astro:\\d+  role="${role}" fakes a table`),
  );
assert.equal(
  out.match(/Fake\.astro/g)?.length,
  5,
  "the divs and spans only, not the table or the grid",
);

// Rules 1 and 3: a value kept from the source on purpose passes, and is
// listed; the same value without the mark still fails.
writeFileSync(
  join(root, "src/components/probe/Kept.astro"),
  `<div class="kept_wrap"></div>
<style>
  .kept_wrap { padding: 3px; /* kept from the source — the owner's hairline grid */ }
  .kept_wrap { margin: 7px; }
  @media (width >= 90rem) { /* kept from the source — a fourth breakpoint */
    .kept_wrap { gap: 0; }
  }
  @media (width >= 85rem) {
    .kept_wrap { gap: 0; }
  }
</style>
`,
);
({ out } = check());
assert.match(
  out,
  /Kept from the source on purpose:[\s\S]*Kept\.astro:3 {2}3px/,
);
assert.match(out, /Kept\.astro:5 {2}media query at 90rem/);
assert.match(out, /Kept\.astro {2}7px — use rem/, "an unmarked px still fails");
assert.match(out, /Kept\.astro:8 {2}media query at 85rem — use a breakpoint/);
assert.doesNotMatch(
  out,
  /Kept\.astro {2}3px|90rem — use/,
  "kept is not failed",
);

console.log(
  "The our-own-code, real-table and kept-from-the-source rules hold: 15 cases pass.",
);
