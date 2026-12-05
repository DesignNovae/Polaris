"use client";

/**
 * Which pages already show a language switch.
 *
 * The workspace top bar and the site navigation each have their own EN/বাংলা
 * control and register it here while mounted. The floating language dock only
 * appears on pages where nothing is registered, so a page never shows two
 * switches, and a page without either never shows none.
 */

import { useEffect, useSyncExternalStore } from "react";

let mounted = 0;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Call from a component that renders its own language switch. */
export function useRegisterLanguageControl() {
  useEffect(() => {
    mounted += 1;
    emit();
    return () => {
      mounted -= 1;
      emit();
    };
  }, []);
}

/** True while some mounted component shows a language switch. */
export function useHasLanguageControl(): boolean {
  return useSyncExternalStore(subscribe, () => mounted > 0, () => true);
}
