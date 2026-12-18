import assert from "node:assert/strict";
import test from "node:test";
import { homeModuleSeeds } from "../src/data/cms-seed.ts";
import { toHomeModuleRow, type HomeModuleRow } from "../src/lib/home-content.ts";
import {
  SHARED_QR_MODULE_IDS,
  createSharedQrDraftRows,
  createSharedQrPublishedRows,
} from "../src/lib/shared-qr-sync.ts";

function rows(): HomeModuleRow[] {
  return SHARED_QR_MODULE_IDS.map((id) => {
    const seed = homeModuleSeeds.find((module) => module.id === id);
    assert.ok(seed);
    const markerKey = getMarkerKey(id);
    return {
      ...toHomeModuleRow(seed),
      status: "draft",
      draft_version: 2,
      published_data: {
        ...seed.data,
        wechatQrImage: `/old/${id}-wechat.jpg`,
        whatsappQrImage: `/old/${id}-whatsapp.jpg`,
        [markerKey]: `published-${id}`,
      },
      draft_data: {
        ...seed.data,
        wechatQrImage: `/draft/${id}-wechat.jpg`,
        whatsappQrImage: `/draft/${id}-whatsapp.jpg`,
        [markerKey]: `draft-${id}`,
      },
    };
  });
}

test("defines the four existing CMS modules as shared QR edit surfaces", () => {
  assert.deepEqual(SHARED_QR_MODULE_IDS, [
    "aboutSection",
    "finalCta",
    "newsletter",
    "contactPage",
  ]);
});

test("saving one QR module synchronizes linked drafts without changing live values", () => {
  const sourceSeed = homeModuleSeeds.find((module) => module.id === "newsletter");
  assert.ok(sourceSeed);
  const next = createSharedQrDraftRows(
    rows(),
    {
      ...sourceSeed,
      data: {
        ...sourceSeed.data,
        titlePrefixEn: "draft-newsletter",
        wechatQrImage: "/new/wechat.jpg",
        whatsappQrImage: "",
      },
    },
    "2026-12-18T12:00:00.000Z",
  );

  assert.equal(next.length, 4);
  for (const row of next) {
    assert.equal(row.draft_data?.wechatQrImage, "/new/wechat.jpg");
    assert.equal(row.draft_data?.whatsappQrImage, "");
    assert.equal(row.published_data.wechatQrImage, `/old/${row.id}-wechat.jpg`);
    assert.equal(row.draft_data?.[getMarkerKey(row.id)], `draft-${row.id}`);
  }
});

test("publishing one QR module updates every live pair without publishing unrelated linked drafts", () => {
  const next = createSharedQrPublishedRows(
    rows(),
    "newsletter",
    "2026-12-18T13:00:00.000Z",
  );

  for (const row of next) {
    assert.equal(row.published_data.wechatQrImage, "/draft/newsletter-wechat.jpg");
    assert.equal(row.published_data.whatsappQrImage, "/draft/newsletter-whatsapp.jpg");
    assert.equal(row.draft_data?.wechatQrImage, "/draft/newsletter-wechat.jpg");
    const expectedPublishedMarker = row.id === "newsletter"
      ? "draft-newsletter"
      : `published-${row.id}`;
    assert.equal(row.published_data[getMarkerKey(row.id)], expectedPublishedMarker);
    assert.equal(row.draft_data?.[getMarkerKey(row.id)], `draft-${row.id}`);
  }

  const source = next.find((row) => row.id === "newsletter");
  const linked = next.find((row) => row.id === "aboutSection");
  assert.equal(source?.status, "published");
  assert.equal(linked?.status, "draft");
});

function getMarkerKey(id: HomeModuleRow["id"]): string {
  if (id === "aboutSection") return "deckEn";
  if (id === "finalCta") return "titleEn";
  if (id === "newsletter") return "titlePrefixEn";
  return "titleEn";
}
