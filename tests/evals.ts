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
  for (const skill of readdirSync(skills)) {
    const evals = join(skills, skill, "evals");
    if (!existsSync(join(evals, "evals.json"))) continue;
    const { evals: list } = JSON.parse(
      readFileSync(join(evals, "evals.json"), "utf8"),
    );
    for (const e of list)
      for (const f of e.files ?? [])
        it(`${skill} eval ${e.id}: ${f} exists`, () => {
          assert.ok(
            existsSync(join(evals, "files", f)),
            `${skill}/evals/files/${f} is missing`,
          );
        });
  }
});
