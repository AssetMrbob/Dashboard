import { addDays, diffDays, formatDate } from "@/lib/date";
import type { ContentItem } from "@/lib/content";
import type { ContentMetrics } from "@/lib/types";
import type { PostInfo } from "@/lib/social-posts";
import type { SocialDaily } from "@/lib/performa";

export type SocialPulse = {
  tone: "up" | "down" | "flat" | "unknown";
  headline: string;
  reason: string;
  action: string;
  evidence: string;
};

const number = (value: number) => new Intl.NumberFormat("id-ID").format(value);
const dateWib = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/**
 * Diagnosis singkat untuk bagian teratas halaman sosmed. Membandingkan konten
 * terukur pada dua rentang tanggal terbit yang sama panjang; bukan KPI resmi.
 */
export function socialPulse({
  platform, items, metrics, postInfo, daily, accountStart, accountEnd, start, end, today,
}: {
  platform: "instagram" | "tiktok";
  items: ContentItem[];
  metrics: ContentMetrics[];
  postInfo: Record<string, PostInfo>;
  daily?: SocialDaily[];
  accountStart?: string;
  accountEnd?: string;
  start: string;
  end: string;
  today: string;
}): SocialPulse {
  const last = end < today ? end : today;
  if (last < start) return {
    tone: "unknown",
    headline: "Periode konten belum dimulai",
    reason: "Belum ada konten yang cukup umur untuk dinilai pada periode ini.",
    action: "Pilih periode lain atau tunggu data periode ini masuk.",
    evidence: `${formatDate(start)} – ${formatDate(end)}`,
  };

  const length = diffDays(start, last) + 1;
  const prevEnd = addDays(start, -1);
  const prevStart = addDays(prevEnd, -(length - 1));
  const metricMap = new Map(metrics.map((metric) => [metric.content_item_id, metric]));
  const posts = items.flatMap((item) => {
    if (item.platform !== platform || !item.publish_at || postInfo[item.id]?.kecualikan) return [];
    const metric = metricMap.get(item.id);
    if (!metric || metric.views <= 0) return [];
    return [{ title: item.title, date: dateWib(item.publish_at), views: metric.views }];
  });
  if (accountStart && accountEnd && daily?.length) {
    const accountLast = accountEnd < today ? accountEnd : today;
    const accountLength = diffDays(accountStart, accountLast) + 1;
    if (accountLength > 0) {
      const beforeEnd = addDays(accountStart, -1);
      const beforeStart = addDays(beforeEnd, -(accountLength - 1));
      const dated = daily.filter((row) => row.platform === platform && row.views !== null);
      const now = dated.filter((row) => row.metric_date >= accountStart && row.metric_date <= accountLast);
      const before = dated.filter((row) => row.metric_date >= beforeStart && row.metric_date <= beforeEnd);
      const minimumDays = Math.max(3, Math.ceil(accountLength * 0.6));
      if (now.length >= minimumDays && before.length >= minimumDays) {
        const mean = (rows: SocialDaily[]) => Math.round(rows.reduce((sum, row) => sum + (row.views ?? 0), 0) / rows.length);
        const currentMean = mean(now);
        const previousMean = mean(before);
        if (previousMean > 0) {
          const change = Math.round((currentMean - previousMean) / previousMean * 100);
          const currentPosts = posts.filter((post) => post.date >= accountStart && post.date <= accountLast).length;
          const previousPosts = posts.filter((post) => post.date >= beforeStart && post.date <= beforeEnd).length;
          const countChangedSameWay = currentPosts !== previousPosts && Math.sign(currentPosts - previousPosts) === Math.sign(change);
          return {
            tone: change > 0 ? "up" : change < 0 ? "down" : "flat",
            headline: change === 0 ? "Rata-rata views akun per hari stabil" : `Rata-rata views akun per hari ${change > 0 ? "naik" : "turun"} ${Math.abs(change)}%`,
            reason: countChangedSameWay
              ? `Konten terbit berubah dari ${previousPosts} menjadi ${currentPosts}; frekuensi publikasi mungkin ikut berpengaruh.`
              : "Jumlah konten terbit tidak berubah searah dengan views akun. Lihat konten dan grafik harian untuk mencari pemicunya.",
            action: countChangedSameWay
              ? "Cek views per konten agar perubahan volume tidak menutupi performa tiap konten."
              : "Bandingkan konten teratas dan hari dengan views tertinggi.",
            evidence: `${number(currentMean)} views/hari (${now.length} hari data) · sebelumnya ${number(previousMean)} (${before.length} hari data)`,
          };
        }
      }
    }
  }
  const current = posts.filter((post) => post.date >= start && post.date <= last);
  const previous = posts.filter((post) => post.date >= prevStart && post.date <= prevEnd);
  const views = current.reduce((total, post) => total + post.views, 0);
  const prevViews = previous.reduce((total, post) => total + post.views, 0);
  const evidence = `${number(views)} views / ${current.length} konten · sebelumnya ${number(prevViews)} views / ${previous.length} konten`;

  if (!current.length) return {
    tone: "unknown",
    headline: "Belum ada konten bermetrik pada rentang ini",
    reason: "Performa belum bisa dinilai dari views konten.",
    action: "Cek konten terbit dan sinkronisasi metrik di daftar konten.",
    evidence,
  };
  if (!prevViews) return {
    tone: "unknown",
    headline: `${number(views)} views dari ${current.length} konten terukur`,
    reason: "Belum ada data views pada rentang sebelumnya untuk menghitung perubahan.",
    action: "Gunakan konten teratas dan grafik di bawah untuk melihat pola awal.",
    evidence,
  };

  const change = Math.round((views - prevViews) / prevViews * 100);
  const tone = change > 0 ? "up" : change < 0 ? "down" : "flat";
  const headline = change === 0
    ? "Views konten terbit stabil dibanding rentang sebelumnya"
    : `Views konten terbit ${change > 0 ? "naik" : "turun"} ${Math.abs(change)}%`;
  const avg = Math.round(views / current.length);
  const prevAvg = Math.round(prevViews / previous.length);
  const top = [...current].sort((a, b) => b.views - a.views)[0];
  const topShare = Math.round(top.views / views * 100);
  let reason: string;
  let action: string;

  if (current.length !== previous.length && Math.sign(current.length - previous.length) === Math.sign(change)) {
    reason = `Jumlah konten terukur berubah dari ${previous.length} menjadi ${current.length}; volume publikasi kemungkinan ikut memengaruhi total views.`;
    action = "Bandingkan views rata-rata per konten untuk memisahkan pengaruh volume dan performa tiap konten.";
  } else if (topShare >= 35 && current.length > 1) {
    reason = `Konten “${top.title}” menyumbang ${topShare}% dari views periode ini, sehingga total sangat dipengaruhi satu konten.`;
    action = "Lihat topik dan format konten tersebut, lalu uji variasi berikutnya.";
  } else {
    reason = `Rata-rata views per konten: ${number(prevAvg)} sebelumnya, ${number(avg)} pada rentang ini.`;
    action = "Bandingkan konten teratas dan terbawah untuk menemukan perbedaan topik atau format.";
  }
  return { tone, headline, reason, action, evidence: `${evidence} · snapshot saat ini` };
}
