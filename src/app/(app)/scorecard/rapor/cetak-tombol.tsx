"use client";
import { Printer } from "lucide-react";

export function CetakTombol() {
  return (
    <button className="btn-outline h-10 px-4 text-sm print:hidden" onClick={() => window.print()}>
      <Printer className="size-4" />Cetak / Simpan PDF
    </button>
  );
}
