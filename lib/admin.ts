import type { createClient } from "@/lib/supabase/server";
import { UUID_RE } from "@/lib/inspection";

// 관리자 API가 함께 쓰는 도우미

export type Supabase = Awaited<ReturnType<typeof createClient>>;

export type InspectionRow = {
  id: string;
  year: number;
  month: number;
  title: string;
  is_open: boolean;
  created_at: string;
};

export const INSPECTION_COLUMNS = "id, year, month, title, is_open, created_at";

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export function serverError(where: string, detail: unknown) {
  console.error(`${where}: 오류`, detail instanceof Error ? detail.message : detail);
  return jsonError("잠시 후 다시 시도해 주세요.", 500);
}

/** 요청 본문(JSON 객체)을 읽는다. 형식이 틀리면 null. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * 보여 줄 회차를 고른다: id가 있으면 그 회차, 없으면 열린 회차, 없으면 가장 최근 회차.
 * 회차가 하나도 없으면 null. id가 잘못됐거나 없는 회차면 "not_found".
 */
export async function resolveInspection(
  supabase: Supabase,
  id: string | null,
): Promise<InspectionRow | null | "not_found"> {
  if (id) {
    if (!UUID_RE.test(id)) return "not_found";
    const { data, error } = await supabase
      .from("inspections")
      .select(INSPECTION_COLUMNS)
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as InspectionRow | null) ?? "not_found";
  }

  const { data, error } = await supabase
    .from("inspections")
    .select(INSPECTION_COLUMNS)
    .order("is_open", { ascending: false })
    .order("year", { ascending: false })
    .order("month", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as InspectionRow | null;
}
