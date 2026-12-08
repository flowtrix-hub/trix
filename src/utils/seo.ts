// Node loads this file through astro.config.mjs (the sitemap filter), and the
// docs site swaps the consts it imports for its own: hence the relative path
// with its extension.
import { NOINDEX_ROUTES } from "../consts.ts";

/** A route with its slashes evened out: `404`, `/404/` and `//404` → `/404`. */
const tidy = (route: string) => "/" + route.replace(/^\/+|\/+$/g, "");

// `/tag/*` is every page below /tag; any other entry is that one route.
const below = NOINDEX_ROUTES.filter((route) => route.endsWith("/*")).map(
  (route) => tidy(route.slice(0, -2)).replace(/\/?$/, "/"),
);
const noindexRoutes = new Set(
  NOINDEX_ROUTES.filter((route) => !route.endsWith("/*")).map(tidy),
);

/**
 * Whether search engines should be kept away from a route. BaseHead asks it
 * when writing the robots tag; the sitemap reads that tag from each built
 * page. An entry of `NOINDEX_ROUTES` is one route, matched exactly:
 * `/components` leaves `/components/x` and `/Components` alone. An entry
 * ending in `/*` covers every page below it: `/blog/page/*` takes
 * `/blog/page/2` and on, never `/blog/page` itself. A path still ending in
 * `.html` doesn't match, so pass it through `pagePath` first.
 */
export function isNoindexRoute(pathname: string): boolean {
  const path = tidy(pathname);
  return (
    noindexRoutes.has(path) || below.some((prefix) => path.startsWith(prefix))
  );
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
