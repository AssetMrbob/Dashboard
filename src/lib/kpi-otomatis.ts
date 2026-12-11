import { ketepatanWaktu } from "@/lib/skor";
import { hitungNilaiRevisi, labelNilaiRevisi, tallyDariItems, type QcItem } from "@/lib/qc";
import { rentangKonten } from "@/lib/periode-konten";
import { formatDate } from "@/lib/date";
import { workLinkKey } from "@/lib/work-link";
import { socialWinning, engagementPassRate } from "@/lib/linked-kpi-rules";
import { countFinalVideos,rombonganProgress,type QcVideoOutput,type RombonganRequest } from "@/lib/kpi-qc-outputs";

/**
 * Angka usulan otomatis untuk indikator KPI, dari data To-do, Project, Laporan Harian,
 * dan Performa Konten (Views, ER, Viral, Hook Retention, Follower).
 * Angka ini USULAN: pemilik mengajukan, leader memvalidasi.
 */
export type Usulan = { nilai: number; info: string };

type Indikator = { id: string; name: string; source: string; unit?: string };
type TodoMini = {
  done: boolean; done_at: string | null; deadline: string | null; date: string;
  output_type: string | null; category: string | null; is_idea: boolean; approval: string; work_url?:string|null;
};
type ProjectMini = { status: string; deadline: string | null; completed_at: string | null; archived: boolean };

export type ContentItemMetric = {
  platform: string;
  format: string | null;
  pic_id: string | null;
  publish_at: string | null;
  views: number;
  /** False when the source has no observation; zero is not a missing-value sentinel. */
  viewsAvailable?: boolean;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  watch_time_seconds: number;
  retention_rate_3s: number | null;
  engagement_rate: number;
  engagementAvailable?: boolean;
  is_viral: boolean;
  /** Dikecualikan dari KPI oleh Leader Sosmed / SPV (mis. video iklan). */
  kecualikan_kpi?: boolean;
};

export type FollowerMini = {
  platform: string;
  net_growth: number | null;
  followers_count: number;
  recorded_date: string;
};

export type Data = {
  start: string; end: string; // periode, YYYY-MM-DD
  todos: TodoMini[];
  projects: ProjectMini[];
  requests?: RombonganRequest[];
  qcVideoOutputs?: QcVideoOutput[];
  laporanTanggal: string[];
  outputTypes: string[];
  contentMetrics?: ContentItemMetric[];
  calendar?: {id:string;platform:string;format:string|null;pic_id:string|null;created_by:string|null;script_status:string;script_acc_at:string|null;content_status:string|null;thumbnail_status:string|null;publish_at:string|null;published_at:string|null;is_idea:boolean}[];
  userId?:string;
  /** Scope individual production analytics without changing the team baseline. */
  socialScope?: "graphics" | "video";
  followers?: FollowerMini[];
  /** Karya QC milik anggota yang di-ACC leader (lapis 1). Difilter per periode di sini. */
  qcItems?: Pick<QcItem, "jenis" | "acc_at">[];
  storyDays?: { recorded_date: string; stories_count: number | null }[];
  inboxItems?: { kind: "comment" | "dm"; received_at: string; reply_status: "pending" | "replied"; replied_at: string | null }[];
};

const wib = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const dalam = (d: string, a: string, b: string) => d >= a && d <= b;
const bulat = (n: number) => Math.round(n * 10) / 10;

export function usulanOtomatis(ind: Indikator, d: Data): Usulan | null {
  const nama = ind.name.toLowerCase();
  const unified = d.start >= "2026-12-08";
  const likesTikTok = /penambahan likes tiktok/.test(nama);
  if (!unified && ind.source !== "otomatis" && ind.source !== "semi_otomatis" && !likesTikTok) return null;
  // Indikator per konten memakai rentang konten yang digeser 7 hari (lib/periode-konten).
  const rk = rentangKonten(d.start, d.end);
  const kontenDinilai = () => (d.contentMetrics ?? []).filter((c) =>
    !c.kecualikan_kpi && c.publish_at && dalam(wib(c.publish_at), rk.start, rk.end)
  );
  const ket = ` (konten tayang ${formatDate(rk.start)}–${formatDate(rk.end)})`;

  // Mario: satu indikator 15% untuk upload, story, balasan komentar, dan DM ≤24 jam.
  // Data inbox yang belum tersedia tidak boleh dihitung sebagai nol atau sebagai sudah dibalas.
  if (/maintenance akun/.test(nama)) {
    const hari = (d.storyDays ?? []).filter((x) => dalam(x.recorded_date, d.start, d.end) && x.stories_count !== null);
    const inbox = (d.inboxItems ?? []).filter((x) => dalam(wib(x.received_at), d.start, d.end));
    const komentar = inbox.filter((x) => x.kind === "comment");
    const dm = inbox.filter((x) => x.kind === "dm");
    if (!hari.length || !komentar.length || !dm.length || dm.some((x) => x.reply_status === "replied" && !x.replied_at)) return null;
    const tanggalUpload = new Set((d.contentMetrics ?? []).filter((x) => x.platform === "instagram" && x.publish_at && dalam(wib(x.publish_at), d.start, d.end)).map((x) => wib(x.publish_at!)));
    const upload = hari.filter((x) => tanggalUpload.has(x.recorded_date)).length;
    const story = hari.filter((x) => (x.stories_count ?? 0) >= 15).length;
    const balasKomentar = komentar.filter((x) => x.reply_status === "replied").length;
    const dmCepat = dm.filter((x) => x.replied_at && Date.parse(x.replied_at) - Date.parse(x.received_at) <= 86400000).length;
    const nilai = bulat((upload / hari.length + story / hari.length + balasKomentar / komentar.length + dmCepat / dm.length) * 25);
    return { nilai, info: `Upload ${upload}/${hari.length} hari; ≥15 story ${story}/${hari.length} hari; komentar dibalas ${balasKomentar}/${komentar.length}; DM ≤24 jam ${dmCepat}/${dm.length}. Usulan perlu validasi leader.` };
  }

  // 0. Akurasi revisi / penurunan major revision: nilai revisi rumus qc-dashboard
  //    (No Revisi 1, Minor 0,5, Major 0) dari karya yang di-ACC leader di periode ini.
  if (/akurasi revisi|penurunan major revision/.test(nama)) {
    const ada = (d.qcItems ?? []).filter((q) => q.acc_at && dalam(wib(q.acc_at), d.start, d.end));
    const t = tallyDariItems(ada);
    const nilai = hitungNilaiRevisi(t);
    if (nilai === null) return null;
    return {
      nilai,
      info: `${ada.length} karya ACC: ${t.noRevisi} tanpa revisi, ${t.minor} minor, ${t.major} major (${labelNilaiRevisi(nilai)})`,
    };
  }

  // 1. Laporan harian: jumlah hari kirim laporan di periode.
  if (/daily report|report harian|laporan harian/.test(nama)) {
    const hari = new Set(d.laporanTanggal.filter((t) => dalam(t, d.start, d.end)));
    return { nilai: hari.size, info: `${hari.size} hari kirim laporan di periode ini` };
  }

  // 2. Ketepatan project: rata-rata nilai Intime 1 / Ontime 0,5 / Overtime 0, dalam persen.
  if (/kedisiplinan project|penyelesaian project/.test(nama)) {
    const selesai = d.projects.filter((p) => !p.archived && p.status === "selesai" && p.deadline && p.completed_at
      && dalam(wib(p.completed_at), d.start, d.end));
    if (!selesai.length) return null;
    const total = selesai.reduce((s, p) => s + ketepatanWaktu(p.deadline!, wib(p.completed_at!)), 0);
    return { nilai: bulat((total / selesai.length) * 100), info: `${selesai.length} project selesai di periode ini` };
  }

  // 3. Request selesai ontime: to-do kategori Request yang jatuh tempo di periode.
  if (/request selesai ontime/.test(nama)) {
    if(unified){if(!d.requests)return null;const due=d.requests.filter(r=>r.review_status==="disetujui"&&r.requested_deadline&&dalam(r.requested_deadline,d.start,d.end));if(!due.length)return null;const ontime=due.filter(r=>r.status==="selesai"&&r.completed_at&&wib(r.completed_at)<=r.requested_deadline!).length;return {nilai:bulat(ontime/due.length*100),info:`${ontime}/${due.length} Request induk selesai tepat waktu`};}
    const req = d.todos.filter((t) => (t.category ?? "").toLowerCase() === "request" && t.deadline && dalam(t.deadline, d.start, d.end));
    if (!req.length) return null;
    const ontime = req.filter((t) => t.done && t.done_at && wib(t.done_at) <= t.deadline!).length;
    return { nilai: bulat((ontime / req.length) * 100), info: `${ontime} dari ${req.length} request selesai tepat waktu` };
  }

  // 4. Ide / trend baru: to-do bertanda ide di periode.
  if (/^ide\b/.test(nama) && /trend/.test(nama)) {
    const ideas=d.todos.filter((t) => t.is_idea && dalam(t.date, d.start, d.end));
    const n=unified?new Set(ideas.map(t=>workLinkKey(t.work_url)).filter(Boolean)).size:ideas.length;
    return { nilai: n, info: `${n} to-do bertanda ide di periode ini` };
  }

  // Calendar-based production KPIs use their own explicit source, never a fuzzy output name match.
  if(unified&&d.calendar){
    const periodRows=d.calendar.filter(c=>c.publish_at&&dalam(wib(c.publish_at),d.start,d.end));
    const mine=periodRows.filter(c=>c.pic_id===d.userId);
    const accepted=(c:typeof periodRows[number])=>["konten_acc","scheduled","published"].includes(c.content_status??"");
    if(/naskah (ig|tiktok) dealdone/.test(nama)){
      const rows=d.calendar.filter(c=>c.created_by===d.userId&&c.platform===(/tiktok/.test(nama)?"tiktok":"instagram")&&c.script_status==="naskah_acc"&&c.script_acc_at&&dalam(wib(c.script_acc_at),d.start,d.end)&&(/tiktok/.test(nama)||["grafis","carousel","reels_video"].includes(c.format??"")));
      return {nilai:rows.length,info:`${rows.length} naskah ACC dari Kalender`};
    }
    if(/video (ig|tiktok) dealdone|konten grafis dealdone|thumbnail ig dealdone/.test(nama)){
      const rows=mine.filter(c=>c.platform===(/tiktok/.test(nama)?"tiktok":"instagram")&&(/thumbnail/.test(nama)?c.thumbnail_status==="ready":accepted(c)&&(/grafis/.test(nama)?["grafis","carousel"].includes(c.format??""):c.format==="reels_video")));
      return {nilai:rows.length,info:`${rows.length} output dari Kalender (PIC dan jadwal periode)`};
    }
    if(/konten takedown|tidak ada konten takedown/.test(nama)){
      const rows=periodRows.filter(c=>["published","takedown"].includes(c.content_status??""));
      if(!rows.length)return null;
      const n=rows.filter(c=>c.content_status==="takedown").length;
      return {nilai:ind.unit==="%"?bulat((rows.length-n)/rows.length*100):n,info:`${n} takedown dari ${rows.length} konten tayang di Kalender`};
    }
    if(/pemenuhan target produksi konten/.test(nama)){
      if(!periodRows.length)return null;
      const n=periodRows.filter(c=>c.content_status==="published").length;
      return {nilai:bulat(n/periodRows.length*100),info:`${n}/${periodRows.length} konten terjadwal sudah published`};
    }
  }

  // Marketing / YouTube production: final QC ACC, not a completed to-do or a script.
  if(unified&&/video (iklan|youtube) dealdone/.test(nama)&&d.userId){
    const n=countFinalVideos(d.qcVideoOutputs,/youtube/.test(nama)?"YouTube":"Iklan",d.start,d.end,new Set([d.userId]));
    return n===null?null:{nilai:n,info:n+" video final ACC (QC, file unik)"};
  }
  if(unified&&/video rombongan dealdone/.test(nama)){
    const r=rombonganProgress(d.requests,d.start,d.end);
    return r?{nilai:r.percent,info:r.done+"/"+r.total+" request Video Rombongan selesai di periode"}:null;
  }

  // 5. "... dealdone" untuk jenis output yang disebut di nama indikator, disetujui leader.
  if (/dealdone/.test(nama)) {
    if(unified&&ind.unit==="%")return null;
    const jenis = d.outputTypes
      .filter((o) => nama.includes(o.toLowerCase()))
      .sort((a, b) => b.length - a.length)[0];
    if (!jenis) return null;
    const rows=d.todos.filter((t) => t.done && t.output_type?.toLowerCase() === jenis.toLowerCase()
      && t.approval === "disetujui" && t.done_at && dalam(wib(t.done_at), d.start, d.end));
    const n=unified?new Set(rows.map(t=>workLinkKey(t.work_url)).filter(Boolean)).size:rows.length;
    return { nilai: n, info: `${n} ${unified?"link pekerjaan unik":"to-do"} "${jenis}" selesai dan disetujui leader` };
  }

  // 6. Konten viral: IG >= 30K, TikTok >= 100K (Cindy, Mario, Zakki, Sulton, Bayu, Dewi)
  if(unified&&/winning content.*youtube/.test(nama)){
    const posts=kontenDinilai().filter(c=>c.platform==="youtube"&&c.pic_id===d.userId);
    if(!posts.length||posts.some(c=>c.viewsAvailable===false||!Number.isFinite(c.views)||c.views<0))return null;
    const n=posts.filter(c=>c.views>1000).length;
    return {nilai:n,info:`${n}/${posts.length} video YouTube PIC dengan views >1.000${ket}`};
  }
  if(unified&&/winning content|winning ads/.test(nama)&&/iklan|ads|youtube|marketing|ctr/.test(nama))return null;
  if (/konten viral|winning content/.test(nama) || unified && /konten grafis viral/.test(nama)) {
    const all = kontenDinilai();
    const cms = all.filter(c=>!unified || (d.socialScope === "video" ? c.format === "reels_video" && c.pic_id === d.userId : d.socialScope === "graphics" ? ["grafis","carousel"].includes(c.format??"") && c.pic_id === d.userId : !/grafis/.test(nama)||c.format==="grafis"||c.format==="carousel"));
    if(unified&&!cms.length)return null;
    const viral = unified ? socialWinning(all, cms) : cms.filter((c) => c.is_viral);
    if (viral === null) return null;
    return { nilai: viral.length, info: `${viral.length} dari ${cms.length} konten viral${ket}` };
  }

  // 7. Konten dengan ER ≥4% / Posting IG dengan ER ≥4% (Cindy, Mario, Dewi, Zakki)
  if (/er ≥4%|er >=4%|er ≥ 4%|er >= 4%/.test(nama) || unified && /engagement rate rata-rata/.test(nama)) {
    let cms = kontenDinilai();
    if (/posting ig|instagram/.test(nama) || unified && /\big\b/.test(nama)) {
      cms = cms.filter((c) => c.platform === "instagram");
    }
    if (unified) {
      // Shared account-wide Instagram pass-rate, including Zakki. PIC scope remains for winning and views.
      cms = cms.filter(c => c.platform === "instagram");
      const rate = engagementPassRate(cms);
      if (rate === null) return null;
      const passed = cms.filter(c => c.engagement_rate >= 4).length;
      return { nilai: ind.unit === "%" ? rate : passed, info: `${passed}/${cms.length} konten IG ER ≥4% (${rate}%)${ket}` };
    }
    const passed = cms.filter((c) => c.engagement_rate >= 4);
    return { nilai: unified&&ind.unit==="%"?bulat(passed.length/cms.length*100):passed.length, info: `${passed.length} dari ${cms.length} konten memiliki ER ≥ 4%${ket}` };
  }

  // 8. Visual impact (save + share ≥30) (Zakki)
  if (/visual impact|save \+ share/.test(nama)) {
    const cms = kontenDinilai().filter(c => !unified || d.socialScope !== "graphics" || (["grafis","carousel"].includes(c.format??"") && c.pic_id === d.userId));
    if(unified&&!cms.length)return null;
    const passed = cms.filter((c) => (c.saves + c.shares) >= 30);
    return { nilai: passed.length, info: `${passed.length} konten dengan save + share ≥ 30${ket}` };
  }

  // 9. Hook retention 3 detik ≥30% (Cindy)
  if (/hook retention/.test(nama)) {
    const cms = kontenDinilai().filter(c=>!unified||c.format==="reels_video");
    const measured=cms.filter(c=>c.retention_rate_3s!==null&&Number.isFinite(c.retention_rate_3s));
    if(unified&&!measured.length)return null;
    const passed = measured.filter((c) => c.retention_rate_3s! >= 30);
    return { nilai: passed.length, info: `${passed.length} video dengan hook 3s ≥ 30%${unified?` · ${measured.length}/${cms.length} video terukur`:""}${ket}` };
  }

  // 10. Likes TikTok (Mario): jumlah likes pada video yang masuk rentang KPI.
  // Tetap memberi usulan meski indikator lama bertanda manual; pemilik yang memvalidasi.
  if (likesTikTok) {
    const cms = kontenDinilai().filter((c) => c.platform === "tiktok");
    if (!cms.length) return null;
    const likes = cms.reduce((sum, c) => sum + c.likes, 0);
    return { nilai: likes, info: `${likes} likes dari ${cms.length} video TikTok${ket}` };
  }

  // 11. Pertumbuhan follower: KPI hanya memakai Instagram.
  if (/pertumbuhan follower/.test(nama)) {
    if (/tiktok/.test(nama)) return null;
    const fms = (d.followers ?? []).filter((f) => f.platform === "instagram" && dalam(f.recorded_date, d.start, d.end));
    if(unified&&(!fms.length||fms.some(f=>f.net_growth===null||!Number.isFinite(f.net_growth))))return null;
    const net = fms.reduce((sum, f) => sum + (f.net_growth??0), 0);
    return { nilai: net, info: `Pertumbuhan bersih +${net} follower di periode ini` };
  }

  // 12. Avg views: BLUEPRINT dan seed menetapkan target 100% = benchmark 17k.
  // Jangan memasukkan jumlah views mentah ke indikator persen.
  if (/avg views|rata-rata views/.test(nama)) {
    const cms = kontenDinilai().filter(c => !unified || d.socialScope !== "video" || (c.format === "reels_video" && c.pic_id === d.userId));
    const avg = (platform: string) => {
      const posts = cms.filter(c => c.platform === platform);
      if (!posts.length || posts.some(c => c.viewsAvailable === false || !Number.isFinite(c.views) || c.views < 0)) return null;
      return posts.reduce((sum, c) => sum + c.views, 0) / posts.length;
    };
    const ig = /\b(?:instagram|ig)\b/.test(nama);
    const tt = /\btiktok\b/.test(nama);
    // Hanya konversi benchmark yang eksplisit; konfigurasi persen lain tidak ditebak.
    if (ind.unit === "%") {
      if (!/(?:≥|>=)\s*17\s*k\b/.test(nama)) return null;
      if (ig && tt) {
        if (!/\big\s*60\s*%/.test(nama) || !/tiktok\s*40\s*%/.test(nama)) return null;
        const a = avg("instagram"), b = avg("tiktok");
        if (a === null || b === null) return null;
        const nilai = bulat((a * 0.6 + b * 0.4) / 17000 * 100);
        return { nilai, info: `IG rata-rata ${Math.round(a)} views (60%); TikTok ${Math.round(b)} views (40%); capaian ${nilai}% dari benchmark 17.000 views${ket}` };
      }
      if (!ig && !tt) return null;
      const a = avg(ig ? "instagram" : "tiktok");
      if (a === null) return null;
      const nilai = bulat(a / 17000 * 100);
      return { nilai, info: `Rata-rata ${Math.round(a)} views; capaian ${nilai}% dari benchmark 17.000 views${ket}` };
    }
    if (ig && tt) return null; // bobot gabungan tidak boleh ditebak untuk satuan angka
    const posts = cms.filter(c => ig ? c.platform === "instagram" : tt ? c.platform === "tiktok" : true);
    if (!posts.length || posts.some(c => c.viewsAvailable === false || !Number.isFinite(c.views) || c.views < 0)) return null;
    const value = Math.round(posts.reduce((sum, c) => sum + c.views, 0) / posts.length);
    return { nilai: value, info: `Rata-rata ${value} views dari ${posts.length} konten${ket}` };
  }

  return null;
}
