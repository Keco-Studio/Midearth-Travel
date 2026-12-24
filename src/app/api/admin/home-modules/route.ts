import { assertAdminRequest } from "@/lib/admin-auth";
import { loadAdminHomeModules } from "@/lib/supabase-home-content";
import { loadAdminTours } from "@/lib/supabase-tours";

export async function GET() {
  const unauthorized = await assertAdminRequest();
  if (unauthorized) return unauthorized;

  try {
    const [modules, tours] = await Promise.all([
      loadAdminHomeModules(),
      loadAdminTours(),
    ]);
    return Response.json({ modules, tours });
  } catch (error) {
    return Response.json(
      { error: getErrorMessage(error) },
      { status: 500 },
    );
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unable to load homepage modules";
}
