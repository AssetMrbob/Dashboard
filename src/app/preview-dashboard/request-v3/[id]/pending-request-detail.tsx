"use client";
import { useState, useRef, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Maximize2, Trash2 } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useConfirm } from "@/components/spv3/confirm-dialog";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
export function PendingRequestDetail({id,title,closeHref,fullHref,fullPage,canDelete,children}:{id:string;title:string;closeHref:string;fullHref:string;fullPage:boolean;canDelete:boolean;children:ReactNode}){
  const router=useRouter();const [confirm,dialog]=useConfirm();const lock=useRef(false);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
  async function remove(){
    if(lock.current)return;lock.current=true;
    try{if(!await confirm({title:"Hapus request?",message:"Request, dokumen, diskusi, dan QC terkait akan dihapus permanen.",confirmLabel:"Hapus permanen",danger:true}))return;setBusy(true);const r=await createClient().rpc("delete_marketing_request",{p_request:id});if(r.error||r.data!==true)throw r.error??Error("Request belum terhapus.");router.push(closeHref);}
    catch(e){setNotice(pesanError(e));}finally{setBusy(false);lock.current=false;}
  }
  const body=<div className="mx-auto w-full max-w-[740px]"><h1 className="m-0 break-words text-[30px] font-bold leading-tight tracking-tight sm:text-[40px]">{title}</h1>{canDelete&&<Button size="sm" variant="danger" className="mt-3" disabled={busy} onClick={()=>void remove()}><Trash2 className="size-4"/>Hapus request</Button>}{notice&&<p role="alert" className="text-xs text-[var(--s3-bad)]">{notice}</p>}{children}</div>;
  return <>{fullPage?<div className="p-5"><Link href={closeHref} className="text-sm text-[var(--s3-action-text)]">Kembali</Link>{body}</div>:<Dialog open onOpenChange={v=>{if(!v&&!busy)router.push(closeHref)}}><DialogContent open bare size="lg" className="lg:w-[960px] lg:max-w-[960px]" title={title} actions={<Link href={fullHref} aria-label="Buka sebagai halaman penuh" className="s3-focus grid size-10 place-items-center rounded-xl text-[var(--s3-muted)]"><Maximize2 className="size-4"/></Link>}>{body}</DialogContent></Dialog>}{dialog}</>;
}
