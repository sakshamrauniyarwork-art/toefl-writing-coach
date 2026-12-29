import type { Metadata } from "next";
import { ExamRunner } from "@/components/exam/ExamRunner";

export const metadata: Metadata = {
  title: "Exam in progress · TOEFL Writing Coach",
  description:
    "Timed 2026 TOEFL iBT practice exam: Reading, Listening, Writing, and Speaking sections with official-style timing and scoring.",
};

export default function ExamRunPage() {
  return <ExamRunner />;
}
