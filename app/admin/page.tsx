import { Suspense } from "react";
import type { Metadata } from "next";
import Dashboard from "./Dashboard";
import { Loading } from "./ui";

export const metadata: Metadata = {
  title: "현황판 | 월간 태블릿 점검",
};

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">현황판</h1>
      <Suspense fallback={<Loading />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}
