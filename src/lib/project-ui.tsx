import type { ApprovalStatus } from "@/lib/types";
import { diffDays, formatDate } from "@/lib/date";
import { Pill } from "@/components/avatar";

export function ApprovalPill({ approval }: { approval: ApprovalStatus }) {
  if (approval === "tidak_perlu") return null;
  if (approval === "menunggu") return <Pill tone="warn">Menunggu ACC</Pill>;
  if (approval === "disetujui") return <Pill tone="good">Disetujui</Pill>;
  return <Pill tone="bad">Ditolak</Pill>;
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
