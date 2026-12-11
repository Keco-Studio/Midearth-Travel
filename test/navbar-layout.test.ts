import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import postcss, { type AtRule, type Rule } from "postcss";
import ts from "typescript";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const stylesheet = postcss.parse(css);

function mediaDeclarations(
  params: string,
  selector: string,
): Map<string, string> {
  const media = postcss.parse(css).nodes.find(
    (node): node is AtRule =>
      node.type === "atrule" && node.name === "media" && node.params === params,
  );
  assert.ok(media, `expected @media ${params}`);

  const rule = media.nodes?.find(
    (node): node is Rule => node.type === "rule" && node.selector === selector,
  );
  assert.ok(rule, `expected ${selector} inside @media ${params}`);

  return new Map(
    rule.nodes.flatMap((node) =>
      node.type === "decl" ? [[node.prop, node.value] as const] : [],
    ),
  );
}

function globalDeclarations(selector: string): Map<string, string> {
  const rule = stylesheet.nodes.find(
    (node): node is Rule => node.type === "rule" && node.selector === selector,
  );
  assert.ok(rule, `expected ${selector}`);

  return new Map(
    rule.nodes.flatMap((node) =>
      node.type === "decl" ? [[node.prop, node.value] as const] : [],
    ),
  );
}

function declarations(selector: string): Map<string, string> {
  const rule = postcss.parse(css).nodes.find(
    (node): node is Rule => node.type === "rule" && node.selector === selector,
  );
  assert.ok(rule, `expected ${selector}`);

  return new Map(
    rule.nodes.flatMap((node) =>
      node.type === "decl" ? [[node.prop, node.value] as const] : [],
    ),
  );
}

test("keeps desktop navigation centered between the brand and actions", () => {
  assert.match(css, /\.header-inner\s*\{[\s\S]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+minmax\(0,\s*1fr\);/);
  assert.match(css, /\.nav-desktop\s*\{[\s\S]*justify-self:\s*center;/);
  assert.doesNotMatch(css, /\.nav-desktop\s*\{[\s\S]*margin-left:\s*auto;/);
});

test("keeps the homepage navigation on the same centered grid as other pages", () => {
  const homepageGridOverrides: string[] = [];

  stylesheet.walkRules(".header-inner.home-search-enabled", (rule) => {
    rule.walkDecls("grid-template-columns", (declaration) => {
      homepageGridOverrides.push(declaration.value);
    });
  });

  assert.deepEqual(
    homepageGridOverrides,
    [],
    "homepage actions must not replace the shared equal-width desktop grid",
  );
});

test("keeps the desktop phone number on one line beside the homepage search", () => {
  const contact = mediaDeclarations("(min-width: 1025px)", ".header-contact");

  assert.equal(contact.get("white-space"), "nowrap");
  assert.equal(contact.get("flex"), "0 0 auto");
});

test("keeps both language labels on one line when homepage actions are tight", () => {
  const pill = globalDeclarations(".header-pill");
  const homepageDesktopPill = mediaDeclarations(
    "(min-width: 1025px)",
    ".home-search-enabled .header-pill:not(.header-pill-drawer)",
  );

  assert.equal(pill.get("white-space"), "nowrap");
  assert.equal(homepageDesktopPill.get("flex"), "0 0 auto");
});

test("uses a lighter glass surface for the homepage search", () => {
  const search = globalDeclarations(".home-tour-search");
  const backgroundAlpha = search.get("background")?.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/)?.[1];
  const borderAlpha = search.get("border")?.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/)?.[1];
  const shadowAlpha = search.get("box-shadow")?.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/)?.[1];

  assert.ok(backgroundAlpha && Number(backgroundAlpha) <= 0.7);
  assert.ok(borderAlpha && Number(borderAlpha) <= 0.6);
  assert.ok(shadowAlpha && Number(shadowAlpha) <= 0.1);
});

test("links every public header logo to the homepage", () => {
  const source = readFileSync(new URL("../src/components/navbar.tsx", import.meta.url), "utf8");
  const sourceFile = ts.createSourceFile(
    "navbar.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const logoLinks: Array<{ component: string; href: string | undefined }> = [];

  function visit(node: ts.Node) {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(sourceFile) === "BrandLogo") {
      const parent = node.parent;
      const href = ts.isJsxElement(parent) && parent.openingElement.tagName.getText(sourceFile) === "Link"
        ? parent.openingElement.attributes.properties.find(
            (attribute): attribute is ts.JsxAttribute =>
              ts.isJsxAttribute(attribute) && attribute.name.getText(sourceFile) === "href",
          )?.initializer?.getText(sourceFile)
        : undefined;

      logoLinks.push({ component: parent.getText(sourceFile), href });
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  assert.equal(logoLinks.length, 2, "expected the main header and mobile drawer logos");
  for (const logoLink of logoLinks) {
    assert.equal(logoLink.href, '"/"', `${logoLink.component} must link to the homepage`);
  }
});

test("uses a single-row mobile header with the full phone number and drawer access", () => {
  assert.equal(mediaDeclarations("(max-width: 1024px)", ".nav-desktop").get("display"), "none");
  assert.equal(mediaDeclarations("(max-width: 1024px)", ".hamburger").get("display"), "flex");
  assert.equal(mediaDeclarations("(max-width: 1024px)", ".header-contact").get("display"), "flex");

  assert.equal(mediaDeclarations("(max-width: 560px)", ".header-phone-label").get("display"), "inline");
});

test("keeps drawer content readable when the page header is transparent", () => {
  assert.equal(declarations(".drawer").get("color"), "var(--ink)");
});

test("renders the primary phone as a callable mobile header action", () => {
  const source = readFileSync(new URL("../src/components/navbar.tsx", import.meta.url), "utf8");

  assert.match(source, /href=\{phoneHref\}/);
  assert.match(source, /className="header-phone-link"/);
  assert.match(source, /className="header-phone-label"/);
});
