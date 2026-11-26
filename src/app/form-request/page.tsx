import Link from "next/link";
import { PublicRequestForm } from "./public-form";

export const metadata = { title: "Form Request Creative" };

export default function FormRequestPage() {
  return <main className="min-h-dvh bg-app px-4 py-8 sm:py-12">
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-8"><div><div className="text-xs font-black uppercase tracking-wider text-kobalt">Mr.BOB · Creative Marketing</div><h1 className="text-3xl font-black text-main mt-1">Form Request</h1><p className="text-sm text-muted mt-2">Ceritakan kebutuhanmu agar tim dapat menilai dan menjadwalkannya dengan tepat.</p></div><Link href="/tracking-request" className="btn-outline shrink-0 text-xs">Lihat tracking</Link></div>
      <PublicRequestForm />
    </div>
  </main>;
}
