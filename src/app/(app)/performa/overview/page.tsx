import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Camera, Sparkles, TrendingUp, Video } from "lucide-react";
import { getMe } from "@/lib/auth";
import { addDays, diffDays, formatDate, todayWib } from "@/lib/date";
import { cekError } from "@/lib/query-error";
import { mergeSocialPosts, type SocialPost } from "@/lib/social-posts";
import type { ContentItem } from "@/lib/content";
import type { ContentMetrics, FollowerMetric, Period } from "@/lib/types";
import { netKpi, type SocialDaily } from "@/lib/performa";
import styles from "./overview.module.css";

export const metadata = { title: "Ringkasan Sosmed" };

type Platform = "instagram" | "tiktok";
type Post = { id: string; platform: Platform; title: string; format: string; date: string; views: number; reach: number; likes: number; comments: number; shares: number; saves: number; url: string | null };
type Totals = { posts: number; views: number; reach: number; interactions: number; likes: number; er: number | null };

const number = (n: number) => new Intl.NumberFormat("id-ID").format(n);
const compact = (n: number) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const signed = (n: number) => `${n > 0 ? "+" : ""}${number(n)}`;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const pct = (current: number, previous: number) => previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
const name = (platform: Platform) => platform === "instagram" ? "Instagram" : "TikTok";

function summarize(posts: Post[]): Totals {
  const views = sum(posts.map((p) => p.views));
  const reach = sum(posts.map((p) => p.reach));
  const interactions = sum(posts.map((p) => p.likes + p.comments + p.shares + p.saves));
  return { posts: posts.length, views, reach, interactions, likes: sum(posts.map((p) => p.likes)), er: reach || views ? interactions / (reach || views) * 100 : null };
}

function Delta({ current, previous, unit = "%" }: { current: number; previous: number; unit?: string }) {
  const change = pct(current, previous);
  if (change === null) return <span className={styles.noDelta}>Belum ada pembanding</span>;
  return <span className={change < 0 ? styles.down : styles.up}>{change < 0 ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}{change > 0 ? "+" : ""}{change}{unit} vs periode lalu</span>;
}

function LineChart({ daily, start, end }: { daily: SocialDaily[]; start: string; end: string }) {
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const byPlatform = (["instagram", "tiktok"] as const).map((platform) => {
    const rows = new Map(daily.filter((row) => row.platform === platform).map((row) => [row.metric_date, row]));
    return days.map((day) => rows.get(day)?.views ?? null);
  });
  const available = byPlatform.flat().filter((v): v is number => v !== null);
  if (!available.length) return <div className={styles.emptyChart}>Grafik views harian tersedia setelah data akun tersinkron.</div>;
  const max = Math.max(...available, 1);
  const width = 780;
  const height = 230;
  const x = (i: number) => 18 + (i / Math.max(1, days.length - 1)) * (width - 36);
  const y = (v: number) => height - 20 - (v / max) * (height - 46);
  const segments = (values: (number | null)[]) => {
    const paths: string[] = [];
    let path = "";
    values.forEach((v, i) => {
      if (v === null) { if (path) paths.push(path); path = ""; return; }
      path += `${path ? " L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
    });
    if (path) paths.push(path);
    return paths;
  };
  return <div className={styles.chartWrap}>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Tren views harian Instagram dan TikTok" preserveAspectRatio="none">
      {[0, 1, 2, 3].map((i) => <line key={i} x1="18" x2={width - 18} y1={y(max * i / 3)} y2={y(max * i / 3)} className={styles.gridLine} />)}
      {byPlatform.map((values, index) => segments(values).map((path, i) => <path key={`${index}-${i}`} d={path} fill="none" stroke={index ? "#a79cf7" : "#69d5c4"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />))}
    </svg>
    <div className={styles.axis}><span>{formatDate(start)}</span><span>{formatDate(end)}</span></div>
  </div>;
}

export default async function SocialOverview({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "sosmed") notFound();
  const { p } = await searchParams;
  const today = todayWib();
  const [periodRes, itemRes, metricRes, postRes, dailyRes, followerRes] = await Promise.all([
    supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>(),
    supabase.from("content_items").select("*").in("platform", ["instagram", "ig_story", "tiktok"]).order("publish_at", { ascending: false }).limit(1000).returns<ContentItem[]>(),
    supabase.from("content_metrics").select("*").returns<ContentMetrics[]>(),
    supabase.from("social_posts").select("*").in("platform", ["instagram", "tiktok"]).order("published_at", { ascending: false }).limit(1000).returns<SocialPost[]>(),
    supabase.from("social_daily").select("*").in("platform", ["instagram", "tiktok"]).order("metric_date", { ascending: false }).limit(800),
    supabase.from("follower_metrics").select("*").in("platform", ["instagram", "tiktok"]).order("recorded_date", { ascending: false }).limit(400).returns<FollowerMetric[]>(),
  ]);
  cekError(periodRes.error, "periode");
  cekError(itemRes.error, "konten sosmed");
  if (metricRes.error) cekError(metricRes.error, "metrik konten");
  if (postRes.error && !["PGRST205", "42P01"].includes(postRes.error.code)) cekError(postRes.error, "postingan sosmed");
  if (dailyRes.error && !["PGRST205", "42P01"].includes(dailyRes.error.code)) cekError(dailyRes.error, "metrik harian sosmed");
  if (followerRes.error) cekError(followerRes.error, "follower sosmed");

  const periods = periodRes.data ?? [];
  const chosen = periods.find((period) => period.id === p) ?? periods.find((period) => period.status === "berjalan") ?? periods[0];
  const start = chosen?.start_date ?? addDays(today, -27);
  const end = chosen?.end_date && chosen.end_date < today ? chosen.end_date : today;
  const length = Math.max(1, diffDays(start, end) + 1);
  const previousEnd = addDays(start, -1);
  const previousStart = addDays(previousEnd, -(length - 1));
  const { items, metrics, postInfo } = mergeSocialPosts(itemRes.data ?? [], metricRes.data ?? [], postRes.data ?? []);
  const metricMap = new Map(metrics.map((metric) => [metric.content_item_id, metric]));
  const posts: Post[] = items.flatMap((item) => {
    if (item.platform === "ig_story" || !item.publish_at || !["instagram", "tiktok"].includes(item.platform) || postInfo[item.id]?.kecualikan) return [];
    const metric = metricMap.get(item.id);
    if (!metric || metric.views <= 0) return [];
    return [{ id: item.id, platform: item.platform as Platform, title: item.title, format: item.format ?? "Konten", date: new Date(item.publish_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }), views: metric.views, reach: metric.reach, likes: metric.likes, comments: metric.comments, shares: metric.shares, saves: metric.saves, url: item.post_url }];
  });
  const currentPosts = posts.filter((post) => post.date >= start && post.date <= end);
  const previousPosts = posts.filter((post) => post.date >= previousStart && post.date <= previousEnd);
  const current = summarize(currentPosts);
  const previous = summarize(previousPosts);
  const daily = (dailyRes.data ?? []) as SocialDaily[];
  const followers = followerRes.data ?? [];
  const platformData = (["instagram", "tiktok"] as const).map((platform) => {
    const now = summarize(currentPosts.filter((post) => post.platform === platform));
    const before = summarize(previousPosts.filter((post) => post.platform === platform));
    const latestDaily = daily.find((row) => row.platform === platform && row.followers !== null);
    const latestFollower = followers.find((row) => row.platform === platform && row.followers_count > 0);
    const followerCount = latestDaily && (!latestFollower || latestDaily.metric_date >= latestFollower.recorded_date)
      ? latestDaily.followers
      : latestFollower?.followers_count ?? null;
    const currentGrowth = daily.filter((row) => row.platform === platform && row.metric_date >= start && row.metric_date <= end && row.gained !== null && row.lost !== null && row.followers !== null);
    const previousGrowth = daily.filter((row) => row.platform === platform && row.metric_date >= previousStart && row.metric_date <= previousEnd && row.gained !== null && row.lost !== null && row.followers !== null);
    const fallback = followers.filter((row) => row.platform === platform && row.recorded_date >= start && row.recorded_date <= end).map(netKpi).filter((value): value is number => value !== null);
    return { platform, now, before, followerCount, growth: currentGrowth.length ? sum(currentGrowth.map((row) => (row.gained ?? 0) - (row.lost ?? 0))) : fallback.length ? sum(fallback) : null, previousGrowth: previousGrowth.length ? sum(previousGrowth.map((row) => (row.gained ?? 0) - (row.lost ?? 0))) : null };
  });
  const ranked = [...currentPosts].sort((a, b) => b.views - a.views);
  const leader = ranked[0];
  const viewsChange = pct(current.views, previous.views);
  const postChange = pct(current.posts, previous.posts);
  const leadingPlatform = [...platformData].sort((a, b) => b.now.views - a.now.views)[0];
  const comparable = previous.posts > 0;
  const explanation = !current.posts
    ? "Belum ada konten bermetrik pada rentang ini. Buka detail platform untuk memeriksa jadwal dan sinkronisasi."
    : !comparable
      ? "Periode sebelumnya belum memiliki konten bermetrik, jadi perubahan belum bisa dijelaskan dengan pembanding."
      : viewsChange !== null && postChange !== null && Math.sign(viewsChange) === Math.sign(postChange) && Math.abs(postChange) >= 10
        ? `Jumlah konten ${postChange >= 0 ? "naik" : "turun"} ${Math.abs(postChange)}%; ini kemungkinan ikut memengaruhi perubahan views. Cek performa per konten untuk memastikan.`
        : leader && leader.views > current.views * 0.35
          ? `Konten teratas menyumbang ${Math.round(leader.views / current.views * 100)}% views periode ini. Perubahan total kemungkinan cukup dipengaruhi satu konten tersebut.`
          : "Perubahan views tidak sejalan langsung dengan jumlah konten. Cek format dan konten teratas untuk mencari pendorongnya.";
  const recommendation = !current.posts
    ? "Periksa jadwal terbit dan kelengkapan metrik di halaman detail platform."
    : viewsChange !== null && viewsChange < 0 && postChange !== null && postChange < 0
      ? "Pulihkan frekuensi publikasi, lalu bandingkan views rata-rata per konten agar kualitasnya tetap terlihat."
      : leader && leader.views > current.views * 0.35
        ? `Pelajari topik dan format “${leader.title}”, lalu uji variasi konten serupa.`
        : viewsChange !== null && viewsChange < 0
          ? "Bandingkan tiga konten teratas dengan konten yang turun untuk menemukan perbedaan format dan topik."
          : "Lanjutkan format yang memberi views tinggi dan pantau apakah interaksinya ikut tumbuh.";

  return <div className={styles.shell}>
    <div className={styles.topline}><span className={styles.eyebrow}>SOCIAL INTELLIGENCE <span className={styles.dot} /> OVERVIEW</span><span className={styles.updated}>Data sampai {formatDate(end)}</span></div>
    <header className={styles.header}>
      <div><h1>Performa sosmed<span className={styles.titleDot}>.</span></h1><p>Gambaran singkat sebelum masuk ke angka rinci.</p></div>
      <form className={styles.periodForm} action="/performa/overview"><label htmlFor="social-period">Periode</label><select id="social-period" name="p" defaultValue={chosen?.id ?? ""} aria-label="Pilih periode"><option value="">{chosen ? "Periode berjalan" : "28 hari terakhir"}</option>{periods.map((period) => <option key={period.id} value={period.id}>{formatDate(period.start_date)} – {formatDate(period.end_date)}</option>)}</select><button type="submit">Tampilkan</button></form>
    </header>
    <nav aria-label="Detail sosmed" className={styles.tabs}><span aria-current="page">Ringkasan</span><Link href={`/performa/overview/instagram${chosen ? `?p=${chosen.id}` : ""}`}>Instagram <ArrowUpRight size={14} /></Link><Link href={`/performa/overview/tiktok${chosen ? `?p=${chosen.id}` : ""}`}>TikTok <ArrowUpRight size={14} /></Link></nav>

    <section className={styles.hero} aria-label="Kesimpulan performa"><div className={styles.heroText}><span className={styles.kicker}>YANG PALING PENTING</span><h2>{!current.posts ? "Belum ada data performa untuk periode ini." : !comparable ? `${compact(current.views)} views dari ${current.posts} konten.` : viewsChange === null ? `${compact(current.views)} views pada periode ini.` : `Views ${viewsChange >= 0 ? "naik" : "turun"} ${Math.abs(viewsChange)}% dibanding periode lalu.`}</h2><p>{explanation}</p><div className={styles.heroActions}><Link href="#insight">Lihat analisis <ArrowRight size={16} /></Link><span>{formatDate(start)} – {formatDate(end)}</span></div></div><div className={styles.heroNumber}><span>VIEWS KONTEN</span><strong>{number(current.views)}</strong><Delta current={current.views} previous={previous.views} /></div></section>

    <section className={styles.stats} aria-label="Metrik utama">
      <div className={styles.stat}><span>Konten terukur</span><strong>{number(current.posts)}</strong><Delta current={current.posts} previous={previous.posts} /></div>
      <div className={styles.stat}><span>Interaksi</span><strong>{compact(current.interactions)}</strong><Delta current={current.interactions} previous={previous.interactions} /></div>
      <div className={styles.stat}><span>Engagement rate</span><strong>{current.er === null ? "—" : `${current.er.toFixed(1).replace(".", ",")}%`}</strong><small>{current.reach ? "Interaksi ÷ reach" : "Interaksi ÷ views"}</small></div>
      <div className={styles.stat}><span>Platform penggerak</span><strong className={styles.platformValue}>{current.views ? name(leadingPlatform.platform) : "—"}</strong><small>{current.views ? `${Math.round(leadingPlatform.now.views / current.views * 100)}% dari views konten` : "Belum ada data"}</small></div>
    </section>

    <div className={styles.mainGrid}>
      <section className={styles.panel}><div className={styles.panelHeading}><div><span className={styles.kicker}>TREN HARIAN</span><h2>Views akun</h2></div><div className={styles.legend}><span><i className={styles.igMark} />Instagram</span><span><i className={styles.ttMark} />TikTok</span></div></div><LineChart daily={daily} start={start} end={end} /><p className={styles.note}>Grafik memakai views akun harian dari Metricool. Hari tanpa data dibiarkan kosong.</p></section>
      <section className={styles.panel} id="insight"><div className={styles.panelHeading}><div><span className={styles.kicker}>ANALISIS OTOMATIS</span><h2>Kenapa berubah?</h2></div><Sparkles size={18} className={styles.sparkle} /></div><div className={styles.insightBody}><span className={styles.insightTag}>{!comparable ? "BELUM BISA DIBANDINGKAN" : viewsChange !== null && viewsChange < 0 ? "PERLU DILIHAT" : "SINYAL PERFORMA"}</span><p>{explanation}</p><div className={styles.evidence}><span>Dasar analisis</span><strong>{number(current.posts)} vs {number(previous.posts)} konten</strong><strong>{compact(current.views)} vs {compact(previous.views)} views</strong></div><div className={styles.recommendation}><span>LANGKAH BERIKUTNYA</span><p>{recommendation}</p></div><p className={styles.disclaimer}>Ini dugaan berdasarkan data yang tersedia, bukan penyebab yang sudah terbukti.</p></div></section>
    </div>

    <div className={styles.bottomGrid}>
      <section className={styles.panel}><div className={styles.panelHeading}><div><span className={styles.kicker}>PER PLATFORM</span><h2>Di mana performanya?</h2></div></div><div className={styles.platformRows}>{platformData.map(({ platform, now, before, followerCount, growth }) => <Link href={`/performa/overview/${platform}${chosen ? `?p=${chosen.id}` : ""}`} key={platform} className={styles.platformRow}><span className={`${styles.platformIcon} ${platform === "instagram" ? styles.igIcon : styles.ttIcon}`}>{platform === "instagram" ? <Camera size={19} /> : <Video size={19} />}</span><span className={styles.platformName}><strong>{name(platform)}</strong><small>{followerCount === null ? "Follower belum tersedia" : `${number(followerCount)} followers`}{growth !== null ? ` · ${signed(growth)} periode ini` : ""}</small></span><span className={styles.platformMetric}><strong>{compact(now.views)}</strong><small>views · {now.posts} konten</small></span><span className={styles.platformDelta}><Delta current={now.views} previous={before.views} /></span><ArrowRight size={16} /></Link>)}</div></section>
      <section className={styles.panel}><div className={styles.panelHeading}><div><span className={styles.kicker}>KONTEN TERATAS</span><h2>Yang paling berdampak</h2></div><TrendingUp size={18} className={styles.sparkle} /></div>{ranked.length ? <div className={styles.topPosts}>{ranked.slice(0, 3).map((post, i) => <div className={styles.topPost} key={post.id}><span className={styles.rank}>0{i + 1}</span><div><strong>{post.title}</strong><small>{name(post.platform)} · {formatDate(post.date)}</small></div><span>{compact(post.views)}<small>views</small></span></div>)}</div> : <p className={styles.emptySmall}>Konten bermetrik akan tampil di sini.</p>}<div className={styles.panelFooter}><Link href="/performa/overview/instagram">Detail Instagram <ArrowUpRight size={14} /></Link><Link href="/performa/overview/tiktok">Detail TikTok <ArrowUpRight size={14} /></Link></div></section>
    </div>
    <div className={styles.detailLinks}><span>LIHAT LEBIH DALAM</span><Link href="/performa/instagram/komentar">Komentar IG <ArrowUpRight size={14} /></Link><Link href="/performa/instagram/dm">DM IG <ArrowUpRight size={14} /></Link><Link href="/performa/tiktok/komentar">Komentar TikTok <ArrowUpRight size={14} /></Link><Link href="/performa/instagram/kompetitor">Kompetitor <ArrowUpRight size={14} /></Link></div>
  </div>;
}
