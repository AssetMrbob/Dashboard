"use client";

import { useRouter } from "next/navigation";
import { PemohonEmailGate } from "@/components/pemohon-email-gate";

export function PemohonGateClient() {
  const router = useRouter();
  return <PemohonEmailGate onDone={() => router.refresh()} />;
}

/** Baris kecil "Masuk sebagai ..." dengan tombol ganti email. */
export function PemohonBar({ email }: { email: string }) {
  const router = useRouter();
  async function keluar() {
    await fetch("/api/pemohon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "keluar" }) }).catch(() => null);
    router.refresh();
  }
  return <p className="text-xs text-muted mt-2">Masuk sebagai <strong className="text-main">{email}</strong> · <button type="button" onClick={keluar} className="underline hover:text-kobalt">Ganti email</button></p>;
}
