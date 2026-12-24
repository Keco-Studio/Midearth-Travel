import type { BookingLocale } from "@/lib/payment-domain";
import type { AdmissionPriceRow } from "@/lib/admission-prices";
import type { TourAddOn } from "@/lib/tour-add-ons";
import type { ExploreMonthKey } from "@/lib/explore-by-month";
import type { RoomSelection, RoomType } from "@/lib/room-pricing";
import type { TourDeparture } from "./tour-departure.ts";

export type ContentStatus = "published" | "draft" | "unpublished";

export type FieldType =
  | "text"
  | "textarea"
  | "image"
  | "link"
  | "toggle"
  | "number"
  | "slider"
  | "select"
  | "readonly";

export type HomeModuleId =
  | "navbar"
  | "hero"
  | "hotSales"
  | "toursSection"
  | "categoryGrid"
  | "exploreByMonth"
  | "aboutSection"
  | "testimonials"
  | "finalCta"
  | "footer"
  | "bookingPage"
  | "contactPage";

export type ContentValue = string | number | boolean;

export type FieldDefinition = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  allowEmpty?: boolean;
  helper?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number;
  options?: string[];
  value?: ContentValue;
};

export type HomeModuleDefinition = {
  id: HomeModuleId;
  name: string;
};

export type HomeModuleRecord = {
  id: HomeModuleId;
  index: number;
  name: string;
  description: string;
  status: ContentStatus;
  publishedVersion: number;
  draftVersion: number | null;
  updatedAt: string;
  fields: FieldDefinition[];
  data: Record<string, ContentValue>;
};

export type TourFareFields = {
  child: string;
  single: string;
  double: string;
  triple: string;
  quad: string;
};

export type TourEssentialFields = {
  departureTime: string;
  /** Free-form public departure guidance, independent from bookable dates. */
  departureDateText?: string;
  localizedDepartureDateText?: string;
  meetingPlace: string;
  localizedMeetingPlace: string;
  hotels: string;
  localizedHotels: string;
  escortedCoach: string;
  localizedEscortedCoach: string;
};

export type TourRecord = {
  slug: string;
  /** Manual default order for Tour Library and public tour collections. */
  displayOrder?: number;
  code: string;
  title: string;
  localizedTitle: string;
  image: string;
  region: string;
  subregion: string;
  duration: string;
  localizedDuration: string;
  tourType: string;
  localizedTourType: string;
  departureCity: string;
  localizedDepartureCity: string;
  departures: string;
  localizedDepartures: string;
  departureSchedule?: TourDeparture[];
  highlights: string;
  localizedHighlights: string;
  description: string;
  localizedDescription: string;
  admissions: string;
  localizedAdmissions: string;
  admissionPrices: AdmissionPriceRow[];
  cancellation: string;
  localizedCancellation: string;
  importantNotice: string;
  localizedImportantNotice: string;
  included: string;
  localizedIncluded: string;
  notIncluded: string;
  localizedNotIncluded: string;
  essentials: TourEssentialFields;
  fares: TourFareFields;
  hideRoomSelection?: boolean;
  addOns?: TourAddOn[];
  pdfTitle: string;
  localizedPdfTitle: string;
  pdfFileName: string;
  /** Newline-separated gallery image URLs (cover image is separate). */
  galleryImages: string;
  specialOffer: boolean;
  specialDeals: boolean;
  salePrice: string;
  hotSaleDescription: string;
  localizedHotSaleDescription: string;
  vacationPackage: boolean;
  travelNewsPackage: boolean;
  exploreMonth: ExploreMonthKey | "";
  busTourPackage: boolean;
  /** Where to Go destination category ids (linked to Destination names). */
  destinationCategoryIds: string[];
  status: ContentStatus;
  updatedAt: string;
};

export type MediaAsset = {
  id: string;
  fileName: string;
  type: "image" | "qr";
  url: string;
  sizeLabel: string;
  usedBy: string[];
  uploadedAt: string;
};

export type SiteSettings = {
  siteName: string;
  tagline: string;
  primaryPhoneLabel: string;
  primaryPhoneHref: string;
  secondaryPhoneLabel: string;
  secondaryPhoneHref: string;
  emailLabel: string;
  emailHref: string;
  officeAddress: string;
  officeAddressZh: string;
};

export type BookingStatus = "new" | "contacted" | "confirmed" | "cancelled" | "completed";

export type BookingSource = "tour_email" | "phone" | "quote_request" | "manual";

export type BookingRecord = {
  id: string;
  reference: string;
  status: BookingStatus;
  source: BookingSource;
  tourSlug?: string;
  tourTitle?: string;
  tourCode?: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  departureDate?: string;
  partySize?: number;
  locale?: BookingLocale;
  adults?: number;
  children?: number;
  rooms?: number;
  roomType?: RoomType;
  roomSelections?: RoomSelection[];
  departureSelection?: string;
  notes?: string;
  addOnSelections?: Array<{ addOnId: string; ticketTypeId: string; quantity: number }>;
  inquiryMessage?: string;
  inquirySubmittedAt?: string;
  inquiryEmailSentAt?: string;
  inquiryEmailId?: string;
  inquiryEmailError?: string;
  createdAt: string;
  updatedAt: string;
};

export type PaymentStatus = "pending" | "paid" | "partial" | "refunded" | "failed";

export type PaymentMethod = "card" | "bank_transfer" | "e_transfer" | "cash" | "other";

export type PaymentType = "deposit" | "balance" | "full" | "refund";

export type PaymentRecord = {
  id: string;
  reference: string;
  bookingId: string;
  bookingReference: string;
  customerName: string;
  tourTitle?: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  method: PaymentMethod;
  type: PaymentType;
  transactionId?: string;
  description: string;
  paidAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
};
