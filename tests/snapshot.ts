#!/usr/bin/env node
/**
 * `npm run snapshot` and `npm run snapshot:diff` (scripts/snapshot.ts): an
 * unchanged build matches its snapshot, and every changed, added or removed
 * file is named. Runs on a small fake build in a scratch folder.
 *
 * Usage
 *   npm run test:snapshot
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const script = resolve("scripts/snapshot.ts");
const root = mkdtempSync(join(tmpdir(), "trix-snapshot-"));
const dist = join(root, "dist");
mkdirSync(join(dist, "x"), { recursive: true });
writeFileSync(join(dist, "index.html"), "a");
writeFileSync(join(dist, "x/y.css"), "b");

const run = (...args: string[]) =>
  spawnSync("node", [script, ...args], { cwd: root, encoding: "utf8" });

assert.equal(run("save").status, 0, "the snapshot is saved");
assert.equal(run("diff").status, 0, "an unchanged build matches");

writeFileSync(join(dist, "x/y.css"), "c");
writeFileSync(join(dist, "new.html"), "n");
rmSync(join(dist, "index.html"));
const changed = run("diff");
assert.equal(changed.status, 1, "a changed build fails");
assert.match(changed.stdout, /changed: x\/y\.css/);
assert.match(changed.stdout, /added: new\.html/);
assert.match(changed.stdout, /removed: index\.html/);

assert.equal(run("save").status, 0, "a new snapshot replaces the old one");
assert.equal(run("diff").status, 0, "and matches the build it was taken from");

assert.equal(run("diff", "--to", "nowhere").status, 2, "no snapshot");
assert.equal(
  run("diff", "--dist", "dist/", "--to", ".trix/snapshot/").status,
  0,
  "a trailing slash on either folder changes nothing",
);

// Escaping alone: Astro prints a prop's `'` as `&#39;`. Such a page is named on
// its own, apart from `changed:`, yet any byte difference still exits 1.
const page = (body: string, ld = `{"n":"A & B"}`) =>
  `<!DOCTYPE html><html><head><script type="application/ld+json">${ld}</script></head><body>${body}</body></html>`;
const diffOf = (before: string, after: string) => {
  writeFileSync(join(dist, "index.html"), before);
  run("save");
  writeFileSync(join(dist, "index.html"), after);
  return run("diff");
};

const same = diffOf("<p>it's</p>", "<p>it&#39;s</p>");
assert.equal(same.status, 1, "escaping only still differs byte for byte");
assert.match(same.stdout, /Same page after parsing \(1\):\n {2}index\.html/);
assert.doesNotMatch(same.stdout, /changed:/);
assert.doesNotMatch(same.stdout, /files match/);

for (const [label, before, after] of [
  ["a tag printed as text", page("<b>x</b>"), page("&lt;b&gt;x&lt;/b&gt;")],
  ["a no-break space for a space", page("a&nbsp;b"), page("a b")],
  [
    "a legacy doctype",
    "<!DOCTYPE html><p>a</p>",
    `<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN"><p>a</p>`,
  ],
  [
    "a doctype id with a comma, split differently",
    `<!DOCTYPE html PUBLIC "a,b" ""><p>a</p>`,
    `<!DOCTYPE html PUBLIC "a" "b,"><p>a</p>`,
  ],
  ["script text", page("x"), page("x", `{"n":"A &amp; B"}`)],
]) {
  const r = diffOf(before, after);
  assert.equal(r.status, 1, `${label} fails`);
  assert.match(r.stdout, /changed: index\.html/, `${label} is changed`);
  assert.doesNotMatch(r.stdout, /Same page/, `${label} is not escaping only`);
  assert.doesNotMatch(r.stdout, /files match/, label);
}

diffOf("<p>it's</p>", "<p>it&#39;s</p>");
writeFileSync(join(dist, "x/y.css"), "d");
const both = run("diff");
assert.match(both.stdout, /Same page after parsing \(1\)/);
assert.match(both.stdout, /changed: x\/y\.css/, "other files are still named");

writeFileSync(join(dist, "index.html"), "<p>it's</p>");
run("save");
const identical = run("diff");
assert.equal(identical.status, 0, "identical files match");
assert.match(identical.stdout, /All 3 files match the snapshot\./);

console.log("snapshot:diff names every changed, added and removed file.");
