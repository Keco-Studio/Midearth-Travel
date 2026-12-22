import type { ContentData } from "@/lib/content-values";
import type { DestinationCategory } from "@/lib/destination-categories";
import type { Service } from "@/data/services";
import { loadDestinationCategories } from "@/lib/supabase-destination-categories";
import { loadHomepageServices } from "@/lib/supabase-home-collections";
import { FooterContent } from "./footer-content";

export async function Footer({
  content,
  categories,
  services,
}: {
  content?: ContentData;
  categories?: DestinationCategory[];
  services?: Service[];
}) {
  const [resolvedCategories, resolvedServices] = await Promise.all([
    categories ?? loadDestinationCategories(),
    services ?? loadHomepageServices(),
  ]);

  return (
    <FooterContent
      categories={resolvedCategories}
      content={content}
      services={resolvedServices.map(({ id, slug, title, titleZh }) => ({
        id,
        slug,
        title,
        titleZh,
      }))}
    />
  );
}
