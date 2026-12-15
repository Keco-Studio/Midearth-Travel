import {
  TOUR_DEPARTURE_STATUSES,
  type TourDeparture,
  type TourDepartureStatus,
} from "../types/tour-departure.ts";

type TourLanguage = "en" | "zh";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ENGLISH_COMPLETE_DATE = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})\b/giu;
const CHINESE_COMPLETE_DATE = /(?<!\d)(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日(?!\d)/gu;
const ENGLISH_DATE_FRAGMENT = /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}\b/iu;
const CHINESE_DATE_FRAGMENT = /(?:(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*)?\d{1,2}\s*日/u;
const LEGACY_DATE_RANGE = /(?:-|–|—|\bto\b|至|到)\s*(?:(?:January|February|March|April|May|June|July|August|September|October|November|December)\b|\d{1,4}(?:\s*(?:年|月|日)|\b))/iu;
const SOLD_OUT_PATTERN = /\bsold\s*out\b|售罄/iu;
const monthNumbers = new Map([
  ["january", 1], ["february", 2], ["march", 3], ["april", 4],
  ["may", 5], ["june", 6], ["july", 7], ["august", 8],
  ["september", 9], ["october", 10], ["november", 11], ["december", 12],
]);

const statusLabels = {
  accepting: { en: "Accepting bookings", zh: "接受预订" },
  soldOut: { en: "Sold out", zh: "已售罄" },
  upcoming: { en: "Coming soon", zh: "即将推出" },
  inquiry: { en: "Inquiries welcome", zh: "接受咨询" },
} as const;

export function createTourDeparture(id: string, date = ""): TourDeparture {
  return { id, date, status: "accepting", statusVisible: true, remainingSeats: 10 };
}

export function normalizeTourDepartureSchedule(value: unknown): TourDeparture[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(isTourDeparture)
    .map((departure) => ({ ...departure }))
    .sort((left, right) => left.date.localeCompare(right.date));
}

export function validateTourDepartureSchedule(value: unknown): string | null {
  if (!Array.isArray(value)) return "Departure schedule must be a list.";

  const ids = new Set<string>();
  const dates = new Set<string>();
  for (const departure of value) {
    if (!isRecord(departure) || typeof departure.id !== "string" || !departure.id.trim()) {
      return "Each departure requires an identifier.";
    }
    if (ids.has(departure.id)) return "Each departure requires a unique identifier.";
    ids.add(departure.id);
    const dateParts = typeof departure.date === "string"
      ? getUtcDateParts(departure.date)
      : null;
    if (!dateParts) {
      return "Each departure requires a valid complete date.";
    }
    const normalizedDate = toIsoDate(dateParts.year, dateParts.month, dateParts.day) as string;
    if (dates.has(normalizedDate)) {
      return `Duplicate departure date ${normalizedDate}. Remove the duplicate row or choose a different date.`;
    }
    dates.add(normalizedDate);
    if (!isTourDepartureStatus(departure.status)) return "Each departure requires a valid status.";
    if (typeof departure.statusVisible !== "boolean") return "Each departure requires status visibility.";
    if (
      departure.status === "limited" &&
      (!Number.isInteger(departure.remainingSeats) || (departure.remainingSeats as number) < 0)
    ) {
      return "Limited departures require a non-negative remaining seats count.";
    }
    if (
      departure.remainingSeats !== undefined &&
      (!Number.isInteger(departure.remainingSeats) || (departure.remainingSeats as number) < 0)
    ) {
      return "Remaining seats must be a non-negative integer.";
    }
  }

  return null;
}

export function parseLegacyTourDepartures(english: string, chinese: string): TourDeparture[] {
  const englishDepartures = parseEnglishLegacyDates(english);
  const chineseDepartures = parseChineseLegacyDates(chinese);
  if (englishDepartures === null || chineseDepartures === null) return [];

  const departures = [
    ...englishDepartures,
    ...chineseDepartures,
  ];
  const byDate = new Map<string, TourDeparture>();

  for (const departure of departures) {
    const existing = byDate.get(departure.date);
    if (!existing || departure.status === "soldOut") byDate.set(departure.date, departure);
  }

  return normalizeTourDepartureSchedule([...byDate.values()]);
}

export function formatTourDepartureDate(date: string, lang: TourLanguage): string {
  const parts = getUtcDateParts(date);
  if (!parts) return "";
  const utcDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (lang === "zh") return `${parts.year} 年 ${parts.month} 月 ${parts.day} 日`;

  return new Intl.DateTimeFormat("en-CA", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

export function getTourDepartureStatusLabel(departure: TourDeparture, lang: TourLanguage): string {
  if (departure.status === "limited") {
    const seats = departure.remainingSeats ?? 10;
    return lang === "zh" ? `仅剩 ${seats} 席` : `Only ${seats} seats left`;
  }
  return statusLabels[departure.status][lang];
}

export function isTourDepartureBookable(departure: TourDeparture): boolean {
  return departure.status === "accepting" || departure.status === "limited";
}

export function isTourDepartureInquiry(departure: TourDeparture): boolean {
  return departure.status === "inquiry";
}

function parseEnglishLegacyDates(value: string): TourDeparture[] | null {
  return parseLegacyEntries(value, (entry) => {
    const matches = [...entry.matchAll(ENGLISH_COMPLETE_DATE)];
    if (matches.length !== 1) return null;

    const match = matches[0];
    if (LEGACY_DATE_RANGE.test(entry) || hasAdditionalDateFragment(entry, match)) return null;
    const month = monthNumbers.get(match[1].toLocaleLowerCase("en"));
    const date = month ? toIsoDate(Number(match[3]), month, Number(match[2])) : null;
    return date ? legacyDeparture(date, entry) : null;
  });
}

function parseChineseLegacyDates(value: string): TourDeparture[] | null {
  return parseLegacyEntries(value, (entry) => {
    const matches = [...entry.matchAll(CHINESE_COMPLETE_DATE)];
    if (matches.length !== 1) return null;

    const match = matches[0];
    if (LEGACY_DATE_RANGE.test(entry) || hasAdditionalDateFragment(entry, match)) return null;
    const date = toIsoDate(Number(match[1]), Number(match[2]), Number(match[3]));
    return date ? legacyDeparture(date, entry) : null;
  });
}

function parseLegacyEntries(
  value: string,
  parseEntry: (entry: string) => TourDeparture | null,
): TourDeparture[] | null {
  const departures: TourDeparture[] = [];
  const entries = value.split(/\r\n?|\n/u).map((entry) => entry.trim()).filter(Boolean);

  for (const entry of entries) {
    const departure = parseEntry(entry);
    if (!departure) return null;
    departures.push(departure);
  }

  return departures;
}

function hasAdditionalDateFragment(entry: string, match: RegExpMatchArray): boolean {
  const start = match.index ?? 0;
  const remainder = `${entry.slice(0, start)} ${entry.slice(start + match[0].length)}`;
  return ENGLISH_DATE_FRAGMENT.test(remainder) || CHINESE_DATE_FRAGMENT.test(remainder);
}

function legacyDeparture(date: string, context: string): TourDeparture {
  return {
    id: `legacy-${date}`,
    date,
    status: SOLD_OUT_PATTERN.test(context) ? "soldOut" : "accepting",
    statusVisible: true,
  };
}

function toIsoDate(year: number, month: number, day: number): string | null {
  const value = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return getUtcDateParts(value) ? value : null;
}

function getUtcDateParts(value: string): { year: number; month: number; day: number } | null {
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) return null;
  return { year, month, day };
}

function isTourDeparture(value: unknown): value is TourDeparture {
  return validateTourDepartureSchedule([value]) === null;
}

function isTourDepartureStatus(value: unknown): value is TourDepartureStatus {
  return typeof value === "string" && TOUR_DEPARTURE_STATUSES.includes(value as TourDepartureStatus);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
