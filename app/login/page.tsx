import { Suspense } from "react";
import type { Metadata } from "next";
import { safeAdminPath } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const metadata: Metadata = {
  title: "관리자 로그인 | 월간 태블릿 점검",
};

/** 주소의 next 값을 안전한 /admin 경로로만 바꿔서 폼에 넘긴다. */
async function LoginFormWithNext({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <LoginForm nextPath={safeAdminPath(Array.isArray(next) ? next[0] : next)} />;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16 pt-10">
      <h1 className="mb-2 text-center text-2xl font-bold">관리자 로그인</h1>
      <p className="mb-6 text-center text-sm text-gray-600">태블릿 점검 담당 교사 전용</p>
      <Suspense fallback={<LoginForm nextPath="/admin" />}>
        <LoginFormWithNext searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
