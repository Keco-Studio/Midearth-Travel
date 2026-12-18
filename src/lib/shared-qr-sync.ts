import {
  canonicalizeHomeModule,
  createDraftHomeModuleRow,
  createPublishedHomeModuleRow,
  mergeHomeModuleRows,
  type HomeModuleRow,
} from "./home-content.ts";
import type { HomeModuleId, HomeModuleRecord } from "../types/cms.ts";

export const SHARED_QR_MODULE_IDS = [
  "aboutSection",
  "finalCta",
  "newsletter",
  "contactPage",
] as const satisfies readonly HomeModuleId[];

export type SharedQrModuleId = (typeof SHARED_QR_MODULE_IDS)[number];

type SharedQrImages = {
  wechatQrImage: string;
  whatsappQrImage: string;
};

export function isSharedQrModuleId(id: HomeModuleId): id is SharedQrModuleId {
  return SHARED_QR_MODULE_IDS.includes(id as SharedQrModuleId);
}

export function createSharedQrDraftRows(
  rows: readonly HomeModuleRow[],
  sourceModule: HomeModuleRecord,
  updatedAt = new Date().toISOString(),
): HomeModuleRow[] {
  const qr = getSharedQrImages(sourceModule.data);

  return getLinkedRows(rows).map((row) => {
    const current = getDraftModule(row);
    const candidate = row.id === sourceModule.id
      ? canonicalizeHomeModule(sourceModule)
      : canonicalizeHomeModule({
          ...current,
          data: { ...current.data, ...qr },
        });
    const next = createDraftHomeModuleRow(row, candidate, updatedAt);
    return {
      ...next,
      draft_data: { ...next.draft_data, ...qr },
    };
  });
}

export function createSharedQrPublishedRows(
  rows: readonly HomeModuleRow[],
  sourceId: SharedQrModuleId,
  updatedAt = new Date().toISOString(),
): HomeModuleRow[] {
  const linkedRows = getLinkedRows(rows);
  const sourceRow = linkedRows.find((row) => row.id === sourceId);
  if (!sourceRow) throw new Error(`Shared QR source module is unavailable: ${sourceId}`);
  const qr = getSharedQrImages(getDraftModule(sourceRow).data);

  return linkedRows.map((row) => {
    if (row.id === sourceId) {
      const sourceDraft = canonicalizeHomeModule({
        ...getDraftModule(row),
        data: { ...getDraftModule(row).data, ...qr },
      });
      return createPublishedHomeModuleRow(
        { ...row, fields: sourceDraft.fields, draft_data: sourceDraft.data },
        updatedAt,
      );
    }

    return {
      ...row,
      published_data: { ...row.published_data, ...qr },
      draft_data: { ...(row.draft_data ?? row.published_data), ...qr },
      updated_at: updatedAt,
    };
  });
}

function getLinkedRows(rows: readonly HomeModuleRow[]): HomeModuleRow[] {
  return SHARED_QR_MODULE_IDS.map((id) => {
    const row = rows.find((candidate) => candidate.id === id);
    if (!row) throw new Error(`Shared QR module is unavailable: ${id}`);
    return row;
  });
}

function getDraftModule(row: HomeModuleRow): HomeModuleRecord {
  const homeModule = mergeHomeModuleRows([row], "draft").find(
    (candidate) => candidate.id === row.id,
  );
  if (!homeModule) throw new Error(`Homepage module is unavailable: ${row.id}`);
  return homeModule;
}

function getSharedQrImages(data: HomeModuleRecord["data"]): SharedQrImages {
  return {
    wechatQrImage: String(data.wechatQrImage ?? "").trim(),
    whatsappQrImage: String(data.whatsappQrImage ?? "").trim(),
  };
}
