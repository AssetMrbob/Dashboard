"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import Link from "next/link";
import { Check, FileText, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { KpiIndicator, KpiRealisasi, KpiStatus, Period, Profile, Team } from "@/lib/types";
import { formatDate } from "@/lib/date";
import type { Usulan } from "@/lib/kpi-otomatis";
import { grade, skorAkhir, skorIndikator, skorKpi } from "@/lib/skor";
import { pesanError } from "@/lib/errors";
import { PageHeader } from "@/components/page-header";
import { StatusMessage } from "@/components/status-message";

const STATUS: Record<KpiStatus, { label: string; cls: string }> = {
  draft: { label: "Draft", cls: "bg-chip text-muted" },
  diajukan: { label: "Menunggu validasi", cls: "bg-kunyit-soft text-kunyit" },
  valid: { label: "Valid", cls: "bg-hijau-soft text-hijau" },
  ditolak: { label: "Ditolak", cls: "bg-merah-soft text-merah" },
};
const fmt = (n: number, d = 1) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);
const periodLabel = (p: Period) =>
  `${formatDate(p.start_date)} – ${formatDate(p.end_date, { day: "numeric", month: "short", year: "numeric" })}${p.status === "berjalan" ? " · berjalan" : p.status === "arsip" ? " · arsip" : ""}`;

type Draft = { nilai: string; bukti: string; catatan: string };

export function Scorecard({ me, members, teams, user, periods, period, indicators, realisasi, usulan, bisaValidasi }: {
  me: Profile; members: Profile[]; teams: Team[]; user: Profile; periods: Period[]; period: Period | null;
  indicators: KpiIndicator[]; realisasi: KpiRealisasi[]; usulan: Record<string, Usulan>; bisaValidasi: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const byInd = useMemo(() => new Map(realisasi.map((r) => [r.indicator_id, r])), [realisasi]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  // Isi: pemilik atau pengelola (sama dengan RLS kpi_realisasi).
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
    return { i, r, skor: skorIndikator(ind), akhir: skorAkhir(ind), ind };
  });
  const total = skorKpi(rows.map((x) => x.ind));
  const g = grade(total);
  const terisi = rows.filter((x) => x.r).length;
  const valid = rows.filter((x) => x.r?.status === "valid").length;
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
    startTransition(() => router.refresh());
  }

  async function validasi(r: KpiRealisasi, status: "valid" | "ditolak") {
    setMsg(""); setBusy(r.indicator_id);
    const { error } = await supabase.from("kpi_realisasi").update({ status }).eq("id", r.id);
    setBusy(null);
    if (error) return setMsg(`Validasi belum tersimpan. ${pesanError(error)}`);
    startTransition(() => router.refresh());
  }

  const grouped = teams.map((t) => ({ team: t, people: members.filter((m) => m.team_id === t.id) })).filter((x) => x.people.length);
  const noTeam = members.filter((m) => !m.team_id);

  return (
    <div>
      <PageHeader title="KPI Scorecard" subtitle="Realisasi, skor, dan status validasi KPI per orang per periode." action={
        <>
          {members.length > 1 && (
            <select className="input w-auto" value={user.id} aria-label="Anggota" onChange={(e) => nav(e.target.value, period?.id ?? "")}>
              {noTeam.map((m) => <option key={m.id} value={m.id}>{m.nickname}{m.id === me.id ? " (saya)" : ""}</option>)}
              {grouped.map((x) => (
                <optgroup key={x.team.id} label={x.team.name}>
                  {x.people.map((m) => <option key={m.id} value={m.id}>{m.nickname}{m.id === me.id ? " (saya)" : ""}</option>)}
                </optgroup>
              ))}
            </select>
          )}
          <select className="input w-auto" value={period?.id ?? ""} aria-label="Periode" onChange={(e) => nav(user.id, e.target.value)}>
            {periods.map((p) => <option key={p.id} value={p.id}>{periodLabel(p)}</option>)}
          </select>
          {period && <Link className="btn-outline h-10 px-3 text-sm" href={`/scorecard/rapor?u=${user.id}&p=${period.id}`}><FileText className="size-4" />Rapor</Link>}
        </>
      } />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="card p-4"><div className="text-xs text-muted">Skor KPI</div><div className="text-3xl font-extrabold">{fmt(total)}</div>
          <div className="text-xs text-muted mt-1">{g ? `Grade ${g}` : "Belum ada grade"}</div></div>
        <div className="card p-4"><div className="text-xs text-muted">Indikator terisi</div><div className="text-3xl font-extrabold">{terisi}/{indicators.length}</div>
          <div className="text-xs text-muted mt-1">Kosong dihitung 0</div></div>
        <div className="card p-4"><div className="text-xs text-muted">Sudah valid</div><div className="text-3xl font-extrabold">{valid}/{indicators.length}</div>
          <div className="text-xs text-muted mt-1">{terisi - valid > 0 ? `${terisi - valid} belum final` : "Semua terisi sudah final"}</div></div>
        <div className="card p-4"><div className="text-xs text-muted">Total bobot</div><div className={clsx("text-3xl font-extrabold", totalBobot !== 100 && "text-kunyit")}>{fmt(totalBobot, 2)}%</div>
          <div className="text-xs text-muted mt-1">{totalBobot === 100 ? "Sesuai" : "Seharusnya 100%"}</div></div>
      </div>

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-3" />

      <div className={clsx("card overflow-hidden transition-opacity", isPending && "opacity-60")} aria-busy={isPending}>
        <div className="px-5 py-3 border-b border-line font-medium">{user.nickname} <span className="text-muted font-normal">· {user.job_title}</span></div>
        {indicators.length === 0 ? (
          <p className="text-sm text-muted text-center py-12 px-4">Belum ada target KPI untuk periode ini. Isi dulu di halaman Target KPI.</p>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map(({ i, r, skor, akhir }) => {
              const d = draftOf(i);
              const locked = r?.status === "valid" && !bisaValidasi;
              return (
                <li key={i.id} className="px-5 py-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">{i.name}</div>
                      <div className="text-xs text-muted">
                        Target {fmt(Number(i.target), 2)} {i.unit === "%" ? "%" : ""} · Bobot {fmt(Number(i.weight), 2)}% · {i.direction === "min" ? "Makin kecil makin baik" : "Makin besar makin baik"}
                        {i.source !== "manual" && i.source !== "dikosongkan" && " · belum otomatis, isi manual"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {r && <span className={clsx("text-xs px-2 py-0.5 rounded-full", STATUS[r.status].cls)}>{STATUS[r.status].label}</span>}
                      <span className="text-sm tabular-nums">Skor {skor === null ? "–" : fmt(skor)} → <b>{fmt(akhir, 2)}</b></span>
                    </div>
                  </div>

                  {usulan[i.id] && (
                    <div className="text-xs text-kobalt flex flex-wrap items-center gap-2">
                      <span>Dihitung otomatis: <b>{fmt(usulan[i.id].nilai, 2)}</b> ({usulan[i.id].info})</span>
                      {bisaIsi && !locked && r && Number(r.nilai) !== usulan[i.id].nilai && (
                        <button className="underline" onClick={() => setDraft(i.id, { nilai: String(usulan[i.id].nilai) }, d)}>Pakai angka ini</button>
                      )}
                    </div>
                  )}

                  {bisaIsi && !locked ? (
                    <div className="grid gap-2 sm:grid-cols-[120px_1fr_1fr_auto]">
                      <input className="input" inputMode="decimal" placeholder="Realisasi" aria-label={`Realisasi ${i.name}`}
                        value={d.nilai} onChange={(e) => setDraft(i.id, { nilai: e.target.value }, d)} />
                      <input className="input" placeholder="Link bukti (https://…)" aria-label={`Bukti ${i.name}`}
                        value={d.bukti} onChange={(e) => setDraft(i.id, { bukti: e.target.value }, d)} />
                      <input className="input" placeholder="Catatan" aria-label={`Catatan ${i.name}`}
                        value={d.catatan} onChange={(e) => setDraft(i.id, { catatan: e.target.value }, d)} />
                      <button className="btn-outline h-10 px-4 text-sm" disabled={busy === i.id} onClick={() => simpan(i)}>
                        {busy === i.id ? "Menyimpan…" : r ? "Perbarui" : "Ajukan"}
                      </button>
                    </div>
                  ) : r ? (
                    <div className="text-sm text-muted">Realisasi {fmt(Number(r.nilai), 2)}{r.catatan && ` · ${r.catatan}`}</div>
                  ) : (
                    <div className="text-sm text-muted">Belum diisi.</div>
                  )}

                  {r?.bukti_url && !(bisaIsi && !locked) && (
                    <a className="text-sm text-kobalt underline break-all" href={r.bukti_url} target="_blank" rel="noopener noreferrer">Lihat bukti</a>
                  )}

                  {bisaValidasi && r && r.status === "diajukan" && (
                    <div className="flex gap-2">
                      <button className="btn-outline h-8 text-[13px]" disabled={busy === i.id} onClick={() => validasi(r, "valid")}><Check className="size-3.5" />Validasi</button>
                      <button className="btn-outline h-8 text-[13px]" disabled={busy === i.id} onClick={() => validasi(r, "ditolak")}><X className="size-3.5" />Tolak</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
