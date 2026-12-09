import { createClient } from "@/lib/supabase/server";

/** 관리자 로그아웃. 세션 쿠키를 지운다. */
export async function POST() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
    return Response.json({ ok: true });
  } catch (e) {
    console.error("logout: 오류", e instanceof Error ? e.message : e);
    return Response.json({ error: "잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
}
