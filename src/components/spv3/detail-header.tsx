import type { ComponentType, ReactNode } from "react";

type DetailIcon = ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;

/** Shared Project/Request and standalone ad-script detail header. Slots keep real domain data separate. */
export function DetailSummary({ children }: { children: ReactNode }) {
  return <div className="mt-5 grid grid-cols-2 gap-x-6 text-[14px]">{children}</div>;
}

export function DetailSummaryField({ icon: Icon, label, children }: { icon: DetailIcon; label: string; children: ReactNode }) {
  return <div className="min-w-0"><p className="flex items-center gap-2 text-[14px] font-semibold text-[var(--s3-muted)]"><Icon className="size-4 shrink-0" aria-hidden />{label}</p><div className="mt-1 min-h-8">{children}</div></div>;
}

export function DetailProperties({ children }: { children: ReactNode }) {
  return <><h2 className="mb-1 mt-8 text-[14px] font-semibold text-[var(--s3-muted)]">Properties</h2><dl className="space-y-0.5 text-[14px]">{children}</dl></>;
}

export function DetailPropertyRow({ icon: Icon, label, children }: { icon: DetailIcon; label: string; children: ReactNode }) {
  return <div className="grid min-h-9 min-w-0 grid-cols-[122px_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[155px_minmax(0,1fr)]">
    <dt className="flex min-h-9 min-w-0 items-center gap-2.5 text-[var(--s3-muted)]"><Icon className="size-4 shrink-0" strokeWidth={1.9} />{label}</dt>
    <dd className="m-0 flex min-h-9 min-w-0 items-center break-words text-[var(--s3-text)]">{children}</dd></div>;
}
