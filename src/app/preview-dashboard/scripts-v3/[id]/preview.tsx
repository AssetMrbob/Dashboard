"use client";
import { ShareScriptButton } from "@/components/spv3/share-script";

import { NotionDate, NotionLinkField, NotionSelect, NTag } from "@/components/spv3/notion-fields";
import { LinkPreviewLayer } from "@/components/spv3/link-preview";
import { MentionField } from "@/components/spv3/mention-field";
import dynamic from "next/dynamic";
import { askConfirm } from "@/components/spv3/confirm-dialog";
import Link from "next/link";
import { ContentExtras } from "./content-extras";
import { DetailSummary, DetailSummaryField, DetailProperties, DetailPropertyRow } from "@/components/spv3/detail-header";
import { NaskahQcBar, QC_STATUS_LABEL } from "./qc-bar";
import type { NaskahQcInfo } from "@/lib/naskah-qc";
import { useRouter } from "next/navigation";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, CalendarDays, Check, CircleDot, Copy, ImageIcon, Link2, List, Paperclip, Users, Target, Crosshair, Plus, Loader, Pencil, Trash2, X } from "lucide-react";
import { Tag, scriptTone, contentTone, thumbTone, productionTone, toneStyle } from "@/components/spv3/content-chips";
import { AppShell } from "@/components/spv3/app-shell";
import { PreviewIndicator } from "@/components/spv3/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Avatar } from "@/components/ui/avatar";
import { blocksToText } from "@/lib/block-text";
import { rangeForQuote } from "@/lib/comment-range";
import { revisionBlocks, revisionText, revisionStage, activeRevisionForViewer } from "@/lib/script-revision";
import { CommentThread } from "@/components/spv3/comment-thread";
import type { MenuItem } from "@/components/spv3/comment-menu";
import { RevisionHistoryDialog, type RevisionView } from "@/components/spv3/revision-history";
import { statusKoreksi } from "@/lib/comment-format";
import { tanpaCoretan } from "@/lib/text-diff";
import { CommentPhotos, CommentText, PhotoButton, PhotoDrafts, fotoDariTempel, tambahFoto } from "@/components/spv3/comment-photos";
import { uploadKonten, removeKontenRef } from "@/lib/upload";
import { pesanError } from "@/lib/errors";
import { ScriptCommentsContext } from "@/components/spv3/script-comments-context";
import { ScriptReviewContext } from "@/components/spv3/script-review-context";
import { ScriptPeekContext } from "@/components/spv3/script-peek-context";
import { isHttpUrl, PLATFORM_LABEL, PRODUCTION_LABEL, THUMB_LABEL, CONTENT_LABEL, type ContentItem, type Person, type ScriptStatus, type ProductionStatus, type ThumbnailStatus, type ContentStatus } from "@/lib/content";
import { createClient } from "@/lib/supabase/client";
import { useVersionedSave, useLeaveGuard } from "@/lib/use-autosave";
import {notifyOpenPageOwnChange,useOpenPageVersion} from "@/lib/use-open-page-version";
import { isNewerVersion } from "@/lib/dashboard-sync";
import { useDashboardSync } from "@/lib/use-dashboard-sync";
import { canOperateContent, canEditOperationalScript, validateContentLinks } from "@/lib/content-operational";
import type { Profile } from "@/lib/types";

const BlockEditor = dynamic(() => import("@/components/block-editor"), { ssr: false, loading: () => <div className="h-64" /> });
type Reply = { id: string; author: string; authorId: string; text: string; at: string; images?: string[] };
type Discussion = Reply & { replies?: Reply[]; resolved?: boolean };
const AD_PLATFORMS = ["instagram", "tiktok", "youtube", "other"] as const;
const AD_PLATFORM_LABEL: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", other: "Lainnya" };
type AdPlatform = typeof AD_PLATFORMS[number];
type EditorSaveRow = Omit<ContentItem, "platform"> & { platform: ContentItem["platform"] | AdPlatform };
type RevisionFields={revisionBefore?:unknown[]|null;revisionNextId?:string|null;revisionAfter?:unknown[]|null;revisionReady?:boolean;revisionBy?:string|null;revisionAt?:string|null;revisionHistory?:{at:string;by:string;after:unknown[];event:string}[]};
type Comment = RevisionFields & { id: string; blockId: string; quote: string; start?: number; author: string; authorId: string; text: string; at: string; images?: string[]; resolved: boolean; replies: Reply[] };
type CommentRow = {revision_before:unknown[]|null;revision_next_id:string|null;revision_after:unknown[]|null;revision_ready:boolean;revision_by:string|null;revision_at:string|null;revision_history:NonNullable<RevisionFields["revisionHistory"]>;id:string;parent_id:string|null;author_id:string;author_name:string;block_id:string|null;quote:string;quote_start:number|null;body:string;images?:string[];resolved:boolean;created_at:string};
type Anchor = { blockId: string; quote: string; start?: number };
type StatusOption = { id: string; label: string; color: StatusColor };
const statusColors = { gray: "#8A9099", brown: "#A97850", orange: "#D97706", yellow: "#D4A017", green: "#15945F", blue: "#0A94BC", purple: "#8B5CF6", pink: "#DB67A0", red: "#DC4446" } as const;
type StatusColor = keyof typeof statusColors;
const defaultStatusOptions: StatusOption[] = [{ id: "draft", label: "Draft", color: "gray" }, { id: "revisi", label: "Revisi", color: "orange" }, { id: "naskah_acc", label: "Naskah ACC", color: "green" }];
type LocalProperties = { status: string; statusOptions: StatusOption[]; labels: Record<string, string>; picId: string | null; reference: string; assets: string; finalVideo: string; target: string; angle: string; script: string; custom: { id: string; label: string; value: string }[] };
const initialProperties = (item: ContentItem): LocalProperties => ({ status: item.script_status, statusOptions: defaultStatusOptions, labels: {}, picId: item.pic_id, reference: item.reference ?? "", assets: item.assets ?? "", finalVideo: "", target: "", angle: "", script: "", custom: [] });

/** Baris properti ala Notion: ikon + nama di kiri, nilai di kanan. */
function PropRow({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>; label: string; children: React.ReactNode }) {
  return <div className="grid min-h-9 min-w-0 grid-cols-[122px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[155px_minmax(0,1fr)]">
    <dt className="flex min-w-0 items-center gap-2.5 text-[var(--s3-muted)]"><Icon className="size-4 shrink-0" strokeWidth={1.9} aria-hidden />{label}</dt>
    <dd className="m-0 min-w-0 break-words text-[var(--s3-text)]">{children}</dd></div>;
}
/** Pilihan berbentuk tag berwarna dengan dropdown ala Notion. */
function ChipSelect({ label, value, options, tone, onChange, disabled, property }: { property: import("@/lib/option-settings").OptionProperty; label: string; value: string | null; options: Record<string, string>; tone: (v: string | null) => import("@/components/spv3/content-chips").Tone; onChange: (v: string | null) => void; disabled: boolean }) {
  return <NotionSelect property={property} label={label} value={value} disabled={disabled} onChange={onChange} options={Object.entries(options).map(([k, l]) => ({ value: k, label: l, tone: tone(k) }))} />;
}

export function ScriptDocumentPreview({ me, teamSlug, item, people = [], theme, fixture = false, operational=false, eligiblePeople=[], ad, pillars=[], canDelete=false, qc, qcVersion, qcBase, qcPanel, requestDoc, peekBackHref }: { peekBackHref?: string; requestDoc?: { requestId: string; info?: ReactNode; embedded?: boolean }; qc?: NaskahQcInfo; qcVersion?:string|null; qcBase?: string; qcPanel?: ReactNode; me: Profile; teamSlug?: string; item: ContentItem; people?: Person[]; theme: "light" | "dark"; fixture?: boolean; operational?:boolean; eligiblePeople?:Person[]; pillars?:string[]; canDelete?:boolean; ad?:{platform:AdPlatform;picId?:string|null} }) {
  const router=useRouter();
  const isAd=!!ad;
  const embedded=!!requestDoc?.embedded;
  const peek=!!peekBackHref;
  const registerPeekGuard=useContext(ScriptPeekContext);
  const writable=isAd ? operational&&!fixture&&(me.role==="super_admin"||me.id===item.created_by||(me.role==="leader"&&me.team_id===item.team_id)) : canOperateContent(operational,fixture,teamSlug,me.role,item.platform)&&canEditOperationalScript(me,item);
  const [adPlatform,setAdPlatform]=useState<AdPlatform>(ad?.platform??"instagram");
  const [adPic,setAdPic]=useState<string|null>(ad?.picId??null);
  const [actual,setActual]=useState(item);
  const db=useMemo(()=>createClient(),[]);
  const [metaBusy,setMetaBusy]=useState(false);
  const metaLock=useRef(false);
  const metaDirty=useRef(false);
  const [metaNotice,setMetaNotice]=useState("");
  const [metaTick,setMetaTick]=useState(0);
  const versioned=useVersionedSave<EditorSaveRow>({supabase:db,table:isAd?"ad_scripts":"content_items",id:item.id,version:item.updated_at,select:"*",onSaved:row=>{
    if(isAd)setActual(prev=>({...prev,title:row.title,content:row.content,updated_at:row.updated_at}));
    else setActual({...row,platform:row.platform as ContentItem["platform"]});
    notifyOpenPageOwnChange(isAd?"ad":"content",item.id,row.updated_at);
  }});
  const {save, conflict, busy, error,adoptVersion}=versioned;
  const canEdit = (operational||isAd) ? writable&&!conflict&&!metaBusy : fixture || me.role === "super_admin" || me.role === "leader" || item.created_by === me.id || item.pic_id === me.id;
  const base = `phase09e:${me.id}:${isAd?"ad:":""}${item.id}${operational?":operasional":""}`;
  const [publishAt,setPublishAt]=useState(()=>item.publish_at?new Date(new Date(item.publish_at).getTime()+7*3600000).toISOString().slice(0,16):"");
  const [production,setProduction]=useState<ProductionStatus|null>(item.production_status);
  const [thumbnail,setThumbnail]=useState<ThumbnailStatus|null>(item.thumbnail_status);
  const [contentStatus,setContentStatus]=useState<ContentStatus|null>(item.content_status);
  const [ready, setReady] = useState(false);
  // Judul bawaan DB "Tanpa judul" ditampilkan sebagai placeholder, bukan nilai, agar judul baru tidak tersambung ke teks itu (B012).
  const [title, setTitle] = useState(item.title === "Tanpa judul" ? "" : item.title);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = titleRef.current; if (!el) return; el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; }, [title]);
  const [blocks, setBlocks] = useState<unknown[]>(Array.isArray(item.content) ? item.content : []);
  const [comments, setComments] = useState<Comment[]>([]);
  // Halaman naskah dengan QC: komentar, catatan, dan keputusan menyatu di satu panel kanan (owner, 29 Des).
  const panelMode=!!qcPanel&&!embedded&&!peek;
  const [allNotes,setAllNotes]=useState(false);
  const [activeCorrection,setActiveCorrection]=useState<string|null>(null);
  useEffect(()=>{setActiveCorrection(null);},[item.id]);
  const [commentFilter,setCommentFilter]=useState<"active"|"all"|"open"|"review"|"done">("active");
  // Pop-up riwayat: satu komentar (id) atau semuanya pada filter ("semua").
  const [historyFor,setHistoryFor]=useState<string|null>(null);
  // Naskah berubah lagi setelah diajukan: tanyakan ACC versi terbaru, bukan menolak.
  const [accLatest,setAccLatest]=useState<string|null>(null);
  const [jumpNote,setJumpNote]=useState<{id:string;text:string}|null>(null);
  const [replyTo,setReplyTo]=useState<string|null>(null);
  const [showDone,setShowDone]=useState(false);
  // Yang baru di-ACC tetap tampil (centang hijau) sampai halaman dibuka ulang.
  const [justAcc,setJustAcc]=useState<ReadonlySet<string>>(new Set());
  const visibleComments=useMemo(()=>comments.filter(c=>commentFilter==="all"||justAcc.has(c.id)&&commentFilter==="active"||(commentFilter==="active"?activeRevisionForViewer(c,me.id,me.role==="super_admin"):revisionStage(c)===commentFilter)),[comments,commentFilter,me.id,me.role,justAcc]);
  const [authorAvatars,setAuthorAvatars]=useState<Record<string,string|null>>({});
  // Capture the quote when Comment is invoked, not when the editor selection changes.
  const [activeAnchor, setAnchor] = useState<Anchor | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const [commentText, setCommentText] = useState("");
  const [editingComment, setEditingComment] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [reply, setReply] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [saveState, setSaveState] = useState(writable?"Naskah dimuat":fixture?"Data contoh · draft lokal":(operational||isAd)?"Akses baca saja":"Pratinjau · perubahan hanya lokal");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDraft = useRef<{ title: string; blocks: unknown[] } | null>(null);
  const flushInFlight=useRef<Promise<boolean>|null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const documentRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [positions, setPositions] = useState<Record<string, number>>({});
  const [railHeight, setRailHeight] = useState(0);
  const [composerOpen, setComposerOpen] = useState(false);
  const [properties, setProperties] = useState<LocalProperties>(() => ({...initialProperties(item),...(operational?{finalVideo:item.post_url??""}:{})}));
  const [discussions, setDiscussions] = useState<Discussion[]>([]);
  const [discussionText, setDiscussionText] = useState("");
  const [sendingUpdate,setSendingUpdate]=useState(false);
  const [mentionPeople,setMentionPeople]=useState<Person[]|null>(null);
  const [mentionLoadError,setMentionLoadError]=useState(false);
  const [commentError,setCommentError]=useState("");
  const [commentBusy,setCommentBusy]=useState(false);
  const commentLock=useRef(false);
  const commentSeq=useRef(0);
  const [mentions,setMentions]=useState<string[]>([]);
  const [discussionMentions,setDiscussionMentions]=useState<string[]>([]);
  // Foto yang dipilih tetapi belum dikirim; diunggah saat tombol Kirim ditekan.
  const [commentFiles,setCommentFiles]=useState<File[]>([]);
  const [discussionFiles,setDiscussionFiles]=useState<File[]>([]);
  const [replyFiles,setReplyFiles]=useState<Record<string,File[]>>({});
  const photoLock=useRef(false);
  // false sampai kolom `images` terbaca (migration 20261228074500); tanpa kolom itu komentar tetap jalan, tombol foto disembunyikan.
  const [photoReady,setPhotoReady]=useState(false);
  const [replyMentions,setReplyMentions]=useState<Record<string,string[]>>({});
  const liveComments=(operational||isAd)&&!fixture;
  const canComment=!isAd||operational;
  const canPhoto=liveComments&&photoReady;
  const commentTable=isAd?"ad_script_comments":"script_comments";
  const commentDocumentKey=isAd?"script_id":"content_id";
  const mentionOptions=mentionPeople??eligiblePeople.filter(p=>p.id!==me.id);
  const pageVersion=useOpenPageVersion({kind:isAd?"ad":"content",id:item.id,qcId:qc?.itemId,initialVersion:item.updated_at,initialQcVersion:qcVersion,enabled:!fixture&&!embedded&&!peek,watchComments:liveComments,
    isDirty:()=>Boolean(pendingDraft.current||flushInFlight.current||busy()||metaDirty.current||metaLock.current||commentLock.current||commentText.trim()||discussionText.trim()||editingBody.trim()||photoLock.current||commentFiles.length||discussionFiles.length||Object.values(replyFiles).some(f=>f.length)||Object.values(reply).some(Boolean)||Object.values(replyMentions).some(a=>a.length)||(qcPanel&&Array.from(document.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>("aside input,aside textarea")).some(x=>!x.readOnly&&x.value.trim()))),
    getDraftText:()=>{const fields=Array.from(document.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>("textarea,input")).filter(x=>x.value.trim()&&!x.readOnly).map(x=>`${x.getAttribute("aria-label")??x.name??"Isian"}: ${x.value}`);return [title,blocksToText(blocks),...fields,JSON.stringify({properties,publishAt,production,thumbnail,contentStatus})].join("\n\n");}
  });
  useEffect(()=>{
    if(!liveComments||!canComment)return;
    let cancelled=false;
    db.rpc("script_mention_people",{p_kind:isAd?"ad":"content",p_id:item.id}).then(r=>{
      if(cancelled)return;
      if(r.error){setMentionLoadError(true);return;}
      setMentionPeople((r.data??[]) as Person[]);setMentionLoadError(false);
    },()=>{if(!cancelled)setMentionLoadError(true);});
    return()=>{cancelled=true;};
  },[db,item.id,isAd,liveComments,canComment]);
  const discussionFieldId="script-discussion-"+item.id;
  function startUpdate(){
    setReplyTo(null);setComposerOpen(false);setSendingUpdate(true);setDiscussionText(v=>v.trim()?v:"Naskah sudah diperbarui. @");
    requestAnimationFrame(()=>{const el=document.getElementById(discussionFieldId) as HTMLInputElement|HTMLTextAreaElement|null;if(el){el.scrollIntoView({block:panelMode?"nearest":"center",behavior:"smooth"});el.setSelectionRange(el.value.length,el.value.length);el.focus({preventScroll:true});}});
  }
  const refreshComments=useCallback(async()=>{
    if(!liveComments)return;
    const seq=++commentSeq.current;
    try{
      const load=(columns:string)=>db.from(commentTable).select(columns).eq(commentDocumentKey,item.id).order("created_at",{ascending:true}).returns<CommentRow[]>();
      const columns="id,parent_id,author_id,author_name,block_id,quote,quote_start,body,resolved,created_at,revision_before,revision_next_id,revision_after,revision_ready,revision_by,revision_at,revision_history";
      let r=await load(columns+",images");
      const noPhotoColumn=r.error?.code==="42703";
      if(noPhotoColumn)r=await load(columns);
      if(seq!==commentSeq.current)return;
      if(r.error)throw Error("Komentar belum dapat dimuat.");
      setPhotoReady(!noPhotoColumn);
      const rows=r.data??[];
      // Comments can include authors outside the PIC/mention list. Fetch only IDs on this visible document.
      const ids=[...new Set(rows.map(row=>row.author_id).filter(Boolean))];
      const avatars=ids.length?await db.from("profiles").select("id,avatar_url").in("id",ids).returns<Pick<Person,"id"|"avatar_url">[]>():{data:[]};
      if(seq!==commentSeq.current)return;
      setAuthorAvatars(Object.fromEntries((avatars.data??[]).map(p=>[p.id,p.avatar_url])));
      const asReply=(row:CommentRow):Reply=>({id:row.id,author:row.author_name,authorId:row.author_id,text:row.body,at:row.created_at,images:row.images});
      setDiscussions(rows.filter(row=>!row.parent_id&&!row.block_id).map(row=>({...asReply(row),resolved:row.resolved,replies:rows.filter(r=>r.parent_id===row.id).map(asReply)})));
      setComments(rows.filter(row=>!row.parent_id&&!!row.block_id).map(row=>({...asReply(row),blockId:row.block_id!,quote:row.quote,start:row.quote_start??undefined,resolved:row.resolved,revisionBefore:row.revision_before,revisionNextId:row.revision_next_id,revisionAfter:row.revision_after,revisionReady:row.revision_ready,revisionBy:row.revision_by,revisionAt:row.revision_at,revisionHistory:row.revision_history,replies:rows.filter(r=>r.parent_id===row.id).map(asReply)})));
      setCommentError("");
    }catch(e){if(seq===commentSeq.current)setCommentError(e instanceof Error?e.message:"Gagal memuat komentar.");}
  },[db,item.id,liveComments,commentTable,commentDocumentKey]);
  useEffect(()=>{
    if(!liveComments)return;
    // Polling komentar dimatikan sementara (16 Des 2026): dimuat saat naskah dibuka saja.
    void refreshComments();
    return()=>{commentSeq.current++;};
  },[liveComments,refreshComments]);
  useDashboardSync(["workflow"],()=>{if(!commentLock.current)void refreshComments();},liveComments);
  const lastCommentError=useRef("");
  async function mutateComment(payload:Record<string,unknown>,resolve?:{id:string;value:boolean;ready?:boolean},onSaved?:(id:string)=>void){
    if(!liveComments||!canComment||commentLock.current)return false;
    commentLock.current=true;setCommentBusy(true);commentSeq.current++;setCommentError("");lastCommentError.current="";
    try{
      const result=resolve?await db.from(commentTable).update(resolve.ready===undefined?{resolved:resolve.value}:{revision_ready:resolve.ready}).eq("id",resolve.id).eq(commentDocumentKey,item.id).select("id").single():await db.from(commentTable).insert({[commentDocumentKey]:item.id,...payload}).select("id").single();
      if(result.error||!result.data)throw Error(result.error?.message??"Komentar belum tersimpan.");
      await refreshComments();notifyOpenPageOwnChange(isAd?"ad":"content",item.id);if(onSaved)onSaved(result.data.id);return true;
    }catch(e){lastCommentError.current=e instanceof Error?e.message:"Komentar belum tersimpan.";setCommentError(lastCommentError.current);return false;}
    finally{commentLock.current=false;setCommentBusy(false);}
  }
  /** Unggah foto dulu, lalu simpan komentar. Unggahan yang gagal di tengah dibersihkan. */
  async function sendComment(payload:Record<string,unknown>,files:File[],onSaved?:(id:string)=>void){
    if(!files.length)return mutateComment(payload,undefined,onSaved);
    if(photoLock.current||commentLock.current)return false;
    photoLock.current=true;setCommentBusy(true);setCommentError("");
    const images:string[]=[];
    try{for(const file of files)images.push(await uploadKonten(file,me.id));}
    catch(e){setCommentError(pesanError(e,"upload"));images.forEach(ref=>void removeKontenRef(ref));photoLock.current=false;setCommentBusy(false);return false;}
    try{return await mutateComment({...payload,images},undefined,onSaved);}
    finally{photoLock.current=false;setCommentBusy(false);}
  }
  async function changeOwnComment(id:string, body:string|null){
    if(!liveComments||commentLock.current)return;
    commentLock.current=true;setCommentBusy(true);setCommentError("");
    try{
      const {error}=await db.rpc("change_script_comment",{p_kind:isAd?"ad":"content",p_id:id,p_body:body});
      if(error)throw Error(error.message);
      if(body===null){const target=[...comments,...discussions].find(c=>c.id===id);if(target)[target,...(target.replies??[])].filter(c=>c.authorId===me.id).forEach(c=>c.images?.forEach(ref=>void removeKontenRef(ref)));}
      setEditingComment(null);setEditingBody("");await refreshComments();notifyOpenPageOwnChange(isAd?"ad":"content",item.id);
    }catch(e){setCommentError(e instanceof Error?e.message:"Komentar belum diperbarui.");}
    finally{commentLock.current=false;setCommentBusy(false);}
  }
  const ownCommentMenu=(id:string,authorId:string|null,text:string):MenuItem[]=>liveComments&&authorId===me.id?[
    {label:"Edit",disabled:commentBusy,onClick:()=>{setEditingComment(id);setEditingBody(text);}},
    {label:"Hapus",danger:true,disabled:commentBusy,onClick:()=>void askConfirm({title:"Hapus komentar ini?",confirmLabel:"Hapus",danger:true}).then(ok=>{if(ok)void changeOwnComment(id,null);})},
  ]:[];
  const ownCommentEditor=(id:string)=>editingComment===id?<div className="mt-2 space-y-2"><textarea aria-label="Edit komentar" value={editingBody} onChange={e=>setEditingBody(e.target.value)} maxLength={5000} autoFocus rows={3} className="s3-focus w-full rounded-lg border border-[var(--s3-line)] bg-transparent p-2 text-[14px]"/><div className="flex gap-2"><Button size="sm" disabled={commentBusy||!editingBody.trim()} onClick={()=>void changeOwnComment(id,editingBody.trim())}>Simpan</Button><Button size="sm" variant="ghost" onClick={()=>setEditingComment(null)}>Batal</Button></div></div>:null;
  const [newProperty, setNewProperty] = useState<string | null>(null);
  const [editingProperty, setEditingProperty] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState("");
  const avatarFor=(id:string|null)=>id===null?null:id===me.id?me.avatar_url:authorAvatars[id]??people.find(p=>p.id===id)?.avatar_url??eligiblePeople.find(p=>p.id===id)?.avatar_url??null;
  const person = (id: string | null) => id ? people.find((p) => p.id === id)?.nickname ?? (id === me.id ? me.nickname : "—") : "—";
  const date = (value: string | null) => value ? new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }) + " WIB" : "—";

  useEffect(() => {
    if(isAd){setReady(true);return;}
    try {
      const draft = localStorage.getItem(`${base}:draft`);
      const savedComments = localStorage.getItem(`${base}:comments`);
      const savedProperties = localStorage.getItem(`${base}:properties`);
      const savedDiscussions = localStorage.getItem(`${base}:discussions`);
      if (!operational && savedProperties) { const { status, statusOptions, labels, picId, reference, assets, finalVideo, target, angle, script, custom } = { ...initialProperties(item), ...JSON.parse(savedProperties) } as LocalProperties; setProperties({ status, statusOptions, labels, picId, reference, assets, finalVideo, target, angle, script, custom }); }
      else if(!operational) setProperties(initialProperties(item));
      if (!operational && savedDiscussions) { const parsed = JSON.parse(savedDiscussions); if (Array.isArray(parsed)) setDiscussions(parsed); }
      if (draft && canEdit && !operational) {
        const parsed = JSON.parse(draft) as { title?: string; blocks?: unknown[] };
        if (typeof parsed.title === "string") setTitle(parsed.title);
        if (Array.isArray(parsed.blocks)) { setBlocks(parsed.blocks); setEditorKey(1); }
        setSaveState("Draft lokal dipulihkan");
      }
      if (!operational && savedComments) { const parsed = JSON.parse(savedComments); if (Array.isArray(parsed)) setComments(parsed); }
      else if (fixture && item.id === "fixture-ig-reels") setComments([{ id: "fixture-review", blockId: "fixture-ig-reels-opening", quote: "Masih takut salah ngomong Inggris? Coba tiga langkah ini di kelas.", author: "Nadia", authorId: "fixture-nadia", text: "Hook sudah kuat. Tolong sebutkan bahwa tips ini cocok untuk pemula agar pesannya lebih jelas.", at: "2026-12-01T10:15:00+07:00", resolved: false, replies: [{ id: "fixture-reply", author: "Ayu", authorId: "fixture-ayu", text: "Siap, saya revisi kalimat pembuka sebelum produksi.", at: "2026-12-01T10:30:00+07:00" }] }]);
    } catch { setSaveState("Draft lokal tidak dapat dibaca"); }
    setReady(true);
  }, [base, fixture, item.id, operational,isAd]);

  const flushActual=useCallback(()=>{
    if(!writable||conflict)return Promise.resolve(false);
    if(timer.current)clearTimeout(timer.current);timer.current=null;
    if(flushInFlight.current)return flushInFlight.current;
    // Tidak ada perubahan naskah: jangan buat "penyimpanan berjalan" kosong. Dulu ini membuat dialog "Leave site?" muncul tiap pindah halaman.
    if(!pendingDraft.current)return Promise.resolve(true);
    // A metadata save may already be in flight. Never acknowledge a different write as this draft.
    if(busy())return Promise.resolve(false);
    const drain=async()=>{
      while(pendingDraft.current){
        const draft=pendingDraft.current;
        const cleanTitle=draft.title.trim()||"Tanpa judul";
        if(cleanTitle.length>300){setSaveState("Judul maksimal 300 karakter; perubahan belum disimpan.");return false;}
        pendingDraft.current=null;
        try{
          const ok=await save(embedded ? {content:draft.blocks} : {title:cleanTitle,content:draft.blocks});
          if(!ok){
            if(!pendingDraft.current)pendingDraft.current=draft;
            setSaveState("Naskah belum tersimpan");return false;
          }
        }catch{
          if(!pendingDraft.current)pendingDraft.current=draft;
          setSaveState("Naskah belum dapat dikonfirmasi tersimpan");return false;
        }
      }
      setSaveState("Naskah tersimpan");return true;
    };
    const active=drain().finally(()=>{flushInFlight.current=null;});
    flushInFlight.current=active;
    return active;
  },[writable,conflict,save,busy,embedded]);
  // A refreshed server row must update the actual editor, not just its QC metadata.
  // Never adopt a new concurrency token while unsaved local content is present.
  useEffect(()=>{
    if(!operational||fixture||!isNewerVersion(item.updated_at,actual.updated_at))return;
    if(pendingDraft.current||flushInFlight.current||metaDirty.current||metaLock.current||busy()||conflict)return;
    if(!adoptVersion(item.updated_at))return;
    const contentChanged=JSON.stringify(item.content)!==JSON.stringify(actual.content);
    setActual(item);
    if(item.title!==actual.title)setTitle(item.title==="Tanpa judul"?"":item.title);
    if(contentChanged){setBlocks(Array.isArray(item.content)?item.content:[]);setEditorKey(key=>key+1);}
    if(isAd){setAdPlatform(ad?.platform??"instagram");setAdPic(ad?.picId??null);}
    else{
      setProperties(previous=>({...previous,...initialProperties(item),finalVideo:item.post_url??""}));
      setPublishAt(item.publish_at?new Date(new Date(item.publish_at).getTime()+7*3600000).toISOString().slice(0,16):"");
      setProduction(item.production_status);setThumbnail(item.thumbnail_status);setContentStatus(item.content_status);
    }
  },[item,actual,operational,fixture,isAd,ad?.platform,ad?.picId,busy,adoptVersion,conflict,versioned.state,metaBusy,saveState]);
  const reload=useLeaveGuard(()=>writable&&(Boolean(pendingDraft.current)||Boolean(flushInFlight.current)||busy()||metaDirty.current||metaLock.current),()=>{if(writable&&!metaLock.current)void flushActual();});
  const saveDraft = useCallback((nextTitle: string, nextBlocks: unknown[]) => {
    if (!canEdit) return;
    if(operational){pendingDraft.current={title:nextTitle,blocks:nextBlocks};setSaveState("Menyimpan naskah…");if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{void flushActual();},900);return;}
    setSaveState("Menyimpan draft lokal…");
    pendingDraft.current = { title: nextTitle, blocks: nextBlocks };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try { localStorage.setItem(`${base}:draft`, JSON.stringify(pendingDraft.current)); pendingDraft.current = null; setSaveState("Draft tersimpan di browser ini"); }
      catch { setSaveState("Gagal menyimpan draft lokal"); }
    }, 900);
  }, [base, canEdit, operational, flushActual]);
  const initializedAdBlocks=useRef(false);
  const editorReady = useCallback((next: unknown[]) => {
    setBlocks(next);
    if(canEdit&&item.id.startsWith("local:"))saveDraft(title,next);
    if(canEdit&&isAd&&!initializedAdBlocks.current){
      initializedAdBlocks.current=true;
      if(!item.content.length||item.content.some(b=>!b||typeof b!=="object"||!("id" in b)))saveDraft(title,next);
    }
  }, [canEdit, item.id, item.content, isAd, saveDraft, title]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (!operational && !isAd && pendingDraft.current) {
      try { localStorage.setItem(`${base}:draft`, JSON.stringify(pendingDraft.current)); } catch { /* local-only draft cannot be recovered */ }
    }
  }, [base, operational,isAd]);
  const persistComments = (next: Comment[]) => { setComments(next); try { localStorage.setItem(`${base}:comments`, JSON.stringify(next)); } catch { /* status lokal tetap terlihat */ } };
  useEffect(() => {
    if (!(composerOpen && activeAnchor) && !replyTo) return;
    // Focus after the editor's pointer/toolbar event and the composer layout commit.
    const frame = requestAnimationFrame(() => {
      // Kolom komentar panel ada di dasar layar; di HP letaknya di bawah naskah.
      if (panelMode) composerInputRef.current?.scrollIntoView({block: "nearest", behavior: "smooth"});
      composerInputRef.current?.focus({preventScroll: true});
    });
    return () => cancelAnimationFrame(frame);
  }, [composerOpen, activeAnchor, replyTo, panelMode]);
  useEffect(() => {
    const root = documentRef.current;
    if (!root || !ready) return;
    const registry = typeof CSS !== "undefined" && "highlights" in CSS ? CSS.highlights as unknown as Map<string, Highlight> : null;
    let frame = 0;
    const update = () => {
      const rootTop = root.getBoundingClientRect().top;
      const ranges: Range[] = [];
      let activeRange: Range | null = null;
      const entries = [
        ...(composerOpen && activeAnchor ? [{ id: "composer", blockId: activeAnchor.blockId, quote: activeAnchor.quote, start: activeAnchor.start }] : []),
        ...visibleComments,
      ].map((entry) => {
        const block = root.querySelector<HTMLElement>(`[data-id="${CSS.escape(entry.blockId)}"]`);
        const range = block ? rangeForQuote(block, entry.quote, entry.start) : null;
        if (range) { ranges.push(range); if (entry.id === activeCorrection) activeRange = range; }
        // Changed quote: keep the marker on the original block, never search another block.
        return { id: entry.id, top: Math.max(0, (range?.getBoundingClientRect().top ?? block?.getBoundingClientRect().top ?? rootTop) - rootTop) };
      }).sort((a, b) => a.top - b.top);
      if (registry && typeof Highlight !== "undefined") { registry.set("script-comment", new Highlight(...ranges)); if (activeRange) { const h = new Highlight(activeRange); h.priority = 1; registry.set("script-comment-active", h); } else registry.delete("script-comment-active"); }
      root.querySelectorAll("[data-script-commented]").forEach((node) => node.removeAttribute("data-script-commented"));
      const anchors = composerOpen && activeAnchor ? [...visibleComments, activeAnchor] : visibleComments;
      anchors.forEach((comment) => {const block=root.querySelector<HTMLElement>(`[data-id="${CSS.escape(comment.blockId)}"]`);if(block&&(!registry||!rangeForQuote(block,comment.quote,comment.start)))block.setAttribute("data-script-commented", "id" in comment&&comment.id===activeCorrection?"active":"true");});
      let bottom = 0;
      const next: Record<string, number> = {};
      for (const entry of entries) {
        const top = Math.max(entry.top, bottom ? bottom + 12 : 0);
        next[entry.id] = top;
        bottom = top + (cardRefs.current[entry.id]?.offsetHeight ?? 150);
      }
      setPositions((previous) => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
      setRailHeight((previous) => previous === bottom ? previous : bottom);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update); };
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(root);
    Object.values(cardRefs.current).forEach((card) => { if (card) observer.observe(card); });
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", schedule); registry?.delete("script-comment"); registry?.delete("script-comment-active"); };
  }, [activeAnchor, blocks, visibleComments, composerOpen, ready,activeCorrection]);
  const addComment = async () => {
    if (!canComment || !activeAnchor || (!commentText.trim()&&!commentFiles.length)) return;
    if(isAd&&!writable&&!actual.content.some(b=>!!b&&typeof b==="object"&&"id" in b&&b.id===activeAnchor.blockId)){setCommentError("Blok naskah belum tersimpan. Minta pemilik menyimpan naskah dahulu.");return;}
    if(writable&&!(await flushActual())){setCommentError("Simpan naskah sebelum mengirim komentar.");return;}
    if(liveComments){if(await sendComment({block_id:activeAnchor.blockId,quote:activeAnchor.quote,quote_start:activeAnchor.start??null,body:commentText.trim(),mentions},commentFiles,setActiveCorrection)){setCommentText("");setCommentFiles([]);setMentions([]);setAnchor(null);setComposerOpen(false);}return;}
    const next: Comment = { id: crypto.randomUUID(), blockId: activeAnchor.blockId, quote: activeAnchor.quote, start: activeAnchor.start, author: me.nickname, authorId: me.id, text: commentText.trim(), at: new Date().toISOString(), resolved: false, replies: [] };
    persistComments([next, ...comments]); setActiveCorrection(next.id); setCommentText(""); setAnchor(null); setComposerOpen(false);
  };
  const addReply = async (id: string):Promise<boolean> => {
    const text = reply[id]?.trim()??"";const files=replyFiles[id]??[]; if (!canComment||(!text&&!files.length)) return false;
    if(liveComments){
      if(!(await sendComment({parent_id:id,body:text,mentions:replyMentions[id]??[]},files)))return false;
      setReply(prev=>({...prev,[id]:""}));setReplyMentions(prev=>({...prev,[id]:[]}));setReplyFiles(prev=>({...prev,[id]:[]}));setReplyTo(null);
      // Tombol "Minta revisi" dihapus (owner, 28 Des): balasan pemberi komentar pada revisi yang sudah diajukan
      // berarti masih ada yang kurang, jadi koreksi kembali ke "Belum direvisi" dan muncul lagi di penulis.
      const entry=comments.find(c=>c.id===id);
      if(entry&&!entry.resolved&&entry.revisionReady&&canCloseRevision(entry))await mutateComment({}, {id,value:false,ready:false});
      return true;
    }
    if(!text)return false;
    persistComments(comments.map((c) => c.id === id ? { ...c, replies: [...c.replies, { id: crypto.randomUUID(), author: me.nickname, authorId: me.id, text, at: new Date().toISOString() }] } : c));
    setReply((prev) => ({ ...prev, [id]: "" }));setReplyTo(null);return true;
  };
  const copy = async () => { try { await navigator.clipboard.writeText(`${title}\n\n${blocksToText(blocks)}`); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); } };
  // Dokumen request kembali ke detail request, bukan daftar naskah iklan.
  const back = peekBackHref ?? (requestDoc ? `/preview-dashboard/request-v3${theme==="dark"?"?tema=gelap":""}` : `/preview-dashboard/scripts-v3${isAd?"/ads":""}${fixture ? `?mode=fixture${theme === "dark" ? "&tema=gelap" : ""}` : operational?`?mode=operasional${theme==="dark"?"&tema=gelap":""}`:theme === "dark" ? "?tema=gelap" : ""}`);
  const pic = people.find((entry) => entry.id === properties.picId);
  const picOptions = operational?eligiblePeople:people.some((entry) => entry.id === me.id) ? people : [...people, me];
  const persistProperties = (next: LocalProperties) => {
    if (!canEdit) return;
    setProperties(next);
    if(operational){metaDirty.current=true;setMetaTick(t=>t+1);return;}
    try { localStorage.setItem(`${base}:properties`, JSON.stringify(next)); setSaveState("Metadata tersimpan di browser ini"); } catch { setSaveState("Properti lokal gagal disimpan"); }
  };
  const saveMetadata=async()=>{
    if(!writable||conflict||metaLock.current)return;
    if(isAd){
      metaLock.current=true;setMetaBusy(true);setMetaNotice("");
      try{if(!(await flushActual())){setMetaNotice("Simpan naskah terlebih dahulu.");return;}
        const ok=await save({platform:adPlatform});if(ok)metaDirty.current=false;
        setMetaNotice(ok?"":"Platform belum tersimpan.");
      }catch{setMetaNotice("Platform belum dapat dikonfirmasi tersimpan.");}
      finally{metaLock.current=false;setMetaBusy(false);}return;
    }
    if(!["draft","revisi","naskah_acc"].includes(properties.status))return setMetaNotice("Status naskah tidak valid.");
    if(properties.picId!==actual.pic_id&&properties.picId&&!eligiblePeople.some(p=>p.id===properties.picId))return setMetaNotice("PIC harus anggota Sosmed aktif.");
    const linkError=validateContentLinks(actual.platform,contentStatus,properties.finalVideo.trim(),properties.reference.trim(),properties.assets.trim());
    if(linkError)return setMetaNotice(linkError);
    if(publishAt&&(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(publishAt)||!Number.isFinite(Date.parse(publishAt+":00+07:00"))))return setMetaNotice("Jadwal WIB tidak valid.");
    metaLock.current=true;setMetaBusy(true);setMetaNotice("");
    try{
      if(!(await flushActual())){setMetaNotice("Simpan naskah terlebih dahulu.");return;}
      const currentWib=actual.publish_at?new Date(new Date(actual.publish_at).getTime()+7*3600000).toISOString().slice(0,16):"";
      const desired:Partial<ContentItem>={script_status:properties.status as ScriptStatus,pic_id:properties.picId,reference:properties.reference.trim(),assets:properties.assets.trim(),post_url:properties.finalVideo.trim()||null,publish_at:publishAt===currentWib?actual.publish_at:publishAt?publishAt+":00+07:00":null,production_status:production,thumbnail_status:thumbnail,content_status:contentStatus};
      const payload=Object.fromEntries(Object.entries(desired).filter(([k,v])=>actual[k as keyof ContentItem]!==v)) as Partial<ContentItem>;
      const ok=Object.keys(payload).length===0||await save(payload);
      if(ok)metaDirty.current=false;
      setMetaNotice(ok?"":"Pengaturan belum tersimpan.");
    }catch{setMetaNotice("Penyimpanan belum dapat dikonfirmasi. Muat ulang sebelum mencoba lagi.");}
    finally{metaLock.current=false;setMetaBusy(false);}
  };  // Pengaturan konten tersimpan otomatis (seperti Notion), 700 ms setelah perubahan terakhir.
  const saveMetaRef=useRef(saveMetadata);
  saveMetaRef.current=saveMetadata;
  useEffect(()=>{
    if(!metaTick||!writable)return;
    const t=setTimeout(()=>{ if(metaLock.current){setMetaTick(n=>n+1);return;} void saveMetaRef.current(); },700);
    return()=>clearTimeout(t);
  },[metaTick,writable]);

  useEffect(()=>{
    if(!peek||!registerPeekGuard)return;
    registerPeekGuard(async()=>{
      if(commentLock.current||metaLock.current||busy())return false;
      if(writable){
        if((pendingDraft.current||flushInFlight.current)&&!(await flushActual()))return false;
        if(metaDirty.current){await saveMetaRef.current();if(metaDirty.current||metaLock.current)return false;}
      }else if(!operational&&pendingDraft.current){
        try{if(timer.current)clearTimeout(timer.current);localStorage.setItem(`${base}:draft`,JSON.stringify(pendingDraft.current));pendingDraft.current=null;}catch{return false;}
      }
      return !commentLock.current&&!metaLock.current&&!busy()&&!pendingDraft.current;
    });
    return()=>registerPeekGuard(null);
  },[peek,registerPeekGuard,writable,operational,base,busy,flushActual]);
  const addDiscussion = async () => {
    const text = discussionText.trim();
    if (!canComment||(!text&&!discussionFiles.length)) return;
    if(liveComments){
      if(sendingUpdate&&!discussionMentions.length){setCommentError("Pilih anggota yang akan menerima update.");return;}
      if(writable&&!(await flushActual())){setCommentError("Simpan naskah sebelum mengirim update atau komentar.");return;}
      if(await sendComment({body:text,mentions:discussionMentions},discussionFiles)){setDiscussionText("");setDiscussionFiles([]);setDiscussionMentions([]);setSendingUpdate(false);}return;
    }
    const next = [...discussions, { id: crypto.randomUUID(), author: me.nickname, authorId: me.id, text, at: new Date().toISOString() }];
    setDiscussions(next); setDiscussionText("");
    try { localStorage.setItem(`${base}:discussions`, JSON.stringify(next)); } catch { setSaveState("Diskusi lokal gagal disimpan"); }
  };
  const localInput = (key: "finalVideo" | "target" | "angle" | "script" | "reference" | "assets", label: string) => <Input aria-label={label} value={properties[key]} readOnly={!canEdit} onChange={(event) => persistProperties({ ...properties, [key]: event.target.value })} placeholder="Empty" className="h-8 w-full min-w-0 rounded-md border-0 !bg-transparent !shadow-none px-1.5 py-1 text-[14px] font-normal hover:!bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)] focus:!bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)]" />;
  const existingValue = (value: string | null) => value ? isHttpUrl(value) ? <a href={value} target="_blank" rel="noreferrer" className="break-all underline decoration-[var(--s3-muted)] underline-offset-2">{value}</a> : value : <span className="font-normal text-[var(--s3-muted)]">Empty</span>;
  const selectedStatus = properties.statusOptions.find((option) => option.id === properties.status) ?? defaultStatusOptions.find((option) => option.id === properties.status) ?? defaultStatusOptions[0];
  const statusStyle = (option: StatusOption): CSSProperties => ({ backgroundColor: statusColors[option.color] + "29", color: "var(--s3-text)" });
  const updateStatus = (id: string, patch: Partial<Pick<StatusOption, "label" | "color">>) => persistProperties({ ...properties, statusOptions: properties.statusOptions.map((option) => option.id === id ? { ...option, ...patch } : option) });
  const addStatus = () => {
    const label = newStatus.trim();
    if (!label || properties.statusOptions.some((option) => option.label.toLowerCase() === label.toLowerCase())) return;
    persistProperties({ ...properties, statusOptions: [...properties.statusOptions, { id: crypto.randomUUID(), label, color: "gray" }] }); setNewStatus("");
  };
  const deleteStatus = (id: string) => {
    if (defaultStatusOptions.some((option) => option.id === id)) return;
    persistProperties({ ...properties, status: properties.status === id ? "draft" : properties.status, statusOptions: properties.statusOptions.filter((option) => option.id !== id) });
  };
  const metadata = [
    { id: "status", label: "Status", icon: Loader, value: canEdit ? <Select value={selectedStatus.id} onValueChange={(value) => persistProperties({ ...properties, status: value })}><SelectTrigger aria-label="Status" style={statusStyle(selectedStatus)} className="h-7 min-w-0 max-w-full rounded-full border-0 px-2.5 text-[13px] font-medium"><SelectValue /></SelectTrigger><SelectContent>{properties.statusOptions.map((option) => <SelectItem key={option.id} value={option.id}><span className="inline-flex items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: statusColors[option.color] }} />{option.label || "Tanpa nama"}</span></SelectItem>)}</SelectContent></Select> : <span style={statusStyle(selectedStatus)} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-medium"><span style={{ backgroundColor: statusColors[selectedStatus.color] }} className="size-2 rounded-full" />{selectedStatus.label}</span> },
    { id: "finalVideo", label: operational?"Link postingan":"Final Video", icon: Link2, value: localInput("finalVideo", operational?"Link postingan":"Final Video") },
    { id: "pic", label: "PIC", icon: Users, value: canEdit ? <Select value={properties.picId ?? "__no_pic__"} onValueChange={(value) => persistProperties({ ...properties, picId: value === "__no_pic__" ? null : value })}><SelectTrigger aria-label="PIC" className="h-8 min-w-0 max-w-full rounded-md border-0 bg-transparent px-1.5 font-normal"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__no_pic__">Empty</SelectItem>{properties.picId && !picOptions.some((entry) => entry.id === properties.picId) && <SelectItem value={properties.picId}>PIC saat ini</SelectItem>}{picOptions.map((entry) => <SelectItem key={entry.id} value={entry.id}><span className="inline-flex items-center gap-2"><Avatar name={entry.nickname} src={entry.avatar_url} size={23} />{entry.nickname}</span></SelectItem>)}</SelectContent></Select> : properties.picId ? <span className="inline-flex items-center gap-2"><Avatar name={person(properties.picId)} src={pic?.avatar_url} size={23} />{person(properties.picId)}</span> : existingValue(null) },
    { id: "reference", label: "Referensi", icon: Link2, value: canEdit ? localInput("reference", "Referensi") : existingValue(properties.reference) },
    { id: "target", label: "Target", icon: Target, value: localInput("target", "Target") },
    { id: "angle", label: "Angle", icon: Crosshair, value: localInput("angle", "Angle") },
    { id: "script", label: "Naskah", icon: Link2, value: localInput("script", "Naskah") },
    { id: "assets", label: "Files & media", icon: Paperclip, value: canEdit ? localInput("assets", "Files & media") : existingValue(properties.assets) },
    ...properties.custom.map((entry) => ({ id: entry.id, label: entry.label, icon: CircleDot, value: <Input aria-label={entry.label} value={entry.value} readOnly={!canEdit} placeholder="Empty" onChange={(event) => persistProperties({ ...properties, custom: properties.custom.map((property) => property.id === entry.id ? { ...property, value: event.target.value } : property) })} className="h-8 w-full min-w-0 rounded-md border-0 !bg-transparent !shadow-none px-1.5 py-1 text-[14px] font-normal hover:!bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)] focus:!bg-[color-mix(in_srgb,var(--s3-text)_6%,transparent)]" /> })),
  ];
  const canCloseRevision=(entry:Comment)=>entry.authorId===me.id||me.role==="super_admin";
  const jumpToRevision=(entry:Comment)=>{
    setActiveCorrection(entry.id);
    const cari=(id?:string|null)=>id?documentRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)??null:null;
    const asli=cari(entry.blockId),dekat=asli??cari(entry.revisionNextId);
    setJumpNote(asli?null:{id:entry.id,text:dekat?"Bagian ini sudah dihapus dari naskah. Ini posisi terdekatnya.":"Bagian ini sudah dihapus dari naskah."});
    dekat?.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
  };
  const changeRevision=async(entry:Comment,action:"ready"|"resolve"|"reopen"|"resolve-latest")=>{
    if(!liveComments||commentBusy)return;
    if(writable&&!(await flushActual())){setCommentError("Simpan naskah sebelum mengubah status revisi.");return;}
    if(action==="ready"){await mutateComment({}, {id:entry.id,value:false,ready:true});return;}
    if(action==="reopen"){if(await mutateComment({}, {id:entry.id,value:false}))setJustAcc(p=>new Set([...p].filter(x=>x!==entry.id)));return;}
    // Setelah pemeriksa melihat dan menyetujui isi terbaru, tanda "diajukan" yang lama dilepas dulu lalu di-ACC.
    if(action==="resolve-latest"&&!(await mutateComment({}, {id:entry.id,value:false,ready:false})))return;
    if(await mutateComment({}, {id:entry.id,value:true})){setJustAcc(p=>new Set(p).add(entry.id));return;}
    if(action==="resolve"&&lastCommentError.current.includes("berubah setelah diajukan")){setCommentError("");setAccLatest(entry.id);}
  };
  const toggleAcc=(entry:Comment)=>{
    if(!liveComments)return toggleLocal(entry.id);
    void changeRevision(entry,entry.resolved?"reopen":"resolve");
  };
  /** Bahan pop-up riwayat. Teks yang dicoret penulis dianggap sudah tidak dipakai. */
  const revisionView=(entry:Comment):RevisionView=>{
    const teks=(b:unknown[]|null|undefined)=>b==null?null:revisionText(tanpaCoretan(b) as unknown[]);
    const current=revisionBlocks(blocks,entry.blockId,entry.revisionBefore?entry.revisionNextId:undefined);
    const afterBlocks=entry.resolved&&entry.revisionAfter!=null?entry.revisionAfter:current;
    const after=teks(afterBlocks)??"";
    let kirim=0;
    return {id:entry.id,comment:entry.text||"(foto)",before:teks(entry.revisionBefore)??entry.quote,after,deleted:afterBlocks.length===0,
      drift:!entry.resolved&&!!entry.revisionReady&&entry.revisionAfter!=null&&revisionText(entry.revisionAfter)!==revisionText(current),
      events:[{label:`${entry.author} minta revisi`,at:date(entry.at)},...(entry.revisionHistory??[]).map(h=>{
        const isi=teks(h.after)??"";
        return h.event==="approved"?{label:`${person(h.by)} ACC`,at:date(h.at)}:{label:`${person(h.by)} mengirim revisi${++kirim>1?` ke-${kirim}`:""}`,at:date(h.at),text:isi!==after?isi:undefined};
      })]};
  };
  const replyForm=(entry:Discussion,placeholder:string)=>{const files=replyFiles[entry.id]??[];const add=(f:File[])=>setReplyFiles(prev=>({...prev,[entry.id]:tambahFoto(prev[entry.id]??[],f)}));return <div onPaste={canPhoto?e=>fotoDariTempel(e,add):undefined}>
    <MentionField label={`Balas komentar ${entry.author}`} value={reply[entry.id]??""} mentions={replyMentions[entry.id]??[]} people={mentionOptions} enabled={liveComments} onChange={(v,ids)=>{setReply(prev=>({...prev,[entry.id]:v}));setReplyMentions(prev=>({...prev,[entry.id]:ids}));}} placeholder={placeholder} className="h-10 w-full min-w-0 rounded-lg border border-[var(--s3-border)] bg-[var(--s3-card)] px-2 font-normal text-[14px]"/>
    <PhotoDrafts files={files} disabled={commentBusy} onRemove={i=>setReplyFiles(prev=>({...prev,[entry.id]:(prev[entry.id]??[]).filter((_,n)=>n!==i)}))}/>
    <div className="mt-1 flex items-center justify-between gap-2">{canPhoto?<PhotoButton label="Tambah foto ke balasan" disabled={commentBusy||files.length>=4} onAdd={add}/>:<span/>}<Button type="submit" size="sm" variant="secondary" disabled={commentBusy||(!reply[entry.id]?.trim()&&!files.length)}>{commentBusy&&files.length?"Mengirim…":"Kirim"}</Button></div>
  </div>;};
  const threadActions=(entry:Discussion)=>canComment?<>
          <form className="mt-3" onSubmit={e=>{e.preventDefault();void addReply(entry.id);}}>{replyForm(entry,"Balas… ketik @nama")}</form>
          {(writable||entry.authorId===me.id)&&<Button size="sm" variant="ghost" className="mt-2" disabled={commentBusy} onClick={() => void mutateComment({}, {id:entry.id,value:!entry.resolved})}>{entry.resolved ? "Buka kembali" : "Tandai selesai"}</Button>}
  </>:null;
  const toggleLocal=(id:string)=>persistComments(comments.map(c=>c.id===id?{...c,resolved:!c.resolved}:c));
  const fixtureHref = `/preview-dashboard/scripts-v3/fixture-ig-reels?mode=fixture${theme === "dark" ? "&tema=gelap" : ""}`;
  const flow=!!(embedded||peek||panelMode);
  // Di panel gabungan komentar tidak sejajar paragraf, jadi diurutkan mengikuti letaknya di naskah.
  const orderedComments=panelMode?[...visibleComments].sort((a,b)=>(positions[a.id]??0)-(positions[b.id]??0)):visibleComments;
  const composerCard=composerOpen && <div ref={(node) => { cardRefs.current.composer = node; }} className={`script-comment-card mb-3 p-3 text-[13px] ${flow?"!static":"xl:absolute xl:left-3 xl:right-3 xl:mb-0"}`} style={flow?undefined:{ top: positions.composer ?? 0 }}>
          <div className="flex items-center justify-between gap-2"><strong className="text-[13px]">{liveComments?"Komentar":"Komentar lokal"}</strong><button type="button" aria-label="Tutup komentar" onClick={() => setComposerOpen(false)} className="s3-focus grid size-6 place-items-center rounded-md text-[var(--s3-muted)] hover:bg-[var(--s3-soft)]"><X className="size-3.5"/></button></div>
          <div onPaste={canPhoto?e=>fotoDariTempel(e,f=>setCommentFiles(prev=>tambahFoto(prev,f))):undefined}><MentionField textareaRef={composerInputRef} label="Tulis komentar" value={commentText} mentions={mentions} people={mentionOptions} enabled={liveComments} onChange={(v,ids)=>{setCommentText(v);setMentions(ids);}} rows={3} placeholder={liveComments?"Tulis komentar atau @nama…":"Tulis komentar…"} className="script-comment-input mt-2 w-full min-w-0 resize-y rounded-md p-1.5 text-[13px] leading-relaxed outline-none"/>
          <PhotoDrafts files={commentFiles} disabled={commentBusy} onRemove={i=>setCommentFiles(prev=>prev.filter((_,n)=>n!==i))}/></div>
          <div className="mt-2 flex items-center justify-between gap-2">{canPhoto?<PhotoButton disabled={commentBusy||commentFiles.length>=4} onAdd={f=>setCommentFiles(prev=>tambahFoto(prev,f))}/>:<span/>}<Button size="sm" onClick={()=>void addComment()} disabled={commentBusy||!activeAnchor || (!commentText.trim()&&!commentFiles.length)}>{commentBusy&&commentFiles.length?"Mengirim…":liveComments?"Kirim komentar":"Simpan komentar lokal"}</Button></div>
        </div>;
  const balas=(id:string)=>{setSendingUpdate(false);setComposerOpen(false);setReplyTo(id);};
  // Panel QC memakai kolom tetap di bawah; tampilan lain membuka form di bawah komentarnya.
  const inlineReply=(entry:Discussion,placeholder:string)=>!panelMode&&replyTo===entry.id?<form className="mt-1" onSubmit={e=>{e.preventDefault();void addReply(entry.id);}}>{replyForm(entry,placeholder)}</form>:undefined;
  const withMenus=(replies:Reply[])=>replies.map(r=>({...r,menu:ownCommentMenu(r.id,r.authorId,r.text),editor:editingComment===r.id?ownCommentEditor(r.id):undefined}));
  const commentCard=(comment:Comment)=>{const stage=revisionStage(comment);const reviewer=liveComments?canCloseRevision(comment):canComment;return <div key={comment.id} ref={(node) => { cardRefs.current[comment.id] = node; }}
          className={flow?"":"mb-4 xl:absolute xl:left-3 xl:right-3 xl:mb-0"} style={flow?undefined:{ top: positions[comment.id] ?? 0 }}>
          <CommentThread comment={{...comment,replies:withMenus(comment.replies)}} busy={commentBusy} avatarFor={avatarFor} fullDate={date} active={activeCorrection===comment.id}
            onJump={()=>jumpToRevision(comment)} jumpNote={jumpNote?.id===comment.id?jumpNote.text:undefined} place={panelMode?`“${comment.quote.replace(/\s+/g," ")}”`:undefined}
            status={stage==="review"?statusKoreksi(stage,reviewer):undefined}
            menu={[...ownCommentMenu(comment.id,comment.authorId,comment.text),{label:"Riwayat revisi",onClick:()=>setHistoryFor(comment.id)}]}
            editor={editingComment===comment.id?ownCommentEditor(comment.id):undefined}
            onReply={canComment&&!comment.resolved?()=>replyTo===comment.id&&!panelMode?setReplyTo(null):balas(comment.id):undefined}
            replyForm={canComment&&!comment.resolved?inlineReply(comment,liveComments&&stage==="review"&&reviewer?"Masih kurang? Tulis di sini…":"Tulis balasan…"):undefined}
            acc={reviewer?{done:stage==="done",onToggle:()=>toggleAcc(comment)}:undefined}
            submit={liveComments&&stage==="open"&&writable&&!reviewer?()=>void changeRevision(comment,"ready"):undefined}
            doneText={stage==="done"&&!reviewer?"Sudah ACC":undefined}/>
        </div>;};
  const commentCards=orderedComments.map(commentCard);
  const hiddenDone=commentFilter==="active"?comments.filter(c=>c.resolved&&!visibleComments.includes(c)):[];
  const notes=[...discussions].sort((a,b)=>Number(!!a.resolved)-Number(!!b.resolved)||b.at.localeCompare(a.at));
  const shownNotes=allNotes?notes:notes.filter(n=>!n.resolved).slice(0,2);
  const LIPAT="s3-focus flex min-h-10 cursor-pointer items-center gap-3 rounded text-[12.5px] font-semibold text-[var(--s3-muted)] hover:text-[var(--s3-text)] max-md:min-h-11";
  const lipat=(open:boolean,toggle:()=>void,label:string)=><button type="button" aria-expanded={open} onClick={toggle} className={LIPAT}><span aria-hidden className="h-px w-6 bg-[var(--s3-muted)]"/>{label}</button>;
  const panelComments=panelMode?<div className="script-document space-y-5">
    {!liveComments&&<p className="text-[12px] text-[var(--s3-muted)]">Komentar hanya tersimpan di browser ini.</p>}
    {shownNotes.map(entry=><CommentThread key={entry.id} comment={{...entry,replies:withMenus(entry.replies??[])}} busy={commentBusy} avatarFor={avatarFor} fullDate={date}
      menu={[...ownCommentMenu(entry.id,entry.authorId,entry.text),...(liveComments&&canComment&&(writable||entry.authorId===me.id)?[{label:entry.resolved?"Buka kembali":"Tandai selesai",disabled:commentBusy,onClick:()=>void mutateComment({}, {id:entry.id,value:!entry.resolved})}]:[])]}
      editor={editingComment===entry.id?ownCommentEditor(entry.id):undefined} doneText={entry.resolved?"Selesai":undefined}
      onReply={canComment&&liveComments&&!entry.resolved?()=>balas(entry.id):undefined}/>)}
    {notes.length>notes.filter(n=>!n.resolved).slice(0,2).length&&lipat(allNotes,()=>setAllNotes(v=>!v),allNotes?"Ringkas catatan":`Lihat semua catatan (${notes.length})`)}
    {commentCards}
    {!orderedComments.length&&<p className="py-5 text-center text-[13px] text-[var(--s3-muted)]">{comments.length?"Semua komentar sudah ACC.":canComment?"Belum ada komentar. Blok teks di naskah untuk berkomentar.":"Belum ada komentar."}</p>}
    {hiddenDone.length>0&&lipat(showDone,()=>setShowDone(v=>!v),showDone?"Sembunyikan yang sudah ACC":`Lihat yang sudah ACC (${hiddenDone.length})`)}
    {showDone&&hiddenDone.map(commentCard)}
  </div>:null;
  // Satu kolom untuk komentar pada teks terpilih, balasan, dan catatan umum (ala IG/TikTok).
  const target=replyTo?comments.find(c=>c.id===replyTo&&!c.resolved)??discussions.find(d=>d.id===replyTo&&!d.resolved):undefined;
  const menulis=target?{
    info:<>Membalas <b className="font-semibold text-[var(--s3-text)]">{target.author}</b></>,batal:()=>setReplyTo(null),placeholder:"Tulis balasan…",
    text:reply[target.id]??"",ids:replyMentions[target.id]??[],files:replyFiles[target.id]??[],
    ubah:(v:string,ids:string[])=>{setReply(p=>({...p,[target.id]:v}));setReplyMentions(p=>({...p,[target.id]:ids}));},
    foto:(fn:(f:File[])=>File[])=>setReplyFiles(p=>({...p,[target.id]:fn(p[target.id]??[])})),kirim:()=>void addReply(target.id),siap:true,
  }:composerOpen&&activeAnchor?{
    info:<>Mengomentari <b className="font-semibold text-[var(--s3-text)]">“{activeAnchor.quote.replace(/\s+/g," ")}”</b></>,batal:()=>setComposerOpen(false),placeholder:"Apa yang perlu direvisi?",
    text:commentText,ids:mentions,files:commentFiles,ubah:(v:string,ids:string[])=>{setCommentText(v);setMentions(ids);},foto:(fn:(f:File[])=>File[])=>setCommentFiles(fn),kirim:()=>void addComment(),siap:true,
  }:{
    info:sendingUpdate?<>Tag penerima dengan @nama. Naskah disimpan dulu sebelum notifikasi dikirim.</>:null,batal:()=>setSendingUpdate(false),placeholder:"Tambah komentar…",
    text:discussionText,ids:discussionMentions,files:discussionFiles,ubah:(v:string,ids:string[])=>{setDiscussionText(v);setDiscussionMentions(ids);},foto:(fn:(f:File[])=>File[])=>setDiscussionFiles(fn),kirim:()=>void addDiscussion(),siap:!sendingUpdate||!!discussionMentions.length,
  };
  const bolehKirim=!commentBusy&&menulis.siap&&(!!menulis.text.trim()||!!menulis.files.length);
  const panelComposer=panelMode?<div>
    {commentError&&<p role="alert" className="pt-2 text-[13px] text-[var(--s3-bad)]">{commentError} <button type="button" className="underline" onClick={()=>void refreshComments()}>Muat ulang</button></p>}
    {mentionLoadError&&<p role="status" className="pt-2 text-xs text-[var(--s3-warn)]">Daftar mention belum lengkap. Muat ulang jika anggota tidak ditemukan.</p>}
    {canComment&&<form onPaste={canPhoto?e=>fotoDariTempel(e,f=>menulis.foto(p=>tambahFoto(p,f))):undefined} onSubmit={e=>{e.preventDefault();if(bolehKirim)menulis.kirim();}}>
      {menulis.info&&<p className="flex items-center justify-between gap-3 pt-2 text-[12.5px] text-[var(--s3-muted)]"><span className={sendingUpdate&&!target?"":"min-w-0 truncate"}>{menulis.info}</span><button type="button" onClick={menulis.batal} className="s3-focus min-h-8 shrink-0 cursor-pointer rounded font-semibold hover:text-[var(--s3-text)] max-md:min-h-11">Batal</button></p>}
      <PhotoDrafts files={menulis.files} disabled={commentBusy} onRemove={i=>menulis.foto(p=>p.filter((_,n)=>n!==i))}/>
      <div className="flex items-end gap-1">
        {canPhoto&&<span className="-ml-2 grid h-12 place-items-center"><PhotoButton label="Tambah foto" disabled={commentBusy||menulis.files.length>=4} onAdd={f=>menulis.foto(p=>tambahFoto(p,f))}/></span>}
        <MentionField id={discussionFieldId} up rows={1} textareaRef={composerInputRef} label={target?`Balas komentar ${target.author}`:composerOpen&&activeAnchor?"Tulis komentar":"Tambah komentar"} value={menulis.text} mentions={menulis.ids} people={mentionOptions} enabled={liveComments} onChange={menulis.ubah} onEnter={()=>{if(bolehKirim)menulis.kirim();}} placeholder={menulis.placeholder} className="comment-composer-field"/>
        <button type="submit" disabled={!bolehKirim} className="s3-focus h-12 shrink-0 cursor-pointer rounded-md px-1 text-[14px] font-semibold text-[var(--s3-action-text)] disabled:cursor-default disabled:text-[var(--s3-muted)]">{commentBusy&&menulis.files.length?"Mengirim…":"Kirim"}</button>
      </div>
    </form>}
  </div>:null;
  const panelMenu:MenuItem[]=panelMode&&liveComments&&canComment?[{label:"Tag & kirim update",onClick:startUpdate}]:[];
  const accEntry=accLatest?comments.find(c=>c.id===accLatest):undefined;
  const historyEntries=historyFor==="semua"?visibleComments:comments.filter(c=>c.id===historyFor);
  const popups=<>
    <RevisionHistoryDialog open={historyFor!==null} onClose={()=>setHistoryFor(null)} views={historyEntries.map(revisionView)}/>
    <RevisionHistoryDialog open={!!accEntry} onClose={()=>setAccLatest(null)} title="ACC versi yang sekarang?" views={accEntry?[revisionView(accEntry)]:[]}
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={()=>setAccLatest(null)}>Batal</Button><Button disabled={commentBusy} onClick={()=>{const e=accEntry;setAccLatest(null);if(e)void changeRevision(e,"resolve-latest");}}>ACC versi ini</Button></div>}/>
  </>;
  const body = <>
    {popups}
    <LinkPreviewLayer />
    <div className={qcPanel ? (embedded||peek?"flex min-w-0 flex-col":"flex min-w-0 flex-col lg:flex-row lg:items-start") : "contents"}>
    <div className={`${qcPanel ? "min-w-0 flex-1 " : ""}script-document grid min-w-0 gap-0 bg-[var(--s3-card)] ${!flow&&(visibleComments.length || composerOpen) ? "xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,780px)_minmax(0,1fr)]" : "grid-cols-1"} ${embedded?"!bg-transparent":""}`}>
      <article ref={documentRef} data-link-preview className={`script-document-canvas min-w-0 ${(embedded||peek)?"px-0 py-2":"min-h-[calc(100dvh-150px)] px-5 py-10 sm:px-8 lg:py-14"} ${!flow&&(visibleComments.length || composerOpen) ? "2xl:col-start-2" : ""}`}>
        <div className="mx-auto w-full max-w-[740px]">
        {operational&&!fixture&&<div className="mb-4 flex justify-end"><ShareScriptButton kind={isAd?"ad":"content"} id={item.id} canShare={writable}/></div>}
        {!embedded&&<textarea ref={titleRef} rows={1} aria-label="Judul naskah" value={title} readOnly={!canEdit} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} onChange={(event) => { const v = event.target.value.replace(/\n/g, " "); setTitle(v); saveDraft(v, blocks); }}
          className="block h-auto w-full resize-none overflow-hidden break-words rounded-none border-0 !bg-transparent !shadow-none p-0 text-[30px] font-bold leading-tight tracking-tight text-[var(--s3-text)] placeholder:text-[var(--s3-muted)] focus-visible:outline-none sm:text-[40px]" placeholder="Tanpa judul" />}
        {!embedded&&qc&&qcBase&&<NaskahQcBar qc={qc} qcBase={qcBase} naskahId={item.id} hideAction={!!qcPanel&&qc.status!=="acc"} hideStatus={isAd&&!requestDoc} />}
        {operational&&!writable&&<p className="mt-2 text-[12px] text-[var(--s3-warn)]">Anda tidak punya akses untuk mengubah naskah ini.</p>}{conflict&&<div role="alert" className="s3-nested p-3 text-xs">Versi naskah berubah. Salin isi yang belum tersimpan sebelum muat ulang. <Button size="sm" variant="secondary" onClick={reload}>Muat ulang</Button></div>}{error&&<p role="alert" className="text-[12px] text-[var(--s3-bad)]">{error}</p>}
        {/* Naskah iklan: properti di atas isi naskah (platform, PIC, pembuat, terakhir diubah). */}
        {isAd&&!requestDoc&&<>
          <DetailSummary>
            <DetailSummaryField icon={CircleDot} label="Status">
              <span className="inline-block px-1.5 py-1"><NTag tone={qc?.status==="acc"?"green":qc?.status==="menunggu"?"blue":qc?.status==="revisi"?"orange":qc?.status==="ditolak"?"red":"gray"}>{qc?.status?QC_STATUS_LABEL[qc.status]:"Belum ada QC"}</NTag></span>
            </DetailSummaryField>
            <DetailSummaryField icon={List} label="Platform">
              <NotionSelect label="Platform iklan" value={adPlatform} disabled={!canEdit} onChange={v=>{if(v&&AD_PLATFORMS.includes(v as AdPlatform)&&v!==adPlatform){setAdPlatform(v as AdPlatform);metaDirty.current=true;setMetaTick(t=>t+1);}}} options={AD_PLATFORMS.map(v=>({value:v,label:AD_PLATFORM_LABEL[v],tone:v==="instagram"?"green" as const:v==="tiktok"?"blue" as const:v==="youtube"?"red" as const:"gray" as const}))}/>
            </DetailSummaryField>
          </DetailSummary>
          <DetailProperties>
            <DetailPropertyRow icon={Users} label="PIC utama"><NotionSelect label="PIC utama" value={adPic} disabled={!canEdit} onChange={v=>{setAdPic(v);void save({pic_id:v} as unknown as Partial<EditorSaveRow>);}} options={people.map(e=>({value:e.id,label:e.nickname,tone:"gray" as const}))}/></DetailPropertyRow>
            <DetailPropertyRow icon={Pencil} label="Dibuat oleh"><span className="flex items-center gap-2 px-1.5"><Avatar name={person(item.created_by)} src={avatarFor(item.created_by)} size={22}/>{person(item.created_by)}</span></DetailPropertyRow>
            <DetailPropertyRow icon={CalendarDays} label="Terakhir diubah"><span className="px-1.5">{date(actual.updated_at)}</span></DetailPropertyRow>
          </DetailProperties>
          {metaNotice&&<p role="status" className="mt-2 text-xs">{metaNotice}</p>}
        </>}
        {requestDoc?.info}
        {!isAd&&!operational&&<dl className="mt-4 space-y-0.5 text-[14px]">
          {metadata.filter(m=>!operational||["status","finalVideo","pic","reference","assets"].includes(m.id)).map(({ id, label, icon: Icon, value }) => <div key={id}>
            <div className="group grid min-h-9 min-w-0 grid-cols-[122px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[155px_minmax(0,1fr)]">
              <dt className="min-w-0 text-[var(--s3-muted)]">{canEdit && !operational ? <button type="button" aria-label={`Edit property ${properties.labels[id] ?? label}`} title="Edit property" aria-expanded={editingProperty === id} onClick={() => { setEditingProperty(editingProperty === id ? null : id); setNewStatus(""); }} className="flex w-full min-w-0 items-center gap-2 rounded px-1 py-1.5 text-left hover:bg-[var(--s3-nested)] focus-visible:bg-[var(--s3-nested)]"><Icon className="size-4 shrink-0" strokeWidth={1.9} aria-hidden /><span className="min-w-0 flex-1 truncate">{properties.labels[id] ?? label}</span><Pencil className="size-3 shrink-0 opacity-70" aria-hidden /></button> : <span className="flex items-center gap-2.5"><Icon className="size-4 shrink-0" strokeWidth={1.9} aria-hidden />{properties.labels[id] ?? label}</span>}</dt>
              <dd className="m-0 min-w-0 break-words text-[var(--s3-text)]">{value}</dd>
            </div>
            {canEdit && !operational && editingProperty === id && <dd className="my-2 max-w-[440px] rounded-xl border border-[var(--s3-border)] bg-[var(--s3-card)] p-3 text-[13px] shadow-sm">
              <div className="mb-3 flex items-center justify-between"><strong>Edit property</strong><button type="button" aria-label="Tutup Edit property" onClick={() => setEditingProperty(null)} className="rounded p-1 hover:bg-[var(--s3-nested)]"><X className="size-4" /></button></div>
              <label className="mb-1 block text-[12px] text-[var(--s3-muted)]" htmlFor={`property-label-${id}`}>Property name</label>
              <Input id={`property-label-${id}`} value={properties.labels[id] ?? label} maxLength={60} onChange={(event) => persistProperties({ ...properties, labels: { ...properties.labels, [id]: event.target.value } })} onBlur={() => { if (!(properties.labels[id] ?? label).trim()) persistProperties({ ...properties, labels: { ...properties.labels, [id]: label } }); }} className="h-9 w-full rounded-lg px-2 font-normal" />
              {id === "status" && <div className="mt-4 border-t border-[var(--s3-border)] pt-3">
                <div className="mb-2 font-semibold">Status options</div>
                <div className="space-y-2">{properties.statusOptions.map((option) => <div key={option.id} className="flex min-w-0 items-center gap-2">
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: statusColors[option.color] }} />
                  <Input aria-label={`Nama status ${option.label}`} value={option.label} maxLength={40} onChange={(event) => updateStatus(option.id, { label: event.target.value })} onBlur={() => { if (!option.label.trim()) updateStatus(option.id, { label: defaultStatusOptions.find((entry) => entry.id === option.id)?.label ?? "Status baru" }); }} className="h-8 min-w-0 flex-1 rounded-lg px-2 font-normal" />
                  <Select value={option.color} onValueChange={(color) => updateStatus(option.id, { color: color as StatusColor })}><SelectTrigger aria-label={`Warna status ${option.label}`} className="h-8 min-w-[104px] shrink-0 rounded-lg px-2 text-[12px] font-medium"><SelectValue /></SelectTrigger><SelectContent>{(Object.keys(statusColors) as StatusColor[]).map((color) => <SelectItem key={color} value={color}><span className="inline-flex items-center gap-2 capitalize"><span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: statusColors[color] }} />{color}</span></SelectItem>)}</SelectContent></Select>
                  {!defaultStatusOptions.some((entry) => entry.id === option.id) && <button type="button" aria-label={`Hapus status ${option.label}`} onClick={() => deleteStatus(option.id)} className="rounded p-1 text-[var(--s3-bad)] hover:bg-[var(--s3-bad-soft)]"><Trash2 className="size-4" /></button>}
                </div>)}</div>
                <form className="mt-3 flex items-center gap-2" onSubmit={(event) => { event.preventDefault(); addStatus(); }}><Input aria-label="Nama status baru" value={newStatus} onChange={(event) => setNewStatus(event.target.value)} maxLength={40} placeholder="Nama status baru" className="h-9 min-w-0 flex-1 rounded-lg px-2 font-normal" /><Button type="submit" size="sm" disabled={!newStatus.trim() || properties.statusOptions.some((option) => option.label.toLowerCase() === newStatus.trim().toLowerCase())}><Plus className="size-3.5" /> Add status</Button></form>
                <p className="mt-2 text-[11px] text-[var(--s3-muted)]">Opsi tambahan dan warna hanya untuk preview lokal; tidak mengubah status workflow database.</p>
              </div>}
              {properties.custom.some((entry) => entry.id === id) && <button type="button" onClick={() => { persistProperties({ ...properties, custom: properties.custom.filter((entry) => entry.id !== id) }); setEditingProperty(null); }} className="mt-3 flex items-center gap-2 text-[var(--s3-bad)]"><Trash2 className="size-4" /> Delete property</button>}
            </dd>}
          </div>)}
        </dl>}
        {!isAd&&canEdit && !operational && (newProperty === null ? <button type="button" onClick={() => setNewProperty("")} className="mt-2 flex items-center gap-2.5 text-[14px] text-[var(--s3-muted)] hover:text-[var(--s3-text)]"><Plus className="size-4" /> Add a property</button> : <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={(event) => { event.preventDefault(); const label = newProperty.trim(); if (!label) return; persistProperties({ ...properties, custom: [...properties.custom, { id: crypto.randomUUID(), label, value: "" }] }); setNewProperty(null); }}><Input aria-label="Nama properti baru" autoFocus value={newProperty} onChange={(event) => setNewProperty(event.target.value)} placeholder="Property name" maxLength={60} className="h-9 min-w-0 flex-1 rounded-lg px-2 font-normal" /><Button type="submit" size="sm" disabled={!newProperty.trim()}>Add</Button><Button type="button" size="sm" variant="ghost" onClick={() => setNewProperty(null)}>Cancel</Button></form>)}
        {!isAd&&operational&&(()=>{
          const meta=(id:string)=>metadata.find(m=>m.id===id)?.value;
          const mark=()=>{metaDirty.current=true;setMetaTick(t=>t+1);};
          return <ContentExtras item={item} canEdit={canEdit} pillars={pillars} canDelete={canDelete} backHref={back} persist={patch=>save(patch as Partial<EditorSaveRow>)}>{(x)=><div className="mt-5 text-[14px]">
            <div className="grid grid-cols-2 gap-x-6">
              <div><p className="flex items-center gap-2 text-[14px] font-semibold text-[var(--s3-muted)]"><CircleDot className="size-4" aria-hidden />Status Naskah</p><div className="mt-1 min-h-8"><NotionSelect property="script_status" label="Status Naskah" value={properties.status} disabled={!canEdit} onChange={v=>{if(v)persistProperties({...properties,status:v});}} options={properties.statusOptions.map(o=>({value:o.id,label:o.label,tone:o.color}))}/></div></div>
              <div><p className="flex items-center gap-2 text-[14px] font-semibold text-[var(--s3-muted)]"><CircleDot className="size-4" aria-hidden />Status Konten</p><div className="mt-1 min-h-8"><ChipSelect property="content_status" label="Status Konten" value={contentStatus} options={CONTENT_LABEL} tone={contentTone} disabled={!canEdit} onChange={v=>{setContentStatus(v as ContentStatus|null);mark();}}/></div></div>
            </div>
            <h2 className="mb-1 mt-8 text-[14px] font-semibold text-[var(--s3-muted)]">Properties</h2>
            <dl className="space-y-0.5">
              <PropRow icon={List} label="Platform"><Tag tone="green">{PLATFORM_LABEL[item.platform]}</Tag></PropRow>
              <PropRow icon={CircleDot} label="Pillar">{x.pillar}</PropRow>
                            <PropRow icon={Paperclip} label="Asset"><NotionLinkField label="Asset" value={properties.assets} disabled={!canEdit} onChange={v=>persistProperties({...properties,assets:v})}/></PropRow>
              <PropRow icon={Link2} label="Referensi"><NotionLinkField label="Referensi" value={properties.reference} disabled={!canEdit} onChange={v=>persistProperties({...properties,reference:v})}/></PropRow>
              <PropRow icon={ImageIcon} label="Thumbnail">{x.thumbnail}</PropRow>
              <PropRow icon={CircleDot} label="Status Thumbnail"><ChipSelect property="thumbnail_status" label="Status Thumbnail" value={thumbnail} options={THUMB_LABEL} tone={thumbTone} disabled={!canEdit} onChange={v=>{setThumbnail(v as ThumbnailStatus|null);mark();}}/></PropRow>
              <PropRow icon={Users} label="PIC"><NotionSelect label="PIC" value={properties.picId} disabled={!canEdit} onChange={v=>persistProperties({...properties,picId:v})} options={picOptions.map(e=>({value:e.id,label:e.nickname,tone:"gray" as const}))}/></PropRow>
              <PropRow icon={Loader} label="Status"><ChipSelect property="production_status" label="Status" value={production} options={PRODUCTION_LABEL} tone={productionTone} disabled={!canEdit} onChange={v=>{setProduction(v as ProductionStatus|null);mark();}}/></PropRow>
              <PropRow icon={CalendarDays} label="Publish Date"><NotionDate label="Publish Date" value={publishAt} disabled={!canEdit} onChange={v=>{setPublishAt(v);mark();}}/></PropRow>
              <PropRow icon={CircleDot} label="Format">{x.format}</PropRow>
              <PropRow icon={Link2} label="Link postingan"><NotionLinkField label="Link postingan" value={properties.finalVideo} disabled={!canEdit} onChange={v=>persistProperties({...properties,finalVideo:v})}/></PropRow>
            </dl>
            <div className="mt-4 flex flex-wrap items-center gap-3">{x.remove}</div>
            {metaNotice&&<p role="status" className="mt-2 text-xs">{metaNotice}</p>}{x.msg}
          </div>}</ContentExtras>;
        })()}
        {!panelMode&&<section className="mt-8 border-b-2 border-[var(--s3-line)] pb-6">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><h2 className="text-[14px] font-medium text-[var(--s3-muted)]">{liveComments?"Diskusi":"Diskusi lokal"}</h2>{canComment&&liveComments&&<Button type="button" variant="secondary" size="sm" onClick={startUpdate}><Users className="size-3.5"/>Tag &amp; kirim update</Button>}</div>
          {canComment&&liveComments&&<p className="mb-2 text-[11px] text-[var(--s3-muted)]">Ketik @nama lalu pilih anggota untuk mengirim notifikasi.</p>}
          {mentionLoadError&&<p role="status" className="text-xs text-[var(--s3-warn)]">Daftar mention belum lengkap. Muat ulang jika anggota tidak ditemukan.</p>}
          {sendingUpdate&&<div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--s3-soft)] px-2 py-1.5 text-xs"><span>Pilih penerima update. Naskah disimpan sebelum notifikasi dikirim.</span><Button type="button" size="sm" variant="ghost" onClick={()=>setSendingUpdate(false)}>Batal</Button></div>}
          {!liveComments&&<p className="mb-3 text-[11px] text-[var(--s3-muted)]">Hanya di browser ini.</p>}
          {discussions.map((entry) => <div key={entry.id} className="mb-3 flex gap-2 text-[13px]"><Avatar name={entry.author} src={avatarFor(entry.authorId)} size={24} /><div className="min-w-0"><strong>{entry.author}</strong><span className="ml-2 text-[11px] text-[var(--s3-muted)]">{date(entry.at)}</span><CommentText text={entry.text} className="whitespace-pre-wrap break-words"/><CommentPhotos images={entry.images} author={entry.author}/>{entry.replies?.map(r=><div key={r.id} className="mt-2 border-l-2 border-[var(--s3-brand)] pl-2"><strong>{r.author}</strong><CommentText text={r.text} className="whitespace-pre-wrap"/><CommentPhotos images={r.images} author={r.author}/></div>)}{liveComments&&threadActions(entry)}</div></div>)}
          {canComment&&<div onPaste={canPhoto?e=>fotoDariTempel(e,f=>setDiscussionFiles(prev=>tambahFoto(prev,f))):undefined}><form className="flex items-center gap-2.5" onSubmit={(event) => { event.preventDefault(); void addDiscussion(); }}><Avatar name={me.nickname} src={me.avatar_url} size={25} /><MentionField id={discussionFieldId} label="Tulis diskusi" value={discussionText} mentions={discussionMentions} people={mentionOptions} enabled={liveComments} onChange={(v,ids)=>{setDiscussionText(v);setDiscussionMentions(ids);}} placeholder={liveComments?"Tulis komentar atau @nama…":"Tulis catatan lokal…"} className="h-8 w-full min-w-0 rounded-md border-0 bg-transparent px-1 py-1 text-[14px] font-normal"/>{canPhoto&&<PhotoButton label="Tambah foto ke diskusi" disabled={commentBusy||discussionFiles.length>=4} onAdd={f=>setDiscussionFiles(prev=>tambahFoto(prev,f))}/>}{(discussionText.trim()||!!discussionFiles.length) && <Button type="submit" size="sm" disabled={commentBusy||(sendingUpdate&&!discussionMentions.length)}>{sendingUpdate?"Kirim update":liveComments?"Kirim":"Simpan lokal"}</Button>}</form><PhotoDrafts files={discussionFiles} disabled={commentBusy} onRemove={i=>setDiscussionFiles(prev=>prev.filter((_,n)=>n!==i))}/></div>}
        </section>}
        {!panelMode&&commentError&&<p role="alert" className="text-xs text-[var(--s3-bad)]">{commentError} <button type="button" className="underline" onClick={()=>void refreshComments()}>Muat ulang</button></p>}
        <p className="mt-3 text-[11px] text-[var(--s3-muted)]">{saveState}{!liveComments&&" · Metadata & diskusi hanya lokal."}</p>
        {!!comments.length&&<div className="mt-5 space-y-3"><div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="ghost" onClick={()=>setHistoryFor("semua")}>Lihat perubahan</Button><Select value={commentFilter} onValueChange={v=>setCommentFilter(v as typeof commentFilter)}><SelectTrigger aria-label="Filter komentar" className="h-8 w-44"><SelectValue/></SelectTrigger><SelectContent>{[["active","Komentar aktif"],["all","Semua komentar"],["open","Belum direvisi"],["review","Menunggu dicek"],["done","Sudah ACC"]].map(([v,l])=><SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select><span className="text-xs text-[var(--s3-muted)]">{visibleComments.length}/{comments.length} komentar</span></div></div>}
        <div className="mt-7" onClick={event=>{
          if(!(event.target instanceof HTMLElement)||!window.getSelection()?.isCollapsed)return;
          const block=event.target.closest<HTMLElement>("[data-id]");
          if(!block||!documentRef.current?.contains(block))return;
          const matches=visibleComments.filter(c=>{
            // Kutipan bisa melintasi beberapa paragraf: cek sorotan dari blok awal komentar, bukan hanya blok yang diklik.
            const own=c.blockId===block.dataset.id?block:documentRef.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(c.blockId)}"]`);
            if(!own)return false;
            const range=rangeForQuote(own,c.quote,c.start);
            return range?Array.from(range.getClientRects()).some(r=>event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom):own===block&&block.hasAttribute("data-script-commented");
          });
          if(matches.length){setActiveCorrection(matches[0].id);cardRefs.current[matches[0].id]?.scrollIntoView({behavior:"smooth",block:"nearest"});}
        }}>{writable&&liveComments&&<p className="mb-2 text-[11px] text-[var(--s3-muted)]">Ketik @ di isi naskah untuk menandai anggota. Notifikasi dikirim setelah tersimpan.</p>}{ready && <BlockEditor key={editorKey} initial={blocks} userId={me.id} taskScope={requestDoc?"project":undefined} editable={canEdit} allowUpload={writable && !fixture} mentionPeople={writable&&liveComments?mentionOptions:undefined} useSpvTheme
          onComment={canComment?(selected) => { if (selected) { setReplyTo(null); setSendingUpdate(false); setAnchor(selected); setComposerOpen(true); } }:undefined}
          onReady={editorReady} onChange={(next) => { setBlocks(next); saveDraft(title, next); }} />}</div>
        </div>
      </article>
      {!panelMode&&(visibleComments.length > 0 || composerOpen) && <aside className={`script-comments-rail relative min-w-0 bg-[var(--s3-card)] p-3 sm:p-4 ${flow?"!h-auto !max-w-none":"2xl:w-full 2xl:max-w-[320px]"}`}
        style={{ "--script-comment-rail-height": `${railHeight + 24}px` } as CSSProperties} aria-label="Komentar naskah">
        {!liveComments&&<p className="mb-3 text-[11px] text-[var(--s3-muted)]">Komentar hanya tersimpan di browser ini.</p>}
        {composerCard}
        {commentCards}
      </aside>}
    </div>
    {qcPanel && <div className={embedded||peek?"min-w-0":"qc-side-panel min-w-0 lg:sticky lg:top-0 lg:flex lg:h-[100dvh] lg:shrink-0"}><ScriptCommentsContext.Provider value={panelMode?{node:panelComments,composer:panelComposer,writing:!!menulis.info,menu:panelMenu,avatarFor,open:comments.filter(c=>!c.resolved).length}:null}><ScriptReviewContext.Provider value={{id:item.id,kind:isAd?"ad":"content",version:actual.updated_at,ready:!pendingDraft.current&&!busy()&&!metaDirty.current&&!conflict&&!isNewerVersion(item.updated_at,actual.updated_at)&&blocksToText(actual.content)===blocksToText(blocks)}}>{qcPanel}</ScriptReviewContext.Provider></ScriptCommentsContext.Provider></div>}
    </div>
  </>;
  return embedded||peek?body:<AppShell role={me.role} teamSlug={teamSlug} activeHref={requestDoc?"/request":"/naskah"} initialTheme={theme} dataFixture={fixture}>{body}{pageVersion.overlay}</AppShell>;
}
