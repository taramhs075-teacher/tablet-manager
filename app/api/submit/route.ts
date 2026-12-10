import { createClient } from "@/lib/supabase/server";
import { validateSubmission } from "@/lib/inspection";

type SubmitResult = {
  grade: number;
  class_no: number;
  inspection_title: string;
  submitted_at: string;
  issue_count: number;
};

/** 담임 점검 제출. 검사 후 DB 함수 submit_report로만 저장한다 (테이블에 직접 쓰지 않음). */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "요청 형식이 올바르지 않습니다." }, { status: 400 });
  }

  const checked = validateSubmission(body);
  if (!checked.ok) {
    return Response.json({ error: checked.error }, { status: 400 });
  }
  const s = checked.value;

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("submit_report", {
      p_class_id: s.class_id,
      p_access_code: s.access_code,
      p_no_issue: s.no_issue,
      p_issues: s.issues,
    });

    if (error) {
      // P0001 = DB 함수가 낸 한국어 안내 (학급 코드 불일치, 제출 기간 아님, 학번 불일치 등)
      if (error.code === "P0001") {
        return Response.json({ error: error.message }, { status: 400 });
      }
      console.error("submit: Supabase 오류", error.code, error.message);
      return Response.json({ error: "잠시 후 다시 시도해 주세요." }, { status: 500 });
    }

    // 학급 코드가 틀렸거나 잠겼을 때 DB 함수는 예외 대신 { error }를 돌려준다 (실패 기록을 남기려고)
    const maybeError = data as { error?: unknown } | null;
    if (maybeError && typeof maybeError.error === "string") {
      return Response.json({ error: maybeError.error }, { status: 400 });
    }

    const r = data as SubmitResult;
    return Response.json({
      message: `${r.grade}학년 ${r.class_no}반 ${r.inspection_title} 점검 제출 완료`,
      submittedAt: r.submitted_at,
      issueCount: r.issue_count,
    });
  } catch (e) {
    console.error("submit: 오류", e instanceof Error ? e.message : e);
    return Response.json({ error: "잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
}
