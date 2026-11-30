"use client";

import * as React from "react";

/** Semua jenis detail yang bisa dibuka dari dashboard. */
export type DetailRoute =
  | { kind: "today" } | { kind: "period" } | { kind: "discipline" } | { kind: "output"; focus?: string }
  | { kind: "pending" } | { kind: "reports-today" } | { kind: "team"; id: string } | { kind: "member"; id: string; tab?: string }
  | { kind: "activity" } | { kind: "insight"; id: string } | { kind: "report"; userId: string; date: string } | { kind: "day"; date: string };

type Ctx = { stack: DetailRoute[]; open: (r: DetailRoute) => void; back: () => void; close: () => void; returnFocus: () => void };
const DetailContext = React.createContext<Ctx | null>(null);

export function DetailProvider({ children }: { children: React.ReactNode }) {
  const [stack, setStack] = React.useState<DetailRoute[]>([]);
  const origin = React.useRef<HTMLElement | null>(null);
  const value = React.useMemo<Ctx>(() => ({
    stack,
    open: (r) => {
      if (!stack.length && document.activeElement instanceof HTMLElement) origin.current = document.activeElement;
      setStack((s) => [...s, r]);
    },
    returnFocus: () => { origin.current?.focus(); origin.current = null; },
    back: () => setStack((s) => s.slice(0, -1)),
    close: () => setStack([]),
  }), [stack]);
  return <DetailContext.Provider value={value}>{children}</DetailContext.Provider>;
}

export function useDetail() {
  const c = React.useContext(DetailContext);
  if (!c) throw new Error("useDetail harus di dalam <DetailProvider>");
  return c;
}
