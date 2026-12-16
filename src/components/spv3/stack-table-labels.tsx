"use client";

import { useEffect } from "react";
import "./stack-table.css";

/** Mengisi data-label tiap sel tabel .s3-stack dari judul kolomnya, supaya di HP tiap nilai tetap berlabel. */
export function StackTableLabels() {
  useEffect(() => {
    let raf = 0;
    const run = () => {
      raf = 0;
      document.querySelectorAll<HTMLTableElement>("table.s3-stack").forEach((table) => {
        const labels: string[] = [];
        table.querySelectorAll<HTMLTableCellElement>("thead tr:last-child > th").forEach((th) => {
          for (let i = 0; i < (th.colSpan || 1); i++) labels.push((th.textContent ?? "").trim());
        });
        table.querySelectorAll<HTMLTableRowElement>("tbody > tr, tfoot > tr").forEach((tr) => {
          let col = 0;
          for (const cell of Array.from(tr.cells)) {
            const label = labels[col];
            if (label && cell.getAttribute("data-label") !== label) cell.setAttribute("data-label", label);
            col += cell.colSpan || 1;
          }
        });
      });
    };
    run();
    const observer = new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(run); });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { observer.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return null;
}
