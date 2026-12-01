import type { Metadata } from "next";
import "@/components/spv3/theme.css";
import { AppShell } from "@/components/spv3/app-shell";
import { TodoV3Board } from "@/components/spv3/todo-v3-board";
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
  const { tema, u } = await searchParams;
  const data = loadStaffFixture(u || "m-a");

  return (
    <AppShell role="member" teamSlug={data.team?.slug} activeHref="/todo" initialTheme={tema === "gelap" ? "dark" : "light"}>
      <div className="w-full min-w-0 py-5">
        <div className="mb-6">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[var(--s3-action-text)]">
            Kerja Harian · Data Contoh
          </p>
          <h1 className="text-2xl font-black tracking-tight text-[var(--s3-text)]">To-do Saya</h1>
          <p className="mt-0.5 text-sm text-[var(--s3-muted)]">
            {formatLongDate(data.today)} · Manajemen daftar tugas dan progres target kerja harian
          </p>
        </div>
        <TodoV3Board
          me={data.profile}
          target={data.profile}
          members={[data.profile]}
          date={data.today}
          today={data.today}
          initial={data.todayTodos}
          outputTypes={[]}
          categories={[]}
          pending={[]}
          projects={[]}
          focusApproval={false}
          isLive
          fixturePreview
        />
      </div>
    </AppShell>
  );
}
