import { notFound } from "next/navigation";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { previewRoleHome } from "@/lib/preview-navigation";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { todayWib } from "@/lib/date";
import { CONTENT_FIELDS, type ContentItem, type Person, type Platform } from "@/lib/content";
import { cekError } from "@/lib/query-error";
import { CalendarPreview } from "./preview";
import { ScriptDocumentLoader } from "../scripts-v3/[id]/document-loader";
import { Suspense } from "react";
import { fixtureItems, fixturePeople } from "../scripts-v3/fixtures";
import "@/components/spv3/theme.css";

export const metadata = { title: "Content Calendar", robots: { index: false, follow: false } };
const PLATFORMS: Platform[] = ["instagram", "tiktok", "ig_story", "youtube"];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ p?: string; m?: string; tema?: string; mode?: string; peek?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "sosmed") redirect(previewRoleHome(profile.role));
  const sp = await searchParams;
  if (process.env.NODE_ENV === "production" && sp.mode === "fixture") notFound();
  const platform = PLATFORMS.includes(sp.p as Platform) ? sp.p as Platform : "instagram";
  const today = todayWib();
  const fixture = sp.mode === "fixture";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m ?? "") ? sp.m! : fixture ? "2026-12" : today.slice(0, 7);
  const first = new Date(`${month}-01T00:00:00Z`);
  const start = new Date(first); start.setUTCDate(1 - first.getUTCDay()); // minggu mulai hari Minggu, sama seperti Notion
  const last = new Date(first); last.setUTCMonth(last.getUTCMonth() + 1); last.setUTCDate(0);
  const end = new Date(last); end.setUTCDate(last.getUTCDate() + (6 - last.getUTCDay()));
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const q = new URLSearchParams({p:platform,m:month});
  if(sp.mode)q.set("mode",sp.mode);if(sp.tema==="gelap")q.set("tema","gelap");
  const backHref=`/preview-dashboard/calendar-v3?${q}`;
  if (fixture) return <CalendarPreview role={profile.role} teamSlug={team?.slug} theme={sp.tema === "gelap" ? "dark" : "light"}
    platform={platform} month={month} today={"2026-12-01"} gridStart={iso(start)} gridEnd={iso(end)} fixture
    peekId={fixtureItems.some(c=>c.id===sp.peek)?sp.peek:undefined} peekBackHref={backHref} peekDocument={sp.peek&&fixtureItems.some(c=>c.id===sp.peek)?<Suspense fallback={<p className="p-4">Memuat naskah…</p>}><ScriptDocumentLoader id={sp.peek} sp={sp} peekBackHref={backHref}/></Suspense>:undefined}
    items={fixtureItems.filter((item) => item.platform === platform && item.publish_at !== null)}
    unscheduled={fixtureItems.filter((item) => item.platform === platform && item.publish_at === null)} people={fixturePeople} />;
  const [scheduled, unscheduled, people] = await Promise.all([
    supabase.from("content_items").select(CONTENT_FIELDS).eq("platform", platform)
      .gte("publish_at", `${iso(start)}T00:00:00+07:00`).lte("publish_at", `${iso(end)}T23:59:59+07:00`)
      .order("publish_at").returns<ContentItem[]>(),
    supabase.from("content_items").select(CONTENT_FIELDS).eq("platform", platform).is("publish_at", null)
      .order("updated_at", { ascending: false }).limit(50).returns<ContentItem[]>(),
    supabase.rpc("sosmed_people"),
  ]);
  cekError(scheduled.error, "konten");
  cekError(unscheduled.error, "konten belum dijadwalkan");
  cekError(people.error, "daftar PIC");
  const scheduledIds = (scheduled.data ?? []).map((c) => c.id);
  const commentRows = scheduledIds.length ? await supabase.from("script_comments").select("content_id").in("content_id", scheduledIds).is("parent_id", null) : { data: [] };
  const commentCounts: Record<string, number> = {};
  for (const r of (commentRows.data ?? []) as { content_id: string }[]) commentCounts[r.content_id] = (commentCounts[r.content_id] ?? 0) + 1;
  const peekId=sp.peek&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sp.peek)?sp.peek:undefined;
  return <CalendarPreview peekId={peekId} peekBackHref={backHref} peekDocument={peekId?<Suspense fallback={<p className="p-4">Memuat naskah…</p>}><ScriptDocumentLoader id={peekId} sp={sp} peekBackHref={backHref}/></Suspense>:undefined} commentCounts={commentCounts} operational={todoOperationalEnabled(process.env.NODE_ENV,sp.mode)} role={profile.role} teamSlug={team?.slug} theme={sp.tema === "gelap" ? "dark" : "light"}
    platform={platform} month={month} today={today} gridStart={iso(start)} gridEnd={iso(end)}
    items={scheduled.data ?? []} unscheduled={unscheduled.data ?? []} people={(people.data ?? []) as Person[]} />;
}
