import { requireAdmin } from "@/lib/auth";
import { INSPECTION_COLUMNS, jsonError, serverError } from "@/lib/admin";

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

/** [다음 달 점검 열기]: DB 함수 open_next_inspection()이 새 회차를 열고 열린 회차를 닫는다. */
export async function POST() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const { data, error } = await auth.supabase.rpc("open_next_inspection");
    if (error) {
      // P0001 = DB 함수가 낸 한국어 안내 (이미 다음 달 점검까지 있음)
      if (error.code === "P0001") return jsonError(error.message, 400);
      // 23505 = 같은 달 회차가 이미 있음 (동시에 두 번 누른 경우 등)
      if (error.code === "23505") return jsonError("이미 만들어진 점검 회차입니다. 새로고침해 주세요.", 409);
      return serverError("inspections open", error.message);
    }
    return Response.json({ inspection: data });
  } catch (e) {
    return serverError("inspections open", e);
  }
}
