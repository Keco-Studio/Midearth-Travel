import "server-only";
import {
  sendBookingInquiryEmailWithEnvironment,
  type SendBookingInquiryEmailInput,
} from "./resend-booking-inquiry-email-core.ts";

export function sendBookingInquiryEmail(
  input: SendBookingInquiryEmailInput,
): Promise<{ id: string }> {
  return sendBookingInquiryEmailWithEnvironment(input, process.env);
}
