"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ChevronLeft, ChevronRight, Clock, MapPin, Mic, Plus, Smartphone, Trash2, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BOOKING_UNITS, bookingInstant, findBookingConflicts, localDate, localTime, unitName, type BookingPerson, type BookingStatus, type TakeBooking } from "@/lib/booking-v3";
import { addDays } from "@/lib/date";

/**
 * Kalender booking satu minggu. Kolom kiri jam 08.00–16.00, tiap blok 30 menit
 * (08.00–09.00 = 2 blok). Seret di blok kosong untuk booking langsung sesuai jamnya.
 * Isian booking sama dengan form yang sudah ada (lokasi, kebutuhan, jam, alat, person, status).
 */
const START_MIN = 8 * 60;
const END_MIN = 16 * 60;
const STEP = 30;
const ROW_H = 40;
const SLOTS = Array.from({ length: (END_MIN - START_MIN) / STEP }, (_, i) => START_MIN + i * STEP);
const DAY_NAMES = ["Sen", "Sel", "Rab", "Kam", "Jum"];
const CATS = ["Camera", "Mic", "Phone"] as const;
const CAT_ICON = { Camera, Mic, Phone: Smartphone } as const;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const minutesOf = (iso: string) => { const [h, m] = localTime(iso).split(":").map(Number); return h * 60 + m; };
const statusLabel: Record<BookingStatus, string> = { booked: "Terjadwal", done: "Selesai", cancelled: "Dibatalkan" };

/** Bentuk data yang dikirim ke penyimpanan (sama dengan form booking yang ada). */
export type WeekBookingDraft = { id: string | null; expected: string | null; name: string; location: string; purpose: string; start: string; end: string; units: string[]; people: string[]; status: BookingStatus };
type SubmitResult = { ok: boolean; message?: string };

type Draft = { id: string | null; date: string; start: number; end: number; name: string; location: string; purpose: string; units: string[]; people: string[]; status: BookingStatus };

function weekStart(date: string) { const d = new Date(date + "T00:00:00Z"); return addDays(date, -((d.getUTCDay() + 6) % 7)); }
function rangeLabel(start: string) {
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...o }).format(new Date(d + "T00:00:00Z"));
  return `${f(start, { day: "numeric", month: "short" })} – ${f(addDays(start, 4), { day: "numeric", month: "short", year: "numeric" })}`;
}

/** Waktu sekarang (dipakai di handler, bukan saat render). */
const nowOr = (ms?: number) => ms ?? Date.now();

export function BookingWeekCalendar({ today, items: initial, people, onSave, submit, onSubmitted, canCreate = true, canEdit, initialWeek, publicMode = false, onWeekChange, nowMs, onPublicOpen }: {
  /** Jalur publik: isi Nama (bukan pilih Person), tanpa status, hanya membuat booking baru. */
  publicMode?: boolean;
  /** Jalur publik: klik booking yang ada (mis. untuk menghapusnya). */
  onPublicOpen?: (b: TakeBooking) => void;
  onWeekChange?: (weekStart: string) => void;
  nowMs?: number;
  today: string; items: TakeBooking[]; people: BookingPerson[];
  /** Mode lokal (prototipe): dipanggil dengan daftar baru setelah simpan. */
  onSave?: (rows: TakeBooking[]) => void;
  /** Mode asli: simpan ke server. Bila diisi, daftar diambil ulang oleh halaman. */
  submit?: (draft: WeekBookingDraft) => Promise<SubmitResult>;
  onSubmitted?: (date: string) => void;
  canCreate?: boolean;
  canEdit?: (row: TakeBooking) => boolean;
  initialWeek?: string;
}) {
  const [localItems, setItems] = useState(initial);
  const items = submit ? initial : localItems;
  const [saving, setBusy] = useState(false);
  const [week, setWeekState] = useState(weekStart(initialWeek ?? today));
  const setWeek = (w: string) => { setWeekState(w); onWeekChange?.(w); };
  const [drag, setDrag] = useState<{ date: string; from: number; to: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const dragging = useRef(false);
  const canDrag = useRef(canCreate);
  canDrag.current = canCreate;
  // Hanya hari kerja Senin–Jumat; Sabtu & Minggu tidak dipakai booking.
  const days = useMemo(() => Array.from({ length: 5 }, (_, i) => addDays(week, i)), [week]);
  const name = (id: string) => people.find((p) => p.id === id)?.nickname ?? "—";
  const linesOf = (b: TakeBooking): { Icon: typeof MapPin; text: string; strong?: boolean }[] => [
    { Icon: MapPin, text: b.location, strong: true },
    { Icon: Users, text: b.person_ids.length ? b.person_ids.map(name).join(", ") : b.purpose },
    ...CATS.map((cat) => ({ Icon: CAT_ICON[cat], text: b.resource_units.filter((u) => BOOKING_UNITS.some((x) => x.id === u && x.category === cat)).map(unitName).join(", ") })).filter((l) => l.text),
  ];
  /** Susunan kalender: booking sejam yang sama dibagi ke samping (lajur), tinggi baris melebar otomatis sampai semua teks muat. */
  const layout = useMemo(() => {
    const clamp = (b: TakeBooking) => ({ s: Math.max(minutesOf(b.starts_at), START_MIN), e: Math.min(minutesOf(b.ends_at), END_MIN) });
    const placed = new Map<string, { lane: number; lanes: number }>();
    const need: { s: number; e: number; px: number }[] = [];
    for (const d of days) {
      const list = items.filter((b) => localDate(b.starts_at) === d && b.status !== "cancelled").map((b) => ({ b, ...clamp(b) })).filter((x) => x.e > x.s).sort((a, c) => a.s - c.s || a.e - c.e);
      let cluster: typeof list = [], clusterEnd = -1;
      const flush = () => {
        const laneEnds: number[] = [];
        const assigned = cluster.map((x) => { let l = laneEnds.findIndex((end) => end <= x.s); if (l < 0) { l = laneEnds.length; laneEnds.push(0); } laneEnds[l] = x.e; return { x, l }; });
        for (const { x, l } of assigned) placed.set(x.b.id, { lane: l, lanes: laneEnds.length });
        cluster = [];
      };
      for (const x of list) { if (cluster.length && x.s >= clusterEnd) flush(); cluster.push(x); clusterEnd = Math.max(clusterEnd, x.e); }
      if (cluster.length) flush();
    }
    for (const d of days) for (const b of items) {
      if (localDate(b.starts_at) !== d || b.status === "cancelled") continue;
      const { s, e } = clamp(b); const pl = placed.get(b.id);
      if (e <= s || !pl) continue;
            const body = linesOf(b).reduce((sum, l) => sum + Math.ceil(l.text.length / (l.strong ? 10 : 12)) * 16 + 3, 0);
      need.push({ s, e, px: 12 + 16 + 3 + body + 10 });
    }
    const h = SLOTS.map(() => ROW_H);
    const yOf = (m: number) => { const i = Math.min(SLOTS.length - 1, Math.max(0, Math.floor((m - START_MIN) / STEP))); const top = h.slice(0, i).reduce((a, v) => a + v, 0); return m >= END_MIN ? h.reduce((a, v) => a + v, 0) : top + ((m - START_MIN - i * STEP) / STEP) * h[i]; };
    for (let pass = 0; pass < 6; pass++) {
      let grew = false;
      for (const n of need) {
        const gap = n.px - (yOf(n.e) - yOf(n.s));
        if (gap > 0.5) {
          const a = Math.floor((n.s - START_MIN) / STEP), z = Math.ceil((n.e - START_MIN) / STEP) - 1;
          const cnt = z - a + 1; for (let i = a; i <= z; i++) h[i] += gap / cnt; grew = true;
        }
      }
      if (!grew) break;
    }
    const dayLanes = days.map((d) => Math.max(1, ...items.filter((b) => localDate(b.starts_at) === d).map((b) => placed.get(b.id)?.lanes ?? 1)));
    return { h, yOf, placed, dayLanes };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, days, people]);

  useEffect(() => {
    const up = () => {
      if (!dragging.current) return;
      dragging.current = false;
      setDrag((d) => {
        if (d) {
          const a = Math.min(d.from, d.to), b = Math.max(d.from, d.to) + STEP;
          setDraft({ id: null, date: d.date, start: a, end: b, name: "", location: "", purpose: "", units: [], people: [], status: "booked" });
          setError("");
        }
        return null;
      });
    };
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const startIso = draft ? bookingInstant(draft.date, toTime(draft.start)) : "";
  const endIso = draft ? bookingInstant(draft.date, toTime(draft.end)) : "";
  const conflicts = draft ? findBookingConflicts(items, startIso, endIso, BOOKING_UNITS.map((u) => u.id), people.map((p) => p.id), draft.id ?? undefined) : [];
  const busy = (kind: "device" | "person", id: string) => conflicts.find((c) => c.kind === kind && c.id === id);

  function openEdit(b: TakeBooking) {
    if (publicMode) { if (b.status === "booked") onPublicOpen?.(b); return; }
    if (canEdit && !canEdit(b)) return;
    setDraft({ id: b.id, date: localDate(b.starts_at), start: minutesOf(b.starts_at), end: minutesOf(b.ends_at), name: "", location: b.location, purpose: b.purpose, units: b.resource_units, people: b.person_ids, status: b.status });
    setError("");
  }
  async function persist(row: TakeBooking, status: BookingStatus) {
    if (!submit || !draft) return;
    setBusy(true); setError("");
    const prev = draft.id ? items.find((x) => x.id === draft.id) : null;
    const r = await submit({ id: draft.id, expected: prev?.updated_at ?? null, name: draft.name.trim(), location: row.location, purpose: row.purpose, start: row.starts_at, end: row.ends_at, units: row.resource_units, people: row.person_ids, status });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? "Booking tidak tersimpan."); return; }
    const date = draft.date; setDraft(null); onSubmitted?.(date);
  }
  function save() {
    if (!draft || saving) return;
    if (!draft.location.trim() || !draft.purpose.trim()) return setError("Isi lokasi dan kebutuhan.");
    if (publicMode) {
      if (draft.name.trim().length < 2) return setError("Isi nama Anda.");
      if (!draft.units.length) return setError("Pilih minimal satu alat.");
      if (Date.parse(startIso) <= nowOr(nowMs)) return setError("Pilih jam yang belum lewat.");
    } else if (!draft.people.length) {
      const existing = draft.id ? items.find((b) => b.id === draft.id) : undefined;
      const isPublic = !!existing && existing.created_by === null && existing.team_id === null;
      if (!isPublic) return setError("Pilih minimal satu person.");
      if (!draft.units.length && draft.status !== "cancelled") return setError("Pilih minimal satu alat untuk booking publik.");
    }
    if (draft.end <= draft.start) return setError("Jam selesai harus setelah jam mulai.");
    if (draft.units.some((u) => busy("device", u)) || draft.people.some((p) => busy("person", p))) return setError("Ada alat atau person yang sudah dibooking di jam ini.");
    const row: TakeBooking = { id: draft.id ?? crypto.randomUUID(), created_by: null, team_id: null, location: draft.location.trim(), purpose: draft.purpose.trim(), starts_at: startIso, ends_at: endIso, resource_units: draft.units, person_ids: draft.people, status: draft.status, updated_at: new Date().toISOString() };
    if (submit) { void persist(row, draft.status); return; }
    const next = draft.id ? items.map((x) => (x.id === draft.id ? row : x)) : [...items, row];
    setItems(next); onSave?.(next); setDraft(null);
  }
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  // Tampilan HP: pilih satu hari lewat tab, booking hari itu tampil sebagai kartu (tanpa geser ke samping).
  const [phoneDayPick, setPhoneDay] = useState<string | null>(null);
  const phoneDay = phoneDayPick && days.includes(phoneDayPick) ? phoneDayPick : days.includes(today) ? today : days[0];
  const phoneItems = items.filter((b) => localDate(b.starts_at) === phoneDay && b.status !== "cancelled").sort((a, c) => a.starts_at.localeCompare(c.starts_at));

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)]">
          <button type="button" aria-label="Minggu sebelumnya" onClick={() => setWeek(addDays(week, -7))} className="s3-focus grid size-10 cursor-pointer place-items-center rounded-l-xl hover:bg-[var(--s3-soft)]"><ChevronLeft className="size-4" /></button>
          <span className="s3-tnum min-w-[170px] px-2 text-center text-[13px] font-semibold">{rangeLabel(week)}</span>
          <button type="button" aria-label="Minggu berikutnya" onClick={() => setWeek(addDays(week, 7))} className="s3-focus grid size-10 cursor-pointer place-items-center rounded-r-xl hover:bg-[var(--s3-soft)]"><ChevronRight className="size-4" /></button>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setWeek(weekStart(today))}>Minggu ini</Button>
        {canCreate && <Button size="sm" className="ml-auto" onClick={() => { setDraft({ id: null, date: today, start: 9 * 60, end: 10 * 60, name: "", location: "", purpose: "", units: [], people: [], status: "booked" }); setError(""); }}><Plus className="size-4" />Booking</Button>}
      </div>

      <div className="space-y-2 md:hidden">
        <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Pilih hari">
          {days.map((d, i) => {
            const on = d === phoneDay;
            const count = items.filter((b) => localDate(b.starts_at) === d && b.status !== "cancelled").length;
            return (
              <button key={d} type="button" role="tab" aria-selected={on} onClick={() => setPhoneDay(d)}
                className={`s3-focus flex min-h-[56px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border text-center ${on ? "border-[var(--s3-action)] bg-[var(--s3-action)] text-[var(--s3-on-action)]" : "border-[var(--s3-border)] bg-[var(--s3-card)]"}`}>
                <span className={`text-[11px] font-semibold uppercase ${on ? "" : "text-[var(--s3-muted)]"}`}>{DAY_NAMES[i]}</span>
                <span className={`s3-tnum text-[15px] font-bold ${!on && d === today ? "text-[var(--s3-action-text)]" : ""}`}>{Number(d.slice(8))}</span>
                <span className={`text-[10px] ${on ? "" : "text-[var(--s3-muted)]"}`}>{count ? `${count} booking` : "kosong"}</span>
              </button>
            );
          })}
        </div>
        {phoneItems.map((b) => (
          <button key={b.id} type="button" onClick={() => openEdit(b)}
            className={`s3-focus flex w-full cursor-pointer flex-col gap-1.5 rounded-[14px] border border-l-[3px] border-[var(--s3-border)] bg-[var(--s3-card)] p-3 text-left text-[13px] ${b.status === "done" ? "!border-l-[var(--s3-ok)]" : "!border-l-[var(--s3-action)]"}`}>
            <span className="flex items-center justify-between gap-2">
              <span className="s3-tnum font-semibold text-[var(--s3-action-text)]">{localTime(b.starts_at).replace(":", ".")}–{localTime(b.ends_at).replace(":", ".")}</span>
              {b.status === "done" && <span className="text-[11px] font-semibold text-[var(--s3-ok)]">{statusLabel.done}</span>}
            </span>
            {linesOf(b).map((l, i) => (
              <span key={i} className={`flex items-start gap-2 ${l.strong ? "font-bold" : ""}`}>
                <l.Icon className="mt-[2px] size-4 shrink-0 text-[var(--s3-action-text)]" aria-hidden />
                <span className="min-w-0 break-words">{l.text}</span>
              </span>
            ))}
          </button>
        ))}
        {!phoneItems.length && <p className="rounded-[14px] border border-dashed border-[var(--s3-border)] p-4 text-center text-[13px] text-[var(--s3-muted)]">Belum ada booking di hari ini.</p>}
        {canCreate && <button type="button" onClick={() => { setDraft({ id: null, date: phoneDay, start: 9 * 60, end: 10 * 60, name: "", location: "", purpose: "", units: [], people: [], status: "booked" }); setError(""); }}
          className="s3-focus flex min-h-11 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[14px] border border-dashed border-[var(--s3-action)] text-[13px] font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-soft)]"><Plus className="size-4" />Booking di hari ini</button>}
      </div>

      <div className="hidden overflow-x-auto rounded-[16px] border border-[var(--s3-border)] bg-[var(--s3-card)] md:block">
        <div className="grid select-none pb-3" style={{ minWidth: Math.max(920, 64 + layout.dayLanes.reduce((a, n) => a + n * 128, 0)), gridTemplateColumns: `64px ${layout.dayLanes.map((n) => `minmax(${n * 128}px, ${n}fr)`).join(" ")}` }}>
          <div className="sticky top-0 z-[2] border-b border-[var(--s3-border)] bg-[var(--s3-card)]" />
          {days.map((d, i) => (
            <div key={d} className={`border-b border-l border-[var(--s3-border)] px-2 py-2 text-center`}>
              <span className="block text-[11px] font-semibold uppercase text-[var(--s3-muted)]">{DAY_NAMES[i]}</span>
              <span className={`s3-tnum mx-auto mt-0.5 grid size-7 place-items-center rounded-full text-[15px] font-bold ${d === today ? "bg-[var(--s3-action)] text-[var(--s3-on-action)]" : ""}`}>{Number(d.slice(8))}</span>
            </div>
          ))}

          <div className="relative">
            {SLOTS.map((m, si) => (
              <div key={m} style={{ height: layout.h[si] }} className={`s3-tnum pr-2 text-right text-[11px] ${m % 60 === 0 ? "font-semibold text-[var(--s3-text)]" : "text-[var(--s3-muted)]"}`}>
                <span className="relative -top-[7px]">{m === START_MIN ? "" : hhmm(m)}</span>
              </div>
            ))}
            <span className="s3-tnum absolute right-2 top-0.5 text-[11px] font-semibold">08.00</span>
            <span className="s3-tnum absolute -bottom-2 right-2 text-[11px] font-semibold">16.00</span>
          </div>

          {days.map((d) => {
            const dayItems = items.filter((b) => localDate(b.starts_at) === d && b.status !== "cancelled");
            return (
              <div key={d} className="relative border-l border-[var(--s3-border)]">
                {SLOTS.map((m, si) => {
                  const sel = drag && drag.date === d && m >= Math.min(drag.from, drag.to) && m <= Math.max(drag.from, drag.to);
                  return (
                    <button key={m} type="button" aria-label={`Booking ${d} jam ${hhmm(m)}`} style={{ height: layout.h[si] }}
                      onPointerDown={(e) => { if (!canDrag.current) return; e.preventDefault(); dragging.current = true; setDrag({ date: d, from: m, to: m }); }}
                      onPointerEnter={() => { if (dragging.current) setDrag((x) => (x && x.date === d ? { ...x, to: m } : x)); }}
                      className={`block w-full cursor-pointer border-b ${m % 60 === 30 ? "border-[var(--s3-border)]" : "border-dashed border-[color-mix(in_srgb,var(--s3-border)_70%,transparent)]"} ${sel ? "bg-[var(--s3-soft)] ring-1 ring-inset ring-[var(--s3-action)]" : "hover:bg-[var(--s3-nested)]"}`} />
                  );
                })}
                {dayItems.map((b) => {
                  const s = Math.max(minutesOf(b.starts_at), START_MIN), e = Math.min(minutesOf(b.ends_at), END_MIN);
                  if (e <= START_MIN || s >= END_MIN) return null;
                  const top = layout.yOf(s), h = layout.yOf(e) - top;
                  const pl = layout.placed.get(b.id) ?? { lane: 0, lanes: 1 };
                  const lines = linesOf(b);
                  return (
                    <button key={b.id} type="button" onClick={() => openEdit(b)} style={{ top: top + 1, height: h - 2, backgroundColor: "var(--s3-card)", backgroundImage: b.status === "done" ? "linear-gradient(var(--s3-nested),var(--s3-nested))" : "linear-gradient(var(--s3-soft),var(--s3-soft))", left: `calc(${(pl.lane / pl.lanes) * 100}% + 4px)`, width: `calc(${100 / pl.lanes}% - 8px)` }}
                      aria-label={`${localTime(b.starts_at)}–${localTime(b.ends_at)} ${b.location}, ${b.person_ids.map(name).join(", ")}. Buka booking`}
                      title={lines.map((l) => l.text).join(" · ")}
                      className={`s3-focus absolute z-[1] flex cursor-pointer flex-col gap-[3px] overflow-hidden rounded-[8px] border-l-[3px] px-2 py-1.5 text-left text-[11.5px] leading-tight shadow-sm ${b.status === "done" ? "border-[var(--s3-ok)]" : "border-[var(--s3-action)]"}`}>
                      <span className="s3-tnum font-semibold text-[var(--s3-action-text)]">{localTime(b.starts_at).replace(":", ".")}–{localTime(b.ends_at).replace(":", ".")}</span>
                      {lines.map((l, i) => (
                        <span key={i} className={`flex items-start gap-1.5 ${l.strong ? "text-[12.5px] font-bold text-[var(--s3-text)]" : "text-[var(--s3-text)]"}`}>
                          <l.Icon className="mt-[1px] size-3.5 shrink-0 text-[var(--s3-action-text)]" aria-hidden />
                          <span className="min-w-0 break-words">{l.text}</span>
                        </span>
                      ))}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Dirender di luar kartu: efek kaca kartu membuat `fixed` terkurung di dalamnya. */}
      {draft && createPortal(
        <div role="dialog" aria-modal="true" aria-label={draft.id ? "Ubah booking" : "Booking baru"} className="fixed inset-0 z-50 grid place-items-center bg-[var(--s3-overlay)] p-4" onClick={() => setDraft(null)}>
          <div onClick={(e) => e.stopPropagation()} className="flex max-h-[90dvh] w-full max-w-[520px] flex-col gap-3 overflow-y-auto rounded-[20px] border border-[var(--s3-border)] bg-[var(--s3-card)] p-5 text-[var(--s3-text)] shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-bold">{draft.id ? "Ubah booking" : "Booking baru"}</h2>
                <p className="flex items-center gap-1.5 text-[13px] text-[var(--s3-muted)]"><Clock className="size-3.5" />{new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(draft.date + "T00:00:00Z"))}</p>
              </div>
              <button type="button" aria-label="Tutup" onClick={() => setDraft(null)} className="s3-focus grid size-10 cursor-pointer place-items-center rounded-xl hover:bg-[var(--s3-soft)]"><X className="size-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <label className="col-span-2 flex flex-col sm:col-span-1 gap-1 text-[12px] font-semibold">Tanggal<input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-[13px] font-normal" /></label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">Mulai<select value={draft.start} onChange={(e) => setDraft({ ...draft, start: Number(e.target.value) })} className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-[13px] font-normal">{SLOTS.map((m) => <option key={m} value={m}>{hhmm(m)}</option>)}</select></label>
              <label className="flex flex-col gap-1 text-[12px] font-semibold">Selesai<select value={draft.end} onChange={(e) => setDraft({ ...draft, end: Number(e.target.value) })} className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-[13px] font-normal">{[...SLOTS.slice(1), END_MIN].map((m) => <option key={m} value={m}>{hhmm(m)}</option>)}</select></label>
            </div>
            {publicMode && <label className="flex flex-col gap-1 text-[12px] font-semibold"><span className="flex items-center gap-1.5"><Users className="size-4 text-[var(--s3-action-text)]" aria-hidden />Nama</span><input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={80} autoComplete="name" placeholder="Nama Anda / divisi" className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-[13px] font-normal" /></label>}
            <label className="flex flex-col gap-1 text-[12px] font-semibold"><span className="flex items-center gap-1.5"><MapPin className="size-4 text-[var(--s3-action-text)]" aria-hidden />Lokasi</span><input value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} placeholder="Mis. Studio 1" className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-[13px] font-normal" /></label>
            <label className="flex flex-col gap-1 text-[12px] font-semibold">Kebutuhan<input value={draft.purpose} onChange={(e) => setDraft({ ...draft, purpose: e.target.value })} maxLength={publicMode ? 75 : 160} placeholder="Mis. Take reels grammar" className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-3 text-[13px] font-normal" /></label>
            {CATS.map((cat) => (
              <fieldset key={cat} className="flex flex-col gap-1.5">
                <legend className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold">{(() => { const I = CAT_ICON[cat]; return <I className="size-4 text-[var(--s3-action-text)]" aria-hidden />; })()}{cat}</legend>
                <div className="flex flex-wrap gap-1.5">
                  {BOOKING_UNITS.filter((u) => u.category === cat).map((u) => {
                    const on = draft.units.includes(u.id), b = busy("device", u.id);
                    return <button key={u.id} type="button" aria-pressed={on} disabled={!!b && !on} title={b ? `Dipakai ${localTime(b.booking.starts_at)}–${localTime(b.booking.ends_at)} · ${b.booking.location}` : undefined} onClick={() => setDraft({ ...draft, units: toggle(draft.units, u.id) })}
                      className={`s3-focus h-8 cursor-pointer rounded-full border px-3 text-[12.5px] font-semibold disabled:cursor-not-allowed disabled:line-through disabled:opacity-50 ${on ? "border-[var(--s3-action)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "border-[var(--s3-border)]"}`}>{u.label}</button>;
                  })}
                </div>
              </fieldset>
            ))}
            {!publicMode && <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold"><Users className="size-4 text-[var(--s3-action-text)]" aria-hidden />Person</legend>
              <div className="flex flex-wrap gap-1.5">
                {people.map((p) => {
                  const on = draft.people.includes(p.id), b = busy("person", p.id);
                  return <button key={p.id} type="button" aria-pressed={on} disabled={!!b && !on} title={b ? `Sudah dibooking ${localTime(b.booking.starts_at)}–${localTime(b.booking.ends_at)}` : undefined} onClick={() => setDraft({ ...draft, people: toggle(draft.people, p.id) })}
                    className={`s3-focus h-8 cursor-pointer rounded-full border px-3 text-[12.5px] font-semibold disabled:cursor-not-allowed disabled:line-through disabled:opacity-50 ${on ? "border-[var(--s3-action)] bg-[var(--s3-soft)] text-[var(--s3-action-text)]" : "border-[var(--s3-border)]"}`}>{p.nickname}</button>;
                })}
              </div>
            </fieldset>}
            {draft.id && !publicMode && (
              <label className="flex flex-col gap-1 text-[12px] font-semibold">Status<select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as BookingStatus })} className="h-10 rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 text-[13px] font-normal">{(Object.keys(statusLabel) as BookingStatus[]).map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}</select></label>
            )}
            {error && <p role="alert" className="rounded-xl bg-[var(--s3-bad-soft)] px-3 py-2 text-[13px] text-[var(--s3-bad)]">{error}</p>}
            <div className="flex items-center gap-2 pt-1">
              {draft.id && <Button variant="ghost" size="sm" disabled={saving} onClick={() => { const cur = items.find((x) => x.id === draft.id); if (submit && cur) { void persist(cur, "cancelled"); return; } const next = items.map((x) => (x.id === draft.id ? { ...x, status: "cancelled" as const } : x)); setItems(next); onSave?.(next); setDraft(null); }}><Trash2 className="size-4" />Batalkan booking</Button>}
              <Button variant="secondary" className="ml-auto" onClick={() => setDraft(null)}>Batal</Button>
              <Button onClick={save} disabled={saving}>{saving ? "Menyimpan…" : "Simpan booking"}</Button>
            </div>
          </div>
        </div>,
        document.querySelector<HTMLElement>("[data-spv3]") ?? document.body,
      )}
    </div>
  );
}
