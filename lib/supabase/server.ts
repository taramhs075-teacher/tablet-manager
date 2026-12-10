import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { io } from "next/cache";

/**
 * Route Handler(app/api/...)에서 쓰는 Supabase 클라이언트.
 * - 공개 키(anon/publishable)만 쓴다. service_role 키는 쓰지 않는다.
 * - 로그인한 관리자의 세션 쿠키가 있으면 그 권한(authenticated)으로, 없으면 anon 권한으로 동작한다.
 */
export async function createClient() {
  // Cache Components: 여기부터는 요청 때 실행한다 (Supabase가 안에서 Date.now()를 써서 미리 만들 수 없음)
  await io();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Supabase 환경변수가 설정되지 않았습니다 (.env.local 확인)");
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // 쿠키를 쓸 수 없는 곳(서버 컴포넌트 렌더링 중)에서 불리면 무시한다.
          // 세션 갱신은 관리자 로그인 단계에서 만들 proxy.ts가 맡는다.
        }
      },
    },
  });
}
