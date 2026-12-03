"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DateField } from "@/components/spv3/date-field";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import type { ContentItem } from "@/lib/content";
import type { ContentMetrics } from "@/lib/types";

type Draft = Record<"views" | "reach" | "likes" | "comments" | "shares" | "saves" | "watch_time_seconds" | "retention_rate_3s", string>;
const FIELDS: [keyof Draft, string][] = [["views", "Views"], ["reach", "Reach"], ["likes", "Likes"], ["comments", "Komentar"], ["shares", "Share"], ["saves", "Save"], ["watch_time_seconds", "Watch time (detik)"], ["retention_rate_3s", "Retensi 3 dtk (%)"]];
const num = (v: string) => v.trim() === "" ? 0 : Number(v.replace(",", "."));
const valid = (v: string) => v.trim() === "" || (/^\d+([.,]\d+)?$/.test(v.trim()));

/** Kelola metrik di V3 (pengganti Mode Klasik): follower manual dan metrik per konten. */
export function MetricsManager({ open, onOpenChange, platform, meId, items, metricsMap, onSaved }: {
  open: boolean; onOpenChange: (o: boolean) => void; platform: "instagram" | "tiktok"; meId: string; items: ContentItem[]; metricsMap: Map<string, ContentMetrics>; onSaved: () => void;
}) {
  const [tab, setTab] = useState<"follower" | "konten">("follower");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState(new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }));
  const [count, setCount] = useState("");
  const [net, setNet] = useState("");
  const [note, setNote] = useState("");
  const [item, setItem] = useState<ContentItem | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  async function saveFollower() {
    if (busy) return;
    if (!date) return setMsg("Tanggal wajib dipilih.");
    if (!/^\d+$/.test(count.trim()) || Number(count) <= 0) return setMsg("Jumlah follower harus angka lebih dari 0.");
    if (net.trim() && !/^-?\d+$/.test(net.trim())) return setMsg("Pertumbuhan bersih harus berupa angka bulat.");
    setBusy(true); setMsg("");
    const { error } = await createClient().from("follower_metrics").upsert(
      { platform, recorded_date: date, followers_count: Number(count), net_growth: Number(net || 0), catatan: note.trim() || "Dicatat manual", created_by: meId },
      { onConflict: "platform,recorded_date" });
    setBusy(false);
    if (error) return setMsg(`Gagal menyimpan. ${pesanError(error)}`);
    setMsg("Data follower tersimpan."); setCount(""); setNet(""); setNote(""); onSaved();
  }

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

  const tabCls = (on: boolean) => `s3-focus h-9 rounded-full px-4 text-[13px] font-semibold ${on ? "bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "text-[var(--s3-muted)]"}`;
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent open={open} title="Kelola metrik" size="lg">
      <div className="space-y-4">
        <div className="flex gap-2" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "follower"} className={tabCls(tab === "follower")} onClick={() => { setTab("follower"); setMsg(""); }}>Follower</button>
          <button type="button" role="tab" aria-selected={tab === "konten"} className={tabCls(tab === "konten")} onClick={() => { setTab("konten"); setMsg(""); }}>Metrik konten</button>
        </div>
        {tab === "follower" && <div className="space-y-3">
          <label className="block text-xs font-semibold">Tanggal<DateField value={date} onChange={setDate} ariaLabel="Tanggal follower" clearable={false} className="mt-1" /></label>
          <label className="block text-xs font-semibold">Jumlah follower<Input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} placeholder="Contoh: 12500" /></label>
          <label className="block text-xs font-semibold">Pertumbuhan bersih (opsional)<Input inputMode="numeric" value={net} onChange={(e) => setNet(e.target.value)} placeholder="Contoh: 120" /></label>
          <label className="block text-xs font-semibold">Catatan (opsional)<Input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></label>
          <Button size="sm" disabled={busy} onClick={() => void saveFollower()}>{busy ? "Menyimpan…" : "Simpan follower"}</Button>
        </div>}
        {tab === "konten" && (item && draft ? <div className="space-y-3">
          <p className="text-sm font-semibold">{item.title}</p>
          <div className="grid gap-2 sm:grid-cols-2">{FIELDS.map(([k, l]) => <label key={k} className="block text-xs font-semibold">{l}<Input inputMode="decimal" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} /></label>)}</div>
          <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void saveMetric()}>{busy ? "Menyimpan…" : "Simpan metrik"}</Button><Button size="sm" variant="secondary" onClick={() => { setItem(null); setDraft(null); setMsg(""); }}>Kembali</Button></div>
        </div> : <ul className="max-h-[50vh] space-y-1 overflow-auto">
          {items.length === 0 && <li className="text-xs text-[var(--s3-muted)]">Belum ada konten pada platform ini.</li>}
          {items.map((it) => <li key={it.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--s3-border)] px-3 py-2 text-[13px]"><span className="min-w-0 truncate">{it.title}</span><Button size="sm" variant="secondary" onClick={() => pick(it)}>{metricsMap.has(it.id) ? "Ubah metrik" : "Isi metrik"}</Button></li>)}
        </ul>)}
        {msg && <p role="status" className="text-xs text-[var(--s3-muted)]">{msg}</p>}
      </div>
    </DialogContent>
  </Dialog>;
}
