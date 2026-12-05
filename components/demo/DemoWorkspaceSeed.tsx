"use client";

import { useEffect, type ReactNode } from "react";
import { loadDemoRoadmap, roadmapStore, saveDemoRoadmap } from "@/lib/roadmap/store";
import { DEMO_ROADMAP_DOC } from "@/lib/demo/polaris";

export function DemoWorkspaceSeed({ children }: { children: ReactNode }) {
  useEffect(() => {
    // The theme is the ThemeProvider's job: it already opens the demo in dark
    // when no preference is saved. Forcing dark here overrode a visitor who
    // had chosen light, so every demo page load flipped them back to dark.
    document.documentElement.dataset.agentOpen = "true";
    try {
      localStorage.setItem("polaris.agentOpen", "true");
    } catch {}
    const saved = loadDemoRoadmap();
    const next = saved ?? structuredClone(DEMO_ROADMAP_DOC);
    if (!saved) saveDemoRoadmap(next);
    roadmapStore.setDoc(next);
  }, []);
  return children;
}

