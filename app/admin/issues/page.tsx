import { Suspense } from "react";
import type { Metadata } from "next";
import IssueList from "./IssueList";
import { Loading } from "../ui";

export const metadata: Metadata = {
  title: "문제 기기 | 월간 태블릿 점검",
};

export default function IssuesPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6">
      <h1 className="mb-4 text-2xl font-bold">문제 기기</h1>
      <Suspense fallback={<Loading />}>
        <IssueList />
      </Suspense>
    </main>
  );
}
