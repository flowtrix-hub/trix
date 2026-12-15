#!/usr/bin/env node
/**
 * Photographs every static page before an upgrade and again after it, then
 * compares the two sets. An upgrade rearranges markup and tokens and should
 * leave the rendered page alone: any change on screen is a regression, or a
 * fix that can be named.
 *
 *   node .agents/skills/trix-upgrade/visual-check.mjs capture before
 *   node .agents/skills/trix-upgrade/visual-check.mjs capture after
 *   node .agents/skills/trix-upgrade/visual-check.mjs compare
 *   node .agents/skills/trix-upgrade/visual-check.mjs source --old <url> --pages /a,/b
 *
 * Run from the project root while the dev server is up. The address is the
 * one `npx astro dev status` gives (http://localhost:4321 when it gives
 * none); TRIX_BASE overrides it.
 *
 * `source` is the other kind of check: it photographs the old site and the
 * Trix build side by side at every width, for a migration. Where `capture`
 * and `compare` ask whether an upgrade changed anything, `source` ranks how
 * far the rebuild is from the page it replaces. The score informs and never
 * gates: it exits 1 only when a page could not be taken, has no Trix
 * counterpart, or is over --max-diff.
 *
 *   --old <url> | --old-dir <dir>   the source (kept shots stand in for it)
 *   --new <url> | --new-dir <dir>   the Trix side (default: the dev server)
 *   --pages /a,/b                   default: pages[].path in .trix/inventory.json
 *   --redirects <file>              default: public/_redirects when it exists
 *   --widths 390,1440               default: each --breakpoint-* in tokens.css,
 *                                   with 390 and 1440
 *   --tolerance 24  --max-diff <percent>  --refresh  --block a.com,b.com
 *   --dry-run                       prints the pairs and widths, and does nothing
 *
 * Live content goes in `.trix/visual.json`:
 *   { "*": { "source": [".ad"], "trix": [] }, "/path": { "source": [], "trix": [] } }
 * Video, iframe, canvas, embed and object are always masked. Shots, diffs and
 * report.html/report.json land in `.trix/visual/`; `source/` is kept.
 *
 * Needs, and adds nothing to what Trix has: sharp, which comes with Astro, and
 * a headless Chrome, Chromium or Edge, which must be installed on the machine.
 * `source` drives that Chrome through `playwright-core`, which comes with Trix.
 */
import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";

const FOLDER = ".trix-upgrade";
// Another project's server may hold 4321, so ask this project's: "Dev server
// running at http://localhost:4322 (pid …)".
const running = () => {
  const { stdout, stderr } = spawnSync("npx", ["astro", "dev", "status"], {
    encoding: "utf8",
  });
  return `${stdout}${stderr}`.match(/running at (https?:\/\/[^\s"]+)/)?.[1];
};
// Only a command that needs the server asks for it, and only once.
let address;
const base = () =>
  (address ??= (
    process.env.TRIX_BASE ||
    running() ||
    "http://localhost:4321"
  ).replace(/\/$/, ""));
const VIEWS = [
  { name: "desktop", width: 1440, height: 3200 },
  { name: "mobile", width: 390, height: 3200 },
];
// The same page never rasterises quite the same twice, so per-channel gaps up to 8 are noise.
const TOLERANCE = 8;
// A view with less than 0.1% of its pixels changed still counts as the same.
const THRESHOLD = 0.001;
const BROWSERS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

const launch = promisify(execFile);
const browser = BROWSERS.find((path) => existsSync(path));
const [command, label] = process.argv.slice(2);

const answers = (url) =>
  fetch(url, { method: "HEAD" }).then(
    () => true,
    () => false,
  );

function stop(message) {
  console.error(message);
  process.exit(1);
}

// Pages are read off the file tree, so no route is ever checked from memory.
function listRoutes(folder, prefix) {
  return readdirSync(folder)
    .sort()
    .flatMap((name) => {
      const path = `${folder}/${name}`;
      if (statSync(path).isDirectory()) {
        return listRoutes(path, `${prefix}/${name}`);
      }
      if (
        !name.endsWith(".astro") ||
        name.includes("[") ||
        name === "404.astro"
      ) {
        return [];
      }
      const page = name.slice(0, -".astro".length);
      return [page === "index" ? `${prefix}/` : `${prefix}/${page}`];
    });
}

const fileFor = (route, view) =>
  `${route === "/" ? "index" : route.slice(1).replaceAll("/", "-")}--${view}.png`;

async function captureSet(into) {
  if (!browser) {
    stop(
      "Found no Chrome, Chromium or Edge. Install one, or take the screenshots by hand.",
    );
  }
  // With nothing listening, the browser saves no file yet exits cleanly.
  const BASE = base();
  if (!(await answers(BASE))) {
    stop(
      `Nothing answered at ${BASE}. The dev server has to be running (npx astro dev --background).`,
    );
  }

  const folder = `${FOLDER}/${into}`;
  mkdirSync(folder, { recursive: true });
  const routes = listRoutes("src/pages", "");
  console.log(
    `capturing ${routes.length} route(s) × ${VIEWS.length} width(s) from ${BASE}`,
  );

  let failures = 0;
  for (const route of routes) {
    for (const view of VIEWS) {
      const shot = `${folder}/${fileFor(route, view.name)}`;
      // An older shot left in place would pass for this one if it failed.
      rmSync(shot, { force: true });
      try {
        await launch(browser, [
          "--headless=new",
          "--disable-gpu",
          "--hide-scrollbars",
          "--force-device-scale-factor=1",
          `--window-size=${view.width},${view.height}`,
          `--screenshot=${shot}`,
          BASE + route,
        ]);
        if (!existsSync(shot)) throw new Error("the browser saved no image");
        console.log(`  ${route} @${view.name} -> ${shot}`);
      } catch (error) {
        failures++;
        console.error(
          `  ${route} @${view.name}: capture failed — ${error.message}`,
        );
      }
    }
  }
  process.exitCode = failures ? 1 : 0;
}

// In the diff image, red pixels changed; the rest is the before shot, greyed out.
// A pixel only one image has counts as changed, and an excluded one is grey.
function diffPixels(a, b, tolerance, exclude = []) {
  const width = Math.max(a.info.width, b.info.width);
  const height = Math.max(a.info.height, b.info.height);
  const marked = Buffer.alloc(width * height * 3);
  // Boxes are painted into one mask first, outward to whole pixels, so a
  // page with many masks costs one pass and not one test per box per pixel.
  const skip = new Uint8Array(width * height);
  for (const box of exclude) {
    const x0 = Math.max(0, Math.floor(box.x));
    const x1 = Math.min(width, Math.ceil(box.x + box.width));
    const y1 = Math.min(height, Math.ceil(box.y + box.height));
    for (let y = Math.max(0, Math.floor(box.y)); y < y1; y++)
      skip.fill(1, y * width + x0, y * width + Math.max(x0, x1));
  }
  const at = (shot, x, y) =>
    x < shot.info.width && y < shot.info.height
      ? (y * shot.info.width + x) * 4
      : -1;
  let changed = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dst = (y * width + x) * 3;
      const one = at(a, x, y);
      const two = at(b, x, y);
      if (skip[y * width + x]) {
        marked.fill(200, dst, dst + 3);
        continue;
      }
      const gap =
        one < 0 || two < 0
          ? Infinity
          : Math.max(
              Math.abs(a.data[one] - b.data[two]),
              Math.abs(a.data[one + 1] - b.data[two + 1]),
              Math.abs(a.data[one + 2] - b.data[two + 2]),
            );
      if (gap > tolerance) {
        changed++;
        marked[dst] = 255;
      } else {
        marked.fill(Math.round(0.2 * a.data[one] + 0.8 * 200), dst, dst + 3);
      }
    }
  }
  return { width, height, changed, marked };
}

async function compareSets() {
  const before = `${FOLDER}/before`;
  const after = `${FOLDER}/after`;
  if (!existsSync(before) || !existsSync(after)) {
    stop(
      `${before} and ${after} must both exist. Capture each label, then compare again.`,
    );
  }
  const diffs = `${FOLDER}/diff`;
  mkdirSync(diffs, { recursive: true });
  const shots = readdirSync(before)
    .filter((name) => name.endsWith(".png"))
    .sort();
  if (!shots.length)
    stop(`${before} holds no screenshots: nothing to compare.`);

  const sharp = (await import("sharp")).default;
  // ensureAlpha: four bytes a pixel in both buffers, so one index reads both.
  const decode = (path) =>
    sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  const rows = [];
  for (const shot of shots) {
    if (!existsSync(`${after}/${shot}`)) {
      rows.push([shot, "—", "MISSING AFTER (was the page removed?)"]);
      continue;
    }
    const [old, now] = await Promise.all([
      decode(`${before}/${shot}`),
      decode(`${after}/${shot}`),
    ]);
    const { width, height } = old.info;
    if (width !== now.info.width || height !== now.info.height) {
      rows.push([
        shot,
        "size",
        `CHANGED — ${width}×${height} became ${now.info.width}×${now.info.height}`,
      ]);
      continue;
    }

    const { changed, marked } = diffPixels(old, now, TOLERANCE);
    const share = changed / (width * height);
    const percent = `${(share * 100).toFixed(3)}%`;
    if (share > THRESHOLD) {
      const out = `${diffs}/${shot}`;
      await sharp(marked, { raw: { width, height, channels: 3 } })
        .png()
        .toFile(out);
      rows.push([shot, percent, `CHANGED — see ${out}`]);
    } else {
      rows.push([shot, percent, "unchanged"]);
    }
  }

  const widths = Array.from({ length: 3 }, (_, col) =>
    Math.max(4, ...rows.map((row) => row[col].length)),
  );
  console.log(
    rows
      .map((row) => row.map((cell, col) => cell.padEnd(widths[col])).join("  "))
      .join("\n"),
  );
  const total = rows.length;
  const moved = rows.filter((row) => row[2] !== "unchanged").length;
  console.log(
    moved
      ? `\n${moved} of ${total} view(s) differ from before. An upgrade is meant to leave the screen as it was, so find the reason for each before committing.`
      : `\n${total} view(s) compared, and every one is the same within tolerance.`,
  );
  process.exitCode = moved ? 1 : 0;
}

// What no photograph of a rebuild should ever compare: moving or foreign content.
const BUILT_IN = ["video", "iframe", "canvas", "embed", "object"];
const esc = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

async function sourceCheck() {
  // Loaded here, so capture and compare need neither.
  const {
    args,
    launch: chrome,
    open,
    serve,
    norm,
    redirectsFrom,
  } = await import("../../../scripts/measure/browser.ts");
  const opts = args();
  const text = (name) => (typeof opts[name] === "string" ? opts[name] : "");
  const list = (name) =>
    text(name)
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

  let paths = list("pages");
  if (!paths.length && existsSync(".trix/inventory.json")) {
    const inventory = JSON.parse(readFileSync(".trix/inventory.json", "utf8"));
    paths = (inventory.pages ?? []).map((page) => page.path).filter(Boolean);
  }
  if (!paths.length) {
    stop("No pages: pass --pages, or run scripts/measure/inventory.ts first.");
  }
  const redirectFile =
    text("redirects") ||
    (existsSync("public/_redirects") ? "public/_redirects" : "");
  const { map, wildcards } = redirectFile
    ? redirectsFrom(readFileSync(redirectFile, "utf8"), redirectFile)
    : { map: new Map(), wildcards: 0 };
  const pairs = [...new Set(paths.map(norm))].map((old) => {
    const to = map.get(old);
    return to
      ? { old, new: to, via: "redirect" }
      : { old, new: old, via: "same" };
  });

  const tokens = existsSync("src/styles/tokens.css")
    ? readFileSync("src/styles/tokens.css", "utf8")
    : "";
  const widths = opts.widths
    ? list("widths").map(Number)
    : [
        ...new Set([
          390,
          1440,
          ...[...tokens.matchAll(/--breakpoint-[\w-]+:\s*([\d.]+)rem/g)].map(
            (m) => Math.round(m[1] * 16),
          ),
        ]),
      ].sort((a, b) => a - b);
  if (!widths.length || widths.some((w) => !(w > 0))) {
    stop("--widths takes pixel widths, such as 390,1440.");
  }

  if (opts["dry-run"]) {
    for (const pair of pairs) {
      console.log(`${pair.old} → ${pair.new} (${pair.via})`);
    }
    console.log(`widths: ${widths.join(", ")}`);
    if (wildcards)
      console.log(`${wildcards} wildcard redirect(s) not followed`);
    return;
  }

  const SOURCE = ".trix/visual/source";
  const TRIX = ".trix/visual/trix";
  const DIFF = ".trix/visual/diff";
  const refresh = opts.refresh === true;
  const metaOf = (file) => `${SOURCE}/${file.replace(/\.png$/, ".json")}`;
  const kept = (file) =>
    existsSync(`${SOURCE}/${file}`) && existsSync(metaOf(file));
  const hasOld = Boolean(text("old") || text("old-dir"));
  if (!hasOld) {
    if (refresh) {
      stop(
        "--refresh retakes the source shots, which needs the old site: pass --old or --old-dir.",
      );
    }
    for (const pair of pairs) {
      for (const width of widths) {
        const file = fileFor(pair.old, width);
        if (!kept(file)) {
          stop(
            `No stored source shot for ${pair.old} at ${width}px (${SOURCE}/${file}): pass --old or --old-dir.`,
          );
        }
      }
    }
  }

  const config = existsSync(".trix/visual.json")
    ? JSON.parse(readFileSync(".trix/visual.json", "utf8"))
    : {};
  const byPath = Object.fromEntries(
    Object.entries(config).map(([key, value]) => [
      key === "*" ? key : norm(key),
      value,
    ]),
  );
  const selectorsFor = (path, side) => [
    ...new Set([
      ...BUILT_IN,
      ...(byPath["*"]?.[side] ?? []),
      ...(byPath[path]?.[side] ?? []),
    ]),
  ];

  const closers = [];
  const originOf = async (url, dir) => {
    if (!dir) return url.replace(/\/$/, "");
    const { origin, server } = await serve(dir);
    closers.push(() => server.close());
    return origin;
  };
  const oldOrigin = hasOld
    ? await originOf(text("old"), text("old-dir"))
    : undefined;
  const newOrigin =
    text("new") || text("new-dir")
      ? await originOf(text("new"), text("new-dir"))
      : base();
  if (!(await answers(newOrigin))) {
    stop(
      `Nothing answered at ${newOrigin}. The Trix side has to be running (npx astro dev --background), or pass --new-dir dist.`,
    );
  }

  const tolerance = Number(text("tolerance") || 24);
  const maxDiff = text("max-diff") ? Number(text("max-diff")) : undefined;
  if (Number.isNaN(tolerance) || Number.isNaN(maxDiff)) {
    stop(
      `${Number.isNaN(tolerance) ? "--tolerance" : "--max-diff"} takes a number.`,
    );
  }
  const blocked = list("block");
  const sharp = (await import("sharp")).default;
  const decode = (buffer) =>
    sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  rmSync(TRIX, { recursive: true, force: true });
  rmSync(DIFF, { recursive: true, force: true });
  for (const folder of [SOURCE, TRIX, DIFF]) {
    mkdirSync(folder, { recursive: true });
  }

  const chromium = await chrome();
  const pageOn = async (side) => {
    const context = await chromium.newContext();
    if (side === "source" && blocked.length) {
      await context.route("**/*", (route) => {
        const host = new URL(route.request().url()).hostname;
        return blocked.some((h) => host === h || host.endsWith(`.${h}`))
          ? route.abort()
          : route.continue();
      });
    }
    return context.newPage();
  };

  // One photograph: masks painted over, and their boxes noted for the diff.
  async function shoot(page, url, width, selectors, local) {
    let response;
    try {
      response = await open(page, url, width);
    } catch (error) {
      // Chrome throws on an error status with an empty body, as parity knows.
      if (!/ERR_HTTP_RESPONSE_CODE_FAILURE/.test(error.message)) throw error;
      const http = await fetch(url, { method: "HEAD" }).then(
        (r) => r.status,
        () => 0,
      );
      if (http >= 400) return { http };
      throw error;
    }
    if (!response?.ok()) return { http: response?.status() ?? 0 };
    if (local) {
      await page.addStyleTag({
        content: "astro-dev-toolbar { display: none !important }",
      });
    }
    const found = await page.evaluate(
      (all) =>
        all.map((selector) => {
          const found = [...document.querySelectorAll(selector)];
          return {
            count: found.length,
            rects: found
              .map((element) => {
                const box = element.getBoundingClientRect();
                return {
                  x: box.x + scrollX,
                  y: box.y + scrollY,
                  width: box.width,
                  height: box.height,
                };
              })
              .filter((box) => box.width > 0 && box.height > 0),
          };
        }),
      selectors,
    );
    const scrollHeight = await page.evaluate(() =>
      Math.max(
        document.documentElement.scrollHeight,
        document.body?.scrollHeight ?? 0,
      ),
    );
    const height = Math.min(scrollHeight, 16000);
    const png = await page.screenshot({
      fullPage: true,
      animations: "disabled",
      caret: "hide",
      clip: { x: 0, y: 0, width, height },
      mask: selectors.map((selector) => page.locator(selector)),
    });
    return {
      png,
      height,
      rects: found.flatMap((f) => f.rects),
      unmatched: selectors.filter(
        (selector, i) => !found[i].count && !BUILT_IN.includes(selector),
      ),
    };
  }

  const rows = [];
  try {
    const oldPage = hasOld ? await pageOn("source") : undefined;
    const newPage = await pageOn("trix");
    for (const pair of pairs) {
      for (const width of widths) {
        const file = fileFor(pair.old, width);
        const row = {
          old: pair.old,
          new: pair.new,
          via: pair.via,
          width,
          score: null,
          oldHeight: null,
          newHeight: null,
          masked: 0,
          unmatched: [],
          status: "ok",
        };
        rows.push(row);
        try {
          const wanted = selectorsFor(pair.old, "source");
          let held;
          let before;
          if (refresh || !kept(file)) {
            // Overwritten only once the retake has worked: a failed one
            // must leave the kept shot as it was.
            const got = await shoot(
              oldPage,
              oldOrigin + pair.old,
              width,
              wanted,
              false,
            );
            if (got.http) throw new Error(`the source answered ${got.http}`);
            before = got.png;
            held = {
              height: got.height,
              selectors: wanted,
              rects: got.rects,
              unmatched: got.unmatched,
            };
            writeFileSync(`${SOURCE}/${file}`, before);
            writeFileSync(metaOf(file), JSON.stringify(held, null, 2));
          } else {
            held = JSON.parse(readFileSync(metaOf(file), "utf8"));
            if (
              JSON.stringify([...held.selectors].sort()) !==
              JSON.stringify([...wanted].sort())
            ) {
              throw new Error(
                "source masks changed since the shot was taken: rerun with --refresh",
              );
            }
            before = readFileSync(`${SOURCE}/${file}`);
          }

          const mine = await shoot(
            newPage,
            newOrigin + pair.new,
            width,
            selectorsFor(pair.old, "trix"),
            true,
          );
          if (mine.http) {
            row.status = "missing";
            row.message = `the Trix side answered ${mine.http}`;
            continue;
          }
          writeFileSync(`${TRIX}/${file}`, mine.png);
          const [a, b] = await Promise.all([decode(before), decode(mine.png)]);
          const exclude = [...held.rects, ...mine.rects];
          const diff = diffPixels(a, b, tolerance, exclude);
          await sharp(diff.marked, {
            raw: { width: diff.width, height: diff.height, channels: 3 },
          })
            .png()
            .toFile(`${DIFF}/${file}`);
          row.score = Number(
            ((100 * diff.changed) / (diff.width * diff.height)).toFixed(3),
          );
          row.oldHeight = a.info.height;
          row.newHeight = b.info.height;
          row.masked = exclude.length;
          row.unmatched = [...new Set([...held.unmatched, ...mine.unmatched])];
          if (maxDiff !== undefined && row.score > maxDiff) row.status = "over";
        } catch (error) {
          row.status = "failed";
          row.message = error.message;
        }
      }
    }
  } finally {
    await chromium.close();
    for (const close of closers) close();
  }

  const worst = (row) =>
    row.status === "ok" || row.status === "over" ? row.score : Infinity;
  rows.sort((a, b) => worst(b) - worst(a));
  const result = { widths, tolerance, wildcards, rows };
  writeFileSync(".trix/visual/report.json", JSON.stringify(result, null, 2));
  const link = (folder, row) =>
    existsSync(`.trix/visual/${folder}/${fileFor(row.old, row.width)}`)
      ? `<a href="${folder}/${fileFor(row.old, row.width)}"><img src="${folder}/${fileFor(row.old, row.width)}" width="240" loading="lazy" alt="${folder}"></a>`
      : "";
  writeFileSync(
    ".trix/visual/report.html",
    `<!doctype html><meta charset="utf-8"><title>Source against Trix</title>
<style>body{font:14px system-ui;margin:2rem}td,th{padding:.4rem .8rem;vertical-align:top;text-align:left}img{border:1px solid #ccc}</style>
<h1>Source against Trix</h1>
<p>Tolerance ${tolerance}. The score ranks the pages and gates nothing; masked areas are left out of it.</p>
<table><tr><th>Page</th><th>Width</th><th>Score</th><th>Status</th><th>Source</th><th>Trix</th><th>Diff</th></tr>
${rows
  .map(
    (row) =>
      `<tr><td>${esc(row.old)} → ${esc(row.new)} (${row.via})</td><td>${row.width}</td><td>${row.score === null ? "—" : `${row.score}%`}</td><td>${row.status}${row.message ? `: ${esc(row.message)}` : ""}${row.unmatched.length ? `<br>matched nothing: ${esc(row.unmatched.join(", "))}` : ""}</td><td>${link("source", row)}</td><td>${link("trix", row)}</td><td>${link("diff", row)}</td></tr>`,
  )
  .join("\n")}
</table>`,
  );

  for (const row of rows) {
    console.log(
      `${row.status.padEnd(7)} ${(row.score === null ? "—" : `${row.score.toFixed(3)}%`).padStart(8)}  ${row.old} → ${row.new} @${row.width}${row.message ? ` — ${row.message}` : ""}${row.unmatched.length ? ` (matched nothing: ${row.unmatched.join(", ")})` : ""}`,
    );
  }
  const bad = rows.filter((row) => row.status !== "ok").length;
  console.log(
    `\n${rows.length} view(s) photographed, ${bad} failed, missing or over. Open .trix/visual/report.html`,
  );
  process.exitCode = bad ? 1 : 0;
}

if (command === "capture") await captureSet(label || "before");
else if (command === "compare") await compareSets();
else if (command === "source") await sourceCheck();
else {
  stop(
    "usage: visual-check.mjs capture <before|after> | compare | source [--old <url> | --old-dir <dir>] [--new <url> | --new-dir <dir>] [--pages /a,/b] [--redirects file] [--widths 390,1440] [--tolerance 24] [--max-diff <percent>] [--refresh] [--block hosts] [--dry-run]",
  );
}
