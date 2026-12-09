"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ambilDataInstagram } from "./ambil-data-action";

/** Tombol "Ambil data" (Leader Sosmed + SPV). Pengecekan peran dan jeda dilakukan ulang di server. */
export function AmbilDataButton() {
  const router = useRouter();
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const klik = async () => {
    setSibuk(true); setPesan("Mengambil data dari Instagram… (±30 detik)");
    try {
      const r = await ambilDataInstagram();
      setPesan(r.pesan);
      if (r.ok) startTransition(() => router.refresh());
    } catch { setPesan("Permintaan gagal. Muat ulang halaman lalu coba lagi."); }
    setSibuk(false);
  };
  return (
    <>
      <Button variant="secondary" size="sm" disabled={sibuk} onClick={klik} title="Ambil data Instagram terbaru langsung dari API Meta">{sibuk ? "Mengambil…" : "Ambil data"}</Button>
      {pesan && <span role="status" className="text-xs text-[var(--s3-muted)]">{pesan}</span>}
    </>
  );
}
