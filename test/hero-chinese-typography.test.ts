import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import test from "node:test";
import postcss, { type Rule } from "postcss";
import { midEarthTheme } from "../src/theme/mid-earth-theme.ts";

const css = readFileSync(
  new URL("../src/components/hero.module.css", import.meta.url),
  "utf8",
);
const globalCss = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);
const layoutSource = readFileSync(
  new URL("../src/app/layout.tsx", import.meta.url),
  "utf8",
);
const heroSource = readFileSync(
  new URL("../src/components/hero.tsx", import.meta.url),
  "utf8",
);
const scopedSiteStyles = [
  "../src/components/about-section.module.css",
  "../src/components/testimonials-section.module.css",
  "../src/components/services/service-page.module.css",
  "../src/components/listing/listing.module.css",
].map((path) => readFileSync(new URL(path, import.meta.url), "utf8"));
const root = postcss.parse(css);

function declarationsFor(selector: string): Map<string, string> {
  const rule = root.nodes.find(
    (node): node is Rule => node.type === "rule" && node.selector === selector,
  );

  assert.ok(rule, `expected ${selector} CSS rule`);

  return new Map(
    rule.nodes.flatMap((node) =>
      node.type === "decl" ? [[node.prop, node.value] as const] : [],
    ),
  );
}

test("uses bundled Source Han Serif weights for the hero title and subtitle", () => {
  const title = declarationsFor(".titleMain");
  const subtitle = declarationsFor(".subtitle");

  assert.match(title.get("font-size") ?? "", /--hero-title-mobile/);
  assert.match(title.get("font-size") ?? "", /--hero-title-desktop/);
  assert.match(title.get("font-family") ?? "", /--font-source-han-serif/);
  assert.equal(title.get("font-weight"), "700");

  assert.match(subtitle.get("font-family") ?? "", /--font-source-han-serif/);
  assert.equal(subtitle.get("font-weight"), "400");

  assert.doesNotMatch(css, /YunFeng JingLong XingShu|ZCOOL XiaoWei|"Inter"/);
  assert.doesNotMatch(css, /titleMainChineseBrand/);
  assert.match(
    layoutSource,
    /path: "\.\/fonts\/source-han-serif-cn-regular\.woff2",\s+weight: "400"/,
  );
  assert.match(
    layoutSource,
    /path: "\.\/fonts\/source-han-serif-cn-bold\.woff2",\s+weight: "700"/,
  );
  assert.match(layoutSource, /adjustFontFallback: "Times New Roman"/);
  assert.match(
    heroSource,
    /<span className=\{styles\.titleMain\}>\{titleMain\}<\/span>/,
  );
  assert.doesNotMatch(heroSource, /splitHeroTitle|titleMainChineseBrand/);
  assert.equal(
    existsSync(
      new URL("../src/app/fonts/source-han-serif-cn-regular.woff2", import.meta.url),
    ),
    true,
  );
  assert.equal(
    existsSync(
      new URL("../src/app/fonts/source-han-serif-cn-bold.woff2", import.meta.url),
    ),
    true,
  );
});

test("uses the bundled Source Han Sans Regular as the site-wide sans font", () => {
  assert.match(globalCss, /--font-sans:\s*var\(--font-source-han-sans\)/);
  assert.match(
    layoutSource,
    /src: "\.\/fonts\/source-han-sans-sc-regular\.woff2"[\s\S]*?weight: "400"[\s\S]*?variable: "--font-source-han-sans"/,
  );
  assert.doesNotMatch(layoutSource, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.match(
    String(midEarthTheme.token?.fontFamily),
    /var\(--font-source-han-sans\)/,
  );
  for (const scopedCss of scopedSiteStyles) {
    assert.doesNotMatch(scopedCss, /font-family:\s*"Inter"/);
    assert.match(scopedCss, /font-family:\s*var\(--font-sans\)/);
  }
  assert.equal(
    existsSync(
      new URL("../src/app/fonts/source-han-sans-sc-regular.woff2", import.meta.url),
    ),
    true,
  );
  assert.equal(
    existsSync(new URL("../src/app/fonts/OFL.txt", import.meta.url)),
    true,
  );
});

test("keeps the bundled web-font payload below the raw OTF size", () => {
  const fontFiles = [
    "../src/app/fonts/source-han-sans-sc-regular.woff2",
    "../src/app/fonts/source-han-serif-cn-regular.woff2",
    "../src/app/fonts/source-han-serif-cn-bold.woff2",
  ];
  for (const path of fontFiles) {
    assert.equal(existsSync(new URL(path, import.meta.url)), true);
  }
  const totalBytes = fontFiles.reduce(
    (total, path) => total + statSync(new URL(path, import.meta.url)).size,
    0,
  );

  assert.ok(totalBytes < 6_000_000, `font payload is ${totalBytes} bytes`);
});
