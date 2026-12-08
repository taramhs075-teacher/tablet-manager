import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "월간 태블릿 점검",
  description: "학급 태블릿 월간 점검·조치",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
