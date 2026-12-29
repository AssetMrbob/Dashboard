"use client";
import type { ReactNode } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { bandingkanKata } from "@/lib/text-diff";

export type RevisionView = {
  id: string;
  comment: string;
  before: string;
  after: string;
  /** Bagian aslinya sudah tidak ada di naskah. */
  deleted: boolean;
  /** Naskah berubah lagi sesudah revisi dikirim. */
  drift: boolean;
  events: { label: string; at: string; text?: string }[];
};

const Teks = ({ v, sisi }: { v: RevisionView; sisi: "lama" | "baru" }) => {
  const buang = sisi === "lama" ? "tambah" : "hapus";
  const parts = bandingkanKata(v.before, v.after).filter((p) => p.k !== buang);
  if (!parts.length) return <span className="text-[var(--s3-muted)]">{sisi === "baru" && v.deleted ? "Bagian ini dihapus dari naskah." : "Kosong"}</span>;
  return <>{parts.map((p, i) => p.k === "sama" ? <span key={i}>{p.t}</span>
    : p.k === "hapus" ? <del key={i} className="rounded bg-[var(--s3-bad-soft)] px-0.5 text-[var(--s3-bad)]">{p.t}</del>
    : <ins key={i} className="rounded bg-[color-mix(in_srgb,var(--s3-ok)_16%,transparent)] px-0.5 text-[var(--s3-ok)] no-underline">{p.t}</ins>)}</>;
};

/** Sebelum dan sesudah berdampingan, kata yang berubah diberi warna. */
function RevisionCompare({ v }: { v: RevisionView }) {
  return <div className="space-y-4">
    <div className="grid gap-5 md:grid-cols-2">
      {(["lama", "baru"] as const).map((sisi) => <section key={sisi} className="min-w-0">
        <h3 className="mb-1.5 text-[13px] font-semibold text-[var(--s3-muted)]">{sisi === "lama" ? "Sebelum" : "Sesudah"}</h3>
        <p className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.65]"><Teks v={v} sisi={sisi} /></p>
      </section>)}
    </div>
    {v.before === v.after && !v.deleted && <p className="text-[13px] text-[var(--s3-muted)]">Belum ada perubahan di bagian ini.</p>}
    {v.drift && <p className="text-[13px] text-[var(--s3-warn)]">Bagian ini diubah lagi setelah revisi dikirim. Yang tampil di “Sesudah” adalah isi terbaru.</p>}
  </div>;
}

export function RevisionHistoryDialog({ views, open, onClose, footer, title = "Riwayat revisi" }: { title?: string; views: RevisionView[]; open: boolean; onClose: () => void; footer?: ReactNode }) {
  const satu = views.length === 1 ? views[0] : null;
  return <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
    <DialogContent open={open} size="lg" solidOverlay className="md:w-[760px] lg:w-[760px]" title={title} description={satu ? satu.comment : `${views.length} komentar`}>
      <div className="space-y-8 text-[var(--s3-text)]">
        {!views.length && <p className="text-[14px] text-[var(--s3-muted)]">Tidak ada komentar pada filter ini.</p>}
        {views.map((v) => <div key={v.id} className="space-y-5">
          {!satu && <h3 className="break-words text-[15px] font-semibold">{v.comment}</h3>}
          <RevisionCompare v={v} />
          <ol className="space-y-2.5 text-[13.5px]">{v.events.map((e, i) => <li key={i}>
            <span className="font-medium">{e.label}</span> <span className="text-[var(--s3-muted)]">· {e.at}</span>
            {e.text !== undefined && <p className="mt-0.5 whitespace-pre-wrap break-words text-[var(--s3-muted)]">“{e.text || "Kosong"}”</p>}
          </li>)}</ol>
        </div>)}
        {footer}
      </div>
    </DialogContent>
  </Dialog>;
}
