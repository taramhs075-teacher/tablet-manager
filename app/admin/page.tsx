import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "현황판 | 월간 태블릿 점검",
};

/** 임시 화면: 다음 단계(MVP 3번)에서 현황판으로 바꾼다. */
export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-bold">관리자 현황판</h1>
      <p className="text-gray-600">로그인되었습니다. 현황판은 다음 단계에서 만듭니다.</p>
    </main>
  );
}
