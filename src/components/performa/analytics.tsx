"use client";

import { useMemo, useState } from "react";
import { Bookmark, Heart, MessageCircle, Share2 } from "lucide-react";
import { formatDate, formatTime } from "@/lib/date";
import type { FollowerMetric } from "@/lib/types";
import {
  buatInsight,
  perFormat,
  rataRata,
  ringkasFollower,
  susunHarian,
  tanggalWib,
  terakhir,
  total,
  TARGET_ER,
  TARGET_STORY,
  type AudienceRow,
  type Hari,
  type Jaringan,
  type Konten,
  type Nada,
  type SocialDaily,
} from "@/lib/performa";
import { angka, BatangBaris, Donat, GrafikWaktu, ringkas } from "./chart";
import { CapaianPic, PalingDibagikan, StoryVsFollower, TargetFollower, TargetLikes, WaktuPosting } from "./tambahan";
import { Angka, Kartu, Kelompok, Pil } from "./ui";

const plus = (n: number | null, d = 0) => (n === null ? "–" : `${n > 0 ? "+" : ""}${angka(n, d)}`);
const atau = (n: number | null, d = 0) => (n === null ? "–" : angka(n, d));
const tgl = (d: string) => formatDate(d);
const hariTgl = (d: string) => formatDate(d, { weekday: "short", day: "numeric", month: "short" });

const NADA: Record<Nada, { teks: string; warna: string }> = {
  baik: { teks: "✓ AMAN", warna: "var(--c-hijau)" },
  peluang: { teks: "↗ PELUANG", warna: "var(--c-masuk)" },
  perlu: { teks: "! PERLU TINDAKAN", warna: "var(--c-bahaya)" },
  pantau: { teks: "● PANTAU", warna: "var(--c-target)" },
};

const WARNA_FORMAT: Record<string, string> = {
  carousel: "var(--c-masuk)",
  reels_video: "var(--c-ungu)",
  grafis: "var(--c-hijau)",
  story: "var(--c-target)",
};

/** Menu lompat antar bagian. Ditaruh langsung di halaman supaya tetap menempel sampai daftar konten. */
export function MenuPerforma({ platform }: { platform: Jaringan }) {
  const menu = [
    ["ringkasan", "Ringkasan"],
    ["followers", "Followers"],
    ["akun", "Akun"],
    ["grafik-konten", "Grafik konten"],
    ...(platform === "instagram" ? [["reels", "Reels"]] : []),
    ["penonton", "Penonton"],
    ["daftar", "Daftar konten"],
  ];
  return (
    <nav aria-label="Lompat ke bagian" className="sticky top-[calc(3.5rem+var(--banner-h,0rem))] z-20 lg:top-[var(--banner-h,0rem)] -mx-1 flex gap-2 overflow-x-auto bg-app px-1 py-2">
      {menu.map(([id, nama]) => (
        <a key={id} href={`#${id}`} className="tap inline-flex shrink-0 items-center rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted hover:border-kobalt hover:text-kobalt">
          {nama}
        </a>
      ))}
    </nav>
  );
}

export function PerformaAnalytics({
  platform,
  daily,
  followers,
  audience,
  konten,
  periode,
  rentang,
  today,
  targetFollower,
  targetLikes,
  followerBersihKpi,
  sejakKpi,
}: {
  platform: Jaringan;
  daily: SocialDaily[];
  followers: FollowerMetric[];
  audience: AudienceRow[];
  /** Konten dalam rentang yang dinilai. */
  konten: Konten[];
  periode: { start: string; end: string };
  rentang: { start: string; end: string };
  today: string;
  targetFollower?: number;
  targetLikes?: number;
  /** Pertumbuhan versi KPI (follower_metrics). null = belum ada catatan. */
  followerBersihKpi: number | null;
  /** Tanggal catatan follower pertama dalam periode. */
  sejakKpi: string | null;
}) {
  const ig = platform === "instagram";
  const hari = useMemo(
    () => susunHarian({ platform, daily, followers, konten, start: periode.start, end: periode.end, today }),
    [platform, daily, followers, konten, periode.start, periode.end, today]
  );
  const hariKonten = useMemo(
    () => susunHarian({ platform, daily: [], followers: [], konten, start: rentang.start, end: rentang.end, today }),
    [platform, konten, rentang.start, rentang.end, today]
  );
  const [semuaHari, setSemuaHari] = useState(false);

  const dipakai = useMemo(() => konten.filter((k) => !k.dikecualikan && k.adaMetrik), [konten]);
  const urutTerbit = useMemo(() => [...dipakai].sort((a, b) => a.publishAt.localeCompare(b.publishAt)), [dipakai]);
  const r = useMemo(() => ringkasFollower(hari), [hari]);
  const insight = useMemo(
    () => buatInsight({ platform, hari, konten, followerBersihKpi, targetFollower: targetFollower ?? 0, periodeEnd: periode.end, today }),
    [platform, hari, konten, followerBersihKpi, targetFollower, periode.end, today]
  );

  const x = hari.map((h) => tgl(h.date));
  const xLengkap = hari.map((h) => hariTgl(h.date));
  const kol = (hs: Hari[], k: keyof Hari) => hs.map((h) => h[k] as number | null);

  const akhirTotal = terakhir(hari, "followers");
  const sebelumTotal = akhirTotal ? terakhir(hari.filter((h) => h.date < akhirTotal.date), "followers") : null;
  const akhirBersih = terakhir(hari, "net");
  const pertamaTotal = hari.find((h) => h.followers !== null);
  const akhirFollowing = terakhir(hari, "following");
  const pertamaFollowing = hari.find((h) => h.following !== null);

  const totalInteraksi = dipakai.reduce((s, k) => s + k.likes + k.comments + k.shares + k.saves, 0);
  const totalViews = dipakai.reduce((s, k) => s + k.views, 0);
  const totalReach = dipakai.reduce((s, k) => s + k.reach, 0);
  const erRata = (() => {
    const dasar = totalReach > 0 ? totalReach : totalViews;
    return dasar > 0 ? (totalInteraksi / dasar) * 100 : null;
  })();
  const viral = dipakai.filter((k) => k.viral).length;
  // Hari yang sudah lewat dalam rentang konten (bukan seluruh periode).
  const akhirRentang = rentang.end < today ? rentang.end : today;
  const hariLewat = Math.max(0, Math.round((Date.parse(akhirRentang) - Date.parse(rentang.start)) / 86400000) + 1);
  const postPerHari = hariLewat ? konten.length / hariLewat : null;
  const bersihPerHari = r.totalBersih !== null && r.hariBersih ? r.totalBersih / r.hariBersih : null;
  const bersihPerPost = r.totalBersih !== null && konten.length ? r.totalBersih / konten.length : null;
  const kontenKpi = dipakai.filter((k) => k.kpiEligible !== false);
  const capaian = ig ? followerBersihKpi : kontenKpi.length ? kontenKpi.reduce((s, k) => s + k.likes, 0) : null;
  const targetKpi = ig ? targetFollower : targetLikes;
  const progres = capaian !== null && targetKpi ? Math.max(0, Math.min(100, (capaian / targetKpi) * 100)) : 0;

  const format = perFormat(konten);
  const reels = urutTerbit.filter((k) => k.format === "reels_video");

  // Penonton: potret tanggal terbaru per jenis.
  const potret = (dim: AudienceRow["dimension"]) => {
    const rows = audience.filter((a) => a.platform === platform && a.dimension === dim);
    const t = rows.reduce((m, a) => (a.snapshot_date > m ? a.snapshot_date : m), "");
    return { tanggal: t, rows: rows.filter((a) => a.snapshot_date === t) };
  };
  const umurGender = potret("age_gender");
  const negara = potret("country");
  const hashtag = potret("hashtag");
  const totalUG = umurGender.rows.reduce((s, a) => s + Number(a.value), 0);
  const gender = [
    { kode: "F", nama: "Perempuan", warna: "var(--c-pink)" },
    { kode: "M", nama: "Laki-laki", warna: "var(--c-masuk)" },
    { kode: "U", nama: "Tidak diketahui", warna: "var(--c-abu)" },
  ].map((g) => ({ nama: g.nama, warna: g.warna, nilai: umurGender.rows.filter((a) => a.sub_label === g.kode).reduce((s, a) => s + Number(a.value), 0) }));
  const umur = [...new Set(umurGender.rows.map((a) => a.label))].sort().map((label) => {
    const nilai = umurGender.rows.filter((a) => a.label === label).reduce((s, a) => s + Number(a.value), 0);
    return { label, nilai, teks: `${angka(totalUG ? (nilai / totalUG) * 100 : 0, 1)}%` };
  });
  const namaNegara = (kode: string) => {
    try {
      return new Intl.DisplayNames(["id"], { type: "region" }).of(kode) ?? kode;
    } catch {
      return kode;
    }
  };
  // Metricool memberi angka negara sebagai bagian dari 1 (0,97 = 97%); TikTok sebagai persen.
  const jumlahNegara = negara.rows.reduce((s, a) => s + Number(a.value), 0);
  const daftarNegara = [...negara.rows]
    .sort((a, b) => Number(b.value) - Number(a.value))
    .slice(0, 8)
    .map((a) => ({
      label: namaNegara(a.label),
      nilai: Number(a.value),
      teks: `${angka(jumlahNegara ? (Number(a.value) / (jumlahNegara <= 1.5 ? 1 : jumlahNegara)) * 100 : 0, 1)}%`,
    }));

  const diambil = daily.reduce((m, d) => (d.fetched_at > m ? d.fetched_at : m), "");
  const dataHariIni = hari.some((h) => h.date === today && (h.followers !== null || h.net !== null));
  const barisTabel = [...hari].reverse();

  return (
    <div className="space-y-8">
      {/* ============ RINGKASAN ============ */}
      <Kelompok id="ringkasan" judul="Ringkasan">
        <p className="rounded-2xl border px-4 py-3 text-sm font-semibold text-main" style={{ borderColor: "var(--c-target)", background: "color-mix(in srgb, var(--c-target) 12%, transparent)" }}>
          {akhirTotal
            ? `${dataHariIni ? "Data hari ini sudah masuk." : `Data hari ini (${tgl(today)}) belum tersedia.`} Angka follower terbaru: ${hariTgl(akhirTotal.date)}.`
            : "Belum ada angka follower untuk periode ini."}
          {diambil && ` Diambil dari Metricool ${formatDate(tanggalWib(diambil))} pukul ${formatTime(diambil)}.`}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <TileBesar garis="var(--c-masuk)" judul={`Total followers${akhirTotal ? ` · ${tgl(akhirTotal.date)}` : ""}`} nilai={akhirTotal ? angka(akhirTotal.followers) : "–"}>
            {akhirTotal && sebelumTotal ? (
              <>
                <b className="text-main">{plus(akhirTotal.followers - sebelumTotal.followers)}</b> dari {tgl(sebelumTotal.date)} ({angka(sebelumTotal.followers)})
              </>
            ) : "Belum ada pembanding"}
          </TileBesar>
          <TileBesar garis="var(--c-hijau)" judul={`Penambahan bersih${akhirBersih ? ` · ${tgl(akhirBersih.date)}` : ""}`} nilai={akhirBersih ? plus(akhirBersih.net) : "–"}>
            {akhirBersih && akhirBersih.gained !== null && akhirBersih.lost !== null ? (
              <>
                <b style={{ color: "var(--c-masuk)" }}>{angka(akhirBersih.gained)} masuk</b> · <b style={{ color: "var(--c-keluar)" }}>{angka(akhirBersih.lost)} keluar</b>
              </>
            ) : "Rincian masuk/keluar belum ada"}
          </TileBesar>
          <TileBesar garis="var(--c-ungu)" judul="7 hari data terakhir" nilai={plus(r.bersih7)}>
            {r.bersih7 !== null
              ? `${angka(r.bersih7 / 7)} per hari${r.bersih7Lalu !== null ? ` · 7 hari sebelumnya ${plus(r.bersih7Lalu)}` : ""}`
              : `Baru ${r.hariBersih} hari data`}
          </TileBesar>
          <TileBesar
            garis="var(--c-target)"
            judul={ig ? `Target follower (KPI)${sejakKpi ? ` · tercatat sejak ${tgl(sejakKpi)}` : ""}` : "Target likes TikTok (KPI)"}
            nilai={<>{capaian === null ? "–" : angka(capaian)} <span className="text-xl text-muted">/ {angka(targetKpi ?? 0)}</span></>}
          >
            <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progres)} aria-label={ig ? "Capaian target follower" : "Capaian target likes TikTok"} className="mb-1.5 h-3 overflow-hidden rounded-full border border-control bg-sunken">
              <div className="h-full" style={{ width: `${progres}%`, background: "var(--c-masuk)" }} />
            </div>
            <b className="text-main">{angka(progres)}%</b>
            {capaian !== null && targetKpi && capaian < targetKpi ? ` · kurang ${angka(targetKpi - capaian)}` : ""}
          </TileBesar>
        </div>

        <Kartu judul="Temuan pendukung" keterangan="Catatan otomatis dari metrik dan target periode ini.">
          {insight.length ? (
            <ul className="divide-y divide-line">
              {insight.map((i) => (
                <li key={i.judul} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-[10px] font-extrabold" style={{ color: NADA[i.nada].warna }}>{NADA[i.nada].teks}</span>
                    <strong className="text-[13px] font-bold leading-snug text-main">{i.judul}</strong>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{i.isi}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Belum ada data yang cukup.</p>
          )}
        </Kartu>

        <details className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <summary className="cursor-pointer text-sm font-bold text-main">Metrik turunan periode ini</summary>
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Angka nilai={plus(r.totalBersih)} nama="Follower bersih" catatan={r.totalBersih === null ? "Belum ada data" : `${r.hariBersih} hari data · ${plus(bersihPerHari, 1)} per hari`} />
            <Angka nilai={atau(bersihPerPost, 2)} nama="Follower per konten" catatan={`Dari ${angka(konten.length)} konten`} />
            <Angka nilai={atau(postPerHari === null ? null : postPerHari * 7, 1)} nama="Konten per minggu" catatan={postPerHari === null ? undefined : `${angka(postPerHari, 2)} per hari`} />
            {ig ? (
              <Angka nilai={erRata === null ? "–" : `${angka(erRata, 1)}%`} nama="Rata-rata ER" catatan={`Target ≥ ${TARGET_ER}%`} />
            ) : (
              <Angka nilai={angka(viral)} nama="Konten viral" catatan="≥ 100.000 views" />
            )}
          </div>
        </details>
      </Kelompok>

      {/* ============ FOLLOWERS ============ */}
      <Kelompok id="followers" judul="Followers">
        <Kartu
          judul="Followers masuk dan keluar per hari"
          keterangan="Garis biru: orang yang mulai mengikuti. Garis jingga: yang berhenti. Jarak keduanya = penambahan bersih."
          aksi={
            <>
              <Pil nilai={atau(r.totalMasuk)} nama="Masuk" warna="var(--c-masuk)" />
              <Pil nilai={atau(r.totalKeluar)} nama="Keluar" warna="var(--c-keluar)" />
              <Pil nilai={plus(r.totalMasuk !== null && r.totalKeluar !== null ? r.totalMasuk - r.totalKeluar : null)} nama="Bersih" warna="var(--c-hijau)" />
            </>
          }
        >
          <GrafikWaktu
            label="Grafik garis followers masuk dan keluar per hari"
            x={x}
            judulTitik={xLengkap}
            tinggi={320}
            seri={[
              { nama: "Masuk", warna: "var(--c-masuk)", jenis: "garis", nilai: kol(hari, "gained"), label: "atas" },
              { nama: "Keluar", warna: "var(--c-keluar)", jenis: "garis", nilai: kol(hari, "lost"), label: "bawah" },
            ]}
            kosong="Data masuk dan keluar harian belum tersedia untuk periode ini."
          />
        </Kartu>

        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
          <Kartu judul="Total followers (Growth)" keterangan="Sumbu angka mengikuti rentang data supaya perubahan terlihat.">
            <GrafikWaktu
              label="Grafik total followers per hari"
              x={x}
              judulTitik={xLengkap}
              dariNol={false}
              seri={[{ nama: "Total followers", warna: "var(--c-masuk)", jenis: "garis", nilai: kol(hari, "followers") }]}
            />
          </Kartu>
          <Kartu judul="Penambahan bersih per hari" keterangan="Masuk dikurangi keluar.">
            <GrafikWaktu
              label="Grafik penambahan follower bersih per hari"
              x={x}
              judulTitik={xLengkap}
              seri={[{ nama: "Bersih", warna: "var(--c-hijau)", jenis: "batang", nilai: kol(hari, "net"), label: "atas" }]}
            />
          </Kartu>
        </div>

        {ig && targetFollower && <TargetFollower followers={followers} platform={platform} periode={periode} target={targetFollower} />}
        {!ig && targetLikes && <TargetLikes konten={kontenKpi} rentang={rentang} today={today} target={targetLikes} />}
        {ig && <StoryVsFollower hari={hari} />}

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          <Angka nilai={plus(akhirTotal && pertamaTotal?.followers != null && akhirTotal.date > pertamaTotal.date ? akhirTotal.followers - pertamaTotal.followers : null)} nama="Followers" catatan={pertamaTotal ? `sejak ${tgl(pertamaTotal.date)}` : undefined} />
          <Angka nilai={atau(bersihPerHari, 2)} nama="Followers per hari" />
          <Angka nilai={atau(bersihPerPost, 2)} nama="Followers per konten" />
          <Angka nilai={akhirFollowing ? angka(akhirFollowing.following) : "–"} nama="Following" catatan={akhirFollowing && pertamaFollowing?.following != null ? `perubahan ${plus(akhirFollowing.following - pertamaFollowing.following)}` : undefined} />
          <Angka nilai={atau(postPerHari, 2)} nama="Konten per hari" />
          <Angka nilai={atau(postPerHari === null ? null : postPerHari * 7, 2)} nama="Konten per minggu" />
        </div>

        <Kartu judul="Angka harian" keterangan="Terbaru di atas. Tanda – berarti datanya belum ada.">
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[520px] text-sm tabular-nums">
              <thead className="bg-sunken text-xs text-muted">
                <tr>
                  {["Tanggal", "Total", "Masuk", "Keluar", "Bersih", ...(ig ? [`Story (min ${TARGET_STORY})`] : []), "Konten"].map((h, i) => (
                    <th key={h} scope="col" className={`px-3 py-2.5 font-extrabold ${i ? "text-right" : "text-left"}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(semuaHari ? barisTabel : barisTabel.slice(0, 7)).map((h) => (
                  <tr key={h.date} className="border-t border-line">
                    <th scope="row" className="whitespace-nowrap px-3 py-2.5 text-left font-bold text-main">{hariTgl(h.date)}</th>
                    <td className="px-3 py-2.5 text-right font-bold text-main">{atau(h.followers)}</td>
                    <td className="px-3 py-2.5 text-right font-bold" style={{ color: "var(--c-masuk)" }}>{atau(h.gained)}</td>
                    <td className="px-3 py-2.5 text-right font-bold" style={{ color: "var(--c-keluar)" }}>{atau(h.lost)}</td>
                    <td className="px-3 py-2.5 text-right font-extrabold text-main">{plus(h.net)}</td>
                    {ig && (
                      <td className="px-3 py-2.5 text-right font-bold" style={{ color: h.stories === null || h.date >= today ? "var(--muted)" : h.stories >= TARGET_STORY ? "var(--c-hijau)" : "var(--c-bahaya)" }}>
                        {h.stories === null ? "–" : `${h.date >= today ? "" : h.stories >= TARGET_STORY ? "✓ " : "✗ "}${h.stories}`}
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-right font-semibold text-main">{h.posts}</td>
                  </tr>
                ))}
                {!barisTabel.length && (
                  <tr><td colSpan={ig ? 7 : 6} className="px-3 py-8 text-left text-muted">Belum ada data.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {barisTabel.length > 7 && (
            <button type="button" className="btn-outline" onClick={() => setSemuaHari((v) => !v)}>
              {semuaHari ? "Tampilkan 7 hari saja" : `Tampilkan semua ${barisTabel.length} hari`}
            </button>
          )}
        </Kartu>
      </Kelompok>

      {/* ============ AKUN ============ */}
      <Kelompok id="akun" judul="Akun">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Angka nilai={atau(total(kol(hari, "views")))} nama="Views akun" catatan="Semua format + profil" />
          <Angka nilai={atau(rataRata(kol(hari, "reach")))} nama="Reach rata-rata per hari" />
          <Angka nilai={atau(rataRata(kol(hari, "engaged")))} nama="Akun berinteraksi per hari" />
          <Angka nilai={angka(konten.length)} nama="Total konten" />
        </div>
        <Kartu judul="Views dan reach akun per hari" keterangan="Views = berapa kali konten tampil. Reach = berapa akun yang dijangkau.">
          <GrafikWaktu
            label="Grafik views dan reach akun per hari"
            x={x}
            judulTitik={xLengkap}
            seri={[
              { nama: "Views", warna: "var(--c-masuk)", jenis: "garis", nilai: kol(hari, "views") },
              { nama: "Reach", warna: "var(--c-ungu)", jenis: "garis", nilai: kol(hari, "reach") },
            ]}
            kosong={ig ? "Belum ada data views dan reach akun." : "Metricool belum memberi views dan reach harian untuk akun TikTok ini."}
          />
        </Kartu>
        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
          <Kartu judul="Akun yang berinteraksi per hari">
            <GrafikWaktu
              label="Grafik akun yang berinteraksi per hari"
              x={x}
              judulTitik={xLengkap}
              seri={[{ nama: "Akun berinteraksi", warna: "var(--c-hijau)", jenis: "garis", nilai: kol(hari, "engaged"), label: "atas" }]}
              kosong="Belum ada data."
            />
          </Kartu>
          {ig && (
            <Kartu judul="Story per hari" keterangan={`Garis putus-putus: minimal ${TARGET_STORY} story per hari.`}>
              <GrafikWaktu
                label="Grafik jumlah story per hari"
                x={x}
                judulTitik={xLengkap}
                target={{ nilai: TARGET_STORY, label: `Target ${TARGET_STORY}` }}
                seri={[{ nama: "Story", warna: "var(--c-ungu)", jenis: "batang", nilai: kol(hari, "stories"), label: "atas" }]}
              />
            </Kartu>
          )}
        </div>
      </Kelompok>

      {/* ============ GRAFIK KONTEN ============ */}
      <Kelompok id="grafik-konten" judul="Grafik konten">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Angka nilai={erRata === null ? "–" : `${angka(erRata, 2)}%`} nama="Engagement rate" catatan={totalReach > 0 ? "Interaksi ÷ reach" : "Interaksi ÷ views"} />
          <Angka nilai={angka(totalInteraksi)} nama="Interaksi" catatan={dipakai.length ? `${angka(totalInteraksi / dipakai.length, 1)} per konten` : undefined} />
          <Angka nilai={ig && dipakai.length ? angka(totalReach / dipakai.length) : dipakai.length ? angka(totalViews / dipakai.length) : "–"} nama={ig ? "Reach per konten" : "Views per konten"} />
          <Angka nilai={angka(totalViews)} nama="Views konten" />
          <Angka nilai={angka(dipakai.length)} nama="Konten dihitung" catatan={konten.length > dipakai.length ? `${konten.length - dipakai.length} tidak dihitung` : undefined} />
        </div>

        <Kartu judul="Views dan ER tiap konten" keterangan={`Batang = views. Garis = ER. Urut dari yang lama ke yang baru${urutTerbit.length > 20 ? " (20 terakhir)" : ""}.`}>
          <GrafikWaktu
            label="Grafik views dan engagement rate tiap konten"
            x={urutTerbit.slice(-20).map((k) => tgl(tanggalWib(k.publishAt)))}
            judulTitik={urutTerbit.slice(-20).map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
            tinggi={320}
            target={{ nilai: TARGET_ER, label: `Target ER ${TARGET_ER}%`, sumbu: "kanan" }}
            seri={[
              { nama: "Views", warna: "var(--c-masuk)", jenis: "batang", nilai: urutTerbit.slice(-20).map((k) => k.views) },
              { nama: "ER", warna: "var(--c-hijau)", jenis: "garis", sumbu: "kanan", nilai: urutTerbit.slice(-20).map((k) => k.er), format: (n) => `${angka(n, 1)}%` },
            ]}
          />
        </Kartu>

        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
          <Kartu judul="Like per hari terbit" keterangan="Dijumlah menurut tanggal konten terbit.">
            <GrafikWaktu
              label="Grafik like menurut tanggal terbit"
              x={hariKonten.map((h) => tgl(h.date))}
              seri={[{ nama: "Like", warna: "var(--c-pink)", jenis: "garis", nilai: kol(hariKonten, "likes"), label: "atas" }]}
            />
          </Kartu>
          <Kartu judul="Komentar, share, dan save per hari terbit" keterangan="Dipisah dari like supaya angkanya terbaca.">
            <GrafikWaktu
              label="Grafik komentar, share, dan save menurut tanggal terbit"
              x={hariKonten.map((h) => tgl(h.date))}
              seri={[
                { nama: "Komentar", warna: "var(--c-masuk)", jenis: "garis", nilai: kol(hariKonten, "comments") },
                { nama: "Share", warna: "var(--c-target)", jenis: "garis", nilai: kol(hariKonten, "shares") },
                ...(ig ? [{ nama: "Save", warna: "var(--c-hijau)", jenis: "garis" as const, nilai: kol(hariKonten, "saves") }] : []),
              ]}
            />
          </Kartu>
          <Kartu judul="Konten terbit per hari">
            <GrafikWaktu
              label="Grafik jumlah konten terbit per hari"
              x={hariKonten.map((h) => tgl(h.date))}
              tinggi={220}
              seri={[{ nama: "Konten", warna: "var(--c-target)", jenis: "batang", nilai: kol(hariKonten, "posts"), label: "atas" }]}
            />
          </Kartu>
          <Komposisi
            data={[
              { nama: "Like", nilai: dipakai.reduce((s, k) => s + k.likes, 0), warna: "var(--c-pink)", Ikon: Heart },
              { nama: "Komentar", nilai: dipakai.reduce((s, k) => s + k.comments, 0), warna: "var(--c-masuk)", Ikon: MessageCircle },
              { nama: "Share", nilai: dipakai.reduce((s, k) => s + k.shares, 0), warna: "var(--c-target)", Ikon: Share2 },
              { nama: "Save", nilai: dipakai.reduce((s, k) => s + k.saves, 0), warna: "var(--c-hijau)", Ikon: Bookmark },
            ]}
          />
          <Kartu judul="Jenis konten" keterangan="Jumlah konten per format.">
            <Donat label="Diagram jumlah konten per format" satuan="konten" data={format.map((x) => ({ nama: x.nama, nilai: x.jumlah, warna: WARNA_FORMAT[x.format] ?? "var(--c-abu)" }))} />
          </Kartu>
          <Kartu judul="Views per jenis konten">
            <Donat label="Diagram views per format konten" satuan="views" data={format.map((x) => ({ nama: x.nama, nilai: x.views, warna: WARNA_FORMAT[x.format] ?? "var(--c-abu)" }))} />
          </Kartu>
        </div>

        <WaktuPosting konten={konten} />
        <PalingDibagikan konten={konten} platform={platform} />
        <CapaianPic konten={konten} />
      </Kelompok>

      {/* ============ REELS ============ */}
      {ig && (
        <Kelompok id="reels" judul="Reels">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Angka nilai={angka(reels.length)} nama="Reels" />
            <Angka nilai={atau(rataRata(reels.map((k) => k.reach)))} nama="Reach per Reels" />
            <Angka nilai={atau(total(reels.map((k) => k.views)))} nama="Views Reels" />
            <Angka nilai={(() => { const er = rataRata(reels.map((k) => k.er)); return er === null ? "–" : `${angka(er, 2)}%`; })()} nama="ER rata-rata Reels" />
          </div>
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
            <Kartu judul="Views dan reach tiap Reels">
              <GrafikWaktu
                label="Grafik views dan reach tiap Reels"
                x={reels.map((k) => tgl(tanggalWib(k.publishAt)))}
                judulTitik={reels.map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
                seri={[
                  { nama: "Views", warna: "var(--c-masuk)", jenis: "batang", nilai: reels.map((k) => k.views) },
                  { nama: "Reach", warna: "var(--c-ungu)", jenis: "batang", nilai: reels.map((k) => k.reach) },
                ]}
              />
            </Kartu>
            <Kartu judul="Daya tahan penonton" keterangan="Batang: rata-rata lama ditonton. Garis: persen penonton yang melewati Reels sebelum 3 detik (makin rendah makin baik).">
              <GrafikWaktu
                label="Grafik lama tonton dan persen dilewati tiap Reels"
                x={reels.map((k) => tgl(tanggalWib(k.publishAt)))}
                judulTitik={reels.map((k) => `${tgl(tanggalWib(k.publishAt))} · ${k.title}`)}
                seri={[
                  { nama: "Lama tonton (detik)", warna: "var(--c-hijau)", jenis: "batang", nilai: reels.map((k) => k.watchSeconds), format: (n) => `${angka(n, 1)} dtk`, label: "atas" },
                  { nama: "Dilewati < 3 detik", warna: "var(--c-keluar)", jenis: "garis", sumbu: "kanan", nilai: reels.map((k) => k.skipRate), format: (n) => `${angka(n)}%` },
                ]}
                kosong="Data lama tonton belum tersimpan. Terisi setelah penarikan data berikutnya."
              />
            </Kartu>
          </div>
        </Kelompok>
      )}

      {/* ============ PENONTON ============ */}
      <Kelompok id="penonton" judul="Penonton">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <Kartu judul="Gender" keterangan={umurGender.tanggal ? `Data ${tgl(umurGender.tanggal)}` : undefined}>
            <Donat label="Diagram gender penonton" satuan="akun" data={totalUG ? gender : []} />
          </Kartu>
          <Kartu judul="Umur">
            <BatangBaris warna="var(--c-ungu)" data={umur} />
          </Kartu>
          <Kartu judul="Negara" keterangan="8 teratas. Data kota tidak tersedia lewat sambungan Metricool.">
            <BatangBaris warna="var(--c-masuk)" data={daftarNegara} />
          </Kartu>
          <Kartu judul="Hashtag" keterangan={hashtag.tanggal ? `Ditarik ${tgl(hashtag.tanggal)} (16 hari terakhir saat ditarik)` : undefined}>
            {hashtag.rows.length ? (
              <div className="max-h-96 overflow-auto rounded-2xl border border-line">
                <table className="w-full text-sm tabular-nums">
                  <thead className="sticky top-0 bg-sunken text-xs text-muted">
                    <tr>
                      {["Hashtag", "Dipakai", "Rata-rata like", "Rata-rata views"].map((h, i) => (
                        <th key={h} scope="col" className={`px-3 py-2 font-extrabold ${i ? "text-right" : "text-left"}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[...hashtag.rows].sort((a, b) => Number(b.value) - Number(a.value) || Number(b.views ?? 0) - Number(a.views ?? 0)).map((h) => (
                      <tr key={h.label} className="border-t border-line">
                        <th scope="row" className="break-all px-3 py-2 text-left font-bold text-main">{h.label}</th>
                        <td className="px-3 py-2 text-right text-main">{angka(Number(h.value))}</td>
                        <td className="px-3 py-2 text-right text-main">{h.likes === null ? "–" : angka(Number(h.likes))}</td>
                        <td className="px-3 py-2 text-right font-bold text-main">{h.views === null ? "–" : ringkas(Number(h.views))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="grid h-40 place-items-center rounded-2xl border border-dashed border-line text-sm text-muted">Belum ada data.</div>
            )}
          </Kartu>
        </div>
      </Kelompok>
    </div>
  );
}

function TileBesar({ garis, judul, nilai, children }: { garis: string; judul: string; nilai: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 min-w-0" style={{ borderTop: `2px solid ${garis}` }}>
      <div className="text-[13px] font-bold text-muted">{judul}</div>
      <div className="my-2 text-2xl font-extrabold leading-tight text-main tabular-nums">{nilai}</div>
      <div className="text-xs text-muted">{children}</div>
    </div>
  );
}

function Komposisi({ data }: { data: { nama: string; nilai: number; warna: string; Ikon: typeof Heart }[] }) {
  const jumlah = data.reduce((s, d) => s + d.nilai, 0);
  const persen = (n: number) => (jumlah ? (n / jumlah) * 100 : 0);
  return (
    <Kartu judul="Komposisi interaksi" keterangan="Bagian tiap jenis interaksi dari seluruh konten.">
      <div className="flex h-5 gap-0.5 overflow-hidden rounded-full border border-line bg-sunken" aria-hidden>
        {data.map((d) => (
          <div key={d.nama} style={{ width: `${persen(d.nilai)}%`, background: d.warna }} />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-2">
        {data.map(({ nama, nilai, warna, Ikon }) => (
          <li key={nama} className="flex items-center gap-2.5 rounded-2xl border border-line bg-sunken p-3">
            <Ikon className="size-5 shrink-0" style={{ color: warna }} aria-hidden />
            <div>
              <div className="text-xs font-bold text-muted">{nama}</div>
              <div className="font-extrabold text-main tabular-nums">
                {angka(nilai)} <span className="font-semibold text-muted">({angka(persen(nilai), 1)}%)</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Kartu>
  );
}
