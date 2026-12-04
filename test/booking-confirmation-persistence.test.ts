import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import {
  bookingToRow,
  rowToBooking,
} from "../src/lib/booking-records.ts";

const migration = readFileSync(
  new URL("../supabase/migrations/202611050001_booking_confirmation_emails.sql", import.meta.url),
  "utf8",
);
const roomMigrationUrl = new URL(
  "../supabase/migrations/202611240001_booking_room_count.sql",
  import.meta.url,
);
const roomMigration = existsSync(roomMigrationUrl)
  ? readFileSync(roomMigrationUrl, "utf8")
  : "";
const roomTypeMigrationUrl = new URL(
  "../supabase/migrations/202612040002_booking_room_type.sql",
  import.meta.url,
);
const roomTypeMigration = existsSync(roomTypeMigrationUrl)
  ? readFileSync(roomTypeMigrationUrl, "utf8")
  : "";
const inquiryMigrationUrl = new URL(
  "../supabase/migrations/202612040001_booking_inquiries.sql",
  import.meta.url,
);
const inquiryMigration = existsSync(inquiryMigrationUrl)
  ? readFileSync(inquiryMigrationUrl, "utf8")
  : "";
const roomSelectionsMigrationUrl = new URL(
  "../supabase/migrations/202612040003_booking_room_selections.sql",
  import.meta.url,
);
const roomSelectionsMigration = existsSync(roomSelectionsMigrationUrl)
  ? readFileSync(roomSelectionsMigrationUrl, "utf8")
  : "";

test("stores localized booking details and confirmation delivery state", () => {
  assert.match(migration, /add column if not exists locale text not null default 'en'/i);
  assert.match(migration, /locale in \('en', 'zh'\)/i);
  assert.match(migration, /add column if not exists adult_count integer/i);
  assert.match(migration, /add column if not exists child_count integer/i);
  assert.match(migration, /add column if not exists departure_selection text/i);
  assert.match(migration, /add column if not exists confirmation_email_sent_at timestamptz/i);
  assert.match(migration, /add column if not exists confirmation_email_id text/i);
  assert.match(migration, /add column if not exists confirmation_email_error text/i);
});

test("adds an optional positive room count to bookings", () => {
  assert.match(roomMigration, /add column if not exists room_count integer/i);
  assert.match(roomMigration, /room_count is null or room_count >= 1/i);
});

test("adds a constrained room type to bookings", () => {
  assert.match(roomTypeMigration, /add column if not exists room_type text/i);
  assert.match(roomTypeMigration, /room_type in \('single', 'double', 'triple', 'quad'\)/i);
});

test("adds structured multi-room selections to bookings", () => {
  assert.match(roomSelectionsMigration, /add column if not exists room_selections jsonb/i);
  assert.match(roomSelectionsMigration, /jsonb_typeof\(room_selections\) = 'array'/i);
});

test("round-trips multiple room selections through a booking row", () => {
  const booking = {
    id: "tour-multi-room",
    reference: "TB-2026-MULTI",
    status: "new" as const,
    source: "tour_email" as const,
    customerName: "Ada Lovelace",
    roomSelections: [
      { roomType: "single" as const, quantity: 1 },
      { roomType: "double" as const, quantity: 2 },
    ],
    createdAt: "2026-12-04T00:00:00.000Z",
    updatedAt: "2026-12-04T00:00:00.000Z",
  };

  const row = bookingToRow(booking);
  assert.deepEqual(row.room_selections, booking.roomSelections);
  assert.deepEqual(rowToBooking(row).roomSelections, booking.roomSelections);
});

test("adds inquiry submission and email delivery state to existing bookings", () => {
  assert.match(inquiryMigration, /add column if not exists inquiry_message text/i);
  assert.match(inquiryMigration, /add column if not exists inquiry_submitted_at timestamptz/i);
  assert.match(inquiryMigration, /add column if not exists inquiry_email_sent_at timestamptz/i);
  assert.match(inquiryMigration, /add column if not exists inquiry_email_id text/i);
  assert.match(inquiryMigration, /add column if not exists inquiry_email_error text/i);
});

test("maps the locale and structured travel party through a booking row", () => {
  const row = bookingToRow({
    id: "tour-123",
    reference: "TB-2026-TOUR123",
    status: "new",
    source: "tour_email",
    tourSlug: "maple-leaves",
    tourTitle: "Maple Leaves",
    tourCode: "ML-2026",
    customerName: "Ada Lovelace",
    customerEmail: "ada@example.com",
    customerPhone: "613-555-0123",
    partySize: 3,
    locale: "zh",
    adults: 2,
    children: 1,
    rooms: 2,
    roomType: "double",
    departureSelection: "October 12, 2026",
    notes: "Window seats, please.",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  });

  assert.deepEqual(
    {
      locale: row.locale,
      adults: row.adult_count,
      children: row.child_count,
      rooms: row.room_count,
      roomType: row.room_type,
      departureSelection: row.departure_selection,
    },
    {
      locale: "zh",
      adults: 2,
      children: 1,
      rooms: 2,
      roomType: "double",
      departureSelection: "October 12, 2026",
    },
  );
  assert.deepEqual(
    {
      locale: rowToBooking(row).locale,
      adults: rowToBooking(row).adults,
      children: rowToBooking(row).children,
      rooms: rowToBooking(row).rooms,
      roomType: rowToBooking(row).roomType,
      departureSelection: rowToBooking(row).departureSelection,
    },
    {
      locale: "zh",
      adults: 2,
      children: 1,
      rooms: 2,
      roomType: "double",
      departureSelection: "October 12, 2026",
    },
  );
});

test("keeps historical booking rows compatible when structured details are absent", () => {
  const booking = rowToBooking({
    id: "quote-123",
    reference: "QR-2026-QUOTE123",
    status: "new",
    source: "quote_request",
    tour_slug: null,
    tour_title: null,
    tour_code: null,
    customer_name: "Ada Lovelace",
    customer_email: "ada@example.com",
    customer_phone: "613-555-0123",
    departure_date: null,
    party_size: null,
    locale: null,
    adult_count: null,
    child_count: null,
    room_count: null,
    room_type: null,
    departure_selection: null,
    notes: null,
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2026-10-01T00:00:00.000Z",
  });

  assert.deepEqual(
    {
      locale: booking.locale,
      adults: booking.adults,
      children: booking.children,
      rooms: booking.rooms,
      roomType: booking.roomType,
      departureSelection: booking.departureSelection,
    },
    {
      locale: undefined,
      adults: undefined,
      children: undefined,
      rooms: undefined,
      roomType: undefined,
      departureSelection: undefined,
    },
  );
});

test("maps inquiry state through an existing booking row", () => {
  const row = bookingToRow({
    id: "tour-123",
    reference: "TB-2026-TOUR123",
    status: "new",
    source: "tour_email",
    customerName: "Ada Lovelace",
    inquiryMessage: "Is airport pickup available?",
    inquirySubmittedAt: "2026-12-04T10:00:00.000Z",
    inquiryEmailSentAt: "2026-12-04T10:00:01.000Z",
    inquiryEmailId: "email_123",
    inquiryEmailError: undefined,
    createdAt: "2026-12-04T09:00:00.000Z",
    updatedAt: "2026-12-04T10:00:01.000Z",
  });

  assert.deepEqual(
    {
      inquiryMessage: row.inquiry_message,
      inquirySubmittedAt: row.inquiry_submitted_at,
      inquiryEmailSentAt: row.inquiry_email_sent_at,
      inquiryEmailId: row.inquiry_email_id,
      inquiryEmailError: row.inquiry_email_error,
    },
    {
      inquiryMessage: "Is airport pickup available?",
      inquirySubmittedAt: "2026-12-04T10:00:00.000Z",
      inquiryEmailSentAt: "2026-12-04T10:00:01.000Z",
      inquiryEmailId: "email_123",
      inquiryEmailError: null,
    },
  );

  const booking = rowToBooking(row);
  assert.deepEqual(
    {
      inquiryMessage: booking.inquiryMessage,
      inquirySubmittedAt: booking.inquirySubmittedAt,
      inquiryEmailSentAt: booking.inquiryEmailSentAt,
      inquiryEmailId: booking.inquiryEmailId,
      inquiryEmailError: booking.inquiryEmailError,
    },
    {
      inquiryMessage: "Is airport pickup available?",
      inquirySubmittedAt: "2026-12-04T10:00:00.000Z",
      inquiryEmailSentAt: "2026-12-04T10:00:01.000Z",
      inquiryEmailId: "email_123",
      inquiryEmailError: undefined,
    },
  );
});
