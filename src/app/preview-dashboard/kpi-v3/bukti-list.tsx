"use client";
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/date";
import { buktiHref, urutkanBukti, type Bukti } from "@/lib/kpi-bukti";

const AWAL = 10;
/** Daftar bukti pendukung satu indikator KPI: data sistem, lalu link dan catatan dari pemilik. */
export function BuktiList({ rows, proof, notes, automatic }: { rows: Bukti[]; proof: string; notes: string; automatic: boolean }) {
  const [semua, setSemua] = useState(false);
  const link = /^https?:\/\//i.test(proof.trim()) ? buktiHref(proof) : null;
  const manual: Bukti[] = link ? [{ judul: "Link bukti dari pemilik", url: link, ket: notes.trim() || undefined, dihitung: true }]
    : notes.trim() ? [{ judul: "Catatan dari pemilik", ket: notes.trim(), dihitung: true }] : [];
  const all = [...manual, ...urutkanBukti(rows)];
  const dihitung = all.filter((b) => b.dihitung).length;
  return (
    <section aria-label="Bukti KPI" className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold">Bukti</h3>
        {all.length > 0 && <span className="text-[12px] text-[var(--s3-muted)]">{dihitung} mendukung nilai{all.length > dihitung ? ` · ${all.length - dihitung} belum` : ""}</span>}
      </div>
      {!all.length && <p className="s3-nested p-3 text-[13px] text-[var(--s3-muted)]">{automatic ? "Belum ada data yang mendukung KPI ini di periode ini." : "Belum ada bukti. Isi link bukti atau catatan di bawah sebelum mengajukan."}</p>}
      {all.length > 0 && <ul className="s3-nested divide-y divide-[var(--s3-border)] overflow-hidden">
        {(semua ? all : all.slice(0, AWAL)).map((b, n) => {
          const href = buktiHref(b.url);
          const isi = <>
            <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: b.dihitung ? "var(--s3-ok)" : "var(--s3-muted)" }} />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-[13px] font-semibold">{b.judul}</span>
              <span className="block break-words text-[12px] text-[var(--s3-muted)]">{[b.tanggal ? formatDate(b.tanggal) : "", b.ket, b.dihitung ? "" : "belum mendukung nilai"].filter(Boolean).join(" · ")}</span>
            </span>
            {href && <ExternalLink aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--s3-action-text)]" />}
          </>;
          return <li key={n}>{href
            ? <a href={href} target="_blank" rel="noopener noreferrer" className="s3-focus flex min-h-11 items-start gap-2.5 p-3 hover:bg-[var(--s3-track)]">{isi}<span className="sr-only">(buka di tab baru)</span></a>
            : <div className="flex min-h-11 items-start gap-2.5 p-3">{isi}</div>}</li>;
        })}
      </ul>}
      {all.length > AWAL && <Button size="sm" variant="secondary" onClick={() => setSemua((v) => !v)}>{semua ? "Ringkas" : `Lihat semua (${all.length})`}</Button>}
    </section>
  );
}
