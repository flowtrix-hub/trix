#!/usr/bin/env node
/**
 * The trix-upgrade visual check (.agents/skills/trix-upgrade/visual-check.mjs)
 * and the helpers it and parity share: `compare` prints what it always has,
 * no command looks up the dev server unless it needs it, and `norm` and
 * `redirectsFrom` (scripts/measure/browser.ts) read a CSV and a _redirects
 * file. Framework only: no browser, no network, no dev server.
 *
 * Usage
 *   node tests/visual-check.ts
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import sharp from "sharp";

const script = resolve(".agents/skills/trix-upgrade/visual-check.mjs");
const parity = resolve("scripts/seo/parity.ts");
const root = mkdtempSync(join(tmpdir(), "trix-visual-check-"));
let failed = 0;
async function it(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`  ok   ${name}`);
  } catch (error) {
    failed++;
    console.error(`  FAIL ${name}\n${(error as Error).message}`);
  }
}

const shot = (width: number, height: number, rgb: [number, number, number]) =>
  sharp({
    create: { width, height, channels: 3, background: rgb },
  }).png();

await it("compare: output unchanged", async () => {
  const cwd = join(root, "compare");
  const [before, after] = ["before", "after"].map((name) => {
    const dir = join(cwd, ".trix-upgrade", name);
    mkdirSync(dir, { recursive: true });
    return dir;
  });
  const block = await shot(50, 50, [0, 0, 255]).toBuffer();
  await shot(200, 200, [100, 120, 140]).toFile(join(before, "same.png"));
  await shot(200, 200, [100, 120, 140]).toFile(join(after, "same.png"));
  await shot(200, 200, [100, 120, 140]).toFile(join(before, "recolour.png"));
  await shot(200, 200, [100, 120, 140])
    .composite([{ input: block, left: 10, top: 10 }])
    .toFile(join(after, "recolour.png"));
  await shot(200, 200, [100, 120, 140]).toFile(join(before, "resize.png"));
  await shot(200, 300, [100, 120, 140]).toFile(join(after, "resize.png"));
  await shot(200, 200, [100, 120, 140]).toFile(join(before, "gone.png"));

  const run = spawnSync("node", [script, "compare"], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, TRIX_BASE: "http://127.0.0.1:9" },
  });
  assert.equal(run.status, 1, run.stderr);
  assert.equal(
    run.stdout,
    [
      "gone.png      —       MISSING AFTER (was the page removed?)        ",
      "recolour.png  6.250%  CHANGED — see .trix-upgrade/diff/recolour.png",
      "resize.png    size    CHANGED — 200×200 became 200×300             ",
      "same.png      0.000%  unchanged                                    ",
      "",
      "3 of 4 view(s) differ from before. An upgrade is meant to leave the screen as it was, so find the reason for each before committing.",
      "",
    ].join("\n"),
  );

  const { data, info } = await sharp(
    join(cwd, ".trix-upgrade/diff/recolour.png"),
  )
    .raw()
    .toBuffer({ resolveWithObject: true });
  const at = (x: number, y: number) => [
    ...data.subarray((y * info.width + x) * info.channels).subarray(0, 3),
  ];
  assert.deepEqual(at(20, 20), [255, 0, 0]);
  const grey = Math.round(0.2 * 100 + 0.8 * 200);
  assert.deepEqual(at(150, 150), [grey, grey, grey]);
});

await it("no command asks npx for the dev server unless it needs it", async () => {
  const bin = join(root, "bin");
  mkdirSync(bin);
  const marker = join(root, "npx-ran");
  writeFileSync(join(bin, "npx"), `#!/bin/sh\ntouch "${marker}"\n`);
  chmodSync(join(bin, "npx"), 0o755);
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TRIX_BASE: undefined,
  };
  // Its own folder, with a pair of shots, so compare runs to the end.
  const cwd = mkdtempSync(join(root, "npx-"));
  for (const name of ["before", "after"]) {
    mkdirSync(join(cwd, ".trix-upgrade", name), { recursive: true });
    await shot(10, 10, [1, 2, 3]).toFile(
      join(cwd, ".trix-upgrade", name, "a.png"),
    );
  }
  const run = spawnSync("node", [script, "compare"], {
    cwd,
    encoding: "utf8",
    env,
  });
  assert.equal(run.status, 0, run.stderr);
  assert.ok(!existsSync(marker), "compare ran npx");
  rmSync(cwd, { recursive: true, force: true });
});

await it("norm and redirectsFrom read parity's CSV and a _redirects file", async () => {
  const { norm, redirectsFrom } = await import("../scripts/measure/browser.ts");
  assert.equal(norm("/a/index.html"), "/a");
  assert.equal(norm("b.html"), "/b");
  assert.equal(norm("/c/"), "/c");
  const { map, wildcards } = redirectsFrom(
    '"/old",/new\n/x\thttps://site.com/y/\n# note\n/blog/* /news/:splat 301\n/a /b 301',
  );
  assert.deepEqual(
    [...map],
    [
      ["/old", "/new"],
      ["/x", "/y"],
      ["/a", "/b"],
    ],
  );
  assert.equal(wildcards, 1);
});

await it("parity still loads", () => {
  const run = spawnSync("node", [parity], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /usage: parity\.ts/);
});

rmSync(root, { recursive: true, force: true });
if (failed) process.exit(1);
