# CMS-ready, phase 4: trix-cms-ready and the import guide — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A site built before 1.3.0 can be made CMS-ready by one skill, and any Trix site can write its own CMS import guide with one command.

**Architecture:**

- **`npm run cms:guide`** runs `scripts/cms/guide.ts`. It reads the page templates and the top-level components inside each page's layout, then reads each section's props through `scripts/props.ts`. It writes `docs/cms-import.md` in the ads site's layout and keeps the owner's own notes across runs.
- **`trix-cms-ready`** is a procedure in `.agents/skills/trix-cms-ready/SKILL.md`, using commands that already exist (`check`, `seo`, `snapshot`, `snapshot:diff`, `cms:guide`).
- One task wires both into the docs.

**Tech Stack:** TypeScript run by Node directly (`node file.ts`), `node:assert` tests, no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-14-cms-ready-design.md` (Skills → New `trix-cms-ready`; Import guide; `CMS_READY`; When the owner keeps what a check rejects; Phases → 4).

**Reference:**

- Himanshu's artifact "Trix: CMS-ready by default", Skill changes: the new skill and the generated import guide.
- The ads site (`flowtrix-hub/flowtrix-ad-landing-pages`, read-only).
  - Its `docs/cms-import.md` at `0de2dbb`; a copy is at `/private/tmp/claude-501/s/537122411962/scratchpad/ads-ref/cms-import.md`.
  - The "Import-ready" line in its `PROJECT.md` at `e0da692`: "2026-12-14 — Import-ready for a CMS (`docs/cms-import.md`): each page is a contiguous run of single-root sections …, and every section, the nav and the footer take all visible copy and content images as optional props defaulting to the live copy, repeated items as arrays. Built HTML unchanged byte for byte. Decoration … stays in code."

## Global Constraints

- Worktree `/private/tmp/claude-501/s/537122411962/scratchpad/wt-cms`, branch `feat/cms-ready-4` (from `main` at `c20c51e`).
- Commit as `git -c user.name="Aditya Flowtrix" -c user.email="329493278+aditya-flowtrix@users.noreply.github.com" commit …`. No Claude attribution lines.
- From the spec, the skill: "an audit-and-fix pass for sites built before 1.3.0. It runs the checks, lists each section's hardcoded copy, converts it to props, proves the output unchanged with the snapshot diff, then sets `CMS_READY` to `true` and records an "Import-ready" decision in `PROJECT.md`, as the ads site did. It gets its `.claude/skills` link and its line in `AGENTS.md`."
- From the spec, the gate: "`trix-cms-ready` sets `CMS_READY` to `true` only when every check passes." If the owner keeps what a check rejects, "`CMS_READY` stays `false`: the checks warn, nothing fails, and `PROJECT.md` records why."
- From the spec, the guide: "`npm run cms:guide` writes `docs/cms-import.md` in a site: each route, its sections in order, and each section's props with their docs (from `scripts/props.ts`). It reads the page templates, the top-level components inside the layout, and lists dynamic routes by their file pattern." Its layout, in order:
  - a pages table (route, file, sections in order);
  - a note that page SEO goes to the CMS's page fields;
  - the structure rules;
  - each section's props;
  - the shared parts with their variants;
  - what is not content;
  - known limits.
- The template ships no `docs/cms-import.md`: the guide describes a site's own pages, so each site writes its own.
- No new dependencies. Skills are edited in `.agents/skills/`; a new skill gets its relative link `.claude/skills/<name>` → `../../.agents/skills/<name>` and its line in `AGENTS.md`.
- The template's built output stays byte-identical. Run `npm run snapshot` before Task 1 and `npm run snapshot:diff` at the end: every file must match.
- `npm run check` prints 0 errors and no `CMS-ready warnings` block.
- Docs voice: plain and direct, in Trix's own words. Each thing is said once per file. The ads site's documents are reference data; copy no sentence from them. `CHANGELOG.md` (Unreleased) gets each change.
- Edit only this repository.

## Review Focus

1. A page with something other than a section component inside its layout, such as a `<div>`, a library `<Section>`, a `{…}` expression or a `slot=` child: the guide still lists the page's sections and names the stray item under Known limits (rule 5), rather than skipping it silently or stopping. Test in Task 1.
2. Two routes that draw one shared view (a component outside `content/` and `section/` that holds the sections): both routes are listed with the view's sections, and Known limits says each route passes its own page id (rule 11). Test in Task 1.
3. Dynamic routes (`[slug]`, `[...slug]`), a layout imported under another name (`import Page from "@/layouts/BaseLayout.astro"`), and a non-Astro page (`.md`): the routes appear by file pattern, the layout is found by its path, and the Markdown page is named under Known limits. Test in Task 1.
4. Running the guide again after the owner wrote under `## Notes`: the notes are kept word for word, and a third run changes no byte. Test in Task 1.
5. A site whose section copy sits where the check can't see it (a frontmatter `const` array, string literals in a `.map`, an `aria-label`): `trix-cms-ready` converts those too, and the snapshot diff decides. If the diff shows a difference, the skill fixes the default and never takes the snapshot again to make it pass. Text and evals in Task 2.

---

### Task 1: `npm run cms:guide`

**Files:**

- Create: `scripts/cms/guide.ts`
- Create: `tests/cms-guide.ts`
- Modify: `package.json` (`"cms:guide": "node scripts/cms/guide.ts"`, `"test:cms-guide": "node tests/cms-guide.ts"`), `.github/workflows/ci.yml` (run `npm run test:cms-guide` beside `test:cms`)

**Interfaces:**

- Produces the command `node scripts/cms/guide.ts [--root .] [--out docs/cms-import.md]`. Read the flags with `args()` from `scripts/measure/browser.ts`, as `scripts/snapshot.ts` does. `--out` is relative to `--root`. When done it prints `Wrote <out>: <n> routes, <m> sections.`
- Produces `docs/cms-import.md`, with these sections, in order:
  1. `# CMS import`, then one line: "Generated by `npm run cms:guide`. Everything above Notes is rewritten on each run."
  2. `## Pages`, a table `| Route | File | Sections, in order |`.
     - A route comes from the file path: `index.astro` → `/`, `about.astro` → `/about`, `blog/[slug].astro` → `/blog/[slug]`, `404.astro` → `404`. Bracketed segments are kept as written.
     - Rows are sorted by route.
     - Sections are joined with `·`.
     - A view row reads `View → <file>: A · B`.
  3. `## Page SEO`: one fixed paragraph. Title, description, canonical, share image and robots go to the CMS's own page fields, not to section fields.
  4. `## Structure rules`: four fixed bullets.
     - A page is a run of section components inside the layout.
     - One root per section.
     - The layout renders Nav and Footer, which the CMS models as its global layout.
     - JSON-LD goes through the layout's `schema`.

     The bullets point at `TRIX.md` → CMS-ready.

  5. `## Sections`, one `### <Name>` per distinct section component, sorted.
     - Under it, its file path and a table `| Prop | Type | Description |` from `readComponent(file).props`.
     - `render` and `class` are left out: they aren't content.
     - A prop with no doc shows `—`.
  6. `## Chrome`: the same table for `src/components/global/Nav.astro` and `Footer.astro`, where each exists.
  7. `## Shared parts`, a table `| Component | Variants | Used in |`.
     - It lists each library component (under `src/components/`, outside `content/`, `section/` and `global/`) that a section component imports and that has props typed as a union of string literals.
     - Variants read `prop: a, b, c`.
     - The table is omitted when there are none.
  8. `## Not content`: one fixed paragraph. Anything `aria-hidden`, anything inside `role="img"`, and decoration stay in code with no field. A mock-up's label prop is a field.
  9. `## Known limits`: computed bullets, or "None found."
     - each view drawn by two or more routes, with the routes, saying each passes its own page id (rule 11);
     - each dynamic route, as one page per collection entry whose fields are the collection's;
     - each stray item inside a layout, with its route and what it is (rule 5);
     - each file under `src/pages/` that ends in `.md`, `.mdx` or `.html`, as not read.
  10. `## Notes`: kept from the existing file, from that heading to the end, word for word.
      - A new file gets one line: "What the generator can't see, such as text a script writes or a form's fixed fields, goes here. The next run keeps it."

- How a page is read:
  - The layout is the element whose tag is a default import from a path containing `/layouts/`. The import's local name doesn't matter.
  - Its direct children are read in order.
  - A child imported from `src/components/content/` or `src/components/section/` is a section.
  - A child imported from anywhere else under `src/`, except library folders, is a view. Its own top-level components are read one level down, the same way.
  - Anything else among the direct children is a stray item. That covers a lowercase tag, `<script>`, `<style>`, a library component, a `{…}` expression, and a child with a `slot=` attribute.
  - Only `.astro` files are read. `.ts` and `.js` endpoints are skipped without a note.

- [ ] **Step 1: Write the failing tests** in `tests/cms-guide.ts`.

  Build a fixture project in a temporary folder. It needs:
  - `src/layouts/BaseLayout.astro`;
  - content blocks `Hero` (`title`, plus `items: Item[]` with an exported, documented `Item` type) and `Faq`;
  - `src/components/section/Contact.astro`;
  - a library component `src/components/item/Badge.astro` with `tone?: "green" | "quiet"`, imported by `Hero`;
  - a view `src/components/views/Shared.astro` holding `Hero` and `Faq`.

  And these pages:
  - `index.astro` → `Hero`, `Faq`;
  - `about.astro`, whose layout is imported as `Page` → `Hero`, a `<div>`, `Contact`;
  - `blog/[slug].astro` and `docs/[...slug].astro`;
  - `a.astro` and `b.astro`, both drawing `Shared`;
  - `notes.md`.

  Then assert:
  - **Pages table:** rows for `/`, `/a`, `/about`, `/b`, `/blog/[slug]` and `/docs/[...slug]` in that order. `/` reads `Hero · Faq`, and `/about` reads `Hero · Contact`.
  - **Known limits:**
    - names `/about` and `<div>` with "rule 5";
    - names `/a`, `/b` and `Shared` with "rule 11";
    - names `/blog/[slug]`;
    - names `src/pages/notes.md`.
  - **Hero's table:** has `title` with its doc, has `items` with type `Item[]`, and has no `render` or `class` row.
  - **Shared parts:** has `Badge`, `tone: green, quiet` and `Hero`.
  - **Notes:** after writing a line under `## Notes`, a second run keeps it, and a third run's file is byte-identical to the second's.
  - **The template itself:** run with `--root` at the repo root and `--out` in a temporary folder. `/` reads `HeroHome`, `404` reads `NotFound`, and Chrome lists `consentLabel`.

- [ ] **Step 2: Run** `node tests/cms-guide.ts`. Expected: FAIL, because `scripts/cms/guide.ts` doesn't exist yet.
- [ ] **Step 3: Implement** `scripts/cms/guide.ts` and add the two `package.json` scripts and the CI step.
  - Read imports with a regex over the frontmatter (`import X from "…"`).
  - Read the layout's children by walking the markup after the frontmatter with a tag- and brace-depth scan; the brace-depth scan in `scripts/conventions.ts` (~line 338) is the model.
- [ ] **Step 4: Run** `npm run test:cms-guide && npm run check && npx prettier --check scripts tests package.json .github`. Expected: pass, no CMS-ready line.
- [ ] **Step 5: Commit** "Add npm run cms:guide: a site writes its own CMS import guide".

### Task 2: The `trix-cms-ready` skill

**Files:**

- Create: `.agents/skills/trix-cms-ready/SKILL.md`, `.agents/skills/trix-cms-ready/evals/evals.json`, `.claude/skills/trix-cms-ready` (relative link to `../../.agents/skills/trix-cms-ready`)
- Modify: `AGENTS.md` (Skills list, after `trix-cms`), `tests/create.ts` (beside the `trix-cms` link assertion near line 289)

**Interfaces:**

- Consumes:
  - `npm run cms:guide` (Task 1);
  - `npm run check`, `npm run build`, `npm run seo`, `npm run snapshot` and `npm run snapshot:diff`;
  - `CMS_READY` in `src/consts.ts`.
- Produces the skill `trix-cms-ready`, which Task 3 points at.

- [ ] **Step 1: Failing test.** `tests/create.ts` asserts that `.claude/skills/trix-cms-ready/SKILL.md` exists in a new project. Run `npm run test:create`. Expected: FAIL.
- [ ] **Step 2: Write `SKILL.md`.** Its frontmatter `description` triggers on:
  - a site upgraded to 1.3.0 whose `CMS_READY` is `false`;
  - a request to make a site importable into a CMS, or ready for one;
  - `npm run check` printing CMS-ready warnings on an older site.

  The body follows the house style of the other skills. Its steps, in order:
  1. **Before starting.** The site is on 1.3.0 or later (otherwise `/trix-upgrade` first), on a branch of its own, with a clean tree.
  2. **Baseline.** Run `npm run build`, then `npm run snapshot`, before any edit.
  3. **Audit.**
     - Run `npm run check`, then `npm run build` and `npm run seo`.
     - List each section's hardcoded copy, HTML props and undocumented props, grouped by file, plus each page's structure problems.
     - Add the copy the check can't see: frontmatter consts and arrays, string literals mapped into markup, `aria-label`s and alt text in literals.
     - Run `npm run cms:guide` to see the pages as a CMS will.
  4. **Convert,** one component at a time, by the rules in `TRIX.md` → CMS-ready.
     - Each default is the live copy character for character, entities and meaningful spaces included, so the built HTML doesn't move.
     - Loose markup on a page moves into a section component. JSON-LD moves to the layout's `schema`. The site's own Nav and Footer copy moves into their props.
     - Optionally, work in parallel: split the components into groups, one agent per group, each in its own copy of the repository, each proving its own diff, merged one at a time. This is how the ads site ran it.
  5. **Prove.** Run `npm run snapshot:diff`. Every file must be identical.
     - A difference means a default isn't the live copy. Fix the default.
     - Never take the snapshot again to make the diff pass.
  6. **Switch on.**
     - Set `CMS_READY` to `true`, then run `npm run check`, `npm run build` and `npm run seo`. They pass, and `check` prints no hardcoded-copy warning.
     - Repeated-CSS warnings may stay. List them under `PROJECT.md` → Still open: compare the rules, and merge true copies in a later pass checked by screenshot diff, since a merge changes the CSS.
     - Where passing would change what visitors see (two h1s, an empty alt on content), ask the owner.
       - The owner keeps it: `CMS_READY` goes back to `false`, `PROJECT.md` → Decisions records why, and the skill stops before step 8.
       - No answer, or working unattended: the same, under Still open.
  7. **Guide.** Run `npm run cms:guide`, and write under its `## Notes` what the generator can't see.
  8. **Record.** Add to `PROJECT.md` → Decisions one dated "Import-ready" line, in the ads site's shape.
     - It names `docs/cms-import.md`.
     - It says every section, the nav and the footer take their visible copy and content images as optional props defaulting to the live copy, with repeated items as arrays.
     - It says the built HTML is unchanged byte for byte, decoration stays in code, and `CMS_READY` is `true`.
  9. **Report.** List the components converted, what stays in code, and Still open.

- [ ] **Step 3: Evals.** In `evals/evals.json`, in the format the other skills use (`skill_name`, `evals` with `id`, `name`, `prompt`, `expected_output`, `files`, `assertions`), add four:
  - **0 `make-site-cms-ready`:**
    - the snapshot is taken before the first edit;
    - every hardcoded-copy warning is converted;
    - defaults are the live copy;
    - `snapshot:diff` shows every file identical;
    - `CMS_READY` is `true` only after check and seo pass with it;
    - `docs/cms-import.md` is written;
    - a dated Import-ready line is in Decisions.
  - **1 `copy-the-check-misses`:** a section whose copy is a frontmatter array mapped into markup ends with that copy as an array prop, with the diff identical.
  - **2 `owner-keeps-two-h1s`:** `CMS_READY` ends `false`, Decisions records why, and there is no Import-ready line.
  - **3 `snapshot-shows-a-difference`:** the default is fixed, and `npm run snapshot` is not run again after the baseline.
- [ ] **Step 4: Link and list.**
  - Create the relative link with `ln -s ../../.agents/skills/trix-cms-ready .claude/skills/trix-cms-ready`.
  - Add the `AGENTS.md` line in the list's voice. For example: "`trix-cms-ready`: making a site built before 1.3.0 CMS-ready, its copy turned into props with the output proved unchanged, and its import guide written".
- [ ] **Step 5: Run** `npm run test:create && npx prettier --check .agents AGENTS.md tests && node -e "JSON.parse(require('fs').readFileSync('.agents/skills/trix-cms-ready/evals/evals.json'))" && npm run docs:build`. Expected: pass. The skills page on the docs site lists the new skill.
- [ ] **Step 6: Commit** "Add trix-cms-ready: an older site made CMS-ready, its output proved unchanged".

### Task 3: Wire both into the docs

**Files:**

- Modify:
  - `TRIX.md` (CMS-ready section, and the npm scripts list wherever `snapshot:diff` is listed);
  - `site/src/content/docs/guides/cms-ready.mdx`;
  - `.agents/skills/trix-cms/references/importing.md`;
  - `.agents/skills/trix-upgrade/SKILL.md` (the "Across 1.3.0" scaffold note, and the existing `/trix-cms-ready` mentions);
  - `site/src/content/docs/guides/testing.mdx` (if it lists the npm scripts);
  - `CHANGELOG.md`.

**Interfaces:**

- Consumes `npm run cms:guide` (Task 1) and `trix-cms-ready` (Task 2).

- [ ] **Step 1: TRIX.md.** In CMS-ready, add two sentences:
  - `/trix-cms-ready` makes a site built before 1.3.0 CMS-ready;
  - `npm run cms:guide` writes the site's own `docs/cms-import.md`.

  Name `cms:guide` wherever the other npm scripts are listed (grep `snapshot:diff`).

- [ ] **Step 2: cms-ready.mdx.** Add one short section each, "A site built before 1.3.0" and "The import guide", in the page's voice.
- [ ] **Step 3: importing.md.** Add one line: a site's own pages, sections and props are in its `docs/cms-import.md`, written by `npm run cms:guide`.
- [ ] **Step 4: trix-upgrade.**
  - The scaffold note says a page scaffolded before 1.3.0 can be converted by `/trix-cms-ready`, keeping the existing "untouched page only" rescaffold route as the other way.
  - Check that the existing `/trix-cms-ready` mentions, around the `CMS_READY comes in as false` bullet and the Still-open list, describe what the skill now does.
- [ ] **Step 5: CHANGELOG** (Unreleased). Add one bullet for `trix-cms-ready` and one for `npm run cms:guide`.
- [ ] **Step 6: Verify.** Run `grep -rn "trix-cms-ready\|cms:guide" TRIX.md site .agents CHANGELOG.md`; every mention must match what Tasks 1–2 built. Then run `npx prettier --check TRIX.md site .agents CHANGELOG.md && npm run docs:build`. Expected: pass.
- [ ] **Step 7: Commit** "Point the docs at trix-cms-ready and npm run cms:guide".

### Task 4: Whole-branch verification

- [ ] **Step 1:** Add `npm run test:cms-guide` to the local suite. Run the full suite (`bash /private/tmp/claude-501/s/537122411962/scratchpad/suite-cms.sh`). Expected: every step PASS.
- [ ] **Step 2:** Run `npm run snapshot:diff` against the snapshot taken before Task 1. Expected: no file changed.
- [ ] **Step 3:** Run the final review on the most capable model, with the artifact and the ads guide, then do its single fix wave.
- [ ] **Step 4:** Push `feat/cms-ready-4`, unset its upstream, open the PR with no attribution, and stop for the owner.
