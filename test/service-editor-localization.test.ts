import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const editorSource = readFileSync(
  new URL("../src/components/home-collection-editors.tsx", import.meta.url),
  "utf8",
);

test("service editor provides generic English and Chinese detail rows", () => {
  assert.match(editorSource, /title="Details \(English\)"/);
  assert.match(editorSource, /title="Details \(Chinese\)"/);
  assert.match(editorSource, /routeLabel="Item \/ label"/);
  assert.match(editorSource, /priceLabel="Details \/ price"/);
  assert.match(editorSource, /deals=\{record\.page\.dealsZh \?\? \[\]\}/);
  assert.match(editorSource, /onAddDeal\("zh"\)/);
  assert.match(editorSource, /onUpdateDeal\("zh", dealId/);
  assert.match(editorSource, /onRemoveDeal\("zh", dealId\)/);
});
