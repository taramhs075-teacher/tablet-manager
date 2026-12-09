"use client";

import { useEffect, useRef, useState } from "react";
import {
  DEVICES,
  DEVICE_LABELS,
  KINDS,
  KIND_LABELS,
  MAX_DESCRIPTION,
  MAX_ISSUES,
  MAX_STUDENT_NO,
  formatKoreanDateTime,
  makeStudentNo,
  type Device,
  type Kind,
} from "@/lib/inspection";

type ClassItem = { id: string; grade: number; class_no: number };
type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; classes: ClassItem[]; inspectionTitle: string | null };

type Draft = { no: number | null; device: Device | null; kind: Kind | null; description: string };
type IssueItem = { key: number; no: number; device: Device; kind: Kind; description: string };
type Done = { message: string; submittedAt: string; issueCount: number };

const EMPTY_DRAFT: Draft = { no: null, device: null, kind: null, description: "" };
const STUDENT_NUMBERS = Array.from({ length: MAX_STUDENT_NO }, (_, i) => i + 1);

/** 고르는 버튼: 고르면 진한 색 + ✓ (색만으로 구분하지 않음) */
function ChoiceButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-11 rounded-lg border px-1 text-[15px] font-medium leading-tight ${
        selected
          ? "border-slate-800 bg-slate-800 text-white"
          : "border-gray-300 bg-white text-gray-900 active:bg-gray-100"
      }`}
    >
      {selected && "✓ "}
      {children}
    </button>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 text-base font-bold text-gray-900">{children}</h2>;
}

export default function SubmitForm() {
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [grade, setGrade] = useState<number | null>(null);
  const [classId, setClassId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [issues, setIssues] = useState<IssueItem[]>([]);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const codeRef = useRef<HTMLInputElement>(null);
  const issueFormRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const nextKey = useRef(1);

  function fetchClasses() {
    fetch("/api/classes", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.classes) {
          setLoad({ status: "error", message: json?.error ?? "학급 목록을 불러오지 못했습니다." });
          return;
        }
        setLoad({
          status: "ready",
          classes: json.classes,
          inspectionTitle: json.inspection?.title ?? null,
        });
      })
      .catch(() => setLoad({ status: "error", message: "인터넷 연결을 확인해 주세요." }));
  }

  // 처음 상태가 이미 "loading"이므로 여기서는 불러오기만 한다
  useEffect(fetchClasses, []);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  if (load.status === "loading") {
    return <p className="py-10 text-center text-gray-600">불러오는 중…</p>;
  }
  if (load.status === "error") {
    return (
      <div className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">
        <p>⚠ {load.message}</p>
        <button
          type="button"
          onClick={() => {
            setLoad({ status: "loading" });
            fetchClasses();
          }}
          className="mt-3 min-h-11 w-full rounded-lg bg-red-600 font-bold text-white"
        >
          다시 시도
        </button>
      </div>
    );
  }

  const { classes, inspectionTitle } = load;
  const isOpen = inspectionTitle !== null;
  const grades = [...new Set(classes.map((c) => c.grade))].sort((a, b) => a - b);
  const classesOfGrade = classes.filter((c) => c.grade === grade);
  const selectedClass = classes.find((c) => c.id === classId) ?? null;
  const ready = selectedClass !== null && /^[0-9]{4}$/.test(code);
  const draftDirty =
    draft.no !== null || draft.device !== null || draft.kind !== null || draft.description.trim() !== "";
  const studentNo = (no: number) =>
    selectedClass ? makeStudentNo(selectedClass.grade, selectedClass.class_no, no) : `번호 ${no}`;

  function resetAll() {
    setGrade(null);
    setClassId(null);
    setCode("");
    setShowIssueForm(false);
    setDraft(EMPTY_DRAFT);
    setIssues([]);
    setDraftError(null);
    setError(null);
    setDone(null);
    window.scrollTo({ top: 0 });
  }

  function addIssue() {
    const missing = [
      draft.no === null && "번호",
      draft.device === null && "기기",
      draft.kind === null && "상태",
      draft.description.trim() === "" && "내용",
    ].filter(Boolean);
    if (missing.length > 0) {
      setDraftError(`${missing.join(", ")}을(를) 입력해 주세요.`);
      return;
    }
    if (draft.description.trim().length > MAX_DESCRIPTION) {
      setDraftError(`내용은 ${MAX_DESCRIPTION}자 이내로 써 주세요.`);
      return;
    }
    if (issues.length >= MAX_ISSUES) {
      setDraftError(`문제 기기는 한 번에 ${MAX_ISSUES}건까지 제출할 수 있습니다.`);
      return;
    }
    setIssues([
      ...issues,
      {
        key: nextKey.current++,
        no: draft.no!,
        device: draft.device!,
        kind: draft.kind!,
        description: draft.description.trim(),
      },
    ]);
    setDraft(EMPTY_DRAFT);
    setDraftError(null);
    setError(null);
  }

  async function submit(noIssue: boolean) {
    if (!selectedClass || !ready || !isOpen || submitting) return;

    if (!noIssue && draftDirty) {
      setError(null);
      setDraftError("입력 중인 내용을 먼저 [목록에 추가]해 주세요.");
      issueFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: selectedClass.id,
          access_code: code,
          no_issue: noIssue,
          issues: noIssue
            ? []
            : issues.map((it) => ({
                student_no: makeStudentNo(selectedClass.grade, selectedClass.class_no, it.no),
                device: it.device,
                kind: it.kind,
                description: it.description,
              })),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const message: string = json?.error ?? "잠시 후 다시 시도해 주세요.";
        setError(message);
        if (message.includes("학급 코드")) {
          codeRef.current?.focus();
          codeRef.current?.select();
        }
        return;
      }
      setDone(json as Done);
      window.scrollTo({ top: 0 });
    } catch {
      setError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  }

  // ---------------- 완료 화면 ----------------
  if (done) {
    return (
      <div className="space-y-5">
        <div className="rounded-xl border-2 border-green-600 bg-green-50 p-5 text-center">
          <p className="text-4xl" aria-hidden>
            ✓
          </p>
          <p className="mt-2 text-xl font-bold text-green-900">{done.message}</p>
          <p className="mt-2 text-gray-700">
            {formatKoreanDateTime(done.submittedAt)} 제출 ·{" "}
            {done.issueCount > 0 ? `문제 기기 ${done.issueCount}건` : "이상 없음"}
          </p>
        </div>
        <p className="text-center text-sm text-gray-600">
          다시 제출하면 지금 내용이 새 내용으로 바뀝니다.
        </p>
        <button
          type="button"
          onClick={resetAll}
          className="min-h-12 w-full rounded-lg border border-gray-300 bg-white font-bold text-gray-900"
        >
          처음으로
        </button>
      </div>
    );
  }

  // ---------------- 입력 화면 ----------------
  const noIssueDisabled = !isOpen || !ready || issues.length > 0 || submitting;
  const issuesDisabled = !isOpen || !ready || issues.length === 0 || submitting;

  return (
    <div className="space-y-6">
      {/* 회차 */}
      {isOpen ? (
        <div className="rounded-lg bg-slate-100 px-4 py-3 text-center">
          <p className="text-lg font-bold text-slate-900">{inspectionTitle} 점검</p>
          <p className="mt-1 text-xs text-slate-600">
            이번 달에 이미 제출했다면, 새로 제출한 내용으로 바뀝니다.
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-gray-300 bg-gray-100 px-4 py-3 text-center text-gray-700">
          <p className="font-bold">지금은 제출 기간이 아닙니다</p>
          <p className="mt-1 text-sm">담당 선생님께 문의해 주세요.</p>
        </div>
      )}

      {/* 1. 학급 */}
      <section>
        <SectionTitle>1. 학급</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          {grades.map((g) => (
            <ChoiceButton
              key={g}
              selected={grade === g}
              onClick={() => {
                if (grade !== g) {
                  setGrade(g);
                  setClassId(null);
                }
              }}
            >
              {g}학년
            </ChoiceButton>
          ))}
        </div>
        {grade !== null && (
          <div className="mt-2 grid grid-cols-5 gap-2">
            {classesOfGrade.map((c) => (
              <ChoiceButton key={c.id} selected={classId === c.id} onClick={() => setClassId(c.id)}>
                {c.class_no}반
              </ChoiceButton>
            ))}
          </div>
        )}
      </section>

      {/* 2. 학급 코드 */}
      <section>
        <label htmlFor="access-code" className="mb-2 block text-base font-bold text-gray-900">
          2. 학급 코드 (숫자 4자리)
        </label>
        <input
          id="access-code"
          ref={codeRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={4}
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))}
          placeholder="0000"
          className="min-h-12 w-full rounded-lg border border-gray-300 px-4 text-center text-2xl tracking-[0.5em]"
        />
      </section>

      {/* 3. 제출 */}
      <section className="space-y-3">
        <SectionTitle>3. 점검 결과</SectionTitle>

        <div>
          <button
            type="button"
            disabled={noIssueDisabled}
            onClick={() => submit(true)}
            className="min-h-14 w-full rounded-lg bg-green-600 text-lg font-bold text-white disabled:bg-gray-300 disabled:text-gray-600"
          >
            {submitting ? "제출 중…" : "✓ 이상 없음 — 바로 제출"}
          </button>
          {isOpen && !ready && (
            <p className="mt-1 text-sm text-gray-600">학급과 학급 코드를 먼저 입력해 주세요.</p>
          )}
          {isOpen && ready && issues.length > 0 && (
            <p className="mt-1 text-sm text-gray-600">
              문제 기기를 모두 삭제해야 이상 없음으로 제출할 수 있습니다.
            </p>
          )}
        </div>

        {!showIssueForm && (
          <button
            type="button"
            onClick={() => setShowIssueForm(true)}
            className="min-h-12 w-full rounded-lg border-2 border-red-600 bg-white text-lg font-bold text-red-700"
          >
            ! 문제 기기 등록
          </button>
        )}
      </section>

      {/* 4. 문제 기기 */}
      {showIssueForm && (
        <section className="space-y-5 rounded-xl border-2 border-red-200 bg-red-50/40 p-3">
          <div ref={issueFormRef} className="scroll-mt-4 space-y-4">
            <h2 className="text-base font-bold text-red-800">! 문제 기기 입력</h2>

            <div>
              <p className="mb-2 text-sm font-bold text-gray-900">번호</p>
              <div className="grid grid-cols-5 gap-2">
                {STUDENT_NUMBERS.map((n) => (
                  <ChoiceButton
                    key={n}
                    selected={draft.no === n}
                    onClick={() => setDraft({ ...draft, no: n })}
                  >
                    {n}
                  </ChoiceButton>
                ))}
              </div>
              <p className="mt-2 text-sm text-gray-700">
                학번:{" "}
                {draft.no === null ? (
                  <span className="text-gray-500">번호를 고르세요</span>
                ) : selectedClass ? (
                  <strong className="text-lg">{studentNo(draft.no)}</strong>
                ) : (
                  <span className="text-gray-500">학급을 고르면 만들어집니다</span>
                )}
              </p>
            </div>

            <div>
              <p className="mb-2 text-sm font-bold text-gray-900">기기</p>
              <div className="grid grid-cols-2 gap-2">
                {DEVICES.map((d) => (
                  <ChoiceButton
                    key={d}
                    selected={draft.device === d}
                    onClick={() => setDraft({ ...draft, device: d })}
                  >
                    {DEVICE_LABELS[d]}
                  </ChoiceButton>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-bold text-gray-900">상태</p>
              <div className="grid grid-cols-3 gap-2">
                {KINDS.map((k) => (
                  <ChoiceButton
                    key={k}
                    selected={draft.kind === k}
                    onClick={() => setDraft({ ...draft, kind: k })}
                  >
                    {KIND_LABELS[k]}
                  </ChoiceButton>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="description" className="mb-2 block text-sm font-bold text-gray-900">
                내용
              </label>
              <textarea
                id="description"
                rows={3}
                maxLength={MAX_DESCRIPTION}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="예: 화면 왼쪽 위가 깨짐"
                className="w-full rounded-lg border border-gray-300 bg-white p-3 text-base"
              />
              <p className="text-right text-xs text-gray-500">
                {draft.description.length}/{MAX_DESCRIPTION}
              </p>
            </div>

            {draftError && (
              <p role="alert" className="rounded-lg border border-red-300 bg-red-100 p-3 text-sm font-medium text-red-800">
                ⚠ {draftError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={addIssue}
                className="min-h-12 flex-1 rounded-lg bg-slate-800 font-bold text-white"
              >
                + 목록에 추가
              </button>
              {draftDirty && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(EMPTY_DRAFT);
                    setDraftError(null);
                  }}
                  className="min-h-12 shrink-0 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700"
                >
                  입력 지우기
                </button>
              )}
            </div>
          </div>

          {/* 목록 */}
          <div>
            <p className="mb-2 text-sm font-bold text-gray-900">문제 기기 목록 ({issues.length}건)</p>
            {issues.length === 0 ? (
              <p className="text-sm text-gray-500">아직 추가한 기기가 없습니다.</p>
            ) : (
              <ul className="space-y-2">
                {issues.map((it) => (
                  <li
                    key={it.key}
                    className="flex items-start gap-2 rounded-lg border border-gray-300 bg-white p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-gray-900">
                        {studentNo(it.no)} · {DEVICE_LABELS[it.device]} · {KIND_LABELS[it.kind]}
                      </p>
                      <p className="mt-1 break-words text-sm text-gray-700">{it.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIssues(issues.filter((x) => x.key !== it.key))}
                      className="min-h-11 shrink-0 rounded-lg border border-gray-300 px-3 text-sm text-gray-700"
                    >
                      삭제
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="button"
            disabled={issuesDisabled}
            onClick={() => submit(false)}
            className="min-h-14 w-full rounded-lg bg-red-600 text-lg font-bold text-white disabled:bg-gray-300 disabled:text-gray-600"
          >
            {submitting ? "제출 중…" : `문제 ${issues.length}건 제출`}
          </button>
          {isOpen && !ready && (
            <p className="text-sm text-gray-600">학급과 학급 코드를 먼저 입력해 주세요.</p>
          )}
        </section>
      )}

      {error && (
        <div
          ref={errorRef}
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-4 font-medium text-red-800"
        >
          ⚠ {error}
        </div>
      )}
    </div>
  );
}
