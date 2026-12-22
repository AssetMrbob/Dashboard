import { notFound } from "next/navigation";
import type { Metadata } from "next";
import "@/components/spv3/theme.css";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import { TodoV3Board } from "@/components/spv3/todo-v3-board";
import { TodoHistory } from "@/components/spv3/todo-history";
import { MEMBERS, TODOS, TODAY } from "@/components/spv3/fixtures";
import { loadStaffFixture } from "@/lib/staff-loader";
import { formatLongDate } from "@/lib/date";

export const metadata: Metadata = {
  title: "To-do V3 — Data Contoh Terisolasi",
  robots: { index: false, follow: false },
};

/** Fixture visual tanpa sesi dan tanpa kueri database. Semua aksi tulis dinonaktifkan. */
export default async function TodoV3FixturePage({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string; u?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { tema, u } = await searchParams;
  const data = loadStaffFixture(u || "m-a");

  return (
    <AppShell dataFixture role="member" teamSlug={data.team?.slug} activeHref="/todo" initialTheme={tema === "gelap" ? "dark" : "light"}>
      <div className="w-full min-w-0 py-5">
        <div className="mb-6"><PageHeader title="To-do List" date={formatLongDate(data.today)} indicator={<PreviewIndicator>DATA CONTOH</PreviewIndicator>} /></div>
        <TodoV3Board
          me={data.profile}
          target={data.profile}
          members={[data.profile]}
          date={data.today}
          today={data.today}
          initial={data.todayTodos}
          outputTypes={[]}
          categories={[]}
          projects={[]}
          isLive
          fixturePreview
        />
        <TodoHistory
          me={{ ...data.profile, role: "super_admin" }}
          target={data.profile}
          today={TODAY}
          fixture={{
            rows: TODOS.map((t, i) => ({ ...t, category: i % 3 ? "Konten" : null, output_type: i % 4 ? "Desain Grafis" : null, carried_from: i % 9 ? null : "2026-11-10" })),
            people: MEMBERS, periodId: "contoh",
            periods: [{ id: "contoh", start_date: "2026-11-10", end_date: "2026-12-07", status: "berjalan" }],
          }}
        />
      </div>
    </AppShell>
  );
}
