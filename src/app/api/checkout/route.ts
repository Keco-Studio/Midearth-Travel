import { randomUUID } from "node:crypto";
import {
  createCheckoutReturnUrls,
  normalizeCurrency,
  validateCheckoutInput,
} from "@/lib/payment-domain";
import { calculateAddOnTotal, validateAddOnSelections } from "@/lib/tour-add-ons";
import { getStripe } from "@/lib/stripe";
import {
  attachStripeSession,
  createPaymentOrder,
} from "@/lib/supabase-payments";
import { loadPublishedTours } from "@/lib/supabase-tours";
import { loadBookingById } from "@/lib/supabase-bookings";
import {
  calculateRoomSelectionsTotal,
  getBookingRoomSelections,
  getRoomTypeLabel,
  getRoomTypePriceCents,
  normalizeRoomPrices,
} from "@/lib/room-pricing";
import { calculateTourCheckoutTotal } from "@/lib/tour-package-pricing";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = validateCheckoutInput(await request.json());
    const tour = (await loadPublishedTours()).find((entry) => entry.slug === input.tourSlug);
    if (!tour) return Response.json({ error: "Tour not found" }, { status: 400 });

    const booking = await loadBookingById(input.bookingId);
    if (
      (!booking ||
        booking.tourSlug !== tour.slug ||
        booking.customerEmail?.toLocaleLowerCase("en") !== input.customerEmail.toLocaleLowerCase("en"))
    ) {
      return Response.json({ error: "Booking not found" }, { status: 400 });
    }

    const roomPrices = normalizeRoomPrices(tour.roomPrices, tour.roomPriceCents);
    const roomSelections = getBookingRoomSelections(booking);
    const roomTotalCents = calculateRoomSelectionsTotal(roomPrices, roomSelections);
    const addOnSelections = validateAddOnSelections(tour.addOns ?? [], input.addOnSelections ?? []);
    const addOnTotal = calculateAddOnTotal(tour.addOns ?? [], addOnSelections);
    const checkoutTotal = calculateTourCheckoutTotal(
      tour.fares ?? [],
      booking.adults ?? Number.NaN,
      booking.children ?? Number.NaN,
      roomTotalCents,
      addOnTotal,
    );
    const { packagePrice, tourTaxCents, totalCents: totalAmountCents } = checkoutTotal;
    const currency = normalizeCurrency("CAD");
    const paymentId = `pay_${randomUUID()}`;
    const reference = `PAY-${new Date().getUTCFullYear()}-${paymentId.slice(-8).toUpperCase()}`;
    const stripe = getStripe();
    await createPaymentOrder({
      id: paymentId,
      reference,
      bookingId: input.bookingId,
      tourSlug: tour.slug,
      fareLabel: packagePrice.fareLabel,
      paymentType: input.paymentType,
      customerEmail: input.customerEmail,
      amountCents: totalAmountCents,
      currency,
    });

    const returnUrls = createCheckoutReturnUrls({
      requestUrl: request.url,
      tourSlug: tour.slug,
      paymentId,
    });
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      customer_email: input.customerEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency,
            unit_amount: packagePrice.totalCents + tourTaxCents,
            product_data: {
              name: `${tour.title} — ${packagePrice.fareLabel}`,
              description: `${input.paymentType} payment for ${tour.title}`,
            },
          },
        },
        ...roomSelections.map((selection) => ({
              quantity: selection.quantity,
              price_data: {
                currency,
                unit_amount: getRoomTypePriceCents(roomPrices, selection.roomType),
                product_data: {
                  name: `${tour.title} — ${getRoomTypeLabel(selection.roomType, "en")}`,
                  description: `Room charge for ${tour.title}`,
                },
              },
            })),
        ...addOnSelections.map((selection) => {
          const item = tour.addOns!.find((candidate) => candidate.id === selection.addOnId)!;
          const ticket = item.ticketTypes.find((candidate) => candidate.id === selection.ticketTypeId)!;
          return { quantity: selection.quantity, price_data: { currency, unit_amount: ticket.priceCents, product_data: { name: `${item.name} — ${ticket.label}`, description: `Tax-inclusive add-on for ${tour.title}` } } };
        }),
      ],
      metadata: {
        paymentId,
        paymentReference: reference,
        tourSlug: tour.slug,
        fareLabel: packagePrice.fareLabel,
        paymentType: input.paymentType,
        adults: String(booking.adults),
        children: String(booking.children),
        packageTotalCents: String(packagePrice.totalCents),
        tourTaxCents: String(tourTaxCents),
        addOnTotalCents: String(addOnTotal),
        roomCount: String(booking?.rooms ?? 0),
        roomType: booking.roomType ?? "",
        roomSelections: JSON.stringify(roomSelections),
        roomTotalCents: String(roomTotalCents),
      },
      success_url: returnUrls.successUrl,
      cancel_url: returnUrls.cancelUrl,
    });
    if (!session.url) throw new Error("Stripe did not return a Checkout URL");
    await attachStripeSession(paymentId, session.id);
    return Response.json({ url: session.url, paymentId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to start checkout";
    const status = /required|valid|not found|room type|only CAD|adult|children/i.test(message) ? 400 : /not configured/i.test(message) ? 503 : 500;
    console.error("Checkout session creation failed", error);
    return Response.json({ error: status === 500 ? "Unable to start checkout" : message }, { status });
  }
}
