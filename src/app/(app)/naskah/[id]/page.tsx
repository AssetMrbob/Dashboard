import { notFound } from "next/navigation";
import { getMe } from "@/lib/auth";
import type { ContentItem } from "@/lib/content";
import { cekError } from "@/lib/query-error";
import { NaskahEditor } from "./naskah-editor";

export const metadata = { title: "Editor Naskah" };

export default async function NaskahDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { supabase, profile } = await getMe();
  const { id } = await params;

  const { data: item, error } = await supabase
    .from("content_items")
    .select("*")
    .eq("id", id)
    .maybeSingle<ContentItem>();

  if (error?.code === "22P02") notFound();
  cekError(error, "naskah");
  if (!item) notFound();

  return (
    <NaskahEditor
      me={profile}
      initial={item}
      initialContent={(item.content as unknown[]) ?? []}
    />
  );
}
