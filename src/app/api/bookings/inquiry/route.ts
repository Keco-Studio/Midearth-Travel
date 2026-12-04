import {
  deliverBookingInquiry,
  requireBookingInquiryOwner,
} from "@/lib/booking-inquiry-delivery";
import { validateBookingInquiryInput } from "@/lib/payment-domain";
import { sendBookingInquiryEmail } from "@/lib/resend-booking-inquiry-email";
import {
  loadBookingById,
  markBookingInquiryEmailSent,
  recordBookingInquiryEmailError,
  saveBookingInquiry,
} from "@/lib/supabase-bookings";
import { loadPublishedTours } from "@/lib/supabase-tours";
import { validateAddOnSelections } from "@/lib/tour-add-ons";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = validateBookingInquiryInput(await request.json());
    const booking = requireBookingInquiryOwner(
      await loadBookingById(input.bookingId),
      input.customerEmail,
    );
    const tour = (await loadPublishedTours()).find(
      (entry) => entry.slug === booking.tourSlug,
    );
    if (!tour) {
      return Response.json({ error: "Tour not found" }, { status: 400 });
    }

    const addOnSelections = validateAddOnSelections(
      tour.addOns ?? [],
      input.addOnSelections,
    );
    const addOns = addOnSelections.map((selection) => {
      const addOn = tour.addOns!.find(
        (candidate) => candidate.id === selection.addOnId,
      )!;
      const ticket = addOn.ticketTypes.find(
        (candidate) => candidate.id === selection.ticketTypeId,
      )!;
      return {
        name: addOn.name,
        ticketLabel: ticket.label,
        quantity: selection.quantity,
        priceCents: ticket.priceCents,
      };
    });
    const savedBooking = await deliverBookingInquiry(
      {
        booking,
        message: input.message,
        addOnSelections,
        addOns,
      },
      {
        saveInquiry: saveBookingInquiry,
        sendInquiryEmail: sendBookingInquiryEmail,
        markEmailSent: markBookingInquiryEmailSent,
        recordEmailError: recordBookingInquiryEmailError,
      },
    );

    return Response.json({
      ok: true,
      bookingId: savedBooking.id,
      reference: savedBooking.reference,
    });
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "Unable to submit booking inquiry";
    const status = /required|valid|not found|unknown|duplicate|quantity|message|selection/i.test(message)
      ? 400
      : /INQUIRY_|not configured/i.test(message)
        ? 503
        : 500;
    console.error("Booking inquiry submission failed", error);
    return Response.json(
      {
        error: status === 500
          ? "Your inquiry was saved, but the notification email could not be sent. Please try again."
          : message,
      },
      { status },
    );
  }
}
