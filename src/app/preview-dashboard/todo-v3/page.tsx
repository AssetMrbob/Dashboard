import { getMe } from "@/lib/auth";
import { cekError } from "@/lib/query-error";
import { todayWib } from "@/lib/date";
import { formatLongDate } from "@/lib/date";
import { loadTodoV3 } from "@/lib/todo-v3-loader";
import { TodoV3Board } from "@/components/spv3/todo-v3-board";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import "@/components/spv3/theme.css";

export const metadata = { title: "To-do V3 — Pratinjau Phase 07A" };

/** Authenticated To-do. Default read-only; explicit local development operational mode. */
export default async function TodoV3PreviewPage({
  searchParams,
}: {
  searchParams: Promise<{
    u?: string;
    d?: string;
    approval?: string;
    tema?: string;
    mode?: string;
  }>;
}) {
  const { supabase, profile, team } = await getMe();

  const sp = await searchParams;
  const isDark = sp.tema === "gelap";
  const operational = process.env.NODE_ENV === "development" && sp.mode === "operasional";
  const today = todayWib();
  const date = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;
  const userId = sp.u ?? profile.id;

  // Same existing own-user carry-over as /todo; only in explicitly enabled local mode.
  if (operational && userId === profile.id && date === today) {
    const carry = await supabase.rpc("carry_over_todos", { p_user: profile.id });
    cekError(carry.error, "pemindahan to-do kemarin");
  }
  const data = await loadTodoV3(supabase, profile, userId, date);
  const isOwn = data.me.id === data.target.id;

  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/todo" initialTheme={isDark ? "dark" : "light"}>
        <div className="w-full min-w-0 py-5">

          <div className="mb-6"><PageHeader title="To-do List" date={formatLongDate(date)} indicator={<PreviewIndicator>{operational ? "OPERASIONAL LOKAL · DATA AKTUAL" : isOwn ? "PREVIEW READ-ONLY" : `ANGGOTA: ${data.target.nickname}`}</PreviewIndicator>} action={<>
              <div className="flex items-center gap-2">
                {/* Dark mode toggle */}
                <a
                  href={`/preview-dashboard/todo-v3?${new URLSearchParams({u:data.target.id,d:date,...(operational?{mode:"operasional"}:{}),...(!isDark?{tema:"gelap"}:{})}).toString()}`}
                  className="inline-flex items-center gap-2 h-9 px-3 rounded-xl text-xs font-bold border border-[var(--s3-border)] bg-[var(--s3-card)] hover:bg-[var(--s3-nested)] text-[var(--s3-muted)] hover:text-[var(--s3-text)] transition-colors"
                  title={isDark ? "Mode Terang" : "Mode Gelap"}
                >
                  {isDark ? "☀︎ Terang" : "☾ Gelap"}
                </a>
                <a
                  href="/todo"
                  className="inline-flex items-center gap-2 h-9 px-3 rounded-xl text-xs font-bold border border-[var(--s3-border)] bg-[var(--s3-card)] hover:bg-[var(--s3-nested)] text-[var(--s3-action-text)] transition-colors"
                >
                  Buka /todo Resmi →
                </a>
              </div>
            </>} /></div>

          {/* ── Board ────────────────────────────────────────────────────── */}
          {operational && <p className="mb-3 text-[12px] text-[var(--s3-warn)]">Perubahan disimpan ke database yang terhubung. Gunakan tugas pengujian yang disepakati.</p>}
          <TodoV3Board
            key={`${data.target.id}-${date}-${operational}`}
            me={data.me}
            target={data.target}
            members={data.members}
            date={data.date}
            today={data.today}
            initial={data.todos}
            outputTypes={data.outputTypes}
            categories={data.categories}
            pending={data.pending}
            projects={data.projects}
            focusApproval={sp.approval === "1" && data.canSwitch}
            isLive={!operational}
            operational={operational}
          />
        </div>
    </AppShell>
  );
}
