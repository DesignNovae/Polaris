import type { Metadata } from "next";
import { ExamPreflight } from "@/components/exams/ExamPreflight";
export const metadata: Metadata = { title: "Full Adaptive SAT-Style Mock" };
export default function Page() { return <ExamPreflight mode="sat-full" />; }
