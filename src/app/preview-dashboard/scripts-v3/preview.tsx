"use client";

import { useEffect, useMemo, useState } from "react";
import { canOperateContent } from "@/lib/content-operational";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { NaskahDocList } from "@/components/spv3/naskah-doc-list";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { Section } from "@/components/spv3/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PLATFORM_LABEL, SCRIPT_LABEL, type ContentItem } from "@/lib/content";
import type { Profile } from "@/lib/types";
import { CreateNaskahButton } from "./create-naskah-dialog";
import { jenisAwal, bolehBuatNaskah } from "@/lib/naskah-jenis";

const categories = ["semua", "instagram", "tiktok", "youtube", "iklan", "request"] as const;
type LocalSeed = { id: string; title: string; platform: string; blocks: unknown[]; template: string };
export type AdRow = { id: string; team_id: string; created_by: string; title: string; platform: string; created_at: string; updated_at: string };
const IKLAN_PLATFORM: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", other: "Lainnya" };

export function ScriptsPreview({ me, teamSlug, members, items, ads = [], theme, fixture = false, operational=false, adTeamId }: { me: Profile; teamSlug?: string; members: Profile[]; items: ContentItem[]; ads?: AdRow[]; theme: "light" | "dark"; fixture?: boolean; operational?:boolean; /** Tim untuk naskah iklan bila pembuatnya tidak punya tim (Super Admin). */ adTeamId?: string | null }) {
  const router = useRouter();
  const writable=canOperateContent(operational,fixture,teamSlug,me.role);
  // Tim Marketing tidak boleh menulis konten Sosmed (RLS), tapi boleh membuat naskah iklan sendiri.
  const bisaKerja=writable||(operational&&!fixture&&teamSlug==="marketing");
  const [notice]=useState("");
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
  const names = useMemo(() => new Map(members.map((m) => [m.id, m.nickname])), [members]);
  const cat = (c: ContentItem) => c.source === "request" ? "request" : c.template === "promo_iklan" ? "iklan" : c.platform === "ig_story" ? "instagram" : c.platform;
  const filtered = items.filter((c) => (category === "semua" || category === cat(c)) && (creator === "semua" || creator === c.created_by)
    && (!query || `${c.title} ${c.pillar ?? ""} ${names.get(c.created_by ?? "") ?? ""}`.toLowerCase().includes(query.toLowerCase())));
  const adsFiltered = ads.filter((a) => (category === "semua" || category === "iklan" || (category === "youtube" && a.platform === "youtube")) && (creator === "semua" || creator === a.created_by)
    && (!query || `${a.title} ${names.get(a.created_by) ?? ""}`.toLowerCase().includes(query.toLowerCase())));
  const modeQuery = `${fixture ? "mode=fixture" : operational?"mode=operasional":""}${theme === "dark" ? `${fixture||operational ? "&" : ""}tema=gelap` : ""}`;
  const jenis=jenisAwal(category, writable);
  const href = (c: ContentItem) => `/preview-dashboard/scripts-v3/${c.id}${modeQuery ? `?${modeQuery}` : ""}`;
  const adHref = (a: AdRow) => `/preview-dashboard/scripts-v3/ads/${a.id}${modeQuery ? `?${modeQuery}` : ""}`;
  const calendarHref = `/preview-dashboard/calendar-v3${modeQuery ? `?${modeQuery}` : ""}`;
  return <AppShell role={me.role} teamSlug={teamSlug} activeHref="/naskah" initialTheme={theme} dataFixture={fixture}>
    <PageHeader title="Naskah" indicator={<PreviewIndicator>{fixture ? "DATA CONTOH" : bisaKerja?"OPERASIONAL":operational?"AKSES BACA SAJA":"PRATINJAU · DRAFT LOKAL"}</PreviewIndicator>} action={operational ? <CreateNaskahButton me={me} jenis={jenis} adTeamId={adTeamId ?? null} marketingTeamId={adTeamId ?? null} theme={theme} disabled={!bisaKerja||!bolehBuatNaskah(jenis,me.role,teamSlug)} hint={jenis==="youtube"?"Naskah YouTube dibuat oleh tim Marketing.":undefined} /> : undefined} />
    <div className="flex flex-wrap items-center gap-3"><div className="relative min-w-[240px] flex-1"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-[var(--s3-muted)]" /><Input aria-label="Cari naskah" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari judul, topik, atau pembuat" className="w-full pl-9" /></div><Link href={calendarHref} className="text-[13px] font-semibold text-[var(--s3-action-text)]">Buka Content Calendar →</Link></div>
    {notice&&<p role="status" className="s3-nested p-3 text-xs">{notice}</p>}
    {!operational&&!!localDrafts.length && <Section title="Draft lokal"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{localDrafts.map((draft) => <Link key={draft.id} href={`/preview-dashboard/scripts-v3/new?draft=${draft.id}${fixture ? "&mode=fixture" : ""}${theme === "dark" ? "&tema=gelap" : ""}`} className="s3-surface p-4 text-[13px] font-semibold hover:border-[var(--s3-brand-border)]">{draft.title}<span className="mt-1 block text-[11px] font-normal text-[var(--s3-muted)]">Hanya di browser ini</span></Link>)}</div></Section>}
    <div className="flex flex-wrap items-center gap-2">{categories.map((c) => <Button key={c} size="sm" variant={category === c ? "primary" : "secondary"} onClick={() => setCategory(c)} className="capitalize">{c}</Button>)}</div>
    <NaskahDocList toolbar={false} today={new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date())} hrefOf={(id) => { const c = filtered.find((x) => x.id === id); if (c) return href(c); const a = adsFiltered.find((x) => x.id === id); return a ? adHref(a) : null; }} onOpen={(id) => { const c = filtered.find((x) => x.id === id); if (c) { router.push(href(c)); return; } const a = adsFiltered.find((x) => x.id === id); if (a) router.push(adHref(a)); }}
      docs={[...adsFiltered.map((a) => ({ id: a.id, title: a.title, owner: names.get(a.created_by) ?? "Tim", mine: a.created_by === me.id, inCalendar: false, openedAt: a.updated_at,
        platform: `Iklan · ${IKLAN_PLATFORM[a.platform] ?? a.platform}`, status: "draft" as const, statusText: "Naskah iklan" })), ...filtered.map((c) => ({ id: c.id, title: c.title, owner: names.get(c.created_by ?? "") ?? "Tim", mine: c.created_by === me.id, inCalendar: !!c.publish_at, openedAt: c.updated_at,
        platform: c.source === "request" ? "Request" : c.template === "promo_iklan" ? "Iklan" : PLATFORM_LABEL[c.platform],
        status: c.script_status === "naskah_acc" ? "acc" as const : c.script_status === "revisi" ? "revisi" as const : "draft" as const, statusText: SCRIPT_LABEL[c.script_status] }))].sort((x, y) => y.openedAt.localeCompare(x.openedAt))} />
    {!filtered.length && !adsFiltered.length && <div className="s3-surface p-8 text-center text-[13px] text-[var(--s3-muted)]">Belum ada naskah untuk filter ini.</div>}
  </AppShell>;
}
