import {
  destinationsByMonth,
  type MonthDestination,
  type MonthEntry,
} from "../data/destinations-by-month.ts";
import type { Tour } from "../data/tours.ts";
import { getTourPublicHref } from "./tour-content-audit.ts";

export const EXPLORE_MONTHS_DATA_KEY = "monthsData";

export const EXPLORE_MONTH_KEYS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export type ExploreMonthKey = (typeof EXPLORE_MONTH_KEYS)[number];

export const EXPLORE_MONTH_LABELS: Record<ExploreMonthKey, string> = {
  Jan: "January",
  Feb: "February",
  Mar: "March",
  Apr: "April",
  May: "May",
  Jun: "June",
  Jul: "July",
  Aug: "August",
  Sep: "September",
  Oct: "October",
  Nov: "November",
  Dec: "December",
};

const EXPLORE_MONTH_LABELS_ZH: Record<ExploreMonthKey, string> = {
  Jan: "一月",
  Feb: "二月",
  Mar: "三月",
  Apr: "四月",
  May: "五月",
  Jun: "六月",
  Jul: "七月",
  Aug: "八月",
  Sep: "九月",
  Oct: "十月",
  Nov: "十一月",
  Dec: "十二月",
};

export type ExploreTourLookup = Tour;

type ParseMonthEntriesOptions = {
  completeMonths?: boolean;
};

export function serializeMonthEntries(entries: MonthEntry[]): string {
  return JSON.stringify(entries);
}

export function parseMonthEntries(
  value: unknown,
  options: ParseMonthEntriesOptions = {},
): MonthEntry[] {
  if (typeof value !== "string" || !value.trim()) {
    return cloneMonths(destinationsByMonth);
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return cloneMonths(destinationsByMonth);
    }

    const months = parsed
      .map(normalizeMonthEntry)
      .filter((entry): entry is MonthEntry => Boolean(entry));

    if (months.length === 0) return cloneMonths(destinationsByMonth);

    return options.completeMonths ? fillMissingMonths(months) : months;
  } catch {
    return cloneMonths(destinationsByMonth);
  }
}

function fillMissingMonths(entries: MonthEntry[]): MonthEntry[] {
  const byMonth = new Map(entries.map((entry) => [entry.month, entry]));

  return destinationsByMonth.map((fallback) =>
    byMonth.get(fallback.month) ?? {
      month: fallback.month,
      label: fallback.label,
      destinations: [],
    },
  );
}

export function getExploreByMonthEntries(content: Record<string, unknown>): MonthEntry[] {
  return parseMonthEntries(content[EXPLORE_MONTHS_DATA_KEY]);
}

/**
 * Builds the virtual All-month panel from entries that have already been
 * resolved and filtered by the caller. The first matching tour stays in the
 * current month order, and returned cards cannot mutate the source content.
 */
export function combineExploreMonthDestinations(
  entries: readonly MonthEntry[],
): MonthDestination[] {
  const seen = new Set<string>();
  const destinations: MonthDestination[] = [];

  for (const entry of entries) {
    for (const destination of entry.destinations) {
      const key = getExploreDestinationKey(destination);
      if (seen.has(key)) continue;

      seen.add(key);
      destinations.push({ ...destination });
    }
  }

  return destinations;
}

function getExploreDestinationKey(destination: MonthDestination): string {
  const tourSlug = destination.tourSlug?.trim();
  if (tourSlug) return `tour:${tourSlug}`;

  const id = destination.id?.trim();
  if (id) return `id:${id}`;

  return `destination:${destination.name.trim()}:${destination.href?.trim() ?? ""}`;
}

export function isExploreMonthKey(value: unknown): value is ExploreMonthKey {
  return typeof value === "string" && EXPLORE_MONTH_KEYS.includes(
    value as ExploreMonthKey,
  );
}

export function getExploreMonthTabLabel(month: string, lang: "en" | "zh"): string {
  if (!isExploreMonthKey(month)) return month;
  return lang === "zh" ? EXPLORE_MONTH_LABELS_ZH[month] : month;
}

export function findExploreMonthForTour(
  entries: readonly MonthEntry[],
  tourSlug: string,
): ExploreMonthKey | "" {
  const normalizedSlug = tourSlug.trim();
  if (!normalizedSlug) return "";

  for (const entry of entries) {
    if (
      isExploreMonthKey(entry.month) &&
      entry.destinations.some(
        (destination) => destination.tourSlug?.trim() === normalizedSlug,
      )
    ) {
      return entry.month;
    }
  }

  return "";
}

export function assignTourToExploreMonth(
  entries: readonly MonthEntry[],
  tourSlug: string,
  month: ExploreMonthKey | "",
): MonthEntry[] {
  const normalizedSlug = tourSlug.trim();
  const completeEntries = fillMissingMonths(cloneMonths([...entries]));
  if (!normalizedSlug) return completeEntries;

  const currentMonth = findExploreMonthForTour(completeEntries, normalizedSlug);
  if (currentMonth === month) return completeEntries;

  const withoutTour = completeEntries.map((entry) => ({
    ...entry,
    destinations: entry.destinations.filter(
      (destination) => destination.tourSlug?.trim() !== normalizedSlug,
    ),
  }));

  if (!month) return withoutTour;

  return withoutTour.map((entry) =>
    entry.month === month
      ? {
          ...entry,
          destinations: [
            ...entry.destinations,
            {
              ...createEmptyDestination(),
              tourSlug: normalizedSlug,
            },
          ],
        }
      : entry,
  );
}

export function selectTourForExploreDestination(
  entries: readonly MonthEntry[],
  monthKey: string,
  destinationId: string,
  tourSlug: string,
): MonthEntry[] {
  const normalizedSlug = tourSlug.trim();

  return cloneMonths([...entries]).map((entry) => ({
    ...entry,
    destinations: entry.destinations.flatMap((destination) => {
      const isTarget =
        entry.month === monthKey && destination.id === destinationId;
      if (isTarget) {
        if (destination.tourSlug?.trim() === normalizedSlug) {
          return [destination];
        }
        return [
          {
            ...destination,
            tourSlug: normalizedSlug,
            name: "",
            region: "",
            tag: "",
            desc: "",
            localizedDesc: "",
            image: "",
            href: "",
          },
        ];
      }

      if (
        normalizedSlug &&
        destination.tourSlug?.trim() === normalizedSlug
      ) {
        return [];
      }

      return [destination];
    }),
  }));
}

export function createEmptyDestination(): MonthDestination {
  return {
    id: createDestinationId(),
    tourSlug: "",
    desc: "",
    localizedDesc: "",
    name: "",
    region: "",
    tag: "",
    image: "",
    href: "",
  };
}

/** Fill card fields from Tour Library when a tourSlug is set; keep legacy rows as-is. */
export function resolveExploreByMonthEntries(
  entries: MonthEntry[],
  tours: readonly ExploreTourLookup[],
  contactHref = "",
  options: { requireTourMatch?: boolean } = {},
): MonthEntry[] {
  const bySlug = new Map(tours.map((tour) => [tour.slug, tour]));

  return entries.map((month) => ({
    ...month,
    destinations: month.destinations.flatMap((dest) => {
      const slug = dest.tourSlug?.trim();
      if (!slug) {
        if (options.requireTourMatch) return [];
        return dest.name?.trim() ? [dest] : [];
      }

      const tour = bySlug.get(slug);
      if (!tour) return [];

      return [
        {
          id: dest.id,
          tourSlug: slug,
          name: tour.title,
          region: tour.region,
          tag: tour.tourType,
          desc: dest.desc,
          localizedDesc: dest.localizedDesc,
          image: tour.image || "/hero/hero-coast.jpg",
          href: getTourPublicHref(tour, contactHref),
        },
      ];
    }),
  }));
}

function createDestinationId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `dest-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeMonthEntry(value: unknown): MonthEntry | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const entry = value as Partial<MonthEntry>;
  if (typeof entry.month !== "string" || typeof entry.label !== "string") return null;

  const destinations = Array.isArray(entry.destinations)
    ? entry.destinations
        .map(normalizeDestination)
        .filter((dest): dest is MonthDestination => Boolean(dest))
    : [];

  return {
    month: entry.month,
    label: entry.label,
    destinations,
  };
}

function normalizeDestination(value: unknown): MonthDestination | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const dest = value as Partial<MonthDestination> & { href?: string };
  const desc = typeof dest.desc === "string" ? dest.desc : "";
  const localizedDesc =
    typeof dest.localizedDesc === "string" ? dest.localizedDesc : "";
  const name = typeof dest.name === "string" ? dest.name : "";
  const href = typeof dest.href === "string" ? dest.href : "";
  const tourSlug =
    typeof dest.tourSlug === "string" && dest.tourSlug.trim()
      ? dest.tourSlug.trim()
      : extractTourSlugFromHref(href);

  if (!tourSlug && !name.trim()) return null;

  return {
    id:
      typeof dest.id === "string" && dest.id.trim()
        ? dest.id.trim()
        : createDestinationId(),
    tourSlug,
    name,
    region: typeof dest.region === "string" ? dest.region : "",
    tag: typeof dest.tag === "string" ? dest.tag : "",
    desc,
    localizedDesc,
    image: typeof dest.image === "string" ? dest.image : "",
    href,
  };
}

function extractTourSlugFromHref(href: string): string {
  const match = href.trim().match(/^\/tours\/([^/?#]+)/);
  return match?.[1] ?? "";
}

function cloneMonths(entries: MonthEntry[]): MonthEntry[] {
  return entries.map((entry) => ({
    ...entry,
    destinations: entry.destinations.map((dest) => ({
      ...dest,
      id: dest.id?.trim() || createDestinationId(),
      tourSlug: dest.tourSlug?.trim() || extractTourSlugFromHref(dest.href ?? ""),
    })),
  }));
}
