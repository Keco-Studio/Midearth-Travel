import type { RenderedBookingInquiryEmail } from "./booking-inquiry-template.ts";

export type SendBookingInquiryEmailInput = {
  bookingId: string;
  replyTo: string;
  message: RenderedBookingInquiryEmail;
};

type InquiryEmailEnvironment = Partial<Record<string, string | undefined>>;

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

function requiredValue(environment: InquiryEmailEnvironment, name: string): string {
  const value = environment[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  if (/replace_(?:me|with_[a-z0-9_-]+)/i.test(value)) {
    throw new Error(`${name} contains a placeholder`);
  }
  return value;
}

function validateEmail(value: string, label: string): string {
  const trimmed = value.trim();
  const address = trimmed.includes("<") || trimmed.includes(">")
    ? trimmed.match(/^[^<>]+<([^<>]+)>$/)?.[1]?.trim()
    : trimmed;
  if (
    !address ||
    address.length > 254 ||
    /[\r\n]/.test(trimmed) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)
  ) {
    throw new Error(`${label} must be a valid email address`);
  }
  return trimmed;
}

export async function sendBookingInquiryEmailWithEnvironment(
  input: SendBookingInquiryEmailInput,
  environment: InquiryEmailEnvironment,
  fetchImplementation: typeof fetch = globalThis.fetch,
): Promise<{ id: string }> {
  const apiKey = requiredValue(environment, "INQUIRY_RESEND_API_KEY");
  const from = validateEmail(
    requiredValue(environment, "INQUIRY_EMAIL_FROM"),
    "INQUIRY_EMAIL_FROM",
  );
  const recipient = validateEmail(
    requiredValue(environment, "INQUIRY_NOTIFICATION_EMAIL"),
    "INQUIRY_NOTIFICATION_EMAIL",
  );
  const replyTo = validateEmail(input.replyTo, "replyTo");
  const bookingId = input.bookingId.trim();
  if (!bookingId) throw new Error("bookingId is required");

  let response: Response;
  try {
    response = await fetchImplementation(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `booking-inquiry-${bookingId}`,
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        reply_to: replyTo,
        subject: input.message.subject,
        html: input.message.html,
        text: input.message.text,
      }),
    });
  } catch {
    throw new Error("Unable to send booking inquiry email");
  }

  if (!response.ok) {
    throw new Error(`Resend booking inquiry email failed (${response.status})`);
  }

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    throw new Error("Resend booking inquiry email returned an invalid response");
  }
  if (
    !responseBody ||
    typeof responseBody !== "object" ||
    !("id" in responseBody) ||
    typeof responseBody.id !== "string" ||
    !responseBody.id.trim()
  ) {
    throw new Error("Resend booking inquiry email returned an invalid response");
  }

  return { id: responseBody.id };
}
