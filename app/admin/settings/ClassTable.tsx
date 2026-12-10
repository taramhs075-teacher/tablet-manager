"use client";

import { useCallback, useEffect, useState } from "react";
import { MAX_HOMEROOM_NAME } from "@/lib/inspection";
import { ErrorBox, Loading, useApi } from "../ui";

type ClassRow = {
  id: string;
  grade: number;
  class_no: number;
  homeroom_name: string;
  access_code: string;
};

function ClassRowEditor({ row, onSaved }: { row: ClassRow; onSaved: (r: ClassRow) => void }) {
  const call = useApi();
  const [name, setName] = useState(row.homeroom_name);
  const [code, setCode] = useState(row.access_code);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const changed = name.trim() !== row.homeroom_name || code !== row.access_code;

  async function save() {
    if (busy) return;
    if (!name.trim()) return setMessage({ ok: false, text: "담임 이름을 입력해 주세요." });
    if (!/^[0-9]{4}$/.test(code)) return setMessage({ ok: false, text: "학급 코드는 숫자 4자리입니다." });
    setBusy(true);
    setMessage(null);
    const r = await call<{ class: ClassRow }>(`/api/admin/classes/${row.id}`, {
      method: "PATCH",
      body: JSON.stringify({ homeroom_name: name, access_code: code }),
    });
    setBusy(false);
    if (r.ok) {
      setName(r.data.class.homeroom_name);
      onSaved(r.data.class);
      setMessage({ ok: true, text: "저장했습니다." });
    } else {
      setMessage({ ok: false, text: r.error });
    }
  }

  const label = `${row.grade}학년 ${row.class_no}반`;

  return (
    <li className="py-2">
      <div className="grid grid-cols-[3rem_1fr_5.5rem] items-center gap-2 sm:grid-cols-[4rem_1fr_7rem_5rem]">
        <span className="font-bold">
          {row.grade}-{row.class_no}
        </span>
        <input
          aria-label={`${label} 담임 이름`}
          value={name}
          maxLength={MAX_HOMEROOM_NAME}
          onChange={(e) => setName(e.target.value)}
          className="min-h-11 min-w-0 rounded-lg border border-gray-300 px-2 text-base"
        />
        <input
          aria-label={`${label} 학급 코드`}
          value={code}
          inputMode="numeric"
          maxLength={4}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))}
          className="min-h-11 min-w-0 rounded-lg border border-gray-300 px-2 text-center font-mono text-base tracking-widest"
        />
        <button
          type="button"
          onClick={save}
          disabled={busy || !changed}
          className="col-span-3 min-h-11 rounded-lg bg-slate-800 text-sm font-bold text-white disabled:opacity-30 sm:col-span-1"
        >
          {busy ? "저장 중…" : "저장"}
        </button>
      </div>
      {message && (
        <p role="status" className={`mt-1 text-sm font-medium ${message.ok ? "text-blue-700" : "text-red-700"}`}>
          {label}: {message.text}
        </p>
      )}
    </li>
  );
}

/** 30학급의 담임 이름·학급 코드 수정 */
export default function ClassTable() {
  const call = useApi();
  const [rows, setRows] = useState<ClassRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const r = await call<{ classes: ClassRow[] }>("/api/admin/classes");
    if (r.ok) setRows(r.data.classes);
    else setError(r.error);
  }, [call]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!rows) return <Loading />;

  const onSaved = (next: ClassRow) => setRows((rs) => rs && rs.map((r) => (r.id === next.id ? next : r)));

  return (
    <div className="flex flex-col gap-4">
      <div className="hidden grid-cols-[4rem_1fr_7rem_5rem] gap-2 text-sm font-bold text-gray-600 sm:grid">
        <span>학급</span>
        <span>담임 이름</span>
        <span className="text-center">학급 코드</span>
        <span />
      </div>
      <p className="text-sm text-gray-600 sm:hidden">학급 · 담임 이름 · 학급 코드(숫자 4자리)</p>
      {[1, 2, 3].map((grade) => (
        <section key={grade}>
          <h3 className="mb-1 border-b border-gray-300 pb-1 font-bold">{grade}학년</h3>
          <ul className="divide-y divide-gray-100">
            {rows
              .filter((r) => r.grade === grade)
              .map((r) => (
                <ClassRowEditor key={r.id} row={r} onSaved={onSaved} />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
