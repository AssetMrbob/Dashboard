import { PlugZap } from "lucide-react";
import { formatTime } from "@/lib/date";

/** Kartu saat data API belum bisa dimuat (kunci belum dipasang, token ditolak, dll.). */
export function SumberBelumSiap({ sumber, alasan, kurang }: { sumber: string; alasan: string; kurang?: string[] }) {
  return (
    <div role="status" className="card p-6 space-y-3">
      <div className="flex items-center gap-2">
        <PlugZap className="size-5 text-amber-500" />
        <h2 className="font-extrabold text-main">{sumber} belum tersambung</h2>
      </div>
      <p className="text-sm text-muted">{alasan}</p>
      {kurang && kurang.length > 0 && (
        <div className="text-sm">
          <p className="text-muted">Isi variabel berikut di Vercel (Settings → Environment Variables, tipe Sensitive), lalu deploy ulang:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {kurang.map((k) => (
              <li key={k} className="rounded-md border border-line bg-surface-sunken px-2 py-1 font-mono text-xs text-main">{k}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function WaktuAmbil({ diambil, catatan }: { diambil: string; catatan?: string }) {
  return (
    <p className="text-xs text-muted">
      Data API diambil pukul {formatTime(diambil)} WIB · diperbarui otomatis tiap 1 jam{catatan ? ` · ${catatan}` : ""}
    </p>
  );
}

export function PilihHari({ hari, href }: { hari: number; href: (h: number) => string }) {
  return (
    <nav aria-label="Rentang hari" className="inline-flex rounded-full border border-line p-0.5 text-xs font-bold">
      {[7, 14, 28].map((h) => (
        <a
          key={h}
          href={href(h)}
          aria-current={h === hari ? "page" : undefined}
          className={h === hari ? "rounded-full bg-kobalt px-3 py-1.5 text-white" : "rounded-full px-3 py-1.5 text-muted hover:text-main"}
        >
          {h} hari
        </a>
      ))}
    </nav>
  );
}
