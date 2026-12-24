import type { TourRecord } from "../types/cms.ts";
import {
  hasTourRegionAssignment,
  resolveTourDestinationCategoryIds,
} from "./tour-destination-categories.ts";
import { normalizeRichText } from "./rich-text-content.ts";
import { isExploreMonthKey } from "./explore-by-month.ts";
import { normalizeTourAddOns } from "./tour-add-ons.ts";
import {
  normalizeAdmissionPriceRows,
  validateAdmissionPriceRows,
} from "./admission-prices.ts";
import {
  normalizeTourDepartureSchedule,
  validateTourDepartureSchedule,
} from "./tour-departures.ts";

export const TOUR_EDITOR_STORAGE_KEY = "midearth-cms.tour-editor.v1";

export type TourEditorStorage = {
  version: 1;
  records: TourRecord[];
};

type RequiredTourField = "title" | "slug" | "region" | "duration";
type TourEditorErrorField = RequiredTourField | "departureSchedule" | "admissionPrices";

export type TourEditorValidation =
  | { ok: true; value: TourRecord }
  | { ok: false; errors: Partial<Record<TourEditorErrorField, string>> };

const stringFields = [
  "slug",
  "code",
  "title",
  "localizedTitle",
  "image",
  "region",
  "subregion",
  "duration",
  "localizedDuration",
  "tourType",
  "localizedTourType",
  "departureCity",
  "localizedDepartureCity",
  "departures",
  "localizedDepartures",
  "highlights",
  "localizedHighlights",
  "description",
  "localizedDescription",
  "admissions",
  "localizedAdmissions",
  "cancellation",
  "localizedCancellation",
  "importantNotice",
  "localizedImportantNotice",
  "included",
  "localizedIncluded",
  "notIncluded",
  "localizedNotIncluded",
  "pdfTitle",
  "localizedPdfTitle",
  "pdfFileName",
  "galleryImages",
  "salePrice",
  "hotSaleDescription",
  "localizedHotSaleDescription",
  "exploreMonth",
  "updatedAt",
] as const satisfies readonly (keyof TourRecord)[];

const booleanFields = [
  "specialOffer",
  "specialDeals",
  "vacationPackage",
  "travelNewsPackage",
  "busTourPackage",
] as const satisfies readonly (keyof TourRecord)[];

const emptyStorage = (): TourEditorStorage => ({ version: 1, records: [] });

export function validateTourEditorRecord(record: TourRecord): TourEditorValidation {
  return validateTourRecord(record, true);
}

export function validateStoredTourRecord(record: TourRecord): TourEditorValidation {
  return validateTourRecord(record, false);
}

function validateTourRecord(
  record: TourRecord,
  requireWhereToGoRegion: boolean,
): TourEditorValidation {
  const departureScheduleError =
    record.departureSchedule === undefined
      ? null
      : validateTourDepartureSchedule(record.departureSchedule);
  const value = trimTourRecord(record);
  const errors: Partial<Record<TourEditorErrorField, string>> = {};
  const admissionPricesError = validateAdmissionPriceRows(record.admissionPrices);

  if (!value.title) errors.title = "Enter an English title";
  if (!value.slug) errors.slug = "Enter a slug";
  if (
    !hasTourRegionAssignment(value) &&
    (requireWhereToGoRegion || !value.region)
  ) {
    errors.region = "Select a region in Where to Go";
  }
  if (!value.duration) errors.duration = "Enter an English duration";
  if (departureScheduleError) errors.departureSchedule = departureScheduleError;
  if (admissionPricesError) errors.admissionPrices = admissionPricesError;

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value };
}

export function parseTourEditorRecord(value: unknown): TourRecord | null {
  if (!isTourRecord(value)) return null;
  const validation = validateStoredTourRecord(value);
  return validation.ok ? validation.value : null;
}

export function parseTourEditorStorage(raw: string | null): TourEditorStorage {
  if (!raw) {
    return emptyStorage();
  }

  try {
    const value: unknown = JSON.parse(raw);

    if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.records)) {
      return emptyStorage();
    }

    if (!value.records.every(isTourRecord)) {
      return emptyStorage();
    }

    return { version: 1, records: value.records };
  } catch {
    return emptyStorage();
  }
}

export function applyTourEditorRecords(
  sourceRecords: TourRecord[],
  savedRecords: TourRecord[],
): TourRecord[] {
  const savedBySlug = new Map(savedRecords.map((record) => [record.slug, record]));

  return sourceRecords.map((source) => savedBySlug.get(source.slug) ?? source);
}

export function buildTourEditorStorage(
  sourceRecords: TourRecord[],
  currentRecords: TourRecord[],
): TourEditorStorage {
  const currentBySlug = new Map(currentRecords.map((record) => [record.slug, record]));

  return {
    version: 1,
    records: sourceRecords.map((source) => {
      const current = currentBySlug.get(source.slug) ?? source;
      return {
        ...current,
        image: current.image.startsWith("blob:") ? source.image : current.image,
        essentials: { ...current.essentials },
        fares: { ...current.fares },
        departureSchedule: current.departureSchedule?.map((departure) => ({ ...departure })),
        admissionPrices: normalizeAdmissionPriceRows(current.admissionPrices),
        addOns: current.addOns?.map((item) => ({ ...item, ticketTypes: item.ticketTypes.map((ticket) => ({ ...ticket })) })),
      };
    }),
  };
}

export function replaceTourEditorRecord(
  records: TourRecord[],
  updatedRecord: TourRecord,
): TourRecord[] {
  return records.map((record) =>
    record.slug === updatedRecord.slug ? updatedRecord : record,
  );
}

function trimTourRecord(record: TourRecord): TourRecord {
  const recordWithoutLegacyRoomPrices = Object.fromEntries(
    Object.entries(record).filter(
      ([key]) => key !== "roomPriceCents" && key !== "roomPrices",
    ),
  ) as TourRecord;
  const essentials = record.essentials ?? {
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
  const fares = record.fares ?? {
    child: "",
    single: "",
    double: "",
    triple: "",
    quad: "",
  };

  const exploreMonth = isExploreMonthKey(record.exploreMonth)
    ? record.exploreMonth
    : "";

  return {
    ...recordWithoutLegacyRoomPrices,
    displayOrder:
      Number.isInteger(record.displayOrder) && (record.displayOrder ?? -1) >= 0
        ? record.displayOrder
        : undefined,
    slug: safeTrim(record.slug),
    code: safeTrim(record.code),
    title: safeTrim(record.title),
    localizedTitle: safeTrim(record.localizedTitle),
    image: safeTrim(record.image),
    region: safeTrim(record.region),
    subregion: safeTrim(record.subregion),
    duration: safeTrim(record.duration),
    localizedDuration: safeTrim(record.localizedDuration),
    tourType: safeTrim(record.tourType),
    localizedTourType: safeTrim(record.localizedTourType),
    departureCity: safeTrim(record.departureCity),
    localizedDepartureCity: safeTrim(record.localizedDepartureCity),
    departures: safeTrim(record.departures),
    localizedDepartures: safeTrim(record.localizedDepartures),
    ...(record.departureSchedule === undefined
      ? {}
      : {
          departureSchedule: normalizeTourDepartureSchedule(record.departureSchedule),
          departures: "",
          localizedDepartures: "",
        }),
    highlights: safeTrim(record.highlights),
    localizedHighlights: safeTrim(record.localizedHighlights),
    description: normalizeRichText(record.description ?? ""),
    localizedDescription: normalizeRichText(record.localizedDescription ?? ""),
    admissions: safeTrim(record.admissions),
    localizedAdmissions: safeTrim(record.localizedAdmissions),
    admissionPrices: normalizeAdmissionPriceRows(record.admissionPrices),
    cancellation: safeTrim(record.cancellation),
    localizedCancellation: safeTrim(record.localizedCancellation),
    importantNotice: safeTrim(record.importantNotice),
    localizedImportantNotice: safeTrim(record.localizedImportantNotice),
    included: safeTrim(record.included),
    localizedIncluded: safeTrim(record.localizedIncluded),
    notIncluded: safeTrim(record.notIncluded),
    localizedNotIncluded: safeTrim(record.localizedNotIncluded),
    essentials: {
      departureTime: safeTrim(essentials.departureTime),
      departureDateText: safeTrim(essentials.departureDateText),
      localizedDepartureDateText: safeTrim(essentials.localizedDepartureDateText),
      meetingPlace: safeTrim(essentials.meetingPlace),
      localizedMeetingPlace: safeTrim(essentials.localizedMeetingPlace),
      hotels: safeTrim(essentials.hotels),
      localizedHotels: safeTrim(essentials.localizedHotels),
      escortedCoach: safeTrim(essentials.escortedCoach),
      localizedEscortedCoach: safeTrim(essentials.localizedEscortedCoach),
    },
    fares: {
      child: safeTrim(fares.child),
      single: safeTrim(fares.single),
      double: safeTrim(fares.double),
      triple: safeTrim(fares.triple),
      quad: safeTrim(fares.quad),
    },
    hideRoomSelection: record.hideRoomSelection ?? false,
    addOns: normalizeTourAddOns(record.addOns),
    pdfTitle: safeTrim(record.pdfTitle),
    localizedPdfTitle: safeTrim(record.localizedPdfTitle),
    pdfFileName: safeTrim(record.pdfFileName),
    galleryImages: safeTrim(record.galleryImages),
    salePrice: safeTrim(record.salePrice),
    hotSaleDescription: safeTrim(record.hotSaleDescription),
    localizedHotSaleDescription: safeTrim(record.localizedHotSaleDescription),
    exploreMonth,
    travelNewsPackage: Boolean(exploreMonth),
    destinationCategoryIds: resolveTourDestinationCategoryIds(record),
    updatedAt: safeTrim(record.updatedAt),
  };
}

function safeTrim(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

function isTourRecord(value: unknown): value is TourRecord {
  if (!isRecord(value)) {
    return false;
  }

  if (!stringFields.every((field) => {
    if (
      field === "galleryImages" ||
      field === "salePrice" ||
      field === "hotSaleDescription" ||
      field === "localizedHotSaleDescription" ||
      field === "exploreMonth"
    ) {
      return value[field] === undefined || typeof value[field] === "string";
    }
    return typeof value[field] === "string";
  })) {
    return false;
  }

  if (!booleanFields.every((field) => typeof value[field] === "boolean")) {
    return false;
  }

  return (
    (value.status === "published" ||
      value.status === "draft" ||
      value.status === "unpublished") &&
    (value.displayOrder === undefined ||
      (typeof value.displayOrder === "number" &&
        Number.isInteger(value.displayOrder) &&
        value.displayOrder >= 0)) &&
    isFareFields(value.fares) &&
    (value.hideRoomSelection === undefined || typeof value.hideRoomSelection === "boolean") &&
    (value.addOns === undefined || Array.isArray(value.addOns)) &&
    (value.admissionPrices === undefined || validateAdmissionPriceRows(value.admissionPrices) === null) &&
    (value.departureSchedule === undefined || validateTourDepartureSchedule(value.departureSchedule) === null) &&
    isEssentialFields(value.essentials) &&
    Array.isArray(value.destinationCategoryIds) &&
    value.destinationCategoryIds.every((entry) => typeof entry === "string")
  );
}

function isEssentialFields(value: unknown): value is TourRecord["essentials"] {
  if (!isRecord(value)) {
    return false;
  }

  const requiredFields = [
    "departureTime",
    "meetingPlace",
    "localizedMeetingPlace",
    "hotels",
    "localizedHotels",
    "escortedCoach",
    "localizedEscortedCoach",
  ];
  const optionalFields = ["departureDateText", "localizedDepartureDateText"];

  return requiredFields.every((field) => typeof value[field] === "string") &&
    optionalFields.every(
      (field) => value[field] === undefined || typeof value[field] === "string",
    );
}

function isFareFields(value: unknown): value is TourRecord["fares"] {
  if (!isRecord(value)) {
    return false;
  }

  return ["child", "single", "double", "triple", "quad"].every(
    (field) => typeof value[field] === "string",
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
