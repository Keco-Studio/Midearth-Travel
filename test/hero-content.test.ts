import assert from "node:assert/strict";
import test from "node:test";
import {
  getHeroBroadcastContent,
  getHeroFeatureCards,
} from "../src/lib/hero-content.ts";
import * as heroContent from "../src/lib/hero-content.ts";

type HeroTypographyResolver = (
  content: Record<string, string | number | boolean>,
  lang: "en" | "zh",
) => {
  title: { desktop: number; mobile: number };
  subtitle: { desktop: number; mobile: number };
};

test("hero broadcast uses editable label and one message per line", () => {
  assert.deepEqual(
    getHeroBroadcastContent({
      liveLabel: "Now",
      liveMessages: "First update\n\nSecond update",
    }),
    {
      label: "Now",
      messages: ["First update", "Second update"],
    },
  );
});

test("hero cards use one editable description and image icon", () => {
  const cards = getHeroFeatureCards({
    card1IconImage: "https://example.com/cruise-icon.png",
    card1Title: "Cruise Booking",
    card1Description: "Ocean journeys worldwide",
  });

  assert.deepEqual(cards[0], {
    id: "hero-card-1",
    fallbackIcon: "Plane",
    iconImage: "https://example.com/cruise-icon.png",
    title: "Cruise Booking",
    description: "Ocean journeys worldwide",
    href: "/services/flights-hotels",
  });
  assert.equal(cards[1]?.fallbackIcon, "Bus");
  assert.equal(cards[1]?.href, "/tours/category/bus-tours");
  assert.equal(cards[1]?.iconImage, "/icons/bus.svg");
  assert.equal(cards.length, 4);
});

test("hero typography resolves independent English and Chinese slider values", () => {
  const getHeroTypography = (
    heroContent as typeof heroContent & {
      getHeroTypography?: HeroTypographyResolver;
    }
  ).getHeroTypography;

  assert.equal(typeof getHeroTypography, "function");

  const content = {
    titleMainFontSizeEn: 58,
    titleMainFontSizeZh: 72,
    subtitleFontSizeEn: 24,
    subtitleFontSizeZh: 32,
  };

  assert.deepEqual(getHeroTypography?.(content, "en"), {
    title: { desktop: 58, mobile: 35 },
    subtitle: { desktop: 24, mobile: 17 },
  });
  assert.deepEqual(getHeroTypography?.(content, "zh"), {
    title: { desktop: 72, mobile: 43 },
    subtitle: { desktop: 32, mobile: 22 },
  });
});

test("hero typography keeps legacy content on the current responsive defaults", () => {
  const getHeroTypography = (
    heroContent as typeof heroContent & {
      getHeroTypography?: HeroTypographyResolver;
    }
  ).getHeroTypography;

  assert.equal(typeof getHeroTypography, "function");
  assert.deepEqual(getHeroTypography?.({}, "en"), {
    title: { desktop: 60, mobile: 36 },
    subtitle: { desktop: 26, mobile: 18 },
  });
  assert.deepEqual(getHeroTypography?.({}, "zh"), {
    title: { desktop: 64, mobile: 38 },
    subtitle: { desktop: 26, mobile: 18 },
  });
});
