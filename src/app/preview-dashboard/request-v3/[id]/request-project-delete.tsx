"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/spv3/confirm-dialog";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";

/** Only removes the linked completed project, never the original request or its document. Existing DB guard enforces authorization. */
export function RequestProjectDelete({projectId,requestId,title}:{projectId:string;requestId:string;title:string}){
  const router=useRouter();
  const [confirm,dialog]=useConfirm();
  const lock=useRef(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [removed,setRemoved]=useState(false);
  async function remove(){
    if(lock.current||removed)return;
    lock.current=true;
    try{
      if(!await confirm({title:"Hapus project?",message:`"${title}" beserta tugas dan anggota project dihapus permanen. Request Marketing asal, dokumen request dan tracking tetap tersimpan.`,confirmLabel:"Hapus permanen",danger:true}))return;
      setBusy(true);setNotice("");
      const result=await createClient().from("projects").delete().eq("id",projectId).eq("request_id",requestId).eq("status","selesai").select("id");
      if(result.error||!result.data?.length)throw result.error??Error("Project tidak terhapus. Periksa izin.");
      setRemoved(true);router.refresh();
    }catch(error){setNotice(pesanError(error));}finally{setBusy(false);lock.current=false;}
  }
  return <div className="mt-4 space-y-1">{!removed&&<Button type="button" size="sm" variant="danger" disabled={busy} onClick={()=>void remove()}><Trash2 className="size-4"/>Hapus project</Button>}{notice&&<p role="alert" className="text-xs text-[var(--s3-bad)]">{notice}</p>}{removed&&<p role="status" className="text-xs text-[var(--s3-ok)]">Project dihapus. Request tetap tersimpan.</p>}{dialog}</div>;
}
