import type { ServicePageFields } from "../data/services.ts";

export type ServicePromoImage = {
  src: string;
  alt: string;
};

export function resolveServicePromoImage(
  page: Pick<ServicePageFields, "title" | "promoImage">,
): ServicePromoImage | null {
  const src = page.promoImage?.trim() ?? "";

  if (!src) return null;

  return {
    src,
    alt: page.title,
  };
}
