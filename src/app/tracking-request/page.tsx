import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { todayWib } from "@/lib/date";
import { formatDate } from "@/lib/date";
import { REQUEST_STATUS_LABEL, REVIEW_STATUS_LABEL, type RequestTracking } from "@/lib/requests";
import { PublicTracking } from "./public-tracking";
import { TrackingLookup } from "./tracking-lookup";

export const metadata = { title: "Tracking Request Creative", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function Shell({ children, subtitle }: { children: React.ReactNode; subtitle: string }) {
  return <main className="min-h-dvh bg-app px-4 py-8 sm:py-12"><div className="max-w-6xl mx-auto">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-8"><div><div className="text-xs font-black uppercase tracking-wider text-kobalt">Mr.BOB · Creative Marketing</div><h1 className="text-3xl font-black text-main mt-1">Tracking Request</h1><p className="text-sm text-muted mt-2">{subtitle}</p></div><Link href="/form-request" className="btn-primary text-xs">Buat request</Link></div>
    {children}
  </div></main>;
}

export default async function TrackingRequestPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const { data: auth } = await supabase.auth.getUser();

  // Akun dashboard: papan tracking lengkap (dibatasi RLS/grant authenticated).
  if (auth.user) {
    const { data, error } = await supabase.from("marketing_request_tracking").select("*").order("created_at", { ascending: false }).limit(1000).returns<RequestTracking[]>();
    return <Shell subtitle="Lihat antrean, progres, dan kalender kerja tim Marketing.">
      {error ? <div className="card p-6 text-sm text-merah">Tracking belum bisa dimuat. Coba lagi sebentar lagi.</div> : <PublicTracking initial={data ?? []} today={todayWib()} focusId={sp.r ?? ""} />}
    </Shell>;
  }

  // Publik tanpa login: hanya satu request lewat token (id acak) yang diketahui pemohon.
  const token = sp.r ?? "";
  if (!UUID.test(token)) return <Shell subtitle="Pantau progres request kamu tanpa perlu login."><TrackingLookup /></Shell>;
  const { data } = await supabase.rpc("track_marketing_request", { p_id: token.toLowerCase() });
  const r = (data as RequestTracking[] | null)?.[0];
  if (!r) return <Shell subtitle="Pantau progres request kamu tanpa perlu login."><TrackingLookup notFound /></Shell>;
  return <Shell subtitle="Progres request kamu.">
    <div className="card p-6 max-w-2xl space-y-4">
      <div><div className="text-xs text-muted">Request</div><h2 className="text-xl font-black">{r.title}</h2><div className="text-sm text-muted mt-1">{r.division}</div></div>
      <div className="grid gap-3 sm:grid-cols-2 text-sm">
        <div><div className="text-xs text-muted">Status</div><div className="font-bold">{REQUEST_STATUS_LABEL[r.status]}{r.status === "antrian" ? ` · ${REVIEW_STATUS_LABEL[r.review_status]}` : ""}</div></div>
        <div><div className="text-xs text-muted">PIC</div><div className="font-bold">{r.pic_name ?? "—"}</div></div>
        <div><div className="text-xs text-muted">Tanggal masuk</div><div className="font-bold">{r.received_on ? formatDate(r.received_on) : "Belum tercatat"}</div></div>
        <div><div className="text-xs text-muted">Jadwal</div><div className="font-bold">{r.scheduled_date ? formatDate(r.scheduled_date) : "Belum dijadwalkan"}</div></div>
        <div><div className="text-xs text-muted">Deadline diminta</div><div className="font-bold">{r.requested_deadline ? formatDate(r.requested_deadline) : "—"}</div></div>
        <div><div className="text-xs text-muted">Selesai</div><div className="font-bold">{r.status === "selesai" ? (r.completed_at ? formatDate(r.completed_at) : "Belum tercatat") : "—"}</div></div>
      </div>
      <p className="text-xs text-muted">Simpan link halaman ini untuk memantau request kamu.</p>
    </div>
  </Shell>;
}
