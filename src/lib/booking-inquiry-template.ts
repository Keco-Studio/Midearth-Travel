export type BookingInquiryAddOn = {
  name: string;
  ticketLabel: string;
  quantity: number;
  priceCents: number;
};

export type BookingInquiryRenderInput = {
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
  addOns: BookingInquiryAddOn[];
};

export type RenderedBookingInquiryEmail = {
  subject: string;
  html: string;
  text: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });
}

function escapeHtmlWithBreaks(value: string): string {
  return escapeHtml(value).replace(/\r\n|\r|\n/g, "<br>");
}

function formatParty(adults: number, children: number): string {
  return `${adults} ${adults === 1 ? "adult" : "adults"}, ${children} ${children === 1 ? "child" : "children"}`;
}

function formatAddOn(addOn: BookingInquiryAddOn): string {
  return `${addOn.name} — ${addOn.ticketLabel} × ${addOn.quantity} — CAD $${(
    addOn.priceCents / 100
  ).toFixed(2)}`;
}

export function renderBookingInquiryEmail(
  input: BookingInquiryRenderInput,
): RenderedBookingInquiryEmail {
  const tour = input.tourCode
    ? `${input.tourTitle} (${input.tourCode})`
    : input.tourTitle;
  const facts = [
    ["Booking reference", input.bookingReference],
    ["Customer", input.customerName],
    ["Email", input.customerEmail],
    ["Phone", input.customerPhone],
    ["Tour", tour],
    ["Departure", input.departureSelection],
    ["Travel party", formatParty(input.adults, input.children)],
    ...(input.roomSelections?.length
      ? [["Rooms", input.roomSelections.map((selection) => `${selection.quantity} × ${selection.label}`).join(", ")]]
      : input.rooms === undefined
        ? []
        : [[
          "Rooms",
          input.roomTypeLabel
            ? `${input.rooms} × ${input.roomTypeLabel}`
            : String(input.rooms),
        ]]),
  ];
  const addOnLines = input.addOns.length > 0
    ? input.addOns.map(formatAddOn)
    : ["None selected"];
  const message = input.message || "No question provided.";
  const htmlFacts = facts
    .map(([label, value]) => `<tr><th scope="row" style="padding:8px 12px;text-align:left;color:#667085;border-bottom:1px solid #e8e2d4;">${escapeHtml(label)}</th><td style="padding:8px 12px;border-bottom:1px solid #e8e2d4;">${escapeHtml(value)}</td></tr>`)
    .join("");

  return {
    subject: `New booking inquiry — ${input.bookingReference}`,
    html: [
      `<div style="background:#f6f3eb;padding:24px;font-family:Arial,sans-serif;color:#243b36;">`,
      `<div style="max-width:680px;margin:0 auto;background:#fff;border:1px solid #e8e2d4;border-radius:14px;overflow:hidden;">`,
      `<div style="padding:20px 24px;background:#173d35;color:#fff;font-size:20px;font-weight:700;">MidEarth Travel</div>`,
      `<div style="padding:24px;"><h1 style="margin:0 0 18px;font-size:24px;color:#173d35;">New booking inquiry</h1>`,
      `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">${htmlFacts}</table>`,
      `<h2 style="margin:24px 0 8px;font-size:17px;color:#173d35;">Selected add-ons</h2>`,
      `<ul style="margin:0;padding-left:20px;">${addOnLines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      `<h2 style="margin:24px 0 8px;font-size:17px;color:#173d35;">Customer question</h2>`,
      `<p style="margin:0;line-height:1.6;">${escapeHtmlWithBreaks(message)}</p></div></div></div>`,
    ].join(""),
    text: [
      "MidEarth Travel — New booking inquiry",
      ...facts.map(([label, value]) => `${label}: ${value}`),
      "Selected add-ons:",
      ...addOnLines.map((line) => `- ${line}`),
      "Customer question:",
      message,
    ].join("\n"),
  };
}
