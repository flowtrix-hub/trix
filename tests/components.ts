#!/usr/bin/env node
/**
 * Components where /components never shows them, each one a bug once: tab
 * labels and field labels in any script, two Tabs on one page, a component
 * inside a Marquee, theme-invert inside nested themes, an autoplaying Slider
 * under reduced motion, photos in a Modal, text laid out as a row, a reveal
 * around the hero, and Astro's ClientRouter swapping pages without
 * reloading them — then the whole site under the CSP that `CSP` in
 * src/consts.ts turns on. Also the slot helpers (src/utils/slots.ts), checked
 * against how a browser reads the same HTML.
 *
 * A scratch copy of the framework with the pages in tests/fixtures/pages and
 * those in `pages` below, ClientRouter in the layout and the color mode on its default, auto, built and driven in
 * Chrome; then rebuilt with the CSP on and ClientRouter out. Framework only:
 * projects don't get it.
 *
 * Usage: node tests/components.ts
 */

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { launch, serve } from "../scripts/measure/browser.ts";
import type { Page } from "playwright-core";
import { scratchProject } from "./scratch.ts";
import {
  compareBy,
  distance,
  meets,
  pageRange,
  valuesOf,
} from "../src/utils/filter.ts";
import {
  type DefaultTreeAdapterTypes,
  defaultTreeAdapter,
  html as namespaces,
  parseFragment,
  serialize,
} from "parse5";
import { sendProblem, toJson } from "../src/utils/form.ts";
import { decimalsOf, numberFormat } from "../src/utils/counter.ts";
import {
  hasFileInput,
  slotContent,
  topElements,
  withoutComments,
  withoutIds,
} from "../src/utils/slots.ts";

// What a browser builds from slot HTML inside a <div>, as HTML, with comments
// and, when asked, ids taken out. An oracle for the slot helpers, which edit
// the source instead of reserializing it.
type Parsed = DefaultTreeAdapterTypes.ChildNode;
const host = defaultTreeAdapter.createElement("div", namespaces.NS.HTML, []);
const parse = (html: string) =>
  parseFragment(host, html, { sourceCodeLocationInfo: true });
const canon = (nodes: Parsed[], ids = false): string => {
  const clean = (list: Parsed[]): Parsed[] =>
    list.flatMap((node) => {
      if (node.nodeName === "#comment") return [];
      if (ids && "attrs" in node)
        node.attrs = node.attrs.filter((a) => a.name !== "id");
      if ("childNodes" in node) node.childNodes = clean(node.childNodes);
      if ("content" in node)
        node.content.childNodes = clean(node.content.childNodes);
      return [node];
    });
  const wrap = defaultTreeAdapter.createDocumentFragment();
  for (const node of clean(nodes)) defaultTreeAdapter.appendChild(wrap, node);
  return serialize(wrap);
};
const built = (html: string, ids = false) => canon(parse(html).childNodes, ids);
// Every element the browser builds, as its tag and attributes; with
// `located`, only those that come from the HTML itself.
const elements = (html: string, located = false) => {
  const found = new Set<string>();
  const walk = (nodes: Parsed[]) => {
    for (const node of nodes) {
      if (!("tagName" in node)) continue;
      if (!located || node.sourceCodeLocation)
        found.add(`${node.tagName} ${JSON.stringify(node.attrs)}`);
      walk(node.childNodes);
      if ("content" in node) walk(node.content.childNodes);
    }
  };
  walk(parse(html).childNodes);
  return found;
};
const live = (html: string) =>
  [...elements(html)].some((element) => /"name":"on/.test(element));
const slot = (html: string) => ({
  has: () => true,
  render: async () => html,
});
// Random slots from the pieces the HTML tokenizer treats specially. Seeded,
// so a failure repeats.
let seed = 1;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pieces = [
  ..."<>\"'= /!-?ax",
  ...["<!--", "-->", "--!>", "<!-->", "<?", "</", "</3", "<!x", "]]>"],
  ...[" id=", ' id="i"', "id", " title=", "&lt;", "<![CDATA["],
  ...[
    "<p",
    "<p>",
    "</p>",
    "<span",
    "</span>",
    "<div>",
    "</div>",
    "<b>",
    "</b>",
  ],
  ...["<img src=x>", "<br/>", "<svg>", "</svg>", "<math>", "</math>"],
  ...["<style>", "</style>", "<textarea>", "</textarea>", "<title>"],
  ...["<script>", "</script>", "<template>", "</template>", "<noscript>"],
  ...["<foreignObject>", "</foreignObject>", "</title>", "</noscript>"],
];
const sample = () =>
  Array.from(
    { length: 1 + Math.floor(random() * 14) },
    () => pieces[Math.floor(random() * pieces.length)],
  ).join("");

// Takes a token out of every rule that declares it, the way a site still on an
// older tokens.css looks: the component's own fallback is all that is left.
const dropToken = (page: Page, name: string) =>
  page.evaluate((token) => {
    const walk = (rules: CSSRuleList) => {
      for (const rule of rules) {
        if ("cssRules" in rule) walk(rule.cssRules as CSSRuleList);
        const { style } = rule as CSSStyleRule;
        if (style?.getPropertyValue(token)) style.removeProperty(token);
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
  }, name);

// Test pages beside tests/fixtures/pages, each with what its checks measure.
const picture = (width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="gray"/></svg>`,
  )}`;
const pages: Record<string, string> = {
  "slider-auto.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Slider from "@/components/interactive/Slider.astro";
---
<Layout title="Slider auto">
  <Slider label="Auto" playback="auto">
    {[1, 2, 3, 4].map((n) => <p>Slide {n}</p>)}
  </Slider>
</Layout>`,
  "slider-bare.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Slider from "@/components/interactive/Slider.astro";
---
<Layout title="Slider bare">
  <Slider label="Bare" arrows={false} markers={false}>
    {[1, 2, 3, 4].map((n) => <p>Slide {n}</p>)}
  </Slider>
</Layout>`,
  "modal-photos.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Button from "@/components/Button.astro";
import Modal from "@/components/interactive/Modal.astro";
import Slider from "@/components/interactive/Slider.astro";
---
<Layout title="Modal photos">
  <Button data-modal-open="small">Small</Button>
  <Button data-modal-open="full">Full screen</Button>
  <Modal id="small" label="Photos">
    <Slider label="Photos">
      <img src="${picture(800, 2400)}" width="800" height="2400" alt="Tall" />
      <img src="${picture(2400, 800)}" width="2400" height="800" alt="Wide" />
    </Slider>
  </Modal>
  <Modal id="full" label="Photos" variant="full-screen">
    <Slider label="Photos">
      <img src="${picture(800, 2400)}" width="800" height="2400" alt="Tall" />
      <img src="${picture(2400, 800)}" width="2400" height="800" alt="Wide" />
    </Slider>
  </Modal>
</Layout>`,
  "text-rows.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Icon from "@/components/media/Icon.astro";
---
<Layout title="Text rows">
  <div>
  <p id="row" class="text-style-small flex-horizontal-nowrap" style="gap: 1rem"><Icon name="check" /><span>Row</span></p>
  <span id="inline" class="text-style-small display-inline-flex" style="gap: 1rem"><Icon name="check" /><span>Inline</span></span>
  <p id="grid" class="text-style-small grid-autofit"><span>One</span><span>Two</span></p>
  <p id="block" class="text-style-main">Block text keeps its trim.</p>
  </div>
</Layout>`,
  "reveal-hero.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Section from "@/components/wrapper/Section.astro";
---
<Layout title="Reveal hero">
  <Section animate>
    <p>Hello</p>
    <img id="hero" src="/og-image.jpg" width="1200" height="630" alt="" fetchpriority="high" />
  </Section>
</Layout>`,
  "img-alt.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Img from "@/components/media/Img.astro";
import logo from "@/assets/logo/logo.svg";
---
<Layout title="Img alt">
  <div id="imgs">
    <Img src="/og-image.jpg" width={1200} height={630} />
    <Img src="/og-image.jpg" width={1200} height={630} alt="A dome" />
    <Img src={logo} />
    <Img src={logo} alt="Trix" />
    <Img src="/og-image.jpg" width={1200} height={630} role="img" aria-label="Sales by month" />
  </div>
</Layout>`,
  "card-slots.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Card from "@/components/item/Card.astro";
---
<Layout title="Card slots">
  <div id="a"><Card heading="A & B" text="Plain" buttonLabel="Read" buttonHref="/a" /></div>
  <div id="b">
    <Card buttonLabel="Read" buttonHref="/b">
      <Fragment slot="eyebrow">New <em>here</em></Fragment>
      <Fragment slot="heading">Built <em>fast</em></Fragment>
      <Fragment slot="text">One<br />two</Fragment>
    </Card>
  </div>
  <div id="c"><Card heading="<em>raw</em>" /></div>
  <div id="d">
    <Card heading="Prop heading" text="Prop text" eyebrow="Prop eyebrow">
      <Fragment slot="heading">Slot <em>heading</em></Fragment>
      <Fragment slot="text">Slot <em>text</em></Fragment>
      <Fragment slot="eyebrow">Slot <em>eyebrow</em></Fragment>
    </Card>
  </div>
  <div id="e">
    <Card>
      <Fragment slot="heading">Only <em>slots</em></Fragment>
    </Card>
  </div>
</Layout>`,
  "badge-tag.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Section from "@/components/wrapper/Section.astro";
import Badge from "@/components/typography/Badge.astro";
import Tag from "@/components/typography/Tag.astro";
const long = Array.from({ length: 40 }, () => "word").join(" ");
const unbroken = "Supercalifragilistic".repeat(12);
---
<Layout title="Badge and Tag">
  <div>
    <Badge id="b-green">Live</Badge>
    <Badge id="b-quiet" tone="quiet">Preview</Badge>
    <Badge id="b-amber" tone="amber">Draft</Badge>
    <Badge id="b-small" size="small">Ready</Badge>
    <Badge id="b-live" live>Live</Badge>
    <Tag id="t-green">Feature</Tag>
    <Tag id="t-neutral" tone="neutral">Step one</Tag>
    <ul><Tag id="t-li" tag="li">Item</Tag></ul>
  </div>
  <div class="theme-dark"><Badge id="b-dark">Live</Badge><Tag id="t-dark">Feature</Tag><Tag id="t-dark-neutral" tone="neutral">Step</Tag></div>
  <div class="theme-brand"><Badge id="b-brand">Live</Badge><Tag id="t-brand">Feature</Tag><Tag id="t-brand-neutral" tone="neutral">Step</Tag></div>
  <div id="empty"><Badge>{""}</Badge><Tag>{undefined}</Tag><Badge render={false}>x</Badge></div>
  <div id="narrow" style="width: 12rem">
    <Badge>{long}</Badge><Tag>{long}</Tag>
    <Badge>{unbroken}</Badge><Tag>{unbroken}</Tag>
  </div>
  <ul id="in-li">
    <li><Badge>New</Badge> A feature in a list</li>
    <li><Tag>Tag</Tag> Another feature</li>
  </ul>
  <Section dir="rtl" lang="ar">
    <div><Badge id="b-rtl" live>مباشر</Badge></div>
  </Section>
</Layout>`,
  "section-header.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Section from "@/components/wrapper/Section.astro";
import SectionHeader from "@/components/wrapper/SectionHeader.astro";
import Eyebrow from "@/components/typography/Eyebrow.astro";
import Heading from "@/components/typography/Heading.astro";
import Paragraph from "@/components/typography/Paragraph.astro";
import ButtonWrapper from "@/components/wrapper/ButtonWrapper.astro";
import Button from "@/components/Button.astro";
import Badge from "@/components/typography/Badge.astro";
---
<Layout title="SectionHeader">
  <Section>
    <SectionHeader id="split">
      <div>
        <Eyebrow>Label</Eyebrow>
        <Heading>A heading that says what the section is for</Heading>
        <Paragraph>One line of support under it, as a lede.</Paragraph>
      </div>
      <Button element="link" href="/">Action</Button>
    </SectionHeader>
    <SectionHeader id="split-bare">
      <div>
        <Eyebrow>Label</Eyebrow>
        <Heading>A title with no action</Heading>
      </div>
    </SectionHeader>
    <SectionHeader id="split-two">
      <div>
        <Eyebrow>Label</Eyebrow>
        <Heading>A title with two actions</Heading>
        <Paragraph>Support.</Paragraph>
      </div>
      <ButtonWrapper>
        <Button element="link" href="/">One</Button>
        <Button element="link" href="/" emphasis="secondary">Two</Button>
      </ButtonWrapper>
    </SectionHeader>
    <SectionHeader id="centered" align="centered">
      <Eyebrow>Label</Eyebrow>
      <Heading>A centred heading</Heading>
      <Paragraph>One line of support under it, as a lede.</Paragraph>
      <ButtonWrapper>
        <Button element="link" href="/">Action</Button>
      </ButtonWrapper>
    </SectionHeader>
    <SectionHeader id="split-heading">
      <div>
        <Heading>Heading first</Heading>
        <Paragraph>Support.</Paragraph>
      </div>
      <Button element="link" href="/">Action</Button>
    </SectionHeader>
    <SectionHeader id="split-lone">
      <Heading>Build <em>faster</em> sites</Heading>
      <Button element="link" href="/">Action</Button>
    </SectionHeader>
    <SectionHeader id="centered-heading" align="centered">
      <Heading>Heading first</Heading>
      <Paragraph>Support.</Paragraph>
    </SectionHeader>
    <SectionHeader id="centered-block" align="centered">
      <div>
        <Eyebrow>Label</Eyebrow>
        <Heading>A centred heading that runs wider than the lede under it</Heading>
        <Paragraph>One line of support under the heading, long enough to run past sixty characters and wrap.</Paragraph>
      </div>
      <Button element="link" href="/">Action</Button>
    </SectionHeader>
    <SectionHeader id="centered-label" align="centered">
      <Badge live>New</Badge>
      <Heading>A label first</Heading>
    </SectionHeader>
    <SectionHeader id="centered-wrapped" align="centered">
      <div>
        <Heading>Heading first</Heading>
        <Paragraph>Support.</Paragraph>
      </div>
    </SectionHeader>
    <SectionHeader id="split-rtl" dir="rtl" lang="ar">
      <div>
        <Eyebrow>تسمية</Eyebrow>
        <Heading>عنوان القسم</Heading>
        <Paragraph>سطر واحد تحته.</Paragraph>
      </div>
      <Button element="link" href="/">إجراء</Button>
    </SectionHeader>
    <SectionHeader id="first-two" align="centered">
      <ButtonWrapper>
        <Button element="link" href="/">One</Button>
        <Button element="link" href="/" emphasis="secondary">Two</Button>
      </ButtonWrapper>
    </SectionHeader>
    <SectionHeader id="first-two-split">
      <ButtonWrapper>
        <Button element="link" href="/">One</Button>
        <Button element="link" href="/" emphasis="secondary">Two</Button>
      </ButtonWrapper>
    </SectionHeader>
    <SectionHeader id="first-lone">
      <Button element="link" href="/">Action</Button>
    </SectionHeader>
    <div id="off"><SectionHeader render={false}><p>Never printed</p></SectionHeader></div>
    <div id="blank">
      <SectionHeader align="centered">
        <Eyebrow>{""}</Eyebrow>
        <Heading>{""}</Heading>
        <Paragraph>{""}</Paragraph>
      </SectionHeader>
      <SectionHeader>{/* nothing yet */}</SectionHeader>
    </div>
  </Section>
</Layout>`,
  "breadcrumbs-head.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Breadcrumbs from "@/components/global/Breadcrumbs.astro";
import { breadcrumbTrail } from "@/utils/schema.ts";
const items = [{ label: "Home", href: "/" }, { label: "Here" }];
---
<Layout title="Breadcrumbs head" schema={[breadcrumbTrail(items, Astro.url)]}>
  <Breadcrumbs items={items} />
</Layout>`,
  "chrome-custom.astro": `---
import Nav from "@/components/global/Nav.astro";
import Footer from "@/components/global/Footer.astro";
const links = [{ label: "Pricing", href: "/pricing" }];
---
<Nav
  links={links}
  menuLabel="Open menu"
  themeDarkLabel="Dark please"
  themeLightLabel="Light please"
  cta={{ label: "Book a call", href: "/book" }}
/>
<Footer
  links={links}
  legal={[{ label: "Privacy", href: "/privacy" }]}
  copyright="Acme"
/>`,
  "chrome-consent.astro": `---
import Footer from "@/components/global/Footer.astro";
---
<Footer consentLabel="Cookie settings" />
<Footer consentLabel="Cookie settings" links={[]} />`,
  "tabs-off.astro": `---
import Layout from "@/layouts/BaseLayout.astro";
import Tabs from "@/components/interactive/Tabs.astro";
import TabLink from "@/components/interactive/TabLink.astro";
---
<Layout title="Tabs off">
  <Tabs render={false}>
    <Fragment slot="links"><TabLink>One</TabLink></Fragment>
    <p>One</p>
  </Tabs>
</Layout>`,
  // A Nav with a button, in the site's styles: chrome-custom has none.
  "chrome-cta.astro": `---
import "@/styles/global.css";
import Nav from "@/components/global/Nav.astro";
---
<Nav
  links={[{ label: "Pricing", href: "/pricing" }]}
  cta={{ label: "Book a call", href: "/book" }}
/>`,
  "chrome-empty.astro": `---
import Nav from "@/components/global/Nav.astro";
---
<Nav links={[]} />`,
};

const root = resolve(import.meta.dirname, "..");
const tmp = mkdtempSync(join(tmpdir(), "trix-components-"));
const site = join(tmp, "site");
const failures: string[] = [];
let passed = 0;
const it = async (name: string, fn: () => Promise<unknown>) => {
  try {
    await fn();
    passed++;
    console.log(`ok    ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(
      `FAIL  ${name}\n${String(error)
        .split("\n")
        .slice(0, 6)
        .map((line) => `      ${line}`)
        .join("\n")}`,
    );
  }
};

try {
  const edit = scratchProject(root, site);
  cpSync(join(root, "tests/fixtures/pages"), join(site, "src/pages/test"), {
    recursive: true,
  });
  for (const [name, text] of Object.entries(pages))
    writeFileSync(join(site, "src/pages/test", name), text);
  edit(
    "src/layouts/BaseLayout.astro",
    'import Reveal from "@/components/utility/Reveal.astro";',
    'import Reveal from "@/components/utility/Reveal.astro";\nimport { ClientRouter } from "astro:transitions";',
  );
  edit(
    "src/layouts/BaseLayout.astro",
    "<BaseHead {...seo} />",
    "<BaseHead {...seo} />\n    <ClientRouter />",
  );
  execFileSync("npm", ["run", "build"], {
    cwd: site,
    stdio: ["ignore", "ignore", "inherit"],
  });

  const { origin, server } = await serve(join(site, "dist"));
  const browser = await launch();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const selected = (block: number) =>
    page.evaluate(
      (n) =>
        [
          ...document
            .querySelectorAll(".tabs_wrap")
            [n].querySelectorAll(".tabs_link"),
        ].findIndex((link) => link.getAttribute("aria-selected") === "true"),
      block,
    );

  try {
    await it("an Img without alt is hidden as ornament; one with alt is not", async () => {
      await page.goto(`${origin}/test/img-alt`);
      const imgs = page.locator("#imgs img");
      const hidden = await imgs.evaluateAll((all) =>
        all.map((i) => [i.getAttribute("alt"), i.getAttribute("aria-hidden")]),
      );
      assert.deepEqual(hidden, [
        ["", "true"],
        ["A dome", null],
        ["", "true"],
        ["Trix", null],
        ["", null],
      ]);
    });
    await it("Card prints its props as text and takes markup in slots", async () => {
      await page.goto(`${origin}/test/card-slots`);
      const text = async (selector: string) =>
        ((await page.locator(selector).first().textContent()) ?? "").trim();
      assert.equal(await text("#a .heading"), "A & B");
      assert.equal(await text("#a .sr-only"), ": A & B");
      assert.equal(await page.locator("#b .eyebrow_text em").count(), 1);
      assert.equal(await page.locator("#b .heading em").count(), 1);
      assert.equal(await page.locator("#b .card_content p br").count(), 1);
      assert.equal(await text("#b .sr-only"), ": Built fast");
      assert.equal(await page.locator("#c .heading em").count(), 0);
      assert.equal(await text("#c .heading"), "<em>raw</em>");
      // A slot wins over the prop of the same name: only its markup prints.
      assert.equal(await text("#d .heading"), "Slot heading");
      assert.equal(
        await page.locator("#d .card_content p").last().textContent(),
        "Slot text",
      );
      assert.equal(await text("#d .eyebrow_text"), "Slot eyebrow");
      assert.equal(await page.locator("#d .heading em").count(), 1);
      assert.equal(await page.locator("#d").getByText("Prop").count(), 0);
      // Slots with no prop and no `buttonLabel` still count as worded.
      assert.equal(await page.locator("#e .card_content").count(), 1);
      assert.equal(await text("#e .heading"), "Only slots");
      assert.equal(await page.locator("#e a, #e button").count(), 0);
    });
    // Its tag and classes, a text-style class left out.
    const shape = (selector: string) =>
      page
        .locator(selector)
        .evaluate((el) => [
          el.tagName.toLowerCase(),
          ...[...el.classList].filter((c) => !c.startsWith("text-style-")),
        ]);
    await it("Badge: a tone, a size and a live dot are classes beside the root", async () => {
      await page.goto(`${origin}/test/badge-tag`);
      assert.deepEqual(await shape("#b-green"), ["span", "badge_wrap"]);
      assert.deepEqual(await shape("#b-amber"), [
        "span",
        "badge_wrap",
        "amber",
      ]);
      assert.deepEqual(await shape("#b-quiet"), [
        "span",
        "badge_wrap",
        "quiet",
      ]);
      assert.deepEqual(await shape("#b-small"), [
        "span",
        "badge_wrap",
        "small",
      ]);
      assert.deepEqual(await shape("#b-live"), ["span", "badge_wrap", "live"]);
      const before = (selector: string) =>
        page
          .locator(selector)
          .evaluate((el) => getComputedStyle(el, "::before").content);
      assert.notEqual(await before("#b-live"), "none", "a dot when live");
      assert.equal(await before("#b-green"), "none", "no dot otherwise");
      // The text style's trim margins would pull the dot below the middle.
      assert.deepEqual(
        await page.locator("#b-live").evaluate((el) => {
          const dot = getComputedStyle(el, "::before");
          return [dot.marginTop, dot.marginBottom];
        }),
        ["0px", "0px"],
        "the dot is centred",
      );
      const grounds = await Promise.all(
        ["#b-green", "#b-quiet", "#b-amber"].map((selector) =>
          page
            .locator(selector)
            .evaluate((el) => getComputedStyle(el).backgroundColor),
        ),
      );
      assert.equal(new Set(grounds).size, 3, grounds.join(" · "));
    });
    await it("Tag: green or neutral, as a span or a list item", async () => {
      assert.deepEqual(await shape("#t-green"), ["span", "tag_wrap"]);
      assert.deepEqual(await shape("#t-neutral"), [
        "span",
        "tag_wrap",
        "neutral",
      ]);
      assert.deepEqual(await shape("#t-li"), ["li", "tag_wrap"]);
    });
    await it("Badge and Tag take the roles of the theme around them", async () => {
      // The pill's colour, and the role as its parent's theme sets it.
      const colors = (selector: string, name = "--positive-text") =>
        page.locator(selector).evaluate((el, name) => {
          const parent = el.parentElement!;
          const role = getComputedStyle(parent).getPropertyValue(name).trim();
          const probe = parent.appendChild(document.createElement("span"));
          probe.style.color = role;
          const expected = getComputedStyle(probe).color;
          probe.remove();
          return { role, color: getComputedStyle(el).color, expected };
        }, name);
      for (const part of ["b", "t"]) {
        const light = await colors(`#${part}-green`);
        const dark = await colors(`#${part}-dark`);
        const brand = await colors(`#${part}-brand`);
        for (const theme of [light, dark, brand]) {
          assert.ok(theme.role, "the theme sets --positive-text");
          assert.equal(theme.color, theme.expected, `${part}: theme colour`);
        }
        assert.notEqual(dark.color, light.color, `${part}: dark differs`);
      }
      // A neutral Tag takes --text-2, which differs between light and dark.
      const neutral = [
        await colors("#t-neutral", "--text-2"),
        await colors("#t-dark-neutral", "--text-2"),
        await colors("#t-brand-neutral", "--text-2"),
      ];
      for (const theme of neutral) {
        assert.ok(theme.role, "the theme sets --text-2");
        assert.equal(theme.color, theme.expected, "neutral Tag: theme colour");
      }
      assert.notEqual(
        neutral[1].color,
        neutral[0].color,
        "neutral: dark differs",
      );
      // Brand sets the same green as light, so only the role is compared.
    });
    await it("an empty Badge or Tag prints nothing", async () => {
      assert.equal(
        await page.locator("#empty").evaluate((el) => el.children.length),
        0,
      );
    });
    await it("a long Badge or Tag wraps inside a narrow column", async () => {
      const { column, children } = await page
        .locator("#narrow")
        .evaluate((narrow) => ({
          column: narrow.getBoundingClientRect().right,
          children: [...narrow.children].map((child) => ({
            right: child.getBoundingClientRect().right,
            overflow: child.scrollWidth - child.clientWidth,
          })),
        }));
      assert.equal(
        children.length,
        4,
        "a badge and a tag, worded and unbroken",
      );
      for (const { right, overflow } of children) {
        assert.ok(right <= column, `${right} > ${column}`);
        // max-width clamps the box; text that never wraps spills out of it.
        assert.ok(overflow <= 0, `the text runs ${overflow}px past its box`);
      }
    });
    await it("a Badge or Tag opening a list item keeps its place", async () => {
      // Base pulls a list item's opening text style up to its marker's line.
      assert.deepEqual(
        await page
          .locator("#in-li li > :first-child")
          .evaluateAll((all) =>
            all.map((el) => getComputedStyle(el).marginTop),
          ),
        ["0px", "0px"],
      );
    });
    await it("right to left: a live Badge's dot comes before its text", async () => {
      const { box, text, padding, dot } = await page
        .locator("#b-rtl")
        .evaluate((badge) => {
          const words = [...badge.childNodes].find(
            (node) =>
              node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
          )!;
          const range = document.createRange();
          range.selectNodeContents(words);
          return {
            box: badge.getBoundingClientRect().toJSON(),
            text: range.getBoundingClientRect().toJSON(),
            padding: parseFloat(getComputedStyle(badge).paddingRight),
            dot: parseFloat(getComputedStyle(badge, "::before").width),
          };
        });
      // Between the badge's right edge and its text: the padding, then the dot.
      assert.ok(dot > 0, "a dot");
      assert.ok(
        box.right - text.right >= padding + dot,
        `${box.right - text.right} < ${padding} + ${dot}`,
      );
    });
    // Boxes in the page's coordinates, read in one go: a resize the page is
    // still answering, such as Nav's menu after its media query, moves them
    // all alike. `:has(> #id)` is the box a header sits in.
    const boxes = (...selectors: string[]) =>
      page.evaluate(
        (list) =>
          list.map((selector) =>
            document.querySelector(selector)!.getBoundingClientRect().toJSON(),
          ),
        selectors,
      );
    // A space token in px, as the page resolves it at its current width.
    const space = (token: string) =>
      page.evaluate((name) => {
        const probe = document.body.appendChild(document.createElement("div"));
        probe.style.cssText = `position: absolute; height: var(${name})`;
        const height = probe.getBoundingClientRect().height;
        probe.remove();
        return height;
      }, token);
    const near = (a: number, b: number, what: string) =>
      assert.ok(Math.abs(a - b) <= 1, `${what}: ${a} vs ${b}`);
    const middle = (box: { left: number; right: number }) =>
      (box.left + box.right) / 2;
    await it("SectionHeader split: across its section, the action at the end beside the title, bottoms aligned; stacked on a phone", async () => {
      try {
        await page.goto(`${origin}/test/section-header`);
        assert.equal(
          await page.locator("header.section-header_wrap#split").count(),
          1,
        );
        // The section's container is a flex column that shrinks what it
        // holds to its content.
        const [box, title, action] = await boxes(
          ":has(> #split)",
          "#split > div",
          "#split .button_wrap",
        );
        near(action.right, box.right, "the action ends where the section does");
        assert.ok(
          action.left > title.right,
          `${action.left} <= ${title.right}`,
        );
        near(action.bottom, title.bottom, "bottoms");
        await page.setViewportSize({ width: 390, height: 844 });
        const [phoneTitle, phoneAction] = await boxes(
          "#split > div",
          "#split .button_wrap",
        );
        assert.ok(
          phoneAction.top >= phoneTitle.bottom,
          `${phoneAction.top} < ${phoneTitle.bottom}`,
        );
        assert.equal(phoneAction.left, phoneTitle.left);
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("SectionHeader split with no action or two buttons", async () => {
      try {
        const [box, bare] = await boxes(
          ":has(> #split-bare)",
          "#split-bare > div",
        );
        near(bare.width, box.width, "a title with no action fills the section");
        const two = [
          "#split-two > :first-child",
          "#split-two .button_wrap:nth-child(1)",
          "#split-two .button_wrap:nth-child(2)",
        ];
        const [title, one, other] = await boxes(...two);
        assert.equal(one.top, other.top);
        assert.ok(one.left > title.right && other.left > title.right);
        // Stacked, the header's gap is the only space above the buttons: the
        // ButtonWrapper's own margin is not added to it.
        await page.setViewportSize({ width: 390, height: 844 });
        const [phoneTitle, phoneOne] = await boxes(...two);
        near(phoneOne.top - phoneTitle.bottom, await space("--space-6"), "gap");
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("SectionHeader with the actions first: the buttons keep one row, a lone button its own width", async () => {
      try {
        for (const width of [390, 1280]) {
          await page.setViewportSize({ width, height: 844 });
          for (const id of ["first-two", "first-two-split"]) {
            const [one, two] = await boxes(
              `#${id} .button_wrap:nth-child(1)`,
              `#${id} .button_wrap:nth-child(2)`,
            );
            assert.equal(one.top, two.top, `${id} at ${width}`);
          }
          const [header, lone] = await boxes(
            "#first-lone",
            "#first-lone .button_wrap",
          );
          assert.ok(lone.width < header.width / 2, `lone at ${width}`);
        }
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("SectionHeader centered: centred in its section from 48rem, left on a phone", async () => {
      try {
        assert.equal(
          await page
            .locator("#centered")
            .evaluate((el) => el.classList.contains("centered")),
          true,
        );
        assert.equal(
          await page
            .locator("#split")
            .evaluate((el) => el.classList.contains("centered")),
          false,
        );
        assert.equal(
          await page
            .locator("#centered .heading")
            .evaluate((el) => getComputedStyle(el).textAlign),
          "center",
        );
        const parts = [
          ":has(> #centered)",
          "#centered .eyebrow_wrap",
          "#centered .button_wrap",
        ];
        const [box, eyebrow, button] = await boxes(...parts);
        near(middle(eyebrow), middle(box), "the eyebrow's centre");
        near(middle(button), middle(box), "the button's centre");
        await page.setViewportSize({ width: 390, height: 844 });
        const [small, smallEyebrow, smallButton] = await boxes(...parts);
        near(smallEyebrow.left, small.left, "the eyebrow's left");
        near(smallButton.left, small.left, "the button's left");
        assert.notEqual(
          await page
            .locator("#centered .heading")
            .evaluate((el) => getComputedStyle(el).textAlign),
          "center",
        );
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("SectionHeader trims the margin above a first heading", async () => {
      // A heading keeps a margin above it by default; at the top of a header it
      // is dropped, in a title block under either align, a lone title and a
      // centred header.
      for (const id of [
        "split-heading",
        "centered-wrapped",
        "split-lone",
        "centered-heading",
      ]) {
        const [header, heading] = await boxes(`#${id}`, `#${id} .heading`);
        near(heading.top, header.top, id);
      }
    });
    // Split's children, a title block then an action, under either align: an
    // editor switches align in place. #split and #centered-block hold the
    // same parts.
    const parts = (id: string) =>
      boxes(
        `#${id}`,
        `#${id} > div`,
        `#${id} .eyebrow_wrap`,
        `#${id} .heading`,
        `#${id} .text`,
        `#${id} > .button_wrap`,
        `:has(> #${id})`,
      );
    await it("SectionHeader: a centred title block starts at the header's top, as a split's does", async () => {
      try {
        for (const width of [1280, 390]) {
          await page.setViewportSize({ width, height: 844 });
          for (const id of ["split", "centered-block"]) {
            const [header, , eyebrow] = await parts(id);
            near(
              eyebrow.top,
              header.top,
              `${id} at ${width}: the eyebrow's top`,
            );
          }
        }
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("SectionHeader: on a phone a title block and its action look the same under either align", async () => {
      try {
        await page.setViewportSize({ width: 390, height: 844 });
        const gap = await space("--space-6");
        const rhythm: number[] = [];
        for (const id of ["split", "centered-block"]) {
          const [, title, eyebrow, heading, , action] = await parts(id);
          rhythm.push(heading.top - eyebrow.bottom);
          near(action.top - title.bottom, gap, `${id}: gap`);
          near(action.left, title.left, `${id}: the action's left`);
        }
        near(rhythm[1], rhythm[0], "eyebrow to heading, centred vs split");
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("SectionHeader: a centred title block centres each part, a lede wider than 60ch under a wider heading too", async () => {
      const [, title, eyebrow, , lede, action, box] =
        await parts("centered-block");
      near(action.top - title.bottom, await space("--space-6"), "gap");
      for (const [name, part] of Object.entries({
        title,
        eyebrow,
        lede,
        action,
      }))
        near(middle(part), middle(box), `the ${name}'s centre`);
    });
    await it("SectionHeader: an eyebrow or badge given first keeps its dot or marker beside its text", async () => {
      // A title block is laid out as a column; a label is no title block.
      for (const label of [
        "#centered .eyebrow_wrap",
        "#centered-label .badge_wrap",
      ])
        assert.equal(
          await page
            .locator(label)
            .evaluate((el) => getComputedStyle(el).flexDirection),
          "row",
          label,
        );
    });
    await it("SectionHeader: a lone heading as a split's title keeps its inline text on one line", async () => {
      const { word, rest } = await page
        .locator("#split-lone .heading")
        .evaluate((heading) => {
          const text = heading.firstChild!;
          const range = document.createRange();
          range.selectNodeContents(text);
          const before = range.getBoundingClientRect();
          const em = heading.querySelector("em")!.getBoundingClientRect();
          return {
            word: em.top + em.height / 2,
            rest: before.top + before.height / 2,
          };
        });
      assert.ok(Math.abs(word - rest) <= 2, `${word} vs ${rest}`);
    });
    await it("right to left: a split header's action is on the left", async () => {
      const [title, action] = await boxes(
        "#split-rtl > div",
        "#split-rtl .button_wrap",
      );
      assert.ok(action.right < title.left, `${action.right} >= ${title.left}`);
    });
    await it("SectionHeader with render false prints nothing, its slot included", async () => {
      assert.equal(
        await page.locator("#off").evaluate((el) => el.children.length),
        0,
      );
    });
    await it("SectionHeader with nothing in it prints nothing", async () => {
      // Empty CMS copy leaves its parts out, and then the header itself.
      assert.equal(
        await page.locator("#blank").evaluate((el) => el.children.length),
        0,
      );
    });
    await it("Breadcrumbs prints no JSON-LD; the page's head carries the trail", async () => {
      await page.goto(`${origin}/test/breadcrumbs-head`);
      assert.equal(
        await page.locator('body script[type="application/ld+json"]').count(),
        0,
      );
      const trail = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            'head script[type="application/ld+json"]',
          ),
        ]
          .flatMap((s) => [JSON.parse(s.textContent ?? "")].flat())
          .flatMap((node) => node["@graph"] ?? [node])
          .find((node) => node["@type"] === "BreadcrumbList"),
      );
      assert.ok(trail, "a BreadcrumbList in the head");
      assert.deepEqual(
        trail.itemListElement.map((step: { name: string }) => step.name),
        ["Home", "Here"],
      );
      assert.match(
        trail.itemListElement.at(-1).item,
        /\/test\/breadcrumbs-head$/,
      );
    });
    await it("Nav and Footer render their default links unchanged, and take others", async () => {
      const texts = async (selector: string) =>
        (await page.locator(selector).allTextContents()).map((s) => s.trim());
      await page.goto(`${origin}/test/img-alt`);
      const demo = ["Home", "Style Guide", "Components"];
      assert.deepEqual(await texts(".nav_links a"), demo);
      assert.deepEqual(await texts(".footer_links a"), demo);
      assert.equal(await page.locator(".footer_legal").count(), 0);
      assert.equal(await page.locator("[data-consent-open]").count(), 0);
      await page.goto(`${origin}/test/chrome-custom`);
      assert.deepEqual(await texts(".nav_links a"), ["Pricing"]);
      assert.equal(
        await page.locator(".nav_toggle").getAttribute("aria-label"),
        "Open menu",
      );
      assert.deepEqual(await texts('.nav_menu a[href="/book"]'), [
        "Book a call",
      ]);
      assert.deepEqual(await texts(".nav_theme .sr-only"), [
        "Dark please",
        "Light please",
      ]);
      assert.deepEqual(await texts(".footer_links a"), ["Pricing"]);
      assert.deepEqual(await texts(".footer_legal a"), ["Privacy"]);
      assert.match(
        (await page.locator(".footer_copyright").textContent()) ?? "",
        /Acme/,
      );
    });
    await it("Footer's consentLabel adds the reopen button last in the links, even with none", async () => {
      await page.goto(`${origin}/test/chrome-consent`);
      const lists = page.locator(".footer_links");
      assert.equal(await lists.count(), 2);
      for (const i of [0, 1]) {
        const item = lists.nth(i).locator("li").last();
        assert.equal(await item.getAttribute("data-consent-open"), "");
        assert.equal(await item.isHidden(), true);
        const button = item.locator("button.footer_link");
        assert.equal(await button.getAttribute("type"), "button");
        assert.equal(
          await button.getAttribute("data-modal-open"),
          "consent-settings",
        );
        assert.equal(await button.textContent(), "Cookie settings");
      }
      assert.equal(await lists.nth(1).locator("li").count(), 1);
      assert.equal((await lists.nth(0).locator("li a").count()) > 0, true);
    });
    await it("the theme switch sits in the bar: left of the menu button on a phone, after the links when wide", async () => {
      const box = (selector: string) =>
        page.locator(selector).first().boundingBox();
      try {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`${origin}/test/img-alt`);
        const theme = await box(".nav_theme");
        const toggle = await box(".nav_toggle");
        assert.ok(theme && toggle, "both show without opening the menu");
        assert.ok(
          theme.x + theme.width <= toggle.x,
          "the switch is left of the button",
        );
        assert.ok(
          Math.abs(
            theme.y + theme.height / 2 - (toggle.y + toggle.height / 2),
          ) < 2,
          "and centred on the same line",
        );
        assert.equal(
          await page.locator(".nav_menu .nav_theme").count(),
          0,
          "not inside the menu",
        );
        // Focus follows what the eye sees: the switch, then the button, then
        // the open menu's links.
        const focusIn = () =>
          page.evaluate(() =>
            document.activeElement?.closest(".nav_theme")
              ? "theme"
              : document.activeElement?.closest(".nav_toggle")
                ? "toggle"
                : (document.activeElement?.textContent?.trim() ?? ""),
          );
        await page.locator(".nav_toggle").focus();
        await page.keyboard.press("Shift+Tab");
        assert.equal(
          await focusIn(),
          "theme",
          "the switch comes before the button",
        );
        await page.keyboard.press("Tab");
        assert.equal(await focusIn(), "toggle");
        await page.keyboard.press("Enter");
        await page.keyboard.press("Tab");
        assert.equal(await focusIn(), "Home", "then into the open menu");
        await page.keyboard.press("Escape");
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${origin}/test/img-alt`);
        const wide = await box(".nav_theme");
        const last = await page.locator(".nav_links a").last().boundingBox();
        assert.ok(
          wide && last && wide.x > last.x + last.width,
          "after the links",
        );
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("a Nav with no links still builds", async () => {
      await page.goto(`${origin}/test/chrome-empty`);
      assert.equal(await page.locator(".nav_wrap").count(), 1);
      assert.equal(await page.locator(".nav_links a").count(), 0);
      assert.equal(await page.locator(".nav_toggle").count(), 0);
      assert.equal(await page.locator(".nav_menu").count(), 0);
      // No menu, so no navigation landmark to name: the wrapper stays a div.
      assert.equal(await page.locator('nav[aria-label="Main"]').count(), 0);
      assert.equal(await page.locator("div.nav_main").count(), 1);
      await page.goto(`${origin}/test/img-alt`);
      assert.equal(await page.locator('nav[aria-label="Main"]').count(), 1);
    });
    // Nav fill. `navBefore` reads the bar's ::before after two frames, which
    // a scroll-driven animation needs to settle.
    const navBefore = (...props: string[]) =>
      page.evaluate(async (names) => {
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        const style = getComputedStyle(
          document.querySelector(".nav_wrap")!,
          "::before",
        );
        return names.map((name) => style.getPropertyValue(name));
      }, props);
    const navHeader = (prop: string) =>
      page.evaluate((name) => {
        const bar = document.querySelector(".nav_wrap")!;
        return getComputedStyle(bar).getPropertyValue(name);
      }, prop);
    await it("Nav fill: by default the bar is as before", async () => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const classes = () =>
        page.locator(".nav_wrap").evaluate((bar) => [...bar.classList]);
      await page.goto(`${origin}/`);
      assert.deepEqual(await classes(), ["nav_wrap", "sticky"]);
      await page.goto(`${origin}/404`);
      assert.deepEqual(await classes(), ["nav_wrap", "sticky", "overlap"]);
      assert.deepEqual(await navBefore("content"), ["none"]);
      assert.notEqual(await navHeader("background-color"), "rgba(0, 0, 0, 0)");
    });
    await it("Nav fill: a scroll-filled bar is clear at the top and filled once the page scrolls", async () => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${origin}/test/nav-fill`);
      const classes = await page
        .locator(".nav_wrap")
        .evaluate((bar) => [...bar.classList]);
      assert.ok(classes.includes("fill-scroll"), "fill-scroll");
      assert.ok(classes.includes("theme-dark"), "theme-dark");
      const [top, name, duration] = await navBefore(
        "opacity",
        "animation-name",
        "animation-duration",
      );
      assert.equal(await navHeader("background-color"), "rgba(0, 0, 0, 0)");
      assert.equal(top, "0");
      assert.equal(name, "nav-fill");
      assert.notEqual(duration, "0s", "longhands keep the auto duration");
      // The fill is a ramp over the bar's height (80px), not a switch.
      await page.evaluate(() => scrollTo(0, 40));
      const [half] = await navBefore("opacity");
      assert.ok(+half > 0 && +half < 1, `mid-scroll opacity ${half}`);
      await page.evaluate(() => scrollTo(0, 400));
      assert.deepEqual(await navBefore("opacity"), ["1"]);
      assert.equal(await navHeader("background-color"), "rgba(0, 0, 0, 0)");
      assert.equal(
        await navHeader("color"),
        await page
          .locator("#hero")
          .evaluate((hero) => getComputedStyle(hero).color),
      );
    });
    // Each visit to the fixture has its own query: revisiting an address can
    // restore its scroll.
    await it("Nav fill: the open phone menu keeps the bar filled at the top", async () => {
      await page.setViewportSize({ width: 375, height: 800 });
      await page.goto(`${origin}/test/nav-fill?menu`);
      assert.equal(await page.evaluate(() => scrollY), 0);
      assert.deepEqual(await navBefore("opacity"), ["0"], "closed");
      await page.click(".nav_toggle");
      await page.waitForSelector('.nav_toggle[aria-expanded="true"]');
      assert.deepEqual(await navBefore("opacity"), ["1"], "open");
      await page.keyboard.press("Escape");
      await page.waitForSelector('.nav_toggle[aria-expanded="false"]');
      assert.equal(
        await page
          .locator(".nav_menu")
          .evaluate((menu) => menu.matches(":popover-open")),
        false,
      );
      assert.deepEqual(await navBefore("opacity"), ["0"], "closed again");
    });
    await it("Nav fill: a panel open in the bar on a wide screen keeps it filled", async () => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${origin}/test/nav-fill?panel`);
      assert.equal(await page.evaluate(() => scrollY), 0);
      await page.evaluate(() => {
        const panel = document.createElement("div");
        panel.popover = "manual";
        panel.textContent = "Panel";
        document.querySelector(".nav_inner")!.append(panel);
        panel.showPopover();
      });
      assert.deepEqual(await navBefore("opacity"), ["1"], "open");
      await page.evaluate(() =>
        document
          .querySelector<HTMLElement>(".nav_inner > [popover]")!
          .hidePopover(),
      );
      assert.deepEqual(await navBefore("opacity"), ["0"], "closed");
      await page.evaluate(() =>
        document.querySelector(".nav_inner > [popover]")!.remove(),
      );
      await page.setViewportSize({ width: 1280, height: 800 });
    });
    // A site puts these in its Nav by hand; here the fixture's are moved in.
    const navMoveIn = (selector: string) =>
      page.evaluate((selector) => {
        const item = document.createElement("li");
        item.append(document.querySelector(selector)!);
        document.querySelector(".nav_links")!.append(item);
      }, selector);
    const navOpen = async () => {
      await page.click(".nav_toggle");
      await page.waitForSelector('.nav_toggle[aria-expanded="true"]');
    };
    await it("Nav: a lightbox in the phone menu opens in view and closes as usual, the menu open behind it", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      try {
        for (const [where, selector] of [
          ["in the menu", "#public .image_lightbox"],
          ["in a menu Dropdown", "#group .dropdown_wrap"],
        ] as const) {
          await page.goto(
            `${origin}/test/lightbox?${where.replaceAll(" ", "-")}`,
          );
          await navMoveIn(selector);
          await navOpen();
          if (selector.includes("dropdown"))
            await page.click(".nav_links .dropdown_toggle");
          const link = page.locator(".nav_links .image_open");
          const id = (await link.getAttribute("data-modal-open"))!;
          const menuOpen = () =>
            page
              .locator(".nav_menu")
              .evaluate((menu) => menu.matches(":popover-open"));
          for (const way of [
            "the close button",
            "Escape",
            "a press on the dark space",
          ]) {
            const at = `${where}, closed by ${way}`;
            if (!(await link.isVisible()))
              await page.click(".nav_links .dropdown_toggle");
            await link.click();
            await page.waitForFunction(
              (id) => (document.getElementById(id) as HTMLDialogElement).open,
              id,
              { timeout: 5000 },
            );
            // Past the menu's own closing fade, had it begun one.
            await page.waitForTimeout(400);
            const seen = await page.evaluate((id) => {
              const { width, height } = document
                .getElementById(id)!
                .getBoundingClientRect();
              return { width, height };
            }, id);
            assert.ok(
              seen.width > 0 && seen.height > 0,
              `${at}: the dialog is ${seen.width}×${seen.height}`,
            );
            assert.ok(await menuOpen(), `${at}: the menu stays open`);
            if (way === "the close button")
              await page.locator(`#${id} .modal_close`).click();
            else if (way === "Escape") await page.keyboard.press("Escape");
            else await page.mouse.click(8, 450);
            await page.waitForFunction(
              (id) => !(document.getElementById(id) as HTMLDialogElement).open,
              id,
              { timeout: 5000 },
            );
            assert.ok(await menuOpen(), `${at}: the menu is still open`);
            await page.waitForFunction(
              () =>
                document.activeElement ===
                document.querySelector(".nav_links .image_open"),
              null,
              { timeout: 5000 },
            );
          }
        }
        // (guard) A link in the menu to a Modal elsewhere on the page: Nav
        // shuts the menu itself, so when the Modal closes focus goes back to
        // the menu button, not to the page.
        await page.goto(`${origin}/test/lightbox?nav-page`);
        await navMoveIn("#hrefless");
        await navOpen();
        await page.click("#hrefless");
        await page.waitForFunction(
          () =>
            (document.getElementById("hrefless-modal") as HTMLDialogElement)
              .open,
          null,
          { timeout: 5000 },
        );
        assert.equal(
          await page
            .locator(".nav_menu")
            .evaluate((menu) => menu.matches(":popover-open")),
          false,
          "a Modal outside the menu closes it",
        );
        await page.keyboard.press("Escape");
        // Nav shut the menu, which gave focus to the toggle; the dialog gives
        // it back there. (The fixture's link is `data-astro-reload`, as an
        // Img lightbox's is: ClientRouter would take a # link for a move
        // along the page and drop focus before the dialog could keep it.)
        await page.waitForFunction(
          () =>
            !(document.getElementById("hrefless-modal") as HTMLDialogElement)
              .open &&
            document.activeElement === document.querySelector(".nav_toggle"),
          null,
          { timeout: 5000 },
        );
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("Nav: a # link in the phone menu to a Modal inside the menu opens it in view, the menu open; one to a section shuts the menu", async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      try {
        await page.goto(`${origin}/test/lightbox?nav-hash`);
        await navMoveIn("#hrefless");
        await navMoveIn("#hrefless-modal");
        // A link by its address alone, not by `data-modal-open`.
        await page.evaluate(() =>
          document
            .getElementById("hrefless")!
            .removeAttribute("data-modal-open"),
        );
        await navOpen();
        await page.click("#hrefless");
        await page.waitForFunction(
          () =>
            (document.getElementById("hrefless-modal") as HTMLDialogElement)
              .open,
          null,
          { timeout: 5000 },
        );
        await page.waitForTimeout(400);
        const seen = await page.evaluate(() => {
          const { width, height } = document
            .getElementById("hrefless-modal")!
            .getBoundingClientRect();
          const menu = document.querySelector(".nav_menu")!;
          return { width, height, menu: menu.matches(":popover-open") };
        });
        assert.ok(
          seen.width > 0 && seen.height > 0,
          `the dialog is ${seen.width}×${seen.height}`,
        );
        assert.ok(seen.menu, "the menu stays open behind it");
        await page.keyboard.press("Escape");
        await page.waitForFunction(
          () => document.activeElement === document.getElementById("hrefless"),
          null,
          { timeout: 5000 },
        );
        // A link to a place on the page shuts the menu, as it always has.
        await page.evaluate(() => {
          const item = document.createElement("li");
          item.innerHTML = '<a id="to-twins" href="#twins">Twins</a>';
          document.querySelector(".nav_links")!.append(item);
        });
        await page.click("#to-twins");
        await page.waitForFunction(
          () => !document.querySelector(".nav_menu")!.matches(":popover-open"),
          null,
          { timeout: 5000 },
        );
        assert.equal(await page.evaluate(() => location.hash), "#twins");
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("tab labels in any script: the page opens at the top", async () => {
      await page.goto(`${origin}/test/tabs-scripts`);
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => scrollY), 0);
    });
    await it("tab labels in any script: automatic rotation starts", () =>
      page.waitForFunction(
        () => {
          const tabs = document.querySelector(".tabs_wrap.auto");
          return (
            tabs?.classList.contains("running") &&
            !tabs.classList.contains("is-paused")
          );
        },
        null,
        { timeout: 2000 },
      ));
    await it("auto Tabs: a click pauses, the pause outlasts focus, a second click plays", async () => {
      const auto = page.locator(".tabs_wrap.auto").first();
      const toggle = auto.locator("[data-toggle]");
      const paused = () =>
        auto.evaluate((tabs) => tabs.classList.contains("is-paused"));
      await toggle.click();
      assert.equal(await paused(), true, "one click pauses");
      assert.equal(await toggle.getAttribute("data-playing"), null);
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      assert.equal(await paused(), true, "focus leaving keeps the pause");
      await toggle.click();
      assert.equal(await paused(), false, "a second click plays");
      assert.equal(await toggle.getAttribute("data-playing"), "");
    });
    await it("tab labels in any script: a deep link opens the tab it names", async () => {
      await page.goto(
        `${origin}/test/tabs-scripts?tab=${encodeURIComponent("料金")}`,
      );
      assert.equal(await selected(0), 1);
    });
    await it("a tab with no text is linked by its position", async () => {
      await page.goto(`${origin}/test/tabs-scripts?tab-3=2`);
      assert.equal(await selected(2), 1);
    });
    await it("two Tabs on one page keep their own place in the URL", async () => {
      await page.goto(`${origin}/test/tabs-two`);
      const blocks = page.locator(".tabs_wrap");
      await blocks.nth(0).locator(".tabs_link").nth(1).click();
      await blocks.nth(1).locator(".tabs_link").nth(2).click();
      await page.reload();
      assert.deepEqual([await selected(0), await selected(1)], [1, 2]);
    });
    await it("Tabs: its noscript is inside its root, and render false prints none", async () => {
      for (const path of ["tabs-scripts", "tabs-two"]) {
        await page.goto(`${origin}/test/${path}`);
        const [outside, roots, missing] = await page.evaluate(() => {
          const wraps = [...document.querySelectorAll(".tabs_wrap")];
          return [
            document.querySelectorAll("noscript").length -
              document.querySelectorAll(".tabs_wrap noscript").length,
            wraps.length,
            wraps.filter((root) => !root.querySelector(":scope > noscript"))
              .length,
          ];
        });
        assert.equal(outside, 0, `${path}: a noscript sits outside .tabs_wrap`);
        assert.ok(roots > 0, `${path}: has a Tabs`);
        assert.equal(missing, 0, `${path}: every Tabs has its own noscript`);
      }
      await page.goto(`${origin}/test/tabs-off`);
      assert.equal(await page.locator("noscript").count(), 0);
    });
    await it("Tabs without scripting: every panel shows and the root ends with the last one", async () => {
      const bare = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { width: 1280, height: 800 },
      });
      try {
        const plain = await bare.newPage();
        await plain.goto(`${origin}/test/tabs-scripts`);
        const roots = await plain.evaluate(() =>
          [...document.querySelectorAll(".tabs_wrap")].map((root) => {
            const shown = [...root.querySelectorAll(".tabs_panel")];
            return [
              getComputedStyle(root.querySelector(".tabs_bar")!).display,
              shown.map((panel) => getComputedStyle(panel).display),
              root.getBoundingClientRect().bottom -
                shown.at(-1)!.getBoundingClientRect().bottom,
            ] as const;
          }),
        );
        assert.ok(roots.length > 1, "more than one Tabs on the page");
        for (const [bar, panels, gap] of roots) {
          assert.equal(bar, "none");
          assert.ok(panels.length > 1 && panels.every((d) => d === "block"));
          assert.ok(Math.abs(gap) <= 1, `${gap}px below the last panel`);
        }
      } finally {
        await bare.close();
      }
    });
    await it("a component inside a Marquee binds once: its Video's button pauses it", async () => {
      await page.goto(`${origin}/test/marquee-video`);
      await page.waitForFunction(
        () => !document.querySelector("video")?.paused,
        null,
        { timeout: 5000 },
      );
      // The strip never stops moving, so click it where it is.
      await page
        .locator("[data-video-toggle]")
        .first()
        .evaluate((button: HTMLButtonElement) => button.click());
      await page.waitForTimeout(300);
      assert.equal(
        await page
          .locator("video")
          .first()
          .evaluate((video: HTMLVideoElement) => video.paused),
        true,
      );
    });
    await it("a YouTube Video in a Marquee takes the strip's height, as a file Video does", async () => {
      await page.goto(`${origin}/test/marquee-video`);
      const [file, youtube] = await page.evaluate(() =>
        ["video", ".video.youtube"].map((selector) => {
          const { width, height } = document
            .querySelector(`.marquee_panel:first-child > ${selector}`)!
            .getBoundingClientRect();
          return { width, height };
        }),
      );
      for (const key of ["width", "height"] as const)
        assert.ok(
          Math.abs(file[key] - youtube[key]) <= 0.5,
          `${key}: ${youtube[key]} against ${file[key]}`,
        );
    });

    // No test reaches the network: youtube-nocookie.com gets a stub, and every
    // other request off the test server is aborted. `page.unroute` matches by
    // reference, so route and unroute pass these same two functions.
    const ytbExternal = (url: URL) => url.origin !== origin;
    const ytbAnswer = (
      route: Parameters<Parameters<typeof page.route>[1]>[0],
    ) =>
      route.request().url().startsWith("https://www.youtube-nocookie.com/")
        ? route.fulfill({
            contentType: "text/html",
            body: "<!doctype html><title>stub</title>",
          })
        : route.abort();
    await it("Video youtube: every common address gives the same id; anything else outputs nothing", async () => {
      await page.route(ytbExternal, ytbAnswer);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        const ids = await page
          .locator("#ids [data-video-youtube]")
          .evaluateAll((all) =>
            all.map((frame) => frame.getAttribute("data-video-youtube")),
          );
        assert.deepEqual(ids, Array(12).fill("M7lc1UVf-VE"));
        assert.equal(await page.locator("#junk *:not(script)").count(), 0);
      } finally {
        await page.unroute(ytbExternal, ytbAnswer);
      }
    });
    await it("Video youtube: nothing loads from YouTube until play is pressed; then the player loads, focused, in the same frame", async () => {
      const urls: string[] = [];
      const record = (request: { url(): string }) => urls.push(request.url());
      await page.route(ytbExternal, ytbAnswer);
      page.on("request", record);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        const google = () =>
          urls.filter((u) => {
            const url = new URL(u);
            return (
              url.origin !== origin &&
              /youtube|ytimg|google|doubleclick/i.test(url.hostname)
            );
          });
        assert.deepEqual(google(), [], "requested on load");
        assert.equal(await page.locator("iframe").count(), 0);
        const frame = page.locator("#posted .video");
        const play = page.locator("#posted .video_play");
        await frame.scrollIntoViewIfNeeded();
        await play.hover();
        await page.waitForTimeout(500);
        assert.deepEqual(google(), [], "requested on scroll or hover");
        const before = (await frame.boundingBox())!;
        const nocookie = page.waitForRequest(
          (request) =>
            request
              .url()
              .startsWith(
                "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?",
              ),
          { timeout: 5000 },
        );
        await play.click();
        await nocookie;
        const player = await frame.evaluate((el) => {
          const iframe = el.firstElementChild!;
          return {
            children: el.children.length,
            tag: iframe.tagName,
            attributes: Object.fromEntries(
              [...iframe.attributes].map((a) => [a.name, a.value]),
            ),
            focused: document.activeElement === iframe,
          };
        });
        assert.deepEqual(player, {
          children: 1,
          tag: "IFRAME",
          attributes: {
            src: "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?autoplay=1&rel=0&playsinline=1",
            title: "Trix tour",
            allow: "autoplay; encrypted-media; picture-in-picture; fullscreen",
            allowfullscreen: "",
            referrerpolicy: "strict-origin-when-cross-origin",
          },
          focused: true,
        });
        const after = (await frame.boundingBox())!;
        for (const key of ["x", "y", "width", "height"] as const)
          assert.ok(
            Math.abs(after[key] - before[key]) <= 1,
            `${key}: ${before[key]} → ${after[key]}`,
          );
        assert.ok(
          Math.abs(after.width / after.height - 0.8) <= 0.01,
          `ratio ${after.width / after.height}`,
        );
      } finally {
        page.off("request", record);
        await page.unroute(ytbExternal, ytbAnswer);
      }
    });
    await it("Video youtube: an empty title still names the player", async () => {
      await page.route(ytbExternal, ytbAnswer);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        const play = page.locator("#untitled .video_play");
        assert.equal(await play.getAttribute("aria-label"), "Play video");
        await play.click();
        assert.equal(
          await page.locator("#untitled iframe").getAttribute("title"),
          "YouTube",
        );
      } finally {
        await page.unroute(ytbExternal, ytbAnswer);
      }
    });
    await it("Video youtube: a poster YouTube serves is caught, for the dev notice", async () => {
      const { youtubeHost } = await import("../src/utils/youtube.ts");
      for (const url of [
        "https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg",
        "//i.ytimg.com/vi/M7lc1UVf-VE/maxresdefault.jpg",
        "https://img.youtube.com/vi/M7lc1UVf-VE/0.jpg",
        "https://youtube.com/favicon.ico",
        "https://youtu.be/still.jpg",
        "https://rr1---sn-a.googlevideo.com/still",
        "https://I.YTIMG.COM./vi/M7lc1UVf-VE/0.jpg",
        "https://www.youtube-nocookie.com/still.jpg",
      ])
        assert.ok(youtubeHost(url), url);
      for (const url of [
        "",
        "/poster.jpg",
        "https://cdn.example/poster.jpg",
        "https://notytimg.com/still.jpg",
        "https://i.ytimg.com.evil.example/still.jpg",
        "https://cdn.example/i.ytimg.com/still.jpg",
      ])
        assert.equal(youtubeHost(url), undefined, url);
    });
    await it("Video youtube: youtubeId reads the id from every common address, and from nothing else", async () => {
      const { youtubeId } = await import("../src/utils/youtube.ts");
      for (const value of [
        "M7lc1UVf-VE",
        " M7lc1UVf-VE ",
        "https://www.youtube.com/watch?v=M7lc1UVf-VE&t=42s",
        "https://www.youtube.com/watch?list=PL1&v=M7lc1UVf-VE",
        "https://m.youtube.com/watch?v=M7lc1UVf-VE",
        "youtube.com/watch?v=M7lc1UVf-VE",
        "https://youtu.be/M7lc1UVf-VE?si=abc",
        "https://www.youtube.com/embed/M7lc1UVf-VE",
        "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?rel=0",
        "https://www.youtube.com/shorts/M7lc1UVf-VE",
        "https://www.youtube.com/live/M7lc1UVf-VE",
      ])
        assert.equal(youtubeId(value), "M7lc1UVf-VE", value);
      for (const value of [
        "",
        "not a video",
        "M7lc1UVf-VE1",
        "https://vimeo.com/76979871",
        "https://www.youtube.com/watch?v=<script>",
        "https://evil.example/watch?v=M7lc1UVf-VE",
        "https://music.youtube.com/watch?v=M7lc1UVf-VE",
        "https://www.youtube.com.evil.example/watch?v=M7lc1UVf-VE",
        "https://i.ytimg.com/vi/M7lc1UVf-VE/0.jpg",
        "javascript:alert(1)",
        "https://www.youtube.com/embed/videoseries?list=PL1",
        "https://www.youtube.com/embed/live_stream?channel=UC1",
        "videoseries",
        "live_stream",
      ])
        assert.equal(youtubeId(value), undefined, value);
    });
    await it("Video youtube: Enter on the play control loads the player", async () => {
      await page.route(ytbExternal, ytbAnswer);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        await page.locator("#bare .video_play").focus();
        await page.keyboard.press("Enter");
        assert.equal(
          await page.locator("#bare iframe").getAttribute("title"),
          "Trix tour",
        );
      } finally {
        await page.unroute(ytbExternal, ytbAnswer);
      }
    });
    await it("Video youtube: without scripts the control is a link to the video, named for it", async () => {
      const bare = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { width: 1280, height: 800 },
      });
      try {
        await bare.route(ytbExternal, ytbAnswer);
        const plain = await bare.newPage();
        await plain.goto(`${origin}/test/video-youtube`);
        const play = plain.locator("#posted .video_play");
        assert.equal(
          await play.getAttribute("href"),
          "https://www.youtube.com/watch?v=M7lc1UVf-VE",
        );
        assert.equal(
          await play.getAttribute("aria-label"),
          "Play video: Trix tour",
        );
        assert.equal(
          await plain.locator("#custom .video_play").getAttribute("aria-label"),
          "Abspielen",
        );
        assert.equal(
          await plain
            .locator("#custom .video")
            .evaluate((frame) => getComputedStyle(frame).aspectRatio),
          "7 / 3",
        );
        const poster = plain.locator("#posted img.video_poster");
        assert.equal(await poster.getAttribute("alt"), "");
        assert.equal(await poster.getAttribute("aria-hidden"), "true");
        assert.equal(await plain.locator("#bare .video img").count(), 0);
        assert.notEqual(
          await plain
            .locator("#bare .video")
            .evaluate((frame) => getComputedStyle(frame).backgroundColor),
          "rgba(0, 0, 0, 0)",
        );
        assert.equal(await plain.locator("iframe").count(), 0);
      } finally {
        await bare.close();
      }
    });
    await it("Video youtube: a file Video keeps its markup and its title", async () => {
      await page.route(ytbExternal, ytbAnswer);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        assert.equal(
          await page.locator('#file > video[title="Demo clip"]').count(),
          1,
        );
        assert.equal(await page.locator("#file .youtube").count(), 0);
      } finally {
        await page.unroute(ytbExternal, ytbAnswer);
      }
    });
    await it("Video youtube: with the hover lift on, a press anywhere on the frame reaches the play control, which stays put", async () => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.route(ytbExternal, ytbAnswer);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        await page.evaluate(() =>
          document.documentElement.style.setProperty(
            "--button-hover-lift",
            "0 -0.25em",
          ),
        );
        const frame = page.locator("#posted .video");
        await frame.scrollIntoViewIfNeeded();
        const box = (await frame.boundingBox())!;
        // On the control a lift is steady; at the edge a lifted control's
        // target shrinks away and back, so the centre is what pins it.
        for (const point of [
          [box.x + box.width / 2, box.y + box.height / 2],
          [box.x + 4, box.y + box.height / 2],
        ] as const) {
          await page.mouse.move(...point);
          await page.waitForTimeout(250);
          const [reached, translate] = await page.evaluate(([x, y]) => {
            const play = document.querySelector("#posted .video_play")!;
            return [
              document.elementFromPoint(x, y)?.closest(".video_play") === play,
              getComputedStyle(play).translate,
            ] as const;
          }, point);
          assert.ok(reached, `(${point}) lands on the play control`);
          assert.equal(translate, "none", `at (${point})`);
        }
      } finally {
        await page.evaluate(() =>
          document.documentElement.style.removeProperty("--button-hover-lift"),
        );
        await page.unroute(ytbExternal, ytbAnswer);
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    // (guard) Runs as it did; `npm run check` is what an optional field broke.
    await it("Video youtube: an optional CMS field left empty outputs nothing, a filled one the player", async () => {
      await page.route(ytbExternal, ytbAnswer);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        assert.equal(await page.locator("#cms > :not(script)").count(), 1);
        assert.equal(
          await page.locator("#cms > [data-video-youtube]").count(),
          1,
        );
      } finally {
        await page.unroute(ytbExternal, ytbAnswer);
      }
    });
    const ytbOpen = async (id: string) => {
      await page.locator(`#open-${id}`).click();
      await page.waitForFunction(
        (id) => (document.getElementById(id) as HTMLDialogElement).open,
        id,
        { timeout: 5000 },
      );
    };
    await it("Video youtube: in a Modal, closing it stops the player, and the poster and play control come back", async () => {
      await page.route(ytbExternal, ytbAnswer);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        for (const round of [1, 2]) {
          await ytbOpen("film");
          await page.locator("#film .video_play").click();
          await page.locator("#film iframe").waitFor({ timeout: 5000 });
          await page.locator("#film .modal_close").click();
          // The dialog's close event comes a task after it shuts.
          await page.waitForFunction(
            () =>
              !(document.getElementById("film") as HTMLDialogElement).open &&
              !document.querySelector("#film iframe"),
            null,
            { timeout: 5000 },
          );
          assert.deepEqual(
            await page
              .locator("#film .video")
              .evaluate((frame) => [...frame.children].map((el) => el.tagName)),
            ["IMG", "A"],
            `round ${round}`,
          );
        }
      } finally {
        await page.unroute(ytbExternal, ytbAnswer);
      }
    });
    await it("Video youtube: in a Modal, the lightbox variant's included, its poster covers the frame", async () => {
      await page.route(ytbExternal, ytbAnswer);
      try {
        for (const [width, height] of [
          [1440, 900],
          [390, 844],
        ]) {
          await page.setViewportSize({ width, height });
          for (const id of ["film-large", "film"]) {
            await page.goto(`${origin}/test/video-youtube?${id}-${width}`);
            await ytbOpen(id);
            // Layout boxes: the hover scale and the opening slide move both.
            const seen = await page.evaluate((id) => {
              const frame = document.querySelector<HTMLElement>(
                `#${id} .video`,
              )!;
              const poster = frame.querySelector<HTMLElement>(".video_poster")!;
              return {
                frame: [0, 0, frame.clientWidth, frame.clientHeight],
                poster: [
                  poster.offsetLeft,
                  poster.offsetTop,
                  poster.offsetWidth,
                  poster.offsetHeight,
                ],
                fit: getComputedStyle(poster).objectFit,
              };
            }, id);
            const at = `${id} at ${width}`;
            assert.ok(seen.frame[2] > 0, `${at}: the frame has width`);
            assert.deepEqual(
              seen.poster,
              seen.frame,
              `${at}: the poster's box`,
            );
            assert.equal(seen.fit, "cover", `${at}: object-fit`);
            await page.keyboard.press("Escape");
          }
        }
      } finally {
        await page.unroute(ytbExternal, ytbAnswer);
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });

    await it("a Marquee of text alone moves", async () => {
      await page.goto(`${origin}/test/marquee-text`);
      const offset = () =>
        page
          .locator(".marquee_track")
          .evaluate((track) => track.getBoundingClientRect().x);
      const before = await offset();
      await page.waitForTimeout(300);
      assert.notEqual(await offset(), before);
    });

    await it("Modal inside a Marquee: a plain # link opens no dialog", async () => {
      await page.goto(`${origin}/test/modal-marquee`);
      // ClientRouter takes the # link as a navigation and swaps the page, which
      // drops a dialog that opened, so the opening itself is what is counted.
      await page.evaluate(() => {
        (window as any).opened = 0;
        document.addEventListener("modal-open", () => (window as any).opened++);
      });
      await page.locator("#hash").click();
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => (window as any).opened), 0);
      assert.equal(
        await page.evaluate(
          () => document.querySelectorAll("dialog[open]").length,
        ),
        0,
      );
    });

    await it("Modal: closeLabel names the close button", async () => {
      await page.goto(`${origin}/test/modal-marquee`);
      assert.equal(
        await page
          .locator("#worded")
          .getByRole("button", { name: "Schließen", includeHidden: true })
          .count(),
        1,
      );
      assert.equal(
        await page
          .locator("#in-strip")
          .getByRole("button", { name: "Close", includeHidden: true })
          .count(),
        1,
      );
    });
    await it("Marquee: every logo, linked or not, takes the strip's height", async () => {
      await page.goto(`${origin}/test/marquee-logos`);
      const logos = await page
        .locator(".marquee_panel")
        .first()
        .locator("img")
        .evaluateAll((imgs) =>
          imgs.map((img) => {
            const box = img.getBoundingClientRect();
            return {
              height: box.height,
              width: box.width,
              background: getComputedStyle(img).backgroundColor,
              linked: img.parentElement?.tagName === "A",
            };
          }),
        );
      assert.equal(logos.length, 3);
      for (const logo of logos) {
        assert.equal(logo.height, 48);
        assert.equal(logo.background, "rgba(0, 0, 0, 0)");
      }
      const linked = logos.find((logo) => logo.linked);
      assert.ok(linked && linked.width < 120, `linked width ${linked?.width}`);
    });
    await it("Marquee: the copy's Counter shows its number at once; the original counts", async () => {
      await page.goto(`${origin}/test/marquee-parts`);
      await page.waitForTimeout(300);
      const state = (panel: string) =>
        page.locator(`${panel} .counter_wrap`).evaluate((counter) => ({
          done: counter.classList.contains("is-done"),
          ticks: counter.querySelectorAll(".counter_tick").length,
          opacity: getComputedStyle(counter.querySelector(".counter_final")!)
            .opacity,
        }));
      assert.deepEqual(await state(".marquee_panel[inert]"), {
        done: true,
        ticks: 0,
        opacity: "1",
      });
      assert.equal((await state(".marquee_panel:not([inert])")).ticks, 1);
      await page.waitForFunction(
        () =>
          document
            .querySelector(".marquee_panel:not([inert]) .counter_wrap")
            ?.classList.contains("is-done"),
        null,
        { timeout: 4000 },
      );
    });
    await it("a Marquee under reduced motion holds still and scrolls, Tab reaching it, until Play", async () => {
      const calm = await browser.newPage({
        viewport: { width: 375, height: 800 },
        reducedMotion: "reduce",
      });
      calm.on("pageerror", (error) => errors.push(error.message));
      try {
        await calm.goto(`${origin}/test/marquee-text`);
        await calm.waitForFunction(
          () =>
            (document.querySelector(".marquee_wrap") as HTMLElement)?.dataset
              .state === "paused",
        );
        const strip = calm.locator(".marquee_wrap");
        const viewport = strip.locator(".marquee_viewport");
        assert.equal(await viewport.getAttribute("tabindex"), "0");
        assert.ok(
          await viewport.evaluate((v) => v.scrollWidth > v.clientWidth),
          "the text runs past the edge, and the strip scrolls to it",
        );
        assert.equal(
          await strip
            .locator(".marquee_panel[aria-hidden]")
            .evaluate((copy) => getComputedStyle(copy).display),
          "none",
          "the copy that closes the loop is gone while it scrolls",
        );
        await strip.locator("[data-marquee-toggle]").click();
        assert.equal(await viewport.getAttribute("tabindex"), null);
        const offset = () =>
          strip
            .locator(".marquee_track")
            .evaluate((track) => track.getBoundingClientRect().x);
        const before = await offset();
        await calm.waitForTimeout(300);
        assert.notEqual(await offset(), before, "Play sets it moving");
      } finally {
        await calm.close();
      }
    });
    await it("Counter: the HTML holds the final number, NaN renders nothing", async () => {
      const bare = await browser.newContext({ javaScriptEnabled: false });
      try {
        const plain = await bare.newPage();
        await plain.goto(`${origin}/test/counter`);
        const text = (selector: string) =>
          plain.locator(selector).textContent();
        assert.equal(await text("#c-plain"), "$1,200+");
        assert.equal(await text("#c-de"), "1.200");
        assert.equal(await text("#c-dec"), "4.5");
        assert.equal(await plain.locator("#c-nan").count(), 0);
        assert.equal(await plain.locator(".counter_tick").count(), 0);
      } finally {
        await bare.close();
      }
    });
    await it("Counter: counts up, never down, to the exact text, in a box that keeps its width", async () => {
      const fresh = await browser.newPage({
        viewport: { width: 1280, height: 800 },
      });
      fresh.on("pageerror", (error) => errors.push(error.message));
      try {
        // There is no <html> yet when an init script runs; there is by the
        // time the page's own (deferred) scripts do.
        await fresh.addInitScript(() =>
          document.addEventListener(
            "readystatechange",
            () =>
              document.documentElement.style.setProperty(
                "--count-duration",
                "1000ms",
              ),
            { once: true },
          ),
        );
        await fresh.goto(`${origin}/test/counter`);
        const seen = await fresh.evaluate(async () => {
          const counter = document.querySelector("#c-plain")!;
          const values: number[] = [];
          const widths: number[] = [];
          const hidden = new Set<string | null>();
          // 1000ms to count; a counter that never ends fails, not hangs.
          const end = performance.now() + 4000;
          while (
            !counter.classList.contains("is-done") &&
            performance.now() < end
          ) {
            const tick = counter.querySelector(".counter_tick");
            if (tick) {
              values.push(Number(tick.textContent!.replace(/\D/g, "")));
              hidden.add(tick.getAttribute("aria-hidden"));
            }
            widths.push(counter.getBoundingClientRect().width);
            await new Promise(requestAnimationFrame);
          }
          return {
            done: counter.classList.contains("is-done"),
            hidden: [...hidden],
            values,
            widths,
            ticks: counter.querySelectorAll(".counter_tick").length,
            text: counter.textContent,
            opacity: getComputedStyle(counter.querySelector(".counter_final")!)
              .opacity,
          };
        });
        assert.ok(seen.done, "is-done within 4s");
        assert.deepEqual(seen.hidden, ["true"], "the tick is aria-hidden");
        assert.ok(
          seen.values.every((v, i) => i === 0 || v >= seen.values[i - 1]),
          `only rises: ${seen.values.join(" ")}`,
        );
        assert.ok(
          new Set(seen.values).size >= 3,
          `distinct values: ${seen.values.join(" ")}`,
        );
        assert.ok(
          seen.widths.every((w) => Math.abs(w - seen.widths[0]) <= 0.5),
          `widths: ${[...new Set(seen.widths)].join(" ")}`,
        );
        assert.equal(seen.ticks, 0);
        assert.equal(seen.text, "$1,200+");
        assert.equal(seen.opacity, "1");
      } finally {
        await fresh.close();
      }
    });
    // Every counter on the page shows its final number, and nothing counts.
    const allShown = async (on: Page) => {
      assert.equal(await on.locator(".counter_tick").count(), 0, "no tick");
      const counters = await on
        .locator(".counter_wrap")
        .evaluateAll((all) =>
          all.map((counter) => [
            counter.id,
            counter.classList.contains("is-done"),
            getComputedStyle(counter.querySelector(".counter_final")!).opacity,
          ]),
        );
      assert.equal(counters.length, 5);
      for (const [id, done, opacity] of counters)
        assert.deepEqual([done, opacity], [true, "1"], `#${id}`);
      assert.equal(await on.locator("#c-plain").textContent(), "$1,200+");
    };
    await it("Counter: under reduced motion nothing moves", async () => {
      const calm = await browser.newPage({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
      });
      calm.on("pageerror", (error) => errors.push(error.message));
      try {
        await calm.goto(`${origin}/test/counter`);
        await calm.waitForTimeout(300);
        await allShown(calm);
      } finally {
        await calm.close();
      }
    });
    await it("Counter: reduced motion turned on mid-count shows the number at once", async () => {
      const fresh = await browser.newPage({
        viewport: { width: 1280, height: 800 },
      });
      fresh.on("pageerror", (error) => errors.push(error.message));
      try {
        await fresh.goto(`${origin}/test/counter`);
        await fresh.waitForTimeout(300);
        assert.equal(
          await fresh.locator("#c-plain .counter_tick").count(),
          1,
          "counting",
        );
        await fresh.emulateMedia({ reducedMotion: "reduce" });
        await fresh.waitForTimeout(100);
        await allShown(fresh);
      } finally {
        await fresh.close();
      }
    });
    // A browser without the `scripting` media feature shows the number too.
    await it("Counter: where the CSS shows the final number, nothing counts over it", async () => {
      const fresh = await browser.newPage({
        viewport: { width: 1280, height: 800 },
      });
      fresh.on("pageerror", (error) => errors.push(error.message));
      try {
        await fresh.addInitScript(() =>
          document.addEventListener(
            "readystatechange",
            () => {
              const style = document.createElement("style");
              style.textContent = ".counter_final { opacity: 1; }";
              document.head.append(style);
            },
            { once: true },
          ),
        );
        await fresh.goto(`${origin}/test/counter`);
        await fresh.waitForTimeout(300);
        await allShown(fresh);
      } finally {
        await fresh.close();
      }
    });
    // Each visit gets its own address: going to the same one again restores
    // the scroll, so #c-far could start counting before a token is set.
    let visit = 0;
    const counterPage = () => page.goto(`${origin}/test/counter?${++visit}`);
    // Counts for the 1600ms fallback: still going at 400ms, done by 3000ms.
    const fallsBack = async (setup: () => Promise<unknown>) => {
      await counterPage();
      await setup();
      const far = page.locator("#c-far");
      const done = () =>
        far.evaluate((counter) => counter.classList.contains("is-done"));
      await far.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      assert.equal(await done(), false, "still counting at 400ms");
      await page.waitForFunction(
        () => document.querySelector("#c-far")?.classList.contains("is-done"),
        null,
        { timeout: 3000 },
      );
      assert.equal(await far.textContent(), "500");
    };
    await it("Counter: without --count-duration it still ends", () =>
      fallsBack(() => dropToken(page, "--count-duration")));
    await it("Counter: an unparsable --count-duration counts for 1600ms", () =>
      fallsBack(() =>
        page.evaluate(() =>
          document.documentElement.style.setProperty(
            "--count-duration",
            "banana",
          ),
        ),
      ));
    // How long #c-far counts with these tokens set on :root, timed from its
    // first number past 0, so a late start doesn't count; 0 if it never
    // showed one.
    const countsFor = async (tokens: Record<string, string>) => {
      await counterPage();
      return page.evaluate(async (tokens) => {
        for (const [name, value] of Object.entries(tokens))
          document.documentElement.style.setProperty(name, value);
        const counter = document.querySelector("#c-far")!;
        let ended = 0;
        counter.addEventListener("animationend", () => ended++);
        counter.scrollIntoView({ block: "center" });
        let first: number | undefined;
        const end = performance.now() + 4000;
        while (
          !counter.classList.contains("is-done") &&
          performance.now() < end
        ) {
          const tick = counter.querySelector(".counter_tick");
          if (first === undefined && tick && tick.textContent !== "0")
            first = performance.now();
          await new Promise(requestAnimationFrame);
        }
        return {
          ms: first === undefined ? 0 : performance.now() - first,
          ended,
          text: counter.textContent,
        };
      }, tokens);
    };
    await it("Counter: --count-duration takes a bare 0, a calc() and an alias of one", async () => {
      const runs = [
        await countsFor({ "--count-duration": "0" }),
        await countsFor({ "--count-duration": "calc(1s + 200ms)" }),
        await countsFor({
          "--slow": "calc(2 * 200ms)",
          "--count-duration": "var(--slow)",
        }),
      ];
      const [zero, sum, alias] = runs.map((run) => Math.round(run.ms));
      assert.ok(
        zero === 0 && sum >= 1100 && sum < 1450 && alias >= 300 && alias < 700,
        `0, calc(1s + 200ms) and var(--slow) took ${zero}, ${sum} and ${alias}ms`,
      );
      for (const run of runs) {
        assert.equal(run.text, "500");
        assert.equal(run.ended, 0, "no animationend");
      }
    });
    // -0.5 is written with one decimal, so its first frames round to zero.
    await it("Counter: a negative value never shows -0", async () => {
      await page.goto(`${origin}/test/counter`);
      const shown = await page.evaluate(async () => {
        const counter = document.querySelector("#c-neg")!;
        const texts: string[] = [];
        new MutationObserver((records) => {
          for (const record of records)
            for (const node of record.addedNodes)
              texts.push(node.textContent ?? "");
        }).observe(counter, { childList: true, subtree: true });
        counter.scrollIntoView({ block: "center" });
        const end = performance.now() + 4000;
        while (
          !counter.classList.contains("is-done") &&
          performance.now() < end
        )
          await new Promise(requestAnimationFrame);
        return texts;
      });
      assert.ok(shown.length > 3, `frames: ${shown.join(" ")}`);
      const negativeZero = shown.filter(
        (text) => /^[-\u2212]/.test(text) && !/[1-9]/.test(text),
      );
      assert.deepEqual(negativeZero, [], shown.slice(0, 8).join(" "));
      assert.equal(await page.locator("#c-neg").textContent(), "-0.5");
    });
    await it("Counter: where this browser's Intl refuses the options, the number shows", async () => {
      const fresh = await browser.newPage({
        viewport: { width: 1280, height: 800 },
      });
      fresh.on("pageerror", (error) => errors.push(error.message));
      try {
        // What the build's Intl accepted, an older browser's may not.
        await fresh.addInitScript(() => {
          Intl.NumberFormat = function () {
            throw new RangeError("refused");
          } as unknown as typeof Intl.NumberFormat;
        });
        await fresh.goto(`${origin}/test/counter`);
        await fresh.waitForTimeout(300);
        await allShown(fresh);
      } finally {
        await fresh.close();
      }
    });
    await it("a Slider without arrows or dots draws no controls, and its row still scrolls", async () => {
      await page.goto(`${origin}/test/slider-bare`);
      await page.waitForFunction(() =>
        document.querySelector(".slider_wrap")?.classList.contains("is-ready"),
      );
      assert.equal(await page.locator(".slider_wrap button").count(), 0);
      assert.equal(
        await page
          .locator(".slider_controls")
          .evaluate((bar) => getComputedStyle(bar).display),
        "none",
      );
      const list = page.locator(".slider_list");
      await list.focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(
        () => document.querySelector(".slider_list")!.scrollLeft > 0,
        null,
        { timeout: 3000 },
      );
    });

    // A right-to-left page: each part starts at the right edge, not the left.
    const rtl = page.locator("[dir='rtl']");
    await it("right to left: a checked Choice toggle's knob is at the left of its track", async () => {
      await page.goto(`${origin}/test/rtl`);
      const { track, knob } = await rtl
        .locator(".form-choice.toggle .form-choice_mark")
        .evaluate((mark) => {
          const style = getComputedStyle(mark);
          const after = getComputedStyle(mark, "::after");
          const box = mark.getBoundingClientRect();
          // The knob starts at the track's inline start, then moves by its
          // translate; a pseudo-element has no box of its own to read.
          const right =
            box.right -
            parseFloat(style.borderRightWidth) -
            parseFloat(style.paddingRight) +
            parseFloat(after.translate);
          return {
            track: { left: box.left, right: box.right },
            knob: { left: right - parseFloat(after.width), right },
          };
        });
      assert.ok(knob.left >= track.left, "inside the track");
      assert.ok(middle(knob) < middle(track), "in its left half");
    });
    await it("right to left: ThemeToggle's thumb is right for light, left for dark", async () => {
      const toggle = rtl.locator(".theme-toggle_wrap");
      const place = (mode: string) =>
        toggle.evaluate(async (wrap, mode) => {
          document.documentElement.dataset.mode = mode;
          const thumb = wrap.querySelector(".theme-toggle_thumb")!;
          await Promise.all(thumb.getAnimations().map((a) => a.finished));
          const [w, t] = [wrap, thumb].map((e) => e.getBoundingClientRect());
          return { wrap: w.toJSON(), thumb: t.toJSON() };
        }, mode);
      try {
        const light = await place("light");
        assert.ok(middle(light.thumb) > middle(light.wrap), "light: right");
        const dark = await place("dark");
        assert.ok(middle(dark.thumb) < middle(dark.wrap), "dark: left");
        assert.ok(dark.thumb.left >= dark.wrap.left, "dark: inside");
      } finally {
        await page.evaluate(() => delete document.documentElement.dataset.mode);
      }
    });
    await it("right to left: Range's handle and value sit where its value is, measured from the right", async () => {
      const { control, handle, output } = await rtl
        .locator(".form-range")
        .evaluate((range) =>
          Object.fromEntries(
            ["control", "handle", "output"].map((part) => [
              part,
              range
                .querySelector(`.form-range_${part}`)!
                .getBoundingClientRect()
                .toJSON(),
            ]),
          ),
        );
      // 20 of 0–100: a fifth of the way along the handle's run, from the right.
      const centre = control.right - middle(handle);
      const expected = 0.2 * (control.width - handle.width) + handle.width / 2;
      assert.ok(Math.abs(centre - expected) < 1, `${centre} vs ${expected}`);
      assert.ok(Math.abs(middle(output) - middle(handle)) < 1, "value");
    });
    await it("right to left: Marquee moves toward the right", async () => {
      const x = () =>
        rtl
          .locator(".marquee_track")
          .evaluate((track) => track.getBoundingClientRect().x);
      const before = await x();
      await page.waitForTimeout(300);
      assert.ok((await x()) > before);
    });
    await it("right to left: in Tabs, the left arrow is next and the right arrow previous", async () => {
      const links = rtl.locator(".tabs_link");
      await links.nth(0).click();
      await page.keyboard.press("ArrowLeft");
      assert.equal(await selected(0), 1, "left: next");
      await page.keyboard.press("ArrowRight");
      assert.equal(await selected(0), 0, "right: previous");
    });
    await it("right to left: Button's Next arrow points left, its back arrow right", async () => {
      // How far the arrowhead sits from its icon's middle, once rotated or
      // mirrored: right of it when the arrow points right.
      const [back, next] = await rtl
        .locator(".button_wrap.arrow .button_mark")
        .evaluateAll((marks) =>
          marks.map((mark) => {
            const head = mark.querySelector("path")!.getBoundingClientRect();
            const box = mark.getBoundingClientRect();
            return head.left + head.right - (box.left + box.right);
          }),
        );
      assert.ok(back > 0, `back: right (${back})`);
      assert.ok(next < 0, `next: left (${next})`);
    });

    await it("theme-invert takes the opposite of its nearest theme, not the outermost", async () => {
      await page.goto(`${origin}/test/theme-invert`);
      const colors = (id: string) =>
        page.locator(`#${id}`).evaluate((el) => {
          const style = getComputedStyle(el);
          return ["--background", "--text"].map((p) =>
            style.getPropertyValue(p).trim(),
          );
        });
      const [light, dark] = [await colors("light"), await colors("dark")];
      assert.notDeepEqual(light, dark);
      assert.deepEqual(await colors("dark-in-light"), light, "dark in light");
      assert.deepEqual(await colors("light-in-dark"), dark, "light in dark");
    });
    await it("form fields in any script keep their names, and ids of their own", async () => {
      await page.goto(`${origin}/test/form-scripts`);
      const form = await page.evaluate(() => ({
        names: [...new FormData(document.querySelector("form")!).keys()],
        ids: [...document.querySelectorAll("input")].map((input) => input.id),
      }));
      assert.deepEqual(form.names, ["お名前", "予算", "人数"]);
      assert.equal(new Set(form.ids).size, form.ids.length, form.ids.join(" "));
    });

    await it("Form: a field the page sent as invalid stays so until the script has marked and cleared it", async () => {
      await page.goto(`${origin}/test/form-invalid`);
      const returned = page.locator("form input").first();
      // The script has run once the untouched field says "false".
      await page.waitForFunction(
        () =>
          document.querySelectorAll("form input")[1]?.ariaInvalid === "false",
      );
      assert.equal(await returned.getAttribute("aria-invalid"), "true");
      await returned.fill("nope");
      await returned.blur();
      assert.equal(await returned.getAttribute("aria-invalid"), "true");
      await returned.fill("someone@example.com");
      await returned.blur();
      assert.equal(await returned.getAttribute("aria-invalid"), "false");
    });

    await it("Form send=json posts JSON whose groups are arrays", async () => {
      await page.route("**/api/json", (route) =>
        route.fulfill({ status: 200 }),
      );
      await page.goto(`${origin}/test/form-json`);
      const request = page.waitForRequest("**/api/json");
      await page.locator("form").first().getByRole("button").click();
      const sent = await request;
      assert.match(sent.headers()["content-type"], /^application\/json/);
      // `part` is a group though one box is disabled. The `off` group is
      // absent: its controls are disabled, so FormData leaves them out, and an
      // empty array would claim the group was sent.
      assert.deepEqual(JSON.parse(sent.postData()!), {
        name: "Ada",
        topic: ["a"],
        empty: [],
        part: ["e"],
        news: "on",
        pick: "b",
        tags: ["x"],
        none: [],
        hidden: "1",
        count: "42",
      });
      await page.unroute("**/api/json");
    });
    await it("Form default still posts multipart", async () => {
      await page.route("**/api/form", (route) =>
        route.fulfill({ status: 200 }),
      );
      await page.goto(`${origin}/test/form-json`);
      const request = page.waitForRequest("**/api/form");
      await page.locator("#plain").getByRole("button").click();
      assert.match(
        (await request).headers()["content-type"],
        /^multipart\/form-data/,
      );
      await page.unroute("**/api/form");
    });
    await it("Form send=json shows its error note on a 500", async () => {
      await page.route("**/api/json", (route) =>
        route.fulfill({ status: 500 }),
      );
      await page.goto(`${origin}/test/form-json`);
      const wrap = page.locator(".form_wrap").first();
      await wrap.getByRole("button").click();
      await page.waitForFunction(
        () =>
          document.querySelector<HTMLElement>(".form_wrap")?.dataset.state ===
          "failed",
      );
      assert.equal(
        await wrap.locator(".form_note").textContent(),
        "That did not send. Please try again.",
      );
      assert.ok(await wrap.getByRole("button").isEnabled());
      await page.unroute("**/api/json");
    });
    await it("Form send=json without scripts posts urlencoded", async () => {
      const bare = await browser.newContext({ javaScriptEnabled: false });
      try {
        const plain = await bare.newPage();
        await plain.route("**/api/json", (route) =>
          route.fulfill({ status: 200, body: "ok" }),
        );
        await plain.goto(`${origin}/test/form-json`);
        const request = plain.waitForRequest("**/api/json");
        await plain.locator("form").first().getByRole("button").click();
        assert.match(
          (await request).headers()["content-type"],
          /^application\/x-www-form-urlencoded/,
        );
      } finally {
        await bare.close();
      }
    });

    await it("Fields: boxed by default, underlined at --field-underline: 1, boxed again without the token", async () => {
      await page.goto(`${origin}/test/fields`);
      const controls = page.locator(".field-control");
      assert.equal(await controls.count(), 4, "four controls");
      // Colours go through a 1x1 canvas, so lab() and rgb() compare as pixels.
      const read = async () => {
        // The fill and border ease between values; read them once settled.
        await controls.evaluateAll((els) =>
          Promise.all(
            els.flatMap((el) => el.getAnimations().map((a) => a.finished)),
          ),
        );
        return controls.evaluateAll((els) => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 1;
          const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
          const pixel = (color: string) => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            return [...ctx.getImageData(0, 0, 1, 1).data];
          };
          const probe = document.body.appendChild(
            document.createElement("span"),
          );
          probe.style.color = "var(--background-2)";
          const wanted = pixel(getComputedStyle(probe).color);
          probe.remove();
          return els.map((el) => {
            const style = getComputedStyle(el);
            const mark = el
              .closest(".field")
              ?.querySelector(".form-select_mark");
            return {
              borders: [
                style.borderTopWidth,
                style.borderRightWidth,
                style.borderBottomWidth,
                style.borderLeftWidth,
              ],
              radius: style.borderTopLeftRadius,
              padding: style.paddingLeft,
              fontSize: style.fontSize,
              fill: pixel(style.backgroundColor),
              wanted,
              height: el.getBoundingClientRect().height,
              mark: mark ? getComputedStyle(mark).right : null,
            };
          });
        });
      };
      // A Textarea grown past its lines is the case a missing border shows in.
      await page.locator("textarea").fill("line\n".repeat(12));
      await page.mouse.move(0, 0);
      const boxed = await read();
      const checkBoxed = (now: typeof boxed, what: string) =>
        now.forEach((c, i) => {
          const at = `${what}, control ${i}`;
          assert.deepEqual(c.borders, ["1px", "1px", "1px", "1px"], at);
          assert.equal(c.radius, "8px", `${at} radius`);
          assert.equal(c.padding, c.fontSize, `${at} padding`);
          c.fill.forEach((channel, n) =>
            assert.ok(
              Math.abs(channel - c.wanted[n]) <= 1,
              `${at} fill ${c.fill} is not ${c.wanted}`,
            ),
          );
          if (c.mark !== null)
            assert.ok(parseFloat(c.mark) > 0, `${at} mark ${c.mark}`);
        });
      checkBoxed(boxed, "default");
      await page.evaluate(() =>
        document.documentElement.style.setProperty("--field-underline", "1"),
      );
      (await read()).forEach((c, i) => {
        const at = `underlined, control ${i}`;
        assert.deepEqual(c.borders, ["0px", "0px", "1px", "0px"], at);
        assert.equal(c.radius, "0px", `${at} radius`);
        assert.equal(c.padding, "0px", `${at} padding`);
        assert.equal(c.fill[3], 0, `${at} fill alpha`);
        assert.equal(c.height, boxed[i].height, `${at} height`);
        if (c.mark !== null) assert.equal(c.mark, "0px", `${at} mark`);
      });
      // The focus ring stays: the underline is no substitute for it.
      for (let i = 0; i < 20; i++) {
        if (await page.evaluate(() => document.activeElement?.matches("input")))
          break;
        await page.keyboard.press("Tab");
      }
      const ring = await page.evaluate(() => {
        const style = getComputedStyle(document.activeElement!);
        return [style.outlineStyle, parseFloat(style.outlineWidth)] as const;
      });
      assert.notEqual(ring[0], "none", "focus ring style");
      assert.ok(ring[1] > 0, "focus ring width");
      await page.evaluate(() => {
        (document.activeElement as HTMLElement).blur();
        document.documentElement.style.removeProperty("--field-underline");
      });
      // A site whose tokens.css has no such token looks like 1.3.
      await dropToken(page, "--field-underline");
      assert.equal(
        await page.evaluate(() =>
          getComputedStyle(document.documentElement).getPropertyValue(
            "--field-underline",
          ),
        ),
        "",
        "the token is gone from the served CSS",
      );
      await page.mouse.move(0, 0);
      const again = await read();
      checkBoxed(again, "older tokens.css");
      again.forEach((c, i) =>
        assert.equal(c.height, boxed[i].height, `older, ${i}`),
      );
    });

    await it("Fields: an open Select keeps its control as it was, boxed or underlined, and its list stays boxed", async () => {
      await page.goto(`${origin}/test/fields`);
      const select = page.locator("select.field-control");
      const look = () =>
        select.evaluate((el) => {
          const style = getComputedStyle(el);
          const list = getComputedStyle(el, "::picker(select)");
          return {
            open: el.matches(":open"),
            padding: [style.paddingLeft, style.paddingRight],
            borders: [style.borderTopWidth, style.borderLeftWidth],
            background: style.backgroundColor,
            listBorders: [list.borderLeftWidth, list.borderBottomWidth],
            listPadding: list.paddingLeft,
            listBackground: list.backgroundColor,
          };
        });
      const opened = async () => {
        await page.mouse.move(0, 0);
        await page.waitForTimeout(300);
        const closed = await look();
        await select.click();
        await page.waitForTimeout(400);
        const now = await look();
        assert.ok(now.open, "the select is open");
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        return [closed, now] as const;
      };
      // Boxed: the open fill is --background-3, as in 1.3.
      const [boxedClosed, boxedOpen] = await opened();
      assert.notEqual(boxedOpen.background, boxedClosed.background, "fill");
      assert.deepEqual(boxedOpen.padding, boxedClosed.padding, "boxed padding");
      assert.deepEqual(boxedOpen.borders, ["1px", "1px"], "boxed borders");
      assert.deepEqual(boxedOpen.listBorders, ["1px", "1px"], "boxed list");
      await page.evaluate(() =>
        document.documentElement.style.setProperty("--field-underline", "1"),
      );
      await page.waitForTimeout(300);
      const [closed, open] = await opened();
      // The control does not move or fill when it opens...
      assert.deepEqual(open.padding, closed.padding, "inline padding");
      assert.equal(open.padding[0], "0px", "still flush");
      assert.deepEqual(open.borders, closed.borders, "borders");
      assert.deepEqual(open.borders, ["0px", "0px"], "underlined");
      assert.equal(open.background, closed.background, "no fill");
      // ...and the list is the one it always was.
      assert.deepEqual(open.listBorders, boxedOpen.listBorders, "list borders");
      assert.equal(open.listPadding, boxedOpen.listPadding, "list padding");
      assert.equal(open.listBackground, boxedOpen.listBackground, "list fill");
    });

    await it("Fields: an invalid field's line gets thicker underlined, and keeps the 1.3 box-shadow boxed", async () => {
      await page.goto(`${origin}/test/fields`);
      const bare = page.locator("input.field-control[aria-label=Bare]");
      await bare.evaluate((el) => el.setAttribute("required", ""));
      await bare.fill("x");
      await bare.fill("");
      await bare.blur();
      await page.waitForTimeout(300);
      const shadow = () =>
        bare.evaluate((el) => {
          const style = getComputedStyle(el);
          return [style.boxShadow, style.borderBottomColor];
        });
      const [boxedShadow, boxedColor] = await shadow();
      assert.match(boxedShadow, /0px 0px 0px 1px inset$/, "boxed");
      await page.evaluate(() =>
        document.documentElement.style.setProperty("--field-underline", "1"),
      );
      await page.waitForTimeout(300);
      const [shadowNow, color] = await shadow();
      assert.match(shadowNow, /0px -1px 0px 0px inset$/, "underlined");
      assert.equal(color, boxedColor, "the line takes the text colour");
      assert.ok(shadowNow.startsWith(color), "the shadow matches the line");
    });

    await it("Dropdown in the builder: no gap under its toggle, a mega panel across the page, and in the flow of a phone menu", async () => {
      await page.goto(`${origin}/test/dropdown-builder`);
      await page.evaluate(() =>
        document.documentElement.classList.add("stacki-designer"),
      );
      const panel = page.locator(".dropdown_wrap.menu .dropdown_content");
      const placed = () =>
        panel.evaluate((p) => {
          const style = getComputedStyle(p);
          return [style.position, style.marginTop];
        });
      assert.deepEqual(await placed(), ["absolute", "0px"], "wide");
      assert.equal(
        await page
          .locator(".dropdown_wrap.mega .dropdown_content")
          .evaluate((p) => getComputedStyle(p).insetInlineEnd),
        "0px",
        "mega",
      );
      try {
        await page.setViewportSize({ width: 375, height: 800 });
        // Below 48rem the script takes `popover` off the panel.
        await page.waitForFunction(
          () =>
            !document
              .querySelector(".dropdown_wrap.menu .dropdown_content")
              ?.hasAttribute("popover"),
        );
        assert.deepEqual(await placed(), ["static", "0px"], "phone menu");
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });

    await it("a project's own mount on a component's selector runs beside the component's", async () => {
      await page.goto(`${origin}/test/mount-shared`);
      assert.deepEqual(
        await page
          .locator(".tabs_wrap")
          .evaluate((tabs) => [
            tabs.classList.contains("is-ready"),
            tabs.hasAttribute("data-also"),
          ]),
        [true, true],
      );
    });

    await it("Filter rules: operators, typos, sorting and page numbers", async () => {
      const item = {
        fields: { tags: ["oak", "black"], price: 120, date: "2024-01-10" },
        text: "Alpha chair",
      };
      const c = (op: string, values: string[], fields = ["tags"]) =>
        meets(item, {
          key: "k",
          fields,
          op: op as "equal",
          values,
          match: "any",
        });
      assert.ok(c("equal", ["Oak"]) && !c("not-equal", ["oak"]));
      assert.ok(c("contain", ["bla"]) && c("not-contain", ["wool"]));
      assert.ok(c("exist", []) && !c("exist", [], ["video"]));
      assert.ok(
        c("greater-equal", ["120"], ["price"]) &&
          !c("greater", ["120"], ["price"]),
      );
      assert.ok(
        c("less", ["2024-02-01"], ["date"]) &&
          !c("less", ["2024-01-01"], ["date"]),
      );
      assert.ok(
        meets(item, {
          key: "s",
          fields: [],
          op: "contain",
          values: ["chaer alpha"],
          match: "any",
          fuzzy: true,
        }),
      );
      assert.ok(
        !meets(item, {
          key: "s",
          fields: [],
          op: "contain",
          values: ["chaer"],
          match: "any",
        }),
      );
      assert.equal(distance("chair", "chaer", 1), 1);
      assert.deepEqual(valuesOf([1, "", null as never]), [1]);
      assert.deepEqual(valuesOf(false), []);
      const rows = ["Item 10", "Item 2", undefined].map((title) => ({
        fields: { title },
        text: "",
      }));
      assert.deepEqual(
        rows.sort(compareBy("title", "asc")).map((r) => r.fields.title),
        ["Item 2", "Item 10", undefined],
      );
      assert.deepEqual(pageRange(1, 4), [1, 2, 3, 4]);
      assert.deepEqual(pageRange(6, 12), [1, "…", 5, 6, 7, "…", 12]);
      assert.deepEqual(pageRange(1, 12, 0, 2), [1, 2, "…", 11, 12]);
    });

    await it("Counter: decimals as the value is written, exponent form too; a format Intl refuses names itself", async () => {
      assert.deepEqual(
        [4.5, 1200, 1.5e21, 1.5e-7, 1e-25].map(decimalsOf),
        [1, 0, 0, 8, 20],
      );
      assert.throws(() => numberFormat("en_US", {}), /<Counter>.*"en_US"/);
      assert.throws(
        () => numberFormat("en-US", { style: "currency" }),
        /<Counter>.*"style":"currency"/,
      );
    });
    await it("Form's JSON body: groups become arrays, values stay strings, a file is refused", async () => {
      assert.deepEqual(
        toJson([
          ["a", "1"],
          ["t", "x"],
          ["t", "y"],
        ]),
        { a: "1", t: ["x", "y"] },
      );
      assert.deepEqual(toJson([["t", "x"]], ["t", "none"]), {
        t: ["x"],
        none: [],
      });
      const proto = toJson([["__proto__", "x"]]);
      assert.ok(Object.hasOwn(proto, "__proto__"));
      assert.equal(Object.getPrototypeOf(proto), Object.prototype);
      assert.deepEqual(toJson([["f", new File([], "")]]), {});
      assert.throws(
        () => toJson([["cv", new File(["x"], "a.txt")]]),
        (error: Error) =>
          error instanceof TypeError && /cv/.test(error.message),
      );
      const form = { tag: "<Form>", send: "json", method: "post", demo: false };
      assert.equal(
        sendProblem({ ...form, send: "formdata", hasFile: true }),
        undefined,
      );
      assert.equal(
        sendProblem({ ...form, demo: true, hasFile: true }),
        undefined,
      );
      assert.equal(sendProblem({ ...form, hasFile: false }), undefined);
      const file = sendProblem({ ...form, hasFile: true });
      assert.ok(file?.includes('send="json"') && file.includes("file input"));
      assert.ok(
        sendProblem({ ...form, method: "get", hasFile: false })?.includes(
          'method="get"',
        ),
      );
      assert.ok(hasFileInput('<input type="FILE" name="cv">'));
      assert.ok(!hasFileInput('<input type="text">'));
      assert.ok(!hasFileInput("<p>an input of type=file</p>"));
    });

    await it("Marquee's copy: an id inside another attribute's value stays text", async () => {
      const html = `<span title="a id=b" data-x=" onmouseover=alert(1) ">t</span>`;
      assert.ok(!live(withoutIds(html)), withoutIds(html));
      for (const [html, want] of [
        [`<span id="a" class="b">t</span>`, `<span class="b">t</span>`],
        [`<span class="b" id='a'>t</span>`, `<span class="b">t</span>`],
        [`<svg><g ID=a /><path id="b"/></svg>`, `<svg><g /><path /></svg>`],
        [`<p a="1"id="x">t</p>`, `<p a="1" >t</p>`],
      ])
        assert.equal(withoutIds(html), want);
    });

    await it("slotContent: comments end where browsers end them, and only there", async () => {
      const html = `<a title='<!--'>x</a><b title="-->' onmouseover=alert(1) z=">y</b>`;
      assert.equal(await slotContent(slot(html)), html);
      for (const html of [
        "a<!-->b",
        "a<!--->b",
        "a<!-- x --!>b",
        "a<?x>b",
        "a</3 x>b",
        "a<!x>b",
      ])
        assert.equal(await slotContent(slot(html)), "ab", html);
      assert.ok(
        !live(await slotContent(slot("<<!---->img src=x onerror=alert(1)>"))),
      );
      assert.equal(await slotContent(slot(" <!-- a --> ")), "");
      assert.equal(
        await slotContent(slot("<!--a--><p>x<!-- b --></p> ")),
        "<p>x</p>",
      );
    });

    await it("topElements: a quote inside an unquoted value doesn't start a string", async () => {
      const html = `<p title=a"b data-x='<img src=x onerror=alert(1)>'>t</p>`;
      assert.deepEqual(topElements(html), [html]);
      assert.deepEqual(
        topElements("<div>a<div>b</div></div> x <img src=a><br/><p>c</p>"),
        ["<div>a<div>b</div></div>", "<img src=a>", "<br/>", "<p>c</p>"],
      );
      assert.deepEqual(topElements("text only"), []);
      assert.deepEqual(topElements(`<p title="a>b">x</p>`), [
        `<p title="a>b">x</p>`,
      ]);
    });

    await it("slot helpers, on 5,000 random slots each: nothing changes but what they take out", async () => {
      const warn = console.warn;
      console.warn = () => {};
      try {
        for (let n = 0; n < 5000; n++) {
          const html = sample();
          const at = JSON.stringify(html);
          assert.equal(built(withoutComments(html)), built(html), at);
          assert.equal(built(withoutIds(html)), built(html, true), at);
          const all = elements(html);
          for (const slice of topElements(html))
            for (const element of elements(slice, true))
              assert.ok(all.has(element), `${at} → ${slice}: ${element}`);
          const tidy = built(html);
          assert.deepEqual(
            topElements(tidy).map((element) => built(element)),
            parse(tidy)
              .childNodes.filter((node) => "tagName" in node)
              .map((node) => canon([node])),
            JSON.stringify(tidy),
          );
        }
      } finally {
        console.warn = warn;
      }
    });

    const filter = page.locator(".filter_wrap").first();
    const shown = () =>
      filter.evaluate((wrap) =>
        [...wrap.querySelectorAll<HTMLElement>("[data-filter-item]")]
          .filter((item) => !item.hidden)
          .map((item) => item.querySelector("h3")?.textContent),
      );
    const count = () => filter.locator(".filter_count").textContent();
    // The label, not its input: the input is hidden under the label's mark.
    const choice = (value: string) =>
      filter
        .locator(".form-choice")
        .filter({ has: page.locator(`input[value="${value}"]`) });

    await it("BaseHead: a page in another language names itself and its others", async () => {
      const html = await (await fetch(`${origin}/test/hreflang`)).text();
      for (const tag of [
        /<html lang="fr-FR"/,
        /hreflang="fr-FR" href="[^"]*\/test\/hreflang"/,
        /hreflang="en-US" href="[^"]*\/test\/code"/,
        /hreflang="x-default" href="[^"]*\/test\/code"/,
        /property="og:locale" content="fr_FR"/,
        /property="og:locale:alternate" content="en_US"/,
      ])
        assert.match(html, tag);
    });
    await it("Filter: before its script, only the first page is on show", async () => {
      const html = await (await fetch(`${origin}/test/filter`)).text();
      assert.equal(
        html.match(/data-filter-later data-filter-item/g)?.length,
        // Past each filter's first page: 10 items in 3s, 5 in 2s, 5 in 2s.
        7 + 3 + 3,
      );
    });
    await it("Filter: pages, numbered, and previous and next stop at the ends", async () => {
      await page.goto(`${origin}/test/filter`);
      assert.equal(await count(), "Showing 1–3 of 10");
      assert.deepEqual(await shown(), [
        "Alpha chair",
        "Beta lamp",
        "Gamma desk",
      ]);
      assert.ok(await filter.locator('[data-filter-step="-1"]').isDisabled());
      await filter.locator('[data-filter-step="1"]').click();
      assert.equal(await count(), "Showing 4–6 of 10");
      assert.match(page.url(), /[?&]page=2/);
      await filter.locator('.filter_page[data-page="4"]').click();
      assert.equal(await count(), "Showing 10–10 of 10");
      assert.ok(await filter.locator('[data-filter-step="1"]').isDisabled());
      assert.equal(
        await filter.locator(".filter_page[aria-current]").textContent(),
        "4",
      );
    });
    await it("Filter: a checkbox filters, counts what each option leaves, hides one that leaves none", async () => {
      await page.goto(`${origin}/test/filter`);
      await choice("furniture").click();
      assert.equal(await count(), "Showing 1–3 of 5");
      assert.match(page.url(), /\?category=furniture$/);
      // Counts come a moment after the results, between other work.
      const counts = () =>
        filter.locator("[data-filter-count]").allTextContents();
      for (let i = 0; i < 40 && (await counts()).join() !== "5,2,2,1,0"; i++)
        await page.waitForTimeout(25);
      assert.deepEqual(await counts(), ["5", "2", "2", "1", "0"]);
      assert.ok(await choice("outdoor").isHidden());
      assert.deepEqual(await filter.locator(".filter_tag").allTextContents(), [
        "Category: furniture",
      ]);
    });
    await it("Filter: search forgives a typo, and marks what it found", async () => {
      await page.goto(`${origin}/test/filter`);
      // Search waits for typing to pause, then counts in slices: wait for
      // the result, not a fixed time, which a slow runner can outlast.
      await filter.getByRole("searchbox").fill("chaer");
      await page.waitForFunction(
        () =>
          [
            ...document
              .querySelector(".filter_wrap")!
              .querySelectorAll<HTMLElement>("[data-filter-item]"),
          ].filter((item) => !item.hidden).length === 1,
      );
      assert.deepEqual(await shown(), ["Alpha chair"]);
      await filter.getByRole("searchbox").fill("lamp");
      await page.waitForFunction(
        () => CSS.highlights.get("filter-match")?.size === 1,
      );
    });
    await it("Filter: ranges, sorting, a radio and a toggle; a tag removes its own choice", async () => {
      await page.goto(`${origin}/test/filter`);
      await filter.getByLabel("From", { exact: true }).first().fill("100");
      await filter.getByLabel("To", { exact: true }).first().fill("300");
      await filter.getByLabel("Sort by").selectOption("price-asc");
      await page.waitForTimeout(400);
      assert.deepEqual(await shown(), [
        "Alpha chair",
        "Zeta pendant",
        "Kappa mirror",
      ]);
      assert.deepEqual(await filter.locator(".filter_tag").allTextContents(), [
        "Price ≥ 100",
        "Price ≤ 300",
      ]);
      await filter.locator(".filter_tag").first().click();
      assert.equal(await count(), "Showing 1–3 of 8");
      assert.equal(
        await page.evaluate(() => document.activeElement?.textContent),
        "Price ≤ 300",
      );
      await choice("black").click();
      await choice("true").click();
      assert.deepEqual(await shown(), ["Alpha chair"]);
      await filter.locator(".filter_clear").click();
      assert.equal(await count(), "Showing 1–3 of 10");
      assert.match(page.url(), /\?sort=price-asc$/, "clear all keeps the sort");
    });
    await it("Filter: a link with the choice in it opens filtered and sorted", async () => {
      await page.goto(
        `${origin}/test/filter?category=lighting&sort=price-desc`,
      );
      assert.deepEqual(await shown(), ["Zeta pendant", "Beta lamp"]);
      assert.ok(
        await filter.getByRole("checkbox", { name: /^lighting/ }).isChecked(),
      );
    });
    await it("Filter: one with an id keeps its own keys, waits for Apply, and loads more", async () => {
      await page.goto(`${origin}/test/filter`);
      const notes = page.locator("#notes");
      await notes.getByLabel("Category").selectOption("a");
      assert.equal(
        await notes.locator(".filter_count").textContent(),
        "Showing 2 of 5",
      );
      await notes.getByRole("button", { name: "Apply" }).click();
      assert.equal(
        await notes.locator(".filter_count").textContent(),
        "Showing 2 of 3",
      );
      assert.match(page.url(), /\?notes-category=a$/);
      await notes.getByRole("button", { name: "Load more" }).click();
      assert.equal(
        await notes.locator(".filter_count").textContent(),
        "Showing 3 of 3",
      );
      assert.equal(
        await page.evaluate(() => document.activeElement?.textContent?.trim()),
        "Four",
      );
      assert.ok(await notes.locator(".filter_paging").isHidden());
      await notes.getByRole("searchbox").fill("zzz");
      await notes.getByRole("button", { name: "Apply" }).click();
      assert.equal(
        await notes.locator('[role="status"]').textContent(),
        "No notes.",
      );
    });
    await it("Filter: a cleared select reads All again, not its hidden prompt", async () => {
      await page.goto(`${origin}/test/filter?notes-category=a`);
      const notes = page.locator("#notes");
      const category = notes.getByLabel("Category", { exact: true });
      const chosen = () =>
        category.evaluate((s: HTMLSelectElement) => s.selectedOptions[0].text);
      assert.equal(await chosen(), "a");
      await notes.locator(".filter_clear").click();
      assert.equal(await chosen(), "All");
    });
    await it("Filter: infinite loads the next page as its end comes near", async () => {
      await page.goto(`${origin}/test/filter`);
      const feed = page.locator("#feed");
      assert.equal(
        await feed.locator(".filter_count").textContent(),
        "Showing 2 of 5",
      );
      await feed.locator(".filter_paging").scrollIntoViewIfNeeded();
      await page.waitForFunction(
        () =>
          document.querySelector("#feed .filter_count")?.textContent ===
          "Showing 4 of 5",
      );
      // Kept, so a reload comes back with the same items and the same scroll.
      assert.match(page.url(), /feed-page=2/);
    });
    await it("Filter: with nothing found, the empty state shows once and the count line says it to screen readers", async () => {
      await page.goto(`${origin}/test/filter`);
      await filter.getByRole("searchbox").fill("zzzz");
      await page.waitForFunction(
        () => !document.querySelector<HTMLElement>(".filter_empty")?.hidden,
      );
      const words = "Nothing matches. Remove a filter or try another search.";
      // On screen: an element holding the words that takes up room.
      const seen = await filter.evaluate(
        (wrap, words) =>
          [...wrap.querySelectorAll<HTMLElement>("*")]
            .filter(
              (el) =>
                [...el.childNodes].some(
                  (node) =>
                    node.nodeType === Node.TEXT_NODE &&
                    node.textContent?.includes(words),
                ) &&
                el.checkVisibility() &&
                el.getBoundingClientRect().width > 1,
            )
            .map((el) => el.classList[0]),
        words,
      );
      assert.deepEqual(seen, ["filter_empty"]);
      assert.equal(await count(), words);
    });
    await it("Filter: Clear all focuses the first field with no jump, clear of the sticky nav", async () => {
      // The field's box, the nav's lower edge and the scroll, at a moment.
      const where = () =>
        page.evaluate(() => {
          const field = document.querySelector<HTMLElement>(
            ".filter_wrap input[type=search]",
          )!;
          const { top, bottom } = field.getBoundingClientRect();
          const nav = document.querySelector(".nav_wrap")!;
          return {
            top,
            bottom,
            below: nav.getBoundingClientRect().bottom,
            y: scrollY,
            focused: document.activeElement === field,
          };
        });
      try {
        // Beside the results the field is in view; above them, on a phone,
        // it is a long way up.
        for (const [width, height] of [
          [1280, 800],
          [390, 844],
        ]) {
          await page.setViewportSize({ width, height });
          await page.goto(`${origin}/test/filter`);
          await choice("furniture").click();
          await filter
            .locator(".filter_clear")
            .evaluate((button) => button.scrollIntoView({ block: "center" }));
          const before = await where();
          const inView = before.top >= before.below && before.bottom <= height;
          await filter.locator(".filter_clear").click();
          // A smooth scroll arrives in its own time.
          await page.waitForFunction(
            () => {
              const field = document.activeElement;
              if (!(field instanceof HTMLInputElement)) return false;
              const { top, bottom } = field.getBoundingClientRect();
              const nav = document.querySelector(".nav_wrap")!;
              return (
                field.type === "search" &&
                top >= nav.getBoundingClientRect().bottom &&
                bottom <= innerHeight
              );
            },
            null,
            { timeout: 3000 },
          );
          const after = await where();
          assert.ok(after.focused);
          if (inView)
            assert.equal(after.y, before.y, `${width}: the page stays put`);
          else
            assert.ok(
              after.top - after.below < 48,
              `${width}: the page moves only far enough to show the field, which sits ${after.top - after.below} below the nav`,
            );
        }
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("auto Slider: Pause on show; under reduced motion it waits, offering Start, which sets it going", async () => {
      const html = await (await fetch(`${origin}/test/slider-auto`)).text();
      assert.match(
        html,
        /aria-label="Start automatic rotation"/,
        "before its script the row is still, and says so",
      );
      assert.doesNotMatch(html, /data-playing/);
      const ready = () =>
        document.querySelector(".slider_wrap")?.classList.contains("is-ready");
      await page.goto(`${origin}/test/slider-auto`);
      await page.waitForFunction(ready);
      assert.equal(
        await page
          .locator(".slider_wrap [data-toggle]")
          .getAttribute("aria-label"),
        "Pause automatic rotation",
      );
      const calm = await browser.newPage({
        viewport: { width: 1280, height: 800 },
        reducedMotion: "reduce",
      });
      calm.on("pageerror", (error) => errors.push(error.message));
      try {
        await calm.goto(`${origin}/test/slider-auto`);
        await calm.waitForFunction(ready);
        const slider = calm.locator(".slider_wrap");
        const toggle = slider.locator("[data-toggle]");
        const paused = () =>
          slider.evaluate((wrap) => wrap.classList.contains("is-paused"));
        assert.equal(
          await toggle.getAttribute("aria-label"),
          "Start automatic rotation",
        );
        assert.equal(await toggle.getAttribute("data-playing"), null);
        assert.equal(await paused(), true);
        const at = await slider
          .locator(".slider_list")
          .evaluate((list) => list.scrollLeft);
        await toggle.click();
        assert.equal(
          await toggle.getAttribute("aria-label"),
          "Pause automatic rotation",
        );
        assert.equal(await paused(), false);
        // The first automatic step comes six seconds on.
        await calm.waitForFunction(
          (at) => document.querySelector(".slider_list")!.scrollLeft !== at,
          at,
          { timeout: 8000 },
        );
        await toggle.click();
        assert.equal(
          await toggle.getAttribute("aria-label"),
          "Start automatic rotation",
        );
        assert.equal(await paused(), true);
      } finally {
        await calm.close();
      }
    });
    await it("Modal: a tall photo stops at the screen, its Slider's arrows and dots in view; a wide one keeps its size", async () => {
      try {
        for (const [width, height] of [
          [1440, 900],
          [1440, 700],
          [390, 844],
        ])
          for (const id of ["small", "full"]) {
            await page.setViewportSize({ width, height });
            await page.goto(`${origin}/test/modal-photos`);
            await page.locator(`[data-modal-open="${id}"]`).click();
            // Measured once the opening transition has run.
            await page.waitForFunction(
              (id) =>
                (document.getElementById(id) as HTMLDialogElement).open &&
                document
                  .getAnimations()
                  .every((animation) => animation.playState !== "running"),
              id,
            );
            const seen = await page.evaluate((id) => {
              const dialog = document.getElementById(id)!;
              const [tall, wide] = dialog.querySelectorAll("img");
              const controls = [
                ...dialog.querySelectorAll(
                  ".slider_steps [data-step], .slider_marker",
                ),
              ];
              // In the window and the topmost thing where it is.
              const reachable = (control: Element) => {
                const box = control.getBoundingClientRect();
                const hit = document.elementFromPoint(
                  box.x + box.width / 2,
                  box.y + box.height / 2,
                );
                return (
                  box.top >= 0 &&
                  box.bottom <= innerHeight &&
                  control.contains(hit)
                );
              };
              const { width, height } = wide.getBoundingClientRect();
              return {
                tall: Math.round(tall.getBoundingClientRect().bottom),
                ratio: width / height,
                controls: controls.length,
                reachable: controls.filter(reachable).length,
              };
            }, id);
            const at = `${id} at ${width}×${height}`;
            assert.ok(
              seen.tall <= height,
              `${at}: the tall photo runs to ${seen.tall}`,
            );
            assert.ok(seen.controls > 0, `${at}: the Slider has controls`);
            assert.equal(seen.reachable, seen.controls, `${at}: controls`);
            assert.ok(Math.abs(seen.ratio - 3) < 0.02, `${at}: wide photo`);
          }
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    // Img lightbox. Opening one: press its link, wait until the dialog is
    // open and still (the page's Marquee never is, so only the dialog is
    // asked), decode the large picture, and check ClientRouter left the page.
    const lbxOpen = async (on: Page, root: string, byScript = false) => {
      const link = on.locator(`${root} .image_open`).first();
      const id = (await link.getAttribute("data-modal-open", {
        timeout: 5000,
      }))!;
      if (byScript) await link.evaluate((a: HTMLElement) => a.click());
      else await link.click();
      await on.waitForFunction(
        (id) => (document.getElementById(id) as HTMLDialogElement).open,
        id,
        { timeout: 5000 },
      );
      await on.waitForFunction(
        (id) =>
          document
            .getElementById(id)!
            .getAnimations({ subtree: true })
            .every((animation) => animation.playState !== "running"),
        id,
        { timeout: 5000 },
      );
      await on.evaluate(
        (id) =>
          document
            .getElementById(id)!
            .querySelector<HTMLImageElement>(".image_figure img")!
            .decode(),
        id,
      );
      assert.equal(
        await on.evaluate(() => location.pathname),
        "/test/lightbox",
        "ClientRouter took the press",
      );
      return id;
    };
    // Shut, and focus back on the link that opened it.
    const lbxShut = (on: Page, root: string, id: string) =>
      on.waitForFunction(
        ([root, id]) =>
          !(document.getElementById(id) as HTMLDialogElement).open &&
          document.activeElement ===
            document.querySelector(`${root} .image_open`),
        [root, id],
        { timeout: 5000 },
      );
    await it("Img lightbox: a plain Img stays one element, with no link or dialog", async () => {
      await page.goto(`${origin}/test/lightbox`);
      assert.deepEqual(
        await page.locator("#plain").evaluate((box) => ({
          children: [...box.children].map((child) => child.tagName),
          links: box.querySelectorAll("a").length,
          dialogs: box.querySelectorAll("dialog").length,
        })),
        { children: ["IMG"], links: 0, dialogs: 0 },
      );
    });
    await it("Img lightbox: with neither alt nor caption the picture stays plain, since nothing would name it", async () => {
      await page.goto(`${origin}/test/lightbox`);
      assert.deepEqual(
        await page.locator("#unnamed").evaluate((box) => ({
          children: [...box.children].map((child) => child.tagName),
          links: box.querySelectorAll(".image_open").length,
          dialogs: box.querySelectorAll("dialog").length,
        })),
        { children: ["IMG"], links: 0, dialogs: 0 },
      );
    });
    await it("Img lightbox: without scripts, the link opens the large file", async () => {
      const bare = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { width: 1280, height: 800 },
      });
      try {
        const plain = await bare.newPage();
        await plain.goto(`${origin}/test/lightbox`);
        const seen = await plain.evaluate(() => {
          const one = (selector: string) => document.querySelector(selector)!;
          const links = [...document.querySelectorAll(".image_open")];
          return {
            hrefs: ["#raster", "#svg", "#public"].map((root) =>
              one(`${root} .image_open`).getAttribute("href")!,
            ),
            links: links.length,
            marked: links.filter(
              (link) =>
                link.getAttribute("aria-haspopup") === "dialog" &&
                link.getAttribute("data-astro-prefetch") === "false" &&
                link.hasAttribute("data-astro-reload"),
            ).length,
            names: ["#public", "#raster", "#empty"].map((root) =>
              one(`${root} .image_open`).getAttribute("aria-label"),
            ),
            emptyDialog: one("#empty dialog").getAttribute("aria-label"),
            open: document.querySelectorAll("dialog[open]").length,
            large: [...document.querySelectorAll(".image_figure img")].map(
              (img) =>
                img.getAttribute("loading") === "lazy" &&
                img.hasAttribute("width") &&
                img.hasAttribute("height"),
            ),
            emptyCaption: document.querySelectorAll("#empty figcaption").length,
          };
        });
        assert.ok(seen.links > 0, "the page has lightbox links");
        assert.equal(seen.marked, seen.links, "every link is marked");
        assert.match(seen.hrefs[0], /^\/_astro\/.+\.webp$/);
        assert.deepEqual(seen.names, ["A dome", null, null]);
        assert.equal(seen.emptyDialog, "Named by alt");
        assert.equal(seen.open, 0, "every dialog is shut");
        assert.ok(
          seen.large.length > 0 && seen.large.every(Boolean),
          `large pictures: ${seen.large}`,
        );
        assert.equal(seen.emptyCaption, 0, "an empty caption prints nothing");
        for (const href of seen.hrefs) {
          const answer = await plain.goto(`${origin}${href}`);
          assert.equal(answer?.status(), 200, href);
          assert.match(answer!.headers()["content-type"], /^image\//, href);
        }
      } finally {
        await bare.close();
      }
    });
    await it("Img lightbox: nothing large loads until the picture is opened, and hovering it prefetches nothing", async () => {
      const fresh = await browser.newPage({
        viewport: { width: 1440, height: 900 },
      });
      fresh.on("pageerror", (error) => errors.push(error.message));
      const asked: string[] = [];
      fresh.on("request", (request) =>
        asked.push(new URL(request.url()).pathname),
      );
      try {
        await fresh.goto(`${origin}/test/lightbox`);
        const link = fresh.locator("#raster .image_open");
        const href = (await link.getAttribute("href", { timeout: 5000 }))!;
        await link.hover();
        await fresh.waitForTimeout(300);
        assert.ok(!asked.includes(href), `${href} was requested`);
        assert.equal(
          await fresh.evaluate(
            (href) =>
              [...document.querySelectorAll('link[rel="prefetch"]')].some(
                (hint) => hint.getAttribute("href")!.endsWith(href),
              ) ||
              [
                ...document.querySelectorAll('script[type="speculationrules"]'),
              ].some((rules) => rules.textContent!.includes(href)),
            href,
          ),
          false,
          "a prefetch names the large file",
        );
        const large = fresh.locator("#raster .image_figure img");
        assert.equal(
          await large.evaluate((img: HTMLImageElement) => img.naturalWidth),
          0,
        );
        await lbxOpen(fresh, "#raster");
        assert.ok(
          (await large.evaluate((img: HTMLImageElement) => img.naturalWidth)) >
            0,
        );
      } finally {
        await fresh.close();
      }
    });
    await it("Img lightbox: the link takes focus by Tab and by script, and every way of closing returns focus to it", async () => {
      try {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${origin}/test/lightbox`);
        const link = page.locator("#raster .image_open");
        const id = (await link.getAttribute("data-modal-open", {
          timeout: 5000,
        }))!;
        const isOpen = () =>
          page.waitForFunction(
            (id) => (document.getElementById(id) as HTMLDialogElement).open,
            id,
            { timeout: 5000 },
          );
        const focused = () =>
          link.evaluate((link) => document.activeElement === link);
        await page.locator("#before").focus();
        await page.keyboard.press("Tab");
        assert.ok(await focused(), "Tab reaches the link");
        await page.keyboard.press("Enter");
        await isOpen();
        await page.keyboard.press("Escape");
        await lbxShut(page, "#raster", id);
        await page.locator("#before").focus();
        await link.evaluate((link: HTMLElement) => link.focus());
        assert.ok(await focused(), "a script focuses the link");
        await lbxOpen(page, "#raster");
        await page.locator("#raster .modal_close").click();
        await lbxShut(page, "#raster", id);
        await lbxOpen(page, "#raster");
        await page.mouse.click(8, 450);
        await lbxShut(page, "#raster", id);
        await lbxOpen(page, "#raster");
        const box = (await page
          .locator("#raster .image_figure img")
          .boundingBox())!;
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(300);
        assert.equal(
          await page
            .locator("#raster dialog")
            .evaluate((dialog: HTMLDialogElement) => dialog.open),
          true,
          "a press on the picture leaves it open",
        );
        const words = (await page
          .locator("#raster .image_caption")
          .boundingBox())!;
        await page.mouse.click(
          words.x + words.width / 2,
          words.y + words.height / 2,
        );
        await page.waitForTimeout(300);
        assert.equal(
          await page
            .locator("#raster dialog")
            .evaluate((dialog: HTMLDialogElement) => dialog.open),
          true,
          "a press on the caption leaves it open",
        );
        await page.keyboard.press("Escape");
        await lbxShut(page, "#raster", id);
        assert.deepEqual(
          await page.evaluate(() =>
            [
              "#raster dialog",
              "#svg dialog",
              "#public dialog",
              "#long .modal_close",
              "#raster .modal_close",
            ].map((selector) =>
              document.querySelector(selector)!.getAttribute("aria-label"),
            ),
          ),
          // Named by alt; by the caption only when there is no alt.
          ["A tall test picture", "Background", "A dome", "Schließen", "Close"],
        );
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("Img lightbox: the opened picture is whole, picture-shaped and clear of the close button, on a dark scrim", async () => {
      try {
        for (const [width, height] of [
          [1440, 900],
          [1440, 700],
          [390, 844],
        ]) {
          await page.setViewportSize({ width, height });
          await page.goto(`${origin}/test/lightbox?${width}x${height}`);
          const id = await lbxOpen(page, "#raster");
          const seen = await page.evaluate((id) => {
            const dialog = document.getElementById(id)!;
            const one = (selector: string) => dialog.querySelector(selector)!;
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 1;
            const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
            const alpha = (color: string) => {
              ctx.clearRect(0, 0, 1, 1);
              ctx.fillStyle = color;
              ctx.fillRect(0, 0, 1, 1);
              return ctx.getImageData(0, 0, 1, 1).data[3];
            };
            const picture = one(".image_figure img").getBoundingClientRect();
            const close = one(".modal_close").getBoundingClientRect();
            return {
              inside:
                picture.left >= 0 &&
                picture.top >= 0 &&
                picture.right <= innerWidth &&
                picture.bottom <= innerHeight,
              ratio: picture.width / picture.height,
              overlaps:
                picture.left < close.right &&
                close.left < picture.right &&
                picture.top < close.bottom &&
                close.top < picture.bottom,
              dark: dialog.classList.contains("theme-dark"),
              scrim: alpha(
                getComputedStyle(dialog, "::backdrop").backgroundColor,
              ),
              panel: getComputedStyle(one(".modal_content")).backgroundColor,
              caption: getComputedStyle(one(".image_caption")).color,
              text: getComputedStyle(dialog).color,
            };
          }, id);
          const at = `${width}×${height}`;
          assert.ok(seen.inside, `${at}: the picture is whole`);
          assert.ok(
            Math.abs(seen.ratio - 0.5) <= 0.01,
            `${at}: ratio ${seen.ratio}`,
          );
          assert.ok(!seen.overlaps, `${at}: the close button covers it`);
          assert.ok(seen.dark, `${at}: theme-dark`);
          assert.ok(seen.scrim >= 204, `${at}: scrim alpha ${seen.scrim}`);
          assert.equal(seen.panel, "rgba(0, 0, 0, 0)", `${at}: panel`);
          assert.equal(seen.caption, seen.text, `${at}: caption colour`);
        }
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("Img lightbox: under reduced motion nothing slides", async () => {
      const calm = await browser.newPage({
        viewport: { width: 1440, height: 900 },
        reducedMotion: "reduce",
      });
      calm.on("pageerror", (error) => errors.push(error.message));
      try {
        await calm.goto(`${origin}/test/lightbox`);
        const id = await lbxOpen(calm, "#raster");
        assert.deepEqual(
          await calm.evaluate(
            (id) =>
              [".modal_content", ".modal_body"].map(
                (part) =>
                  getComputedStyle(
                    document.getElementById(id)!.querySelector(part)!,
                  ).translate,
              ),
            id,
          ),
          ["none", "none"],
        );
      } finally {
        await calm.close();
      }
    });
    await it("Img lightbox: a modified click follows the link, not the dialog", async () => {
      await page.goto(`${origin}/test/lightbox`);
      const before = page.url();
      const link = page.locator("#raster .image_open");
      const href = (await link.getAttribute("href", { timeout: 5000 }))!;
      const [other] = await Promise.all([
        page.context().waitForEvent("page", { timeout: 5000 }),
        link.click({ modifiers: ["ControlOrMeta"] }),
      ]);
      try {
        await other.waitForURL(`**${href}`, { timeout: 5000 });
        assert.equal(
          await page
            .locator("#raster dialog")
            .evaluate((dialog: HTMLDialogElement) => dialog.open),
          false,
          "the dialog stays shut",
        );
        assert.equal(page.url(), before);
      } finally {
        await other.close();
      }
    });
    await it("Modal: a modified press on an opener with no href still opens it", async () => {
      await page.goto(`${origin}/test/lightbox`);
      // The fixture's link also has a `#` address; this one has none.
      await page
        .locator("#hrefless")
        .evaluate((link) => link.removeAttribute("href"));
      await page.locator("#hrefless").click({ modifiers: ["ControlOrMeta"] });
      await page.waitForFunction(
        () =>
          (document.getElementById("hrefless-modal") as HTMLDialogElement).open,
        null,
        { timeout: 5000 },
      );
      await page.keyboard.press("Escape");
    });
    await it("Img lightbox: a lightboxed Img is the size of its plain twin in a Section, a Grid, a Slider and a Marquee", async () => {
      try {
        for (const [width, height] of [
          [1440, 900],
          [390, 844],
        ]) {
          await page.setViewportSize({ width, height });
          await page.goto(`${origin}/test/lightbox?twins-${width}`);
          await page.locator(".image_open").first().waitFor({ timeout: 5000 });
          const seen = await page.evaluate(() => {
            const box = (selector: string) => {
              const { left, top, width, height } = document
                .querySelector(selector)!
                .getBoundingClientRect();
              return { left, top, width, height };
            };
            const plain = (alt: string, within = "") =>
              box(`${within} img[alt="${alt}"]`);
            const boxed = (alt: string, within = "") =>
              box(`${within} .image_open:has(> img[alt="${alt}"]) > img`);
            const link = (alt: string) =>
              box(`.image_open:has(> img[alt="${alt}"])`);
            const strip = "#strip .marquee_panel:first-child";
            return {
              twins: [plain("Plain twin"), boxed("Boxed twin")],
              dense: [plain("Plain narrow"), boxed("Boxed narrow")],
              small: [plain("Plain small"), boxed("Boxed small")],
              grid: [plain("Plain cell"), boxed("Boxed cell")],
              slides: [
                box("#slides .slider_slide:nth-child(1) img"),
                box("#slides .slider_slide:nth-child(2) .image_open > img"),
              ],
              strip: [
                plain("Plain in the strip", strip),
                boxed("Boxed in the strip", strip),
              ],
              links: [
                "Boxed twin",
                "Boxed narrow",
                "Boxed cell",
                "Beside tall",
                "Dense beside tall",
                // The first panel's, which comes first: Marquee sizes its link.
                "Boxed in the strip",
              ].map((alt) => [alt, link(alt), boxed(alt)] as const),
            };
          });
          type Box = (typeof seen.twins)[number];
          const same = (
            what: string,
            [a, b]: readonly [Box, Box] | Box[],
            keys: (keyof Box)[],
          ) => {
            for (const key of keys)
              assert.ok(
                Math.abs(a[key] - b[key]) <= 0.5,
                `${width}: ${what} ${key} ${a[key]} against ${b[key]}`,
              );
          };
          same("twins", seen.twins, ["width", "height"]);
          same("densities", seen.dense, ["left", "width", "height"]);
          same("max-width-small", seen.small, ["left", "width", "height"]);
          if (width === 1440)
            for (const { left } of seen.small)
              assert.ok(Math.abs(left - 160) <= 0.5, `small left ${left}`);
          for (const what of ["grid", "slides", "strip"] as const)
            same(what, seen[what], ["width", "height", "top"]);
          for (const [alt, link, picture] of seen.links)
            same(
              `${alt} link`,
              [link, picture],
              ["left", "top", "width", "height"],
            );
        }
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("Img lightbox: in a Marquee, the picture opens its own dialog and the copy's never opens", async () => {
      await page.goto(`${origin}/test/lightbox`);
      await lbxOpen(page, "#strip .marquee_panel:first-child", true);
      const seen = await page.evaluate(() => {
        const open = [...document.querySelectorAll("dialog[open]")];
        const copy = document.querySelector<HTMLDialogElement>(
          "#strip .marquee_panel[inert] dialog",
        )!;
        return {
          open: open.length,
          named: open.every((dialog) => dialog.id !== ""),
          copyId: copy.id,
          copyOpen: copy.open,
          style: document.getElementById("strip")!.getAttribute("style"),
        };
      });
      await page.keyboard.press("Escape");
      assert.equal(seen.open, 1, "one dialog open");
      assert.ok(seen.named, "the open dialog has an id");
      assert.equal(seen.copyId, "", "the copy's dialog has no id");
      assert.equal(seen.copyOpen, false, "the copy's dialog is shut");
      assert.match(seen.style ?? "", /--_count: 2\b/);
    });
    await it("Img lightbox: a long caption on a phone reads to its end, the close button in view", async () => {
      try {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`${origin}/test/lightbox`);
        const id = await lbxOpen(page, "#long");
        const box = (await page
          .locator("#long .image_figure img")
          .boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.wheel(0, 3000);
        await page.waitForTimeout(300);
        const seen = await page.evaluate((id) => {
          const dialog = document.getElementById(id)!;
          const caption = dialog.querySelector(".image_caption")!;
          const close = dialog.querySelector(".modal_close")!;
          const { top, left, right, bottom } = close.getBoundingClientRect();
          return {
            caption: caption.getBoundingClientRect().bottom,
            height: innerHeight,
            close:
              top >= 0 &&
              left >= 0 &&
              right <= innerWidth &&
              bottom <= innerHeight,
          };
        }, id);
        await page.keyboard.press("Escape");
        assert.ok(
          seen.caption <= seen.height,
          `the caption ends at ${seen.caption} in ${seen.height}`,
        );
        assert.ok(seen.close, "the close button is in view");
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("Img lightbox: beside the picture, a wheel scrolls a long caption and a press closes it", async () => {
      try {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`${origin}/test/lightbox?beside`);
        const id = await lbxOpen(page, "#long");
        const picture = (await page
          .locator("#long .image_figure img")
          .boundingBox())!;
        assert.ok(picture.x > 8, `the picture starts at ${picture.x}`);
        await page.mouse.move(8, 422);
        await page.mouse.wheel(0, 3000);
        await page.waitForTimeout(300);
        const scrolled = await page.evaluate(
          (id) =>
            document.getElementById(id)!.querySelector(".modal_scroll")!
              .scrollTop,
          id,
        );
        assert.ok(scrolled > 0, `the caption scrolled ${scrolled}px`);
        await page.mouse.click(8, 422);
        await lbxShut(page, "#long", id);
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("Img lightbox: in a Slider, a drag across a picture opens nothing and a press opens it", async () => {
      try {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(`${origin}/test/lightbox`);
        assert.equal(await page.locator("#slides .slider_slide").count(), 4);
        const second = "#slides .slider_slide:nth-child(2)";
        const link = page.locator(`${second} .image_open`);
        await link.scrollIntoViewIfNeeded({ timeout: 5000 });
        const box = (await link.boundingBox())!;
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        const row = page.locator("#slides .slider_list");
        const from = await row.evaluate((list) => list.scrollLeft);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - 200, y, { steps: 10 });
        // Read while held: let go short of half a slide, the row snaps back.
        const to = await row.evaluate((list) => list.scrollLeft);
        await page.mouse.up();
        await page.waitForTimeout(300);
        assert.ok(to > from, `the drag scrolls the row: ${from} → ${to}`);
        assert.equal(
          await page.evaluate(
            () => document.querySelectorAll("dialog[open]").length,
          ),
          0,
          "a drag opens nothing",
        );
        await lbxOpen(page, second);
        await page.keyboard.press("Escape");
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    await it("Img lightbox: inside a Modal, each way of closing shuts only the lightbox, and focus goes back to its link", async () => {
      await page.goto(`${origin}/test/lightbox`);
      const outer = () =>
        page.evaluate(
          () => (document.getElementById("outer") as HTMLDialogElement).open,
        );
      await page.locator("#open-outer").click();
      await page.waitForFunction(
        () => (document.getElementById("outer") as HTMLDialogElement).open,
        null,
        { timeout: 5000 },
      );
      const id = await lbxOpen(page, "#inner");
      await page.locator(`#${id} .modal_close`).click();
      await page.waitForTimeout(300);
      assert.equal(await outer(), true, "the outer Modal stays open");
      await lbxShut(page, "#inner", id);
      await lbxOpen(page, "#inner");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      assert.equal(await outer(), true, "Escape leaves the outer Modal open");
      await lbxShut(page, "#inner", id);
      await lbxOpen(page, "#inner");
      await page.mouse.click(8, 450);
      await page.waitForTimeout(300);
      assert.equal(
        await outer(),
        true,
        "a press on the dark space leaves the outer Modal open",
      );
      await lbxShut(page, "#inner", id);
      await page.keyboard.press("Escape");
    });
    await it("text laid out as a row or a grid by Trix's classes has no gap from its trim; block text keeps the trim", async () => {
      await page.goto(`${origin}/test/text-rows`);
      const seen = await page.evaluate(() => {
        const edges = (id: string) => {
          const box = document.getElementById(id)!.getBoundingClientRect();
          const cells = [...document.getElementById(id)!.children].map(
            (child) => child.getBoundingClientRect(),
          );
          return {
            start: Math.round(cells[0].left - box.left),
            end: Math.round(box.right - cells.at(-1)!.right),
            oneRow: cells.every(
              (cell) => Math.abs(cell.top - cells[0].top) < 1,
            ),
          };
        };
        return {
          row: edges("row"),
          inline: edges("inline"),
          grid: edges("grid"),
          block: getComputedStyle(document.getElementById("block")!, "::before")
            .content,
        };
      });
      assert.equal(seen.row.start, 0, "the row starts with its icon");
      assert.deepEqual(
        [seen.inline.start, seen.inline.end],
        [0, 0],
        "nothing either side of the inline row",
      );
      assert.ok(
        seen.grid.start === 0 && seen.grid.oneRow,
        "the grid's cells hold its own children",
      );
      assert.equal(seen.block, '""', "block text keeps its trim");
    });
    await it("Reveal: a hero image in an animate block is still the Largest Contentful Paint", async () => {
      const fresh = await browser.newPage({
        viewport: { width: 1280, height: 800 },
      });
      fresh.on("pageerror", (error) => errors.push(error.message));
      try {
        await fresh.addInitScript(() => {
          const largest: string[] = [];
          Reflect.set(window, "largest", largest);
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as LargestContentfulPaint[])
              largest.push(entry.element?.id ?? "");
          }).observe({ type: "largest-contentful-paint", buffered: true });
        });
        await fresh.goto(`${origin}/test/reveal-hero`);
        // Chrome passes over an element first painted at opacity 0.
        await fresh.waitForFunction(
          () => (Reflect.get(window, "largest") as string[]).includes("hero"),
          null,
          { timeout: 5000 },
        );
      } finally {
        await fresh.close();
      }
    });

    // The type slider runs past --viewport-max to 1920; a mark on it shows
    // where sizes stop growing.
    const rangeTools = async () => {
      await page.goto(`${origin}/style-guide`);
      return page.locator(".style-guide-type_tools");
    };
    const setWidth = (width: number) =>
      page
        .locator(".style-guide-type_tools input[type=range]")
        .evaluate((input: HTMLInputElement, value) => {
          input.value = String(value);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }, width);
    const readouts = () =>
      page.locator(".style-guide-type_row").evaluateAll((rows) =>
        (rows as HTMLElement[]).map((row) => ({
          max: Number(row.dataset.max),
          min: Number(row.dataset.min),
          now: row.querySelector(".style-guide-type_now")!.textContent,
        })),
      );
    await it("Style guide: the width slider runs to 1920 and sizes stop at the mark", async () => {
      const tools = await rangeTools();
      const range = tools.locator("input[type=range]");
      assert.equal(await range.getAttribute("max"), "1920");
      await setWidth(1920);
      for (const { max, now } of await readouts())
        assert.equal(
          now,
          `${max}px at a 1920px wide screen, full size from 1440px`,
        );
      await setWidth(1440);
      for (const { max, now } of await readouts())
        assert.equal(now, `${max}px at a 1440px wide screen`);
      await setWidth(880);
      const stop = Number(await tools.getAttribute("data-stop"));
      const low = Number(await range.getAttribute("min"));
      const t = (880 - low) / (stop - low);
      for (const { max, min, now } of await readouts())
        assert.equal(
          now,
          `${Math.round((min + (max - min) * t) * 10) / 10}px at a 880px wide screen`,
        );
      await range.focus();
      await page.keyboard.press("End");
      assert.equal(await range.inputValue(), "1920");
      const sizes = await page
        .locator(".style-guide-type_row")
        .evaluateAll((rows) =>
          (rows as HTMLElement[]).map((row) => [
            Number(row.dataset.max),
            row.querySelector<HTMLElement>(".style-guide-type_sample")!.style
              .fontSize,
          ]),
        );
      for (const [max, fontSize] of sizes)
        assert.equal(fontSize, `${Number(max) / 16}rem`);
    });
    await it("Style guide: the mark sits under the handle at the stop, in either direction", async () => {
      const tools = await rangeTools();
      await setWidth(1440);
      const gap = (dir: "ltr" | "rtl") =>
        tools.evaluate((el, direction) => {
          el.setAttribute("dir", direction);
          const track = el.querySelector(".form-range_track")!;
          const box = track.getBoundingClientRect();
          const style = getComputedStyle(track, "::after");
          const mark =
            direction === "ltr"
              ? box.left + parseFloat(style.left)
              : box.right - parseFloat(style.right);
          const handle = el
            .querySelector(".form-range_handle")!
            .getBoundingClientRect();
          return Math.abs(mark - (handle.left + handle.width / 2));
        }, dir);
      assert.ok((await gap("ltr")) <= 1, "mark is off the handle in ltr");
      assert.ok((await gap("rtl")) <= 1, "mark is off the handle in rtl");
    });

    // A hover lift is a `translate`, so it has to stay off everything that
    // already uses `translate` or is stretched over a card.
    const translateOf = (locator: ReturnType<Page["locator"]>) =>
      locator.evaluate((el) => getComputedStyle(el).translate);
    const hoverY = async (locator: ReturnType<Page["locator"]>) => {
      await locator.hover();
      await page.waitForTimeout(250);
      const [, y = "0px"] = (await translateOf(locator)).split(" ");
      return parseFloat(y) || 0;
    };
    await it("Button: no lift by default; the token lifts it on hover; never under reduced motion, on a link button or in a Card", async () => {
      await page.goto(`${origin}/components`);
      const button = page
        .locator("main .button_wrap:not(.link, .skip-link):not(.card_wrap *)")
        .first();
      await button.scrollIntoViewIfNeeded();
      await button.hover();
      await page.waitForTimeout(250);
      assert.equal(await translateOf(button), "none", "off by default");
      await page.evaluate(() =>
        document.documentElement.style.setProperty(
          "--button-hover-lift",
          "0 -0.25em",
        ),
      );
      await page.mouse.move(0, 0);
      assert.ok((await hoverY(button)) < 0, "lifted on hover");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.mouse.move(0, 0);
      await button.hover();
      await page.waitForTimeout(250);
      assert.equal(await translateOf(button), "none", "reduced motion");
      await page.emulateMedia({ reducedMotion: null });
      const link = page.locator("main .button_wrap.link").first();
      await link.scrollIntoViewIfNeeded();
      await link.hover();
      await page.waitForTimeout(250);
      assert.equal(await translateOf(link), "none", "link button");
      // The cover card: its visual fills the card, and the button's stretched
      // target answers wherever the pointer is on it.
      const card = page.locator(".card_wrap:has(.card_visual)").first();
      await card.scrollIntoViewIfNeeded();
      const visual = card.locator(".card_visual");
      const box = (await visual.boundingBox())!;
      for (const [x, y] of [
        [box.x + box.width / 2, box.y + box.height / 2],
        [box.x + 4, box.y + box.height / 2],
      ]) {
        await page.mouse.move(x, y);
        await page.waitForTimeout(250);
        const same = await page.evaluate(
          ([px, py]) => {
            const target = document.elementFromPoint(px, py);
            const cardButton = target
              ?.closest(".card_wrap")
              ?.querySelector(".button_wrap");
            return (
              !!cardButton && target?.closest(".button_wrap") === cardButton
            );
          },
          [x, y],
        );
        assert.ok(same, `(${x}, ${y}) lands on the card's button`);
        assert.equal(
          await translateOf(card.locator(".button_wrap")),
          "none",
          `card button at (${x}, ${y})`,
        );
      }
      // A site whose tokens.css has no such token looks like 1.3.
      await page.evaluate(() =>
        document.documentElement.style.removeProperty("--button-hover-lift"),
      );
      await dropToken(page, "--button-hover-lift");
      await page.mouse.move(0, 0);
      await button.scrollIntoViewIfNeeded();
      await button.hover();
      await page.waitForTimeout(250);
      assert.equal(await translateOf(button), "none", "older tokens.css");
    });
    await it("Button: a button the site places with translate keeps it on hover", async () => {
      await page.goto(`${origin}/test/button-placed`);
      const placed = page.locator(".placed");
      for (const lift of ["none", "0 -0.25em"]) {
        await page.evaluate(
          (value) =>
            document.documentElement.style.setProperty(
              "--button-hover-lift",
              value,
            ),
          lift,
        );
        await page.mouse.move(0, 0);
        await page.waitForTimeout(250);
        const before = await translateOf(placed);
        await placed.hover();
        await page.waitForTimeout(250);
        assert.equal(await translateOf(placed), before, `lift ${lift}`);
      }
    });
    // The strip clips a lifted button, and moves it out from under the
    // pointer; its play button sits outside the strip and still lifts.
    await it("Button: no lift inside a Marquee's strip; its play button still lifts", async () => {
      await page.goto(`${origin}/test/marquee-parts`);
      await page.evaluate(() =>
        document.documentElement.style.setProperty(
          "--button-hover-lift",
          "0 -0.25em",
        ),
      );
      const toggle = page.locator("[data-marquee-toggle]");
      await toggle.click();
      const strip = page.locator(".marquee_panel:not([inert]) .button_wrap");
      await strip.hover();
      await page.waitForTimeout(250);
      assert.equal(await translateOf(strip), "none", "in the strip");
      await page.mouse.move(0, 0);
      assert.ok((await hoverY(toggle)) < 0, "the play button lifts");
    });
    await it("SkipLink: shows at once on focus, without sliding", async () => {
      for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion });
        await page.goto(`${origin}/`);
        for (let i = 0; i < 5; i++) {
          if (
            await page.evaluate(() =>
              document.activeElement?.matches(".skip-link"),
            )
          )
            break;
          await page.keyboard.press("Tab");
        }
        const now = await page.evaluate(() => {
          const skip = document.querySelector<HTMLElement>(".skip-link")!;
          return {
            focused: document.activeElement === skip,
            animations: skip.getAnimations().length,
            translate: getComputedStyle(skip).translate,
          };
        });
        assert.ok(now.focused, `focused (${reducedMotion})`);
        assert.equal(now.animations, 0, `no animation (${reducedMotion})`);
        await page.waitForTimeout(300);
        assert.equal(
          await translateOf(page.locator(".skip-link")),
          now.translate,
          `no slide (${reducedMotion})`,
        );
      }
      await page.emulateMedia({ reducedMotion: null });
    });
    await it("Button: --button-radius set to --radius-round makes a pill", async () => {
      await page.goto(`${origin}/components`);
      const button = page
        .locator("main .button_wrap:not(.link, .skip-link)")
        .first();
      await button.evaluate((el) =>
        el.style.setProperty("--button-radius", "var(--radius-round)"),
      );
      const [radius, height] = await button.evaluate((el) => [
        parseFloat(getComputedStyle(el).borderTopLeftRadius),
        el.getBoundingClientRect().height,
      ]);
      assert.ok(radius >= height / 2, `${radius} against ${height}`);
    });

    // /components → /style-guide → /components, swapped in place.
    await page.goto(`${origin}/components`);
    // A swap keeps the window; a reload would start a new one.
    await page.evaluate(() => Reflect.set(window, "unswapped", true));
    await page.locator('.footer_link[href="/style-guide"]').click();
    await page.waitForURL("**/style-guide");
    await page.locator('.footer_link[href="/components"]').click();
    await page.waitForURL("**/components");
    await page.waitForTimeout(500);

    await it("ClientRouter: the pages swap without a reload", async () =>
      assert.equal(
        await page.evaluate(() => Reflect.get(window, "unswapped")),
        true,
      ));
    await it("ClientRouter: Tabs select on click, one step per arrow key", async () => {
      const tabs = page.locator(".tabs_wrap").first();
      await tabs.scrollIntoViewIfNeeded();
      await tabs.locator(".tabs_link").nth(0).click();
      await page.keyboard.press("ArrowRight");
      assert.equal(await selected(0), 1);
    });
    await it("ClientRouter: Slider steps", async () => {
      const slider = page.locator(".slider_wrap").first();
      await slider.scrollIntoViewIfNeeded();
      const list = slider.locator(".slider_list");
      const before = await list.evaluate((l) => l.scrollLeft);
      await slider.locator('[data-step="1"]').first().click({ timeout: 2000 });
      await page.waitForTimeout(800);
      assert.ok((await list.evaluate((l) => l.scrollLeft)) > before);
    });
    await it("ClientRouter: Dropdown opens, and closes on Escape", async () => {
      const dropdown = page.locator(".dropdown_wrap").first();
      const open = () =>
        dropdown
          .locator(".dropdown_content")
          .evaluate((c) => c.matches(":popover-open"));
      await dropdown.scrollIntoViewIfNeeded();
      await dropdown.locator(".dropdown_toggle").click();
      assert.equal(await open(), true);
      await page.keyboard.press("Escape");
      assert.equal(await open(), false);
    });
    await it("ClientRouter: Modal opens", async () => {
      const trigger = page.locator("[data-modal-open]").first();
      const id = await trigger.getAttribute("data-modal-open");
      await trigger.scrollIntoViewIfNeeded();
      await trigger.click();
      await page.waitForTimeout(300);
      const open = await page
        .locator(`#${id}`)
        .evaluate((d: HTMLDialogElement) => d.open);
      await page.keyboard.press("Escape");
      assert.ok(open);
    });
    await it("ClientRouter: Marquee pauses", async () => {
      const marquee = page.locator(".marquee_wrap").first();
      await marquee.scrollIntoViewIfNeeded();
      const before = await marquee.getAttribute("data-state");
      await marquee
        .locator("[data-marquee-toggle]")
        .evaluate((button: HTMLButtonElement) => button.click());
      assert.notEqual(await marquee.getAttribute("data-state"), before);
    });
    await it("ClientRouter: Counter counts to its value", async () => {
      const served = await page.evaluate(
        async () =>
          new DOMParser()
            .parseFromString(
              await (await fetch("/components")).text(),
              "text/html",
            )
            .querySelector(".counter_wrap")?.textContent,
      );
      const counter = page.locator(".counter_wrap").first();
      await counter.scrollIntoViewIfNeeded();
      await page.waitForFunction(
        () =>
          document
            .querySelector(".counter_wrap")
            ?.classList.contains("is-done"),
        null,
        { timeout: 5000 },
      );
      assert.ok(served, "the served page has a Counter");
      assert.equal(await counter.textContent(), served);
    });
    const swapTo = async (path: string) => {
      await page.locator(`.footer_link[href="${path}"]`).click();
      await page.waitForURL(`**${path}`);
      await page.waitForTimeout(500);
    };
    await it("ClientRouter: a Counter swapped away mid-count stops there, and leaves no tick", async () => {
      const before = errors.length;
      // There and back, for Counters that haven't started.
      await swapTo("/style-guide");
      await swapTo("/components");
      try {
        const counter = page.locator(".counter_wrap").first();
        await counter.evaluate((el: HTMLElement) => {
          el.style.setProperty("--count-duration", "2000ms");
          Reflect.set(window, "leftCounter", el);
        });
        await counter.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        assert.equal(
          await counter.locator(".counter_tick").count(),
          1,
          "counting",
        );
        await swapTo("/style-guide");
        await page.waitForTimeout(2000);
        // The old element, off the page: its frames were cancelled mid-count.
        const left = await page.evaluate(() => {
          const old = Reflect.get(window, "leftCounter") as Element;
          return [
            old.isConnected,
            old.classList.contains("is-done"),
            old.querySelectorAll(".counter_tick").length,
          ];
        });
        assert.deepEqual(left, [false, false, 1]);
        assert.equal(await page.locator(".counter_tick").count(), 0);
        assert.equal(errors.length, before, errors.slice(before).join("\n"));
      } finally {
        // The checks after this one start on /components, pass or fail.
        await swapTo("/components");
      }
    });
    await it("ClientRouter: Compare follows its handle", async () => {
      const input = page.locator("input[data-compare]").first();
      await input.scrollIntoViewIfNeeded();
      await input.focus();
      await page.keyboard.press("ArrowRight");
      const value = await input.inputValue();
      assert.equal(
        await input.evaluate((i) =>
          i.parentElement!.style.getPropertyValue("--_position"),
        ),
        `${value}%`,
      );
    });
    await it("ClientRouter: Range fills to its value", async () => {
      const range = page.locator(".form-range").first();
      await range.scrollIntoViewIfNeeded();
      await range.locator(".form-range_input").focus();
      await page.keyboard.press("ArrowRight");
      assert.equal(
        await range.evaluate((r: HTMLElement) => {
          const input = r.querySelector("input")!;
          const min = Number(input.min || 0);
          const max = Number(input.max || 100);
          return (
            Number(r.style.getPropertyValue("--_progress")) ===
            (Number(input.value) - min) / (max - min)
          );
        }),
        true,
      );
    });
    await it("ClientRouter: Video's button pauses it", async () => {
      const button = page.locator("[data-video-toggle]").first();
      await button.scrollIntoViewIfNeeded();
      const playing = () =>
        button.evaluate((b) => b.hasAttribute("data-playing"));
      const before = await playing();
      await button.click();
      await page.waitForTimeout(200);
      assert.notEqual(await playing(), before);
    });
    await it("ClientRouter: Reveal shows content", async () => {
      const block = page.locator("[data-animate]").last();
      await block.scrollIntoViewIfNeeded();
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll("[data-animate]")]
            .at(-1)
            ?.classList.contains("is-revealed"),
        null,
        { timeout: 2000 },
      );
    });
    await it("ClientRouter: the color mode a visitor picked stays", async () => {
      await page.locator(".theme-toggle_wrap").first().click();
      const mode = await page.evaluate(
        () => document.documentElement.dataset.mode,
      );
      await page.locator('.footer_link[href="/style-guide"]').click();
      await page.waitForURL("**/style-guide");
      await page.waitForTimeout(300);
      assert.equal(
        await page.evaluate(() => document.documentElement.dataset.mode),
        mode,
      );
      // The switch offers the other mode, by name.
      const other = mode === "dark" ? "light" : "dark";
      assert.equal(
        await page
          .getByRole("button", { name: `Switch to ${other} mode` })
          .count(),
        1,
      );
      // The page shows it, both ways: no page pins a theme the switch can't change.
      const scheme = () =>
        page.evaluate(
          () => getComputedStyle(document.documentElement).colorScheme,
        );
      assert.equal(await scheme(), mode);
      // Back to the system's own mode: the choice is forgotten, and the page
      // follows the system again.
      await page.locator(".theme-toggle_wrap").first().click();
      assert.equal(
        await page.evaluate(() => document.documentElement.dataset.mode),
        undefined,
      );
      assert.equal(await scheme(), "light dark");
    });
    await it("ClientRouter: the phone menu opens", async () => {
      await page.setViewportSize({ width: 375, height: 800 });
      await page.evaluate(() => scrollTo(0, 0));
      await page.locator(".nav_toggle").click();
      await page.waitForFunction(
        () =>
          document
            .querySelector(".nav_toggle")
            ?.getAttribute("aria-expanded") === "true",
        null,
        { timeout: 2000 },
      );
    });
    await it("ClientRouter: a YouTube Video loads after a swap", async () => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.route(ytbExternal, ytbAnswer);
      try {
        await page.goto(`${origin}/test/video-youtube`);
        await page.evaluate(() => Reflect.set(window, "unswapped", true));
        await page.locator('.footer_link[href="/style-guide"]').click();
        await page.waitForURL("**/style-guide");
        await page.goBack();
        await page.waitForURL("**/test/video-youtube");
        assert.equal(
          await page.evaluate(() => Reflect.get(window, "unswapped")),
          true,
        );
        await page.locator("#bare .video_play").click();
        await page.locator("#bare iframe").waitFor({ timeout: 5000 });
      } finally {
        await page.unroute(ytbExternal, ytbAnswer);
      }
    });

    // A file input in a send="json" form stops the build. It goes before the
    // CSP rebuild, which replaces dist, and the page is deleted in a finally so
    // a failed assertion can't leave it to break that rebuild.
    await it("Form send=json with a file input stops the build", async () => {
      const bad = join(site, "src/pages/test/form-json-file.astro");
      writeFileSync(
        bad,
        `---
import Form from "@/components/form/Form.astro";
---
<Form action="/api/json" send="json"><input type="file" name="cv" /></Form>
`,
      );
      try {
        const built = spawnSync("npm", ["run", "build"], {
          cwd: site,
          encoding: "utf8",
          timeout: 300_000,
        });
        assert.equal(
          built.signal,
          null,
          `the build was stopped by ${built.signal}${(built.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT" ? " (timed out after 300 s)" : ""}`,
        );
        assert.notEqual(built.status, 0, "the build should stop");
        assert.ok(
          (built.stdout + built.stderr).includes('send="json"'),
          built.stdout + built.stderr,
        );
      } finally {
        rmSync(bad, { force: true });
      }
    });

    // The theme switch inside Nav's menu, as `THEME_IN_MENU` puts it. The
    // default, in the bar, is checked above; this is the same site rebuilt
    // with the setting on, and put back before the CSP build below.
    edit(
      "src/consts.ts",
      "export const THEME_IN_MENU: boolean = false;",
      "export const THEME_IN_MENU: boolean = true;",
    );
    execFileSync("npm", ["run", "build"], {
      cwd: site,
      stdio: ["ignore", "ignore", "inherit"],
    });
    await it("THEME_IN_MENU: the theme switch is the last thing in the menu, after the links and the button, and the menu's Tab order follows it", async () => {
      const focusIn = () =>
        page.evaluate(() =>
          document.activeElement?.closest(".nav_theme")
            ? "theme"
            : (document.activeElement?.textContent?.trim() ?? ""),
        );
      try {
        for (const [path, text] of [
          ["img-alt", "Components"],
          ["chrome-cta", "Book a call"],
        ]) {
          const last = page.locator("#nav-menu a", { hasText: text }).first();
          const theme = page.locator(".nav_theme");
          await page.setViewportSize({ width: 390, height: 844 });
          await page.goto(`${origin}/test/${path}`);
          assert.equal(await theme.count(), 1, `${path}: one switch`);
          assert.equal(
            await page.locator("#nav-menu > .nav_theme:last-child").count(),
            1,
            `${path}: the menu's last child`,
          );
          assert.equal(
            await page.locator(".nav_main > .nav_theme").count(),
            0,
            `${path}: not in the bar`,
          );
          await page.click(".nav_toggle");
          await page.waitForSelector('.nav_toggle[aria-expanded="true"]');
          let now = (await theme.boundingBox())!;
          let before = (await last.boundingBox())!;
          assert.ok(
            now.y >= before.y + before.height,
            `${path}: under "${text}" on a phone`,
          );
          assert.ok(
            Math.abs(now.x - before.x) < 1,
            `${path}: in line with "${text}"`,
          );
          await last.focus();
          await page.keyboard.press("Tab");
          assert.equal(await focusIn(), "theme", `${path}: Tab on a phone`);
          await page.keyboard.press("Shift+Tab");
          assert.equal(await focusIn(), text, `${path}: Shift+Tab, back`);
          await page.keyboard.press("Escape");

          await page.setViewportSize({ width: 1440, height: 900 });
          await page.goto(`${origin}/test/${path}`);
          now = (await theme.boundingBox())!;
          before = (await last.boundingBox())!;
          assert.ok(
            now.x > before.x + before.width,
            `${path}: after "${text}" when wide`,
          );
          assert.ok(
            Math.abs(now.y + now.height / 2 - (before.y + before.height / 2)) <
              12,
            `${path}: on the same row`,
          );
          await last.focus();
          await page.keyboard.press("Tab");
          assert.equal(await focusIn(), "theme", `${path}: Tab when wide`);
          await page.keyboard.press("Shift+Tab");
          assert.equal(await focusIn(), text, `${path}: Shift+Tab when wide`);
        }
        // No links and no button, so no menu: the switch stays in the bar.
        await page.goto(`${origin}/test/chrome-empty`);
        assert.equal(await page.locator(".nav_menu").count(), 0);
        assert.equal(await page.locator(".nav_main > .nav_theme").count(), 1);
        assert.equal(
          await page.locator(".nav_theme").isVisible(),
          true,
          "shown, with no menu to open",
        );
      } finally {
        await page.setViewportSize({ width: 1280, height: 800 });
      }
    });
    edit(
      "src/consts.ts",
      "export const THEME_IN_MENU: boolean = true;",
      "export const THEME_IN_MENU: boolean = false;",
    );

    // The same site with the CSP on, and without ClientRouter, which Astro's
    // CSP doesn't support. Anything the policy blocks fails the check.
    edit(
      "src/consts.ts",
      "export const CSP: boolean = false;",
      "export const CSP: boolean = true;",
    );
    edit(
      "src/layouts/BaseLayout.astro",
      "<BaseHead {...seo} />\n    <ClientRouter />",
      "<BaseHead {...seo} />",
    );
    execFileSync("npm", ["run", "build"], {
      cwd: site,
      stdio: ["ignore", "ignore", "inherit"],
    });
    const csp = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    });
    const blocked: string[] = [];
    await csp.addInitScript(() =>
      document.addEventListener("securitypolicyviolation", (event) =>
        console.error(
          `CSP blocked ${event.effectiveDirective}: ${event.blockedURI} ${event.sample}`,
        ),
      ),
    );
    csp.on("console", (message) => {
      if (message.type() === "error") blocked.push(message.text());
    });
    csp.on("pageerror", (error) => errors.push(error.message));

    await it("CSP: every page is under the policy, and nothing on it is blocked", async () => {
      for (const path of [
        "/",
        "/style-guide",
        "/components",
        "/test/tabs-scripts",
        "/test/form-scripts",
        "/test/form-json",
        "/test/marquee-video",
        "/test/counter",
        "/test/code",
        "/test/lightbox",
        "/test/video-youtube",
        "/test/nav-fill",
      ]) {
        await csp.goto(`${origin}${path}`);
        assert.ok(
          await csp
            .locator('meta[http-equiv="content-security-policy"]')
            .count(),
          `${path} has no policy`,
        );
        await csp.evaluate(() => scrollTo(0, document.body.scrollHeight));
        await csp.waitForTimeout(200);
      }
      assert.ok(!blocked.length, [...new Set(blocked)].join("\n"));
    });
    await it("CSP: the color mode script and the component scripts run", async () => {
      await csp.goto(`${origin}/test/tabs-scripts`);
      // The inline script applies a stored choice before the page paints.
      await csp.evaluate(() => localStorage.setItem("trix-mode", "dark"));
      await csp.reload();
      assert.equal(
        await csp.evaluate(() => document.documentElement.dataset.mode),
        "dark",
      );
      await csp.evaluate(() => localStorage.removeItem("trix-mode"));
      // The tabs' own script switches tabs.
      const second = csp.locator(".tabs_link").nth(1);
      await second.click();
      assert.equal(await second.getAttribute("aria-selected"), "true");
    });
    await it("CSP: inline style attributes apply — components' props and code colors", async () => {
      await csp.goto(`${origin}/test/marquee-video`);
      const [declared, applied] = await csp
        .locator(".marquee_wrap")
        .evaluate((marquee) => [
          /--_count:\s*(\d+)/.exec(marquee.getAttribute("style")!)![1],
          getComputedStyle(marquee).getPropertyValue("--_count"),
        ]);
      assert.equal(applied, declared);
      await csp.goto(`${origin}/test/code`);
      const token = csp.locator(".astro-code span[style]").first();
      const [style, color] = await token.evaluate((span) => [
        span.getAttribute("style")!,
        getComputedStyle(span).color,
      ]);
      const hex = /color:\s*#([0-9a-f]{6})/i.exec(style)![1];
      assert.equal(
        color,
        `rgb(${[0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`,
      );
    });
    await it("without ClientRouter, a Modal's copy in a Marquee stays shut on a plain # link", async () => {
      await csp.goto(`${origin}/test/modal-marquee`);
      await csp.evaluate(() => {
        (window as any).opened = 0;
        document.addEventListener("modal-open", () => (window as any).opened++);
      });
      await csp.locator("#hash").click();
      await csp.waitForTimeout(300);
      assert.equal(await csp.evaluate(() => (window as any).opened), 0);
      assert.equal(
        await csp.evaluate(
          () => document.querySelectorAll("dialog[open]").length,
        ),
        0,
      );
    });
    // ClientRouter prefetches on its own; without it, the config has to.
    await it("without ClientRouter, hovering a link prefetches its page", async () => {
      await csp.goto(`${origin}/`);
      await csp.locator('.footer_link[href="/style-guide"]').hover();
      await csp.waitForFunction(
        () =>
          document.querySelector('link[rel="prefetch"][href$="/style-guide"]'),
        null,
        { timeout: 2000 },
      );
    });

    await it("no script errors on any of it", async () =>
      assert.ok(!errors.length, errors.join("\n")));
  } finally {
    await browser.close();
    server.close();
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(
  failures.length
    ? `\n${failures.length} of ${passed + failures.length} component checks fail.`
    : `\n${passed} component checks pass.`,
);
if (failures.length) process.exitCode = 1;
