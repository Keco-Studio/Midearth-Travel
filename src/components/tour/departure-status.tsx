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
  if (!departure.statusVisible) return null;

  return (
    <span className={`${styles.badge} ${styles[departure.status]}`}>
      {getTourDepartureStatusLabel(departure, lang)}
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
      aria-labelledby="departure-status-title"
    >
      <h2 id="departure-status-title" className={styles.title}>
        {getLocalizedStaticText(lang, "departures")}
      </h2>
      <ul className={styles.list}>
        {departures.map((departure) => (
          <li key={departure.id} className={styles.row}>
            <time className={styles.date} dateTime={departure.date}>
              {formatTourDepartureDate(departure.date, lang)}
            </time>
            <DepartureStatusBadge departure={departure} lang={lang} />
          </li>
        ))}
      </ul>
    </section>
  );
}
