"use client";

import { useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";
import { skala } from "@/lib/performa";

export const angka = (n: number, d = 0) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);

/** Angka ringkas untuk sumbu: 18.400 -> "18,4 rb". */
export const ringkas = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${angka(n / 1_000_000, 1)} jt`;
  if (a >= 10_000) return `${angka(n / 1_000, 1)} rb`;
  return angka(n, a < 10 ? 1 : 0);
};

export interface Seri {
  nama: string;
  /** Warna CSS, mis. "var(--c-masuk)". */
  warna: string;
  jenis: "garis" | "batang";
  nilai: (number | null)[];
  sumbu?: "kiri" | "kanan";
  format?: (n: number) => string;
  /** Tulis angka di tiap titik bila ruangnya cukup. */
  label?: "atas" | "bawah";
  /** Garis putus-putus (mis. garis target/acuan). */
  putus?: boolean;
}

function useLebar<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [lebar, setLebar] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ukur = () => setLebar(Math.floor(el.getBoundingClientRect().width));
    ukur();
    const ro = new ResizeObserver(ukur);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, lebar] as const;
}

/**
 * Grafik garis/batang selebar kartunya. Ketuk atau sorot untuk melihat angka;
 * panah kiri/kanan di keyboard. "Lihat angka" menampilkan tabel yang sama.
 */
export function GrafikWaktu({
  x,
  judulTitik,
  seri,
  target,
  tinggi = 260,
  dariNol = true,
  label,
  kosong = "Belum ada data untuk periode ini.",
}: {
  /** Label pendek sumbu X. */
  x: string[];
  /** Label lengkap untuk kotak angka (default = x). */
  judulTitik?: string[];
  seri: Seri[];
  target?: { nilai: number; label: string; sumbu?: "kiri" | "kanan" };
  tinggi?: number;
  /** false: sumbu kiri mengikuti rentang data (untuk total follower). */
  dariNol?: boolean;
  /** Keterangan untuk pembaca layar. */
  label: string;
  kosong?: string;
}) {
  const [ref, lebar] = useLebar<HTMLDivElement>();
  const [aktif, setAktif] = useState<number | null>(null);
  const idTabel = useId();
  const [tabel, setTabel] = useState(false);

  const adaIsi = seri.some((s) => s.nilai.some((v) => v !== null));
  const n = x.length;
  const W = Math.max(lebar, 280);
  const H = W < 520 ? Math.min(tinggi, 240) : tinggi;
  const adaKanan = seri.some((s) => s.sumbu === "kanan");

  const domain = (sumbu: "kiri" | "kanan") => {
    const ss = seri.filter((s) => (s.sumbu ?? "kiri") === sumbu);
    const vs = ss.flatMap((s) => s.nilai).filter((v): v is number => v !== null);
    if (target && (target.sumbu ?? "kiri") === sumbu) vs.push(target.nilai);
    if (!vs.length) return skala(0, 1);
    let min = Math.min(...vs);
    let max = Math.max(...vs);
    const nolWajib = sumbu === "kanan" || dariNol || ss.some((s) => s.jenis === "batang");
    if (nolWajib) {
      min = Math.min(0, min);
      max = Math.max(max, 0) * 1.08 || 1;
    } else {
      const ruang = Math.max((max - min) * 0.2, 1);
      min -= ruang;
      max += ruang;
    }
    return skala(min, max);
  };
  const kiri = domain("kiri");
  const kanan = adaKanan ? domain("kanan") : null;
  const fmtSumbu = (sumbu: "kiri" | "kanan", v: number) => {
    const s = seri.find((q) => (q.sumbu ?? "kiri") === sumbu);
    // Sumbu total follower perlu angka utuh agar perubahan kecil terbaca.
    if (!dariNol && sumbu === "kiri") return angka(v);
    return s?.format ? s.format(v) : ringkas(v);
  };

  const teksKiri = kiri.tanda.map((v) => fmtSumbu("kiri", v));
  const pL = Math.max(0, ...teksKiri.map((t) => t.length)) * 7 + 12;
  const pR = kanan ? 46 : 12;
  const pT = 22;
  const pB = 28;
  const w = W - pL - pR;
  const h = H - pT - pB;
  const lebarKolom = n ? w / n : w;
  const cx = (i: number) => pL + lebarKolom * (i + 0.5);
  const cy = (v: number, sumbu: "kiri" | "kanan" = "kiri") => {
    const d = sumbu === "kanan" && kanan ? kanan : kiri;
    return pT + h - ((v - d.min) / (d.max - d.min || 1)) * h;
  };
  const setiap = Math.max(1, Math.ceil(52 / Math.max(lebarKolom, 1)));
  const batang = seri.filter((s) => s.jenis === "batang");
  const lebarBatang = Math.min(28, Math.max(3, (lebarKolom * 0.62) / Math.max(batang.length, 1)));
  const tampilLabel = lebarKolom >= 34;
  const nilaiTeks = (s: Seri, v: number) => (s.format ? s.format(v) : angka(v));

  const pilih = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const px = ((clientX - r.left) / r.width) * W;
    setAktif(Math.min(n - 1, Math.max(0, Math.floor((px - pL) / lebarKolom))));
  };

  return (
    <div className="space-y-2">
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-main">
        {seri.map((s) => {
          const w = s.warna || "var(--c-masuk, #38bdf8)";
          return (
            <li key={s.nama} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className={clsx(
                  "inline-block",
                  s.jenis === "garis"
                    ? s.putus
                      ? "w-4 border-t-2 border-dashed"
                      : "h-1 w-4 rounded-full"
                    : "size-3 rounded-[3px]"
                )}
                style={s.putus ? { borderColor: w } : { background: w }}
              />
              {s.nama}
            </li>
          );
        })}
        {target && (
          <li className="flex items-center gap-1.5" style={{ color: "var(--c-target, #fbbf24)" }}>
            <span aria-hidden className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: "var(--c-target, #fbbf24)" }} />
            {target.label}
          </li>
        )}
      </ul>

      <div ref={ref} className="relative w-full" style={{ minHeight: H }}>
        {!adaIsi || n === 0 ? (
          <div className="grid place-items-center rounded-2xl border border-dashed border-line text-center text-sm text-muted px-4" style={{ height: H }}>
            {kosong}
          </div>
        ) : lebar > 0 ? (
          <svg
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={label}
            tabIndex={0}
            className="block select-none touch-pan-y"
            onPointerMove={(e) => pilih(e.clientX, e.currentTarget)}
            onPointerDown={(e) => pilih(e.clientX, e.currentTarget)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setAktif(null)}
            onBlur={() => setAktif(null)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              const arah = e.key === "ArrowLeft" ? -1 : 1;
              setAktif((a) => Math.min(n - 1, Math.max(0, a === null ? (arah > 0 ? 0 : n - 1) : a + arah)));
            }}
          >
            {kiri.tanda.map((v, i) => (
              <g key={v}>
                <line x1={pL} x2={W - pR} y1={cy(v)} y2={cy(v)} stroke="var(--border)" strokeWidth={v === 0 ? 2 : 1} strokeOpacity={v === 0 ? 0.9 : 0.6} />
                <text x={pL - 8} y={cy(v) + 4} textAnchor="end" fontSize={11} fontWeight={600} fill="var(--muted)" className="tabular-nums select-none">
                  {teksKiri[i]}
                </text>
              </g>
            ))}
            {kanan?.tanda.map((v) => (
              <text key={v} x={W - pR + 6} y={cy(v, "kanan") + 4} fontSize={11} fontWeight={700} fill={seri.find((s) => s.sumbu === "kanan")?.warna || "var(--c-ungu, #c084fc)"} className="tabular-nums select-none">
                {fmtSumbu("kanan", v)}
              </text>
            ))}

            {aktif !== null && (
              <rect x={pL + lebarKolom * aktif} y={pT} width={lebarKolom} height={h} fill="var(--text)" opacity={0.07} />
            )}

            {batang.map((s, j) => {
              const w = s.warna || "var(--c-masuk, #38bdf8)";
              return s.nilai.map((v, i) => {
                if (v === null) return null;
                const x0 = cx(i) - (lebarBatang * batang.length) / 2 + j * lebarBatang;
                const y = cy(v, s.sumbu);
                const dasar = cy(0, s.sumbu);
                return (
                  <g key={`${s.nama}-${i}`}>
                    <rect x={x0 + 1} y={Math.min(y, dasar)} width={Math.max(2, lebarBatang - 2)} height={v === 0 ? 0 : Math.max(2, Math.abs(dasar - y))} rx={3} fill={w} />
                    {s.label && tampilLabel && v > 0 && (
                      <text x={x0 + lebarBatang / 2} y={y - 5} textAnchor="middle" fontSize={11} fontWeight={800} fill="var(--text)">{ringkas(v)}</text>
                    )}
                  </g>
                );
              });
            })}

            {target && (
              <line x1={pL} x2={W - pR} y1={cy(target.nilai, target.sumbu)} y2={cy(target.nilai, target.sumbu)} stroke="var(--c-target, #fbbf24)" strokeWidth={2} strokeDasharray="6 5" />
            )}

            {seri
              .filter((s) => s.jenis === "garis")
              .map((s) => {
                const w = s.warna || "var(--c-masuk, #38bdf8)";
                let d = "";
                let putus = true;
                s.nilai.forEach((v, i) => {
                  if (v === null) { putus = true; return; }
                  d += `${putus ? "M" : "L"}${cx(i)} ${cy(v, s.sumbu)} `;
                  putus = false;
                });
                return (
                  <g key={s.nama}>
                    <path
                      d={d}
                      fill="none"
                      stroke={w}
                      strokeWidth={3}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      strokeDasharray={s.putus ? "6 5" : undefined}
                    />
                    {s.nilai.map((v, i) =>
                      v === null ? null : (
                        <g key={i}>
                          <circle cx={cx(i)} cy={cy(v, s.sumbu)} r={aktif === i ? 6 : 4} fill={w} stroke="var(--surface)" strokeWidth={2} />
                          {s.label && tampilLabel && (
                            <text
                              x={cx(i)}
                              y={cy(v, s.sumbu) + (s.label === "atas" ? -10 : 19)}
                              textAnchor="middle"
                              fontSize={11}
                              fontWeight={800}
                              fill={w}
                              stroke="var(--surface)"
                              strokeWidth={3}
                              paintOrder="stroke"
                              className="tabular-nums"
                            >
                              {!dariNol ? angka(v) : s.format ? s.format(v) : ringkas(v)}
                            </text>
                          )}
                        </g>
                      )
                    )}
                  </g>
                );
              })}

            {x.map((t, i) =>
              (n - 1 - i) % setiap === 0 ? (
                <text key={i} x={cx(i)} y={H - 8} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--muted)" className="select-none">
                  {t}
                </text>
              ) : null
            )}
          </svg>
        ) : null}

        {aktif !== null && adaIsi && aktif < n && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 w-44 rounded-xl border border-control bg-surface p-2.5 text-xs shadow-xl"
            style={{ left: Math.min(Math.max(0, cx(aktif) > W / 2 ? cx(aktif) - 188 : cx(aktif) + 12), Math.max(0, W - 176)) }}
          >
            <div className="font-extrabold text-main mb-1 line-clamp-2">{(judulTitik ?? x)[aktif]}</div>
            {seri.map((s) => (
              <div key={s.nama} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-muted">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: s.warna }} />
                  {s.nama}
                </span>
                <span className="font-extrabold text-main tabular-nums">
                  {s.nilai[aktif] === null ? "–" : nilaiTeks(s, s.nilai[aktif]!)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {adaIsi && n > 0 && (
        <div>
          <button
            type="button"
            className="tap text-xs font-bold text-kobalt cursor-pointer hover:underline inline-flex items-center"
            aria-expanded={tabel}
            aria-controls={idTabel}
            onClick={() => setTabel((t) => !t)}
          >
            {tabel ? "Sembunyikan angka" : "Lihat angka"}
          </button>
          {tabel && (
            <div id={idTabel} className="mt-2 max-h-80 overflow-auto rounded-2xl border border-line">
              <table className="w-full text-xs tabular-nums">
                <thead className="sticky top-0 bg-sunken text-muted">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left font-extrabold">Tanggal / konten</th>
                    {seri.map((s) => (
                      <th key={s.nama} scope="col" className="px-3 py-2 text-right font-extrabold">{s.nama}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {x.map((_, i) => i).reverse().map((i) => (
                    <tr key={i} className="border-t border-line">
                      <th scope="row" className="px-3 py-2 text-left font-bold text-main">{(judulTitik ?? x)[i]}</th>
                      {seri.map((s) => (
                        <td key={s.nama} className="px-3 py-2 text-right font-semibold text-main">
                          {s.nilai[i] === null ? "–" : nilaiTeks(s, s.nilai[i]!)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface Potongan {
  nama: string;
  nilai: number;
  warna: string;
}

/** Donat + daftar angka. Angka dan persen selalu tertulis, tidak hanya warna. */
export function Donat({ data, label, satuan }: { data: Potongan[]; label: string; satuan: string }) {
  const jumlah = data.reduce((s, d) => s + d.nilai, 0);
  if (jumlah <= 0) {
    return <div className="grid h-40 place-items-center rounded-2xl border border-dashed border-line text-sm text-muted">Belum ada data.</div>;
  }
  const R = 62;
  const K = 2 * Math.PI * R;
  const isi = data.filter((d) => d.nilai > 0);
  const potongan = isi.map((d, i) => ({
    ...d,
    panjang: (d.nilai / jumlah) * K,
    mulai: (isi.slice(0, i).reduce((s, q) => s + q.nilai, 0) / jumlah) * K,
  }));
  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <svg width={164} height={164} viewBox="0 0 164 164" role="img" aria-label={label} className="shrink-0">
        <g transform="rotate(-90 82 82)">
          {potongan.map((d) => {
            const tampak = Math.max(0, d.panjang - (potongan.length > 1 ? 2 : 0));
            return (
              <circle key={d.nama} cx={82} cy={82} r={R} fill="none" stroke={d.warna} strokeWidth={24}
                strokeDasharray={`${tampak} ${K - tampak}`} strokeDashoffset={-d.mulai} />
            );
          })}
        </g>
        <text x={82} y={82} textAnchor="middle" fontSize={20} fontWeight={800} fill="var(--text)">{ringkas(jumlah)}</text>
        <text x={82} y={100} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--muted)">{satuan}</text>
      </svg>
      <ul className="min-w-[180px] flex-1 space-y-1.5 text-sm">
        {data.map((d) => (
          <li key={d.nama} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 font-semibold text-main">
              <span aria-hidden className="size-3 rounded-[3px]" style={{ background: d.warna }} />
              {d.nama}
            </span>
            <span className="tabular-nums">
              <b className="text-main">{angka(d.nilai)}</b>{" "}
              <span className="text-muted">({angka((d.nilai / jumlah) * 100, 1)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Batang mendatar berurutan: label, batang, angka. */
export function BatangBaris({ data, warna }: { data: { label: string; nilai: number; teks: string }[]; warna: string }) {
  if (!data.length) {
    return <div className="grid h-40 place-items-center rounded-2xl border border-dashed border-line text-sm text-muted">Belum ada data.</div>;
  }
  const maks = Math.max(...data.map((d) => d.nilai), 0) || 1;
  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[minmax(72px,auto)_1fr_auto] items-center gap-3 text-sm">
          <span className="font-semibold text-main">{d.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-sunken border border-line">
            <span className="block h-full rounded-full" style={{ width: `${(d.nilai / maks) * 100}%`, background: warna }} />
          </span>
          <span className="min-w-16 text-right font-bold text-main tabular-nums">{d.teks}</span>
        </li>
      ))}
    </ul>
  );
}
