import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import type { Person } from "@/lib/content";
import type { ContentItem } from "@/lib/content";
import { cekError } from "@/lib/query-error";
import { visibleMembers } from "@/lib/members";
import { ScriptDocumentPreview } from "./preview";
import { loadNaskahQc, loadNaskahQcItem } from "@/lib/naskah-qc";
import { NaskahQcPanel } from "./qc-panel";
import { fixtureItem, fixtureMembers } from "../fixtures";
import "@/components/spv3/theme.css";

export const metadata = { title: "Script Editor", robots: { index: false, follow: false } };

export default async function ScriptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tema?: string; mode?: string }> }) {
  const { supabase, profile, team } = await getMe();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  if (sp.mode === "fixture") {
    const item = fixtureItem(id);
    if (!item) notFound();
    return <ScriptDocumentPreview me={profile} teamSlug={team?.slug} item={item} people={fixtureMembers} theme={sp.tema === "gelap" ? "dark" : "light"} fixture />;
  }
  // An omitted mode must never turn a fixture link into a production lookup.
  if (id.startsWith("fixture-")) notFound();
  const { data, error } = await supabase.from("content_items").select("*").eq("id", id).maybeSingle<ContentItem>();
  if (error?.code === "22P02") notFound();
  cekError(error, "naskah");
  if (!data) notFound();
  const operational=todoOperationalEnabled(process.env.NODE_ENV,sp.mode);
  const people = await visibleMembers(supabase, false);
  // Daftar PIC: YouTube = tim Marketing, lainnya = tim Sosmed (sama seperti tim pemilik baris di database).
  const youtube=data.platform==="youtube";
  const picAllowed=profile.role==="super_admin"||team?.slug==="sosmed"||(youtube&&team?.slug==="marketing");
  const picRes=operational&&picAllowed?await supabase.rpc(youtube?"marketing_people":"sosmed_people"):{data:[],error:null};
  cekError(picRes.error,youtube?"PIC Marketing":"PIC Sosmed");
  const eligiblePeople=(picRes.data??[]) as Person[];
  const pillarsRes=operational?await supabase.from("content_items").select("pillar").not("pillar","is",null).limit(500):{data:[],error:null};
  const pillars=[...new Set((pillarsRes.data??[]).map(x=>x.pillar as string))].sort();
  const qc=await loadNaskahQc(supabase,data.id);
  const qcItem=await loadNaskahQcItem(supabase,qc.itemId,data.id);
  const qcBase="/preview-dashboard/qc-v3"+(operational?"?mode=operasional"+(sp.tema==="gelap"?"&tema=gelap":""):sp.tema==="gelap"?"?tema=gelap":"");
  const canDelete=profile.role==="super_admin"||(profile.role==="leader"&&(team?.slug==="sosmed"||(youtube&&team?.slug==="marketing")));
  return <ScriptDocumentPreview key={`${data.id}-${operational}`} pillars={pillars} canDelete={canDelete} operational={operational} eligiblePeople={eligiblePeople} me={profile} teamSlug={team?.slug} item={data} people={people} theme={sp.tema === "gelap" ? "dark" : "light"} qc={qc} qcBase={qcBase} qcPanel={qcItem?<NaskahQcPanel me={profile} item={qcItem.item} targetLeaderRole={qcItem.targetLeaderRole} operational={operational} />:undefined} />;
}
