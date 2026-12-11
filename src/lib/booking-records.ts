import type { BookingLocale } from "@/lib/payment-domain";
import type { BookingRecord, BookingSource, BookingStatus } from "@/types/cms";
import type { RoomSelection, RoomType } from "@/lib/room-pricing";

export type BookingRow = {
  id: string;
  reference: string;
  status: BookingStatus;
  source: BookingSource;
  tour_slug: string | null;
  tour_title: string | null;
  tour_code: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  departure_date: string | null;
  party_size: number | null;
  locale?: BookingLocale | null;
  adult_count?: number | null;
  child_count?: number | null;
  room_count?: number | null;
  room_type?: RoomType | null;
  room_selections?: RoomSelection[] | null;
  departure_selection?: string | null;
  notes: string | null;
  add_on_selections?: Array<{ addOnId: string; ticketTypeId: string; quantity: number }> | null;
  inquiry_message?: string | null;
  inquiry_submitted_at?: string | null;
  inquiry_email_sent_at?: string | null;
  inquiry_email_id?: string | null;
  inquiry_email_error?: string | null;
  created_at: string;
  updated_at: string;
};

export function rowToBooking(row: BookingRow): BookingRecord {
  const booking: BookingRecord = {
    id: row.id,
    reference: row.reference,
    status: row.status,
    source: row.source,
    tourSlug: row.tour_slug ?? undefined,
    tourTitle: row.tour_title ?? undefined,
    tourCode: row.tour_code ?? undefined,
    customerName: row.customer_name,
    customerEmail: row.customer_email ?? undefined,
    customerPhone: row.customer_phone ?? undefined,
    departureDate: row.departure_date ?? undefined,
    partySize: row.party_size ?? undefined,
    locale: row.locale ?? undefined,
    adults: row.adult_count ?? undefined,
    children: row.child_count ?? undefined,
    rooms: row.room_count ?? undefined,
    departureSelection: row.departure_selection ?? undefined,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (row.room_type !== undefined && row.room_type !== null) {
    booking.roomType = row.room_type;
  }
  if (row.room_selections !== undefined && row.room_selections !== null) {
    booking.roomSelections = row.room_selections;
  }
  if (row.add_on_selections !== undefined && row.add_on_selections !== null) {
    booking.addOnSelections = row.add_on_selections;
  }
  if (row.inquiry_message) booking.inquiryMessage = row.inquiry_message;
  if (row.inquiry_submitted_at) booking.inquirySubmittedAt = row.inquiry_submitted_at;
  if (row.inquiry_email_sent_at) booking.inquiryEmailSentAt = row.inquiry_email_sent_at;
  if (row.inquiry_email_id) booking.inquiryEmailId = row.inquiry_email_id;
  if (row.inquiry_email_error) booking.inquiryEmailError = row.inquiry_email_error;
  return booking;
}

export function bookingToRow(booking: BookingRecord): BookingRow {
  const row: BookingRow = {
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    source: booking.source,
    tour_slug: booking.tourSlug ?? null,
    tour_title: booking.tourTitle ?? null,
    tour_code: booking.tourCode ?? null,
    customer_name: booking.customerName,
    customer_email: booking.customerEmail ?? null,
    customer_phone: booking.customerPhone ?? null,
    departure_date: booking.departureDate ?? null,
    party_size: booking.partySize ?? null,
    notes: booking.notes ?? null,
    add_on_selections: booking.addOnSelections ?? [],
    inquiry_message: booking.inquiryMessage ?? null,
    inquiry_submitted_at: booking.inquirySubmittedAt ?? null,
    inquiry_email_sent_at: booking.inquiryEmailSentAt ?? null,
    inquiry_email_id: booking.inquiryEmailId ?? null,
    inquiry_email_error: booking.inquiryEmailError ?? null,
    created_at: booking.createdAt,
    updated_at: booking.updatedAt,
  };
  if (booking.locale !== undefined) row.locale = booking.locale;
  if (booking.adults !== undefined) row.adult_count = booking.adults;
  if (booking.children !== undefined) row.child_count = booking.children;
  if (booking.rooms !== undefined) row.room_count = booking.rooms;
  if (booking.roomType !== undefined) row.room_type = booking.roomType;
  if (booking.roomSelections !== undefined) row.room_selections = booking.roomSelections;
  if (booking.departureSelection !== undefined) {
    row.departure_selection = booking.departureSelection;
  }
  return row;
}

export async function loadBookingByIdWithRequest(
  id: string,
  request: <T>(path: string, init?: RequestInit) => Promise<T>,
): Promise<BookingRecord | null> {
  const rows = await request<BookingRow[]>(
    `/rest/v1/bookings?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
  );
  return rows[0] ? rowToBooking(rows[0]) : null;
}

type BookingRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

export async function updateBookingAddOnSelectionsWithRequest(
  id: string,
  addOnSelections: Array<{
    addOnId: string;
    ticketTypeId: string;
    quantity: number;
  }>,
  now: string,
  request: BookingRequest,
): Promise<BookingRecord> {
  const rows = await request<BookingRow[]>(
    `/rest/v1/bookings?id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        add_on_selections: addOnSelections,
        updated_at: now,
      }),
    },
  );
  if (!rows[0]) throw new Error(`Booking not found: ${id}`);
  return rowToBooking(rows[0]);
}

export async function updateBookingInquiryWithRequest(
  id: string,
  message: string,
  addOnSelections: Array<{
    addOnId: string;
    ticketTypeId: string;
    quantity: number;
  }>,
  now: string,
  request: BookingRequest,
): Promise<BookingRecord> {
  const rows = await request<BookingRow[]>(
    `/rest/v1/bookings?id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        inquiry_message: message,
        inquiry_submitted_at: now,
        inquiry_email_sent_at: null,
        inquiry_email_id: null,
        inquiry_email_error: null,
        add_on_selections: addOnSelections,
        updated_at: now,
      }),
    },
  );
  if (!rows[0]) throw new Error(`Booking not found: ${id}`);
  return rowToBooking(rows[0]);
}

export async function updateBookingInquiryEmailWithRequest(
  id: string,
  result: { emailId: string } | { error: string },
  now: string,
  request: BookingRequest,
): Promise<void> {
  const deliveryState = "emailId" in result
    ? {
        inquiry_email_sent_at: now,
        inquiry_email_id: result.emailId,
        inquiry_email_error: null,
      }
    : { inquiry_email_error: result.error };
  await request<unknown[]>(
    `/rest/v1/bookings?id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ ...deliveryState, updated_at: now }),
    },
  );
}
