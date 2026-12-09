import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4">
      <h1 className="text-center text-3xl font-bold">월간 태블릿 점검</h1>
      <Link
        href="/submit"
        className="flex min-h-12 w-full max-w-xs items-center justify-center rounded-lg bg-slate-800 text-lg font-bold text-white"
      >
        점검 제출하기
      </Link>
    </main>
  );
}
