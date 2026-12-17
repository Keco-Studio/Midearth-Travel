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

test("adds a separate weaker glow behind every feature card", () => {
  const card = declarationsFor(".card");
  const glow = declarationsFor(".card::before");

  assert.equal(card.get("position"), "relative");
  assert.equal(card.get("isolation"), "isolate");
  assert.match(glow.get("background") ?? "", /radial-gradient/);
  assert.equal(glow.get("pointer-events"), "none");
  assert.match(glow.get("opacity") ?? "", /^0\.[1-6]/);
});
