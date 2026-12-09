import { createClient } from "@/lib/supabase/server";

/**
 * 관리자 API(app/api/admin/...) 맨 위에서 부른다.
 * 로그인하지 않았으면 401 응답을, 로그인했으면 Supabase 클라이언트와 사용자를 돌려준다.
 *
 * 사용 예:
 *   const auth = await requireAdmin();
 *   if (!auth.ok) return auth.response;
 *   const { supabase } = auth;
 */
export async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      response: Response.json({ error: "로그인이 필요합니다." }, { status: 401 }),
    };
  }
  return { ok: true as const, supabase, user };
}

/** 로그인 후 돌아갈 주소: /admin으로 시작하는 내부 경로만 허용한다 (다른 사이트로 보내기 방지). */
export function safeAdminPath(next: string | null | undefined): string {
  if (
    typeof next === "string" &&
    /^\/admin(\/|\?|$)/.test(next) &&
    !next.startsWith("//") &&
    !next.includes("\\")
  ) {
    return next;
  }
  return "/admin";
}
