"use client";

import Link from "next/link";
import { Phone } from "lucide-react";
import { useState } from "react";
import type { Tour } from "@/data/tours";
import { buttonVariants } from "@/components/ui/button";
import { useLang } from "@/context/lang-context";
import { cn } from "@/lib/utils";
import { formatCadPrice, formatCompactCadPrice } from "@/lib/cad-price";
import { getContactQuoteHref } from "@/lib/contact-prefill";
import {
  getHotSaleDescription,
  getHotSalePricePresentation,
  getTourOriginalPrice,
  type ResolvedHotSalePromotion,
} from "@/lib/hot-sales";
import { getLocalizedStaticText } from "@/lib/localized-content";
import { getTourDepartureOptions } from "@/lib/tour-departure-availability";
import styles from "./tour-booking-panel.module.css";

export function TourBookingPanel({
  tour,
  phoneHref,
  phoneLabel,
  displayTitle,
}: {
  tour: Tour;
  phoneHref: string;
  phoneLabel: string;
  displayTitle: string;
}) {
  const { lang } = useLang();
  const options = getTourDepartureOptions(
    lang,
    tour.departureSchedule,
    tour.departures ?? [],
    tour.localizedDepartures ?? [],
  );
  const [selectedValue, setSelectedValue] = useState("");
  const selected = options.find((option) => option.value === selectedValue);
  const bookingHref = selected?.bookable
    ? `/tours/${tour.slug}/book?departure=${encodeURIComponent(selected.value)}`
    : `/tours/${tour.slug}/book`;
  const primaryHref = selected?.inquiry
    ? getContactQuoteHref(displayTitle)
    : bookingHref;
  const primaryDisabled = Boolean(selected && !selected.bookable && !selected.inquiry);
  const quadPrice = getTourOriginalPrice(tour);
  const price = quadPrice ? formatCompactCadPrice(quadPrice) : null;
  const primaryLabel = selected?.inquiry
    ? getLocalizedStaticText(lang, "requestQuote")
    : getLocalizedStaticText(lang, "bookNow");

  const primaryAction = primaryDisabled ? (
    <span className={cn(buttonVariants(), styles.primaryAction, styles.disabled)} aria-disabled="true">
      {primaryLabel}
    </span>
  ) : (
    <Link href={primaryHref} className={cn(buttonVariants(), styles.primaryAction)}>
      {primaryLabel}
    </Link>
  );

  return (
    <>
      <div className={styles.compactPanel}>
        <p className={styles.compactPrice}>
          {price ? (
            <>
              <span className={styles.compactPriceLabel}>
                {getLocalizedStaticText(lang, "perPersonFrom")}
              </span>
              <strong className={styles.compactPriceValue}>
                <span className={styles.visuallyHidden}>CAD </span>
                {price}
              </strong>
            </>
          ) : (
            <strong className={styles.compactPriceValue}>
              {getLocalizedStaticText(lang, "callForQuoteShort")}
            </strong>
          )}
        </p>

        <div className={styles.compactControls}>
          {options.length > 0 ? (
            <label className={styles.selectLabel}>
              <span className={styles.visuallyHidden}>
                {getLocalizedStaticText(lang, "selectDeparture")}
              </span>
              <select value={selectedValue} onChange={(event) => setSelectedValue(event.target.value)}>
                <option value="">{getLocalizedStaticText(lang, "selectDeparture")}</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label} — {option.statusLabel}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {primaryAction}
          <a href={phoneHref} className={styles.compactPhone}>
            {phoneLabel}
          </a>
        </div>
      </div>

      <div className={styles.mobileBar} aria-label={getLocalizedStaticText(lang, "bookThisTour")}>
        <div className={styles.mobilePrice}>
          <span>{getLocalizedStaticText(lang, "startingPrice")}</span>
          <strong>{price ?? getLocalizedStaticText(lang, "callForQuoteShort")}</strong>
        </div>
        <a href={phoneHref} className={styles.mobilePhone} aria-label={`${getLocalizedStaticText(lang, "call")} ${phoneLabel}`}>
          <Phone aria-hidden />
        </a>
        {primaryDisabled ? (
          <span className={cn(buttonVariants(), styles.mobilePrimary, styles.disabled)} aria-disabled="true">
            {primaryLabel}
          </span>
        ) : (
          <Link href={primaryHref} className={cn(buttonVariants(), styles.mobilePrimary)}>
            {primaryLabel}
          </Link>
        )}
      </div>
    </>
  );
}

export function TourFarePanel({
  tour,
  promotion,
  phoneHref,
  phoneLabel,
  departureCity,
}: {
  tour: Tour;
  promotion?: ResolvedHotSalePromotion;
  phoneHref: string;
  phoneLabel: string;
  departureCity?: string;
}) {
  const { lang } = useLang();
  const hotSalePrice = promotion ? getHotSalePricePresentation(promotion) : null;
  const hotSaleDescription = promotion ? getHotSaleDescription(promotion, lang) : "";

  return (
    <div className={styles.farePanel}>
      <div className={styles.heading}>
        <div>
          <h2>{getLocalizedStaticText(lang, "tourFares")}</h2>
          <p>
            {getLocalizedStaticText(lang, "perPerson")}
            {departureCity ? `, ${getLocalizedStaticText(lang, "from")} ${departureCity}` : ""}
          </p>
        </div>
      </div>

      {promotion ? (
        <div className={styles.hotSaleOffer}>
          <span className={styles.hotSaleLabel}>{getLocalizedStaticText(lang, "hotSales")}</span>
          {hotSaleDescription ? <strong>{hotSaleDescription}</strong> : null}
          {hotSalePrice?.salePrice ? (
            <div className={styles.hotSalePrices}>
              {hotSalePrice.originalPrice ? <del>{hotSalePrice.originalPrice}</del> : null}
              <span>{hotSalePrice.salePrice}</span>
            </div>
          ) : hotSalePrice?.originalPrice ? (
            <span className={styles.hotSaleNormalPrice}>
              {getLocalizedStaticText(lang, "from")} {hotSalePrice.originalPrice}
            </span>
          ) : null}
        </div>
      ) : null}

      {tour.fares && tour.fares.length > 0 ? (
        <table className={styles.fares}>
          <tbody>
            {tour.fares.map((fare) => (
              <tr key={fare.label}>
                <th scope="row">{fare.label}</th>
                <td>{formatCadPrice(fare.price)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className={styles.quoteFallback}>{getLocalizedStaticText(lang, "callForQuote")}</p>
      )}

      <div className={styles.fareActions}>
        <Link href={`/tours/${tour.slug}/book`} className={cn(buttonVariants(), styles.primaryAction)}>
          {getLocalizedStaticText(lang, "bookThisTour")}
        </Link>
        <a href={phoneHref} className={cn(buttonVariants({ variant: "outline" }), styles.phoneAction)}>
          {getLocalizedStaticText(lang, "call")} {phoneLabel}
        </a>
      </div>
    </div>
  );
}
