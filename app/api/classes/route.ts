import { createClient } from "@/lib/supabase/server";

type ClassRow = { id: string; grade: number; class_no: number };
type InspectionRow = { year: number; month: number; title: string };

/** 제출 화면용: 학급 목록(id, 학년, 반)과 열린 회차 제목. 학급 코드·담임 이름은 돌려주지 않는다. */
export async function GET() {
  // try 밖에서 만든다: 빌드 때 Next가 "요청 때 실행"으로 넘기는 신호를 오류로 잡지 않도록
  const supabase = await createClient();
  try {
    const [classes, inspection] = await Promise.all([
      supabase.rpc("list_classes"),
      supabase.rpc("current_inspection"),
    ]);

    if (classes.error || inspection.error) {
      console.error("classes: 조회 실패", classes.error?.message, inspection.error?.message);
      return Response.json({ error: "학급 목록을 불러오지 못했습니다." }, { status: 500 });
    }

    const open = (inspection.data as InspectionRow[] | null)?.[0];
    return Response.json(
      {
        classes: (classes.data as ClassRow[]).map(({ id, grade, class_no }) => ({ id, grade, class_no })),
        inspection: open ? { title: open.title } : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error("classes: 오류", e instanceof Error ? e.message : e);
    return Response.json({ error: "학급 목록을 불러오지 못했습니다." }, { status: 500 });
  }
}
