import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import type { ContentItem } from "@/lib/content";
import { ScriptsPreview, type AdRow } from "./preview";
import { fixtureItems, fixtureMembers } from "./fixtures";
import "@/components/spv3/theme.css";

export const metadata = { title: "Naskah", robots: { index: false, follow: false } };

export default async function ScriptsPage({ searchParams }: { searchParams: Promise<{ tema?: string; mode?: string }> }) {
  const { supabase, profile, team } = await getMe();
  const sp = await searchParams;
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  if (sp.mode === "fixture") return <ScriptsPreview me={profile} teamSlug={team?.slug} members={fixtureMembers} items={fixtureItems} theme={sp.tema === "gelap" ? "dark" : "light"} fixture />;
  const [members, result, adsRes] = await Promise.all([
    visibleMembers(supabase, false),
    supabase.from("content_items").select("id,team_id,created_by,title,platform,format,pic_id,pillar,script_status,production_status,thumbnail_status,content_status,revision_count,is_idea,publish_at,post_url,talent,reference,assets,thumbnail_url,template,source,created_at,updated_at")
      .order("updated_at", { ascending: false }).limit(500).returns<ContentItem[]>(),
    supabase.from("ad_scripts").select("id,team_id,created_by,title,platform,created_at,updated_at").is("request_id", null).order("updated_at", { ascending: false }).limit(500),
  ]);
  cekError(result.error, "naskah");
  const items = result.data ?? [];
  // Naskah iklan (ad_scripts) ikut tampil di daftar, kategori Iklan.
  const ads = ((adsRes.data ?? []) as AdRow[]);
  const pillars = [...new Set(items.map((c) => c.pillar).filter((p): p is string => !!p?.trim()))].sort((a, b) => a.localeCompare(b));
  return <ScriptsPreview operational={todoOperationalEnabled(process.env.NODE_ENV,sp.mode)} me={profile} teamSlug={team?.slug} members={members} items={items} ads={ads} pillars={pillars} theme={sp.tema === "gelap" ? "dark" : "light"} />;
}
