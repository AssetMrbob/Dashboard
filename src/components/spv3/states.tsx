import { AlertTriangle, Inbox } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

/** Keadaan bersama: memuat, kosong, gagal. */
export function LoadingState({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Memuat" className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}
    </div>
  );
}
export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="s3-nested flex flex-col items-center gap-2 px-6 py-10 text-center">
      <Inbox className="size-7 text-[var(--s3-muted)]" aria-hidden />
      <strong className="text-[15px]">{title}</strong>
      {body ? <p className="m-0 max-w-[360px] text-[13px] text-[var(--s3-muted)]">{body}</p> : null}
    </div>
  );
}
export function ErrorState({ title = "Data gagal dimuat", onRetry }: { title?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-[14px] border border-[var(--s3-border)] bg-[var(--s3-bad-soft)] px-6 py-8 text-center">
      <AlertTriangle className="size-6 text-[var(--s3-bad)]" aria-hidden />
      <strong className="text-[15px]">{title}</strong>
      {onRetry ? <Button variant="secondary" size="sm" onClick={onRetry}>Coba lagi</Button> : null}
    </div>
  );
}
