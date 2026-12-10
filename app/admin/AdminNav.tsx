"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "현황판", keepInspection: true },
  { href: "/admin/issues", label: "문제 기기", keepInspection: true },
  { href: "/admin/settings", label: "설정", keepInspection: false },
];

/** 관리자 메뉴. 현황판↔문제 기기로 옮길 때 고른 회차를 유지한다. */
export default function AdminNav() {
  const pathname = usePathname();
  const inspection = useSearchParams().get("inspection");

  return (
    <nav className="flex gap-1">
      {ITEMS.map((it) => {
        const active = pathname === it.href;
        const href =
          it.keepInspection && inspection ? `${it.href}?inspection=${encodeURIComponent(inspection)}` : it.href;
        return (
          <Link
            key={it.href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium ${
              active ? "bg-slate-800 text-white" : "text-gray-800 active:bg-gray-100"
            }`}
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
