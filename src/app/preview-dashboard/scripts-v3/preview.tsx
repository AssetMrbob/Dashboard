"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { pesanError } from "@/lib/errors";
import { canOperateContent, validContentPlatform } from "@/lib/content-operational";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, LayoutGrid, List, Search } from "lucide-react";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Pill, Section } from "@/components/spv3/kit";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { PLATFORM_LABEL, SCRIPT_LABEL, type ContentItem } from "@/lib/content";
import type { Profile } from "@/lib/types";
import { TEMPLATES } from "@/app/(app)/naskah/naskah-dashboard";

const categories = ["semua", "instagram", "tiktok", "youtube", "iklan", "request"] as const;
type LocalSeed = { id: string; title: string; platform: string; blocks: unknown[]; template: string };

export function ScriptsPreview({ me, teamSlug, members, items, theme, fixture = false, operational=false }: { me: Profile; teamSlug?: string; members: Profile[]; items: ContentItem[]; theme: "light" | "dark"; fixture?: boolean; operational?:boolean }) {
  const router = useRouter();
  const writable=canOperateContent(operational,fixture,teamSlug,me.role);
  const busy=useRef(false);
  const [creating,setCreating]=useState(false);
  const [notice,setNotice]=useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("semua");
  const [creator, setCreator] = useState("semua");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [localDrafts, setLocalDrafts] = useState<LocalSeed[]>([]);
  useEffect(() => {
    const prefix = `phase09e:${me.id}:local:`;
    const drafts: LocalSeed[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix) || !key.endsWith(":seed")) continue;
      try {
        const seed = JSON.parse(localStorage.getItem(key) ?? "") as LocalSeed;
        const saved = localStorage.getItem(`phase09e:${me.id}:local:${seed.id}:draft`);
        drafts.push({ ...seed, title: saved ? (JSON.parse(saved) as { title?: string }).title ?? seed.title : seed.title });
      } catch { /* ignore invalid browser draft */ }
    }
    setLocalDrafts(drafts);
  }, [me.id]);
  const createLocal = async (template: typeof TEMPLATES[number]) => {
    if(operational){
      if(!writable||busy.current)return;
      // Iklan is not a database platform enum. Keep that template local until modeled.
      if(!validContentPlatform(template.defaultPlatform)){setNotice("Template Iklan belum memiliki platform database. Gunakan mode draft lokal.");return;}
      if(!window.confirm("Buat naskah pada database aktual?"))return;
      busy.current=true;setCreating(true);setNotice("");
      try{
        const result=await createClient().from("content_items").insert({title:template.title,platform:template.defaultPlatform,format:template.id==="carousel_edu"?"carousel":"reels_video",template:template.id,content:template.blocks,source:"dashboard",publish_at:null}).select("id").single();
        if(result.error||!result.data)throw result.error??new Error("Naskah tidak dikembalikan.");
        router.push(`/preview-dashboard/scripts-v3/${result.data.id}?mode=operasional${theme==="dark"?"&tema=gelap":""}`);
      }catch(err){setNotice("Pembuatan belum dapat dikonfirmasi. "+pesanError(err)+" Muat ulang sebelum mencoba lagi.");}
      finally{busy.current=false;setCreating(false);}
      return;
    }
    const id = crypto.randomUUID();
    const seed: LocalSeed = { id, title: template.title, platform: template.defaultPlatform, blocks: template.blocks, template: template.id };
    localStorage.setItem(`phase09e:${me.id}:local:${id}:seed`, JSON.stringify(seed));
    router.push(`/preview-dashboard/scripts-v3/new?draft=${id}${fixture ? "&mode=fixture" : ""}${theme === "dark" ? "&tema=gelap" : ""}`);
  };
  const names = useMemo(() => new Map(members.map((m) => [m.id, m.nickname])), [members]);
  const cat = (c: ContentItem) => c.source === "request" ? "request" : c.platform === "ig_story" ? "instagram" : c.platform;
  const filtered = items.filter((c) => (category === "semua" || category === cat(c)) && (creator === "semua" || creator === c.created_by)
    && (!query || `${c.title} ${c.pillar ?? ""} ${names.get(c.created_by ?? "") ?? ""}`.toLowerCase().includes(query.toLowerCase())));
  const modeQuery = `${fixture ? "mode=fixture" : operational?"mode=operasional":""}${theme === "dark" ? `${fixture||operational ? "&" : ""}tema=gelap` : ""}`;
  const href = (c: ContentItem) => `/preview-dashboard/scripts-v3/${c.id}${modeQuery ? `?${modeQuery}` : ""}`;
  const calendarHref = `/preview-dashboard/calendar-v3${modeQuery ? `?${modeQuery}` : ""}`;
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/naskah" initialTheme={theme} dataFixture={fixture}>
    <PageHeader title="Scripts" indicator={<PreviewIndicator>{fixture ? "DATA CONTOH" : writable?"OPERASIONAL LOKAL":operational?"AKSES BACA SAJA":"PRATINJAU · DRAFT LOKAL"}</PreviewIndicator>} />
    <div className="flex flex-wrap items-center gap-3"><div className="relative min-w-[240px] flex-1"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-[var(--s3-muted)]" /><Input aria-label="Cari naskah" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari judul, topik, atau pembuat" className="w-full pl-9" /></div><Link href={calendarHref} className="text-[13px] font-semibold text-[var(--s3-action-text)]">Buka Content Calendar →</Link></div>
    {notice&&<p role="status" className="s3-nested p-3 text-xs">{notice}</p>}
    <Section title="Template naskah"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{TEMPLATES.map((template) => <button key={template.id} type="button" disabled={creating||(operational&&(!writable||!validContentPlatform(template.defaultPlatform)))} onClick={() => createLocal(template)} className="s3-focus s3-surface min-h-24 p-4 text-left hover:border-[var(--s3-brand-border)]"><FileText className="mb-2 size-5 text-[var(--s3-action-text)]" /><strong className="text-[13px]">{template.title}</strong>{operational&&!validContentPlatform(template.defaultPlatform)&&<span className="mt-1 block text-[11px] text-[var(--s3-muted)]">Belum tersedia untuk data aktual</span>}</button>)}</div><p className="mt-2 text-[12px] text-[var(--s3-muted)]">{writable?"Template membuat naskah aktual; gunakan data pengujian. Template Iklan belum tersedia pada mode operasional.":operational?"Pembuatan naskah aktual hanya untuk Sosmed dan SPV.":"Template membuat draft di browser ini saja; belum masuk daftar tim."}</p></Section>
    {!operational&&!!localDrafts.length && <Section title="Draft lokal"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{localDrafts.map((draft) => <Link key={draft.id} href={`/preview-dashboard/scripts-v3/new?draft=${draft.id}${fixture ? "&mode=fixture" : ""}${theme === "dark" ? "&tema=gelap" : ""}`} className="s3-surface p-4 text-[13px] font-semibold hover:border-[var(--s3-brand-border)]">{draft.title}<span className="mt-1 block text-[11px] font-normal text-[var(--s3-muted)]">Hanya di browser ini</span></Link>)}</div></Section>}
    <div className="flex flex-wrap items-center gap-2">{categories.map((c) => <Button key={c} size="sm" variant={category === c ? "primary" : "secondary"} onClick={() => setCategory(c)} className="capitalize">{c}</Button>)}<div className="ml-auto"><Select value={creator} onValueChange={setCreator}><SelectTrigger aria-label="Filter pembuat" className="h-9 min-w-[140px] rounded-xl px-3"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="semua">Semua pembuat</SelectItem>{members.map((m) => <SelectItem key={m.id} value={m.id}>{m.nickname}</SelectItem>)}</SelectContent></Select></div><Button size="sm" variant={view === "grid" ? "primary" : "secondary"} onClick={() => setView("grid")} aria-label="Tampilan grid"><LayoutGrid className="size-4" /></Button><Button size="sm" variant={view === "list" ? "primary" : "secondary"} onClick={() => setView("list")} aria-label="Tampilan list"><List className="size-4" /></Button></div>
    {view === "grid" ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{filtered.map((c) => <Link key={c.id} href={href(c)} className="s3-surface flex min-h-40 flex-col justify-between p-4 hover:border-[var(--s3-brand-border)]"><div><FileText className="mb-3 size-5 text-[var(--s3-action-text)]" /><strong className="block text-[14px]">{c.title}</strong><p className="mt-1 text-[12px] text-[var(--s3-muted)]">{names.get(c.created_by ?? "") ?? "Tim"} · {c.source === "request" ? "Request" : PLATFORM_LABEL[c.platform]}</p></div><div className="mt-3 flex items-center justify-between"><Pill tone={c.script_status === "revisi" ? "warn" : c.script_status === "naskah_acc" ? "ok" : "neutral"}>{SCRIPT_LABEL[c.script_status]}</Pill><span className="text-[11px] text-[var(--s3-muted)]">{c.publish_at ? "Kalender" : "Mandiri"}</span></div></Link>)}</div> : <div className="s3-surface overflow-x-auto"><table className="w-full min-w-[600px] text-left text-[13px]"><thead className="border-b border-[var(--s3-border)] text-[var(--s3-muted)]"><tr><th className="p-3">Naskah</th><th className="p-3">Kategori</th><th className="p-3">Pembuat</th><th className="p-3">Sumber</th><th className="p-3">Status</th><th className="p-3">Diperbarui</th></tr></thead><tbody>{filtered.map((c) => <tr key={c.id} className="border-b border-[var(--s3-border)]"><td className="p-3 font-semibold"><Link href={href(c)}>{c.title}</Link></td><td className="p-3 capitalize">{cat(c)}</td><td className="p-3">{names.get(c.created_by ?? "") ?? "Tim"}</td><td className="p-3">{c.publish_at ? "Kalender" : "Mandiri"}</td><td className="p-3">{SCRIPT_LABEL[c.script_status]}</td><td className="p-3">{new Date(c.updated_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" })}</td></tr>)}</tbody></table></div>}
    {!filtered.length && <div className="s3-surface p-8 text-center text-[13px] text-[var(--s3-muted)]">Belum ada naskah untuk filter ini.</div>}
  </AppShell>;
}
