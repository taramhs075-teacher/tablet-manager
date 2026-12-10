"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

// 관리자 화면들이 함께 쓰는 작은 도우미

export type InspectionItem = {
  id: string;
  year: number;
  month: number;
  title: string;
  is_open: boolean;
  created_at: string;
};

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function api<T>(url: string, init?: RequestInit): Promise<ApiResult<T> & { status: number }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = (data as { error?: string }).error ?? "잠시 후 다시 시도해 주세요.";
      return { ok: false, error, status: res.status };
    }
    return { ok: true, data: data as T, status: res.status };
  } catch {
    return { ok: false, error: "인터넷 연결을 확인하고 다시 시도해 주세요.", status: 0 };
  }
}

/** API 호출 함수를 돌려준다. 로그인이 풀렸으면(401) 로그인 화면으로 보낸다. */
export function useApi() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    async <T,>(url: string, init?: RequestInit): Promise<ApiResult<T>> => {
      const r = await api<T>(url, init);
      if (r.status === 401) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return r;
    },
    [router, pathname],
  );
}

/** 주소의 ?inspection= 값 읽기·바꾸기 (새로고침·메뉴 이동해도 고른 회차 유지) */
export function useInspectionParam(): [string | null, (id: string) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const value = params.get("inspection");
  const set = (id: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("inspection", id);
    router.replace(`${pathname}?${next.toString()}`);
  };
  return [value, set];
}

/** 회차 선택 상자. value는 지금 보고 있는 회차 id. */
export function InspectionSelect({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string) => void;
}) {
  const call = useApi();
  const [items, setItems] = useState<InspectionItem[] | null>(null);

  useEffect(() => {
    let alive = true;
    call<{ inspections: InspectionItem[] }>("/api/admin/inspections").then((r) => {
      if (alive && r.ok) setItems(r.data.inspections);
    });
    return () => {
      alive = false;
    };
  }, [call]);

  if (!items || items.length === 0) return null;

  return (
    <label className="flex items-center gap-2">
      <span className="shrink-0 text-sm font-bold text-gray-700">점검 회차</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 flex-1 rounded-lg border border-gray-300 bg-white px-2 text-base sm:flex-none"
      >
        {items.map((it) => (
          <option key={it.id} value={it.id}>
            {it.title}
            {it.is_open ? " (제출 받는 중)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Loading() {
  return <p className="py-8 text-center text-gray-600">불러오는 중…</p>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg bg-red-50 px-3 py-3 text-red-700">
      <p className="font-medium">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 min-h-11 rounded-lg border border-red-300 bg-white px-3 text-sm font-medium"
        >
          다시 불러오기
        </button>
      )}
    </div>
  );
}
