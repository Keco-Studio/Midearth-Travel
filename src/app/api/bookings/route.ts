import { validateTourBookingInput } from "@/lib/payment-domain";
import { createTourBooking } from "@/lib/supabase-bookings";
import { loadPublishedTours } from "@/lib/supabase-tours";
import {
  getTourDepartureOptions,
  requireBookableTourDeparture,
} from "@/lib/tour-departure-availability";
import {
  getBookingRoomSelections,
} from "@/lib/room-pricing";
import { calculateTourPackagePrice } from "@/lib/tour-package-pricing";

export async function POST(request: Request) {
  try {
    const input = validateTourBookingInput(await request.json());
    const tour = (await loadPublishedTours()).find((entry) => entry.slug === input.tourSlug);
    if (!tour) return Response.json({ error: "Tour not found" }, { status: 400 });
    requireBookableTourDeparture(
      input.departureDate,
      getTourDepartureOptions(
        input.locale,
        tour.departureSchedule,
        tour.departures ?? [],
        tour.localizedDepartures ?? [],
      ),
    );
    const requestedRoomSelections = getBookingRoomSelections(input);
    const roomSelectionHidden = tour.hideRoomSelection ?? false;
    if (roomSelectionHidden && requestedRoomSelections.length > 0) {
      throw new Error("Room selection is not available for this tour");
    }
    const roomSelections = roomSelectionHidden ? undefined : requestedRoomSelections;
    calculateTourPackagePrice(
      tour.fares ?? [],
      input.adults,
      input.children,
      roomSelections,
    );

    const booking = await createTourBooking({
      ...input,
      ...(roomSelections === undefined ? {} : { roomSelections }),
      tourTitle: tour.title,
      tourCode: tour.code,
    });
    return Response.json({ bookingId: booking.id, reference: booking.reference });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create tour booking";
    const status = /required|adult|children|rooms|room type|valid|not found|available departure|guests assigned|not available|not configured/i.test(message) ? 400 : 500;
    return Response.json({ error: message }, { status });
  }
}
