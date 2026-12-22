import assert from "node:assert/strict";
import test from "node:test";
import { createTourTypeSaveRunner } from "../src/lib/tour-type-save.ts";
import * as tourSaveModule from "../src/lib/tour-type-save.ts";

test("serializes tour type saves and accepts another save after completion", async () => {
  const runner = createTourTypeSaveRunner();
  let releaseFirst!: () => void;
  const firstPending = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  const calls: string[] = [];

  const first = runner.run(async () => {
    calls.push("first");
    await firstPending;
  });
  const overlapping = await runner.run(async () => {
    calls.push("overlapping");
  });

  assert.equal(overlapping, false);
  assert.deepEqual(calls, ["first"]);

  releaseFirst();
  assert.equal(await first, true);
  assert.equal(await runner.run(async () => {
    calls.push("next");
  }), true);
  assert.deepEqual(calls, ["first", "next"]);
});

test("coordinates tour type and order saves through one exclusive runner", async () => {
  const createRunner = (tourSaveModule as typeof tourSaveModule & {
    createTourListSaveRunner?: () => {
      runTypeSave: (save: () => Promise<void>) => Promise<boolean>;
      runOrderSave: (save: () => Promise<void>) => Promise<boolean>;
    };
  }).createTourListSaveRunner;

  assert.equal(typeof createRunner, "function");
  if (!createRunner) return;

  const runner = createRunner();
  let releaseTypeSave!: () => void;
  const typeSavePending = new Promise<void>((resolve) => {
    releaseTypeSave = resolve;
  });
  const calls: string[] = [];

  const typeSave = runner.runTypeSave(async () => {
    calls.push("type");
    await typeSavePending;
  });
  const overlappingOrderSave = await runner.runOrderSave(async () => {
    calls.push("order");
  });

  assert.equal(overlappingOrderSave, false);
  assert.deepEqual(calls, ["type"]);
  releaseTypeSave();
  assert.equal(await typeSave, true);
});
