/**
 * todo-v3-loader.ts — Server-side read-only loader untuk /preview-dashboard/todo-v3
 *
 * PENTING: Loader ini TIDAK memanggil carry_over_todos atau mutasi lain.
 * Hanya membaca data via SELECT dan RPC read-only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile, Todo, OutputType, Project } from "@/lib/types";
import { PROJECT_FIELDS } from "@/lib/types";
import { todayWib } from "@/lib/date";
import { visibleMembers } from "@/lib/members";
import { isLeaderOrAdmin } from "@/lib/auth";
import { cekError } from "@/lib/query-error";
import { loadCategoryOptions, type CategoryOption } from "@/lib/todo-categories";
import { outputsForKpi } from "@/lib/kpi-output-options";

export type TodoV3Data = {
  me: Profile;
  target: Profile;
  members: Profile[];
  date: string;
  today: string;
  todos: Todo[];
  outputTypes: OutputType[];
  categories: string[];
  categoryOptions: CategoryOption[];
  projects: Project[];
  canSwitch: boolean;
  isLive: true;
};


const DEFAULT_OUTPUT_TYPES: Array<{ name: string; needs_approval: boolean }> = [
  { name: "Video Reels / TikTok", needs_approval: false },
  { name: "Feeds / Carousel", needs_approval: false },
  { name: "Story", needs_approval: false },
  { name: "Naskah Iklan", needs_approval: true },
  { name: "Naskah Konten", needs_approval: false },
  { name: "Naskah YouTube", needs_approval: true },
  { name: "Video Iklan", needs_approval: true },
  { name: "Video YouTube", needs_approval: true },
  { name: "Desain Grafis", needs_approval: false },
  { name: "Thumbnail", needs_approval: false },
  { name: "Poster Promosi", needs_approval: false },
  { name: "Liputan Event", needs_approval: false },
];

export async function loadTodoV3(
  supabase: SupabaseClient,
  profile: Profile,
  userId: string,
  date: string
): Promise<TodoV3Data> {
  const today = todayWib();
  const canSwitch = isLeaderOrAdmin(profile);

  // Load visible members (read-only SELECT)
  let members: Profile[] = [profile];
  if (canSwitch) {
    const others = (await visibleMembers(supabase)).filter((m) => m.id !== profile.id && (profile.role === "super_admin" || (Boolean(profile.team_id) && m.team_id === profile.team_id)));
    members = [profile, ...others];
  }

  // Validate userId is in members list
  const resolvedUserId = members.some((m) => m.id === userId) ? userId : profile.id;
  const target = members.find((m) => m.id === resolvedUserId)!;

  // All queries are read-only SELECT — NO carry_over_todos, NO mutations
  const [todosRes, outputRes, catsRes, projectsRes, kpiRes] = await Promise.all([
    supabase
      .from("todos")
      .select("*")
      .eq("user_id", resolvedUserId)
      .eq("date", date)
      .order("done")
      .order("start_time", { nullsFirst: false })
      .order("sort_order")
      .returns<Todo[]>(),

    target.team_id
      ? supabase.from("output_types").select("*").eq("team_id", target.team_id).order("sort_order").returns<OutputType[]>()
      : supabase.from("output_types").select("*").order("sort_order").returns<OutputType[]>(),

    supabase
      .from("todos")
      .select("category")
      .eq("user_id", resolvedUserId)
      .not("category", "is", null)
      .order("created_at", { ascending: false })
      .limit(200),

    supabase
      .from("projects")
      .select(PROJECT_FIELDS)
      .eq("user_id", resolvedUserId)
      .order("sort_order")
      .returns<Project[]>(),

    // KPI pemilik to-do pada periode tanggal ini: menentukan pilihan Jenis Output.
    supabase
      .from("kpi_indicators")
      .select("name,periods!inner(start_date,end_date)")
      .eq("user_id", resolvedUserId)
      .lte("periods.start_date", date)
      .gte("periods.end_date", date)
      .returns<{ name: string }[]>(),
  ]);

  cekError(todosRes.error, "to-do");
  cekError(outputRes.error, "jenis output");
  cekError(catsRes.error, "kategori");
  cekError(projectsRes.error, "project");
  cekError(kpiRes.error, "KPI");
  const todos = todosRes.data ?? [];
  const outputTypes = outputRes.data ?? [];
  const cats = catsRes.data ?? [];
  const projects = projectsRes.data ?? [];

  // Merge output types with defaults
  const mergedOutputTypes: OutputType[] = [...outputTypes];
  for (const def of DEFAULT_OUTPUT_TYPES) {
    if (!mergedOutputTypes.some((o) => o.name.toLowerCase() === def.name.toLowerCase())) {
      mergedOutputTypes.push({
        id: `def-${def.name}`,
        team_id: target.team_id || "",
        name: def.name,
        needs_approval: def.needs_approval,
        sort_order: 90,
      });
    }
  }

  // Merge categories with defaults
  const userCats = cats.map((c) => c.category as string).filter(Boolean);
  const options=await loadCategoryOptions(supabase,resolvedUserId,userCats);
  const categories=options.filter(o=>!o.hidden).map(o=>o.value);

  return {
    me: profile,
    target,
    members: canSwitch ? members : [],
    date: resolvedUserId === profile.id ? date : date, // date stays as requested
    today,
    todos,
    outputTypes: outputsForKpi(mergedOutputTypes, (kpiRes.data ?? []).map(i => i.name), target),
    categories,
    categoryOptions:options,
    projects,
    canSwitch,
    isLive: true,
  };
}
