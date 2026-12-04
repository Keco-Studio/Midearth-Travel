import assert from "node:assert/strict";
import test from "node:test";
import * as paymentDomain from "../src/lib/payment-domain.ts";
import * as tourBookingRequest from "../src/lib/tour-booking-request.ts";

type BookingInquiryValidator = (value: unknown) => {
  bookingId: string;
  customerEmail: string;
  message: string;
  addOnSelections: Array<{
    addOnId: string;
    ticketTypeId: string;
    quantity: number;
  }>;
};

test("validates an inquiry for an existing booking", () => {
  const validateBookingInquiryInput = (
    paymentDomain as typeof paymentDomain & {
      validateBookingInquiryInput?: BookingInquiryValidator;
    }
  ).validateBookingInquiryInput;

  assert.equal(typeof validateBookingInquiryInput, "function");
  if (!validateBookingInquiryInput) return;

  assert.deepEqual(
    validateBookingInquiryInput({
      bookingId: " tour-123 ",
      customerEmail: " ADA@EXAMPLE.COM ",
      message: " Is airport pickup available? ",
      addOnSelections: [
        { addOnId: " meal ", ticketTypeId: " adult ", quantity: 2 },
      ],
    }),
    {
      bookingId: "tour-123",
      customerEmail: "ADA@EXAMPLE.COM",
      message: "Is airport pickup available?",
      addOnSelections: [
        { addOnId: " meal ", ticketTypeId: " adult ", quantity: 2 },
      ],
    },
  );
});

test("rejects malformed booking inquiry requests", () => {
  const validateBookingInquiryInput = (
    paymentDomain as typeof paymentDomain & {
      validateBookingInquiryInput?: BookingInquiryValidator;
    }
  ).validateBookingInquiryInput;

  assert.equal(typeof validateBookingInquiryInput, "function");
  if (!validateBookingInquiryInput) return;

  for (const input of [
    { bookingId: "", customerEmail: "ada@example.com" },
    { bookingId: "tour-123", customerEmail: "not-an-email" },
    {
      bookingId: "tour-123",
      customerEmail: "ada@example.com",
      message: "x".repeat(2001),
    },
    {
      bookingId: "tour-123",
      customerEmail: "ada@example.com",
      addOnSelections: "meal",
    },
  ]) {
    assert.throws(() => validateBookingInquiryInput(input), /inquiry|email|booking|message|selection/i);
  }
});

test("builds an inquiry request for the booking already created at review", () => {
  const buildBookingInquiryRequest = (
    tourBookingRequest as typeof tourBookingRequest & {
      buildBookingInquiryRequest?: (
        bookingId: string,
        customerEmail: string,
        message: string,
        addOnSelections: Array<{
          addOnId: string;
          ticketTypeId: string;
          quantity: number;
        }>,
      ) => unknown;
    }
  ).buildBookingInquiryRequest;

  assert.equal(typeof buildBookingInquiryRequest, "function");
  if (!buildBookingInquiryRequest) return;

  assert.deepEqual(
    buildBookingInquiryRequest(
      "tour-123",
      "ada@example.com",
      "Is airport pickup available?",
      [{ addOnId: "cruise", ticketTypeId: "adult", quantity: 2 }],
    ),
    {
      bookingId: "tour-123",
      customerEmail: "ada@example.com",
      message: "Is airport pickup available?",
      addOnSelections: [
        { addOnId: "cruise", ticketTypeId: "adult", quantity: 2 },
      ],
    },
  );
});

test("renders a safe admin notification with the full inquiry context", async () => {
  const templateModule = await import("../src/lib/booking-inquiry-template.ts").catch(
    () => ({}),
  ) as {
    renderBookingInquiryEmail?: (input: {
      bookingReference: string;
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      tourTitle: string;
      tourCode?: string;
      departureSelection: string;
      adults: number;
      children: number;
      rooms?: number;
      roomTypeLabel?: string;
      roomSelections?: Array<{ label: string; quantity: number }>;
      message: string;
      addOns: Array<{
        name: string;
        ticketLabel: string;
        quantity: number;
        priceCents: number;
      }>;
    }) => { subject: string; html: string; text: string };
  };
  const renderBookingInquiryEmail = templateModule.renderBookingInquiryEmail;

  assert.equal(typeof renderBookingInquiryEmail, "function");
  if (!renderBookingInquiryEmail) return;

  const email = renderBookingInquiryEmail({
    bookingReference: "TB-2026-TOUR123",
    customerName: "Ada <Lovelace>",
    customerEmail: "ada@example.com",
    customerPhone: "613-555-0123",
    tourTitle: "Maple Leaves",
    tourCode: "ML-2026",
    departureSelection: "October 12, 2026",
    adults: 2,
    children: 1,
    rooms: 2,
    roomTypeLabel: "Double room",
    message: "Is airport pickup available? <script>alert(1)</script>",
    addOns: [
      {
        name: "Lake cruise",
        ticketLabel: "Adult",
        quantity: 2,
        priceCents: 8307,
      },
    ],
  });

  assert.equal(email.subject, "New booking inquiry — TB-2026-TOUR123");
  assert.match(email.text, /Ada <Lovelace>/);
  assert.match(email.text, /ada@example\.com/);
  assert.match(email.text, /Maple Leaves \(ML-2026\)/);
  assert.match(email.text, /2 adults, 1 child/);
  assert.match(email.text, /Rooms: 2 × Double room/);
  assert.match(email.text, /Lake cruise — Adult × 2 — CAD \$83\.07/);
  assert.match(email.text, /Is airport pickup available\?/);
  assert.doesNotMatch(email.html, /<script>/);
  assert.match(email.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("renders all selected room types in an inquiry notification", async () => {
  const { renderBookingInquiryEmail } = await import("../src/lib/booking-inquiry-template.ts");
  const email = renderBookingInquiryEmail({
    bookingReference: "TB-MULTI",
    customerName: "Ada",
    customerEmail: "ada@example.com",
    customerPhone: "613-555-0123",
    tourTitle: "Maple Leaves",
    departureSelection: "October 12",
    adults: 3,
    children: 0,
    roomSelections: [
      { label: "1-person room", quantity: 1 },
      { label: "2-person room", quantity: 2 },
    ],
    message: "",
    addOns: [],
  });

  assert.match(email.text, /Rooms: 1 × 1-person room, 2 × 2-person room/);
  assert.match(email.html, /1 × 1-person room, 2 × 2-person room/);
});

test("sends inquiry notifications through the dedicated info Resend account", async () => {
  const resendModule = await import(
    "../src/lib/resend-booking-inquiry-email-core.ts"
  ).catch(() => ({})) as {
    sendBookingInquiryEmailWithEnvironment?: (
      input: {
        bookingId: string;
        replyTo: string;
        message: { subject: string; html: string; text: string };
      },
      environment: Record<string, string>,
      fetchImplementation: typeof fetch,
    ) => Promise<{ id: string }>;
  };
  const sendBookingInquiryEmailWithEnvironment =
    resendModule.sendBookingInquiryEmailWithEnvironment;

  assert.equal(typeof sendBookingInquiryEmailWithEnvironment, "function");
  if (!sendBookingInquiryEmailWithEnvironment) return;

  let request: Request | undefined;
  const result = await sendBookingInquiryEmailWithEnvironment(
    {
      bookingId: "tour-123",
      replyTo: "ada@example.com",
      message: {
        subject: "New booking inquiry — TB-2026-TOUR123",
        html: "<p>Inquiry</p>",
        text: "Inquiry",
      },
    },
    {
      INQUIRY_RESEND_API_KEY: "re_info_key",
      INQUIRY_EMAIL_FROM: "MidEarth Travel <info@midearth.ca>",
      INQUIRY_NOTIFICATION_EMAIL: "info@midearth.ca",
    },
    async (input, init) => {
      request = new Request(input, init);
      return Response.json({ id: "email_inquiry_123" });
    },
  );

  assert.equal(result.id, "email_inquiry_123");
  assert.equal(request?.headers.get("Authorization"), "Bearer re_info_key");
  assert.equal(request?.headers.get("Idempotency-Key"), "booking-inquiry-tour-123");
  assert.deepEqual(JSON.parse(await request!.text()), {
    from: "MidEarth Travel <info@midearth.ca>",
    to: ["info@midearth.ca"],
    reply_to: "ada@example.com",
    subject: "New booking inquiry — TB-2026-TOUR123",
    html: "<p>Inquiry</p>",
    text: "Inquiry",
  });
});

test("requires complete dedicated inquiry email configuration", async () => {
  const resendModule = await import(
    "../src/lib/resend-booking-inquiry-email-core.ts"
  ).catch(() => ({})) as {
    sendBookingInquiryEmailWithEnvironment?: (
      input: {
        bookingId: string;
        replyTo: string;
        message: { subject: string; html: string; text: string };
      },
      environment: Record<string, string>,
      fetchImplementation: typeof fetch,
    ) => Promise<{ id: string }>;
  };
  const sendBookingInquiryEmailWithEnvironment =
    resendModule.sendBookingInquiryEmailWithEnvironment;

  assert.equal(typeof sendBookingInquiryEmailWithEnvironment, "function");
  if (!sendBookingInquiryEmailWithEnvironment) return;

  await assert.rejects(
    () => sendBookingInquiryEmailWithEnvironment(
      {
        bookingId: "tour-123",
        replyTo: "ada@example.com",
        message: { subject: "Inquiry", html: "Inquiry", text: "Inquiry" },
      },
      {},
      async () => Response.json({ id: "unexpected" }),
    ),
    /INQUIRY_RESEND_API_KEY/,
  );
});

const bookingFixture = {
  id: "tour-123",
  reference: "TB-2026-TOUR123",
  status: "new" as const,
  source: "tour_email" as const,
  tourSlug: "maple-leaves",
  tourTitle: "Maple Leaves",
  tourCode: "ML-2026",
  customerName: "Ada Lovelace",
  customerEmail: "ada@example.com",
  customerPhone: "613-555-0123",
  adults: 2,
  children: 1,
  rooms: 2,
  departureSelection: "October 12, 2026",
  createdAt: "2026-12-04T09:00:00.000Z",
  updatedAt: "2026-12-04T09:00:00.000Z",
};

test("only the email owner can submit an inquiry for an existing booking", async () => {
  const deliveryModule = await import("../src/lib/booking-inquiry-delivery.ts") as {
    requireBookingInquiryOwner?: (
      booking: typeof bookingFixture | null,
      customerEmail: string,
    ) => typeof bookingFixture;
  };
  const requireBookingInquiryOwner = deliveryModule.requireBookingInquiryOwner;

  assert.equal(typeof requireBookingInquiryOwner, "function");
  if (!requireBookingInquiryOwner) return;

  assert.equal(
    requireBookingInquiryOwner(bookingFixture, "ADA@example.com"),
    bookingFixture,
  );
  assert.throws(
    () => requireBookingInquiryOwner(bookingFixture, "other@example.com"),
    /booking not found/i,
  );
  assert.throws(
    () => requireBookingInquiryOwner(null, "ada@example.com"),
    /booking not found/i,
  );
});

test("saves the existing booking before sending its inquiry notification", async () => {
  const deliveryModule = await import(
    "../src/lib/booking-inquiry-delivery.ts"
  ).catch(() => ({})) as {
    deliverBookingInquiry?: (
      input: {
        booking: typeof bookingFixture;
        message: string;
        addOnSelections: Array<{ addOnId: string; ticketTypeId: string; quantity: number }>;
        addOns: Array<{ name: string; ticketLabel: string; quantity: number; priceCents: number }>;
      },
      dependencies: {
        saveInquiry: (...args: unknown[]) => Promise<typeof bookingFixture>;
        sendInquiryEmail: (input: { bookingId: string; replyTo: string; message: { subject: string } }) => Promise<{ id: string }>;
        markEmailSent: (...args: unknown[]) => Promise<void>;
        recordEmailError: (...args: unknown[]) => Promise<void>;
      },
    ) => Promise<typeof bookingFixture>;
  };
  const deliverBookingInquiry = deliveryModule.deliverBookingInquiry;

  assert.equal(typeof deliverBookingInquiry, "function");
  if (!deliverBookingInquiry) return;

  const calls: string[] = [];
  const savedBooking = {
    ...bookingFixture,
    inquiryMessage: "Is airport pickup available?",
    inquirySubmittedAt: "2026-12-04T10:00:00.000Z",
    updatedAt: "2026-12-04T10:00:00.000Z",
  };
  const result = await deliverBookingInquiry(
    {
      booking: bookingFixture,
      message: "Is airport pickup available?",
      addOnSelections: [{ addOnId: "cruise", ticketTypeId: "adult", quantity: 2 }],
      addOns: [{ name: "Lake cruise", ticketLabel: "Adult", quantity: 2, priceCents: 8307 }],
    },
    {
      saveInquiry: async (bookingId, message, selections) => {
        assert.equal(bookingId, "tour-123");
        assert.equal(message, "Is airport pickup available?");
        assert.deepEqual(selections, [{ addOnId: "cruise", ticketTypeId: "adult", quantity: 2 }]);
        calls.push("save");
        return savedBooking;
      },
      sendInquiryEmail: async (input) => {
        assert.equal(input.bookingId, "tour-123");
        assert.equal(input.replyTo, "ada@example.com");
        assert.equal(input.message.subject, "New booking inquiry — TB-2026-TOUR123");
        calls.push("send");
        return { id: "email_inquiry_123" };
      },
      markEmailSent: async (bookingId, emailId) => {
        assert.equal(bookingId, "tour-123");
        assert.equal(emailId, "email_inquiry_123");
        calls.push("mark");
      },
      recordEmailError: async () => assert.fail("success must not record an email error"),
    },
  );

  assert.equal(result, savedBooking);
  assert.deepEqual(calls, ["save", "send", "mark"]);
});

test("keeps a saved inquiry and records a safe email delivery error", async () => {
  const deliveryModule = await import(
    "../src/lib/booking-inquiry-delivery.ts"
  ).catch(() => ({})) as {
    deliverBookingInquiry?: (
      input: {
        booking: typeof bookingFixture;
        message: string;
        addOnSelections: [];
        addOns: [];
      },
      dependencies: {
        saveInquiry: (...args: unknown[]) => Promise<typeof bookingFixture>;
        sendInquiryEmail: (...args: unknown[]) => Promise<{ id: string }>;
        markEmailSent: (...args: unknown[]) => Promise<void>;
        recordEmailError: (bookingId: string, message: string) => Promise<void>;
      },
    ) => Promise<typeof bookingFixture>;
  };
  const deliverBookingInquiry = deliveryModule.deliverBookingInquiry;

  assert.equal(typeof deliverBookingInquiry, "function");
  if (!deliverBookingInquiry) return;

  let recordedError = "";
  const failure = new Error(`Resend failed\n${"x".repeat(600)}`);
  await assert.rejects(
    () => deliverBookingInquiry(
      { booking: bookingFixture, message: "", addOnSelections: [], addOns: [] },
      {
        saveInquiry: async () => bookingFixture,
        sendInquiryEmail: async () => { throw failure; },
        markEmailSent: async () => assert.fail("failed email must not be marked sent"),
        recordEmailError: async (bookingId, message) => {
          assert.equal(bookingId, "tour-123");
          recordedError = message;
        },
      },
    ),
    failure,
  );
  assert.match(recordedError, /^Resend failed x+/);
  assert.ok(recordedError.length <= 500);
});
