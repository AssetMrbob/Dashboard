"use client";
import { SelectField, MultiPick } from "@/components/spv3/select-field";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {useDashboardSync} from "@/lib/use-dashboard-sync";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {FileText} from "lucide-react";
import {PageHeader} from "@/components/spv3/page-header";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Card} from "@/components/ui/card";
import {createClient} from "@/lib/supabase/client";
import type {Profile,Team} from "@/lib/types";
const base="/preview-dashboard/scripts-v3/ads";
const suffix=(theme:string,writable:boolean)=>{const q=new URLSearchParams();if(process.env.NODE_ENV==="development"&&writable)q.set("mode","operasional");if(theme==="dark")q.set("tema","gelap");return q.size?"?"+q.toString():"";};
const platforms=["instagram","tiktok","youtube","other"] as const;
const field="s3-focus w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-sm";
const seed=["Hook / pain point","Solusi & benefit","Bukti / alasan percaya","Penawaran (isi sesuai campaign)","CTA"].flatMap(text=>[{type:"heading",props:{level:2},content:[{type:"text",text,styles:{}}]},{type:"paragraph",content:[]}]);
export type AdScript={id:string;team_id:string;created_by:string;title:string;platform:typeof platforms[number];content:unknown[];created_at:string;updated_at:string;pic_id?:string|null;request_id?:string|null};
export function AdLibrary({me,teams,theme,writable}:{me:Profile;teams:Team[];theme:string;writable:boolean}){
 const db=useMemo(()=>createClient(),[]),router=useRouter();const [items,setItems]=useState<AdScript[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[title,setTitle]=useState(""),[team,setTeam]=useState(me.team_id??teams[0]?.id??""),[platform,setPlatform]=useState("instagram");const lock=useRef(false);
 const refresh=useCallback(async(silent=false)=>{if(!silent)setLoading(true);const r=await db.from("ad_scripts").select("*").is("request_id",null).order("updated_at",{ascending:false}).returns<AdScript[]>();setLoading(false);if(r.error){setError("Naskah iklan belum dapat dimuat.");return;}setItems(r.data??[]);setError("");},[db]);
 useEffect(()=>{void refresh();},[refresh]);
 useDashboardSync(["workflow"],()=>{void refresh(true);});
 async function create(){if(!writable||lock.current||!title.trim()||!teams.some(t=>t.id===team))return;lock.current=true;setBusy(true);setError("");try{const r=await db.from("ad_scripts").insert({team_id:team,title:title.trim(),platform,content:seed.map(block=>({...block,id:crypto.randomUUID()}))}).select("id").single();if(r.error||!r.data)throw Error("Naskah belum tersimpan.");router.push(base+"/"+r.data.id+suffix(theme,writable));}catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan.");}finally{lock.current=false;setBusy(false);}}
 return <div className="space-y-4"><PageHeader title="Naskah Iklan" action={<Link className="text-sm text-[var(--s3-action-text)]" href={"/preview-dashboard/scripts-v3"+suffix(theme,writable)}>Semua naskah</Link>}/>{writable&&<Card className="p-4"><form className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto]" onSubmit={e=>{e.preventDefault();void create();}}><label className="text-xs font-semibold">Judul<Input required maxLength={300} value={title} onChange={e=>setTitle(e.target.value)}/></label><label className="text-xs font-semibold">Tim<SelectField value={team} onChange={setTeam} options={teams.map(t=>({value:t.id,label:t.name}))}/></label><label className="text-xs font-semibold">Platform<SelectField value={platform} onChange={setPlatform} options={platforms.map(p=>({value:p,label:p}))}/></label><Button type="submit" className="self-end" disabled={busy||loading||!team||!title.trim()}>{busy?"Membuat…":"Buat naskah"}</Button></form></Card>}{error&&<p role="alert" className="text-sm text-[var(--s3-bad)]">{error} <button onClick={()=>void refresh()} className="underline">Muat ulang</button></p>}{loading?<p>Memuat naskah…</p>:!error&&!items.length?<Card className="p-8 text-center text-sm text-[var(--s3-muted)]">Belum ada naskah iklan.</Card>:<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{items.map(i=><Link key={i.id} href={base+"/"+i.id+suffix(theme,writable)} className="s3-surface space-y-2 p-4"><FileText className="size-5 text-[var(--s3-action-text)]"/><strong className="block">{i.title}</strong><p className="text-xs text-[var(--s3-muted)]">{teams.find(t=>t.id===i.team_id)?.name} · {i.platform}</p></Link>)}</div>}</div>;
}
