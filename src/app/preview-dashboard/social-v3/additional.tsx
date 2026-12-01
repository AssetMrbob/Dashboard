import Image from "next/image";
import { Clock, ExternalLink, Images, Video } from "lucide-react";
import clsx from "clsx";
import { formatDate } from "@/lib/date";
import type { FollowerMetric } from "@/lib/types";
import {
  bagikanPer1000,
  capaianPerPic,
  dasarKonten,
  deretTanggal,
  kumulatifVsTarget,
  tanggalWib,
  waktuPosting,
  HARI_SINGKAT,
  SLOT_JAM,
  TARGET_ER,
  type Hari,
  type Jaringan,
  type Konten,
} from "@/lib/performa";
import { angka, GrafikWaktu, ringkas } from "./charts";
import { Kartu } from "./ui";

const KOSONG = "grid min-h-32 place-items-center rounded-2xl border border-dashed border-line p-4 text-center text-sm text-muted";

export function TargetFollower({ followers, platform, periode, target }: {
  followers: FollowerMetric[];
  platform: Jaringan;
  periode: { start: string; end: string };
  target: number;
}) {
  const k = kumulatifVsTarget({ followers, platform, start: periode.start, end: periode.end, target });
  const pertama = k.tercapai.findIndex((v) => v !== null);
  const ada = pertama >= 0;
  // Bila catatan baru ada di tengah periode, angka terkumpul belum mencakup hari-hari sebelumnya.
  const susulan = pertama > 0 ? ` Catatan baru ada sejak ${formatDate(k.tanggal[pertama])}, hari sebelumnya belum terhitung.` : "";
  return (
    <Kartu judul="Followers terkumpul dibanding target" keterangan={`Pertumbuhan bersih dijumlahkan dari ${formatDate(periode.start)} sampai ${formatDate(periode.end)}. Garis target naik rata sampai ${angka(target)}.${susulan}`}>
      {ada ? (
        <GrafikWaktu
          label="Grafik followers terkumpul dibanding target periode"
          x={k.tanggal.map((d) => formatDate(d))}
          seri={[
            { nama: "Terkumpul", warna: "var(--c-masuk)", jenis: "garis", nilai: k.tercapai },
            { nama: "Target", warna: "var(--c-target)", jenis: "garis", nilai: k.garis, putus: true },
          ]}
        />
      ) : (
        <div className={KOSONG}>Belum ada catatan pertumbuhan follower untuk periode ini.</div>
      )}
    </Kartu>
  );
}

export function TargetLikes({ konten, rentang, today, target }: {
  konten: Konten[];
  rentang: { start: string; end: string };
  today: string;
  target: number;
}) {
  const tanggal = deretTanggal(rentang.start, rentang.end);
  const likesPerHari = new Map<string, number>();
  for (const k of konten) {
    const hari = tanggalWib(k.publishAt);
    likesPerHari.set(hari, (likesPerHari.get(hari) ?? 0) + k.likes);
  }
  const tercapai = tanggal.map((hari, i) => hari <= today
    ? tanggal.slice(0, i + 1).reduce((jumlah, d) => jumlah + (likesPerHari.get(d) ?? 0), 0)
    : null);
  return (
    <Kartu judul="Likes TikTok terkumpul dibanding target" keterangan={`Jumlah likes pada video yang tayang ${formatDate(rentang.start)} sampai ${formatDate(rentang.end)}. Garis target naik rata sampai ${angka(target)}. Angka video dapat berubah saat Metricool memperbarui data.`}>
      {konten.length ? (
        <GrafikWaktu
          label="Grafik likes TikTok terkumpul dibanding target periode"
          x={tanggal.map((d) => formatDate(d))}
          seri={[
            { nama: "Terkumpul", warna: "var(--c-masuk)", jenis: "garis", nilai: tercapai },
            { nama: "Target", warna: "var(--c-target)", jenis: "garis", nilai: tanggal.map((_, i) => Math.round(target * (i + 1) / tanggal.length)), putus: true },
          ]}
        />
      ) : (
        <div className={KOSONG}>Belum ada likes video TikTok untuk rentang konten ini.</div>
      )}
    </Kartu>
  );
}

export function StoryVsFollower({ hari }: { hari: Hari[] }) {
  return (
    <Kartu judul="Story dan followers masuk" keterangan="Batang: followers masuk. Garis: jumlah story. Bergerak bersama belum berarti story penyebabnya.">
      <GrafikWaktu
        label="Grafik followers masuk dan jumlah story per hari"
        x={hari.map((h) => formatDate(h.date))}
        seri={[
          { nama: "Followers masuk", warna: "var(--c-masuk)", jenis: "batang", nilai: hari.map((h) => h.gained) },
          { nama: "Story", warna: "var(--c-ungu)", jenis: "garis", sumbu: "kanan", nilai: hari.map((h) => h.stories) },
        ]}
      />
    </Kartu>
  );
}

export function WaktuPosting({ konten }: { konten: Konten[] }) {
  const sel = waktuPosting(konten);
  const dasar = dasarKonten(konten);
  const maks = Math.max(1, ...sel.map((s) => s.rata));

  // Hitung performa per slot jam
  const ringkasSlot = SLOT_JAM.map((slot, idx) => {
    const selDiSlot = sel.filter((s) => s.slot === idx);
    const totalKonten = selDiSlot.reduce((acc, s) => acc + s.jumlah, 0);
    const totalNilai = selDiSlot.reduce((acc, s) => acc + s.rata * s.jumlah, 0);
    const rataRata = totalKonten > 0 ? Math.round(totalNilai / totalKonten) : 0;
    return { ...slot, totalKonten, rataRata };
  });

  return (
    <div className="space-y-3">
      {/* Panduan & Kartu Prime Time */}
      <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="text-sm font-bold text-main flex items-center gap-2">
              <Clock className="size-4 text-kobalt" />
              Panduan Jam Tayang & Prime Time
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Menemukan jam dan hari terbaik saat audiens paling aktif menonton konten. Sel dengan warna lebih pekat menghasilkan {dasar} tertinggi.
            </p>
          </div>
          <span className="text-xs font-semibold text-muted bg-sunken px-2.5 py-1 rounded-lg border border-line shrink-0">
            Zona Waktu: WIB (UTC+7)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
          {ringkasSlot.map((s) => (
            <div
              key={s.label}
              className={clsx(
                "rounded-xl border p-2.5 text-center transition-all",
                s.label === "18–24"
                  ? "border-kobalt/50 bg-kobalt/10 shadow-xs"
                  : "border-line bg-sunken"
              )}
            >
              <div className="text-[10px] font-bold text-muted uppercase">
                {s.label === "18–24" ? "Malam (Prime Time)" : s.label === "15–18" ? "Sore" : s.label === "12–15" ? "Siang" : s.label === "09–12" ? "Pagi" : "Subuh/Dini Hari"}
              </div>
              <div className="text-sm font-semibold text-main mt-0.5">{s.label} WIB</div>
              <div className="text-[11px] font-bold text-kobalt mt-1">
                {s.rataRata > 0 ? `${ringkas(s.rataRata)} ${dasar}` : "–"}
              </div>
              <div className="text-[10px] text-muted">{s.totalKonten} konten</div>
            </div>
          ))}
        </div>
      </div>

      {/* Heatmap Matrix */}
      <Kartu
        judul="Heatmap Waktu Posting"
        keterangan={`Rata-rata ${dasar} menurut hari dan jam tayang (WIB). Sel yang kosong (–) berarti tim belum pernah posting di jam tersebut pada rentang periode ini.`}
      >
        {sel.length ? (
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[340px] table-fixed text-center text-sm tabular-nums">
              <thead className="bg-sunken text-xs text-muted">
                <tr>
                  <th scope="col" className="w-12 px-2 py-2.5 text-left font-semibold">Hari</th>
                  {SLOT_JAM.map((s) => (
                    <th key={s.label} scope="col" className="px-1 py-2.5 font-semibold">
                      <div>{s.label}</div>
                      <div className="text-[9px] font-normal text-muted">
                        {s.label === "18–24" ? "Malam" : s.label === "15–18" ? "Sore" : s.label === "12–15" ? "Siang" : s.label === "09–12" ? "Pagi" : "Dini"}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HARI_SINGKAT.map((nama, h) => (
                  <tr key={nama} className="border-t border-line hover:bg-sunken/30">
                    <th scope="row" className="px-2 py-2.5 text-left font-bold text-main">{nama}</th>
                    {SLOT_JAM.map((s, i) => {
                      const c = sel.find((x) => x.hari === h && x.slot === i);
                      return (
                        <td
                          key={s.label}
                          className="h-14 px-1 py-1.5 transition-colors"
                          style={
                            c
                              ? {
                                  background: `color-mix(in srgb, var(--c-masuk) ${Math.round(12 + (c.rata / maks) * 45)}%, transparent)`,
                                }
                              : undefined
                          }
                        >
                          {c ? (
                            <div className="space-y-0.5">
                              <div className="font-semibold text-main text-xs sm:text-sm">{ringkas(c.rata)}</div>
                              <div className="text-[10px] font-semibold text-main/80">{c.jumlah} konten</div>
                            </div>
                          ) : (
                            <span className="text-muted/50 text-xs">–</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={KOSONG}>Belum ada konten untuk dihitung pada periode ini.</div>
        )}
      </Kartu>
    </div>
  );
}

function DaftarSkor({ data, dasar, warna, maks }: { data: ReturnType<typeof bagikanPer1000>; dasar: string; warna: string; maks: number }) {
  return (
    <ol className="divide-y divide-line rounded-2xl border border-line bg-surface overflow-hidden">
      {data.map((d, i) => (
        <li key={d.id} className="p-3 sm:p-3.5 flex items-center justify-between gap-3 text-xs hover:bg-sunken/40 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            {/* Thumbnail */}
            <div className="relative size-12 shrink-0 rounded-xl overflow-hidden border border-line bg-sunken grid place-items-center">
              {d.thumb ? (
                <Image src={d.thumb} alt="" fill sizes="48px" className="object-cover" />
              ) : d.format === "reels_video" ? (
                <Video className="size-5 text-muted" aria-hidden />
              ) : (
                <Images className="size-5 text-muted" aria-hidden />
              )}
              <span className="absolute bottom-0.5 right-0.5 bg-black/75 text-white text-[9px] font-semibold px-1 rounded">
                0{i + 1}
              </span>
            </div>

            <div className="min-w-0 space-y-0.5">
              {d.url ? (
                <a
                  href={d.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-main hover:text-kobalt hover:underline truncate block max-w-xs sm:max-w-sm"
                  title={d.title}
                >
                  {d.title}
                </a>
              ) : (
                <span className="font-bold text-main truncate block max-w-xs sm:max-w-sm" title={d.title}>
                  {d.title}
                </span>
              )}
              <div className="text-[11px] text-muted flex items-center gap-2">
                <span>Tayang {formatDate(tanggalWib(d.publishAt))}</span>
                <span>·</span>
                <span>{angka(d.dasar)} {dasar}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-right">
            <div>
              <div className="font-semibold text-main tabular-nums text-sm">{angka(d.skor, 1)}</div>
              <div className="text-[9px] text-muted uppercase">per 1k {dasar}</div>
              <div className="mt-1 w-16 h-1.5 overflow-hidden rounded-full border border-line bg-sunken">
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, (d.skor / maks) * 100)}%`, background: warna }} />
              </div>
            </div>

            {d.url && (
              <a
                href={d.url}
                target="_blank"
                rel="noopener noreferrer"
                className="size-7 rounded-lg bg-sunken border border-line text-muted hover:text-main grid place-items-center"
                aria-label={`Buka ${d.title}`}
              >
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PalingDibagikan({ konten, platform }: { konten: Konten[]; platform: Jaringan }) {
  const urut = bagikanPer1000(konten);
  const dasar = dasarKonten(konten);
  const apa = platform === "instagram" ? "Share + save" : "Share";
  const kata = platform === "instagram" ? "dibagikan atau disimpan" : "dibagikan";
  const atas = urut.slice(0, 5);
  // Tidak mengulang konten yang sudah ada di daftar teratas.
  const bawah = urut.slice(atas.length).slice(-5).reverse();
  const maks = urut[0]?.skor || 1;
  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
      <Kartu judul={`Paling sering ${kata}`} keterangan={`5 teratas. ${apa} per 1.000 ${dasar}.`}>
        {atas.length ? <DaftarSkor data={atas} dasar={dasar} maks={maks} warna="var(--c-hijau)" /> : <div className={KOSONG}>Belum ada konten untuk dihitung.</div>}
      </Kartu>
      <Kartu judul={`Paling jarang ${kata}`} keterangan="Mulai dari yang paling rendah. Bahan evaluasi.">
        {bawah.length ? <DaftarSkor data={bawah} dasar={dasar} maks={maks} warna="var(--c-keluar)" /> : <div className={KOSONG}>Butuh lebih dari 5 konten.</div>}
      </Kartu>
    </div>
  );
}

export function CapaianPic({ konten }: { konten: Konten[] }) {
  const data = capaianPerPic(konten);
  const tanpa = konten.filter((k) => !k.dikecualikan && k.adaMetrik && !k.pic).length;
  return (
    <Kartu judul="Capaian per PIC" keterangan={tanpa ? `${tanpa} konten belum punya PIC. Isi PIC dan link konten di Kalender Konten.` : undefined}>
      {data.length ? (
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[460px] text-sm tabular-nums">
            <thead className="bg-sunken text-xs text-muted">
              <tr>
                {["PIC", "Konten", "Views", "ER rata-rata", `ER ≥ ${TARGET_ER}%`, "Viral"].map((h, i) => (
                  <th key={h} scope="col" className={`px-3 py-2.5 font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.pic} className="border-t border-line">
                  <th scope="row" className="px-3 py-2.5 text-left font-bold text-main">{d.pic}</th>
                  <td className="px-3 py-2.5 text-right text-main">{angka(d.jumlah)}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-main">{angka(d.views)}</td>
                  <td className="px-3 py-2.5 text-right text-main">{angka(d.erRata, 2)}%</td>
                  <td className="px-3 py-2.5 text-right text-main">{angka(d.lolosEr)}</td>
                  <td className="px-3 py-2.5 text-right text-main">{angka(d.viral)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={KOSONG}>Belum ada konten yang punya PIC di periode ini.</div>
      )}
    </Kartu>
  );
}
