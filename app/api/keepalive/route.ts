import { timingSafeEqual } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

/**
 * Vercel Cron 전용: Supabase 무료 프로젝트가 접속이 없어 일시 정지되지 않도록
 * 하루 한 번 가벼운 조회를 한다. (vercel.json의 crons 참고)
 * Vercel은 CRON_SECRET이 설정되어 있으면 "Authorization: Bearer <CRON_SECRET>"를 붙여 부른다.
 */
function isAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get("authorization"))) {
    return Response.json({ ok: false, error: "권한이 없습니다." }, { status: 401 });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("list_classes").limit(1);
    if (error) {
      console.error("keepalive: Supabase 조회 실패", error.message);
      return Response.json({ ok: false, error: "Supabase 조회에 실패했습니다." }, { status: 500 });
    }
  } catch (e) {
    console.error("keepalive: 오류", e instanceof Error ? e.message : e);
    return Response.json({ ok: false, error: "Supabase에 연결하지 못했습니다." }, { status: 500 });
  }

  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
