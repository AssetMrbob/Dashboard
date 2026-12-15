"use client";
import {useEffect,useRef} from "react";
import {SYNC_EVENT,isSyncSignal,type SyncSignal} from "@/lib/dashboard-sync";

/** Read-only invalidation signals; actual rows must always be fetched under the current session. */
export function useDashboardSync(scopes: readonly SyncSignal[], callback: () => void, enabled = true) {
  const latest = useRef({scopes,callback});
  useEffect(() => { latest.current = {scopes,callback}; }, [scopes,callback]);
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (isSyncSignal(detail) && (detail === "all" || latest.current.scopes.includes(detail))) latest.current.callback();
    };
    window.addEventListener(SYNC_EVENT,listener);
    return () => window.removeEventListener(SYNC_EVENT,listener);
  }, [enabled]);
}
