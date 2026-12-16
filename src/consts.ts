// The settings each project makes its own. Skills and tests edit these lines
// as text, so keep one `export const` per name and plain literal values.

/**
 * What the site is called. Tabs and search results show it after each page's
 * own title (`About | Trix Framework`), and link previews as `og:site_name`.
 */
export const SITE_NAME = "Trix Framework";

/**
 * How a page's title is written: `{title}` is the page's own, `{site}` is
 * `SITE_NAME`. `"{title}"` adds nothing, for a site whose every page title is
 * already whole, as a Webflow or Framer one is. A page with no title of its
 * own gets `SITE_NAME` alone.
 */
export const TITLE_TEMPLATE = "{title} | {site}";

/** What a page says about itself when it gives no description of its own. */
export const SITE_DESCRIPTION =
  "Trix is a design-ready Astro framework: one token system shared by designers in Figma and developers in code.";

/**
 * Replace before launch: every absolute URL the build writes starts from this
 * origin, from canonical links and `og:image` to the sitemap and JSON-LD.
 * While its host still contains `example.`, `npm run seo -- --production`
 * fails.
 */
export const SITE_URL = "https://trix.example.com";

/**
 * The site's language as a BCP 47 tag: `<html lang>`, `og:locale`, and how
 * dates and numbers are written unless a component is told otherwise.
 */
export const SITE_LOCALE = "en-US";

/** Where the organization is found elsewhere, listed as `sameAs` in JSON-LD. */
export const SITE_SOCIALS: string[] = [];

/**
 * BaseHead marks these routes `noindex, nofollow`, and the sitemap leaves out
 * every page so marked, here or by its own `noindex`. An entry is one route;
 * one ending in `/*` (`/blog/page/*`) is every page below it. `seo.ts`
 * evens out the slashes at both ends of each entry before comparing.
 *
 * `/*` on its own is every page, the home page too: the switch that keeps a
 * site out of search until launch. `npm run seo -- --production` fails while
 * it is here.
 */
export const NOINDEX_ROUTES: string[] = ["/404", "/style-guide", "/components"];

/**
 * Every page is ready for a CMS: a run of sections whose copy is props (TRIX.md
 * → CMS-ready). While `true`, `npm run seo` fails on a page that breaks the
 * rules it can read in the build, and `npm run check` fails on HTML props,
 * hardcoded copy and missing prop docs; while `false`, both only warn.
 * `/trix-upgrade` brings this in as `false` on a site built before it, and
 * `/trix-cms-ready` sets it to `true` once the site passes.
 */
export const CMS_READY: boolean = true;

/**
 * Puts a Content Security Policy on every page. Before turning it on, give
 * `security.csp` in `astro.config.mjs` a `scriptDirective` whose `resources`
 * hold `'self'` and each third-party script's origin. Astro's
 * `<ClientRouter />` stops working under it.
 */
export const CSP: boolean = false;

/*
 * The owner's choices. Each is a part of Trix that some sites want and others
 * don't, so it is asked, never assumed: `npm create trix-astro` asks each one
 * and writes the answer here, and an agent asks whatever is left. Every value
 * below is Trix's recommendation, which is how Trix itself is set up; a
 * project made by the installer starts with each one the owner did not say
 * yes to turned off. `PROJECT.md` → Choices records who chose what, and when.
 */

/**
 * `light` or `dark` holds the whole site in that mode. `auto` follows the
 * visitor's system, remembers what they pick with `ThemeToggle`, and sets it
 * from a small inline script before the page first paints.
 */
export const COLOR_MODE: "light" | "dark" | "auto" = "auto";

/**
 * Icons from Phosphor (phosphoricons.com) through `<Icon name>`, drawn into the
 * page at build: about half a kilobyte each, with no font or script. `false`
 * keeps to the site's own SVG files in `src/assets/icons/` (`<Icon src>`), and
 * the build stops on any `<Icon name>`.
 */
export const PHOSPHOR_ICONS: boolean = true;

/**
 * Nav's light and dark switch. It shows only while `COLOR_MODE` is `auto`;
 * `false` leaves it out, and the site still follows the visitor's system.
 */
export const THEME_TOGGLE: boolean = true;

/**
 * On a phone, Nav's theme switch sits inside the menu, after the links, as it
 * did before 1.3.0. `false` keeps it in the bar, beside the menu button. A Nav
 * with no menu keeps it in the bar either way.
 */
export const THEME_IN_MENU: boolean = false;

/**
 * The nav stays at the top of the window while the page scrolls. `false` lets
 * it scroll away with the page, and links to a heading no longer leave room
 * for it.
 */
export const STICKY_NAV: boolean = true;

/**
 * A "Skip to content" link, out of sight until the first Tab press, so
 * keyboard and screen reader visitors can pass the nav.
 */
export const SKIP_LINK: boolean = true;

/**
 * Trix's keyboard focus ring, drawn from `--focus-width` and
 * `--focus-offset` in the text colour. `false`, Trix's recommendation, leaves
 * the browser's own ring.
 */
export const FOCUS_RING: boolean = false;

/**
 * An asterisk after the label of each required form field. `false` leaves
 * the label as written; the field is still required, and announced so.
 */
export const REQUIRED_MARK: boolean = true;

/**
 * A page starts loading when a link to it is hovered or focused, and in
 * Chromium it is prerendered, so it opens at once. Prerendering runs the page,
 * so an analytics script counts a visit the moment it does.
 */
export const PREFETCH: boolean = true;

/**
 * A play and pause button on `Marquee` and on an autoplaying `Video`, unless
 * one says otherwise with `pauseButton`. WCAG 2.2.2 asks for a way to stop
 * anything that moves for more than five seconds.
 */
export const PAUSE_BUTTONS: boolean = true;

/**
 * Trix's showcase pages, `/style-guide` and `/components` (`src/demo/`), built
 * and linked from the nav and footer. They are `noindex`, but anyone with the
 * address can open them. `false` keeps them out of the build and the nav;
 * `astro dev` still serves them, as the skills measure against them.
 */
export const DEMO_PAGES: boolean = true;
