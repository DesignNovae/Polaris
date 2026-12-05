import type { Metadata } from "next";
import { ExamPreflight } from "@/components/exams/ExamPreflight";
export const metadata: Metadata = { title: "IELTS Academic Writing Practice" };
export default function Page() { return <ExamPreflight mode="ielts-writing" />; }
