import "server-only";

import {
  destinationCategorySeeds,
  mergeDestinationCategoryRows,
  toDestinationCategoryRow,
  type DestinationCategory,
  type DestinationCategoryRow,
} from "@/lib/destination-categories";
import { fetchWithTimeout } from "@/lib/request-timeout";

const TABLE = "destination_categories";

export async function loadDestinationCategories(): Promise<DestinationCategory[]> {
  try {
    const rows = await ensureRows();
    return mergeDestinationCategoryRows(rows);
  } catch (error) {
    console.error("Unable to load destination category names", error);
    return mergeDestinationCategoryRows([]);
  }
}

export async function saveDestinationCategories(
  categories: Array<
    Pick<
      DestinationCategory,
      "id" | "titleEn" | "titleZh" | "summary" | "summaryZh" | "image" | "busContent"
    >
  >,
): Promise<DestinationCategory[]> {
  const inputById = new Map(categories.map((category) => [category.id, category]));
  const canonical = destinationCategorySeeds.map((seed) => {
    const input = inputById.get(seed.id);
    const titleEn = input?.titleEn.trim() ?? "";
    const titleZh = input?.titleZh.trim() ?? "";
    const summary = input?.summary?.trim() ?? seed.summary ?? "";
    const summaryZh = input?.summaryZh?.trim() ?? seed.summaryZh;
    const image = input?.image?.trim() ?? seed.image;

    if (!titleEn || !titleZh) {
      throw new Error("English and Chinese destination names are required");
    }

    if (titleEn.length > 80 || titleZh.length > 80) {
      throw new Error("Destination names must be 80 characters or fewer");
    }

    return {
      ...seed,
      title: titleEn,
      titleEn,
      titleZh,
      summary,
      summaryZh,
      image,
      busContent: seed.id === "bus-tours" ? input?.busContent ?? seed.busContent : undefined,
    };
  });
  const rows = canonical.map(toDestinationCategoryRow);
  try {
    await upsertRows(rows);
  } catch (error) {
    // Columns may not exist yet — retry with title-only payload so names still save.
    const message = error instanceof Error ? error.message : String(error);
    if (/summary|image|bus_content|column/i.test(message)) {
      await upsertRows(
        rows.map(({ summary: _summary, summary_zh: _summaryZh, image: _image, bus_content: _busContent, ...rest }) => rest),
      );
    } else {
      throw error;
    }
  }
  try {
    return mergeDestinationCategoryRows(await listRows());
  } catch {
    return canonical;
  }
}

async function ensureRows(): Promise<DestinationCategoryRow[]> {
  const rows = await listRows();
  const storedIds = new Set(rows.map((row) => row.id));
  const missing = destinationCategorySeeds
    .filter((category) => !storedIds.has(category.id))
    .map(toDestinationCategoryRow);

  if (missing.length > 0) {
    try {
      await upsertRows(missing);
    } catch {
      await upsertRows(
        missing.map(({ summary: _summary, summary_zh: _summaryZh, image: _image, bus_content: _busContent, ...rest }) => rest),
      );
    }
    return listRows();
  }

  return rows;
}

async function listRows(): Promise<DestinationCategoryRow[]> {
  return supabaseJson<DestinationCategoryRow[]>(
    `/rest/v1/${TABLE}?select=*&order=sort_order.asc`,
  );
}

async function upsertRows(
  rows: Array<
    | DestinationCategoryRow
    | Omit<DestinationCategoryRow, "summary" | "summary_zh" | "image" | "bus_content">
  >,
): Promise<void> {
  await supabaseJson<DestinationCategoryRow[]>(`/rest/v1/${TABLE}?on_conflict=id`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify(rows),
  });
}

async function supabaseJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) throw new Error("Supabase is not configured");

  const response = await fetchWithTimeout(`${url}${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...init.headers },
    cache: "no-store",
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Supabase request failed (${response.status})`);
  }

  if (response.status === 204 || response.headers.get("content-length") === "0") {
    return [] as T;
  }

  return response.json() as Promise<T>;
}
