"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import clsx from "clsx";
import {
  BadgeCheck,
  CheckCircle2,
  CircleDashed,
  Clock,
  ExternalLink,
  FileText,
  Gauge,
  Layers,
  Pencil,
  Sparkles,
  X,
  XCircle,
  Check,
} from "lucide-react";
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
const TAHAP: Record<Tahap, { label: string; badgeCls: string; Icon: typeof Clock }> = {
  kosong: { label: "Belum Diisi", badgeCls: "bg-sunken text-muted border-line", Icon: CircleDashed },
  draft: { label: "Draft", badgeCls: "bg-sunken text-muted border-line", Icon: CircleDashed },
  diajukan: { label: "Menunggu Validasi", badgeCls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30", Icon: Clock },
  valid: { label: "Valid", badgeCls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30", Icon: CheckCircle2 },
  ditolak: { label: "Ditolak", badgeCls: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30", Icon: XCircle },
};
const SUMBER: Record<string, string> = {
  otomatis: "Otomatis",
  semi_otomatis: "Semi-otomatis",
  manual: "Manual",
  dikosongkan: "Dikosongkan",
};

type Draft = { nilai: string; bukti: string; catatan: string };
type Saring = "semua" | "perlu" | "menunggu" | "valid";

export function Scorecard({
  me,
  members,
  teams,
  user,
  periods,
  period,
  indicators,
  realisasi,
  usulan,
  bisaValidasi,
}: {
  me: Profile;
  members: Profile[];
  teams: Team[];
  user: Profile;
  periods: Period[];
  period: Period | null;
  indicators: KpiIndicator[];
  realisasi: KpiRealisasi[];
  usulan: Record<string, Usulan>;
  bisaValidasi: boolean;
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
    return drafts[i.id] ?? {
      nilai: r ? String(r.nilai) : usulan[i.id] ? String(usulan[i.id].nilai) : "",
      bukti: r?.bukti_url ?? "",
      catatan: r?.catatan ?? "",
    };
  };
  const setDraft = (id: string, c: Partial<Draft>, base: Draft) =>
    setDrafts((d) => ({ ...d, [id]: { ...base, ...c } }));

  const rows = indicators.map((i) => {
    const r = byInd.get(i.id);
    const ind = {
      weight: Number(i.weight),
      target: Number(i.target),
      direction: i.direction,
      realisasi: r ? Number(r.nilai) : null,
    };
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
  const tampil = rows.filter(
    (x) =>
      saring === "semua" ||
      (saring === "perlu"
        ? ["kosong", "draft", "ditolak"].includes(x.tahap)
        : saring === "menunggu"
        ? x.tahap === "diajukan"
        : x.tahap === "valid")
  );
  const totalBobot = indicators.reduce((s, i) => s + Number(i.weight), 0);

  async function simpan(i: KpiIndicator) {
    const d = draftOf(i);
    const nilai = Number(d.nilai.replace(",", "."));
    if (d.nilai.trim() === "" || !Number.isFinite(nilai) || nilai < 0) {
      return setMsg("Isi realisasi dengan angka 0 atau lebih.");
    }
    if (d.bukti.trim() && !/^https?:\/\/\S+$/i.test(d.bukti.trim())) {
      return setMsg("Link bukti harus diawali http:// atau https://");
    }
    setMsg("");
    setBusy(i.id);
    const row = {
      indicator_id: i.id,
      nilai,
      bukti_url: d.bukti.trim() || null,
      catatan: d.catatan.trim(),
      status: "diajukan" as const,
    };
    const { error } = await supabase.from("kpi_realisasi").upsert(row, { onConflict: "indicator_id" });
    setBusy(null);
    if (error) return setMsg(`Realisasi belum tersimpan. ${pesanError(error)}`);
    setDrafts((x) => {
      const n = { ...x };
      delete n[i.id];
      return n;
    });
    setBuka(null);
    startTransition(() => router.refresh());
  }

  async function validasi(r: KpiRealisasi, status: "valid" | "ditolak") {
    const catatan = (alasan[r.id] ?? "").trim();
    if (status === "ditolak" && !catatan) return setMsg("Tulis alasan penolakan dulu.");
    setMsg("");
    setBusy(r.indicator_id);
    const { error } = await supabase
      .from("kpi_realisasi")
      .update({ status, catatan_validasi: catatan })
      .eq("id", r.id);
    setBusy(null);
    if (error) return setMsg(`Validasi belum tersimpan. ${pesanError(error)}`);
    startTransition(() => router.refresh());
  }

  const grouped = teams
    .map((t) => ({ team: t, people: members.filter((m) => m.team_id === t.id) }))
    .filter((x) => x.people.length);
  const noTeam = members.filter((m) => !m.team_id);
  const pilihan: { id: Saring; label: string }[] = [
    { id: "semua", label: "Semua" },
    { id: "perlu", label: "Perlu Diisi" },
    { id: "menunggu", label: "Menunggu Validasi" },
    { id: "valid", label: "Valid" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="KPI Scorecard"
        subtitle="Pantau realisasi target, periksa skor capaian, dan ajukan bukti KPI."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {members.length > 1 && (
              <select
                className="input w-auto h-9 text-xs bg-[var(--surface)] font-semibold"
                value={user.id}
                aria-label="Pilih Anggota"
                onChange={(e) => nav(e.target.value, period?.id ?? "")}
              >
                {noTeam.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nickname}
                    {m.id === me.id ? " (saya)" : ""}
                  </option>
                ))}
                {grouped.map((x) => (
                  <optgroup key={x.team.id} label={x.team.name}>
                    {x.people.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nickname}
                        {m.id === me.id ? " (saya)" : ""}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}

            <select
              className="input w-auto h-9 text-xs bg-[var(--surface)] font-semibold"
              value={period?.id ?? ""}
              aria-label="Pilih Periode"
              onChange={(e) => nav(user.id, e.target.value)}
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {periodLabel(p)}
                </option>
              ))}
            </select>

            {period && (
              <Link
                className="btn-outline h-9 px-3.5 text-xs font-bold inline-flex items-center gap-1.5"
                href={`/scorecard/rapor?u=${user.id}&p=${period.id}`}
              >
                <FileText className="size-3.5" /> Rapor
              </Link>
            )}
          </div>
        }
      />

      {/* 1. RINGKASAN SKOR HERO: Skor Besar di Kiri & 3 Metrik Inti di Kanan */}
      <section aria-label="Ringkasan skor" className="grid gap-4 lg:grid-cols-12 items-stretch">
        {/* Kartu Skor Utama */}
        <div className="lg:col-span-5 card p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-muted">
                Skor KPI {user.nickname}
              </div>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-4xl sm:text-5xl font-black text-emerald-500 dark:text-emerald-400 tabular-nums">
                  {fmt(total)}
                </span>
                <span className="text-base font-bold text-muted">/ 100</span>
              </div>
            </div>

            <span
              className={clsx(
                "px-3.5 py-1 rounded-full text-xs font-black tracking-wider uppercase border",
                g === "A" || g === "B"
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                  : g === "C"
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
                  : "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30"
              )}
            >
              {g ? `Grade ${g}` : "Belum Ada Grade"}
            </span>
          </div>

          <div>
            <div className="relative h-2.5 rounded-full bg-sunken overflow-hidden border border-line/40">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                style={{ width: `${Math.max(0, Math.min(100, total))}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] text-muted font-bold mt-1.5 px-0.5">
              <span>Grade C (70)</span>
              <span>Grade B (82)</span>
              <span>Grade A (93)</span>
            </div>
          </div>
        </div>

        {/* 3 Metrik Inti Pendukung */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
              <Layers className="size-3.5 text-kobalt" />
              <span>Terisi</span>
            </div>
            <div className="text-2xl font-black text-main mt-2 tabular-nums">
              {rows.filter((x) => x.r).length} <span className="text-sm font-semibold text-muted">/ {rows.length}</span>
            </div>
            <div className="text-[11px] text-muted mt-1 font-medium">Kosong bernilai 0</div>
          </div>

          <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
              <BadgeCheck className="size-3.5 text-emerald-500" />
              <span>Valid</span>
            </div>
            <div className="text-2xl font-black text-emerald-500 dark:text-emerald-400 mt-2 tabular-nums">
              {hitung.valid} <span className="text-sm font-semibold text-muted">/ {rows.length}</span>
            </div>
            <div className="text-[11px] text-muted mt-1 font-medium">
              {hitung.menunggu ? `${hitung.menunggu} antrean validasi` : "Semua divalidasi"}
            </div>
          </div>

          <div className="card p-4 rounded-2xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
              <Gauge className="size-3.5 text-amber-500" />
              <span>Total Bobot</span>
            </div>
            <div className="text-2xl font-black text-main mt-2 tabular-nums">
              {fmt(totalBobot, 0)}%
            </div>
            <div className="text-[11px] text-muted mt-1 font-medium">
              {totalBobot === 100 ? "Struktur bobot 100% pas" : "Perlu genap 100%"}
            </div>
          </div>
        </div>
      </section>

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-2" />

      {/* 2. DAFTAR INDIKATOR */}
      <section
        aria-label="Indikator"
        className={clsx("transition-opacity space-y-4", isPending && "opacity-60")}
        aria-busy={isPending}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-black text-main">
            Indikator KPI {user.nickname}
            <span className="text-muted font-normal text-xs ml-2">· {user.job_title}</span>
          </h2>

          {/* Saringan Tab */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-sunken border border-line text-xs font-semibold">
            {pilihan.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSaring(p.id)}
                className={clsx(
                  "px-3 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5",
                  saring === p.id
                    ? "bg-[var(--surface)] text-main font-bold shadow-xs"
                    : "text-muted hover:text-main"
                )}
              >
                <span>{p.label}</span>
                <span
                  className={clsx(
                    "text-[10px] px-1.5 py-0.2 rounded-full font-black",
                    saring === p.id ? "bg-kobalt-soft text-kobalt" : "bg-sunken text-muted"
                  )}
                >
                  {hitung[p.id]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {indicators.length === 0 ? (
          <div className="card p-12 text-center rounded-3xl border border-line bg-[var(--surface)] text-sm text-muted">
            Belum ada target KPI untuk periode ini. Isi dulu di menu Target KPI.
          </div>
        ) : tampil.length === 0 ? (
          <div className="card p-10 text-center rounded-3xl border border-line bg-[var(--surface)] text-sm text-muted">
            Tidak ada indikator pada kategori saringan ini.
          </div>
        ) : (
          /* Grid 3 - 4 Kartu per Baris agar Tidak Memanjang ke Bawah */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-stretch">
            {tampil.map(({ i, r, tahap, skor }) => {
              const d = draftOf(i);
              const locked = r?.status === "valid" && !bisaValidasi;
              const terbuka = buka === i.id;
              const T = TAHAP[tahap];
              const u = usulan[i.id];

              return (
                <div
                  key={i.id}
                  className="card p-5 rounded-3xl border border-line bg-[var(--surface)] hover:border-emerald-500/40 transition-all duration-300 shadow-xs flex flex-col justify-between gap-3.5 relative"
                >
                  {/* Bagian Atas: Judul Indikator & Status Badge */}
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-black text-sm text-main leading-tight line-clamp-2">
                          {i.name}
                        </h3>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                          <span className="font-bold text-kobalt">Bobot {fmt(Number(i.weight), 1)}%</span>
                          <span>·</span>
                          <span className="truncate">{SUMBER[i.source] ?? i.source}</span>
                        </div>
                      </div>

                      <span
                        className={clsx(
                          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shrink-0",
                          T.badgeCls
                        )}
                      >
                        <T.Icon className="size-3" aria-hidden />
                        {T.label}
                      </span>
                    </div>

                    {/* 3 Metrik Inti: Target, Realisasi, Skor */}
                    <div className="grid grid-cols-3 gap-1.5 text-center">
                      <div className="rounded-xl bg-sunken/80 border border-line p-2">
                        <div className="text-[9px] font-extrabold uppercase tracking-wider text-muted">Target</div>
                        <div className="text-xs sm:text-sm font-black text-main mt-0.5 tabular-nums truncate">
                          {fmt(Number(i.target), 1)} {i.unit === "%" ? "%" : i.unit}
                        </div>
                      </div>

                      <div className="rounded-xl bg-sunken/80 border border-line p-2">
                        <div className="text-[9px] font-extrabold uppercase tracking-wider text-muted">Realisasi</div>
                        <div className="text-xs sm:text-sm font-black text-kobalt mt-0.5 tabular-nums truncate">
                          {r ? fmt(Number(r.nilai), 1) : "–"} {r ? (i.unit === "%" ? "%" : i.unit) : ""}
                        </div>
                      </div>

                      <div className="rounded-xl bg-sunken/80 border border-line p-2">
                        <div className="text-[9px] font-extrabold uppercase tracking-wider text-muted">Skor</div>
                        <div
                          className={clsx(
                            "text-xs sm:text-sm font-black mt-0.5 tabular-nums",
                            skor === null
                              ? "text-muted"
                              : skor >= 90
                              ? "text-emerald-500 dark:text-emerald-400"
                              : skor >= 60
                              ? "text-amber-500"
                              : "text-rose-500"
                          )}
                        >
                          {skor === null ? "–" : `${fmt(skor, 0)}%`}
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar Skor Indikator */}
                    <div className="h-1.5 rounded-full bg-sunken overflow-hidden border border-line/40">
                      <div
                        className={clsx(
                          "h-full rounded-full transition-all duration-700",
                          skor === null
                            ? "bg-muted/40"
                            : skor >= 90
                            ? "bg-emerald-500"
                            : skor >= 60
                            ? "bg-amber-500"
                            : "bg-rose-500"
                        )}
                        style={{ width: `${Math.max(0, Math.min(100, skor ?? 0))}%` }}
                      />
                    </div>

                    {/* Catatan, Link Bukti, & Catatan Penolakan */}
                    {(r?.catatan || r?.bukti_url || (r?.status === "ditolak" && r.catatan_validasi)) && (
                      <div className="space-y-1 text-xs pt-0.5">
                        {r?.catatan && (
                          <div className="text-muted text-[11px] line-clamp-2">
                            <strong className="text-main">Catatan:</strong> {r.catatan}
                          </div>
                        )}
                        {r?.bukti_url && (
                          <div>
                            <a
                              className="inline-flex items-center gap-1 text-[11px] text-kobalt hover:underline font-bold"
                              href={r.bukti_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <ExternalLink className="size-3" /> Bukti tautan
                            </a>
                          </div>
                        )}
                        {r?.status === "ditolak" && r.catatan_validasi && (
                          <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 font-semibold text-[11px]">
                            Ditolak: {r.catatan_validasi}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Usulan Angka Otomatis */}
                    {u && (
                      <div className="flex items-center justify-between gap-1.5 rounded-xl p-2 text-[11px] bg-sunken/80 border border-line">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Sparkles className="size-3.5 text-kobalt shrink-0" />
                          <span className="truncate">
                            Otomatis: <strong className="text-main">{fmt(u.nilai, 1)}</strong>
                          </span>
                        </div>
                        {bisaIsi && !locked && (!r || Number(r.nilai) !== u.nilai) && (
                          <button
                            type="button"
                            className="font-bold text-kobalt hover:underline cursor-pointer text-[10px] shrink-0"
                            onClick={() => {
                              setBuka(i.id);
                              setDraft(i.id, { nilai: String(u.nilai) }, d);
                            }}
                          >
                            Pakai →
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bagian Bawah: Tombol Aksi atau Form Input */}
                  <div className="pt-2 border-t border-line/60 space-y-2">
                    {/* Aksi Isi / Ubah Realisasi */}
                    {bisaIsi && !locked && !terbuka && (
                      <button
                        type="button"
                        className="btn-outline w-full h-8 px-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        onClick={() => setBuka(i.id)}
                      >
                        <Pencil className="size-3" />
                        {r ? "Ubah Realisasi" : "Isi Realisasi"}
                      </button>
                    )}

                    {/* Form Pengisian Realisasi Kompak */}
                    {bisaIsi && !locked && terbuka && (
                      <div className="rounded-2xl border border-line p-3 space-y-2 bg-sunken/90 animate-in fade-in duration-200">
                        <div className="text-[11px] font-extrabold text-main">Isi Realisasi KPI</div>
                        <input
                          className="input h-8 text-xs bg-[var(--surface)] w-full"
                          inputMode="decimal"
                          placeholder="Nilai capaian (angka)"
                          aria-label={`Realisasi ${i.name}`}
                          value={d.nilai}
                          onChange={(e) => setDraft(i.id, { nilai: e.target.value }, d)}
                        />
                        <input
                          className="input h-8 text-xs bg-[var(--surface)] w-full"
                          placeholder="Link bukti (https://...)"
                          aria-label={`Bukti ${i.name}`}
                          value={d.bukti}
                          onChange={(e) => setDraft(i.id, { bukti: e.target.value }, d)}
                        />
                        <input
                          className="input h-8 text-xs bg-[var(--surface)] w-full"
                          placeholder="Catatan (opsional)"
                          aria-label={`Catatan ${i.name}`}
                          value={d.catatan}
                          onChange={(e) => setDraft(i.id, { catatan: e.target.value }, d)}
                        />
                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-bold h-8 px-3 text-xs rounded-xl shadow-xs cursor-pointer flex-1"
                            disabled={busy === i.id}
                            onClick={() => simpan(i)}
                          >
                            {busy === i.id ? "Menyimpan..." : "Ajukan"}
                          </button>
                          <button
                            type="button"
                            className="btn-ghost h-8 px-2.5 text-xs font-semibold cursor-pointer"
                            onClick={() => setBuka(null)}
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Panel Validasi untuk Leader & Admin */}
                    {bisaValidasi && r && r.status === "diajukan" && (
                      <div className="pt-2 border-t border-line/70 space-y-2">
                        <input
                          className="input w-full h-8 text-xs bg-[var(--surface)]"
                          placeholder="Alasan jika menolak..."
                          aria-label={`Alasan untuk ${i.name}`}
                          value={alasan[r.id] ?? ""}
                          onChange={(e) => setAlasan((a) => ({ ...a, [r.id]: e.target.value }))}
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-bold h-8 px-3 text-xs rounded-xl shadow-xs cursor-pointer flex-1 flex items-center justify-center gap-1"
                            disabled={busy === i.id}
                            onClick={() => validasi(r, "valid")}
                          >
                            <Check className="size-3" strokeWidth={3} />
                            Validasi
                          </button>
                          <button
                            type="button"
                            className="btn border border-rose-500/40 text-rose-500 hover:bg-rose-500/10 font-bold h-8 px-3 text-xs rounded-xl cursor-pointer flex items-center justify-center gap-1"
                            disabled={busy === i.id}
                            onClick={() => validasi(r, "ditolak")}
                          >
                            <X className="size-3" strokeWidth={3} />
                            Tolak
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
