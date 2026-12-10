import { Suspense } from "react";
import type { Metadata } from "next";
import ClassTable from "./ClassTable";
import InspectionPanel from "./InspectionPanel";
import { Loading } from "../ui";

export const metadata: Metadata = {
  title: "설정 | 월간 태블릿 점검",
};

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">설정</h1>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-bold">점검 회차</h2>
        <Suspense fallback={<Loading />}>
          <InspectionPanel />
        </Suspense>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold">학급 (담임 이름·학급 코드)</h2>
        <p className="mb-3 text-sm text-gray-600">
          새 학년도에는 담임 이름과 학급 코드를 모두 바꿔 주세요. 학급 코드는 담임 선생님께만 알려 줍니다.
        </p>
        <Suspense fallback={<Loading />}>
          <ClassTable />
        </Suspense>
      </section>
    </main>
  );
}
