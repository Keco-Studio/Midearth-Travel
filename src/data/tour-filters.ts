import { categoryMeta } from "./categories.ts";
import { getRegionBySlug } from "./regions.ts";
import { tours, type Tour } from "./tours.ts";
import { formatCadCents, parseCadPriceToCents } from "../lib/cad-price.ts";

const regionMap: Record<string, string[]> = {
  "north-america": ["Canada", "USA", "North America"],
  asia: ["Asia"],
  europe: ["Europe"],
  "sun-destinations": ["Sun Destinations", "Caribbean"],
};

export function getTourSearchQuery(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function getToursForCategory(slug: string): Tour[] {
  return filterToursForCategory(tours, slug);
}

export function filterToursForCategory(sourceTours: Tour[], slug: string): Tour[] {
  if (slug === "all") return sourceTours;

  return sourceTours.filter((tour) => tourMatchesCategory(tour, slug));
}

export function filterToursBySearch(
  sourceTours: Tour[],
  query: string,
  lang: "en" | "zh",
  getRegionLabel: (tour: Tour, lang: "en" | "zh") => string = (tour, activeLang) =>
    activeLang === "en" ? tour.region : "",
): Tour[] {
  const locale = lang === "zh" ? "zh-Hans" : "en";
  const normalizedQuery = query.trim().toLocaleLowerCase(locale);
  if (!normalizedQuery) return sourceTours;

  return sourceTours.filter((tour) => {
    const copy = lang === "zh"
      ? [
          tour.localizedTitle,
          tour.localizedDescription,
          tour.localizedTourType,
          ...(tour.localizedHighlights ?? []),
        ]
      : [
          tour.title,
          tour.description,
          tour.tourType,
          ...(tour.highlights ?? tour.tags),
        ];

    return [...copy, getRegionLabel(tour, lang)]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase(locale)
      .includes(normalizedQuery);
  });
}

function tourMatchesCategory(tour: Tour, slug: string): boolean {
  if (Array.isArray(tour.destinationCategoryIds)) {
    return tour.destinationCategoryIds.includes(slug);
  }

  if (slug === "bus-tours") {
    return typeof tour.busTourPackage === "boolean"
      ? tour.busTourPackage
      : tour.tourType === "Bus Tour";
  }

  if (slug === "vacation-packages") {
    return typeof tour.vacationPackage === "boolean"
      ? tour.vacationPackage
      : tour.tourType === "Group Tour";
  }

  const meta = categoryMeta[slug];
  if (meta?.filterTourType) {
    return tour.tourType === meta.filterTourType;
  }

  const region = getRegionBySlug(slug);
  if (region) {
    const regions = regionMap[slug] ?? [];
    const aliases = new Set(
      [...regions, region.title].map((value) => value.trim().toLocaleLowerCase("en")),
    );

    if (aliases.has(tour.region.trim().toLocaleLowerCase("en"))) {
      return true;
    }

    return (
      slug === "sun-destinations" &&
      tour.tourType.trim().toLocaleLowerCase("en") === "sun destinations"
    );
  }

  return false;
}

export function getCategoryTourCount(sourceTours: Tour[], slug: string): number {
  return filterToursForCategory(sourceTours, slug).length;
}

export function getTourRegions(sourceTours: Tour[] = tours): string[] {
  return [...new Set(sourceTours.map((t) => t.region))].sort();
}

export function parseDurationDays(duration: string): number {
  const match = duration.match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
}

export function getTourPriceLabel(tour: Tour): string {
  if (tour.fares?.length) {
    const prices = tour.fares
      .map((fare) => parseCadPriceToCents(fare.price))
      .filter((price): price is number => price !== null);
    if (prices.length) {
      return `from ${formatCadCents(Math.min(...prices))}`;
    }
  }
  return "Contact for price";
}
