import { ketepatanWaktu } from "@/lib/skor";
import { hitungNilaiRevisi, labelNilaiRevisi, tallyDariItems, type QcItem } from "@/lib/qc";
import { rentangKonten } from "@/lib/periode-konten";
import { formatDate } from "@/lib/date";
import { pertumbuhanPerCatatan } from "@/lib/pertumbuhan-follower";
import { workLinkKey } from "@/lib/work-link";
import { socialWinning, engagementPassRate } from "@/lib/linked-kpi-rules";
import type { Bukti } from "@/lib/kpi-bukti";
import { pakaiLikesAkun, penambahanLikes, type CatatanLikes } from "@/lib/likes-tiktok";
import { productionBucket,todoProductionProposal,type ProductionTodo,type RombonganRequest } from "@/lib/kpi-todo-production";

/**
 * Angka usulan otomatis untuk indikator KPI, dari data To-do, Project, Laporan Harian,
 * dan Performa Konten (Views, ER, Viral, Hook Retention, Follower).
 * Angka ini USULAN: pemilik mengajukan, leader memvalidasi.
 */
export type Usulan = { nilai: number; info: string; bukti?: Bukti[] };

type Indikator = { id: string; name: string; source: string; unit?: string };
type TodoMini = {
  done: boolean; done_at: string | null; deadline: string | null; date: string;
  output_type: string | null; category: string | null; is_idea: boolean; approval: string; work_url?:string|null; title?: string;
};
type ProjectMini = { status: string; deadline: string | null; completed_at: string | null; archived: boolean; id?: string; title?: string };

export type ContentItemMetric = {
  /** Judul dan link postingan, dipakai sebagai bukti di detail KPI. */
  judul?: string | null;
  url?: string | null;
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
  catatan?: string | null;
};

export type Data = {
  start: string; end: string; // periode, YYYY-MM-DD
  todos: TodoMini[];
  projects: ProjectMini[];
  requests?: RombonganRequest[];
  productionTodos?: ProductionTodo[];
  laporanTanggal: string[];
  /** Rincian laporan harian untuk bukti; nilai tetap dari laporanTanggal. */
  laporan?: { date: string; submitted_at: string | null; jumlah: number }[];
  outputTypes: string[];
  contentMetrics?: ContentItemMetric[];
  calendar?: {id:string;platform:string;format:string|null;pic_id:string|null;created_by:string|null;script_status:string;script_acc_at:string|null;content_status:string|null;thumbnail_status:string|null;publish_at:string|null;published_at:string|null;is_idea:boolean;title?:string;post_url?:string|null}[];
  userId?:string;
  /** Scope individual production analytics without changing the team baseline. */
  socialScope?: "graphics" | "video";
  followers?: FollowerMini[];
  /** Total likes akun TikTok, termasuk satu catatan terakhir sebelum periode (titik dasar). */
  likesAkun?: CatatanLikes[];
  /** Karya QC milik anggota yang di-ACC leader (lapis 1). Difilter per periode di sini. */
  qcItems?: (Pick<QcItem, "jenis" | "acc_at"> & { id?: string; title?: string; url?: string | null })[];
  storyDays?: { recorded_date: string; stories_count: number | null }[];
  inboxItems?: { kind: "comment" | "dm"; received_at: string; reply_status: "pending" | "replied"; replied_at: string | null }[];
};

const wib = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const dalam = (d: string, a: string, b: string) => d >= a && d <= b;
const bulat = (n: number) => Math.round(n * 10) / 10;
const angka = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
const JENIS_QC = { no_revisi: "Tanpa revisi", minor: "Revisi minor", major: "Revisi major" } as const;
const namaPlatform = (p: string) => ({ instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" })[p] ?? p;
const buktiKonten = (cms: ContentItemMetric[], ket: (c: ContentItemMetric) => string, lolos: (c: ContentItemMetric) => boolean = () => true): Bukti[] =>
  cms.map((c) => ({
    judul: c.judul?.trim() || `Konten ${namaPlatform(c.platform)}`, url: c.url, tanggal: c.publish_at ? wib(c.publish_at) : null,
    ket: `${namaPlatform(c.platform)} · ${ket(c)}`, dihitung: lolos(c),
  }));
const REQUEST_OUTPUT = new Set(["konten request", "naskah request"]);
/** To-do request: jenis output request, atau kategori Request dengan jenis output lain. */
const todoRequest = (t: TodoMini) => {
  const output = (t.output_type ?? "").trim().toLowerCase();
  return t.approval !== "ditolak" && !!output && (REQUEST_OUTPUT.has(output) || (t.category ?? "").trim().toLowerCase() === "request");
};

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
    return { nilai, info: `Upload ${upload}/${hari.length} hari; ≥15 story ${story}/${hari.length} hari; komentar dibalas ${balasKomentar}/${komentar.length}; DM ≤24 jam ${dmCepat}/${dm.length}. Usulan perlu validasi leader.`, bukti: [
      ...hari.map((x) => ({ judul: `Aktivitas ${formatDate(x.recorded_date)}`, tanggal: x.recorded_date, ket: `${x.stories_count ?? 0} story · ${tanggalUpload.has(x.recorded_date) ? "ada upload" : "tidak ada upload"}`, dihitung: (x.stories_count ?? 0) >= 15 && tanggalUpload.has(x.recorded_date) })),
      ...inbox.map((x) => ({ judul: x.kind === "comment" ? "Komentar" : "DM", tanggal: wib(x.received_at), ket: x.reply_status !== "replied" ? "Belum dibalas" : x.replied_at ? `Dibalas ${formatDate(wib(x.replied_at))}` : "Sudah dibalas", dihitung: x.kind === "comment" ? x.reply_status === "replied" : !!x.replied_at && Date.parse(x.replied_at) - Date.parse(x.received_at) <= 86400000 })),
    ] };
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
      bukti: ada.map((q) => ({ judul: q.title ?? "Karya QC", url: q.id ? `/preview-dashboard/qc-v3?item=${q.id}` : q.url, tanggal: wib(q.acc_at!), ket: q.jenis ? JENIS_QC[q.jenis] : "Jenis revisi belum tercatat", dihitung: q.jenis !== null })),
    };
  }

  // 1. Laporan harian: jumlah hari kirim laporan di periode.
  if (/daily report|report harian|laporan harian/.test(nama)) {
    const hari = new Set(d.laporanTanggal.filter((t) => dalam(t, d.start, d.end)));
    return { nilai: hari.size, info: `${hari.size} hari kirim laporan di periode ini`, bukti: [...hari].map((t) => {
      const r = d.laporan?.find((x) => x.date === t);
      return { judul: `Laporan ${formatDate(t)}`, url: `/preview-dashboard/todo-v3?d=${t}${d.userId ? `&u=${d.userId}` : ""}`, tanggal: t, ket: r ? `${r.submitted_at ? `Terkirim ${new Date(r.submitted_at).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} WIB · ` : ""}${r.jumlah} to-do` : "Terkirim", dihitung: true };
    }) };
  }

  // 2. Ketepatan project: rata-rata nilai Intime 1 / Ontime 0,5 / Overtime 0, dalam persen.
  if (/kedisiplinan project|penyelesaian project/.test(nama)) {
    const selesai = d.projects.filter((p) => !p.archived && p.status === "selesai" && p.deadline && p.completed_at
      && dalam(wib(p.completed_at), d.start, d.end));
    if (!selesai.length) return null;
    const total = selesai.reduce((s, p) => s + ketepatanWaktu(p.deadline!, wib(p.completed_at!)), 0);
    return { nilai: bulat((total / selesai.length) * 100), info: `${selesai.length} project selesai di periode ini`, bukti: selesai.map((p) => {
      const n = ketepatanWaktu(p.deadline!, wib(p.completed_at!));
      return { judul: p.title ?? "Project", url: p.id ? `/preview-dashboard/project-v3?p=${p.id}` : null, tanggal: wib(p.completed_at!), ket: `Deadline ${formatDate(p.deadline!)} · ${n === 1 ? "Intime" : n > 0 ? "Ontime" : "Overtime"}`, dihitung: n > 0 };
    }) };
  }

  // 3. Request selesai ontime: to-do kategori Request yang jatuh tempo di periode.
  if (/request selesai ontime/.test(nama)) {
    if (unified) {
      if (!d.requests) return null;
      const due = d.requests.filter((r) => r.review_status === "disetujui" && r.requested_deadline && dalam(r.requested_deadline, d.start, d.end));
      const tepat = (r: RombonganRequest) => r.status === "selesai" && !!r.completed_at && wib(r.completed_at) <= r.requested_deadline!;
      // Keputusan owner 16 Des 2026: to-do request 100% dengan link valid dihitung selesai tepat waktu.
      // Karya yang sama dengan Request induk tidak dihitung dua kali.
      const induk = new Set(due.map((r) => workLinkKey(r.result_url)).filter(Boolean));
      const todos = d.todos.filter((t) => t.done && t.done_at && dalam(wib(t.done_at), d.start, d.end) && todoRequest(t));
      const sah = todos.filter((t) => { const k = workLinkKey(t.work_url); return !!k && !induk.has(k); });
      const total = due.length + sah.length;
      if (!total) return null;
      const ontime = due.filter(tepat).length + sah.length;
      return {
        nilai: bulat(ontime / total * 100), info: `${ontime}/${total} request selesai tepat waktu`,
        bukti: [
          ...due.map((r) => ({ judul: r.title ?? "Request", url: r.result_url || (r.id ? `/preview-dashboard/request-v3/${r.id}` : null), tanggal: r.completed_at ? wib(r.completed_at) : r.requested_deadline, ket: `Menu Request · deadline ${formatDate(r.requested_deadline!)} · ${tepat(r) ? "tepat waktu" : r.status === "selesai" ? "terlambat" : "belum selesai"}`, dihitung: tepat(r) })),
          ...todos.filter((t) => !induk.has(workLinkKey(t.work_url))).map((t) => ({ judul: t.title ?? "Request", url: t.work_url, tanggal: wib(t.done_at!), ket: workLinkKey(t.work_url) ? `To-do · ${t.output_type}` : "Belum dihitung: link karya kosong", dihitung: !!workLinkKey(t.work_url) })),
        ],
      };
    }
    const req = d.todos.filter((t) => (t.category ?? "").toLowerCase() === "request" && t.deadline && dalam(t.deadline, d.start, d.end));
    if (!req.length) return null;
    const ontime = req.filter((t) => t.done && t.done_at && wib(t.done_at) <= t.deadline!).length;
    return { nilai: bulat((ontime / req.length) * 100), info: `${ontime} dari ${req.length} request selesai tepat waktu` };
  }

  // 4. Ide / trend baru: to-do bertanda ide di periode.
  if (/^ide\b/.test(nama) && /trend/.test(nama)) {
    const ideas=d.todos.filter((t) => t.is_idea && dalam(t.date, d.start, d.end));
    const n=unified?new Set(ideas.map(t=>workLinkKey(t.work_url)).filter(Boolean)).size:ideas.length;
    return { nilai: n, info: `${n} to-do bertanda ide di periode ini`, bukti: ideas.map((t) => ({ judul: t.title ?? "Ide", url: t.work_url, tanggal: t.date, ket: unified && !workLinkKey(t.work_url) ? "Belum dihitung: link bukti kosong" : "Ide / trend baru", dihitung: !unified || !!workLinkKey(t.work_url) })) };
  }

  // All active-period dealdone output comes from To-do, not QC or Calendar.
  if(unified&&/dealdone/.test(nama)){
    const u=todoProductionProposal(nama,d.productionTodos,d.requests,d.start,d.end);
    const bucket=productionBucket(nama);
    return u&&{...u,bukti:(d.productionTodos??[]).filter(t=>t.bucket===bucket).map(t=>({judul:t.title,url:t.work_url,tanggal:t.completed_on,ket:t.output_type,dihitung:t.decision==="counted"||t.decision==="verified"}))};
  }
  // Calendar remains a source of publication and takedown information only.
  if(unified&&d.calendar){
    const periodRows=d.calendar.filter(c=>c.publish_at&&dalam(wib(c.publish_at),d.start,d.end));
    if(/konten takedown|tidak ada konten takedown/.test(nama)){
      const rows=periodRows.filter(c=>["published","takedown"].includes(c.content_status??""));
      if(!rows.length)return null;
      const n=rows.filter(c=>c.content_status==="takedown").length;
      return {nilai:ind.unit==="%"?bulat((rows.length-n)/rows.length*100):n,info:`${n} takedown dari ${rows.length} konten tayang di Kalender`,bukti:rows.map(c=>({judul:c.title??"Konten",url:c.post_url||`/preview-dashboard/scripts-v3/${c.id}`,tanggal:wib(c.publish_at!),ket:c.content_status==="takedown"?"Takedown":"Tayang",dihitung:ind.unit==="%"?c.content_status!=="takedown":c.content_status==="takedown"}))};
    }
    if(/pemenuhan target produksi konten/.test(nama)){
      if(!periodRows.length)return null;
      const n=periodRows.filter(c=>c.content_status==="published").length;
      return {nilai:bulat(n/periodRows.length*100),info:`${n}/${periodRows.length} konten terjadwal sudah published`,bukti:periodRows.map(c=>({judul:c.title??"Konten",url:c.post_url||`/preview-dashboard/scripts-v3/${c.id}`,tanggal:wib(c.publish_at!),ket:c.content_status==="published"?"Published":"Belum published",dihitung:c.content_status==="published"}))};
    }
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
    return {nilai:n,info:`${n}/${posts.length} video YouTube PIC dengan views >1.000${ket}`,bukti:buktiKonten(posts,c=>`${angka(c.views)} views`,c=>c.views>1000)};
  }
  if(unified&&/winning content|winning ads/.test(nama)&&/iklan|ads|youtube|marketing|ctr/.test(nama))return null;
  if (/konten viral|winning content/.test(nama) || unified && /konten grafis viral/.test(nama)) {
    const all = kontenDinilai();
    const cms = all.filter(c=>!unified || (d.socialScope === "video" ? c.format === "reels_video" && c.pic_id === d.userId : d.socialScope === "graphics" ? ["grafis","carousel"].includes(c.format??"") && c.pic_id === d.userId : !/grafis/.test(nama)||c.format==="grafis"||c.format==="carousel"));
    if(unified&&!cms.length)return null;
    const viral = unified ? socialWinning(all, cms) : cms.filter((c) => c.is_viral);
    if (viral === null) return null;
    return { nilai: viral.length, info: `${viral.length} dari ${cms.length} konten viral${ket}`, bukti: buktiKonten(cms, (c) => `${angka(c.views)} views`, (c) => (viral as ContentItemMetric[]).includes(c)) };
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
      return { nilai: ind.unit === "%" ? rate : passed, info: `${passed}/${cms.length} konten IG ER ≥4% (${rate}%)${ket}`, bukti: buktiKonten(cms, (c) => `ER ${angka(c.engagement_rate)}%`, (c) => c.engagement_rate >= 4) };
    }
    const passed = cms.filter((c) => c.engagement_rate >= 4);
    return { nilai: unified&&ind.unit==="%"?bulat(passed.length/cms.length*100):passed.length, info: `${passed.length} dari ${cms.length} konten memiliki ER ≥ 4%${ket}` };
  }

  // 8. Visual impact (save + share ≥30) (Zakki)
  if (/visual impact|save \+ share/.test(nama)) {
    const cms = kontenDinilai().filter(c => !unified || d.socialScope !== "graphics" || (["grafis","carousel"].includes(c.format??"") && c.pic_id === d.userId));
    if(unified&&!cms.length)return null;
    const passed = cms.filter((c) => (c.saves + c.shares) >= 30);
    return { nilai: passed.length, info: `${passed.length} konten dengan save + share ≥ 30${ket}`, bukti: buktiKonten(cms, (c) => `${angka(c.saves)} save + ${angka(c.shares)} share`, (c) => c.saves + c.shares >= 30) };
  }

  // 9. Hook retention 3 detik ≥30% (Cindy)
  if (/hook retention/.test(nama)) {
    const cms = kontenDinilai().filter(c=>!unified||c.format==="reels_video");
    const measured=cms.filter(c=>c.retention_rate_3s!==null&&Number.isFinite(c.retention_rate_3s));
    if(unified&&!measured.length)return null;
    const passed = measured.filter((c) => c.retention_rate_3s! >= 30);
    return { nilai: passed.length, info: `${passed.length} video dengan hook 3s ≥ 30%${unified?` · ${measured.length}/${cms.length} video terukur`:""}${ket}`, bukti: buktiKonten(measured, (c) => `Hook 3 detik ${angka(c.retention_rate_3s!)}%`, (c) => c.retention_rate_3s! >= 30) };
  }

  // 10. Likes TikTok (Mario): penambahan total likes akun, termasuk dari video lama
  // (keputusan owner 24 Des 2026). Likes per video tetap tampil sebagai rincian, tidak dijumlahkan.
  // Tetap memberi usulan meski indikator lama bertanda manual; pemilik yang memvalidasi.
  if (likesTikTok && pakaiLikesAkun(d.start)) {
    const p = penambahanLikes(d.likesAkun ?? [], d.start, d.end);
    if (!p) return null;
    const video = kontenDinilai().filter((c) => c.platform === "tiktok");
    return {
      nilai: p.nilai,
      info: `+${angka(p.nilai)} likes akun TikTok, semua video (${angka(p.dasar.total)} pada ${formatDate(p.dasar.tanggal)} menjadi ${angka(p.terakhir.total)} pada ${formatDate(p.terakhir.tanggal)})`,
      bukti: [
        ...p.titik.map((t, i) => {
          const selisih = t.total - (p.titik[i - 1] ?? p.dasar).total;
          return { judul: `Total likes akun ${formatDate(t.tanggal)}`, url: "/performa-clean?platform=tiktok", tanggal: t.tanggal, ket: `${selisih >= 0 ? "+" : ""}${angka(selisih)} · total ${angka(t.total)}`, dihitung: true };
        }),
        ...buktiKonten(video, (c) => `${angka(c.likes)} likes video, sudah termasuk total akun`, () => false),
      ],
    };
  }
  if (likesTikTok) {
    const cms = kontenDinilai().filter((c) => c.platform === "tiktok");
    if (!cms.length) return null;
    const likes = cms.reduce((sum, c) => sum + c.likes, 0);
    return { nilai: likes, info: `${likes} likes dari ${cms.length} video TikTok${ket}`, bukti: buktiKonten(cms, (c) => `${angka(c.likes)} likes`) };
  }

  // 11. Pertumbuhan follower: KPI hanya memakai Instagram.
  if (/pertumbuhan follower/.test(nama)) {
    if (/tiktok/.test(nama)) return null;
    // Masuk - keluar; hari yang belum dirilis Meta memakai selisih total sementara (lihat pertumbuhan-follower.ts).
    const fms = pertumbuhanPerCatatan(d.followers ?? [], "instagram").filter((x) => dalam(x.row.recorded_date, d.start, d.end));
    if(unified&&(!fms.length||fms.some(x=>x.net===null)))return null;
    const net = fms.reduce((sum, x) => sum + (x.net??0), 0);
    return { nilai: net, info: `Pertumbuhan bersih +${net} follower di periode ini`, bukti: fms.map(({ row: f, net: n, perkiraan }) => ({ judul: `Follower Instagram ${formatDate(f.recorded_date)}`, url: "/performa-clean?platform=instagram", tanggal: f.recorded_date, ket: `${(n ?? 0) >= 0 ? "+" : ""}${angka(n ?? 0)}${perkiraan ? " (sementara, dari selisih total)" : ""} · total ${angka(f.followers_count)}`, dihitung: true })) };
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
        return { nilai, bukti: buktiKonten(cms.filter((c) => c.platform === "instagram" || c.platform === "tiktok"), (c) => `${angka(c.views)} views`), info: `IG rata-rata ${Math.round(a)} views (60%); TikTok ${Math.round(b)} views (40%); capaian ${nilai}% dari benchmark 17.000 views${ket}` };
      }
      if (!ig && !tt) return null;
      const a = avg(ig ? "instagram" : "tiktok");
      if (a === null) return null;
      const nilai = bulat(a / 17000 * 100);
      return { nilai, bukti: buktiKonten(cms.filter((c) => c.platform === (ig ? "instagram" : "tiktok")), (c) => `${angka(c.views)} views`), info: `Rata-rata ${Math.round(a)} views; capaian ${nilai}% dari benchmark 17.000 views${ket}` };
    }
    if (ig && tt) return null; // bobot gabungan tidak boleh ditebak untuk satuan angka
    const posts = cms.filter(c => ig ? c.platform === "instagram" : tt ? c.platform === "tiktok" : true);
    if (!posts.length || posts.some(c => c.viewsAvailable === false || !Number.isFinite(c.views) || c.views < 0)) return null;
    const value = Math.round(posts.reduce((sum, c) => sum + c.views, 0) / posts.length);
    return { nilai: value, bukti: buktiKonten(posts, (c) => `${angka(c.views)} views`), info: `Rata-rata ${value} views dari ${posts.length} konten${ket}` };
  }

  return null;
}
