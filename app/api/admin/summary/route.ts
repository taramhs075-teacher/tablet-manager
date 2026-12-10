import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { jsonError, resolveInspection, serverError } from "@/lib/admin";
import { DEVICES, KINDS, type Device, type Kind } from "@/lib/inspection";

type ClassRow = { id: string; grade: number; class_no: number; homeroom_name: string };
type ReportRow = { id: string; class_id: string; no_issue: boolean; submitted_at: string };
type IssueRow = { report_id: string; device: Device; kind: Kind };

export type ClassStatus = "ok" | "issue" | "missing";

/** 현황판: 회차 하나의 제출 현황과 문제 기기 합계. inspection_id가 없으면 열린 회차, 없으면 최근 회차. */
export async function GET(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { supabase } = auth;

  try {
    const inspection = await resolveInspection(
      supabase,
      request.nextUrl.searchParams.get("inspection_id"),
    );
    if (inspection === "not_found") return jsonError("점검 회차를 찾을 수 없습니다.", 404);

    const classesRes = await supabase
      .from("classes")
      .select("id, grade, class_no, homeroom_name")
      .order("grade")
      .order("class_no");
    if (classesRes.error) return serverError("summary classes", classesRes.error.message);
    const classes = classesRes.data as ClassRow[];

    let reports: ReportRow[] = [];
    let issues: IssueRow[] = [];
    if (inspection) {
      const [reportsRes, issuesRes] = await Promise.all([
        supabase
          .from("reports")
          .select("id, class_id, no_issue, submitted_at")
          .eq("inspection_id", inspection.id),
        supabase
          .from("issues")
          .select("report_id, device, kind, reports!inner(inspection_id)")
          .eq("reports.inspection_id", inspection.id),
      ]);
      if (reportsRes.error) return serverError("summary reports", reportsRes.error.message);
      if (issuesRes.error) return serverError("summary issues", issuesRes.error.message);
      reports = reportsRes.data as ReportRow[];
      issues = (issuesRes.data as unknown as IssueRow[]).map(({ report_id, device, kind }) => ({
        report_id,
        device,
        kind,
      }));
    }

    const issueCountByReport = new Map<string, number>();
    for (const it of issues) {
      issueCountByReport.set(it.report_id, (issueCountByReport.get(it.report_id) ?? 0) + 1);
    }
    const reportByClass = new Map(reports.map((r) => [r.class_id, r]));

    const classItems = classes.map((c) => {
      const r = reportByClass.get(c.id);
      const status: ClassStatus = !r ? "missing" : r.no_issue ? "ok" : "issue";
      return {
        id: c.id,
        grade: c.grade,
        class_no: c.class_no,
        homeroom_name: c.homeroom_name,
        status,
        issue_count: r ? (issueCountByReport.get(r.id) ?? 0) : 0,
        submitted_at: r?.submitted_at ?? null,
      };
    });

    const kindTotals = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>;
    const devices = Object.fromEntries(
      DEVICES.map((d) => [d, Object.fromEntries(KINDS.map((k) => [k, 0]))]),
    ) as Record<Device, Record<Kind, number>>;
    for (const it of issues) {
      kindTotals[it.kind] += 1;
      devices[it.device][it.kind] += 1;
    }

    const submitted = classItems.filter((c) => c.status !== "missing").length;

    return Response.json(
      {
        inspection: inspection
          ? { id: inspection.id, title: inspection.title, is_open: inspection.is_open }
          : null,
        classes: classItems,
        totals: {
          submitted,
          total: classItems.length,
          missing: classItems.length - submitted,
          issues: issues.length,
          ...kindTotals,
        },
        devices,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return serverError("summary", e);
  }
}
