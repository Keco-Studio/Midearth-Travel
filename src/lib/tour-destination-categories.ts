import {
  destinationCategorySeeds,
  type DestinationCategory,
} from "./destination-categories.ts";
import type { TourRecord } from "../types/cms.ts";

export const TOUR_CATEGORY_TYPE_OPTIONS = [
  "Bus Tour",
  "Vacation Package",
  "Caribbean",
  "Region",
] as const;

export type TourCategoryType = (typeof TOUR_CATEGORY_TYPE_OPTIONS)[number];

const BUS_TOURS_CATEGORY_ID = "bus-tours";
const VACATION_PACKAGES_CATEGORY_ID = "vacation-packages";
const CARIBBEAN_CATEGORY_ID = "sun-destinations";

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
    tourType: getTourCategoryType({ ...record, destinationCategoryIds: ids }, categories),
    busTourPackage: ids.includes(BUS_TOURS_CATEGORY_ID),
    vacationPackage: ids.includes(VACATION_PACKAGES_CATEGORY_ID),
    region: regionCategory?.titleEn ?? selected[0]?.titleEn ?? record.region,
  };
}

export function getTourCategoryType(
  record: Pick<TourRecord, "destinationCategoryIds" | "tourType">,
  categories: readonly DestinationCategory[] = destinationCategorySeeds,
): TourCategoryType {
  const ids = uniqueIds(record.destinationCategoryIds ?? []);
  if (ids.includes(BUS_TOURS_CATEGORY_ID)) return "Bus Tour";
  if (ids.includes(VACATION_PACKAGES_CATEGORY_ID)) return "Vacation Package";
  if (ids.includes(CARIBBEAN_CATEGORY_ID)) return "Caribbean";
  if (categories.some((category) => category.kind === "route" && ids.includes(category.id))) {
    return "Region";
  }

  const storedType = record.tourType.trim().toLocaleLowerCase("en");
  if (storedType === "bus tour") return "Bus Tour";
  if (storedType === "vacation package" || storedType === "group tour") {
    return "Vacation Package";
  }
  if (storedType === "caribbean" || storedType === "sun destinations") return "Caribbean";
  return "Region";
}

export function applyTourCategoryType(
  record: TourRecord,
  type: TourCategoryType,
  categories: readonly DestinationCategory[] = destinationCategorySeeds,
): TourRecord {
  const routeIds = new Set(
    categories
      .filter((category) => category.kind === "route")
      .map((category) => category.id),
  );
  const retainedIds = uniqueIds(record.destinationCategoryIds ?? []).filter(
    (id) =>
      id !== BUS_TOURS_CATEGORY_ID &&
      id !== VACATION_PACKAGES_CATEGORY_ID &&
      id !== CARIBBEAN_CATEGORY_ID,
  );

  let destinationCategoryIds: string[];
  if (type === "Bus Tour") {
    destinationCategoryIds = [...retainedIds, BUS_TOURS_CATEGORY_ID];
  } else if (type === "Vacation Package") {
    destinationCategoryIds = [...retainedIds, VACATION_PACKAGES_CATEGORY_ID];
  } else if (type === "Caribbean") {
    destinationCategoryIds = [
      ...retainedIds.filter((id) => !routeIds.has(id)),
      CARIBBEAN_CATEGORY_ID,
    ];
  } else {
    destinationCategoryIds = retainedIds;
  }

  if (!hasTourRegionAssignment({ destinationCategoryIds }, categories)) {
    throw new Error("Select a region in tour details first");
  }

  return applyDestinationCategoryAssignments(
    { ...record, tourType: type, destinationCategoryIds },
    categories,
  );
}

export function hasTourRegionAssignment(
  record: Pick<TourRecord, "destinationCategoryIds">,
  categories: readonly DestinationCategory[] = destinationCategorySeeds,
): boolean {
  const ids = new Set(uniqueIds(record.destinationCategoryIds ?? []));
  return categories.some((category) => category.kind === "route" && ids.has(category.id));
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
