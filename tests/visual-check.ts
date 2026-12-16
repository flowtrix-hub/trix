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
  readFileSync,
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
  // The file decides: a CSV splits on commas or tabs outside quotes...
  const csv = redirectsFrom(
    '"/old",/new\n"/old page", "/new page"\n/x\thttps://site.com/y/',
    "redirects.csv",
  );
  assert.deepEqual(
    [...csv.map],
    [
      ["/old", "/new"],
      ["/old page", "/new page"],
      ["/x", "/y"],
    ],
  );
  // ...and `_redirects`, in any folder, on spaces, so a Netlify condition
  // with a comma stays one field.
  const rules = redirectsFrom(
    "# note\n/blog/* /news/:splat 301\n/a /b 301\n/ /us 302 Country=us,ca",
    "public\\_redirects",
  );
  assert.deepEqual(
    [...rules.map],
    [
      ["/a", "/b"],
      ["/", "/us"],
    ],
  );
  assert.equal(rules.wildcards, 1);
  // An inline comment ends a rule, as in wrangler's parseRedirects. A line
  // that is only a destination comment has no destination and is skipped.
  const commented = redirectsFrom(
    "/c /d 301 # moved\n/e # note\n/f /g #note",
    "_redirects",
  );
  assert.deepEqual(
    [...commented.map],
    [
      ["/c", "/d"],
      ["/f", "/g"],
    ],
  );
  // The CSV branch keeps its rules whatever the path looks like: only a file
  // named `_redirects` is a rules file, so a Windows path stays CSV.
  for (const file of [
    "C:\\site\\redirects.csv",
    "C:\\site\\my_redirects",
    "C:\\site\\_redirects.csv",
    "C:\\site\\_redirects\\parity.csv",
  ])
    assert.deepEqual(
      [...redirectsFrom("/old,/new", file).map],
      [["/old", "/new"]],
    );
});

// ---- source: the rebuild against the source -------------------------------

const page = (body = "", css = "") =>
  `<!doctype html><html><head><style>html, body { margin: 0; background: #fff }
body { height: 1000px } ${css}</style></head><body>${body}</body></html>`;
const BLOCK =
  "position:absolute;left:50px;top:50px;width:200px;height:200px;background:";
const site = (dir: string, files: Record<string, string>) => {
  mkdirSync(dir, { recursive: true });
  for (const [name, html] of Object.entries(files))
    writeFileSync(join(dir, name), html);
  return dir;
};
// A fresh project folder, with the two sites and any extra files in it.
const project = (
  oldFiles: Record<string, string>,
  newFiles: Record<string, string>,
  extra: Record<string, string> = {},
) => {
  const cwd = mkdtempSync(join(root, "source-"));
  site(join(cwd, "old"), oldFiles);
  site(join(cwd, "new"), newFiles);
  for (const [name, text] of Object.entries(extra)) {
    mkdirSync(join(cwd, name, ".."), { recursive: true });
    writeFileSync(join(cwd, name), text);
  }
  return cwd;
};
const source = (cwd: string, ...rest: string[]) =>
  spawnSync("node", [script, "source", ...rest], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, TRIX_BASE: "http://127.0.0.1:9" },
  });
const SITES = ["--old-dir", "old", "--new-dir", "new", "--widths", "390"];
const report = (cwd: string) =>
  JSON.parse(readFileSync(join(cwd, ".trix/visual/report.json"), "utf8"));
const pixel = async (path: string, x: number, y: number) => {
  const { data, info } = await sharp(path)
    .raw()
    .toBuffer({ resolveWithObject: true });
  return [
    ...data.subarray((y * info.width + x) * info.channels).subarray(0, 3),
  ];
};

await it("source: identical pages score 0", () => {
  const cwd = project({ "index.html": page() }, { "index.html": page() });
  const run = source(cwd, ...SITES, "--pages", "/");
  assert.equal(run.status, 0, run.stderr + run.stdout);
  const { rows } = report(cwd);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "ok");
  assert.equal(rows[0].score, 0);
  assert.ok(existsSync(join(cwd, ".trix/visual/report.html")));
  for (const dir of ["source", "trix", "diff"])
    assert.ok(
      existsSync(join(cwd, ".trix/visual", dir, "index--390.png")),
      dir,
    );
});

await it("source: a recoloured 200×200 block", async () => {
  const cwd = project(
    { "index.html": page() },
    { "index.html": page(`<div style="${BLOCK}#00f"></div>`) },
  );
  const run = source(cwd, ...SITES, "--pages", "/");
  assert.equal(run.status, 0, run.stderr + run.stdout);
  const [row] = report(cwd).rows;
  assert.ok(row.score > 10 && row.score < 10.5, String(row.score));
  assert.deepEqual(
    await pixel(join(cwd, ".trix/visual/diff/index--390.png"), 150, 150),
    [255, 0, 0],
  );
});

const masked = () => {
  const ad = (colour: string) =>
    `<div class="ad" style="${BLOCK}${colour}"></div>`;
  const frame = (colour: string) =>
    `<iframe srcdoc="<body style='margin:0;background:${colour}'>" style="position:absolute;left:0;top:500px;width:300px;height:100px;border:0"></iframe>`;
  return project(
    { "index.html": page(ad("#f00") + frame("red")) },
    { "index.html": page(ad("#00f") + frame("blue")) },
    {
      ".trix/visual.json": JSON.stringify({
        "*": { source: [".ad", ".nope"], trix: [".ad"] },
      }),
    },
  );
};

await it("source: masks leave the score", async () => {
  const cwd = masked();
  const run = source(cwd, ...SITES, "--pages", "/");
  assert.equal(run.status, 0, run.stderr + run.stdout);
  const [row] = report(cwd).rows;
  assert.equal(row.score, 0);
  assert.deepEqual(row.unmatched, [".nope"]);
  assert.ok(row.masked >= 2, String(row.masked));
  // diffPixels' exclude: a masked pixel is grey in the diff, never red.
  assert.deepEqual(
    await pixel(join(cwd, ".trix/visual/diff/index--390.png"), 150, 150),
    [200, 200, 200],
  );
  // An iframe is masked with no config at all.
  const bare = project(
    {
      "index.html": page(
        `<iframe srcdoc="<body style='background:red'>" style="width:300px;height:100px;border:0"></iframe>`,
      ),
    },
    {
      "index.html": page(
        `<iframe srcdoc="<body style='background:blue'>" style="width:300px;height:100px;border:0"></iframe>`,
      ),
    },
  );
  assert.equal(source(bare, ...SITES, "--pages", "/").status, 0);
  assert.equal(report(bare).rows[0].score, 0);
});

await it("source: a taller page", async () => {
  const cwd = project(
    { "index.html": page() },
    { "index.html": page("", "body { height: 1200px }") },
  );
  const run = source(cwd, ...SITES, "--pages", "/");
  assert.equal(run.status, 0, run.stderr + run.stdout);
  const [row] = report(cwd).rows;
  assert.ok(row.score > 16.5 && row.score < 16.8, String(row.score));
  assert.equal(row.oldHeight, 1000);
  assert.equal(row.newHeight, 1200);
  // diffPixels' size mismatch: the rows only one shot has are red.
  const diff = join(cwd, ".trix/visual/diff/index--390.png");
  assert.equal((await sharp(diff).metadata()).height, 1200);
  assert.deepEqual(await pixel(diff, 100, 1100), [255, 0, 0]);
});

await it("source: pairs through redirects; a missing page fails", () => {
  const cwd = project(
    { "index.html": page(), "old-about.html": page(), "gone.html": page() },
    { "index.html": page(), "about.html": page() },
    { "r.csv": "/old-about,/about\n/blog/*,/news/:splat\n" },
  );
  const dry = source(
    cwd,
    ...SITES,
    "--redirects",
    "r.csv",
    "--pages",
    "/,/old-about",
    "--dry-run",
  );
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(
    dry.stdout,
    [
      "/ → / (same)",
      "/old-about → /about (redirect)",
      "widths: 390",
      "1 wildcard redirect(s) not followed",
      "",
    ].join("\n"),
  );
  assert.ok(!existsSync(join(cwd, ".trix/visual")));

  const run = source(
    cwd,
    ...SITES,
    "--redirects",
    "r.csv",
    "--pages",
    "/,/old-about,/gone",
  );
  assert.equal(run.status, 1, run.stderr + run.stdout);
  const { rows, wildcards } = report(cwd);
  assert.equal(wildcards, 1);
  assert.equal(
    rows.find((r: { old: string }) => r.old === "/gone").status,
    "missing",
  );
  assert.equal(
    rows.find((r: { old: string }) => r.old === "/old-about").new,
    "/about",
  );
});

await it("source: widths from tokens.css", () => {
  const cwd = project(
    { "index.html": page() },
    { "index.html": page() },
    {
      "src/styles/tokens.css":
        ":root { --breakpoint-small: 30rem; --breakpoint-medium: 48rem; --breakpoint-large: 62rem; }",
    },
  );
  const run = source(cwd, "--pages", "/", "--dry-run");
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^widths: 390, 480, 768, 992, 1440$/m);
});

await it("source: pages come from the inventory, or the command stops", () => {
  const cwd = project({ "index.html": page() }, { "index.html": page() });
  const none = source(cwd, ...SITES, "--dry-run");
  assert.equal(none.status, 1);
  assert.match(
    none.stderr,
    /No pages: pass --pages, or run scripts\/measure\/inventory.ts first\./,
  );
  mkdirSync(join(cwd, ".trix"));
  writeFileSync(
    join(cwd, ".trix/inventory.json"),
    JSON.stringify({ pages: [{ path: "/" }, { path: "/about/" }] }),
  );
  const run = source(cwd, ...SITES, "--dry-run");
  assert.match(run.stdout, /^\/ → \/ \(same\)\n\/about → \/about \(same\)\n/);
});

await it("source: kept source shots stand in for a site that's gone", async () => {
  // The masked block exists on the source side only, so the stored run scores
  // 0 only if the stored rects are left out of the diff.
  const cwd = project(
    { "index.html": page(`<div class="live" style="${BLOCK}#f00"></div>`) },
    { "index.html": page() },
    {
      ".trix/visual.json": JSON.stringify({
        "*": { source: [".live", ".nope"], trix: [] },
      }),
    },
  );
  assert.equal(source(cwd, ...SITES, "--pages", "/").status, 0);
  const kept = join(cwd, ".trix/visual/source");
  const stored = JSON.parse(
    readFileSync(join(kept, "index--390.json"), "utf8"),
  );
  assert.equal(stored.height, 1000);
  assert.ok(
    stored.selectors.includes(".live") && stored.unmatched[0] === ".nope",
  );
  assert.equal(stored.rects.length, 1);

  const gone = ["--new-dir", "new", "--widths", "390", "--pages", "/"];
  const again = source(cwd, ...gone);
  assert.equal(again.status, 0, again.stderr + again.stdout);
  assert.equal(report(cwd).rows[0].score, 0);
  assert.deepEqual(report(cwd).rows[0].unmatched, [".nope"]);
  assert.deepEqual(
    await pixel(join(cwd, ".trix/visual/diff/index--390.png"), 150, 150),
    [200, 200, 200],
  );

  // The same selectors in another order are not a change.
  writeFileSync(
    join(cwd, ".trix/visual.json"),
    JSON.stringify({ "*": { source: [".nope", ".live"], trix: [] } }),
  );
  assert.equal(source(cwd, ...gone).status, 0);

  writeFileSync(
    join(cwd, ".trix/visual.json"),
    JSON.stringify({ "*": { source: [".live", ".other"], trix: [] } }),
  );
  const changed = source(cwd, ...gone);
  assert.equal(changed.status, 1);
  const [row] = report(cwd).rows;
  assert.equal(row.status, "failed");
  assert.match(row.message, /--refresh/);

  const refreshed = source(cwd, ...gone, "--refresh");
  assert.equal(refreshed.status, 1);
  assert.match(refreshed.stderr, /old site/i);

  // A retake that fails leaves the kept shot as it was.
  const png = join(kept, "index--390.png");
  const meta = join(kept, "index--390.json");
  const [pngBefore, metaBefore] = [readFileSync(png), readFileSync(meta)];
  mkdirSync(join(cwd, "empty"));
  const failed = source(cwd, "--old-dir", "empty", ...gone, "--refresh");
  assert.equal(failed.status, 1);
  assert.equal(report(cwd).rows[0].status, "failed");
  assert.ok(readFileSync(png).equals(pngBefore), "the kept PNG changed");
  assert.ok(readFileSync(meta).equals(metaBefore), "the kept JSON changed");
});

await it("source: a bad --tolerance or --max-diff stops", () => {
  const cwd = project({ "index.html": page() }, { "index.html": page() });
  for (const flag of ["--tolerance", "--max-diff"]) {
    const run = source(cwd, ...SITES, "--pages", "/", flag, "abc");
    assert.equal(run.status, 1);
    assert.match(run.stderr, new RegExp(`${flag} takes a number`));
  }
});

await it("source and capture ask npx for the dev server only when the Trix side needs it", () => {
  const bin = join(root, "bin2");
  mkdirSync(bin);
  const marker = join(root, "npx-source");
  writeFileSync(
    join(bin, "npx"),
    `#!/bin/sh\ntouch "${marker}"\necho "Dev server running at http://127.0.0.1:9 (pid 1)"\n`,
  );
  chmodSync(join(bin, "npx"), 0o755);
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TRIX_BASE: undefined,
  };
  const cwd = project({ "index.html": page() }, { "index.html": page() });

  // --new-dir: the Trix side is served here, so npx never runs.
  const dir = spawnSync("node", [script, "source", ...SITES, "--pages", "/"], {
    cwd,
    encoding: "utf8",
    env,
  });
  assert.equal(dir.status, 0, dir.stderr);
  assert.ok(!existsSync(marker), "source --new-dir ran npx");

  // No --new: base() looks the server up, and nothing answers at port 9.
  const lookup = spawnSync(
    "node",
    [script, "source", "--old-dir", "old", "--widths", "390", "--pages", "/"],
    { cwd, encoding: "utf8", env },
  );
  assert.equal(lookup.status, 1);
  assert.ok(existsSync(marker), "source did not look the dev server up");
  assert.match(lookup.stderr, /Nothing answered at http:\/\/127\.0\.0\.1:9/);

  // capture still reaches base() where it should.
  rmSync(marker);
  const capture = spawnSync("node", [script, "capture", "before"], {
    cwd,
    encoding: "utf8",
    env,
  });
  assert.equal(capture.status, 1);
  if (/Found no Chrome/.test(capture.stderr)) {
    // capture's own browser lookup comes before the server's, so it can't reach base().
    console.log("  skip capture reaches base(): no Chrome at a BROWSERS path");
  } else {
    assert.ok(existsSync(marker), "capture did not look the dev server up");
    assert.match(capture.stderr, /Nothing answered at http:\/\/127\.0\.0\.1:9/);
  }
});

await it("parity still loads", () => {
  const run = spawnSync("node", [parity], { encoding: "utf8" });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /usage: parity\.ts/);
});

rmSync(root, { recursive: true, force: true });
if (failed) process.exit(1);
