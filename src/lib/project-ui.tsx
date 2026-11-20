import clsx from "clsx";
import type { ApprovalStatus, ProjectKind } from "@/lib/types";
import { KIND_LABEL } from "@/lib/types";
import { diffDays, formatDate } from "@/lib/date";
import { Pill } from "@/components/avatar";

export function KindPill({ kind }: { kind: ProjectKind }) {
  return (
    <span className={clsx("inline-flex items-center h-6 px-2 rounded-full text-xs font-semibold",
      kind === "campaign" ? "bg-kobalt text-white dark:text-black" : kind === "ide" ? "bg-kobalt-soft text-kobalt" : "bg-sunken text-muted border border-line")}>
      {KIND_LABEL[kind]}
    </span>
  );
}

export function ApprovalPill({ approval }: { approval: ApprovalStatus }) {
  if (approval === "tidak_perlu") return null;
  if (approval === "menunggu") return <Pill tone="warn">Menunggu ACC</Pill>;
  if (approval === "disetujui") return <Pill tone="good">Disetujui</Pill>;
  return <Pill tone="bad">Ditolak</Pill>;
}

/** Hitung mundur deadline: abu (jauh), kuning (≤ 2 hari), merah (lewat). */
export function DeadlinePill({ deadline, today, done }: { deadline: string | null; today: string; done: boolean }) {
  if (!deadline) return null;
  const d = diffDays(today, deadline);
  if (done) return <Pill dot={false}>Deadline {formatDate(deadline)}</Pill>;
  if (d < 0) return <Pill tone="bad">Lewat {-d} hari</Pill>;
  if (d === 0) return <Pill tone="warn">Hari ini</Pill>;
  if (d <= 2) return <Pill tone="warn">{d} hari lagi</Pill>;
  return <Pill dot={false}>{d} hari lagi</Pill>;
}

export function countdownText(deadline: string | null, today: string, done: boolean) {
  if (!deadline) return "Belum ada deadline";
  const d = diffDays(today, deadline);
  const date = formatDate(deadline, { weekday: "long", day: "numeric", month: "long" });
  if (done) return `Deadline ${date}`;
  if (d < 0) return `${date}, sudah lewat ${-d} hari`;
  if (d === 0) return `${date}, hari ini`;
  return `${date}, ${d} hari lagi`;
}
