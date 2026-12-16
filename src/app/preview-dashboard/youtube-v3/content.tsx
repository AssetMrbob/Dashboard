import { getMe } from "@/lib/auth";
import { todayWib, formatDate } from "@/lib/date";
import { muatYoutube, type YoutubeData } from "@/lib/integrasi/sumber";
import { rentangHari, ytRingkas } from "@/lib/integrasi/ads-api";
import { SumberBelumSiap, WaktuAmbil, PilihHari } from "@/components/integrasi/status-sumber";

// Komponen server: jangan impor fungsi dari file "use client" (memanggilnya di server membuat halaman error).
const angka = (n: number, d = 0) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: d }).format(n);
const persen = (n: number | null) => (n === null ? "–" : `${angka(n, 1)}%`);
const jam = (menit: number) => (menit >= 600 ? `${angka(menit / 60)} jam` : `${angka(menit)} mnt`);

/** Isi halaman YouTube; dipakai halaman V3 (/preview-dashboard/youtube-v3). */
export async function YoutubeIsiHalaman({ sp, basePath }: { sp: { hari?: string }; basePath: string }) {
  const { profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "marketing") {
    return <p role="alert" className="card p-6 text-sm">Performa YouTube hanya tersedia untuk tim Marketing.</p>;
  }
  const rentang = rentangHari(Number(sp.hari), todayWib());
  const hasil = await muatYoutube(rentang.start, rentang.end);

  return (
    <div className="performa space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-line pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-main">YouTube</h1>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            {hasil.ok && hasil.data.channel.title ? `${hasil.data.channel.title} · ` : ""}
            {rentang.start} s.d. {rentang.end}
          </p>
        </div>
        <PilihHari hari={rentang.hari} href={(h) => `${basePath}?hari=${h}`} />
      </div>

      {!hasil.ok ? (
        <SumberBelumSiap sumber="YouTube" alasan={hasil.alasan} kurang={hasil.kurang} />
      ) : (
        <YoutubeIsi data={hasil.data} diambil={hasil.diambil} />
      )}
    </div>
  );
}

function YoutubeIsi({ data, diambil }: { data: YoutubeData; diambil: string }) {
  const s = ytRingkas(data.harian);
  const maks = Math.max(1, ...data.harian.map((h) => h.views));
  return (
    <>
      <WaktuAmbil diambil={diambil} catatan="YouTube Analytics biasanya terlambat 2–3 hari" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Tile label="Subscriber" value={data.channel.subscribers === null ? "–" : angka(data.channel.subscribers)} />
        <Tile label="Subscriber bersih" value={`${s.netSubs >= 0 ? "+" : ""}${angka(s.netSubs)}`} sub={`+${angka(s.gained)} / −${angka(s.lost)}`} />
        <Tile label="Views" value={angka(s.views)} />
        <Tile label="Waktu tonton" value={jam(s.minutes)} />
        <Tile label="Rata-rata ditonton" value={persen(s.avgViewPct)} sub="persen durasi video" />
      </div>

      <section className="card overflow-hidden">
        <h2 className="border-b border-line bg-surface-sunken p-4 text-sm font-extrabold text-main">Views per hari</h2>
        {data.harian.length === 0 ? (
          <p className="p-6 text-sm text-muted">Belum ada data harian pada rentang ini.</p>
        ) : (
          <ol className="space-y-1.5 p-4">
            {data.harian.map((h) => (
              <li key={h.day} className="grid grid-cols-[64px_1fr_auto] items-center gap-3 text-xs">
                <span className="text-muted">{formatDate(h.day)}</span>
                <span className="h-2.5 rounded-full bg-surface-sunken">
                  <span className="block h-2.5 rounded-full bg-kobalt" style={{ width: `${(h.views / maks) * 100}%` }} />
                </span>
                <span className="w-28 text-right text-main">
                  {angka(h.views)} views · {h.subsGained - h.subsLost >= 0 ? "+" : ""}{angka(h.subsGained - h.subsLost)} sub
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="card overflow-hidden">
        <h2 className="border-b border-line bg-surface-sunken p-4 text-sm font-extrabold text-main">Video teratas</h2>
        {data.top.length === 0 ? (
          <p className="p-6 text-sm text-muted">Belum ada video yang ditonton pada rentang ini.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="s3-stack w-full text-xs">
              <thead>
                <tr className="border-b border-line bg-surface text-left text-muted">
                  <th className="px-4 py-2.5">Video</th>
                  <th className="px-3 py-2.5 text-right">Views</th>
                  <th className="px-3 py-2.5 text-right">Waktu tonton</th>
                  <th className="px-3 py-2.5 text-right">Rata-rata ditonton</th>
                  <th className="px-3 py-2.5 text-right">Subscriber baru</th>
                </tr>
              </thead>
              <tbody>
                {data.top.map((v) => (
                  <tr key={v.videoId} className="border-b border-line">
                    <td className="px-4 py-2.5">
                      <a href={`https://www.youtube.com/watch?v=${v.videoId}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 hover:underline">
                        {v.thumbnail ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={v.thumbnail} alt="" width={96} height={54} loading="lazy" className="h-[54px] w-24 shrink-0 rounded-md object-cover" />
                        ) : <span className="h-[54px] w-24 shrink-0 rounded-md bg-surface-sunken" />}
                        <span>
                          <span className="block font-bold text-main">{v.title}</span>
                          {v.publishedAt && <span className="text-muted">Tayang {formatDate(v.publishedAt.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}</span>}
                        </span>
                      </a>
                    </td>
                    <td className="px-3 py-2.5 text-right text-main">{angka(v.views)}</td>
                    <td className="px-3 py-2.5 text-right text-main">{jam(v.minutes)}</td>
                    <td className="px-3 py-2.5 text-right text-main">{persen(v.avgViewPct)}</td>
                    <td className="px-3 py-2.5 text-right text-main">{angka(v.subsGained)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-lg font-black text-main">{value}</p>
      {sub && <p className="text-[10px] text-muted">{sub}</p>}
    </div>
  );
}
