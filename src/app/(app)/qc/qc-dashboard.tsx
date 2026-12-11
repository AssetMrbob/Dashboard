"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import {
  Award,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  LayoutList,
  Plus,
  RotateCcw,
  Send,
  Tag,
  Video,
  X,
} from "lucide-react";
import type { Profile } from "@/lib/types";
import {
  hitungNilaiRevisi,
  jenisProject,
  labelNilaiRevisi,
  QC_JENIS_CONFIG,
  QC_LAYER_LABEL,
  QC_STATUS_CONFIG,
  driveEmbedUrl,
  tallyDariItems,
  type QcAnnotation,
  type QcItem,
  type QcType,
} from "@/lib/qc";
import { Dialog } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { QcRevisionPanel } from "@/components/qc/qc-revision-panel";
import { DriveAnnotator } from "@/components/qc/drive-annotator";
import { CustomDropdown } from "@/components/custom-dropdown";
import { submitQc } from "./actions";

export interface LeaderOption {
  id: string;
  nickname: string;
  job_title: string;
  role: string;
  team_name: string | null;
}

const TIPE: { id: QcType; label: string; icon: typeof ImageIcon }[] = [
  { id: "desain", label: "Desain", icon: ImageIcon },
  { id: "video", label: "Video", icon: Video },
  { id: "naskah", label: "Naskah", icon: FileText },
];

export function QcDashboard({
  me,
  items,
  leaders,
  loadError,
}: {
  me: Profile;
  items: QcItem[];
  leaders: LeaderOption[];
  loadError: boolean;
}) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [viewRound, setViewRound] = useState<string | null>(null);
  const [draftAnn, setDraftAnn] = useState<QcAnnotation[]>([]);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(true);
  const [statusFilter, setStatusFilter] = useState("semua");
  const [typeFilter, setTypeFilter] = useState("semua");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState("");

  const [title, setTitle] = useState("");
  const [type, setType] = useState<QcType>("desain");
  const [format, setFormat] = useState("Request");
  const [leader, setLeader] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");

  const pilihanLeader = leaders.filter((l) => l.id !== me.id);
  const active = items.find((i) => i.id === activeId) ?? null;
  const aktifRounds = active?.rounds ?? [];
  const shown = aktifRounds.find((r) => r.id === viewRound) ?? aktifRounds.at(-1) ?? null;
  const bisaMenilai = !!active && (active.layer === 1 ? (me.role === "leader" || me.role === "super_admin") && active.creator_id !== me.id : me.role === "super_admin");
  // Penanda hanya bisa diedit pada putaran terbuka yang sedang dinilai oleh penilai yang berhak.
  const shownEditable = !!shown && bisaMenilai && active!.status === "menunggu" && shown.decision === null;
  const isLeaderOrAdmin = me.role === "leader" || me.role === "super_admin";

  const filtered = useMemo(
    () =>
      items.filter(
        (i) => (statusFilter === "semua" || i.status === statusFilter) && (typeFilter === "semua" || i.type === typeFilter),
      ),
    [items, statusFilter, typeFilter],
  );

  const stats = useMemo(() => {
    const tally = tallyDariItems(items);
    const nilai = hitungNilaiRevisi(tally);
    return {
      total: items.length,
      menunggu: items.filter((i) => i.status === "menunggu").length,
      revisi: items.filter((i) => i.status === "revisi").length,
      acc: items.filter((i) => i.status === "acc").length,
      nilai,
    };
  }, [items]);

  const info = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 6000);
  };

  const kirim = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    start(async () => {
      const r = await submitQc({ title, type, format, leader: leader || pilihanLeader[0]?.id, url, note });
      if (!r.ok) return setFormError(r.message);
      setOpen(false);
      setTitle("");
      setUrl("");
      setNote("");
      info(r.message);
    });
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div role="status" className="fixed top-3 inset-x-3 sm:inset-x-auto sm:right-6 sm:w-96 z-[60] p-3.5 rounded-2xl bg-[var(--surface)] border border-emerald-500/40 shadow-lg text-emerald-700 dark:text-emerald-400 font-bold text-xs flex items-center justify-between gap-3">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast("")} aria-label="Tutup" className="cursor-pointer">
            <X className="size-4" />
          </button>
        </div>
      )}
      {loadError && (
        <div role="alert" className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs font-semibold">
          Data QC belum bisa dimuat. Coba muat ulang halaman.
        </div>
      )}

      {active && (
        <div className="fixed inset-0 z-50 bg-[#0c0e12] text-main flex flex-col overflow-hidden">
          {/* Floating Back / Close Button */}
          <div className="absolute top-3 left-3 z-50 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveId(null);
                setSelectedAnnId(null);
              }}
              className="px-3.5 h-9 rounded-full bg-[#16181d]/90 hover:bg-[#222631] text-white font-bold text-xs shadow-2xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <X className="size-4" />
              <span>Kembali</span>
            </button>
          </div>

          {/* Main workspace */}
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden relative">
            {/* Center Canvas */}
            <div className="flex-1 min-h-0 flex flex-col relative overflow-hidden bg-[#0b0d11]">
              {shown && (
                <DriveAnnotator
                  key={shown.id}
                  embedUrl={driveEmbedUrl(shown.file_url)}
                  fileUrl={shown.file_url}
                  type={active.type}
                  annotations={shownEditable ? draftAnn : shown.annotations}
                  editable={shownEditable}
                  onChange={setDraftAnn}
                  authorName={me.nickname}
                  activeAnnotationId={selectedAnnId}
                  onSelectAnnotation={(ann) => setSelectedAnnId(ann ? ann.id : null)}
                />
              )}
            </div>

            {/* Right Panel: Revisions & Decision Form */}
            {showPanel && (
              <QcRevisionPanel
                key={active.id + active.rounds.length + active.status + (shown?.id ?? "")}
                item={active}
                viewerId={me.id}
                shownRound={shown}
                canReview={
                  active.layer === 1
                    ? isLeaderOrAdmin && active.creator_id !== me.id
                    : me.role === "super_admin"
                }
                canForward={
                  isLeaderOrAdmin &&
                  active.creator_id !== me.id &&
                  leaders.find((l) => l.id === active.target_leader_id)?.role !== "super_admin"
                }
                annotations={draftAnn}
                activeAnnotationId={selectedAnnId}
                onSelectAnnotation={(ann) => setSelectedAnnId(ann ? ann.id : null)}
                onDeleteAnnotation={(id) => setDraftAnn((prev) => prev.filter((a) => a.id !== id))}
                onSelectRound={(val) => setViewRound(val)}
                canResubmit={active.creator_id === me.id || me.role === "super_admin"}
                onDone={(m) => {
                  setDraftAnn([]);
                  setSelectedAnnId(null);
                  setViewRound(null);
                  info(m);
                  router.refresh();
                }}
              />
            )}
          </div>
        </div>
      )}

      <PageHeader
        title="Quality Control (QC)"
        subtitle="Ajukan hasil karya, leader menilai dan meminta revisi, dihitung sampai ACC."
        action={
          <button type="button" onClick={() => { setFormError(""); setOpen(true); }} className="btn-primary">
            <Plus className="size-4" />
            Ajukan QC Baru
          </button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {[
          { l: "Total Karya", v: stats.total, c: "text-main" },
          { l: "Menunggu Review", v: stats.menunggu, c: "text-amber-600" },
          { l: "Perlu Revisi", v: stats.revisi, c: "text-rose-600" },
          { l: "ACC", v: stats.acc, c: "text-emerald-600" },
        ].map((s) => (
          <div key={s.l} className="card p-4">
            <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">{s.l}</span>
            <div className={clsx("text-3xl font-black mt-1 tabular-nums", s.c)}>{s.v}</div>
          </div>
        ))}
        <div className="card p-4 col-span-2 lg:col-span-1">
          <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Nilai Revisi</span>
          <div className="text-3xl font-black mt-1 tabular-nums">{stats.nilai === null ? "–" : stats.nilai}</div>
          <span className="text-[11px] text-muted">
            {stats.nilai === null ? "Belum ada karya ACC" : labelNilaiRevisi(stats.nilai)}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-sunken border border-line text-xs font-semibold">
          {[
            ["semua", "Semua Status"],
            ["menunggu", "Menunggu"],
            ["revisi", "Perlu Revisi"],
            ["acc", "ACC"],
            ["ditolak", "Ditolak"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className={clsx("px-3 py-1.5 rounded-xl cursor-pointer", statusFilter === id ? "bg-[var(--surface)] text-main font-bold shadow-xs" : "text-muted hover:text-main")}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[{ id: "semua", label: "Semua Tipe", icon: null as typeof ImageIcon | null }, ...TIPE].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={clsx(
                  "h-8 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer",
                  typeFilter === t.id ? "bg-kobalt text-white dark:text-black border-kobalt" : "border-line text-muted hover:text-main",
                )}
              >
                {t.icon && <t.icon className="size-3.5" />}
                {t.label}
              </button>
            ))}
          </div>

          {/* Toggle Mode Tampilan: Baris Kolom (Table) vs Kartu (Grid) */}
          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-sunken border border-line">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={clsx(
                "h-7 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                viewMode === "table" ? "bg-surface text-main shadow-xs" : "text-muted hover:text-main"
              )}
              title="Tampilan Baris Kolom (Tabel)"
            >
              <LayoutList className="size-3.5" />
              <span>Tabel</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={clsx(
                "h-7 px-2.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors",
                viewMode === "grid" ? "bg-surface text-main shadow-xs" : "text-muted hover:text-main"
              )}
              title="Tampilan Kartu (Grid)"
            >
              <LayoutGrid className="size-3.5" />
              <span>Kartu</span>
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">Belum ada karya yang cocok dengan filter ini.</div>
      ) : viewMode === "table" ? (
        /* TAMPILAN BARIS KOLOM (TABEL) DENGAN PILL TERPISAH */
        <div className="card overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[920px]">
              <thead>
                <tr className="border-b border-line bg-sunken/70 text-[11px] font-black uppercase tracking-wider text-muted">
                  <th className="py-3 px-4">Karya & Format</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Revisi Apa Aja</th>
                  <th className="py-3 px-3">Berapa Kali</th>
                  <th className="py-3 px-3">Skor Revisi</th>
                  <th className="py-3 px-3">Alur Review</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((item) => {
                  const kategoriList = Array.from(
                    new Set(item.rounds.flatMap((r) => r.kategori || []).filter(Boolean))
                  );
                  const isAcc = item.status === "acc" || Boolean(item.acc_at);
                  const jenisAkhir = item.jenis || jenisProject(item.rounds);
                  const skor = isAcc
                    ? jenisAkhir === "no_revisi"
                      ? 100
                      : jenisAkhir === "minor"
                      ? 50
                      : 0
                    : null;
                  const labelSkor = skor !== null ? labelNilaiRevisi(skor) : null;
                  const IconTipe =
                    item.type === "video"
                      ? Video
                      : item.type === "desain"
                      ? ImageIcon
                      : FileText;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setActiveId(item.id);
                        setViewRound(null);
                        setDraftAnn([]);
                      }}
                      className="hover:bg-sunken/50 transition-colors cursor-pointer group"
                    >
                      {/* 1. Karya & Format (Pill Terpisah) */}
                      <td className="py-3.5 px-4 font-bold text-main max-w-[280px]">
                        <div className="space-y-1">
                          <p className="font-extrabold text-sm text-main group-hover:text-kobalt transition-colors line-clamp-1">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="chip text-[10px] font-bold text-main">
                              <IconTipe className="size-3 text-kobalt" />
                              {item.type}
                            </span>
                            <span className="chip text-[10px] text-muted">
                              {item.format}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* 2. Status Karya */}
                      <td className="py-3.5 px-3">
                        <span
                          className={clsx(
                            "badge-soft border font-extrabold text-[11px] whitespace-nowrap",
                            QC_STATUS_CONFIG[item.status].badgeCls
                          )}
                        >
                          {QC_STATUS_CONFIG[item.status].label}
                        </span>
                      </td>

                      {/* 3. Revisi Apa Aja (Kategori Koreksi) */}
                      <td className="py-3.5 px-3 max-w-[240px]">
                        {kategoriList.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {kategoriList.slice(0, 2).map((k) => (
                              <span
                                key={k}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25 whitespace-nowrap"
                              >
                                • {k}
                              </span>
                            ))}
                            {kategoriList.length > 2 && (
                              <span className="chip text-[9px] text-muted">
                                +{kategoriList.length - 2} lagi
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted text-[11px] italic">
                            {item.total_revisi === 0 ? "Belum ada revisi" : "Koreksi umum"}
                          </span>
                        )}
                      </td>

                      {/* 4. Berapa Kali Revisi */}
                      <td className="py-3.5 px-3">
                        <span className="chip font-bold text-main whitespace-nowrap">
                          <RotateCcw className="size-3 text-kobalt" />
                          {item.total_revisi === 0 ? "0x (Langsung ACC)" : `${item.total_revisi}x Revisi`}
                        </span>
                      </td>

                      {/* 5. Skor Revisi Kalau Sudah Selesai */}
                      <td className="py-3.5 px-3">
                        {isAcc && skor !== null ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black border bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 whitespace-nowrap">
                              <Award className="size-3" />
                              {skor} / 100
                            </span>
                            <span
                              className={clsx(
                                "inline-block px-1.5 py-0.2 rounded text-[10px] font-bold border whitespace-nowrap",
                                QC_JENIS_CONFIG[jenisAkhir].badgeCls
                              )}
                            >
                              {QC_JENIS_CONFIG[jenisAkhir].label}
                            </span>
                          </div>
                        ) : item.status === "ditolak" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border bg-rose-500/10 text-rose-600 border-rose-500/30">
                            0 / 100 · Ditolak
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 whitespace-nowrap">
                            Dalam Proses
                          </span>
                        )}
                      </td>

                      {/* 6. Alur Review */}
                      <td className="py-3.5 px-3">
                        <div className="text-xs space-y-0.5">
                          <p className="font-bold text-main">{item.creator_name}</p>
                          <p className="text-muted text-[11px] flex items-center gap-1">
                            <span>→ {item.target_leader_name}</span>
                            {item.layer === 2 && (
                              <span className="chip text-[9px] text-kobalt font-bold">SPV</span>
                            )}
                          </p>
                        </div>
                      </td>

                      {/* 7. Aksi */}
                      <td className="py-3.5 px-4 text-right">
                        <span className="btn btn-outline !h-8 !px-2.5 text-xs font-bold gap-1 text-kobalt group-hover:bg-kobalt group-hover:text-white dark:group-hover:text-black transition-colors whitespace-nowrap inline-flex items-center">
                          Review <ChevronRight className="size-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* TAMPILAN KARTU (GRID) DENGAN PILL & METADATA LENGKAP */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const kategoriList = Array.from(
              new Set(item.rounds.flatMap((r) => r.kategori || []).filter(Boolean))
            );
            const isAcc = item.status === "acc" || Boolean(item.acc_at);
            const jenisAkhir = item.jenis || jenisProject(item.rounds);
            const skor = isAcc
              ? jenisAkhir === "no_revisi"
                ? 100
                : jenisAkhir === "minor"
                ? 50
                : 0
              : null;
            const IconTipe =
              item.type === "video"
                ? Video
                : item.type === "desain"
                ? ImageIcon
                : FileText;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => { setActiveId(item.id); setViewRound(null); setDraftAnn([]); }}
                className="card card-hover text-left p-5 flex flex-col justify-between gap-3.5 cursor-pointer"
              >
                <div className="space-y-3">
                  {/* Row 1: Format & Status Pill Terpisah */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="chip text-[10px] font-bold text-main">
                        <IconTipe className="size-3 text-kobalt" />
                        {item.type}
                      </span>
                      <span className="chip text-[10px] text-muted">
                        {item.format}
                      </span>
                    </div>
                    <span className={clsx("badge-soft border font-extrabold text-[10px]", QC_STATUS_CONFIG[item.status].badgeCls)}>
                      {QC_STATUS_CONFIG[item.status].label}
                    </span>
                  </div>

                  {/* Judul Karya */}
                  <h3 className="font-extrabold text-sm line-clamp-2 text-main">{item.title}</h3>

                  {/* Revisi Apa Aja (Kategori) */}
                  {kategoriList.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {kategoriList.slice(0, 3).map((k) => (
                        <span
                          key={k}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/25"
                        >
                          • {k}
                        </span>
                      ))}
                      {kategoriList.length > 3 && (
                        <span className="chip text-[9px] text-muted">+{kategoriList.length - 3} lagi</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Kartu: Alur, Berapa Kali, & Skor Revisi */}
                <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    <strong>{item.creator_name}</strong>
                    <span className="text-muted"> → {item.target_leader_name}{item.layer === 2 ? " (SPV)" : ""}</span>
                  </span>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="chip font-bold text-main">
                      <RotateCcw className="size-2.5 text-kobalt" />
                      {item.total_revisi}x
                    </span>

                    {isAcc && skor !== null ? (
                      <span className={clsx("px-2 py-0.5 rounded-full border font-black text-[10px]", QC_JENIS_CONFIG[jenisAkhir].badgeCls)}>
                        {skor} pts · {QC_JENIS_CONFIG[jenisAkhir].label}
                      </span>
                    ) : item.status === "ditolak" ? (
                      <span className="px-2 py-0.5 rounded-full border font-bold text-[10px] bg-rose-500/10 text-rose-600 border-rose-500/30">
                        Ditolak
                      </span>
                    ) : (
                      <span className="chip text-[10px] text-amber-600 dark:text-amber-400">
                        Proses QC
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} title="Ajukan QC Konten">
        <form onSubmit={kirim} className="p-5 space-y-4 text-xs">
          <div>
            <label className="label" htmlFor="qc-title">Judul konten / proyek *</label>
            <input id="qc-title" required maxLength={200} className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <span className="label">Tipe karya *</span>
            <div className="grid grid-cols-3 gap-2">
              {TIPE.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={type === t.id}
                  onClick={() => setType(t.id)}
                  className={clsx("p-2.5 rounded-2xl border flex flex-col items-center gap-1 cursor-pointer", type === t.id ? "border-kobalt bg-kobalt-soft text-kobalt font-black" : "border-line text-muted")}
                >
                  <t.icon className="size-4" />
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label">Platform / format</label>
              <CustomDropdown
                value={format}
                onChange={(val) => val && setFormat(val)}
                options={["Request", "Instagram", "TikTok", "YouTube", "Iklan"].map((f) => ({
                  value: f,
                  label: f,
                }))}
                clearable={false}
                size="sm"
                triggerClassName="h-9 font-semibold"
              />
            </div>
            <div>
              <label className="label">Kirim kepada *</label>
              <CustomDropdown
                value={leader || pilihanLeader[0]?.id || ""}
                onChange={(val) => val && setLeader(val)}
                options={pilihanLeader.map((l) => ({
                  value: l.id,
                  label: `${l.nickname} — ${l.job_title}`,
                }))}
                clearable={false}
                size="sm"
                triggerClassName="h-9 font-semibold"
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="qc-link">Link karya (Google Drive / Figma / Canva) *</label>
            <input id="qc-link" type="url" required className="input" placeholder="https://drive.google.com/…" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="qc-catatan">Catatan (opsional)</label>
            <textarea id="qc-catatan" rows={2} maxLength={2000} className="textarea w-full" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {formError && <p role="alert" className="text-rose-600 font-semibold">{formError}</p>}
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button type="button" onClick={() => { setOpen(false); setFormError(""); }} className="btn-ghost">Batal</button>
            <button type="submit" disabled={pending || pilihanLeader.length === 0} className="btn-primary">
              <Send className="size-4" />
              Kirim Pengajuan
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
