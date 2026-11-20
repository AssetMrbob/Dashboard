"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Notification } from "@/lib/types";
import { formatTime } from "@/lib/date";

export function NotificationBell({ initial }: { initial: Notification[] }) {
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = items.filter((n) => !n.read_at).length;

  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function markAll() {
    const ids = items.filter((n) => !n.read_at).map((n) => n.id);
    if (!ids.length) return;
    const now = new Date().toISOString();
    setItems((xs) => xs.map((n) => ({ ...n, read_at: n.read_at ?? now })));
    await createClient().from("notifications").update({ read_at: now }).in("id", ids);
  }

  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost h-9 px-2 relative" onClick={() => { setOpen(!open); if (!open) markAll(); }} aria-label="Notifikasi">
        <Bell className="size-[18px]" strokeWidth={1.75} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold grid place-items-center">{unread}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] card shadow-lg shadow-black/5 z-50 overflow-hidden">
          <div className="px-4 py-3 text-sm font-medium border-b border-line">Notifikasi</div>
          <ul className="max-h-96 overflow-y-auto divide-y divide-[var(--border)]">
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
        </div>
      )}
    </div>
  );
}
