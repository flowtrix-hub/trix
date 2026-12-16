# Changelog

## 1.5.1 — 2026-12-16

Fixes for what the reviews of 1.4.0 and 1.5.0 left open, and a setting that
puts the theme switch back where 1.3.0 took it from. The setting is off, so it
changes no page's markup. Five things change without any option, each in its
bullet below: every page with a `Nav` carries a little more CSS and script, a
`#` link in `Nav`'s phone menu to a `Modal` inside the menu now opens it with
the menu kept open, a link with `data-modal-open` to a `Modal` elsewhere is
treated differently, a `_redirects` file's inline comments are read the way
Cloudflare reads them, and the measure scripts and `audit-props.mjs` write and
find their paths differently.

- **More CSS and script on existing pages.** Every page with a `Nav` carries
  about 0.1 KB more CSS (under 0.1 KB gzipped) and a `Nav` script 127 bytes
  larger (73 bytes gzipped), for the phone-menu fix and the theme switch
  setting.
- **Fixed:** a `#` link in `Nav`'s phone menu to a `Modal` inside the menu
  opens it in view, with the menu still open. It used to shut the menu, and
  the dialog opened with no box. Every other link shuts the menu itself. That
  now includes a link with `data-modal-open` to a `Modal` elsewhere on the
  page: the 1.5.0 entry said such a link leaves the menu to the browser, which
  shut it as the dialog opened and left focus on the page when the `Modal`
  closed. A plain `#` link to a `Modal` shut the menu in 1.5.0 as well. Now,
  when the `Modal` closes, focus returns to the menu button for a link with an
  `href`, provided the link carries `data-astro-reload` or the site has no
  `ClientRouter`. With `ClientRouter` on, a `#` link in the phone menu without
  `data-astro-reload` leaves focus on the page, as in 1.5.0; `Img`'s lightbox
  link carries the attribute already. A link outside the menu gets focus back
  either way.
  `modal.mdx` says this, and adds that a `Modal` opens only while everything
  around it is shown, so one inside the phone menu opens from a link in the
  menu, not from a button on the page while the menu is shut.
- **`THEME_IN_MENU` is new**, in `src/consts.ts`, off by default. On a phone,
  `true` puts the theme switch at the end of `Nav`'s menu, after the links and
  the call to action, as it sat before 1.3.0; from 48rem it follows them in the
  row. A `Nav` with no links and no call to action has no menu, so the switch
  stays in the bar. `false` leaves the markup as it was on 1.5.0. It is no
  choice the installer asks. `/trix-migrate` sets it from the source.
- **Tests:** the lightbox in `Nav`'s phone menu and in a `Modal` is pinned for
  each way of closing it (the close button, Escape, a press on the dark
  space), the menu or outer `Modal` staying open; the new setting is tested on
  a phone and from 48rem, with the Tab order.
- **`/trix-upgrade` is stricter in two places.** For a site made before 1.3.0
  it sets `THEME_IN_MENU` to `true`, so the switch stays where visitors had
  it, and asks the owner where it goes on a phone, recommending the menu; an
  unanswered question leaves it there. A site made on 1.3.0 or later keeps
  the switch in the bar, and the report names the setting as an option. For a
  site made before 1.4.0 it searches the CSS for
  `--field-radius`, shows the owner a value with two lengths or a slash, which
  no longer applies, and asks which single length keeps the look.
- **A redirect line can carry a comment.** In a `_redirects` file, the
  screenshot check against the source and the redirect parity check
  (`scripts/seo/parity.ts`) now drop a `#` after a space and what
  follows, as Cloudflare's reader does: `/e # note` is no rule, where it was
  read as `/e` to `/#`. A file read as CSV is unchanged, and its path rows are
  pinned for Windows paths.
- **The measure scripts' inventory writes forward slashes** in the paths it
  lists, on Windows too, as the conventions check does.
- **`audit-props.mjs` runs from any folder.** With no argument it reads the
  repo's `src/components`, where it used to fail with `ENOENT` outside the
  repo root. A folder argument is read from the working folder, as before, and
  its paths are written with forward slashes.
- **A build stopped by a timeout says so** in `tests/components.ts`, naming
  the seconds. That is the framework's own suite, not a site's.
- The roadmap's review leftovers are updated: Dependabot is dropped, since the
  Update Astro workflow replaced it for packages in 0.7.0, and Vimeo and
  Instagram embeds, screenshot baselines, a `.nvmrc`, CODEOWNERS, a CSP
  `report-to` and a pre-vetted tier of motion libraries are listed.
- `/trix-migrate` maps `fs-numbercount-duration` to `Counter`'s
  `--count-duration`, written in `ms`, and sets 1000ms, Finsweet's default,
  where the source sets none, so a migrated count keeps its timing instead of
  taking Trix's 1600ms.
  It sets `THEME_IN_MENU` from where the source puts its theme switch.

## 1.5.0 — 2026-12-15

A lightbox for `Img`, YouTube for `Video` and a scroll fill for `Nav`, each off
by default. Left off, they change no page's markup. Five things change
without any option, each in its bullet below: pages carry more CSS and script,
a `Modal` opener that is a link with an address of its own follows it on a
modified click, a close button in a `Modal` inside another closes only its
own, a link in `Nav`'s phone menu that opens a `Modal` leaves the menu to the
browser, and the modal check in `tests/browsers.ts` presses the first opener a
visitor can see.

- **`Img lightbox` is new, on Modal's new `variant="lightbox"`.** `lightbox`
  opens the picture larger on a dark scrim when it is pressed. `caption` is
  the text under the larger picture. `alt` names the link and the dialog, or
  `caption` when there is no `alt`; `closeLabel` words the close button and
  defaults to `Close`. Escape, the close button or a press on the dark space
  closes it and returns focus to the link; a press on the picture or its
  caption doesn't. On a phone, a long caption scrolls to its last line with
  the close button in view. With neither `alt` nor `caption`, nothing would
  name the link, so the picture renders plain and a dev notice says why.
  Without scripts the link opens the picture's file: for a photo imported from
  `src/assets`, a copy at most 2560 pixels wide. Pictures don't step through a
  set; for that, the docs suggest a `Slider` in a `Modal`. A lightbox in a
  `Modal`, or in `Nav`'s phone menu, opens above it and closes back to it.
- **A lightbox loads nothing large until it opens.** Its link is never
  prefetched, so hovering a gallery fetches nothing large. It carries
  `data-astro-reload`, so with `ClientRouter` on, a press opens the dialog
  instead of navigating to the file.
- **A lightboxed `Img` is the size of its plain twin** in a `Section`, a
  `Grid`, a `Slider` and a `Marquee`, where it takes the strip's height. In a
  `Slider` it stays one slide, and a drag across it scrolls the row and opens
  nothing.
- **More CSS and script on existing pages.** A page with an `Img`, `Card` or
  `Video` now carries the lightbox's and `Modal`'s CSS: about 3.7 KB, under
  1 KB gzipped, on a page that had no `Modal`. A page with a `Video` also
  carries its YouTube rules, about 0.5 KB, and loads a larger script, about
  0.7 KB (0.4 KB gzipped), for YouTube's play control. A page with a `Modal`
  loads about 0.27 KB more script (0.14 KB gzipped), for the modified-click
  and nested-close fixes. Every page carries `Nav`'s fill rules, about 0.6 KB,
  and a `Nav` script 23 bytes larger, for the phone-menu fix.
- **`Video youtube` is new**, with `poster`, `title` and `playLabel`.
  `youtube` takes an id, or a watch, share, embed, Shorts or live address from
  youtube.com, m.youtube.com, youtu.be or youtube-nocookie.com, extra
  parameters and all; anything else, a playlist included, outputs nothing. The
  frame shows `poster`, a URL or a picture imported from `src/assets`, and a
  play control, and nothing loads from YouTube until the control is pressed.
  The press loads the player from youtube-nocookie.com into the same frame,
  and `/trix-consent` lists it as loading on click. In a `Modal`, closing it
  stops the player and shows the poster again. `youtube` also takes
  `undefined`, so an optional CMS field goes straight in; with no value and no
  `src`, nothing is output. `title` names the player and the control; without
  it, or when it is empty, the player is named `YouTube`. `playLabel` defaults
  to `Play video`. Without scripts the control is a link to the video on
  YouTube. A poster on youtube.com, youtube-nocookie.com, youtu.be, ytimg.com
  or googlevideo.com gets a dev notice, since it would load before the press.
  The frame is `width: 100%`, so a wrapper that shrinks to fit its content
  needs a width. Trix's Content Security Policy sets no `frame-src`; a site
  that adds `frame-src` or `default-src` lists
  `https://www.youtube-nocookie.com`.
- **`Nav`'s `fill` and `theme` are new**, with `BaseLayout`'s `navFill` and
  `navTheme`. `fill` (`solid`) set to `scroll` keeps the bar clear at the top
  of the page and fills in its background and rule over the bar's height of
  scroll (`--nav-height`). An open menu, or a panel open in the bar, fills it
  at once, and a browser without scroll-driven animation shows the filled bar.
  `theme` (`inherit`) holds the bar in one theme, as `Section`'s `theme` holds
  a block.
- **Fixed:** a `Modal` opener that is a link whose `href` doesn't start with
  `#` now follows the link when Cmd, Ctrl, Shift or Alt is held. For example,
  `<Button element="link" href="/signup" data-modal-open="signup">` opens
  `/signup` in a new tab on a Cmd- or Ctrl-click, instead of the dialog. An
  opener with no `href`, or a `#` one, opens the dialog on any press.
- **Fixed:** a close button in a `Modal` inside another `Modal` closes only
  its own dialog. It used to close both.
- **Fixed:** a link in `Nav`'s phone menu that opens a `Modal` no longer
  closes the menu itself. The browser closes it as a dialog elsewhere on the
  page opens, as before, and keeps it open behind a dialog inside the menu,
  which used to open unseen and leave the page unresponsive.
- **`tests/browsers.ts`, which sites run too, checks a lightbox:** its link
  takes focus, Enter opens it, and Escape closes it and returns focus to the
  link. Its modal check now presses the first opener a visitor can see. When
  none is visible it prints a `SKIP` line in place of the check, and so does
  the lightbox check.
- `TRIX.md` names `Video youtube` as the one embed Trix builds in, and
  `/trix-build` points to it and to `Img lightbox`. Webflow migrations map a
  single-picture `w-lightbox` to `Img lightbox`, and Webflow and Framer
  migrations keep a YouTube iframe as an iframe unless the owner says yes. The
  components page shows a lightbox and a YouTube video.

## 1.4.0 — 2026-12-15

Design options that are off by default, a `Counter`, and a screenshot check of
the rebuild against its source. Left off, the new options change nothing on an
existing site. Five things change without any option, each in its bullet
below: a button the site moves with `translate` now eases, a two-value
`--field-radius` no longer applies, the default field fill computes as
`lab()`, a linked logo in a `Marquee` takes the strip's height, and a `Modal`
inside a `Marquee` stays shut on `href="#"` links.

- **The style guide's typography slider goes to 1920** and marks where sizes
  stop growing.
- **A hover lift for buttons, off by default.** `--button-hover-lift` (`none`)
  lifts a button on hover; a button in a `Card` or in a `Marquee`'s strip
  never lifts. Under motion, on screens that hover, `translate` joins the
  transition list of every button but the link variant's: a button the site
  moves with `translate` now eases that move over `--hover-duration` instead
  of jumping, and keeps its own position on hover instead of lifting.
  `SkipLink` keeps its own slide. A `Button` directly inside a `[data-animate]`
  reveal can jump by the lift once the reveal ends; `button.mdx` says so.
- **Underlined fields, off by default.** `--field-underline` (`0`) underlines
  the fields. They are exactly as tall as boxed ones, because the dropped top
  border comes back as padding, and they keep the focus outline. An open
  `Select`'s control stays underlined; only its list keeps the boxed look. The
  field hover fill now blends in Oklab between the same two colours, and the
  default fill computes as `lab()`, at the same colour.
- **Upgrade note: `--field-radius` takes one length.** The field radius is now
  `calc(var(--field-radius) * …)`, so a two-value radius (`8px 4px`,
  `8px / 4px`) no longer applies and the corners go square. Set one length.
- **`Form` can send JSON, off by default.** `send` (`formdata`) set to `json`
  posts the same fields, with values kept as strings; an empty checkbox group
  or `select multiple` sends `[]`. A file input inside a `send="json"` form, or
  a GET form with `send="json"`, stops the build with a message.
- **A linked `Img` in a `Marquee` takes the strip's height**, as an unlinked
  one does, so a logo inside a link that is a panel's direct child is sized
  like one outside. `marquee.mdx` shows a logo strip.
- **`Counter` is new**, with `--count-duration` (1600ms, any time value,
  capped at 5000ms). The final number is in the HTML. Under reduced motion, or
  in a browser where the hiding rule doesn't apply, it shows the number at
  once; if a browser rejects the `format` options, it shows the HTML's number
  without counting. Inside a `Marquee`, the strip's copy shows the number
  without counting. An invalid `format` or `locale` fails the build with a
  message naming `Counter`. A site upgraded without the token counts for
  1600ms. `TRIX.md` records the one motion exception: digits change in a box
  already at its final width. Webflow migrations now map `fs-numbercount` to
  `Counter`.
- **`Modal`'s `closeLabel` is new** and defaults to `Close`: the close button
  can be worded, so a CMS-ready site carries no hard-coded `Close`.
- **Fixed:** a `Modal` inside a `Marquee` no longer opens when any `href="#"`
  link is clicked; the strip's id-less copy stays shut.
- **`visual-check.mjs source` compares the rebuild with the source.** It takes
  every page of the rebuild at every width against the source, with masks and
  `--refresh`. `compare` and `capture` are unchanged.
- `parity` (`scripts/seo/parity.ts`) now reads a `_redirects` file as well as
  a CSV, and skips wildcard redirects.
- The installer is 0.4.4: its README names `Counter` and `Filter`. A maintainer
  publishes it from Actions → Publish installer.

## 1.3.1 — 2026-12-15

The CMS-ready checks, tools, components and docs now do what they say.

- Sites made on 1.3.0 have `CMS_READY = true`: the copy and HTML-prop checks
  now read strings, numbers, fragments and each callback's item, so
  `npm run check` may name copy it missed before. Sites upgraded with
  `/trix-upgrade` start at `false` and see these as warnings.
- **The checks and tools run on Windows paths and CRLF pages.** A checkout
  with backslash paths, or pages written with CRLF line endings or a BOM, gets
  the same answers from `npm run check`, the prop reader and `cms:guide` as one
  with LF. A project inside a folder named `src` is now tested too.
- **The hardcoded-copy check reads strings, numbers and fragments.** A string
  the markup prints (`{featured ? "Our most popular plan" : ""}`), a number
  that counts toward the three words (`10,000+ users served`) and the text in
  a `<>…</>` fragment are named. A lone number is never copy, and neither is
  a short label such as `{open ? "Close menu" : "Open menu"}` or a string
  compared with `===`, `!==`, `==` or `!=`. Any other string of three or more
  words in an expression's code is named too: keep a string that is code, such
  as a class list or a lookup key, in the frontmatter.
- **The no-HTML-props check follows each callback's item.** A `set:html` that
  takes a value from a callback's first parameter, destructured or typed, from
  the item a `reduce` callback takes as its second, or from a `const` inside the
  callback is named.
- **A self-closing `<style />` or `<script />` no longer hides what follows
  it** from the px and copy checks, and a modifier such as `badge--on` counts
  with its role in the repeated-CSS warning.
- **The prop reader reads more item types, or says it can't.** Item types
  written as readonly arrays, `ReadonlyArray`, `Record`, `Set`,
  template-literal aliases and through `export *` are read. A prop typed as a
  schema (`z.infer`) or `CollectionEntry` is named as one the reader can't
  read: write its fields out as a named type, one field to a line, here or in a
  file imported by its path. A scalar `CollectionEntry` or `z.infer` prop now
  shows as an item with no fields. A generic object type (`Responsive<Cols>`) is
  read as an item, and `NonNullable` around an object type as that type. A type
  inside a wrapper the reader can't follow (`Pick<Card, "title">[]`) is named as
  one it can't read too: write it as a named type, or as `Name[]` over one for a
  list.
- **`npm run snapshot:diff` lists pages that parse the same on their own.** A
  page whose parsed document is the same, so that it differs only in how the
  HTML is written (escaping such as `'` against `&#39;`, attribute quoting,
  optional tags), is listed under `Same page after parsing`, apart from
  `changed:`. The exit code is 1 for any byte difference, so the proof still
  fails on every change.
- **`npm run cms:guide` formats its first run** with the site's own Prettier
  settings and `.editorconfig`, and keeps the line endings of the file it
  writes.
- **The CMS scaffold passes the checks it ships with.** The entry block exports
  its image type (`BlogEntryImage`), written over several lines with a doc
  comment per field, so a new block passes `npm run check` and `astro check`.
- **`Nav` hides its menu button and menu** when there are no links and no
  `cta`; the wrapper is then a plain `div` with no `Main` label, not a `nav`. New props
  `themeDarkLabel` and `themeLightLabel` pass the theme switch's names through.
- **`SectionHeader` keeps an action-first row.** A `ButtonWrapper` that is the
  first child stays in a row, and a lone first `Button` no longer stretches.
- **The docs-site props tables show item fields.** Each item type gets its own
  Field, Type and Description table under the props table. An item type the
  reader can't read gets a note instead of a table. An item type that is a
  plain value or an object (`Select`'s `SelectOption`, `FilterField`'s
  `Option`) lists the object's fields under a line saying a plain value is
  accepted too.
- **More tests.** `Tag`'s theme roles and every `Tabs` fallback on a page are
  tested, and `npm run test:evals` checks that the eval inputs the migrate and
  style-guide evals name exist (they now do). The comments in `Tag` and
  `Badge` say why the text style's trim stays off.
- **Docs mended.** The inventory step says where new components are recorded
  (`PROJECT.md` → Decisions), `/trix-cms-ready`'s retag check also looks for
  selectors on the new tag and through a parent, the "What `npm run check`
  checks" paragraph in `TRIX.md` is back in order, the style-guide page says
  "labels (eyebrows, badges and tags)", and the roadmap gains a Phase 5.
- The installer is 0.4.3: its README names `Badge`, `Tag` and `SectionHeader`.
  A maintainer publishes it from Actions → Publish installer.

## 1.3.0 — 2026-12-15

Every Trix site is ready for a CMS from its first section.

- **The CMS-ready rules** in `TRIX.md` → CMS-ready: every band of a page is a
  content block whose copy is props, a page is a run of those sections, and
  structured data lives in the head. The template's home and 404 pages are
  built that way (`HeroHome`, `NotFound`), with identical output.
- **`npm run seo` checks them** on the built site: `<main>` holds only
  sections, no JSON-LD in `<body>`, no content image with an empty `alt`,
  and one h1. `CMS_READY` in `src/consts.ts` makes these errors; `false`
  makes them warnings, and `/trix-upgrade` brings a site in at `false`.
- **`npm run snapshot` and `npm run snapshot:diff`** save the build and name
  every file a change altered, to prove a refactor changed nothing.
- **`/trix-cms-ready`** makes a site built before 1.3.0 CMS-ready: its copy
  becomes props that default to the live copy, the build is proved unchanged
  with the snapshot diff, `CMS_READY` is switched on once the checks pass, and
  the import guide is written.
- **`npm run cms:guide`** writes the site's own `docs/cms-import.md`: every
  route with its sections in order, each section's props with their docs, its
  items' fields in a table of their own, and the shared parts, for an import
  to read, formatted as the site's Prettier formats it. Its `## Notes` are
  kept on rerun.
- **`Nav` and `Footer` take their copy as props**: `links`, a `cta` and
  `menuLabel` on Nav; `links`, `legal` and `copyright` on Footer. Without
  them, both render as before.
- **Consent copy is props.** `Footer` takes `consentLabel`, the button that
  reopens the cookie settings, so `/trix-consent` no longer writes it into
  `Footer.astro`. `ConsentBanner` takes its words as props (`rejectLabel`,
  `acceptLabel`, `panelHeading`, `panelText` and more), each defaulting to
  today's text, and passes `npm run check` with no warnings.
- **The theme switch stays in the bar** on a phone, left of the menu button,
  instead of inside the menu.
- **`Breadcrumbs` no longer prints JSON-LD.** Pass
  `breadcrumbTrail(items, Astro.url)` to the layout's `schema`; its `schema`
  prop is gone.
- **`Card`'s `eyebrow`, `heading` and `text` are plain text.** Markup goes in
  the slot of the same name (`<Fragment slot="heading">`), which wins over
  the prop; a card with only slots counts as worded. `/trix-upgrade` moves
  a call's markup into slots. The props are escaped like any text, so `'`
  prints as `&#39;` with the same rendered text.
- **`Img` without `alt` adds `aria-hidden="true"`**, so the audit reads it as
  ornament.
- **`npm run check` fails a `set:html` that takes a prop's value**, so copy
  stays plain text and markup goes in a slot. A warning while `CMS_READY` is
  `false`.
- **`npm run check` fails on hardcoded copy** while `CMS_READY` is on: a text
  node of three or more words in a content, section or chrome component belongs
  in a prop whose default is that text. A warning while `CMS_READY` is `false`.
- **`npm run check` warns on repeated CSS**: the same block of declarations in
  three components, or the same class role in three content or section
  components. The role also reads BEM: `hero__badge` and
  `price_badge` are both `_badge`.
- **`npm run check` fails a prop with no doc comment** in a content, section
  or chrome component. A warning while `CMS_READY` is `false`.
- **Rules 6 and 7 are sharper**: an FAQ's `faqPage()` goes to the layout's
  `schema`, and `Nav` and `Footer` expose addresses, email, legal links and
  CTA labels as props, rendered by the layout and never by a page.
- **The build skills take an inventory and write copy as props from the start.**
  `trix-build` maps the design to existing components and variants before a
  page is built, lists only the misses as new, and writes each section with
  its copy as props, checked against the CMS-ready list before it is done.
  `trix-import-figma` and `trix-migrate` do the same, and a migration that
  keeps a source's two h1s or empty `alt` sets `CMS_READY` to `false` with the
  reason in `PROJECT.md`. `trix-cms` has a new `importing.md` on how a CMS
  maps onto the site.
- **The CMS scaffold writes a content block.** `scripts/cms/write.ts
--scaffold` writes `src/components/content/<Name>Entry.astro` for each
  routed collection, where missing, and a `[slug].astro` whose layout holds
  only that block, so a scaffolded page follows rule 5. The block's props
  (`heading`, `image`, `trail`) are documented. A page scaffolded earlier
  stays as it is.
- **The scaffold's page now reads a field named with spaces** (`"hero image"`)
  as `entry.data["hero image"]`; it wrote `entry.data.["hero image"]` before.
- **A site's `test:props` no longer checks the template's home hero.** It
  checked `HeroHome`'s exact props in every site, so a site that changed or
  removed it failed CI; that check now runs only in the Trix repository.
- **`Badge`** labels a state: `tone` green (live, ready), amber (draft,
  pending) or quiet, `size="small"`, and a `live` dot before the text. Its
  text is the slot, so a section passes its own copy prop into it. Every
  theme gains the `--positive-*` and `--caution-*` roles it fills with, and
  `tokens.css` a `Components — badge` group and six colour swatches the roles
  point at: `--green-100`, `--green-300`, `--green-800`, `--amber-100`,
  `--amber-300` and `--amber-800`. `/trix-upgrade` merges them into a site's
  `tokens.css` one token at a time.
- **`Tag`** labels a feature or a step in uppercase, green or neutral, as a
  `span` or, with `tag="li"`, a list item. Its padding is in
  `Components — tag`. `Eyebrow`'s `tag` variant stays as it is.
- **`SectionHeader`** is the header at the top of a section, with layout and
  no copy: `align="split"` puts the action beside the title block from 48rem,
  bottoms aligned, and `align="centered"` centres one column from 48rem. On a
  phone both stack and align left. Both take the same children, a title block
  then an action, so `align` switches in place. The text keeps its own
  margins, trimmed at the header's top and bottom, and a header whose parts
  are all empty prints nothing.
- **The library was checked against rules 3 and 4**: every `set:html` takes
  slot content, a constant or JSON, and every component that can sit in a
  section renders one root.
  `Tabs`' `<noscript>` now prints inside its root, and only with it: nothing
  prints when `render` is `false`.
- **The prop reader keeps an item type's fields apart from the props.** The
  CMS import guide gives each item type its own Item fields table, headed
  with the type's name, an imported one such as `NavItem` included, and a
  field named like a prop no longer takes over that prop's doc. The prop-docs
  check reads item fields too, naming the type of a field with no doc
  comment, and names an item type it can't read: one written on one line,
  one written inline on the prop line (`items?: { … }[]`), or one imported by
  a path it can't follow. `StyleGuideIndex` and `Breadcrumbs` now export
  their item types, `Chapter` and `Crumb`. An inline `import { type X }` no
  longer reads as a declaration, so `trix-audit-props` now compares `Nav`,
  `Footer` and `FilterItem`.

## 1.2.4 — 2026-12-14

The focus ring is the browser's own unless the owner asks for Trix's.

- **The focus ring is off by default.** `FOCUS_RING` in `src/consts.ts` is
  `false`, so the browser draws its own ring, and `npm create trix-astro`
  recommends no. Say yes for Trix's ring. A migration still keeps whatever
  the live site does. `/trix-upgrade` leaves an existing site's setting as
  it is, and only mentions the new default.

## 1.2.3 — 2026-12-14

Fixes raised by a review of a site conversion, and Astro 7.5.1.

- **`Slider`** takes `arrows={false}`, for a design without them. The row
  still moves by swipe, drag and keyboard, and with `markers={false}` as well
  no controls are drawn at all. Its "Slide 3 of 5" line was always for screen
  readers only.
- **`Marquee`** scrolls while it holds still under reduced motion, and Tab
  reaches it. Items past the edge were out of reach until Play was pressed,
  and for good on a strip without a pause button.
- `/*` on its own in `NOINDEX_ROUTES` keeps the whole site, home page
  included, out of search until launch. `npm run seo` warns while every page
  is noindex, and fails with `--production`.
- `/trix-upgrade`'s visual check reads the dev server's address from
  `npx astro dev status`, rather than photographing whatever holds 4321.
  `TRIX_BASE` still overrides it.
- Astro 7.5.1, `@astrojs/mdx` 8.2.0, `@astrojs/sitemap` 3.7.8 and Wrangler
  4.173.1.

## 1.2.2 — 2026-12-09

Two fixes found since 1.2.1, one of them by the first site upgraded to it,
and a Wrangler security fix.

- `/trix-upgrade` no longer says it is version 1.2.0. That line was never
  changed after Trix 1.0.0, so it disagreed with every release since; the
  skill's version is the release it comes from.
- `npm run seo` reads a JSON-LD block that keeps its nodes in `@graph`.
  It counted every such block as invalid and left its types out of the report,
  so a site that writes its Organization and WebSite data that way failed on
  every page. Each typed node now counts; a node without `@type`, or a block
  without `@context`, is still invalid. `npm run test:seo` covers it.
  ([#30](https://github.com/flowtrix-hub/trix/issues/30))
- Wrangler 4.172.1. `wrangler dev --remote` now refuses browser requests from
  other origins, so a website open in the same browser can't use a running
  remote preview with your Cloudflare credentials. Wrangler 4.172 also
  installs `@cloudflare/workers-types` itself.

## 1.2.1 — 2026-12-08

Fixes from a review of two sites built on Trix, each checked again on 1.2.0
before it was changed.

- **`Filter`** shows "Nothing matches" once. The count line also showed it,
  so it appeared twice; it is now read out by screen readers only. Clear all,
  a field's own clear and removing the last tag move focus to the first field
  without jumping the page, and never leave it under the sticky nav.
- **`Slider` under reduced motion** offers Start, not Pause: the row stands
  still until the visitor presses it, and then it plays. Before, the button
  said Pause over a row that wasn't moving, and pressing it did nothing. Its
  markup, and `Tabs`'s, says Start until the script sets rotation going.
- **`animate` no longer costs the LCP.** Content waiting to reveal sits at 1%
  opacity, not 0: Chrome never counts a fully transparent element as the
  Largest Contentful Paint, so a hero image in an `animate` section handed it
  to the skip link.
- **Text laid out as flex or grid** with Trix's flex and grid classes loses its
  leading-trim boxes, which had become items with a gap each. A class of your
  own does the same with `&::before, &::after { content: none; }`.
- **`Modal`**: a picture or video is never taller than the modal shows at
  once, so a `Slider` of photos keeps its arrows and dots on screen. A taller
  one shows whole, letterboxed.
- **The sitemap reads each built page's robots tag**, so a page's own
  `noindex` keeps it out, as `NOINDEX_ROUTES` did. An entry ending in `/*`
  (`/blog/page/*`) covers every page below it.
- **`TITLE_TEMPLATE`** in `src/consts.ts` writes each title, `{title} | {site}`
  as before. A migration whose source titles are already whole sets
  `"{title}"`, and nothing is added.
- **`REQUIRED_MARK`**, a new choice: the asterisk after a required field's
  label. On in Trix, so upgraded sites look as they did; the installer asks.
- **Node:** `^22.23.4 || ^24.15.0 || >=26.0.0`, the versions every dependency
  runs on. `>=22.23.4` let Node 23, 24.0–24.14 and 25 through, where
  `npm ci --engine-strict` failed on jsdom. The installer, CI and the Astro
  update read the new range.
- **`tests/cms.ts`** leaves a site's own collections, routes and redirects out
  of its copy; a site with its own `posts` collection failed it.
- **`compare-pages.mjs`** counts what a visitor sees: words and form fields
  inside `<main>` when both pages have one, nothing `hidden` or in a closed
  dialog, and no `<option>` text. Cookie banners and select menus no longer
  read as missing content.
- **Font licences:** `npm run check` fails on a font folder without its
  licence file or its section in `THIRD-PARTY-NOTICES.md`, and on a notice
  pointing at a file that is gone. New projects' notice points at
  `LICENSE-TRIX`.

## 1.2.0 — 2026-12-08

Trix recommends and asks; the owner decides. How a site is built stays
Trix's: components, tokens, plain CSS. What it does, how it looks and where
it runs are the owner's, and nothing optional is on without their yes.
`TRIX.md` → The owner's choices has the rule.

- **Choices in `src/consts.ts`.** Each optional part of Trix is a setting:
  `PHOSPHOR_ICONS`, `THEME_TOGGLE`, `STICKY_NAV`, `SKIP_LINK`, `FOCUS_RING`,
  `PREFETCH`, `PAUSE_BUTTONS` and `DEMO_PAGES`, beside `COLOR_MODE`. All are on
  in Trix itself, which is its recommendation, so an upgraded site behaves as
  it did until its owner says otherwise.
- **`npm create trix-astro` asks.** It lists Trix's recommendations, then
  takes them all, asks one by one, or leaves them for later. Only a yes turns
  a part on; the answers go into `src/consts.ts`, the files concerned and
  `PROJECT.md` → Choices, with who gave them and when. Cloudflare and its
  logs, the security headers in `public/_headers` and CI's weekly run are
  choices too. Without a terminal nothing is asked and everything is off, for
  an agent to ask; `--recommended` takes every recommendation.
- **New projects:** Trix's licence stays as `LICENSE-TRIX`, leaving `LICENSE`
  for the owner's own; `package.json` loses `"license": "MIT"` and is
  `"private": true`. `ROADMAP.md` and the docs-site section of `AGENTS.md`
  stay behind. CI's token can only read the repository.
- **Phosphor is optional.** While `PHOSPHOR_ICONS` is `false`, the build stops
  on any `<Icon name>`. The error icon in `Input`, `Textarea` and `Select`, the
  handle of `Compare` and the style guide's buttons draw from SVG files in
  `src/assets/icons/` instead.
- **`Marquee` takes `pauseButton`**, as `Video` does; both default to
  `PAUSE_BUTTONS`.
- **The demo pages moved** from `src/pages/` to `src/demo/`. `astro dev`
  always serves `/style-guide` and `/components`, which the skills measure
  against; the build includes them only while `DEMO_PAGES` is `true`. A site
  that edited them keeps its edits through `/trix-upgrade`, which moves them.
- **Focus ring:** `--focus-style` is a new token, `solid`; with `FOCUS_RING`
  `false` it is `auto`, the browser's own ring. Components draw their rings
  with it.
- **`--nav-offset`** replaces `--nav-height` where content leaves room for the
  nav (anchors, sticky columns, the style guide's index); it is `0rem` when the
  nav doesn't stick.
- `BaseHead` no longer writes `<meta name="generator">`.
- **Sanity and EmDash imports keep rich text as written.** `htmlToBlocks()`
  no longer moves every heading down a level when a body has an h1, nor drops
  empty paragraphs; `convert.ts sanity` does each only with
  `--demote-headings` or `--drop-empty`, the owner's yes. `h1` joins the
  block content's styles.
- `npm run check` keeps a migrated source's px lengths and breakpoints when the
  line says `/* kept from the source — why */`, and lists them, as it does a
  contrast pair marked `contrast: accepted`.
- `npm run seo` warns while Trix's own share image and icons are still in
  `public/` (the touch icon is also the logo in the Organization JSON-LD), and
  `--production` fails on them.
- **Skills:** a migration matches its source, icons, motion, headings, alt
  text, URLs, metadata, robots rules, colours, spacing, breakpoints, scripts
  and cookie banner included. Where Trix would do otherwise, the skill
  recommends it to the owner and changes it only on a yes; unanswered, the
  source stays and the question waits in `PROJECT.md` → Still open.
  `/trix-new-project` asks the choices the installer left open;
  `/trix-upgrade` offers the new ones.

## 1.1.3 — 2026-12-08

- `Form` with no `action` stops the build. It used to show its sent note on a
  live site while nothing was sent, so every message was lost without anyone
  noticing; the warning came only from the dev server. While you build it
  still warns and shows the note. A form that is only on show, as in a style
  guide or the docs, says so with the new `demo` prop. A GET form with no
  `action` (a search on its own page) is not affected, and now loads the page
  with its fields in the address instead of showing the sent note.
- Paragraphs follow `--text-main-text-wrap`. A `p { text-wrap: pretty }` rule
  in `base.css` overrode the token, so changing it never reached a paragraph.
  The rule is gone, and the token is now `pretty`, so paragraphs look as they
  did. A site that set the token itself now sees its own value in paragraphs.
- `npm run check` reports a Finsweet `fs-` attribute only where it is an
  attribute. A class such as `fs-lg`, a value or prose that names one used to
  fail the check. A site that keeps Finsweet on purpose allows
  `@finsweet/attributes` in `package.json` → `trix.allow`, as any other
  library.
- `StyleGuideIndex` styles the chapter in view by its `aria-current` alone,
  which the script now keeps in step with the browser's `:target-current`
  while the page scrolls, not only once it stops. The CSS no longer names
  `:target-current`, which Lightning CSS doesn't know yet and warned about in
  every build.
- `/components`: the Filter demo sets its cards two to a row beside the
  controls, and three from 62rem, so at 768px titles no longer break mid-word
  and the eyebrows stay inside their cards. The Filter docs' side example does
  the same, and says why.

## 1.1.2 — 2026-12-07

- Slot HTML is read the way a browser reads it, with parse5, instead of with
  regular expressions that markup could fool into turning text into live
  attributes or tags (GHSA-58v8-gx38-g78j):
  - `Marquee` takes the ids out of its copy only where they are attributes. An
    ` id=` inside another attribute's value used to turn the rest of that value
    into attributes of their own, an event handler among them.
  - `slotContent`, which every component with a slot runs, takes out only real
    comments, and ends each where a browser does (`-->`, `--!>`, `<!-->`, and
    `<?…>`, `</3…>` or `<!x…>` at the next `>`). A `<!--` inside an attribute
    value is text, and stays.
  - `topElements`, which splits `Tabs` and `Slider` slots into panels and
    slides, no longer loses its place at a quote inside an unquoted value. An
    element that a browser would read differently on its own than inside the
    slot is left out, with a warning in the build.
- `parse5` is a dependency of the framework. `npm run check` lets `src/` import
  it without an entry in `trix.allow`, as it does `@portabletext/to-html`.

## 1.1.1 — 2026-12-04

- Astro 7.4.14, up from 7.4.12, with `@astrojs/sitemap` 3.7.7 and Wrangler
  4.171. A new project gets them; a site already built moves with
  `npx @astrojs/upgrade`.
- `Video` passes `astro check` on Astro 7.4.14 and later, whose types accept
  only `"lazy"` or `"eager"` for a video's `loading`.
- `/components`: the sample headline the layouts share is shorter, "Every
  component in its common variants", and sits on two lines at up to 22
  characters wide, about half the container on a desktop, instead of three.
- Each version tag pushed to flowtrix-hub/trix gets a GitHub Release, with
  that version's section of this changelog as its notes
  (`.github/workflows/release.yml`). A tag with no section here fails the
  workflow and makes no Release. 1.0.0 and 1.1.0 have theirs. The workflow
  stays out of sites made with `npm create trix-astro`.

## 1.1.0 — 2026-12-02

- **Themes**: `theme-invert` takes the opposite of the nearest theme around it.
  A `Card theme="invert"` in a dark or brand section inside a light one came
  out dark on dark, because the light theme further out decided. Each block in
  `themes.css` now names its opposite in `--invert` (`dark` in light, `light`
  in dark and brand), and `npm run tokens` turns it into switches the invert
  reads, in custom properties alone, so every browser gets it. A site that
  added its own theme to the old `.theme-x .theme-invert` selectors gives that
  theme an `--invert` line instead.
- A review of every component and page at 320–1440px, light and dark,
  fixed these:
  - **Nav**: the phone menu fits the screen under the bar and scrolls inside
    itself. A NavBanner above the bar used to push its last links off the
    bottom of the screen, out of reach.
  - **Video**: the pause button sits on its own video rather than on the
    nearest positioned ancestor, which could be a whole section away. A
    `desktopOnly` video preloads nothing on phones, where it never shows.
  - **Slider**: letting go of a drag no longer swallows the next click, and
    the markers wrap on a narrow screen instead of running off it.
  - **Filter**: clearing a select, or opening a URL whose value isn't one of
    its options, shows "All" again, not the hidden placeholder.
  - **Form**: after sending, focus moves to the result, or back to the
    button when sending failed, so a screen reader hears what happened.
  - **Col**: a size left unset takes the nearest narrower one that is set,
    as the props' tooltips always said; `xsmall={6}` alone used to jump back
    to full width from 30rem.
  - **ContentWrapper**: in the breakout layout the text keeps to the
    container's edge on screens wider than the main width, and a card with
    no media keeps its one column at full strength.
  - **Marquee**: the hidden copy drops every `id`, so a page has no
    duplicates.
  - **Range**: each one gets an `id` of its own; two with the same label, or
    none, used to share one. The `required` tooltip says it only adds the
    asterisk.
  - **NavLink**: a link to another site is never marked as the current page,
    whatever its path.
  - **Breadcrumbs**: a step with no link of its own has no URL in the
    JSON-LD, instead of the current page's.
  - **BaseHead**: `og:locale` turns every hyphen of a tag into an
    underscore, not only the first.
  - **RichText**: `maxWidth` works; it used to have no effect.
  - A link to a heading scrolls it clear of the sticky nav.
  - Style guide: the brand sample "Over a light background" stays light in
    dark mode, and the ratio drawing no longer reads to axe or Lighthouse
    as a background behind its caption. `/components` has its `h1`.
  - Docs site: on phones the Docs, Components and Style guide links get a
    row under the bar instead of disappearing. Search announces its results
    and its empty state, and groups the results for screen readers; the
    copy button announces "Copied"; the GitHub link is a 28px target; the
    utilities page lists the `span-small-*`, `span-medium-*` and
    `span-large-*` classes.
  - `npm run test:browsers` stops with a reason when Safari is in full
    screen, where it ignores the window size and every phone check would
    run at desktop width.
- **Right to left**: under `dir="rtl"`, `Choice`'s toggle knob and
  `ThemeToggle`'s thumb slide toward the left, `Range`'s handle and value sit
  over the point the slider has reached from the right, `Marquee` scrolls
  toward the right, and in `Tabs` the left arrow key moves to the next tab and
  the right arrow to the previous one, with automatic playback sliding the next
  panel in from the left. Before, each moved as on a left-to-right page. The
  build also stopped lowering `:dir(rtl)` (`astro.config.mjs` → `vite.css`):
  for the `safari15.4` CSS target it became a `:lang()` list that Chrome and
  Firefox reject, so no right-to-left rule, `Accordion`'s arrow and the `Tabs`
  fade included, reached them in a built site. Safari before 16.4, which lacks
  `:dir()`, keeps the left-to-right look. The component test covers each
  component on a right-to-left page.
- **Button**: under `dir="rtl"`, `variant="arrow"` points left for Next and
  right with `direction="back"`, so `Slider`'s and `Tabs`' step buttons point
  the way they move. Before, they pointed as on a left-to-right page.
- A site made with `npm create trix-astro` gets `tests/fixtures/cms/`, so
  `npm run test:cms` passes there, and with it the site's CI. Only
  `tests/fixtures/pages/`, which the framework's own component test builds,
  stays out. The installer test now fails when a test a site keeps is missing
  its fixture, and `trix-new-project`'s list for a hand-made copy also removes
  the publish workflow.
- **Tables**: rows and columns of data (a comparison, a plan's features, a
  timetable, a spec sheet) are a `<table>`, with `<th scope="col">` and
  `<th scope="row">` headers and `<td>` cells, so a screen reader names each
  cell's row and column. `npm run check` now fails on `role="table"`,
  `"rowgroup"`, `"row"`, `"columnheader"`, `"rowheader"` or `"cell"` anywhere
  but a table element, the sign of a table built from `div`s; `grid` and
  `gridcell` stay allowed for interactive widgets. A site with such a table
  fails the check after upgrading until it is rebuilt as a `<table>`.
  `TRIX.md` → Building a page, `trix-build`, `trix-migrate` and the docs'
  Accessibility page say how.
- **Filter**: the page numbers and active-filter tags sit inside their list
  items. `base.css` lifts a list item's opening text style up to its marker,
  which left each page number 6.7px above its item and its number 4px off
  centre, and each tag 4.1px above its item.
- **BaseHead** takes `render`, the prop every other component declares first;
  `render={false}` outputs nothing. The layouts don't pass it, and every page
  builds as before.
- Style guide: a colour ramp's values and notes draw at full strength instead
  of 75% opacity, which took mid-tone swatches below 4.5:1. A copy button's
  name now starts with what it shows (`Copy 500, var(--brand-500)`, not
  `Copy var(--brand-500)`), as WCAG 2.5.3 asks.
- `trix-migrate`: a finished Webflow migration keeps none of `site.webflow.css`,
  `normalize.css` or `webflow.css`. CSS outside a cascade layer outranks every
  layer, so their leftover rules beat Trix's own. Each rule still in use moves
  into a token, `src/styles/base.css` or its component, then the file and its
  `<link>` are deleted. The note `split-css.mjs` writes over shared rules now
  sends them to `src/styles/base.css` instead of leaving them global.
- The docs moved to trix.b2bfolio.workers.dev, and every link follows,
  including the one the installer prints.
- `create-trix-astro` 0.4.1: the help's `--ref` example is `v1.0.0`, a tag that
  exists at flowtrix-hub/trix. 0.4.2 changes nothing in the installer: it is
  the first version published by the new Publish installer workflow, which
  stages each version on npm through trusted publishing, with no npm token
  stored, and puts it live only once a maintainer approves it with 2FA. The
  workflow stays out of sites made with `npm create trix-astro`. Every version
  below 0.4.0 is deprecated on npm.

## 1.0.0 — 2026-11-30

Trix's own code throughout: every component, style, skill and guide
rewritten. Names and output are unchanged, apart from the fixes and the
migrate scripts' output listed below.

Trix now lives at github.com/flowtrix-hub/trix, in a history that starts with
this release. `create-trix-astro` 0.4.0 downloads from there; earlier
versions of the installer pointed at Trix's old home, aditya-flowtrix/trix,
which is now private, and no longer work. For a site made before 1.0.0,
`/trix-upgrade` takes the starting commit from the old home, which needs the
GitHub CLI signed in to an account that can read it.

The rewrite itself changes these:

- A focused **SkipLink** sits at `z-index: 101`, one level above the nav,
  which also takes 100 and comes later in the page.
- Auto **Tabs**: a visitor's Pause holds after focus leaves the block, and
  focus on the play/pause button no longer holds the rotation.
- **Nav** on phones, in a browser that can't anchor the menu to the bar: the
  menu starts below the bar's bottom rule, a border's width lower than before.
- **Slider** adds a top-level `<script>`, such as the one Astro writes after a
  component, to the slide before it.
- The migrate scripts' output. `webflow-scan-export.mjs --json` lists each
  library's pages and each chrome block's pages as arrays, writes a chrome
  block's `variants` as a count, gives each widget `target` path with its
  folder in lowercase, matching `src/components/`, and rewords the `unknown`
  notes and the no-equivalent targets. `BREAKPOINTS` reads `max-width: 479px`
  as `30rem` (480px), where it read `29.9375rem` before. Most report headings
  in the scanner, `split-css.mjs` and `compare-pages.mjs` have new names;
  `webflow.md` → Tools gives them as they are now.

On top of the rewrite, this release ships the fixes and additions below, all
made since 0.9.0.

- The placeholder graphic (`src/assets/shared/graphics/background.svg`)
  follows the color mode as an `<img>` too, not only inlined: light in a
  light section or card, dark in a dark one. Chrome and Firefox
  draw an image in the color scheme of the element it sits in; Safari
  doesn't pass it into images yet, so there it can show the light one in
  dark mode.
- The demo video (`public/video/demo.webm`) loses the grey band baked into
  the bottom of every frame.
- **Overlay** tints toward the theme's background instead of always toward
  black, so the theme's text reads on top: it still darkens in a dark
  section or card, and lightens in a light one. Before, text over an image
  in a light section or cover card was dark on dark. A section or card that
  should stay dark in light mode takes `theme="dark"`, as before.
- **Compare** fills the width of its container, as an image does, instead of
  shrinking to its content at the left.
- `/components`: the hero, the card wrapper and the cover cards follow light
  and dark mode, as the homepage does.
- Style guide: the index's section numbers no longer fade twice, which put
  them below AA in light mode.
- The `/components` page's content is `ComponentGallery`
  (`src/components/content/`), as the style guide's is `StyleGuide`: the page
  itself is the layout and one tag, and renders exactly as before. A site
  that added its own demos to `src/pages/components.astro` keeps them there,
  beside `<ComponentGallery />`.
- Docs: Components in the header opens the components page, as Style guide
  opens the style guide, and the style guide's link goes there too.
- A list item led by a heading or paragraph now shows its bullet or number
  beside the top row of that text. Until now the marker stayed next to the
  leading trim's empty box, one row higher than the words.
- Docs: lists have their bullets and numbers back, paragraphs and code
  inside a list item are spaced instead of overlapping, code blocks in a
  list lose the inline-code border, and an aside's title has room above its
  text.
- Docs homepage: the feature cards show what Trix does now (migration from
  five platforms into collections or a headless CMS, no libraries, launch
  features) and none is a link, and a "Why Trix" table shows where Trix leads
  the other Astro frameworks, with its agent skills listed under it. Its
  "Trix" column heading is in the text color, which passes AA in both modes.

## 0.9.0 — 2026-11-25

Every component follows Chrome's Modern Web Guidance, the style guide is
redesigned for showing clients and public on the docs site, and a migration
can move a site into Sanity, bring a Webflow site's other languages, and
prove the import. Several components change their props or markup; the
Upgrading list at the end says what, and `/trix-upgrade` does it.

- Webflow Localization: `import.ts webflow --locale fr-FR` reads another CMS
  locale (by tag, subdirectory or CMS locale id) into collections of its own,
  `blog-fr-fr` beside `blog`, routed under the locale's subdirectory with
  references inside the locale. `write.ts` puts them beside the primary's
  files, and a headless site reads the same locale at build
  (`cmsLoader({ source: "webflow", locale })`).
- `import.ts --seo-from https://www.old-site.com` fills each item's SEO title,
  description and image from the template page's bindings, learned from a few
  live item pages — the Pages API does not say which field a template binds.
  A title that is the item's name plus the site's stores nothing, since the
  layout makes it; bindings the pages do not agree on are named, to map by
  hand.
- `write.ts` keeps an earlier run's redirects. A second run — another locale,
  another CSV — used to replace the whole redirect block with its own.
- The launch checklists lower the DNS TTL a day before the switch.
- Pages in other languages: `lang` and `alternates` on `BaseLayout` write
  `<html lang>`, `og:locale` and `og:locale:alternate`, and an `hreflang`
  link for each language, the page itself and `x-default`. Every imported
  item keeps its CMS id as `cmsId` — the same in each Webflow locale — so a
  locale's page finds its other languages; `--scaffold` gives a locale's
  page its `lang`.

- The style guide is on the docs site. A new page,
  [Style guide](https://trix.b2bfolio.workers.dev/docs/system/style-guide),
  says why it cannot drift and how a migration proves it, with Typography,
  Colors and Spacing rendered live by the framework's own components; the
  whole page is at
  [/style-guide](https://trix.b2bfolio.workers.dev/style-guide), indexable
  there, and linked from the header and the homepage. Installation's "style
  guide" link pointed at the Figma guide; it now points at the new page.
- `/style-guide`'s sections are components in `src/components/content/`:
  `StyleGuideBrand`, `StyleGuideTypography`, `StyleGuideColors`,
  `StyleGuideSpacing`, `StyleGuideLayout`, `StyleGuideMotion` and
  `StyleGuideIcons`, put together by `StyleGuide`, reading the design system
  through `src/utils/style-guide.ts`. A project's page looks the same and is
  still `noindex`; a project that changed its `style-guide.astro` moves those
  changes into the section they belong to.
- Default tokens that read as placeholders on the public style guide:
  - The eyebrow is its own style instead of a copy of small text: 12 → 14px,
    medium weight, uppercase, `--letter-spacing-wider`, `--line-height-large`.
  - Headings on phones step by about 1.2× each: h1 48 → 44, h2 40 → 36,
    h3 36 → 30, h4 28 → 26, h6 16 → 18 (and 18 → 20 on desktop, so it no
    longer matches body text). Every other desktop size is unchanged.
  - Display on phones is 64 → 48. At 56 or more, "Framework" was wider than
    the homepage's card at 320px and broke mid-word, and a ten-letter word
    like "Components" broke on a plain 320px line. At 48 the homepage heading
    fits its card, and words up to "Infrastructure" fit the line.
  - The dark theme's background is `--neutral-950` instead of pure black. The
    docs' dark code blocks move to `--neutral-900` to stay apart from it.
  - The brand theme's button text is `--white` instead of the section's own
    green, which made the black button look cut out of the section.
  - A project that wants the old values sets them back in its `tokens.css`
    and `themes.css`.
- The homepage hero follows the color mode. In light mode it is a pale brand
  tint with the green glow rising from below and dark text, where it was a
  black card on a white page. `ContentWrapper variant="card"` takes `theme`:
  `dark` by default, or `inherit` to follow the page. The shared
  `background.svg` takes its colors from the tokens when inlined, and draws
  dark as before when used as an `<img>`.
- `Input` takes the `autocomplete` it is given. It wrote its variant's value
  and then the one passed in, and a browser keeps the first, so
  `autocomplete="off"` was ignored.
- The style guide shows `--brand-text` as text on the color the default theme
  puts it on (`--button-background`), not as a second black tile; its samples
  are real sentences instead of Lorem ipsum, with no brand in them; and the
  logo mark fills its card like the logo.
- `/style-guide` at 320px: the 12-column demo hides its numbers below the
  small breakpoint, where a column is narrower than "10"; the columns stay.
  Item labels break after `/` and `=`, so `assets/logo/logo.svg` and
  `weight="regular"` wrap whole instead of splitting a word.
- `/components` uses real sentences instead of Lorem ipsum, as the style
  guide does. The sticky-visual demo's text explains the variant and is
  still long enough to scroll past its visual.
- `StyleGuideGroup`'s `grid` variant is now `tiles`. Its `grid` class also
  matched `Grid`'s, which lost only because of stylesheet order. The rich
  text sample has the space it was missing before "a link".
- `/style-guide` is redesigned to be shown to a client, with everything it
  showed before still on it:
  - It opens on a brand board — the logo, the typeface, the brand color with
    its hex, and the brand ramp — then eight numbered chapters, each with a
    sentence on what it is for. A chapter bar sticks under the nav and marks
    the chapter in view (`scroll-target-group`, with an observer where that
    is missing); it scrolls sideways on a phone.
  - Every token and class name copies on click, with a "Copied" note a
    screen reader hears.
  - Typography shows each family as a specimen, and each text style as a row
    of its sizes, line height, letter spacing and weight beside the sample.
    Color ramps are swatches labelled by step, and bands on a phone. Each
    theme card lists the color its background, surfaces, text, border,
    heading accent and button take. Spacing reads name, value, use and a bar
    drawn to scale. Layout draws the breakpoints as a track, each named by
    the screens it serves (phones, tablets, laptops and desktops), and lists
    the grid's columns, gutter, margin and width. Motion shows each timing
    with a demo, and only moves without reduced motion.
  - Things to try on the page: preview text and a screen width slider over
    the text styles, showing each style's size on a screen that wide; a
    contrast checker for any two palette colors, with the WCAG AA and AAA
    results in plain words; the breakpoint your screen is in, marked as the
    window is resized; Play on each motion card, and Play again on the
    reveal. A motion demo plays when the pointer is on the demo itself, not
    anywhere on its card, so pressing Play shows something.
  - Aspect ratios are one frame that takes each shape in turn, in front of
    the dashed outlines of the others, with a picture inside cropped as
    `object-fit: cover` crops one; under it, the class, what the shape suits
    and its size at 1200px wide. The shapes take turns while the frame is in
    view, until a visitor picks one or presses pause, and start paused for
    reduced motion.
  - Card groups share their row, so a group of three or five has no empty
    column; Case and wrapping is apart from Clamping; Containers show
    `1440px` instead of the formula behind it, and lengths read
    `4px (0.25rem)`.
  - Site icons are shown at their real size: the favicons at 32 × 32, the
    touch icon at 180 × 180, and the sharing image at 1200 × 630 on a row of
    its own, smaller only on a narrower screen.
  - A new chapter, Components, shows the variants: buttons in each emphasis
    and size, disabled, link, arrow, play and close; the eyebrow and tag;
    checkbox, radio, toggle and chip; text, email and search inputs, one in
    its error state, select, range and textarea; the three card variants;
    icon sizes. `StyleGuide`'s `componentsHref` links to the rest.
  - `StyleGuideGroup` has a `caption`, and its `scroll` variant is now
    `cards`. `StyleGuideItem` takes `copy` and `note`; `StyleGuideToken`
    takes `note` and a `step` variant. New parts: `StyleGuideChapter`,
    `StyleGuideIndex`, `StyleGuideCopy`, `StyleGuideComponents`.
    `StyleGuideTitle` is gone. On the docs site, `--style-guide-top` sets
    where the chapter bar sticks.
- Every component now follows Chrome's [Modern Web
  Guidance](https://developer.chrome.com/docs/modern-web-guidance), checked
  rule by rule against its guides:
  - **Color mode needs no script.** `<meta name="color-scheme">` and CSS
    follow the system setting, so there is no white flash and no wrong mode
    with JavaScript off. The script only applies a stored choice and keeps
    tabs in step. Clicking `ThemeToggle` back to the system's own mode
    forgets the choice. A page pinned with `theme` keeps its theme in dark
    mode. `theme-invert` flips at the top of a page too. The toggle shows in
    forced colors and is right before its script runs. The dark theme for a
    dark system is generated into `generated/color-mode.css` by
    `npm run tokens`.
  - **Reduced motion, case by case.** The global rule that cut every
    duration to 0.01ms is gone. Each component switches on its own movement
    inside `prefers-reduced-motion: no-preference` and keeps colour and
    opacity changes.
  - **Accordion:** no heading inside `<summary>`, which screen readers drop;
    the marker sits beside the title; several items can be open at once by
    default.
  - **Tabs:** roles and selection are in the HTML. Tabs have a border
    indicator that survives forced colors and a named tab list (`label`).
    Hidden panels are found by find-in-page (`hidden="until-found"`), and a
    row that scrolls fades at its edges.
  - **Slider:** "Slide N of M" is announced. It's a named carousel of named
    slides. Previous and Next come first in the reading order, and focus
    moves to the other button at an end. It loops by default.
  - **Dropdown and Nav:** a button and a popover. Escape and a click outside
    are the browser's own, and the hand-written listeners and arrow keys are
    gone. The phone menu is a popover. The current page is underlined at
    every width.
  - **Modal:** the page behind it no longer scrolls, without locking `<html>`
    (no layout shift). A click outside closes it only if it began outside.
    Every Modal needs a name; a dev warning says so.
  - **Pause buttons** (Video, Marquee, Slider, Tabs) change their label, not
    `aria-pressed` as well. A background video keeps its pause button.
  - **Forms:**
    - Fields, unchecked boxes and range tracks have 3:1 borders.
    - Errors show after interaction (`:user-invalid`), with an `error`
      message and `aria-invalid` kept in step.
    - The sent and failed messages are announced.
    - A `method="get"` form submits instead of failing.
    - Labels point at their controls with `for`.
    - The toggle Choice is a real switch, and targets are 44px.
    - Range reads out its unit.
    - Email, URL and search fields don't autocorrect.
  - **Filter:** counts are worked out after the results, in slices, so typing
    stays smooth on a long list. The option you're on is never disabled
    under you, and paging focus is visible. Sorting is announced and keeps
    embedded media playing (`moveBefore`).
  - **Media and cards:**
    - `Img` with `fetchPriority="high"` loads eagerly.
    - `Video` loads lazily, takes captions as a `<track>` child, and `auto`
      needs a width and height.
    - Labelled icons are images.
    - Breadcrumbs end in a link to this page.
    - Cards are articles, and their link names the card.
  - **Pages:**
    - Pages prerender on hover through speculation rules, and prefetch
      elsewhere.
    - `<meta name="text-scale">` follows the system text size.
    - Paragraphs stop at 60 characters a line.
- Moving into Sanity is built in. `node scripts/cms/convert.ts sanity`
  turns the imported CMS into the NDJSON `sanity datasets import` takes and
  the Studio schema those documents need: IDs from the source's, so every run
  updates instead of duplicating; a stable `_key` on every array item; every
  image and file uploaded with its alt text; references to drafts weak until
  they are published; rich text as Portable Text with a rule for every
  Webflow pattern — image figures with their captions and links, embeds with
  their scripts, videos, tables, code, internal links — and a count that
  fails the run if one is lost. Styling Portable Text has no place for (a
  class or an inline style on text) is listed, so the owner gives it a rule
  or lets it go. `write.ts --headless --sanity <project>/<dataset>` then
  points the site at the dataset through `cmsLoader({ source: "sanity" })`,
  which reads the documents back into the shape files mode writes, so no
  page changes. New dependencies: `@portabletext/to-html` for the build;
  `@portabletext/html`, `@portabletext/schema` and `jsdom`, for the
  converter only, as dev dependencies.
- `convert.ts sanity --check <project>/<dataset>` proves an import: it reads
  the dataset back as the build does and compares it with the source, item
  by item — every published item there and nothing extra, titles and SEO
  the same, every field that had a value still has one, every rich-text
  image arrived, nothing left on Webflow's CDN. It also warns, without
  failing, about what the source lacked too — items with no SEO description,
  images with no alt text — to fill in before launch. The comparison
  (`scripts/cms/compare.ts`) works for any CMS with a reader.
- A new docs page,
  [Headless CMS](https://trix.b2bfolio.workers.dev/docs/guides/headless-cms):
  files, Webflow-headless or a new CMS; the Sanity move step by step; what
  each check proves; other CMSs and EmDash.
- `/trix-cms` moves a site into a new headless CMS — Sanity, EmDash,
  Storyblok, Contentful, Payload, Strapi, ButterCMS, BCMS — with Sanity built
  in. Every other CMS is the same two adapters around the common shape, and
  the reference says what each one's are. The import stays `import.ts`; the
  new reference covers the rest: reviewing Webflow's model before copying
  it, IDs derived from Webflow's so every run updates instead of
  duplicating, keyed arrays, assets uploaded with their alt text, rich text
  converted with a rule for each Webflow pattern (a pattern without one is
  dropped silently), staging before production, the content freeze and
  cutover. It notes where Sanity's own Webflow course has
  gone out of date.
- `PROJECT.md` records which CMS a migration moved into and its content
  freeze date.
- The Webflow CMS reference no longer implies `import.ts` reads every
  locale: it reads the primary one, and says how to bring the others.
- **Upgrading** (`/trix-upgrade` does it):
  - `AccordionItem` loses `headingTag`.
  - `Accordion` `single` and `Slider` `loop` change their defaults.
  - `ThemeToggle` takes `darkLabel` and `lightLabel` instead of `label`.
  - CSS keyed on `[data-mode="dark"]` must also handle the system media
    query.
  - Dropdown is styled through `.dropdown_toggle[aria-expanded="true"]` and
    `.dropdown_content:popover-open`, no longer `[open]` or `summary`.
  - Input, Select and Textarea roots are a `div`.
  - `.form_note-sent` and `.form_note-failed` are gone.
  - `.breadcrumbs_current` is gone.
  - Play buttons use `data-playing`.
  - `Card` takes `imageLoading` and `imageFetchPriority`.
  - `StyleGuideGroup` `variant="grid"` is `variant="tiles"`, and
    `variant="scroll"` is `variant="cards"`.
  - `StyleGuideTitle` is gone: a chapter heading is `StyleGuideChapter`.
  - A paragraph that should run wider takes `maxWidth` or
    `.max-width-none`.

## 0.8.0 — 2026-11-24

A `Filter` that filters, sorts and pages any list, a check that keeps every
behaviour Trix's own code, and light and dark mode on by default.
A site already built keeps its color mode. Once upgraded, `npm run check`
fails on any library its components import, until the library is rebuilt or
allowed in `package.json` → `trix.allow` with the reason.

- Light and dark mode with a switch, on by default: `COLOR_MODE` in
  `src/consts.ts` is now `auto`, so a new project follows the visitor's system
  setting and shows `ThemeToggle` in the nav. Set `light` or `dark` for a site
  designed in one mode. A site already built keeps the mode it set.
- The home, Style Guide and Components pages no longer pin the dark theme, so
  the switch changes them. A page given a `theme` through the layout keeps it
  whatever the switch says — the layout's `theme` prop now says so.
- The docs have a [Variants](https://trix.b2bfolio.workers.dev/docs/system/variants)
  page: what a variant is, picking one, props that belong to one, adding one,
  and every component's variants in a table read from the source.
- Behaviour is Trix's own code, never a library. `TRIX.md` → Behaviour: our
  own code sets the order — HTML, then CSS, then the build, then the
  component's own script — and what a script must do to ship. `npm run check`
  now fails on a package imported in `src/` that Trix doesn't use and
  `package.json` → `trix.allow` doesn't name, a `<script src>` from another
  site, or a Finsweet `fs-` attribute; `npm run test:conventions` proves it.
  `/trix-migrate` rebuilds Swiper, GSAP, Lenis, jQuery and Finsweet Attributes
  instead of installing them, with a map for each, and the docs have an
  [Our own code](https://trix.b2bfolio.workers.dev/docs/system/own-code) page.
- `Filter`, `FilterField` and `FilterItem` (`interactive/`): filter, search,
  sort and page any list — a content collection or items written by hand —
  with no library. Checkbox, radio, select, search, number and date range
  and sort controls; ten operators, matching any or all within a field and
  across fields; search that forgives a typo and marks what it found; counts
  beside each option, and options that would leave nothing shown, disabled
  or hidden; a live count, a tag per choice, clear one or all, an empty state;
  load more, infinite or numbered pages; the choice in the URL.
  `/trix-migrate` rebuilds a source site's list filtering with it. The docs
  have a [Filter](https://trix.b2bfolio.workers.dev/docs/components/filter)
  page.
- `Choice` takes content after its label, like a count.
- `/trix-consent` asks first whether the site needs cookie consent at all, and
  which tool. c15t stays the default; a platform the client requires
  (Cookiebot, OneTrust, Usercentrics) loads in `BaseHead`, its host allowed in
  `package.json` → `trix.allow`.

## 0.7.0 — 2026-11-17

Astro 7.4 and Node 22.23.4, CI that checks a push in about 2 minutes and
tests the browsers every week, and a framework that follows Astro's releases
on its own. Nothing in a site already built changes until it is upgraded.

- Astro 7.4.12, up from 7.3.8, with `@astrojs/sitemap` 3.7.5 and
  `@astrojs/check` 0.9.12. A new project gets them; a site already built moves
  with `npx @astrojs/upgrade`.
- Trix needs Node 22.23.4 or newer, up from 22.19 — Astro 7.4 requires it.
  `npm create trix-astro` says so before it installs anything on an older
  Node.
- Wrangler 4.164, and the dependencies `npm audit` flagged, are updated.
  Prettier 3.10, Playwright 1.65 and axe-core 4.14.1 run the checks.
- CI is fast on every push: **Check, build and test** — formatting,
  conventions, types, the unit tests, the build and the SEO audit — in about
  2 minutes, down from 7. The browsers, Chromium, Firefox, WebKit and real
  Safari, run every Monday and by hand (Actions → CI → Run workflow) instead
  of on every push. The dependency audit only warns on a push, since an
  advisory arrives on its own schedule; the Monday run still fails on one. CI
  reads the Node version from `package.json` → `engines`, so the floor is
  written once. `/trix-upgrade` now carries the tooling — `scripts/`,
  `tests/` and this workflow — and moves `engines.node` with Astro, so a
  project picks all of it up.
- `npm run test:browsers` gives each page 2 minutes. A page that stalls fails
  with the step it stopped after and the run goes on, instead of holding CI
  until the job's 25-minute limit.
- The framework follows Astro on its own: every morning **Update Astro**
  installs the newest Astro, its integrations and Wrangler, raises the Node
  floor to what they need, applies npm audit's safe fixes, checks the result
  and opens a pull request that merges itself once CI passes; a new major
  version waits for a person. It replaces Dependabot, which never moved the
  Node floor, so Astro 7.4's updates failed for a month. It stays out of new
  projects.

## 0.6.0 — 2026-10-19

Three rules for building on Trix: each page's images, graphics and logos go
in a folder of their own, the style guide and components pages stay evenly
spaced, and a background video has no play/pause button unless the owner asks
for one. Nothing in a site already built changes.

- A page's images, graphics and logos are filed in its own folder,
  `src/assets/pages/<page>/images/`, `graphics/` and `logos/` (`home` for
  `/`), and what more than one page uses in `src/assets/shared/` — no longer
  one folder for the whole site. Files are named for what they show, and each
  image gets its alt text as it is placed. `TRIX.md` → Assets has the rules;
  the build, migrate, Figma import and SEO skills follow them, and the docs'
  Project structure page shows the folders. Trix's own background graphic
  moves to `src/assets/shared/graphics/background.svg`, since the home and
  components pages both use it. A site already built keeps its files where
  they are until someone moves them, imports included.
- `/style-guide` and `/components` must look finished in every project:
  evenly spaced, nothing touching. A project that changes a component's
  default — a `Section` with no container gap — or sets its text margins to
  `0rem` left blocks on them flush against each other. `TRIX.md` → The style
  guide and components pages says what to check and how to fix it, and the
  style guide, design system and new project skills check both pages before
  they finish.
- A background video — `Video` in `Section`'s `background` slot — gets no
  play/pause button by default (`pauseButton={false}`). The owner is asked
  whether they want one, and the answer is recorded in `PROJECT.md`. A video
  in the content keeps its button.

## 0.5.0 — 2026-10-16

Trix works under Astro's `<ClientRouter />` and in any language, new projects
start from a release, and a Content Security Policy is one switch away. One
change to check: a form field labelled with accents gets a new name — see
below.

- Trix works with Astro's `<ClientRouter />` (view transitions). Every
  component with a script set itself up once, at load: after the router
  swapped in the next page, tabs, sliders, the phone menu, modals and
  dropdowns did nothing, revealed content stayed hidden, a stale listener
  threw on every click, and the auto color mode fell back to light. Each now
  sets up through `mount` (`src/utils/mount.ts`) on every page the router
  brings in, and stops its listeners, observers and timers when its page
  leaves. Component scripts load as small modules, cached from page to page,
  rather than inline.
- Tabs links work in any script. The URL names a tab by its text —
  `?tab=料金` — and one with no text, an icon alone, by its position. A label
  with no Latin letters used to give an empty name, which matched a URL
  without one: the page opened scrolled to that Tabs, its rotation stopped.
  Each Tabs without an `id` keeps its own place in the URL (`tab`, `tab-2`,
  …), and Home and End select the first and last tab.
- Form fields labelled in any script keep their name. A label with no Latin
  letters gave `name=""`, and the browser left the field out of every
  submission. Names from accented labels change with it: "Téléphone" is now
  `téléphone`, not `t-l-phone`.
- `Form` renders without a `name` — it rendered nothing, silently — and
  `astro dev` warns when it has no `action`, since it then sends nothing.
- `create-trix-astro` 0.3.0 copies the latest release, not `main`: a new
  project starts from a version that was released, and its stamp matches its
  `trix.version`. `--ref` copies another tag, branch or commit. The stamp's
  commit is read from the download itself, so it no longer goes missing when
  GitHub's API is rate-limited; when the API can't name the latest release,
  the installer copies `main` and says so. Unknown options are refused rather
  than ignored, and `--ref v0.4.0` no longer reads as the folder name.
- A component inside a `Marquee` binds once. The Marquee repeats its
  content, scripts included, and an inline script ran once per copy: a
  `Video`'s pause button paused and resumed on the same click.
- `CSP` in `src/consts.ts` puts every page under a Content Security Policy:
  scripts and stylesheets only from the site, Astro's inline ones by their
  hash, and the style attributes components set for their props. It is off
  by default, since a tag manager, analytics or a chat widget is blocked
  until its origin is listed in `astro.config.mjs`, and Astro's
  `<ClientRouter />` doesn't support it. The Deploying guide has the steps.
- Pages are HTTPS-only: `public/_headers` sends `Strict-Transport-Security`
  for a year, leaving subdomains alone.
- A project's CI fails while `SITE_URL` is still the placeholder, which
  points every canonical, the sitemap and the social images at example.com:
  its SEO audit runs with `--production`. The framework's CI also runs every
  component script in a scratch site, under ClientRouter and under the
  policy.
- A `Marquee` of text alone moves. It holds no elements to count, so its
  duration came to zero and the strip stood still; it now moves at one
  item's pace.
- Links prefetch the next page on hover or focus, as `astro.config.mjs` said
  they did. `prefetch: true` alone only prefetches links marked
  `data-astro-prefetch`, so nothing was prefetched; it is now
  `prefetchAll`, on the docs site too. A link opts out with
  `data-astro-prefetch="false"`.
- A new project keeps local secrets out of git: `.gitignore` covers Vite's
  `.env.local` and `.env.*.local`, and Wrangler's `.dev.vars`.
- The trix-consent backend caps saves at 20 a minute per address.
  `trustedOrigins` only stops browsers: a script could post choices from
  anywhere, and consent records are never deleted. The Worker checks
  Cloudflare's rate limiter, bound as `SAVES` in its `wrangler.jsonc`,
  before a save reaches the database, and answers 429 past the limit. A
  backend already deployed needs the template's `ratelimits` block and the
  check in `src/index.ts`.
- The trix-consent banner keeps working under `<ClientRouter />`. It bound
  itself to the first page's banner and settings panel, so after one swap
  the banner was gone before the visitor chose, Cookie settings stayed
  hidden, and the panel saved nothing. Both now persist across swaps, and
  the banner renders again after each. A project with the banner already in
  place needs the template's two `transition:persist` lines and its
  `astro:after-swap` listener.

- Cloudflare's pull-request previews build again. Workers Builds runs
  `wrangler preview` for every branch but the production one, and it refuses
  a config without a `previews` block. The docs site's `wrangler.jsonc` has
  one now, and `create-trix-astro` 0.2.3 writes one into every new project.

## 0.4.0 — 2026-10-15

Trix is Flowtrix's alone, with cookie consent, a before/after `Compare`, and
a Figma import that asks what moves. One breaking change: a hand-written
section's background now goes in `.section_background` — see below.

### Trix is Flowtrix's own

The docs, skills and installer describe Trix alone.

- `/trix-upgrade` upgrades projects only. `package.json` → `trix.basedOn` is
  gone, and the 0.2 → 0.3 token rename script is now
  `rename-scale-names.mjs`.
- The migration skills name Webflow sites by their class system — a `u-`
  utility system, a `cc-` combo-class system, Client-First — and the
  inventory's _Built with_ line follows.
- The demo video on `/components` and in the Video docs is Trix's own
  (`public/video/demo.webm`, 40 KB), no longer loaded from a third-party
  server.
- `THIRD-PARTY-NOTICES.md` keeps only the license notices that copies must
  carry.
- `create-trix-astro` 0.2.2: its npm page now describes Trix alone and names
  Flowtrix as the author. Nothing changes in what it installs.

### Cookie consent

`/trix-consent` adds cookie consent to a site:

- It asks where the visitors are, where consent is recorded, what the site
  loads and how the banner looks.
- It builds a banner and settings panel from Trix components on
  [c15t](https://c15t.com) v3, headless, with every tracker held until its
  category is allowed.
- Self-hosting it scaffolds `consent-api/`, a Cloudflare Worker on Postgres,
  and sets it up end to end.
- `verify.ts` proves the gating, fairness and accessibility in a browser, and
  `live-check.ts` proves a deployed backend.

Nothing is added to a project that doesn't run it. `npm run test:consent`
keeps the templates working in CI (framework only).

### From importing a homepage from Figma

Building one client page from a Figma file found places where Trix failed
silently — the page passed `npm run check` and still rendered wrong — and
options designs ask for that the components lacked. Nothing here carries the
client's look: no colours, fonts or sizes changed.

**A section's background is opt-in (breaking for hand-written sections).**
Every child of a `.section` that was not the `.container` used to become an
absolute, full-size background — a band or header added to a project's own
section vanished behind the content. Now only the `background` slot is: the
`Section` component wraps it in `.section_background`, which is also its own
stacking layer, so an overlay's `z-index` stays behind the content. Pages
built with `Section` change nothing. A section written by hand puts its
background in `<div class="section_background">`.

Fixed:

- `NavLink` no longer marks a `#` link as the current page — every
  placeholder link in a new nav rendered underlined.
- A `Text style` heading with words after the name, like
  `/* Text style — eyebrow (note) */`, dropped the style without a word;
  `npm run tokens` now fails and says how to write it. A note on the next
  line is fine.

Added:

- `Button size`: `small`, `main`, `large`, from four `--button-small-*` and
  `--button-large-*` padding tokens. The default look is unchanged.
- `Slider controls="top"` sets the arrows above the slides, beside a new
  `header` slot; `markers={false}` keeps the arrows and drops the dots.
- `ContentWrapper distribute` spreads a stack over a tall column — heading at
  the top, text at the foot — which a `justify-content` class could not do.
- `.color-text-2` and `.background-3`, the utilities `--text-2` and
  `--background-3` were missing.
- `scripts/measure/sections.ts` measures a built page section by section
  against the design's heights, flags sideways scrolling and screenshots each
  section. `/trix-import-figma` now builds and checks one section at a time,
  takes every value from the design context (never the screenshot), and says
  up front when the file has no mobile frame.
- `/trix-import-figma` asks what moves. A frame can't show a logo marquee from
  a still row, so the import built one static without a word. Its new
  `patterns.mjs` reads the frame's metadata for likely marquees, sliders,
  before/after handles, accordions, pagination dots and hidden second
  states. The skill puts each to the user as a question, with the evidence
  and a suggestion, and always asks whether anything else moves. Unattended,
  it builds the suggestion and logs it. Skill 1.2.0.
- `Compare`: two versions of one thing, one over the other, with a divider
  the visitor drags — the before/after the import kept finding and had
  nothing to build with. The divider is a native range input, so keyboard,
  touch and screen readers come with it.

### CI for private repositories

Projects run in private repositories, where GitHub bills Actions by the
minute. The workflow now spends about 5 minutes a push on a small site, from
about 14:

- One job installs and builds once, then tests the three engines every
  browser is built on — Chromium, Firefox and WebKit. Edge and Brave are
  Chromium, so their jobs went: they never found what Chrome didn't.
  `npm run test:browsers` still tests them locally.
- `--sample N` tests at most N pages per section (`/blog/…`); CI uses 5, so
  a site of hundreds of CMS pages costs little more than one of dozens. Every
  top-level page is always tested, and the report lists what was left out.
- The SEO audit reads three pages at a time — a third of the time — and
  still reads every page.
- The weekly run audits dependencies and tries the newest Astro; it no longer
  re-runs the browsers on code already tested. "Astro latest" runs weekly
  and by hand, not on every push. Safari waits for the checks to pass.
- Repository variables: `TRIX_BROWSERS`, `TRIX_PAGE_SAMPLE`, `TRIX_SAFARI`.
  Testing → _A private repository's minutes_ has the budget.

## 0.3.0 — 2026-10-15

From building a client design on Trix. The defaults keep their look; every design brings its own type, colours and components, so
the framework now follows what a project adds to `tokens.css` instead of a
fixed set of names.

### More components and options

Each built the Trix way (typed props in the library's order and wording, CSS
in the component, a script only on pages that use it):

- `Video autoplay` downloads nothing until the video scrolls into view, plays
  only while it is on screen and pauses when it leaves; `desktopOnly` keeps
  it off phones and tablets (poster only, nothing downloaded).
- `Slider`: `loop` wraps the arrows; `playback="auto"` — the name `Tabs`
  uses — moves a slide every six seconds with a pause button, holding
  while focused, off screen or for reduced motion.
- `Marquee pauseOnHover`, beside the pause button.
- `Modal openOnLoad` and `cooldownDays`, for a newsletter or announcement.
- `NavBanner`: a one-line announcement above the nav, in the brand theme.
- `Dropdown variant="mega"`: the nav's full width from `medium` up.
- `GridOverlay`'s root is `grid-overlay_wrap`, as every root is named.

Left out on purpose: the slider's fade (`Tabs playback="auto"` is the
rotating panel), a vertical marquee, and a tabs-to-dropdown menu on phones.

### New names for the scales (breaking for 0.2 projects)

The scales were renamed so the names run evenly: `--space-4` became
`--space-3`, and the others follow. Nothing looks different — every page renders to the same pixels.

| 0.2                                        | 0.3                               |
| ------------------------------------------ | --------------------------------- |
| `--space-2…12`                             | `--space-1…11`                    |
| `--space-1` (4px, unused)                  | removed                           |
| `--line-height-xsmall` / `-small`          | `--line-height-small` / `-medium` |
| `--line-height-medium` (1.2, unused)       | removed                           |
| `--letter-spacing-tighter`                 | `--letter-spacing-tight`          |
| `--letter-spacing-tight` (-0.02em, unused) | removed                           |
| `--radius-medium`                          | `--radius-main`                   |

Utilities (`gap-N`, `padding-*-N`, `margin-*-N`, `radius-main`), the
`SpaceStep` type, `Section`'s default `gap` (`"8"`) and the Figma
variables follow. `/trix-upgrade` renames a 0.2 site in one pass with
`rename-scale-names.mjs`. The `62rem` breakpoint stays (Webflow's 992px).

### Tokens

- Text styles are opt-in: each `/* Text style — name */` group, and nothing
  else. Before, any group with a `*-font-family` token became one — adding
  `--button-font-family` created `.text-style-button`, a `TextStyle` value, a
  Figma text style and a docs row, silently. A Text style group without its
  `--name-font-family` fails.
- Any number of font families: every `--<word>-family` token is exported to
  Figma as `font/family/*`, so a text style set in a third font (a mono label)
  keeps its family in Figma instead of losing it. `scripts/fonts.ts --write`
  writes `--<family>-trim-*` for each family in a different font, not only
  `secondary`.
- Component groups keep multi-word names in Figma: `/* Components —
content-wrapper */` exports `--content-wrapper-gap` as `content-wrapper.gap`,
  not `content.wrapper-gap`.
- Names that collide in Figma fail instead of overwriting: `--grey` next to
  `--grey-10` would make `color.grey` both a value and a group.
- Contrast is checked for every `--X-text…` / `--X-background…` role pair a
  theme defines, so a project's new component roles are covered without
  editing `conventions.ts`.
- `npm run test:tokens` covers the above.

### Components

- `Button` with an icon: write an `Icon` into the label, before or after the
  text — it now stays on the text's line instead of breaking it.
  No new prop.
- `Button`: the label's font, size, tracking and case come from
  `--button-label-family`, `--button-label-size`,
  `--button-label-letter-spacing` and `--button-label-text-transform`
  (default `inherit`, as before); `arrow`, `play` and `close` round to
  `--button-icon-radius` (default `var(--radius-round)`).
- `Eyebrow`: set in the `eyebrow` text style (was `text-small`, which ignored
  the eyebrow tokens). The style's defaults are now `text-small`'s, so an
  eyebrow looks as it did until a design changes that group.
  `variant="tag"` reads the `--tag-background` and `--tag-text` theme
  roles and `--tag-radius`.
- `Dropdown variant="menu"`: opens in the flow of a mobile menu, floats from
  `medium` up. `Nav` no longer clips a dropdown's panel on desktop; the Nav and
  Dropdown docs show one in a nav. The template's Nav keeps plain links.

### Fixed — found in a page-by-page audit

- A `COLOR_MODE: "light"` (or `"dark"`) site turned dark (or light)
  mid-visit when the visitor's OS switched theme: `ThemeToggle`'s script
  shipped and listened whatever the mode. It now compiles away unless the
  mode is `"auto"` — one script fewer on every page of a light or dark site.
- A `Video` with its pause button lost `ContentWrapper`'s visual frame
  (ratio and rounded corners) where it was the page's first video: the
  component's script lands beside it and wasn't on the frame's list.

### Figma import (`/trix-import-figma`, `/trix-design-system`)

- `convert.mjs --fresh` for a new project: the design's type scale and
  palette replace Trix's. Type rows match text styles by name (H1 → `h1`),
  never by size — before, a design's 62px H1 landed on stock `--h2` — and print
  as whole `Text style` groups with family, weight, line height, tracking and
  case; the colours print as ramps. Without it, a design _change_ still snaps
  each value to the nearest token.
- `convert.mjs --from-figma <export>` reads Figma's own variables export (one
  DTCG file per mode) into the inventory: Desktop/Mobile modes paired,
  aliases resolved, theme colours and fonts listed apart. The path for an
  agent without the Figma MCP.
- One rule for mobile values, in both skills: a Mobile value of `0`, empty or
  missing was not drawn. Its min is derived from the token it replaces,
  listed under `GUESSED`, and asked about — or, unattended, written and logged.
  The two skills used to give opposite rules.
- _Working unattended_: the decisions an agent may take alone, and where each
  is logged; fonts get the same section.
- Token names are kebab-case from the Figma label (`Plum-400 (Violet)` →
  `--plum-400`, `r_12` → `--radius-r-12`), not copied raw; `--grey` beside
  `--grey-10` is flagged.
- Text styles are read from `tokens.css` (`text-xlarge`, `text-xsmall`,
  `eyebrow` were missed); un-numbered swatches (`--plum-dark`) are matched.
- `/trix-design-system` asks whether the site is light, dark or the visitor's
  choice (`COLOR_MODE`).
- `npm run test:import-figma`.

### Testing

- `npm run test:browsers` reports a link to a page that isn't built once,
  with the page linking to it, instead of failing every check on the 404 page
  at every width (18 broken links had become ~70 failures that buried the
  real ones). A Playwright browser that doesn't match `playwright-core`
  says `npx playwright-core install <browser>`.
- CI runs `npm run test:tokens` and `npm run test:import-figma`, in Trix and
  in every project; both read the project's own `tokens.css`.
- `npm run test:browsers` refuses a `dist/` older than `src/`, `public/` or
  `astro.config.mjs`, instead of testing a build of code that is gone.

### Housekeeping

- `npx astro dev --background` in `AGENTS.md` and the skills — `astro` alone
  is not on an agent's PATH.
- A new project's first `npm run check` no longer shows a hint (an unused
  import in `scripts/cms/write.ts`).
- Changing fonts says to remove the `latin` / `latinExt` ranges in
  `astro.config.mjs` once no family uses them.

## 0.2.0 — 2026-10-14

The layout grid and more components, built the Trix way: typed components,
CSS in `@layer components`, values from tokens. Plus the
SEO phase, fonts from any source and the design-change skill.

### Layout grid

- `Row` and `Col`: the 12-column grid. `span` sets the desktop span and
  tablet and mobile stack automatically (mobile-first);
  `xsmall`–`large` set exact spans; `offset` (0–11 or `center`) and `order`
  (`first`, `last`) apply on desktop and work anywhere in a row. Built on CSS
  Grid with the gutter as `gap`, so a column's box is its content and the
  columns are exactly the designer's.
- `--grid-columns: 12` token; the layout grid per frame (margin, gutter,
  column, content width) in `docs/tokens.md`, on `/style-guide` and as the
  `grid.columns` Figma variable.
- `GridOverlay`: Shift+G draws the layout grid over any page in development
  (or wherever `gridOverlay` is set), remembered across pages.
- Verified in Chrome: every column of every style-guide example lands on the
  grid lines at 15 widths from 320 to 1920 (531 checks).

### Motion

- `animate` on `Section`, `Row`, `Col` and `Grid`: children fade up one after
  another the first time they scroll into view. `--reveal-duration`,
  `--reveal-ease`, `--reveal-distance`, `--reveal-stagger`. Hidden only on
  screen with scripting on and motion allowed — reduced motion, print and
  no-JS visitors see the content at once. Runs as a CSS animation, so it never
  overrides a component's own transitions.

### Elements

- `<hr>` styled as a theme-colored rule; rich-text tables (borders, padding,
  sideways scroll when wide).
- Link prefetch on hover and focus.
- `Video`: autoplaying videos get a pause button (WCAG 2.2.2), which starts
  paused for visitors who prefer reduced motion; `pauseButton={false}` for a
  clip of five seconds or less; `pausePosition` puts it in any of nine
  places (corners, edges, center). Allowed inside `ContentWrapper` visuals.
- `Spacer`: space from the scale at one spot. In a
  Section it takes the container's gap back on both sides, so the blocks
  either side are exactly `size` apart — more or less than the gap; in a Col
  it adds `size`. Space around a section is still `Section` padding.

### Fonts and design changes

- `trix-design-system` skill: change fonts, text styles, colors, themes,
  spacing or the grid from a Figma style guide (Trix-named variables map
  directly) or from the owner's answers to one round of questions.
- Fonts from anywhere: uploaded files, or Google, Adobe, Fontshare, Bunny,
  Fontsource or npm through Astro's providers — downloaded at build and
  served from the site. `BaseHead` loads every configured family and
  preloads the first; no per-font edits.
- `scripts/fonts.ts` measures each family's leading trim from the metrics
  the browser uses, writes it, and gives a different heading font its own
  trim tokens.
- Inter's trim corrected from 0.4em / 0.38em to the measured
  0.364em / 0.364em: text boxes now run exactly cap height to baseline, as
  Figma's vertical trim does (an h1 was about 4px taller than its text).

### SEO

- `trix-seo` skill: per-page metadata, structured data, audit, migration
  parity, launch handoff.
- `src/utils/schema.ts`: Organization, WebSite, BreadcrumbList, Article,
  FAQPage, LocalBusiness and Product builders; `JsonLd` component; `schema`
  on `BaseLayout`. The home page carries Organization and WebSite.
- `Breadcrumbs`: an accessible trail that emits its BreadcrumbList.
- `scripts/seo/audit.ts` (`npm run seo`, in CI): crawls the build or a live
  site in Chrome and checks status, title, description, canonical, `lang`,
  h1 and heading order, alt text, Open Graph, structured data, broken links,
  sitemap and robots.txt, layout shift and largest paint.
- `scripts/seo/parity.ts`: every indexable URL of the old site checked on the
  new one, through live or CSV redirects — lost, changed or same.
- `og:locale` and the page `lang` come from `SITE_LOCALE`; `SITE_SOCIALS`
  feeds the Organization's profiles. The demo links to a non-existent
  `/about` (found by the audit) now point at real pages.

### CMS

- `trix-cms` skill and `scripts/cms/`: any CMS into typed content
  collections. Importers for Webflow (Data API v2, the MCP connector's
  export, or CSV), WordPress (REST API: post types, taxonomies, ACF, Yoast,
  drafts with an application password), and CSV (Framer, Wix, Airtable,
  Notion, spreadsheets — column types read from the values); any other CMS
  through the common JSON shape.
- `write.ts`: one Markdown file per item (exact JSON frontmatter, rich text
  kept as HTML so Markdown changes nothing), zod schemas with `reference()`,
  enums and `image()`, every image and file downloaded from the CMS's own
  hosts (`--host` for the old domain's PDFs), platform markup stripped,
  internal links moved to new paths, 301s for changed URLs, page scaffolds,
  heading demotion, re-runs that remove deleted items.
- Headless: `cmsLoader` reads Webflow or WordPress at build with the same
  importers; `write.ts --headless` generates it and authorises the CMS's
  image host.
- `verify.ts`: item counts, schemas (`astro sync`), nothing left on the old
  CMS or site, a page per item. `npm run test:cms` (in CI) covers every
  field type and the pipeline on a fixture.
- Tested on real data: a client's Webflow CMS (8 collections, every field
  type, drafts, circular references) and a public WordPress site (posts,
  22 categories, 269 tags, Jetpack images, dated permalinks → 301s), as
  files and headless; and Framer-style CSVs with quoted newlines.

### Browsers

- `npm run test:browsers` (`tests/browsers.ts`): every page crawled from
  `/`, at phone, tablet and desktop widths, in every browser on the
  machine — Chrome, Chromium, Edge, Brave, Firefox, WebKit, and real
  Safari through safaridriver — for script errors, failed requests,
  sideways scroll, unique ids, sized images and WCAG 2.2 AA, and every
  component on the page driven by mouse and keyboard.
- CI runs it once per browser: Chrome, Edge, Brave, Firefox and WebKit on
  Linux, Safari on macOS.

### Flowtrix brand

- The palette is Flowtrix's: brand green `#0fd375` (`--brand-300`, the
  buttons and the brand theme) on an OKLCH scale that keeps its hue at every
  step — `--brand-600` is the green for text on white — with true neutral
  greys, black and white. Light theme: white page, black text. Dark theme:
  black page, white text. Every pair passes the contrast check.
- The favicon, app icon, social image and placeholder background are redrawn
  in green, black and white.
- The website's hero has a moving, grainy glow in the brand green — its own
  WebGL shader, with a CSS fallback and a still frame for reduced motion.

### Full-bleed without the scrollbar

- `Section` is a size container, and ContentWrapper's `breakout` and the
  Slider's bleed size themselves with `100cqw` — the section's real width —
  instead of `100vw`, which also counts a visible scrollbar and overflowed by
  it on Windows and on Macs without a trackpad (found by the real-Safari CI
  job). The browser test now shows Chromium's scrollbars, so CI on Linux
  catches it too.

### Documentation site

- `site/` — the framework's docs, built with Trix itself and rendering the
  components in `src/` directly: Start here, The system (cascade, tokens,
  fluid sizing, theming, typography and fonts, layout, components, utilities
  or props, motion, accessibility), a page per component, Classes, and Guides
  (agent skills; designers and Figma; migrating a site;
  moving a CMS; SEO; testing; deploying; upgrading).
- Live examples: a fence marked `astro live` renders the component and shows
  its code. Props tables are read from each component's source with
  `scripts/props.ts` (shared with `/trix-audit-props`); the utility and
  pattern lists, the token reference and the skills list are read at build.
- Search (⌘K, Ctrl+K or `/`) from a static index of every page and section;
  light and dark mode; a sidebar that is a drawer on phones.
- `npm run docs:dev`, `docs:build`, `docs:preview`, `docs:deploy`. The
  repository's `wrangler.jsonc` now deploys the website — the `trix` Worker,
  [trix.b2bfolio.workers.dev](https://trix.b2bfolio.workers.dev) — and
  Cloudflare builds it on every push (`npm run docs:build`, then
  `npx wrangler deploy`). Projects get their own config from the installer.
  CI type-checks, builds and audits it.
- Across all 64 pages: SEO audit clean; 1453/1453 browser checks in Chrome,
  WebKit and Brave.

### Installer

- `npm create trix-astro@latest my-site` — `packages/create-trix-astro`,
  It downloads Trix at one exact commit, leaves
  out the framework's own parts (`site/`, `packages/`, the dependency bots,
  its installer test), names the project after its folder, stamps `package.json` → `trix`
  with `version`, `commit` and `created`, writes the project's own README and
  `wrangler.jsonc`, and installs with the package manager that ran it.
- `npm run test:create` (in CI): the installer on an archive of the commit,
  as GitHub serves it.
- Projects keep `.github/workflows/ci.yml`: one workflow for the framework
  and every project, its docs-site and installer steps running only where
  those exist. Real Safari runs on public repositories; a private project,
  where GitHub bills macOS at ten times Linux, relies on WebKit unless its
  `TRIX_SAFARI` variable is `on`.
- `.wrangler/` (local Cloudflare state) is no longer tracked.

### Found while building the docs

- The `hidden` attribute did not hide a paragraph or heading: the leading
  trim's `display: flow-root` overrode it. `base.css` now makes `hidden` win.
- The local test server answered `/blog` with `blog/index.html` when a
  `blog/` folder existed, so a site with a list page and its posts read as a
  404 to the SEO audit and browser tests. It now looks files up as Cloudflare
  does: `blog.html` first.
- Tables inside RichText collapsed to zero width in a parent sized to its
  content. RichText is capped at its container instead.
- The reveal script is its own component, `Utility/Reveal`, so a layout other
  than `BaseLayout` can include it.
- The browser test fails on visible text or tables narrower than 1px, and on
  a `hidden` element that shows; it waits for reveals to finish before axe
  measures contrast.

### Style guide and docs

- `/style-guide`: section navigation, a Layout grid group (overlay toggle,
  live columns, per-frame Figma table), Row and Col examples, Motion.
- `/components`: four Row/Col layouts — media and text with an offset, a
  centered 8, a sidebar reordered on desktop, a revealed feature row.
- Designer guide: the layout grid per frame, how spans stack, what to
  annotate. `TRIX.md`: which layout component a design calls for.

### Found by the end-to-end audit (Chrome and WebKit, axe WCAG 2.2 AA)

Each is fixed at the source, so every project gets it:

- Contrast: secondary text (`--text-2`) 60% → 70% and the light heading
  accent now pass AA in every theme; components use the token instead of
  their own 60% mixes. `npm run check` fails any theme text role below AA,
  unless that theme's line says `contrast: accepted`.
- Slider dots are 24px targets (WCAG 2.2); scrollable rows and rich-text
  tables are keyboard-reachable; Safari returns focus from a closed modal
  and follows the skip link.
- Long words in headings and text break instead of widening the page on a
  phone; wide rich-text tables scroll inside the text.
- URLs: one form per page with no trailing slash (`trailingSlash: "never"`,
  `build.format: "file"`), so links and migrated Webflow URLs answer without
  a redirect; canonicals, noindex and the current nav link read the page
  path in any build format. The audit flags file-name canonicals and links
  that would redirect.
- Hosting: `public/_headers` (security headers, a year's caching for
  fingerprinted assets) and `public/_redirects` (real 301s), verified in
  Cloudflare's local runtime.
- `ThemeToggle` renders in the nav when `COLOR_MODE` is `auto`.
- Measurement is deterministic: elements are matched across widths by
  their place among their siblings and their text, not their index in the
  page; one text slot per size, with other weights put to the owner.
- Same checks on the demo site: no element fails.

### Measuring and skills

- `design.ts` measures the layout grid: the content edge most text sits on
  (site margin), where content stops growing (max width), the gutter between
  columns side by side (gap or padding gutters), equal-column lists, and how
  many unequal layouts sit on 12 columns. Rows with negative margins (Bootstrap
  and similar grids) are seen through.
- `propose.ts` writes `--site-margin`, `--site-gutter` and `--max-width-main`
  from it and asks about layouts off the grid. On the reference project's export it
  recovers the site's own 16→40 margin, 12→16 gutter and 1280 max width.
- `trix-build`: the ten places Trix differs from
  ordinary web practice, loaded whenever markup or CSS is written.
- `trix-migrate`: the semantics to fix while
  translating, and no dead pagination or filter controls; spacers from any
  framework become `<Spacer>`; row-and-column grids to `Row`/`Col`
  (desktop-first to mobile-first), stagger animations to `animate`, IX2 fades to `animate` with
  `--reveal-*` set from the source. New eval for a site on a row/column grid.
- `trix-import-figma`: frame layout grids give the site margin and gutter;
  blocks become `span` and `offset`.
- `trix-style-guide`: the layout grid in the proposal, the record and the
  overlay check.
- Leading trim is measured on the source: `design.ts` reports whether
  one-line text boxes are trimmed, `propose.ts` turns trim off for a source
  that never trims (the reference export: 371 blocks, none trimmed), and
  `verify.ts` checks every rebuilt text style against it.
- End to end on the reference export (5 real pages): layout grid 19/19, spacing
  and trim identical; the only differences are one stepped h1 — sizes that
  jump at breakpoints — which the proposal puts to the owner.

## 0.1.0 — 2026-10-14

First release of Trix. Licensed MIT, © Flowtrix; third-party notices are in
`THIRD-PARTY-NOTICES.md`.

### Design system

- `src/styles/tokens.css` and `themes.css` replace the token, theme and text
  style sections of `base.css`. Fluid values are `-min`/`-max` pairs;
  everything else is generated by `npm run tokens`.
- Generated: fluid clamps, text-style classes, spacing/section/radius/type/
  grid-span utilities, prop types, Figma DTCG files (`design/tokens/`), token
  docs (`docs/tokens.md`).
- 12-step spacing scale (a 4px first step and three larger steps), section sizes xsmall–xlarge, radius
  xsmall–large, line heights xsmall–huge, letter spacing tighter–wider.
- 13 text styles: display, h1–h6, text-xlarge, text-large, text-main,
  text-small, text-xsmall, eyebrow; primary and secondary font families.
- Palette ramps `--neutral-50…950`, `--brand-50…950`; themes light, dark,
  brand with the full semantic token set.
- Component tokens for button, field and card.
- Breakpoints 30 / 48 / 62rem (Webflow's 480 / 768 / 992); `64rem` moved to
  `62rem` in Grid, ContentWrapper and Slider.
- Inter variable (wght 100–900, opsz) as local WOFF2, latin and latin-ext,
  only latin normal preloaded.

### Components

- `Icon` takes `name` (any Phosphor icon, six weights), inlined at build time.
- `ThemeToggle`, and `COLOR_MODE` (`light`, `dark`, `auto`) with a pre-paint
  script.
- Section, ButtonWrapper, Heading, Paragraph, RichText, Card and BaseLayout
  props typed from the generated scales.
- `line-clamp-2/3/4` utilities, beside the one-line base.
- Style guide page and components (`/style-guide`), rendered from the tokens;
  `/example-components` renamed `/components`.
- Favicon, ICO, apple-touch-icon and OG image; `BaseHead` links all three icons.

### Tooling

- `scripts/tokens.ts`, `scripts/conventions.ts` (breakpoints, undefined
  tokens, px lengths) in `npm run check`.
- `scripts/measure/`: inventory, design, propose, variables, classes, verify.
  `propose` keeps Trix's scale names stable (measured values are matched onto
  existing names by nearest value), carries any token the framework still
  references, and writes a component spacing remap. Verified end to end on a
  fresh clone converted from a Webflow export: 152 of 152 checks identical.
- The token parser rejects invalid token names instead of skipping them.

### Skills

- New: `trix-new-project`, `trix-style-guide`, `trix-migrate` (Webflow,
  Framer, WordPress, other).
- Updated: `trix-import-figma` (reads `tokens.css`, fast
  path for files built on Trix variables), `trix-audit-props`,
  `trix-scaling-graphic`, `trix-upgrade`.
- Removed the name-based `map-classes` and `map-variables` scripts — replaced by
  value-based `classes.ts` and `variables.ts`.
- Project records move out of skills into `PROJECT.md`.
