"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CircleCheckBig,
  CreditCard,
  LoaderCircle,
  MessageSquareText,
} from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { Navbar } from "@/components/navbar";
import { useLang } from "@/context/lang-context";
import { type Tour, getTourDisplayTitle } from "@/data/tours";
import { type ContentData } from "@/lib/content-values";
import {
  getLocalizedContent,
  getLocalizedTourValue,
} from "@/lib/localized-content";
import {
  getTourDepartureOptions,
  isBookableTourDeparture,
} from "@/lib/tour-departure-availability";
import {
  buildBookingInquiryRequest,
  buildTourBookingRequest,
  getTourBookingReviewGate,
  type TourBookingFormValues,
} from "@/lib/tour-booking-request";
import styles from "./tour-booking-page.module.css";
import {
  calculateAddOnTotal,
  getMandatoryAddOnSelectionError,
  getTourAddOnDescription,
  syncMandatoryAddOnSelections,
  type TourAddOnSelection,
} from "@/lib/tour-add-ons";
import { formatCadCents } from "@/lib/cad-price";
import {
  getAssignedGuestCount,
  getRoomAssignmentMessage,
  type RoomSelection,
  type RoomType,
} from "@/lib/room-pricing";
import {
  buildTourPackageBreakdownFromFares,
  calculateTourCheckoutTotal,
  getAvailableRoomTypesFromFares,
} from "@/lib/tour-package-pricing";

type BookingForm = TourBookingFormValues;

const emptyForm: BookingForm = {
  departureDate: "",
  customerName: "",
  customerEmail: "",
  customerPhone: "",
  adults: "1",
  children: "0",
  rooms: "",
  roomType: "",
  notes: "",
};

export function TourBookingPage({
  tour,
  content,
  backgroundImage,
  initialDeparture,
}: {
  tour: Tour;
  content: ContentData;
  backgroundImage: string;
  initialDeparture?: string;
}) {
  const { lang } = useLang();
  const departureOptions = getTourDepartureOptions(
    lang,
    tour.departureSchedule,
    tour.departures ?? [],
    tour.localizedDepartures ?? [],
  );
  const [form, setForm] = useState<BookingForm>(() => ({
    ...emptyForm,
    departureDate: initialDeparture && isBookableTourDeparture(
      initialDeparture,
      departureOptions,
    )
      ? initialDeparture
      : "",
  }));
  const [step, setStep] = useState<"form" | "review" | "inquiry-success">("form");
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState(false);
  const [inquiring, setInquiring] = useState(false);
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [inquiryReference, setInquiryReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [roomQuantities, setRoomQuantities] = useState<Partial<Record<RoomType, string>>>({});
  const addOns = tour.addOns ?? [];
  const [addOnSelections, setAddOnSelections] = useState<TourAddOnSelection[]>(
    () => syncMandatoryAddOnSelections(
      addOns,
      [],
      { adults: Number(emptyForm.adults), children: Number(emptyForm.children) },
    ),
  );

  const title = getLocalizedTourValue(lang, tour.localizedTitle, getTourDisplayTitle(tour));
  const duration = getLocalizedTourValue(lang, tour.localizedDuration, tour.duration);
  const departureIsBookable = isBookableTourDeparture(
    form.departureDate,
    departureOptions,
  );
  const addOnTotal = calculateAddOnTotal(addOns, addOnSelections);
  const roomSelectionHidden = tour.hideRoomSelection ?? false;
  const availableRoomTypes = roomSelectionHidden
    ? []
    : getAvailableRoomTypesFromFares(tour.fares ?? [], lang);
  const roomSelections: RoomSelection[] = availableRoomTypes.flatMap((room) => {
    const quantity = Number(roomQuantities[room.type] ?? 0);
    return Number.isInteger(quantity) && quantity > 0
      ? [{ roomType: room.type, quantity }]
      : [];
  });
  const totalGuests = (Number(form.adults) || 0) + (Number(form.children) || 0);
  const assignedGuests = getAssignedGuestCount(roomSelections);
  const roomSelectionIsValid = roomSelectionHidden || (
    roomSelections.length > 0
    && assignedGuests === totalGuests
    && availableRoomTypes.every((room) => {
      const quantity = Number(roomQuantities[room.type] ?? 0);
      return Number.isInteger(quantity) && quantity >= 0;
    })
  );
  const checkoutTotal = (() => {
    try {
      return calculateTourCheckoutTotal(
        tour.fares ?? [],
        Number(form.adults),
        Number(form.children),
        addOnTotal,
        roomSelectionHidden ? undefined : roomSelections,
      );
    } catch {
      return null;
    }
  })();
  const tourTaxCents = checkoutTotal?.tourTaxCents ?? 0;
  const packageBreakdown = checkoutTotal
    ? buildTourPackageBreakdownFromFares(
        tour.fares ?? [],
        Number(form.adults),
        Number(form.children),
        roomSelectionHidden ? undefined : roomSelections,
      )
    : [];
  const totalPrice = formatCadCents(checkoutTotal?.totalCents ?? 0);
  const text = {
    book: getLocalizedContent(content, "book", lang, "Book now"),
    complete: getLocalizedContent(content, "complete", lang, "Complete your details, then review your booking and payment amount."),
    departure: getLocalizedContent(content, "departure", lang, "Departure date"),
    selectDeparture: getLocalizedContent(content, "selectDeparture", lang, "Select a departure date"),
    name: getLocalizedContent(content, "name", lang, "Name"),
    email: getLocalizedContent(content, "email", lang, "Email"),
    phone: getLocalizedContent(content, "phone", lang, "Contact phone number"),
    adults: getLocalizedContent(content, "adults", lang, "Adults"),
    children: getLocalizedContent(content, "children", lang, "Children"),
    childAgeHint: lang === "zh" ? "12岁及以下" : "12 years old and under",
    rooms: getLocalizedContent(content, "rooms", lang, "Rooms"),
    roomType: lang === "zh" ? "房型" : "Room type",
    selectRoomType: lang === "zh" ? "请选择房型" : "Select a room type",
    roomSelectionHint: lang === "zh"
      ? "建议按标准满住计价，所选房间的合计入住人数须等于出行人数。"
      : "Pricing assumes standard full occupancy. Selected room capacity must equal the travel party.",
    notes: getLocalizedContent(
      content,
      "notes",
      lang,
      lang === "zh" ? "特殊需求（选填）" : "Special requirements (optional)",
    ),
    notesHint: getLocalizedContent(
      content,
      "notesHint",
      lang,
      lang === "zh"
        ? "请填写饮食、无障碍、房间安排或其他特殊需求。"
        : "Dietary, accessibility, rooming, or other special requirements.",
    ),
    continue: getLocalizedContent(content, "continue", lang, "Continue to review"),
    review: getLocalizedContent(content, "review", lang, "Review your booking"),
    reviewHint: getLocalizedContent(content, "reviewHint", lang, "Check your details before continuing to secure payment."),
    package: getLocalizedContent(content, "package", lang, "Tour package"),
    party: getLocalizedContent(content, "party", lang, "Travel party"),
    packagePrice: getLocalizedContent(content, "packagePrice", lang, "Package price"),
    back: getLocalizedContent(content, "back", lang, "Back to edit"),
    pay: getLocalizedContent(content, "pay", lang, "Pay securely"),
    inquiryQuestion: getLocalizedContent(
      content,
      "inquiryQuestion",
      lang,
      lang === "zh" ? "想咨询的问题" : "Questions for our travel advisor",
    ),
    inquiryHint: getLocalizedContent(
      content,
      "inquiryHint",
      lang,
      lang === "zh"
        ? "您可以填写有关行程、接送、住宿或其他安排的问题。"
        : "Ask about the itinerary, transfers, accommodation, or any other arrangements.",
    ),
    inquiryPlaceholder: getLocalizedContent(
      content,
      "inquiryPlaceholder",
      lang,
      lang === "zh" ? "请输入您的问题（选填）" : "Type your question (optional)",
    ),
    inquiry: getLocalizedContent(
      content,
      "inquiry",
      lang,
      lang === "zh" ? "提交询单" : "Book to Inquiry",
    ),
    inquirySubmitting: getLocalizedContent(
      content,
      "inquirySubmitting",
      lang,
      lang === "zh" ? "正在提交" : "Submitting inquiry",
    ),
    inquirySuccessTitle: getLocalizedContent(
      content,
      "inquirySuccessTitle",
      lang,
      lang === "zh" ? "询单已提交" : "Inquiry submitted",
    ),
    inquirySuccessMessage: getLocalizedContent(
      content,
      "inquirySuccessMessage",
      lang,
      lang === "zh"
        ? "我们已收到您的行程信息和问题，旅游顾问会尽快与您联系。"
        : "We received your trip details and question. A travel advisor will contact you soon.",
    ),
    reference: getLocalizedContent(
      content,
      "reference",
      lang,
      lang === "zh" ? "订单编号" : "Booking reference",
    ),
    noPrice: getLocalizedContent(content, "noPrice", lang, "Online payment is not available for this tour. Please contact us for a quote."),
    unavailable: getLocalizedContent(content, "unavailable", lang, "We could not save your booking. Please try again."),
    mandatoryMismatch: lang === "zh"
      ? "必付项目的成人、儿童票数必须与出游人数一致，请检查后再付款。"
      : "Mandatory adult and child ticket quantities must match the travel party before payment.",
    backToTour: getLocalizedContent(content, "backToTour", lang, "Back to tour details"),
  };

  const roomAssignmentMessage = roomSelectionHidden
    ? null
    : getRoomAssignmentMessage(assignedGuests, totalGuests, lang);
  const reviewGate = getTourBookingReviewGate({
    departureIsBookable,
    checkoutAvailable: checkoutTotal !== null,
    roomChoicesAvailable: availableRoomTypes.length > 0,
    roomAssignmentMessage,
  });
  const canContinue = reviewGate.canContinue;

  const partySummary = useMemo(() => {
    const adults = Number(form.adults) || 0;
    const children = Number(form.children) || 0;
    return lang === "zh"
      ? `${adults} 位成人，${children} 位儿童`
      : `${adults} adult${adults === 1 ? "" : "s"}, ${children} child${children === 1 ? "" : "ren"}`;
  }, [form.adults, form.children, lang]);

  function updateForm(field: keyof BookingForm, value: string) {
    if (field === "adults" || field === "children") setError(null);
    const next = { ...form, [field]: value };
    setForm(next);
    if (field === "adults" || field === "children") {
      setAddOnSelections((current) => syncMandatoryAddOnSelections(
        addOns,
        current,
        {
          adults: Number(next.adults),
          children: Number(next.children),
        },
      ));
    }
  }

  function updateRoomQuantity(roomType: RoomType, value: string) {
    setError(null);
    setRoomQuantities((current) => ({
      ...current,
      [roomType]: value,
    }));
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canContinue) return;
    if (reviewGate.submissionError) {
      setError(reviewGate.submissionError);
      return;
    }
    if (!checkoutTotal) {
      setError(text.noPrice);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildTourBookingRequest(form, tour.slug, lang, roomSelections)),
      });
      const result = (await response.json()) as { bookingId?: string; error?: string };
      if (!response.ok || !result.bookingId) throw new Error(result.error || text.unavailable);
      setBookingId(result.bookingId);
      setStep("review");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : text.unavailable);
    } finally {
      setSaving(false);
    }
  }

  async function startCheckout() {
    if (!checkoutTotal || !bookingId) return;
    const mandatoryError = getMandatoryAddOnSelectionError(
      addOns,
      addOnSelections,
      { adults: Number(form.adults), children: Number(form.children) },
    );
    if (mandatoryError) {
      setError(text.mandatoryMismatch);
      return;
    }
    setError(null);
    setPaying(true);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tourSlug: tour.slug,
          fareLabel: checkoutTotal.packagePrice.fareLabel,
          paymentType: "full",
          customerEmail: form.customerEmail,
          bookingId,
          addOnSelections,
        }),
      });
      const result = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error || text.unavailable);
      window.location.assign(result.url);
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : text.unavailable);
      setPaying(false);
    }
  }

  async function submitInquiry() {
    if (!bookingId) return;
    setError(null);
    setInquiring(true);
    try {
      const response = await fetch("/api/bookings/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildBookingInquiryRequest(
            bookingId,
            form.customerEmail,
            inquiryMessage,
            addOnSelections,
          ),
        ),
      });
      const result = (await response.json()) as {
        reference?: string;
        error?: string;
      };
      if (!response.ok || !result.reference) {
        throw new Error(result.error || text.unavailable);
      }
      setInquiryReference(result.reference);
      setStep("inquiry-success");
    } catch (inquiryError) {
      setError(
        inquiryError instanceof Error ? inquiryError.message : text.unavailable,
      );
    } finally {
      setInquiring(false);
    }
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.background} aria-hidden>
          <Image
            src={backgroundImage}
            alt=""
            fill
            priority
            unoptimized
            sizes="100vw"
            className={styles.backgroundImage}
          />
          <div className={styles.backgroundVeil} />
        </div>

        <div className={styles.shell}>
          <aside className={styles.sidebar}>
            <Link href={`/tours/${tour.slug}`} className={styles.backLink}>
              <ArrowLeft size={16} aria-hidden />
              {text.backToTour}
            </Link>
            <p className={styles.sideEyebrow}>{text.book}</p>
            <h2 className={styles.sideTitle}>{title}</h2>
            <p className={styles.sideMeta}>{duration}</p>
          </aside>

          <section className={styles.content} aria-live="polite">
            {step === "form" ? (
              <>
                <p className={styles.eyebrow}>{text.book}</p>
                <h1 className={styles.title}>{title}</h1>
                <p className={styles.description}>{text.complete}</p>

                <form className={styles.form} onSubmit={(event) => void submitBooking(event)}>
                  <div className={styles.fieldWide}>
                    <label htmlFor="departure-date">{text.departure}</label>
                    <select
                      id="departure-date"
                      className={styles.select}
                      required
                      value={form.departureDate}
                      onChange={(event) => updateForm("departureDate", event.target.value)}
                    >
                      <option value="">{text.selectDeparture}</option>
                      {departureOptions.map((departure) => (
                        <option
                          key={departure.value}
                          value={departure.value}
                          disabled={!departure.bookable}
                        >
                          {departure.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.fieldWide}>
                    <label htmlFor="customer-name">{text.name}</label>
                    <input id="customer-name" className={styles.input} required value={form.customerName} onChange={(event) => updateForm("customerName", event.target.value)} />
                  </div>
                  <div className={styles.fieldWide}>
                    <label htmlFor="customer-email">{text.email}</label>
                    <input id="customer-email" className={styles.input} type="email" required value={form.customerEmail} onChange={(event) => updateForm("customerEmail", event.target.value)} />
                  </div>
                  <div className={styles.fieldWide}>
                    <label htmlFor="customer-phone">{text.phone}</label>
                    <input id="customer-phone" className={styles.input} type="tel" required value={form.customerPhone} onChange={(event) => updateForm("customerPhone", event.target.value)} />
                  </div>
                  <div className={styles.fieldGrid}>
                    <div className={styles.field}>
                      <label htmlFor="adults">{text.adults}</label>
                      <input id="adults" className={styles.input} type="number" min="1" required value={form.adults} onChange={(event) => updateForm("adults", event.target.value)} />
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="children">
                        {text.children} <small className={styles.childAgeHint}>({text.childAgeHint})</small>
                      </label>
                      <input id="children" className={styles.input} type="number" min="0" required value={form.children} onChange={(event) => updateForm("children", event.target.value)} />
                    </div>
                  </div>
                  {!roomSelectionHidden && availableRoomTypes.length > 0 ? (
                    <div className={styles.roomSelectionField}>
                      <span className={styles.roomSelectionTitle}>{text.roomType}</span>
                      <p className={styles.roomSelectionHint}>{text.roomSelectionHint}</p>
                      <div className={styles.roomSelectionList}>
                        {availableRoomTypes.map((room) => (
                          <label className={styles.roomSelectionRow} key={room.type} htmlFor={`room-${room.type}`}>
                            <span className={styles.roomSelectionLabel}>
                              <strong>{room.label}</strong>
                              <span>{formatCadCents(room.priceCents)} / {lang === "zh" ? "人" : "guest"}</span>
                            </span>
                            <span className={styles.roomSelectionQuantity}>
                              <span>{text.rooms}</span>
                              <input
                                id={`room-${room.type}`}
                                className={styles.input}
                                type="number"
                                min="0"
                                step="1"
                                value={roomQuantities[room.type] ?? "0"}
                                onChange={(event) => updateRoomQuantity(
                                  room.type,
                                  event.target.value,
                                )}
                              />
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div className={styles.fieldWide}>
                    <label htmlFor="booking-notes">{text.notes}</label>
                    <textarea id="booking-notes" className={styles.textarea} placeholder={text.notesHint} value={form.notes} onChange={(event) => updateForm("notes", event.target.value)} />
                  </div>

                  <div className={styles.actionRow}>
                    <button
                      type="submit"
                      className={styles.primaryButton}
                      disabled={saving || !canContinue}
                    >
                      {saving ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <ArrowRight size={17} aria-hidden />}
                      {text.continue}
                    </button>
                  </div>
                </form>
                {!checkoutTotal && (
                  roomSelectionHidden
                  || availableRoomTypes.length === 0
                  || roomSelectionIsValid
                ) ? <p className={styles.error}>{text.noPrice}</p> : null}
              </>
            ) : step === "review" ? (
              <>
                <p className={styles.eyebrow}>{text.book}</p>
                <h1 className={styles.title}>{text.review}</h1>
                <p className={styles.description}>{text.reviewHint}</p>
                <div className={styles.reviewCard}>
                <dl className={styles.reviewList}>
                  <div className={styles.reviewRow}><dt>{text.package}</dt><dd>{title}</dd></div>
                  <div className={styles.reviewRow}><dt>{text.departure}</dt><dd>{form.departureDate}</dd></div>
                  <div className={styles.reviewRow}><dt>{text.party}</dt><dd>{partySummary}</dd></div>
                  {packageBreakdown.map((item) => (
                    <div className={styles.reviewRow} key={`${item.kind}-${item.roomType ?? "direct"}`}>
                      <dt>
                        {item.kind === "adult"
                          ? lang === "zh"
                            ? `成人团费（${item.fareLabel}）`
                            : `Adult tour fare (${item.fareLabel})`
                          : lang === "zh"
                            ? `儿童团费${item.roomType ? `（${availableRoomTypes.find((room) => room.type === item.roomType)?.label ?? item.roomType}）` : ""}`
                            : `Child tour fare${item.roomType ? ` (${availableRoomTypes.find((room) => room.type === item.roomType)?.label ?? item.roomType})` : ""}`}
                      </dt>
                      <dd>
                        {item.quantity} × {formatCadCents(item.unitCents)} = {formatCadCents(item.totalCents)}
                      </dd>
                    </div>
                  ))}
                  <div className={styles.reviewRow}><dt>{text.email}</dt><dd>{form.customerEmail}</dd></div>
                </dl>
                <div className={styles.totalRow}>
                  <span className={styles.totalLabel}>{text.packagePrice} (before tax)</span>
                  <span className={styles.totalAmount}>{checkoutTotal ? formatCadCents(checkoutTotal.packagePrice.totalCents) : ""}</span>
                </div>
                <div className={styles.taxRow}><span>Tax on tour fare (13%)</span><span>{formatCadCents(tourTaxCents)}</span></div>
                </div>
                {addOns.length > 0 ? <section className={styles.addOnSection} aria-labelledby="add-ons-title">
                  <h2 id="add-ons-title" className={styles.addOnTitle}>Activities, Meals &amp; Service Fees</h2>
                  <p className={styles.addOnHint}>Prices include tax</p>
                  <div className={styles.addOnList}>
                    {addOns.map((item) => {
                      const selected = addOnSelections.filter((entry) => entry.addOnId === item.id);
                      const description = getTourAddOnDescription(item, lang);
                      const itemIsSelected = item.required || selected.length > 0;
                      const itemLabel = item.localizedName && lang === "zh"
                        ? item.localizedName
                        : item.name;
                      return <div className={styles.addOnRow} key={item.id}>
                        <div className={styles.addOnCheck}><input type="checkbox" aria-label={itemLabel} checked={itemIsSelected} disabled={item.required} onChange={(event) => { setError(null); setAddOnSelections((current) => event.target.checked ? [...current, { addOnId: item.id, ticketTypeId: item.ticketTypes[0]?.id ?? "", quantity: 1 }] : current.filter((entry) => entry.addOnId !== item.id)); }} /><span className={styles.addOnLabelText}><span>{itemLabel}{item.required ? " (Mandatory)" : ""}</span>{description ? <span className={styles.addOnDescription}>{description}</span> : null}</span></div>
                        {item.required || selected.length > 0 ? <div className={styles.addOnTicketRows}>{item.ticketTypes.map((ticket) => { const choice = selected.find((entry) => entry.ticketTypeId === ticket.id); const ticketLabel = lang === "zh" ? ticket.localizedLabel : ticket.label; return <div className={styles.addOnTicketRow} key={ticket.id}><div className={styles.addOnTicketLabel}><input type="checkbox" aria-label={ticketLabel} checked={Boolean(choice)} onChange={(event) => { setError(null); setAddOnSelections((current) => event.target.checked ? [...current, { addOnId: item.id, ticketTypeId: ticket.id, quantity: 1 }] : current.filter((entry) => !(entry.addOnId === item.id && entry.ticketTypeId === ticket.id))); }} /><span>{ticketLabel}</span></div>{choice ? <><input className={styles.addOnQuantity} type="number" min="1" max="99" value={choice.quantity} onChange={(event) => { setError(null); setAddOnSelections((current) => current.map((entry) => entry.addOnId === item.id && entry.ticketTypeId === ticket.id ? { ...entry, quantity: Math.max(1, Math.min(99, event.target.valueAsNumber || 1)) } : entry)); }} /><span className={styles.addOnPrice}>× {formatCadCents(ticket.priceCents)} = {formatCadCents(ticket.priceCents * choice.quantity)}</span></> : null}</div>; })}</div> : null}
                      </div>;
                    })}
                  </div>
                </section> : null}
                <section className={styles.inquiryPanel} aria-labelledby="inquiry-question-title">
                  <div>
                    <h2 id="inquiry-question-title" className={styles.inquiryTitle}>{text.inquiryQuestion}</h2>
                    <p className={styles.inquiryHint}>{text.inquiryHint}</p>
                  </div>
                  <textarea
                    className={styles.textarea}
                    value={inquiryMessage}
                    maxLength={2000}
                    placeholder={text.inquiryPlaceholder}
                    onChange={(event) => setInquiryMessage(event.target.value)}
                  />
                </section>
                <div className={styles.reviewActions}>
                  <button type="button" className={styles.secondaryButton} onClick={() => setStep("form")}>{text.back}</button>
                  <div className={styles.checkoutActions}>
                    <button
                      type="button"
                      className={`${styles.secondaryButton} ${styles.inquiryButton}`}
                      disabled={inquiring || paying}
                      onClick={() => void submitInquiry()}
                    >
                      {inquiring ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <MessageSquareText size={17} aria-hidden />}
                      {inquiring ? text.inquirySubmitting : text.inquiry}
                    </button>
                    <button type="button" className={styles.primaryButton} disabled={paying || inquiring || !checkoutTotal} onClick={() => void startCheckout()}>
                      {paying ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <CreditCard size={17} aria-hidden />}
                      {paying ? text.pay : `${text.pay} ${totalPrice}`}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className={styles.successCard} role="status">
                <span className={styles.successIcon} aria-hidden="true">
                  <CircleCheckBig size={30} />
                </span>
                <p className={styles.eyebrow}>{text.book}</p>
                <h1 className={styles.title}>{text.inquirySuccessTitle}</h1>
                <p className={styles.description}>{text.inquirySuccessMessage}</p>
                <p className={styles.successReference}>
                  <span>{text.reference}</span>
                  <strong>{inquiryReference}</strong>
                </p>
                <Link href={`/tours/${tour.slug}`} className={styles.primaryButton}>
                  <ArrowLeft size={17} aria-hidden />
                  {text.backToTour}
                </Link>
              </div>
            )}
            {error ? <p className={styles.error} role="alert">{error}</p> : null}
          </section>
        </div>
      </main>
    </div>
  );
}
