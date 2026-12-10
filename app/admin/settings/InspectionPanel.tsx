"use client";

import { useCallback, useEffect, useState } from "react";
import { formatKoreanDate, nextInspectionMonth, yearMonthTitle } from "@/lib/inspection";
import { ErrorBox, Loading, useApi, type InspectionItem } from "../ui";

/** 회차 관리: 다음 달 점검 열기, 열린 점검 닫기, 지난 점검 다시 열기 */
export default function InspectionPanel() {
  const call = useApi();
  const [items, setItems] = useState<InspectionItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const r = await call<{ inspections: InspectionItem[] }>("/api/admin/inspections");
    if (r.ok) setItems(r.data.inspections);
    else setError(r.error);
  }, [call]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!items) return <Loading />;

  const open = items.find((i) => i.is_open) ?? null;
  const latest = items[0] ? { year: items[0].year, month: items[0].month } : null;

  async function run(confirmText: string, url: string, init: RequestInit, done: string) {
    if (busy || !window.confirm(confirmText)) return;
    setBusy(true);
    setMessage(null);
    const r = await call<{ inspection: { title: string } }>(url, init);
    setBusy(false);
    if (r.ok) {
      setMessage({ ok: true, text: done.replace("{title}", r.data.inspection.title) });
      load();
    } else {
      setMessage({ ok: false, text: r.error });
    }
  }

  function openNext() {
    const next = yearMonthTitle(nextInspectionMonth(latest, new Date()));
    const text = open
      ? `${next} 점검을 열고 ${open.title} 점검을 닫을까요?`
      : `${next} 점검을 열까요?`;
    run(text, "/api/admin/inspections", { method: "POST" }, "{title} 점검을 열었습니다.");
  }

  function close(it: InspectionItem) {
    run(
      `${it.title} 점검을 닫을까요? 담임 선생님이 더 이상 제출할 수 없습니다.`,
      `/api/admin/inspections/${it.id}`,
      { method: "PATCH", body: JSON.stringify({ is_open: false }) },
      "{title} 점검을 닫았습니다.",
    );
  }

  function reopen(it: InspectionItem) {
    const text = open
      ? `${it.title} 점검을 다시 열고 ${open.title} 점검을 닫을까요?`
      : `${it.title} 점검을 다시 열까요?`;
    run(
      text,
      `/api/admin/inspections/${it.id}`,
      { method: "PATCH", body: JSON.stringify({ is_open: true }) },
      "{title} 점검을 다시 열었습니다.",
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        className={`rounded-xl border-2 px-4 py-3 ${
          open ? "border-green-600 bg-green-50 text-green-900" : "border-gray-300 bg-gray-100 text-gray-700"
        }`}
      >
        {open ? (
          <p className="text-lg font-bold">{open.title} 점검 제출 받는 중</p>
        ) : (
          <p className="text-lg font-bold">열린 점검 없음 (담임 제출 불가)</p>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={openNext}
          disabled={busy}
          className="min-h-12 rounded-lg bg-slate-800 px-4 text-base font-bold text-white disabled:opacity-50"
        >
          다음 달 점검 열기
        </button>
        {open && (
          <button
            type="button"
            onClick={() => close(open)}
            disabled={busy}
            className="min-h-12 rounded-lg border border-gray-400 bg-white px-4 text-base font-medium disabled:opacity-50"
          >
            {open.title} 점검 닫기
          </button>
        )}
      </div>

      {message && (
        <p role="status" className={`text-sm font-medium ${message.ok ? "text-blue-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}

      {items.length > 0 && (
        <details className="rounded-lg border border-gray-200 px-3 py-2">
          <summary className="min-h-11 cursor-pointer content-center font-medium">
            전체 회차 ({items.length})
          </summary>
          <ul className="divide-y divide-gray-100">
            {items.map((it) => (
              <li key={it.id} className="flex min-h-12 items-center justify-between gap-2 py-1">
                <span>
                  <span className="font-medium">{it.title}</span>
                  <span className="ml-2 text-xs text-gray-500">만든 날 {formatKoreanDate(it.created_at)}</span>
                </span>
                {it.is_open ? (
                  <span className="text-sm font-bold text-green-700">열림</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => reopen(it)}
                    disabled={busy}
                    className="min-h-11 shrink-0 rounded-lg border border-gray-300 px-3 text-sm disabled:opacity-50"
                  >
                    다시 열기
                  </button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
