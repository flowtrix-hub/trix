# Roadmap

## Phase 1 — Framework and migration (v0.1–0.4)

- Trix framework: token generator, style guide, components,
  designer guide, Figma variable files.
- Skills: build, new project, style guide, design system, migrate (Webflow,
  Framer, WordPress, other), Figma import, CMS, consent, prop audit, scaling
  graphic, upgrade.
- `npm create trix-astro` copies, stamps and names a project in one command.
- Measuring toolkit: inventory, design, propose, variables, classes, verify,
  sections.
- v0.2: the 12-column grid (`Row`/`Col`, overlay, measured margin and
  gutter), scroll-in reveals, tables and dividers, prefetch.
- v0.3: the framework follows the names a project adds to `tokens.css`; more
  components and options.
- v0.4: cookie consent (`trix-consent`), `Compare`, and a Figma import that
  asks what moves.

## Phase 2 — SEO (v0.2, done)

- `trix-seo` skill: per-page metadata, structured data, the audit, migration
  parity and the launch handoff.
- `scripts/seo/audit.ts` — status, titles, descriptions, canonicals, `lang`,
  h1 and heading order, alt text, Open Graph, structured data, broken links,
  sitemap and robots.txt, layout shift and largest paint; runs in CI.
- `scripts/seo/parity.ts` — every old URL answered on the new site, following
  redirects (live or from a CSV), with title, description, h1, indexability
  and structured data compared.
- Structured data builders (`src/utils/schema.ts`): Organization, WebSite,
  BreadcrumbList, Article, FAQPage, LocalBusiness, Product; `JsonLd` and
  `Breadcrumbs` components.

Still to come: Core Web Vitals field data pulled from the CrUX API instead of
lab values.

## Phase 3 — Trix 1.0

Done in 1.0.0: every component, style, skill and guide written by Flowtrix from
Trix's own specifications, with the same names and the same look, and no
third-party code but the bundled font.

- Published from github.com/flowtrix-hub/trix.

## Phase 4 — The owner decides (1.2)

A user's migration came back with Phosphor icons in place of the site's own,
focus rings and a pause button on a marquee, other design changes and a cookie
banner, none of them asked for. From 1.2.0 Trix recommends and asks:

- every optional part is a setting in `src/consts.ts`, asked by
  `npm create trix-astro` and recorded in `PROJECT.md` → Choices;
- a migration matches its source, with Trix's suggestions put to the owner;
- the checks keep a source's values that carry a mark.

1.2.1 fixes what a review of two sites built on Trix found still wrong on 1.2.0,
and makes the title pattern and the required-field asterisk the owner's too.

## Later

- Raised by that review, not decided: hybrid rendering with CMS preview, site
  search, a form backend, an i18n starter, visual-regression and Lighthouse
  budgets in CI, Dependabot, serving from a sub-path, embedded video.

- A published Figma community file mirroring the component library.
- More headless sources for `cmsLoader`: Contentful, Storyblok, Ghost (files
  already work for them through the common JSON shape).
- More `convert.ts` targets, each a converter and a `cmsLoader` reader around
  the common shape as Sanity has: Storyblok, Contentful, Payload. EmDash
  next to them, reusing `htmlToBlocks()` — its pages read EmDash directly,
  and the site turns server-rendered.
- Measuring toolkit: section-level theme detection (background/text pairs),
  motion inventory (durations and easings from the Web Animations API).
