import Link from "next/link";
import { ClipboardList, Search, ArrowLeft, ChevronRight } from "lucide-react";
import { cookies } from "next/headers";
import { PublicRequestForm } from "./public-form";
import { PemohonGateClient, PemohonBar } from "./pemohon-gate";
import { PEMOHON_COOKIE, rapikanEmail } from "@/lib/pemohon";
import "../login/login.css";

export const metadata = { title: "Request Creative" };

const choice = "card group flex items-center gap-4 p-5 sm:p-6 transition hover:border-kobalt focus-visible:outline focus-visible:outline-2 focus-visible:outline-kobalt";

/** Pintu masuk pemohon: pilih isi form baru atau lacak request. ?isi=1 langsung membuka form. */
export default async function FormRequestPage({ searchParams }: { searchParams: Promise<{ isi?: string }> }) {
  const sp = await searchParams;
  const form = sp.isi === "1";
  const email = rapikanEmail((await cookies()).get(PEMOHON_COOKIE)?.value);
  // Permintaan 8 Des: tim lain wajib masuk dengan email dulu (tanpa password).
  if (!email) return <main className="login-page"><PemohonGateClient /></main>;
  return <main className={"min-h-dvh bg-app px-4 py-8 sm:py-12"+(form?"":" flex items-center")}>
    <div className="max-w-3xl mx-auto w-full">
      {form ? <>
        <div className="flex items-center justify-between gap-3 mb-8"><div><div className="text-xs font-black uppercase tracking-wider text-kobalt">Mr.BOB · Creative Marketing</div><h1 className="text-3xl font-black text-main mt-1">Form Request</h1><p className="text-sm text-muted mt-2">Ceritakan kebutuhanmu agar tim dapat menilai dan menjadwalkannya dengan tepat.</p></div><Link href="/form-request" className="btn-outline shrink-0 text-xs inline-flex items-center gap-1"><ArrowLeft className="size-3.5" />Kembali</Link></div>
        <PemohonBar email={email} />
        <PublicRequestForm email={email} />
      </> : <>
        <div className="mb-8"><div className="text-xs font-black uppercase tracking-wider text-kobalt">Mr.BOB · Creative Marketing</div><h1 className="text-3xl font-black text-main mt-1">Mau apa hari ini?</h1><PemohonBar email={email} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/form-request?isi=1" className={choice}>
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-kobalt text-white"><ClipboardList className="size-6" /></span>
            <span className="min-w-0 flex-1"><span className="block text-lg font-black text-main">Isi form request</span><span className="block text-sm text-muted mt-0.5">Ajukan kebutuhan baru</span></span>
            <ChevronRight className="size-5 shrink-0 text-muted group-hover:text-kobalt" />
          </Link>
          <Link href="/tracking-request" className={choice}>
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-kobalt text-white"><Search className="size-6" /></span>
            <span className="min-w-0 flex-1"><span className="block text-lg font-black text-main">Cek tracking</span><span className="block text-sm text-muted mt-0.5">Lihat sampai mana request kamu</span></span>
            <ChevronRight className="size-5 shrink-0 text-muted group-hover:text-kobalt" />
          </Link>
        </div>
      </>}
    </div>
  </main>;
}
