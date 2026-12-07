#!/usr/bin/env node
/**
 * The arithmetic behind /trix-import-figma. It reads the project's own
 * tokens.css (and the themes.css beside it) every run, so there is no copy of
 * the system to fall out of date, and checks a design's numbers against it:
 * what is already a token, what is a couple of pixels of drift, and what is a
 * real decision to put to someone. It prints; it never writes a file.
 *
 * Usage
 *   node .agents/skills/trix-import-figma/convert.mjs --json design.json
 *   node .agents/skills/trix-import-figma/convert.mjs --json design.json --fresh
 *   node .agents/skills/trix-import-figma/convert.mjs --from-figma <export folder> > design.json
 *   node .agents/skills/trix-import-figma/convert.mjs --px 44
 *   node .agents/skills/trix-import-figma/convert.mjs --lh 36/24
 *   node .agents/skills/trix-import-figma/convert.mjs --ls -1.5/48   (or --ls 2%)
 *   node .agents/skills/trix-import-figma/convert.mjs --color "#1F1D1E@70"
 *
 * --fresh is for a new project: the design's type rows and colours replace
 * Trix's by name instead of being matched to the nearest. --css <path> reads
 * another tokens.css.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const SKILL_VERSION = "1.2.0";
// Pinned by hand rather than read from package.json, so a project that has
// moved on to a newer Trix gets told.
const TESTED_AGAINST = "1.1.2";

const ROOT_PX = 16;
// Closer than these, a difference is drift in the drawing, not a decision.
const SNAP = { px: 2, lineHeight: 0.05, em: 0.005 };

const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(name);
  return i < 0 ? undefined : argv[i + 1];
};
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;
const kebab = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
// Mobile 0 is how Figma files say "not drawn", not a size of nothing.
const drawn = (v) => typeof v === "number" && v > 0;

/** `Plum/Plum-400 (Violet)` → `plum-400`; an explicit `token` wins. */
function tokenName(item, prefix = "") {
  const label = String(item.name)
    .split("/")
    .pop()
    .replace(/\(.*?\)/g, "");
  const base = kebab(item.token ?? label);
  return base.startsWith(prefix) ? base : prefix + base;
}

const WEIGHT_NAMES = new Map(
  Object.entries({
    thin: 100,
    extralight: 200,
    ultralight: 200,
    light: 300,
    regular: 400,
    normal: 400,
    book: 400,
    medium: 500,
    semibold: 600,
    demibold: 600,
    bold: 700,
    extrabold: 800,
    black: 900,
    heavy: 900,
  }),
);
/** A number, a numeric string or a weight name; undefined when none of those. */
function weightOf(v) {
  if (typeof v === "number") return v || undefined;
  const s = String(v).trim();
  const n = /^\d+$/.test(s)
    ? Number(s)
    : WEIGHT_NAMES.get(s.toLowerCase().replace(/[^a-z]/g, ""));
  return n || undefined;
}

/* ---------- the token text ---------- */

function readTokens() {
  const file = flag("--css") || "src/styles/tokens.css";
  const themes = file.replace(/tokens\.css$/, "themes.css");
  let css = readFileSync(file, "utf8");
  if (themes !== file && existsSync(themes))
    css += "\n" + readFileSync(themes, "utf8");

  const each = (re) => [...css.matchAll(re)];
  // A Map keeps a name where it first appeared and takes its last value.
  const numbers = (re) => new Map(each(re).map((m) => [m[1], Number(m[2])]));

  const ends = { min: new Map(), max: new Map() };
  for (const [, name, end, n] of each(
    /--([a-z0-9-]+)-(min|max)\s*:\s*(\d*\.?\d+)(?=\s*[;}])/g,
  ))
    ends[end].set(name, Number(n));
  const scale = new Map();
  for (const [name, max] of ends.max)
    if (ends.min.has(name) && !name.startsWith("viewport"))
      scale.set(name, { min: ends.min.get(name), max });

  // A text style is named by the first line of its heading comment, the way
  // the token generator reads it, so a note on the next line is allowed.
  const textStyles = new Set();
  for (const [, body] of each(/\/\*([\s\S]*?)\*\//g)) {
    const first = body.trim().split("\n")[0].trim();
    const name = first.match(/^Text style\s*[—–-]\s*([\w-]+)$/)?.[1];
    if (name) textStyles.add(name);
  }

  return {
    scale,
    textStyles,
    lineHeights: numbers(
      /(--line-height-[a-z]+)\s*:\s*(\d*\.?\d+)(?=\s*[;}])/g,
    ),
    letterSpacings: numbers(
      /(--letter-spacing-[a-z]+)\s*:\s*([-+]?\d*\.?\d+)em(?=\s*[;}])/g,
    ),
    radii: numbers(/(--radius-[a-z]+)\s*:\s*(\d*\.?\d+)rem(?=\s*[;}])/g),
    weights: numbers(
      /(--primary-(?:thin|extralight|light|regular|medium|semibold|bold|extrabold|black))\s*:\s*(\d+)(?=\s*[;}])/g,
    ),
    swatches: new Map(
      each(/(--[a-z][a-zA-Z0-9-]*)\s*:\s*#([0-9a-fA-F]{3,8})\b/g).map((m) => [
        m[1],
        `#${m[2].toLowerCase()}`,
      ]),
    ),
    textSwatches: new Set(
      each(/--text\s*:\s*var\(\s*(--[\w-]+)\s*\)/g).map((m) => m[1]),
    ),
    declared: new Map(
      each(/(--[\w-]+)\s*:\s*([^;{}]+?)\s*[;}]/g).map((m) => [m[1], m[2]]),
    ),
  };
}

/* ---------- matching ---------- */

// On a tie, the spacing scale beats the section spaces, which beat the rest.
const TIE_ORDER = ["space", "section-space"];
const rank = (name) => {
  const i = TIE_ORDER.findIndex((prefix) => name.startsWith(prefix));
  return i < 0 ? TIE_ORDER.length : i;
};
const isSpace = (name) => /^(space|section-space|site-)/.test(name);

function nearestLength(t, px, only) {
  let best;
  for (const [name, { min, max }] of t.scale) {
    if (!only(name)) continue;
    const off = Math.abs(max - px);
    if (
      !best ||
      off < best.off ||
      (off === best.off && rank(name) < rank(best.name))
    )
      best = { name, min, max, off };
  }
  return best;
}

// Offsets are compared as printed, so float noise can't split a real tie and
// the earlier token keeps it.
function nearestValue(table, v, places = 4) {
  let best;
  for (const [name, value] of table) {
    const off = round(Math.abs(value - v), places);
    if (!best || off < best.off) best = { name, value, off };
  }
  return best;
}

function rgb(hex) {
  let h = String(hex).replace("#", "");
  if (h.length === 3) h = h.replace(/./g, "$&$&");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function nearestSwatch(swatches, hex) {
  const [r, g, b] = rgb(hex);
  let best;
  for (const [name, value] of swatches) {
    const [r2, g2, b2] = rgb(value);
    const d = Math.sqrt((r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2);
    if (!best || d < best.distance)
      best = { name, hex: value, distance: round(d, 1) };
  }
  return best;
}

/**
 * A faded text colour becomes a mix of currentcolor, so it stays right in
 * every theme; any other faded swatch is mixed with transparent.
 */
function colourValue(t, swatches, hex, pct) {
  const near = nearestSwatch(swatches, hex);
  const exact = near?.distance === 0;
  const asText = exact && pct < 100 && t.textSwatches.has(near.name);
  const base = asText
    ? "currentcolor"
    : exact
      ? `var(${near.name})`
      : hex.toLowerCase();
  const value =
    pct >= 100 ? base : `color-mix(in lab, ${base} ${pct}%, transparent)`;
  return { near, exact, asText, value };
}

/** WCAG 2.1, with a translucent foreground laid over its background first. */
function contrast(fg, alpha, bg) {
  const back = rgb(bg);
  const front = rgb(fg).map((c, i) => alpha * c + (1 - alpha) * back[i]);
  const luminance = (channels) => {
    const [r, g, b] = channels.map((c) => {
      const s = c / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(front), luminance(back)].sort(
    (a, b) => b - a,
  );
  return round((light + 0.05) / (dark + 0.05), 2);
}
const contrastFloor = (size = 16, bold) =>
  size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;

/** Rows padded into columns, two spaces apart; a header counts toward widths. */
function columns(rows, indent = "", header) {
  const all = header ? [header, ...rows] : rows;
  if (!all.length) return [];
  const widths = all[0].map((_, i) =>
    Math.max(4, ...all.map((r) => String(r[i]).length)),
  );
  const line = (r) =>
    indent + r.map((c, i) => String(c).padEnd(widths[i])).join("  ");
  const rule = header ? [line(widths.map((w) => "-".repeat(w)))] : [];
  return [...(header ? [line(header)] : []), ...rule, ...rows.map(line)];
}

/* ---------- --px, --lh, --ls, --color: one value against the tokens ---------- */

const verdict = (token, value, kind, off, snaps, limit) =>
  `${token} ${value} is the closest ${kind}, ${off} off: ${
    snaps ? "snap to it" : `more than ${limit} from every token`
  }`;

function lookupPx(arg) {
  const t = readTokens();
  const px = parseFloat(arg);
  console.log(`${px}px = ${round(px / ROOT_PX, 4)}rem`);
  const near = nearestLength(t, px, isSpace);
  if (near)
    console.log(
      verdict(
        `--${near.name}`,
        `(${near.min}→${near.max})`,
        "space token",
        `${near.off}px`,
        near.off <= SNAP.px,
        `${SNAP.px}px`,
      ),
    );
}

function lookupLh(arg) {
  const t = readTokens();
  const [a, b] = arg.split("/").map(parseFloat);
  const lh = round(a / b, 3);
  console.log(`${a}px / ${b}px = ${lh}`);
  const near = nearestValue(t.lineHeights, lh, 3);
  if (near)
    console.log(
      verdict(
        near.name,
        `(${near.value})`,
        "line height",
        near.off.toFixed(3),
        near.off <= SNAP.lineHeight,
        SNAP.lineHeight,
      ),
    );
}

function lookupLs(arg) {
  const t = readTokens();
  const [a, b] = arg.split("/").map(parseFloat);
  const em = round(arg.endsWith("%") ? a / 100 : a / b, 4);
  console.log(`${arg} = ${em}em`);
  const near = nearestValue(t.letterSpacings, em);
  if (near)
    console.log(
      verdict(
        near.name,
        `(${near.value}em)`,
        "letter spacing",
        near.off.toFixed(4),
        near.off <= SNAP.em,
        SNAP.em,
      ),
    );
}

function lookupColor(arg) {
  const t = readTokens();
  const [hex, alpha] = arg.split("@");
  const pct = alpha === undefined ? 100 : parseFloat(alpha);
  const { near, value } = colourValue(t, t.swatches, hex, pct);
  console.log(value);
  if (near)
    console.log(
      `${near.name} (${near.hex}) is the closest swatch, ${near.distance} away in RGB`,
    );
}

/* ---------- --from-figma: a variables export → the inventory ---------- */

const RADIUS_WORD = /^(radius|radii|corner|round)/;

function readExport(path) {
  const files = statSync(path).isDirectory()
    ? readdirSync(path)
        .filter((f) => f.endsWith(".json"))
        .map((f) => join(path, f))
    : [path];

  // One variable per path, holding a value for each mode (one file per mode).
  const vars = new Map();
  for (const file of files) {
    const mode = basename(file)
      .replace(/(\.tokens)?\.json$/, "")
      .split(".")
      .pop();
    const walk = (node, at, inherited) => {
      if (!node || typeof node !== "object") return;
      const type = node.$type ?? inherited;
      if ("$value" in node) {
        if (!vars.has(at)) vars.set(at, { type, values: new Map() });
        vars.get(at).values.set(mode, node.$value);
      }
      for (const [key, child] of Object.entries(node))
        if (!key.startsWith("$")) walk(child, at ? `${at}/${key}` : key, type);
    };
    walk(JSON.parse(readFileSync(file, "utf8")), "", undefined);
  }

  // `{a.b.c}` points at variable a/b/c: its value in the same mode if it has
  // one, else its first. Ten hops is far past any real chain.
  const resolve = (v, mode, hops = 0) => {
    const ref = typeof v === "string" && v.match(/^\{([^{}]+)\}$/);
    const target = ref && vars.get(ref[1].replaceAll(".", "/"));
    if (!target || hops >= 10) return v;
    const next = target.values.has(mode)
      ? target.values.get(mode)
      : target.values.values().next().value;
    return resolve(next, mode, hops + 1);
  };

  const toPx = (v) => {
    if (typeof v === "number") return v;
    if (typeof v === "string" && /^-?[\d.]+(px)?$/.test(v))
      return parseFloat(v);
    if (v && typeof v === "object" && "value" in v)
      return /^r?em$/.test(v.unit) ? v.value * ROOT_PX : v.value;
  };

  const colourOf = (v) => {
    if (typeof v === "string" && v.startsWith("#"))
      return /^#[\da-f]{8}$/i.test(v)
        ? { hex: v.slice(0, 7), alpha: parseInt(v.slice(7), 16) / 255 }
        : { hex: v, alpha: 1 };
    if (v && typeof v === "object") {
      const hex =
        v.hex ??
        "#" +
          v.components
            .map((c) =>
              Math.round(c * 255)
                .toString(16)
                .padStart(2, "0"),
            )
            .join("");
      return { hex: hex.slice(0, 7), alpha: v.alpha ?? 1 };
    }
  };

  const inventory = { space: [], type: [], color: [], radius: [], weight: [] };
  const notes = new Set();

  for (const [name, { type, values }] of vars) {
    const modes = [...values.keys()];
    const at = (mode) => resolve(values.get(mode), mode);
    const mobile = modes.find((m) => /mobile|phone/i.test(m));
    const desktop =
      modes.find((m) => /desktop/i.test(m)) ??
      modes.find((m) => m !== mobile) ??
      mobile;
    const path = name.toLowerCase();

    if (type === "color") {
      const seen = modes.map((m) => colourOf(at(m)));
      const variants = new Set(
        seen.map((c) => c && `${c.hex.toLowerCase()}@${c.alpha}`),
      );
      if (variants.size > 1) {
        const each = modes.map((m, i) => `${m} ${seen[i]?.hex}`).join(" · ");
        notes.add(
          `THEMED  ${name}: ${each} — changes with the theme, so it is a role: give it one in themes.css by hand`,
        );
      } else if (seen[0]) {
        const { hex, alpha } = seen[0];
        inventory.color.push(
          alpha < 1 ? { name, hex, alpha: round(alpha, 2) } : { name, hex },
        );
      }
      continue;
    }

    if (path.includes("weight")) {
      const value = at(desktop);
      if (!inventory.weight.some((w) => w.value === value))
        inventory.weight.push({ name, value });
      continue;
    }

    if (type === "fontFamily" || /famil|typeface/.test(path)) {
      notes.add(
        `FONT    ${[at(desktop)].flat().join(", ")} — fonts are set up by /trix-design-system; see trix-design-system/references/fonts.md`,
      );
      continue;
    }

    const px = toPx(at(desktop));
    if (px === undefined) {
      notes.add(`UNSORTED ${name}: ${JSON.stringify(at(desktop))}`);
      continue;
    }
    const split = mobile !== undefined && mobile !== desktop;
    const mobilePx = split ? toPx(at(mobile)) : undefined;
    const withMobile = (entry) => {
      if (drawn(mobilePx)) entry.mobilePx = mobilePx;
      else if (split) {
        const raw = at(mobile);
        const shown =
          raw === undefined || raw === null || raw === "" ? "empty" : raw;
        notes.add(
          `NO MOBILE ${name}: ${mobile} = ${shown}, so nothing is drawn there and the min will be guessed`,
        );
      }
      return entry;
    };
    // Matched at the start of a word: "rounded-lg" is a radius, "background" isn't.
    const words = name
      .replace(/([a-z\d])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .split(/[^a-z\d]+/);

    if (
      /font-size|fontsize|font sizes|typescale|type-scale|textsize|text-size/.test(
        path,
      )
    )
      inventory.type.push(withMobile({ name, sizePx: px }));
    else if (words.some((w) => RADIUS_WORD.test(w)))
      inventory.radius.push({ name, px });
    else if (/space|spacing|gap|padding|margin|gutter|inset/.test(path))
      inventory.space.push(withMobile({ name, px }));
    else
      notes.add(
        `UNSORTED ${name}: ${px}px — left out: a line height or tracking only means something beside its style's size, and borders and the like go in by hand`,
      );
  }

  console.log(
    JSON.stringify(
      Object.fromEntries(
        Object.entries(inventory).filter(([, list]) => list.length),
      ),
      null,
      2,
    ),
  );
  for (const note of notes) console.error(note);
}

/* ---------- --json: the inventory → the report ---------- */

const KEYS = ["space", "type", "color", "letter", "radius", "weight"];
const TEXT_STYLE_LINES = [
  "min",
  "max",
  "font-family",
  "font-weight",
  "line-height",
  "letter-spacing",
  "text-transform",
];

function trixVersion() {
  try {
    return (
      JSON.parse(readFileSync("package.json", "utf8")).trix.version ?? "unknown"
    );
  } catch {
    return "unknown";
  }
}
const minor = (version) => version.split(".").slice(0, 2).join(".");

function report(file) {
  const input = JSON.parse(readFileSync(file, "utf8"));
  const stray = Object.keys(input).filter((k) => !KEYS.includes(k));
  if (stray.length)
    fail(
      `the inventory has key(s) this can't use: ${stray.join(", ")}. The keys it reads: ${KEYS.join(", ")}`,
    );
  if (!KEYS.some((k) => input[k]?.length))
    fail(
      "The inventory holds no values: all of its lists are empty or absent.",
    );

  const t = readTokens();
  const fresh = argv.includes("--fresh");
  const version = trixVersion();
  const isType = (name) => t.textStyles.has(name);

  const rows = [];
  const contrastTable = [];
  const guesses = [];
  const asks = [];
  const newTokens = [];
  const blocks = [];
  const palette = [];
  const ask = (q) => asks.push(q);
  const snapped = (off) => `snapped — ${off}px drift`;

  /** The mobile value when the design draws one; otherwise a guess, logged. */
  function minFor(item, token, max, kind, replaced) {
    if (drawn(item.mobilePx))
      return { min: item.mobilePx, note: "min from the mobile frame" };
    const ref =
      replaced && t.scale.has(replaced)
        ? { name: replaced, ...t.scale.get(replaced) }
        : nearestLength(t, max, kind);
    const ratio = ref ? ref.min / ref.max : 1;
    const min = ref ? Math.round(max * ratio) : max;
    const shown = round(ratio, 3);
    guesses.push(
      `--${token}-min: ${min} — no mobile value; ${shown} × ${max}, the ratio of --${ref?.name}`,
    );
    return { min, note: `GUESSED min ${min}, --${ref?.name}'s ratio ${shown}` };
  }

  function mobileCheck(item, near) {
    if (drawn(item.mobilePx) && Math.abs(item.mobilePx - near.min) > SNAP.px)
      ask(
        `The mobile frame draws ${item.mobilePx}px where --${near.name}-min is ${near.min}. Change the token's min?`,
      );
  }

  // A new name already taken in tokens.css is held back: printing it would
  // overwrite a token the rest of the site relies on.
  function propose(name, value) {
    const pairs =
      typeof value === "object"
        ? [
            [`--${name}-min`, value.min],
            [`--${name}-max`, value.max],
          ]
        : [[`--${name}`, value]];
    const taken = pairs.some(
      ([p, v]) => t.declared.has(p) && t.declared.get(p) !== String(v),
    );
    if (!taken) return newTokens.push(...pairs);
    const had = pairs.map(([p]) => t.declared.get(p) ?? "unset").join("→");
    const wants = pairs.map(([, v]) => v).join("→");
    ask(
      `--${name} is already ${had} in tokens.css, and this design wants ${wants}. Give the new one another name, or change the existing token?`,
    );
  }

  function leading(item, ratio) {
    const lh = round(ratio, 3);
    const near = nearestValue(t.lineHeights, lh, 3);
    const snaps = near !== undefined && near.off <= SNAP.lineHeight;
    if (!snaps)
      ask(
        `${item.name}: no line-height token sits within ${SNAP.lineHeight} of ${lh}. New token, or round it to ${near?.name}?`,
      );
    return { lh, near, snaps };
  }

  for (const s of input.space ?? []) {
    const near = nearestLength(t, s.px, isSpace);
    if (near && near.off <= SNAP.px) {
      rows.push([
        s.name,
        `${s.px}px`,
        `--${near.name}`,
        near.off ? snapped(near.off) : "exact",
      ]);
      mobileCheck(s, near);
      continue;
    }
    const name = tokenName(s, "space-");
    const { min, note } = minFor(s, name, s.px, isSpace);
    rows.push([s.name, `${s.px}px`, `--${name}`, `NEW — ${note}`]);
    ask(
      near
        ? `--${name} (${s.px}px) lands ${near.off}px from --${near.name}. Keep it as a token of its own, or fold it into --${near.name}?`
        : `--${name} (${s.px}px) lands near no spacing token. Keep it as a token of its own?`,
    );
    propose(name, { min, max: s.px });
  }

  for (const r of input.type ?? []) {
    if (fresh) {
      textStyle(r);
      continue;
    }
    const near = nearestLength(t, r.sizePx, isType);
    const isNew = !near || near.off > SNAP.px;
    const name = isNew ? tokenName(r) : near.name;
    const m = isNew ? minFor(r, name, r.sizePx, isType) : undefined;
    rows.push([
      r.name,
      `${r.sizePx}px`,
      `--${name}`,
      isNew ? `NEW — ${m.note}` : near.off ? snapped(near.off) : "exact",
    ]);
    if (r.lineHeightPx) {
      const { lh, near: to, snaps } = leading(r, r.lineHeightPx / r.sizePx);
      rows.push([
        `${r.name} line-height`,
        `${r.lineHeightPx}/${r.sizePx}`,
        `${lh}`,
        snaps
          ? `snapped: ${to.name}`
          : `NEW — no token within ${SNAP.lineHeight}`,
      ]);
    }
    if (isNew) {
      ask(
        `${r.name} (${r.sizePx}px) is the size of no text style. Add a style, or fold it into one that exists?`,
      );
      propose(name, { min: m.min, max: r.sizePx });
    } else mobileCheck(r, near);
  }

  // Only lines with data are printed; the group's other lines stay as they are.
  function textStyle(r) {
    const name = tokenName(r);
    const old = t.scale.get(name);
    const { min, note } = minFor(r, name, r.sizePx, isType, name);
    rows.push([
      r.name,
      `${r.sizePx}px`,
      `--${name}`,
      old
        ? `stock ${old.min}→${old.max} replaced; ${note}`
        : `NEW style; ${note}`,
    ]);
    const set = { min, max: r.sizePx };

    const ratio = r.lineHeightPx
      ? r.lineHeightPx / r.sizePx
      : r.lineHeightPct
        ? r.lineHeightPct / 100
        : undefined;
    if (ratio !== undefined) {
      const { lh, near, snaps } = leading(r, ratio);
      set["line-height"] = snaps ? `var(${near.name})` : lh;
    }

    if (r.letterPx !== undefined || r.letterPct !== undefined) {
      const em = round(
        r.letterPct !== undefined ? r.letterPct / 100 : r.letterPx / r.sizePx,
        4,
      );
      const near = nearestValue(t.letterSpacings, em);
      set["letter-spacing"] =
        near && near.off <= SNAP.em ? `var(${near.name})` : `${em}em`;
    }

    if (r.weight !== undefined) {
      const n = weightOf(r.weight);
      const token = [...t.weights].find(([, v]) => v === n)?.[0];
      if (n === undefined)
        ask(
          `${r.name}: font-weight "${r.weight}" can't be read as a weight, so the style gets no weight line. Which weight is it?`,
        );
      else set["font-weight"] = token ? `var(${token})` : String(n);
    }

    if (r.family) {
      const role = `--${kebab(r.family)}-family`;
      set["font-family"] = `var(${role})`;
      if (!t.declared.has(role))
        ask(
          `A style uses ${role}, which tokens.css doesn't declare yet: add it under Typography — families (trix-design-system/references/fonts.md says how).`,
        );
    }

    if (r.uppercase) set["text-transform"] = "uppercase";
    blocks.push({ name, isNew: !t.textStyles.has(name), set });
  }

  // --fresh: the design's own solid colours become the palette, and faded
  // ones are matched against it rather than against Trix's.
  let swatches = t.swatches;
  if (fresh) {
    for (const c of input.color ?? [])
      if (!((c.alpha ?? 1) < 1))
        palette.push([tokenName(c), c.hex.toLowerCase()]);
    if (palette.length)
      swatches = new Map(palette.map(([n, hex]) => [`--${n}`, hex]));
    for (const [n] of palette)
      if (palette.some(([other]) => other.startsWith(`${n}-`)))
        ask(
          `--${n} sits beside --${n}-… — in Figma one name can't be both a variable and a group. Rename it, for instance to --${n}-base.`,
        );
  }

  for (const c of input.color ?? []) {
    const pct = c.alpha == null ? 100 : Math.round(c.alpha * 100);
    const faded = pct < 100 ? ` @${pct}%` : "";
    const { near, exact, asText, value } = colourValue(t, swatches, c.hex, pct);
    const note = asText
      ? "faded text — currentcolor keeps it in step with the theme"
      : exact && pct < 100
        ? "kept as a mix of the swatch at this opacity"
        : exact && fresh
          ? "palette"
          : exact
            ? "exact — an existing swatch"
            : `NEW — closest swatch ${near?.name}, ${near?.distance} away`;
    rows.push([c.name, `${c.hex}${faded}`, value, note]);
    if (c.on) {
      const ratio = contrast(c.hex, c.alpha ?? 1, c.on);
      const floor = contrastFloor(c.sizePx, c.bold);
      contrastTable.push([
        c.name,
        `${c.hex}${faded} on ${c.on}`,
        `${ratio}:1`,
        ratio >= floor ? `meets ${floor}:1` : `FAILS — under ${floor}:1`,
      ]);
    }
    if (!exact) {
      ask(
        `${c.name} (${c.hex}) is none of the swatches; ${near?.name} comes closest. Add a colour, or use that swatch?`,
      );
      propose(tokenName(c), value);
    }
  }

  for (const l of input.letter ?? []) {
    const byPct = l.pct !== undefined;
    const em = round(byPct ? l.pct / 100 : l.px / l.sizePx, 4);
    const from = byPct ? `${l.pct}%` : `${l.px}/${l.sizePx}`;
    const near = nearestValue(t.letterSpacings, em);
    if (near && near.off <= SNAP.em) {
      rows.push([l.name, from, `${em}em`, `snapped: ${near.name}`]);
      continue;
    }
    rows.push([
      l.name,
      from,
      `${em}em`,
      `NEW — closest is ${near?.name}, ${near?.off.toFixed(4)} off`,
    ]);
    ask(
      `${l.name} tracks at ${em}em, which no token holds. New token, or round it to ${near?.name}?`,
    );
    propose(tokenName(l, "letter-spacing-"), `${em}em`);
  }

  for (const r of input.radius ?? []) {
    const rem = round(r.px / ROOT_PX, 4);
    const near = nearestValue(t.radii, rem);
    const off = near && Math.abs(near.value * ROOT_PX - r.px);
    if (near && off <= SNAP.px) {
      rows.push([r.name, `${r.px}px`, near.name, off ? snapped(off) : "exact"]);
      continue;
    }
    const name = tokenName(r, "radius-");
    rows.push([
      r.name,
      `${r.px}px`,
      `--${name}`,
      `NEW — closest is ${near?.name}, ${off}px off`,
    ]);
    ask(
      `${r.name}: a ${r.px}px radius is ${off}px from ${near?.name}. New token, or round it to ${near?.name}?`,
    );
    propose(name, `${rem}rem`);
  }

  const systemWeights = [...t.weights.values()].join(", ");
  for (const w of input.weight ?? []) {
    const n = weightOf(w.value);
    const shown = String(w.value);
    if (n === undefined) {
      rows.push([w.name, shown, "?", "UNKNOWN — not a weight"]);
      ask(
        `${w.name} gives its weight as "${w.value}", which this can't read as a weight. Which weight is it?`,
      );
      continue;
    }
    const token = [...t.weights].find(([, v]) => v === n)?.[0];
    if (token) {
      rows.push([w.name, shown, token, `exact — ${n}`]);
      continue;
    }
    const near = nearestValue(t.weights, n);
    rows.push([
      w.name,
      shown,
      String(n),
      `NEW — closest is ${near?.name} (${near?.value})`,
    ]);
    ask(
      `${w.name} asks for weight ${n}; tokens.css offers ${systemWeights}. Add ${n}, or use ${near?.name}?`,
    );
  }

  const out = [`trix-import-figma ${SKILL_VERSION}  ·  Trix ${version}`];
  if (version !== "unknown" && minor(version) !== minor(TESTED_AGAINST))
    out.push(
      `  note: Trix ${TESTED_AGAINST} is the last release this converter was checked on; look over tokens.css before trusting the report (a patch-level difference is harmless).`,
    );
  out.push("", ...columns(rows, "", ["NAME", "DESIGN", "TRIX", "NOTE"]));

  const section = (head, lines) => {
    if (lines.length) out.push("", head, ...lines);
  };
  section(
    "CONTRAST — reported, not enforced here; `npm run check` holds the theme pairs to it. A pair the designer signs off keeps `/* contrast: accepted — why */` on its line in themes.css:",
    columns(contrastTable, "  "),
  );
  section(
    "GUESSED — the design has no mobile value for these. Ask the designer; when nobody can answer, write them and record each under PROJECT.md → Still open:",
    guesses.map((g) => `  - ${g}`),
  );
  section(
    "ASK BEFORE WRITING:",
    [...new Set(asks)].map((q) => `  - ${q}`),
  );
  section(
    "TO PLACE BY HAND — add each line to src/styles/tokens.css, under the heading of its kind; once they are in, `npm run tokens` turns every -min/-max pair into its clamp():",
    newTokens.map(([p, v]) => `  ${p}: ${v};`),
  );

  if (blocks.length) {
    out.push(
      "",
      "TEXT STYLES (--fresh) — one group per style in tokens.css. A group that exists keeps every line not printed here; a NEW one takes its trim, margins and wrap from a neighbouring style:",
    );
    for (const b of blocks) {
      out.push("", `  /* Text style — ${b.name} */${b.isNew ? "   NEW" : ""}`);
      for (const k of TEXT_STYLE_LINES)
        if (b.set[k] !== undefined)
          out.push(`  --${b.name}-${k}: ${b.set[k]};`);
    }
    const left = [...t.textStyles].filter(
      (s) => !blocks.some((b) => b.name === s),
    );
    if (left.length)
      out.push(
        "",
        `  No design row sets ${left.join(", ")}. Point a row at each through its "token", or delete a group nothing uses.`,
      );
  }

  if (palette.length) {
    out.push(
      "",
      "PALETTE (--fresh) — this becomes the Color — palette group in tokens.css; aim the roles in themes.css at these names:",
    );
    const ramp = (n) => n.replace(/-\d+$/, "");
    const step = (n) => Number(n.match(/-(\d+)$/)?.[1] ?? -1);
    const sorted = [...palette].sort(
      ([a], [b]) => ramp(a).localeCompare(ramp(b)) || step(a) - step(b),
    );
    sorted.forEach(([n, hex], i) => {
      if (i && ramp(n) !== ramp(sorted[i - 1][0])) out.push("");
      out.push(`  --${n}: ${hex};`);
    });
  }

  console.log(out.join("\n"));
}

/* ---------- which job ---------- */

const USAGE =
  'usage: convert.mjs --json <file> [--fresh] | --from-figma <export> | --px <n> | --lh <leading>/<size> | --ls <px>/<size> or <pct>% | --color "<hex>[@<pct>]"   (--css <path> reads another tokens.css)';

if (flag("--px") !== undefined) lookupPx(flag("--px"));
else if (flag("--lh")) lookupLh(flag("--lh"));
else if (flag("--ls")) lookupLs(flag("--ls"));
else if (flag("--color")) lookupColor(flag("--color"));
else if (argv.includes("--from-figma")) {
  const folder = flag("--from-figma");
  if (!folder || folder.startsWith("--"))
    fail(
      "--from-figma needs one export folder: the .tokens.json files Figma saves, one per mode.",
    );
  const next = argv[argv.indexOf("--from-figma") + 2];
  if (next !== undefined && !next.startsWith("--")) fail(USAGE);
  readExport(folder);
} else if (flag("--json")) report(flag("--json"));
else fail(USAGE);
