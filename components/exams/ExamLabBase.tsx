"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Where "back to the lab" points: the workspace for an account, the demo for
 * a demo visitor (who has no workspace to return to).
 */
const ExamLabBaseContext = createContext("/action-lab");

export function ExamLabBaseProvider({ base, children }: { base: string; children: ReactNode }) {
  return <ExamLabBaseContext.Provider value={base}>{children}</ExamLabBaseContext.Provider>;
}

export function useExamLabBase(): string {
  return useContext(ExamLabBaseContext);
}
