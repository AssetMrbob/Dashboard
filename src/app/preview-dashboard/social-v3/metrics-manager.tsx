"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import type { ContentItem } from "@/lib/content";
import type { ContentMetrics } from "@/lib/types";

type Draft = Record<"views" | "reach" | "likes" | "comments" | "shares" | "saves" | "watch_time_seconds" | "retention_rate_3s", string>;
const FIELDS: [keyof Draft, string][] = [["views", "Views"], ["reach", "Reach"], ["likes", "Likes"], ["comments", "Komentar"], ["shares", "Share"], ["saves", "Save"], ["watch_time_seconds", "Watch time (detik)"], ["retention_rate_3s", "Retensi 3 dtk (%)"]];
const num = (v: string) => v.trim() === "" ? 0 : Number(v.replace(",", "."));
const valid = (v: string) => v.trim() === "" || (/^\d+([.,]\d+)?$/.test(v.trim()));

/** Kelola metrik di V3: metrik per konten. Follower manual diisi di Absen. */
export function MetricsManager({ open, onOpenChange, items, metricsMap, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; items: ContentItem[]; metricsMap: Map<string, ContentMetrics>; onSaved: () => void;
}) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [item, setItem] = useState<ContentItem | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  function pick(it: ContentItem) {
    const m = metricsMap.get(it.id);
    setItem(it); setMsg("");
    setDraft(Object.fromEntries(FIELDS.map(([k]) => [k, m ? String((m as unknown as Record<string, number>)[k] ?? 0) : "0"])) as Draft);
  }

  async function saveMetric() {
    if (!item || !draft || busy) return;
    const bad = FIELDS.find(([k]) => !valid(draft[k]));
    if (bad) return setMsg(`${bad[1]} harus berupa angka tidak negatif.`);
    setBusy(true); setMsg("");
    const n = (k: keyof Draft) => num(draft[k]);
    const { error } = await createClient().from("content_metrics").upsert({
      content_item_id: item.id, team_id: item.team_id,
      views: Math.round(n("views")), reach: Math.round(n("reach")), likes: Math.round(n("likes")), comments: Math.round(n("comments")),
      shares: Math.round(n("shares")), saves: Math.round(n("saves")), watch_time_seconds: Math.round(n("watch_time_seconds")), retention_rate_3s: n("retention_rate_3s"),
      sumber: metricsMap.get(item.id)?.sumber ?? "manual", fetched_at: new Date().toISOString(),
    }, { onConflict: "content_item_id" });
    setBusy(false);
    if (error) return setMsg(`Gagal menyimpan. ${pesanError(error)}`);
    setItem(null); setDraft(null); setMsg("Metrik konten tersimpan."); onSaved();
  }

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent open={open} title="Kelola metrik konten" size="lg">
      <div className="space-y-4">
        {item && draft ? <div className="space-y-3">
          <p className="text-sm font-semibold">{item.title}</p>
          <div className="grid gap-2 sm:grid-cols-2">{FIELDS.map(([k, l]) => <label key={k} className="block text-xs font-semibold">{l}<Input inputMode="decimal" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} /></label>)}</div>
          <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void saveMetric()}>{busy ? "Menyimpan…" : "Simpan metrik"}</Button><Button size="sm" variant="secondary" onClick={() => { setItem(null); setDraft(null); setMsg(""); }}>Kembali</Button></div>
        </div> : <ul className="max-h-[50vh] space-y-1 overflow-auto">
          {items.length === 0 && <li className="text-xs text-[var(--s3-muted)]">Belum ada konten pada platform ini.</li>}
          {items.map((it) => <li key={it.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--s3-border)] px-3 py-2 text-[13px]"><span className="min-w-0 truncate">{it.title}</span><Button size="sm" variant="secondary" onClick={() => pick(it)}>{metricsMap.has(it.id) ? "Ubah metrik" : "Isi metrik"}</Button></li>)}
        </ul>}
        {msg && <p role="status" className="text-xs text-[var(--s3-muted)]">{msg}</p>}
      </div>
    </DialogContent>
  </Dialog>;
}
