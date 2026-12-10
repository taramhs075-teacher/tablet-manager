import { requireAdmin } from "@/lib/auth";
import { jsonError, readJsonObject, serverError } from "@/lib/admin";
import { MAX_HOMEROOM_NAME, UUID_RE } from "@/lib/inspection";

/** 담임 이름·학급 코드 수정 (이 두 칸만. 학년·반은 바꿀 수 없다) */
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/classes/[id]">) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return jsonError("학급을 찾을 수 없습니다.", 404);

  const body = await readJsonObject(request);
  if (!body) return jsonError("요청 형식이 올바르지 않습니다.", 400);

  const name = typeof body.homeroom_name === "string" ? body.homeroom_name.trim() : "";
  if (name.length < 1 || name.length > MAX_HOMEROOM_NAME) {
    return jsonError(`담임 이름은 1~${MAX_HOMEROOM_NAME}자로 입력해 주세요.`, 400);
  }
  if (typeof body.access_code !== "string" || !/^[0-9]{4}$/.test(body.access_code)) {
    return jsonError("학급 코드는 숫자 4자리로 입력해 주세요.", 400);
  }

  try {
    const { data, error } = await auth.supabase
      .from("classes")
      .update({ homeroom_name: name, access_code: body.access_code })
      .eq("id", id)
      .select("id, grade, class_no, homeroom_name, access_code")
      .maybeSingle();
    if (error) return serverError("class patch", error.message);
    if (!data) return jsonError("학급을 찾을 수 없습니다.", 404);
    return Response.json({ class: data });
  } catch (e) {
    return serverError("class patch", e);
  }
}
