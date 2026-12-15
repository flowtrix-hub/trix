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
 *
 * Run from the project root while the dev server is up. The address is the
 * one `npx astro dev status` gives (http://localhost:4321 when it gives
 * none); TRIX_BASE overrides it.
 *
 * Needs two things and adds neither: sharp, which comes with Astro, and a
 * headless Chrome, Chromium or Edge, which must be installed on the machine.
 */
import { execFile, spawnSync } from "node:child_process";
import { promisify } from "node:util";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";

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
  const up = await fetch(BASE, { method: "HEAD" }).then(
    () => true,
    () => false,
  );
  if (!up) {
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
  const skipped = (x, y) =>
    exclude.some(
      (box) =>
        x >= box.x &&
        x < box.x + box.width &&
        y >= box.y &&
        y < box.y + box.height,
    );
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
      if (skipped(x, y)) {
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

if (command === "capture") await captureSet(label || "before");
else if (command === "compare") await compareSets();
else stop("usage: visual-check.mjs capture <before|after> | compare");
