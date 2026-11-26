"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/page-header";
import { adsByAdvertiser, adsSummary, parseAdsCreativeCsv, selectMarketingAds, MARKETING_PRODUCTS, type AdsRow, type AdsSnapshot } from "@/lib/ads-creative";

const num = (n: number) => new Intl.NumberFormat("id-ID").format(n);
const idr = (n: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);
const pct = (n: number) => `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(n)}%`;

type SnapshotMeta = Omit<AdsSnapshot, "rows">;
export function CreativeDashboard({ snapshot, history, canImport }: { snapshot: AdsSnapshot | null; history: SnapshotMeta[]; canImport: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(20);
  const rows = useMemo(() => snapshot?.rows ?? [], [snapshot]);
  const summary = useMemo(() => adsSummary(rows), [rows]);
  const advertisers = useMemo(() => adsByAdvertiser(rows), [rows]);
  const missingOwner = useMemo(() => rows.filter((r) => !r.ADVERTISER.trim()).length, [rows]);
  const filtered = useMemo(() => {
    const q = search.toLocaleLowerCase("id-ID").trim();
    return rows.filter((r) => !q || [r.ADVERTISER, r.PRODUK, r["NAMA IKLAN"], r.CAMPAIGN, r.CREATOR, r.EDITOR]
      .some((s) => s.toLocaleLowerCase("id-ID").includes(q)))
      .sort((a, b) => (Number(b.SPEND) || 0) - (Number(a.SPEND) || 0));
  }, [rows, search]);

  async function importCsv(file: File) {
    setBusy(true); setMessage("");
    try {
      if (file.size > 5_000_000) throw new Error("CSV terlalu besar (maksimal 5 MB).");
      const { start, end, rows } = parseAdsCreativeCsv(await file.text());
      const imported = selectMarketingAds(rows);
      if (!imported.length) throw new Error("CSV tidak berisi produk yang dipilih untuk Marketing.");
      const { data, error } = await createClient().rpc("ingest_ads_creative", { p_start: start, p_end: end, p_rows: imported });
      if (error) throw error;
      setMessage(`${num(Number(data) || imported.length)} iklan dari ${num(rows.length)} baris CSV tersimpan untuk ${start} – ${end}.`);
      router.refresh();
    } catch (e) { setMessage(e instanceof Error ? e.message : "Impor gagal."); }
    finally { setBusy(false); }
  }

  return <div className="max-w-6xl mx-auto">
    <PageHeader title="Performa Creative" eyebrow="Marketing" subtitle="Performa iklan dari tab Creative Marketing Suite Mr.BOB." />
    {canImport && <section className="card p-5 mb-5">
      <h2 className="font-bold text-main">Impor Creative</h2>
      <p className="text-sm text-muted mt-1">Di Marketing Suite, pilih periode pada tab Creative lalu klik Export CSV. Unggah CSV di sini. Data yang disimpan: produk {MARKETING_PRODUCTS.join(", ")} serta semua iklan advertiser Ryant. Setiap impor menjadi catatan baru, termasuk saat periode yang sama diimpor ulang.</p>
      <label className="mt-3 inline-flex cursor-pointer items-center rounded-xl bg-kobalt px-4 py-2 text-sm font-bold text-white dark:text-black">
        {busy ? "Menyimpan…" : "Pilih CSV Creative"}
        <input type="file" accept=".csv,text/csv" disabled={busy} className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) void importCsv(file); e.target.value = ""; }} />
      </label>
      {message && <p role="status" className="text-sm mt-2">{message}</p>}
    </section>}
    {snapshot ? <>
      <p className="text-xs text-muted mb-3">Periode {snapshot.period_start} – {snapshot.period_end} · Diimpor {new Date(snapshot.imported_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB. Angka adalah total periode ini, bukan lifetime.</p>
      {history.length > 1 && <section className="card p-4 mb-5"><h2 className="font-bold text-sm mb-2">Riwayat pengambilan</h2><div className="flex gap-2 overflow-x-auto pb-1">{history.map((item) => <Link key={item.id} href={`/performa/creative?s=${item.id}`} aria-current={item.id === snapshot.id ? "page" : undefined} className={`shrink-0 rounded-xl border px-3 py-2 text-xs ${item.id === snapshot.id ? "border-kobalt bg-kobalt-soft text-kobalt font-bold" : "border-line text-muted"}`}><span className="block">{item.period_start} – {item.period_end}</span><span className="block">{new Date(item.imported_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</span></Link>)}</div></section>}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <Stat label="Iklan" value={num(summary.ads)} />
        <Stat label="Link konten unik" value={num(summary.links)} />
        <Stat label="Spend" value={idr(summary.spend)} />
        <Stat label="Impression" value={num(summary.impressions)} />
        <Stat label="CTR" value={pct(summary.ctr)} />
        <Stat label="Klik link" value={num(summary.clicks)} />
        <Stat label="Lead" value={num(summary.leads)} />
        <Stat label="CPL" value={summary.cpl === null ? "–" : idr(summary.cpl)} />
      </div>
      <section className="card p-5 mb-5">
        <h2 className="font-bold text-main mb-1">Per advertiser</h2>
        <p className="text-xs text-muted mb-4">Winning mengikuti kolom Keterangan dari Marketing Suite. Satu konten dapat dipakai oleh beberapa iklan.</p>
        {missingOwner > 0 && <p className="rounded-xl bg-kunyit-soft px-3 py-2 text-xs text-kunyit-text mb-3">{num(missingOwner)} iklan belum punya advertiser. Penilaian per anggota baru lengkap setelah datanya diisi di Marketing Suite.</p>}
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3">Advertiser</th><th className="py-2 pr-3 text-right">Iklan</th><th className="py-2 pr-3 text-right">Winning</th><th className="py-2 pr-3 text-right">Spend</th><th className="py-2 pr-3 text-right">Impression</th><th className="py-2 pr-3 text-right">CTR</th><th className="py-2 pr-3 text-right">Lead</th><th className="py-2 text-right">CPL</th></tr></thead><tbody>
          {advertisers.map((a) => <tr key={a.name} className="border-b border-line/70 last:border-0"><th scope="row" className="py-3 pr-3 text-left font-semibold text-main">{a.name}</th><td className="py-3 pr-3 text-right">{num(a.ads)}</td><td className="py-3 pr-3 text-right">{num(a.winning)}</td><td className="py-3 pr-3 text-right">{idr(a.spend)}</td><td className="py-3 pr-3 text-right">{num(a.impressions)}</td><td className="py-3 pr-3 text-right">{pct(a.ctr)}</td><td className="py-3 pr-3 text-right">{num(a.leads)}</td><td className="py-3 text-right">{a.cpl === null ? "–" : idr(a.cpl)}</td></tr>)}
        </tbody></table></div>
      </section>
      <section className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h2 className="font-bold text-main">Iklan berdasarkan spend</h2><p className="text-xs text-muted">{num(filtered.length)} iklan · Post yang sama bisa dipakai beberapa iklan.</p></div>
          <input aria-label="Cari iklan Creative" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(20); }} placeholder="Cari iklan, produk, creator…" className="rounded-xl border border-line bg-surface px-3 py-2 text-sm min-w-64" />
        </div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-line text-left text-xs text-muted"><th className="py-2 pr-3">Iklan / produk</th><th className="py-2 pr-3">Advertiser</th><th className="py-2 pr-3 text-right">Spend</th><th className="py-2 pr-3 text-right">Impression</th><th className="py-2 pr-3 text-right">CTR</th><th className="py-2 pr-3 text-right">Lead</th><th className="py-2 text-right">CPL</th></tr></thead>
          <tbody>{filtered.slice(0, limit).map((r, i) => <CreativeRow key={`${i}-${r["NAMA IKLAN"]}`} row={r} />)}</tbody></table></div>
        {filtered.length > limit && <button type="button" onClick={() => setLimit((n) => Math.min(n + 100, filtered.length))} className="btn-ghost mt-3 text-sm">Tampilkan 100 lagi</button>}
      </section>
    </> : <section className="card p-6 text-sm text-muted">Belum ada data Creative. {canImport ? "Impor CSV pertama untuk mulai melihat performa." : "Minta leader Marketing mengimpor CSV Creative."}</section>}
  </div>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="card p-4"><p className="text-xs text-muted">{label}</p><p className="font-black text-lg text-main mt-1 tabular-nums">{value}</p></div>;
}

function CreativeRow({ row: r }: { row: AdsRow }) {
  return <tr className="border-b border-line/70 last:border-0"><td className="py-3 pr-3 min-w-56"><p className="font-semibold text-main max-w-80 truncate" title={r["NAMA IKLAN"]}>{r["NAMA IKLAN"] || "Tanpa nama"}</p><p className="text-xs text-muted">{r.PRODUK || "–"} · {r["FORMAT KONTEN"] || "–"} · {r.STATUS || "–"}</p>{r["LINK KONTEN"].startsWith("https://") && <a href={r["LINK KONTEN"]} target="_blank" rel="noopener noreferrer" className="text-xs text-kobalt font-semibold">Lihat konten ↗</a>}</td><td className="py-3 pr-3">{r.ADVERTISER || "–"}</td><td className="py-3 pr-3 text-right tabular-nums">{idr(Number(r.SPEND) || 0)}</td><td className="py-3 pr-3 text-right tabular-nums">{num(Number(r.IMPRESSION) || 0)}</td><td className="py-3 pr-3 text-right tabular-nums">{r["CTR %"] || "0"}%</td><td className="py-3 pr-3 text-right tabular-nums">{num(Number(r.LEADS) || 0)}</td><td className="py-3 text-right tabular-nums">{r.CPL ? idr(Number(r.CPL)) : "–"}</td></tr>;
}
