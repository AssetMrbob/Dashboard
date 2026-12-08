"use client";

import { useCallback, useEffect, useState } from "react";
import { BookingWeekCalendar, type WeekBookingDraft } from "@/components/spv3/booking-week-calendar";
import type { TakeBooking } from "@/lib/booking-v3";
import { addDays } from "@/lib/date";
import "@/components/spv3/theme.css";
import { useTheme } from "next-themes";
import { Trash2 } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BOOKING_UNITS } from "@/lib/booking-v3";

type Row = { id: string; location: string; purpose: string; starts_at: string; ends_at: string; resource_units: string[]; status: TakeBooking["status"] };

async function call(body: object) {
  const res = await fetch("/api/public-booking", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data } as { ok: boolean; status: number; data: { items?: Row[]; error?: string } };
}
function monday(date: string) { const d = new Date(date + "T00:00:00Z"); return addDays(date, -((d.getUTCDay() + 6) % 7)); }

/** Kalender booking untuk divisi lain: lihat jadwal alat seminggu dan booking langsung di blok jam. */
export function PublicBooking({ today }: { today: string }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [week, setWeek] = useState(monday(today));
  const [items, setItems] = useState<TakeBooking[]>([]);
  const [msg, setMsg] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [hapus, setHapus] = useState<TakeBooking | null>(null);
  const [nama, setNama] = useState("");
  const [hapusError, setHapusError] = useState("");
  const [hapusBusy, setHapusBusy] = useState(false);

  // Ikut tema yang dipilih di dashboard (tersimpan di perangkat); belum memilih = tema perangkat.
  const { resolvedTheme } = useTheme();
  useEffect(() => { if (resolvedTheme === "dark" || resolvedTheme === "light") setTheme(resolvedTheme); }, [resolvedTheme]);
  useEffect(() => { document.documentElement.dataset.spv3 = theme; return () => { delete document.documentElement.dataset.spv3; }; }, [theme]);

  const load = useCallback(async (w: string) => {
    const r = await call({ action: "list", from: w, to: addDays(w, 6) });
    if (!r.ok) { setMsg(r.data.error ?? "Jadwal belum dapat dimuat."); return; }
    setMsg("");
    setItems((r.data.items ?? []).map((b) => ({ ...b, created_by: null, team_id: null, person_ids: [], updated_at: "" })));
    setLoaded(true);
  }, []);
  useEffect(() => { void load(week); }, [week, load]);
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === "visible") void load(week); }, 30000);
    return () => window.clearInterval(t);
  }, [week, load]);

  async function submit(d: WeekBookingDraft) {
    const r = await call({ action: "create", name: d.name, location: d.location, purpose: d.purpose, start: d.start, end: d.end, units: d.units });
    if (!r.ok) { void load(week); return { ok: false, message: r.data.error ?? "Booking belum tersimpan." }; }
    return { ok: true };
  }

  async function konfirmasiHapus() {
    if (!hapus || hapusBusy) return;
    if (nama.trim().length < 2) { setHapusError("Isi nama Anda."); return; }
    setHapusBusy(true); setHapusError("");
    const r = await call({ action: "delete", id: hapus.id, name: nama.trim() });
    setHapusBusy(false);
    if (!r.ok) { setHapusError(r.data.error ?? "Booking belum terhapus."); return; }
    setHapus(null); setMsg(""); void load(week);
  }
  const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

  return (
    <main data-spv3={theme} className="min-h-dvh bg-[var(--s3-canvas)] px-4 py-6 text-[var(--s3-text)] sm:px-6">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4">
        <h1 className="text-[24px] font-bold tracking-tight">Booking alat & jadwal take</h1>
        {msg && <p role="alert" className="rounded-xl bg-[var(--s3-bad-soft)] px-3 py-2 text-[13px] text-[var(--s3-bad)]">{msg}</p>}
        {loaded ? <BookingWeekCalendar publicMode onPublicOpen={(b) => { setHapus(b); setHapusError(""); }} today={today} items={items} people={[]} submit={submit} onSubmitted={() => void load(week)} onWeekChange={setWeek} initialWeek={week} />
          : <p className="text-[13px] text-[var(--s3-muted)]">Memuat jadwal…</p>}
        <p className="text-[12px] text-[var(--s3-muted)]">Klik booking di kalender untuk menghapusnya. Riwayat tetap tersimpan dan tim bisa memulihkannya.</p>
      </div>
      <Dialog open={!!hapus} onOpenChange={(o) => { if (!o && !hapusBusy) setHapus(null); }}>
        <DialogContent open={!!hapus} title="Hapus booking?" description="Jadwal dan alat dibebaskan. Tim tetap menyimpan riwayatnya." size="lg" solidOverlay className="lg:w-[520px]">
          {hapus && <div className="space-y-4">
            <div className="s3-nested space-y-1 p-3 text-[13px]">
              <p className="font-semibold">{hapus.purpose}</p>
              <p className="text-[var(--s3-muted)]">{hapus.location} · {new Date(hapus.starts_at).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" })} · {jam(hapus.starts_at)}–{jam(hapus.ends_at)}</p>
              <p className="text-[var(--s3-muted)]">Alat: {hapus.resource_units.map((u) => BOOKING_UNITS.find((x) => x.id === u)?.label ?? u).join(", ") || "–"}</p>
            </div>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">Nama Anda (dicatat di riwayat)
              <input value={nama} onChange={(e) => setNama(e.target.value)} maxLength={80} className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-[14px] font-normal" />
            </label>
            {hapusError && <p role="alert" className="text-[12px] text-[var(--s3-bad)]">{hapusError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" disabled={hapusBusy} onClick={() => setHapus(null)}>Batal</Button>
              <Button disabled={hapusBusy} onClick={konfirmasiHapus} className="bg-[var(--s3-bad)] text-white hover:bg-[var(--s3-bad)]"><Trash2 className="size-4" />{hapusBusy ? "Menghapus…" : "Hapus booking"}</Button>
            </div>
          </div>}
        </DialogContent>
      </Dialog>
    </main>
  );
}
