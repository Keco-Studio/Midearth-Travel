"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useLang } from "@/context/lang-context";
import { getLocalizedStaticText } from "@/lib/localized-content";

export function HomepageTourSearch({
  placement,
}: {
  placement: "desktop" | "mobile";
}) {
  const { lang } = useLang();
  const label = getLocalizedStaticText(lang, "searchTours");

  return (
    <Form
      action="/tours"
      className={`home-tour-search home-tour-search--${placement}`}
      role="search"
    >
      <button className="home-tour-search__submit" type="submit" aria-label={label}>
        <Search aria-hidden size={20} strokeWidth={1.8} />
      </button>
      <input
        aria-label={label}
        autoComplete="off"
        className="home-tour-search__input"
        name="query"
        placeholder={label}
        type="search"
      />
    </Form>
  );
}
