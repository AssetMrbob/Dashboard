import { getMe } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { loadTikTokPreview } from "@/lib/tiktok-discovery-preview";
import { Radar, ExternalLink } from "lucide-react";
import "@/components/spv3/theme.css";

export const metadata={title:"Trend Radar — Preview",robots:{index:false,follow:false}};
export default async function TrendRadarPage({searchParams}:{searchParams:Promise<{tema?:string}>}){
  const {profile,team}=await getMe();
  if(profile.role!=="super_admin")redirect("/");
  const sp=await searchParams;
  const result=await loadTikTokPreview();
  const snapshot=result.ok?result.snapshot:null;
  return <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/preview-dashboard/trend-radar" initialTheme={sp.tema==="gelap"?"dark":"light"}>
    <div className="min-w-0 space-y-3 pb-3">
      <PageHeader title="Trend Radar" indicator={<PreviewIndicator>PRATINJAU</PreviewIndicator>}/>
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-[var(--s3-muted)]"><span>TikTok Discovery · Indonesia · 1 hari</span><span>{snapshot?new Date(snapshot.scannedAt).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})+" WIB":"Belum ada sampel"}</span></div>
      <div className="s3-surface grid grid-cols-3 divide-x divide-[var(--s3-border)] p-3">
        {[{label:"Hashtag",value:snapshot?.hashtags.length},{label:"Video unik",value:snapshot?.videos.length},{label:"Tren terpilih",value:undefined}].map(m=><div key={m.label} className="min-w-0 px-1 text-center"><p className="text-[12px] text-[var(--s3-muted)]">{m.label}</p><strong className="s3-tnum text-[26px] font-semibold text-[var(--s3-action-text)]">{m.value??"—"}</strong></div>)}
      </div>
      {!result.ok&&<div className="s3-surface flex flex-col items-center gap-2 p-6 text-center"><Radar className="size-9 text-[var(--s3-action-text)]"/><h2 className="text-[16px] font-semibold">Menunggu koneksi TikTok</h2><p className="text-[13px] text-[var(--s3-muted)]">{result.message}</p><a href="https://business-api.tiktok.com/portal/" target="_blank" rel="noopener noreferrer" className="s3-focus text-[13px] font-medium text-[var(--s3-action-text)]">TikTok Developer Portal <ExternalLink className="inline size-3"/></a></div>}
      {snapshot&&<><div className="px-1 text-[12px] text-[var(--s3-muted)]">Sampel data asli · bukan kesimpulan tren atau hasil AI</div>{snapshot.warnings.map(w=><p key={w} className="text-[12px] text-[var(--s3-warn)]">{w}</p>)}
      {snapshot.selectedHashtags.map(h=>{const videos=snapshot.videos.filter(v=>v.hashtagIds.includes(h.hashtagId));return <details key={h.hashtagId} className="s3-surface min-w-0 p-3"><summary className="s3-focus cursor-pointer text-[14px] font-semibold break-words">#{h.name} <span className="ml-2 text-[12px] font-normal text-[var(--s3-muted)]">{videos.length} video sampel</span></summary><div className="mt-3 space-y-2">{videos.map((v,i)=><a key={v.videoId} href={v.url} target="_blank" rel="noopener noreferrer" className="s3-nested flex items-center justify-between p-3 text-[13px] text-[var(--s3-action-text)]">Video referensi {i+1}<ExternalLink className="size-4"/></a>)}{!videos.length&&<p className="text-[12px] text-[var(--s3-muted)]">Tidak ada video valid yang dikembalikan.</p>}</div></details>})}</>}
      <details className="s3-surface p-3 text-[12px] text-[var(--s3-muted)]"><summary className="cursor-pointer font-medium">Status integrasi</summary><p className="mt-2">Web Search lama dihentikan. Probe hanya dijalankan manual setelah approval. Jadwal cloud 07.00 WIB belum aktif. AI belum digunakan sampai kualitas sampel dan izin pemrosesan data terverifikasi. Discovery berbasis hashtag, bukan FYP langsung. Tidak ada sound atau evergreen yang dipaksakan menjadi tren.</p></details>
    </div>
  </AppShell>;
}
