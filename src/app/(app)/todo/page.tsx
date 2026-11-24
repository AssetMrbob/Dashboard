import { getMe, isLeaderOrAdmin } from "@/lib/auth";
import { visibleMembers } from "@/lib/members";
import { todayWib } from "@/lib/date";
import type { OutputType, Profile, Project, Todo } from "@/lib/types";
import { PROJECT_FIELDS } from "@/lib/types";
import { cekError } from "@/lib/query-error";
import { TodoBoard } from "./todo-board";

export const metadata = { title: "To-do" };

export default async function TodoPage({ searchParams }: { searchParams: Promise<{ u?: string; d?: string; approval?: string }> }) {
  const { supabase, profile } = await getMe();
  const sp = await searchParams;
  const today = todayWib();
  const canSwitch = isLeaderOrAdmin(profile);
  // Pimpinan melihat semua anggota yang wajib lapor, DAN dirinya sendiri (Bayu tidak wajib lapor,
  // tetapi tetap boleh punya to-do). Diri sendiri selalu di urutan pertama dan jadi pilihan awal.
  // To-do pimpinan tidak ikut hitungan disiplin tim karena statistik hanya memakai yang wajib lapor.
  let members: Profile[] = [profile];
  if (canSwitch) {
    const others = (await visibleMembers(supabase)).filter((m) => m.id !== profile.id);
    members = [profile, ...others];
  }

  const userId = sp.u && members.some((m) => m.id === sp.u) ? sp.u : profile.id;
  const target = members.find((m) => m.id === userId)!;
  const date = sp.d && /^\d{4}-\d{2}-\d{2}$/.test(sp.d) ? sp.d : today;

  // To-do belum selesai dari hari sebelumnya pindah ke hari ini.
  if (userId === profile.id) {
    const { error } = await supabase.rpc("carry_over_todos", { p_user: profile.id });
    cekError(error, "pemindahan to-do kemarin");
  }

  const [todosRes, outputRes, catsRes, pendingRes, projectsRes] = await Promise.all([
    supabase.from("todos").select("*").eq("user_id", userId).eq("date", date)
      .order("done").order("start_time", { nullsFirst: false }).order("sort_order").returns<Todo[]>(),
    // Akun tanpa tim (Bayu) tidak punya jenis output.
    target.team_id
      ? supabase.from("output_types").select("*").eq("team_id", target.team_id).order("sort_order").returns<OutputType[]>()
      : Promise.resolve({ data: [] as OutputType[], error: null }),
    supabase.from("todos").select("category").eq("user_id", userId).not("category", "is", null)
      .order("created_at", { ascending: false }).limit(200),
    canSwitch
      ? supabase.from("todos").select("*").eq("approval", "menunggu").eq("done", true)
          .neq("user_id", profile.id).order("done_at").returns<Todo[]>()
      : Promise.resolve({ data: [] as Todo[], error: null }),
    supabase.from("projects").select(PROJECT_FIELDS).eq("user_id", userId).order("sort_order").returns<Project[]>(),
  ]);

  cekError(todosRes.error, "to-do");
  cekError(outputRes.error, "jenis output");
  cekError(catsRes.error, "kategori");
  cekError(pendingRes.error, "to-do menunggu ACC");
  cekError(projectsRes.error, "project");
  const todos = todosRes.data, outputTypes = outputRes.data, cats = catsRes.data, pending = pendingRes.data, projects = projectsRes.data;

  const categories = [...new Set(["Request", ...(cats ?? []).map((c) => c.category as string)])].slice(0, 20);

  return (
    <TodoBoard
      key={`${userId}-${date}`}
      me={profile}
      target={target}
      members={canSwitch ? members : []}
      date={date}
      today={today}
      initial={todos ?? []}
      outputTypes={outputTypes ?? []}
      categories={categories}
      pending={pending ?? []}
      projects={projects ?? []}
      focusApproval={sp.approval === "1" && canSwitch}
    />
  );
}
