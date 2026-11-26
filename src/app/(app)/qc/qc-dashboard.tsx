"use client";

import { useMemo, useState, useTransition } from "react";
import clsx from "clsx";
import { FileText, Image as ImageIcon, Plus, Send, Video, X } from "lucide-react";
import type { Profile } from "@/lib/types";
import {
  hitungNilaiRevisi,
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
  const [activeId, setActiveId] = useState<string | null>(null);
  const [viewRound, setViewRound] = useState<string | null>(null);
  const [draftAnn, setDraftAnn] = useState<QcAnnotation[]>([]);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [showPanel, setShowPanel] = useState(true);
  const [statusFilter, setStatusFilter] = useState("semua");
  const [typeFilter, setTypeFilter] = useState("semua");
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
          {/* Header */}
          <div className="h-14 px-4 sm:px-6 border-b border-white/10 bg-[#16181d] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setActiveId(null);
                  setSelectedAnnId(null);
                }}
                className="btn-outline !h-8 px-3 text-xs shrink-0 border-white/20 text-white hover:bg-white/10"
              >
                <X className="size-4" />
                Tutup
              </button>
              <h2 className="text-sm sm:text-base font-black truncate text-white">{active.title}</h2>
              <span
                className={clsx(
                  "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border shrink-0",
                  QC_STATUS_CONFIG[active.status].badgeCls
                )}
              >
                {QC_STATUS_CONFIG[active.status].label}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Putaran Dropdown */}
              <div className="w-44 sm:w-52">
                <CustomDropdown
                  value={shown?.id ?? ""}
                  onChange={(val) => val && setViewRound(val)}
                  options={active.rounds.map((r) => ({
                    value: r.id,
                    label: `Lapis ${QC_LAYER_LABEL[r.layer]} · Putaran ${r.round_no}`,
                  }))}
                  clearable={false}
                  size="sm"
                  triggerClassName="!h-8 text-xs font-semibold bg-[#1a1d24] border-white/15 text-white"
                />
              </div>

              {/* Toggle Panel Button */}
              <button
                type="button"
                onClick={() => setShowPanel(!showPanel)}
                className={clsx(
                  "btn-outline !h-8 px-3 text-xs shrink-0 font-bold transition-all",
                  showPanel
                    ? "bg-blue-600 text-white border-blue-500 shadow-xs"
                    : "border-white/20 text-white hover:bg-white/10"
                )}
              >
                Revisi & Nilai ({(shownEditable ? draftAnn : shown?.annotations ?? []).length})
              </button>
            </div>
          </div>

          {/* Subheader info bar */}
          <div className="px-4 py-2 border-b border-white/10 bg-[#12141a] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-300">
            <span><span className="text-gray-400">Pembuat:</span> <strong className="text-white">{active.creator_name}</strong></span>
            <span><span className="text-gray-400">Leader:</span> <strong className="text-white">{active.target_leader_name}</strong></span>
            <span><span className="text-gray-400">Tipe:</span> <strong className="capitalize text-white">{active.type}</strong> · {active.format}</span>
            {active.type === "video" && (
              <span className="ml-auto text-blue-400 font-medium hidden sm:inline">
                💡 Tip: Pause video di detik yang salah, klik di frame untuk menandai titik revisi
              </span>
            )}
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
                canResubmit={active.creator_id === me.id || me.role === "super_admin"}
                onDone={(m) => {
                  setDraftAnn([]);
                  setSelectedAnnId(null);
                  setViewRound(null);
                  info(m);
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
      </div>

      {filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-muted">Belum ada karya yang cocok dengan filter ini.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { setActiveId(item.id); setViewRound(null); setDraftAnn([]); }}
              className="card card-hover text-left p-5 flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-sunken text-muted">
                    {item.type} · {item.format}
                  </span>
                  <span className={clsx("px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border", QC_STATUS_CONFIG[item.status].badgeCls)}>
                    {QC_STATUS_CONFIG[item.status].label}
                  </span>
                </div>
                <h3 className="font-extrabold text-sm line-clamp-2">{item.title}</h3>
              </div>
              <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  <strong>{item.creator_name}</strong>
                  <span className="text-muted"> → {item.target_leader_name}{item.layer === 2 ? " → SPV" : ""}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="text-muted">{item.total_revisi} revisi</span>
                  {item.jenis && (
                    <span className={clsx("px-2 py-0.5 rounded-full border font-bold", QC_JENIS_CONFIG[item.jenis].badgeCls)}>
                      {QC_JENIS_CONFIG[item.jenis].label}
                    </span>
                  )}
                </span>
              </div>
            </button>
          ))}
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
