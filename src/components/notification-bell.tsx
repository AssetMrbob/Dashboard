"use client";
import { useId, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Notification } from "@/lib/types";
import { formatTime } from "@/lib/date";
import { pesanError } from "@/lib/errors";
import { Dialog } from "@/components/dialog";
import { StatusMessage } from "@/components/status-message";

export function NotificationBell({ initial }: { initial: Notification[] }) {
  const [items, setItems] = useState(initial);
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
    const { error } = await createClient().from("notifications").update({ read_at: now }).in("id", ids);
    if (error) {
      // Gagal: kembalikan hanya notifikasi yang tadi ditandai, jangan anggap sudah dibaca.
      setItems((xs) => xs.map((n) => (ids.includes(n.id) && n.read_at === now ? { ...n, read_at: null } : n)));
      setError(`Notifikasi belum ditandai dibaca. ${pesanError(error)}`);
    }
  }

  return (
    <>
      <button className="btn-ghost h-9 px-2 relative" aria-haspopup="dialog" aria-expanded={open} aria-controls={panelId}
        onClick={() => { setOpen(true); void markAll(); }}
        aria-label={unread ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}>
        <Bell className="size-[18px]" strokeWidth={1.75} />
        {unread > 0 && (
          <span aria-hidden className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-merah text-white dark:text-black text-[10px] font-semibold grid place-items-center">{unread}</span>
        )}
      </button>
      <Dialog id={panelId} open={open} onClose={() => setOpen(false)} title="Notifikasi" variant="panel">
        <StatusMessage message={error} onClose={() => setError("")} className="px-4 pt-2" />
        <ul className="mt-2 border-t border-line divide-y divide-[var(--border)]">
          {items.length === 0 && <li className="px-4 py-6 text-sm text-muted text-center">Belum ada notifikasi</li>}
          {items.map((n) => (
            <li key={n.id}>
              <Link href={n.link ?? "#"} onClick={() => setOpen(false)} className="block px-4 py-3 hover:bg-black/[.02] dark:hover:bg-white/[.03]">
                <div className="text-[13px] font-medium">{n.title}</div>
                {n.body && <div className="text-xs text-muted mt-0.5">{n.body}</div>}
                <div className="text-[11px] text-muted mt-1">{formatTime(n.created_at)}</div>
              </Link>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
