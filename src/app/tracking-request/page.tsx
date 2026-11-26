import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { todayWib } from "@/lib/date";
import type { RequestTracking } from "@/lib/requests";
import { PublicTracking } from "./public-tracking";

export const metadata = { title: "Tracking Request Creative" };
export const dynamic = "force-dynamic";

export default async function TrackingRequestPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const supabase = await createClient();
  const sp = await searchParams;
  const { data, error } = await supabase.from("marketing_request_tracking").select("*").order("created_at", { ascending: false }).limit(1000).returns<RequestTracking[]>();
  return <main className="min-h-dvh bg-app px-4 py-8 sm:py-12"><div className="max-w-6xl mx-auto">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-8"><div><div className="text-xs font-black uppercase tracking-wider text-kobalt">Mr.BOB · Creative Marketing</div><h1 className="text-3xl font-black text-main mt-1">Tracking Request</h1><p className="text-sm text-muted mt-2">Lihat antrean, progres, dan kalender kerja tim Marketing.</p></div><Link href="/form-request" className="btn-primary text-xs">Buat request</Link></div>
    {error ? <div className="card p-6 text-sm text-merah">Tracking belum bisa dimuat. Coba lagi sebentar lagi.</div> : <PublicTracking initial={data ?? []} today={todayWib()} focusId={sp.r ?? ""} />}
  </div></main>;
}
