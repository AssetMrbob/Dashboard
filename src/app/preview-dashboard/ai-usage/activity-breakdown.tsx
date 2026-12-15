import { ChartNoAxesCombined, Users } from "lucide-react";
import type { ActivityBar, ActivitySummary } from "@/lib/ai/activity-breakdown";

const num=new Intl.NumberFormat("id-ID");
function ActivityPanel({title,rows,total,unavailable,kind}:{title:string;rows:ActivityBar[];total:number;unavailable:boolean;kind:"feature"|"user"}) {
  const Icon=kind==="feature"?ChartNoAxesCombined:Users;
  const max=Math.max(1,...rows.map(r=>r.total));
  return <section className="s3-surface min-w-0 space-y-4 p-4 sm:p-5">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-base font-semibold"><Icon size={17} aria-hidden className="shrink-0 text-[var(--s3-action-text)]"/>{title}</h2>
        <p className="mt-1 text-xs text-[var(--s3-muted)]">Aktivitas bulan ini · WIB</p>
      </div>
      <div className="shrink-0 text-right"><p className="s3-tnum text-xl font-semibold">{unavailable?"—":num.format(total)}</p><p className="text-xs text-[var(--s3-muted)]">aktivitas</p></div>
    </div>
    {unavailable?<p className="py-2 text-sm text-[var(--s3-muted)]">Log penggunaan belum tersedia.</p>:rows.length===0?<p className="py-2 text-sm text-[var(--s3-muted)]">Belum ada aktivitas bulan ini.</p>:<>
      <div className="space-y-4" aria-label={title}>
        {rows.map(row=><div key={row.id} className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words font-medium">{row.label}</span><strong className="s3-tnum shrink-0">{num.format(row.total)}</strong></div>
          <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--s3-track)]" role="img" aria-label={row.label+": "+num.format(row.requests)+" percobaan API, "+num.format(row.cache)+" cache"}>
            <span className="h-full bg-[var(--s3-brand)]" style={{width:row.requests/max*100+"%"}}/>
            <span className="h-full bg-[var(--s3-warn-fill)]" style={{width:row.cache/max*100+"%"}}/>
          </div>
          <p className="text-xs text-[var(--s3-muted)]">{num.format(row.requests)} API · {num.format(row.cache)} cache</p>
        </div>)}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--s3-line)] pt-3 text-xs text-[var(--s3-muted)]"><span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-sm bg-[var(--s3-brand)]"/>Percobaan API</span><span className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-sm bg-[var(--s3-warn-fill)]"/>Cache</span></div>
    </>}
  </section>;
}
export function ActivityBreakdown({activity}:{activity:ActivitySummary|null}) {
  return <div className="space-y-2">
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Penggunaan AI per fitur dan pengguna">
      <ActivityPanel title="Penggunaan per fitur" rows={activity?.features??[]} total={activity?.total??0} unavailable={!activity} kind="feature"/>
      <ActivityPanel title="Penggunaan per user" rows={activity?.users??[]} total={activity?.total??0} unavailable={!activity} kind="user"/>
    </div>
    <p className="px-1 text-xs text-[var(--s3-muted)]">Log internal dashboard: percobaan API (termasuk gagal/pending) + cache. Bukan request model atau biaya resmi OpenAI.</p>
  </div>;
}
