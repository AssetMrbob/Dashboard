import { getMe } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { cekError } from "@/lib/query-error";
import type { ContentItem } from "@/lib/content";
import { NaskahDashboard } from "./naskah-dashboard";

export const metadata = { title: "Dokumen Naskah" };

export default async function NaskahPage() {
  const { supabase, profile } = await getMe();
  const members = await visibleMembers(supabase, false);

  // Ambil semua dokumen naskah: baik naskah dari kalender konten maupun naskah request mandiri
  const { data: items, error } = await supabase
    .from("content_items")
    .select("id,team_id,created_by,title,platform,format,pic_id,pillar,script_status,production_status,thumbnail_status,content_status,revision_count,is_idea,publish_at,post_url,talent,reference,assets,thumbnail_url,template,source,created_at,updated_at")
    .order("updated_at", { ascending: false })
    .limit(500)
    .returns<ContentItem[]>();

  cekError(error, "naskah");

  return <NaskahDashboard me={profile} members={members} items={items ?? []} />;
}
