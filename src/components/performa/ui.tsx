import clsx from "clsx";

/** Kartu bagian halaman Performa. */
export function Kartu({
  judul,
  keterangan,
  aksi,
  children,
  className,
}: {
  judul: string;
  keterangan?: React.ReactNode;
  aksi?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={clsx("rounded-3xl border border-line bg-surface p-4 sm:p-6 space-y-4 min-w-0", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base sm:text-lg font-extrabold text-main leading-snug">{judul}</h3>
          {keterangan && <p className="mt-1 text-[13px] leading-relaxed text-muted">{keterangan}</p>}
        </div>
        {aksi && <div className="flex flex-wrap gap-2">{aksi}</div>}
      </div>
      {children}
    </section>
  );
}

/** Pil angka di pojok kartu (gaya Metricool yang sudah dipakai). */
export function Pil({ nilai, nama, warna }: { nilai: React.ReactNode; nama: string; warna: string }) {
  return (
    <div
      className="flex items-baseline gap-2 rounded-2xl border px-3.5 py-1.5"
      style={{ borderColor: warna, background: `color-mix(in srgb, ${warna} 14%, transparent)` }}
    >
      <span className="text-base font-extrabold tabular-nums" style={{ color: warna }}>{nilai}</span>
      <span className="text-xs font-bold text-main">{nama}</span>
    </div>
  );
}

/** Angka kecil dengan keterangan. */
export function Angka({ nilai, nama, catatan }: { nilai: React.ReactNode; nama: string; catatan?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-sunken p-3.5 min-w-0">
      <div className="text-2xl sm:text-[28px] leading-tight font-extrabold text-main tabular-nums break-words">{nilai}</div>
      <div className="mt-1 text-xs font-bold text-muted">{nama}</div>
      {catatan && <div className="mt-0.5 text-xs text-muted">{catatan}</div>}
    </div>
  );
}

/** Judul kelompok grafik (tujuan lompatan menu atas). */
export function Kelompok({ id, judul, children }: { id: string; judul: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={judul} className="scroll-mt-40 space-y-4 lg:scroll-mt-24">
      <h2 className="flex items-center gap-2.5 text-xl font-extrabold text-main">
        <span aria-hidden className="h-5 w-1.5 rounded-full bg-kobalt" />
        {judul}
      </h2>
      {children}
    </section>
  );
}
