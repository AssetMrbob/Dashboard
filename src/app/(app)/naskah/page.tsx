import { getMe } from "@/lib/auth";
import { cekError } from "@/lib/query-error";
import type { ContentItem } from "@/lib/content";
import { NaskahDashboard } from "./naskah-dashboard";

export const metadata = { title: "Dokumen Naskah" };

export default async function NaskahPage() {
  const { supabase, profile } = await getMe();

  // Ambil semua dokumen naskah (baik request maupun kalender)
  const { data: items, error } = await supabase
    .from("content_items")
    .select("id,team_id,created_by,title,platform,format,pic_id,pillar,script_status,production_status,thumbnail_status,content_status,revision_count,is_idea,publish_at,post_url,talent,reference,assets,thumbnail_url,template,source,created_at,updated_at")
    .order("updated_at", { ascending: false })
    .limit(300)
    .returns<ContentItem[]>();

  cekError(error, "naskah");

  return <NaskahDashboard me={profile} items={items ?? []} />;
}
