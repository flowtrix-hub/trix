# CMS-ready by default, phase 6: hardcoded copy fails, and Trix 1.3.0 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run check` fails on hardcoded copy while `CMS_READY` is `true`, as the other CMS-ready source rules already do, and Trix is released as 1.3.0.

**Architecture:** Rule 9 in `scripts/conventions.ts` reports through `cmsProblem` (an error while `CMS_READY` is `true`, a warning while it is `false` or unset) instead of always pushing to `warnings`. Every document that says hardcoded copy "only warns" is brought in step. The release follows 1.2.4 (f5ceb98): version bump, dated changelog heading, the ROADMAP line, and the Figma converter's `TESTED_AGAINST`.

**Tech Stack:** Node test scripts (`tests/*.ts`), Markdown and MDX docs.

**Spec:** `docs/superpowers/specs/2026-12-14-cms-ready-design.md` → Goals ("Phase 6 makes it an error while `CMS_READY` is `true`"), Phases (6). The proposal is `/private/tmp/claude-501/s/537122411962/scratchpad/artifact/cms-ready.txt` → Suggested order, step 6: "Turn the hardcoded-copy warning into a failure once the skills produce clean output."

## Global Constraints

- The hardcoded-copy rule fails the run only while `src/consts.ts` sets `CMS_READY` to `true`; while it is `false` or unset it stays a warning, worded exactly as today.
- What counts as hardcoded copy does not change: same text-node test, same `aria-hidden` / `role="img"` exemption, same demo exemption (`StyleGuide*`, `ComponentGallery`), same message.
- Repeated CSS (rule 10) stays a warning in every case.
- Built HTML is unchanged: this phase touches no component.
- Release values: version `1.3.0`, date `2026-12-15`, tag `v1.3.0` (cut on main after merge, on the owner's yes, not by this plan).
- `npm run check`, `npm run build` and every `test:*` pass.

## Review Focus

1. A site with `CMS_READY` `false` or unset (every site `/trix-upgrade` brings to 1.3.0) keeps passing with hardcoded copy listed as a warning — Task 1 tests both settings.
2. The demo's own components never fail, whatever `CMS_READY` says — Task 1 asserts `StyleGuideProbe` is not named while it is `true`.
3. Copy inside `aria-hidden` or `role="img"` never fails — Task 1 keeps the existing "nothing else" assertions under `true`.
4. A project from `npm create trix-astro`, and one with the consent templates added, still passes `npm run check` with `CMS_READY` on — Task 1 runs `test:create` and `test:consent`.
5. An error is not printed again as a warning — Task 1 asserts no `CMS-ready warnings` block while only copy probes are present and `CMS_READY` is `true`.

---

### Task 1: Hardcoded copy fails while `CMS_READY` is on

**Files:**

- Modify: `scripts/conventions.ts` (rule 9's push at ~line 538; the header comment, lines 25–27; the rule 9 comment, line 486)
- Modify: `tests/conventions.ts` (rule 9 block, lines ~139–231)
- Modify: `TRIX.md` (Checks rule 9 at ~478 and the summary at ~487–489; the CMS-ready "What `npm run check` checks" paragraphs at ~714–748)
- Modify: `site/src/content/docs/guides/cms-ready.mdx` (~lines 70–98)
- Modify: `.agents/skills/trix-build/SKILL.md` (~line 130), `.agents/skills/trix-cms-ready/SKILL.md` (~lines 202–206)
- Modify: `CHANGELOG.md` (the Unreleased entry "`npm run check` warns on hardcoded copy", ~line 49)

**Interfaces:**

- Consumes: `cmsProblem(line: string): void` in `scripts/conventions.ts` (already used by rules 8 and 11).
- Produces: nothing new.

- [ ] **Step 1: Write the failing test.** In the rule 9 block of `tests/conventions.ts`, with the repo's `src/consts.ts` as it is (`CMS_READY` `true`) and the `CopyProbe` / `StyleGuideProbe` probes written:
  - `assert.ok(!ok, "hardcoded copy fails while CMS_READY is on")`;
  - the two `CopyProbe` lines are exactly the two already asserted ("Built for teams that ship", "Split across two lines"), and nothing else from `CopyProbe`;
  - no line names `StyleGuideProbe.astro`;
  - `assert.doesNotMatch(out, /CMS-ready warnings/, "an error is not also a warning")`.

  Then, for `export const CMS_READY = false;` and for the setting removed (the same loop rule 8 uses over `constsText.replace(ready, setting)`): `ok` is true, `out` matches `/CMS-ready warnings \(\d+\):/`, and the same two lines are named. Restore `src/consts.ts` after the loop. The `ChromeProbe` case asserts `!ok` under `true` and keeps its four named lines.

- [ ] **Step 2: Run it and watch it fail.** Run: `node tests/conventions.ts`. Expected: FAIL at "hardcoded copy fails while CMS_READY is on".
- [ ] **Step 3: Make rule 9 report through `cmsProblem`.** Replace its `warnings.push(…)` with `cmsProblem(…)`, message unchanged. Update the two comments in `scripts/conventions.ts` that say "a warning for now" to say it fails while `CMS_READY` is on and warns otherwise.
- [ ] **Step 4: Run it and watch it pass.** Run: `node tests/conventions.ts && npm run check`. Expected: both pass; `check` prints `Conventions OK.` and no `CMS-ready warnings` block.
- [ ] **Step 5: Bring the docs in step.** Every place listed under Files says hardcoded copy is an error while `CMS_READY` is on and a warning while it is off, and that only repeated CSS always warns:
  - `TRIX.md` rule 9 ends in the same way rule 8 is described; the summary reads "Rules 8, 9 and 11 are warnings while `CMS_READY` is `false` or unset; 10 always is."; the hardcoded-copy sentence moves from the "Two more only ever warn" paragraph to the paragraph that describes the failing checks, and the remaining paragraph speaks of repeated CSS alone;
  - `cms-ready.mdx` the same way ("fails on", "The first three are warnings while…", "The last is always a warning");
  - `trix-build` reads what `check` prints under `Convention problems` and under `CMS-ready warnings`;
  - `trix-cms-ready` lists hardcoded copy among the `check` failures step 4 missed;
  - `CHANGELOG.md`: "**`npm run check` fails on hardcoded copy** while `CMS_READY` is on: …same definition…. A warning while `CMS_READY` is `false`."
- [ ] **Step 6: Run the checks that guard new projects.** Run: `npm run format:check && npm run check && npm run test:create && npm run test:consent && npm run docs:build`. Expected: all pass.
- [ ] **Step 7: Commit.** `git add scripts/conventions.ts tests/conventions.ts TRIX.md site/src/content/docs/guides/cms-ready.mdx .agents/skills/trix-build/SKILL.md .agents/skills/trix-cms-ready/SKILL.md CHANGELOG.md && git commit -m "Fail npm run check on hardcoded copy while CMS_READY is on"`

### Task 2: Trix 1.3.0

**Files:**

- Modify: `package.json` (`version` and `trix.version`), `package-lock.json` (the root package's two `version` lines)
- Modify: `CHANGELOG.md` (`## Unreleased` heading)
- Modify: `ROADMAP.md` (the release paragraph ending "…1.2.4 leaves the focus ring to the browser unless the owner asks for Trix's.", ~line 62)
- Modify: `.agents/skills/trix-import-figma/convert.mjs` (`TESTED_AGAINST`, line 29), `.agents/skills/trix-import-figma/SKILL.md` (lines ~191, 192, 197)

**Interfaces:**

- Consumes: Task 1's commit on the branch.
- Produces: nothing new.

- [ ] **Step 1: Check the converter on this release.** Run: `npm run test:import-figma`. Expected: PASS. Only then set `TESTED_AGAINST` to `"1.3.0"`.
- [ ] **Step 2: Bump the version.** `package.json` `version` and `trix.version` to `1.3.0`; `package-lock.json`'s root `version` (both lines, never a dependency's). The Figma skill's table and note name `1.3.0`.
- [ ] **Step 3: Date the changelog.** `## Unreleased` becomes `## 1.3.0 — 2026-12-15`, keeping its first line ("Every Trix site is ready for a CMS from its first section.").
- [ ] **Step 4: Add the ROADMAP line.** Append to the release paragraph: "1.3.0 makes every site ready for a CMS from its first section: copy as props, a page as a run of sections, the checks that keep it so, `/trix-cms-ready` for older sites, and `Badge`, `Tag` and `SectionHeader` in the library."
- [ ] **Step 5: Verify.** Run: `npm run format:check && npm run check && npm run build && npm run test:import-figma && npm run test:create`, then the release workflow's notes extraction against the file: `awk -v v=1.3.0 'index($0, "## " v " ") == 1 { on = 1; next } on && /^## / { exit } on && (seen || NF) { seen = 1; print }' CHANGELOG.md | head -3`. Expected: all pass; the awk prints "Every Trix site is ready for a CMS from its first section." first.
- [ ] **Step 6: Commit.** `git add package.json package-lock.json CHANGELOG.md ROADMAP.md .agents/skills/trix-import-figma/convert.mjs .agents/skills/trix-import-figma/SKILL.md && git commit -m "Trix 1.3.0"`

## After merge (the owner's yes, not part of this plan)

Tag `v1.3.0` on main and push it; the Release workflow publishes the notes. The installer (`packages/create-trix-astro`, 0.4.2) is unchanged apart from two README lines, so it needs no new version.
