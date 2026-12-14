---
name: trix-seo
description: >-
  Search engine optimisation for a Trix site — page metadata, structured data
  (JSON-LD), breadcrumbs, an audit of what search engines read, keeping a
  migrated site's rankings (every old URL answered, metadata carried across),
  and the Search Console and analytics handoff at launch. Use when asked
  about SEO, meta titles or descriptions, canonicals, schema or rich results,
  breadcrumbs, sitemaps or robots.txt, before a launch or a domain cutover,
  or when a migration must not lose traffic.
---

# SEO on Trix

Most of it is already structural. Every page gets its title, description,
canonical, Open Graph and Twitter tags, `og:locale` and `lang` from
`BaseLayout`'s props; the sitemap and `robots.txt` are generated; noindex
routes are left out of both. This skill is the rest: what to set per page,
the structured data, and proving it — before launch and across a migration.

**Above every other rule: measure what search engines read.** Both
scripts load the real pages in Chrome. A title in the source that a
component overrides, a canonical built from a placeholder `SITE_URL`, an
image whose alt the CMS left empty — only the rendered page shows them.

**What the site says to search engines is its owner's.** A migration keeps
the source's URLs, titles, descriptions, headings, canonicals, robots rules and
structured data as they were. A new site gets nothing optional (breadcrumbs,
structured data, a description nobody wrote) without the owner's yes. Where
Trix would do better, list it for the owner: what Trix recommends, in a line
why, and what no keeps. Change it only on a yes, and write the answer, who
gave it and the date in `PROJECT.md` → Decisions. Working unattended, the
question goes under Still open and the source stays as it was (`TRIX.md` →
The owner's choices).

## 1. Site settings

`src/consts.ts`:

- `SITE_URL` — the production origin. Canonicals, the sitemap, social images
  and structured data all resolve against it.
- `SITE_NAME`, `SITE_DESCRIPTION` (70–160 characters), `SITE_LOCALE` (the
  page `lang` and `og:locale`), `SITE_SOCIALS` (profile URLs for the
  Organization's `sameAs`).
- `NOINDEX_ROUTES` — pages kept out of search and the sitemap. An entry is
  one route; one ending in `/*` (`/blog/page/*`) is every page below it. A
  migration lists here every page the source kept out of search with its
  robots tag (`.trix/inventory.json` holds each page's), or sets `noindex` on
  the page. Either way the page leaves the sitemap, which reads each built
  page's robots tag. `/*` on its own is the whole site, home page included:
  how a site stays out of search until launch, if the owner wants that.

`src/pages/robots.txt.ts` writes `robots.txt`: `Allow: /` and the sitemap. A
migration carries the source's own rules into it as they were, each
`Disallow` line and each user agent's group. Dropping one is a suggestion for
the owner.

`public/og-image.jpg` (1200×630) is the default social image. It,
`favicon.ico`, `favicon.svg` and `apple-touch-icon.png` (also the logo in the
home's Organization JSON-LD) start as Trix's placeholders. A migration puts
the source's own in their place; a new site, or a source without one, asks
the owner for theirs.

## 2. Per page

`BaseLayout` takes `SeoProps` (`src/types.ts`):

```astro
<Layout
  title="Control cables"
  description="Push-pull and throttle cables built to OEM spec, since 1962."
  image="/images/og/control-cables.jpg"
  schema={product({
    name: "Push-pull cable",
    url: "/products/push-pull-cable",
    offer: { price: 1200, priceCurrency: "INR", availability: "InStock" },
  })}
/>
```

- **title** — what the page is, ≤ 60 characters with the site name; unique.
- **description** — 70–160 characters; unique; says why to click.
- **image** — a 1200×630 social image when the page has its own.
- **type** — `article` for posts.
- **noindex** — for a page that must exist but not rank (thank-you pages).
- **lang** and **alternates** — a page in another language:
  `lang="fr-FR" alternates={{ "en-US": "/about" }}`. Writes `<html lang>`,
  `og:locale` and an `hreflang` link for each language and the page itself;
  `x-default` is the `SITE_LOCALE` page. Every language's page must name the
  others, or search engines ignore the lot.
- **One h1** per page, then headings in order — never skip a level.
- **Alt text** on every `Img`; `alt=""` only for decoration. `TRIX.md` →
  Assets says what a good one is.

In a migration each page keeps the source's title, description, robots tag,
headings and alt text, carried over page by page and never written afresh.
Set `TITLE_TEMPLATE` in `src/consts.ts` to the source's own pattern: `"{title}"`
where each source title is already whole (Webflow and Framer append nothing),
so no `| Site name` is added to it.
Where one breaks the rules above (no description, two h1s, a skipped level, an
empty alt), list it for the owner (§4). `BaseLayout` writes the page's own URL
as its canonical. A source page whose canonical pointed at another URL
(`.trix/inventory.json`) is not brought into line with Trix's rule: it goes to
the owner and into `PROJECT.md`, under Still open while `BaseLayout` cannot
point a canonical elsewhere.

## 3. Structured data

`src/utils/schema.ts` builds schema.org JSON-LD; pass it as the layout's
`schema`, which puts it in the head. A page never renders `<JsonLd>` itself
(`TRIX.md` → CMS-ready, rule 6). URLs are made absolute.

The table is what Trix recommends; each row is asked, not added. In a new
site, list the rows for the owner with the pages each would cover. In a
migration each page keeps the structured data and breadcrumbs the source had,
rebuilt with these helpers. A row the source lacked is a suggestion, and on a
no the page stays as the source had it. That includes the home, whose
`organization()` and `website()` come with `index.astro` and leave on a no.

| Page                          | Trix recommends                                                                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home                          | `organization()`, `website()` (already on `index.astro`)                                                                                                                                         |
| Any page below the home       | `<Breadcrumbs items={trail}>` for the trail, and `breadcrumbTrail(trail, Astro.url)` in `schema` for its `BreadcrumbList`; the data without a visible trail is `breadcrumbList([…])` in `schema` |
| Blog post, case study         | `article({ type: "BlogPosting", … })` from the collection entry                                                                                                                                  |
| An office, shop, branch       | `localBusiness({ address, telephone, openingHours, … })`                                                                                                                                         |
| Something sold, with price    | `product({ offer: { price, priceCurrency, availability } })`                                                                                                                                     |
| Visible questions and answers | `faqPage([...])` — the text must match the page word for word                                                                                                                                    |

Only describe what is on the page. FAQ rich results now show only for
authoritative government and health sites, but the data stays valid.

For a CMS collection that has it, by the source or the owner's yes, build the
schema in the `[slug].astro` route from the entry's fields, so every item gets
it.

## 4. Audit

```bash
npm run build && npm run seo                  # the build
npm run seo -- --production                   # as a project's CI runs it
node scripts/seo/audit.ts --url https://staging.example.com
```

Crawls every page reachable from `/` and the sitemap at phone width and
reports, in `.trix/seo-audit.md`:

- **Errors** — a page or linked URL not answering 200, no title, description
  or canonical, a relative canonical, no `lang`, no h1, an image without
  `alt`, structured data that does not parse, a noindex page in the sitemap.
  With `--production`: a placeholder `SITE_URL`, a `robots.txt` that blocks
  the site, every page noindex (`/*` still in `NOINDEX_ROUTES`), and Trix's own `og-image.jpg`, `favicon.ico`, `favicon.svg` or
  `apple-touch-icon.png` still in `public/`.
- **Warnings** — long titles, short or long descriptions, duplicates across
  pages, a canonical pointing elsewhere, several h1s, skipped heading levels,
  missing Open Graph, an indexable page missing from the sitemap, layout
  shift over 0.1 or largest paint over 2.5s (lab values on the build — field
  data comes from Search Console), and Trix's placeholder share image or
  icons still in `public/`.

The findings are reported to the owner, not fixed by rewriting the site's
choices:

- **What the build broke** — a finding the source page did not have: a
  relative canonical, a URL that stopped answering, structured data that no
  longer parses, Trix's placeholders where the source had its own image and
  icons. Fix it.
- **What the source did** — no description, no h1, two h1s, a skipped level,
  an empty alt, a canonical pointing elsewhere, a long title. In a migration,
  list it for the owner as a suggestion and change it only on a yes. Never
  write a description, an h1 or alt text the old page did not have.
- **A new site** — fix what the build got wrong. Text a page lacks (a
  description, an h1, alt text) is the owner's: propose it and ask. Treat each
  warning as a question: a long title can be right.

## 5. A migration keeps its rankings

A moved site loses traffic through URLs that stop answering and pages whose
title or indexability quietly changed. Before cutover, against staging:

```bash
node scripts/seo/parity.ts --old https://www.old-site.com --new https://staging.example.com
# or with local copies, and the old platform's 301 export:
node scripts/seo/parity.ts --old-dir path/to/export --new-dir dist --redirects redirects.csv
```

Every indexable URL of the old site (its sitemap plus a crawl) is checked on
the new one, following redirects, and reported in `.trix/seo-parity.md`:

- **lost** — answers 404 with no redirect, redirects to a page that does not
  load, or became noindex. Each needs a redirect, the page, or the owner's
  decision to let it go — recorded in `PROJECT.md`.
- **changed** — title, description, h1 or structured data differs. Fine only
  where the owner said yes to the change (`PROJECT.md` → Decisions); anything
  else goes back to what the old page had.
- **same**.

Parity skips the pages the old site kept out of search, and compares neither
canonicals nor `robots.txt`. Check those against `.trix/inventory.json` and
the old `robots.txt`; each stays as it was.

Redirects live in `public/_redirects` — `/old-path /new-path 301`, one per
line — which Cloudflare and Netlify answer with a real 301. (Astro's own
`redirects` setting, in a static build, only writes a page that refreshes to
the target.) Every URL has one form: Trix builds without a trailing slash
(`/about`), Webflow's and Framer's style; a site whose old URLs end in `/`
(WordPress) sets `trailingSlash: "always"` and `build.format: "directory"` in
`astro.config.mjs` so they keep answering directly. The audit warns when an
internal link uses a different form from its page's canonical. Keep the old platform's own
301 list too — those links still exist out there.

After DNS moves, run parity again with `--old` set to the old URLs on the new
domain (`--old-dir` of the export, `--new https://www.example.com`).

## 6. Launch handoff

- [ ] `npm run seo -- --production` passes on the production build, so no
      placeholder share image or icon of Trix's is left in `public/`.
- [ ] A day before the switch, the domain's DNS TTL is lowered to 300
      seconds, so the cutover — and a rollback — reaches visitors in minutes.
- [ ] Parity: no **lost** URLs; every **changed** one confirmed.
- [ ] Search Console: domain property verified (DNS TXT), sitemap
      `sitemap-index.xml` submitted, the key pages inspected and requested.
- [ ] Old domain or host redirects every URL permanently to the new one (when
      the domain changes: Search Console → Change of address).
- [ ] Analytics and consent carried over; conversions and form events firing.
- [ ] For four weeks: watch Search Console → Pages for new 404s and
      "crawled — not indexed", and Performance for queries that dropped.

## 7. Report

- **Audit** — errors and warnings, as numbers, and what was fixed.
- **Suggestions** — each one put to the owner, and the answer, who gave it and
  the date, as in `PROJECT.md`.
- **Structured data** — which types on which page templates.
- **Parity** — same / changed / lost, and the decision for each lost URL.
- **Still open** — anything waiting on the owner.

## Using this without skill loading

`node scripts/seo/audit.ts` and `node scripts/seo/parity.ts` need Node and a
local Chrome (or `npx playwright install chromium`).
