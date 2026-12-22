import assert from "node:assert/strict";
import test from "node:test";
import {
  FOOTER_SERVICE_LINKS_KEY,
  footerServiceLinkSeeds,
  getFooterLinkEditorData,
  getFooterLinkIssues,
  getCategoryFooterLinks,
  getPublishedFooterLinks,
  serializeFooterLinks,
} from "../src/lib/footer-links.ts";
import { destinationCategorySeeds } from "../src/lib/destination-categories.ts";
import { homeModuleSeeds } from "../src/data/cms-seed.ts";
import { services } from "../src/data/services.ts";
import { canonicalizeHomeModule } from "../src/lib/home-content.ts";
import { getServicePageSlugs } from "../src/data/service-pages.ts";

test("footer links retain only the editable service column", () => {
  assert.deepEqual(getFooterLinkEditorData({}), {
    serviceLinks: footerServiceLinkSeeds,
  });
});

test("derives all six Footer tour links from Where to Go categories", () => {
  assert.deepEqual(
    getCategoryFooterLinks([...destinationCategorySeeds].reverse(), "en").map(
      ({ label, href }) => ({ label, href }),
    ),
    [
      { label: "North America", href: "/routes/north-america" },
      { label: "Asia", href: "/routes/asia" },
      { label: "Europe", href: "/routes/europe" },
      { label: "Sun Destinations", href: "/routes/sun-destinations" },
      { label: "Bus Tours", href: "/tours/category/bus-tours" },
      { label: "Vacation Packages", href: "/tours/category/vacation-packages" },
    ],
  );
});

test("uses configured Chinese category names for Footer tour links", () => {
  assert.deepEqual(
    getCategoryFooterLinks(destinationCategorySeeds, "zh").map(({ label }) => label),
    ["北美", "亚洲", "欧洲", "阳光度假目的地", "巴士旅行团", "度假套餐"],
  );
});

test("footer service links follow the current service names", () => {
  const renamedServices = services.map((service) =>
    service.id === "charters"
      ? { ...service, title: "Private Coach Charters", titleZh: "私人包车" }
      : service,
  );

  assert.deepEqual(
    getPublishedFooterLinks({}, "en", renamedServices).serviceLinks.map(
      ({ id, label, href }) => ({ id, label, href }),
    ),
    [
      {
        id: "flights-hotels",
        label: "Flights & Hotels",
        href: "/services/flights-hotels",
      },
      {
        id: "charters",
        label: "Private Coach Charters",
        href: "/services/charters",
      },
      {
        id: "travel-insurance",
        label: "Travel Insurance",
        href: "/services/travel-insurance",
      },
      {
        id: "visa-application",
        label: "Visa Application",
        href: "/services/visa-application",
      },
    ],
  );
  assert.equal(
    getPublishedFooterLinks({}, "zh", renamedServices).serviceLinks[1]?.label,
    "私人包车",
  );
});

test("footer services omit empty and unsupported CMS destinations", () => {
  const content = {
    [FOOTER_SERVICE_LINKS_KEY]: serializeFooterLinks([
      { id: "custom-service", label: "Custom Service", href: "/#about" },
      { id: "empty", label: "", href: "" },
      { id: "unsupported", label: "Custom Tours", href: "/tours/custom" },
    ]),
  };

  assert.deepEqual(getPublishedFooterLinks(content), {
    serviceLinks: [
      { id: "custom-service", label: "Custom Service", href: "/#about" },
    ],
  });
});

test("uses configured Chinese labels while restoring standard Footer service links", () => {
  const content = {
    [FOOTER_SERVICE_LINKS_KEY]: serializeFooterLinks([
      {
        id: "flights",
        label: "Flights",
        labelZh: "机票",
        href: "/services/flights",
      },
    ]),
  };

  const links = getPublishedFooterLinks(content, "zh").serviceLinks;
  assert.deepEqual(links.map((link) => link.id), [
    "flights-hotels",
    "charters",
    "travel-insurance",
    "visa-application",
  ]);
  assert.deepEqual(links[0], {
    id: "flights-hotels",
    label: "机票与酒店",
    labelZh: "机票与酒店",
    href: "/services/flights-hotels",
  });
});

test("routes seeded services to their service detail pages even when legacy hrefs point home", () => {
  const content = {
    [FOOTER_SERVICE_LINKS_KEY]: serializeFooterLinks([
      { id: "flights", label: "Flights", href: "/#about" },
      { id: "hotels", label: "Hotels", href: "/" },
    ]),
  };

  assert.deepEqual(
    getPublishedFooterLinks(content).serviceLinks.map(({ id, href }) => ({ id, href })),
    [
      { id: "flights-hotels", href: "/services/flights-hotels" },
      { id: "charters", href: "/services/charters" },
      { id: "travel-insurance", href: "/services/travel-insurance" },
      { id: "visa-application", href: "/services/visa-application" },
    ],
  );
});

test("restores Charters when a legacy footer only stores the other four standard services", () => {
  const content = {
    [FOOTER_SERVICE_LINKS_KEY]: serializeFooterLinks([
      { id: "flights", label: "Flights", href: "/#about" },
      { id: "hotels", label: "Hotels", href: "/#about" },
      { id: "travel-insurance", label: "Travel Insurance", href: "/#about" },
      { id: "visa-application", label: "VISA Application", href: "/#about" },
    ]),
  };

  assert.deepEqual(
    getPublishedFooterLinks(content).serviceLinks.map((link) => link.id),
    ["flights-hotels", "charters", "travel-insurance", "visa-application"],
  );
});

test("keeps all four footer services mapped to existing service pages", () => {
  const hrefs = getPublishedFooterLinks({}).serviceLinks.map((link) => link.href);
  assert.deepEqual(hrefs, getServicePageSlugs().map((slug) => `/services/${slug}`));
  assert.equal(hrefs.length, 4);
});

test("adds seeded Chinese labels to legacy Footer service links", () => {
  const content = {
    [FOOTER_SERVICE_LINKS_KEY]: serializeFooterLinks([
      { id: "flights", label: "Flights", href: "/services/flights" },
    ]),
  };

  assert.equal(getPublishedFooterLinks(content, "zh").serviceLinks[0]?.label, "机票与酒店");
});

test("reports invalid service links with actionable editor errors", () => {
  assert.deepEqual(
    getFooterLinkIssues([
      { id: "empty", label: "", href: "/services/flights" },
      { id: "unsafe", label: "Unsafe", href: "javascript:alert(1)" },
      { id: "valid", label: "Hotels", href: "/services/hotels" },
    ]),
    [
      { id: "empty", message: "Add a label before publishing this service link." },
      { id: "unsafe", message: "Use a supported public service link." },
    ],
  );
});

test("preserves stored footer service links through canonicalization before publishing", () => {
  const footer = homeModuleSeeds.find((module) => module.id === "footer");
  assert.ok(footer);

  const serviceLinksData = serializeFooterLinks([
    { id: "air", label: "Air tickets", href: "/services/flights" },
    { id: "invalid", label: "Dead link", href: "/tours/custom" },
  ]);
  const canonical = canonicalizeHomeModule({
    ...footer,
    data: { ...footer.data, [FOOTER_SERVICE_LINKS_KEY]: serviceLinksData },
  });

  assert.equal(canonical.data[FOOTER_SERVICE_LINKS_KEY], serviceLinksData);
  assert.deepEqual(getPublishedFooterLinks(canonical.data), {
    serviceLinks: [{ id: "air", label: "Air tickets", href: "/services/flights" }],
  });
});
