import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import { CONTENT_FIELDS, type ContentItem, type Person, type Platform } from "@/lib/content";
import { CalendarView } from "./calendar";

const PLATFORMS: Platform[] = ["instagram", "tiktok", "ig_story", "youtube"];

export default async function KalenderPage({ searchParams }: { searchParams: Promise<{ p?: string; m?: string; v?: string }> }) {
  const { supabase, profile, team } = await getMe();
  if (profile.role !== "super_admin" && team?.slug !== "sosmed") redirect("/");
  const sp = await searchParams;
  const platform = (PLATFORMS.includes(sp.p as Platform) ? sp.p : "instagram") as Platform;
  const today = todayWib();
  const month = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : today.slice(0, 7);
  const view = sp.v === "tabel" ? "tabel" : "kalender";

  // Rentang grid bulan (Senin minggu pertama s.d. Minggu minggu terakhir), WIB.
  const first = new Date(`${month}-01T00:00:00Z`);
  const start = new Date(first); start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const last = new Date(first); last.setUTCMonth(last.getUTCMonth() + 1); last.setUTCDate(0);
  const end = new Date(last); end.setUTCDate(last.getUTCDate() + (7 - ((last.getUTCDay() + 6) % 7) - 1));
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  const [{ data: items }, { data: unscheduled }, { data: members }, { data: pillars }] = await Promise.all([
    supabase.from("content_items").select(CONTENT_FIELDS).eq("platform", platform)
      .gte("publish_at", `${iso(start)}T00:00:00+07:00`).lte("publish_at", `${iso(end)}T23:59:59+07:00`)
      .order("publish_at").returns<ContentItem[]>(),
    supabase.from("content_items").select(CONTENT_FIELDS).eq("platform", platform).is("publish_at", null)
      .order("updated_at", { ascending: false }).limit(50).returns<ContentItem[]>(),
    supabase.rpc("sosmed_people"),
    supabase.from("content_items").select("pillar").not("pillar", "is", null).limit(500),
  ]);

  return (
    <CalendarView
      key={`${platform}-${month}-${view}`}
      me={profile}
      platform={platform}
      month={month}
      view={view}
      today={today}
      gridStart={iso(start)}
      gridEnd={iso(end)}
      items={items ?? []}
      unscheduled={unscheduled ?? []}
      members={(members ?? []) as Person[]}
      pillars={[...new Set((pillars ?? []).map((x) => x.pillar as string))].sort()}
    />
  );
}
