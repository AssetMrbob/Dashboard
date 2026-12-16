"use client";

import { useState, type ReactNode } from "react";

/**
 * HP: tabel .s3-stack di dalamnya hanya menampilkan `limit` baris pertama,
 * dengan tombol "Tampilkan lagi". Di layar lebar semua baris tetap tampil.
 */
export function PhoneMore({ rows, limit = 5, children }: { rows: number; limit?: number; children: ReactNode }) {
  const [shown, setShown] = useState(limit);
  return (
    <div data-phone-more={shown}>
      <style>{`@media (max-width: 767.98px){[data-phone-more="${shown}"] table.s3-stack > tbody > tr:nth-child(n+${shown + 1}){display:none}}`}</style>
      {children}
      {rows > shown && (
        <button type="button" onClick={() => setShown((n) => n + 10)} className="s3-focus mt-1 w-full cursor-pointer rounded-xl border border-[var(--s3-border)] py-2.5 text-[13px] font-semibold md:hidden">
          Tampilkan lagi · {rows - shown}
        </button>
      )}
    </div>
  );
}
