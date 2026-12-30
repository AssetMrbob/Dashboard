"use client";
import type { ComponentPropsWithRef } from "react";
import clsx from "clsx";
import { enterMengirim } from "@/components/spv3/mention-field";

/** Kolom catatan di atas karya: Enter mengirim, Shift+Enter pindah baris. Di layar sentuh Enter pindah baris. */
export function NoteField({ onSend, onCancel, className, ...rest }: Omit<ComponentPropsWithRef<"textarea">, "onKeyDown"> & { onSend: () => void; onCancel: (el: HTMLTextAreaElement) => void }) {
  return <textarea {...rest} rows={1}
    title="Enter untuk mengirim, Shift + Enter untuk baris baru"
    onKeyDown={(e) => {
      if (enterMengirim(e)) { e.preventDefault(); onSend(); }
      else if (e.key === "Escape") { e.preventDefault(); onCancel(e.currentTarget); }
    }}
    className={clsx("field-sizing-content max-h-32 min-h-7 resize-none overflow-y-auto !border-0 !bg-transparent py-1 text-xs leading-5 !text-white !shadow-none !outline-none placeholder:!text-gray-400 sm:text-sm sm:leading-5", className)} />;
}
