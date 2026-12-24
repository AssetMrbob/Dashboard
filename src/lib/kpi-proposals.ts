import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContentMetrics,FollowerMetric,KpiIndicator,Period,Profile } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { usulanOtomatis,type Usulan,type ContentItemMetric } from "@/lib/kpi-otomatis";
import { erPostingan,resolveLinkedPosts,type CalendarPublication,type SocialPost } from "@/lib/social-posts";
import { rentangKonten } from "@/lib/periode-konten";
import { bolehHitungKonten,wajibLinkKalender } from "@/lib/kpi-kalender";
import { buildKpiTimeline,type TimelinePoint } from "@/lib/kpi-preview-timeline";
import { todayWib } from "@/lib/date";
import { videoRetention } from "@/lib/video-retention";
import { loadLinkedRollups } from "@/lib/kpi-linked-rollup-server";
import { loadFreshAdProposals } from "@/lib/kpi-fresh-ads-server";
import { linkedRollupKind } from "@/lib/kpi-linked-rollup";
import { usesLinkedKpi } from "@/lib/linked-kpi-rules";
import { loadCampaignProposals } from "@/lib/kpi-campaign-server";
import { isCampaignKpi } from "@/lib/kpi-campaign";
import { muatYoutubeKpiVideos } from "@/lib/integrasi/sumber";
import { youtubeVideoId } from "@/lib/youtube-kpi";
import { loadProductionTodos } from "@/lib/kpi-todo-production-server";
import { pakaiLikesAkun } from "@/lib/likes-tiktok";
import { persistStaleChecks } from "@/lib/kpi-stale-server";

type CalendarRow=CalendarPublication & NonNullable<import("@/lib/kpi-otomatis").Data["calendar"]>[number];
const calendarFields="id,title,platform,format,pic_id,publish_at,post_url,created_by,script_status,script_acc_at,content_status,thumbnail_status,published_at,is_idea";
/** All calendar identities, including planned dates outside the measurement window. */
async function allCalendarPublications(supabase:SupabaseClient){
  const data:CalendarRow[]=[];
  for(let offset=0;;offset+=500){
    const r=await supabase.from("content_items").select(calendarFields).order("id").range(offset,offset+499).returns<CalendarRow[]>();
    if(r.error)return {data:[],error:r.error};
    data.push(...(r.data??[]));if(!r.data||r.data.length<500)break;
  }
  return {data,error:null};
}
/** Read-only shared proposals used by Scorecard and staff dashboard. */
export async function loadKpiProposals(supabase:SupabaseClient,user:Profile,period:Period|null|undefined,indicators:KpiIndicator[],includeTimeline=true){
  // Angka usulan otomatis dari To-do, Project, Laporan Harian, dan Performa Konten.
  const usulan: Record<string, Usulan> = {};
  let timeline: TimelinePoint[] = [];
  if (period && (wajibLinkKalender(period.start_date)?indicators.length>0:(indicators ?? []).some((i) => i.source === "otomatis" || i.source === "semi_otomatis" || /penambahan likes tiktok/i.test(i.name)))) {
    const rk = rentangKonten(period.start_date, period.end_date); // konten digeser 7 hari
    const [t, pr, lp, ot, ci, cm, fm, qc, sp, inbox] = await Promise.all([
      supabase.from("todos").select("title,done,done_at,deadline,date,output_type,category,is_idea,approval,work_url")
        .eq("user_id", user.id)
        .or(`and(date.gte.${period.start_date},date.lte.${period.end_date}),and(done_at.gte.${period.start_date}T00:00:00+07:00,done_at.lte.${period.end_date}T23:59:59+07:00)`)
        .limit(5000),
      supabase.from("projects").select("id,title,status,deadline,completed_at,archived").eq("user_id", user.id).limit(2000),
      supabase.from("daily_reports").select("date,submitted_at,todo_summary").eq("user_id", user.id).gte("date", period.start_date).lte("date", period.end_date),
      user.team_id ? supabase.from("output_types").select("name").eq("team_id", user.team_id) : Promise.resolve({ data: [], error: null }),
      wajibLinkKalender(period.start_date) ? allCalendarPublications(supabase) : supabase.from("content_items").select(calendarFields)
        .gte("publish_at", `${rk.start}T00:00:00+07:00`)
        .lte("publish_at", `${rk.end}T23:59:59+07:00`).returns<CalendarRow[]>(),
      supabase.from("content_metrics").select("*"),
      supabase.from("follower_metrics").select("*").gte("recorded_date", period.start_date).lte("recorded_date", period.end_date),
      supabase.from("qc_items").select("id,title,jenis,acc_at").eq("creator_id", user.id)
        .gte("acc_at", `${period.start_date}T00:00:00+07:00`)
        .lte("acc_at", `${period.end_date}T23:59:59+07:00`).limit(2000),
      // Postingan Metricool di rentang konten (untuk yang belum ada di kalender & tanda dikecualikan).
      supabase.from("social_posts").select("*")
        .gte("published_at", `${rk.start}T00:00:00+07:00`)
        .lte("published_at", `${rk.end}T23:59:59+07:00`).limit(2000),
      indicators?.some((i) => /maintenance akun/i.test(i.name))
        ? supabase.from("social_inbox").select("kind,received_at,reply_status,replied_at")
          .eq("platform", "instagram")
          .gte("received_at", `${period.start_date}T00:00:00+07:00`)
          .lte("received_at", `${period.end_date}T23:59:59+07:00`).limit(5000)
        : Promise.resolve({ data: [], error: null }),
    ]);
    cekError(t.error, "to-do"); cekError(pr.error, "project"); cekError(lp.error, "laporan"); cekError(ot.error, "jenis output"); cekError(qc.error, "QC");
    cekError(ci.error, "kalender konten"); cekError(cm.error, "metrik konten"); cekError(fm.error, "metrik follower"); cekError(sp.error, "performa konten");
    if (inbox.error && !["PGRST205", "42P01"].includes(inbox.error.code)) cekError(inbox.error, "inbox sosmed");
    
    type SpMini = { content_item_id: string | null; platform: string; kind: string; published_at: string; views: number; reach: number; likes: number;
      comments: number; shares: number; saves: number; engagement_rate: number; engagement_rate_reach: number; is_viral: boolean; kecualikan_kpi: boolean; fetched_at: string };
    const spRows = (sp.data ?? []) as SpMini[];
    // Konten kalender yang postingannya dikecualikan dari KPI (mis. video iklan).
    const dikecualikan = new Set(spRows.filter((p) => p.kecualikan_kpi && p.content_item_id).map((p) => p.content_item_id!));
    const cmMap = new Map(((cm.data ?? []) as ContentMetrics[]).map((m) => [m.content_item_id, m]));
    let contentMetrics: (ContentItemMetric & {observedAt:string|null})[] = (ci.data ?? [])
      .filter((item: { post_url: string | null }) => bolehHitungKonten(period.start_date, item.post_url))
      .map((item: { id: string; platform: string; format: string | null; pic_id: string | null; publish_at: string | null; post_url: string | null }) => {
      const m = cmMap.get(item.id);
      return {
        platform: item.platform,
        format: item.format,
        pic_id: item.pic_id,
        publish_at: item.publish_at,
        observedAt: m?.fetched_at ?? null,
        views: Number(m?.views ?? 0),
        viewsAvailable: m?.views != null && Number.isFinite(Number(m.views)) && Number(m.views) >= 0,
        reach: Number(m?.reach ?? 0),
        likes: Number(m?.likes ?? 0),
        comments: Number(m?.comments ?? 0),
        shares: Number(m?.shares ?? 0),
        saves: Number(m?.saves ?? 0),
        watch_time_seconds: Number(m?.watch_time_seconds ?? 0),
        retention_rate_3s: Number(m?.retention_rate_3s ?? 0),
        engagement_rate: Number(m?.engagement_rate ?? 0),
        is_viral: Boolean(m?.is_viral ?? false),
        kecualikan_kpi: dikecualikan.has(item.id),
      };
    });

    // Postingan Metricool yang belum ada di Kalender Konten (yang sudah ada terhitung lewat content_metrics).
    for (const p of spRows.filter((x) => !x.content_item_id && !wajibLinkKalender(period.start_date))) {
      contentMetrics.push({
        platform: p.platform,
        format: p.kind === "feed" ? "carousel" : "reels_video",
        pic_id: null,
        publish_at: p.published_at,
        observedAt: p.fetched_at ?? null,
        views: Number(p.views), viewsAvailable: p.views != null && Number.isFinite(Number(p.views)) && Number(p.views) >= 0, reach: Number(p.reach), likes: Number(p.likes),
        comments: Number(p.comments), shares: Number(p.shares), saves: Number(p.saves),
        watch_time_seconds: 0, retention_rate_3s: 0,
        engagement_rate: erPostingan(p), is_viral: Boolean(p.is_viral),
        kecualikan_kpi: Boolean(p.kecualikan_kpi),
      });
    }

    if(wajibLinkKalender(period.start_date)){
      const linked=resolveLinkedPosts((ci.data??[]) as CalendarRow[],(sp.data??[]) as SocialPost[]);
      contentMetrics=[...linked.values()].map(({item,post})=>{
        const v=videoRetention(item.format==="reels_video",post.platform==="instagram",{watchSeconds:post.avg_watch_seconds,skipRate:post.skip_rate});
        return {judul:item.title??post.caption,url:post.post_url,platform:post.platform,format:item.format,pic_id:item.pic_id,publish_at:post.published_at,observedAt:post.fetched_at,views:Number(post.views),viewsAvailable:post.views!=null&&Number.isFinite(Number(post.views))&&Number(post.views)>=0,reach:Number(post.reach),likes:Number(post.likes),comments:Number(post.comments),shares:Number(post.shares),saves:Number(post.saves),watch_time_seconds:v.watchSeconds??0,retention_rate_3s:v.hookRate,engagement_rate:erPostingan(post),engagementAvailable:post.reach>0 ? post.engagement_rate_reach!=null&&Number.isFinite(Number(post.engagement_rate_reach)) : post.engagement_rate!=null&&Number.isFinite(Number(post.engagement_rate)),is_viral:Boolean(post.is_viral),kecualikan_kpi:Boolean(post.kecualikan_kpi)};
      });
    }
    // YouTube is not present in the social_posts ingestion. Fetch only the credited
    // video IDs from the calendar, using actual YouTube publication time and cumulative views.
    if(wajibLinkKalender(period.start_date)&&indicators.some(i=>/winning content.*youtube/i.test(i.name))){
      const mine=(ci.data??[]).filter(c=>c.platform==="youtube"&&c.pic_id===user.id&&c.post_url&&c.publish_at&&todayWib(new Date(c.publish_at))>=rk.start&&todayWib(new Date(c.publish_at))<=rk.end);
      const links=new Map<string,typeof mine[number]>();
      for(const c of mine){const id=youtubeVideoId(c.post_url);if(id)links.set(id,c);}
      if(links.size&&links.size===mine.length){
        const yt=await muatYoutubeKpiVideos([...links.keys()].sort());
        if(yt.ok&&yt.data.length===links.size){
          contentMetrics=contentMetrics.filter(c=>c.platform!=="youtube");
          for(const v of yt.data)contentMetrics.push({judul:links.get(v.id)?.title??null,url:links.get(v.id)?.post_url??null,platform:"youtube",format:links.get(v.id)?.format??null,pic_id:user.id,publish_at:v.publishedAt,observedAt:yt.diambil,views:v.views,viewsAvailable:true,reach:0,likes:0,comments:0,shares:0,saves:0,watch_time_seconds:0,retention_rate_3s:null,engagement_rate:0,engagementAvailable:false,is_viral:false});
        }
      }
    }
    const req=wajibLinkKalender(period.start_date)&&indicators.some(i=>/request selesai ontime|video rombongan dealdone/i.test(i.name))?await supabase.from("marketing_requests").select("id,title,result_url,request_type,status,review_status,requested_deadline,completed_at").eq("pic_id",user.id).gte("requested_deadline",period.start_date).lte("requested_deadline",period.end_date):null;
    // Titik dasar likes akun TikTok: catatan otomatis terakhir sebelum periode mulai.
    const likesDasar=pakaiLikesAkun(period.start_date)&&indicators.some(i=>/penambahan likes tiktok/i.test(i.name))
      ?await supabase.from("follower_metrics").select("platform,recorded_date,likes_count,sumber").eq("platform","tiktok").eq("sumber","api").not("likes_count","is",null).lt("recorded_date",period.start_date).order("recorded_date",{ascending:false}).limit(1):null;
    if(likesDasar)cekError(likesDasar.error,"likes akun TikTok");
    const productionTodos=wajibLinkKalender(period.start_date)&&period.status!=="arsip"&&indicators.some(i=>/dealdone/i.test(i.name))?await loadProductionTodos(supabase,period.id,user.id):undefined;
    const data = {
      productionTodos,
      requests:req&&!req.error?req.data??[]:undefined,
      userId:user.id,
      socialScope: user.role === "member" && indicators.some(i=>/konten grafis dealdone/i.test(i.name)) ? "graphics" as const : user.role === "member" && indicators.some(i=>/video ig dealdone/i.test(i.name)) ? "video" as const : undefined,
      calendar:wajibLinkKalender(period.start_date)?ci.data??[]:undefined,
      start: period.start_date, end: period.end_date,
      todos: t.data ?? [], projects: pr.data ?? [],
      laporan: (lp.data ?? []).map((x: { date: string; submitted_at: string | null; todo_summary: unknown }) => ({ date: x.date, submitted_at: x.submitted_at, jumlah: Array.isArray(x.todo_summary) ? x.todo_summary.length : 0 })),
      laporanTanggal: (lp.data ?? []).map((x: { date: string }) => x.date),
      outputTypes: (ot.data ?? []).map((x: { name: string }) => x.name),
      contentMetrics,
      qcItems: (qc.data ?? []) as { id: string; title: string; jenis: "no_revisi" | "minor" | "major" | null; acc_at: string | null }[],
      followers: ((fm.data ?? []) as FollowerMetric[]).filter(f=>!wajibLinkKalender(period.start_date)||f.sumber==="api").map((f) => ({
        platform: f.platform,
        net_growth: f.net_growth==null?null:Number(f.net_growth),
        followers_count: Number(f.followers_count ?? 0),
        recorded_date: f.recorded_date,
        catatan: f.catatan ?? null,
      })),
      likesAkun: [...(likesDasar?.data ?? []), ...((fm.data ?? []) as FollowerMetric[]).filter((f) => f.platform === "tiktok" && f.sumber === "api")]
        .map((f) => ({ platform: f.platform as string, recorded_date: f.recorded_date as string, likes_count: f.likes_count == null ? null : Number(f.likes_count) })),
      storyDays: ((fm.data ?? []) as FollowerMetric[]).filter((f) => f.platform === "instagram")
        .map((f) => ({ recorded_date: f.recorded_date, stories_count: f.stories_count ?? null })),
      inboxItems: inbox.error ? [] : (inbox.data ?? []) as { kind: "comment" | "dm"; received_at: string; reply_status: "pending" | "replied"; replied_at: string | null }[],
    };
    for (const i of indicators ?? []) {
      const u = usulanOtomatis(i, data);
      if (u) usulan[i.id] = u;
    }
    if(includeTimeline)timeline = buildKpiTimeline(indicators ?? [], data, contentMetrics, todayWib());
  }


  if(period&&usesLinkedKpi(period.start_date)&&period.status!=="arsip"){
    // A missing linked source must not silently fall back to an unrelated legacy formula.
    for(const i of indicators)if(linkedRollupKind(i.name,user.role)||isCampaignKpi(i.name))delete usulan[i.id];
    Object.assign(usulan,await loadLinkedRollups(supabase,user,period,indicators),await loadFreshAdProposals(supabase,user,period,indicators),await loadCampaignProposals(supabase,user,period,indicators));
  }
  const staleIds=await persistStaleChecks(supabase,user,period,indicators,usulan);
  return {usulan,timeline,staleIds};
}
