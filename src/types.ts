import type { Schema } from "./utils/schema.ts";

/**
 * A page's metadata: what search engines, browser tabs and link previews
 * learn about it. `BaseHead` takes it as its props, and each layout accepts
 * the same fields and hands them on untouched.
 */
export interface SeoProps {
  /**
   * `About` makes the tab, the search result and the link preview read
   * `About | Trix Framework`. A page with no title gets the site's name.
   */
  title?: string;
  /**
   * One or two sentences shown under the page in search results and on
   * shared links. Left out, `SITE_DESCRIPTION` is used.
   */
  description?: string;
  /**
   * The picture a shared link shows: a path on this site or a full URL.
   * Left out, `/og-image.jpg` is used.
   */
  image?: string;
  /**
   * What the page is to Open Graph (`og:type`): `website` for most pages,
   * `article` for a post, a story or a case study.
   */
  type?: "website" | "article";
  /**
   * Settles the robots tag for this page alone, whatever `NOINDEX_ROUTES`
   * says: `true` keeps it out of search, `false` lets it in.
   */
  noindex?: boolean;
  /** JSON-LD for the page, from the builders in `@/utils/schema.ts`. */
  schema?: Schema | Schema[];
  /**
   * The language the page is written in, as a tag such as `fr-FR`. Left out,
   * `SITE_LOCALE` is used.
   */
  lang?: string;
  /**
   * The same page in other languages, each tag mapped to that version's path,
   * as `{ "de-DE": "/de/about" }`. Each one is announced to search engines
   * and link previews.
   */
  alternates?: Record<string, string>;
}
