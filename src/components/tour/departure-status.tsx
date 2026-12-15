import type { TourDeparture } from "@/types/tour-departure";
import {
  formatTourDepartureDate,
  getTourDepartureStatusLabel,
} from "@/lib/tour-departures";
import { getLocalizedStaticText } from "@/lib/localized-content";
import styles from "./departure-status.module.css";

type TourLanguage = "en" | "zh";

export function DepartureStatusBadge({
  departure,
  lang,
}: {
  departure: TourDeparture;
  lang: TourLanguage;
}) {
  return (
    <span
      className={`${styles.badge} ${
        departure.statusVisible ? styles[departure.status] : styles.dateOnly
      }`}
    >
      <time className={styles.date} dateTime={departure.date}>
        {formatTourDepartureDate(departure.date, lang)}
      </time>
      {departure.statusVisible ? (
        <span className={styles.status}>
          {getTourDepartureStatusLabel(departure, lang)}
        </span>
      ) : null}
    </span>
  );
}

export function DepartureStatusList({
  departures,
  lang,
}: {
  departures: readonly TourDeparture[];
  lang: TourLanguage;
}) {
  if (departures.length === 0) return null;

  return (
    <section
      className={styles.schedule}
      aria-label={getLocalizedStaticText(lang, "departures")}
    >
      <ul className={styles.list}>
        {departures.map((departure) => (
          <li key={departure.id} className={styles.item}>
            <DepartureStatusBadge departure={departure} lang={lang} />
          </li>
        ))}
      </ul>
    </section>
  );
}
