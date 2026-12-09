import { redirect } from "next/navigation";
import { getMe } from "@/lib/auth";
import { todoOperationalEnabled } from "@/lib/todo-operational";
import { todayWib, formatLongDate } from "@/lib/date";
import { loadProjectsV3 } from "@/lib/project-v3-loader";
import { ProjectSection } from "@/components/spv3/project-section";
import { AppShell } from "@/components/spv3/app-shell";
import { PageHeader, PreviewIndicator } from "@/components/spv3/page-header";
import "@/components/spv3/theme.css";

export const metadata = { title: "Project" };

/** Project dipisah dari halaman To-do (8 Des 2026). Isi dan logika sama dengan bagian Project sebelumnya. */
export default async function ProjectV3Page({
  searchParams,
}: {
  searchParams: Promise<{ tema?: string; mode?: string; p?: string }>;
}) {
  const { supabase, profile, team, teams } = await getMe();
  const sp = await searchParams;
  const isDark = sp.tema === "gelap";
  const operational = todoOperationalEnabled(process.env.NODE_ENV, sp.mode);
  const today = todayWib();
  const projectData = await loadProjectsV3(supabase, profile);
  const linked = projectData.projects.find(p=>p.id===sp.p)?.request_id;
  if(linked){const q=new URLSearchParams({asal:"project"});if(sp.tema)q.set("tema",sp.tema);if(sp.mode)q.set("mode",sp.mode);redirect(`/preview-dashboard/request-v3/${linked}?${q}`);}

  return (
    <AppShell role={profile.role} teamSlug={team?.slug} activeHref="/project" initialTheme={isDark ? "dark" : "light"}>
      <div className="w-full min-w-0 py-5">
        <div className="mb-6">
          <PageHeader
            title="Project"
            date={formatLongDate(today)}
            indicator={<PreviewIndicator>{operational ? "OPERASIONAL · DATA AKTUAL" : "PREVIEW READ-ONLY"}</PreviewIndicator>}
          />
        </div>
        <ProjectSection
          key={`project-${operational}-${sp.p??""}`}
          me={profile}
          members={projectData.members}
          teams={teams}
          initial={projectData.projects}
          initialTasks={projectData.tasks}
          initialRoster={projectData.roster}
          today={today}
          operational={operational}
          initialOpen={sp.p ?? null}
        />
      </div>
    </AppShell>
  );
}
