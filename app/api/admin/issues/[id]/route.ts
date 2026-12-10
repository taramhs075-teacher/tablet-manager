import { requireAdmin } from "@/lib/auth";
import { jsonError, readJsonObject, serverError } from "@/lib/admin";
import { MAX_ACTION_NOTE, STATUS_LABELS, UUID_RE, isActionStatus } from "@/lib/inspection";

/** 처리결과·처리 상태 수정 (이 두 칸만 바꿀 수 있다) */
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/issues/[id]">) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return jsonError("문제 기기를 찾을 수 없습니다.", 404);

  const body = await readJsonObject(request);
  if (!body) return jsonError("요청 형식이 올바르지 않습니다.", 400);

  const update: { action_note?: string; action_status?: string } = {};
  if ("action_note" in body) {
    if (typeof body.action_note !== "string") return jsonError("처리결과 형식이 올바르지 않습니다.", 400);
    const note = body.action_note.trim();
    if (note.length > MAX_ACTION_NOTE) {
      return jsonError(`처리결과는 ${MAX_ACTION_NOTE}자 이내로 써 주세요.`, 400);
    }
    update.action_note = note;
  }
  if ("action_status" in body) {
    if (!isActionStatus(body.action_status)) {
      return jsonError(
        `처리 상태는 ${Object.values(STATUS_LABELS).join("·")} 중에서 골라 주세요.`,
        400,
      );
    }
    update.action_status = body.action_status;
  }
  if (Object.keys(update).length === 0) return jsonError("바꿀 내용이 없습니다.", 400);

  try {
    const { data, error } = await auth.supabase
      .from("issues")
      .update(update)
      .eq("id", id)
      .select("id, action_note, action_status, updated_at")
      .maybeSingle();
    if (error) return serverError("issue patch", error.message);
    if (!data) return jsonError("문제 기기를 찾을 수 없습니다.", 404);
    return Response.json({ issue: data });
  } catch (e) {
    return serverError("issue patch", e);
  }
}

/** 잘못 들어온 문제 기기 삭제 */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/admin/issues/[id]">) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return jsonError("문제 기기를 찾을 수 없습니다.", 404);

  try {
    const { data, error } = await auth.supabase
      .from("issues")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) return serverError("issue delete", error.message);
    if (!data) return jsonError("문제 기기를 찾을 수 없습니다.", 404);
    return Response.json({ ok: true });
  } catch (e) {
    return serverError("issue delete", e);
  }
}
