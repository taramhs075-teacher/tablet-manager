"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DEVICES, DEVICE_LABELS, KINDS, KIND_LABELS, type Device, type Kind } from "@/lib/inspection";
import { ErrorBox, InspectionSelect, Loading, useApi, useInspectionParam } from "./ui";

type ClassItem = {
  id: string;
  grade: number;
  class_no: number;
  homeroom_name: string;
  status: "ok" | "issue" | "missing";
  issue_count: number;
  submitted_at: string | null;
};
type Summary = {
  inspection: { id: string; title: string; is_open: boolean } | null;
  classes: ClassItem[];
  totals: {
    submitted: number;
    total: number;
    missing: number;
    issues: number;
  } & Record<Kind, number>;
  devices: Record<Device, Record<Kind, number>>;
};

const STATUS_STYLE: Record<ClassItem["status"], string> = {
  ok: "border-green-600 bg-green-50 text-green-800",
  issue: "border-red-600 bg-red-50 text-red-800",
  missing: "border-gray-300 bg-gray-100 text-gray-600",
};

function StatCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={`rounded-xl border px-3 py-3 ${tone}`}>
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const call = useApi();
  const [inspectionParam, setInspectionParam] = useInspectionParam();
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const q = inspectionParam ? `?inspection_id=${encodeURIComponent(inspectionParam)}` : "";
    const r = await call<Summary>(`/api/admin/summary${q}`);
    if (r.ok) setData(r.data);
    else setError(r.error);
  }, [call, inspectionParam]);

  useEffect(() => {
    // 화면이 열릴 때·회차를 바꿀 때 서버에서 다시 불러온다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!data) return <Loading />;

  if (!data.inspection) {
    return (
      <p className="rounded-lg bg-gray-100 px-4 py-6 text-center text-gray-700">
        아직 점검 회차가 없습니다.{" "}
        <Link href="/admin/settings" className="font-bold underline">
          설정
        </Link>
        에서 [다음 달 점검 열기]를 눌러 주세요.
      </p>
    );
  }

  const { inspection, classes, totals, devices } = data;
  const missing = classes.filter((c) => c.status === "missing");
  const issuesHref = `/admin/issues?inspection=${inspection.id}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <InspectionSelect value={inspection.id} onChange={setInspectionParam} />
        <p className="text-sm text-gray-600">
          {inspection.is_open ? "지금 제출을 받고 있습니다." : "닫힌 회차입니다 (제출 끝)."}
        </p>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="제출 학급"
          value={`${totals.submitted} / ${totals.total}`}
          tone="border-slate-300 bg-white text-slate-900"
        />
        <StatCard
          label="미제출 학급"
          value={`${totals.missing}`}
          tone="border-gray-300 bg-gray-100 text-gray-800"
        />
        <StatCard
          label="분실·부족"
          value={`${totals.lost}건`}
          tone="border-red-300 bg-red-50 text-red-800"
        />
        <StatCard
          label="파손·고장"
          value={`${totals.broken}건`}
          tone="border-red-300 bg-red-50 text-red-800"
        />
      </section>
      <p className="-mt-3 text-sm text-gray-600">
        확인 요망 {totals.check}건 · 문제 기기 모두 {totals.issues}건{" "}
        {totals.issues > 0 && (
          <Link href={issuesHref} className="font-bold text-slate-800 underline">
            목록 보기
          </Link>
        )}
      </p>

      <section>
        <h2 className="mb-2 text-lg font-bold">미제출 학급 ({missing.length})</h2>
        {missing.length === 0 ? (
          <p className="text-green-700">모든 학급이 제출했습니다.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {missing.map((c) => (
              <li key={c.id} className="rounded-lg bg-gray-100 px-2 py-1 text-sm text-gray-800">
                {c.grade}-{c.class_no} ({c.homeroom_name})
              </li>
            ))}
          </ul>
        )}
      </section>

      {[1, 2, 3].map((grade) => (
        <section key={grade}>
          <h2 className="mb-2 text-lg font-bold">{grade}학년</h2>
          <ul className="grid grid-cols-5 gap-2 sm:grid-cols-10">
            {classes
              .filter((c) => c.grade === grade)
              .map((c) => {
                const label =
                  c.status === "ok" ? "이상 없음" : c.status === "issue" ? `문제 ${c.issue_count}건` : "미제출";
                const body = (
                  <>
                    <span className="text-base font-bold">{c.class_no}반</span>
                    <span className="text-[11px] leading-tight">{label}</span>
                  </>
                );
                const cls = `flex min-h-14 flex-col items-center justify-center rounded-lg border-2 px-0.5 text-center ${STATUS_STYLE[c.status]}`;
                return (
                  <li key={c.id} title={`${c.grade}-${c.class_no} ${c.homeroom_name}`}>
                    {c.status === "issue" ? (
                      <Link href={issuesHref} className={cls}>
                        {body}
                      </Link>
                    ) : (
                      <div className={cls}>{body}</div>
                    )}
                  </li>
                );
              })}
          </ul>
        </section>
      ))}

      <section>
        <h2 className="mb-2 text-lg font-bold">기기별 요약</h2>
        <table className="w-full border-collapse text-center text-sm">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 px-1 py-2">기기</th>
              {KINDS.map((k) => (
                <th key={k} className="border border-gray-300 px-1 py-2">
                  {KIND_LABELS[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DEVICES.map((d) => (
              <tr key={d}>
                <th className="border border-gray-300 px-1 py-2 font-medium">{DEVICE_LABELS[d]}</th>
                {KINDS.map((k) => (
                  <td key={k} className="border border-gray-300 px-1 py-2">
                    {devices[d][k]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
