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

console.log("snapshot:diff names every changed, added and removed file.");
