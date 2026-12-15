import type { Lang } from "../context/lang-context.tsx";
import { formatCadCents } from "./cad-price.ts";

export const ADMISSION_PRICE_FIELDS = [
  "infantPriceCents",
  "childPriceCents",
  "youthPriceCents",
  "adultPriceCents",
  "seniorPriceCents",
] as const;

export type AdmissionPriceField = (typeof ADMISSION_PRICE_FIELDS)[number];

export type AdmissionPriceRow = {
  id: string;
  name: string;
  localizedName: string;
} & Record<AdmissionPriceField, number | null>;

export function createAdmissionPriceRow(id: string): AdmissionPriceRow {
  return {
    id,
    name: "",
    localizedName: "",
    infantPriceCents: null,
    childPriceCents: null,
    youthPriceCents: null,
    adultPriceCents: null,
    seniorPriceCents: null,
  };
}

export function validateAdmissionPriceRows(value: unknown): string | null {
  if (value === undefined) return null;
  if (!Array.isArray(value)) return "Admission prices must be a list";

  for (const [index, candidate] of value.entries()) {
    if (!isRecord(candidate)) return `Admission price row ${index + 1} is invalid`;
    if (typeof candidate.id !== "string" || !candidate.id.trim()) {
      return `Admission price row ${index + 1} needs an id`;
    }
    if (typeof candidate.name !== "string" || !candidate.name.trim()) {
      return `Admission price row ${index + 1} needs an English name`;
    }
    if (typeof candidate.localizedName !== "string" || !candidate.localizedName.trim()) {
      return `Admission price row ${index + 1} needs a Chinese name`;
    }

    let hasPrice = false;
    for (const field of ADMISSION_PRICE_FIELDS) {
      const price = candidate[field];
      if (price === null) continue;
      hasPrice = true;
      if (!Number.isSafeInteger(price) || (price as number) < 0) {
        return `Admission price row ${index + 1} must use non-negative integer cents`;
      }
    }
    if (!hasPrice) return `Admission price row ${index + 1} needs at least one price`;
  }

  return null;
}

export function normalizeAdmissionPriceRows(value: unknown): AdmissionPriceRow[] {
  if (!Array.isArray(value)) return [];

  return value.map((candidate) => {
    const row = candidate as AdmissionPriceRow;
    return {
      id: row.id.trim(),
      name: row.name.trim(),
      localizedName: row.localizedName.trim(),
      infantPriceCents: row.infantPriceCents,
      childPriceCents: row.childPriceCents,
      youthPriceCents: row.youthPriceCents,
      adultPriceCents: row.adultPriceCents,
      seniorPriceCents: row.seniorPriceCents,
    };
  });
}

export function toAdmissionPriceFormRows(rows: readonly AdmissionPriceRow[]): AdmissionPriceRow[] {
  return rows.map((row) => mapPrices(row, (price) => price / 100));
}

export function fromAdmissionPriceFormRows(rows: readonly AdmissionPriceRow[]): AdmissionPriceRow[] {
  return normalizeAdmissionPriceRows(
    rows.map((row) => mapPrices(row, (price) => price * 100)),
  );
}

export function formatAdmissionPriceCell(cents: number | null, lang: Lang): string {
  if (cents === null) return "—";
  if (cents === 0) return lang === "zh" ? "免费" : "Free";
  return formatCadCents(cents);
}

export function getLocalizedAdmissionPriceName(row: AdmissionPriceRow, lang: Lang): string {
  return (lang === "zh" ? row.localizedName : row.name).trim();
}

function mapPrices(
  row: AdmissionPriceRow,
  convert: (price: number) => number,
): AdmissionPriceRow {
  return {
    ...row,
    infantPriceCents: row.infantPriceCents === null ? null : convert(row.infantPriceCents),
    childPriceCents: row.childPriceCents === null ? null : convert(row.childPriceCents),
    youthPriceCents: row.youthPriceCents === null ? null : convert(row.youthPriceCents),
    adultPriceCents: row.adultPriceCents === null ? null : convert(row.adultPriceCents),
    seniorPriceCents: row.seniorPriceCents === null ? null : convert(row.seniorPriceCents),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
