import "server-only";

import { bookingSeeds } from "@/data/cms-seed";
import {
  bookingToRow,
  loadBookingByIdWithRequest,
  rowToBooking,
  updateBookingAddOnSelectionsWithRequest,
  updateBookingInquiryEmailWithRequest,
  updateBookingInquiryWithRequest,
  type BookingRow,
} from "@/lib/booking-records";
import type { BookingLocale } from "@/lib/payment-domain";
import type { TourAddOnSelection } from "@/lib/tour-add-ons";
import type { BookingRecord, BookingStatus } from "@/types/cms";
import { getRoomTypeLabel, type RoomSelection, type RoomType } from "@/lib/room-pricing";

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) throw new Error("Supabase is not configured");
  return { url, key };
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { url, key } = getSupabaseConfig();
  const response = await fetch(`${url}${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error((await response.text()) || "Supabase booking request failed");
  }
  if (response.status === 204) return [] as T;
  const text = await response.text();
  if (!text) return [] as T;
  return JSON.parse(text) as T;
}

export function loadBookingById(id: string): Promise<BookingRecord | null> {
  return loadBookingByIdWithRequest(id, request);
}

export function saveBookingInquiry(
  id: string,
  message: string,
  addOnSelections: TourAddOnSelection[],
): Promise<BookingRecord> {
  return updateBookingInquiryWithRequest(
    id,
    message,
    addOnSelections,
    new Date().toISOString(),
    request,
  );
}

export function saveBookingAddOnSelections(
  id: string,
  addOnSelections: TourAddOnSelection[],
): Promise<BookingRecord> {
  return updateBookingAddOnSelectionsWithRequest(
    id,
    addOnSelections,
    new Date().toISOString(),
    request,
  );
}

export function markBookingInquiryEmailSent(
  id: string,
  emailId: string,
): Promise<void> {
  return updateBookingInquiryEmailWithRequest(
    id,
    { emailId },
    new Date().toISOString(),
    request,
  );
}

export function recordBookingInquiryEmailError(
  id: string,
  error: string,
): Promise<void> {
  return updateBookingInquiryEmailWithRequest(
    id,
    { error },
    new Date().toISOString(),
    request,
  );
}

export async function loadBookings(): Promise<BookingRecord[]> {
  try {
    const rows = await ensureBookings();
    return rows.map(rowToBooking);
  } catch (error) {
    console.error("Unable to load bookings", error);
    return bookingSeeds.map((seed) => ({ ...seed }));
  }
}

export async function updateBookingStatus(
  id: string,
  status: BookingStatus,
): Promise<BookingRecord> {
  const updatedAt = new Date().toISOString();
  const rows = await request<BookingRow[]>(
    `/rest/v1/bookings?id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ status, updated_at: updatedAt }),
    },
  );
  const row = rows[0];
  if (!row) throw new Error(`Booking not found: ${id}`);
  return rowToBooking(row);
}

export async function createQuoteRequest(input: {
  name: string;
  email: string;
  phone: string;
  requirements: string;
}): Promise<BookingRecord> {
  const now = new Date().toISOString();
  const id = `quote-${crypto.randomUUID()}`;
  const booking: BookingRecord = {
    id,
    reference: `QR-${new Date().getUTCFullYear()}-${id.slice(-8).toUpperCase()}`,
    status: "new",
    source: "quote_request",
    customerName: input.name.trim(),
    customerEmail: input.email.trim(),
    customerPhone: input.phone.trim(),
    notes: input.requirements.trim(),
    createdAt: now,
    updatedAt: now,
  };
  const rows = await request<BookingRow[]>("/rest/v1/bookings", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(bookingToRow(booking)),
  });
  if (!rows[0]) throw new Error("Unable to save quote request");
  return rowToBooking(rows[0]);
}

export async function createTourBooking(input: {
  tourSlug: string;
  tourTitle: string;
  tourCode?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  departureDate: string;
  adults: number;
  children: number;
  rooms?: number;
  roomType?: RoomType;
  roomSelections?: RoomSelection[];
  notes: string;
  locale: BookingLocale;
}): Promise<BookingRecord> {
  const now = new Date().toISOString();
  const id = `tour-${crypto.randomUUID()}`;
  const selectedDepartureIsIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(input.departureDate);
  const details = [
    `Requested departure: ${input.departureDate}`,
    `Travel party: ${input.adults} adult${input.adults === 1 ? "" : "s"}, ${input.children} child${input.children === 1 ? "" : "ren"}`,
    input.rooms === undefined ? "" : `Rooms: ${input.rooms}`,
    input.roomType === undefined ? "" : `Room type: ${input.roomType}`,
    input.roomSelections?.length
      ? `Rooms: ${input.roomSelections.map((selection) => `${selection.quantity} × ${getRoomTypeLabel(selection.roomType, "en")}`).join(", ")}`
      : "",
    input.notes,
  ].filter(Boolean);
  const booking: BookingRecord = {
    id,
    reference: `TB-${new Date().getUTCFullYear()}-${id.slice(-8).toUpperCase()}`,
    status: "new",
    source: "tour_email",
    tourSlug: input.tourSlug,
    tourTitle: input.tourTitle,
    tourCode: input.tourCode,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    departureDate: selectedDepartureIsIsoDate ? input.departureDate : undefined,
    partySize: input.adults + input.children,
    locale: input.locale,
    adults: input.adults,
    children: input.children,
    rooms: input.rooms,
    roomType: input.roomType,
    roomSelections: input.roomSelections,
    departureSelection: input.departureDate,
    notes: details.join("\n"),
    createdAt: now,
    updatedAt: now,
  };
  const rows = await request<BookingRow[]>("/rest/v1/bookings", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(bookingToRow(booking)),
  });
  if (!rows[0]) throw new Error("Unable to save tour booking");
  return rowToBooking(rows[0]);
}

async function ensureBookings(): Promise<BookingRow[]> {
  const rows = await request<BookingRow[]>(
    "/rest/v1/bookings?select=*&order=created_at.desc",
  );
  if (rows.length > 0) return rows;

  await request<BookingRow[]>("/rest/v1/bookings?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(bookingSeeds.map(bookingToRow)),
  });
  return request<BookingRow[]>("/rest/v1/bookings?select=*&order=created_at.desc");
}
