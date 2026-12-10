"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ACTION_STATUSES,
  DEVICES,
  DEVICE_LABELS,
  KINDS,
  KIND_LABELS,
  MAX_ACTION_NOTE,
  STATUS_LABELS,
  formatKoreanDate,
  type ActionStatus,
  type Device,
  type Kind,
} from "@/lib/inspection";
import { ErrorBox, InspectionSelect, Loading, useApi, useInspectionParam } from "../ui";

type Issue = {
  id: string;
  student_no: string;
  grade: number | null;
  class_no: number | null;
  device: Device;
  kind: Kind;
  description: string;
  action_note: string;
  action_status: ActionStatus;
  submitted_at: string;
  updated_at: string;
};
type IssuesResponse = {
  inspection: { id: string; title: string; is_open: boolean } | null;
  issues: Issue[];
};

const STATUS_STYLE: Record<ActionStatus, string> = {
  received: "border-red-600 bg-red-600 text-white",
  in_progress: "border-amber-500 bg-amber-500 text-white",
  done: "border-blue-600 bg-blue-600 text-white",
};

function FilterRow<T extends string>({
  label,
  values,
  labels,
  value,
  onChange,
}: {
  label: string;
  values: readonly T[];
  labels: Record<T, string>;
  value: T | null;
  onChange: (v: T | null) => void;
}) {
  const btn = (selected: boolean) =>
    `min-h-11 rounded-lg border px-3 text-sm font-medium ${
      selected ? "border-slate-800 bg-slate-800 text-white" : "border-gray-300 bg-white text-gray-900"
    }`;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-16 shrink-0 text-sm font-bold text-gray-700">{label}</span>
      <button type="button" aria-pressed={value === null} onClick={() => onChange(null)} className={btn(value === null)}>
        전체
      </button>
      {values.map((v) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} className={btn(value === v)}>
          {labels[v]}
        </button>
      ))}
    </div>
  );
}

function IssueCard({
  issue,
  onSaved,
  onDeleted,
}: {
  issue: Issue;
  onSaved: (it: Issue) => void;
  onDeleted: (id: string) => void;
}) {
  const call = useApi();
  const [note, setNote] = useState(issue.action_note);
  const [status, setStatus] = useState<ActionStatus>(issue.action_status);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const changed = note.trim() !== issue.action_note || status !== issue.action_status;

  async function save() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const r = await call<{ issue: { action_note: string; action_status: ActionStatus; updated_at: string } }>(
      `/api/admin/issues/${issue.id}`,
      { method: "PATCH", body: JSON.stringify({ action_note: note, action_status: status }) },
    );
    setBusy(false);
    if (r.ok) {
      setNote(r.data.issue.action_note);
      onSaved({ ...issue, ...r.data.issue });
      setMessage({ ok: true, text: "저장했습니다." });
    } else {
      setMessage({ ok: false, text: r.error });
    }
  }

  async function remove() {
    if (busy) return;
    if (!window.confirm(`${issue.student_no} ${DEVICE_LABELS[issue.device]} 건을 삭제할까요? 되돌릴 수 없습니다.`)) return;
    setBusy(true);
    setMessage(null);
    const r = await call<{ ok: true }>(`/api/admin/issues/${issue.id}`, { method: "DELETE" });
    setBusy(false);
    if (r.ok) onDeleted(issue.id);
    else setMessage({ ok: false, text: r.error });
  }

  return (
    <li className="rounded-xl border border-gray-300 bg-white p-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-lg font-bold">{issue.student_no}</span>
        {issue.grade && <span className="text-sm text-gray-600">{issue.grade}-{issue.class_no}</span>}
        <span className="rounded bg-gray-100 px-2 py-0.5 text-sm font-medium">{DEVICE_LABELS[issue.device]}</span>
        <span className="rounded bg-red-50 px-2 py-0.5 text-sm font-medium text-red-800">{KIND_LABELS[issue.kind]}</span>
        <span className={`ml-auto rounded px-2 py-0.5 text-sm font-bold ${STATUS_STYLE[issue.action_status]}`}>
          {STATUS_LABELS[issue.action_status]}
        </span>
      </div>
      <p className="mt-2 whitespace-pre-wrap break-words text-[15px]">{issue.description}</p>
      <p className="mt-1 text-xs text-gray-500">제출 {formatKoreanDate(issue.submitted_at)}</p>

      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {ACTION_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={`min-h-11 rounded-lg border text-sm font-medium ${
              status === s ? STATUS_STYLE[s] : "border-gray-300 bg-white text-gray-900"
            }`}
          >
            {status === s && "✓ "}
            {STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      <label className="mt-2 block">
        <span className="text-sm font-bold text-gray-700">처리결과</span>
        <textarea
          value={note}
          maxLength={MAX_ACTION_NOTE}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="예: 12월 10일 수리 맡김"
          className="mt-1 block w-full rounded-lg border border-gray-300 px-2 py-2 text-base"
        />
        <span className="block text-right text-xs text-gray-500">
          {note.length}/{MAX_ACTION_NOTE}
        </span>
      </label>

      {message && (
        <p role="status" className={`mb-2 text-sm font-medium ${message.ok ? "text-blue-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy || !changed}
          className="min-h-11 flex-1 rounded-lg bg-slate-800 font-bold text-white disabled:opacity-40"
        >
          {busy ? "처리 중…" : "저장"}
        </button>
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="min-h-11 rounded-lg border border-red-300 px-4 text-sm font-medium text-red-700 disabled:opacity-40"
        >
          삭제
        </button>
      </div>
    </li>
  );
}

export default function IssueList() {
  const call = useApi();
  const [inspectionParam, setInspectionParam] = useInspectionParam();
  const [device, setDevice] = useState<Device | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [status, setStatus] = useState<ActionStatus | null>(null);
  const [data, setData] = useState<IssuesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const q = new URLSearchParams();
    if (inspectionParam) q.set("inspection_id", inspectionParam);
    if (device) q.set("device", device);
    if (kind) q.set("kind", kind);
    if (status) q.set("status", status);
    const r = await call<IssuesResponse>(`/api/admin/issues?${q.toString()}`);
    if (r.ok) setData(r.data);
    else setError(r.error);
  }, [call, inspectionParam, device, kind, status]);

  useEffect(() => {
    // 화면이 열릴 때·회차나 필터를 바꿀 때 서버에서 다시 불러온다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!data) return <Loading />;
  if (!data.inspection) {
    return <p className="rounded-lg bg-gray-100 px-4 py-6 text-center text-gray-700">아직 점검 회차가 없습니다.</p>;
  }

  const issues = data.issues;
  const doneCount = issues.filter((i) => i.action_status === "done").length;
  const filtered = device !== null || kind !== null || status !== null;

  return (
    <div className="flex flex-col gap-4">
      <InspectionSelect value={data.inspection.id} onChange={setInspectionParam} />

      <div className="flex flex-col gap-2 rounded-xl bg-gray-50 p-3">
        <FilterRow label="기기" values={DEVICES} labels={DEVICE_LABELS} value={device} onChange={setDevice} />
        <FilterRow label="상태" values={KINDS} labels={KIND_LABELS} value={kind} onChange={setKind} />
        <FilterRow label="처리" values={ACTION_STATUSES} labels={STATUS_LABELS} value={status} onChange={setStatus} />
      </div>

      <p className="font-medium text-gray-800">
        {filtered ? "고른 조건 " : ""}
        {issues.length}건 중 {doneCount}건 완료
      </p>

      {issues.length === 0 ? (
        <p className="rounded-lg bg-gray-100 px-4 py-6 text-center text-gray-700">
          {filtered ? "조건에 맞는 문제 기기가 없습니다." : "이 회차에는 문제 기기가 없습니다."}
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {issues.map((it) => (
            <IssueCard
              key={it.id}
              issue={it}
              onSaved={(next) =>
                setData((d) => d && { ...d, issues: d.issues.map((x) => (x.id === next.id ? next : x)) })
              }
              onDeleted={(id) => setData((d) => d && { ...d, issues: d.issues.filter((x) => x.id !== id) })}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
