import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { SosmedTabs, type SosmedBagian } from "@/components/performa/sosmed-tabs";
import { judulDariCaption, type Jaringan } from "@/lib/performa";

type InboxItem = {
  platform: Jaringan;
  kind: "comment" | "dm";
  external_id: string;
  post_url: string | null;
  author_name: string;
  body: string;
  received_at: string;
  reply_status: "pending" | "replied";
  replied_at: string | null;
  fetched_at: string;
};

const tanggal = (iso: string) => new Date(iso).toLocaleString("id-ID", {
  timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});
const postKey = (url: string) => url.split("?")[0].replace(/\/$/, "");

export default async function SosmedSection({
  params,
  searchParams,
}: {
  params: Promise<{ platform: string; section: string }>;
  searchParams: Promise<{ status?: string; q?: string; urut?: string }>;
}) {
  const { platform, section } = await params;
  const { status, q, urut } = await searchParams;
  if (!(["instagram", "tiktok"].includes(platform) && ["kompetitor", "komentar", "dm"].includes(section))) notFound();
  const jaringan = platform as Jaringan;
  const bagian = section as SosmedBagian;
  const nama = jaringan === "instagram" ? "Instagram" : "TikTok";
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "sosmed") notFound();
  let rows: InboxItem[] = [];
  const posts = new Map<string, { title: string; thumbnail: string | null }>();
  let tersedia = true;
  if (section !== "kompetitor" && !(jaringan === "tiktok" && section === "dm")) {
    const [inbox, postRes] = await Promise.all([
      supabase.from("social_inbox").select("platform,kind,external_id,post_url,author_name,body,received_at,reply_status,replied_at,fetched_at")
        .eq("platform", jaringan).eq("kind", section === "komentar" ? "comment" : "dm")
        .order("received_at", { ascending: false }).limit(500),
      section === "komentar" ? supabase.from("social_posts").select("post_url,caption,thumbnail_url")
        .eq("platform", jaringan).order("published_at", { ascending: false }).limit(500)
        : Promise.resolve({ data: [], error: null }),
    ]);
    const { data, error } = inbox;
    if (error && !["PGRST205", "42P01"].includes(error.code)) throw error;
    tersedia = !error;
    rows = (data ?? []) as InboxItem[];
    if (!postRes.error) for (const p of postRes.data ?? []) {
      posts.set(postKey(p.post_url), { title: judulDariCaption(p.caption) ?? "Postingan", thumbnail: p.thumbnail_url ?? null });
    }
  }
  const pending = rows.filter((x) => x.reply_status === "pending");
  const replied = rows.filter((x) => x.reply_status === "replied");
  const cepat = replied.filter((x) => x.replied_at && Date.parse(x.replied_at) - Date.parse(x.received_at) <= 24 * 60 * 60 * 1000);
  const waktuLengkap = replied.every((x) => x.replied_at);
  const cari = (q ?? "").trim().toLocaleLowerCase("id-ID");
  const tersaring = (status === "pending" ? pending : status === "replied" ? replied : rows)
    .filter((x) => !cari || `${x.author_name} ${x.body} ${posts.get(postKey(x.post_url ?? ""))?.title ?? ""}`.toLocaleLowerCase("id-ID").includes(cari));
  const tampil = urut === "lama" ? [...tersaring].reverse() : tersaring;
  const dasar = `/performa/${jaringan}/${section}`;
  const tautanStatus = (key: string) => {
    const qs = new URLSearchParams();
    if (key) qs.set("status", key);
    if (q) qs.set("q", q);
    if (urut === "lama") qs.set("urut", "lama");
    return `${dasar}${qs.size ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader title={`${section === "dm" ? "DM" : section === "komentar" ? "Komentar" : "Kompetitor"} ${nama}`}
        subtitle={section === "kompetitor" ? "Pantau akun pembanding dan konten mereka." : section === "komentar" ? "Cek komentar yang masuk pada postingan yang tersinkron dan temukan yang belum dibalas." : "Cek pesan masuk dan kecepatan balas Mario (target maksimal 24 jam)."} />
      <SosmedTabs platform={jaringan} aktif={bagian} />

      {section === "kompetitor" ? (
        <div className="card rounded-2xl border border-line p-6 space-y-2">
          <h2 className="font-extrabold text-main">Data kompetitor belum tersedia</h2>
          <p className="text-sm text-muted">Dashboard belum menerima daftar akun kompetitor atau metrik perbandingannya dari Metricool.</p>
        </div>
      ) : jaringan === "tiktok" && section === "dm" ? (
        <div className="card rounded-2xl border border-line p-6 space-y-2">
          <h2 className="font-extrabold text-main">DM TikTok belum tersedia</h2>
          <p className="text-sm text-muted">Metricool Inbox saat ini belum menyediakan DM TikTok. Penilaian waktu balas DM Mario memakai Instagram setelah data tersambung.</p>
        </div>
      ) : (
        <>
          {!tersedia && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-main">Penyimpanan inbox belum terpasang. Jalankan migrasi 0019 untuk menyiapkan antrean; sinkronisasi Metricool juga masih diperlukan.</p>}
          <section aria-label="Ringkasan inbox" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Stat nama="Masuk" nilai={rows.length ? rows.length : "–"} />
            <Stat nama="Belum dibalas" nilai={rows.length ? pending.length : "–"} />
            <Stat nama={section === "dm" ? "Dibalas ≤24 jam" : "Sudah dibalas"} nilai={section === "dm" ? (rows.length && waktuLengkap ? `${cepat.length}/${rows.length}` : "–") : (rows.length ? replied.length : "–")} />
          </section>
          <p className="rounded-xl border border-line bg-sunken px-4 py-3 text-xs text-muted">Tombol “Balas di Metricool” membuka Inbox Metricool. Cari nama akun di sana untuk membalas; dashboard belum mengirim balasan langsung atau mengubah status secara manual.</p>
          {rows.length === 500 && <p className="text-xs text-muted">Menampilkan 500 percakapan terbaru. Ringkasan di atas mengikuti batas tampilan ini.</p>}
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
              <form action={dasar} className="flex min-w-[220px] flex-1 flex-wrap gap-2">
                {status && <input type="hidden" name="status" value={status} />}
                <input name="q" defaultValue={q ?? ""} placeholder={section === "komentar" ? "Cari komentar atau akun" : "Cari pesan atau akun"} aria-label="Cari percakapan"
                  className="min-w-[180px] flex-1 rounded-xl border border-control bg-surface px-3 py-2 text-sm text-main" />
                <select name="urut" defaultValue={urut === "lama" ? "lama" : "baru"} aria-label="Urutkan"
                  className="rounded-xl border border-control bg-surface px-3 py-2 text-sm font-semibold text-main">
                  <option value="baru">Terbaru</option><option value="lama">Terlama</option>
                </select>
                <button type="submit" className="rounded-xl bg-kobalt px-4 py-2 text-sm font-bold text-white dark:text-black">Terapkan</button>
              </form>
            </div>
            <div className="flex flex-wrap gap-2 border-b border-line p-4" aria-label="Filter status">
              {[["", "Semua"], ["pending", "Belum dibalas"], ["replied", "Sudah dibalas"]].map(([key, label]) => (
                <Link key={key} href={tautanStatus(key)} aria-current={(status ?? "") === key ? "page" : undefined}
                  className={`rounded-full border px-4 py-1.5 text-sm font-bold ${(status ?? "") === key ? "border-kobalt bg-kobalt-soft text-kobalt" : "border-control text-main"}`}>
                  {label}
                </Link>
              ))}
            </div>
            {section === "komentar" && <div className="hidden border-b border-line px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-muted md:grid md:grid-cols-[minmax(0,1fr)_minmax(220px,32%)] md:gap-6"><span>Komentar</span><span>Konten</span></div>}
            {rows.length === 0 && <p className="p-5 text-sm text-muted">Belum ada data percakapan yang ditarik dari Metricool. Jumlah komentar postingan di tab Performa tidak menunjukkan mana yang sudah dibalas.</p>}
            {rows.length > 0 && tampil.length === 0 && <p className="p-5 text-sm text-muted">Tidak ada percakapan yang cocok dengan filter ini.</p>}
            <ul className="divide-y divide-line">
              {tampil.map((item) => (
              <li key={`${item.kind}:${item.external_id}`} className={`grid gap-4 p-5 ${section === "komentar" ? "md:grid-cols-[minmax(0,1fr)_minmax(220px,32%)] md:gap-6" : ""}`}>
                <div className="flex min-w-0 gap-3">
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-kobalt-soft text-sm font-black text-kobalt">{(item.author_name || "?").replace(/^@/, "").charAt(0).toLocaleUpperCase("id-ID")}</span>
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <strong className="text-sm text-main">{item.author_name || "Pengirim"}</strong>
                      <span>· {tanggal(item.received_at)}</span>
                      <span className={`rounded-full px-2 py-0.5 font-bold ${item.reply_status === "pending" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"}`}>
                        {item.reply_status === "pending" ? "Belum dibalas" : "Sudah dibalas"}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm text-main">{item.body || "Isi pesan tidak tersedia"}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <a href="https://app.metricool.com/inbox" target="_blank" rel="noopener noreferrer" className="rounded-full border border-control px-3 py-1.5 font-bold text-main hover:border-kobalt hover:text-kobalt">Balas di Metricool ↗</a>
                      {item.replied_at && <span className="text-muted">Dibalas {tanggal(item.replied_at)} · {Math.round((Date.parse(item.replied_at) - Date.parse(item.received_at)) / 60000)} menit</span>}
                    </div>
                  </div>
                </div>
                {section === "komentar" && <div className="min-w-0">
                  {item.post_url ? <a href={item.post_url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 rounded-xl p-1 text-sm text-main hover:bg-sunken">
                    {posts.get(postKey(item.post_url))?.thumbnail ? <Image src={posts.get(postKey(item.post_url))!.thumbnail!} alt="" width={64} height={64} className="size-16 shrink-0 rounded-lg object-cover" /> : <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-lg bg-sunken text-xs font-bold text-muted">Post</span>}
                    <span className="min-w-0 line-clamp-3 font-semibold">{posts.get(postKey(item.post_url))?.title ?? "Lihat postingan"}</span>
                  </a> : <span className="text-xs text-muted">Postingan tidak tercantum pada sumber data</span>}
                </div>}
              </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ nama, nilai }: { nama: string; nilai: number | string }) {
  return <div className="card rounded-2xl border border-line p-5"><div className="text-xs font-bold text-muted">{nama}</div><div className="mt-2 text-3xl font-black text-main tabular-nums">{nilai}</div></div>;
}
