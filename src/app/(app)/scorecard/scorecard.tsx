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
  Sparkles,
  XCircle,
  Check,
  Save,
  AlertCircle,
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

export function getAreaKinerja(name: string): string {
  const n = name.toLowerCase();
  if (/follower|er ≥|er >=|er %|winning|takedown|viral|maintenance|impact|views|reach/.test(n)) {
    return "Performa Akun";
  }
  if (/ide|campaign|coaching|feedback|kerja sama|mentoring|kolaborasi|event/.test(n)) {
    return "Performa Tim";
  }
  if (/naskah|video|desain|thumbnail|grafis|carousel|reels|dealdone|produksi/.test(n)) {
    return "Target Produksi";
  }
  if (/daily report|laporan harian|kedisiplinan|penyelesaian project|request|revisi|sop|file/.test(n)) {
    return "Disiplin & Operasional";
  }
  return "Kinerja Utama";
}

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
  const [savingAll, setSavingAll] = useState(false);
  const [saring, setSaring] = useState<Saring>("semua");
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

  const updateDraft = (id: string, partial: Partial<Draft>, currentBase: Draft) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...currentBase, ...partial },
    }));
  };

  // Kalkulasi baris secara live berdasarkan apa yang sedang diketik user di drafts
  const liveRows = useMemo(() => {
    return indicators.map((i) => {
      const r = byInd.get(i.id);
      const d = drafts[i.id];
      const valStr = d !== undefined ? d.nilai : r ? String(r.nilai) : "";
      const parsedVal = valStr.trim() === "" ? null : Number(valStr.replace(",", "."));
      const isNum = parsedVal !== null && Number.isFinite(parsedVal) && parsedVal >= 0;

      const ind = {
        weight: Number(i.weight),
        target: Number(i.target),
        direction: i.direction,
        realisasi: isNum ? parsedVal : null,
      };
      const tahap: Tahap = r ? r.status : "kosong";
      const skor = skorIndikator(ind);
      const akhir = skorAkhir(ind);
      const isDirty = d !== undefined && (
        d.nilai !== (r ? String(r.nilai) : "") ||
        d.catatan !== (r?.catatan ?? "") ||
        d.bukti !== (r?.bukti_url ?? "")
      );

      return {
        i,
        r,
        tahap,
        ind,
        skor,
        akhir,
        valStr,
        isDirty,
        area: getAreaKinerja(i.name),
      };
    });
  }, [indicators, byInd, drafts]);

  const total = skorKpi(liveRows.map((x) => x.ind));
  const g = grade(total);
  const hitung = {
    semua: liveRows.length,
    perlu: liveRows.filter((x) => x.tahap === "kosong" || x.tahap === "draft" || x.tahap === "ditolak").length,
    menunggu: liveRows.filter((x) => x.tahap === "diajukan").length,
    valid: liveRows.filter((x) => x.tahap === "valid").length,
  };

  const tampil = liveRows.filter(
    (x) =>
      saring === "semua" ||
      (saring === "perlu"
        ? ["kosong", "draft", "ditolak"].includes(x.tahap)
        : saring === "menunggu"
        ? x.tahap === "diajukan"
        : x.tahap === "valid")
  );

  const dirtyCount = liveRows.filter((x) => x.isDirty).length;
  const totalBobot = indicators.reduce((s, i) => s + Number(i.weight), 0);
  const avgSkor = liveRows.filter((x) => x.skor !== null).length > 0
    ? liveRows.filter((x) => x.skor !== null).reduce((s, x) => s + (x.skor ?? 0), 0) / liveRows.filter((x) => x.skor !== null).length
    : 0;

  // Mengelompokkan baris berdasarkan Area Kinerja Utama untuk rowspan tabel ala Excel
  const groupedRows = useMemo(() => {
    const groups: { area: string; rows: typeof tampil }[] = [];
    for (const row of tampil) {
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.area === row.area) {
        lastGroup.rows.push(row);
      } else {
        groups.push({ area: row.area, rows: [row] });
      }
    }
    return groups;
  }, [tampil]);

  // Simpan satu baris indikator
  async function simpanSatu(i: KpiIndicator) {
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
    startTransition(() => router.refresh());
  }

  // Simpan semua baris yang diedit sekaligus dalam satu klik
  async function simpanSemua() {
    const dirtyItems = liveRows.filter((x) => x.isDirty);
    if (dirtyItems.length === 0) {
      // Jika tidak ada draft baru, coba simpan semua baris yang terisi
      const filled = liveRows.filter((x) => x.valStr.trim() !== "");
      if (filled.length === 0) return setMsg("Belum ada angka realisasi yang diisi.");
      setBusy("all");
      const rowsToSave = filled.map(({ i, r }) => {
        const d = draftOf(i);
        return {
          indicator_id: i.id,
          nilai: Number(d.nilai.replace(",", ".")),
          bukti_url: d.bukti.trim() || null,
          catatan: d.catatan.trim(),
          status: (r?.status === "valid" ? "valid" : "diajukan") as KpiStatus,
        };
      });
      const { error } = await supabase.from("kpi_realisasi").upsert(rowsToSave, { onConflict: "indicator_id" });
      setBusy(null);
      if (error) return setMsg(`Gagal menyimpan capaian: ${pesanError(error)}`);
      setDrafts({});
      startTransition(() => router.refresh());
      return;
    }

    setMsg("");
    setSavingAll(true);
    const rowsToSave = [];
    for (const item of dirtyItems) {
      const d = draftOf(item.i);
      const nilai = Number(d.nilai.replace(",", "."));
      if (!Number.isFinite(nilai) || nilai < 0) {
        setSavingAll(false);
        return setMsg(`Nilai capaian untuk "${item.i.name}" harus berupa angka 0 atau lebih.`);
      }
      rowsToSave.push({
        indicator_id: item.i.id,
        nilai,
        bukti_url: d.bukti.trim() || null,
        catatan: d.catatan.trim(),
        status: (item.r?.status === "valid" ? "valid" : "diajukan") as KpiStatus,
      });
    }

    const { error } = await supabase.from("kpi_realisasi").upsert(rowsToSave, { onConflict: "indicator_id" });
    setSavingAll(false);
    if (error) return setMsg(`Gagal menyimpan realisasi: ${pesanError(error)}`);
    setDrafts({});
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

  let globalRowNumber = 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="KPI Scorecard"
        subtitle="Pantau realisasi target, periksa skor capaian, dan isi langsung capaian kinerja di tabel."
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

            {bisaIsi && (
              <button
                type="button"
                className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold h-9 px-4 text-xs rounded-xl shadow-xs cursor-pointer flex items-center gap-1.5"
                disabled={savingAll || isPending}
                onClick={simpanSemua}
              >
                <Save className="size-4" />
                {savingAll ? "Menyimpan..." : "Simpan Capaian"}
              </button>
            )}
          </div>
        }
      />

      {/* 1. RINGKASAN SKOR HERO: 4 KARTU BESAR & PROPORSIAL */}
      <section aria-label="Ringkasan skor" className="grid gap-4 lg:grid-cols-12 items-stretch">
        {/* Kartu Skor Utama */}
        <div className="lg:col-span-5 card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between gap-4">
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
          <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
              <Layers className="size-4 text-kobalt" />
              <span>Terisi</span>
            </div>
            <div className="flex items-baseline gap-1.5 my-2">
              <span className="text-4xl sm:text-5xl font-black text-main tabular-nums leading-none">
                {liveRows.filter((x) => x.valStr.trim() !== "").length}
              </span>
              <span className="text-lg sm:text-xl font-bold text-muted">/ {liveRows.length}</span>
            </div>
            <div className="text-[11px] text-muted font-medium">Kosong bernilai 0</div>
          </div>

          <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
              <BadgeCheck className="size-4 text-emerald-500" />
              <span>Valid</span>
            </div>
            <div className="flex items-baseline gap-1.5 my-2">
              <span className="text-4xl sm:text-5xl font-black text-emerald-500 dark:text-emerald-400 tabular-nums leading-none">
                {hitung.valid}
              </span>
              <span className="text-lg sm:text-xl font-bold text-muted">/ {liveRows.length}</span>
            </div>
            <div className="text-[11px] text-muted font-medium">
              {hitung.menunggu ? `${hitung.menunggu} antrean validasi` : "Semua divalidasi"}
            </div>
          </div>

          <div className="card p-5 sm:p-6 rounded-3xl border border-line bg-[var(--surface)] shadow-xs flex flex-col justify-between">
            <div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-wider text-muted">
              <Gauge className="size-4 text-amber-500" />
              <span>Total Bobot</span>
            </div>
            <div className="flex items-baseline gap-1 my-2">
              <span
                className={clsx(
                  "text-4xl sm:text-5xl font-black tabular-nums leading-none",
                  totalBobot === 100 ? "text-main" : "text-amber-500"
                )}
              >
                {fmt(totalBobot, 0)}
              </span>
              <span className="text-2xl sm:text-3xl font-black text-muted">%</span>
            </div>
            <div className="text-[11px] text-muted font-medium">
              {totalBobot === 100 ? "Struktur bobot 100% pas" : "Perlu genap 100%"}
            </div>
          </div>
        </div>
      </section>

      {/* Peringatan Perubahan Belum Disimpan */}
      {dirtyCount > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-between gap-3 text-xs animate-in fade-in">
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold">
            <AlertCircle className="size-4 shrink-0" />
            <span>Ada {dirtyCount} angka capaian yang belum disimpan ke database.</span>
          </div>
          <button
            type="button"
            className="btn bg-amber-500 hover:bg-amber-600 text-white font-extrabold h-8 px-3.5 text-xs rounded-xl shadow-xs cursor-pointer shrink-0"
            onClick={simpanSemua}
            disabled={savingAll}
          >
            {savingAll ? "Menyimpan..." : "Simpan Perubahan Sekarang"}
          </button>
        </div>
      )}

      <StatusMessage message={msg} onClose={() => setMsg("")} className="mb-2" />

      {/* 2. TABEL SPREADSHEET KPI SCORECARD */}
      <section
        aria-label="Tabel KPI Scorecard"
        className={clsx("transition-opacity space-y-4", isPending && "opacity-60")}
        aria-busy={isPending}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black text-main">
              Tabel KPI {user.nickname}
            </h2>
            <span className="text-muted text-xs">· {user.job_title}</span>
            <span className="text-[11px] font-semibold text-kobalt bg-kobalt-soft px-2 py-0.5 rounded-full ml-1">
              Input Langsung Aktif
            </span>
          </div>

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
          /* TABEL SPREADSHEET FORMAT SEDERHANA ALA EXCEL */
          <div className="card overflow-hidden rounded-3xl border-2 border-line bg-[var(--surface)] shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b-2 border-line bg-sunken/80 text-[11px] font-black uppercase tracking-wider text-main divide-x divide-line">
                    <th className="py-3 px-2 w-10 text-center bg-sunken/90">No</th>
                    <th className="py-3 px-3 w-40 text-center bg-sunken/90">Area Kinerja Utama</th>
                    <th className="py-3 px-4 min-w-[240px] text-left">Key Performance Indikator</th>
                    <th className="py-3 px-2 w-20 text-center">Bobot (%)</th>
                    {/* Header Target Berwarna Hijau Lembut */}
                    <th className="py-3 px-2 w-24 text-center bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-x-2 border-emerald-500/40 font-black">
                      Target
                    </th>
                    <th className="py-3 px-2 w-16 text-center">Satuan</th>
                    {/* Header Realisasi Berwarna Biru Lembut */}
                    <th className="py-3 px-3 w-32 text-center bg-blue-500/20 text-blue-600 dark:text-blue-400 border-x-2 border-blue-500/40 font-black">
                      Realisasi
                    </th>
                    <th className="py-3 px-2 w-16 text-center">Satuan</th>
                    <th className="py-3 px-2 w-20 text-center">Durasi</th>
                    <th className="py-3 px-2 w-14 text-center">Ket.</th>
                    <th className="py-3 px-2 w-20 text-center">Skor</th>
                    <th className="py-3 px-2 w-20 text-center">Skor Akhir</th>
                    <th className="py-3 px-3 min-w-[200px]">Keterangan & Bukti</th>
                    <th className="py-3 px-3 w-32 text-center">Status / Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {groupedRows.map((group) => {
                    return group.rows.map((row, rowIdxInGroup) => {
                      globalRowNumber++;
                      const { i, r, tahap, skor, akhir, isDirty } = row;
                      const d = draftOf(i);
                      const locked = r?.status === "valid" && !bisaValidasi;
                      const T = TAHAP[tahap];
                      const u = usulan[i.id];

                      return (
                        <tr
                          key={i.id}
                          className={clsx(
                            "transition-colors divide-x divide-line",
                            isDirty ? "bg-amber-500/5" : "hover:bg-sunken/30"
                          )}
                        >
                          {/* 1. No */}
                          <td className="py-3 px-2 text-center text-muted font-bold tabular-nums">
                            {globalRowNumber}
                          </td>

                          {/* 2. Area Kinerja Utama (Merged RowSpan Ala Excel) */}
                          {rowIdxInGroup === 0 && (
                            <td
                              rowSpan={group.rows.length}
                              className="py-3 px-3 font-black text-center text-xs align-middle bg-sunken/40 text-main border-r-2 border-line"
                            >
                              <div className="py-2 px-1 rounded-xl bg-[var(--surface)] border border-line shadow-2xs">
                                {group.area}
                              </div>
                            </td>
                          )}

                          {/* 3. Key Performance Indikator */}
                          <td className="py-3 px-3 text-left">
                            <div className="space-y-1">
                              <span className="font-bold text-main leading-snug">
                                {i.name}
                              </span>
                              {u && (!r || Number(r.nilai) !== u.nilai) && (
                                <div className="flex items-center gap-1 text-[10px] text-muted">
                                  <Sparkles className="size-3 text-kobalt shrink-0" />
                                  <span>
                                    Otomatis: <strong className="text-main">{fmt(u.nilai, 1)}</strong>
                                  </span>
                                  {bisaIsi && !locked && (
                                    <button
                                      type="button"
                                      className="font-bold text-kobalt hover:underline cursor-pointer ml-1"
                                      onClick={() => updateDraft(i.id, { nilai: String(u.nilai) }, d)}
                                    >
                                      [Pakai]
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 4. Bobot (%) */}
                          <td className="py-3 px-2 text-center font-bold tabular-nums text-muted">
                            {fmt(Number(i.weight), 0)}
                          </td>

                          {/* 5. Target (Kolom Hijau) */}
                          <td className="py-3 px-2 text-center font-black tabular-nums bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-x-2 border-emerald-500/30 text-sm">
                            {fmt(Number(i.target), 0)}
                          </td>

                          {/* 6. Satuan */}
                          <td className="py-3 px-2 text-center text-muted font-semibold capitalize">
                            {i.unit === "%" ? "%" : i.unit}
                          </td>

                          {/* 7. Realisasi (Kolom Biru DENGAN INPUT LANGSUNG) */}
                          <td className="py-2 px-2 text-center bg-blue-500/10 border-x-2 border-blue-500/30">
                            {bisaIsi && !locked ? (
                              <div className="flex flex-col items-center gap-1">
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  className={clsx(
                                    "input h-8 w-24 text-center font-black tabular-nums transition-all text-xs rounded-lg",
                                    "bg-blue-500/20 border-blue-500/40 text-blue-600 dark:text-blue-400 focus:bg-[var(--surface)] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30",
                                    isDirty && "ring-2 ring-amber-500/60 border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                  )}
                                  placeholder="Isi..."
                                  aria-label={`Realisasi ${i.name}`}
                                  value={d.nilai}
                                  onChange={(e) => updateDraft(i.id, { nilai: e.target.value }, d)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") simpanSatu(i);
                                  }}
                                />
                              </div>
                            ) : (
                              <span className="font-black text-blue-600 dark:text-blue-400 tabular-nums text-xs">
                                {r ? fmt(Number(r.nilai), 1) : "–"}
                              </span>
                            )}
                          </td>

                          {/* 8. Satuan Realisasi */}
                          <td className="py-3 px-2 text-center text-muted font-semibold capitalize">
                            {i.unit === "%" ? "%" : i.unit}
                          </td>

                          {/* 9. Durasi */}
                          <td className="py-3 px-2 text-center text-muted font-medium">
                            Weekly
                          </td>

                          {/* 10. Keterangan Max/Min */}
                          <td className="py-3 px-2 text-center font-bold text-muted capitalize">
                            {i.direction === "min" ? "Min" : "Max"}
                          </td>

                          {/* 11. Skor Capaian Live */}
                          <td className="py-3 px-2 text-center font-black tabular-nums">
                            <span
                              className={clsx(
                                skor === null
                                  ? "text-muted"
                                  : skor >= 90
                                  ? "text-emerald-500 dark:text-emerald-400"
                                  : skor >= 60
                                  ? "text-amber-500"
                                  : "text-rose-500"
                              )}
                            >
                              {skor === null ? "–" : fmt(skor, 0)}
                            </span>
                          </td>

                          {/* 12. Skor Akhir Live (Skor × Bobot / 100) */}
                          <td className="py-3 px-2 text-center font-black tabular-nums text-main">
                            {akhir === null ? "–" : fmt(akhir, 2)}
                          </td>

                          {/* 13. Keterangan & Link Bukti Langsung */}
                          <td className="py-2 px-3 text-left">
                            <div className="space-y-1">
                              {bisaIsi && !locked ? (
                                <>
                                  <input
                                    type="text"
                                    className="input h-7 text-xs w-full bg-[var(--surface)] border-line/60 rounded-md"
                                    placeholder="Catatan / keterangan..."
                                    aria-label={`Catatan ${i.name}`}
                                    value={d.catatan}
                                    onChange={(e) => updateDraft(i.id, { catatan: e.target.value }, d)}
                                  />
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="url"
                                      className="input h-6 text-[10px] w-full bg-[var(--surface)] border-line/60 rounded-md"
                                      placeholder="Link bukti https://..."
                                      aria-label={`Link bukti ${i.name}`}
                                      value={d.bukti}
                                      onChange={(e) => updateDraft(i.id, { bukti: e.target.value }, d)}
                                    />
                                    {d.bukti && (
                                      <a
                                        href={d.bukti}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-kobalt hover:underline p-1"
                                        title="Buka link"
                                      >
                                        <ExternalLink className="size-3" />
                                      </a>
                                    )}
                                  </div>
                                </>
                              ) : (
                                <div className="space-y-0.5">
                                  <div className="text-main font-medium">{r?.catatan || "–"}</div>
                                  {r?.bukti_url && (
                                    <a
                                      href={r.bukti_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[10px] text-kobalt font-bold hover:underline"
                                    >
                                      <ExternalLink className="size-3" /> Bukti
                                    </a>
                                  )}
                                </div>
                              )}
                              {r?.status === "ditolak" && r.catatan_validasi && (
                                <div className="text-[10px] text-rose-500 font-semibold">
                                  Ditolak: {r.catatan_validasi}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* 14. Status / Aksi */}
                          <td className="py-2 px-2 text-center">
                            <div className="space-y-1.5 flex flex-col items-center">
                              <span
                                className={clsx(
                                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border shrink-0",
                                  T.badgeCls
                                )}
                              >
                                <T.Icon className="size-2.5" />
                                {T.label}
                              </span>

                              {/* Tombol Simpan Baris Tunggal jika Berubah */}
                              {isDirty && bisaIsi && (
                                <button
                                  type="button"
                                  className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-bold h-6 px-2 text-[10px] rounded-md shadow-2xs cursor-pointer flex items-center gap-1"
                                  disabled={busy === i.id}
                                  onClick={() => simpanSatu(i)}
                                >
                                  <Check className="size-3 stroke-[3]" />
                                  {busy === i.id ? "..." : "Simpan"}
                                </button>
                              )}

                              {/* Panel Validasi untuk Leader & Bayu */}
                              {bisaValidasi && r && r.status === "diajukan" && (
                                <div className="flex flex-col gap-1 pt-1 border-t border-line/60 w-full">
                                  <input
                                    className="input h-6 text-[10px] bg-[var(--surface)] w-full"
                                    placeholder="Alasan tolak..."
                                    aria-label={`Alasan tolak ${i.name}`}
                                    value={alasan[r.id] ?? ""}
                                    onChange={(e) => setAlasan((a) => ({ ...a, [r.id]: e.target.value }))}
                                  />
                                  <div className="flex items-center justify-center gap-1">
                                    <button
                                      type="button"
                                      className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-bold h-6 px-2 text-[10px] rounded shadow-xs cursor-pointer"
                                      disabled={busy === i.id}
                                      onClick={() => validasi(r, "valid")}
                                    >
                                      Valid
                                    </button>
                                    <button
                                      type="button"
                                      className="btn border border-rose-500 text-rose-500 hover:bg-rose-500/10 font-bold h-6 px-2 text-[10px] rounded cursor-pointer"
                                      disabled={busy === i.id}
                                      onClick={() => validasi(r, "ditolak")}
                                    >
                                      Tolak
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    });
                  })}
                </tbody>

                {/* TFOOT: FOOTER ALA SPREADSHEET DENGAN HIGHLIGHT SKOR KPI */}
                <tfoot>
                  <tr className="border-t-2 border-line bg-sunken font-black text-xs divide-x divide-line">
                    <td colSpan={3} className="py-3 px-4 text-left font-black uppercase tracking-wider text-muted">
                      Total Akumulasi & Catatan Penilaian
                    </td>
                    {/* Total Bobot */}
                    <td className="py-3 px-2 text-center text-main font-black tabular-nums">
                      {fmt(totalBobot, 0)}
                    </td>
                    {/* Target */}
                    <td className="py-3 px-2 text-center text-emerald-500 font-black tabular-nums bg-emerald-500/10 border-x-2 border-emerald-500/30">
                      –
                    </td>
                    <td className="py-3 px-2 text-center text-muted">–</td>
                    {/* Realisasi Terisi */}
                    <td className="py-3 px-2 text-center text-blue-500 font-black tabular-nums bg-blue-500/10 border-x-2 border-blue-500/30">
                      {liveRows.filter((x) => x.valStr.trim() !== "").length} Terisi
                    </td>
                    <td className="py-3 px-2 text-center text-muted">–</td>
                    <td className="py-3 px-2 text-center text-muted">–</td>
                    <td className="py-3 px-2 text-center text-muted">–</td>
                    {/* Rata-rata Skor */}
                    <td className="py-3 px-2 text-center font-black tabular-nums text-main">
                      {fmt(avgSkor, 0)}
                    </td>
                    {/* SKOR KPI TOTAL (HIGHLIGHT BIRU/CYAN SEPERTI DI EXCEL) */}
                    <td className="py-2 px-1 text-center bg-cyan-500/20 border-2 border-cyan-500 text-cyan-500 dark:text-cyan-300 font-black text-sm tabular-nums shadow-xs">
                      {fmt(total, 1)}
                    </td>
                    <td colSpan={2} className="py-2 px-3 text-center">
                      {bisaIsi && (
                        <button
                          type="button"
                          className="btn bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold h-8 px-4 text-xs rounded-xl shadow-xs cursor-pointer flex items-center justify-center gap-1.5 w-full"
                          disabled={savingAll || isPending}
                          onClick={simpanSemua}
                        >
                          <Save className="size-3.5" />
                          {savingAll ? "Menyimpan..." : "Simpan Semua Capaian"}
                        </button>
                      )}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
