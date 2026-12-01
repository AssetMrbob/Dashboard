"use client";

import { ArrowLeft } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MEMBERS, TODAY } from "./fixtures";
import { TEAM_SUMMARY, dayLabel } from "./stats";
import { INSIGHTS } from "./insights";
import { useDetail, type DetailRoute } from "./detail-context";
import { DisciplineDetail, OutputDetail, PendingDetail, PeriodTodoDetail, ReportsTodayDetail, TodayTodoDetail } from "./details/overview-details";
import { MemberDetail, TeamDetail } from "./details/people-details";
import { ActivityDetail, DayReportsDetail, ReportDetail } from "./details/report-details";
import { InsightDetail } from "./details/insight-detail";
import { useSpvData } from "./data-context";
import type { Profile } from "@/lib/types";

const nick = (id: string) => MEMBERS.find((m) => m.id === id)?.nickname ?? "";

function meta(r: DetailRoute, members: Profile[]): { title: string; description: string; size?: "lg" | "xl" } {
  switch (r.kind) {
    case "today": return { title: "To-do hari ini", description: dayLabel(TODAY, { weekday: "long", day: "numeric", month: "long" }) };
    case "period": return { title: "To-do periode", description: "Periode 10 Nov – 7 Des 2026" };
    case "discipline": return { title: "Disiplin laporan", description: "Laporan tepat waktu ÷ hari wajib lapor · batas 16:30 WIB" };
    case "output": return { title: "Komposisi output", description: "Output periode berjalan, status ACC dan QC" };
    case "pending": return { title: "Menunggu ACC", description: "To-do selesai yang perlu ditinjau", size: "lg" };
    case "reports-today": return { title: "Laporan hari ini", description: "Batas kirim 16:30 WIB", size: "lg" };
    case "team": { const t = TEAM_SUMMARY.find((x) => x.team.id === r.id)!; return { title: `Tim ${t.team.name}`, description: `${t.members} anggota · periode berjalan` }; }
    case "member": return { title: nick(r.id), description: "Detail anggota" };
    case "activity": return { title: "Riwayat aktivitas", description: "Urut dari yang terbaru", size: "lg" };
    case "insight": { const i = INSIGHTS.find((x) => x.id === r.id)!; return { title: i.title, description: "Insight performa" }; }
    case "report": return { title: `Laporan ${members.find((m) => m.id === r.userId)?.nickname ?? nick(r.userId)}`, description: dayLabel(r.date, { weekday: "long", day: "numeric", month: "long" }), size: "lg" };
    case "day": return { title: `Laporan tim · ${dayLabel(r.date, { weekday: "long", day: "numeric", month: "long" })}`, description: "Klik baris untuk membuka laporan", size: "lg" };
  }
}

function Body({ r }: { r: DetailRoute }) {
  switch (r.kind) {
    case "today": return <TodayTodoDetail />;
    case "period": return <PeriodTodoDetail />;
    case "discipline": return <DisciplineDetail />;
    case "output": return <OutputDetail focus={r.focus} />;
    case "pending": return <PendingDetail />;
    case "reports-today": return <ReportsTodayDetail />;
    case "team": return <TeamDetail id={r.id} />;
    case "member": return <MemberDetail id={r.id} tab={r.tab} />;
    case "activity": return <ActivityDetail />;
    case "insight": return <InsightDetail id={r.id} />;
    case "report": return <ReportDetail userId={r.userId} date={r.date} />;
    case "day": return <DayReportsDetail date={r.date} />;
  }
}

/** Satu modal analitis untuk semua detail. Membuka detail lain dari dalam modal = tumpukan; tombol Kembali. */
export function DetailHost() {
  const { stack, back, close, returnFocus } = useDetail();
  const spv = useSpvData();
  const cur = stack[stack.length - 1];
  const m = cur ? meta(cur, spv.members) : { title: "", description: "" };
  return (
    <Dialog open={!!cur} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent onCloseAutoFocus={returnFocus} open={!!cur} size={m.size ?? "xl"} title={m.title} description={m.description}>
        {stack.length > 1 ? (
          <Button variant="ghost" size="sm" className="-ml-2 mb-3" onClick={back}><ArrowLeft className="size-4" aria-hidden />Kembali</Button>
        ) : null}
        {cur ? <Body key={stack.length + JSON.stringify(cur)} r={cur} /> : null}
      </DialogContent>
    </Dialog>
  );
}
