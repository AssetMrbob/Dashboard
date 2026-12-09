import Link from "next/link";
import { RotateCcw, ShieldCheck } from "lucide-react";
import type { NaskahQcInfo } from "@/lib/naskah-qc";

export const QC_STATUS_LABEL: Record<NonNullable<NaskahQcInfo["status"]>, string> = {
  menunggu: "Menunggu QC",
  revisi: "Perlu revisi",
  acc: "ACC QC",
  ditolak: "Ditolak QC",
};

/** Baris QC di halaman naskah: jumlah revisi otomatis dari riwayat QC + tombol Ajukan QC. */
export function NaskahQcBar({ qc, qcBase, naskahId, hideAction = false, hideStatus = false }: { qc: NaskahQcInfo; qcBase: string; naskahId: string; hideAction?: boolean; hideStatus?: boolean }) {
  // Sedang direview / perlu revisi: buka pengajuan yang sama (kirim ulang = putaran berikutnya, bukan kartu baru).
  const lanjut = qc.itemId && qc.status !== "acc";
  const href = qcBase + (qcBase.includes("?") ? "&" : "?") + (lanjut ? `item=${qc.itemId}` : `naskah=${naskahId}`);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
      <span className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--s3-nested)] px-2.5 font-semibold">
        <RotateCcw className="size-3.5 text-[var(--s3-muted)]" aria-hidden />
        <span className="s3-tnum">Revisi {qc.revisi}×</span>
      </span>
      {qc.status && !hideStatus && <span className="inline-flex h-8 items-center rounded-lg bg-[var(--s3-nested)] px-2.5 font-semibold text-[var(--s3-muted)]">{QC_STATUS_LABEL[qc.status]}</span>}
      {qc.status !== "menunggu" && !hideAction && (
        <Link href={href} className="s3-focus inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--s3-action)] px-3 font-semibold text-[var(--s3-on-action)]">
          <ShieldCheck className="size-4" aria-hidden />
          {qc.status === "revisi" || qc.status === "ditolak" ? "Ajukan ulang QC" : "Ajukan QC"}
        </Link>
      )}
    </div>
  );
}
