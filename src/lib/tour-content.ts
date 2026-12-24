import { tourSeeds } from "../data/cms-seed.ts";
import { tours, type Tour, type TourFare, type TourPolicy } from "../data/tours.ts";
import type { ContentStatus, TourRecord } from "../types/cms.ts";
import { parseItineraryFromRichText, hasDayByDayHeading } from "./tour-itinerary-parser.ts";
import { normalizeRichText, richTextToPlainText } from "./rich-text-content.ts";
import { resolveTourDestinationCategoryIds } from "./tour-destination-categories.ts";
import { validateStoredTourRecord } from "./tour-editor-state.ts";
import { orderTourRecords } from "./tour-order.ts";
import { normalizeTourAddOns } from "./tour-add-ons.ts";
import { normalizeAdmissionPriceRows } from "./admission-prices.ts";
import { normalizeTourDepartureSchedule, parseLegacyTourDepartures } from "./tour-departures.ts";

export type TourRow = {
  slug: string;
  status: ContentStatus;
  data: TourRecord;
  updated_at: string;
};

const emptyFareFields: TourRecord["fares"] = {
  child: "",
  single: "",
  double: "",
  triple: "",
  quad: "",
};

const emptyEssentialFields: TourRecord["essentials"] = {
  departureTime: "",
  departureDateText: "",
  localizedDepartureDateText: "",
  meetingPlace: "",
  localizedMeetingPlace: "",
  hotels: "",
  localizedHotels: "",
  escortedCoach: "",
  localizedEscortedCoach: "",
};

const emptyTourDetailFields = {
  departureCity: "",
  localizedDepartureCity: "",
  localizedTourType: "",
  admissions: "",
  localizedAdmissions: "",
  admissionPrices: [],
  cancellation: "",
  localizedCancellation: "",
  importantNotice: "",
  localizedImportantNotice: "",
  included: "",
  localizedIncluded: "",
  notIncluded: "",
  localizedNotIncluded: "",
  galleryImages: "",
  salePrice: "",
  hotSaleDescription: "",
  localizedHotSaleDescription: "",
  exploreMonth: "",
};

export function toTourRow(record: TourRecord): TourRow {
  return {
    slug: record.slug,
    status: record.status,
    data: record,
    updated_at: record.updatedAt,
  };
}

export function mergeTourRows(rows: readonly TourRow[]): TourRecord[] {
  const rowsBySlug = new Map(rows.map((row) => [row.slug, row]));
  const merged = tourSeeds.map((seed) => {
    const row = rowsBySlug.get(seed.slug);
    rowsBySlug.delete(seed.slug);
    return row
      ? normalizeStoredTour(row, seed) ?? cloneTourRecord(seed)
      : cloneTourRecord(seed);
  });

  for (const row of rowsBySlug.values()) {
    const normalized = normalizeStoredTour(row);
    if (normalized) {
      merged.push(normalized);
    }
  }

  return orderTourRecords(merged);
}

export function isItineraryDescription(text: string): boolean {
  return hasDayByDayHeading(text);
}

function resolvePublicDescription(
  record: TourRecord,
  base: Tour | undefined,
  seed: TourRecord | undefined,
): string {
  const plain = richTextToPlainText(record.description);

  if (isItineraryDescription(plain)) {
    return "";
  }

  const descriptionChanged = seed ? record.description !== seed.description : true;
  if (descriptionChanged) {
    return plain || base?.description || "";
  }

  return base?.description ?? plain;
}

function resolvePublicDescriptionHtml(
  record: TourRecord,
  base: Tour | undefined,
  seed: TourRecord | undefined,
): string {
  const plain = richTextToPlainText(record.description);

  if (isItineraryDescription(plain)) {
    return "";
  }

  const descriptionChanged = seed ? record.description !== seed.description : true;
  if (descriptionChanged || !base?.description) {
    return normalizeRichText(record.description);
  }

  return normalizeRichText(base.description);
}

export function resolvePdfUrl(fileName: string): string | undefined {
  const trimmed = fileName.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return `/pdfs/${encodeURIComponent(trimmed)}`;
}

export function mapPublishedTourRecords(records: readonly TourRecord[]): Tour[] {
  return orderTourRecords(records)
    .filter((record) => record.status === "published")
    .map(mapTourRecordToPublicTour);
}

export function mapTourRecordToPublicTour(record: TourRecord): Tour {
  const base = tours.find((tour) => tour.slug === record.slug);
  const seed = tourSeeds.find((tour) => tour.slug === record.slug);
  const description = resolvePublicDescription(record, base, seed);
  const descriptionHtml = resolvePublicDescriptionHtml(record, base, seed);
  const highlights = splitList(record.highlights);
  const localizedHighlights = splitList(record.localizedHighlights);
  const departures = splitDepartureEntries(record.departures);
  const localizedDepartures = splitDepartureEntries(record.localizedDepartures);
  const departureSchedule =
    record.departureSchedule === undefined
      ? parseLegacyTourDepartures(record.departures, record.localizedDepartures)
      : normalizeTourDepartureSchedule(record.departureSchedule);
  const included = splitList(record.included);
  const localizedIncluded = splitList(record.localizedIncluded);
  const notIncluded = splitList(record.notIncluded);
  const localizedNotIncluded = splitList(record.localizedNotIncluded);
  const policies = mapPolicies(record);
  const fares = mapFares(record);
  const importedItinerary = parseItineraryFromRichText(record.description);
  const localizedItinerary = parseItineraryFromRichText(record.localizedDescription);
  const itinerary =
    importedItinerary.length > 0
      ? importedItinerary
      : base?.itinerary && base.itinerary.length > 0
        ? base.itinerary
        : [];
  const galleryUrls = record.galleryImages
    .split(/\r?\n/)
    .map((url) => url.trim())
    .filter(Boolean);
  const gallery =
    galleryUrls.length > 0
      ? [
          record.image,
          ...galleryUrls.filter((url) => url !== record.image),
        ].filter((url, index, all) => all.indexOf(url) === index)
      : base?.gallery?.length
        ? [
            record.image,
            ...base.gallery.filter(
              (image) => image !== base.image && image !== record.image,
            ),
          ]
        : [record.image];

  return {
    ...base,
    slug: record.slug,
    code: record.code || undefined,
    title: record.title,
    pageTitle: record.title,
    localizedTitle: record.localizedTitle.trim() || undefined,
    region: record.region,
    subregion: record.subregion.trim() || undefined,
    duration: record.duration,
    localizedDuration: record.localizedDuration.trim() || undefined,
    description,
    descriptionHtml: descriptionHtml || undefined,
    localizedDescription:
      richTextToPlainText(record.localizedDescription).trim() || undefined,
    localizedDescriptionHtml:
      normalizeRichText(record.localizedDescription).trim() || undefined,
    image: record.image,
    tags: highlights.length > 0 ? highlights : base?.tags ?? [],
    tourType: record.tourType,
    localizedTourType: record.localizedTourType.trim() || undefined,
    departureCity: record.departureCity || undefined,
    localizedDepartureCity: record.localizedDepartureCity.trim() || undefined,
    departures: departures.length > 0 ? departures : undefined,
    localizedDepartures:
      localizedDepartures.length > 0 ? localizedDepartures : undefined,
    departureSchedule,
    highlights: highlights.length > 0 ? highlights : undefined,
    localizedHighlights:
      localizedHighlights.length > 0 ? localizedHighlights : undefined,
    itinerary: itinerary.length > 0 ? itinerary : undefined,
    localizedItinerary:
      localizedItinerary.length > 0 ? localizedItinerary : undefined,
    essentials: {
      departureTime: record.essentials.departureTime,
      ...(record.essentials.departureDateText?.trim()
        ? { departureDateText: record.essentials.departureDateText.trim() }
        : {}),
      ...(record.essentials.localizedDepartureDateText?.trim()
        ? {
            localizedDepartureDateText:
              record.essentials.localizedDepartureDateText.trim(),
          }
        : {}),
      meetingPlace: record.essentials.meetingPlace,
      ...(record.essentials.localizedMeetingPlace.trim()
        ? { localizedMeetingPlace: record.essentials.localizedMeetingPlace.trim() }
        : {}),
      hotels: record.essentials.hotels,
      ...(record.essentials.localizedHotels.trim()
        ? { localizedHotels: record.essentials.localizedHotels.trim() }
        : {}),
      escortedCoach: record.essentials.escortedCoach,
      ...(record.essentials.localizedEscortedCoach.trim()
        ? {
            localizedEscortedCoach:
              record.essentials.localizedEscortedCoach.trim(),
          }
        : {}),
    },
    policies: policies.length > 0 ? policies : undefined,
    admissionPrices:
      record.admissionPrices.length > 0
        ? normalizeAdmissionPriceRows(record.admissionPrices)
        : undefined,
    included,
    localizedIncluded:
      localizedIncluded.length > 0 ? localizedIncluded : undefined,
    notIncluded,
    localizedNotIncluded:
      localizedNotIncluded.length > 0 ? localizedNotIncluded : undefined,
    fares: fares.length > 0 ? fares : undefined,
    hideRoomSelection: record.hideRoomSelection ?? false,
    addOns: record.addOns?.length ? record.addOns : base?.addOns,
    featured: record.specialOffer,
    hotSale: record.specialDeals,
    hotSalePrice: record.salePrice,
    hotSaleDescription: record.hotSaleDescription,
    localizedHotSaleDescription: record.localizedHotSaleDescription,
    busTourPackage: record.busTourPackage,
    vacationPackage: record.vacationPackage,
    destinationCategoryIds: resolveTourDestinationCategoryIds(record),
    gallery,
    pdfTitle: record.pdfTitle.trim() || undefined,
    localizedPdfTitle: record.localizedPdfTitle.trim() || undefined,
    pdfUrl: resolvePdfUrl(record.pdfFileName),
  };
}

export function normalizeStoredTour(
  row: TourRow,
  fallback?: TourRecord,
): TourRecord | null {
  const storedData = row.data as Partial<TourRecord>;
  const candidate = {
    ...emptyTourDetailFields,
    ...(fallback ?? {}),
    ...storedData,
    slug: row.slug,
    status: row.status,
    updatedAt: row.updated_at,
    hideRoomSelection: storedData.hideRoomSelection ?? fallback?.hideRoomSelection ?? false,
    fares: { ...emptyFareFields, ...fallback?.fares, ...storedData.fares },
    addOns: normalizeTourAddOns(storedData.addOns ?? fallback?.addOns ?? []),
    admissionPrices: normalizeAdmissionPriceRows(
      storedData.admissionPrices ?? fallback?.admissionPrices ?? [],
    ),
    essentials: {
      ...emptyEssentialFields,
      ...fallback?.essentials,
      ...storedData.essentials,
    },
  } as TourRecord;
  if (!Object.hasOwn(storedData, "departureSchedule")) {
    delete candidate.departureSchedule;
  }
  const validation = validateStoredTourRecord(candidate);
  return validation.ok ? validation.value : fallback ? cloneTourRecord(fallback) : null;
}

function cloneTourRecord(record: TourRecord): TourRecord {
  return {
    ...record,
    essentials: { ...record.essentials },
    fares: { ...record.fares },
    departureSchedule: record.departureSchedule?.map((departure) => ({ ...departure })),
    admissionPrices: normalizeAdmissionPriceRows(record.admissionPrices),
    addOns: normalizeTourAddOns(record.addOns),
  };
}

function splitList(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

const LEGACY_DEPARTURE_COMMA_SEPARATOR = /,\s*(?=(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}\b)/iu;

function splitDepartureEntries(value: string): string[] {
  return value
    .split(/\r\n?|\n/u)
    .flatMap((line) => line.split(LEGACY_DEPARTURE_COMMA_SEPARATOR))
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function mapPolicies(record: TourRecord): TourPolicy[] {
  const policies: Array<TourPolicy & { localizedContent?: string }> = [
    withLocalizedPolicy({
      title: "Admissions",
      content: record.admissions,
      icon: "ticket",
    }, record.localizedAdmissions),
    withLocalizedPolicy({
      title: "Cancellation",
      content: record.cancellation,
      icon: "shield",
    }, record.localizedCancellation),
    withLocalizedPolicy({
      title: "Important notice",
      content: record.importantNotice,
      icon: "info",
      wide: true,
    }, record.localizedImportantNotice),
  ];

  return policies.filter((policy) => Boolean(policy.content.trim()));
}

function withLocalizedPolicy(
  policy: TourPolicy,
  localizedContent: string,
): TourPolicy {
  return localizedContent.trim()
    ? { ...policy, localizedContent: localizedContent.trim() }
    : policy;
}

function mapFares(record: TourRecord): TourFare[] {
  const values: Array<[string, string]> = [
    ["Quad", record.fares.quad],
    ["Triple", record.fares.triple],
    ["Double", record.fares.double],
    ["Single", record.fares.single],
    ["Child", record.fares.child],
  ];

  return values
    .filter((entry): entry is [string, string] => Boolean(entry[1].trim()))
    .map(([label, price]) => ({ label, price: price.trim() }));
}
