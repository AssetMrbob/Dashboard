import { isValidElement, type ReactNode } from "react";

/** Header halaman preview SPV V3: judul ringkas, tanggal opsional, indikator di luar teks judul. */
export function PageHeader({ title, date, indicator, action }: { title: string; date?: string; indicator?: ReactNode; action?: ReactNode }) {
  const label = isValidElement<{children?: ReactNode}>(indicator) && indicator.type === PreviewIndicator ? indicator.props.children : null;
  const hide = process.env.NODE_ENV === "production" && title !== "Trend Radar" && typeof label === "string" && /^(?:PREVIEW|PRATINJAU|OPERASIONAL|DATA AKTUAL|DATA CONTOH)/i.test(label);
  const visible = hide ? null : indicator;
  return <header className="flex flex-wrap items-center justify-between gap-3 px-1">
    <div className="min-w-0"><h1 className="m-0 text-[26px] font-bold tracking-[-0.02em] text-[var(--s3-text)]">{title}</h1>{date && <p className="m-0 mt-0.5 text-[13px] text-[var(--s3-muted)]">{date}</p>}</div>
    {(visible || action) && <div className="flex flex-wrap items-center gap-2">{visible}{action}</div>}
  </header>;
}

export function PreviewIndicator({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-[var(--s3-soft)] px-3 py-1.5 text-[12px] font-bold text-[var(--s3-action-text)]">{children}</span>;
}
