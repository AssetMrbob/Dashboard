"use client";

import * as React from "react";

/** Tinggi area terlihat di ponsel, supaya composer tidak tertutup keyboard virtual. */
export function useVisibleViewport(active: boolean) {
  const [box, setBox] = React.useState<{ height: number; top: number } | null>(null);
  React.useEffect(() => {
    const vv = window.visualViewport; if (!active || !vv) return;
    const update = () => setBox(window.matchMedia("(max-width: 767px)").matches ? { height: vv.height, top: vv.offsetTop } : null);
    update(); vv.addEventListener("resize", update); vv.addEventListener("scroll", update);
    return () => { vv.removeEventListener("resize", update); vv.removeEventListener("scroll", update); };
  }, [active]);
  return box ? { height: box.height, top: box.top } : undefined;
}
