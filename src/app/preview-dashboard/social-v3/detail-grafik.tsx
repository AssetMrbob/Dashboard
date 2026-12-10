"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { addDays, formatDate } from "@/lib/date";
import {
  deretTanggal,
  rataRata,
  susunHarian,
  tanggalWib,
  TARGET_ER,
  type Hari,
  type Jaringan,
  type Konten,
  type SocialDaily,
} from "@/lib/performa";
import type { FollowerMetric } from "@/lib/types";
import { GrafikWaktu, angka, type Seri } from "./charts";

export type MetrikGrafik = "reach" | "followers" | "engagement" | "interaksi" | "konten";

type Kolom = {
  nama: string;
  warna: string;
  /** Digambar di grafik; false = hanya di tabel. */
  grafik: boolean;
  ambil: (h: Hari, ks: Konten[]) => number | null;
  fmt?: (n: number) => string;
  /** Baris Total hanya untuk angka yang memang boleh dijumlahkan antar hari. */
  total: boolean;
  /** Baris rata-rata per hari. */
  rata: boolean;
};

const BRAND = "var(--s3-brand)";
const UNGU = "var(--s3-social-purple)";
const plus = (n: number) => `${n > 0 ? "+" : ""}${angka(n)}`;
const persen = (n: number) => `${angka(n, 2)}%`;

function susunKolom(metric: MetrikGrafik, ig: boolean, adaViewsAkun: boolean): { judul: string; kolom: Kolom[]; target?: { nilai: number; label: string } } {
  const k = (c: Partial<Kolom> & Pick<Kolom, "nama" | "ambil">): Kolom => ({ warna: BRAND, grafik: true, total: true, rata: true, ...c });
  if (metric === "reach") {
    if (adaViewsAkun) {
      return {
        judul: ig ? "Views & Reach akun" : "Views akun",
        kolom: [
          k({ nama: "Views", ambil: (h) => h.views }),
          ...(ig
            ? [
                k({ nama: "Reach", warna: UNGU, ambil: (h) => h.reach, total: false }),
                k({ nama: "Akun terlibat", warna: UNGU, grafik: false, ambil: (h) => h.engaged, total: false }),
              ]
            : []),
        ],
      };
    }
    return {
      judul: "Views konten KPI menurut tanggal terbit",
      kolom: [
        k({ nama: "Views konten KPI", ambil: (h) => (h.posts > 0 ? h.postViews : null) }),
        k({ nama: "Konten terbit", grafik: false, ambil: (h) => h.posts }),
      ],
    };
  }
  if (metric === "followers") {
    if (ig) {
      return {
        judul: "Followers",
        kolom: [
          k({ nama: "Gain", ambil: (h) => h.gained, fmt: plus }),
          k({ nama: "Loss", warna: "var(--s3-bad)", ambil: (h) => h.lost, fmt: (n) => (n === 0 ? "0" : "−" + angka(Math.abs(n))) }),
          k({ nama: "Pertumbuhan (net)", warna: "var(--s3-ok)", ambil: (h) => h.net, fmt: plus }),
          k({ nama: "Total followers", grafik: false, ambil: (h) => h.followers, total: false, rata: false }),
        ],
      };
    }
    return { judul: "Likes video KPI menurut tanggal terbit", kolom: [k({ nama: "Likes", ambil: (h) => (h.posts > 0 ? h.likes : null) })] };
  }
  if (metric === "engagement") {
    return {
      judul: "Engagement Rate",
      target: { nilai: TARGET_ER, label: `Target ER ${TARGET_ER}%` },
      kolom: [
        k({ nama: "ER", warna: "var(--s3-ok)", ambil: (_h, ks) => rataRata(ks.map((x) => x.er)), fmt: persen, total: false }),
        k({ nama: "Konten terbit", grafik: false, ambil: (h) => h.posts }),
      ],
    };
  }
  if (metric === "interaksi") {
    return {
      judul: "Interaksi konten",
      kolom: [
        k({ nama: "Likes", ambil: (h) => (h.posts > 0 ? h.likes : null) }),
        k({ nama: "Komentar", warna: "var(--s3-output-3)", ambil: (h) => (h.posts > 0 ? h.comments : null) }),
        k({ nama: "Share", warna: UNGU, ambil: (h) => (h.posts > 0 ? h.shares : null) }),
        ...(ig ? [k({ nama: "Save", warna: "var(--s3-warn-fill)", ambil: (h: Hari) => (h.posts > 0 ? h.saves : null) })] : []),
      ],
    };
  }
  return { judul: "Konten terbit", kolom: [k({ nama: "Konten terbit", ambil: (h) => h.posts })] };
}

const tglPendek = (d: string) => formatDate(d);
const tglLengkap = (d: string) => formatDate(d, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

const PRESET = [
  { id: "7", label: "7 hari", hari: 7 },
  { id: "14", label: "14 hari", hari: 14 },
  { id: "30", label: "30 hari", hari: 30 },
] as const;

export function DetailGrafik({
  open,
  onClose,
  metric,
  platform,
  daily,
  followers,
  konten,
  today,
  awalPeriode,
  akhirPeriode,
}: {
  open: boolean;
  onClose: () => void;
  metric: MetrikGrafik;
  platform: Jaringan;
  daily: SocialDaily[];
  followers: FollowerMetric[];
  /** Semua konten platform ini (tidak dibatasi periode), sudah bermetrik. */
  konten: Konten[];
  today: string;
  awalPeriode: string | null;
  akhirPeriode: string | null;
}) {
  const ig = platform === "instagram";
  const [awal, setAwal] = useState(() => addDays(today, -13));
  const [akhir, setAkhir] = useState(today);

  const paling = useMemo(() => {
    const semua = [
      ...daily.filter((d) => d.platform === platform).map((d) => d.metric_date),
      ...followers.filter((f) => f.platform === platform).map((f) => f.recorded_date),
    ];
    return semua.length ? semua.reduce((a, b) => (a < b ? a : b)) : null;
  }, [daily, followers, platform]);

  const salah = awal > akhir ? "Tanggal awal harus sebelum tanggal akhir." : null;
  const terlalu = !salah && deretTanggal(awal, akhir).length >= 400 ? "Rentang dibatasi 400 hari." : null;

  const hari = useMemo(
    () => (salah ? [] : susunHarian({ platform, daily, followers, konten, start: awal, end: akhir, today })),
    [salah, platform, daily, followers, konten, awal, akhir, today]
  );

  const kontenPerTanggal = useMemo(() => {
    const m = new Map<string, Konten[]>();
    for (const x of konten) {
      if (x.dikecualikan || x.kpiEligible === false) continue;
      const t = tanggalWib(x.publishAt);
      m.set(t, [...(m.get(t) ?? []), x]);
    }
    return m;
  }, [konten]);

  const adaViewsAkun = useMemo(() => hari.some((h) => h.views !== null), [hari]);
  const { judul, kolom, target } = useMemo(() => susunKolom(metric, ig, adaViewsAkun), [metric, ig, adaViewsAkun]);

  const nilai = (kl: Kolom, h: Hari) => kl.ambil(h, kontenPerTanggal.get(h.date) ?? []);
  const format = (kl: Kolom, n: number | null) => (n === null ? "–" : kl.fmt ? kl.fmt(n) : angka(n));

  const seri: Seri[] = kolom
    .filter((kl) => kl.grafik)
    .map((kl) => ({ nama: kl.nama, warna: kl.warna, jenis: "garis" as const, nilai: hari.map((h) => nilai(kl, h)), format: kl.fmt }));

  const ringkasan = kolom.map((kl) => {
    const ada = hari.map((h) => nilai(kl, h)).filter((n): n is number => n !== null);
    return {
      total: kl.total && ada.length ? ada.reduce((s, n) => s + n, 0) : null,
      rata: kl.rata && ada.length ? ada.reduce((s, n) => s + n, 0) / ada.length : null,
    };
  });

  const pilihPreset = (n: number) => {
    setAkhir(today);
    setAwal(addDays(today, -(n - 1)));
  };
  const aktif = (n: number) => akhir === today && awal === addDays(today, -(n - 1));
  const akhirP = akhirPeriode && akhirPeriode < today ? akhirPeriode : today;
  const periodeAktif = awalPeriode !== null && awal === awalPeriode && akhir === akhirP;

  const awalFollower = hari.find((h) => h.followers !== null)?.followers ?? null;
  const akhirFollower = [...hari].reverse().find((h) => h.followers !== null)?.followers ?? null;

  function unduh() {
    const baris = [["Tanggal", ...kolom.map((kl) => kl.nama)], ...hari.map((h) => [h.date, ...kolom.map((kl) => String(nilai(kl, h) ?? ""))])];
    const csv = baris.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `performa-${platform}-${metric}-${awal}_${akhir}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const input = "h-9 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-nested)] px-2 text-[13px] text-[var(--s3-text)] [color-scheme:light_dark]";

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent open={open} title={`Detail ${judul}`} description={`${ig ? "Instagram" : "TikTok"} · per hari`} size="xl" className="performa-v3">
        <div className="min-h-0 space-y-3 overflow-y-auto p-3 md:p-4">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
            <label className="space-y-1 text-[12px] text-[var(--s3-muted)]">
              Dari tanggal
              <input type="date" className={`${input} block`} value={awal} min={paling ?? undefined} max={akhir} onChange={(e) => e.target.value && setAwal(e.target.value)} />
            </label>
            <label className="space-y-1 text-[12px] text-[var(--s3-muted)]">
              Sampai tanggal
              <input type="date" className={`${input} block`} value={akhir} max={today} onChange={(e) => e.target.value && setAkhir(e.target.value > today ? today : e.target.value)} />
            </label>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Rentang cepat">
              {PRESET.map((p) => (
                <Button key={p.id} size="sm" variant={aktif(p.hari) ? "secondary" : "ghost"} onClick={() => pilihPreset(p.hari)}>{p.label}</Button>
              ))}
              {awalPeriode && akhirPeriode && (
                <Button size="sm" variant={periodeAktif ? "secondary" : "ghost"} onClick={() => { setAwal(awalPeriode); setAkhir(akhirP); }}>Periode ini</Button>
              )}
              {paling && (
                <Button size="sm" variant={awal === paling && akhir === today ? "secondary" : "ghost"} onClick={() => { setAwal(paling); setAkhir(today); }}>Semua data</Button>
              )}
            </div>
            <Button size="sm" variant="ghost" className="ml-auto" onClick={unduh} disabled={!hari.length}><Download className="size-3.5" /> Unduh CSV</Button>
          </div>

          {(salah || terlalu) && <p role="alert" className="text-[12px] text-[var(--s3-bad)]">{salah ?? terlalu}</p>}

          {metric === "followers" && ig && awalFollower !== null && akhirFollower !== null && (
            <p className="s3-tnum text-[12.5px] text-[var(--s3-muted)]">
              Total followers {angka(awalFollower)} → {angka(akhirFollower)} (<strong className="text-[var(--s3-text)]">{plus(akhirFollower - awalFollower)}</strong>) pada rentang ini.
            </p>
          )}

          <GrafikWaktu
            label={`Grafik detail ${judul}`}
            x={hari.map((h) => tglPendek(h.date))}
            judulTitik={hari.map((h) => tglLengkap(h.date))}
            tinggi={260}
            tampilTabel={false}
            target={target}
            seri={seri}
            kosong="Belum ada data pada rentang tanggal ini."
          />

          {hari.length > 0 && (
            <div className="max-h-[22rem] overflow-auto rounded-xl border border-[var(--s3-border)]">
              <table className="s3-tnum w-full text-[12px]">
                <thead className="sticky top-0 z-10 bg-[var(--s3-nested)]">
                  <tr>
                    <th className="p-2 text-left">Tanggal</th>
                    {kolom.map((kl) => <th key={kl.nama} className="p-2 text-right">{kl.nama}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {[...hari].reverse().map((h) => (
                    <tr key={h.date} className="border-t border-[var(--s3-border)]">
                      <td className="whitespace-nowrap p-2">{tglLengkap(h.date)}</td>
                      {kolom.map((kl) => <td key={kl.nama} className="p-2 text-right">{format(kl, nilai(kl, h))}</td>)}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="sticky bottom-0 bg-[var(--s3-nested)] font-semibold">
                  {ringkasan.some((r) => r.total !== null) && (
                    <tr className="border-t border-[var(--s3-border)]">
                      <td className="p-2">Total</td>
                      {kolom.map((kl, i) => <td key={kl.nama} className="p-2 text-right">{format(kl, ringkasan[i].total)}</td>)}
                    </tr>
                  )}
                  {ringkasan.some((r) => r.rata !== null) && (
                    <tr className="border-t border-[var(--s3-border)]">
                      <td className="p-2">Rata-rata per hari</td>
                      {kolom.map((kl, i) => {
                        const r = ringkasan[i].rata;
                        return <td key={kl.nama} className="p-2 text-right">{format(kl, r === null ? null : Math.round(r * 100) / 100)}</td>;
                      })}
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
          )}
          <p className="text-[11px] text-[var(--s3-muted)]">Tanda “–” berarti datanya belum ada atau belum dirilis. Pertumbuhan dihitung dari masuk dikurangi keluar; bila tidak ada, dari selisih total followers hari ini dan kemarin.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
