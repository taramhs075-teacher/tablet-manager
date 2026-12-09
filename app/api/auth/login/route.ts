import { createClient } from "@/lib/supabase/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL = 254;
const MAX_PASSWORD = 72;

/** 관리자 로그인. 성공하면 세션 쿠키가 응답에 저장된다. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const { email, password } = (body ?? {}) as { email?: unknown; password?: unknown };

  if (typeof email !== "string" || typeof password !== "string") {
    return Response.json({ error: "이메일과 비밀번호를 입력해 주세요." }, { status: 400 });
  }
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !password) {
    return Response.json({ error: "이메일과 비밀번호를 입력해 주세요." }, { status: 400 });
  }
  if (trimmedEmail.length > MAX_EMAIL || !EMAIL_RE.test(trimmedEmail)) {
    return Response.json({ error: "이메일 형식이 올바르지 않습니다." }, { status: 400 });
  }
  if (password.length > MAX_PASSWORD) {
    return Response.json({ error: "이메일 또는 비밀번호가 맞지 않습니다." }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });

    if (error) {
      if (error.status === 429) {
        return Response.json(
          { error: "시도가 너무 많습니다. 잠시 후 다시 시도해 주세요." },
          { status: 429 },
        );
      }
      if (error.status === 400 || error.status === 401 || error.code === "invalid_credentials") {
        return Response.json(
          { error: "이메일 또는 비밀번호가 맞지 않습니다." },
          { status: 401 },
        );
      }
      console.error("login: Supabase 오류", error.status, error.code);
      return Response.json({ error: "잠시 후 다시 시도해 주세요." }, { status: 500 });
    }

    return Response.json({ ok: true });
  } catch (e) {
    console.error("login: 오류", e instanceof Error ? e.message : e);
    return Response.json({ error: "잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
}
