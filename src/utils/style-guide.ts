/**
 * Shared by the style guide components: the token files parsed once, and the
 * helpers that turn a token into what the page prints, from its sizes, length
 * and hex code to the ink that reads on a swatch and the family a font role
 * names. All of the page's labels come from here, so the page keeps up with
 * the project's design system with no edits.
 */
import tokensCss from "@/styles/tokens.css?raw";
import themesCss from "@/styles/themes.css?raw";
import astroConfig from "../../astro.config.mjs?raw";
import {
  buildModel,
  fluidAt,
  lengthPx,
  resolveColor,
  resolveVar,
  toHex,
  toPx,
  type Rgba,
} from "./tokens.ts";

export const model = buildModel(tokensCss, themesCss);

/** A token's value, with every `var()` it points through followed. */
export const value = (name: string) =>
  resolveVar(`var(--${name})`, model.byName);

export const px = (n?: number) =>
  n === undefined ? "" : `${Math.round(n * 10) / 10}px`;

/** A fluid token's size at 320px and at 1440px; one entry if they match. */
export function sizes(name: string): string[] {
  const [phone, desktop] = [320, 1440].map((w) => px(fluidAt(model, name, w)));
  return phone === desktop ? [phone] : [phone, desktop].filter(Boolean);
}

/** A fluid token's smallest and largest size, or its single value. */
export const range = (name: string) => sizes(name).join(" → ");

/**
 * A length token converted to px. Written in some other unit as a bare
 * number, the source follows in brackets; with nothing to measure, the token
 * comes back unchanged.
 */
export function lengthLabel(name: string) {
  const raw = value(name);
  const n = toPx(raw) ?? lengthPx(model, name);
  if (n === undefined || raw.endsWith("px")) return raw;
  return raw.includes("(") ? px(n) : `${px(n)} (${raw})`;
}

const color = (name: string): Rgba | undefined =>
  resolveColor(`var(--${name})`, [model.byName]);

/** A colour token as a hex code; one that can't be worked out reads clear. */
export const hex = (name: string) => toHex(color(name) ?? [0, 0, 0, 0]);

/** Whichever of black and white stands out more on a colour token. */
export function ink(name: string): "black" | "white" {
  const channel = (c: number) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const [r, g, b] = (color(name) ?? [1, 1, 1, 1]).map(channel);
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? "black" : "white";
}

// ponytail: reads each font's name and variable straight from the config
// text. Where it is written some other way, the first name in the stack is
// used instead.
const families = new Map(
  [
    ...astroConfig.matchAll(
      /name:\s*["']([^"']+)["'],\s*cssVariable:\s*["'](--[\w-]+)["']/g,
    ),
  ].map(([, family, variable]): [string, string] => [variable, family]),
);

/** The family a font role such as `primary` or `secondary` ends up using. */
export function fontName(role: string) {
  let raw = model.byName.get(`${role}-family`) ?? "";
  for (let i = 0; i < 5; i++) {
    const alias = raw.match(/^var\(--([\w-]+-family)\)$/);
    if (!alias) break;
    const next = model.byName.get(alias[1]);
    // Pointing at a family token that isn't declared names no typeface.
    if (next === undefined) return "";
    raw = next;
  }
  const variable = raw.match(/var\((--[\w-]+)/)?.[1] ?? "";
  return (
    families.get(variable) ??
    raw
      .replace(/^var\(--[\w-]+,\s*/, "")
      .split(",")[0]
      .replace(/["'()]/g, "")
      .trim()
  );
}

/** Stand-in text: a heading, a few words, a paragraph, and A–Z, a–z, 0–9. */
export const sample = {
  heading: "Good pages start with clear type",
  short: "Steady, even rhythm",
  long: "Body text carries most of what a page has to say. Set at a comfortable size, with room between the lines, it keeps an even pace from one line to the next and stays easy to follow on a phone or a wide screen.",
  alphabet: "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789",
};
