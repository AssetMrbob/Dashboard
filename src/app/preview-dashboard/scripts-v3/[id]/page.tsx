import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import type { ContentItem } from "@/lib/content";
import { cekError } from "@/lib/query-error";
import { ScriptDocumentPreview } from "./preview";
import "@/components/spv3/theme.css";

export const metadata = { title: "Script Editor — Preview", robots: { index: false, follow: false } };

export default async function ScriptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tema?: string }> }) {
  const { supabase, profile, team } = await getMe();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { data, error } = await supabase.from("content_items").select("*").eq("id", id).maybeSingle<ContentItem>();
  if (error?.code === "22P02") notFound();
  cekError(error, "naskah");
  if (!data) notFound();
  return <ScriptDocumentPreview me={profile} teamSlug={team?.slug} item={data} theme={sp.tema === "gelap" ? "dark" : "light"} />;
}
