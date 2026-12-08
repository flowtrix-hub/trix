// @ts-check
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, fontProviders } from "astro/config";
import sitemap from "@astrojs/sitemap";
// Relative, with the extension: no alias exists yet while Astro loads this.
import { CSP, DEMO_PAGES, PREFETCH, SITE_URL } from "./src/consts.ts";
import { isNoindexRoute } from "./src/utils/seo.ts";
import { generate } from "./scripts/tokens.ts";

// Code points each Inter file covers. The built @font-face rules list them in
// this order. Astro types unicodeRange as a non-empty tuple, which a plain
// array literal isn't, so each list says so.
/** @type {[string, ...string[]]} */
const latin = [
  "U+0000-00FF",
  "U+0131",
  "U+0152-0153",
  "U+02BB-02BC",
  "U+02C6",
  "U+02DA",
  "U+02DC",
  "U+0304",
  "U+0308",
  "U+0329",
  "U+2000-206F",
  "U+20AC",
  "U+2122",
  "U+2191",
  "U+2193",
  "U+2212",
  "U+2215",
  "U+FEFF",
  "U+FFFD",
];
/** @type {[string, ...string[]]} */
const latinExt = [
  "U+0100-02BA",
  "U+02BD-02C5",
  "U+02C7-02CC",
  "U+02CE-02D7",
  "U+02DD-02FF",
  "U+0304",
  "U+0308",
  "U+0329",
  "U+1D00-1DBF",
  "U+1E00-1E9F",
  "U+1EF2-1EFF",
  "U+2020",
  "U+20A0-20AB",
  "U+20AD-20C0",
  "U+2113",
  "U+2C60-2C7F",
  "U+A720-A7FF",
];

// Keeps the files computed from tokens.css and themes.css current: once as
// any command starts, and again whenever either is saved under `astro dev`.
/** @type {import("astro").AstroIntegration} */
const tokens = {
  name: "trix-tokens",
  hooks: {
    "astro:config:setup": ({ config, updateConfig, logger }) => {
      const root = fileURLToPath(config.root);
      const regenerate = () => {
        const rewritten = generate(root);
        if (rewritten.length > 0)
          logger.info(`regenerated ${rewritten.join(", ")}`);
      };
      regenerate();
      updateConfig({
        vite: {
          plugins: [
            {
              name: "trix-tokens",
              // The path arrives with forward slashes on every platform.
              handleHotUpdate({ file }) {
                if (
                  file.endsWith("src/styles/tokens.css") ||
                  file.endsWith("src/styles/themes.css")
                )
                  regenerate();
              },
            },
          ],
        },
      });
    },
  },
};

// DEMO_PAGES in src/consts.ts: Trix's showcase pages, kept in src/demo/ so
// they are routes only while the owner wants them.
const demoPages = {
  name: "trix-demo-pages",
  hooks: {
    /** @param {{ command: string, injectRoute: (route: { pattern: string; entrypoint: string }) => void }} options */
    "astro:config:setup": ({ command, injectRoute }) => {
      // `astro dev` always serves them: the skills measure the design system
      // against /style-guide. Only a yes builds them into the site.
      if (!DEMO_PAGES && command !== "dev") return;
      for (const page of ["style-guide", "components"])
        injectRoute({
          pattern: `/${page}`,
          entrypoint: `./src/demo/${page}.astro`,
        });
    },
  },
};

// The sitemap lists what search engines may index, so it asks each built
// page: its robots tag already settles NOINDEX_ROUTES and a page's own
// `noindex`, either way. A page it can't find falls back to the list.
/** @type {URL | undefined} */
let outDir;
/** @type {import("astro").AstroIntegration} */
const outDirOf = {
  name: "trix-out-dir",
  hooks: {
    "astro:config:done": ({ config }) => {
      outDir = config.outDir;
    },
  },
};
/** @param {string} page */
function indexable(page) {
  const path = decodeURIComponent(new URL(page).pathname).replace(/\/$/, "");
  for (const file of [`.${path || "/index"}.html`, `.${path}/index.html`]) {
    const built = outDir && new URL(file, outDir);
    if (built && existsSync(built))
      return !/<meta\s+name="robots"\s+content="[^"]*noindex/i.test(
        readFileSync(built, "utf8"),
      );
  }
  return !isNoindexRoute(path || "/");
}

export default defineConfig({
  site: SITE_URL,
  // PREFETCH in src/consts.ts: every internal link, on hover or focus.
  // `prefetch: true` on its own only covers links that carry
  // data-astro-prefetch. In a browser that can, the fetched page is
  // prerendered too, so it opens at once; others only fetch it.
  prefetch: PREFETCH && { prefetchAll: true },
  experimental: { clientPrerender: PREFETCH },
  // /about, served from about.html: the shape most site builders give their
  // URLs, so a migrated site's links keep working with no redirect. Moving a
  // site whose URLs end in a slash? Use trailingSlash: "always" together with
  // build: { format: "directory" }.
  trailingSlash: "never",
  build: { format: "file" },
  // Tokens first, so they're regenerated before anything else reads them.
  integrations: [tokens, demoPages, outDirOf, sitemap({ filter: indexable })],
  fonts: [
    {
      name: "Inter",
      cssVariable: "--font-inter",
      provider: fontProviders.local(),
      fallbacks: ["Arial", "sans-serif"],
      options: {
        // BaseHead preloads the first upright latin file, so it leads.
        variants: [
          {
            weight: "100 900",
            style: "normal",
            unicodeRange: latin,
            src: ["./src/assets/fonts/inter/inter-latin-standard-normal.woff2"],
          },
          {
            weight: "100 900",
            style: "italic",
            unicodeRange: latin,
            src: ["./src/assets/fonts/inter/inter-latin-standard-italic.woff2"],
          },
          {
            weight: "100 900",
            style: "normal",
            unicodeRange: latinExt,
            src: [
              "./src/assets/fonts/inter/inter-latin-ext-standard-normal.woff2",
            ],
          },
          {
            weight: "100 900",
            style: "italic",
            unicodeRange: latinExt,
            src: [
              "./src/assets/fonts/inter/inter-latin-ext-standard-italic.woff2",
            ],
          },
        ],
      },
    },
  ],
  // Off until CSP in src/consts.ts is true. Then the policy admits the site's
  // own scripts and stylesheets, Astro's by their hash, and the inline style
  // attributes components set from their props.
  security: {
    csp: CSP && {
      styleDirective: {
        resources: [
          { resource: "'self'", kind: "element" },
          { resource: "'unsafe-inline'", kind: "attribute" },
        ],
      },
    },
  },
  // cssTarget lowers newer CSS, nesting included, for this browser. Keep its
  // line as it is: tests/scratch.ts finds it by its exact text. `exclude: 4`
  // is Lightning CSS's Features.DirSelector: lowered, `:dir(rtl)` becomes a
  // `:lang()` list that Chrome and Firefox reject, rule and all.
  vite: {
    build: { cssTarget: "safari15.4" },
    css: { lightningcss: { exclude: 4 } },
  },
});
