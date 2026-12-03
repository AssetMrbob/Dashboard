"use client";

import { ArrowLeft } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { dayLabel } from "./stats";
import { useDetail, type DetailRoute } from "./detail-context";
import { DisciplineDetail, OutputDetail, PendingDetail, PeriodTodoDetail, ReportsTodayDetail, TodayTodoDetail } from "./details/overview-details";
import { MemberDetail, TeamDetail } from "./details/people-details";
import { ActivityDetail, DayReportsDetail, ReportDetail } from "./details/report-details";
import { InsightDetail } from "./details/insight-detail";
import { useSpvData, type SpvDataContextValue } from "./data-context";
import { teamDetailMeta } from "@/lib/spv-team-summary";

function meta(r: DetailRoute, spv: SpvDataContextValue): { title: string; description: string; size?: "lg" | "xl" } {
  switch (r.kind) {
    case "today": return { title: "To-do hari ini", description: dayLabel(spv.today, { weekday: "long", day: "numeric", month: "long" }) };
    case "period": return { title: "To-do periode", description: spv.period ? `Periode ${dayLabel(spv.period.start_date, { day: "numeric", month: "short" })} – ${dayLabel(spv.period.end_date, { day: "numeric", month: "short", year: "numeric" })}` : "Periode berjalan" };
    case "discipline": return { title: "Disiplin laporan", description: "Laporan tepat waktu ÷ hari wajib lapor · batas 16:30 WIB" };
    case "output": return { title: "Komposisi output", description: "Output periode berjalan, status ACC dan QC" };
    case "pending": return { title: "Menunggu ACC", description: "To-do selesai yang perlu ditinjau", size: "lg" };
    case "reports-today": return { title: "Laporan hari ini", description: "Batas kirim 16:30 WIB", size: "lg" };
    case "team": return teamDetailMeta(r.id, spv);
    case "member": return { title: spv.members.find((m) => m.id === r.id)?.nickname ?? "Anggota", description: "Detail anggota" };
    case "activity": return { title: "Riwayat aktivitas", description: "Urut dari yang terbaru", size: "lg" };
    case "insight": { const i = spv.insights.find((x) => x.id === r.id); return { title: i?.title ?? "Insight", description: "Insight performa" }; }
    case "report": return { title: `Laporan ${spv.members.find((m) => m.id === r.userId)?.nickname ?? "Anggota"}`, description: dayLabel(r.date, { weekday: "long", day: "numeric", month: "long" }), size: "lg" };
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
  const m = cur ? meta(cur, spv) : { title: "", description: "" };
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
