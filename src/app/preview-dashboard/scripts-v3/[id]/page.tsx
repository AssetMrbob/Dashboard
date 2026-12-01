import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import type { ContentItem } from "@/lib/content";
import { cekError } from "@/lib/query-error";
import { ScriptDocumentPreview } from "./preview";
import { fixtureItem } from "../fixtures";
import "@/components/spv3/theme.css";

export const metadata = { title: "Script Editor — Preview", robots: { index: false, follow: false } };

export default async function ScriptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tema?: string; mode?: string }> }) {
  const { supabase, profile, team } = await getMe();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (sp.mode === "fixture") {
    const item = fixtureItem(id);
    if (!item) notFound();
    return <ScriptDocumentPreview me={profile} teamSlug={team?.slug} item={item} theme={sp.tema === "gelap" ? "dark" : "light"} fixture />;
  }
  // An omitted mode must never turn a fixture link into a production lookup.
  if (id.startsWith("fixture-")) notFound();
  const { data, error } = await supabase.from("content_items").select("*").eq("id", id).maybeSingle<ContentItem>();
  if (error?.code === "22P02") notFound();
  cekError(error, "naskah");
  if (!data) notFound();
  return <ScriptDocumentPreview me={profile} teamSlug={team?.slug} item={data} theme={sp.tema === "gelap" ? "dark" : "light"} />;
}
