import { Footer } from "@/components/footer";
import { TourListing } from "@/components/listing/tour-listing";
import { categoryMeta } from "@/data/categories";
import { filterToursForCategory, getTourSearchQuery } from "@/data/tour-filters";
import { loadPublishedTours } from "@/lib/supabase-tours";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "All Tours | Midearth Travel",
  description: categoryMeta.all.summary,
};

export default async function AllToursPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string | string[] }>;
}) {
  const meta = categoryMeta.all;
  const [tours, { query }] = await Promise.all([loadPublishedTours(), searchParams]);

  return (
    <>
      <TourListing
        eyebrow="Category"
        eyebrowTextKey="category"
        title={meta.title}
        titleTextKey="allTours"
        summary={meta.summary}
        image={meta.image}
        initialTours={filterToursForCategory(tours, "all")}
        initialSearch={getTourSearchQuery(query)}
      />
      <Footer />
    </>
  );
}
