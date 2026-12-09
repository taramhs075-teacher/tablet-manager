import type { Metadata } from "next";
import SubmitForm from "./SubmitForm";

export const metadata: Metadata = {
  title: "점검 제출 | 월간 태블릿 점검",
};

export default function SubmitPage() {
  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16 pt-6">
      <h1 className="mb-4 text-center text-2xl font-bold">월간 태블릿 점검 제출</h1>
      <SubmitForm />
    </main>
  );
}
