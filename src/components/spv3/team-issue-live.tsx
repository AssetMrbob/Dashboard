"use client";
import { PhonePeek } from "@/components/spv3/peek-form";
import { SelectField, MultiPick } from "@/components/spv3/select-field";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Card} from "@/components/ui/card";
import type {Profile} from "@/lib/types";
const statuses=["Open","On Progress","On Hold","Solved"] as const;
const priorities=["Rendah","Sedang","Tinggi","Urgent"] as const;
const categories=["Internal","Eksternal","Platform","Resource","Lainnya"] as const;
type Issue={id:string;team_id:string;pic_id:string;title:string;category:string;priority:string;status:string;description:string;impact:string;solution:string;help:string;response:string;updated_at:string};
type History={id:string;issue_id:string;actor_name:string;status:string;note:string;created_at:string};
type Team={id:string;name:string;slug:string};
type Person=Pick<Profile,"id"|"nickname"|"team_id"|"active">;
const empty={team_id:"",pic_id:"",title:"",category:"Internal",priority:"Sedang",description:"",impact:"",solution:"",help:""};
const input="s3-focus min-h-9 w-full rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] p-2 text-sm";
export function TeamIssueLive({me,teamFilter="all"}:{me:Profile;teamFilter?:string}){
 const db=useMemo(()=>createClient(),[]);
 const [rows,setRows]=useState<Issue[]>([]),[history,setHistory]=useState<History[]>([]),[teams,setTeams]=useState<Team[]>([]),[people,setPeople]=useState<Person[]>([]);
 const [tab,setTab]=useState<"active"|"history">("active"),[open,setOpen]=useState(false),[form,setForm]=useState(empty),[selected,setSelected]=useState<Issue|null>(null),[note,setNote]=useState("");
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState("");
 const lock=useRef(false),sequence=useRef(0);
 const canManage=me.role==="super_admin"||me.role==="leader";
 const refresh=useCallback(async()=>{
  const id=++sequence.current;
  try{
   const [a,b,c,d]=await Promise.all([db.from("team_issues").select("*").order("updated_at",{ascending:false}).returns<Issue[]>(),db.from("team_issue_history").select("*").order("created_at",{ascending:false}).returns<History[]>(),db.from("teams").select("id,name,slug").returns<Team[]>(),db.from("profiles").select("id,nickname,team_id,active").eq("active",true).returns<Person[]>()]);
   if(id!==sequence.current)return;
   if(a.error||b.error||c.error||d.error)throw Error("Laporan masalah belum dapat dimuat.");
   setRows(a.data??[]);setHistory(b.data??[]);setTeams(c.data??[]);setPeople(d.data??[]);setError("");
  }catch(e){if(id===sequence.current)setError(e instanceof Error?e.message:"Gagal memuat masalah.");}
  finally{if(id===sequence.current)setLoading(false);}
 },[db]);
 useEffect(()=>{void refresh();const focus=()=>{if(!lock.current)void refresh();};window.addEventListener("focus",focus);return()=>{sequence.current++;window.removeEventListener("focus",focus);};},[refresh]);
 const visible=rows.filter(r=>teamFilter==="all"||teams.find(t=>t.id===r.team_id)?.slug===teamFilter);
 const filtered=visible.filter(r=>tab==="active"?r.status!=="Solved":r.status==="Solved");
 const manageableTeams=teams.filter(t=>me.role==="super_admin"||t.id===me.team_id);
 const allowedPeople=(team:string)=>people.filter(p=>p.team_id===team&&p.active);
 const openNew=()=>{setSelected(null);setForm({...empty,team_id:manageableTeams.find(t=>t.slug===teamFilter)?.id??(me.team_id||manageableTeams[0]?.id||"")});setOpen(true);setError("");};
 async function save(){
  if(lock.current||!canManage)return;
  lock.current=true;setBusy(true);setError("");
  try{
   if(selected){const result=await db.from("team_issues").update({title:selected.title,category:selected.category,priority:selected.priority,status:selected.status,pic_id:selected.pic_id,description:selected.description,impact:selected.impact,solution:selected.solution,help:selected.help,response:selected.response,change_note:note}).eq("id",selected.id).eq("updated_at",selected.updated_at).select("id").single();if(result.error||!result.data)throw Error(result.error?.message??"Data berubah. Muat ulang.");}
   else{if(!form.title.trim()||!form.description.trim()||!form.pic_id)throw Error("Judul, deskripsi dan PIC wajib diisi.");const result=await db.from("team_issues").insert(form).select("id").single();if(result.error||!result.data)throw Error(result.error?.message??"Masalah belum tersimpan.");}
   setOpen(false);setSelected(null);setNote("");await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan.");}
  finally{lock.current=false;setBusy(false);}
 }
 const draft=selected??form;
 const edit=(key:keyof typeof empty,value:string)=>selected?setSelected({...selected,[key]:value}):setForm({...form,[key]:value});
 return <section id="team-issues"><Card className="space-y-3 p-4"><div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto text-sm font-semibold">Team Issue Report</h2><Button size="sm" variant={tab==="active"?"primary":"ghost"} onClick={()=>setTab("active")}>Aktif ({visible.filter(r=>r.status!=="Solved").length})</Button><Button size="sm" variant={tab==="history"?"primary":"ghost"} onClick={()=>setTab("history")}>Histori ({visible.filter(r=>r.status==="Solved").length})</Button>{canManage&&<Button size="sm" onClick={openNew} disabled={loading||busy||!manageableTeams.length}>Laporkan masalah</Button>}</div>
 {error&&<p role="alert" className="text-xs text-[var(--s3-bad)]">{error} <button type="button" onClick={()=>void refresh()} className="underline">Muat ulang</button></p>}
 <PhonePeek open={open} onClose={()=>{setOpen(false);setSelected(null);}} title={selected?"Ubah issue":"Issue baru"}><form noValidate onSubmit={e=>{e.preventDefault();void save();}} className="s3-nested grid gap-3 p-3 sm:grid-cols-2">
 <label className="text-xs font-semibold">Tim<SelectField value={draft.team_id} disabled={!!selected||busy} onChange={v=>setForm({...form,team_id:v,pic_id:""})} options={manageableTeams.map(t=>({value:t.id,label:t.name}))}/></label>
 <label className="text-xs font-semibold">PIC<SelectField value={draft.pic_id} onChange={v=>edit("pic_id",v)} placeholder="Pilih PIC" options={[{value:"",label:"Pilih PIC"},...allowedPeople(draft.team_id).map(p=>({value:p.id,label:p.nickname}))]}/></label>
 <label className="text-xs font-semibold sm:col-span-2">Judul<Input maxLength={300} value={draft.title} onChange={e=>edit("title",e.target.value)}/></label>
 <label className="text-xs font-semibold">Kategori<SelectField value={draft.category} onChange={v=>edit("category",v)} options={categories.map(c=>({value:c,label:c}))}/></label>
 <label className="text-xs font-semibold">Prioritas<SelectField value={draft.priority} onChange={v=>edit("priority",v)} options={priorities.map(c=>({value:c,label:c}))}/></label>
 {([['description','Deskripsi'],['impact','Dampak'],['solution','Solusi'],['help','Bantuan']] as const).map(([key,label])=><label key={key} className="text-xs font-semibold">{label}<textarea required={key==="description"} maxLength={5000} rows={3} className={input} value={draft[key]} onChange={e=>edit(key,e.target.value)}/></label>)}
 {selected&&<><label className="text-xs font-semibold">Status<SelectField value={selected.status} onChange={v=>setSelected({...selected,status:v})} options={statuses.map(s=>({value:s,label:s}))}/></label><label className="text-xs font-semibold">Tanggapan<Input value={selected.response} onChange={e=>setSelected({...selected,response:e.target.value})}/></label><label className="text-xs font-semibold sm:col-span-2">Catatan perubahan<Input maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label></>}
 <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" disabled={busy} onClick={()=>{setOpen(false);setSelected(null);}}>Batal</Button><Button type="submit" disabled={busy}>{busy?"Menyimpan…":"Simpan"}</Button></div></form></PhonePeek>
 {loading?<p className="p-4 text-xs text-[var(--s3-muted)]">Memuat masalah…</p>:error&&!rows.length?null:error&&!rows.length?null:!filtered.length?<p className="p-4 text-center text-xs text-[var(--s3-muted)]">{tab==="active"?"Tidak ada masalah aktif.":"Belum ada masalah selesai."}</p>:filtered.map(r=><details key={r.id} className="rounded-lg border border-[var(--s3-border)] p-3"><summary className="cursor-pointer"><span className="font-semibold">{r.title}</span><span className="ml-2 text-xs text-[var(--s3-muted)]">{r.category} · {people.find(p=>p.id===r.pic_id)?.nickname??"PIC"} · {r.priority} · {r.status}</span></summary><div className="mt-3 space-y-2 text-sm">{[["Deskripsi",r.description],["Dampak",r.impact],["Solusi",r.solution],["Bantuan",r.help],["Tanggapan",r.response]].map(([l,v])=><p key={l} className="whitespace-pre-wrap break-words"><strong>{l}: </strong>{v||"—"}</p>)}<div className="s3-nested space-y-2 p-3"><strong>Histori status</strong>{history.filter(h=>h.issue_id===r.id).map(h=><p key={h.id} className="text-xs">{new Date(h.created_at).toLocaleString("id-ID",{timeZone:"Asia/Jakarta"})} · {h.actor_name} · {h.status} · {h.note}</p>)}</div>{canManage&&(me.role==="super_admin"||r.team_id===me.team_id)&&<Button size="sm" variant="secondary" onClick={()=>{setSelected({...r});setNote("");setOpen(true);}}>Perbarui masalah</Button>}</div></details>)}
 </Card></section>;
}
