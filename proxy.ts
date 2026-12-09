import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * 관리자 화면·API 보호.
 * - 로그인 안 됨 + /admin... → /login?next=원래 경로
 * - 로그인 안 됨 + /api/admin... → 401
 * - 로그인 됨 + /login → /admin
 * (각 화면·API에서도 다시 확인한다)
 */
export async function proxy(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  /** 새 응답에 갱신된 세션 쿠키를 옮겨 담는다 */
  const withCookies = (res: NextResponse) => {
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!user) {
    if (pathname.startsWith("/api/admin")) {
      return withCookies(
        NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 }),
      );
    }
    if (pathname.startsWith("/admin")) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname + search);
      return withCookies(NextResponse.redirect(loginUrl));
    }
    return response;
  }

  if (pathname === "/login") {
    return withCookies(NextResponse.redirect(new URL("/admin", request.url)));
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/login"],
};
