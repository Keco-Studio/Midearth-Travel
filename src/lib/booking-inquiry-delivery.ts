import {
  renderBookingInquiryEmail,
  type BookingInquiryAddOn,
} from "./booking-inquiry-template.ts";
import type { SendBookingInquiryEmailInput } from "./resend-booking-inquiry-email-core.ts";
import { getBookingRoomSelections, getRoomTypeLabel } from "./room-pricing.ts";
import type { TourAddOnSelection } from "./tour-add-ons.ts";
import type { BookingRecord } from "../types/cms.ts";

export type BookingInquiryDeliveryInput = {
  booking: BookingRecord;
  message: string;
  addOnSelections: TourAddOnSelection[];
  addOns: BookingInquiryAddOn[];
};

export type BookingInquiryDependencies = {
  saveInquiry: (
    bookingId: string,
    message: string,
    addOnSelections: TourAddOnSelection[],
  ) => Promise<BookingRecord>;
  sendInquiryEmail: (
    input: SendBookingInquiryEmailInput,
  ) => Promise<{ id: string }>;
  markEmailSent: (bookingId: string, emailId: string) => Promise<void>;
  recordEmailError: (bookingId: string, message: string) => Promise<void>;
};

function requireText(value: string | undefined, label: string): string {
  const normalized = value?.trim();
  if (!normalized) throw new Error(`Booking ${label} is missing`);
  return normalized;
}

function requireCount(
  value: number | undefined,
  label: "adult" | "child",
): number {
  const minimum = label === "adult" ? 1 : 0;
  if (value === undefined || !Number.isInteger(value) || value < minimum) {
    throw new Error(`Booking ${label} count is missing or invalid`);
  }
  return value;
}

function getSafeErrorMessage(error: unknown): string {
  const message = error instanceof Error && error.message.trim()
    ? error.message
    : "Booking inquiry email delivery failed";
  return message.replace(/[\r\n\t]+/g, " ").slice(0, 500);
}

export function requireBookingInquiryOwner(
  booking: BookingRecord | null,
  customerEmail: string,
): BookingRecord {
  if (
    !booking ||
    !booking.customerEmail ||
    booking.customerEmail.trim().toLocaleLowerCase("en") !==
      customerEmail.trim().toLocaleLowerCase("en")
  ) {
    throw new Error("Booking not found");
  }
  return booking;
}

export async function deliverBookingInquiry(
  input: BookingInquiryDeliveryInput,
  dependencies: BookingInquiryDependencies,
): Promise<BookingRecord> {
  if (input.booking.inquiryEmailSentAt) return input.booking;

  const savedBooking = await dependencies.saveInquiry(
    input.booking.id,
    input.message,
    input.addOnSelections,
  );

  try {
    const customerEmail = requireText(savedBooking.customerEmail, "customer email");
    const rendered = renderBookingInquiryEmail({
      bookingReference: savedBooking.reference,
      customerName: savedBooking.customerName,
      customerEmail,
      customerPhone: requireText(savedBooking.customerPhone, "customer phone"),
      tourTitle: requireText(savedBooking.tourTitle, "tour title"),
      tourCode: savedBooking.tourCode,
      departureSelection: requireText(
        savedBooking.departureSelection,
        "departure selection",
      ),
      adults: requireCount(savedBooking.adults, "adult"),
      children: requireCount(savedBooking.children, "child"),
      rooms: savedBooking.rooms,
      roomTypeLabel: savedBooking.roomType
        ? getRoomTypeLabel(savedBooking.roomType, "en")
        : undefined,
      roomSelections: getBookingRoomSelections(savedBooking).map((selection) => ({
        label: getRoomTypeLabel(selection.roomType, "en"),
        quantity: selection.quantity,
      })),
      message: input.message,
      addOns: input.addOns,
    });
    const result = await dependencies.sendInquiryEmail({
      bookingId: savedBooking.id,
      replyTo: customerEmail,
      message: rendered,
    });
    await dependencies.markEmailSent(savedBooking.id, result.id);
    return savedBooking;
  } catch (error) {
    try {
      await dependencies.recordEmailError(
        savedBooking.id,
        getSafeErrorMessage(error),
      );
    } catch {
      // Preserve the original delivery error for the API response and retry.
    }
    throw error;
  }
}
