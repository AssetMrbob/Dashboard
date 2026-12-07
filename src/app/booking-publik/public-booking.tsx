"use client";

import { useCallback, useEffect, useState } from "react";
import { BookingWeekCalendar, type WeekBookingDraft } from "@/components/spv3/booking-week-calendar";
import type { TakeBooking } from "@/lib/booking-v3";
import { addDays } from "@/lib/date";
import "@/components/spv3/theme.css";

const KEY = "booking-publik-kode";
type Row = { id: string; location: string; purpose: string; starts_at: string; ends_at: string; resource_units: string[]; status: TakeBooking["status"] };

async function call(body: object) {
  const res = await fetch("/api/public-booking", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data } as { ok: boolean; status: number; data: { items?: Row[]; error?: string } };
}
function monday(date: string) { const d = new Date(date + "T00:00:00Z"); return addDays(date, -((d.getUTCDay() + 6) % 7)); }

/** Kalender booking untuk divisi lain: lihat jadwal alat seminggu dan booking langsung di blok jam. */
export function PublicBooking({ initialCode, today }: { initialCode: string | null; today: string }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [code, setCode] = useState<string | null>(initialCode);
  const [codeInput, setCodeInput] = useState("");
  const [week, setWeek] = useState(monday(today));
  const [items, setItems] = useState<TakeBooking[]>([]);
  const [msg, setMsg] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try { if (window.matchMedia("(prefers-color-scheme: dark)").matches) setTheme("dark"); } catch { /* abaikan */ }
    if (!initialCode) { try { const saved = window.localStorage.getItem(KEY); if (saved && /^\d{4}$/.test(saved)) setCode(saved); } catch { /* abaikan */ } }
  }, [initialCode]);
  useEffect(() => { document.documentElement.dataset.spv3 = theme; return () => { delete document.documentElement.dataset.spv3; }; }, [theme]);

  const load = useCallback(async (w: string, c: string) => {
    const r = await call({ action: "list", code: c, from: w, to: addDays(w, 6) });
    if (r.status === 403) { setCode(null); setMsg("Kode akses salah."); try { window.localStorage.removeItem(KEY); } catch { /* abaikan */ } return; }
    if (!r.ok) { setMsg(r.data.error ?? "Jadwal belum dapat dimuat."); return; }
    try { window.localStorage.setItem(KEY, c); } catch { /* abaikan */ }
    setMsg("");
    setItems((r.data.items ?? []).map((b) => ({ ...b, created_by: null, team_id: null, person_ids: [], updated_at: "" })));
    setLoaded(true);
  }, []);
  useEffect(() => { if (code) void load(week, code); }, [code, week, load]);
  useEffect(() => {
    if (!code) return;
    const t = window.setInterval(() => { if (document.visibilityState === "visible") void load(week, code); }, 30000);
    return () => window.clearInterval(t);
  }, [code, week, load]);

  async function submit(d: WeekBookingDraft) {
    if (!code) return { ok: false, message: "Kode akses belum diisi." };
    const r = await call({ action: "create", code, name: d.name, location: d.location, purpose: d.purpose, start: d.start, end: d.end, units: d.units });
    if (!r.ok) { void load(week, code); return { ok: false, message: r.data.error ?? "Booking belum tersimpan." }; }
    return { ok: true };
  }

  return (
    <main data-spv3={theme} className="min-h-dvh bg-[var(--s3-canvas)] px-4 py-6 text-[var(--s3-text)] sm:px-6">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4">
        <h1 className="text-[24px] font-bold tracking-tight">Booking alat & jadwal take</h1>
        {!code ? (
          <form onSubmit={(e) => { e.preventDefault(); if (/^\d{4}$/.test(codeInput)) { setMsg(""); setCode(codeInput); } else setMsg("Kode berisi 4 angka."); }}
            className="flex max-w-[360px] flex-col gap-2 rounded-[20px] border border-[var(--s3-border)] bg-[var(--s3-card)] p-5">
            <label htmlFor="kode" className="text-[13px] font-semibold">Kode akses</label>
            <input id="kode" inputMode="numeric" maxLength={4} value={codeInput} onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ""))} className="h-11 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-[15px] tracking-[0.3em]" />
            {msg && <p role="alert" className="text-[13px] text-[var(--s3-bad)]">{msg}</p>}
            <button type="submit" className="s3-focus h-11 cursor-pointer rounded-xl bg-[var(--s3-action)] text-[14px] font-semibold text-[var(--s3-on-action)]">Buka jadwal</button>
          </form>
        ) : (
          <>
            {msg && <p role="alert" className="rounded-xl bg-[var(--s3-bad-soft)] px-3 py-2 text-[13px] text-[var(--s3-bad)]">{msg}</p>}
            {loaded ? <BookingWeekCalendar publicMode today={today} items={items} people={[]} submit={submit} onSubmitted={() => void load(week, code)} onWeekChange={setWeek} initialWeek={week} />
              : <p className="text-[13px] text-[var(--s3-muted)]">Memuat jadwal…</p>}
          </>
        )}
      </div>
    </main>
  );
}
