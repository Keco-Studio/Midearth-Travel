import {
  heroBroadcastSeeds,
  heroFeatureCardSeeds,
  type HeroCardIconName,
} from "../data/hero-content.ts";
import { getStringContent, type ContentData } from "./content-values.ts";
import { getLocalizedContent } from "./localized-content.ts";
import type { Lang } from "../context/lang-context.tsx";

export type HeroFeatureCardContent = {
  id: string;
  fallbackIcon: HeroCardIconName;
  iconImage: string;
  title: string;
  description: string;
  href: string;
};

export type HeroTypography = {
  title: { desktop: number; mobile: number };
  subtitle: { desktop: number; mobile: number };
};

const heroFontSizeDefaults = {
  en: { title: 60, subtitle: 26 },
  zh: { title: 64, subtitle: 26 },
} as const;

function getBoundedFontSize(
  content: ContentData,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const value = content[key];
  const numeric = typeof value === "number" && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, numeric));
}

export function getHeroTypography(
  content: ContentData,
  lang: Lang = "en",
): HeroTypography {
  const defaults = heroFontSizeDefaults[lang];
  const suffix = lang === "zh" ? "Zh" : "En";
  const title = getBoundedFontSize(
    content,
    `titleMainFontSize${suffix}`,
    defaults.title,
    36,
    80,
  );
  const subtitle = getBoundedFontSize(
    content,
    `subtitleFontSize${suffix}`,
    defaults.subtitle,
    18,
    40,
  );

  return {
    title: {
      desktop: title,
      mobile: Math.round(title * 0.6),
    },
    subtitle: {
      desktop: subtitle,
      mobile: Math.round(subtitle * 0.7),
    },
  };
}

export function getHeroBroadcastContent(content: ContentData, lang: Lang = "en"): {
  label: string;
  messages: string[];
} {
  const label = getLocalizedContent(content, "liveLabel", lang, "Live").trim() || "Live";
  const messages = getLocalizedContent(
    content,
    "liveMessages",
    lang,
    heroBroadcastSeeds.join("\n"),
  )
    .split(/\r?\n/)
    .map((message) => message.trim())
    .filter(Boolean);

  return {
    label,
    messages: messages.length > 0 ? messages : heroBroadcastSeeds,
  };
}

export function getHeroFeatureCards(
  content: ContentData,
  lang: Lang = "en",
): HeroFeatureCardContent[] {
  return heroFeatureCardSeeds.map((seed, index) => {
    const number = index + 1;

    return {
      id: `hero-card-${number}`,
      fallbackIcon: seed.icon,
      iconImage:
        getStringContent(content, `card${number}IconImage`, seed.iconImage).trim() ||
        seed.iconImage,
      title: getLocalizedContent(content, `card${number}Title`, lang, seed.title),
      description: getLocalizedContent(
        content,
        `card${number}Description`,
        lang,
        seed.description,
      ),
      href: seed.href,
    };
  });
}
