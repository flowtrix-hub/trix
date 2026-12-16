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
1.2.2 fixes the SEO audit for JSON-LD written as a `@graph`, found by the
first site upgraded to 1.2.1.
1.2.3 lets `Slider` leave out its arrows and a still `Marquee` scroll under
reduced motion, and names `/*` as the switch that keeps a site out of search
until launch. 1.2.4 leaves the focus ring to the browser unless the owner asks
for Trix's.

## Phase 5 — CMS-ready (1.3)

1.3.0 makes every site ready for a CMS from its first section: copy as props, a
page as a run of sections, the checks that keep it so, `/trix-cms-ready` for
older sites, and `Badge`, `Tag` and `SectionHeader` in the library.

1.3.1 tightens 1.3.0: stricter source checks, a prop reader that says when it
can't read a type, and the docs and tests around them.

## Phase 6 — Design options (1.4, 1.5)

1.4.0 adds `Counter`, a hover lift for buttons, underlined fields, JSON forms,
logo strips and a screenshot check of the rebuild against the source.

1.5.0 adds a lightbox to `Img`, YouTube to `Video` and a scroll fill to `Nav`.

1.5.1 fixes the review leftovers from 1.4.0 and 1.5.0: a link in `Nav`'s phone
menu to a `Modal` inside it, a `THEME_IN_MENU` setting for the theme switch,
and the measure scripts and `audit-props`.

## Next, in this order

No dates yet.

1. A form backend: a Worker template that receives the site's forms.
2. Site search.
3. An i18n starter.
4. Hybrid rendering with CMS preview, which CMS-ready now makes possible.
5. Trix as a versioned npm package with a long-term-support line.

## Later

- Raised by that review, not decided:
  - Sites: an image CDN, and build times measured at thousands of pages.
  - Components: Pagination, Table, Toast, Gallery, DatePicker and thumbnails
    for `Slider`; an `--error` colour role; load-more, dropdown and prompt
    options for `Filter`; an interval and controls over the slides for
    `Slider`; Vimeo and Instagram embeds, captions, and an HLS guide for
    `Video`.
  - Migrations: components that take the source's class names and CSS as
    their look; a token map built one to one from the source's variables; a
    single switch for consent, and keeping a consent tool the site already
    has; hover states in the screenshot check against the source.
  - Security and delivery: the CSP sent as a header, so `ClientRouter` works
    under it; a CSP `report-to` and a collector for its reports; a robots
    `Disallow` that carries the pre-launch `/*` switch; redirects that match query strings;
    serving from a sub-path; a smaller consent script; web vitals and error
    reporting.
  - Motion: a pre-vetted tier of libraries (GSAP, Lenis, Lottie), each still
    logged.
  - CI and tooling: Lighthouse budgets, Playwright screenshot baselines and
    axe on every pull request, GitHub Actions kept current and pinned to a
    commit rather than a tag, a `.nvmrc`, CODEOWNERS, the dev server's address
    read from `npx astro dev status` rather than assumed (only the upgrade
    skill's visual check reads it so far), and notes that several agents can
    keep without colliding.
  - Distribution: a monorepo template for a family of sites, and Figma
    variables synced both ways.

- A published Figma community file mirroring the component library.
- More headless sources for `cmsLoader`: Contentful, Storyblok, Ghost (files
  already work for them through the common JSON shape).
- More `convert.ts` targets, each a converter and a `cmsLoader` reader around
  the common shape as Sanity has: Storyblok, Contentful, Payload. EmDash
  next to them, reusing `htmlToBlocks()` — its pages read EmDash directly,
  and the site turns server-rendered.
- Measuring toolkit: section-level theme detection (background/text pairs),
  motion inventory (durations and easings from the Web Animations API).
