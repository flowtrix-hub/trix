/**
 * The docs site's own settings. Trix's components import `src/consts.ts`;
 * site/astro.config.mjs points that import here, so the framework's
 * components render this site with its name, URL and color mode.
 */
export const SITE_NAME = "Trix";
export const TITLE_TEMPLATE = "{title} | {site}";
export const SITE_DESCRIPTION =
  "A design-ready Astro framework: accessible components, a 12-column grid, tokens shared with Figma, and agent skills that move sites in.";
/** The docs' address — change it here when a custom domain is added. */
export const SITE_URL = "https://trix.b2bfolio.workers.dev";
export const SITE_LOCALE = "en-US";
export const SITE_SOCIALS: string[] = ["https://github.com/flowtrix-hub/trix"];
export const NOINDEX_ROUTES: string[] = ["/404"];
export const COLOR_MODE: "light" | "dark" | "auto" = "auto";

/**
 * The owner's choices (the framework's src/consts.ts explains each). The docs
 * show every component as Trix recommends it, so each is on.
 */
export const PHOSPHOR_ICONS: boolean = true;
export const THEME_TOGGLE: boolean = true;
export const THEME_IN_MENU: boolean = false;
export const STICKY_NAV: boolean = true;
export const SKIP_LINK: boolean = true;
export const FOCUS_RING: boolean = true;
export const REQUIRED_MARK: boolean = true;
export const PREFETCH: boolean = true;
export const PAUSE_BUTTONS: boolean = true;
export const DEMO_PAGES: boolean = true;

/** Where the framework lives: edit links, the header, installation. */
export const REPO = "https://github.com/flowtrix-hub/trix";
/** The command that starts a project. */
export const CREATE_COMMAND = "npm create trix-astro@latest";
