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
const BASE = (
  process.env.TRIX_BASE ||
  running() ||
  "http://localhost:4321"
).replace(/\/$/, "");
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

    // In the diff image, red pixels changed; the rest is the before shot, greyed out.
    const marked = Buffer.alloc(width * height * 3);
    let changed = 0;
    for (let px = 0; px < width * height; px++) {
      const src = px * 4;
      const dst = px * 3;
      const gap = Math.max(
        Math.abs(old.data[src] - now.data[src]),
        Math.abs(old.data[src + 1] - now.data[src + 1]),
        Math.abs(old.data[src + 2] - now.data[src + 2]),
      );
      if (gap > TOLERANCE) {
        changed++;
        marked[dst] = 255;
      } else {
        marked.fill(Math.round(0.2 * old.data[src] + 0.8 * 200), dst, dst + 3);
      }
    }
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
