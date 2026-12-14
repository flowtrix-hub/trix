# Project record

Say three old blog URLs must keep answering, because a supplier's printed
catalogue links to them. The redirects are in the code; the reason, and the
rule that they stay, are not. Facts of that kind are kept in this record. It is
the project's shared memory: the work spans many sessions, and changes hands
among people and agents. Its reader is whoever takes the project on next (the
owner, a designer, a developer, or an agent with no history), and that reader
has only the code and this record.

So **look here first**, and **keep it up to date as the work moves**. Enter each
answer as soon as it arrives, with its date; a field nobody has settled yet
keeps its `—`. The project owns this record, and upgrading Trix leaves it alone.

## Project

- **Name** — What is the site called? —
- **Owner / who decides** — Who owns it, and who has the final say? —
- **Production domain** — Which domain does it go live on? (`SITE_URL` in
  `src/consts.ts` holds the same.) —
- **Hosting** — Where will it be hosted? —
- **Started from Trix** — Which Trix version and commit did it start from?
  (`package.json` → `trix` keeps the same stamp: `version`, `commit`,
  `created`.) —

## Choices

The parts of Trix a site may or may not want, each with Trix's recommendation.
None is on until the owner says yes. `npm create trix-astro` asks them; an
agent asks whatever is still open here, and writes the answer, who gave it and
the date. The setting each one turns on is named in brackets, in
`src/consts.ts` unless a file is given.

- **Colour mode** (`COLOR_MODE`) — Follow each visitor's system (`auto`), or
  always `light` or `dark`? Trix recommends `auto`. —
- **Theme switch** (`THEME_TOGGLE`) — A light and dark switch in the nav, while
  the colour mode is `auto`? Trix recommends yes. —
- **Phosphor icons** (`PHOSPHOR_ICONS`) — Phosphor's icon set through
  `<Icon name>`, about half a kilobyte per icon used and no script? Without it
  the site uses its own SVG files only. Trix recommends yes. —
- **Sticky nav** (`STICKY_NAV`) — The nav stays at the top while the page
  scrolls? Trix recommends yes. —
- **Skip link** (`SKIP_LINK`) — A "Skip to content" link for keyboard and
  screen reader visitors? Trix recommends yes. —
- **Focus ring** (`FOCUS_RING`) — Trix's keyboard focus ring, or the browser's
  own? Trix recommends the browser's own. —
- **Required marks** (`REQUIRED_MARK`) — An asterisk after the label of each
  required form field? Trix recommends yes. —
- **Prefetch** (`PREFETCH`) — Pages load as soon as a link to them is hovered,
  so they open at once? Trix recommends yes. —
- **Pause buttons** (`PAUSE_BUTTONS`) — A pause button on moving media, as WCAG
  2.2.2 asks? Trix recommends yes. —
- **Demo pages** (`DEMO_PAGES`) — Trix's `/style-guide` and `/components`
  pages while the site is built? Trix recommends yes, and removing them before
  launch. —
- **Security headers** (`public/_headers`) — HSTS, `nosniff`, a referrer
  policy, framing only by the site itself, and no camera, microphone,
  location or payment access? Trix recommends yes. —
- **Cloudflare** (`wrangler.jsonc`) — Host on Cloudflare Workers? Trix
  recommends yes. —
- **Cloudflare logs** (`wrangler.jsonc` → `observability`) — Keep Cloudflare's
  logs of the site's requests? Trix recommends yes. —
- **Weekly checks** (`.github/workflows/ci.yml` → `schedule`) — Every Monday,
  every page in every browser, new security advisories, and the newest Astro?
  Trix recommends yes. —

## Sources

- **Live URL** — Where does the old site still run? Pages are checked against
  it right up to cutover. —
- **Platform** — What does `scripts/measure/inventory.ts` report the source is
  built on: Webflow, Framer, WordPress or something else? —
- **Built with** — Which CSS framework and libraries did the source turn out to
  use? —
- **Code export** — Where on disk is the extracted export? —
- **Design file** — What is the Figma link? —
- **Content export** — Where are the CMS CSV files, the WordPress WXR export or
  the Framer CMS CSV files? —
- **301 redirects** — Where is the redirect list the platform exported? —
- **Platform IDs** — Which identifiers will an API ask for, such as a project
  ID or a form's ID? —

## Design system

`/trix-style-guide` fills this in. The source's names for things are recorded
here and nowhere else; the code uses Trix's names.

- **Fluid range** — Which `--viewport-min` and `--viewport-max` were chosen,
  and the reason? —
- **Fonts** — Which family, which files, which variable axes, and what is
  preloaded? —
- **Text styles** — Which Trix slot did each source style go to? One line per
  style. —
- **Spacing** — What is the scale, with each step's name in the source? —
- **Section space** — Which source name became which Trix name? —
- **Radius** — Which source name became which Trix name? —
- **Palette** — What are the colour ramps, and what part did each play in the
  source? —
- **Themes** — Which `.theme-*` class does each of the source's section
  variants map to? —
- **Breakpoints** — How do the source's media queries land on
  `--breakpoint-*`? —
- **Component remaps** — Which library components had their spacing or radius
  references pointed at this project's scale? —
- **Quirks kept** — What did the source do that the rebuild keeps on purpose,
  and the reason for each? —
- **Verified** — When did `verify.ts` and `variables.ts` last run, and what did
  they report? —

## Migration

`/trix-migrate` fills this in.

- **CMS** — Which of the three: content collections in the repository, the old
  CMS kept as a headless source, or a new headless CMS? For a new one, which
  product, whose account, and which project and dataset? And the reason. —
- **Content freeze** — On what date does the old CMS stop taking edits? From
  then on the new CMS is the record, and nothing is imported again. —
- **Collections** — Where did each collection go, a route or a component? One
  entry each. —
- **List filters and sorts** — What can each list be filtered and sorted by? —
- **Forms** — Who receives each form when a visitor sends it, and where does the
  entry end up? —
- **Search** — What takes over from the platform's search, if anything? —
- **Animations** — What moved on the source, by what means, and what does Trix
  do in its place? —
- **Out of scope** — What was dropped, and what replaces it by agreement? —
- **Class map** — Which renamed classes are worth knowing about? (The full map
  is `.trix/class-map.md`.) —
- **Pages** — Where does each page stand: not started, pass 1, pass 2, done or
  signed off? —

## Decisions

Each decision on a line of its own, dated.

- —

## Still open

Anything the owner has yet to answer, and every guess a skill made while
working unattended (a font, a derived mobile minimum, an accepted contrast
exception) until someone confirms it.

- —
