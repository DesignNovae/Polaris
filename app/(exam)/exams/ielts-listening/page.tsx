import type { Metadata } from "next";
import { ExamPreflight } from "@/components/exams/ExamPreflight";
export const metadata: Metadata = { title: "IELTS Listening Practice" };
export default function Page() { return <ExamPreflight mode="ielts-listening" />; }
