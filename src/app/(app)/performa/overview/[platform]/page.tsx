import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { getMe } from "@/lib/auth";
import { addDays, diffDays, formatDate, todayWib } from "@/lib/date";
import { cekError } from "@/lib/query-error";
import { mergeSocialPosts, type SocialPost } from "@/lib/social-posts";
import type { ContentItem } from "@/lib/content";
import type { ContentMetrics, FollowerMetric, Period } from "@/lib/types";
import { netKpi, type AudienceRow, type SocialDaily } from "@/lib/performa";
import styles from "../overview.module.css";
import detail from "./detail.module.css";

type Platform = "instagram" | "tiktok";
const formatNumber = (n: number) => new Intl.NumberFormat("id-ID").format(n);
const compact = (n: number) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const percent = (a: number, b: number) => b > 0 ? Math.round((a - b) / b * 100) : null;
const title = (platform: Platform) => platform === "instagram" ? "Instagram" : "TikTok";
const signed = (n: number) => `${n > 0 ? "+" : ""}${formatNumber(n)}`;

export default async function PlatformDetail({ params, searchParams }: { params: Promise<{ platform: string }>; searchParams: Promise<{ p?: string }> }) {
  const { platform } = await params;
  if (platform !== "instagram" && platform !== "tiktok") notFound();
  const network = platform as Platform;
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "sosmed") notFound();
  const { p } = await searchParams;
  const today = todayWib();
  const [periodRes, itemRes, metricsRes, postsRes, dailyRes, followerRes, audienceRes] = await Promise.all([
    supabase.from("periods").select("*").order("start_date", { ascending: false }).returns<Period[]>(),
    supabase.from("content_items").select("*").in("platform", network === "instagram" ? ["instagram", "ig_story"] : ["tiktok"]).order("publish_at", { ascending: false }).limit(1000).returns<ContentItem[]>(),
    supabase.from("content_metrics").select("*").returns<ContentMetrics[]>(),
    supabase.from("social_posts").select("*").eq("platform", network).order("published_at", { ascending: false }).limit(1000).returns<SocialPost[]>(),
    supabase.from("social_daily").select("*").eq("platform", network).order("metric_date", { ascending: false }).limit(400),
    supabase.from("follower_metrics").select("*").eq("platform", network).order("recorded_date", { ascending: false }).limit(200).returns<FollowerMetric[]>(),
    supabase.from("social_audience").select("platform,snapshot_date,dimension,label,sub_label,value,likes,views").eq("platform", network).order("snapshot_date", { ascending: false }).limit(1000),
  ]);
  cekError(periodRes.error, "periode");
  cekError(itemRes.error, "konten");
  cekError(metricsRes.error, "metrik konten");
  if (postsRes.error && !["PGRST205", "42P01"].includes(postsRes.error.code)) cekError(postsRes.error, "postingan");
  if (dailyRes.error && !["PGRST205", "42P01"].includes(dailyRes.error.code)) cekError(dailyRes.error, "metrik harian");
  cekError(followerRes.error, "follower");
  if (audienceRes.error && !["PGRST205", "42P01"].includes(audienceRes.error.code)) cekError(audienceRes.error, "penonton");

  const periods = periodRes.data ?? [];
  const chosen = periods.find((period) => period.id === p) ?? periods.find((period) => period.status === "berjalan") ?? periods[0];
  const start = chosen?.start_date ?? addDays(today, -27);
  const end = chosen?.end_date && chosen.end_date < today ? chosen.end_date : today;
  const previousEnd = addDays(start, -1);
  const previousStart = addDays(previousEnd, -(Math.max(1, diffDays(start, end) + 1) - 1));
  const { items, metrics, postInfo } = mergeSocialPosts(itemRes.data ?? [], metricsRes.data ?? [], postsRes.data ?? []);
  const metricMap = new Map(metrics.map((metric) => [metric.content_item_id, metric]));
  const content = items.flatMap((item) => {
    if (!item.publish_at || item.platform === "ig_story") return [];
    const date = new Date(item.publish_at).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    const metric = metricMap.get(item.id);
    if (!metric || metric.views <= 0 || postInfo[item.id]?.kecualikan) return [];
    return [{ id: item.id, title: item.title, date, format: item.format ?? "Konten", url: item.post_url, views: metric.views, reach: metric.reach, likes: metric.likes, comments: metric.comments, shares: metric.shares, saves: metric.saves }];
  });
  const current = content.filter((item) => item.date >= start && item.date <= end);
  const previous = content.filter((item) => item.date >= previousStart && item.date <= previousEnd);
  const sumBy = (rows: typeof content, key: "views" | "reach" | "likes" | "comments" | "shares" | "saves") => rows.reduce((sum, item) => sum + item[key], 0);
  const views = sumBy(current, "views");
  const previousViews = sumBy(previous, "views");
  const reach = sumBy(current, "reach");
  const interactions = sumBy(current, "likes") + sumBy(current, "comments") + sumBy(current, "shares") + sumBy(current, "saves");
  const er = reach || views ? interactions / (reach || views) * 100 : null;
  const delta = percent(views, previousViews);
  const daily = (dailyRes.data ?? []) as SocialDaily[];
  const latestDaily = daily.find((row) => row.followers !== null);
  const latestFollower = followerRes.data?.find((row) => row.followers_count > 0);
  const follower = latestDaily && (!latestFollower || latestDaily.metric_date >= latestFollower.recorded_date)
    ? latestDaily.followers
    : latestFollower?.followers_count ?? null;
  const growthDays = daily.filter((row) => row.metric_date >= start && row.metric_date <= end && row.followers !== null && row.gained !== null && row.lost !== null);
  const fallbackGrowth = (followerRes.data ?? []).filter((row) => row.recorded_date >= start && row.recorded_date <= end).map(netKpi).filter((value): value is number => value !== null);
  const growth = growthDays.length ? growthDays.reduce((sum, row) => sum + (row.gained ?? 0) - (row.lost ?? 0), 0) : fallbackGrowth.length ? fallbackGrowth.reduce((sum, value) => sum + value, 0) : null;
  const formatGroups = [...new Set(current.map((item) => item.format))].map((format) => ({ format, posts: current.filter((item) => item.format === format) })).map((group) => ({ format: group.format, count: group.posts.length, views: sumBy(group.posts, "views") })).sort((a, b) => b.views - a.views);
  const topContent = [...current].sort((a, b) => b.views - a.views);
  const audience = (audienceRes.data ?? []) as AudienceRow[];
  const countryRows = audience.filter((row) => row.dimension === "country");
  const countryDate = countryRows[0]?.snapshot_date;
  const countrySnapshot = countryRows.filter((row) => row.snapshot_date === countryDate);
  const countries = countrySnapshot.sort((a, b) => b.value - a.value).slice(0, 4);
  const countryTotal = countrySnapshot.reduce((sum, row) => sum + Number(row.value), 0);
  const message = delta === null ? "Belum ada periode pembanding yang memiliki views konten." : delta < 0 ? `Views turun ${Math.abs(delta)}%. ${current.length < previous.length ? "Jumlah konten ikut turun; frekuensi publikasi mungkin berpengaruh." : "Jumlah konten tidak turun; periksa format dan konten yang paling lemah."}` : `Views naik ${delta}%. ${topContent[0] && topContent[0].views > views * .35 ? "Konten teratas menyumbang porsi besar dari kenaikan ini." : "Periksa format teratas untuk melihat pola yang dapat diulang."}`;

  return <div className={styles.shell}>
    <div className={styles.topline}><span className={styles.eyebrow}>SOCIAL INTELLIGENCE · {title(network).toUpperCase()}</span><span className={styles.updated}>Data sampai {formatDate(end)}</span></div>
    <div className={detail.back}><Link href={`/performa/overview${chosen ? `?p=${chosen.id}` : ""}`}><ArrowLeft size={15} /> Ringkasan sosmed</Link></div>
    <header className={styles.header}><div><h1>{title(network)}<span className={styles.titleDot}>.</span></h1><p>Performa, penyebab perubahan, dan data konten dalam satu tempat.</p></div><form className={styles.periodForm} action={`/performa/overview/${network}`}><label htmlFor="platform-period">Periode</label><select id="platform-period" name="p" defaultValue={chosen?.id ?? ""}><option value="">{chosen ? "Periode berjalan" : "28 hari terakhir"}</option>{periods.map((period) => <option key={period.id} value={period.id}>{formatDate(period.start_date)} – {formatDate(period.end_date)}</option>)}</select><button type="submit">Tampilkan</button></form></header>
    <nav aria-label="Bagian detail" className={styles.tabs}><span aria-current="page">Performa</span><a href="#konten">Konten</a><a href="#audiens">Audiens</a><Link href={`/performa/${network}${chosen ? `?p=${chosen.id}` : ""}`}>Data lengkap <ArrowUpRight size={14} /></Link></nav>
    <section className={`${styles.hero} ${detail.hero}`}><div className={styles.heroText}><span className={styles.kicker}>PESAN UTAMA</span><h2>{current.length ? `${compact(views)} views dari ${current.length} konten ${title(network)}.` : "Belum ada konten bermetrik pada periode ini."}</h2><p>{message}</p><div className={styles.heroActions}><a href="#konten">Lihat konten <ArrowRight size={16} /></a><span>{formatDate(start)} – {formatDate(end)}</span></div></div><div className={styles.heroNumber}><span>FOLLOWERS TERBARU</span><strong>{follower === null ? "—" : formatNumber(follower)}</strong><span className={growth === null ? styles.noDelta : growth < 0 ? styles.down : styles.up}>{growth === null ? "Pertumbuhan belum tersedia" : `${signed(growth)} pada periode ini`}</span></div></section>
    <section className={styles.stats} aria-label="Angka utama"><div className={styles.stat}><span>Views konten</span><strong>{compact(views)}</strong><small>{delta === null ? "Belum ada pembanding" : `${delta > 0 ? "+" : ""}${delta}% vs periode lalu`}</small></div><div className={styles.stat}><span>Konten terukur</span><strong>{current.length}</strong><small>{previous.length} pada rentang sebelumnya</small></div><div className={styles.stat}><span>Interaksi</span><strong>{compact(interactions)}</strong><small>Likes, komentar, share, simpan</small></div><div className={styles.stat}><span>Engagement rate</span><strong>{er === null ? "—" : `${er.toFixed(1).replace(".", ",")}%`}</strong><small>{reach ? "Interaksi ÷ reach" : "Interaksi ÷ views"}</small></div></section>
    <div className={styles.mainGrid}><section className={styles.panel}><div className={styles.panelHeading}><div><span className={styles.kicker}>FORMAT KONTEN</span><h2>Kontribusi views</h2></div></div>{formatGroups.length ? <div className={detail.formatList}>{formatGroups.map((group) => <div className={detail.formatRow} key={group.format}><div><strong>{group.format.replaceAll("_", " ")}</strong><span>{group.count} konten · {compact(group.views)} views</span></div><div className={detail.bar}><i style={{ width: `${Math.round(group.views / Math.max(views, 1) * 100)}%` }} /></div></div>)}</div> : <p className={detail.empty}>Belum ada data format pada periode ini.</p>}</section><section className={styles.panel}><div className={styles.panelHeading}><div><span className={styles.kicker}>INSIGHT OTOMATIS</span><h2>Apa yang perlu dicek?</h2></div><Sparkles size={18} className={styles.sparkle} /></div><p className={detail.insight}>{message}</p><div className={styles.evidence}><span>Dasar analisis</span><strong>{current.length} vs {previous.length} konten</strong><strong>{compact(views)} vs {compact(previousViews)} views</strong></div><p className={styles.disclaimer}>Kesimpulan ini adalah dugaan dari data, bukan sebab yang sudah terverifikasi.</p></section></div>
    <div className={styles.bottomGrid}><section className={styles.panel} id="konten"><div className={styles.panelHeading}><div><span className={styles.kicker}>DETAIL KONTEN</span><h2>Konten teratas</h2></div><Link className={detail.more} href={`/performa/${network}${chosen ? `?p=${chosen.id}` : ""}`}>Semua data <ArrowUpRight size={14} /></Link></div>{topContent.length ? <div className={detail.contentList}>{topContent.slice(0, 8).map((item, index) => <div className={detail.contentRow} key={item.id}><span className={detail.rank}>{String(index + 1).padStart(2, "0")}</span><div><strong>{item.title}</strong><small>{formatDate(item.date)} · {item.format.replaceAll("_", " ")}</small></div><span className={detail.contentViews}>{compact(item.views)}<small>views</small></span><span className={detail.contentLikes}>{compact(item.likes)}<small>likes</small></span>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Buka ${item.title}`}><ArrowUpRight size={15} /></a> : <span />}</div>)}</div> : <p className={detail.empty}>Belum ada konten dengan metrik views.</p>}</section><section className={styles.panel} id="audiens"><div className={styles.panelHeading}><div><span className={styles.kicker}>AUDIENS</span><h2>Asal penonton</h2></div></div>{countries.length ? <div className={detail.countryList}>{countries.map((row) => <div className={detail.countryRow} key={row.label}><span>{row.label}</span><div className={detail.bar}><i style={{ width: `${Math.round(Number(row.value) / Math.max(countryTotal, 1) * 100)}%` }} /></div><strong>{countryTotal ? `${Math.round(Number(row.value) / countryTotal * 100)}%` : "—"}</strong></div>)}</div> : <p className={detail.empty}>Data audiens belum tersedia dari Metricool.</p>}<div className={detail.links}><Link href={`/performa/${network}/komentar`}>Komentar <ArrowUpRight size={14} /></Link><Link href={`/performa/${network}/dm`}>DM <ArrowUpRight size={14} /></Link><Link href={`/performa/${network}/kompetitor`}>Kompetitor <ArrowUpRight size={14} /></Link></div></section></div>
  </div>;
}
