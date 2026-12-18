import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import postcss, { type Rule } from "postcss";
import { splitHeroTitle } from "../src/lib/hero-title.ts";

const css = readFileSync(
  new URL("../src/components/hero.module.css", import.meta.url),
  "utf8",
);
const globalCss = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);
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

test("uses the bundled YunFeng JingLong XingShu only for the Chinese brand name", () => {
  const baseTitle = declarationsFor(".titleMain");
  const brandName = declarationsFor(".titleMainChineseBrand");
  const subtitle = declarationsFor(".subtitle:lang(zh)");

  assert.match(baseTitle.get("font-size") ?? "", /--hero-title-mobile/);
  assert.match(baseTitle.get("font-size") ?? "", /--hero-title-desktop/);
  assert.doesNotMatch(baseTitle.get("font-family") ?? "", /YunFeng JingLong XingShu/);
  assert.match(brandName.get("font-size") ?? "", /--hero-title-mobile/);
  assert.match(brandName.get("font-size") ?? "", /--hero-title-desktop/);
  assert.match(brandName.get("font-family") ?? "", /YunFeng JingLong XingShu/);
  assert.equal(brandName.get("font-weight"), "400");
  assert.match(brandName.get("letter-spacing") ?? "", /^0\.0[6-9]em$/);

  assert.match(subtitle.get("font-family") ?? "", /ZCOOL XiaoWei/);
  assert.equal(subtitle.get("font-weight"), "400");
  assert.match(subtitle.get("letter-spacing") ?? "", /^0\.0[4-8]em$/);

  assert.match(globalCss, /font-family:\s*"YunFeng JingLong XingShu"/);
  assert.match(globalCss, /url\("\/fonts\/yun-feng-jing-long-xing-shu\.ttf"\)/);
  assert.doesNotMatch(globalCss, /HongLei XingShu/);
  assert.doesNotMatch(css, /HongLei XingShu/);
  assert.doesNotMatch(globalCss, /SanJi XingKai/);
  assert.doesNotMatch(css, /SanJi XingKai/);
  assert.doesNotMatch(globalCss, /YanShi XiaXingKai/);
  assert.doesNotMatch(css, /YanShi XiaXingKai/);
  assert.doesNotMatch(globalCss, /STXingkai/);
  assert.doesNotMatch(css, /STXingkai/);
  assert.equal(
    existsSync(
      new URL("../public/fonts/yun-feng-jing-long-xing-shu.ttf", import.meta.url),
    ),
    true,
  );
});

test("marks only 中环旅游 when the hero title mixes Chinese and English", () => {
  assert.deepEqual(splitHeroTitle("中环旅游 Midearth Travel"), [
    { text: "中环旅游", useChineseBrandFont: true },
    { text: " Midearth Travel", useChineseBrandFont: false },
  ]);
  assert.deepEqual(splitHeroTitle("Midearth Travel"), [
    { text: "Midearth Travel", useChineseBrandFont: false },
  ]);
});
