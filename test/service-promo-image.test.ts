import assert from "node:assert/strict";
import test from "node:test";
import { services } from "../src/data/services.ts";
import { updateServicePromoImage } from "../src/lib/home-collections.ts";
import { resolveServicePromoImage } from "../src/lib/service-page-presentation.ts";

test("updates only the selected Service detail image", () => {
  const before = services.map((service) => ({
    ...service,
    page: { ...service.page },
  }));
  const after = updateServicePromoImage(
    before,
    "flights-hotels",
    "/services/flights-detail.jpg",
  );

  assert.equal(after[0]?.page.promoImage, "/services/flights-detail.jpg");
  assert.equal(after[0]?.image, before[0]?.image);
  assert.deepEqual(after.slice(1), before.slice(1));
});

test("removes a detail image without changing its homepage card image", () => {
  const before = updateServicePromoImage(
    services,
    "charters",
    "/services/charters-detail.jpg",
  );
  const after = updateServicePromoImage(before, "charters", "");
  const charter = after.find((service) => service.id === "charters")!;

  assert.equal(charter.page.promoImage, "");
  assert.equal(
    charter.image,
    services.find((service) => service.id === "charters")?.image,
  );
});

test("resolves a trimmed promotional image or omits an empty value", () => {
  assert.deepEqual(
    resolveServicePromoImage({
      title: "CHARTERS",
      promoImage: " /services/charters.jpg ",
    }),
    { src: "/services/charters.jpg", alt: "CHARTERS" },
  );
  assert.equal(
    resolveServicePromoImage({ title: "CHARTERS", promoImage: "" }),
    null,
  );
});
