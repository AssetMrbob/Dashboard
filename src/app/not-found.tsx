import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-dvh grid place-items-center text-center px-4">
      <div>
        <div className="text-lg font-semibold">Halaman tidak ditemukan</div>
        <Link href="/" className="btn-outline mt-4">Kembali ke Dashboard</Link>
      </div>
    </div>
  );
}
