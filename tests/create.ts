#!/usr/bin/env node
/**
 * Checks `npm create trix-astro`: the installer run on an archive of this
 * commit — what GitHub serves it — into a throwaway folder, against a stand-in
 * for GitHub on localhost. It copies the latest release unless told otherwise,
 * the framework's own parts stay out, the project is named and stamped with
 * the commit it came from, the skills arrive.
 *
 * Usage: node tests/create.ts
 */

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const cli = join(root, "packages/create-trix-astro/bin/create-trix-astro.js");
const tmp = mkdtempSync(join(tmpdir(), "trix-create-"));
let passed = 0;
const it = async (name: string, fn: () => unknown) => {
  await fn();
  passed++;
  console.log(`ok  ${name}`);
};

// The yes-or-no choices in src/consts.ts.
const choices = [
  "PHOSPHOR_ICONS",
  "THEME_TOGGLE",
  "STICKY_NAV",
  "SKIP_LINK",
  "FOCUS_RING",
  "REQUIRED_MARK",
  "PREFETCH",
  "PAUSE_BUTTONS",
  "DEMO_PAGES",
];

// git archive honours .gitattributes export-ignore, as GitHub's tarballs do,
// and names the commit in the archive's first header, as GitHub's do. An
// archive of the tree alone names none.
const archive = (treeish: string) =>
  execFileSync(
    "git",
    ["archive", "--format=tar.gz", "--prefix=trix-x/", treeish],
    // An archive passes 1 MiB, the default output cap.
    { cwd: root, maxBuffer: 64 * 1024 * 1024 },
  );
const archives = { commit: archive("HEAD"), tree: archive("HEAD^{tree}") };
const head = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: root,
  encoding: "utf8",
}).trim();

// GitHub, as far as the installer reads it: the tags API and codeload.
const github = {
  tags: 200,
  archive: archives.commit,
  requests: [] as string[],
};
const server = createServer((req, res) => {
  github.requests.push(req.url!);
  if (req.url === "/repos/flowtrix-hub/trix/tags?per_page=100") {
    res.writeHead(github.tags, { "content-type": "application/json" });
    res.end(
      github.tags === 200
        ? JSON.stringify(
            ["nightly", "v0.9.0", "v0.10.0-beta.1", "v0.10.0", "v0.2.0"].map(
              (name) => ({ name }),
            ),
          )
        : '{"message":"API rate limit exceeded"}',
    );
  } else if (req.url!.startsWith("/flowtrix-hub/trix/tar.gz/")) {
    res.writeHead(200, { "content-type": "application/x-gzip" });
    res.end(github.archive);
  } else {
    res.writeHead(404).end();
  }
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

/** Runs the installer to the end; the server keeps answering meanwhile. */
const create = (dir: string, ...flags: string[]) => {
  github.requests = [];
  return new Promise<{ status: number | null; output: string }>((done) => {
    const child = spawn("node", [cli, dir, "--no-install", ...flags], {
      cwd: tmp,
      env: { ...process.env, CREATE_TRIX_GITHUB: origin, NO_COLOR: "1" },
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (status) => done({ status, output }));
  });
};
const manifest = (dir: string) =>
  JSON.parse(readFileSync(join(tmp, dir, "package.json"), "utf8"));

try {
  const result = await create("My Site");
  assert.equal(result.status, 0, result.output);
  const site = join(tmp, "My Site");
  const pkg = manifest("My Site");

  await it("copies the latest release: the highest version tag, not a pre-release or a branch", () => {
    assert.ok(
      github.requests.includes("/flowtrix-hub/trix/tar.gz/v0.10.0"),
      github.requests.join(" "),
    );
    assert.match(result.output, /v0\.10\.0/);
  });
  await it("the framework's own parts stay out", () => {
    for (const path of [
      "site",
      "packages",
      "tests/create.ts",
      "tests/consent.ts",
      "tests/components.ts",
      "tests/scratch.ts",
      "tests/visual-check.ts",
      "tests/fixtures/pages",
      ".github/scripts",
      ".github/workflows/publish-installer.yml",
      ".github/workflows/release.yml",
      ".github/workflows/update-astro.yml",
      ".gitattributes",
      ".claude/launch.json",
      "ROADMAP.md",
    ])
      assert.ok(!existsSync(join(site, path)), path);
  });
  await it("every test a site keeps has its fixtures", () => {
    const tests = join(site, "tests");
    for (const file of readdirSync(tests).filter((f) => f.endsWith(".ts")))
      for (const [, path] of readFileSync(join(tests, file), "utf8").matchAll(
        /["'`](tests\/fixtures\/[^"'`]+)["'`]/g,
      ))
        assert.ok(existsSync(join(site, path)), `${file} needs ${path}`);
  });
  await it("the project is named after its folder and stamped with the commit it came from", () => {
    assert.equal(pkg.name, "my-site");
    assert.equal(pkg.version, "0.1.0");
    assert.equal(pkg.trix.commit, head);
    assert.match(pkg.trix.created, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(pkg.trix.version);
    assert.equal(pkg.repository, undefined);
  });
  await it("Trix's licence stays beside the project's, and the project is never published", () => {
    assert.match(readFileSync(join(site, "LICENSE-TRIX"), "utf8"), /MIT/);
    assert.ok(!existsSync(join(site, "LICENSE")));
    assert.match(
      readFileSync(join(site, "THIRD-PARTY-NOTICES.md"), "utf8"),
      /\[LICENSE-TRIX\]\(LICENSE-TRIX\)/,
    );
    assert.equal(pkg.license, undefined);
    assert.equal(pkg.private, true);
  });
  await it("the agents' guide leaves out the docs site", () => {
    const agents = readFileSync(join(site, "AGENTS.md"), "utf8");
    assert.doesNotMatch(agents, /The docs site/);
    assert.match(agents, /\n\n## Astro's own guides/);
  });
  await it("without a terminal nothing is asked, and every choice is off until the owner says yes", () => {
    const consts = readFileSync(join(site, "src/consts.ts"), "utf8");
    assert.match(consts, /COLOR_MODE: [^=]+= "light";/);
    for (const name of choices)
      assert.match(consts, new RegExp(`${name}: boolean = false;`), name);
    assert.match(consts, /NOINDEX_ROUTES: string\[\] = \["\/404"\];/);
    assert.doesNotMatch(
      readFileSync(join(site, "public/_headers"), "utf8"),
      /Strict-Transport-Security/,
    );
    assert.match(
      readFileSync(join(site, "public/_headers"), "utf8"),
      /\/_astro\/\*\n {2}Cache-Control/,
    );
    assert.doesNotMatch(
      readFileSync(join(site, ".github/workflows/ci.yml"), "utf8"),
      /schedule:|cron:/,
    );
    assert.ok(!existsSync(join(site, "wrangler.jsonc")));
    assert.equal(pkg.devDependencies.wrangler, undefined);
    const project = readFileSync(join(site, "PROJECT.md"), "utf8");
    const section = project.split("## Choices")[1].split("\n## ")[0];
    assert.equal(section.match(/Not asked yet, so off\./g)?.length, 14);
    assert.doesNotMatch(section, / —\n/);
    assert.match(result.output, /Left for later, so off for now: Colour mode,/);
  });
  await it("local secrets stay out of git: .env.local, .env.*.local, .dev.vars", () => {
    execFileSync("git", ["init", "-q"], { cwd: site });
    const secrets = [".env.local", ".env.production.local", ".dev.vars"];
    const ignored = execFileSync("git", ["check-ignore", ...secrets], {
      cwd: site,
      encoding: "utf8",
    });
    assert.deepEqual(ignored.trim().split("\n"), secrets);
  });
  await it("nothing points at what stayed behind", () => {
    assert.ok(
      !Object.keys(pkg.scripts).some((s) =>
        /^(docs:|test:(create|consent|components))/.test(s),
      ),
    );
    assert.equal(pkg.devDependencies["@astrojs/mdx"], undefined);
  });
  await it("the framework's CI, which checks the project the way it checks the framework", () => {
    assert.match(
      readFileSync(join(site, ".github/workflows/ci.yml"), "utf8"),
      /tests\/browsers\.ts/,
    );
  });
  await it("a site's own guide and prop checks pass once its home page is its own", () => {
    const modules = join(site, "node_modules");
    symlinkSync(join(root, "node_modules"), modules);
    try {
      copyFileSync(
        join(site, "src/pages/404.astro"),
        join(site, "src/pages/index.astro"),
      );
      // HeroHome is a placeholder each site makes its own.
      const hero = join(site, "src/components/content/HeroHome.astro");
      const src = readFileSync(hero, "utf8");
      const prop = "  eyebrow?: string;\n";
      assert.ok(src.includes(prop));
      writeFileSync(
        hero,
        src.replace(
          prop,
          `${prop}  /** A site's own prop. */\n  note?: string;\n`,
        ),
      );
      for (const test of ["tests/cms-guide.ts", "tests/props.ts"])
        execFileSync("node", [test], { cwd: site, stdio: "pipe" });
    } finally {
      unlinkSync(modules);
    }
  });
  await it("a README of its own", () => {
    assert.match(
      readFileSync(join(site, "README.md"), "utf8"),
      /^# My Site\n\nBuilt with \[Trix\]/,
    );
  });
  await it("--recommended takes every Trix recommendation, and says so in PROJECT.md", async () => {
    const taken = await create("taken", "--recommended");
    assert.equal(taken.status, 0, taken.output);
    const dir = join(tmp, "taken");
    const consts = readFileSync(join(dir, "src/consts.ts"), "utf8");
    assert.match(consts, /COLOR_MODE: [^=]+= "auto";/);
    // Every switch Trix recommends is on; the focus ring it recommends off.
    for (const name of choices)
      assert.match(
        consts,
        new RegExp(`${name}: boolean = ${name !== "FOCUS_RING"};`),
        name,
      );
    assert.match(consts, /"\/style-guide", "\/components"\]/);
    assert.match(
      readFileSync(join(dir, "public/_headers"), "utf8"),
      /Strict-Transport-Security/,
    );
    assert.match(
      readFileSync(join(dir, ".github/workflows/ci.yml"), "utf8"),
      /schedule:\n {4}- cron:/,
    );
    assert.ok(manifest("taken").devDependencies.wrangler);
    const project = readFileSync(join(dir, "PROJECT.md"), "utf8");
    assert.match(
      project,
      /`auto`: Trix's recommendations, taken with --recommended, \d{4}-\d{2}-\d{2}\./,
    );
    assert.doesNotMatch(project, /Not asked yet/);
    assert.doesNotMatch(taken.output, /Left for later/);
  });
  await it("a Cloudflare config of its own, when the owner wants Cloudflare", () => {
    const wrangler = readFileSync(join(tmp, "taken", "wrangler.jsonc"), "utf8");
    assert.match(wrangler, /"name": "taken"/);
    // `wrangler preview`, which Workers Builds runs for every branch but the
    // production one, refuses a config without a previews block.
    assert.match(wrangler, /"previews": \{\}/);
    assert.match(wrangler, /"observability": \{\n {4}"enabled": true,/);
  });
  await it("the SEO audit knows Trix's placeholders, byte for byte", () => {
    const audit = readFileSync(join(root, "scripts/seo/audit.ts"), "utf8");
    for (const file of [
      "og-image.jpg",
      "favicon.ico",
      "favicon.svg",
      "apple-touch-icon.png",
    ]) {
      const sha = createHash("sha256")
        .update(readFileSync(join(root, "public", file)))
        .digest("hex");
      assert.ok(
        audit.includes(sha),
        `${file} changed: update scripts/seo/audit.ts`,
      );
    }
  });
  await it("components, styles and skills arrive — the skill links included", () => {
    assert.ok(existsSync(join(site, "src/components/wrapper/Row.astro")));
    assert.ok(existsSync(join(site, "src/styles/tokens.css")));
    assert.ok(existsSync(join(site, ".claude/skills/trix-cms/SKILL.md")));
    assert.ok(existsSync(join(site, ".claude/skills/trix-cms-ready/SKILL.md")));
  });
  await it("refuses a folder that isn't empty", async () => {
    assert.equal((await create("My Site")).status, 1);
  });

  await it("--ref copies the tag, branch or commit it names, without asking GitHub for tags", async () => {
    const pinned = await create("pinned", "--ref", "v0.9.0");
    assert.equal(pinned.status, 0, pinned.output);
    assert.deepEqual(github.requests, ["/flowtrix-hub/trix/tar.gz/v0.9.0"]);
    const equals = await create("equals", "--ref=feature/nav");
    assert.equal(equals.status, 0, equals.output);
    assert.deepEqual(github.requests, [
      "/flowtrix-hub/trix/tar.gz/feature/nav",
    ]);
  });
  await it("refuses a --ref that could reach outside the repository", async () => {
    const result = await create("outside", "--ref", "../../other/repo");
    assert.equal(result.status, 1, result.output);
    assert.deepEqual(github.requests, []);
  });
  await it("copies main, and says so, when GitHub won't name the latest release", async () => {
    github.tags = 403;
    const result = await create("limited");
    github.tags = 200;
    assert.equal(result.status, 0, result.output);
    assert.ok(
      github.requests.includes("/flowtrix-hub/trix/tar.gz/main"),
      github.requests.join(" "),
    );
    assert.match(
      result.output,
      /latest Trix release[\s\S]*copies main[\s\S]*--ref/,
    );
    // The archive still names its commit, so the stamp holds.
    assert.equal(manifest("limited").trix.commit, head);
  });
  await it("says so when the download doesn't name its commit, and leaves the stamp out", async () => {
    github.archive = archives.tree;
    const result = await create("unstamped");
    github.archive = archives.commit;
    assert.equal(result.status, 0, result.output);
    assert.equal(manifest("unstamped").trix.commit, undefined);
    assert.match(result.output, /commit/i);
    assert.match(result.output, /trix\.commit/);
  });
} finally {
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`\n${passed} installer checks pass.`);
