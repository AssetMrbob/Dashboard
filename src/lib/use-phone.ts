"use client";
import { useSyncExternalStore } from "react";

const PHONE_QUERY = "(max-width: 767.98px)";
function subscribe(cb: () => void) { const m = window.matchMedia(PHONE_QUERY); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); }

/** true di layar HP (< 768px). Saat render di server selalu false. */
export function usePhone() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE_QUERY).matches, () => false);
}
