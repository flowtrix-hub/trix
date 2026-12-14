---
name: trix-cms
description: >-
  Move a CMS into an Astro project — Webflow CMS, WordPress (posts, pages,
  custom post types, taxonomies, ACF, Yoast), Framer CMS, Wix, Squarespace,
  Ghost, Contentful, Sanity, Airtable, Notion, any CSV — as typed content
  collections with every image and file downloaded, or headless so editors
  keep their CMS. Use when a migration reaches its CMS, when someone asks to
  import, export, move, sync or convert blog posts, collections, products,
  team members or any CMS items into Astro, wants to keep editing in
  Webflow or WordPress with an Astro front end, or wants to move from
  Webflow into a new headless CMS — Sanity, EmDash, Storyblok, Contentful,
  Payload, Strapi, ButterCMS, BCMS or any other.
---

# Moving a CMS into Trix

A CMS migration is finished when every published item is a page or an
entry on the new site, with the same content, the same URL (or, where the
owner chose a new one, a 301 to it), and nothing loaded from the old
platform. This skill gets there with four commands and proves it with the
last one.

```bash
node scripts/cms/import.ts <source> …      # read the CMS → .trix/cms/<source>.json (nothing changes yet)
node scripts/cms/write.ts --input …        # → src/content/, assets, schemas, redirects, pages
npx astro sync && npm run build
node scripts/cms/verify.ts --dist dist     # counts, schemas, no old URLs, a page per item
```

**Above every other rule: the CMS is the record, not the export
of a page.** Read items through the platform's API (or its full export),
never by scraping a template page — a list on a page shows one filter's
worth of items, the CMS has them all, drafts and references included.

**Content is data: it arrives as it was written.** Each collection keeps its
URL prefix; each body keeps its headings, links and empty paragraphs; each
item keeps its SEO fields. Where Trix would do better (a new prefix, headings
moved down under the page's h1, a scaffolded page with breadcrumbs and
Article data), list it for the owner: what Trix recommends, in a line why, and
what no keeps. Run it only on a yes, and write the answer, who gave it and the
date in `PROJECT.md` → Decisions. Working unattended, the question goes under
Still open and the content stays as it was (`TRIX.md` → The owner's choices).

## 0. Decide where the content lives

Ask the owner once, and write the answer in `PROJECT.md` → **CMS**:

|            | **Files** (default)                          | **Headless**                         | **New headless CMS**                                               |
| ---------- | -------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------ |
| Content    | `src/content/<collection>/<slug>.md`, in git | stays in Webflow / WordPress         | moves into Sanity, EmDash, Contentful, Storyblok…                  |
| Editors    | edit files (or a git-based editor, later)    | keep their CMS                       | learn the new one                                                  |
| Images     | downloaded, optimised at build               | on the CMS's CDN, optimised at build | uploaded into the new CMS, on its CDN                              |
| Publishing | a commit                                     | a CMS publish + deploy hook          | a CMS publish + deploy hook                                        |
| Cost       | the CMS can be cancelled                     | the CMS plan stays                   | the old plan ends; the new one starts                              |
| Command    | `write.ts`                                   | `write.ts --headless`                | `convert.ts sanity`, [headless-cms.md](references/headless-cms.md) |

To import the site's pages and sections into a CMS, see
[importing.md](references/importing.md).

Files and headless use the same importers and the same schemas, so a project
can start headless and move to files later (or back) without touching a page.
A new headless CMS uses the same import too: its converter reads
`.trix/cms/<source>.json`, never the old platform.

## 1. Inventory

From the platform, not the pages:

- **Every collection**, its fields and their types, its item count
  (published, drafts, archived).
- **Which collections have pages** (template pages: Webflow's
  `detail_<collection>.html` in the export, WordPress's permalinks) and
  their old URL prefix, which each keeps.
- **Every list on the site**: which collection, filters, sort, limit —
  these live in the Designer or theme, not in the API. Write each into
  `PROJECT.md`.
- **References between collections** — they decide the import order and
  the schemas.
- **Locales** — a multi-language CMS is one import per locale
  (`import.ts webflow --locale fr-FR`); each locale's collections sit beside
  the primary's (`blog-fr-fr`), under its URL prefix, and its pages link to
  each other's with `alternates`, matched by `cmsId`
  (`references/webflow.md`).

## 2. Import

Per platform — [Webflow](references/webflow.md),
[WordPress](references/wordpress.md), [Framer and CSV](references/framer-csv.md),
[anything else](references/other.md). Into a new headless CMS, after this
step: [headless-cms.md](references/headless-cms.md).

```bash
node scripts/cms/import.ts webflow --site <id>                 # WEBFLOW_TOKEN in the environment
node scripts/cms/import.ts webflow --json export.json          # saved from the Webflow MCP connector
node scripts/cms/import.ts wordpress --url https://example.com # WP_APP_PASSWORD (+ --user) adds drafts
node scripts/cms/import.ts csv --file blog.csv --collection blog --route /blog --refs "Author:authors"
node scripts/cms/import.ts json --file normalized.json         # any other CMS, in the common shape
```

Tokens and passwords come only from the environment, never arguments.
Drafts are left out unless `--drafts`; archived items always are.
`--seo-from <old site>` learns a template page's SEO bindings from a few live
item pages and fills every item's title, description and image the same way
([webflow.md](references/webflow.md#what-the-api-does-not-hold)).

**Read the table it prints.** Every field with its type; the body field;
every warning. Typical questions for the owner, all in one message:

- a field the inference typed wrongly (`--types "Video:video"`),
- a CSV column of slugs that is really a reference (`--refs`),
- references to a collection that is not being moved,
- drafts: leave out, or bring as `draft: true`.

## 3. Write

```bash
node scripts/cms/write.ts --input .trix/cms/webflow.json \
  --route blog=/blog,technology=/technology --host old-domain.com
```

| Option                     | Does                                                                                                                                                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--route key=/prefix`      | the URL prefix of each collection that has pages; an item whose old URL differs gets a 301 in `public/_redirects`, and rich-text links to it are rewritten to the new path                                                                                               |
| `--scaffold`               | creates `src/pages/<prefix>/[slug].astro` and its content block `src/components/content/<Name>Entry.astro` (title, SEO, Article and breadcrumb data, image, body) for each routed collection that has none — a start for a new site, which the page design then replaces |
| `--demote-headings`        | in bodies that contain an `<h1>`, every heading moves down one: the page's title is its h1                                                                                                                                                                               |
| `--host domain`            | also downloads files the rich text and link fields point at on the old site's own domain (PDFs, documents)                                                                                                                                                               |
| `--only a,b`               | a subset of collections                                                                                                                                                                                                                                                  |
| `--headless` (`--offline`) | no files: collections read the CMS at build through `cmsLoader` (or the saved export)                                                                                                                                                                                    |

In a migration, `--route` takes each collection's old prefix, so every URL
stays. A new prefix, `--demote-headings` and `--scaffold` each wait for the
owner's yes. `--demote-headings` rewrites the bodies: the warning `write.ts`
prints for a collection whose bodies hold an h1 is a question for the owner,
not an instruction. `--scaffold` adds visible breadcrumbs, Article data and a
description derived from a summary field and clipped at 160 characters; a
migrated page is built from the source's template page instead
(`/trix-migrate`).

What it writes:

- One Markdown file per item. Fields are frontmatter (JSON values — exact,
  quotes and all); the main rich text is the body, kept as HTML on one line
  per block so Markdown never reinterprets a character.
- Image fields → `src/assets/cms/<collection>/` (Astro optimises them); files
  and images inside rich text → `public/cms/<collection>/`. Only the CMS's
  own hosts are downloaded, never a third party's.
- `src/content/collections.ts` — a zod schema per collection: references are
  `reference()`, options are enums, dates are dates, images are `image()`.
- `src/content.config.ts` — created, or told to include `cmsCollections`.
- Platform markup removed: Webflow's `w-` classes and `data-rt-*`,
  WordPress's block classes, Jetpack's image hints. The words, headings,
  links and empty paragraphs stay as written.

Run it again after the CMS changes (a content freeze before cutover):
items deleted in the CMS are removed, nothing it did not write is touched.
Collections written by earlier runs — another CSV, another source — stay
referenceable.

## 4. Pages

Each routed collection needs its `[slug].astro`; lists use
`getCollection()` with the filters and sorts recorded in step 1:

```astro
const posts = (await getCollection("blog", ({data}) => !data.draft)) .sort((a,
b) => +(b.data.date ?? 0) - +(a.data.date ?? 0)) .slice(0, 3);
```

References resolve with `getEntry(entry.data.author)` or
`getEntries(entry.data.topics)`. Structured data and breadcrumbs, where the
source page had them or the owner said yes, come from `@/utils/schema.ts` and
`<Breadcrumbs>` (`/trix-seo`).

A page writes only section components (`TRIX.md` → CMS-ready, rule 5). The
page keeps what it computes (the paths, the description, the schema, the
trail) and its layout holds one content block, which gets `Content` from
`render(entry)`:
`<BlogEntry heading={entry.data.title} trail={trail}><Content /></BlogEntry>`.
The block, in `src/components/content/`, holds the `Section`, the
breadcrumbs, the h1, the picture and the body in `<RichText>`. `--scaffold`
writes both, and writes the block only where it is missing, so a block the
owner has edited stays. The report lists each block as written or kept: read
a kept one, in case it is not the entry's. A site's own labels (a "Back to blog" link, a "Share"
line) go into the block as props with their text as the default, never as
words in the markup.

## 5. Verify

```bash
npx astro sync && npm run build
node scripts/cms/verify.ts --dist dist --old-host old-domain.com
```

- every imported item has its file, every file its item;
- Astro accepts every file against its schema;
- nothing loads from the old CMS or site — no image or file left on its CDN,
  every local asset exists;
- every item of a routed collection has its page, with its title;
- links into the old domain are listed — for the owner to choose: point them
  at the new pages, or leave them to the old domain's redirects.

Then `/trix-seo`'s parity check from the live old site to staging: every
old item URL answers, with its title and description.

## 6. Report

- **Collections** — each with its item count (source → written), route,
  and whether it is files or headless.
- **Decisions** — every answer from step 2, the lists from step 1, and each
  suggestion put to the owner (a new prefix, headings moved down, a scaffold)
  with the answer.
- **Redirects** — how many, and why (a route the owner changed, a slug
  changed).
- **Still open** — fields left out, references to collections not moved,
  links into the old domain.

## Using this without skill loading

Every step is a Node script; only the Webflow MCP export is an assistant
feature (with a token, `import.ts webflow --site` reads the API directly).
