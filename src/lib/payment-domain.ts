import type Stripe from "stripe";
import type { TourAddOnSelection } from "./tour-add-ons";
import { isRoomType, parseRoomSelections, type RoomSelection, type RoomType } from "./room-pricing.ts";
export { calculateRoomPriceTotal } from "./room-pricing.ts";
export {
  buildTourPackageBreakdown,
  calculateTourCheckoutTotal,
  calculateTourPackagePrice,
  type TourPackageBreakdownItem,
  type TourCheckoutTotal,
  type TourPackagePrice,
} from "./tour-package-pricing.ts";

export type InternalPaymentStatus = "pending" | "paid" | "failed";

export type BookingLocale = "en" | "zh";

export type CheckoutInput = {
  tourSlug: string;
  fareLabel: string;
  paymentType: "deposit" | "balance" | "full";
  customerEmail: string;
  bookingId: string;
  addOnSelections?: TourAddOnSelection[];
};

export type TourBookingInput = {
  tourSlug: string;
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
};

export type BookingInquiryInput = {
  bookingId: string;
  customerEmail: string;
  message: string;
  addOnSelections: TourAddOnSelection[];
};

function parseBookingLocale(value: unknown): BookingLocale {
  if (value === undefined) return "en";
  if (value === "en" || value === "zh") return value;
  throw new Error("A valid booking language is required");
}

export function resolveCheckoutSiteUrl(requestUrl: string): string {
  return new URL(requestUrl).origin;
}

export function createCheckoutReturnUrls(input: {
  requestUrl: string;
  tourSlug: string;
  paymentId: string;
}): { successUrl: string; cancelUrl: string } {
  const siteUrl = resolveCheckoutSiteUrl(input.requestUrl);
  const tourSlug = encodeURIComponent(input.tourSlug);

  return {
    successUrl: `${siteUrl}/payment/success?tour=${tourSlug}&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${siteUrl}/tours/${tourSlug}?payment=cancelled&payment_id=${encodeURIComponent(input.paymentId)}`,
  };
}

export function getPaymentReturnHref(
  tourSlug: string | string[] | undefined,
): string {
  if (typeof tourSlug !== "string" || !tourSlug.trim()) return "/tours";
  return `/tours/${encodeURIComponent(tourSlug.trim())}`;
}

export function validateTourBookingInput(value: unknown): TourBookingInput {
  if (!value || typeof value !== "object") throw new Error("Request body is required");

  const input = value as Record<string, unknown>;
  const tourSlug = typeof input.tourSlug === "string" ? input.tourSlug.trim() : "";
  const customerName = typeof input.customerName === "string" ? input.customerName.trim() : "";
  const customerEmail = typeof input.customerEmail === "string" ? input.customerEmail.trim() : "";
  const customerPhone = typeof input.customerPhone === "string" ? input.customerPhone.trim() : "";
  const departureDate = typeof input.departureDate === "string" ? input.departureDate.trim() : "";
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";
  const adults = Number(input.adults);
  const children = Number(input.children);
  const roomValue = typeof input.rooms === "string" ? input.rooms.trim() : input.rooms;
  const rooms = roomValue === undefined || roomValue === null || roomValue === ""
    ? undefined
    : Number(roomValue);
  const roomTypeValue = typeof input.roomType === "string" ? input.roomType.trim() : input.roomType;
  const roomType = roomTypeValue === undefined || roomTypeValue === null || roomTypeValue === ""
    ? undefined
    : roomTypeValue;
  const roomSelections = input.roomSelections === undefined
    ? undefined
    : parseRoomSelections(input.roomSelections);

  if (!tourSlug || !customerName || !customerPhone || !departureDate || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new Error("Please complete all required booking details");
  }
  if (!Number.isInteger(adults) || adults < 1) {
    throw new Error("At least one adult is required");
  }
  if (!Number.isInteger(children) || children < 0) {
    throw new Error("Children must be zero or more");
  }
  if (rooms !== undefined && (!Number.isInteger(rooms) || rooms < 1)) {
    throw new Error("Rooms must be a positive whole number");
  }
  if ((rooms === undefined) !== (roomType === undefined) || (roomType !== undefined && !isRoomType(roomType))) {
    throw new Error("A valid room type is required with the room count");
  }

  return {
    tourSlug,
    customerName,
    customerEmail,
    customerPhone,
    departureDate,
    adults,
    children,
    ...(rooms === undefined ? {} : { rooms }),
    ...(roomType === undefined ? {} : { roomType }),
    ...(roomSelections === undefined ? {} : { roomSelections }),
    notes,
    locale: parseBookingLocale(input.locale),
  };
}

export function validateCheckoutInput(value: unknown): CheckoutInput {
  if (!value || typeof value !== "object") throw new Error("Request body is required");
  const input = value as Record<string, unknown>;
  const tourSlug = typeof input.tourSlug === "string" ? input.tourSlug.trim() : "";
  const fareLabel = typeof input.fareLabel === "string" ? input.fareLabel.trim() : "";
  const customerEmail = typeof input.customerEmail === "string" ? input.customerEmail.trim() : "";
  const bookingId = typeof input.bookingId === "string" ? input.bookingId.trim() : "";
  const paymentType = input.paymentType;
  if (!tourSlug || !fareLabel || !bookingId || !customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new Error("Tour, fare, booking, and a valid customer email are required");
  }
  if (paymentType !== "deposit" && paymentType !== "balance" && paymentType !== "full") {
    throw new Error("A valid payment type is required");
  }
  const result: CheckoutInput = {
    tourSlug,
    fareLabel,
    paymentType,
    customerEmail,
    bookingId,
  };
  if (Array.isArray(input.addOnSelections)) result.addOnSelections = input.addOnSelections as TourAddOnSelection[];
  return result;
}

export function validateBookingInquiryInput(value: unknown): BookingInquiryInput {
  if (!value || typeof value !== "object") {
    throw new Error("Inquiry request body is required");
  }

  const input = value as Record<string, unknown>;
  const bookingId = typeof input.bookingId === "string" ? input.bookingId.trim() : "";
  const customerEmail = typeof input.customerEmail === "string"
    ? input.customerEmail.trim()
    : "";
  const message = typeof input.message === "string" ? input.message.trim() : "";
  const addOnSelections = input.addOnSelections ?? [];

  if (!bookingId) throw new Error("A booking is required for an inquiry");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new Error("A valid customer email is required for an inquiry");
  }
  if (message.length > 2000) {
    throw new Error("Inquiry message must be 2000 characters or fewer");
  }
  if (!Array.isArray(addOnSelections)) {
    throw new Error("Inquiry add-on selections must be an array");
  }

  return {
    bookingId,
    customerEmail,
    message,
    addOnSelections: addOnSelections as TourAddOnSelection[],
  };
}

export function normalizeCurrency(currency: string): "cad" {
  if (currency.trim().toLowerCase() !== "cad") {
    throw new Error("Only CAD payments are supported");
  }
  return "cad";
}

export function getFareAmountInCents(price: string): number {
  const normalized = price.replace(/[$,\s]/g, "").trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    throw new Error("A valid fare amount is required");
  }
  const amount = Math.round(Number(normalized) * 100);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("Fare amount must be greater than zero");
  }
  return amount;
}

export function getPaymentStatusForCheckoutEvent(
  eventType: Stripe.Event.Type | string,
  paymentStatus?: Stripe.Checkout.Session.PaymentStatus,
): InternalPaymentStatus | null {
  if (eventType === "checkout.session.completed") {
    return paymentStatus === "paid" ? "paid" : null;
  }
  if (
    eventType === "checkout.session.async_payment_failed" ||
    eventType === "checkout.session.expired"
  ) {
    return "failed";
  }
  return null;
}
