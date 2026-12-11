import assert from "node:assert/strict";
import test from "node:test";
import { loadBookingByIdWithRequest } from "../src/lib/booking-records.ts";
import * as bookingRecords from "../src/lib/booking-records.ts";

const bookingRow = {
  id: "tour_123",
  reference: "TB-2026-TOUR123",
  status: "new" as const,
  source: "tour_email" as const,
  tour_slug: "maple-leaves",
  tour_title: "Maple Leaves",
  tour_code: "ML-2026",
  customer_name: "Ada Lovelace",
  customer_email: "ada@example.com",
  customer_phone: "613-555-0123",
  departure_date: "2026-10-12",
  party_size: 3,
  locale: "zh" as const,
  adult_count: 2,
  child_count: 1,
  room_count: 2,
  departure_selection: "October 12, 2026",
  notes: "Window seats, please.",
  created_at: "2026-10-01T00:00:00.000Z",
  updated_at: "2026-10-01T00:00:00.000Z",
};

test("loads and maps the complete structured booking record", async () => {
  let requestedPath = "";
  const request = async <T>(path: string): Promise<T> => {
    requestedPath = path;
    return [bookingRow] as T;
  };
  const booking = await loadBookingByIdWithRequest("tour_123", request);

  assert.equal(
    requestedPath,
    "/rest/v1/bookings?id=eq.tour_123&select=*&limit=1",
  );
  assert.deepEqual(booking, {
    id: "tour_123",
    reference: "TB-2026-TOUR123",
    status: "new",
    source: "tour_email",
    tourSlug: "maple-leaves",
    tourTitle: "Maple Leaves",
    tourCode: "ML-2026",
    customerName: "Ada Lovelace",
    customerEmail: "ada@example.com",
    customerPhone: "613-555-0123",
    departureDate: "2026-10-12",
    partySize: 3,
    locale: "zh",
    adults: 2,
    children: 1,
    rooms: 2,
    departureSelection: "October 12, 2026",
    notes: "Window seats, please.",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  });
});

test("returns null when no booking row matches the id", async () => {
  const request = async <T>(path: string): Promise<T> => {
    assert.equal(
      path,
      "/rest/v1/bookings?id=eq.missing%20id&select=*&limit=1",
    );
    return [] as T;
  };
  const booking = await loadBookingByIdWithRequest("missing id", request);

  assert.equal(booking, null);
});

test("updates an existing booking when an inquiry is submitted", async () => {
  const updateBookingInquiryWithRequest = (
    bookingRecords as typeof bookingRecords & {
      updateBookingInquiryWithRequest?: (
        id: string,
        message: string,
        selections: Array<{ addOnId: string; ticketTypeId: string; quantity: number }>,
        now: string,
        request: <T>(path: string, init?: RequestInit) => Promise<T>,
      ) => Promise<unknown>;
    }
  ).updateBookingInquiryWithRequest;

  assert.equal(typeof updateBookingInquiryWithRequest, "function");
  if (!updateBookingInquiryWithRequest) return;

  let requestedPath = "";
  let requestedInit: RequestInit | undefined;
  const updatedRow = {
    ...bookingRow,
    inquiry_message: "Is airport pickup available?",
    inquiry_submitted_at: "2026-12-04T10:00:00.000Z",
    inquiry_email_sent_at: null,
    inquiry_email_id: null,
    inquiry_email_error: null,
    add_on_selections: [
      { addOnId: "cruise", ticketTypeId: "adult", quantity: 2 },
    ],
  };
  const booking = await updateBookingInquiryWithRequest(
    "tour 123",
    "Is airport pickup available?",
    [{ addOnId: "cruise", ticketTypeId: "adult", quantity: 2 }],
    "2026-12-04T10:00:00.000Z",
    async <T>(path: string, init?: RequestInit): Promise<T> => {
      requestedPath = path;
      requestedInit = init;
      return [updatedRow] as T;
    },
  );

  assert.equal(requestedPath, "/rest/v1/bookings?id=eq.tour%20123");
  assert.equal(requestedInit?.method, "PATCH");
  assert.deepEqual(JSON.parse(String(requestedInit?.body)), {
    inquiry_message: "Is airport pickup available?",
    inquiry_submitted_at: "2026-12-04T10:00:00.000Z",
    inquiry_email_sent_at: null,
    inquiry_email_id: null,
    inquiry_email_error: null,
    add_on_selections: [
      { addOnId: "cruise", ticketTypeId: "adult", quantity: 2 },
    ],
    updated_at: "2026-12-04T10:00:00.000Z",
  });
  assert.equal((booking as { inquiryMessage?: string }).inquiryMessage, "Is airport pickup available?");
});

test("persists the validated add-on ticket quantities on the final booking", async () => {
  const updateBookingAddOnSelectionsWithRequest = (
    bookingRecords as typeof bookingRecords & {
      updateBookingAddOnSelectionsWithRequest?: (
        id: string,
        selections: Array<{ addOnId: string; ticketTypeId: string; quantity: number }>,
        now: string,
        request: <T>(path: string, init?: RequestInit) => Promise<T>,
      ) => Promise<unknown>;
    }
  ).updateBookingAddOnSelectionsWithRequest;

  assert.equal(typeof updateBookingAddOnSelectionsWithRequest, "function");
  if (!updateBookingAddOnSelectionsWithRequest) return;

  let requestedInit: RequestInit | undefined;
  const selections = [
    { addOnId: "gaspe-ticket", ticketTypeId: "adult", quantity: 2 },
    { addOnId: "gaspe-ticket", ticketTypeId: "child", quantity: 1 },
  ];
  const booking = await updateBookingAddOnSelectionsWithRequest(
    "tour 123",
    selections,
    "2026-12-11T08:00:00.000Z",
    async <T>(path: string, init?: RequestInit): Promise<T> => {
      assert.equal(path, "/rest/v1/bookings?id=eq.tour%20123");
      requestedInit = init;
      return [{
        ...bookingRow,
        add_on_selections: selections,
        updated_at: "2026-12-11T08:00:00.000Z",
      }] as T;
    },
  );

  assert.equal(requestedInit?.method, "PATCH");
  assert.deepEqual(JSON.parse(String(requestedInit?.body)), {
    add_on_selections: selections,
    updated_at: "2026-12-11T08:00:00.000Z",
  });
  assert.deepEqual(
    (booking as { addOnSelections?: unknown }).addOnSelections,
    selections,
  );
});

test("records inquiry email delivery results on the same booking", async () => {
  const updateBookingInquiryEmailWithRequest = (
    bookingRecords as typeof bookingRecords & {
      updateBookingInquiryEmailWithRequest?: (
        id: string,
        result: { emailId: string } | { error: string },
        now: string,
        request: <T>(path: string, init?: RequestInit) => Promise<T>,
      ) => Promise<void>;
    }
  ).updateBookingInquiryEmailWithRequest;

  assert.equal(typeof updateBookingInquiryEmailWithRequest, "function");
  if (!updateBookingInquiryEmailWithRequest) return;

  const bodies: unknown[] = [];
  const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
    assert.equal(path, "/rest/v1/bookings?id=eq.tour-123");
    assert.equal(init?.method, "PATCH");
    bodies.push(JSON.parse(String(init?.body)));
    return [] as T;
  };
  await updateBookingInquiryEmailWithRequest(
    "tour-123",
    { emailId: "email_123" },
    "2026-12-04T10:00:01.000Z",
    request,
  );
  await updateBookingInquiryEmailWithRequest(
    "tour-123",
    { error: "Resend unavailable" },
    "2026-12-04T10:00:02.000Z",
    request,
  );

  assert.deepEqual(bodies, [
    {
      inquiry_email_sent_at: "2026-12-04T10:00:01.000Z",
      inquiry_email_id: "email_123",
      inquiry_email_error: null,
      updated_at: "2026-12-04T10:00:01.000Z",
    },
    {
      inquiry_email_error: "Resend unavailable",
      updated_at: "2026-12-04T10:00:02.000Z",
    },
  ]);
});
