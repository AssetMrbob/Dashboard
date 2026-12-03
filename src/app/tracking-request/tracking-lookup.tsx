"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function TrackingLookup({ notFound }: { notFound?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState(notFound ? "Request tidak ditemukan. Periksa kembali link atau ID tracking." : "");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = value.match(UUID)?.[0];
    if (!id) { setError("Tempel link tracking atau ID tracking yang kamu terima setelah mengirim request."); return; }
    router.push(`/tracking-request?r=${id.toLowerCase()}`);
  };
  return <form noValidate onSubmit={submit} className="card p-6 max-w-xl space-y-3">
    <h2 className="font-black">Cari request kamu</h2>
    <p className="text-sm text-muted">Masukkan link atau ID tracking yang diberikan saat request dikirim. Daftar request tim tidak ditampilkan untuk publik.</p>
    <label className="relative block"><Search className="absolute left-3 top-2.5 size-4 text-muted" />
      <input aria-label="Link atau ID tracking" value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} placeholder="Tempel link atau ID tracking"
        className="w-full rounded-lg border border-line bg-surface pl-9 pr-3 py-2 text-sm text-main outline-none focus:border-kobalt" /></label>
    {error && <p role="alert" className="text-xs text-merah">{error}</p>}
    <button type="submit" className="btn-primary text-xs">Lacak request</button>
  </form>;
}
