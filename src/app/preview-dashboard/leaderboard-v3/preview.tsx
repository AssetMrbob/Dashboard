"use client";

import { useTransition, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Crown, Trophy, ChevronRight, UserRound } from "lucide-react";
import type { BarisPeringkat } from "@/lib/leaderboard";
import { Avatar } from "@/components/ui/avatar";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";

export type RankingMember=BarisPeringkat&{avatar:string|null;self:boolean;linkable:boolean};
const fmt=new Intl.NumberFormat("id-ID",{maximumFractionDigits:1});
const PODIUM=[
  {rank:2,height:100,color:"bg-[var(--s3-brand-3)] text-[var(--s3-text)]"},
  {rank:1,height:138,color:"bg-[var(--s3-action)] text-[var(--s3-on-action)]"},
  {rank:3,height:68,color:"bg-[var(--s3-nested)] text-[var(--s3-text)]"},
] as const;

/** Baris bisa dibuka hanya bila pengguna berhak melihat detail KPI orang itu; selain itu tampil saja. */
function Cell({m,href,className,children}:{m:RankingMember;href:string;className:string;children:ReactNode}){
  return m.linkable?<Link href={href} className={className}>{children}</Link>:<div className={className.replace(/\bhover:\S+/g,"")}>{children}</div>;
}

export function LeaderboardPreview({rows,personal,scopeLabel,periodId,periods,selectedTeam,teams}:{rows:RankingMember[];personal:boolean;scopeLabel:string;periodId?:string;periods:{id:string;label:string}[];selectedTeam:string;teams:{id:string;name:string}[]}){
  const router=useRouter(),params=useSearchParams();
  const [pending,start]=useTransition();
  function navigate(key:string,value:string){
    const next=new URLSearchParams(params.toString());
    if(value==="all")next.delete(key);else next.set(key,value);
    if(document.documentElement.dataset.spv3==="dark")next.set("tema","gelap");else next.delete("tema");
    start(()=>router.push("/preview-dashboard/leaderboard-v3?"+next.toString()));
  }
  const href=(id:string)=>"/preview-dashboard/kpi-v3?u="+encodeURIComponent(id)+(periodId?"&p="+encodeURIComponent(periodId):"")+(params.get("tema")==="gelap"?"&tema=gelap":"");
  // Actual rank, not array index: all positive tied winners share their correct podium.
  const top=personal?[]:rows.filter(r=>r.skor>0&&r.peringkat<=3);
  const podiumIds=new Set(top.map(r=>r.id));
  const rest=rows.filter(r=>!podiumIds.has(r.id));
  const twoPanels=!personal;
  return <div className="min-w-0 space-y-3 pb-3">
    <PageHeader title="Leaderboard" date={scopeLabel} indicator={<PreviewIndicator>PRATINJAU</PreviewIndicator>} action={periodId?<Select value={periodId} onValueChange={v=>navigate("p",v)} disabled={pending}><SelectTrigger aria-label="Periode KPI" className="h-9 max-w-[min(320px,82vw)]"><SelectValue/></SelectTrigger><SelectContent>{periods.map(p=><SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent></Select>:undefined}/>
    {teams.length>0&&<Tabs value={selectedTeam} onValueChange={v=>navigate("tim",v)}><TabsList aria-label="Filter tim"><TabsTrigger value="all" disabled={pending}>Semua Tim</TabsTrigger>{teams.map(t=><TabsTrigger value={t.id} key={t.id} disabled={pending}>{t.name}</TabsTrigger>)}</TabsList></Tabs>}
    <div aria-busy={pending} className={"grid min-w-0 gap-3 items-stretch "+(twoPanels?"lg:grid-cols-[minmax(0,3fr)_minmax(290px,2fr)]":"")+(pending?" opacity-70":"")}>
      {!personal&&<section className="s3-surface flex min-w-0 flex-col p-3 sm:p-4">
        <header className="flex min-h-8 items-center border-b border-[var(--s3-border)] pb-2"><h2 className="text-[15px] font-semibold">Top Performers</h2></header>
        <div className="mx-auto grid w-full max-w-[760px] flex-1 grid-cols-3 items-end gap-2 pt-4 sm:gap-3">
          {PODIUM.map(({rank,height,color})=>{
            const group=top.filter(m=>m.peringkat===rank);
            return <div key={rank} className="flex min-w-0 flex-col items-stretch justify-end gap-2">
              <>
                <div className="flex flex-col items-center gap-2">
                  {rank===1&&<Crown aria-hidden className="size-5 text-[var(--s3-action-text)]"/>}
                  {group.length===0&&<div className="flex w-full min-w-0 flex-col items-center gap-1 px-1 py-1 text-center"><span className="grid shrink-0 place-items-center rounded-full border border-dashed border-[var(--s3-border)] bg-[var(--s3-nested)] text-[var(--s3-muted)]" style={{width:rank===1?48:38,height:rank===1?48:38}}><UserRound aria-hidden className="size-5"/></span><span className="text-[12px] font-medium text-[var(--s3-muted)]">Belum terisi</span><span className="s3-tnum text-[20px] font-semibold text-[var(--s3-muted)]">—</span></div>}
                  {group.map(m=><Cell key={m.id} m={m} href={href(m.id)} className="s3-focus flex w-full min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-1 text-center hover:bg-[var(--s3-nested)]">
                    <Avatar name={m.nama} src={m.avatar} size={rank===1?48:38} className={rank===1?"ring-2 ring-[var(--s3-brand)]":undefined}/>
                    <strong className="max-w-full break-words text-[13px] font-semibold leading-tight sm:text-[14px]">{m.nama}</strong>
                    <span className="max-w-full break-words text-[11px] text-[var(--s3-muted)]">{m.tim}</span>
                    <span className={"s3-tnum font-bold leading-tight "+(rank===1?"text-[25px] text-[var(--s3-action-text)]":"text-[20px]")}>{fmt.format(m.skor)}</span>
                  </Cell>)}
                </div>
                <div style={{height}} className={"grid w-full shrink-0 place-items-center rounded-t-xl rounded-b-sm "+(group.length?color:"border border-[var(--s3-border)] bg-[var(--s3-nested)] text-[var(--s3-muted)]")}><strong className="s3-tnum text-[28px] font-bold">{rank}</strong></div>
              </>
            </div>;
          })}
        </div>
      </section>}
      {(!personal||rest.length>0)&&<section className="s3-surface flex min-w-0 flex-col p-3 sm:p-4">
        <header className="flex min-h-8 items-center justify-between gap-2 border-b border-[var(--s3-border)] pb-2"><h2 className="text-[15px] font-semibold">{personal?"Skor pribadi":"Peringkat"}</h2><span className="text-[11px] text-[var(--s3-muted)]">Skor KPI tervalidasi</span></header>
        <div className="flex flex-1 flex-col divide-y divide-[var(--s3-border)]">
          {!rest.length&&<p className="flex flex-1 items-center justify-center px-3 py-4 text-center text-[12px] text-[var(--s3-muted)]">{rows.length?"Semua peserta sudah tampil di podium.":"Belum ada peserta dengan target KPI."}</p>}
          {rest.map(m=><Cell key={m.id} m={m} href={href(m.id)} className="s3-focus flex min-h-[48px] flex-1 items-center gap-2 rounded-lg py-2 text-left hover:bg-[var(--s3-nested)]">
            {!personal&&<span className="s3-tnum w-5 shrink-0 text-center text-[12px] text-[var(--s3-muted)]">{m.valid===0?"—":m.peringkat}</span>}
            <Avatar name={m.nama} src={m.avatar} size={32}/>
            <span className="min-w-0 flex-1"><strong className="block break-words text-[13px] font-semibold leading-tight">{m.nama}{m.self&&!personal&&<span className="ml-1 text-[10px] font-normal text-[var(--s3-muted)]">· Saya</span>}</strong><span className="block break-words text-[11px] text-[var(--s3-muted)]">{m.tim}</span></span>
            <strong className="s3-tnum shrink-0 text-[15px] font-semibold">{fmt.format(m.skor)}</strong>{m.linkable?<ChevronRight aria-hidden className="size-3.5 shrink-0 text-[var(--s3-muted)]"/>:<span aria-hidden className="size-3.5 shrink-0"/>}
          </Cell>)}
        </div>
      </section>}
      {personal&&!rows.length&&<section className="s3-surface flex flex-col items-center gap-2 p-5 text-center"><Trophy className="size-6 text-[var(--s3-muted)]"/><h2 className="text-[14px] font-semibold">Belum ada target KPI</h2><p className="text-[12px] text-[var(--s3-muted)]">Tidak ada peserta yang dapat diperingkat pada periode ini.</p></section>}
    </div>
    {rows.length>0&&<p className="px-1 text-[11px] text-[var(--s3-muted)]">{personal?"Hanya skor Anda yang ditampilkan, bukan ranking. Ini skor tervalidasi; skor sementara ada di halaman Target KPI.":top.length?"Peringkat berdasarkan realisasi valid pada cakupan tim yang dipilih. Skor seri memiliki peringkat sama.":"Belum ada skor positif tervalidasi untuk mengisi podium. Tanda — berarti belum ada indikator valid."}</p>}
  </div>;
}
