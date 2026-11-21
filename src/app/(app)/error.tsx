"use client";
import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => { console.error(error); }, [error]);

  return (
    <div role="alert" className="card p-8 sm:p-10 text-center max-w-lg mx-auto mt-6">
      <h1 className="text-lg font-bold">Halaman gagal dimuat</h1>
      <p className="text-sm text-muted mt-1.5">
        Data tidak bisa diambil saat ini. Periksa koneksi internet, lalu coba lagi. Bila masih gagal, kabari Bayu.
      </p>
      {error.digest && <p className="text-xs text-muted mt-3">Kode: {error.digest}</p>}
      <button className="btn-primary mt-5" disabled={pending}
        onClick={() => start(() => { router.refresh(); reset(); })}>
        <RotateCw className="size-4" />{pending ? "Memuat…" : "Coba lagi"}
      </button>
    </div>
  );
}
