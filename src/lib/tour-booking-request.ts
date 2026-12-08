import type { BookingLocale } from "@/lib/payment-domain";
import type { TourAddOnSelection } from "@/lib/tour-add-ons";
import type { RoomSelection } from "@/lib/room-pricing";

export type TourBookingFormValues = {
  departureDate: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  adults: string;
  children: string;
  rooms: string;
  roomType: string;
  notes: string;
};

export function getTourBookingReviewGate(input: {
  departureIsBookable: boolean;
  checkoutAvailable: boolean;
  roomChoicesAvailable: boolean;
  roomAssignmentMessage: string | null;
}): { canContinue: boolean; submissionError: string | null } {
  if (!input.departureIsBookable) {
    return { canContinue: false, submissionError: null };
  }
  if (input.roomChoicesAvailable && input.roomAssignmentMessage) {
    return {
      canContinue: true,
      submissionError: input.roomAssignmentMessage,
    };
  }
  return {
    canContinue: input.checkoutAvailable,
    submissionError: null,
  };
}

export function buildTourBookingRequest(
  form: TourBookingFormValues,
  tourSlug: string,
  locale: BookingLocale,
  roomSelections?: RoomSelection[],
) {
  return {
    ...form,
    tourSlug,
    locale,
    ...(roomSelections === undefined ? {} : { roomSelections }),
  };
}

export function buildBookingInquiryRequest(
  bookingId: string,
  customerEmail: string,
  message: string,
  addOnSelections: TourAddOnSelection[],
) {
  return { bookingId, customerEmail, message, addOnSelections };
}
