import "server-only";

import { tourSeeds } from "@/data/cms-seed";
import type { Tour } from "@/data/tours";
import { createStorageObjectPath } from "@/lib/inline-image-upload";
import type { BookingConfirmationTour } from "@/lib/booking-confirmation-delivery";
import {
  loadHomepagePublicToursWithRequest,
  loadPublishedPublicToursWithRequest,
  loadPublishedToursStrictWithRequest,
} from "@/lib/published-content-loaders";
import { fetchWithTimeout } from "@/lib/request-timeout";
import { mergeTourRows, toTourRow, type TourRow } from "@/lib/tour-content";
import { applyTourSlugOrder } from "@/lib/tour-order";
import { validateTourEditorRecord } from "@/lib/tour-editor-state";
import type { TourRecord } from "@/types/cms";

const TOURS_TABLE = "tours";
const TOUR_MEDIA_BUCKET = "tour-media";

export async function loadAdminTours(): Promise<TourRecord[]> {
  const rows = await ensureTourRows();
  return mergeTourRows(rows);
}

export async function loadPublishedTours(): Promise<Tour[]> {
  return loadPublishedPublicToursWithRequest(supabaseJson);
}

export async function loadHomepageTours(): Promise<Tour[]> {
  return loadHomepagePublicToursWithRequest(supabaseJson);
}

export function loadPublishedToursStrict(tourSlug: string): Promise<BookingConfirmationTour[]> {
  return loadPublishedToursStrictWithRequest(supabaseJson, tourSlug);
}

export async function saveTour(record: TourRecord): Promise<TourRecord> {
  const validation = validateTourEditorRecord(record);
  if (!validation.ok) {
    throw new Error(Object.values(validation.errors)[0] ?? "Invalid tour record");
  }

  const value = {
    ...validation.value,
    updatedAt: new Date().toISOString(),
  };
  const rows = await upsertTourRows([toTourRow(value)]);
  const saved = mergeTourRows(rows).find((entry) => entry.slug === value.slug);

  if (!saved) {
    throw new Error(`Supabase did not return tour: ${value.slug}`);
  }

  return saved;
}

export async function saveTourOrder(
  orderedSlugs: readonly string[],
): Promise<TourRecord[]> {
  const records = mergeTourRows(await ensureTourRows());
  const orderedRecords = applyTourSlugOrder(records, orderedSlugs);
  const updatedAt = new Date().toISOString();
  const rows = await supabaseJson<TourRow[]>(
    "/rest/v1/rpc/persist_tour_order",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        p_order: orderedRecords.map((record) => ({
          slug: record.slug,
          display_order: record.displayOrder,
          updated_at: updatedAt,
        })),
      }),
    },
    getSupabaseServiceConfig(),
  );
  return mergeTourRows(rows);
}

export async function uploadTourImage(input: {
  slug: string;
  file: File;
}): Promise<string> {
  const config = getSupabaseConfig();
  const objectPath = createStorageObjectPath("tours", input.slug, input.file.name);
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(
    `${config.url}/storage/v1/object/${TOUR_MEDIA_BUCKET}/${encodedPath}`,
    {
      method: "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": input.file.type || "application/octet-stream",
        "x-upsert": "false",
      },
      body: input.file,
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(await getSupabaseError(response, "Tour image upload failed"));
  }

  return `${config.url}/storage/v1/object/public/${TOUR_MEDIA_BUCKET}/${encodedPath}`;
}

export async function uploadTourPdf(input: {
  slug: string;
  file: File;
}): Promise<string> {
  const config = getSupabaseConfig();
  const objectPath = createStorageObjectPath("tours", `${input.slug}-pdf`, input.file.name);
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const contentType = input.file.type || "application/pdf";
  if (!contentType.toLocaleLowerCase("en").includes("pdf")) {
    throw new Error("Select a PDF file");
  }
  if (input.file.size > 20 * 1024 * 1024) {
    throw new Error("PDF must be 20 MB or smaller");
  }

  const response = await fetch(
    `${config.url}/storage/v1/object/${TOUR_MEDIA_BUCKET}/${encodedPath}`,
    {
      method: "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": contentType,
        "x-upsert": "false",
      },
      body: input.file,
      cache: "no-store",
    },
  );

  if (!response.ok) {
    throw new Error(await getSupabaseError(response, "Tour PDF upload failed"));
  }

  return `${config.url}/storage/v1/object/public/${TOUR_MEDIA_BUCKET}/${encodedPath}`;
}

async function ensureTourRows(): Promise<TourRow[]> {
  const rows = await listTourRows();
  const storedSlugs = new Set(rows.map((row) => row.slug));
  const missing = tourSeeds
    .filter((record) => !storedSlugs.has(record.slug))
    .map(toTourRow);

  if (missing.length > 0) {
    await upsertTourRows(missing);
    return listTourRows();
  }

  return rows;
}

async function listTourRows(): Promise<TourRow[]> {
  return supabaseJson<TourRow[]>(`/rest/v1/${TOURS_TABLE}?select=*`);
}

async function upsertTourRows(rows: TourRow[]): Promise<TourRow[]> {
  return supabaseJson<TourRow[]>(`/rest/v1/${TOURS_TABLE}?on_conflict=slug`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(rows),
  });
}

async function supabaseJson<T>(
  path: string,
  init: RequestInit = {},
  config = getSupabaseConfig(),
): Promise<T> {
  const response = await fetchWithTimeout(`${config.url}${path}`, {
    ...init,
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      ...init.headers,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await getSupabaseError(response, "Supabase tour request failed"));
  }

  return response.json() as Promise<T>;
}

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) {
    throw new Error("Supabase is not configured");
  }

  return { url, key };
}

function getSupabaseServiceConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !key) {
    throw new Error("Tour ordering requires Supabase service-role configuration");
  }

  return { url, key };
}

async function getSupabaseError(response: Response, fallback: string): Promise<string> {
  const body = await response.text();
  if (!body) return `${fallback} (${response.status})`;

  try {
    const parsed = JSON.parse(body) as { message?: string; error?: string };
    return parsed.message ?? parsed.error ?? fallback;
  } catch {
    return body;
  }
}
