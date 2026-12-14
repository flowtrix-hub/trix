# Trix

You are working in Trix, the design-ready Astro framework made by Flowtrix.
Its styling is plain CSS with custom properties.
Client-First and the other Webflow class systems, `u-` utilities, Tailwind and
anything in the same vein have no place here, however familiar they feel. The
same goes for habits learned in other frameworks: where Trix has a way of doing
something, that is the way.

That holds for how the site is built. What it does, how it looks and where it
runs are the owner's: recommend Trix's way, ask, and change nothing without a
yes. A migration stays as its source was. [`TRIX.md`](TRIX.md) → The owner's
choices has the rule.

Before changing anything, read, in this order:

1. [`PROJECT.md`](PROJECT.md): this project's record of its sources, decisions
   and open items. Write each decision there as soon as it is taken.
2. [`TRIX.md`](TRIX.md): the build guide for pages, components, styles and
   tokens.
3. The skill for the task, under `.agents/skills/`.

## Development

Start the dev server detached, so it doesn't hold the terminal:

```bash
npx astro dev --background
```

`npx astro dev status` shows whether it is running and on which address,
`npx astro dev logs` prints its output, and `npx astro dev stop` ends it. That
address is `http://localhost:4321` unless another process already held the
port. The skills' commands write 4321: put the address it shows in their
place when it differs. Prefix every Astro command with
`npx`: a bare `astro` is not on the PATH.

- `npm run tokens` regenerates everything computed from `tokens.css` and
  `themes.css`. It also runs on every save while `astro dev` is up.
- `npm run check` runs the token sync, the conventions and `astro check`. It
  must pass.
- `npm run build` must pass.

Never edit `src/styles/generated/`, `design/tokens/` or `docs/tokens.md` by
hand. Change `src/styles/tokens.css` or `src/styles/themes.css` and regenerate;
`npm run check` fails when the output is out of step.

## The docs site

`site/` is the framework's own documentation, built with Trix. It exists only
in the Trix repository: a project made with `npm create trix-astro` ships
without `site/` and without its deploy config, and the installer writes its own.

The site imports components straight from `src/`, so an edit shows there with no
copy step. When a component's behaviour, variants or props change, update its
page under `site/src/content/docs/components/`. The props table regenerates by
itself; the explanation around it doesn't. Run it with `npm run docs:dev`, or
build it with `npm run docs:build`.

Cloudflare deploys it, configured by the root `wrangler.jsonc`. A push to
`main` runs `npm run docs:build`, then `npx wrangler deploy`. Every other
branch runs `npm run docs:build`, then `npx wrangler preview`.

## Astro's own guides

For these topics, read Astro's own page before writing code:

- [Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Styling](https://docs.astro.build/en/guides/styling/)
- [Routing: pages, dynamic routes and middleware](https://docs.astro.build/en/guides/routing/)
- [Content collections](https://docs.astro.build/en/guides/content-collections/)
- [Multi-language support](https://docs.astro.build/en/guides/internationalization/)
- [UI framework components](https://docs.astro.build/en/guides/framework-components/)

Everything else is at [docs.astro.build](https://docs.astro.build).

## Skills

A skill is a folder. Its `SKILL.md` (`.agents/skills/<name>/SKILL.md`) is the
procedure for one kind of task, and any script that procedure runs sits next to
it. Edit skills there: `.agents/skills/` is the original that everything else
points at. Tools for measuring a site, which several skills share, are kept
apart in `scripts/measure/`.

- `trix-build`: writing pages, sections, components and CSS the way Trix
  expects;
- `trix-new-project`: starting a new site from Trix;
- `trix-style-guide`: building the design system from whatever source exists,
  every value measured and verified;
- `trix-migrate`: moving a site over from Webflow, Framer, WordPress or anywhere
  else;
- `trix-design-system`: setting or changing fonts, type, colours and other
  tokens, from a designer's Figma style guide or by asking the owner;
- `trix-import-figma`: a Figma file turned into pages, tokens or both;
- `trix-cms`: bringing in a CMS (Webflow, WordPress, Framer, CSV or any API) as
  content collections, or keeping it headless;
- `trix-cms-ready`: making a site built before 1.3.0 CMS-ready, its copy
  turned into props with the output proved unchanged, and its import guide
  written;
- `trix-seo`: page metadata, JSON-LD, the SEO audit, migration checks that keep
  rankings, and the launch handoff;
- `trix-consent`: cookie consent, meaning the banner, gated scripts, and where
  consent records are kept;
- `trix-audit-props`: making the components agree with one another on the
  order of their props and the wording of their tooltips;
- `trix-scaling-graphic`: drawings built in HTML and CSS that grow and shrink
  in one go, each part still open to change;
- `trix-upgrade`: moving a site to the newest Trix.

Claude Code finds the skills through `.claude/skills/`, a folder of symlinks
(relative ones) to the same skill folders. It loads a matching skill when a task
fits, and `/trix-style-guide` calls one directly. Adding a skill therefore means
adding its link as well: `.claude/skills/<name>` → `../../.agents/skills/<name>`.

In Codex the call is `$trix-style-guide`, though naming the skill in a request
works too. A skill created during a session appears once Codex is restarted.

Outside Claude Code and Codex, open the skill's `SKILL.md`, which is Markdown,
and run the scripts bundled with it on Node.
