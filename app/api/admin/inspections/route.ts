import { requireAdmin } from "@/lib/auth";
import { INSPECTION_COLUMNS, serverError } from "@/lib/admin";

/** 점검 회차 목록 (최근 순) */
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const { data, error } = await auth.supabase
      .from("inspections")
      .select(INSPECTION_COLUMNS)
      .order("year", { ascending: false })
      .order("month", { ascending: false });
    if (error) return serverError("inspections", error.message);
    return Response.json({ inspections: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return serverError("inspections", e);
  }
}
