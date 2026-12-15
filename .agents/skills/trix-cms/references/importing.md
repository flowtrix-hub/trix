# Importing into a CMS

A Trix site is built so a CMS can take it over: every page becomes a page in
the CMS, and every section on it becomes a block an editor can fill, move or
remove. This is how the site maps onto a CMS. The CMS's own steps are its docs.
Run `npm run cms:guide` to write the site's own `docs/cms-import.md`: its
pages, sections and props.

## What makes a site importable

The eleven rules in `TRIX.md` → CMS-ready: copy as props, array props, no HTML
in props, one root per section, a page is a run of sections, JSON-LD in the
head, chrome takes props, decoration marked, scripts read counts from the DOM,
visuals survive content changes, and a shared view takes a page id. Read the
rules there; they are not repeated here.

`CMS_READY` in `src/consts.ts` is `true` while they hold. `npm run check`
reads the components (prop docs, no HTML props, no hardcoded copy);
`npm run seo` reads the built pages (only sections in `<main>`, no JSON-LD in
`<body>`, no empty `alt`, one h1). Both must be clean before an import. The one
exception is a kept exception the owner chose: `CMS_READY` is then `false`, `PROJECT.md` says why,
and the warnings it leaves stay.

## How a CMS models the site

| On the site                                  | In the CMS                                                          |
| -------------------------------------------- | ------------------------------------------------------------------- |
| a route                                      | a page                                                              |
| the sections on it, in order                 | the page's blocks, in that order                                    |
| a section's props                            | the block's fields; the doc comment on each prop is its description |
| an array prop (`export type` item)           | a repeatable field, one entry per item                              |
| a slot, or a `RichText`                      | a rich-text field                                                   |
| `Nav` and `Footer`                           | the global layout, not part of any page                             |
| title, description, canonical, share image   | the CMS's own page SEO fields, not block fields                     |
| the variant props (`theme`, `align`, `size`) | a choice on the block; the look changes, never the content's shape  |

A prop the page leaves out renders the design's default, so the import leaves
out a field to keep it. To empty a text field, send `""`. Never send `null`: an
array prop throws on it, and a string prop is not typed for it. An empty list
is `[]`.

## What is not content

Anything `aria-hidden`, and anything inside a `role="img"` mock-up is decoration.
Nothing in them is a field. The `label` prop that names a mock-up for screen
readers is a field, and it changes with the content.

## A shared view

When several routes draw one view component, each route passes its own page id
down to it (rule 11), so the CMS knows which page the sections belong to.

## Collection pages

A routed collection (`blog`, `team`) has one `src/pages/<route>/[slug].astro`,
and it holds a single content block, `src/components/content/<Name>Entry.astro`
(`BlogEntry` for `blog`). `heading`, `trail` and, when the collection has an
image field, `image` are its props. The entry's body is its slot, in
`RichText`. The page keeps what it computes: paths, SEO, schema, trail.
`node scripts/cms/write.ts --scaffold` writes both (SKILL.md, step 4). In the
CMS this is a page template with one block.
