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
import { angka, GrafikWaktu, ringkas } from "./chart";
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
  return (
    <Kartu judul="Waktu posting" keterangan={`Rata-rata ${dasar} menurut hari dan jam tayang (WIB). Angka kecil = jumlah konten. Sel berisi sedikit konten belum bisa jadi patokan.`}>
      {sel.length ? (
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[300px] table-fixed text-center text-sm tabular-nums">
            <thead className="bg-sunken text-xs text-muted">
              <tr>
                <th scope="col" className="w-11 px-2 py-2 text-left font-extrabold">Hari</th>
                {SLOT_JAM.map((s) => <th key={s.label} scope="col" className="px-0.5 py-2 font-extrabold">{s.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {HARI_SINGKAT.map((nama, h) => (
                <tr key={nama} className="border-t border-line">
                  <th scope="row" className="px-2 py-2 text-left font-bold text-main">{nama}</th>
                  {SLOT_JAM.map((s, i) => {
                    const c = sel.find((x) => x.hari === h && x.slot === i);
                    return (
                      <td key={s.label} className="h-12 px-0.5 py-1" style={c ? { background: `color-mix(in srgb, var(--c-masuk) ${Math.round(8 + (c.rata / maks) * 32)}%, transparent)` } : undefined}>
                        {c ? (
                          <>
                            <div className="font-extrabold text-main">{ringkas(c.rata)}</div>
                            <div className="text-[11px] font-semibold text-main">{c.jumlah} konten</div>
                          </>
                        ) : <span className="text-muted">–</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={KOSONG}>Belum ada konten untuk dihitung.</div>
      )}
    </Kartu>
  );
}

function DaftarSkor({ data, dasar, warna, maks }: { data: ReturnType<typeof bagikanPer1000>; dasar: string; warna: string; maks: number }) {
  return (
    <ol className="space-y-3">
      {data.map((d, i) => (
        <li key={d.id} className="text-sm">
          <div className="flex items-start justify-between gap-3">
            <span className="line-clamp-2 min-w-0 break-words font-semibold text-main">{i + 1}. {d.title}</span>
            <span className="shrink-0 font-bold text-main tabular-nums">{angka(d.skor, 1)}</span>
          </div>
          <div className="text-xs text-muted">Tayang {formatDate(tanggalWib(d.publishAt))} · {angka(d.dasar)} {dasar}</div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full border border-line bg-sunken">
            <div className="h-full rounded-full" style={{ width: `${(d.skor / maks) * 100}%`, background: warna }} />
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
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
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
                  <th key={h} scope="col" className={`px-3 py-2.5 font-extrabold ${i ? "text-right" : "text-left"}`}>{h}</th>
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
