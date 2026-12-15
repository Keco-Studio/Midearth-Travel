import type { Lang } from "@/context/lang-context";
import type { AdmissionPriceField, AdmissionPriceRow } from "@/lib/admission-prices";
import {
  formatAdmissionPriceCell,
  getLocalizedAdmissionPriceName,
} from "@/lib/admission-prices";
import {
  getLocalizedStaticText,
  type LocalizedStaticTextKey,
} from "@/lib/localized-content";
import styles from "./admission-price-table.module.css";

const columns: ReadonlyArray<{
  field: AdmissionPriceField;
  labelKey: LocalizedStaticTextKey;
}> = [
  { field: "infantPriceCents", labelKey: "admissionInfant" },
  { field: "childPriceCents", labelKey: "admissionChild" },
  { field: "youthPriceCents", labelKey: "admissionYouth" },
  { field: "adultPriceCents", labelKey: "admissionAdult" },
  { field: "seniorPriceCents", labelKey: "admissionSenior" },
];

export function AdmissionPriceTable({
  rows,
  lang,
}: {
  rows: readonly AdmissionPriceRow[];
  lang: Lang;
}) {
  if (rows.length === 0) return null;

  const heading = getLocalizedStaticText(lang, "admissionPrices");

  return (
    <section className={styles.section} aria-labelledby="admission-price-heading">
      <h2 id="admission-price-heading" className={styles.heading}>{heading}</h2>
      <div
        className={styles.scroller}
        tabIndex={0}
        role="region"
        aria-label={heading}
      >
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{getLocalizedStaticText(lang, "admissionItem")}</th>
              {columns.map((column) => (
                <th scope="col" key={column.field}>
                  {getLocalizedStaticText(lang, column.labelKey)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{getLocalizedAdmissionPriceName(row, lang)}</th>
                {columns.map((column) => (
                  <td key={column.field}>
                    {formatAdmissionPriceCell(row[column.field], lang)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
