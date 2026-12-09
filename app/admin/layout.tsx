import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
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
      <header className="flex items-center justify-between border-b border-gray-200 px-4 py-3">
        <span className="text-lg font-bold">월간 태블릿 점검 · 관리자</span>
        <LogoutButton />
      </header>
      <Suspense fallback={<p className="px-4 py-8 text-gray-600">불러오는 중…</p>}>
        <AuthGate>{children}</AuthGate>
      </Suspense>
    </div>
  );
}
