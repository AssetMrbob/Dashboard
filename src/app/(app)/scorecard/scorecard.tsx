"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import { BadgeCheck, CheckCircle2, CircleDashed, Clock, ExternalLink, FileText, Gauge, Layers, Pencil, Sparkles, X, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { KpiIndicator, KpiRealisasi, KpiStatus, Period, Profile, Team } from "@/lib/types";
import { formatDate } from "@/lib/date";
import type { Usulan } from "@/lib/kpi-otomatis";
import { grade, skorAkhir, skorIndikator, skorKpi } from "@/lib/skor";
import { pesanError } from "@/lib/errors";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";

const fmt = (n: number, d = 1) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);
const periodLabel = (p: Period) =>
  `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}${p.status === "berjalan" ? " · berjalan" : p.status === "arsip" ? " · arsip" : ""}`;

type Tahap = "kosong" | KpiStatus;
const TAHAP: Record<Tahap, { label: string; warna: string; Icon: typeof Clock }> = {
  kosong: { label: "Belum diisi", warna: "var(--muted)", Icon: CircleDashed },
  draft: { label: "Draft", warna: "var(--muted)", Icon: CircleDashed },
  diajukan: { label: "Menunggu validasi", warna: "var(--lb-mid)", Icon: Clock },
  valid: { label: "Valid", warna: "var(--lb-ok)", Icon: CheckCircle2 },
  ditolak: { label: "Ditolak", warna: "var(--lb-bad)", Icon: XCircle },
};
const SUMBER: Record<string, string> = { otomatis: "Otomatis", semi_otomatis: "Semi-otomatis", manual: "Manual", dikosongkan: "Dikosongkan" };
/** Warna skor satu indikator: dekat target hijau, setengah jalan oranye, jauh merah. */
const warnaSkor = (skor: number | null) => (skor === null ? "var(--muted)" : skor >= 90 ? "var(--lb-ok)" : skor >= 60 ? "var(--lb-mid)" : "var(--lb-bad)");
const warnaTotal = (skor: number) => { const g = grade(skor); return g === "A" || g === "B" ? "var(--lb-ok)" : g === "C" ? "var(--lb-mid)" : skor > 0 ? "var(--lb-bad)" : "var(--muted)"; };

type Draft = { nilai: string; bukti: string; catatan: string };
type Saring = "semua" | "perlu" | "menunggu" | "valid";

export function Scorecard({ me, members, teams, user, periods, period, indicators, realisasi, usulan, bisaValidasi }: {
  me: Profile; members: Profile[]; teams: Team[]; user: Profile; periods: Period[]; period: Period | null;
  indicators: KpiIndicator[]; realisasi: KpiRealisasi[]; usulan: Record<string, Usulan>; bisaValidasi: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [saring, setSaring] = useState<Saring>("semua");
  const [buka, setBuka] = useState<string | null>(null);
  const [alasan, setAlasan] = useState<Record<string, string>>({});
  const byInd = useMemo(() => new Map(realisasi.map((r) => [r.indicator_id, r])), [realisasi]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  const bisaIsi = user.id === me.id || me.role === "super_admin" || (me.role === "leader" && user.team_id === me.team_id);
  const nav = (u: string, p: string) => startTransition(() => router.push(`/scorecard?u=${u}&p=${p}`));
  const draftOf = (i: KpiIndicator): Draft => {
    const r = byInd.get(i.id);
    return drafts[i.id] ?? { nilai: r ? String(r.nilai) : usulan[i.id] ? String(usulan[i.id].nilai) : "", bukti: r?.bukti_url ?? "", catatan: r?.catatan ?? "" };
  };
  const setDraft = (id: string, c: Partial<Draft>, base: Draft) => setDrafts((d) => ({ ...d, [id]: { ...base, ...c } }));

  const rows = indicators.map((i) => {
    const r = byInd.get(i.id);
    const ind = { weight: Number(i.weight), target: Number(i.target), direction: i.direction, realisasi: r ? Number(r.nilai) : null };
    const tahap: Tahap = r ? r.status : "kosong";
    return { i, r, tahap, ind, skor: skorIndikator(ind), akhir: skorAkhir(ind) };
  });
  const total = skorKpi(rows.map((x) => x.ind));
  const g = grade(total);
  const hitung = {
    semua: rows.length,
    perlu: rows.filter((x) => x.tahap === "kosong" || x.tahap === "draft" || x.tahap === "ditolak").length,
    menunggu: rows.filter((x) => x.tahap === "diajukan").length,
    valid: rows.filter((x) => x.tahap === "valid").length,
  };
  const tampil = rows.filter((x) => saring === "semua" || (saring === "perlu" ? ["kosong", "draft", "ditolak"].includes(x.tahap) : saring === "menunggu" ? x.tahap === "diajukan" : x.tahap === "valid"));
  const totalBobot = indicators.reduce((s, i) => s + Number(i.weight), 0);

  async function simpan(i: KpiIndicator) {
    const d = draftOf(i);
    const nilai = Number(d.nilai.replace(",", "."));
    if (d.nilai.trim() === "" || !Number.isFinite(nilai) || nilai < 0) return setMsg("Isi realisasi dengan angka 0 atau lebih.");
    if (d.bukti.trim() && !/^https?:\/\/\S+$/i.test(d.bukti.trim())) return setMsg("Link bukti harus diawali http:// atau https://");
    setMsg(""); setBusy(i.id);
    const row = { indicator_id: i.id, nilai, bukti_url: d.bukti.trim() || null, catatan: d.catatan.trim(), status: "diajukan" as const };
    const { error } = await supabase.from("kpi_realisasi").upsert(row, { onConflict: "indicator_id" });
    setBusy(null);
    if (error) return setMsg(`Realisasi belum tersimpan. ${pesanError(error)}`);
    setDrafts((x) => { const n = { ...x }; delete n[i.id]; return n; });
    setBuka(null);
    startTransition(() => router.refresh());
  }

  async function validasi(r: KpiRealisasi, status: "valid" | "ditolak") {
    const catatan = (alasan[r.id] ?? "").trim();
    if (status === "ditolak" && !catatan) return setMsg("Tulis alasan penolakan dulu.");
    setMsg(""); setBusy(r.indicator_id);
    const { error } = await supabase.from("kpi_realisasi").update({ status, catatan_validasi: catatan }).eq("id", r.id);
    setBusy(null);
    if (error) return setMsg(`Validasi belum tersimpan. ${pesanError(error)}`);
    startTransition(() => router.refresh());
  }

  const grouped = teams.map((t) => ({ team: t, people: members.filter((m) => m.team_id === t.id) })).filter((x) => x.people.length);
  const noTeam = members.filter((m) => !m.team_id);
  const pilihan: { id: Saring; label: string }[] = [
    { id: "semua", label: "Semua" }, { id: "perlu", label: "Perlu diisi" }, { id: "menunggu", label: "Menunggu validasi" }, { id: "valid", label: "Valid" },
  ];

  return (
    <div className="kpi-theme">
      <PageHeader title="KPI Scorecard" subtitle="Isi realisasi, pantau skor, dan lihat status validasi per indikator." action={
        <>
          {members.length > 1 && (
            <select className="input w-auto glass glass-strong" value={user.id} aria-label="Anggota" onChange={(e) => nav(e.target.value, period?.id ?? "")}>
              {noTeam.map((m) => <option key={m.id} value={m.id}>{m.nickname}{m.id === me.id ? " (saya)" : ""}</option>)}
              {grouped.map((x) => (
                <optgroup key={x.team.id} label={x.team.name}>
                  {x.people.map((m) => <option key={m.id} value={m.id}>{m.nickname}{m.id === me.id ? " (saya)" : ""}</option>)}
                </optgroup>
              ))}
            </select>
          )}
          <select className="input w-auto glass glass-strong" value={period?.id ?? ""} aria-label="Periode" onChange={(e) => nav(user.id, e.target.value)}>
            {periods.map((p) => <option key={p.id} value={p.id}>{periodLabel(p)}</option>)}
          </select>
          {period && <Link className="btn-outline h-10 px-3 text-sm glass glass-strong" href={`/scorecard/rapor?u=${user.id}&p=${period.id}`}><FileText className="size-4" />Rapor</Link>}
        </>
      } />

      {/* 1. RINGKASAN: skor besar di kiri, tiga angka pendukung di kanan */}
      <section aria-label="Ringkasan skor" className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,2fr)] mb-6">
        <div className="glass p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Skor KPI {user.nickname}</div>
              <div className="kpi-big mt-3 text-[56px]" style={{ color: warnaTotal(total) }}>{fmt(total)}</div>
            </div>
            <span className="rounded-full px-3 py-1 text-xs font-extrabold" style={{ background: "var(--sunken)", color: warnaTotal(total) }}>{g ? `Grade ${g}` : "Belum ada grade"}</span>
          </div>
          <div className="relative mt-5 h-2 rounded-full bg-sunken" role="presentation">
            <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, total))}%`, background: warnaTotal(total) }} />
            {[70, 82, 93].map((t) => <span key={t} className="absolute top-0 h-2 w-px bg-[var(--border-control)]" style={{ left: `${t}%` }} aria-hidden />)}
          </div>
          <div className="relative mt-1 h-4 text-[10px] text-muted" aria-hidden>
            {[["C", 70], ["B", 82], ["A", 93]].map(([l, t]) => <span key={l} className="absolute -translate-x-1/2" style={{ left: `${t}%` }}>{l} {t}</span>)}
          </div>
        </div>
        <ul className="grid grid-cols-3 gap-3">
          {[
            { Icon: Layers, label: "Terisi", nilai: `${rows.filter((x) => x.r).length}/${rows.length}`, sub: "Kosong dihitung 0", warna: "var(--lb-mid)" },
            { Icon: BadgeCheck, label: "Valid", nilai: `${hitung.valid}/${rows.length}`, sub: hitung.menunggu ? `${hitung.menunggu} menunggu` : "Tidak ada antrean", warna: "var(--lb-ok)" },
            { Icon: Gauge, label: "Total bobot", nilai: `${fmt(totalBobot, 2)}%`, sub: totalBobot === 100 ? "Sesuai" : "Seharusnya 100%", warna: totalBobot === 100 ? "var(--lb-info)" : "var(--lb-bad)" },
          ].map((t) => (
            <li key={t.label} className="glass p-4 min-w-0">
              <div className="lb-stat-bar" style={{ background: t.warna }} aria-hidden />
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted"><t.Icon className="size-3.5" aria-hidden />{t.label}</div>
              <div className="kpi-big mt-2 text-[28px]">{t.nilai}</div>
              <div className="mt-1.5 text-xs text-muted">{t.sub}</div>
            </li>
          ))}
        </ul>
      </section>

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-3" />

      {/* 2. DAFTAR INDIKATOR: saringan di atas, satu kartu per indikator */}
      <section aria-label="Indikator" className={clsx("transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="lb-title !mb-0">Indikator {user.nickname}<span className="text-muted font-normal text-xs ml-1">· {user.job_title}</span></h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Saring indikator">
            {pilihan.map((p) => (
              <button key={p.id} type="button" className="kpi-chip" aria-pressed={saring === p.id} onClick={() => setSaring(p.id)}>
                {p.label}<span className="n">{hitung[p.id]}</span>
              </button>
            ))}
          </div>
        </div>

        {indicators.length === 0 ? (
          <div className="glass text-center py-14 px-4 text-sm text-muted">Belum ada target KPI untuk periode ini. Isi dulu di halaman Target KPI.</div>
        ) : tampil.length === 0 ? (
          <div className="glass text-center py-10 px-4 text-sm text-muted">Tidak ada indikator di saringan ini.</div>
        ) : (
          <ol className="space-y-3">
            {tampil.map(({ i, r, tahap, skor, akhir }) => {
              const d = draftOf(i);
              const locked = r?.status === "valid" && !bisaValidasi;
              const terbuka = buka === i.id;
              const T = TAHAP[tahap];
              const u = usulan[i.id];
              return (
                <li key={i.id} className="glass kpi-card" data-status={tahap}>
                  {/* baris 1: nama + status */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[15px] leading-snug">{i.name}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        <span>Bobot {fmt(Number(i.weight), 2)}%</span>
                        <span>{i.direction === "min" ? "Makin kecil makin baik" : "Makin besar makin baik"}</span>
                        <span className="chip">{SUMBER[i.source] ?? i.source}</span>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 h-7 text-xs font-bold whitespace-nowrap" style={{ background: "var(--sunken)", color: T.warna }}>
                      <T.Icon className="size-3.5" aria-hidden />{T.label}
                    </span>
                  </div>

                  {/* baris 2: tiga angka */}
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="kpi-metric"><div className="l">Target</div><div className="v">{fmt(Number(i.target), 2)}{i.unit === "%" ? "%" : ""}</div></div>
                    <div className="kpi-metric"><div className="l">Realisasi</div><div className="v">{r ? fmt(Number(r.nilai), 2) : "–"}</div></div>
                    <div className="kpi-metric"><div className="l">Skor akhir</div><div className="v" style={{ color: warnaSkor(skor) }}>{fmt(akhir, 2)}</div></div>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-1.5 flex-1 rounded-full bg-sunken overflow-hidden" role="presentation">
                      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, skor ?? 0))}%`, background: warnaSkor(skor) }} />
                    </div>
                    <span className="text-xs font-bold tabular-nums w-24 text-right" style={{ color: warnaSkor(skor) }}>{skor === null ? "Skor –" : `Skor ${fmt(skor)}`}</span>
                  </div>

                  {/* baris 3: catatan, bukti, alasan penolakan */}
                  {(r?.catatan || r?.bukti_url || (r?.status === "ditolak" && r.catatan_validasi)) && (
                    <div className="mt-3 space-y-1 text-sm">
                      {r?.catatan && <div className="text-muted">Catatan: {r.catatan}</div>}
                      {r?.bukti_url && <a className="inline-flex items-center gap-1 underline break-all" style={{ color: "var(--lb-info)" }} href={r.bukti_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-3.5" aria-hidden />Lihat bukti</a>}
                      {r?.status === "ditolak" && r.catatan_validasi && <div style={{ color: "var(--lb-bad)" }}>Ditolak: {r.catatan_validasi}</div>}
                    </div>
                  )}

                  {/* baris 4: angka otomatis */}
                  {u && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl px-3 py-2 text-xs" style={{ background: "var(--sunken)" }}>
                      <Sparkles className="size-3.5 shrink-0" style={{ color: "var(--lb-info)" }} aria-hidden />
                      <span>Dihitung otomatis: <b>{fmt(u.nilai, 2)}</b> <span className="text-muted">({u.info})</span></span>
                      {bisaIsi && !locked && (!r || Number(r.nilai) !== u.nilai) && (
                        <button className="ml-auto font-bold underline" onClick={() => { setBuka(i.id); setDraft(i.id, { nilai: String(u.nilai) }, d); }}>Pakai angka ini</button>
                      )}
                    </div>
                  )}

                  {/* baris 5: aksi */}
                  {bisaIsi && !locked && !terbuka && (
                    <div className="mt-4"><button className="btn-outline h-9 px-4 text-sm" onClick={() => setBuka(i.id)}><Pencil className="size-3.5" />{r ? "Ubah realisasi" : "Isi realisasi"}</button></div>
                  )}
                  {bisaIsi && !locked && terbuka && (
                    <div className="mt-4 rounded-xl border border-line p-3 space-y-2" style={{ background: "var(--sunken)" }}>
                      <div className="grid gap-2 sm:grid-cols-[120px_1fr_1fr]">
                        <input className="input" inputMode="decimal" placeholder="Realisasi" aria-label={`Realisasi ${i.name}`} value={d.nilai} onChange={(e) => setDraft(i.id, { nilai: e.target.value }, d)} />
                        <input className="input" placeholder="Link bukti (https://…)" aria-label={`Bukti ${i.name}`} value={d.bukti} onChange={(e) => setDraft(i.id, { bukti: e.target.value }, d)} />
                        <input className="input" placeholder="Catatan" aria-label={`Catatan ${i.name}`} value={d.catatan} onChange={(e) => setDraft(i.id, { catatan: e.target.value }, d)} />
                      </div>
                      <div className="flex gap-2">
                        <button className="btn-primary h-9 px-4 text-sm" style={{ background: "var(--lb-accent)", color: "#fff" }} disabled={busy === i.id} onClick={() => simpan(i)}>{busy === i.id ? "Menyimpan…" : "Simpan dan ajukan"}</button>
                        <button className="btn-ghost h-9 px-3 text-sm" onClick={() => setBuka(null)}><X className="size-3.5" />Batal</button>
                      </div>
                    </div>
                  )}
                  {bisaValidasi && r && r.status === "diajukan" && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                      <input className="input flex-1 min-w-[160px]" placeholder="Alasan (wajib bila ditolak)" aria-label={`Alasan untuk ${i.name}`} value={alasan[r.id] ?? ""} onChange={(e) => setAlasan((a) => ({ ...a, [r.id]: e.target.value }))} />
                      <button className="btn h-9 px-4 text-sm text-white" style={{ background: "var(--lb-ok)" }} disabled={busy === i.id} onClick={() => validasi(r, "valid")}>Validasi</button>
                      <button className="btn h-9 px-4 text-sm text-white" style={{ background: "var(--lb-bad)" }} disabled={busy === i.id} onClick={() => validasi(r, "ditolak")}>Tolak</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
