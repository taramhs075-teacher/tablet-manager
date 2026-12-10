import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { jsonError, resolveInspection, serverError } from "@/lib/admin";
import { isActionStatus, isDevice, isKind } from "@/lib/inspection";

type Row = {
  id: string;
  student_no: string;
  device: string;
  kind: string;
  description: string;
  action_note: string;
  action_status: string;
  created_at: string;
  updated_at: string;
  reports: { submitted_at: string; classes: { grade: number; class_no: number } | null };
};

/** 문제 기기 목록 (회차 하나). 필터: device, kind, status. 학번 순. */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;
  const sp = request.nextUrl.searchParams;

  const device = sp.get("device");
  const kind = sp.get("kind");
  const status = sp.get("status");
  if (device && !isDevice(device)) return jsonError("기기 필터 값이 올바르지 않습니다.", 400);
  if (kind && !isKind(kind)) return jsonError("상태 필터 값이 올바르지 않습니다.", 400);
  if (status && !isActionStatus(status)) return jsonError("처리 상태 필터 값이 올바르지 않습니다.", 400);

  try {
    const inspection = await resolveInspection(supabase, sp.get("inspection_id"));
    if (inspection === "not_found") return jsonError("점검 회차를 찾을 수 없습니다.", 404);
    if (!inspection) return Response.json({ inspection: null, issues: [] });

    let query = supabase
      .from("issues")
      .select(
        "id, student_no, device, kind, description, action_note, action_status, created_at, updated_at, reports!inner(inspection_id, submitted_at, classes(grade, class_no))",
      )
      .eq("reports.inspection_id", inspection.id)
      .order("student_no")
      .order("created_at");
    if (device) query = query.eq("device", device);
    if (kind) query = query.eq("kind", kind);
    if (status) query = query.eq("action_status", status);

    const { data, error } = await query;
    if (error) return serverError("issues", error.message);

    const issues = (data as unknown as Row[]).map(({ reports, ...it }) => ({
      ...it,
      grade: reports.classes?.grade ?? null,
      class_no: reports.classes?.class_no ?? null,
      submitted_at: reports.submitted_at,
    }));

    return Response.json(
      { inspection: { id: inspection.id, title: inspection.title, is_open: inspection.is_open }, issues },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return serverError("issues", e);
  }
}
