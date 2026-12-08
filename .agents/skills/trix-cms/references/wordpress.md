# WordPress

## Reading it

The REST API is on for every WordPress site (5.0+) at `/wp-json/`:

```bash
node scripts/cms/import.ts wordpress --url https://example.com
node scripts/cms/import.ts wordpress --url https://example.com --types post,case_study --limit 20   # a trial
WP_APP_PASSWORD=… node scripts/cms/import.ts wordpress --url https://example.com --user editor      # with drafts
```

It reads every public post type (posts, pages, custom post types), every
taxonomy they use (categories, tags, custom), featured images, authors,
and per item: title, content, excerpt, dates, the permalink, Yoast's SEO
title, description and image. Types that need a login (form entries,
plugin records) are skipped with a warning.

**Application passwords** (Users → Profile → Application Passwords) are
how drafts, private posts and protected types are read — never the
account password.

## Things to settle on the WordPress side

- **ACF fields** reach the API only with "Show in REST API" on for each
  field group. Simple fields map by type; group, repeater and flexible
  content fields arrive as JSON text with a warning — model them as their
  own fields or collections by hand.
- **Shortcodes and blocks** arrive rendered (`content.rendered`): the HTML
  is what the visitor saw. Embeds become their iframes.
- **Permalinks** decide the URLs, and a migration keeps them. WordPress
  usually ends URLs in `/`: keep it with `trailingSlash: "always"` and
  `build.format: "directory"` in astro.config.mjs. A permalink of a prefix
  and a slug (`/blog/post-name/`) takes `--route` with that prefix. Any other
  structure (dated, `/%category%/%postname%/`) is served from each item's
  `oldPath`, kept in its frontmatter, by a rest route
  (`src/pages/[...path].astro`).
  Trix's `/<prefix>/<slug>`, with a 301 from each old permalink, is a
  suggestion for the owner, written with `--route` only on a yes.
- **Media** inside posts is downloaded from `/wp-content/uploads/` and from
  Jetpack's `i0–i3.wp.com`; the old domain's other files with `--host`.
- **Comments, search, forms, users** are not content collections, but the
  site does them, so none is dropped on Trix's say. Put to the owner what
  could take each one's place (an external comment service, a static search,
  a form provider), and drop one only on a yes, recorded in `PROJECT.md`
  (Search, Forms, Out of scope). The comments already on posts are content:
  they come across with whatever replaces the form
  (`/wp-json/wp/v2/comments`), unless the owner says they go.

A site without the REST API (disabled by a security plugin) can be
re-enabled for the migration, or exported (Tools → Export → WXR) and
converted to the common shape (`references/other.md`).
