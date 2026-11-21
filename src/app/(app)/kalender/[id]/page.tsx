import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import type { ContentItem, Person } from "@/lib/content";
import { cekError } from "@/lib/query-error";
import { ContentPage } from "./content-page";

export const metadata = { title: "Konten" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ baru?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "sosmed") redirect("/");
  const { id } = await params;
  const sp = await searchParams;
  const [itemRes, peopleRes, pillarsRes, todosRes] = await Promise.all([
    supabase.from("content_items").select("*").eq("id", id).maybeSingle<ContentItem>(),
    supabase.rpc("sosmed_people"),
    supabase.from("content_items").select("pillar").not("pillar", "is", null).limit(500),
    supabase.from("todos").select("id,user_id,title,done,date").eq("content_item_id", id),
  ]);
  if (itemRes.error?.code === "22P02") notFound(); // id bukan UUID
  cekError(itemRes.error, "konten");
  cekError(peopleRes.error, "daftar PIC");
  cekError(pillarsRes.error, "daftar pillar");
  cekError(todosRes.error, "to-do produksi");
  const item = itemRes.data, people = peopleRes.data, pillars = pillarsRes.data, todos = todosRes.data;
  if (!item) notFound();
  const canDelete = profile.role === "super_admin" || (profile.role === "leader" && team?.slug === "sosmed");
  return (
    <ContentPage
      me={profile}
      initial={item}
      people={(people ?? []) as Person[]}
      pillars={[...new Set((pillars ?? []).map((x) => x.pillar as string))].sort()}
      linkedTodos={todos ?? []}
      canDelete={canDelete}
      isNew={sp.baru === "1"}
    />
  );
}
