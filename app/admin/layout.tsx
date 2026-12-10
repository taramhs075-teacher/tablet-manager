import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminNav from "./AdminNav";
import LogoutButton from "./LogoutButton";

/** 로그인 확인(proxy와 이중 확인). 로그인하지 않았으면 내용을 보여 주지 않고 /login으로 보낸다. */
async function AuthGate({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }
  return <>{children}</>;
}

/** 관리자 화면 공통: 상단 막대 + 로그인 확인 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-gray-200 px-4 py-2">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <span className="text-lg font-bold">태블릿 점검 관리</span>
          <div className="order-last w-full sm:order-none sm:w-auto">
            <Suspense fallback={<div className="min-h-11" />}>
              <AdminNav />
            </Suspense>
          </div>
          <LogoutButton />
        </div>
      </header>
      <Suspense fallback={<p className="px-4 py-8 text-gray-600">불러오는 중…</p>}>
        <AuthGate>{children}</AuthGate>
      </Suspense>
    </div>
  );
}
