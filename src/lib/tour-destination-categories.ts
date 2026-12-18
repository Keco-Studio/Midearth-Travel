import {
  destinationCategorySeeds,
  type DestinationCategory,
} from "./destination-categories.ts";
import type { TourRecord } from "../types/cms.ts";

const regionAliasToId: Record<string, string> = {
  "north america": "north-america",
  canada: "north-america",
  usa: "north-america",
  asia: "asia",
  europe: "europe",
  "sun destinations": "sun-destinations",
  caribbean: "sun-destinations",
};

/** Infer Where to Go category ids from legacy region / package flags. */
export function deriveDestinationCategoryIds(
  record: Pick<TourRecord, "region" | "tourType" | "busTourPackage" | "vacationPackage">,
): string[] {
  const ids: string[] = [];
  const regionId = regionAliasToId[record.region.trim().toLocaleLowerCase("en")];
  if (regionId) ids.push(regionId);

  if (record.tourType.trim().toLocaleLowerCase("en") === "sun destinations") {
    ids.push("sun-destinations");
  }
  if (record.busTourPackage) ids.push("bus-tours");
  if (record.vacationPackage) ids.push("vacation-packages");

  return uniqueIds(ids);
}

export function resolveTourDestinationCategoryIds(
  record: Pick<TourRecord, "region" | "tourType" | "busTourPackage" | "vacationPackage"> & {
    destinationCategoryIds?: string[] | null;
  },
): string[] {
  if (Array.isArray(record.destinationCategoryIds)) {
    return uniqueIds(record.destinationCategoryIds);
  }
  return deriveDestinationCategoryIds(record);
}

/** Keep legacy flags + region in sync with Destination names switches. */
export function applyDestinationCategoryAssignments(
  record: TourRecord,
  categories: readonly DestinationCategory[],
): TourRecord {
  const ids = uniqueIds(record.destinationCategoryIds ?? []);
  const selected = categories.filter((category) => ids.includes(category.id));
  const regionCategory = selected.find((category) => category.kind === "route");

  return {
    ...record,
    destinationCategoryIds: ids,
    tourType: getCompatibilityTourType(ids),
    busTourPackage: ids.includes("bus-tours"),
    vacationPackage: ids.includes("vacation-packages"),
    region: regionCategory?.titleEn ?? selected[0]?.titleEn ?? record.region,
  };
}

function getCompatibilityTourType(ids: readonly string[]): string {
  if (ids.includes("sun-destinations")) return "Sun Destinations";
  if (ids.includes("bus-tours")) return "Bus Tour";
  if (ids.includes("vacation-packages")) return "Group Tour";
  return "";
}

/** Live badge text from Destination names (falls back to stored region). */
export function getTourRegionBadge(
  tour: Pick<TourRecord, "region" | "destinationCategoryIds" | "tourType" | "busTourPackage" | "vacationPackage"> | {
    region: string;
    destinationCategoryIds?: string[];
    tourType?: string;
    busTourPackage?: boolean;
    vacationPackage?: boolean;
  },
  categories: readonly DestinationCategory[] = destinationCategorySeeds,
  lang: "en" | "zh" = "en",
): string {
  const ids =
    Array.isArray(tour.destinationCategoryIds) && tour.destinationCategoryIds.length > 0
      ? uniqueIds(tour.destinationCategoryIds)
      : deriveDestinationCategoryIds({
          region: tour.region,
          tourType: tour.tourType ?? "",
          busTourPackage: tour.busTourPackage ?? false,
          vacationPackage: tour.vacationPackage ?? false,
        });

  if (ids.length > 0) {
    const matched = categories.filter((category) => ids.includes(category.id));
    const regionCategory = matched.find((category) => category.kind === "route");
    if (regionCategory?.titleEn.trim()) return lang === "zh" && regionCategory.titleZh.trim() ? regionCategory.titleZh.trim() : regionCategory.titleEn.trim();
    if (matched[0]?.titleEn.trim()) return lang === "zh" && matched[0].titleZh.trim() ? matched[0].titleZh.trim() : matched[0].titleEn.trim();
  }

  const regionLower = tour.region.trim().toLocaleLowerCase("en");

  const byCurrentTitle = categories.find(
    (category) => category.titleEn.trim().toLocaleLowerCase("en") === regionLower,
  );
  if (byCurrentTitle) return byCurrentTitle.titleEn.trim();

  // Old stored labels (e.g. "Sun Destinations") → current Destination names title
  const seedMatch = destinationCategorySeeds.find(
    (seed) => seed.titleEn.trim().toLocaleLowerCase("en") === regionLower,
  );
  if (seedMatch) {
    const live = categories.find((category) => category.id === seedMatch.id);
    if (live?.titleEn.trim()) return lang === "zh" && live.titleZh.trim() ? live.titleZh.trim() : live.titleEn.trim();
  }

  const aliasId = regionAliasToId[regionLower];
  if (aliasId) {
    const byAlias = categories.find((category) => category.id === aliasId);
    if (byAlias?.titleEn.trim()) return lang === "zh" && byAlias.titleZh.trim() ? byAlias.titleZh.trim() : byAlias.titleEn.trim();
  }

  return tour.region.trim();
}

function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
}
