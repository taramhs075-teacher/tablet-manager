import { requireAdmin } from "@/lib/auth";
import { INSPECTION_COLUMNS, jsonError, readJsonObject, serverError } from "@/lib/admin";
import { UUID_RE } from "@/lib/inspection";

/** 회차 열기/닫기. { is_open: false } = 닫기, { is_open: true } = 다시 열기(다른 열린 회차는 닫음) */
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/inspections/[id]">) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return jsonError("점검 회차를 찾을 수 없습니다.", 404);

  const body = await readJsonObject(request);
  if (!body || typeof body.is_open !== "boolean") {
    return jsonError("열기 또는 닫기를 골라 주세요.", 400);
  }
  const isOpen = body.is_open;

  try {
    if (isOpen) {
      const close = await supabase.from("inspections").update({ is_open: false }).eq("is_open", true).neq("id", id);
      if (close.error) return serverError("inspection close others", close.error.message);
    }

    const { data, error } = await supabase
      .from("inspections")
      .update({ is_open: isOpen })
      .eq("id", id)
      .select(INSPECTION_COLUMNS)
      .maybeSingle();
    if (error) {
      if (error.code === "23505") return jsonError("다른 점검이 열려 있습니다. 새로고침해 주세요.", 409);
      return serverError("inspection patch", error.message);
    }
    if (!data) return jsonError("점검 회차를 찾을 수 없습니다.", 404);
    return Response.json({ inspection: data });
  } catch (e) {
    return serverError("inspection patch", e);
  }
}
