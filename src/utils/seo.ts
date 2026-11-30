// Node loads this file through astro.config.mjs (the sitemap filter), and the
// docs site swaps the consts it imports for its own: hence the relative path
// with its extension.
import { NOINDEX_ROUTES } from "../consts.ts";

/** A route with its slashes evened out: `404`, `/404/` and `//404` → `/404`. */
const tidy = (route: string) => "/" + route.replace(/^\/+|\/+$/g, "");

const noindexRoutes = new Set(NOINDEX_ROUTES.map(tidy));

/**
 * Whether search engines should be kept away from a route. BaseHead asks it
 * when writing the robots tag, and the sitemap filter when choosing what to
 * list. Only an exact entry of `NOINDEX_ROUTES` counts: `/components` leaves
 * `/components/x` and `/Components` alone, and a path still ending in `.html`
 * doesn't match, so pass it through `pagePath` first.
 */
export function isNoindexRoute(pathname: string): boolean {
  return noindexRoutes.has(tidy(pathname));
}

/**
 * The address a visitor sees for a page, whichever file the build wrote it
 * to: `/about`, never `/about.html`, `/about/index.html` or `/about/`. The
 * canonical link, the noindex check and the nav's current link all compare
 * paths in this form. The path stays percent-encoded, as the URL gives it.
 */
export function pagePath(url: URL): string {
  const trimmed = url.pathname
    // A trailing `.html`, `/index` or `/index.html`.
    .replace(/(\/index)?(\.html)?$/, "")
    // One trailing slash, never the slash that is the whole path.
    .replace(/(?<=.)\/$/, "");
  return trimmed || "/";
}
