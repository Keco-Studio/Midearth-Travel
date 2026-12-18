"use client";

import Image from "next/image";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { ServiceQuoteForm } from "@/components/services/service-quote-form";
import {
  SERVICE_BACKGROUND_IMAGE,
  type ServiceNavItem,
  type ServicePageContent,
} from "@/data/service-pages";
import { getLocalizedServicePage } from "@/data/services";
import { useSiteSettings } from "@/context/site-settings-context";
import { useLang } from "@/context/lang-context";
import { type ContentData } from "@/lib/content-values";
import { getLocalizedContent, getLocalizedStaticText } from "@/lib/localized-content";
import { resolveServiceContact } from "@/lib/service-contact";
import { resolveServicePromoImage } from "@/lib/service-page-presentation";
import styles from "./service-page.module.css";

export function ServiceDetailPage({
  content,
  navItems,
  backgroundImage,
  servicePageContent,
}: {
  content: ServicePageContent;
  navItems: ServiceNavItem[];
  backgroundImage?: string;
  servicePageContent?: ContentData;
}) {
  const settings = useSiteSettings();
  const { lang } = useLang();
  const localizedContent = getLocalizedServicePage(content, lang);
  const promoImage = resolveServicePromoImage(localizedContent);
  const contact = resolveServiceContact(servicePageContent ?? {}, lang);
  const hasContactQr = Boolean(contact.qrImage.trim());
  const signOff = getLocalizedContent(
    servicePageContent ?? {},
    "servicePageSignOff",
    lang,
    "Thanks",
  );
  const resolvedBackground =
    backgroundImage?.trim() || SERVICE_BACKGROUND_IMAGE;

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.main}>
        <div className={styles.bg} aria-hidden>
          <Image
            src={resolvedBackground}
            alt=""
            fill
            priority
            unoptimized
            sizes="100vw"
            className={styles.bgImg}
          />
          <div className={styles.bgVeil} />
        </div>

        <div className={styles.shell}>
          <aside className={styles.sidebar}>
            <nav className={styles.sideNav} aria-label="Travel services">
              {navItems.map((item) => {
                const active = item.slug === content.slug;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={active ? styles.sideNavActive : styles.sideNavLink}
                    aria-current={active ? "page" : undefined}
                  >
                    {lang === "zh" && item.labelZh?.trim() ? item.labelZh : item.label}
                  </Link>
                );
              })}
            </nav>
            <ServiceQuoteForm serviceLabel={localizedContent.quoteLabel} />
          </aside>

          <section className={styles.content}>
            <h1 className={styles.title}>{localizedContent.title}</h1>
            {promoImage ? (
              <div className={styles.promoImageWrap}>
                <Image
                  src={promoImage.src}
                  alt=""
                  aria-hidden="true"
                  fill
                  unoptimized
                  sizes="(max-width: 900px) 100vw, 850px"
                  className={styles.promoImageBackdrop}
                />
                <Image
                  src={promoImage.src}
                  alt={promoImage.alt}
                  fill
                  unoptimized
                  sizes="(max-width: 900px) 100vw, 850px"
                  className={styles.promoImage}
                />
              </div>
            ) : null}
            <p className={styles.intro}>{localizedContent.intro}</p>

            {localizedContent.deals?.length ? (
              <ul className={styles.deals}>
                {localizedContent.deals.map((deal) => (
                  <li key={deal.id} className={styles.deal}>
                    <span className={styles.dealRoute}>{deal.route}</span>
                    <span className={styles.dealPrice}>: {deal.priceLabel}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            {localizedContent.disclaimer ? (
              <p className={styles.disclaimer}>{localizedContent.disclaimer}</p>
            ) : null}
            <p className={styles.signOff}>{signOff}</p>

            <div className={styles.contactRow}>
              {hasContactQr ? (
                <div className={styles.qrWrap}>
                  <Image
                    src={contact.qrImage}
                    alt={contact.alt}
                    width={148}
                    height={148}
                    unoptimized
                    className={styles.qrImage}
                  />
                </div>
              ) : null}
              <div className={styles.contactMeta}>
                {hasContactQr && contact.label.trim() ? (
                  <p className={styles.platformHint}>{contact.label}</p>
                ) : null}
                <p className={styles.contactLine}>
                  {getLocalizedStaticText(lang, "phone")}:{" "}
                  {settings.primaryPhoneLabel}
                </p>
                {settings.secondaryPhoneLabel ? (
                  <p className={styles.contactLineIndent}>
                    {settings.secondaryPhoneLabel}
                  </p>
                ) : null}
                <p className={styles.contactLine}>
                  {getLocalizedStaticText(lang, "email")}:{" "}
                  {settings.emailLabel}
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
