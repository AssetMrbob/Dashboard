"use client";

import { useId, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Search,
  Tag,
  Target,
  Trash2,
  Video,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Notification } from "@/lib/types";
import { formatTime } from "@/lib/date";
import { pesanError } from "@/lib/errors";
import { Dialog } from "@/components/dialog";
import { StatusMessage } from "@/components/status-message";
import clsx from "clsx";

function getNotificationMeta(n: Notification) {
  const kind = (n.kind || "").toLowerCase();
  const link = (n.link || "").toLowerCase();
  const title = (n.title || "").toLowerCase();
  const body = (n.body || "").toLowerCase();

  // 1. Quality Control (QC)
  if (
    kind.startsWith("qc") ||
    link.includes("/qc") ||
    title.includes("qc") ||
    body.includes("qc") ||
    title.includes("revisi")
  ) {
    let subTag = "QC Review";
    let subCls = "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20";
    if (kind === "qc_revisi" || title.includes("revisi diminta") || body.includes("catatan revisi")) {
      subTag = "Revisi Diminta";
      subCls = "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20";
    } else if (kind === "qc_acc" || title.includes("acc") || body.includes("acc")) {
      subTag = "ACC Disetujui";
      subCls = "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
    } else if (kind === "qc_pengajuan" || title.includes("pengajuan")) {
      subTag = "Pengajuan Baru";
      subCls = "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";
    } else if (kind === "qc_ditolak" || title.includes("ditolak")) {
      subTag = "Ditolak";
      subCls = "bg-gray-500/10 text-gray-400 border-gray-500/20";
    }

    return {
      module: "Quality Control",
      subTag,
      subCls,
      icon: "🔍",
      badgeCls: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
    };
  }

  // 2. To-Do / Approval
  if (
    kind === "approval" ||
    link.includes("/todo") ||
    title.includes("persetujuan") ||
    title.includes("to-do") ||
    body.includes("persetujuan")
  ) {
    return {
      module: "To-Do & Approval",
      subTag: "Persetujuan",
      subCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      icon: "✅",
      badgeCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    };
  }

  // 3. Laporan Harian
  if (kind.includes("laporan") || link.includes("/laporan") || title.includes("laporan")) {
    return {
      module: "Laporan Harian",
      subTag: "Laporan",
      subCls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
      icon: "📝",
      badgeCls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    };
  }

  // 4. Target Mingguan
  if (kind.includes("target") || link.includes("/target") || title.includes("target") || title.includes("proyek")) {
    return {
      module: "Target Mingguan",
      subTag: "Proyek",
      subCls: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
      icon: "🎯",
      badgeCls: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
    };
  }

  // 5. Kalender Konten
  if (kind.includes("kalender") || link.includes("/kalender") || title.includes("kalender") || title.includes("produksi")) {
    return {
      module: "Kalender Konten",
      subTag: "Produksi",
      subCls: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
      icon: "📅",
      badgeCls: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
    };
  }

  // 6. Naskah
  if (link.includes("/naskah") || title.includes("naskah")) {
    return {
      module: "Naskah Konten",
      subTag: "Naskah",
      subCls: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
      icon: "📄",
      badgeCls: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
    };
  }

  // Fallback Sistem
  return {
    module: "Sistem",
    subTag: "Info",
    subCls: "bg-sunken text-muted border-line",
    icon: "🔔",
    badgeCls: "bg-sunken text-muted border-line",
  };
}

export function NotificationBell({ initial }: { initial: Notification[] }) {
  const [items, setItems] = useState<Notification[]>(initial);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const panelId = useId();
  const unread = items.filter((n) => !n.read_at).length;

  async function markAll() {
    const ids = items.filter((n) => !n.read_at).map((n) => n.id);
    if (!ids.length) return;
    const now = new Date().toISOString();
    setError("");
    setItems((xs) => xs.map((n) => (ids.includes(n.id) ? { ...n, read_at: now } : n)));
    const { error: err } = await createClient().from("notifications").update({ read_at: now }).in("id", ids);
    if (err) {
      setItems((xs) => xs.map((n) => (ids.includes(n.id) && n.read_at === now ? { ...n, read_at: null } : n)));
      setError(`Gagal menandai dibaca: ${pesanError(err)}`);
    }
  }

  async function deleteNotif(id: string, e?: React.MouseEvent) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const prev = items;
    setItems((xs) => xs.filter((n) => n.id !== id));
    setError("");
    const { error: err } = await createClient().from("notifications").delete().eq("id", id);
    if (err) {
      setItems(prev);
      setError(`Gagal menghapus notifikasi: ${pesanError(err)}`);
    }
  }

  async function deleteAll() {
    const ids = items.map((n) => n.id);
    if (!ids.length) return;
    const prev = items;
    setItems([]);
    setError("");
    const { error: err } = await createClient().from("notifications").delete().in("id", ids);
    if (err) {
      setItems(prev);
      setError(`Gagal menghapus semua notifikasi: ${pesanError(err)}`);
    }
  }

  return (
    <>
      <button
        className="btn-ghost h-9 px-2 relative"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen(true);
          void markAll();
        }}
        aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
      >
        <Bell className="size-[18px]" strokeWidth={1.75} />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-merah text-white dark:text-black text-[10px] font-semibold grid place-items-center animate-pulse"
          >
            {unread}
          </span>
        )}
      </button>

      <Dialog
        id={panelId}
        open={open}
        onClose={() => setOpen(false)}
        title="Pemberitahuan & Notifikasi"
        variant="panel"
        className="w-84 sm:w-96"
      >
        <div className="flex items-center justify-between px-4 py-2 border-b border-line bg-sunken/40">
          <span className="text-xs font-bold text-muted">
            {items.length === 0 ? "Tidak ada notifikasi" : `${items.length} Notifikasi`}
          </span>

          <div className="flex items-center gap-1.5">
            {unread > 0 && (
              <button
                type="button"
                onClick={markAll}
                className="text-[11px] font-bold text-kobalt hover:underline cursor-pointer flex items-center gap-1"
                title="Tandai semua sudah dibaca"
              >
                <CheckCheck className="size-3.5" />
                Tandai dibaca
              </button>
            )}

            {items.length > 0 && (
              <button
                type="button"
                onClick={deleteAll}
                className="text-[11px] font-bold text-muted hover:text-rose-600 transition-colors cursor-pointer flex items-center gap-1 pl-1.5 border-l border-line"
                title="Hapus semua notifikasi"
              >
                <Trash2 className="size-3" />
                Hapus semua
              </button>
            )}
          </div>
        </div>

        <StatusMessage message={error} onClose={() => setError("")} className="px-4 pt-2" />

        <ul className="divide-y divide-line max-h-[65dvh] overflow-y-auto">
          {items.length === 0 ? (
            <li className="px-4 py-8 text-center text-muted space-y-2">
              <Bell className="size-7 mx-auto opacity-30" />
              <p className="text-sm font-semibold text-main">Belum ada notifikasi</p>
              <p className="text-xs">Aktivitas QC, to-do, dan tugas akan muncul di sini.</p>
            </li>
          ) : (
            items.map((n) => {
              const meta = getNotificationMeta(n);
              const isUnread = !n.read_at;

              return (
                <li
                  key={n.id}
                  className={clsx(
                    "group relative transition-colors hover:bg-sunken/60",
                    isUnread && "bg-kobalt/[0.03]"
                  )}
                >
                  <Link
                    href={n.link ?? "#"}
                    onClick={() => setOpen(false)}
                    className="block px-4 py-3 space-y-1.5"
                  >
                    {/* Header baris: Badge kategori modul & subtag status */}
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Pill Modul: e.g. Quality Control, To-Do, dll */}
                        <span
                          className={clsx(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border",
                            meta.badgeCls
                          )}
                        >
                          <span>{meta.icon}</span>
                          <span>{meta.module}</span>
                        </span>

                        {/* Pill Subtag: e.g. Revisi Diminta, ACC, Persetujuan */}
                        <span
                          className={clsx(
                            "inline-block px-1.5 py-0.2 rounded-md text-[10px] font-bold border",
                            meta.subCls
                          )}
                        >
                          {meta.subTag}
                        </span>
                      </div>

                      {/* Tombol Hapus Notif */}
                      <button
                        type="button"
                        onClick={(e) => deleteNotif(n.id, e)}
                        className="p-1 rounded-md text-muted hover:text-rose-600 hover:bg-rose-500/10 transition-colors opacity-70 group-hover:opacity-100"
                        title="Hapus notifikasi ini"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>

                    {/* Judul Notifikasi */}
                    <div className="flex items-start gap-1.5">
                      {isUnread && (
                        <span className="size-1.5 rounded-full bg-kobalt shrink-0 mt-1.5" title="Belum dibaca" />
                      )}
                      <div className="text-xs font-bold text-main leading-snug break-words">
                        {n.title}
                      </div>
                    </div>

                    {/* Isi Pesan */}
                    {n.body && (
                      <div className="text-[11px] text-muted leading-relaxed line-clamp-2 break-words">
                        {n.body}
                      </div>
                    )}

                    {/* Footer: Waktu & Link Akses */}
                    <div className="flex items-center justify-between pt-0.5 text-[10px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-2.5" />
                        {formatTime(n.created_at)}
                      </span>
                      {n.link && (
                        <span className="inline-flex items-center gap-0.5 font-bold text-kobalt group-hover:underline">
                          Lihat detail <ExternalLink className="size-2.5" />
                        </span>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })
          )}
        </ul>
      </Dialog>
    </>
  );
}
