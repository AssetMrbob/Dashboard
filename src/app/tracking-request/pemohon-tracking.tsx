"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, ExternalLink, Eye, EyeOff, LoaderCircle, LockKeyhole, LogOut, Mail, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { formatDate } from "@/lib/date";
import { REVIEW_STATUS_LABEL, type RequestStatus, type ReviewStatus } from "@/lib/requests";
import "@/components/spv3/theme.css";
import "../login/login.css";

/** Permukaan solid (bukan kaca) agar mudah dibaca. */
const solid = "rounded-[20px] border border-[var(--s3-border)] bg-[var(--s3-card)] shadow-[var(--s3-shadow)]";

/** Satu request milik pemohon, dari fungsi database my_marketing_requests(). */
export interface MyRequest {
  id: string; title: string; division: string; request_type: string; deliverable: string; quantity: string;
  purpose: string; priority: string; brief: string; reference_url: string; reference_file_url: string;
  result_url: string; requested_deadline: string | null; scheduled_date: string | null; status: RequestStatus;
  review_status: ReviewStatus; review_note: string; pic_name: string | null; received_on: string | null;
  created_at: string; updated_at: string; completed_at: string | null;
}

const STEPS: { id: RequestStatus; label: string }[] = [
  { id: "antrian", label: "Antre" },
  { id: "dijadwalkan", label: "Dijadwalkan" },
  { id: "dikerjakan", label: "Dikerjakan" },
  { id: "revisi", label: "Revisi" },
  { id: "selesai", label: "Selesai" },
];
const muted = "text-[var(--s3-muted)]";
const isClosed = (r: MyRequest) => r.status === "selesai" || r.review_status === "ditolak";

/** Milestone: titik tersambung garis. Selesai = terisi + centang, sekarang = cincin bercahaya, berikutnya = kosong. */
export function Milestone({ status, rejected, size = "sm" }: { status: RequestStatus; rejected?: boolean; size?: "sm" | "lg" }) {
  if (rejected) return <p className="text-[12px] font-semibold text-[var(--s3-bad)]">Ditolak · lihat catatan crosscheck</p>;
  const at = STEPS.findIndex((s) => s.id === status);
  const dot = size === "lg" ? "size-7" : "size-5";
  return (
    <ol aria-label={`Status: ${STEPS[at]?.label ?? status}`} className="m-0 flex list-none items-start p-0">
      {STEPS.map((s, i) => {
        const done = i < at || status === "selesai";
        const now = i === at && status !== "selesai";
        return (
          <li key={s.id} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5">
            {i > 0 && <span aria-hidden className={`absolute right-1/2 h-0.5 w-full ${size === "lg" ? "top-3.5" : "top-2.5"} ${i <= at ? "bg-[var(--s3-action)]" : "bg-[var(--s3-border)]"}`} />}
            <span aria-hidden className={`relative z-[1] grid ${dot} place-items-center rounded-full border-2 ${
              done ? "border-[var(--s3-action)] bg-[var(--s3-action)] text-[var(--s3-on-action)]"
              : now ? "border-[var(--s3-action)] bg-[var(--s3-card)] shadow-[0_0_0_4px_color-mix(in_srgb,var(--s3-action)_22%,transparent)]"
              : "border-[var(--s3-border)] bg-[var(--s3-card)]"}`}>
              {done ? <Check className={size === "lg" ? "size-4" : "size-3"} strokeWidth={3} /> : now ? <span className={`${size === "lg" ? "size-2.5" : "size-2"} rounded-full bg-[var(--s3-action)]`} /> : null}
            </span>
            <span className={`max-w-full truncate text-center ${size === "lg" ? "text-[12px]" : "text-[11px]"} leading-tight ${now ? "font-bold text-[var(--s3-text)]" : done ? "text-[var(--s3-text)]" : muted}`}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ r, onOpen }: { r: MyRequest; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} aria-label={`${r.title}. Buka detail request`}
      className="s3-focus grid w-full cursor-pointer grid-cols-1 items-center gap-x-5 gap-y-2.5 rounded-[16px] px-4 py-3 text-left transition-colors hover:bg-[var(--s3-soft)] md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_20px]">
      <span className="min-w-0">
        <strong className="block truncate text-[14px]">{r.title}</strong>
        <span className={`block truncate text-[12px] ${muted}`}>
          {r.requested_deadline ? `Deadline ${formatDate(r.requested_deadline)}` : "Tanpa deadline"}
          {r.scheduled_date ? ` · Jadwal ${formatDate(r.scheduled_date)}` : ""}
          {r.pic_name ? ` · ${r.pic_name}` : ""}
        </span>
      </span>
      <Milestone status={r.status} rejected={r.review_status === "ditolak"} />
      <ChevronRight aria-hidden className={`hidden size-4 md:block ${muted}`} />
    </button>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return <div className="s3-nested min-w-0 px-3 py-2"><p className={`text-[11px] ${muted}`}>{label}</p><p className="mt-0.5 truncate text-[13px] font-semibold" title={value}>{value}</p></div>;
}

function Detail({ r }: { r: MyRequest }) {
  const links = [{ label: "Referensi", url: r.reference_url }, { label: "File bahan", url: r.reference_file_url }, { label: "Hasil", url: r.result_url }].filter((x) => /^https?:\/\//i.test(x.url));
  const info = [r.request_type, r.deliverable, r.quantity && `Jumlah ${r.quantity}`, r.priority !== "normal" && `Prioritas ${r.priority}`].filter(Boolean).join(" · ");
  return (
    <div className="space-y-4">
      <div><Milestone status={r.status} rejected={r.review_status === "ditolak"} size="lg" /></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Field label="Masuk" value={r.received_on ? formatDate(r.received_on) : formatDate(r.created_at)} />
        <Field label="Deadline" value={r.requested_deadline ? formatDate(r.requested_deadline) : "—"} />
        <Field label="Jadwal" value={r.scheduled_date ? formatDate(r.scheduled_date) : "Belum"} />
        <Field label="PIC" value={r.pic_name ?? "Belum ada"} />
      </div>
      {(r.review_note || r.review_status !== "disetujui") && (
        <div className={`rounded-[14px] border px-3 py-2 text-[13px] ${r.review_status === "ditolak" ? "border-[color-mix(in_srgb,var(--s3-bad)_35%,transparent)] bg-[var(--s3-bad-soft)]" : r.review_status === "perlu_info" ? "border-[color-mix(in_srgb,var(--s3-warn)_35%,transparent)] bg-[var(--s3-warn-soft)]" : "border-[var(--s3-border)]"}`}>
          <strong>Crosscheck: {REVIEW_STATUS_LABEL[r.review_status]}</strong>
          {r.review_note && <p className="mt-0.5 whitespace-pre-wrap">{r.review_note}</p>}
        </div>
      )}
      <div className="space-y-1">
        <h3 className="text-[14px] font-bold">Brief</h3>
        {info && <p className={`text-[12px] ${muted}`}>{info}</p>}
        <p className="max-h-48 overflow-y-auto whitespace-pre-wrap text-[13px] leading-relaxed">{r.brief}</p>
        {r.purpose && <p className={`text-[12px] ${muted}`}>Tujuan: <span className="text-[var(--s3-text)]">{r.purpose}</span></p>}
      </div>
      {links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {links.map((l) => <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer" className="s3-focus inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--s3-border)] px-3 text-[13px] font-semibold text-[var(--s3-action-text)] hover:bg-[var(--s3-soft)]">{l.label}<ExternalLink className="size-3.5" /></a>)}
        </div>
      )}
      {r.completed_at && <p className={`text-[12px] ${muted}`}>Selesai {formatDate(r.completed_at)}</p>}
    </div>
  );
}

/** Daftar request milik pemohon. Dipakai halaman asli dan prototipe (data contoh). */
export function MyRequestList({ email, requests, initialRequestId, onSignOut }: { email: string; requests: MyRequest[]; initialRequestId?: string | null; onSignOut?: () => void }) {
  const [selected, setSelected] = useState<string | null>(initialRequestId ?? null);
  const [showDone, setShowDone] = useState(false);
  const active = requests.filter((r) => !isClosed(r));
  const done = requests.filter(isClosed);
  const current = requests.find((r) => r.id === selected);
  return (
    <>
      <header className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[24px] font-bold tracking-tight">Request saya</h1>
          <p className={`truncate text-[13px] ${muted}`}>{email}</p>
        </div>
        {onSignOut && <Button size="sm" variant="ghost" onClick={onSignOut}><LogOut className="size-4" />Keluar</Button>}
        <Button asChild size="pill"><Link href="/form-request?isi=1"><Plus className="size-4" />Request baru</Link></Button>
      </header>

      <section aria-label="Request berjalan" className={`${solid} flex flex-col p-1.5`}>
        <h2 className="px-4 pb-1 pt-2.5 text-[15px] font-bold">Berjalan ({active.length})</h2>
        <div className="flex flex-col divide-y divide-[var(--s3-border)]">
          {active.map((r) => <Row key={r.id} r={r} onOpen={() => setSelected(r.id)} />)}
          {!active.length && <p className={`px-4 py-3 text-[13px] ${muted}`}>Belum ada request yang berjalan. Request yang dikirim dengan email ini akan muncul di sini.</p>}
        </div>
      </section>

      {done.length > 0 && (
        <section aria-label="Request selesai" className={`${solid} flex flex-col p-1.5`}>
          <button type="button" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)} className="s3-focus flex cursor-pointer items-center justify-between rounded-[14px] px-4 py-2.5 text-left hover:bg-[var(--s3-soft)]">
            <h2 className="text-[15px] font-bold">Selesai & ditutup ({done.length})</h2>
            <ChevronRight aria-hidden className={`size-4 transition-transform ${showDone ? "rotate-90" : ""}`} />
          </button>
          {showDone && <div className="flex flex-col divide-y divide-[var(--s3-border)]">{done.map((r) => <Row key={r.id} r={r} onOpen={() => setSelected(r.id)} />)}</div>}
        </section>
      )}

      <Dialog open={!!current} onOpenChange={(v) => { if (!v) setSelected(null); }}>
        <DialogContent open={!!current} title={current?.title ?? "Detail request"} description={current?.division} size="lg" solidOverlay className="lg:w-[680px]">
          {current && <Detail r={current} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Masuk pemohon. Gaya = halaman login dashboard utama (login.css). Email baru otomatis terdaftar. */
function AuthCard({ onDone }: { onDone: () => void }) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setBusy(true); setError("");
    const db = createClient();
    try {
      const signIn = await db.auth.signInWithPassword({ email, password });
      if (!signIn.error) { onDone(); return; }
      // Belum punya akun → daftarkan otomatis dengan email + password ini.
      if (password.length < 8) throw new Error("Email atau password salah. Akun baru butuh password minimal 8 karakter.");
      const signUp = await db.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/tracking-request` } });
      if (signUp.error) throw new Error(signUp.error.message.toLowerCase().includes("registered") ? "Password salah untuk email ini." : "Belum bisa masuk. Coba lagi.");
      if (signUp.data.session) { onDone(); return; }
      if (signUp.data.user && !signUp.data.user.identities?.length) throw new Error("Password salah untuk email ini.");
      throw new Error("Akun dibuat. Buka email Anda dan klik link konfirmasi, lalu masuk lagi.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally { setBusy(false); }
  }
  return (
    <section className="login-panel" aria-labelledby="tracking-heading">
      <div className="login-intro text-center">
        <h1 id="tracking-heading">Masuk</h1>
      </div>
      <form onSubmit={submit} className="login-form" aria-busy={busy}>
        <div>
          <label className="login-label" htmlFor="email">Alamat email</label>
          <div className="login-field-wrap">
            <Mail className="login-field-icon" aria-hidden="true" />
            <input id="email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required placeholder="nama@email.com" className="login-field" aria-invalid={!!error} aria-describedby={error ? "login-error" : undefined} />
          </div>
        </div>
        <div>
          <label className="login-label" htmlFor="password">Password</label>
          <div className="login-field-wrap login-password">
            <LockKeyhole className="login-field-icon" aria-hidden="true" />
            <input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required placeholder="Masukkan password" className="login-field" aria-invalid={!!error} aria-describedby={error ? "login-error" : undefined} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Sembunyikan password" : "Lihat password"} aria-pressed={show} className="login-password-toggle">
              {show ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && <p id="login-error" role="alert" className="login-error">{error}</p>}
        <button type="submit" disabled={busy} className="login-submit">
          {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          {busy ? "Memproses…" : "Masuk"}
          {!busy && <ArrowRight className="size-4" aria-hidden="true" />}
        </button>
      </form>
    </section>
  );
}

/** Halaman /tracking-request: login sekali (sesi tersimpan di perangkat), lalu lihat request milik sendiri. */
export function PemohonTracking({ initialRequestId }: { initialRequestId: string | null }) {
  // Tema mengikuti perangkat (keputusan Owner 7 Des 2026).
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [state, setState] = useState<{ kind: "loading" } | { kind: "auth" } | { kind: "error"; text: string } | { kind: "ready"; email: string; rows: MyRequest[] }>({ kind: "loading" });
  const load = useCallback(async () => {
    const db = createClient();
    const { data: { user } } = await db.auth.getUser();
    if (!user) { setState({ kind: "auth" }); return; }
    const { data, error } = await db.rpc("my_marketing_requests");
    if (error) { setState({ kind: "error", text: "Request belum bisa dimuat. Coba lagi sebentar lagi." }); return; }
    setState({ kind: "ready", email: user.email ?? "", rows: (data ?? []) as MyRequest[] });
  }, []);
  useEffect(() => {
    try { if (window.matchMedia("(prefers-color-scheme: dark)").matches) setTheme("dark"); } catch { /* abaikan */ }
    void load();
  }, [load]);
  // Isi dialog dirender di luar <main>; pasang tema di <html> agar ikut bertema.
  useEffect(() => { document.documentElement.dataset.spv3 = theme; return () => { delete document.documentElement.dataset.spv3; }; }, [theme]);
  async function signOut() { await createClient().auth.signOut(); setState({ kind: "auth" }); }
  if (state.kind === "auth") return (
    <main className="login-page">
      <AuthCard onDone={load} />
    </main>
  );
  return (
    <main data-spv3={theme} className="min-h-dvh bg-[var(--s3-canvas)] px-4 py-6 text-[var(--s3-text)] sm:px-6">
      <div className="mx-auto flex max-w-[880px] flex-col gap-4 sm:pt-4">
        {state.kind === "loading" && <p className={`text-center text-[13px] ${muted}`}>Memuat…</p>}
        {state.kind === "error" && <p role="alert" className={`${solid} p-4 text-[13px] text-[var(--s3-bad)]`}>{state.text}</p>}
        {state.kind === "ready" && <MyRequestList email={state.email} requests={state.rows} initialRequestId={initialRequestId} onSignOut={signOut} />}
      </div>
    </main>
  );
}
