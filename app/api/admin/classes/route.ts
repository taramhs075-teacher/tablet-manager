import { requireAdmin } from "@/lib/auth";
import { serverError } from "@/lib/admin";

/** 30학급: 담임 이름·학급 코드 포함 (관리자 전용) */
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  try {
    const { data, error } = await auth.supabase
      .from("classes")
      .select("id, grade, class_no, homeroom_name, access_code")
      .order("grade")
      .order("class_no");
    if (error) return serverError("classes admin", error.message);
    return Response.json({ classes: data }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return serverError("classes admin", e);
  }
}
