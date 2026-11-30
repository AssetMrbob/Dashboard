import { redirect } from "next/navigation";
import { getMe, isLeaderOrAdmin } from "@/lib/auth";
import { todayWib } from "@/lib/date";
import { loadTodoV3 } from "@/lib/todo-v3-loader";
import { TodoV3Board } from "@/components/spv3/todo-v3-board";
import { TooltipProvider } from "@/components/ui/tooltip";
import "@/components/spv3/theme.css";

export const metadata = { title: "To-do V3 — Pratinjau" };

/**
 * /preview-dashboard/todo-v3
 *
 * Rute pratinjau terisolasi untuk To-do Page redesign (Phase 07).
 * Hanya dapat diakses oleh Leader dan Super Admin yang sudah login.
 *
 * KEAMANAN: Tidak ada carry_over_todos, INSERT, UPDATE, DELETE, UPSERT.
 * Semua query adalah SELECT read-only via loadTodoV3().
 */
export default async function TodoV3PreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ u?: string; d?: string; approval?: string }>;
}) {
  const { supabase, profile } = await getMe();

  // Role guard: hanya Leader dan Super Admin
  if (!isLeaderOrAdmin(profile)) {
    redirect("/login");
  }

  const sp = await searchParams;
  const today = todayWib();
  const date = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;
  const userId = sp.u ?? profile.id;

  const data = await loadTodoV3(supabase, profile, userId, date);

  return (
    <TooltipProvider>
      <div
        data-spv3="light"
        className="min-h-screen bg-[var(--s3-canvas)] text-[var(--s3-text)]"
        style={{ fontFamily: "var(--font-geist-sans, sans-serif)" }}
      >
        <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6">
          {/* Page Header */}
          <div className="mb-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[var(--s3-action)] uppercase tracking-widest mb-1">
                  Kerja Harian · Pratinjau Phase 07
                </p>
                <h1 className="text-2xl font-black tracking-tight text-[var(--s3-text)]">
                  {data.me.id === data.target.id ? "To-do Saya" : `To-do ${data.target.nickname}`}
                </h1>
                <p className="text-sm text-[var(--s3-muted)] mt-0.5">
                  Manajemen daftar tugas dan progres target kerja harian
                </p>
              </div>
              <a
                href="/todo"
                className="inline-flex items-center gap-2 h-9 px-4 rounded-xl text-xs font-bold border border-[var(--s3-border)] bg-[var(--s3-card)] hover:bg-[var(--s3-nested)] text-[var(--s3-action)] transition-colors"
              >
                Buka /todo Resmi →
              </a>
            </div>
          </div>

          <TodoV3Board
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
            isLive={true}
          />
        </div>
      </div>
    </TooltipProvider>
  );
}
