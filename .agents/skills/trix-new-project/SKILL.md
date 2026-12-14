---
name: trix-new-project
description: Start a new website from the Trix framework — copy it, stamp it, name it, set the domain, fonts and brand, and hand off to the style guide or migration skill. Use when the user wants to create a new project, start a site with Trix, clone or copy the framework for a client, or set up a fresh Astro site on Trix.
---

# Starting a project on Trix

A new project is a copy of Trix, stamped with the commit it came from so it
can be upgraded later, with the framework's placeholders replaced by the
project's own. It is finished when `npm run check` and `npm run build` pass,
`PROJECT.md` says what the project is and has the owner's answer to each
choice, and, while `DEMO_PAGES` is on, `/style-guide` shows the project's
brand.

## 1. Copy

```bash
npm create trix-astro@latest my-site
cd my-site
git init
```

The installer copies the latest Trix release (`-- --ref <tag|branch|commit>`
copies another), leaves out the framework's own
parts (its docs site, installer and dependency bots), names the project after the folder,
gives it its own README, installs dependencies, and
stamps `package.json` → `trix` with `version`, `commit` and `created` — what
`/trix-upgrade` merges against.

In a terminal it asks the owner's choices (`TRIX.md` → The owner's choices).
Run by an agent it has no terminal, so it asks nothing and leaves every choice
off; step 3 asks them. Add `-- --recommended` only when the owner has already
said yes to every one of Trix's recommendations.

## 2. Check the stamp

```bash
node -p "require('./package.json').trix"
```

It should show `commit`, read from the download itself. If it doesn't, the
installer said so: every later upgrade becomes a guess, so add it by hand from
`git ls-remote https://github.com/flowtrix-hub/trix <the tag it copied>`.

A project copied any other way (a clone, GitHub's **Use this template**) needs
by hand what the installer does: `name` and `version: "0.1.0"`, the stamp,
`description` and `repository` removed, and the framework's own parts gone —
`rm -rf site packages tests/create.ts tests/consent.ts tests/components.ts tests/scratch.ts tests/fixtures/pages .github/scripts .github/workflows/publish-installer.yml .github/workflows/release.yml .github/workflows/update-astro.yml`, the `docs:*`, `test:create`,
`test:consent` and `test:components` scripts, and `npm uninstall @astrojs/mdx` unless the project writes MDX.
Such a copy starts with every choice at Trix's recommendation; it keeps only
those the owner says yes to in step 3.

## 3. The owner's choices

`PROJECT.md` → **Choices** lists each one. Ask the owner each they haven't
answered (marked "Not asked yet, so off.", or ending in a bare dash in a copy
made by hand), one at a time or as a short list: Trix's recommendation in a
line, why, and what no keeps. Skip Theme switch unless Colour mode is `auto`,
and Cloudflare logs unless Cloudflare is yes.

Only a yes turns a part on. On each answer:

- **A setting in `src/consts.ts`**: set its line, `true` or `false`, or the
  colour mode. A yes to Demo pages also puts `"/style-guide", "/components"`
  back into `NOINDEX_ROUTES`.
- **A file**: write what the installer writes for that answer. Its source,
  `packages/create-trix-astro/bin/create-trix-astro.js` in Trix at the stamped
  commit, says what: `applyChoices` for the security headers and the weekly
  checks, then `main()` for `wrangler.jsonc`, its `observability` and the
  `wrangler` devDependency. A block it took out (the `/*` block of
  `public/_headers`, the `schedule` of `.github/workflows/ci.yml`) comes from
  the same commit:
  `curl -fsSL https://raw.githubusercontent.com/flowtrix-hub/trix/<commit>/<path>`.
- **`PROJECT.md`**: replace "Not asked yet, so off." with `Yes: <who>, <date>.`
  or `No: <who>, <date>.`, or the colour mode in backticks.

A choice nobody answers is off, set as a no would set it, and its line says
"Not asked yet, so off."; working unattended, list it under **Still open** as
well.

## 4. Name and domain

`src/consts.ts`:

- `SITE_NAME` — the brand name, as it should appear after every page title.
- `SITE_DESCRIPTION` — the default meta description.
- `SITE_URL` — the **production** origin. Canonicals, the sitemap and social
  images resolve against it; a placeholder here ships wrong canonicals, so
  the project's CI fails until it is set.
- `SITE_LOCALE` (the page language), `SITE_SOCIALS` (profile URLs for
  structured data), `CSP` (a Content Security Policy on every page — turn it
  on once each third-party script's origin is in `astro.config.mjs`).

`wrangler.jsonc`, when the owner chose Cloudflare (or the host's config): the
project's name and domain. `public/_headers` sets a year's caching for
fingerprinted assets, and the security headers if the owner said yes to them;
`public/_redirects` holds permanent redirects. Both work on Cloudflare and
Netlify; on another host, move them into its config.

## 5. Record

Fill **Project** in `PROJECT.md`: name, owner, domain, hosting, the Trix stamp.
Then **Sources** for whatever this project starts from.

## 6. The design system

Choose by what exists:

| The project has                                                         | Run                                                                        |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| a live site to migrate (Webflow, Framer, WordPress, anything)           | `/trix-migrate` — it starts with `/trix-style-guide`                       |
| a Figma design built on Trix's variables (`docs/design/figma-setup.md`) | `/trix-import-figma` — the fast path                                       |
| a Figma design built any other way                                      | `/trix-import-figma`                                                       |
| a site whose look must be matched but not migrated                      | `/trix-style-guide`                                                        |
| a design direction but no file or site yet (fonts, colors, type)        | `/trix-design-system` — it asks; give the designer `docs/design/README.md` |

## 7. Brand and fonts

- **Fonts** — `/trix-design-system` → fonts: it asks for the files or where
  the font is hosted (Google, Adobe, Fontshare, any URL), configures
  `astro.config.mjs`, and measures the font's leading trim.
- **Logo** — `src/assets/logo/logo.svg` and `logo-icon.svg`, `currentColor`.
- **Site icons** — `public/favicon.svg`, `favicon.ico` (32px),
  `apple-touch-icon.png` (180px PNG), `og-image.jpg` (1200×630).

## 8. Clear the demo

- `src/pages/index.astro` — the Trix placeholder; replace it with the
  project's homepage when the pilot is built.
- `/style-guide` and `/components` (both `noindex`, in `src/demo/`) are built
  only while `DEMO_PAGES` is on. With the owner's yes they are the project's
  living documentation while it is built; before launch, ask whether to turn
  them off, as Trix recommends.
- `README.md` — replace with the project's own: what it is, how to run it,
  where it deploys. Keep a line saying it is built on Trix and which version.

## 9. Check

```bash
npm run check && npm run build
npx astro dev --background   # then open /style-guide
```

While `DEMO_PAGES` is on, `/style-guide` and `/components` must look finished:
evenly spaced at 375 and 1440, nothing touching (`TRIX.md` → The style guide
and components pages).

## Using this without skill loading

Plain git, npm and editing. An agent that loads skills, such as Claude Code or
Codex, adds two things: it notices when a task fits, and it answers to
`/trix-new-project` (`$trix-new-project` in Codex).
