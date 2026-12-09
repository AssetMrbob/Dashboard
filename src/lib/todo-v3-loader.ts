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
import { allowsRequestOutput } from "@/lib/request-output-types";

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
  pending: Todo[];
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
  const [todosRes, outputRes, catsRes, pendingRes, projectsRes] = await Promise.all([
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

    canSwitch && members.length > 1
      ? supabase
          .from("todos")
          .select("*")
          .eq("approval", "menunggu")
          .eq("done", true)
          .in("user_id", members.filter(m => m.id !== profile.id).map(m => m.id))
          .order("done_at")
          .returns<Todo[]>()
      : Promise.resolve({ data: [] as Todo[], error: null }),

    supabase
      .from("projects")
      .select(PROJECT_FIELDS)
      .eq("user_id", resolvedUserId)
      .order("sort_order")
      .returns<Project[]>(),
  ]);

  cekError(todosRes.error, "to-do");
  cekError(outputRes.error, "jenis output");
  cekError(catsRes.error, "kategori");
  cekError(pendingRes.error, "to-do menunggu ACC");
  cekError(projectsRes.error, "project");
  const todos = todosRes.data ?? [];
  const outputTypes = outputRes.data ?? [];
  const cats = catsRes.data ?? [];
  const pending = pendingRes.data ?? [];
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
    outputTypes: mergedOutputTypes.filter(o => allowsRequestOutput(o.name, target)),
    categories,
    categoryOptions:options,
    pending,
    projects,
    canSwitch,
    isLive: true,
  };
}
