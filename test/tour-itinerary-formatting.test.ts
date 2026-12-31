import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss from "postcss";
import { tourSeeds } from "../src/data/cms-seed.ts";
import { mapTourRecordToPublicTour } from "../src/lib/tour-content.ts";
import { parseItineraryFromRichText } from "../src/lib/tour-itinerary-parser.ts";

test("preserves bold accommodation labels inside an inline Chinese day paragraph", () => {
  const itinerary = parseItineraryFromRichText(
    "<p><strong>第 1 天：渥太华 — 坎贝尔顿</strong> 清晨从渥太华出发。<strong>住宿：</strong>坎贝尔顿</p>" +
      "<p><strong>第 2 天：坎贝尔顿 — 加斯佩</strong> 早餐后沿海旅行。<strong>住宿：</strong>加斯佩</p>",
  );

  assert.deepEqual(itinerary, [
    {
      day: 1,
      title: "渥太华 — 坎贝尔顿",
      description: "清晨从渥太华出发。住宿：坎贝尔顿",
      descriptionHtml: "<p>清晨从渥太华出发。<strong>住宿：</strong>坎贝尔顿</p>",
    },
    {
      day: 2,
      title: "坎贝尔顿 — 加斯佩",
      description: "早餐后沿海旅行。住宿：加斯佩",
      descriptionHtml: "<p>早餐后沿海旅行。<strong>住宿：</strong>加斯佩</p>",
    },
  ]);
});

test("preserves nested inline formatting, links, paragraphs, and manual breaks", () => {
  const itinerary = parseItineraryFromRichText(
    "<h3>Day 1: Ottawa</h3>" +
      '<p>Visit <strong>the <em>city</em></strong> and <u>gardens</u>.<br>Read <a href="/tours">more</a>.</p>' +
      "<p><strong>Hotel:</strong> City hotel or similar</p>",
  );

  assert.deepEqual(itinerary, [
    {
      day: 1,
      title: "Ottawa",
      description: "Visit the city and gardens.\nRead more.\nHotel: City hotel or similar",
      descriptionHtml:
        '<p>Visit <strong>the <em>city</em></strong> and <u>gardens</u>.<br />Read <a href="/tours">more</a>.</p>' +
        "<p><strong>Hotel:</strong> City hotel or similar</p>",
    },
  ]);
});

test("keeps formatted lists within the correct day without duplicating a repeated body", () => {
  const itinerary = parseItineraryFromRichText(
    "<h3>Day 1: Ottawa</h3><ul><li><strong>Hotel:</strong> City hotel</li></ul>" +
      "<h3>Day 2: Montreal</h3><ol><li><em>Hotel:</em> City hotel</li></ol>",
  );

  assert.deepEqual(itinerary, [
    {
      day: 1,
      title: "Ottawa",
      description: "Hotel: City hotel",
      descriptionHtml: "<ul><li><strong>Hotel:</strong> City hotel</li></ul>",
    },
    {
      day: 2,
      title: "Montreal",
      description: "Hotel: City hotel",
      descriptionHtml: "<ol><li><em>Hotel:</em> City hotel</li></ol>",
    },
  ]);
});

test("preserves formatted bodies after empty blocks, extra newlines, and escaped characters", () => {
  const itinerary = parseItineraryFromRichText(
    "<p>Introduction</p>\n\n<p><br></p><h3>Day 1: Ottawa &amp; Montreal</h3>\n\n" +
      "<p><br></p><p><strong>Hotel:</strong> A &amp; B</p>\n\n<p><br></p>" +
      "<h3>Day 2: Quebec City</h3><p><strong>Hotel:</strong> C &amp; D</p>",
  );

  assert.equal(itinerary[0]?.descriptionHtml, "<p><strong>Hotel:</strong> A &amp; B</p>");
  assert.equal(itinerary[1]?.descriptionHtml, "<p><strong>Hotel:</strong> C &amp; D</p>");
});

test("sanitizes daily rich text before it reaches the frontend", () => {
  const itinerary = parseItineraryFromRichText(
    '<h3>Day 1: Ottawa</h3><p onclick="run()"><strong style="color:red">Hotel:</strong> City hotel' +
      '<script>alert(1)</script><img src="x" onerror="run()"><a href="javascript:run()">Details</a></p>',
  );

  assert.equal(
    itinerary[0]?.descriptionHtml,
    "<p><strong>Hotel:</strong> City hotel<a>Details</a></p>",
  );
});

test("retains the plain-text fallback for existing unformatted itineraries", () => {
  assert.deepEqual(parseItineraryFromRichText("Day 1: Ottawa\nVisit the city.\nHotel: City hotel"), [
    { day: 1, title: "Ottawa", description: "Visit the city.\nHotel: City hotel" },
  ]);
});

test("preserves authored consecutive breaks even when the daily body has no bold text", () => {
  const itinerary = parseItineraryFromRichText(
    "<h3>Day 1: Ottawa</h3><p>First<br><br>Third</p>",
  );

  assert.equal(itinerary[0]?.descriptionHtml, "<p>First<br /><br />Third</p>");
});

test("preserves empty list items inside a day without changing numbering", () => {
  const itinerary = parseItineraryFromRichText(
    "<h3>Day 1: Ottawa</h3><ol><li>First</li><li><p></p></li><li>Third</li></ol>",
  );

  assert.equal(
    itinerary[0]?.descriptionHtml,
    "<ol><li>First</li><li><p></p></li><li>Third</li></ol>",
  );
});

test("preserves an authored empty paragraph between daily body paragraphs", () => {
  const itinerary = parseItineraryFromRichText(
    "<h3>Day 1: Ottawa</h3><p>First</p><p></p><p>Third</p>",
  );

  assert.equal(itinerary[0]?.descriptionHtml, "<p>First</p><p></p><p>Third</p>");
});

test("maps formatted English and Chinese daily content through the public tour loader", () => {
  const mapped = mapTourRecordToPublicTour({
    ...tourSeeds[0],
    description: "<h3>Day 1: Ottawa</h3><p><strong>Hotel:</strong> City hotel</p>",
    localizedDescription: "<h3>第一天：渥太华</h3><p><strong>住宿：</strong>市中心酒店</p>",
  });

  assert.equal(mapped.itinerary?.[0]?.descriptionHtml, "<p><strong>Hotel:</strong> City hotel</p>");
  assert.equal(mapped.localizedItinerary?.[0]?.descriptionHtml, "<p><strong>住宿：</strong>市中心酒店</p>");
});

test("the tour detail renders daily rich text while keeping the plain-text fallback", () => {
  const source = readFileSync(
    new URL("../src/components/tour/tour-detail.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /dangerouslySetInnerHTML=\{\{ __html: day\.descriptionHtml \}\}/);
  assert.match(source, /splitTourDescriptionContent\(day\.description\)/);
});

test("daily rich text keeps inline elements inline and visibly styles supported rich text", () => {
  const css = readFileSync(
    new URL("../src/components/tour/tour-detail.module.css", import.meta.url),
    "utf8",
  );
  const rules = new Map<string, Map<string, string>>();
  postcss.parse(css).walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    rules.set(rule.selector, new Map(
      rule.nodes.filter((node) => node.type === "decl").map((node) => [node.prop, node.value]),
    ));
  });

  assert.equal(rules.get(".dayDescription")?.get("display"), "block");
  assert.equal(rules.get(".dayDescription ul")?.get("list-style-type"), "disc");
  assert.equal(rules.get(".dayDescription ol")?.get("list-style-type"), "decimal");
  assert.equal(rules.get(".dayDescription a")?.get("text-decoration"), "underline");
});
