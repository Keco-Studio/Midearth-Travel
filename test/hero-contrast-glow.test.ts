import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss, { type Rule } from "postcss";

const css = readFileSync(
  new URL("../src/components/hero.module.css", import.meta.url),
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

test("adds a broad non-interactive radial glow behind the headline", () => {
  const headline = declarationsFor(".headline");
  const glow = declarationsFor(".headline::before");

  assert.equal(headline.get("position"), "relative");
  assert.equal(headline.get("isolation"), "isolate");
  assert.match(glow.get("background") ?? "", /radial-gradient/);
  assert.equal(glow.get("pointer-events"), "none");
  assert.equal(glow.get("position"), "absolute");
});

test("adds a separate wide diffused spotlight behind every feature card", () => {
  const card = declarationsFor(".card");
  const glow = declarationsFor(".card::before");

  assert.equal(card.get("position"), "relative");
  assert.equal(card.get("isolation"), "isolate");
  assert.match(glow.get("background") ?? "", /radial-gradient/);
  assert.match(glow.get("background") ?? "", /rgba\([^)]*\)[^]*rgba\(/);
  assert.equal(glow.get("pointer-events"), "none");

  const spread = (glow.get("inset") ?? "").match(/-\d+(?:\.\d+)?px/g) ?? [];
  assert.ok(
    spread.some((value) => Math.abs(Number.parseFloat(value)) >= 36),
    "feature-card spotlight should extend at least 36px beyond the card",
  );

  const blur = /blur\((\d+(?:\.\d+)?)px\)/.exec(glow.get("filter") ?? "");
  assert.ok(blur, "feature-card spotlight should use blur");
  assert.ok(
    Number.parseFloat(blur[1]) >= 24,
    "feature-card spotlight should diffuse with at least 24px blur",
  );

  const centerAlpha = /rgba\([^)]*,\s*(0\.\d+)\)\s*0%/.exec(
    glow.get("background") ?? "",
  );
  const glowOpacity = Number.parseFloat(glow.get("opacity") ?? "1");
  assert.ok(centerAlpha, "feature-card spotlight should expose its center opacity");
  assert.ok(
    Number.parseFloat(centerAlpha[1]) * glowOpacity < 0.244,
    "feature-card spotlight should stay subtler than the previous glow",
  );
});
