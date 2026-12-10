// 제출 화면과 서버(API)가 함께 쓰는 값·검사·표기

export const DEVICES = ["tablet", "pen", "keyboard", "case"] as const;
export const KINDS = ["broken", "lost", "check"] as const;

export type Device = (typeof DEVICES)[number];
export type Kind = (typeof KINDS)[number];

export const DEVICE_LABELS: Record<Device, string> = {
  tablet: "태블릿",
  pen: "S펜",
  keyboard: "키보드",
  case: "케이스",
};

export const KIND_LABELS: Record<Kind, string> = {
  broken: "파손·고장",
  lost: "분실·부족",
  check: "확인 요망",
};

export const ACTION_STATUSES = ["received", "in_progress", "done"] as const;
export type ActionStatus = (typeof ACTION_STATUSES)[number];

export const STATUS_LABELS: Record<ActionStatus, string> = {
  received: "접수",
  in_progress: "처리 중",
  done: "완료",
};

export function isDevice(v: unknown): v is Device {
  return typeof v === "string" && (DEVICES as readonly string[]).includes(v);
}
export function isKind(v: unknown): v is Kind {
  return typeof v === "string" && (KINDS as readonly string[]).includes(v);
}
export function isActionStatus(v: unknown): v is ActionStatus {
  return typeof v === "string" && (ACTION_STATUSES as readonly string[]).includes(v);
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_ACTION_NOTE = 200;
export const MAX_HOMEROOM_NAME = 20;

export const MAX_STUDENT_NO = 20;
export const MAX_ISSUES = 50;
export const MAX_DESCRIPTION = 200;

export type IssueInput = {
  student_no: string;
  device: Device;
  kind: Kind;
  description: string;
};

export type Submission = {
  class_id: string;
  access_code: string;
  no_issue: boolean;
  issues: IssueInput[];
};

/** 학번 = 학년 1자리 + 반 2자리 + 번호 2자리 (예: 2학년 3반 5번 → 20305) */
export function makeStudentNo(grade: number, classNo: number, no: number): string {
  return `${grade}${String(classNo).padStart(2, "0")}${String(no).padStart(2, "0")}`;
}

/**
 * 제출 내용 검사. 통과하면 정리된 값을, 아니면 한국어 오류 문구를 돌려준다.
 * (학번이 고른 학급의 학년·반과 맞는지는 DB 함수 submit_report가 확인한다.)
 */
export function validateSubmission(
  body: unknown,
): { ok: true; value: Submission } | { ok: false; error: string } {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "요청 형식이 올바르지 않습니다." };
  }
  const b = body as Record<string, unknown>;

  if (typeof b.class_id !== "string" || !UUID_RE.test(b.class_id)) {
    return { ok: false, error: "학급을 골라 주세요." };
  }
  if (typeof b.access_code !== "string" || !/^[0-9]{4}$/.test(b.access_code)) {
    return { ok: false, error: "학급 코드는 숫자 4자리로 입력해 주세요." };
  }
  if (typeof b.no_issue !== "boolean") {
    return { ok: false, error: '"이상 없음" 또는 "문제 있음"을 골라 주세요.' };
  }

  const rawIssues = b.issues ?? [];
  if (!Array.isArray(rawIssues)) {
    return { ok: false, error: "문제 기기 목록 형식이 올바르지 않습니다." };
  }
  if (b.no_issue && rawIssues.length > 0) {
    return { ok: false, error: '"이상 없음"으로 제출할 때는 문제 기기를 넣을 수 없습니다.' };
  }
  if (!b.no_issue && rawIssues.length === 0) {
    return { ok: false, error: "문제 기기를 1건 이상 입력해 주세요." };
  }
  if (rawIssues.length > MAX_ISSUES) {
    return { ok: false, error: `문제 기기는 한 번에 ${MAX_ISSUES}건까지 제출할 수 있습니다.` };
  }

  const issues: IssueInput[] = [];
  for (let i = 0; i < rawIssues.length; i++) {
    const n = i + 1;
    const it = rawIssues[i] as Record<string, unknown> | null;
    if (typeof it !== "object" || it === null) {
      return { ok: false, error: `${n}번째 문제 기기 형식이 올바르지 않습니다.` };
    }
    if (typeof it.student_no !== "string" || !/^[0-9]{5}$/.test(it.student_no)) {
      return { ok: false, error: `${n}번째 문제 기기: 학번은 숫자 5자리로 입력해 주세요.` };
    }
    if (!isDevice(it.device)) {
      return { ok: false, error: `${n}번째 문제 기기: 기기를 골라 주세요.` };
    }
    if (!isKind(it.kind)) {
      return { ok: false, error: `${n}번째 문제 기기: 상태를 골라 주세요.` };
    }
    const description = typeof it.description === "string" ? it.description.trim() : "";
    if (description.length < 1) {
      return { ok: false, error: `${n}번째 문제 기기: 내용을 입력해 주세요.` };
    }
    if (description.length > MAX_DESCRIPTION) {
      return { ok: false, error: `${n}번째 문제 기기: 내용은 ${MAX_DESCRIPTION}자 이내로 써 주세요.` };
    }
    issues.push({ student_no: it.student_no, device: it.device, kind: it.kind, description });
  }

  return {
    ok: true,
    value: { class_id: b.class_id, access_code: b.access_code, no_issue: b.no_issue, issues },
  };
}

/** "12월 8일 (화)" — 한국 시각 기준 */
export function formatKoreanDate(iso: string): string {
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  }).formatToParts(new Date(iso));
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("month")}월 ${get("day")}일 (${get("weekday")})`;
}

export type YearMonth = { year: number; month: number };

/**
 * [다음 달 점검 열기]로 만들어질 달 (확인 창 문구용).
 * DB 함수 open_next_inspection()과 같은 규칙: 가장 최근 회차의 다음 달, 그 달이 이미 지났으면 이번 달(한국 시각).
 * 회차가 없으면 이번 달. 실제로 만드는 것은 DB 함수가 한다.
 */
export function nextInspectionMonth(latest: YearMonth | null, now: Date): YearMonth {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const thisYear = Number(parts.find((p) => p.type === "year")?.value);
  const thisMonth = Number(parts.find((p) => p.type === "month")?.value);
  const thisIndex = thisYear * 12 + (thisMonth - 1);

  const nextIndex = latest ? Math.max(latest.year * 12 + latest.month, thisIndex) : thisIndex;
  return { year: Math.floor(nextIndex / 12), month: (nextIndex % 12) + 1 };
}

export function yearMonthTitle({ year, month }: YearMonth): string {
  return `${year}년 ${month}월`;
}

/** "12월 9일 (수) 오후 3:20" — 한국 시각 기준 */
export function formatKoreanDateTime(iso: string): string {
  const parts = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date(iso));
  const get = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("month")}월 ${get("day")}일 (${get("weekday")}) ${get("dayPeriod")} ${get("hour")}:${get("minute")}`;
}
