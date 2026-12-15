#!/usr/bin/env node
/**
 * The skills' evals name input folders in their `files`. Each one must exist
 * under that skill's `evals/files/`, or the eval has nothing to run on.
 *
 * Usage
 *   npm run test:evals
 */

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const skills = join(
  resolve(dirname(fileURLToPath(import.meta.url)), ".."),
  ".agents/skills",
);

describe("eval inputs", () => {
  let found = 0;
  let named = 0;
  for (const skill of readdirSync(skills)) {
    const evals = join(skills, skill, "evals");
    if (!existsSync(join(evals, "evals.json"))) continue;
    const { evals: list } = JSON.parse(
      readFileSync(join(evals, "evals.json"), "utf8"),
    );
    found++;
    for (const e of list)
      for (const f of e.files ?? []) {
        named++;
        it(`${skill} eval ${e.id}: ${f} exists`, () => {
          assert.ok(
            existsSync(join(evals, "files", f)),
            `${skill}/evals/files/${f} is missing`,
          );
        });
      }
  }
  // The loop above checks nothing if every evals.json or `files` list is gone.
  it("finds evals.json files and input folders to check", () => {
    assert.ok(found > 0, "no evals.json under .agents/skills");
    assert.ok(named > 0, "no eval names an input folder in `files`");
  });
});
