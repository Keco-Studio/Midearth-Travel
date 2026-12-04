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
